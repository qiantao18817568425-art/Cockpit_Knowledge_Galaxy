param(
    [switch]$Apply,
    [string]$TargetRoot = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($TargetRoot)) {
    $userProfile = [Environment]::GetFolderPath([Environment+SpecialFolder]::UserProfile)
    $TargetRoot = Join-Path $userProfile ".agents\skills"
}

$sourceRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "skills"))
$targetFull = [System.IO.Path]::GetFullPath($TargetRoot)
$driveRoot = [System.IO.Path]::GetPathRoot($targetFull)
$relativeTarget = $targetFull.Substring($driveRoot.Length)
$targetParts = @($relativeTarget -split '[\\/]' | Where-Object { $_ -and $_ -ne "." })
$targetLeaf = Split-Path -Leaf ($targetFull.TrimEnd('\'))
$targetParentLeaf = Split-Path -Leaf (Split-Path -Parent $targetFull)

if ($targetFull.TrimEnd('\') -eq $driveRoot.TrimEnd('\')) {
    throw "Refusing to use a drive root as the target: $targetFull"
}
if ($targetParts.Count -lt 2) {
    throw "Target is too broad; choose a dedicated skills directory: $targetFull"
}
if (-not $targetLeaf.Equals("skills", [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Target must be a dedicated directory named 'skills': $targetFull"
}
$containsCodexRoot = @($targetParts | Where-Object {
    $_.Equals(".codex", [System.StringComparison]::OrdinalIgnoreCase)
}).Count -gt 0
$containsAgentsRoot = @($targetParts | Where-Object {
    $_.Equals(".agents", [System.StringComparison]::OrdinalIgnoreCase)
}).Count -gt 0
if ($containsCodexRoot) {
    throw "Refusing to install this review package into the Codex system skill root: $targetFull"
}
if ($containsAgentsRoot -and -not $targetParentLeaf.Equals(".agents", [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "When targeting .agents, the dedicated target must be exactly .agents\skills: $targetFull"
}
if ((Test-Path -LiteralPath $targetFull) -and -not (Test-Path -LiteralPath $targetFull -PathType Container)) {
    throw "Target exists but is not a directory: $targetFull"
}

$protectedRoots = @(
    [Environment]::GetFolderPath([Environment+SpecialFolder]::Windows),
    [Environment]::GetFolderPath([Environment+SpecialFolder]::ProgramFiles),
    [Environment]::GetFolderPath([Environment+SpecialFolder]::ProgramFilesX86),
    [Environment]::GetFolderPath([Environment+SpecialFolder]::CommonApplicationData)
) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }
foreach ($protectedRoot in $protectedRoots) {
    $protectedFull = [System.IO.Path]::GetFullPath($protectedRoot).TrimEnd('\')
    $protectedPrefix = $protectedFull + '\'
    if ($targetFull.Equals($protectedFull, [System.StringComparison]::OrdinalIgnoreCase) -or
        $targetFull.StartsWith($protectedPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing to use a protected system location as the target: $targetFull"
    }
}

$pathToInspect = $targetFull
while (-not [string]::IsNullOrWhiteSpace($pathToInspect)) {
    if (Test-Path -LiteralPath $pathToInspect) {
        $pathItem = Get-Item -LiteralPath $pathToInspect -Force
        if (($pathItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Refusing a target whose path contains a junction, symlink, or other reparse point: $pathToInspect"
        }
    }
    $parentToInspect = Split-Path -Parent $pathToInspect
    if ([string]::IsNullOrWhiteSpace($parentToInspect) -or $parentToInspect -eq $pathToInspect) {
        break
    }
    $pathToInspect = $parentToInspect
}

$sourcePrefix = $sourceRoot.TrimEnd('\') + '\'
$targetPrefix = $targetFull.TrimEnd('\') + '\'
if ($sourceRoot.Equals($targetFull, [System.StringComparison]::OrdinalIgnoreCase) -or
    $sourcePrefix.StartsWith($targetPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or
    $targetPrefix.StartsWith($sourcePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Source and target must not contain each other. Source=$sourceRoot Target=$targetFull"
}

$expectedSkills = @(
    "android-yocto-power-sleep-analysis",
    "automotive-ethernet-sgmii-diagnosis",
    "avm-video-stream-diagnosis",
    "black-flower-freeze-diagnosis",
    "cockpit-audio-path-diagnosis",
    "cockpit-boot-hmi-startup-diagnosis",
    "cockpit-db-ke-forensics",
    "cockpit-performance-jank-diagnosis",
    "cockpit-stability-crash-reset-diagnosis",
    "cockpit-virtualization-tee-diagnosis",
    "cross-domain-message-state-diagnosis",
    "gerrit-to-github-migration",
    "github-code-review",
    "jenkins-ci-failure-diagnosis",
    "log-storm-retention-diagnosis",
    "smart-cockpit-log-diagnosis",
    "touch-input-chain-diagnosis",
    "tpm-issue-triage",
    "tpm-report-5y-8d",
    "usb-typec-storage-diagnosis",
    "wireless-phone-connectivity-diagnosis"
)

$diagnosticSkills = $expectedSkills | Where-Object {
    $_ -notin @(
        "gerrit-to-github-migration",
        "github-code-review",
        "jenkins-ci-failure-diagnosis",
        "tpm-issue-triage",
        "tpm-report-5y-8d"
    )
}

if (-not (Test-Path -LiteralPath $sourceRoot -PathType Container)) {
    throw "Package skills directory does not exist: $sourceRoot"
}

$sourceSkills = @(Get-ChildItem -LiteralPath $sourceRoot -Directory | Sort-Object Name)
$sourceNames = @($sourceSkills | Select-Object -ExpandProperty Name)
$missing = @($expectedSkills | Where-Object { $_ -notin $sourceNames })
$unexpected = @($sourceNames | Where-Object { $_ -notin $expectedSkills })
if ($missing.Count -gt 0 -or $unexpected.Count -gt 0) {
    throw "Package inventory mismatch. Missing=[$($missing -join ', ')] Unexpected=[$($unexpected -join ', ')]"
}

foreach ($sourceSkill in $sourceSkills) {
    $skillFile = Join-Path $sourceSkill.FullName "SKILL.md"
    if (-not (Test-Path -LiteralPath $skillFile -PathType Leaf)) {
        throw "Missing SKILL.md in package: $($sourceSkill.Name)"
    }

    $skillText = [System.IO.File]::ReadAllText($skillFile, [System.Text.UTF8Encoding]::new($false, $true))
    if ($skillText -notmatch "(?m)^name:\s*$([regex]::Escape($sourceSkill.Name))\s*$") {
        throw "Frontmatter name mismatch in package: $($sourceSkill.Name)"
    }

    foreach ($deliveryFile in @("references\t12t-report-delivery.md", "assets\ant-report.css")) {
        if (-not (Test-Path -LiteralPath (Join-Path $sourceSkill.FullName $deliveryFile) -PathType Leaf)) {
            throw "Missing report delivery resource for $($sourceSkill.Name): $deliveryFile"
        }
    }

    if ($sourceSkill.Name -in $diagnosticSkills) {
        $metadataFile = Join-Path $sourceSkill.FullName "agents\openai.yaml"
        $playbookFile = Join-Path $sourceSkill.FullName "references\diagnostic-playbook.md"
        $expectedRelativeFiles = @(
            "SKILL.md",
            "agents\openai.yaml",
            "references\diagnostic-playbook.md",
            "references\t12t-report-delivery.md",
            "assets\ant-report.css"
        )
        $actualRelativeFiles = @(
            Get-ChildItem -LiteralPath $sourceSkill.FullName -File -Recurse |
                ForEach-Object {
                    $_.FullName.Substring($sourceSkill.FullName.TrimEnd('\').Length + 1).Replace('/', '\')
                } |
                Sort-Object
        )
        $missingFiles = @($expectedRelativeFiles | Where-Object { $_ -notin $actualRelativeFiles })
        $optionalRelativeFiles = @()
        if ($sourceSkill.Name -in @("cockpit-boot-hmi-startup-diagnosis", "cockpit-db-ke-forensics", "touch-input-chain-diagnosis")) {
            $optionalRelativeFiles += "references\weekly-evidence-2026-11-29.md"
        }
        $allowedRelativeFiles = @($expectedRelativeFiles) + @($optionalRelativeFiles)
        $unexpectedFiles = @($actualRelativeFiles | Where-Object { $_ -notin $allowedRelativeFiles })
        if ($missingFiles.Count -gt 0 -or $unexpectedFiles.Count -gt 0) {
            throw "Diagnostic Skill file-set mismatch for $($sourceSkill.Name). Missing=[$($missingFiles -join ', ')] Unexpected=[$($unexpectedFiles -join ', ')]"
        }

        $metadataText = [System.IO.File]::ReadAllText($metadataFile, [System.Text.UTF8Encoding]::new($false, $true))
        [void][System.IO.File]::ReadAllText($playbookFile, [System.Text.UTF8Encoding]::new($false, $true))
        if ($metadataText -notmatch '(?m)^interface:\s*$' -or
            $metadataText -notmatch '(?m)^\s{2}display_name:\s*".+"\s*$' -or
            $metadataText -notmatch '(?m)^\s{2}short_description:\s*".+"\s*$' -or
            $metadataText -notmatch '(?m)^\s{2}default_prompt:\s*".+"\s*$') {
            throw "agents/openai.yaml schema check failed for $($sourceSkill.Name)"
        }
        if ($metadataText -notmatch [regex]::Escape("`$$($sourceSkill.Name)")) {
            throw "default_prompt does not mention `$$($sourceSkill.Name)"
        }
        if ($skillText -notmatch [regex]::Escape("references/diagnostic-playbook.md")) {
            throw "SKILL.md does not route to its diagnostic playbook: $($sourceSkill.Name)"
        }
    }

    Get-ChildItem -LiteralPath $sourceSkill.FullName -File -Recurse -Filter "*.md" | ForEach-Object {
        $markdownFile = $_
        $markdownText = [System.IO.File]::ReadAllText($markdownFile.FullName, [System.Text.UTF8Encoding]::new($false, $true))
        [regex]::Matches($markdownText, '\[[^\]]+\]\(([^)]+)\)') | ForEach-Object {
            $linkTarget = $_.Groups[1].Value.Trim('<', '>')
            if ($linkTarget -match '^(https?|mailto):' -or $linkTarget.StartsWith('#')) {
                return
            }
            $linkPath = ($linkTarget -split '#', 2)[0]
            if ([string]::IsNullOrWhiteSpace($linkPath)) {
                return
            }
            $resolvedLink = [System.IO.Path]::GetFullPath((Join-Path $markdownFile.DirectoryName $linkPath))
            $skillPrefix = $sourceSkill.FullName.TrimEnd('\') + '\'
            if (-not $resolvedLink.StartsWith($skillPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or
                -not (Test-Path -LiteralPath $resolvedLink)) {
                throw "Broken or escaping relative link in $($markdownFile.FullName): $linkTarget"
            }
        }
    }
}

Write-Output "Source: $sourceRoot"
Write-Output "Target: $targetFull"
Write-Output "Mode:   $(if ($Apply) { 'APPLY' } else { 'DRY-RUN' })"
Write-Output ""

foreach ($sourceSkill in $sourceSkills) {
    $destination = Join-Path $targetFull $sourceSkill.Name
    $action = if (Test-Path -LiteralPath $destination) { "REPLACE" } else { "ADD" }
    Write-Output ("{0,-8} {1}" -f $action, $sourceSkill.Name)
}

if (-not $Apply) {
    Write-Output ""
    Write-Output "Dry-run only. Re-run with -Apply to install. Existing matching skills will be moved to a timestamped backup first."
    return
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$targetParent = Split-Path -Parent $targetFull
$stagingRoot = Join-Path $targetParent ("skills-staging-" + $timestamp)
$backupRoot = Join-Path $targetParent ("skills-backup-" + $timestamp)
$failedRoot = Join-Path $targetParent ("skills-failed-" + $timestamp)

if ((Test-Path -LiteralPath $stagingRoot) -or
    (Test-Path -LiteralPath $backupRoot) -or
    (Test-Path -LiteralPath $failedRoot)) {
    throw "Staging, backup, or failed-copy path already exists; wait one second and retry."
}

New-Item -ItemType Directory -Path $targetParent -Force | Out-Null
New-Item -ItemType Directory -Path $stagingRoot | Out-Null
New-Item -ItemType Directory -Path $backupRoot | Out-Null

foreach ($sourceSkill in $sourceSkills) {
    Copy-Item -LiteralPath $sourceSkill.FullName -Destination (Join-Path $stagingRoot $sourceSkill.Name) -Recurse
    if (-not (Test-Path -LiteralPath (Join-Path $stagingRoot "$($sourceSkill.Name)\SKILL.md") -PathType Leaf)) {
        throw "Staging verification failed for $($sourceSkill.Name). No target changes were made. Staging=$stagingRoot"
    }
}

New-Item -ItemType Directory -Path $targetFull -Force | Out-Null
$installed = @()
$backedUp = @()

try {
    foreach ($sourceSkill in $sourceSkills) {
        $name = $sourceSkill.Name
        $destination = Join-Path $targetFull $name
        $backup = Join-Path $backupRoot $name
        $staged = Join-Path $stagingRoot $name

        if (Test-Path -LiteralPath $destination) {
            Move-Item -LiteralPath $destination -Destination $backup
            $backedUp += $name
        }

        Move-Item -LiteralPath $staged -Destination $destination
        $installed += $name
    }
}
catch {
    $installError = $_.Exception.Message
    $rollbackErrors = @()
    $touched = @($backedUp + $installed | Select-Object -Unique)

    if ($touched.Count -gt 0) {
        try {
            New-Item -ItemType Directory -Path $failedRoot | Out-Null
        }
        catch {
            $rollbackErrors += "Failed to create recovery directory: $($_.Exception.Message)"
        }
    }

    for ($index = $touched.Count - 1; $index -ge 0; $index--) {
        $rollbackName = $touched[$index]
        $rollbackDestination = Join-Path $targetFull $rollbackName
        $rollbackBackup = Join-Path $backupRoot $rollbackName
        $failedCopy = Join-Path $failedRoot $rollbackName

        if (Test-Path -LiteralPath $rollbackDestination) {
            try {
                Move-Item -LiteralPath $rollbackDestination -Destination $failedCopy
            }
            catch {
                $rollbackErrors += "Failed to move new copy for ${rollbackName}: $($_.Exception.Message)"
            }
        }

        if (Test-Path -LiteralPath $rollbackBackup) {
            try {
                Move-Item -LiteralPath $rollbackBackup -Destination $rollbackDestination
            }
            catch {
                $rollbackErrors += "Failed to restore backup for ${rollbackName}: $($_.Exception.Message)"
            }
        }
    }

    if ($rollbackErrors.Count -gt 0) {
        throw "Install failed and batch rollback was incomplete. Installed=[$($installed -join ', ')]. Backup=$backupRoot FailedCopies=$failedRoot Staging=$stagingRoot InstallError=$installError RollbackErrors=[$($rollbackErrors -join ' | ')]"
    }
    throw "Install failed; batch rollback completed. Restored=[$($touched -join ', ')]. NewCopies=$failedRoot Staging=$stagingRoot Error=$installError"
}

Remove-Item -LiteralPath $stagingRoot

Write-Output ""
Write-Output "Installed $($installed.Count) skills."
Write-Output "Backup: $backupRoot"
