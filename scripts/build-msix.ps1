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

function Assert-CommandAvailable {
  param([Parameter(Mandatory = $true)][string]$Name)

  $cmd = Get-Command $Name -ErrorAction SilentlyContinue
  if (-not $cmd) {
    throw "Required tool '$Name' was not found on PATH."
  }
  return $cmd.Source
}

function Find-WindowsSdkTool {
  param([Parameter(Mandatory = $true)][string]$ToolName)

  $cmd = Get-Command $ToolName -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $pf86 = ${env:ProgramFiles(x86)}
  if (-not $pf86) {
    throw "ProgramFiles(x86) environment variable is not set; cannot locate Windows SDK tool '$ToolName'"
  }

  $kitsRoot = Join-Path $pf86 'Windows Kits\10\bin'
  if (-not (Test-Path $kitsRoot)) {
    throw "Windows SDK bin directory not found at $kitsRoot"
  }

  $versionDirs = Get-ChildItem -Path $kitsRoot -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+\.\d+$' } |
    Sort-Object { [version]$_.Name } -Descending

  foreach ($dir in $versionDirs) {
    foreach ($sdkArch in @('x64', 'x86', 'arm64')) {
      $candidate = Join-Path $dir.FullName "$sdkArch\$ToolName"
      if (Test-Path $candidate) {
        return $candidate
      }
    }
  }

  throw "Required Windows SDK tool '$ToolName' was not found under $kitsRoot"
}

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
Push-Location $repoRoot
try {
  $pkg = Get-Content (Join-Path $repoRoot 'package.json') -Raw | ConvertFrom-Json
  $semver = [string]$pkg.version
  if ($semver -notmatch '^\d+\.\d+\.\d+$') {
    throw "Expected 3-part SemVer in package.json, got '$semver'"
  }
  $msixVersion = "$semver.0"
  $targetTriple = if ($Arch -eq 'arm64') { 'aarch64-pc-windows-msvc' } else { 'x86_64-pc-windows-msvc' }
  $tauriCliSpec = '@tauri-apps/cli@2'
  $tauriExecPrefix = @('--yes', "--package=$tauriCliSpec", '--', 'tauri')

  Write-Host "Building DropPDF MSIX package version $msixVersion ($Arch / $targetTriple)..."

  # Preflight tool & SDK checks before starting the Rust/Tauri build
  $nodePath = Assert-CommandAvailable 'node'
  $npxPath = Assert-CommandAvailable 'npx'
  $rustcPath = Assert-CommandAvailable 'rustc'
  $cargoPath = Assert-CommandAvailable 'cargo'
  Write-Host "node:  $nodePath"
  Write-Host "npx:   $npxPath"
  Write-Host "rustc: $rustcPath"
  Write-Host "cargo: $cargoPath"

  $rustupCmd = Get-Command rustup -ErrorAction SilentlyContinue
  if ($rustupCmd) {
    $installedTargets = & $rustupCmd.Source target list --installed
    if ($LASTEXITCODE -ne 0) {
      throw "rustup target list --installed failed with exit code $LASTEXITCODE"
    }
    if (-not ($installedTargets | Where-Object { $_.Trim() -eq $targetTriple })) {
      throw "Rust target '$targetTriple' is not installed. Run: rustup target add $targetTriple"
    }
    Write-Host "Rust target ready: $targetTriple"
  } else {
    Write-Warning "rustup not found on PATH; skipping target installation check for '$targetTriple'."
  }

  $makePri = Find-WindowsSdkTool 'makepri.exe'
  $makeAppx = Find-WindowsSdkTool 'makeappx.exe'
  Write-Host "makepri.exe:  $makePri"
  Write-Host "makeappx.exe: $makeAppx"

  $templatePath = Join-Path $repoRoot 'src-tauri\msix\AppxManifest.xml.template'
  if (-not (Test-Path $templatePath)) {
    throw "MSIX manifest template not found at $templatePath"
  }
  $assetsSource = Join-Path $repoRoot 'src-tauri\msix\assets'
  if (-not (Test-Path $assetsSource)) {
    throw "MSIX assets directory not found at $assetsSource"
  }

  Write-Host "Checking Tauri CLI ($tauriCliSpec)..."
  $tauriVersionArgs = $tauriExecPrefix + @('--version')
  & npx @tauriVersionArgs
  if ($LASTEXITCODE -ne 0) {
    throw "Failed to resolve Tauri CLI ($tauriCliSpec) via npx (exit code $LASTEXITCODE)"
  }

  # Enable Store-only frontend behavior (disables GitHub update checks & Authenticode warning, hides UPI)
  $env:VITE_STORE_MSIX = '1'

  # Build Tauri executable with the store-msix Cargo feature, skipping NSIS/MSI bundling.
  # Uses @tauri-apps/cli@2 explicitly because package.json does not include @tauri-apps/cli.
  $tauriArgs = $tauriExecPrefix + @('build', '--no-bundle', '--target', $targetTriple, '--features', 'store-msix')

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
  Copy-Item (Join-Path $assetsSource '*') $assetsStage -Force

  # Render AppxManifest.xml with 4-part version and target architecture
  $manifest = Get-Content $templatePath -Raw
  $manifest = $manifest.Replace('__MSIX_VERSION__', $msixVersion).Replace('__ARCH__', $Arch)
  $manifestPath = Join-Path $stageDir 'AppxManifest.xml'
  [System.IO.File]::WriteAllText($manifestPath, $manifest, (New-Object System.Text.UTF8Encoding($false)))

  # Generate resources.pri so targetsize/unplated taskbar icon qualifiers resolve cleanly.
  # Keep priconfig.xml outside the staging directory so it is never indexed or packed.
  $priConfig = Join-Path ([System.IO.Path]::GetTempPath()) "droppdf-priconfig-$PID.xml"
  $priOut = Join-Path $stageDir 'resources.pri'
  try {
    Write-Host "Generating PRI config with $makePri..."
    & $makePri createconfig /cf $priConfig /dq en-US /o
    if ($LASTEXITCODE -ne 0) {
      throw "makepri createconfig failed with exit code $LASTEXITCODE"
    }
    & $makePri new /pr $stageDir /cf $priConfig /mn $manifestPath /in DropPDF.DropPDF /of $priOut /o
    if ($LASTEXITCODE -ne 0) {
      throw "makepri new failed with exit code $LASTEXITCODE"
    }
    if (-not (Test-Path $priOut)) {
      throw "Expected PRI file was not created at $priOut"
    }
  } finally {
    Remove-Item $priConfig -Force -ErrorAction SilentlyContinue
  }

  # Pack .msix (unsigned for Microsoft Store submission; Partner Center signs uploaded packages)
  $resolvedOutDir = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $repoRoot $OutDir }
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
  if (-not (Test-Path $msixPath)) {
    throw "Expected MSIX package was not created at $msixPath"
  }

  Write-Host "MSIX package created: $msixPath"
} finally {
  Pop-Location
}
