import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

const errorsEn = {
  usb_not_found: {
    title: 'Headset not found via USB',
    hints: [
      'Reconnect the USB cable',
      'Make sure you are using a USB cable that supports data transfer',
      'Verify that Developer Mode and USB Debugging are enabled on the headset',
      'Note: USB ADB is disabled while the headset is in wireless ADB mode. If so, restart the headset.',
    ],
  },
  usb_unauthorized: {
    title: 'USB debugging not authorized',
    hints: [
      'Put on the headset and accept the "Allow USB debugging" prompt (checking "Always allow" is recommended)',
    ],
  },
  usb_offline: {
    title: 'Headset is offline',
    hints: ['Unplug and reconnect the USB cable', 'Wake up the headset from sleep'],
  },
  not_pico: {
    title: 'Unsupported device detected',
    hints: ['Make sure a PICO headset is connected'],
  },
  wifi_disabled: {
    title: 'Headset Wi-Fi is turned off',
    hints: [
      'Turn on Wi-Fi in the headset settings',
      'Connect to the same Wi-Fi network as this PC',
    ],
  },
  wifi_not_connected: {
    title: 'Headset is not connected to Wi-Fi',
    hints: ['Connect the headset to the same Wi-Fi network as this PC'],
  },
  tcpip_failed: {
    title: 'Failed to switch headset to wireless ADB mode',
    hints: ['Restart the headset and try again'],
  },
  wireless_refused: {
    title: 'Wireless connection refused',
    hints: [
      'Wireless ADB resets when the headset restarts. Connect via USB and run Wireless Setup again.',
    ],
  },
  wireless_unreachable: {
    title: 'Cannot reach the headset over the network',
    hints: [
      'Make sure the headset is powered on and awake',
      'Confirm the PC and headset are on the same Wi-Fi network (subnet)',
      'Check if the headset IP address has changed',
    ],
  },
  wireless_unauthorized: {
    title: 'Wireless ADB authentication failed',
    hints: ['Connect via USB and perform Wireless Setup again'],
  },
  wireless_not_found: {
    title: 'Wireless device not found',
    hints: [
      'Verify the target IP address',
      'Perform Wireless Setup via USB to enable wireless ADB',
    ],
  },
  adb_unavailable: {
    title: 'Could not start or reach the ADB server',
    hints: ['Check for conflicting ADB processes and restart the application'],
  },
  timeout: {
    title: 'Connection operation timed out',
    hints: ['Check your cable and network connection, then try again'],
  },
  already_running: {
    title: 'Sleep prevention is already running',
    hints: ['Stop sleep prevention before changing connection settings'],
  },
  invalid_ip: {
    title: 'Invalid IP address',
    hints: ['Enter a valid IPv4 address (e.g. 192.168.1.20)'],
  },
  multiple_pico: {
    title: 'Multiple PICO devices detected',
    hints: ['Disconnect other PICO headsets to continue'],
  },
  device_lost: {
    title: 'Connection to headset lost',
    hints: ['Check the headset cable or Wi-Fi connection'],
  },
  restore_failed: {
    title: 'Headset settings could not be restored',
    hints: [
      'Reconnect the same headset before starting again. Keep the app open to retain the saved settings.',
    ],
  },
  unknown: {
    title: 'An error occurred',
    hints: ['Check your connection and try again'],
  },
}

const errorsJa = {
  usb_not_found: {
    title: 'ヘッドセットがUSBで見つかりません',
    hints: [
      'USBケーブルを挿し直してください',
      'データ転送に対応したUSBケーブルを使用しているか確認してください',
      '開発者モードとUSBデバッグが有効か確認してください',
      '※ヘッドセットが無線ADBモード中の場合、USB側のADBが無効になります。その場合はヘッドセットを再起動してください',
    ],
  },
  usb_unauthorized: {
    title: 'USBデバッグが許可されていません',
    hints: [
      'ヘッドセットを被り、画面に表示されている「USBデバッグを許可」ダイアログで許可してください（「常に許可」を推奨）',
    ],
  },
  usb_offline: {
    title: 'ヘッドセットが応答していません',
    hints: ['USBケーブルを抜き差ししてください', 'ヘッドセットのスリープを解除してください'],
  },
  not_pico: {
    title: 'PICO 以外のデバイスが検出されました',
    hints: ['PICO ヘッドセットが接続されていることを確認してください'],
  },
  wifi_disabled: {
    title: 'ヘッドセットのWi-Fiがオフになっています',
    hints: [
      'ヘッドセットの設定でWi-Fiをオンにしてください',
      'PCと同じWi-Fiネットワークに接続してください',
    ],
  },
  wifi_not_connected: {
    title: 'ヘッドセットがWi-Fiに接続されていません',
    hints: ['ヘッドセットをPCと同じWi-Fiネットワークに接続してください'],
  },
  tcpip_failed: {
    title: '無線ADBの切り替えに失敗しました',
    hints: ['ヘッドセットを再起動してから再試行してください'],
  },
  wireless_refused: {
    title: '無線接続が拒否されました',
    hints: [
      'ヘッドセットを再起動すると無線ADBが無効になります。USBケーブルで再セットアップしてください',
    ],
  },
  wireless_unreachable: {
    title: 'ヘッドセットに到達できません',
    hints: [
      'ヘッドセットの電源が入っており、スリープしていないか確認してください',
      'PCとヘッドセットが同じWi-Fi（同一サブネット）にあるか確認してください',
      'IPアドレスが変更されていないか確認してください',
    ],
  },
  wireless_unauthorized: {
    title: '無線ADBの認証に失敗しました',
    hints: ['USBケーブルを接続して再度無線セットアップを実行してください'],
  },
  wireless_not_found: {
    title: '無線デバイスが見つかりません',
    hints: [
      'IPアドレスが正しいか確認してください',
      'USBケーブルで無線セットアップをやり直してください',
    ],
  },
  adb_unavailable: {
    title: 'ADBサーバーを起動できませんでした',
    hints: ['他のADBプロセスが競合していないか確認し、アプリを再起動してください'],
  },
  timeout: {
    title: '接続処理がタイムアウトしました',
    hints: ['ネットワーク状態やケーブル接続を確認して再試行してください'],
  },
  already_running: {
    title: 'スリープ回避が既に動作中です',
    hints: ['停止してから再試行してください'],
  },
  invalid_ip: {
    title: '無効なIPアドレスです',
    hints: ['正しいIPv4アドレスを入力してください（例: 192.168.1.20）'],
  },
  multiple_pico: {
    title: '複数のPICOデバイスが接続されています',
    hints: ['対象外のデバイスを切断してください'],
  },
  device_lost: {
    title: 'デバイスとの接続が切断されました',
    hints: ['ヘッドセットの接続状態を確認してください'],
  },
  restore_failed: {
    title: 'ヘッドセットの設定を復元できませんでした',
    hints: ['アプリを終了せずに同じヘッドセットを再接続してから、もう一度開始してください。'],
  },
  unknown: {
    title: 'エラーが発生しました',
    hints: ['接続を確認して再試行してください'],
  },
}

const resources = {
  en: {
    translation: {
      title: 'Pico 4 Sleep Workaround',
      desktop_required: 'Preview only. Open the Windows app to connect a headset.',
      close: 'Close',
      minimize: 'Minimize',
      logs_empty: 'No logs available.',
      starting: 'Starting…',
      stopping: 'Stopping…',
      timers_next_session: 'Timer changes take effect the next time you start.',
      btn_connect: 'Connect',
      btn_check_devices: 'Check Devices (USB)',
      btn_setup_wireless: 'Wireless Setup (Auto)',
      btn_connect_manual: 'Manual IP Connection',
      btn_stop_keep_alive: 'STOP',
      btn_start_keep_alive: 'START',
      status_running: 'RUNNING',
      status_stopped: 'STOPPED',
      log_checking_devices: 'Checking for connected devices...',
      log_wireless_init: 'Starting wireless setup...',
      log_wireless_complete: 'Wireless setup complete. You may now disconnect the USB cable.',
      wireless_status_loading: 'Setting up wireless connection...',
      wireless_status_success: 'Wireless setup complete! You can now unplug the USB cable.',
      wireless_status_error: 'Wireless setup failed. Please check the suggestions below.',
      wired_status_loading: 'Checking USB connection...',
      wired_status_success: 'USB device detected successfully!',
      wired_status_error: 'No USB device found. Please check your cable and try again.',
      prompt_enter_ip: 'IPv4 address (optional port)',
      manual_ip_desc: 'Use an existing wireless ADB connection on the same network.',
      log_connecting_manual: 'Connecting to {{ip}}...',
      log_stopped_loop: 'Sleep prevention stopped.',
      log_started_loop: 'Sleep prevention started (sending wake signal every {{interval}}s).',
      debug_mode: 'Debug Mode (Show event log)',
      auto_stop_label: 'Stop automatically after (hours)',
      auto_stop_note: '0 = never. The headset can then sleep again.',
      auto_start: 'Start keep alive when the app opens',
      close_to_tray: 'Closing keeps running in the tray',
      log_debug_enabled: 'Debug mode enabled.',
      log_debug_disabled: 'Debug mode disabled.',
      mode_wired: 'Wired (USB)',
      mode_wireless: 'Wireless (Wi-Fi)',
      btn_continue: 'Continue',
      btn_back: 'Back',
      btn_apply_changes: 'Apply Changes',
      settings_title: 'Settings',
      language_label: 'Language',
      theme_label: 'Theme',
      theme_light: 'Light',
      theme_dark: 'Dark',
      theme_system: 'System',
      status_checking: 'Looking for device...',
      cancel: 'Cancel',
      dim_setting_label: 'Auto-dim screen after (hours):',
      dim_setting_note: '0 disables dimming. Maximum: 168 hours.',
      keep_awake_interval_label: 'Wake signal interval (seconds):',
      keep_awake_interval_note:
        '1–3600 seconds. Long intervals can allow sleep or tracking resets.',
      tab_logs: 'Logs',
      auto_connect_wired: 'Reconnecting via USB... (Attempt {{attempt}}/3)',
      auto_connect_wireless: 'Reconnecting via Wireless ({{ip}})... (Attempt {{attempt}}/3)',
      log_auto_connect_success: 'Connected to {{ip}}.',
      auto_connect_failed_desc:
        'Could not reconnect to {{ip}}. Please follow the suggestions below.',
      btn_wireless_setup: 'Wireless Setup',
      btn_manual_setup: 'Set Up Manually',
      btn_try_again: 'Retry',
      setup_step_usb: 'USB connection',
      setup_step_authorized: 'USB debugging authorization',
      setup_step_pico: 'Verify PICO',
      setup_step_wifi: 'Wi-Fi enabled & IP address',
      setup_step_wireless: 'Wireless ADB connection',
      setup_already_wireless: 'Already connected wirelessly — setup is not needed.',
      details_toggle: 'Technical Details',
      step_mode: 'Mode',
      step_prepare: 'Setup',
      step_operate: 'Start',
      mode_select_heading: 'How would you like to connect?',
      mode_select_subheading: 'You can change the connection while stopped.',
      mode_wired_desc: 'Just plug in the cable. Most reliable',
      mode_wireless_desc: 'Requires USB connection only for initial setup',
      badge_recommended: 'Recommended',
      prepare_wireless_title: 'Wireless Setup',
      prepare_wired_title: 'Verify USB Connection',
      prepare_wireless_desc: 'Connect your headset to this PC via USB',
      prepare_wired_desc: 'Connect your headset to this PC via USB',
      chip_wireless_connected: 'Wireless',
      chip_wireless_connected_ip: 'Wireless · {{ip}}',
      chip_wired_connected: 'USB Connected',
      chip_disconnected: 'Disconnected',
      power_btn_start: 'START',
      power_btn_tap_to_stop: 'Tap to stop',
      power_btn_tap_to_start: 'Start sleep prevention',
      operate_running_desc: 'Sending wake signal every {{interval}}s',
      operate_elapsed: 'Elapsed {{time}}',
      operate_dim_after: 'Auto-dim after {{hours}}h',
      btn_change_connection: 'Change Connection',
      errors: errorsEn,
    },
  },
  ja: {
    translation: {
      title: 'Pico 4 Sleep Workaround',
      desktop_required: 'プレビューです。接続には Windows アプリを開いてください。',
      close: '閉じる',
      minimize: '最小化',
      logs_empty: 'ログはありません。',
      starting: '開始中…',
      stopping: '停止中…',
      timers_next_session: 'タイマーの変更は次回の開始時に反映されます。',
      btn_connect: '接続',
      btn_check_devices: 'デバイス確認 (USB)',
      btn_setup_wireless: '無線セットアップ (自動)',
      btn_connect_manual: 'IP手動接続',
      btn_stop_keep_alive: 'スリープ回避 停止',
      btn_start_keep_alive: 'スリープ回避 開始',
      status_running: '動作中',
      status_stopped: '停止中',
      log_checking_devices: '接続されたデバイスを確認中...',
      log_wireless_init: '無線セットアップを開始しています...',
      log_wireless_complete: '無線セットアップが完了しました。USBケーブルを外してください。',
      wireless_status_loading: '無線接続をセットアップ中...',
      wireless_status_success: '無線セットアップ完了！USBケーブルを外してください',
      wireless_status_error: '無線セットアップに失敗しました。以下の確認手順をお試しください。',
      wired_status_loading: 'USB接続を確認中...',
      wired_status_success: 'USBデバイスを検出しました！',
      wired_status_error: 'USBデバイスが見つかりません。ケーブルを確認して再試行してください',
      prompt_enter_ip: 'IPv4 アドレス（ポートは任意）',
      manual_ip_desc: '同じネットワーク上の設定済みの無線 ADB に接続します。',
      log_connecting_manual: '{{ip}} に接続中...',
      log_stopped_loop: 'スリープ回避を停止しました',
      log_started_loop: 'スリープ回避を開始しました（{{interval}}秒間隔で信号を送信）',
      debug_mode: 'デバッグモード（イベントログを表示）',
      auto_stop_label: '自動停止（時間後）',
      auto_stop_note: '0 = 停止しない',
      auto_start: '起動時に自動で開始',
      close_to_tray: '閉じてもトレイで実行を続ける',
      log_debug_enabled: 'デバッグモードを有効にしました。',
      log_debug_disabled: 'デバッグモードを無効にしました。',
      mode_wired: '有線 (USB)',
      mode_wireless: '無線 (Wi-Fi)',
      btn_continue: '次へ',
      btn_back: '戻る',
      btn_apply_changes: '変更を適用',
      settings_title: '設定',
      language_label: '言語',
      theme_label: 'テーマ',
      theme_light: 'ライト',
      theme_dark: 'ダーク',
      theme_system: 'システムに合わせる',
      status_checking: 'デバイスを探しています...',
      cancel: 'キャンセル',
      dim_setting_label: '自動画面暗転（時間後）:',
      dim_setting_note: '0で無効。最大168時間です。',
      keep_awake_interval_label: '信号の送信間隔（秒）:',
      keep_awake_interval_note:
        '1〜3600秒。間隔が長いとスリープやトラッキングのリセットが起こる場合があります。',
      tab_logs: 'ログ',
      auto_connect_wired: '有線で再接続中... (試行 {{attempt}}/3)',
      auto_connect_wireless: '無線({{ip}})で再接続中... (試行 {{attempt}}/3)',
      log_auto_connect_success: '{{ip}} に接続しました。',
      auto_connect_failed_desc: '{{ip}} に再接続できませんでした。以下の確認手順をお試しください。',
      btn_wireless_setup: '無線セットアップ',
      btn_manual_setup: '手動セットアップ',
      btn_try_again: '再試行',
      setup_step_usb: 'USB接続',
      setup_step_authorized: 'USBデバッグの許可',
      setup_step_pico: 'PICO を確認',
      setup_step_wifi: 'Wi-Fi 有効・IP取得',
      setup_step_wireless: '無線ADB接続確認',
      setup_already_wireless: '既に無線接続済みです。セットアップは不要です。',
      details_toggle: '詳細情報',
      step_mode: '接続方法',
      step_prepare: '準備',
      step_operate: '開始',
      mode_select_heading: 'どうやって接続しますか？',
      mode_select_subheading: '停止中に接続方法を変更できます。',
      mode_wired_desc: 'ケーブルでつなぐだけ。いちばん安定',
      mode_wireless_desc: '最初だけUSBで準備が必要です',
      badge_recommended: 'おすすめ',
      prepare_wireless_title: '無線接続の準備',
      prepare_wired_title: '有線接続の確認',
      prepare_wireless_desc: 'PCとヘッドセットをUSBでつないでください',
      prepare_wired_desc: 'ヘッドセットをUSBでPCに接続してください',
      chip_wireless_connected: '無線接続中',
      chip_wireless_connected_ip: '無線接続中 · {{ip}}',
      chip_wired_connected: 'USB接続中',
      chip_disconnected: '未接続',
      power_btn_start: '開始',
      power_btn_tap_to_stop: 'タップで停止',
      power_btn_tap_to_start: 'スリープ回避を開始',
      operate_running_desc: '{{interval}}秒ごとにスリープ回避信号を送信中',
      operate_elapsed: '経過 {{time}}',
      operate_dim_after: '{{hours}}時間後に画面を暗くする',
      btn_change_connection: '接続を変更',
      errors: errorsJa,
    },
  },
}

i18n.on('languageChanged', (language) => {
  if (typeof document !== 'undefined') document.documentElement.lang = language
})

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    supportedLngs: ['en', 'ja'],
    interpolation: {
      escapeValue: false,
    },
  })

export default i18n
