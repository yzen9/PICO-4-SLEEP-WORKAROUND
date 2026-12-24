import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const { productName, version } = JSON.parse(readFileSync('tauri.conf.json', 'utf8'))
const profile = args.includes('--debug') ? 'debug' : 'release'
const target = args.indexOf('--target')
const bundle = join(process.env.CARGO_TARGET_DIR || 'target', target < 0 ? '' : args[target + 1], profile, 'bundle')
const installers = [
  ['nsis', 'x64-setup.exe', 'exe'],
  ['msi', 'x64_en-US.msi', 'msi'],
].map(([kind, suffix, ext]) => {
  const source = join(bundle, kind, `${productName}_${version}_${suffix}`)
  const destination = join(bundle, kind, `${productName} ${version}.${ext}`)
  return { source, destination, previous: statSync(source, { throwIfNoEntry: false })?.mtimeMs }
})

const cli = 'node_modules/@tauri-apps/cli/tauri.js'
const { status, error } = spawnSync(process.execPath, [cli, 'build', ...args], { stdio: 'inherit' })
if (error) throw error
if (status !== 0) process.exit(status ?? 1)

// Leave older versions, other architectures and bundles omitted by --bundles untouched.
for (const { source, destination, previous } of installers) {
  if (!existsSync(source) || statSync(source).mtimeMs === previous) continue
  renameSync(source, destination)
  console.log(`Installer: ${destination}`)
}
