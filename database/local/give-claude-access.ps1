# =============================================================================
# Peoples: give Claude READ-ONLY access to the local "peoples" database.
#
#   powershell -ExecutionPolicy Bypass -File give-claude-access.ps1
#
# What it does:
#   1. creates (or resets) a login called claude_reader that can only READ the
#      peoples tables - it can't change, add or delete anything
#   2. makes up a long random password for it (you never need to know it)
#   3. adds a "peoples-db" connector to the Claude desktop app's settings
#      (a backup of the old settings file is kept next to it)
# You type your PostgreSQL password once; it isn't saved anywhere.
# QUIT the Claude app first (system tray icon > Quit), run this, then open Claude again.
# =============================================================================
$ErrorActionPreference = "Stop"

function Step($text) { Write-Host ""; Write-Host "==> $text" -ForegroundColor Cyan }
function Fail($text) { Write-Host ""; Write-Host $text -ForegroundColor Red; Read-Host "Press Enter to close"; exit 1 }

# 1. Find psql.exe
Step "Looking for PostgreSQL"
$psql = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending | Select-Object -First 1
if (-not $psql) { Fail "PostgreSQL isn't installed. Run setup.ps1 first." }
Write-Host "Found $($psql.FullName)"

# 2. Find Node.js (the connector runs with npx)
Step "Looking for Node.js"
$npx = Get-Command npx.cmd -ErrorAction SilentlyContinue
if (-not $npx -and (Test-Path "C:\Program Files\nodejs\npx.cmd")) { $npx = Get-Item "C:\Program Files\nodejs\npx.cmd" }
if (-not $npx) {
  Write-Host "Node.js isn't installed. The Claude connector needs it." -ForegroundColor Yellow
  $answer = Read-Host "Install Node.js LTS now with winget? (Y/N)"
  if ($answer -notmatch '^[Yy]') { Fail "Install Node.js LTS from https://nodejs.org, then run this again." }
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  if (Test-Path "C:\Program Files\nodejs\npx.cmd") { $npx = Get-Item "C:\Program Files\nodejs\npx.cmd" }
  if (-not $npx) { Fail "Node.js didn't install. Install it from https://nodejs.org, then run this again." }
}
$npxPath = if ($npx.Source) { $npx.Source } else { $npx.FullName }
Write-Host "Found $npxPath"

# 3. Create the read-only login
Step "Creating the read-only login claude_reader"
$secure = Read-Host "Enter your PostgreSQL password (the one you type in pgAdmin)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

# Random 32-character letters-and-digits password (safe inside a connection URL)
$chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
$readerPw = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })

$sql = @'
SET lock_timeout = '10s';
-- A pgAdmin Query Tool tab left with an unfinished (uncommitted) transaction
-- blocks creating logins. End any such idle, unfinished sessions first.
SELECT count(pg_terminate_backend(pid)) AS ended_stuck_sessions
  FROM pg_stat_activity
 WHERE state LIKE 'idle in transaction%' AND pid <> pg_backend_pid();
SELECT pg_sleep(1);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'claude_reader') THEN
    CREATE ROLE claude_reader LOGIN;
  END IF;
END $$;
ALTER ROLE claude_reader WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '__PW__';
GRANT CONNECT ON DATABASE peoples TO claude_reader;
GRANT USAGE ON SCHEMA peoples TO claude_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA peoples TO claude_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA peoples GRANT SELECT ON TABLES TO claude_reader;
ALTER ROLE claude_reader SET search_path = peoples;
ALTER ROLE claude_reader SET default_transaction_read_only = on;
'@.Replace('__PW__', $readerPw)

try {
  $sqlFile = Join-Path $env:TEMP "peoples-claude-reader.sql"
  [IO.File]::WriteAllText($sqlFile, $sql, (New-Object System.Text.UTF8Encoding($false)))
  Write-Host "Signing in to PostgreSQL..."
  & $psql.FullName -h localhost -U postgres -d peoples -w -v ON_ERROR_STOP=1 -q -t -P pager=off -f $sqlFile | Out-Null
  $code = $LASTEXITCODE
  Remove-Item $sqlFile -ErrorAction SilentlyContinue
  if ($code -ne 0) { Fail "Couldn't create the login (see the message above). Usually a wrong password, or pgAdmin is busy: close pgAdmin and run this again." }
  Write-Host "Login created."
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

# 4. Check the new login can read (and only read)
Step "Testing the new login"
$env:PGPASSWORD = $readerPw
try {
  $count = & $psql.FullName -h localhost -U claude_reader -d peoples -w -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'peoples'"
  if ($LASTEXITCODE -ne 0) { Fail "The new login couldn't connect." }
  Write-Host "claude_reader can see $($count.Trim()) tables."
  # This write is SUPPOSED to be refused; hide PostgreSQL's refusal message.
  $ErrorActionPreference = "Continue"
  & $psql.FullName -h localhost -U claude_reader -d peoples -w -tAc "CREATE TABLE peoples.claude_write_test (x int)" 2>&1 | Out-Null
  $writeCode = $LASTEXITCODE
  $ErrorActionPreference = "Stop"
  if ($writeCode -eq 0) { Fail "Warning: claude_reader was able to write. Stopping." }
  Write-Host "Confirmed it can't change anything."
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

# 5. Add the connector to the Claude desktop app's settings
Step "Adding the peoples-db connector to the Claude app"
while (Get-Process -Name "Claude" -ErrorAction SilentlyContinue) {
  Write-Host "Claude is still open. Quit it now (right-click the Claude icon by the clock > Quit)." -ForegroundColor Yellow
  Read-Host "Then press Enter here"
}
$targets = @(Join-Path $env:APPDATA "Claude\claude_desktop_config.json")
# Newer Claude apps keep their settings under %LOCALAPPDATA%\Claude-Data\<id>\
Get-ChildItem (Join-Path $env:LOCALAPPDATA "Claude-Data") -Directory -ErrorAction SilentlyContinue |
  Where-Object { Test-Path (Join-Path $_.FullName "claude_desktop_config.json") } |
  ForEach-Object { $targets += Join-Path $_.FullName "claude_desktop_config.json" }
# Microsoft Store installs keep their settings in a separate folder
Get-ChildItem (Join-Path $env:LOCALAPPDATA "Packages") -Directory -Filter "Claude_*" -ErrorAction SilentlyContinue |
  ForEach-Object { $targets += Join-Path $_.FullName "LocalCache\Roaming\Claude\claude_desktop_config.json" }

$url = "postgresql://claude_reader:$readerPw@localhost:5432/peoples"
$utf8 = New-Object System.Text.UTF8Encoding($false)
foreach ($cfgPath in $targets) {
  $dir = Split-Path -Parent $cfgPath
  if (-not (Test-Path $dir)) { if ($cfgPath -ne $targets[0]) { continue }; New-Item -ItemType Directory -Path $dir | Out-Null }
  $cfg = [pscustomobject]@{}
  if (Test-Path $cfgPath) {
    Copy-Item $cfgPath "$cfgPath.backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
    $raw = [IO.File]::ReadAllText($cfgPath).Trim([char]0xFEFF).Trim()
    if ($raw) { $cfg = $raw | ConvertFrom-Json }
  }
  if (-not $cfg.PSObject.Properties['mcpServers']) { $cfg | Add-Member -NotePropertyName mcpServers -NotePropertyValue ([pscustomobject]@{}) }
  $server = [pscustomobject]@{ command = $npxPath; args = @("-y", "@modelcontextprotocol/server-postgres", $url) }
  if ($cfg.mcpServers.PSObject.Properties['peoples-db']) { $cfg.mcpServers.'peoples-db' = $server }
  else { $cfg.mcpServers | Add-Member -NotePropertyName 'peoples-db' -NotePropertyValue $server }
  [IO.File]::WriteAllText($cfgPath, ($cfg | ConvertTo-Json -Depth 20), $utf8)
  Write-Host "Updated $cfgPath"
}

Step "Done. Now fully quit Claude (right-click the Claude icon by the clock > Quit) and open it again."
Read-Host "Press Enter to close"
