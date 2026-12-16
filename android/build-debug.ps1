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
foreach ($extension in 'js','wasm') {
    if (!(Test-Path "$PSScriptRoot\..\knight\dist\stockfish-19-single.$extension")) {
        throw 'Full Stockfish 19 is missing. Run npm ci --ignore-scripts and npm run engine in the project folder.'
    }
}
$out = Join-Path $PSScriptRoot "build\$([guid]::NewGuid())"
New-Item -ItemType Directory -Path "$out\classes" | Out-Null
Push-Location $out
try {
    # Keep release data and signing identity separate from the local test build.
    [xml]$manifest = Get-Content "$PSScriptRoot\AndroidManifest.xml" -Raw
    $manifest.manifest.package = 'app.knightly.av.review.debug'
    $ns = 'http://schemas.android.com/apk/res/android'
    $app = $manifest.manifest.application
    $app.SetAttribute('label',$ns,'Knightly Test') | Out-Null
    $app.activity.SetAttribute('name',$ns,'app.knightly.av.review.Main') | Out-Null
    $manifest.Save("$out\AndroidManifest.xml")
    Invoke-BuildStep javac @('-encoding','UTF-8','--release','8','-classpath',$api,'-d','classes',"$PSScriptRoot\Main.java")
    Invoke-BuildStep jar @('cf','app.jar','-C','classes','.')
    Invoke-BuildStep "$tools\d8.bat" @('--min-api','26','--lib',$api,'app.jar')
    Invoke-BuildStep "$tools\aapt2.exe" @('compile','--dir',"$PSScriptRoot\res",'-o','res.zip')
    Invoke-BuildStep "$tools\aapt2.exe" @('link','-I',$api,'--manifest','AndroidManifest.xml','-A',"$PSScriptRoot\..\knight\dist",'-o','app.apk','res.zip')
    Invoke-BuildStep "$tools\aapt.exe" @('add','app.apk','classes.dex')
    Invoke-BuildStep "$tools\zipalign.exe" @('-f','4','app.apk','aligned.apk')
    $apk = "$PSScriptRoot\Knightly-Test.apk"
    Invoke-BuildStep "$tools\apksigner.bat" @('sign','--ks',$KeyStore,'--ks-key-alias','androiddebugkey','--ks-pass','pass:android','--key-pass','pass:android','--out',$apk,'aligned.apk')
    Invoke-BuildStep "$tools\apksigner.bat" @('verify','--verbose','--print-certs',$apk)
    Get-FileHash $apk
} finally {
    Pop-Location
}
