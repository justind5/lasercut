param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"

# Always run from the folder where deploy.ps1 lives
$siteDir = if ($PSScriptRoot) { $PSScriptRoot } else { "C:\Users\damnj\OneDrive\Desktop\Website" }
Set-Location $siteDir

# 1. Case-sensitive image path audit against Git
Write-Host "Running case-sensitive image audit..." -ForegroundColor Cyan
$gitFiles = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
$gitLower = @{}

git ls-files | ForEach-Object {
  $p = "/" + $_.Trim()
  [void]$gitFiles.Add($p)
  $gitLower[$p.ToLower()] = $p
}

$scanFiles = Get-ChildItem -Path $siteDir -Recurse -Include "*.html","*.css","*.js" |
  Where-Object { $_.FullName -notmatch "\\(\.git|_backups)\\" }

$errors = @()
foreach ($file in $scanFiles) {
  $relFile = $file.FullName.Replace($siteDir, "").TrimStart("\")
  $lines   = Get-Content $file.FullName -Encoding UTF8

  for ($i = 0; $i -lt $lines.Count; $i++) {
    $line = $lines[$i]
    $hits = [regex]::Matches($line, '(?:/photos/|/brand/)[^"''\s\)>`]+\.(?:jpg|jpeg|png|webp|svg|gif|ico)', 'IgnoreCase')
    foreach ($h in $hits) {
      $decodedRef = [System.Uri]::UnescapeDataString($h.Value)
      if (-not $gitFiles.Contains($decodedRef)) {
        if ($gitLower.ContainsKey($decodedRef.ToLower())) {
          $errors += ("CASE MISMATCH | {0}:{1} | Ref: {2}  -->  Git: {3}" -f $relFile, ($i + 1), $decodedRef, $gitLower[$decodedRef.ToLower()])
        } else {
          $errors += ("MISSING FILE  | {0}:{1} | Ref: {2}" -f $relFile, ($i + 1), $decodedRef)
        }
      }
    }
  }
}

if ($errors.Count -gt 0) {
  Write-Host "`nDeploy blocked! Found $($errors.Count) image path issue(s):" -ForegroundColor Red
  $errors | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }
  exit 1
}
Write-Host "Image audit passed (0 mismatches, 0 missing)." -ForegroundColor Green

# 2. Clean titles & bump ?v=XXX cache-busters on CSS/JS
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

# 3. Commit and push
git add -A
$commitMsg = if ($Message) { "Deploy $verTag - $Message" } else { "Deploy $verTag" }
git commit -m $commitMsg
git push

Write-Host "Deployed $verTag (audit passed + clean titles + CSS/JS cache busters updated)" -ForegroundColor Green