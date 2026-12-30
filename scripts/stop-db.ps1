$pgBin = "D:\echo-tools\pgsql\bin"
$pgData = "D:\echo-tools\pgdata"
& "$pgBin\pg_ctl.exe" -D $pgData stop -m fast
