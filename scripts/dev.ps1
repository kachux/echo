$env:PATH = "D:\echo-tools\nodejs;D:\echo-tools\pgsql\bin;$env:PATH"
$env:NPM_CONFIG_CACHE = "D:\echo-tools\npm-cache"
$env:TMP = "D:\echo-tools\tmp"
$env:TEMP = "D:\echo-tools\tmp"

& "D:\echo\scripts\start-db.ps1"
Write-Host "Starting ECHO backend (port 4000) and client (port 5173)..."
Start-Process -NoNewWindow powershell -ArgumentList "-Command", "cd D:\echo; `$env:PATH='D:\echo-tools\nodejs;'+`$env:PATH; npm run dev:server"
Start-Process -NoNewWindow powershell -ArgumentList "-Command", "cd D:\echo; `$env:PATH='D:\echo-tools\nodejs;'+`$env:PATH; npm run dev:client"
