use crate::adb_client::{run_adb_device_command, run_adb_host_command};
use crate::error::{AppError, ErrorCode};
use std::net::{Ipv4Addr, SocketAddrV4};
use tauri::AppHandle;

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ConnectionMode {
    Wired,
    Wireless,
}

#[derive(Default, serde::Serialize)]
pub struct ConnectionStatus {
    pub is_usb_connected: bool,
    pub is_adb_tcp_connected: bool,
}

#[derive(Debug, PartialEq, Eq, Clone)]
pub enum DeviceState {
    Device,
    Unauthorized,
    Offline,
    Other,
}

#[derive(Debug, PartialEq, Eq, Clone)]
pub struct DeviceRow {
    pub serial: String,
    pub state: DeviceState,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Headset {
    pub serial: String,
    pub identity: String,
}

pub fn parse_device_rows(output: &str) -> Vec<DeviceRow> {
    output
        .lines()
        .filter_map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with("List of devices attached") {
                return None;
            }
            let mut fields = trimmed.split_whitespace();
            let serial = fields.next()?.to_string();
            let state_str = fields.next()?;
            let state = match state_str {
                "device" => DeviceState::Device,
                "unauthorized" => DeviceState::Unauthorized,
                "offline" => DeviceState::Offline,
                _ => DeviceState::Other,
            };
            Some(DeviceRow { serial, state })
        })
        .collect()
}

pub async fn devices(app: &AppHandle) -> Result<Vec<DeviceRow>, AppError> {
    Ok(parse_device_rows(
        &run_adb_host_command(app, "host:devices-l").await?,
    ))
}

#[derive(Debug, PartialEq, Eq)]
pub enum UsbProbe {
    Ready(Vec<String>),
    Unauthorized,
    Offline,
    Missing,
}

pub fn probe_usb(rows: &[DeviceRow]) -> UsbProbe {
    let mut ready = Vec::new();
    let mut has_unauthorized = false;
    let mut has_offline = false;

    for row in rows {
        if matches_transport(&row.serial, ConnectionMode::Wired, "") {
            match row.state {
                DeviceState::Device => ready.push(row.serial.clone()),
                DeviceState::Unauthorized => has_unauthorized = true,
                DeviceState::Offline => has_offline = true,
                _ => {}
            }
        }
    }

    if !ready.is_empty() {
        UsbProbe::Ready(ready)
    } else if has_unauthorized {
        UsbProbe::Unauthorized
    } else if has_offline {
        UsbProbe::Offline
    } else {
        UsbProbe::Missing
    }
}

pub fn wireless_candidates(rows: &[DeviceRow], saved_ip: Option<&str>) -> Vec<String> {
    let saved_endpoint = saved_ip.and_then(|ip| endpoint(ip).ok());
    let mut candidates = Vec::new();

    for row in rows {
        if row.state == DeviceState::Device
            && matches_transport(&row.serial, ConnectionMode::Wireless, "")
        {
            candidates.push(row.serial.clone());
        }
    }

    if let Some(ref target) = saved_endpoint
        && let Some(pos) = candidates.iter().position(|c| c == target)
    {
        let prioritized = candidates.remove(pos);
        candidates.insert(0, prioritized);
    }

    candidates
}

pub fn parse_wifi_on(output: &str) -> Option<bool> {
    let trimmed = output.trim();
    match trimmed {
        "0" => Some(false),
        "1" | "2" | "3" => Some(true),
        _ => None,
    }
}

pub async fn wifi_enabled(app: &AppHandle, serial: &str) -> Option<bool> {
    let output = run_adb_device_command(app, serial, "shell:settings get global wifi_on")
        .await
        .ok()?;
    parse_wifi_on(&output)
}

pub fn endpoint(ip: &str) -> Result<String, AppError> {
    let ip = ip.trim();
    let address = if ip.contains(':') {
        ip.parse::<SocketAddrV4>()
            .map_err(|_| AppError::new(ErrorCode::InvalidIp))?
    } else {
        SocketAddrV4::new(
            ip.parse::<Ipv4Addr>()
                .map_err(|_| AppError::new(ErrorCode::InvalidIp))?,
            5555,
        )
    };
    if address.port() == 0
        || address.ip().is_unspecified()
        || address.ip().is_multicast()
        || address.ip().is_broadcast()
    {
        return Err(AppError::new(ErrorCode::InvalidIp));
    }
    Ok(address.to_string())
}

pub fn is_pico(props: &str) -> bool {
    props.lines().map(str::trim).any(|value| {
        let value = value.to_ascii_lowercase().replace('_', " ");
        value == "pico" || value.starts_with("pico ") || value == "a9210"
    })
}

fn headset(serial: &str, props: &str) -> Result<Option<Headset>, AppError> {
    let mut lines = props.lines();
    let manufacturer = lines.next().unwrap_or_default();
    let model = lines.next().unwrap_or_default();
    if !is_pico(manufacturer) && !is_pico(model) {
        return Ok(None);
    }
    // A wireless endpoint can be reassigned. Only a safe, stable device identifier
    // can guard subsequent shell writes and restoration on that endpoint.
    let identity = if serial.contains(':') {
        let id = lines.next().unwrap_or_default().trim();
        if id.is_empty()
            || id == "unknown"
            || !id
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
        {
            return Err(AppError::with(
                ErrorCode::DeviceLost,
                "Missing or invalid ro.serialno",
            ));
        }
        id
    } else {
        serial
    };
    Ok(Some(Headset {
        serial: serial.into(),
        identity: identity.into(),
    }))
}

async fn identify(app: &AppHandle, serial: &str) -> Result<Option<Headset>, AppError> {
    let props = run_adb_device_command(
        app,
        serial,
        "shell:getprop ro.product.manufacturer; getprop ro.product.model; getprop ro.serialno",
    )
    .await?;
    headset(serial, &props)
}

pub fn matches_transport(serial: &str, mode: ConnectionMode, target: &str) -> bool {
    match mode {
        ConnectionMode::Wired => !serial.contains(':') && !serial.starts_with("adb-"),
        ConnectionMode::Wireless => {
            if target.is_empty() {
                serial.contains(':') && endpoint(serial).is_ok()
            } else {
                serial == target
            }
        }
    }
}

async fn select_headset<'a, F>(
    candidates: &'a [String],
    preferred: Option<&str>,
    check: impl Fn(&'a str) -> F,
) -> Result<Option<Headset>, AppError>
where
    F: Future<Output = Result<Option<Headset>, AppError>> + Send,
{
    let mut found = None;
    let mut failure = None;
    for serial in candidates {
        match check(serial).await {
            Ok(Some(device)) if preferred == Some(serial) => return Ok(Some(device)),
            Ok(Some(_)) if found.is_some() => return Err(AppError::new(ErrorCode::MultiplePico)),
            Ok(Some(device)) => found = Some(device),
            Ok(None) => {}
            Err(error) => failure = Some(error),
        }
    }
    match (found, failure) {
        (None, Some(error)) => Err(error),
        (device, _) => Ok(device),
    }
}

pub async fn usb_target(app: &AppHandle, rows: &[DeviceRow]) -> Result<Headset, AppError> {
    let code = match probe_usb(rows) {
        UsbProbe::Ready(serials) => {
            return select_headset(&serials, None, |s| identify(app, s))
                .await?
                .ok_or_else(|| AppError::new(ErrorCode::NotPico));
        }
        UsbProbe::Unauthorized => ErrorCode::UsbUnauthorized,
        UsbProbe::Offline => ErrorCode::UsbOffline,
        UsbProbe::Missing => ErrorCode::UsbNotFound,
    };
    Err(AppError::new(code))
}

pub async fn discover_wireless(
    app: &AppHandle,
    rows: &[DeviceRow],
    saved: &str,
) -> Result<Headset, AppError> {
    let candidates = wireless_candidates(rows, Some(saved));
    let preferred = endpoint(saved).ok();
    select_headset(&candidates, preferred.as_deref(), |s| identify(app, s))
        .await?
        .ok_or_else(|| AppError::new(ErrorCode::UsbNotFound))
}

pub fn address(serial: &str) -> &str {
    serial.strip_suffix(":5555").unwrap_or(serial)
}

async fn wireless_target(
    app: &AppHandle,
    rows: &[DeviceRow],
    ip: &str,
) -> Result<Headset, AppError> {
    let target = endpoint(ip)?;
    let row = rows
        .iter()
        .find(|row| row.serial == target)
        .ok_or_else(|| AppError::new(ErrorCode::WirelessNotFound))?;
    match row.state {
        DeviceState::Device => identify(app, &target)
            .await?
            .ok_or_else(|| AppError::new(ErrorCode::NotPico)),
        DeviceState::Unauthorized => Err(AppError::new(ErrorCode::WirelessUnauthorized)),
        _ => Err(AppError::new(ErrorCode::WirelessNotFound)),
    }
}

pub async fn require_target(
    app: &AppHandle,
    mode: ConnectionMode,
    ip: &str,
) -> Result<Headset, AppError> {
    let rows = devices(app).await?;
    match mode {
        ConnectionMode::Wired => usb_target(app, &rows).await,
        ConnectionMode::Wireless => wireless_target(app, &rows, ip).await,
    }
}

pub fn parse_wifi_ip(output: &str) -> Option<String> {
    output.lines().find_map(|line| {
        let mut fields = line.split_whitespace();
        if fields.next()? != "inet" {
            return None;
        }
        let ip = fields.next()?.split('/').next()?.parse::<Ipv4Addr>().ok()?;
        Some(ip.to_string())
    })
}

pub async fn wifi_ip(app: &AppHandle, serial: &str) -> Result<Option<String>, AppError> {
    let output = run_adb_device_command(app, serial, "shell:ip addr show wlan0").await?;
    Ok(parse_wifi_ip(&output))
}

pub async fn status(
    app: &AppHandle,
    mode: ConnectionMode,
    ip: &str,
) -> Result<ConnectionStatus, AppError> {
    let rows = devices(app).await?;
    let tcp = if mode == ConnectionMode::Wireless && !ip.trim().is_empty() {
        match wireless_target(app, &rows, ip).await {
            Ok(device) => Some(device),
            Err(err) if err.code == ErrorCode::WirelessNotFound => None,
            Err(err) => return Err(err),
        }
    } else {
        None
    };
    let is_usb_connected = if let Some(device) = &tcp {
        rows.iter()
            .any(|row| row.state == DeviceState::Device && row.serial == device.identity)
    } else {
        match usb_target(app, &rows).await {
            Ok(_) => true,
            Err(err)
                if matches!(
                    err.code,
                    ErrorCode::UsbNotFound
                        | ErrorCode::NotPico
                        | ErrorCode::UsbOffline
                        | ErrorCode::UsbUnauthorized
                ) =>
            {
                false
            }
            Err(err) => return Err(err),
        }
    };
    Ok(ConnectionStatus {
        is_usb_connected,
        is_adb_tcp_connected: tcp.is_some(),
    })
}
