<#
.SYNOPSIS
  Asks desktop Word which text frames of a generated .docx overflow, for scripts/test-word-overflow.mjs.

.DESCRIPTION
  Opens the .docx read-only through COM (macros disabled: AutomationSecurity = 3, links not updated),
  walks every drawing canvas and writes one JSON object: the number of canvases, of text frames holding
  text, and every frame Word reports as `TextFrame.Overflowing` (its canvas, preset number and text).
  Word's own verdict, after its own layout: what neither LibreOffice nor the schema validator can tell.
  Never modifies the input; Word is quit at the end.
#>
param(
  [Parameter(Mandatory = $true)][string]$Docx
)

$ErrorActionPreference = 'Stop'
# The labels may be in any script: JSON on stdout in UTF-8, not the console code page.
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$msoCanvas = 20

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.AutomationSecurity = 3
try {
  $doc = $word.Documents.Open($Docx, $false, $true, $false)
  $frames = 0
  $overflowing = @()
  $canvases = @()
  foreach ($shape in $doc.Shapes) { if ($shape.Type -eq $msoCanvas) { $canvases += $shape } }
  for ($c = 0; $c -lt $canvases.Count; $c++) {
    $items = $canvases[$c].CanvasItems
    for ($i = 1; $i -le $items.Count; $i++) {
      $item = $items.Item($i)
      # A connector or a line has no text frame: reading it throws, and it has nothing to overflow.
      try { $hasText = $item.TextFrame.HasText } catch { continue }
      if (-not $hasText) { continue }
      $frames++
      if ($item.TextFrame.Overflowing) {
        $overflowing += [pscustomobject]@{ canvas = $c + 1; preset = [int]$item.AutoShapeType; text = $item.TextFrame.TextRange.Text.Trim() }
      }
    }
  }
  $doc.Close([ref]$false)
  [pscustomobject]@{ canvases = $canvases.Count; frames = $frames; overflowing = @($overflowing) } | ConvertTo-Json -Depth 4 -Compress
} finally {
  $word.Quit([ref]$false)
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
