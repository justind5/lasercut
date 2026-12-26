param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"

$nextVer = [int](git rev-list --count HEAD) + 1
$verTag  = "v.$nextVer"
$utf8NoBom = New-Object System.Text.UTF8Encoding $false

foreach ($file in @("index.html", "custom.html")) {
  $path = Join-Path (Get-Location) $file
  if (-not (Test-Path $path)) { continue }
  $html = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)

  if ($html -match '<title>.*?Colorado Artwork.*?</title>') {
    $html = $html -replace '(<title>.*?)(?:v\.?\d+\s+)?(Colorado Artwork.*?</title>)', "`${1}$verTag `${2}"
    [System.IO.File]::WriteAllText($path, $html, $utf8NoBom)
  } else {
    Write-Warning "Could not find <title> containing 'Colorado Artwork' in $file"
  }
}

git add -A
$commitMsg = if ($Message) { "Deploy $verTag - $Message" } else { "Deploy $verTag" }
git commit -m $commitMsg
git push

Write-Host "Deployed $verTag" -ForegroundColor Green