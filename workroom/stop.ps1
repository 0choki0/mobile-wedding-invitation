$ErrorActionPreference='Stop'
$workroomRoot=Split-Path -Parent $PSScriptRoot
$workroomState=Join-Path $workroomRoot '.workroom'
foreach($workroomService in @('tunnel','server')){
  $workroomPidFile=Join-Path $workroomState ($workroomService+'.pid')
  $workroomStartFile=Join-Path $workroomState ($workroomService+'.started')
  if(-not (Test-Path -LiteralPath $workroomPidFile) -or -not (Test-Path -LiteralPath $workroomStartFile)){continue}
  $workroomTarget=Get-Process -Id ([int](Get-Content -LiteralPath $workroomPidFile)) -ErrorAction SilentlyContinue
  if(-not $workroomTarget){continue}
  $workroomExpected=[DateTime]::Parse((Get-Content -LiteralPath $workroomStartFile)).ToUniversalTime()
  if([Math]::Abs(($workroomTarget.StartTime.ToUniversalTime()-$workroomExpected).TotalSeconds) -gt 2){throw 'Process identity changed. Refusing to stop a different process.'}
  if($workroomTarget.ProcessName -notin @('node','cloudflared')){throw 'Unexpected workroom process.'}
  Stop-Process -Id $workroomTarget.Id
  Write-Output ($workroomService+' stopped.')
}
