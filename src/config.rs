use crate::connection::ConnectionMode;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(default)]
pub struct AppConfig {
    pub dim_delay_hours: f64,
    pub ip_address: String,
    pub keep_awake_interval_secs: u64,
    pub last_connection_mode: Option<ConnectionMode>,
    pub auto_start: bool,
    pub close_to_tray: bool,
    pub auto_stop_hours: f64,
}

impl AppConfig {
    pub fn validate(&self) -> Result<(), String> {
        if !(1..=3600).contains(&self.keep_awake_interval_secs)
            || !(0.0..=168.0).contains(&self.auto_stop_hours)
            || !(0.0..=168.0).contains(&self.dim_delay_hours)
        {
            return Err("invalid_settings".into());
        }
        if !self.ip_address.is_empty() {
            crate::connection::endpoint(&self.ip_address)?;
        }
        Ok(())
    }
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            dim_delay_hours: 1.0,
            ip_address: String::new(),
            keep_awake_interval_secs: 10,
            last_connection_mode: None,
            auto_start: false,
            close_to_tray: true,
            auto_stop_hours: 0.0,
        }
    }
}

fn get_config_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|p| p.join("pico4u_config.json"))
}

pub fn load_config(app: &AppHandle) -> AppConfig {
    if let Some(path) = get_config_path(app)
        && let Ok(content) = fs::read_to_string(path)
        && let Ok(mut config) = serde_json::from_str::<AppConfig>(&content)
    {
        // A stale address must not prevent switching back to USB.
        if !config.ip_address.is_empty() && crate::connection::endpoint(&config.ip_address).is_err()
        {
            config.ip_address.clear();
        }
        return config;
    }
    AppConfig::default()
}

pub fn save_config(app: &AppHandle, config: &AppConfig) -> Result<(), String> {
    if let Some(path) = get_config_path(app) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let content = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
        let temporary = path.with_extension("json.tmp");
        fs::write(&temporary, content).map_err(|e| e.to_string())?;
        fs::rename(temporary, path).map_err(|e| e.to_string())
    } else {
        Err("Failed to resolve config directory".to_string())
    }
}
