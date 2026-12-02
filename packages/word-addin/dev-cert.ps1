# Self-signed certificate for https://localhost:3000, the dev server of the Word add-in spikes.
# Word's WebView2 only loads an add-in over HTTPS it trusts, so the certificate is also added to
# the current user's trusted roots: Windows asks for confirmation once. Kept outside the repo, in
# %LOCALAPPDATA%\md2nativedocx-addin-dev. Remove with: dev-cert.ps1 -Remove
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'md2nativedocx-addin-dev'
$subject = 'CN=localhost, O=md2nativedocx add-in dev'

if ($Remove) {
  Get-ChildItem Cert:\CurrentUser\My, Cert:\CurrentUser\Root | Where-Object Subject -eq $subject | Remove-Item
  Remove-Item -Recurse -Force $dir -ErrorAction SilentlyContinue
  'removed'
  return
}

New-Item -ItemType Directory -Force $dir | Out-Null
$cert = New-SelfSignedCertificate -Subject $subject -DnsName 'localhost', '127.0.0.1' `
  -CertStoreLocation Cert:\CurrentUser\My -KeyExportPolicy Exportable -NotAfter (Get-Date).AddYears(2) `
  -KeyUsage DigitalSignature, KeyEncipherment -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.1')
$pass = ConvertTo-SecureString 'md2nativedocx-dev' -AsPlainText -Force
Export-PfxCertificate -Cert $cert -FilePath (Join-Path $dir 'localhost.pfx') -Password $pass | Out-Null
$cer = Join-Path $dir 'localhost.cer'
Export-Certificate -Cert $cert -FilePath $cer | Out-Null
# certutil in its own process: Import-Certificate cannot show Windows' confirmation from a
# non-interactive session (agent, CI) and fails there with "UI not allowed".
$p = Start-Process certutil.exe -ArgumentList '-user', '-addstore', 'Root', "`"$cer`"" -Wait -PassThru -WindowStyle Hidden
if ($p.ExitCode -ne 0) { throw "certutil exited with $($p.ExitCode): certificate not trusted" }
"certificate $($cert.Thumbprint) in $dir, trusted for the current user"
