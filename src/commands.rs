use crate::adb_client::{run_adb_device_command, run_adb_host_command};
use crate::config::{AppConfig, load_config, save_config};
use crate::connection::{self, ConnectionMode, ConnectionStatus, Headset};
use crate::error::{AppError, ErrorCode, classify_connect_reply};
use crate::state::AppState;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, State};
use tokio::time::{Duration, sleep, timeout};

const OPERATION_TIMEOUT: Duration = Duration::from_secs(55);

pub async fn connect_tcp(app: &AppHandle, ip: &str) -> Result<(), AppError> {
    let target = connection::endpoint(ip)?;
    let reply = run_adb_host_command(app, &format!("host:connect:{target}")).await?;
    classify_connect_reply(&reply)
}

#[derive(Clone, serde::Serialize)]
pub struct SetupOutcome {
    ip: String,
    already_connected: bool,
}

#[derive(Clone, Copy, serde::Serialize)]
#[serde(rename_all = "snake_case")]
enum SetupStep {
    Usb,
    Authorized,
    Pico,
    Wifi,
    Wireless,
}

#[derive(Clone, Copy, serde::Serialize)]
#[serde(rename_all = "snake_case")]
enum StepState {
    Running,
    Ok,
    Failed,
}

#[derive(Clone, serde::Serialize)]
struct SetupProgress {
    step: SetupStep,
    state: StepState,
    detail: Option<String>,
}

fn progress(app: &AppHandle, step: SetupStep, state: StepState, detail: Option<String>) {
    let _ = app.emit(
        "setup-progress",
        SetupProgress {
            step,
            state,
            detail,
        },
    );
}

fn usb_progress(app: &AppHandle, result: &Result<Headset, AppError>, wireless: bool) {
    let failed = match result {
        Ok(_) => None,
        Err(err) => Some(match err.code {
            ErrorCode::UsbUnauthorized => SetupStep::Authorized,
            ErrorCode::NotPico | ErrorCode::MultiplePico => SetupStep::Pico,
            _ => SetupStep::Usb,
        }),
    };
    if matches!(failed, Some(SetupStep::Usb)) {
        progress(app, SetupStep::Usb, StepState::Failed, None);
        return;
    }
    progress(
        app,
        SetupStep::Usb,
        StepState::Ok,
        wireless.then(|| "already_connected".into()),
    );
    if matches!(failed, Some(SetupStep::Authorized)) {
        progress(app, SetupStep::Authorized, StepState::Failed, None);
        return;
    }
    progress(app, SetupStep::Authorized, StepState::Ok, None);
    progress(
        app,
        SetupStep::Pico,
        if failed.is_some() {
            StepState::Failed
        } else {
            StepState::Ok
        },
        None,
    );
}

async fn setup_target(app: &AppHandle, discover: bool) -> Result<Headset, AppError> {
    let mut rows = connection::devices(app).await?;
    match connection::usb_target(app, &rows).await {
        Err(err) if discover && err.code == ErrorCode::UsbNotFound => {
            let saved = load_config(app).ip_address;
            if !saved.is_empty() && connect_tcp(app, &saved).await.is_ok() {
                rows = connection::devices(app).await?;
            }
            connection::discover_wireless(app, &rows, &saved).await
        }
        result => result,
    }
}

async fn enable_tcpip(app: &AppHandle, usb: &Headset, ip: &str) -> Result<(), AppError> {
    let reply = run_adb_device_command(app, &usb.serial, "tcpip:5555")
        .await
        .map_err(|e| AppError::with(ErrorCode::TcpipFailed, e))?;
    if !reply.trim().starts_with("restarting in TCP mode") {
        return Err(AppError::with(ErrorCode::TcpipFailed, reply));
    }
    let mut last_error = AppError::new(ErrorCode::WirelessNotFound);
    for _ in 0..5 {
        sleep(Duration::from_secs(2)).await;
        if let Err(err) = connect_tcp(app, ip).await {
            last_error = err;
            continue;
        }
        match connection::require_target(app, ConnectionMode::Wireless, ip).await {
            Ok(device) if device.identity == usb.identity => return Ok(()),
            Ok(_) => return Err(AppError::new(ErrorCode::DeviceLost)),
            Err(err) => last_error = err,
        }
    }
    Err(last_error)
}

async fn setup(app: &AppHandle, wireless: bool, discover: bool) -> Result<SetupOutcome, AppError> {
    progress(app, SetupStep::Usb, StepState::Running, None);
    let target = setup_target(app, discover).await;
    let already_connected = target
        .as_ref()
        .is_ok_and(|device| device.serial.contains(':'));
    usb_progress(app, &target, already_connected);
    let device = target?;
    if !wireless {
        return Ok(SetupOutcome {
            ip: String::new(),
            already_connected: false,
        });
    }
    if already_connected {
        progress(app, SetupStep::Wifi, StepState::Ok, None);
        progress(app, SetupStep::Wireless, StepState::Ok, None);
        return Ok(SetupOutcome {
            ip: connection::address(&device.serial).into(),
            already_connected,
        });
    }
    progress(app, SetupStep::Wifi, StepState::Running, None);
    let ip = async {
        if connection::wifi_enabled(app, &device.serial).await == Some(false) {
            return Err(AppError::new(ErrorCode::WifiDisabled));
        }
        let ip = connection::wifi_ip(app, &device.serial)
            .await?
            .ok_or_else(|| AppError::new(ErrorCode::WifiNotConnected))?;
        connection::endpoint(&ip)?;
        Ok(ip)
    }
    .await
    .inspect_err(|_| progress(app, SetupStep::Wifi, StepState::Failed, None))?;
    progress(app, SetupStep::Wifi, StepState::Ok, Some(ip.clone()));
    progress(app, SetupStep::Wireless, StepState::Running, None);
    enable_tcpip(app, &device, &ip)
        .await
        .inspect_err(|_| progress(app, SetupStep::Wireless, StepState::Failed, None))?;
    progress(app, SetupStep::Wireless, StepState::Ok, None);
    Ok(SetupOutcome {
        ip,
        already_connected,
    })
}

#[tauri::command]
pub async fn check_connection_status(
    app: AppHandle,
    mode: Option<ConnectionMode>,
    ip: String,
) -> Result<ConnectionStatus, AppError> {
    timeout(
        OPERATION_TIMEOUT,
        connection::status(&app, mode.unwrap_or(ConnectionMode::Wired), &ip),
    )
    .await
    .map_err(|_| AppError::new(ErrorCode::Timeout))?
}

fn should_repair(automatic: bool, code: ErrorCode) -> bool {
    automatic
        && matches!(
            code,
            ErrorCode::WirelessNotFound
                | ErrorCode::WirelessUnreachable
                | ErrorCode::WirelessRefused
                | ErrorCode::Timeout
        )
}

#[tauri::command]
pub async fn try_auto_connect(
    app: AppHandle,
    state: State<'_, AppState>,
    mode: ConnectionMode,
    ip: String,
    automatic: bool,
) -> Result<String, AppError> {
    timeout(OPERATION_TIMEOUT, async {
        let session = state.operation.lock().await;
        session.require_idle()?;
        if mode == ConnectionMode::Wired {
            setup(&app, false, false).await?;
            return Ok(ip.trim().into());
        }
        let direct = async {
            connect_tcp(&app, &ip).await?;
            connection::require_target(&app, mode, &ip).await
        }
        .await;
        match direct {
            Ok(_) => Ok(ip.trim().into()),
            Err(err) if should_repair(automatic, err.code) => {
                match setup(&app, true, false).await {
                    Ok(outcome) => Ok(outcome.ip),
                    Err(usb) if usb.code == ErrorCode::UsbNotFound => Err(err),
                    Err(usb) => Err(usb),
                }
            }
            Err(err) => Err(err),
        }
    })
    .await
    .map_err(|_| AppError::new(ErrorCode::Timeout))?
}

#[tauri::command]
pub async fn setup_wireless(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<SetupOutcome, AppError> {
    timeout(OPERATION_TIMEOUT, async {
        let session = state.operation.lock().await;
        session.require_idle()?;
        setup(&app, true, true).await
    })
    .await
    .map_err(|_| AppError::new(ErrorCode::Timeout))?
}

#[tauri::command]
pub fn set_debug_mode(state: State<'_, AppState>, enabled: bool) {
    state.debug_mode.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
pub async fn get_config(app: AppHandle) -> Result<AppConfig, AppError> {
    Ok(load_config(&app))
}

#[tauri::command]
pub async fn save_config_cmd(
    app: AppHandle,
    state: State<'_, AppState>,
    config: AppConfig,
) -> Result<(), AppError> {
    let session = state.operation.lock().await;
    config
        .validate()
        .map_err(|e| AppError::with(ErrorCode::Unknown, e))?;
    if session.is_running() {
        let current = load_config(&app);
        if config.last_connection_mode != current.last_connection_mode
            || config.ip_address != current.ip_address
        {
            return Err(AppError::new(ErrorCode::AlreadyRunning));
        }
    }
    save_config(&app, &config).map_err(|e| AppError::with(ErrorCode::Unknown, e))
}
