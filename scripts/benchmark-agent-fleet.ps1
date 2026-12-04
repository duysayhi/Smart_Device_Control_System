param(
    [Parameter(Mandatory)][string]$AgentExe,
    [Parameter(Mandatory)][string]$OutputFile
)

$ErrorActionPreference = 'Stop'
$exe = (Get-Item -LiteralPath $AgentExe).FullName
$output = [IO.Path]::GetFullPath($OutputFile)
$report = Join-Path ([IO.Path]::GetTempPath()) ('pc-fleet-benchmark-' + [guid]::NewGuid().ToString('N') + '.json')
$cpuCount = [Environment]::ProcessorCount
$samples = [Collections.Generic.List[object]]::new()

$env:PHONE_COMMANDER_DESKTOP_SMOKE = $report
$env:PHONE_COMMANDER_DESKTOP_BENCHMARK = '1'
$env:DATABASE_URL = ''
$env:REMOTE_DATABASE_URL = ''
$agent = Start-Process -FilePath $exe -WorkingDirectory (Split-Path $exe) -WindowStyle Hidden -PassThru
$clock = [Diagnostics.Stopwatch]::StartNew()
$previousCpus = @{}
$previousSeconds = 0
$previousPhase = $null
try {
    while (!$agent.HasExited -and $clock.Elapsed.TotalSeconds -lt 360) {
        if (Test-Path -LiteralPath "$report.phase") {
            $phase = Get-Content -LiteralPath "$report.phase" -Raw
            if ($phase -in @('idle', 'passive', 'selected')) {
                $processes = @(Get-Process -Name 'Phone Commander' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })
                $seconds = $clock.Elapsed.TotalSeconds
                $cpus = @{}
                $increment = 0
                foreach ($process in $processes) {
                    $cpus[$process.Id] = [double]$process.CPU
                    if ($previousCpus.ContainsKey($process.Id)) {
                        $increment += [Math]::Max(0.0, $cpus[$process.Id] - $previousCpus[$process.Id])
                    }
                }
                $cpu = if ($phase -eq $previousPhase -and $seconds -gt $previousSeconds) { 100 * $increment / ($seconds - $previousSeconds) / $cpuCount } else { $null }
                $samples.Add([pscustomobject]@{
                    phase = $phase
                    seconds = [Math]::Round($seconds, 2)
                    processes = $processes.Count
                    workingSetMiB = [Math]::Round(($processes | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 2)
                    privateMiB = [Math]::Round(($processes | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB, 2)
                    cpuPercent = if ($null -ne $cpu) { [Math]::Round($cpu, 2) } else { $null }
                })
                $previousCpus = $cpus
                $previousSeconds = $seconds
                $previousPhase = $phase
            }
        }
        Start-Sleep -Milliseconds 1000
    }
    if (!$agent.HasExited) { Stop-Process -Id $agent.Id -ErrorAction SilentlyContinue; throw 'Agent benchmark timed out' }
    $results = Get-Content -LiteralPath $report -Raw | ConvertFrom-Json
    if ($agent.ExitCode -ne 0 -or !$results.benchmark) { throw "Agent benchmark did not complete. Report $report" }

    $summary = foreach ($phase in @('idle', 'passive', 'selected')) {
        $phaseSamples = @($samples | Where-Object phase -eq $phase)
        $cpuSamples = @($phaseSamples | Where-Object { $null -ne $_.cpuPercent })
        [pscustomobject]@{
            phase = $phase
            samples = $phaseSamples.Count
            peakWorkingSetMiB = ($phaseSamples | Measure-Object workingSetMiB -Maximum).Maximum
            peakPrivateMiB = ($phaseSamples | Measure-Object privateMiB -Maximum).Maximum
            averageCpuPercent = [Math]::Round(($cpuSamples | Measure-Object cpuPercent -Average).Average, 2)
            peakCpuPercent = ($cpuSamples | Measure-Object cpuPercent -Maximum).Maximum
            workload = $results.benchmark.$phase
        }
    }

    $metadata = Get-Content -LiteralPath (Join-Path (Split-Path $exe) 'resources\app\package.json') -Raw | ConvertFrom-Json
    $result = [ordered]@{
        agentVersion = $metadata.version
        measuredAt = [DateTimeOffset]::Now.ToString('o')
        logicalProcessors = $cpuCount
        workload = '100 simulated device tiles with local JPEG decoding, one 720px detail preview, and commands using eight simulated workers'
        memory = 'Summed per-process working sets may include shared pages. Private bytes are a separate measurement.'
        phases = @($summary)
        samples = @($samples.ToArray())
    }
    $json = $result | ConvertTo-Json -Depth 9
    Set-Content -LiteralPath $output -Value $json -Encoding utf8
    $summary | Select-Object phase,samples,peakWorkingSetMiB,peakPrivateMiB,averageCpuPercent,peakCpuPercent,@{n='frames';e={$_.workload.frames}},@{n='decodeP95Ms';e={$_.workload.decodeP95Ms}} | Format-Table -AutoSize
    $output
} finally {
    Remove-Item Env:PHONE_COMMANDER_DESKTOP_SMOKE, Env:PHONE_COMMANDER_DESKTOP_BENCHMARK -ErrorAction SilentlyContinue
}
