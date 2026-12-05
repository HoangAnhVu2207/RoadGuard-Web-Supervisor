param(
    [switch]$Demo,
    [switch]$PrepareRoute,
    [guid]$ResumeProject = [guid]::Empty,
    [guid]$ResumeTask = [guid]::Empty,
    [guid]$ResumeDataset = [guid]::Empty,
    [guid]$ResumeRepairPackage = [guid]::Empty,
    [guid]$ResumeRepairItem = [guid]::Empty,
    [string]$EvidenceDirectory = (Join-Path $env:TEMP 'RoadGuardSupDocker')
)
$ErrorActionPreference = 'Stop'
$existingProject = $ResumeProject -ne [guid]::Empty
$existingTask = $ResumeTask -ne [guid]::Empty
$existingDataset = $ResumeDataset -ne [guid]::Empty
$existingPackage = $ResumeRepairPackage -ne [guid]::Empty
$existingItem = $ResumeRepairItem -ne [guid]::Empty
$resume = $existingProject -or $existingTask -or $existingDataset -or $existingPackage -or $existingItem
if ($resume -and ($PrepareRoute -or !$existingProject -or $existingTask -eq $existingDataset -or
    $existingPackage -ne $existingItem -or ($existingItem -and !$existingDataset))) {
    throw 'Để chạy tiếp, truyền ResumeProject và một trong ResumeTask hoặc ResumeDataset. Với hạng mục đã lập, dùng cả ResumeRepairPackage và ResumeRepairItem cùng ResumeDataset.'
}

$evidencePath = [IO.Path]::GetFullPath((Join-Path $EvidenceDirectory ([guid]::NewGuid().ToString())))
New-Item -Path $evidencePath -ItemType Directory | Out-Null

function Run-Stage([string]$file,[string]$stage) {
    $evidence = @()
    & node.exe node_modules/@playwright/test/cli.js test --config playwright.supervisor.config.ts $file --output (Join-Path $evidencePath $stage) | ForEach-Object {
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
$variables = @{
    RG_SUP_ENV = 'docker'
    RG_SHOW = $null
    RG_SHOW_DEMO = $(if ($Demo) { '1' })
    RG_PREPARE_PROJECT = $null
    RG_PREPARE_ROUTE = $(if ($PrepareRoute) { '1' })
    RG_LOCAL_PREPARED_PROJECT = $null
    RG_LOCAL_PROJECT = $(if ($existingProject) { $ResumeProject.ToString() })
    RG_LOCAL_TASK = $(if ($existingTask) { $ResumeTask.ToString() })
    RG_LOCAL_DATASET = $(if ($existingDataset) { $ResumeDataset.ToString() })
    RG_LOCAL_REPAIR_PACKAGE = $(if ($existingPackage) { $ResumeRepairPackage.ToString() })
    RG_LOCAL_REPAIR_ITEM = $(if ($existingItem) { $ResumeRepairItem.ToString() })
    RG_LOCAL_REPAIR_DETECTION = $null
}
$previous = @{}
Push-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
try {
    foreach ($name in $variables.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name)
        [Environment]::SetEnvironmentVariable($name,$variables[$name])
    }
    Write-Host "Bằng chứng kiểm thử tại $evidencePath"
    if (!$resume) {
        $foundation = Run-Stage 'local-workflow.spec.ts' 'foundation'
        if ($PrepareRoute) { return }
        $env:RG_LOCAL_PROJECT = Get-Id $foundation 'LOCAL_PROJECT'
        $env:RG_LOCAL_TASK = Get-Id $foundation 'TASK'
    }
    $flight = Run-Stage 'local-flight.spec.ts' 'flight'
    $env:RG_LOCAL_DATASET = Get-Id $flight 'LOCAL_DATASET'
    $repair = Run-Stage 'local-repair.spec.ts' 'repair'
    $item = Get-Id $repair 'ITEM'
    if ($repair -notmatch '\bSTATE=Confirmed\b') { throw "Hạng mục $item chưa có bằng chứng GET Confirmed." }
} finally {
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name,$previous[$name]) }
    Pop-Location
}
