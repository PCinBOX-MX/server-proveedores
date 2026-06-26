param(
  [Parameter(Mandatory = $true)]
  [string]$RepoPath
)

Set-Location $RepoPath
$branch = git branch --show-current
if ($branch -ne "validateAll") {
  Write-Error "Repo $RepoPath no esta en validateAll (actual: $branch)"
  exit 1
}

$repoName = Split-Path $RepoPath -Leaf
$skipPatterns = @(
  "^tmp/",
  "^tmp\\",
  "node_modules/",
  "node_modules\\",
  "\.tmp\d+$"
)

function Should-Skip([string]$path) {
  foreach ($p in $skipPatterns) {
    if ($path -match $p) { return $true }
  }
  return $false
}

function Get-CommitMessage([string]$repo, [string]$file) {
  $name = Split-Path $file -Leaf
  if ($name -match "^\.env") {
    return "ValidateAll: actualizar $name en $repo"
  }
  return "ValidateAll: cambios en $file ($repo)"
}

$lines = @(git status --porcelain)
if ($lines.Count -eq 0) {
  Write-Host "[$repoName] sin cambios pendientes"
  exit 0
}

$committed = 0
$skipped = 0

foreach ($line in $lines) {
  if ([string]::IsNullOrWhiteSpace($line)) { continue }

  $path = $line.Substring(3).Trim()
  if ($path -match " -> ") {
    $path = ($path -split " -> ")[-1].Trim()
  }

  $normalized = $path -replace "\\", "/"
  if (Should-Skip $normalized) {
    $skipped++
    continue
  }

  $leafName = Split-Path $path -Leaf
  if ($leafName -match "^\.env") {
    git add -f -- $path 2>$null
  } else {
    git add -A -- $path 2>$null
  }

  $staged = git diff --cached --name-only
  if (-not $staged) {
    $skipped++
    continue
  }

  $msg = Get-CommitMessage $repoName $normalized
  git commit -m $msg | Out-Null
  if ($LASTEXITCODE -eq 0) {
    $committed++
    Write-Host "[$repoName] OK: $normalized"
  } else {
    Write-Warning "[$repoName] FAIL: $normalized"
  }
}

Write-Host "[$repoName] commits: $committed, omitidos: $skipped"

# .env* ignorados sin cambios en status (--ignored)
Get-ChildItem -Path $RepoPath -Filter ".env*" -File -Force -ErrorAction SilentlyContinue | ForEach-Object {
  $rel = $_.Name
  git add -f -- $rel 2>$null
  $staged = git diff --cached --name-only
  if ($staged -contains $rel) {
    $msg = Get-CommitMessage $repoName $rel
    git commit -m $msg | Out-Null
    if ($LASTEXITCODE -eq 0) {
      Write-Host "[$repoName] OK (force): $rel"
    }
  }
}
