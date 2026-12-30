$ErrorActionPreference = 'Stop'
$pgBin = "D:\echo-tools\pgsql\bin"
$pgData = "D:\echo-tools\pgdata"
$pgLog = "D:\echo-tools\pg.log"

if (-not (Test-Path "$pgData\PG_VERSION")) {
  Write-Host "Initializing PostgreSQL data cluster at $pgData ..."
  & "$pgBin\initdb.exe" -D $pgData -U postgres -E UTF8 --auth=trust | Out-Null
}

$status = & "$pgBin\pg_ctl.exe" -D $pgData status 2>&1
if ($LASTEXITCODE -ne 0) {
  Write-Host "Starting PostgreSQL..."
  & "$pgBin\pg_ctl.exe" -D $pgData -l $pgLog -o "-p 5432" start
  Start-Sleep -Seconds 2
} else {
  Write-Host "PostgreSQL is already running."
}
