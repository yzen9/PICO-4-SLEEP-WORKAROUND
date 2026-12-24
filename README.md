<h1>
  <img src="./icons/128x128.png" width="72" alt="Icon" valign="middle" />
  Pico 4 Sleep Workaround
</h1>

A small Windows app that stops your PICO headset from going to sleep, by sending it a periodic wake signal over ADB.

[日本語版（Japanese version）](.github/README_ja.md)

## 📸 Screenshots

| Choose a mode | Wireless setup | Ready | Running |
| :---: | :---: | :---: | :---: |
| <img src="./assets/screenshots/mode.png" width="200" alt="Connection mode selection" /> | <img src="./assets/screenshots/setup.png" width="200" alt="Wireless setup checklist" /> | <img src="./assets/screenshots/ready.png" width="200" alt="Ready to start" /> | <img src="./assets/screenshots/running.png" width="200" alt="Sleep prevention running" /> |

| Settings | More options | Light theme |
| :---: | :---: | :---: |
| <img src="./assets/screenshots/settings.png" width="200" alt="Settings panel" /> | <img src="./assets/screenshots/settings-options.png" width="200" alt="Settings options" /> | <img src="./assets/screenshots/running-light.png" width="200" alt="Light theme" /> |

## 🌟 Features

- **All PICO headsets**: the connected device is checked before anything is sent to it.
- **Keep-alive signal**: sends a wake signal every 10 seconds by default (configurable from 1 to 3600).
- **USB or Wi-Fi**: guided wireless setup, automatic reconnection, and recovery through a USB cable.
- **Settings restored**: the headset's screen timeout, stay-awake and brightness settings are put back when you stop.
- **Auto-dim**: lowers the screen brightness to the minimum after 1 hour by default (0 to disable).
- **Auto-stop**: stops after a chosen number of hours (off by default).
- **Background mode**: closing the window keeps sleep prevention running in the tray (can be turned off).
- **Auto-start**: optionally starts sleep prevention as soon as the app opens.
- **Single instance**: launching the app again brings back the existing window.
- **Liquid Glass design**: integrated title bar, dark, light and system themes.
- **Languages**: English and Japanese.

## 🔧 Prerequisites: enable USB debugging

1. On the headset, go to **Settings > General > About**.
2. Click **Software Version** 7 times to enable Developer Mode.
3. Go to **Settings > Developer** and turn **USB Debugging** on.

## 🚀 Setup and usage

1. Install the app with the Windows installer (`nsis` or `msi`) from the latest release.
2. Connect the headset to the PC with a USB cable and select **Allow** on the debugging prompt in the headset.
3. Choose a connection mode:
   - **Wired (USB)**: keep the cable plugged in.
   - **Wireless (Wi-Fi)**: run **Wireless Setup**, then unplug the cable. The PC and headset must be on the same network.
4. Press **START**.

> Wireless ADB is reset when the headset restarts. Plug the USB cable back in to re-enable it.

To quit completely while background mode is on, right-click the tray icon and choose **Quit**.

## 👨‍💻 For developers

See [CONTRIBUTING.md](./CONTRIBUTING.md) to set up the development environment and build from source.

## 📄 License

[MIT](./LICENSE). Based on the original work by ryium.
