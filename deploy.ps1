param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"

# 1. Compute next version from local git commit count
$nextVer = [int](git rev-list --count HEAD) + 1
$verTag = "v0.$nextVer"

# 2. Update the footer version in index.html (UTF-8 without BOM)
$indexPath = Join-Path (Get-Location) "index.html"
$html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)

if ($html -match 'id="site-version">[^<]*</span>') {
  $html = $html -replace 'id="site-version">[^<]*</span>', "id=`"site-version`">$verTag</span>"
} else {
  Write-Warning 'Could not find <span id="site-version">...</span> in index.html'
}

$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($indexPath, $html, $utf8NoBom)

# 3. Stage, commit, and push
git add -A
$commitMsg = if ($Message) { "Deploy $verTag - $Message" } else { "Deploy $verTag" }
git commit -m $commitMsg
git push

Write-Host "Deployed $verTag" -ForegroundColor Green
