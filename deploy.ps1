param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"

# 1. Compute next version from local git commit count
$nextVer = [int](git rev-list --count HEAD) + 1
$verTag = "v0.$nextVer"
$utf8NoBom = New-Object System.Text.UTF8Encoding $false

# 2. Update the footer version in index.html
$indexPath = Join-Path (Get-Location) "index.html"
$html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)

if ($html -match '(<span[^>]*id="site-version"[^>]*>)[^<]*(</span>)') {
  $html = $html -replace '(<span[^>]*id="site-version"[^>]*>)[^<]*(</span>)', "`${1}$verTag`${2}"
  [System.IO.File]::WriteAllText($indexPath, $html, $utf8NoBom)
} else {
  Write-Warning 'Could not find <span id="site-version">...</span> in index.html'
}

# 3. Sync the footer version in custom.html
$customPath = Join-Path (Get-Location) "custom.html"
if (Test-Path $customPath) {
  $customHtml = [System.IO.File]::ReadAllText($customPath, [System.Text.Encoding]::UTF8)
  if ($customHtml -match '(<span[^>]*id="custom-version"[^>]*>)[^<]*(</span>)') {
    $customHtml = $customHtml -replace '(<span[^>]*id="custom-version"[^>]*>)[^<]*(</span>)', "`${1}$verTag`${2}"
    [System.IO.File]::WriteAllText($customPath, $customHtml, $utf8NoBom)
  } else {
    Write-Warning 'Could not find <span id="custom-version">...</span> in custom.html'
  }
}

# 4. Stage, commit, and push
git add -A
$commitMsg = if ($Message) { "Deploy $verTag - $Message" } else { "Deploy $verTag" }
git commit -m $commitMsg
git push

Write-Host "Deployed $verTag" -ForegroundColor Green
