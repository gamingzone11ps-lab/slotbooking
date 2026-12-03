# Registers a daily Windows Task Scheduler job at 00:30 local time
# to export an EJSON snapshot of MongoDB Atlas M0 collections.
param(
  [string]$TaskName = "GamingZone-Daily-MongoBackup",
  [string]$TriggerTime = "00:30"
)

$ErrorActionPreference = "Stop"
$ServerDir = Resolve-Path (Join-Path $PSScriptRoot "..")
$NodeExe = (Get-Command node).Source
$ScriptPath = Join-Path $ServerDir "src\scripts\exportBackup.js"

$Action = New-ScheduledTaskAction `
  -Execute $NodeExe `
  -Argument "`"$ScriptPath`"" `
  -WorkingDirectory $ServerDir

$Trigger = New-ScheduledTaskTrigger -Daily -At $TriggerTime

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $Action `
  -Trigger $Trigger `
  -Description "Daily EJSON export backup for Gaming Zone MongoDB Atlas M0 cluster." `
  -Force

Write-Host "Scheduled task '$TaskName' registered to run daily at $TriggerTime."
