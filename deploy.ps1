param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"

# Always run from the folder where deploy.ps1 lives
$siteDir = if ($PSScriptRoot) { $PSScriptRoot } else { "C:\Users\damnj\OneDrive\Desktop\Website" }
Set-Location $siteDir

$nextVer   = [int](git rev-list --count HEAD) + 1
$verTag    = "v.$nextVer"
$utf8NoBom = New-Object System.Text.UTF8Encoding $false

$htmlFiles = Get-ChildItem -Path $siteDir -Recurse -Filter "*.html" |
  Where-Object { $_.FullName -notmatch "\\(\.git|_backups)\\" }

foreach ($file in $htmlFiles) {
  $html    = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
  $updated = $html

  # Keep titles clean (strip any stray v.XXX prefix)
  if ($updated -match '<title>(.*?)</title>') {
    $currentTitle = $Matches[1].Trim()
    $cleanTitle   = ($currentTitle -replace '^v\.\d+\s+', '').Trim()
    if ($cleanTitle -cne $currentTitle) {
      $updated = $updated -replace '<title>.*?</title>', "<title>$cleanTitle</title>"
    }
  }

  # Bump ?v=XXX cache-buster on local CSS/JS references
  $updated = [regex]::Replace($updated, '(href|src)="([^"]+\.(?:css|js))(?:\?v=\d+)?"', "`$1=`"`$2?v=$nextVer`"")

  if ($updated -ne $html) {
    [System.IO.File]::WriteAllText($file.FullName, $updated, $utf8NoBom)
  }
}

git add -A
$commitMsg = if ($Message) { "Deploy $verTag - $Message" } else { "Deploy $verTag" }
git commit -m $commitMsg
git push

Write-Host "Deployed $verTag (clean titles + CSS/JS cache busters updated)" -ForegroundColor Green