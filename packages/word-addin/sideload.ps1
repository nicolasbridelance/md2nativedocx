# Sideload the spike add-in into Word desktop for the current user: the registry value Word reads
# for developer add-ins (what Microsoft's office-addin-dev-settings writes). Word picks it up at its
# next start. Remove with: sideload.ps1 -Remove
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$key = 'HKCU:\Software\Microsoft\Office\16.0\WEF\Developer'
$id = '4271efc9-4be5-4c0e-8c9f-07bb53564022'
if ($Remove) {
  Remove-ItemProperty -Path $key -Name $id -ErrorAction SilentlyContinue
  'removed'
  return
}
# Not New-Item -Force: on an existing registry key it would wipe other sideloaded add-ins.
if (-not (Test-Path $key)) { New-Item $key | Out-Null }
$manifest = Join-Path $PSScriptRoot 'manifest.xml'
Set-ItemProperty -Path $key -Name $id -Value $manifest
"sideloaded $manifest"
