$ErrorActionPreference = "Stop"

# ============================================================
# PICO 4 SLEEP WORKAROUND - RELEASE v1.1.0
# Run from the repository root.
# Requires: Git, Node.js, GitHub CLI (gh), and built installers.
# ============================================================

$version = "1.1.0"
$tag = "v$version"
$releaseName = "PICO 4 Sleep Workaround v$version"
$repo = "yzen9/PICO-4-SLEEP-WORKAROUND"
$bundlePath = ".\src-tauri\target\release\bundle"

Write-Host "`n=== PICO 4 SLEEP WORKAROUND $tag ===" -ForegroundColor Cyan

# 1. Check tools and repository
Write-Host "`n[1/8] Checking environment..." -ForegroundColor Yellow

foreach ($tool in @("git", "node", "gh")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "Required command not found: $tool"
    }
}

if (-not (Test-Path ".git")) { throw "Run this script from the Git repository root." }
if (-not (Test-Path "package.json")) { throw "package.json not found." }

# 2. Synchronize versions
# Do not use 'npm version' here: it fails when package.json is already 1.1.0.
Write-Host "`n[2/8] Synchronizing project versions..." -ForegroundColor Yellow

if (Test-Path ".\scripts\sync-version.mjs") {
    node ".\scripts\sync-version.mjs"
    if ($LASTEXITCODE -ne 0) { throw "Version synchronization failed." }
} else {
    $currentVersion = (Get-Content ".\package.json" -Raw | ConvertFrom-Json).version
    if ($currentVersion -ne $version) {
        throw "package.json is $currentVersion, expected $version, and scripts/sync-version.mjs was not found."
    }
    Write-Host "Version already set to $version. No sync script found; skipping synchronization." -ForegroundColor DarkYellow
}

# 3. Write complete release notes
Write-Host "`n[3/8] Writing CHANGELOG.md..." -ForegroundColor Yellow

@'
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
'@ | Set-Content -Path ".\CHANGELOG.md" -Encoding UTF8

# 4. Verify version metadata
Write-Host "`n[4/8] Verifying project versions..." -ForegroundColor Yellow

$versionFiles = @(
    ".\package.json",
    ".\frontend\package.json",
    ".\tauri.conf.json"
)

foreach ($file in $versionFiles) {
    if (-not (Test-Path $file)) { throw "Expected version file not found: $file" }
}

$checks = [ordered]@{
    "package.json" = (Get-Content ".\package.json" -Raw | ConvertFrom-Json).version
    "frontend/package.json" = (Get-Content ".\frontend\package.json" -Raw | ConvertFrom-Json).version
    "tauri.conf.json" = (Get-Content ".\tauri.conf.json" -Raw | ConvertFrom-Json).version
}

foreach ($entry in $checks.GetEnumerator()) {
    Write-Host "$($entry.Key): $($entry.Value)"
    if ($entry.Value -ne $version) {
        throw "Version mismatch in $($entry.Key): expected $version, found $($entry.Value)."
    }
}

# Check Cargo package version, supporting either root Cargo.toml or src-tauri/Cargo.toml.
$cargoCandidates = @(".\Cargo.toml", ".\src-tauri\Cargo.toml") | Where-Object { Test-Path $_ }
$cargoChecked = $false

foreach ($cargoFile in $cargoCandidates) {
    $cargoText = Get-Content $cargoFile -Raw
    if ($cargoText -match '(?ms)^\[package\]\s*(.*?)(?=^\[|\z)') {
        $packageSection = $Matches[1]
        if ($packageSection -match '(?m)^\s*version\s*=\s*"([^"]+)"') {
            $cargoVersion = $Matches[1]
            Write-Host "$cargoFile package version: $cargoVersion"
            if ($cargoVersion -ne $version) {
                throw "Version mismatch in $cargoFile`: expected $version, found $cargoVersion."
            }
            $cargoChecked = $true
            break
        }
    }
}

if (-not $cargoChecked) {
    Write-Host "Cargo package version could not be verified automatically. Check Cargo.toml manually." -ForegroundColor DarkYellow
}

Write-Host "Version checks passed." -ForegroundColor Green

# 5. Commit and push source
Write-Host "`n[5/8] Committing and pushing source..." -ForegroundColor Yellow

git add -A
if ($LASTEXITCODE -ne 0) { throw "git add failed." }

git diff --cached --quiet
if ($LASTEXITCODE -eq 1) {
    git commit -m "release: publish PICO 4 Sleep Workaround v$version"
    if ($LASTEXITCODE -ne 0) { throw "git commit failed." }
} elseif ($LASTEXITCODE -eq 0) {
    Write-Host "No staged changes to commit." -ForegroundColor DarkYellow
} else {
    throw "Could not inspect staged changes."
}

git push origin main
if ($LASTEXITCODE -ne 0) { throw "git push origin main failed." }

# 6. Recreate tag safely
Write-Host "`n[6/8] Preparing release tag..." -ForegroundColor Yellow

$localTag = git tag -l $tag
if ($localTag) {
    git tag -d $tag
    if ($LASTEXITCODE -ne 0) { throw "Could not delete local tag $tag." }
}

$remoteTag = git ls-remote --tags origin "refs/tags/$tag"
if ($remoteTag) {
    Write-Host "Remote tag $tag already exists." -ForegroundColor DarkYellow
    $confirm = Read-Host "Replace the remote tag with the current main commit? Type YES to continue"
    if ($confirm -ne "YES") { throw "Stopped. Existing remote tag was not changed." }

    git push origin --delete $tag
    if ($LASTEXITCODE -ne 0) { throw "Could not delete remote tag $tag." }
}

git tag -a $tag -m "Release $releaseName"
if ($LASTEXITCODE -ne 0) { throw "Could not create tag $tag." }

git push origin $tag
if ($LASTEXITCODE -ne 0) { throw "Could not push tag $tag." }

# 7. Find installers
Write-Host "`n[7/8] Searching for Windows installers..." -ForegroundColor Yellow

if (-not (Test-Path $bundlePath)) {
    throw "Build folder not found: $bundlePath. Build the application first."
}

$assets = @(
    Get-ChildItem $bundlePath -Recurse -File |
    Where-Object { $_.Extension -in ".exe", ".msi" }
)

if ($assets.Count -eq 0) {
    throw "No .exe or .msi installers found under $bundlePath."
}

$assets | Select-Object Name, Length, FullName | Format-Table -AutoSize

# 8. Publish/update GitHub Release
Write-Host "`n[8/8] Publishing GitHub Release..." -ForegroundColor Yellow

gh release view $tag --repo $repo *> $null
$releaseExists = ($LASTEXITCODE -eq 0)

if ($releaseExists) {
    gh release edit $tag --repo $repo --title $releaseName --notes-file ".\CHANGELOG.md"
    if ($LASTEXITCODE -ne 0) { throw "Could not update existing GitHub Release." }

    gh release upload $tag --repo $repo --clobber @($assets.FullName)
    if ($LASTEXITCODE -ne 0) { throw "Could not upload release assets." }
} else {
    gh release create $tag --repo $repo --title $releaseName --notes-file ".\CHANGELOG.md" @($assets.FullName)
    if ($LASTEXITCODE -ne 0) { throw "Could not create GitHub Release." }
}

Write-Host "`n============================================" -ForegroundColor Green
Write-Host " RELEASE $tag PUBLISHED / UPDATED" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host "Repository: $repo"
Write-Host "Branch: main"
Write-Host "Tag: $tag"
Write-Host "Release: $releaseName"
Write-Host "Installer assets: $($assets.Count)"
Write-Host "============================================`n" -ForegroundColor Green

gh release view $tag --repo $repo
