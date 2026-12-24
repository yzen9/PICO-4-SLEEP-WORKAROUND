# 🚀 PICO 4 SLEEP WORKAROUND V1.1.0 - DECEMBER 24, 2026

```diff
Added:
+ Manual Wi-Fi connection with custom port support
+ Warning when headset settings restoration fails
+ Settings and numeric value validation
+ Keyboard navigation and Escape key support for closing settings
+ Support for offline ADB installation

Updated:
+ Optimized the anti-sleep engine and background tasks
+ Reduced unnecessary ADB requests and checks
+ Reduced JavaScript asset size by 11.7%
+ Improved USB and Wi-Fi connection handling
+ Improved settings backup and restoration
+ Improved the user interface and English and Japanese translations
+ Strengthened application security and permissions
+ Optimized Windows builds and distribution
+ Complete cleanup of the architecture and source code

Fixed:
+ Fixed an issue where screen brightness could remain stuck at minimum
+ Fixed incorrect deletion of headset settings
+ Fixed conflicts between manual and automatic shutdown
+ Fixed incorrect headset selection when multiple PICO devices are connected
+ Fixed commands being sent to reassigned IP addresses
+ Fixed custom Wi-Fi ports being lost
+ Fixed anti-sleep automatic startup issues
+ Fixed the session duration counter resetting after restoration from the system tray
+ Fixed settings backup errors
+ Fixed incorrect or missing error messages
+ Fixed ADB integration issues with newer Cargo versions

Removed:
- Removed test files and their dependencies
- Removed unused system permissions
- Removed dead code, duplicated code, and unnecessary comments
- Removed outdated graphical assets and scripts
- Removed unnecessary debugging files, caches, and build artifacts
```

## Updating

1. Stop the anti-sleep feature.
2. Completely exit the application from the system tray.
3. Install **PICO 4 Sleep Workaround 1.1.0.exe** or **PICO 4 Sleep Workaround 1.1.0.msi**.
4. Launch the application again.

Existing settings are preserved. No ADB reinstallation or configuration migration is required.
