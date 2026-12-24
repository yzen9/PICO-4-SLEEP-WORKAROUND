# 🚀 Pico 4 Sleep Workaround 1.0.0 - 24 DEC 2026

```diff
Added:
+ Added restoration warnings, inline Wi-Fi address entry and keyboard-accessible settings.
+ Added offline provisioning from an existing Windows platform-tools directory.

Updated:
+ Reduced status polling to one device listing per refresh and grouped headset setting reads.
+ Kept elapsed time, active timers and debug state consistent after reopening from the tray.
+ Added release tag validation to the Windows publishing workflow.

Fixed:
+ Prevented unsafe dimming, incorrect setting deletion and competing stop timers.
+ Rejected ambiguous headset selection and guarded wireless commands with ro.serialno.
+ Preserved custom ports and prevented manual connection failures from reconfiguring USB.
+ Fixed startup races, failed setting saves and lost error details.
+ Restored sidecar placement beside local Windows builds on newer Cargo layouts.

Removed:
- Removed unused WebView shell permissions, template assets and placeholder icon scripts.
- Removed test suites, Vitest, development-only workflows and unused release assets.
```

**Mise à jour**

```bash
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/pnpm.ps1 install --frozen-lockfile
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/pnpm.ps1 build --no-sign
```

Windows x64: follow the [build instructions](README.md#build-the-windows-x64-installers) to provision ADB before building if `bin/` is missing. Stop the session, quit from the tray, run one installer from `target/release/bundle/`, then reopen the app. Existing settings are retained; no migration is required. Wireless mode requires a readable headset serial number.

# 🚀 PICO 4 SLEEP WORKAROUND V1.0.0 - 24 DEC

```diff
Added:
+ Added le design « Liquid Glass » et une barre de titre intégrée
+ Added le mode arrière-plan : la fenêtre se ferme, l'anti-veille continue
+ Added le démarrage automatique de l'anti-veille à l'ouverture
+ Added l'arrêt automatique après un nombre d'heures
+ Added la reconnexion Wi-Fi et la réactivation par câble USB
+ Added la restauration des réglages du casque à l'arrêt
+ Added une seule instance de l'application à la fois

Updated:
+ Updated la compatibilité : tous les casques PICO
+ Updated l'intervalle par défaut : 10 secondes au lieu de 3
+ Updated les vérifications : espacées et suspendues quand la fenêtre est réduite
+ Updated la compilation, réglée pour un binaire plus léger
+ Updated les installeurs : Pico 4 Sleep Workaround 1.0.0

Fixed:
+ Fixed les modes USB et Wi-Fi qui refusaient certains casques
+ Fixed le démarrage d'ADB trop court sous Windows
+ Fixed le signal anti-veille envoyé seulement après la mise en veille
+ Fixed la luminosité bloquée au minimum après l'arrêt
+ Fixed le bouton Stop bloqué par les vérifications

Removed:
- Removed la limitation au PICO 4 Ultra
- Removed la barre de titre Windows
```
