# Films the edit video's gestures in the real Word for Windows without touching the screen, the mouse or the
# keyboard: Word opens off every monitor, is driven through its object model, and its window alone is captured
# (PrintWindow) after each step. One PNG per step; build-edit.py gives them their timing.
# Refuses to run if Word is already open. Usage: powershell -ExecutionPolicy Bypass -File shoot-edit.ps1 -Lang en
param([Parameter(Mandatory)][ValidateSet('en', 'fr')][string]$Lang, [double]$Dx = -80, [int]$Zoom = 190)
$ErrorActionPreference = 'Stop'
if (Get-Process WINWORD -ErrorAction SilentlyContinue) { throw 'Word is open: close it first (this script drives its own Word).' }
$newText = @{ en = 'Build it'; fr = 'Fabriquer' }[$Lang]
$raw = Join-Path $PSScriptRoot "raw\$Lang"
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
function Shot([string]$name, [int]$wait = 60) {
  Start-Sleep -Milliseconds $wait
  $b = New-Object System.Drawing.Bitmap 2560, 1440
  $g = [System.Drawing.Graphics]::FromImage($b)
  $dc = $g.GetHdc(); [void][Win]::PrintWindow($script:hwnd, $dc, 2); $g.ReleaseHdc($dc); $g.Dispose()
  $b.Save(('{0}\{1:000}-{2}.png' -f $raw, $script:n, $name)); $b.Dispose(); $script:n++
}

$previous = [Win]::GetForegroundWindow()
$word = New-Object -ComObject Word.Application
try {
  $word.DisplayAlerts = 0
  $doc = $word.Documents.Open([string]"$PSScriptRoot\raw\demo-$Lang.docx", $false, $true, $false)
  $window = $word.ActiveWindow
  $word.WindowState = 0
  $word.Visible = $true
  $script:hwnd = [IntPtr]$window.Hwnd
  [void][Win]::SetWindowPos($hwnd, [IntPtr]1, -8000, -8000, 2560, 1440, 0x10)  # off every screen, not activated
  [void][Win]::SetForegroundWindow($previous)
  $window.View.Type = 3
  $window.View.Zoom.Percentage = $Zoom
  $window.DisplayRulers = $false
  $doc.ShowSpellingErrors = $false; $doc.ShowGrammaticalErrors = $false
  $canvas = $doc.Shapes | Where-Object { $_.Type -eq 20 } | Select-Object -First 1
  $box = $canvas.CanvasItems | Where-Object { $_.Name -eq 'buy' }
  Shot 'open' 2500
  $box.Select(); Shot 'select' 700
  $box.TextFrame.TextRange.Select(); Shot 'text' 500
  foreach ($c in $newText.ToCharArray()) { $word.Selection.TypeText([string]$c); Shot 'type' 120 }
  $box.Select(); Shot 'typed' 500
  $steps = 48; $done = 0.0
  for ($i = 1; $i -le $steps; $i++) {             # ease in and out, as a hand would
    $t = $i / $steps; $x = $Dx * $t * $t * (3 - 2 * $t)
    $box.IncrementLeft($x - $done); $done = $x; Shot 'move'
  }
  $word.Selection.HomeKey(6) | Out-Null
  $doc.Range(0, 0).Select(); Shot 'end' 700
} finally {
  if ($doc) { $doc.Close([ref]0) }
  $word.Quit([ref]0)
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}
"$($script:n) images in $raw"
