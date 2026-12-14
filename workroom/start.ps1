param([switch]$NoTunnel)
$ErrorActionPreference='Stop'
$workroomRoot=Split-Path -Parent $PSScriptRoot
$workroomState=Join-Path $workroomRoot '.workroom'
New-Item -ItemType Directory -Force -Path $workroomState | Out-Null
$workroomNodeCommand=Get-Command node -ErrorAction SilentlyContinue
$workroomNode=if($workroomNodeCommand){$workroomNodeCommand.Source}else{Get-Content -LiteralPath (Join-Path $workroomState 'node-path.txt')}
if(-not (Test-Path -LiteralPath $workroomNode)){throw 'Node.js is required on the host PC.'}
$workroomRunning=$false
try { $workroomRunning=(Invoke-RestMethod -Uri 'http://127.0.0.1:4310/health' -TimeoutSec 2).ok } catch {}
if (-not $workroomRunning) {
  $workroomEntry=Join-Path $PSScriptRoot 'server.mjs'
  $workroomHostProcess=Start-Process -FilePath $workroomNode -ArgumentList ('"'+$workroomEntry+'"') -WorkingDirectory $workroomRoot -RedirectStandardOutput (Join-Path $workroomState 'server.stdout.log') -RedirectStandardError (Join-Path $workroomState 'server.stderr.log') -WindowStyle Hidden -PassThru
  $workroomHostProcess.Id | Set-Content (Join-Path $workroomState 'server.pid')
  $workroomHostProcess.StartTime.ToUniversalTime().ToString('o') | Set-Content (Join-Path $workroomState 'server.started')
}
$workroomReady=$false
for($workroomHealthAttempt=0;$workroomHealthAttempt -lt 20;$workroomHealthAttempt++){
  try { if((Invoke-RestMethod -Uri 'http://127.0.0.1:4310/health' -TimeoutSec 2).ok){$workroomReady=$true;break} } catch {}
  Start-Sleep -Milliseconds 500
}
if(-not $workroomReady){throw 'Workroom did not start. See .workroom/server.stderr.log.'}
Write-Output 'Local workroom: http://127.0.0.1:4310'
if (-not $NoTunnel) {
  $workroomTunnelBinary=Join-Path $workroomState 'bin/cloudflared.exe'
  if (-not (Test-Path -LiteralPath $workroomTunnelBinary)) { throw 'Download official cloudflared-windows-amd64.exe to .workroom/bin/cloudflared.exe first. See workroom/README.md.' }
  $workroomTunnelRunning=$false
  $workroomTunnelPidFile=Join-Path $workroomState 'tunnel.pid'
  if (Test-Path -LiteralPath $workroomTunnelPidFile) {
    $workroomExistingTunnel=Get-Process -Id ([int](Get-Content -LiteralPath $workroomTunnelPidFile)) -ErrorAction SilentlyContinue
    if ($workroomExistingTunnel -and $workroomExistingTunnel.Path -eq $workroomTunnelBinary) { $workroomTunnelRunning=$true }
  }
  if (-not $workroomTunnelRunning) {
    $workroomTunnelProcess=Start-Process -FilePath $workroomTunnelBinary -ArgumentList 'tunnel','--url','http://127.0.0.1:4310','--protocol','http2','--no-autoupdate' -WorkingDirectory $workroomRoot -RedirectStandardOutput (Join-Path $workroomState 'tunnel.stdout.log') -RedirectStandardError (Join-Path $workroomState 'tunnel.stderr.log') -WindowStyle Hidden -PassThru
    $workroomTunnelProcess.Id | Set-Content $workroomTunnelPidFile
    $workroomTunnelProcess.StartTime.ToUniversalTime().ToString('o') | Set-Content (Join-Path $workroomState 'tunnel.started')
  }
  for($workroomAttempt=0;$workroomAttempt -lt 15;$workroomAttempt++){
    $workroomLog=Join-Path $workroomState 'tunnel.stderr.log'
    if(Test-Path -LiteralPath $workroomLog){
      $workroomMatch=Select-String -LiteralPath $workroomLog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com'
      if($workroomMatch){Write-Output ($workroomMatch[0].Matches[0].Value);break}
    }
    Start-Sleep -Seconds 1
  }
}
Write-Output 'Private access codes: .workroom/access.txt'
