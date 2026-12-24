<h1>
  <img src="./icons/128x128.png" width="72" alt="Icon" valign="middle" />
  pico4u-vr-sleep-workaround
</h1>

Pico 4 Sleep Workaround is a Windows x64 desktop app that sends periodic wake signals to a PICO headset over ADB.

[日本語版（Japanese Version）はこちら](.github/README_ja.md)

## 🌟 Features

- Sends `input keyevent 224` every 10 seconds by default (1–3600 seconds).
- Supports USB and IPv4 Wi-Fi. Connect one PICO headset for automatic setup, or enter an exact wireless address and optional port.
- Can dim the display after a delay (default: 1 hour) and stop automatically (off by default). Set either delay to 0 to disable it. Timer changes apply to the next session.
- Supports English and Japanese, light and dark themes, automatic startup after reconnection, and background operation.

## 🔧 Prerequisites: Enable USB Debugging

Before using the tool, you must enable Developer Mode and USB Debugging on your Pico 4 Ultra:
1. On your headset, go to **Settings > General > About**.
2. Click **Software Version** 7 times to enable Developer Mode.
3. Go back to **Settings > Developer** and toggle **USB Debugging** to ON.

## 🚀 Setup & Usage

1. Download the latest release for your platform (Windows `nsis` / `msi` installers are provided).
2. Install and launch the application.
3. Connect the headset by USB and authorize the PC in the headset. Choose **Wired** or **Wireless**, then **Continue**.
4. For Wi-Fi, put both devices on the same trusted network. Run **Wireless Setup** before unplugging USB. This enables ADB on port 5555 until the headset restarts. For an existing connection, use **Manual IP Connection** (for example `192.168.1.20:5555`). Wireless operation requires a readable `ro.serialno`.
5. Select **START**. By default, closing the window leaves the app in the system tray. Click the tray icon to reopen it, or use **Quit** to exit.

**Stop before disconnecting.** The app saves the affected sleep and brightness settings in memory before changing them. If restoration fails, keep the app open, reconnect the same headset and start again to retry restoration. Quitting with an unreachable headset or terminating the process can leave settings changed.

## Build the Windows x64 installers

Use Node.js 24 LTS, stable Rust MSVC, Visual Studio C++ Build Tools and WebView2. The wrapper installs the pinned pnpm version locally.

```powershell
.\scripts\pnpm.ps1 install --frozen-lockfile
.\scripts\setup_adb.ps1  # Only when bin/ is missing ADB or its DLLs
.\scripts\pnpm.ps1 build --no-sign
```

For existing Windows platform tools, pass `-SourceDirectory 'C:\Android\platform-tools'` to `setup_adb.ps1`. Check that `LICENSES/NOTICE-ADB.txt` matches the ADB distribution. The NSIS and MSI installers are in `target/release/bundle/`.
