use std::time::Duration;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::time::timeout;

const ADB_PORT: u16 = 5037;
const TIMEOUT: Duration = Duration::from_secs(12);

/// Windows retries a refused localhost connect for ~2 s: bound every attempt.
async fn try_server() -> Option<TcpStream> {
    timeout(
        Duration::from_millis(400),
        TcpStream::connect(("127.0.0.1", ADB_PORT)),
    )
    .await
    .ok()?
    .ok()
}

async fn read_adb_status<R: AsyncRead + Unpin>(
    stream: &mut R,
    context: &str,
) -> Result<(), String> {
    let mut status = [0u8; 4];
    stream
        .read_exact(&mut status)
        .await
        .map_err(|e| format!("ADB {context}: failed to read status: {e}"))?;

    match &status {
        b"OKAY" => Ok(()),
        b"FAIL" => {
            let mut length = [0u8; 4];
            stream
                .read_exact(&mut length)
                .await
                .map_err(|e| format!("ADB {context}: failed to read failure reason length: {e}"))?;

            if !length.iter().all(u8::is_ascii_hexdigit) {
                return Err(format!(
                    "ADB {context}: invalid failure reason length: {length:?}"
                ));
            }
            let length = std::str::from_utf8(&length)
                .ok()
                .and_then(|s| usize::from_str_radix(s, 16).ok())
                .ok_or_else(|| format!("ADB {context}: invalid failure reason length"))?;

            let mut reason = vec![0u8; length];
            stream
                .read_exact(&mut reason)
                .await
                .map_err(|e| format!("ADB {context}: failed to read failure reason body: {e}"))?;

            let reason = String::from_utf8_lossy(&reason);
            let reason = if reason.is_empty() {
                "no failure reason provided"
            } else {
                &reason
            };
            Err(format!("ADB {context} rejected: {reason}"))
        }
        _ => Err(format!("ADB {context}: unexpected status: {status:?}")),
    }
}

async fn request(stream: &mut TcpStream, command: &str) -> Result<(), String> {
    let len = u16::try_from(command.len()).map_err(|_| "ADB request too long")?;
    stream
        .write_all(format!("{len:04x}{command}").as_bytes())
        .await
        .map_err(|e| e.to_string())?;
    read_adb_status(stream, command).await
}

async fn read_host_reply(stream: &mut (impl AsyncRead + Unpin)) -> Result<String, String> {
    let mut length = [0; 4];
    stream
        .read_exact(&mut length)
        .await
        .map_err(|e| e.to_string())?;
    if !length.iter().all(u8::is_ascii_hexdigit) {
        return Err("Invalid ADB response length".into());
    }
    let len = usize::from_str_radix(std::str::from_utf8(&length).map_err(|e| e.to_string())?, 16)
        .map_err(|e| e.to_string())?;
    let mut data = vec![0; len];
    stream
        .read_exact(&mut data)
        .await
        .map_err(|e| e.to_string())?;
    String::from_utf8(data).map_err(|e| e.to_string())
}

pub async fn run_adb_host_command(app: &AppHandle, command: &str) -> Result<String, String> {
    timeout(TIMEOUT, async {
        let mut stream = connect_adb(app).await?;
        request(&mut stream, command).await?;
        read_host_reply(&mut stream).await
    })
    .await
    .map_err(|_| "ADB host command timed out".to_string())?
}

async fn read_device_reply(stream: impl AsyncRead + Unpin) -> Result<String, String> {
    // All supported commands return short text, never an open-ended shell stream.
    const LIMIT: u64 = 64 * 1024;
    let mut output = String::new();
    stream
        .take(LIMIT + 1)
        .read_to_string(&mut output)
        .await
        .map_err(|e| e.to_string())?;
    if output.len() as u64 > LIMIT {
        return Err("ADB device response too large".into());
    }
    Ok(output)
}

pub async fn run_adb_device_command(
    app: &AppHandle,
    serial: &str,
    command: &str,
) -> Result<String, String> {
    timeout(TIMEOUT, async {
        let mut stream = connect_adb(app).await?;
        request(&mut stream, &format!("host:transport:{serial}")).await?;
        request(&mut stream, command).await?;
        read_device_reply(stream).await
    })
    .await
    .map_err(|_| "ADB device command timed out".to_string())?
}

async fn connect_adb(app: &AppHandle) -> Result<TcpStream, String> {
    if let Some(stream) = try_server().await {
        return Ok(stream);
    }
    let state = app.state::<crate::state::AppState>();
    let _guard = state.adb_start.lock().await;
    if state.exiting.load(std::sync::atomic::Ordering::Acquire) {
        return Err("ADB server unavailable".into());
    }
    if let Some(stream) = try_server().await {
        return Ok(stream);
    }
    // Foreground mode gives us a concrete child handle. start-server daemonizes,
    // so a boolean cannot safely identify which process to terminate at exit.
    if let Some(child) = state.adb_child.lock().unwrap().take() {
        let _ = child.kill();
    }
    let (mut events, child) = app
        .shell()
        .sidecar("adb")
        .map_err(|e| format!("Failed to start ADB server: {e}"))?
        .args(["server", "nodaemon"])
        .spawn()
        .map_err(|e| format!("Failed to start ADB server: {e}"))?;
    *state.adb_child.lock().unwrap() = Some(child);
    tokio::spawn(async move { while events.recv().await.is_some() {} });
    for _ in 0..50 {
        tokio::time::sleep(Duration::from_millis(100)).await;
        if let Some(stream) = try_server().await {
            return Ok(stream);
        }
    }
    Err("Failed to start ADB server".into())
}
