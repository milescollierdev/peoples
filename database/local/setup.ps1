# =============================================================================
# Peoples: set up (or refresh) the Peoples database on this Windows computer.
#
#   Right-click this file > "Run with PowerShell"
#   or:  powershell -ExecutionPolicy Bypass -File setup.ps1 [-ExportFile C:\path\peoples-export.json]
#
# What it does:
#   1. finds PostgreSQL (installed in README step 1)
#   2. creates the "peoples" database and its tables, the first time only
#   3. loads peoples-export.json (from your Downloads folder unless you give a path),
#      replacing whatever was loaded before
# Your password is only used for this run and is not saved anywhere.
# =============================================================================
param([string]$ExportFile = "")

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$schema = Join-Path (Split-Path -Parent $here) "schema.sql"
$import = Join-Path $here "import.sql"

function Step($text) { Write-Host ""; Write-Host "==> $text" -ForegroundColor Cyan }
function Fail($text) { Write-Host ""; Write-Host $text -ForegroundColor Red; Read-Host "Press Enter to close"; exit 1 }

# 1. Find psql.exe (comes with the PostgreSQL installer)
Step "Looking for PostgreSQL"
$psql = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending | Select-Object -First 1
if (-not $psql) { Fail "PostgreSQL isn't installed yet. Follow step 1 in README.md, then run this again." }
Write-Host "Found $($psql.FullName)"

$secure = Read-Host "Enter the PostgreSQL password you chose when installing" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
$env:PGCLIENTENCODING = "UTF8"
$common = @("-h", "localhost", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-P", "pager=off")

try {
  & $psql.FullName @common -d postgres -tAc "SELECT 1" | Out-Null
  if ($LASTEXITCODE -ne 0) { Fail "Couldn't sign in to PostgreSQL. Check the password and that the PostgreSQL service is running." }

  # 2. Create the database and tables the first time
  Step "Creating the peoples database (first run only)"
  $hasDb = & $psql.FullName @common -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'peoples'"
  if (-not $hasDb) {
    & $psql.FullName @common -d postgres -c "CREATE DATABASE peoples ENCODING 'UTF8'"
    if ($LASTEXITCODE -ne 0) { Fail "Couldn't create the database." }
  }
  $hasSchema = & $psql.FullName @common -d peoples -tAc "SELECT 1 FROM information_schema.schemata WHERE schema_name = 'peoples'"
  if (-not $hasSchema) {
    & $psql.FullName @common -d peoples -f $schema
    if ($LASTEXITCODE -ne 0) { Fail "Couldn't create the tables." }
    Write-Host "Created 38 tables."
  } else {
    Write-Host "Already set up."
  }

  # 3. Load the export
  if (-not $ExportFile) { $ExportFile = Join-Path $env:USERPROFILE "Downloads\peoples-export.json" }
  if (-not (Test-Path $ExportFile)) {
    Write-Host ""
    Write-Host "No export file found at $ExportFile" -ForegroundColor Yellow
    Write-Host "The database is ready but empty. Ask Claude to refresh the database export (export-from-base44.js), then run this again."
  } else {
    Step "Loading $ExportFile"
    & $psql.FullName @common -d peoples -v WINDOWS=1 -v "file=$ExportFile" -f $import
    if ($LASTEXITCODE -ne 0) { Fail "The load stopped. Nothing was changed; the message above says which row and why." }
    Step "Done. Open pgAdmin > Servers > PostgreSQL > Databases > peoples > Schemas > peoples > Tables."
  }
}
finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
Read-Host "Press Enter to close"
