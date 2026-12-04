$ErrorActionPreference = 'Stop'
$previewDir = Split-Path $PSScriptRoot -Parent
$studioDir = if ($env:RG_STUDIO_DIR) { $env:RG_STUDIO_DIR } else { 'D:\RoadGuard-AI-LocalTest\roadguard-studio-portable' }
function Test-Ready([string]$url) {
    try { return (Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3).StatusCode -eq 200 } catch { return $false }
}
function Wait-Ready([string]$url) {
    for ($attempt = 0; $attempt -lt 25; $attempt++) {
        if (Test-Ready $url) { return }
        Start-Sleep -Milliseconds 500
    }
    throw "Dịch vụ chưa sẵn sàng tại $url"
}
if (-not (Test-Ready 'http://127.0.0.1:38081/health')) { throw 'Hãy mở Docker Desktop và chạy stack rg-convergence-20261203.' }
if (-not (Test-Ready 'http://127.0.0.1:4177/')) {
    Start-Process node.exe -WorkingDirectory $previewDir -ArgumentList 'tools/supervisor-server.mjs','docker' -WindowStyle Hidden
}
if (-not (Test-Ready 'https://localhost:8744/')) {
    $env:RG_STUDIO_TARGET = 'docker'
    $studioScript = Join-Path $studioDir 'start-studio.ps1'
    Start-Process powershell.exe -WorkingDirectory $studioDir -ArgumentList '-NoProfile','-File',('"' + $studioScript + '"') -WindowStyle Hidden
}
Wait-Ready 'http://127.0.0.1:4177/'
Wait-Ready 'https://localhost:8744/'
$profileDir = Join-Path $env:LOCALAPPDATA 'RoadGuard\SupervisorDockerProfile'
$profileWindow = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.Contains($profileDir) -and $_.CommandLine -notmatch '--type=' } |
    Select-Object -First 1
if ($profileWindow -and $profileWindow.ExecutablePath) {
    Start-Process -FilePath $profileWindow.ExecutablePath -ArgumentList ('--user-data-dir="' + $profileDir + '"'),'http://127.0.0.1:4177/'
    exit 0
}
Set-Location -LiteralPath $previewDir
& node.exe tools/test-profile.mjs
exit $LASTEXITCODE
