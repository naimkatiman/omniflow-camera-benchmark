# Holds a "system required" request so Windows does not idle-sleep during the deck build.
# Changes no power setting: the request ends when this process ends (at most -Hours).
param([double]$Hours = 5)
Add-Type -Namespace Win32 -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
$ES_CONTINUOUS = [uint32]2147483648
$ES_SYSTEM_REQUIRED = [uint32]1
$end = (Get-Date).AddHours($Hours)
while ((Get-Date) -lt $end) {
  [void][Win32.Power]::SetThreadExecutionState($ES_CONTINUOUS -bor $ES_SYSTEM_REQUIRED)
  Start-Sleep -Seconds 30
}
[void][Win32.Power]::SetThreadExecutionState($ES_CONTINUOUS)
