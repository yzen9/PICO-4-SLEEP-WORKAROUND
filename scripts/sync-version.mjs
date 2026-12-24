import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const paths = {
  pkg: resolve(root, 'package.json'),
  frontend: resolve(root, 'frontend/package.json'),
  tauri: resolve(root, 'tauri.conf.json'),
  cargo: resolve(root, 'Cargo.toml'),
  lock: resolve(root, 'Cargo.lock'),
};

try {
  const pkg = JSON.parse(readFileSync(paths.pkg, 'utf8'));
  const newVersion = pkg.version;
  console.log(`Syncing version: ${newVersion}...`);

  const lock = readFileSync(paths.lock, 'utf8');
  const appVersion = /^name = "pico4u-vr-sleep-workaround"\r?\nversion = "[^"]+"/m;
  if (!appVersion.test(lock)) throw new Error('Application entry missing from Cargo.lock');
  const frontendPkg = JSON.parse(readFileSync(paths.frontend, 'utf8'));
  frontendPkg.version = newVersion;
  writeFileSync(paths.frontend, JSON.stringify(frontendPkg, null, 2) + '\n');
  console.log(`✓ frontend/package.json updated`);

  // WiX MSI explicitly forbids non-numeric build identifiers like -rc1
  const tauriVersion = newVersion.split(/[-+]/)[0];
  const tauri = JSON.parse(readFileSync(paths.tauri, 'utf8'));
  tauri.version = tauriVersion;
  writeFileSync(paths.tauri, JSON.stringify(tauri, null, 2) + '\n');
  console.log(`✓ tauri.conf.json updated to ${tauriVersion}`);

  let cargo = readFileSync(paths.cargo, 'utf8');
  cargo = cargo.replace(/^(version\s*=\s*")([^"]*)(")/m, `$1${newVersion}$3`);
  writeFileSync(paths.cargo, cargo);
  writeFileSync(paths.lock, lock.replace(appVersion, entry => entry.replace(/version = "[^"]+"/, `version = "${newVersion}"`)));
  console.log('Cargo.toml and Cargo.lock updated');

} catch (err) {
  console.error("Error syncing versions:", err);
  process.exit(1);
}
