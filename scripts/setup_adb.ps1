param([string]$SourceDirectory)

$ErrorActionPreference = 'Stop'
$binDir = Join-Path $PSScriptRoot '..\bin'
$tempDir = $null
try {
    if (!$SourceDirectory) {
        $path = Join-Path ([IO.Path]::GetTempPath()) ([IO.Path]::GetRandomFileName())
        $tempDir = (New-Item -ItemType Directory -Path $path).FullName
        $archive = Join-Path $tempDir 'platform-tools.zip'
        Invoke-WebRequest -Uri 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile $archive
        Expand-Archive -LiteralPath $archive -DestinationPath $tempDir
        $SourceDirectory = Join-Path $tempDir 'platform-tools'
    }

    $files = @{
        'adb.exe' = 'adb-x86_64-pc-windows-msvc.exe'
        'AdbWinApi.dll' = 'AdbWinApi.dll'
        'AdbWinUsbApi.dll' = 'AdbWinUsbApi.dll'
    }
    foreach ($name in $files.Keys) {
        if (!(Test-Path -LiteralPath (Join-Path $SourceDirectory $name) -PathType Leaf)) {
            throw "Missing $name in $SourceDirectory"
        }
    }
    New-Item -ItemType Directory -Path $binDir -Force | Out-Null
    foreach ($name in $files.Keys) {
        Copy-Item -LiteralPath (Join-Path $SourceDirectory $name) -Destination (Join-Path $binDir $files[$name]) -Force
    }
    $notice = Join-Path $SourceDirectory 'NOTICE.txt'
    if (Test-Path -LiteralPath $notice -PathType Leaf) {
        Copy-Item -LiteralPath $notice -Destination (Join-Path $binDir 'adb-NOTICE.txt') -Force
    }
} finally {
    if ($tempDir -and (Test-Path -LiteralPath $tempDir)) {
        Remove-Item -LiteralPath $tempDir -Recurse -Force
    }
}
