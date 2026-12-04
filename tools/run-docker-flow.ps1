param(
    [switch]$Demo,
    [switch]$PrepareRoute,
    [guid]$ResumeProject = [guid]::Empty,
    [guid]$ResumeDataset = [guid]::Empty
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$env:RG_SUP_ENV = 'docker'
$env:RG_PREPARE_ROUTE = if ($PrepareRoute) { '1' } else { '0' }
if ($Demo) { $env:RG_SHOW_DEMO = '1' } else { Remove-Item Env:RG_SHOW_DEMO -ErrorAction SilentlyContinue }
function Run-Stage([string]$file) {
    $evidence = @()
    & node.exe node_modules/@playwright/test/cli.js test --config playwright.supervisor.config.ts $file | ForEach-Object {
        Write-Host $_
        if ($_ -match 'LOCAL_') { $evidence += $_ }
    }
    if ($LASTEXITCODE -ne 0) { throw "Playwright chưa đạt ở $file" }
    return ($evidence -join ' ')
}
function Get-Id([string]$text, [string]$key) {
    if ($text -match ("\b" + $key + '=([0-9a-fA-F-]{36})\b')) { return $Matches[1] }
    throw "Thiếu ID đã xác minh cho $key"
}
$resume = $ResumeProject -ne [guid]::Empty -or $ResumeDataset -ne [guid]::Empty
if ($resume -and ($PrepareRoute -or $ResumeProject -eq [guid]::Empty -or $ResumeDataset -eq [guid]::Empty)) {
    throw 'Truyền cả ResumeProject và ResumeDataset khi tiếp tục một lượt đã nộp.'
}
Remove-Item Env:RG_LOCAL_PROJECT,Env:RG_LOCAL_TASK,Env:RG_LOCAL_DATASET -ErrorAction SilentlyContinue
if ($resume) {
    $env:RG_LOCAL_PROJECT = $ResumeProject.ToString()
    $env:RG_LOCAL_DATASET = $ResumeDataset.ToString()
} else {
    $foundation = Run-Stage 'local-workflow.spec.ts'
    if ($PrepareRoute) { return }
    $env:RG_LOCAL_PROJECT = Get-Id $foundation 'LOCAL_PROJECT'
    $env:RG_LOCAL_TASK = Get-Id $foundation 'TASK'
}
$flight = Run-Stage 'local-flight.spec.ts'
$env:RG_LOCAL_DATASET = Get-Id $flight 'LOCAL_DATASET'
Run-Stage 'local-repair.spec.ts' | Out-Null
