<#
.SYNOPSIS
  Has real Word open, touch and save again each .docx named in a list, for scripts/test-roundtrip.mjs --word.

.DESCRIPTION
  One Word of its own per call: several calls can run side by side, and a Word already open is left alone. A letter
  is typed at the end of each document and deleted, so that Word writes the file again as after a person's work.
  One line of JSON per file: its path, and the error if Word could not do it.

.PARAMETER List
  A UTF-8 text file with one path per line.
#>
param([Parameter(Mandatory = $true)][string]$List)
$ErrorActionPreference = 'Stop'
$word = New-Object -ComObject Word.Application
try {
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $word.AutomationSecurity = 3
  foreach ($path in [IO.File]::ReadAllLines($List)) {
    # Word swaps two files to save, which is refused while anything else (a virus scanner) reads one of them, and stays
    # refused for that open document: each try is a new copy, opened anew. Not SaveAs2, which rewrites relative links.
    for ($try = 1; $try -le 5; $try++) {
      $message = $null
      $doc = $null
      $copy = "$path.$try.docx"
      try {
        [IO.File]::Copy($path, $copy, $true)
        # Not read-only, not in the recent files, no conversion asked.
        $doc = $word.Documents.Open($copy, $false, $false, $false)
        $doc.TrackRevisions = $false
        $end = $doc.Content.End - 1
        $doc.Range($end, $end).InsertAfter('x')
        [void]$doc.Range($end, $end + 1).Delete()
        $doc.Saved = $false
        $doc.Save()
      } catch { $message = $_.Exception.Message }
      if ($doc) { $doc.Close([ref]0) }
      if (-not $message) {
        try { [IO.File]::Copy($copy, $path, $true); break } catch { $message = $_.Exception.Message }
      }
      Start-Sleep -Milliseconds (300 * $try)
    }
    [Console]::Out.WriteLine((@{ path = $path; error = $message } | ConvertTo-Json -Compress))
  }
} finally {
  $word.Quit([ref]0)
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}
