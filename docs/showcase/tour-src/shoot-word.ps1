# Captures the demo documents in the real Word for Windows, off every screen, without the mouse or the keyboard (same
# method as ../edit-src/shoot-edit.ps1). Refuses to run if Word is already open.
#   -What page    raw/<Name>.docx, its first pages whole             -> raw/page/*.png
#   -What review  raw/<Name>.docx reviewed with Track Changes on     -> raw/review/*.png and raw/reviewed.docx
param([Parameter(Mandatory)][ValidateSet('page', 'review')][string]$What, [string]$Name = 'report-en')
$ErrorActionPreference = 'Stop'
if (Get-Process WINWORD -ErrorAction SilentlyContinue) { throw 'Word is open: close it first (this script drives its own Word).' }
$raw = Join-Path $PSScriptRoot "raw\$What"
New-Item -ItemType Directory -Force $raw | Out-Null
Get-ChildItem $raw -Filter *.png | Remove-Item

Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class Win {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
}
'@
[void][Win]::SetProcessDPIAware()
$script:n = 0
$w, $h = if ($What -eq 'page') { 2000, 2700 } else { 2560, 1440 }
function Shot([string]$name, [int]$wait = 60) {
  Start-Sleep -Milliseconds $wait
  $b = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($b)
  $dc = $g.GetHdc(); [void][Win]::PrintWindow($script:hwnd, $dc, 2); $g.ReleaseHdc($dc); $g.Dispose()
  $b.Save(('{0}\{1:000}-{2}.png' -f $raw, $script:n, $name)); $b.Dispose(); $script:n++
}

$previous = [Win]::GetForegroundWindow()
$word = New-Object -ComObject Word.Application
try {
  $word.DisplayAlerts = 0
  $doc = $word.Documents.Open([string]"$PSScriptRoot\raw\$Name.docx", $false, $true, $false)
  $window = $word.ActiveWindow
  $word.WindowState = 0
  $word.Visible = $true
  $script:hwnd = [IntPtr]$window.Hwnd
  [void][Win]::SetWindowPos($hwnd, [IntPtr]1, -8000, -8000, $w, $h, 0x10)  # off every screen, not activated
  [void][Win]::SetForegroundWindow($previous)
  $window.View.Type = 3
  $window.DisplayRulers = $false
  $doc.ShowSpellingErrors = $false; $doc.ShowGrammaticalErrors = $false
  $markup = $window.View.MarkupMode
  $window.View.MarkupMode = 1                     # revisions in the line, no balloon in this PC's language
  if ($What -eq 'page') {
    $window.View.Zoom.Percentage = 150
    Shot 'top' 2500
    for ($i = 1; $i -le 4; $i++) { $window.SmallScroll(7); Shot 'scroll' 700 }   # build-tour.py joins them
    $pages = $doc.ComputeStatistics(2)
    "$pages pages"
  } else {
    $window.View.Zoom.Percentage = 190
    $doc.TrackRevisions = $true
    Shot 'open' 2500
    $r = $doc.Content; [void]$r.Find.Execute('a month'); $r.Select(); Shot 'select' 500
    foreach ($c in 'six weeks'.ToCharArray()) { $word.Selection.TypeText([string]$c); Shot 'type' 90 }
    Shot 'typed' 400
    $r = $doc.Content; [void]$r.Find.Execute('Carrier'); $r.InsertAfter(' (new)'); Shot 'cell' 600
    Shot 'end' 500
    $doc.SaveAs2([string]"$PSScriptRoot\raw\reviewed.docx", 16)
  }
} finally {
  if ($window -and $null -ne $markup) { $window.View.MarkupMode = $markup }
  if ($doc) { $doc.Close([ref]0) }
  $word.Quit([ref]0)
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}
"$($script:n) images in $raw"
