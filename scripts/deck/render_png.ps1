# Renders a .pptx to PNG, one file per slide, through PowerPoint over COM.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/deck/render_png.ps1 -Deck <file.pptx> -Out <folder> [-Width 1920] [-Height 1080]
#
# Safe beside someone's open work: the deck is opened read-only and without a window, only that one
# presentation is closed afterwards, Quit is never called and no window is activated. When PowerPoint
# is already running the script attaches to it; when it is not, COM starts it without a window and the
# script only releases its reference at the end. The last line says whether a PowerPoint process is
# still running afterwards.
param(
  [Parameter(Mandatory = $true)][string]$Deck,
  [Parameter(Mandatory = $true)][string]$Out,
  [int]$Width = 1920,
  [int]$Height = 1080
)
$ErrorActionPreference = 'Stop'
$deckPath = (Resolve-Path -LiteralPath $Deck).Path
if (-not (Test-Path -LiteralPath $Out)) { New-Item -ItemType Directory -Force -Path $Out | Out-Null }
$outPath = (Resolve-Path -LiteralPath $Out).Path
Get-ChildItem -LiteralPath $outPath -Filter 'Slide*.PNG' | Remove-Item -Force -Confirm:$false

$wasRunning = @(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
$ppt = $null
try {
  $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
  'attached to the running PowerPoint'
} catch {
  "no running PowerPoint to attach to ($($_.Exception.InnerException.Message)); asking COM for one"
  $ppt = New-Object -ComObject PowerPoint.Application
}
$before = $ppt.Presentations.Count
$pres = $null
try {
  # Open(FileName, ReadOnly = msoTrue, Untitled = msoFalse, WithWindow = msoFalse)
  $pres = $ppt.Presentations.Open($deckPath, -1, 0, 0)
  $pres.Export($outPath, 'PNG', $Width, $Height)
  $fonts = @($pres.Fonts | ForEach-Object { $_.Name }) -join ', '
  "slides: $($pres.Slides.Count); fonts named in the file: $fonts"
} finally {
  if ($null -ne $pres) { $pres.Close(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($pres) }
  "presentations open before: $before; after: $($ppt.Presentations.Count)"
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($ppt)
  $pres = $null; $ppt = $null
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
Get-ChildItem -LiteralPath $outPath -Filter 'Slide*.PNG' | Sort-Object { [int]($_.BaseName -replace '\D', '') } | ForEach-Object { "$($_.Name) $($_.Length) bytes" }
Start-Sleep -Seconds 3
$stillRunning = @(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
"PowerPoint running before: $wasRunning; after: $stillRunning"
