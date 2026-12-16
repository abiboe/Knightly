param(
    [string]$Inputs = "$PSScriptRoot\..\evidence\v2",
    [string]$Ndk = "$Inputs\android-ndk-r27d"
)
$ErrorActionPreference='Stop'
$src="$Inputs\sf19\Stockfish-sf_19\src"
$clang="$Ndk\toolchains\llvm\prebuilt\windows-x86_64\bin\clang++.exe"
if (!(Test-Path $clang)) {throw 'Run prepare-native.ps1 or set -Ndk to your Android NDK path.'}
$files=@(Get-ChildItem -Path $src -Recurse -Filter *.cpp | Where-Object {$_.Name -ne 'main.cpp' -and $_.Directory.Name -ne 'universal'})
if ($files.Count -ne 25) {throw "Unexpected Stockfish source count $($files.Count)"}
$files+=Get-Item "$PSScriptRoot\native\knightly.cpp"
$common=@('--target=aarch64-linux-android26','-std=c++17','-O3','-DNDEBUG','-DIS_64BIT','-DUSE_POPCNT','-DUSE_NEON=8','-DNNUE_EMBEDDING_OFF','-fPIC','-fvisibility=hidden',"-I$src")
foreach($variant in 'dot','neon'){
    $out="$PSScriptRoot\build\native\$variant"
    New-Item -ItemType Directory -Force $out | Out-Null
    $argsForBuild=$common
    if($variant -eq 'dot'){$argsForBuild+='-march=armv8.2-a+dotprod','-DUSE_NEON_DOTPROD'}
    $compiled=$files | ForEach-Object -ThrottleLimit 5 -Parallel {
        $obj=Join-Path $using:out ($_.Name+'.o')
        if(!(Test-Path $obj) -or (Get-Item $obj).LastWriteTime -lt $_.LastWriteTime){
            $flags=$using:argsForBuild
            & $using:clang @flags -c $_.FullName -o $obj 2> "$obj.log"
            if($LASTEXITCODE){Get-Content "$obj.log" -First 8 | Write-Warning;return}
        }
        $obj
    }
    if($compiled.Count -ne $files.Count){throw 'Compilation failed. Check the object logs.'}
    $lib="$PSScriptRoot\build\native\libknightly_$variant.so"
    & $clang --target=aarch64-linux-android26 -shared -static-libstdc++ '-Wl,-z,max-page-size=16384' '-Wl,-z,defs' '-Wl,-s' @($compiled | Sort-Object) -o $lib
    if($LASTEXITCODE){throw 'Native link failed'}
    Get-FileHash $lib
}
