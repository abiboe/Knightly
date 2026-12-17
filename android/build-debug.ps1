param(
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$BuildTools = '37.0.0',
    [string]$Platform = 'android-37.0',
    [string]$KeyStore = "$HOME\.android\debug.keystore"
)
$ErrorActionPreference = 'Stop'
$tools = Join-Path $Sdk "build-tools\$BuildTools"
$api = Join-Path $Sdk "platforms\$Platform\android.jar"
function Invoke-BuildStep([string]$program, [string[]]$arguments) {
    & $program @arguments
    if ($LASTEXITCODE -ne 0) { throw "$program failed ($LASTEXITCODE)" }
}
if (!(Test-Path $KeyStore)) { throw 'An Android debug keystore is required.' }
$net="$PSScriptRoot\..\evidence\v2\nn-1a298aa575a0.nnue"
if(!(Test-Path $net) -or !(Test-Path "$PSScriptRoot\build\native\libknightly_neon.so")){throw 'Run android/prepare-native.ps1 first.'}
if((Get-FileHash $net).Hash -ne '1A298AA575A085434D29027978DC36867FE9C5BCEA9376654B7A8EBA1E52DFC2'){throw 'Unexpected Stockfish network'}
$out = Join-Path $PSScriptRoot "build\$([guid]::NewGuid())"
New-Item -ItemType Directory -Path "$out\classes" | Out-Null
Push-Location $out
try {
    # Keep release data and signing identity separate from the local test build.
    [xml]$manifest = Get-Content "$PSScriptRoot\AndroidManifest.xml" -Raw
    $manifest.manifest.package = 'app.knightly.av.review.debug'
    $ns = 'http://schemas.android.com/apk/res/android'
    $app = $manifest.manifest.application
    $app.SetAttribute('label',$ns,'Knightly') | Out-Null
    $app.activity.SetAttribute('name',$ns,'app.knightly.av.review.Main') | Out-Null
    $manifest.Save("$out\AndroidManifest.xml")
    New-Item -Type Directory -Path assets,lib\arm64-v8a -Force | Out-Null
    Get-ChildItem "$PSScriptRoot\..\knight\dist" -File | Where-Object Name -NotLike 'stockfish-19-single.*' | Copy-Item -Destination assets
    Copy-Item $net assets
    Copy-Item "$PSScriptRoot\..\tests\thermal.html" assets
    Copy-Item "$PSScriptRoot\build\native\libknightly_*.so" lib\arm64-v8a
    Invoke-BuildStep javac @('-encoding','UTF-8','--release','8','-classpath',$api,'-d','classes',"$PSScriptRoot\Main.java","$PSScriptRoot\NativeEngine.java","$PSScriptRoot\EnginePolicy.java","$PSScriptRoot\ReviewForegroundService.java")
    Invoke-BuildStep jar @('cf','app.jar','-C','classes','.')
    Invoke-BuildStep "$tools\d8.bat" @('--min-api','26','--lib',$api,'app.jar')
    Invoke-BuildStep "$tools\aapt2.exe" @('compile','--dir',"$PSScriptRoot\res",'-o','res.zip')
    Invoke-BuildStep "$tools\aapt2.exe" @('link','-I',$api,'--manifest','AndroidManifest.xml','-A','assets','-o','app.apk','res.zip')
    Invoke-BuildStep "$tools\aapt.exe" @('add','app.apk','classes.dex','lib/arm64-v8a/libknightly_dot.so','lib/arm64-v8a/libknightly_neon.so')
    Invoke-BuildStep "$tools\zipalign.exe" @('-f','4','app.apk','aligned.apk')
    $apk = "$PSScriptRoot\Knightly-2.0.apk"
    Invoke-BuildStep "$tools\apksigner.bat" @('sign','--ks',$KeyStore,'--ks-key-alias','androiddebugkey','--ks-pass','pass:android','--key-pass','pass:android','--out',$apk,'aligned.apk')
    Invoke-BuildStep "$tools\apksigner.bat" @('verify','--verbose','--print-certs',$apk)
    Get-FileHash $apk
} finally {
    Pop-Location
}
