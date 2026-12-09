# Resets AppServ MySQL root password to match web/.env.local (kpi_local_2026).
# Requires Administrator.
$ErrorActionPreference = "Continue"
$mysqlBin = "C:\AppServ\MySQL\bin"
$mysqld = Join-Path $mysqlBin "mysqld.exe"
$mysql = Join-Path $mysqlBin "mysql.exe"
$errLog = Join-Path $env:TEMP "kpi-mysql-root-reset.err"
$outLog = Join-Path $env:TEMP "kpi-mysql-root-reset.out"
$logFile = "C:\Cursor AI Website\KPI Website\web\scripts\reset-local-mysql-root.log"
$sqlFile = Join-Path $env:TEMP "kpi-mysql-root-reset.sql"
$newPass = "kpi_local_2026"

function Log([string]$msg) {
  $msg | Tee-Object -FilePath $logFile -Append
}

function MysqlPipe([string]$execute) {
  cmd /c "`"$mysql`" --no-defaults --protocol=PIPE --socket=MySQL --user=root --execute=`"$execute`" 2>&1"
}

"" | Set-Content -Path $logFile -Encoding UTF8
Log "Reset starting $(Get-Date -Format o)"

function Stop-AllMysqld {
  Get-Process mysqld -ErrorAction SilentlyContinue | ForEach-Object {
    Log ("Killing mysqld pid=" + $_.Id)
    Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Seconds 3
}

try {
  Log "Stopping mysql8 service..."
  if ((Get-Service mysql8).Status -ne "Stopped") {
    Stop-Service -Name mysql8 -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
  }
  Stop-AllMysqld
  Log ("mysql8 status: " + (Get-Service mysql8).Status)

  Log "Starting mysqld with --skip-grant-tables + named-pipe..."
  Remove-Item $errLog,$outLog -Force -ErrorAction SilentlyContinue
  $proc = Start-Process -FilePath $mysqld -ArgumentList @(
    "--basedir=C:/AppServ/MySQL",
    "--datadir=C:/AppServ/MySQL/data",
    "--enable-named-pipe",
    "--socket=MySQL",
    "--shared-memory",
    "--skip-grant-tables",
    "--secure-file-priv=",
    "--console"
  ) -PassThru -WindowStyle Hidden -RedirectStandardError $errLog -RedirectStandardOutput $outLog

  $ready = $false
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Seconds 1
    if ($proc.HasExited) {
      $errTail = (@(Get-Content $errLog -ErrorAction SilentlyContinue) + @(Get-Content $outLog -ErrorAction SilentlyContinue)) -join "`n"
      throw ("mysqld exited early code=" + $proc.ExitCode + "`n" + $errTail)
    }
    $probe = MysqlPipe "SELECT 1 AS ok;"
    if ("$probe" -match "\bok\b") { $ready = $true; break }
    if (($i + 1) % 5 -eq 0) { Log ("waiting named-pipe... attempt=" + ($i + 1)) }
  }
  if (-not $ready) {
    $errTail = (@(Get-Content $errLog -ErrorAction SilentlyContinue) + @(Get-Content $outLog -ErrorAction SilentlyContinue)) -join "`n"
    throw ("skip-grant-tables mysqld did not become ready`n" + $errTail)
  }
  Log "skip-grant-tables ready via named-pipe"

  @"
FLUSH PRIVILEGES;
ALTER USER 'root'@'localhost' IDENTIFIED BY '$newPass';
CREATE USER IF NOT EXISTS 'root'@'127.0.0.1' IDENTIFIED BY '$newPass';
ALTER USER 'root'@'127.0.0.1' IDENTIFIED BY '$newPass';
GRANT ALL PRIVILEGES ON *.* TO 'root'@'localhost' WITH GRANT OPTION;
GRANT ALL PRIVILEGES ON *.* TO 'root'@'127.0.0.1' WITH GRANT OPTION;
FLUSH PRIVILEGES;
"@ | Set-Content -Path $sqlFile -Encoding ASCII

  $reset = cmd /c "type `"$sqlFile`" | `"$mysql`" --no-defaults --protocol=PIPE --socket=MySQL --user=root 2>&1"
  Log ("reset output: " + $reset)

  Log "Stopping temporary mysqld..."
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
  Start-Sleep -Seconds 2
  Stop-AllMysqld

  Log "Starting mysql8 service..."
  Start-Service -Name mysql8
  Start-Sleep -Seconds 6
  Log ("mysql8 status: " + (Get-Service mysql8).Status)

  Log "Testing root login over TCP..."
  $test = cmd /c "`"$mysql`" --no-defaults --host=127.0.0.1 --user=root --password=$newPass --execute=`"SELECT 'ok' AS status; SHOW DATABASES LIKE 'kpi_plus%';`" 2>&1"
  Log ("test output: " + $test)

  if ("$test" -notmatch "\bok\b") {
    throw "Password reset verification failed"
  }

  cmd /c "`"$mysql`" --no-defaults --host=127.0.0.1 --user=root --password=$newPass --execute=`"CREATE DATABASE IF NOT EXISTS kpi_plus_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`" 2>&1" | Out-Null

  Log "SUCCESS"
} catch {
  Log ("FAILED: " + ($_ | Out-String))
  try { Stop-AllMysqld } catch {}
  try { Start-Service -Name mysql8 -ErrorAction SilentlyContinue } catch {}
  exit 1
}
