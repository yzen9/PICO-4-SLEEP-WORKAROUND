use crate::runtime::Session;
use std::sync::Mutex;
use std::sync::atomic::AtomicBool;

#[derive(Default)]
pub struct AppState {
    pub operation: tokio::sync::Mutex<Session>,
    pub debug_mode: AtomicBool,
    pub auto_start_claimed: AtomicBool,
    pub exiting: AtomicBool,
    pub adb_child: Mutex<Option<tauri_plugin_shell::process::CommandChild>>,
    pub adb_start: tokio::sync::Mutex<()>,
}
