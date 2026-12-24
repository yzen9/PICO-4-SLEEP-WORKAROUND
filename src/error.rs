use serde::Serialize;
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    AdbUnavailable,
    Timeout,
    AlreadyRunning,
    InvalidIp,
    MultiplePico,
    UsbNotFound,
    UsbUnauthorized,
    UsbOffline,
    NotPico,
    WifiDisabled,
    WifiNotConnected,
    TcpipFailed,
    WirelessRefused,
    WirelessUnreachable,
    WirelessUnauthorized,
    WirelessNotFound,
    DeviceLost,
    RestoreFailed,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct AppError {
    pub code: ErrorCode,
    pub detail: Option<String>,
}

impl AppError {
    pub fn new(code: ErrorCode) -> Self {
        Self { code, detail: None }
    }

    pub fn with(code: ErrorCode, detail: impl Into<String>) -> Self {
        Self {
            code,
            detail: Some(detail.into()),
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if let Some(ref detail) = self.detail {
            write!(f, "{:?}: {}", self.code, detail)
        } else {
            write!(f, "{:?}", self.code)
        }
    }
}

impl std::error::Error for AppError {}

impl From<AppError> for String {
    fn from(err: AppError) -> Self {
        err.to_string()
    }
}

impl From<String> for AppError {
    fn from(raw: String) -> Self {
        let code = if raw.contains("Failed to start ADB server")
            || raw.contains("ADB server unavailable")
        {
            ErrorCode::AdbUnavailable
        } else if raw.contains("timed out") || raw == "connection_timeout" {
            ErrorCode::Timeout
        } else if raw.contains("unauthorized") {
            ErrorCode::UsbUnauthorized
        } else if raw.contains("offline") {
            ErrorCode::UsbOffline
        } else if raw == "already_running" {
            ErrorCode::AlreadyRunning
        } else if raw == "invalid_ip" {
            ErrorCode::InvalidIp
        } else if raw == "multiple_pico_devices" {
            ErrorCode::MultiplePico
        } else if raw == "pico_not_connected" {
            ErrorCode::UsbNotFound
        } else {
            ErrorCode::Unknown
        };
        Self {
            code,
            detail: Some(raw),
        }
    }
}

impl From<&str> for AppError {
    fn from(raw: &str) -> Self {
        Self::from(raw.to_string())
    }
}

/// ADB returns OKAY even when the host could not establish the connection.
pub fn classify_connect_reply(reply: &str) -> Result<(), AppError> {
    let trimmed = reply.trim();
    let lower = trimmed.to_ascii_lowercase();

    if lower.starts_with("connected to") || lower.starts_with("already connected to") {
        return Ok(());
    }

    let code = if lower.contains("failed to authenticate") {
        ErrorCode::WirelessUnauthorized
    } else if lower.contains("(10061)")
        || lower.contains("refused")
        || lower.contains("接続を拒否されました")
    {
        ErrorCode::WirelessRefused
    } else if lower.contains("(10060)")
        || lower.contains("(10065)")
        || lower.contains("(10051)")
        || lower.contains("timed out")
        || lower.contains("unreachable")
        || lower.contains("no route")
        || lower.contains("到達不能")
        || lower.contains("タイムアウト")
    {
        ErrorCode::WirelessUnreachable
    } else {
        ErrorCode::Unknown
    };

    Err(AppError::with(code, trimmed))
}
