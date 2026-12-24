// Builds, then renames the installers to "Pico 4 Sleep Workaround 1.0.0.exe" / ".msi".
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, renameSync } from 'node:fs'

const cli = 'node_modules/@tauri-apps/cli/tauri.js'
const args = process.argv.slice(2)
const { status } = spawnSync(process.execPath, [cli, 'build', ...args], { stdio: 'inherit' })
if (status !== 0) process.exit(status ?? 1)

for (const kind of ['nsis', 'msi']) {
  const dir = `target/release/bundle/${kind}`
  if (!existsSync(dir)) continue
  for (const file of readdirSync(dir)) {
    const name = file.replace(/_(\d+\.\d+\.\d+)_.*(\.(exe|msi))$/, ' $1$2')
    if (name === file) continue
    renameSync(`${dir}/${file}`, `${dir}/${name}`)
    console.log(`Installer: ${dir}/${name}`)
  }
}
