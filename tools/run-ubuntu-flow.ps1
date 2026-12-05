param(
    [Parameter(Mandatory)][string]$Accounts,
    [switch]$CreateProject,
    [guid]$ResumeProject = [guid]::Empty,
    [guid]$ResumeTask = [guid]::Empty,
    [guid]$ResumeDataset = [guid]::Empty,
    [guid]$ResumeRepairPackage = [guid]::Empty,
    [guid]$ResumeRepairItem = [guid]::Empty,
    [ValidateNotNullOrEmpty()][string]$EvidenceDirectory = (Join-Path $env:TEMP 'RoadGuardSupUbuntuDemo')
)

$ErrorActionPreference = 'Stop'
$existingProject = $ResumeProject -ne [guid]::Empty
$existingTask = $ResumeTask -ne [guid]::Empty
$existingDataset = $ResumeDataset -ne [guid]::Empty
$existingPackage = $ResumeRepairPackage -ne [guid]::Empty
$existingItem = $ResumeRepairItem -ne [guid]::Empty
if ($CreateProject) {
    if ($existingProject -or $existingTask -or $existingDataset -or $existingPackage -or $existingItem) {
        throw 'Chọn tạo một dự án demo hoặc tiếp tục dự án đã lưu.'
    }
} elseif (!$existingProject -or $existingTask -eq $existingDataset -or $existingPackage -ne $existingItem -or ($existingItem -and !$existingDataset)) {
    throw 'Khi tiếp tục, truyền ResumeProject và một trong ResumeTask hoặc ResumeDataset. Nếu đã lập hạng mục, truyền cả ResumeRepairPackage và ResumeRepairItem với ResumeDataset.'
}

if (!(Test-Path -LiteralPath $Accounts -PathType Leaf)) { throw 'Không tìm thấy tệp tài khoản thử Ubuntu.' }
$accountFile = Resolve-Path -LiteralPath $Accounts
if ($accountFile.Provider.Name -ne 'FileSystem') { throw 'Tệp tài khoản thử phải nằm trên hệ thống tệp.' }
$accountsPath = $accountFile.ProviderPath
$evidenceProvider = $null
$evidenceDrive = $null
$evidenceRoot = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath(
    $EvidenceDirectory, [ref]$evidenceProvider, [ref]$evidenceDrive
)
if ($evidenceProvider.Name -ne 'FileSystem') { throw 'EvidenceDirectory phải là thư mục trên hệ thống tệp.' }
$evidencePath = Join-Path $evidenceRoot ([guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($evidencePath)

function Run-Stage([string]$file, [string]$stage) {
    $evidence = @()
    & node.exe node_modules/@playwright/test/cli.js test --config playwright.supervisor.config.ts $file --output (Join-Path $evidencePath $stage) | ForEach-Object {
        Write-Host $_
        if ($_ -match 'LOCAL_') { $evidence += $_ }
    }
    if ($LASTEXITCODE -ne 0) { throw "Playwright chưa đạt ở $file. Dùng các mã đã in để tiếp tục dự án." }
    return ($evidence -join ' ')
}

function Get-Id([string]$receipt, [string]$key) {
    $id = [guid]::Empty
    $pattern = '(?<!\S)' + [regex]::Escape($key) + '=([^\s]*)'
    foreach ($match in [regex]::Matches($receipt, $pattern)) {
        $candidate = [guid]::Empty
        if (![guid]::TryParseExact($match.Groups[1].Value, 'D', [ref]$candidate) -or $candidate -eq [guid]::Empty) {
            throw "Mã $key trong kết quả Playwright không hợp lệ."
        }
        if ($id -ne [guid]::Empty -and $id -ne $candidate) {
            throw "Kết quả Playwright có nhiều mã khác nhau cho $key."
        }
        $id = $candidate
    }
    if ($id -eq [guid]::Empty) { throw "Thiếu mã đã xác minh cho $key." }
    return $id.ToString('D')
}

$variables = @{
    RG_SUP_ENV = 'ubuntu-demo'
    RG_TEST_ACCOUNTS = $accountsPath
    RG_UBUNTU_CREATE_PROJECT = $(if ($CreateProject) { '1' })
    RG_LOCAL_PROJECT = $(if ($existingProject) { $ResumeProject.ToString() })
    RG_LOCAL_TASK = $(if ($existingTask) { $ResumeTask.ToString() })
    RG_LOCAL_DATASET = $(if ($existingDataset) { $ResumeDataset.ToString() })
    RG_LOCAL_REPAIR_PACKAGE = $(if ($existingPackage) { $ResumeRepairPackage.ToString() })
    RG_LOCAL_REPAIR_ITEM = $(if ($existingItem) { $ResumeRepairItem.ToString() })
    RG_LOCAL_REPAIR_DETECTION = $null
    RG_LOCAL_PREPARED_PROJECT = $null
    RG_PREPARE_PROJECT = $null
    RG_PREPARE_ROUTE = $null
}
$previous = @{}
Push-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
try {
    foreach ($name in $variables.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name)
        [Environment]::SetEnvironmentVariable($name, $variables[$name])
    }
    Write-Host "Bằng chứng kiểm thử tại $evidencePath"
    if ($CreateProject) {
        $foundation = Run-Stage 'local-workflow.spec.ts' 'foundation'
        $env:RG_LOCAL_PROJECT = Get-Id $foundation 'LOCAL_PROJECT'
        $env:RG_LOCAL_TASK = Get-Id $foundation 'TASK'
    }
    $flight = Run-Stage 'local-flight.spec.ts' 'flight'
    $flightDataset = Get-Id $flight 'LOCAL_DATASET'
    if ($existingDataset -and [guid]$flightDataset -ne $ResumeDataset) {
        throw 'Dataset từ Playwright không khớp với ResumeDataset.'
    }
    $env:RG_LOCAL_DATASET = $flightDataset
    Run-Stage 'local-repair.spec.ts' 'repair' | Out-Null
} finally {
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name]) }
    Pop-Location
}
