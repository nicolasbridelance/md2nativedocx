# Sideload the Word add-in into Word desktop for the current user: the registry value Word reads for
# developer add-ins (what Microsoft's office-addin-dev-settings writes). Word picks it up at its next
# start. -Spikes loads the ADR 0008 spike harness instead (manifest-spikes.xml, an add-in of its own),
# -Shortcuts the keyboard-shortcut spike (manifest-spike-shortcuts.xml).
# Remove with: sideload.ps1 [-Spikes|-Shortcuts] -Remove
param([switch]$Spikes, [switch]$Shortcuts, [switch]$Remove)
$ErrorActionPreference = 'Stop'
$key = 'HKCU:\Software\Microsoft\Office\16.0\WEF\Developer'
if ($Spikes) {
  $id = '8652c17d-51d3-4e0b-950f-159418d9fda2'
  $manifest = Join-Path $PSScriptRoot 'manifest-spikes.xml'
} elseif ($Shortcuts) {
  $id = '0f3a9c62-7d1e-4b8a-9e55-2c6b1d4f8a17'
  $manifest = Join-Path $PSScriptRoot 'manifest-spike-shortcuts.xml'
} else {
  $id = '4271efc9-4be5-4c0e-8c9f-07bb53564022'
  $manifest = Join-Path $PSScriptRoot 'manifest.xml'
}
if ($Remove) {
  Remove-ItemProperty -Path $key -Name $id -ErrorAction SilentlyContinue
  "removed $manifest"
  return
}
# Not New-Item -Force: on an existing registry key it would wipe other sideloaded add-ins.
if (-not (Test-Path $key)) { New-Item $key | Out-Null }
Set-ItemProperty -Path $key -Name $id -Value $manifest
"sideloaded $manifest"
