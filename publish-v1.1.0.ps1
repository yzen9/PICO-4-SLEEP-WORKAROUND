# PICO 4 Sleep Workaround v1.1.0 - clean GitHub publisher (fixed)
# Run from repository root, or pass -ProjectRoot.
# Builds the app, keeps generated files out of Git, and uploads ONLY the NSIS EXE.

[CmdletBinding()]
param(
    [string]$ProjectRoot = (Get-Location).Path,
    [switch]$SkipBuild,
    [switch]$PublishImmediately
)

$ErrorActionPreference = "Stop"
$Tag = "v1.1.0"
$Version = "1.1.0"
$ReleaseAssetName = "Pico.4.Sleep.Workaround.1.1.0.exe"

function Fail([string]$Message) {
    Write-Host "`nERROR: $Message" -ForegroundColor Red
    exit 1
}
function Require-Command([string]$Name) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        Fail "Commande introuvable : $Name"
    }
}
function Run([string]$File, [string[]]$Arguments) {
    Write-Host "`n> $File $($Arguments -join ' ')" -ForegroundColor Cyan
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) {
        Fail "La commande a échoué (code $LASTEXITCODE) : $File"
    }
}

try {
    $ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
    Set-Location $ProjectRoot

    foreach ($cmd in @("git", "node", "pnpm", "gh")) { Require-Command $cmd }

    if (-not (Test-Path ".git")) { Fail "Ce dossier n'est pas la racine d'un dépôt Git." }
    foreach ($file in @("package.json", "Cargo.toml", "tauri.conf.json")) {
        if (-not (Test-Path $file)) { Fail "Fichier requis introuvable : $file" }
    }
    Run "gh" @("auth", "status")

    $rootPackage = Get-Content "package.json" -Raw | ConvertFrom-Json
    if ($rootPackage.version -ne $Version) {
        Fail "package.json indique '$($rootPackage.version)' au lieu de $Version."
    }

    # Ignore generated artifacts. Existing local build folders are not deleted.
    $ignoreEntries = @(
        "node_modules/",
        "frontend/node_modules/",
        "target/",
        "src-tauri/target/",
        "dist/",
        "build/",
        "out/",
        ".release-staging/",
        "*.log",
        "*.tmp",
        ".DS_Store",
        "Thumbs.db"
    )
    $gitignorePath = Join-Path $ProjectRoot ".gitignore"
    $existingIgnore = if (Test-Path $gitignorePath) { Get-Content $gitignorePath } else { @() }
    $newIgnore = @($existingIgnore)
    foreach ($entry in $ignoreEntries) {
        if ($newIgnore -notcontains $entry) { $newIgnore += $entry }
    }
    Set-Content -Path $gitignorePath -Value $newIgnore -Encoding utf8

    # Exclude test/build artifacts from GitHub auto-generated source archives.
    # This does not delete files from the repository or its history.
    $attributeEntries = @(
        "tests/ export-ignore",
        "test/ export-ignore",
        "**/tests/ export-ignore",
        "**/test/ export-ignore",
        "**/*.test.* export-ignore",
        "**/*.spec.* export-ignore",
        "**/__tests__/ export-ignore",
        "target/ export-ignore",
        "dist/ export-ignore",
        "build/ export-ignore",
        "node_modules/ export-ignore"
    )
    $attributesPath = Join-Path $ProjectRoot ".gitattributes"
    $existingAttributes = if (Test-Path $attributesPath) { Get-Content $attributesPath } else { @() }
    $newAttributes = @($existingAttributes)
    foreach ($entry in $attributeEntries) {
        if ($newAttributes -notcontains $entry) { $newAttributes += $entry }
    }
    Set-Content -Path $attributesPath -Value $newAttributes -Encoding utf8

    if (-not $SkipBuild) {
        Write-Host "`nCompilation Tauri de la version $Version..." -ForegroundColor Yellow
        Run "pnpm" @("install", "--frozen-lockfile")
        Run "pnpm" @("tauri", "build")
    }

    # Tauri NSIS installer path. Do not select the raw app executable or MSI.
    $nsisDir = Join-Path $ProjectRoot "target\release\bundle\nsis"
    if (-not (Test-Path $nsisDir)) {
        Fail "Dossier NSIS introuvable : $nsisDir"
    }

    $expectedInstaller = Get-ChildItem -LiteralPath $nsisDir -Filter "*.exe" -File |
        Where-Object { $_.Name -match '1\.1\.0' -and $_.Name -match 'setup' } |
        Sort-Object LastWriteTimeUtc -Descending |
        Select-Object -First 1

    if (-not $expectedInstaller) {
        Fail "Installateur NSIS EXE version 1.1.0 introuvable. Aucun asset ne sera envoyé."
    }
    if ($expectedInstaller.Length -lt 1MB) {
        Fail "L'installateur est anormalement petit ($($expectedInstaller.Length) octets)."
    }

    # Stage outside the repository so it can never be picked up by git add -A.
    $stagingDir = Join-Path $env:TEMP "Pico4SleepWorkaround-release-v1.1.0"
    New-Item -ItemType Directory -Path $stagingDir -Force | Out-Null
    $releaseExe = Join-Path $stagingDir $ReleaseAssetName
    Copy-Item -LiteralPath $expectedInstaller.FullName -Destination $releaseExe -Force

    Write-Host "`nInstallateur validé :" -ForegroundColor Green
    Write-Host "  $($expectedInstaller.FullName)"
    Write-Host "  Taille : $([math]::Round($expectedInstaller.Length / 1MB, 2)) MB"
    Write-Host "  Asset : $ReleaseAssetName"

    # Clean up the accidentally staged file from the previous script run, if present.
    & git reset -- ".release-staging"
    if ($LASTEXITCODE -ne 0) { Fail "Impossible de retirer l'ancien staging de l'index Git." }
    & git rm -r --cached --ignore-unmatch ".release-staging"
    if ($LASTEXITCODE -ne 0) { Fail "Impossible de retirer .release-staging de l'index Git." }

    Run "git" @("add", "-A")

    $staged = @(& git diff --cached --name-only)
    if ($LASTEXITCODE -ne 0) { Fail "Impossible de vérifier les changements Git." }

    $forbidden = @($staged | Where-Object {
        $_ -match '(^|/)(target|node_modules|dist|build|\.release-staging)(/|$)' -or
        $_ -match '\.(exe|msi|dll|pdb|obj|o|lib|a|log)$'
    })
    if ($forbidden.Count -gt 0) {
        Write-Host ($forbidden -join "`n") -ForegroundColor Red
        Fail "Des fichiers de build sont encore staged. Rien ne sera poussé."
    }

    if ($staged.Count -gt 0) {
        Run "git" @("commit", "-m", "chore: prepare v$Version release")
    } else {
        Write-Host "Aucun changement source/configuration à committer."
    }

    $branch = (& git branch --show-current).Trim()
    if (-not $branch) { Fail "Impossible de déterminer la branche Git courante." }
    Run "git" @("push", "-u", "origin", $branch)

    # Never force-move an existing tag automatically.
    $tagCommit = (& git rev-parse "$Tag^{commit}" 2>$null)
    if ($LASTEXITCODE -ne 0) {
        Run "git" @("tag", "-a", $Tag, "-m", "PICO 4 Sleep Workaround $Version")
        $tagCommit = (& git rev-parse "$Tag^{commit}").Trim()
    } else {
        $tagCommit = $tagCommit.Trim()
    }
    $headCommit = (& git rev-parse HEAD).Trim()
    if ($tagCommit -ne $headCommit) {
        Fail "Le tag $Tag ne pointe pas sur HEAD. Le script refuse de déplacer/forcer le tag automatiquement."
    }
    Run "git" @("push", "origin", $Tag)

    & gh release view $Tag *> $null
    $releaseExists = ($LASTEXITCODE -eq 0)
    if (-not $releaseExists) {
        Run "gh" @("release", "create", $Tag, "--title", "PICO 4 Sleep Workaround $Version", "--notes", "PICO 4 Sleep Workaround $Version", "--draft")
    }

    # Upload exactly one asset: the versioned NSIS installer EXE.
    Run "gh" @("release", "upload", $Tag, $releaseExe, "--clobber")

    if ($PublishImmediately) {
        Run "gh" @("release", "edit", $Tag, "--draft=false")
    } else {
        Write-Host "`nRelease mise à jour en brouillon. Après vérification, publie avec :" -ForegroundColor Yellow
        Write-Host "gh release edit $Tag --draft=false" -ForegroundColor Cyan
    }

    Write-Host "`nTerminé. Un seul asset a été uploadé : $ReleaseAssetName" -ForegroundColor Green
    Write-Host "Aucun MSI, EXE intermédiaire ou fichier de build n'a été ajouté à la release."
}
catch {
    Write-Host "`nERREUR : $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
