use crate::adb_client::run_adb_device_command;
use crate::commands::connect_tcp;
use crate::config::load_config;
use crate::connection::{self, ConnectionMode};
use crate::error::{AppError, ErrorCode};
use crate::state::AppState;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::time::{Duration, MissedTickBehavior, interval, sleep, timeout};

const SETTINGS: [(&str, &str); 4] = [
    ("system", "screen_off_timeout"),
    ("global", "stay_on_while_plugged_in"),
    ("system", "screen_brightness_mode"),
    ("system", "screen_brightness"),
];

async fn read_settings(app: &AppHandle, serial: &str) -> Option<[String; 4]> {
    let mut values: [String; 4] = Default::default();
    for (value, (space, key)) in values.iter_mut().zip(SETTINGS) {
        let command = format!("shell:settings get {space} {key}");
        let output = run_adb_device_command(Some(app), Some(serial), &command)
            .await
            .ok()?;
        *value = output.trim().to_string();
    }
    Some(values)
}

pub async fn restore_settings(app: &AppHandle, state: &AppState) {
    let pending = state.restore.lock().unwrap().take();
    let Some((serial, values)) = pending else {
        return;
    };
    for (value, (space, key)) in values.iter().zip(SETTINGS) {
        // Only digits go back into the shell; "null" means the key was unset.
        let command = if !value.is_empty() && value.bytes().all(|b| b.is_ascii_digit()) {
            format!("shell:settings put {space} {key} {value}")
        } else {
            format!("shell:settings delete {space} {key}")
        };
        if run_adb_device_command(Some(app), Some(&serial), &command)
            .await
            .is_err()
        {
            // Headset unreachable: retry at the next stop.
            *state.restore.lock().unwrap() = Some((serial, values));
            return;
        }
    }
}

/// True once per process: reopening the window from the tray must not restart it.
#[tauri::command]
pub fn claim_auto_start(app: AppHandle, state: State<'_, AppState>) -> bool {
    !state.auto_start_claimed.swap(true, Ordering::SeqCst) && load_config(&app).auto_start
}

#[tauri::command]
pub fn get_running(state: State<'_, AppState>) -> bool {
    state.is_running.load(Ordering::SeqCst)
}

#[tauri::command]
pub async fn start_keep_awake(
    app: AppHandle,
    state: State<'_, AppState>,
    mode: ConnectionMode,
) -> Result<(), AppError> {
    let _guard = state.operation.lock().await;
    if state.is_running.load(Ordering::SeqCst) {
        return Err(AppError::new(ErrorCode::AlreadyRunning));
    }
    let config = load_config(&app);
    config
        .validate()
        .map_err(|e| AppError::with(ErrorCode::Unknown, e))?;
    let serial = timeout(
        Duration::from_secs(25),
        connection::require_target(&app, mode, &config.ip_address),
    )
    .await
    .map_err(|_| AppError::new(ErrorCode::Timeout))??;
    // Best effort: the keep-alive still works if the headset refuses these.
    restore_settings(&app, &state).await;
    let pending = state.restore.lock().unwrap().is_some();
    let saved = if pending {
        None
    } else {
        read_settings(&app, &serial).await
    };
    if let Some(values) = saved {
        *state.restore.lock().unwrap() = Some((serial.clone(), values));
        let _ = run_adb_device_command(
            Some(&app),
            Some(&serial),
            "shell:settings put system screen_off_timeout 2147483647; settings put global stay_on_while_plugged_in 7",
        )
        .await;
    }
    state.is_running.store(true, Ordering::SeqCst);
    if config.auto_stop_hours > 0.0 {
        let app = app.clone();
        let hours = config.auto_stop_hours;
        *state.stop_task.lock().unwrap() = Some(tokio::spawn(async move {
            sleep(Duration::from_secs_f64(hours * 3600.0)).await;
            let state = app.state::<AppState>();
            // Detach first so that stopping does not cancel this very task.
            drop(state.stop_task.lock().unwrap().take());
            stop_inner(&app, &state).await;
            let _ = app.emit("keep-awake-stopped", ());
        }));
    }
    let debug = state.debug_mode.clone();
    let wake_app = app.clone();
    let wake_serial = serial.clone();
    let task = tokio::spawn(async move {
        let mut timer = interval(Duration::from_secs(config.keep_awake_interval_secs));
        timer.set_missed_tick_behavior(MissedTickBehavior::Skip);
        let mut lost = false;
        loop {
            timer.tick().await;
            // Sent every tick, even while awake, so the headset never reaches idle.
            let result = run_adb_device_command(
                Some(&wake_app),
                Some(&wake_serial),
                "shell:input keyevent 224",
            )
            .await;
            if result.is_err() && mode == ConnectionMode::Wireless {
                let _ = connect_tcp(&wake_app, &wake_serial).await;
            }
            // Loss and recovery are always logged; routine ticks only in debug.
            match result {
                Err(e) if !lost => {
                    lost = true;
                    let _ = wake_app.emit("debug-log", format!("Keep Alive lost: {e}"));
                }
                Ok(_) if lost => {
                    lost = false;
                    let _ = wake_app.emit("debug-log", "Keep Alive restored".to_string());
                }
                Ok(_) if debug.load(Ordering::Relaxed) => {
                    let _ = wake_app.emit("debug-log", "Keep Alive sent".to_string());
                }
                _ => {}
            }
        }
    });
    *state.keep_awake_task.lock().unwrap() = Some(task);
    if config.dim_delay_hours > 0.0 {
        let dim_app = app.clone();
        let dim_serial = serial.clone();
        let dim_task = tokio::spawn(async move {
            sleep(Duration::from_secs_f64(config.dim_delay_hours * 3600.0)).await;
            let result = run_adb_device_command(
                Some(&dim_app),
                Some(&dim_serial),
                "shell:settings put system screen_brightness_mode 0; settings put system screen_brightness 1",
            )
            .await;
            let _ = dim_app.emit(
                "debug-log",
                match result {
                    Ok(_) => "Auto-dim applied".to_string(),
                    Err(e) => format!("Auto-dim: {e}"),
                },
            );
        });
        *state.dim_task.lock().unwrap() = Some(dim_task);
    }
    Ok(())
}

#[tauri::command]
pub async fn stop_keep_awake(app: AppHandle, state: State<'_, AppState>) -> Result<(), AppError> {
    if let Some(task) = state.stop_task.lock().unwrap().take() {
        task.abort();
    }
    stop_inner(&app, &state).await;
    Ok(())
}

async fn stop_inner(app: &AppHandle, state: &AppState) {
    let _guard = state.operation.lock().await;
    state.is_running.store(false, Ordering::SeqCst);
    let wake = state.keep_awake_task.lock().unwrap().take();
    let dim = state.dim_task.lock().unwrap().take();
    // Await cancellation before acknowledging stop, including any in-flight I/O.
    for task in [wake, dim].into_iter().flatten() {
        task.abort();
        let _ = task.await;
    }
    restore_settings(app, state).await;
}
