param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"

$nextVer = [int](git rev-list --count HEAD) + 1
$verTag  = "v.$nextVer"
$utf8NoBom = New-Object System.Text.UTF8Encoding $false

$htmlFiles = Get-ChildItem -Path (Get-Location) -Recurse -Filter "*.html" |
  Where-Object { $_.FullName -notmatch "\\\.git\\" }

foreach ($file in $htmlFiles) {
  $html = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
  if ($html -match '<title>(.*?)</title>') {
    $currentTitle = $Matches[1].Trim()
    # Strip any existing v.XXX prefix
    $cleanTitle = ($currentTitle -replace '^v\.\d+\s+', '').Trim()

    # Keep index.html and custom.html aligned with the rest of the site
    if ($file.Name -eq "index.html" -and $file.DirectoryName -eq (Get-Location).Path -and $cleanTitle -eq "Colorado Artwork") {
      $cleanTitle = "Shop | Colorado Artwork"
    } elseif ($file.Name -eq "custom.html" -and $file.DirectoryName -eq (Get-Location).Path -and $cleanTitle -eq "Colorado Artwork") {
      $cleanTitle = "Custom Colors | Colorado Artwork"
    }

    $newTitle = "$verTag $cleanTitle"
    $updated = $html -replace '<title>.*?</title>', "<title>$newTitle</title>"
    if ($updated -ne $html) {
      [System.IO.File]::WriteAllText($file.FullName, $updated, $utf8NoBom)
    }
  }
}

git add -A
$commitMsg = if ($Message) { "Deploy $verTag - $Message" } else { "Deploy $verTag" }
git commit -m $commitMsg
git push

Write-Host "Deployed $verTag" -ForegroundColor Green