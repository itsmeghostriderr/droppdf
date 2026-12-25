#Requires -Version 5.1
<#
.SYNOPSIS
  Builds the optional Microsoft Store MSIX package for DropPDF.
  Does NOT alter the standard .exe, .msi, Linux, or web builds.

.PARAMETER Arch
  Target architecture: x64 (default) or arm64.

.PARAMETER OutDir
  Directory where the generated .msix file will be written.
#>
param(
  [ValidateSet('x64', 'arm64')]
  [string]$Arch = 'x64',
  [string]$OutDir = 'msix-out'
)

$ErrorActionPreference = 'Stop'

function Find-WindowsSdkTool {
  param([Parameter(Mandatory = $true)][string]$ToolName)

  $cmd = Get-Command $ToolName -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $kitsRoot = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
  if (-not (Test-Path $kitsRoot)) {
    throw "Windows SDK bin directory not found at $kitsRoot"
  }

  $found = Get-ChildItem -Path $kitsRoot -Directory |
    Sort-Object Name -Descending |
    ForEach-Object { Join-Path $_.FullName "x64\$ToolName" } |
    Where-Object { Test-Path $_ } |
    Select-Object -First 1

  if (-not $found) {
    throw "Required Windows SDK tool '$ToolName' was not found under $kitsRoot"
  }
  return $found
}

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $repoRoot

$pkg = Get-Content (Join-Path $repoRoot 'package.json') -Raw | ConvertFrom-Json
$semver = [string]$pkg.version
if ($semver -notmatch '^\d+\.\d+\.\d+$') {
  throw "Expected 3-part SemVer in package.json, got '$semver'"
}
$msixVersion = "$semver.0"
Write-Host "Building DropPDF MSIX package version $msixVersion ($Arch)..."

# Enable Store-only frontend behavior (disables GitHub update checks & Authenticode warning, hides UPI)
$env:VITE_STORE_MSIX = '1'

# Build Tauri executable with the store-msix Cargo feature, skipping NSIS/MSI bundling
$targetTriple = if ($Arch -eq 'arm64') { 'aarch64-pc-windows-msvc' } else { 'x86_64-pc-windows-msvc' }
$tauriArgs = @('tauri', 'build', '--no-bundle', '--target', $targetTriple, '--features', 'store-msix')

Write-Host "Running: npx $($tauriArgs -join ' ')"
& npx @tauriArgs
if ($LASTEXITCODE -ne 0) {
  throw "Tauri build failed with exit code $LASTEXITCODE"
}

$exePath = Join-Path $repoRoot "src-tauri\target\$targetTriple\release\droppdf.exe"
if (-not (Test-Path $exePath)) {
  throw "Built executable not found at $exePath"
}

$stageDir = Join-Path $repoRoot 'src-tauri\target\msix-stage'
if (Test-Path $stageDir) {
  Remove-Item -Path $stageDir -Recurse -Force
}
$assetsStage = Join-Path $stageDir 'Assets'
New-Item -ItemType Directory -Path $assetsStage -Force | Out-Null

# Stage binary and visual assets
Copy-Item $exePath (Join-Path $stageDir 'droppdf.exe') -Force
Copy-Item (Join-Path $repoRoot 'src-tauri\msix\assets\*') $assetsStage -Force

# Render AppxManifest.xml with 4-part version and target architecture
$templatePath = Join-Path $repoRoot 'src-tauri\msix\AppxManifest.xml.template'
$manifest = Get-Content $templatePath -Raw
$manifest = $manifest.Replace('__MSIX_VERSION__', $msixVersion).Replace('__ARCH__', $Arch)
$manifestPath = Join-Path $stageDir 'AppxManifest.xml'
[System.IO.File]::WriteAllText($manifestPath, $manifest, (New-Object System.Text.UTF8Encoding($false)))

# Generate resources.pri so targetsize/unplated taskbar icon qualifiers resolve cleanly
$makePri = Find-WindowsSdkTool 'makepri.exe'
$priConfig = Join-Path $stageDir 'priconfig.xml'
Write-Host "Generating PRI config with $makePri..."
& $makePri createconfig /cf $priConfig /dq en-US /o
if ($LASTEXITCODE -ne 0) {
  throw "makepri createconfig failed with exit code $LASTEXITCODE"
}
& $makePri new /pr $stageDir /cf $priConfig /mn $manifestPath /of (Join-Path $stageDir 'resources.pri') /o
if ($LASTEXITCODE -ne 0) {
  throw "makepri new failed with exit code $LASTEXITCODE"
}
Remove-Item $priConfig -Force -ErrorAction SilentlyContinue

# Pack .msix (unsigned for Microsoft Store submission; Partner Center signs uploaded packages)
$makeAppx = Find-WindowsSdkTool 'makeappx.exe'
$resolvedOutDir = Join-Path $repoRoot $OutDir
New-Item -ItemType Directory -Path $resolvedOutDir -Force | Out-Null
$msixPath = Join-Path $resolvedOutDir "DropPDF_${msixVersion}_${Arch}.msix"
if (Test-Path $msixPath) {
  Remove-Item $msixPath -Force
}

Write-Host "Packing MSIX with $makeAppx..."
& $makeAppx pack /d $stageDir /p $msixPath /o
if ($LASTEXITCODE -ne 0) {
  throw "makeappx pack failed with exit code $LASTEXITCODE"
}

Write-Host "MSIX package created: $msixPath"
