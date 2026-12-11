$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$buildTools = "$sdk\build-tools\36.0.0"
$androidJar = "$sdk\platforms\android-37.0\android.jar"
$jbrHome = "C:\Program Files\Android\Android Studio\jbr"
$jbrBin = "$jbrHome\bin"
$env:JAVA_HOME = $jbrHome
$env:PATH = "$jbrBin;$env:PATH"

$aapt2 = "$buildTools\aapt2.exe"
$d8 = "$buildTools\d8.bat"
$zipalign = "$buildTools\zipalign.exe"
$apksigner = "$buildTools\apksigner.bat"
$javac = "$jbrBin\javac.exe"
$jar = "$jbrBin\jar.exe"
$keytool = "$jbrBin\keytool.exe"

$androidDir = "$root\android"
$assetsDir = "$androidDir\assets"
$buildDir = "$androidDir\build"
$genDir = "$buildDir\gen"
$objDir = "$buildDir\obj"
$dexDir = "$buildDir\dex"
$keystore = "$androidDir\breakcalcu.keystore"
$outputApk = "$root\Breakcalcu.apk"

if (Test-Path $buildDir) {
    Remove-Item -Recurse -Force $buildDir
}
New-Item -ItemType Directory -Force -Path $assetsDir, $buildDir, $genDir, $objDir, $dexDir | Out-Null

# 1. Copy web app files into offline assets
Copy-Item "$root\index.html" "$assetsDir\index.html" -Force
Copy-Item "$root\styles.css" "$assetsDir\styles.css" -Force
Copy-Item "$root\script.js" "$assetsDir\script.js" -Force

# 2. Generate signing keystore if missing
if (-not (Test-Path $keystore)) {
    & $keytool -genkeypair `
        -v `
        -keystore $keystore `
        -alias breakcalcu `
        -keyalg RSA `
        -keysize 2048 `
        -validity 10000 `
        -storepass breakcalcu123 `
        -keypass breakcalcu123 `
        -dname "CN=BreakCalcu, OU=App, O=BreakCalcu, L=Manila, S=NCR, C=PH"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

# 3. Compile Android resources
& $aapt2 compile --dir "$androidDir\res" -o "$buildDir\compiled_res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

# 4. Link resources, manifest, and assets
& $aapt2 link `
    -o "$buildDir\unaligned.apk" `
    -I $androidJar `
    --manifest "$androidDir\AndroidManifest.xml" `
    -A $assetsDir `
    --java $genDir `
    -R "$buildDir\compiled_res.zip" `
    --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

# 5. Compile Java sources (targeting Java 11 bytecode for d8 compatibility)
$javaFiles = @()
$javaFiles += Get-ChildItem -Recurse -Filter "*.java" "$genDir" | ForEach-Object { $_.FullName }
$javaFiles += Get-ChildItem -Recurse -Filter "*.java" "$androidDir\src" | ForEach-Object { $_.FullName }

& $javac --release 11 -classpath $androidJar -d $objDir @javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

# 6. Convert .class files to classes.dex using d8
$classFiles = Get-ChildItem -Recurse -Filter "*.class" $objDir | ForEach-Object { $_.FullName }
& $d8 --min-api 24 --lib $androidJar --output $dexDir @classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

# 7. Package classes.dex into unaligned.apk
& $jar uf "$buildDir\unaligned.apk" -C $dexDir classes.dex
if ($LASTEXITCODE -ne 0) { throw "jar uf failed" }

# 8. Zipalign APK
& $zipalign -f -p 4 "$buildDir\unaligned.apk" "$buildDir\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

# 9. Sign APK (v1 + v2 + v3)
& $apksigner sign `
    --ks $keystore `
    --ks-key-alias breakcalcu `
    --ks-pass pass:breakcalcu123 `
    --key-pass pass:breakcalcu123 `
    --out $outputApk `
    "$buildDir\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

Write-Output "APK_BUILT: $outputApk"
Get-Item $outputApk | Select-Object Name, Length
