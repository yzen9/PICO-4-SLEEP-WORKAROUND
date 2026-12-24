use crate::adb_client::run_adb_device_command;
use crate::commands::connect_tcp;
use crate::config::load_config;
use crate::connection::{self, ConnectionMode, Headset};
use crate::error::{AppError, ErrorCode};
use crate::state::AppState;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::task::JoinHandle;
use tokio::time::{Duration, Instant, MissedTickBehavior, interval, sleep, timeout};

const SLEEP: [&str; 2] = [
    "system screen_off_timeout",
    "global stay_on_while_plugged_in",
];
const BRIGHTNESS: [&str; 2] = ["system screen_brightness_mode", "system screen_brightness"];
type Values = [Option<i64>; 2];

#[derive(Default)]
pub struct Session {
    running: Option<Running>,
    pending: Option<Restore>,
}

struct Running {
    started: Instant,
    interval: u64,
    dim_hours: f64,
    wake: JoinHandle<()>,
    dim: Option<JoinHandle<()>>,
    stop: Option<JoinHandle<()>>,
}

struct Restore {
    device: Headset,
    sleep: Option<Values>,
    brightness: Option<Values>,
}

impl Session {
    pub fn is_running(&self) -> bool {
        self.running.is_some()
    }

    pub fn require_idle(&self) -> Result<(), AppError> {
        if self.is_running() {
            return Err(AppError::new(ErrorCode::AlreadyRunning));
        }
        Ok(())
    }

    async fn restore(&mut self, app: &AppHandle) -> Result<(), AppError> {
        let Some(pending) = &mut self.pending else {
            return Ok(());
        };
        // A failed brightness restore must not block restoring the sleep timeout.
        let mut failure = None;
        for (keys, saved) in [
            (BRIGHTNESS, &mut pending.brightness),
            (SLEEP, &mut pending.sleep),
        ] {
            if let Some(values) = *saved {
                match write(app, &pending.device, &write_settings(keys, values)).await {
                    Ok(()) => *saved = None,
                    Err(detail) => failure = Some(AppError::with(ErrorCode::RestoreFailed, detail)),
                }
            }
        }
        if let Some(error) = failure {
            return Err(error);
        }
        self.pending = None;
        Ok(())
    }

    async fn stop(&mut self, app: &AppHandle, automatic: bool) -> Result<(), AppError> {
        if let Some(tasks) = self.running.take() {
            // Timers also acquire the session lock before acting. A cancelled timer
            // cannot detach itself or stop a later session while waiting for it.
            if !automatic && let Some(stop) = tasks.stop {
                stop.abort();
            }
            if let Some(dim) = tasks.dim {
                dim.abort();
            }
            tasks.wake.abort();
            let _ = tasks.wake.await;
        }
        self.restore(app).await
    }
}

fn parse_settings(output: &str) -> Option<Values> {
    let mut lines = output.lines();
    let mut values = [None; 2];
    for value in &mut values {
        let raw = lines.next()?.trim();
        if raw != "null" {
            *value = Some(raw.parse().ok()?);
        }
    }
    lines.next().is_none().then_some(values)
}

fn write_settings(keys: [&str; 2], values: Values) -> String {
    let command = |key: &str, value: Option<i64>| match value {
        Some(value) => format!("settings put {key} {value}"),
        None => format!("settings delete {key}"),
    };
    format!(
        "{} && {}",
        command(keys[0], values[0]),
        command(keys[1], values[1])
    )
}

// ADB's legacy shell service reports transport success even on a failed command.
// Guard the entire command on-device, so an IP change cannot redirect a write.
async fn shell(app: &AppHandle, device: &Headset, command: &str) -> Result<String, String> {
    let request = if device.serial.contains(':') {
        format!(
            "shell:[ \"$(getprop ro.serialno)\" = '{}' ] && {command} && echo PICO_OK",
            device.identity
        )
    } else {
        format!("shell:{command} && echo PICO_OK")
    };
    let mut output = run_adb_device_command(app, &device.serial, &request).await?;
    let Some(body) = output.trim_end().strip_suffix("PICO_OK") else {
        return Err("Headset identity or shell command check failed".into());
    };
    output.truncate(body.len());
    Ok(output)
}

async fn write(app: &AppHandle, device: &Headset, command: &str) -> Result<(), String> {
    let output = shell(app, device, command).await?;
    if output
        .lines()
        .all(|line| line.trim().is_empty() || line.starts_with("Deleted "))
    {
        Ok(())
    } else {
        Err("Headset rejected the command".into())
    }
}

async fn apply_settings(
    app: &AppHandle,
    device: &Headset,
    keys: [&str; 2],
    saved: &mut Option<Values>,
    values: Values,
) -> Result<(), String> {
    let read = format!("settings get {} && settings get {}", keys[0], keys[1]);
    let output = shell(app, device, &read).await?;
    save_then_apply(&output, saved, async || {
        write(app, device, &write_settings(keys, values)).await
    })
    .await
}

async fn save_then_apply(
    output: &str,
    saved: &mut Option<Values>,
    apply: impl AsyncFnOnce() -> Result<(), String>,
) -> Result<(), String> {
    let originals = parse_settings(output).ok_or("Unreadable headset settings")?;
    // Record before writing: an interrupted pair may have applied only its first change.
    *saved = Some(originals);
    apply().await
}

#[derive(serde::Serialize)]
pub struct RuntimeStatus {
    elapsed_secs: Option<u64>,
    interval: Option<u64>,
    dim_hours: Option<f64>,
    debug: bool,
    restore_pending: bool,
}

#[tauri::command]
pub fn claim_auto_start(app: AppHandle, state: State<'_, AppState>) -> bool {
    !state.auto_start_claimed.swap(true, Ordering::SeqCst) && load_config(&app).auto_start
}

#[tauri::command]
pub async fn get_runtime(state: State<'_, AppState>) -> Result<RuntimeStatus, AppError> {
    let session = state.operation.lock().await;
    let running = session.running.as_ref();
    Ok(RuntimeStatus {
        elapsed_secs: running.map(|r| r.started.elapsed().as_secs()),
        interval: running.map(|r| r.interval),
        dim_hours: running.map(|r| r.dim_hours),
        debug: state.debug_mode.load(Ordering::Relaxed),
        restore_pending: running.is_none() && session.pending.is_some(),
    })
}

async fn wake_loop(app: AppHandle, device: Headset, seconds: u64) {
    let mut timer = interval(Duration::from_secs(seconds));
    timer.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let mut lost = false;
    loop {
        timer.tick().await;
        let result = write(&app, &device, "input keyevent 224").await;
        if result.is_err() && device.serial.contains(':') {
            let _ = connect_tcp(&app, &device.serial).await;
        }
        match result {
            Err(e) if !lost => {
                lost = true;
                let _ = app.emit("debug-log", format!("Keep Alive lost: {e}"));
            }
            Ok(()) if lost => {
                lost = false;
                let _ = app.emit("debug-log", "Keep Alive restored");
            }
            Ok(()) if app.state::<AppState>().debug_mode.load(Ordering::Relaxed) => {
                let _ = app.emit("debug-log", "Keep Alive sent");
            }
            _ => {}
        }
    }
}

async fn dim_after(app: AppHandle, hours: f64) {
    sleep(Duration::from_secs_f64(hours * 3600.0)).await;
    let state = app.state::<AppState>();
    let mut session = state.operation.lock().await;
    if let Some(pending) = &mut session.pending {
        let result = apply_settings(
            &app,
            &pending.device,
            BRIGHTNESS,
            &mut pending.brightness,
            [Some(0), Some(1)],
        )
        .await;
        let _ = app.emit(
            "debug-log",
            match result {
                Ok(()) => "Auto-dim applied".to_string(),
                Err(e) => format!("Auto-dim skipped or failed: {e}"),
            },
        );
    }
}

async fn stop_after(app: AppHandle, hours: f64) {
    sleep(Duration::from_secs_f64(hours * 3600.0)).await;
    let state = app.state::<AppState>();
    let mut session = state.operation.lock().await;
    let error = session.stop(&app, true).await.err();
    let _ = app.emit("keep-awake-stopped", error);
}

#[tauri::command]
pub async fn start_keep_awake(
    app: AppHandle,
    state: State<'_, AppState>,
    mode: ConnectionMode,
) -> Result<(), AppError> {
    timeout(Duration::from_secs(55), async {
        let mut session = state.operation.lock().await;
        session.require_idle()?;
        let config = load_config(&app);
        config
            .validate()
            .map_err(|e| AppError::with(ErrorCode::Unknown, e))?;
        let device = timeout(
            Duration::from_secs(25),
            connection::require_target(&app, mode, &config.ip_address),
        )
        .await
        .map_err(|_| AppError::new(ErrorCode::Timeout))??;
        if let Some(pending) = &mut session.pending
            && pending.device.identity == device.identity
        {
            pending.device = device.clone();
        }
        session.restore(&app).await?;
        if state.exiting.load(Ordering::Acquire) {
            return Err(AppError::new(ErrorCode::DeviceLost));
        }
        let pending = session.pending.insert(Restore {
            device: device.clone(),
            sleep: None,
            brightness: None,
        });
        if let Err(e) = apply_settings(
            &app,
            &device,
            SLEEP,
            &mut pending.sleep,
            [Some(2147483647), Some(7)],
        )
        .await
        {
            let _ = app.emit("debug-log", format!("Using wake signals only: {e}"));
        }
        let interval = config.keep_awake_interval_secs;
        let dim_hours = config.dim_delay_hours;
        let stop_hours = config.auto_stop_hours;
        session.running = Some(Running {
            started: Instant::now(),
            interval,
            dim_hours: if stop_hours > 0.0 && dim_hours >= stop_hours {
                0.0
            } else {
                dim_hours
            },
            wake: tokio::spawn(wake_loop(app.clone(), device, interval)),
            dim: (dim_hours > 0.0 && (stop_hours == 0.0 || dim_hours < stop_hours))
                .then(|| tokio::spawn(dim_after(app.clone(), dim_hours))),
            stop: (stop_hours > 0.0).then(|| tokio::spawn(stop_after(app, stop_hours))),
        });
        Ok(())
    })
    .await
    .map_err(|_| AppError::new(ErrorCode::Timeout))?
}

#[tauri::command]
pub async fn stop_keep_awake(app: AppHandle, state: State<'_, AppState>) -> Result<(), AppError> {
    state.operation.lock().await.stop(&app, false).await
}

pub async fn shutdown(app: &AppHandle, state: &AppState) {
    state.exiting.store(true, Ordering::Release);
    let _ = timeout(Duration::from_secs(5), async {
        state.operation.lock().await.stop(app, false).await
    })
    .await;
    if let Some(child) = state.adb_child.lock().unwrap().take() {
        let _ = child.kill();
    }
}
