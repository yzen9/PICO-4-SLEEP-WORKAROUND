#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

mod adb_client;
mod commands;
mod config;
mod connection;
mod error;
mod runtime;
mod state;

use crate::commands::*;
use crate::runtime::*;
use crate::state::AppState;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, WebviewWindowBuilder};

const NAME: &str = "Pico 4 Sleep Workaround";

/// The window is destroyed in tray mode (no WebView2 cost), so it may need rebuilding.
fn show_window(app: &AppHandle) {
    let app = app.clone();
    // Building a window inside an event handler deadlocks on Windows.
    std::thread::spawn(move || {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.set_focus();
        } else if let Some(config) = app.config().app.windows.first() {
            let _ = WebviewWindowBuilder::from_config(&app, config).and_then(|b| b.build());
        }
    });
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            show_window(app)
        }))
        .plugin(tauri_plugin_shell::init())
        .manage(AppState::default())
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "Open", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let mut tray = TrayIconBuilder::new()
                .tooltip(NAME)
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_window(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            check_connection_status,
            try_auto_connect,
            setup_wireless,
            start_keep_awake,
            stop_keep_awake,
            get_running,
            claim_auto_start,
            set_debug_mode,
            get_config,
            save_config_cmd
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested {
                api, code: None, ..
            } = &event
                && config::load_config(app).close_to_tray
            {
                api.prevent_exit();
            }
            if let tauri::RunEvent::Exit = event {
                let state = app.state::<AppState>();
                for slot in [&state.keep_awake_task, &state.dim_task, &state.stop_task] {
                    if let Some(task) = slot.lock().unwrap().take() {
                        task.abort();
                    }
                }
                // Put the headset settings back before the ADB server goes away.
                tauri::async_runtime::block_on(async {
                    let _ = tokio::time::timeout(
                        std::time::Duration::from_secs(5),
                        restore_settings(app, &state),
                    )
                    .await;
                });
                // Kill only the foreground server child created by this app.
                // Never kill a shared server, or all processes named adb.exe.
                if let Some(child) = state.adb_child.lock().unwrap().take() {
                    let _ = child.kill();
                }
            }
        });
}
