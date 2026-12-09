# =============================================================================
# Peoples: load every formulary JSON in this folder into the local "peoples"
# PostgreSQL database, so you can browse them in pgAdmin 4.
#
#   Easiest: double-click load-formularies.bat (keeps the window open).
#   Or: powershell -ExecutionPolicy Bypass -File load-formularies.ps1
#
# Loads (or reloads) each *.json here, e.g. the BonCore Acute 2027 and the
# BonCap Chronic June 2026 formularies, into the tables peoples.formulary and
# peoples.formulary_item. Re-running replaces a formulary instead of duplicating it.
# You type your PostgreSQL password once; it isn't saved anywhere.
# =============================================================================
# psql prints notices on stderr; with "Stop" PowerShell 5 treats them as fatal and the window
# closes, so use Continue and check $LASTEXITCODE instead. Any unexpected error pauses.
$ErrorActionPreference = "Continue"
trap { Write-Host ""; Write-Host "Something went wrong: $_" -ForegroundColor Red; Read-Host "Press Enter to close"; exit 1 }
Set-Location -Path $PSScriptRoot

function Step($text) { Write-Host ""; Write-Host "==> $text" -ForegroundColor Cyan }
function Fail($text) { Write-Host ""; Write-Host $text -ForegroundColor Red; Read-Host "Press Enter to close"; exit 1 }

Step "Looking for PostgreSQL"
$psql = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending | Select-Object -First 1
if (-not $psql) { Fail "PostgreSQL isn't installed. Run database\local\setup.ps1 first." }
Write-Host "Found $($psql.FullName)"

$files = Get-ChildItem -Path $PSScriptRoot -Filter *.json | Sort-Object Name
if (-not $files) { Fail "No formulary .json files in $PSScriptRoot" }
Write-Host ("Formularies to load: " + (($files | ForEach-Object Name) -join ", "))

Step "Your PostgreSQL password (the one for the 'postgres' user)"
$secure = Read-Host "Password" -AsSecureString
$env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
$env:PGCLIENTENCODING = "UTF8"

try {
  foreach ($f in $files) {
    Step "Loading $($f.Name)"
    & $psql.FullName -h localhost -U postgres -d peoples -w -q -v ON_ERROR_STOP=1 -v WINDOWS=1 -v "file=$($f.Name)" -f formulary.sql 2>&1 | ForEach-Object { "$_" }
    if ($LASTEXITCODE -ne 0) { Fail "Loading $($f.Name) failed (see the message above). Nothing from this file was saved." }
  }

  Step "Letting Claude read the new tables (read-only)"
  $grant = "DO `$`$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'claude_reader') THEN " +
           "GRANT SELECT ON peoples.formulary, peoples.formulary_item TO claude_reader; END IF; END `$`$;"
  & $psql.FullName -h localhost -U postgres -d peoples -w -v ON_ERROR_STOP=1 -c $grant 2>&1 | Out-Null

  Step "What's in the database now"
  & $psql.FullName -h localhost -U postgres -d peoples -w -c "SELECT f.name, f.type, f.year, count(i.*) AS medicines, count(DISTINCT i.body_system) AS top_groups, count(DISTINCT i.therapeutic_class) AS sections FROM peoples.formulary f LEFT JOIN peoples.formulary_item i ON i.formulary_id = f.id GROUP BY f.id ORDER BY f.type;" 2>&1 | ForEach-Object { "$_" }
}
finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

Write-Host ""
Write-Host "Done. In pgAdmin 4: Servers > PostgreSQL > Databases > peoples > Schemas > peoples > Tables >" -ForegroundColor Green
Write-Host "formulary_item > right-click > View/Edit Data > All Rows." -ForegroundColor Green
Read-Host "Press Enter to close"
