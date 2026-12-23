# Local Windows staging setup. Run as the Windows user who created the upload key.
[CmdletBinding()]
param([Parameter(Mandatory)][ValidateRange(1,2100000000)][int]$VersionCode)

$ErrorActionPreference = 'Stop'
$tools = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../.android-build'))
$keyFolder = Join-Path $tools 'signing'
$sealed = Join-Path $keyFolder 'upload.dpapi'
$store = Join-Path $keyFolder 'stage-upload.p12'
$java = Join-Path $tools 'java'
$sdk = Join-Path $tools 'sdk'
foreach ($path in @($sealed, $store, "$java/bin/java.exe", "$sdk/build-tools/37.0.0/lib/apksigner.jar")) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing build input: $path" }
}

# Keep paths and the DPAPI-decoded password scoped to the child process.
$launch = [Diagnostics.ProcessStartInfo]::new()
$launch.FileName = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$launch.WorkingDirectory = $PSScriptRoot
$launch.Arguments = 'build-android-staging.cjs'
$launch.UseShellExecute = $false
$launch.CreateNoWindow = $true
$vars = $launch.EnvironmentVariables
$vars['JAVA_HOME'] = $java
$vars['ANDROID_HOME'] = $sdk
$vars['ANDROID_USER_HOME'] = Join-Path $tools 'android-user'
$vars['GRADLE_USER_HOME'] = Join-Path $tools 'g'
$vars['PATH'] = "$java\bin;$sdk\platform-tools;$env:PATH"
$vars['TAGME_BUILD_NUMBER'] = [string]$VersionCode
$vars['TAGME_ANDROID_ALIAS'] = 'tagme-stage-upload'
$vars['TAGME_ANDROID_STORE'] = $store
$vars['EXPO_NO_TELEMETRY'] = '1'

$protectedPassword = ConvertTo-SecureString (Get-Content -LiteralPath $sealed -Raw)
try {
    $vars['TAGME_ANDROID_PASSWORD'] = [Net.NetworkCredential]::new('', $protectedPassword).Password
    $process = [Diagnostics.Process]::Start($launch)
} finally {
    $vars.Remove('TAGME_ANDROID_PASSWORD')
    $protectedPassword.Dispose()
}
try {
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw "Android build failed ($($process.ExitCode))" }
} finally {
    $process.Dispose()
}
