# Read-only, foreground test. Start before tapping Run 20 games.
param([int]$Samples=65, [int]$Interval=2)
$ErrorActionPreference='Stop'
$processId=(& adb -d shell pidof app.knightly.av.review.debug)
if(!$processId){throw 'Open the Knightly test screen first.'}
$processId=$processId.Trim()
if($processId -notmatch '^\d+$'){throw 'Expected one Knightly process.'}
$readings=@'
date +%s
dumpsys battery | grep -E "powered:|Charge counter:|level:|temperature:"
dumpsys thermalservice | grep "Thermal Status:" | head -1
for cluster in /sys/devices/system/cpu/cpufreq/policy*; do
 echo "$cluster current/max kHz"
 cat "$cluster/scaling_cur_freq" "$cluster/scaling_max_freq"
done
'@
$readings=$readings.Replace("`r",'')
$seen=[System.Collections.Generic.HashSet[string]]::new()
for($n=0;$n -lt $Samples;$n++){
 & adb -d shell $readings
 if($LASTEXITCODE){throw 'Device unavailable.'}
 $events=& adb -d logcat -d "--pid=$processId" -s KnightlyBench:I KnightlyEngine:I
 foreach($eventLine in $events){
  if($eventLine -match 'Knightly(Bench|Engine):' -and $seen.Add($eventLine)){$eventLine}
 }
 if($events -match 'Bench (done|stop|failed)'){break}
 Start-Sleep -Seconds $Interval
}
