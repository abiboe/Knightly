param([string]$Inputs="$PSScriptRoot\..\evidence\v2",[string]$Ndk="$Inputs\android-ndk-r27d")
$ErrorActionPreference='Stop'
New-Item -ItemType Directory -Force $Inputs | Out-Null
function Get-VerifiedDownload([string]$file,[string]$url,[string]$sha) {
    if(!(Test-Path $file)){
        & curl.exe -fsSL --retry 2 -o $file $url
        if($LASTEXITCODE){throw "Download failed for $url"}
    }
    if((Get-FileHash $file).Hash -ne $sha){throw "Unexpected SHA-256 for $file"}
}
Get-VerifiedDownload "$Inputs\sf19.zip" 'https://codeload.github.com/official-stockfish/Stockfish/zip/refs/tags/sf_19' '024A509D7AF387218BD59C559473A71A1D6B411885010543891495119A671119'
Get-VerifiedDownload "$Inputs\nn-1a298aa575a0.nnue" 'https://media.githubusercontent.com/media/official-stockfish/networks/master/nn-1a298aa575a0.nnue' '1A298AA575A085434D29027978DC36867FE9C5BCEA9376654B7A8EBA1E52DFC2'
if(!(Test-Path "$Inputs\sf19\Stockfish-sf_19\src\engine.cpp")){Expand-Archive "$Inputs\sf19.zip" -DestinationPath "$Inputs\sf19"}
if(!(Test-Path "$Ndk\source.properties")){
    Get-VerifiedDownload "$Inputs\ndk.zip" 'https://dl.google.com/android/repository/android-ndk-r27d-windows.zip' '82094F53E66A76B6A9EC4FC35A5076091A92DE3B91D13C5D4A7CFDB226304C59'
    & tar.exe -xf "$Inputs\ndk.zip" -C $Inputs android-ndk-r27d/toolchains/llvm/prebuilt/windows-x86_64 android-ndk-r27d/source.properties android-ndk-r27d/NOTICE
    if($LASTEXITCODE){throw 'NDK extraction failed'}
}
& "$PSScriptRoot\build-native.ps1" -Inputs $Inputs -Ndk $Ndk
