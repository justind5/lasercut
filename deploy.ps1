param(
  [string]$Message = "",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

# Always run from the folder where deploy.ps1 lives
$siteDir   = if ($PSScriptRoot) { $PSScriptRoot } else { "C:\Users\damnj\OneDrive\Desktop\Website" }
$baseUrl   = "https://coloradoartwork.com"
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
Set-Location $siteDir

if ($DryRun) {
  Write-Host "=== DRY RUN MODE (no files modified, no commit/push) ===" -ForegroundColor Magenta
}

# 1. Case-sensitive image path audit (includes tracked + untracked files, respects .gitignore)
Write-Host "Running case-sensitive image audit..." -ForegroundColor Cyan
$gitFiles = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
$gitLower = @{}

git ls-files --cached --others --exclude-standard | ForEach-Object {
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

# 1b. Warn (non-blocking) if any image referenced in index.html exceeds 250 KB + show total MB
$maxKB   = 250
$idxRaw  = [System.IO.File]::ReadAllText("$siteDir\index.html", [System.Text.Encoding]::UTF8)
$idxImgs = [regex]::Matches($idxRaw, '(?:/photos/|/brand/)[^"''\s\)>`]+\.(?:jpg|jpeg|png|webp|gif)', 'IgnoreCase') |
  ForEach-Object { [System.Uri]::UnescapeDataString($_.Value) } | Sort-Object -Unique

$heavyImgs = @()
$totalKB   = 0
foreach ($rel in $idxImgs) {
  $full = Join-Path $siteDir ($rel.TrimStart("/").Replace("/", "\"))
  if (Test-Path $full) {
    $kb = [Math]::Round((Get-Item $full).Length / 1KB, 1)
    $totalKB += $kb
    if ($kb -gt $maxKB) {
      $heavyImgs += ("HEAVY IMAGE   | {0,6} KB | {1}" -f $kb, $rel)
    }
  }
}

$totalMB = [Math]::Round($totalKB / 1024, 2)
Write-Host ("Homepage image payload: {0} MB across {1} unique file(s)." -f $totalMB, $idxImgs.Count) -ForegroundColor Cyan

# 1c. Estimate initial above-the-fold (eager) vs. deferred (lazy) payload on index.html
$eagerBytes = (Get-Item "$siteDir\index.html").Length
$lazyBytes  = 0
$seenAssets = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

# Local CSS/JS referenced in index.html (always eager)
[regex]::Matches($idxRaw, '(?:href|src)="(/[^"?#]+\.(?:css|js))(?:\?[^"]*)?"', 'IgnoreCase') | ForEach-Object {
  $rel  = $_.Groups[1].Value
  $full = Join-Path $siteDir ($rel.TrimStart("/").Replace("/", "\"))
  if ((Test-Path $full) -and $seenAssets.Add($rel)) {
    $eagerBytes += (Get-Item $full).Length
  }
}

# Split <img> tags into eager vs. lazy
[regex]::Matches($idxRaw, '<img\b[^>]*>', 'IgnoreCase') | ForEach-Object {
  $tag = $_.Value
  if ($tag -match 'src="(/[^"]+)"') {
    $rel  = [System.Uri]::UnescapeDataString($Matches[1])
    $full = Join-Path $siteDir ($rel.TrimStart("/").Replace("/", "\"))
    if ((Test-Path $full) -and $seenAssets.Add($rel)) {
      $len = (Get-Item $full).Length
      if ($tag -match 'loading\s*=\s*"lazy"') {
        $lazyBytes += $len
      } else {
        $eagerBytes += $len
      }
    }
  }
}

# Include hero-bg.jpg if loaded via CSS background-image
$heroFull = Join-Path $siteDir "brand\hero-bg.jpg"
if ((Test-Path $heroFull) -and $seenAssets.Add("/brand/hero-bg.jpg")) {
  $eagerBytes += (Get-Item $heroFull).Length
}

$eagerKB = [Math]::Round($eagerBytes / 1KB, 1)
$lazyMB  = [Math]::Round($lazyBytes / 1MB, 2)
Write-Host ("Initial (eager) load: {0} KB  |  Deferred (lazy gallery): {1} MB" -f $eagerKB, $lazyMB) -ForegroundColor Cyan

if ($heavyImgs.Count -gt 0) {
  Write-Host "`nWarning: $($heavyImgs.Count) homepage image(s) exceed $maxKB KB:" -ForegroundColor Yellow
  $heavyImgs | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }
} else {
  Write-Host "Homepage image size check passed (all under $maxKB KB)." -ForegroundColor Green
}

# 2. Auto-rebuild sitemap.xml from live /art/ links in index.html (UTF-8, no BOM)
$liveSlugs = [regex]::Matches($idxRaw, 'href="/art/([^/"]+)/?"') |
  ForEach-Object { $_.Groups[1].Value.ToLower() } | Sort-Object -Unique

$coreUrls = @("/", "/about/", "/faq/", "/contact/", "/privacy/", "/terms/")
$smLines  = @(
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
)
foreach ($u in $coreUrls)  { $smLines += "  <url><loc>$baseUrl$u</loc></url>" }
foreach ($s in $liveSlugs) { $smLines += "  <url><loc>$baseUrl/art/$s/</loc></url>" }
$smLines += '</urlset>'

$newSitemap = ($smLines -join "`r`n") + "`r`n"
$smPath     = "$siteDir\sitemap.xml"
$oldSitemap = if (Test-Path $smPath) { [System.IO.File]::ReadAllText($smPath, [System.Text.Encoding]::UTF8) } else { "" }

if ($newSitemap -cne $oldSitemap) {
  $null = [xml]$newSitemap
  if ($DryRun) {
    Write-Host "[DryRun] Would update sitemap.xml ($($coreUrls.Count) core + $($liveSlugs.Count) live /art/ URLs)." -ForegroundColor Yellow
  } else {
    [System.IO.File]::WriteAllText($smPath, $newSitemap, $utf8NoBom)
    Write-Host "Updated sitemap.xml ($($coreUrls.Count) core + $($liveSlugs.Count) live /art/ URLs)." -ForegroundColor Green
  }
} else {
  Write-Host "sitemap.xml already in sync ($($liveSlugs.Count) live /art/ URLs)." -ForegroundColor Cyan
}

# 3. Verify every live /art/ page has a canonical tag & Product JSON-LD schema
$seoIssues = @()
foreach ($s in $liveSlugs) {
  $p = "$siteDir\art\$s\index.html"
  if (-not (Test-Path $p)) {
    $seoIssues += "MISSING PAGE  | /art/$s/index.html"
    continue
  }
  $pageHtml = [System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8)
  if ($pageHtml -notmatch 'rel="canonical"') {
    $seoIssues += "NO CANONICAL  | /art/$s/index.html"
  }
  if ($pageHtml -notmatch '"@type"\s*:\s*"Product"') {
    $seoIssues += "NO PRODUCT LD | /art/$s/index.html"
  }
}

if ($seoIssues.Count -gt 0) {
  Write-Host "`nDeploy blocked! Found $($seoIssues.Count) SEO/schema issue(s) on live /art/ pages:" -ForegroundColor Red
  $seoIssues | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }
  exit 1
}
Write-Host "SEO/schema audit passed (all $($liveSlugs.Count) live /art/ pages have canonical + Product JSON-LD)." -ForegroundColor Green

# Stop here if running a dry run
if ($DryRun) {
  Write-Host "`nDry run complete - all audits passed. Nothing was modified, committed, or pushed." -ForegroundColor Magenta
  exit 0
}

# 4. Clean titles & bump ?v=XXX cache-busters on CSS/JS
$nextVer = [int](git rev-list --count HEAD) + 1
$verTag  = "v.$nextVer"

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

  # Bump ?v=XXX cache-buster on local CSS/JS references (uses \x22 to avoid quote escaping issues)
  $updated = [regex]::Replace($updated, '(href|src)=\x22([^\x22]+\.(?:css|js))(?:\?v=\d+)?\x22', "`$1=`"`$2?v=$nextVer`"")

  if ($updated -ne $html) {
    [System.IO.File]::WriteAllText($file.FullName, $updated, $utf8NoBom)
  }
}

# 5. Commit and push
git add -A
$commitMsg = if ($Message) { "Deploy $verTag - $Message" } else { "Deploy $verTag" }
git commit -m $commitMsg
git push

Write-Host "Deployed $verTag (image audit + sitemap + SEO/schema + clean titles + cache busters)" -ForegroundColor Green