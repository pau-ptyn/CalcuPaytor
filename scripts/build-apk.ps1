# Builds the installable APK: dist\CalcuPaytor-<version>.apk
# Usage: powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1 [-Install]
#
# Windows limits paths to 260 characters and the native libraries exceed that from a normal
# project folder, so the build runs in a copy at C:\cpay. Edit code here, never in the copy.
param([switch]$Install)
$ErrorActionPreference = 'Stop'
$source = Split-Path $PSScriptRoot -Parent
$work = 'C:\cpay'
$marker = Join-Path $work '.calcupaytor-build-copy'

if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr' }
$env:NODE_ENV = 'production'
$env:CI = '1'
$env:Path = "C:\Program Files\nodejs;$env:ANDROID_HOME\platform-tools;$env:Path"

# The copy is mirrored, which deletes extra files, so never touch a folder this script did not make.
if ((Test-Path $work) -and -not (Test-Path $marker)) { throw "$work exists but was not made by this script." }
New-Item -ItemType Directory -Force $work | Out-Null
New-Item -ItemType File -Force $marker | Out-Null

Set-Location $source
npx.cmd expo prebuild --platform android --no-install
if ($LASTEXITCODE) { throw 'expo prebuild failed' }

# Keep build output out of the copy in both directions, so rebuilds stay fast.
$modules = Get-ChildItem "$source\node_modules" -Directory -Recurse -Depth 3 -Filter android -ErrorAction SilentlyContinue |
  ForEach-Object { $_.FullName.Substring($source.Length) }
$output = @('\dist', '\android\build', '\android\app\build') + ($modules | ForEach-Object { "$_\build" })
$skip = @('.cxx', '.gradle', '.expo', '.git') + ($output | ForEach-Object { "$source$_"; "$work$_" })
robocopy $source $work /MIR /MT:8 /XD $skip /XF .calcupaytor-build-copy /NFL /NDL /NJH /NP | Out-Host
if ($LASTEXITCODE -ge 8) { throw 'Copying the project failed' }

Set-Location "$work\android"
# No daemon: Gradle's helpers would otherwise keep several GB of memory after the build.
.\gradlew.bat assembleRelease '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64' --console=plain --no-daemon '-Pkotlin.compiler.execution.strategy=in-process'
if ($LASTEXITCODE) { throw 'The Android build failed' }

$version = (Get-Content "$source\app.json" -Raw | ConvertFrom-Json).expo.version
New-Item -ItemType Directory -Force "$source\dist" | Out-Null
$apk = "$source\dist\CalcuPaytor-$version.apk"
Copy-Item "$work\android\app\build\outputs\apk\release\app-release.apk" $apk -Force
"APK ready: $apk ($([math]::Round((Get-Item $apk).Length / 1MB, 1)) MB)"
if ($Install) { adb install -r $apk }
