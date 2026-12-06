# Cockpit DB/KE Diagnostic Playbook

This playbook is the mandatory operating procedure for cockpit exception-package forensics. It covers classification and responsibility boundaries; it does not replace the current platform's exception dictionary, architecture manual, symbol server, or privacy policy.

## 1. Start with an evidence contract

Define these before opening individual crash lines:

- User-visible phenomenon and suspected time window.
- Package source and collection method.
- Current platform, software release, kernel release, module set, and VM topology.
- Current exception-field dictionary revision.
- Allowed privacy scope and sanitization method.
- Questions to answer: failure class, direct mechanism, trigger, defensive behavior, reset scope, and owners.

Record facts, inferences, and unknowns separately:

| Label | Meaning |
|---|---|
| Confirmed | Directly supported by an intact artifact with matched identity |
| Corroborated | Supported by two independent sources in the same boot/VM generation |
| Hypothesis | Plausible but missing a causal link or identity match |
| Unknown | Required field or artifact is absent, ambiguous, or not interpretable |
| Invalid evidence | Wrong build, corrupt file, incompatible time basis, or failed collection |

## 2. Fixed package read order

Do not reorder these stages:

1. **Manifest/metadata plus integrity**
2. **Exception class/type plus dump availability**
3. **Boot/VM/process/thread/CPU identity**
4. **PC/LR/SP/fault address/status**
5. **Matched-build symbol/backtrace/call trace**
6. **First fatal**
7. **Preceding context**
8. **Reset/reboot corroboration**

### 2.1 Manifest, metadata, and integrity

Build a package inventory first:

| Check | Record | Failure effect |
|---|---|---|
| Manifest | Expected and present artifacts | Missing artifact limits the matching branch |
| Size/hash | Supplied size/hash match, if available | Mismatch makes content integrity uncertain |
| Collection result | Success, partial, timeout, unavailable | Do not interpret unavailable evidence as an empty result |
| Truncation | Start/end markers, abrupt EOF, ring overwrite | Fatal or preceding context may be outside coverage |
| Coverage | Earliest/latest timestamp per source | Correlate only within proven overlap |
| Time basis | Wall clock, monotonic, uptime, boot-relative, host, guest | Translate with an anchor; never compare raw mixed clocks |
| Package time | Creation time and collection delay | Package time is not automatically crash time |

Evidence absence and evidence failure are different. `No call trace in an intact reset record` is an absence. `Kernel dump capture failed` is a collection failure and cannot support the same exclusion.

### 2.2 Exception class/type and dump availability

Record the raw class/type but interpret it only through the current dictionary. Then mark whether each expected artifact exists:

- Java exception/log and Java stack.
- ANR reason, trace, binder or lock evidence.
- Native tombstone/minidump, signal, register set, and native backtrace.
- Kernel panic/Oops/fault text, registers, kernel dump, and call trace.
- Watchdog owner/caller, last kick, timeout path, and reset status.
- Bootloader, secure firmware, host/VMM, MCU, PMIC, or reset-controller corroboration.

A label such as `KE` or `Hardware Reboot` is a routing field, not sufficient root-cause evidence.

### 2.3 Boot/VM/process/thread/CPU identity

Bind every artifact to one lifecycle tuple:

`host boot ID + guest/VMID + VM generation + guest boot ID + uptime + process + thread + CPU`

Required checks:

- Is the host boot ID and uptime continuous?
- Was the guest or target VM destroyed and recreated?
- Did the process restart while the boot and VM generation remained continuous?
- Are wall-clock jumps caused by RTC/NTP/timezone changes?
- Does package creation belong to the same boot and VM generation as the fatal?
- Does the CPU/register record belong to the reported process/thread context?

Never merge a tombstone from one generation with a kernel dump from another. A matching wall-clock string alone is insufficient.

### 2.4 Registers before narrative logs

Inspect, in this priority order:

1. PC and the faulting instruction from the matched image.
2. Fault address and current-architecture fault/status registers.
3. LR or return context.
4. SP and stack bounds/alignment.
5. Remaining general registers and operands used by the faulting instruction.
6. Backtrace or call trace.
7. Preceding business logs.

Field meaning is architecture- and version-scoped. Interpret translation, permission, alignment, access, or execution faults only with current architecture documentation and the current platform dictionary.

Report sanitized values as module-relative offsets, for example `<driver-module+offset>`, rather than raw virtual or physical addresses. Do not turn an offset from one build into a constant for another.

### 2.5 Matched-build symbolization

Before naming any function or source line, verify as many of these as the platform exposes:

- Package software version and build fingerprint.
- Kernel release, config, compiler/linker identity, and image hash.
- Module version/hash and load set.
- ELF or image Build ID.
- Debug information generated from the same binary.
- Relocation/KASLR basis and module load address for that boot.
- VM/guest image identity where multiple guests exist.

Rules:

- Exact match: symbol-level conclusions are allowed, subject to unwind confidence.
- Partial identity: report only the strongest verified level, such as module-level locality.
- Wrong, mixed, or unverified symbols: mark symbolization `invalid`; make no symbol-level conclusion.
- A plausible-looking function name from the wrong build is not weak evidence; it is invalid evidence.

### 2.6 Backtrace and unwind confidence

An unwind can be damaged by stack corruption, use-after-free, overflow, bad frame pointers, incomplete dump memory, or an interrupt/exception boundary.

| Confidence | Conditions | Permitted statement |
|---|---|---|
| High | Matched build, intact dump, registers/disassembly/frames agree | Use the trace as a supported call path |
| Medium | Matched build and core frames agree, but memory or boundary is partial | Use stable frames; flag uncertain tail frames |
| Low | Truncation, inconsistent frames, suspected stack damage, or sparse registers | Use only PC/fault instruction and independently verified frames |
| Invalid | Wrong/unverified symbols or impossible frame mapping | Do not use symbol/backtrace conclusions |

Always state the unwind confidence next to the trace conclusion.

## 3. Branch by exception family

Use only the current platform dictionary for exact field values and reason-code meanings.

| Branch | Minimum defining evidence | Primary artifacts | Do not assume |
|---|---|---|---|
| JE | Java fatal record and Java stack for the process | Java exception type, cause chain, thread, log | A JE implies full Android reboot |
| NE | Native fatal signal/abort record with native context | Tombstone/minidump, signal metadata, registers, Build ID, backtrace | A native tombstone is a kernel dump |
| ANR | Current-dictionary ANR reason with blocked-thread evidence | ANR traces, binder/lock state, CPU/IO/resource context | ANR equals process crash or watchdog reset |
| KE | Kernel exception/panic/Oops/fault evidence | Kernel registers, PC/LR/SP, fault status, matched image, call trace | Every Oops reboots; current process owns the bug |
| HWT | Type/reason classified as HWT by the current dictionary | Watchdog owner/caller, last kick, blocked context, reset evidence | The acronym or numeric code is universal |
| SWT | Type/reason classified as SWT by the current dictionary | Software watchdog path, caller, timeout owner, reset evidence | SWT means the same reset source on every release |
| Hardware Reboot | Reset metadata corroborated by reset sources | Reset controller, watchdog, bootloader, MCU/PMIC, host/VMM | Hardware Reboot is automatically a typical KE |

When a current dictionary is missing, preserve the raw sanitized token, set its semantics to `unknown`, and request the dictionary revision. Do not guess from another project or release.

### 3.1 JE

- Confirm process, thread, exception class, cause chain, and whether the process alone restarted.
- Distinguish application, framework, and `system_server` scope.
- A UI disappearance after one process crash does not prove a platform reboot.

### 3.2 NE

- Treat the tombstone as a native-process artifact.
- Verify signal, code, registers, abort message, Build ID, and native mapping.
- Correlate with kernel or reset evidence only by lifecycle tuple and time anchor.
- Do not promote a native fault into KE without independent kernel-fatal evidence.

### 3.3 ANR

- Identify the blocked thread, wait object, binder direction, lock owner, CPU/IO pressure, and timeout source.
- Separate the first blocking dependency from watchdog or recovery reactions.
- An ANR can coexist with later reset evidence; it does not prove it caused the reset.

### 3.4 KE

- Anchor on PC/fault instruction, fault status, and matched symbols.
- Determine panic, Oops, lockup, hung task, RCU stall, or driver fault from current evidence.
- Treat the process/thread and kernel worker as execution context until ownership is proven.
- Distinguish the code that crashed from the input, lifetime event, or state transition that made it crash.

### 3.5 HWT and SWT

- Decode the label and reason only with the current dictionary.
- Identify the watchdog domain, configured timeout, last successful kick, expected kicker, caller that armed/reset it, and reset target.
- Determine whether software intentionally requested a reset after detecting a failure or whether a watchdog expired directly.
- A timeout in one service can be a trigger; the direct reset mechanism may reside in another domain.

### 3.6 Hardware Reboot with no stack

The combination below is a distinct stability/watchdog route:

- Exception class/type says `Hardware Reboot` under the current dictionary.
- Reset evidence corroborates `HW_WDT` or equivalent current-platform watchdog source.
- Process information is unavailable.
- No panic/Oops/Call trace is present.

Conclusion boundary:

- Direct mechanism: hardware watchdog reset, if independently corroborated.
- Not established: a typical KE, the blocked process, or the original trigger.
- No stack has at least two live explanations: the reset occurred before a dump could persist, or evidence collection failed.
- Route first to stability/WDT. Add power, virtualization, or functional owners only when their evidence is present.

Request:

- Last successful kick and expected kicker.
- Watchdog arm/timeout/caller history.
- Current-dictionary reset-controller, bootloader, MCU/PMIC, and secure-firmware reason fields.
- Host/guest boot continuity and VM heartbeat or lifecycle evidence.
- Power-state/ACC/IGN/suspend context around the same generation.
- Dump-persistence status, reserved-memory validity, and collection result.

Do not embed numeric reset codes in the skill; they change with platform and release.

## 4. Find the first fatal

Normalize each source into this table:

| Time | Time basis | Boot/VM generation | Source | Event | Role | Confidence |
|---|---|---|---|---|---|---|
| `<t>` | monotonic/wall/host/guest | `<generation>` | `<artifact>` | sanitized summary | context/fatal/reset/recovery/cleanup | high/medium/low |

Use these roles:

- **Preceding context**: input, state transition, timeout, warning, pressure, or dependency loss before the fatal.
- **First fatal**: earliest trustworthy event proving an irreversible failure mechanism.
- **Direct reset/termination**: watchdog expiry, panic reset, VM kill/destroy, power reset, or explicit abort.
- **Recovery**: service restart, VM recreate, subsystem reset, or reboot.
- **Cleanup**: warnings caused by teardown after termination.

Rules:

- The last business log is not automatically the cause.
- A warning that occurred many times without failure is context until a new causal discriminator appears.
- A message after VM destroy or reset cannot cause the earlier termination.
- Recovery success lowers confidence in permanent hardware failure; it does not identify the original cause.
- If coverage begins after the true fatal, state `first observable event`, not `first fatal`.

## 5. Separate four responsibility layers

For each case, fill all four rows even if some remain unknown:

| Layer | Question | Evidence threshold |
|---|---|---|
| Crash execution context | Which process/thread/CPU/worker was running? | Identity tuple and dump context |
| Direct mechanism | What instruction, fault, timeout, panic, kill, or reset ended operation? | PC/fault/reset/termination evidence |
| Trigger input/upstream responsibility | What validated input, lifecycle event, or dependency state activated the failing path? | Proven provenance and current contract/dictionary |
| Kernel/driver defensive responsibility | Should privileged code have rejected, bounded, or safely handled that input/state? | Reproducer, code path, missing validation, or invariant violation |

Execution context is not business ownership. Names such as a HAL process, binder thread, interrupt thread, or kernel worker show where code ran; they do not prove who created the bad data or owns the feature.

### 5.1 Invalid input followed by driver panic

If current-dictionary-confirmed invalid input came from HAL/userspace and the matched fault instruction shows the driver used it without adequate validation:

- Assign upstream trigger responsibility for producing or forwarding invalid input.
- Assign a driver defensive defect for failing to validate, reject, bound, copy, reference-count, or safely unwind it.
- Keep the kernel fault as the direct mechanism.
- Do not assign only the HAL or only the driver unless evidence removes the other link.
- Do not blame the application unless end-to-end provenance reaches that application.

If input semantics are not confirmed by the current dictionary, call it a suspicious value, not proven invalid input.

## 6. Keep artifact families separate

### Native tombstone

Describes a native userspace process/thread, signal, registers, mappings, and native frames. It can explain a process death but not a kernel panic by itself.

### Kernel dump

Describes kernel execution context, registers, fault status, kernel mappings, modules, and possibly a panic/Oops/call trace. The `current` userspace process may only have entered the syscall that exposed a driver defect.

### Reset package

Describes reboot or reset metadata and may contain no process or stack. Its evidentiary center is reset-source corroboration and lifecycle continuity, not symbolization.

Tie artifacts together only with the same boot/VM generation and a valid time translation.

## 7. Responsibility and routing matrix

| Evidence pattern | Primary owner | Cooperating owner | Boundary |
|---|---|---|---|
| JE with process-only restart | Application/framework owning the stack | Platform runtime as needed | Not a system reboot without lifecycle evidence |
| Native signal with matched tombstone | Native module owner | Calling functional domain | Separate from kernel dump |
| Kernel fault in driver with valid input | Driver/kernel owner | Hardware/vendor owner as evidence requires | Current process is context only |
| Confirmed invalid HAL/userspace input and driver panic | Upstream/HAL trigger owner **and** driver defensive owner | Functional integration | Dual responsibility unless a link is disproved |
| Hardware Reboot plus HW_WDT and no stack | Stability/WDT owner | Dump infrastructure, power, virtualization as indicated | Not forced into typical KE |
| Host continuous, guest VM kill/destroy/recreate | Virtualization/VMM and guest stability | Triggering backend/frontend domain | Separate kill from post-destroy cleanup |
| Reset aligned with suspend/ACC/IGN/PMIC transition | Power-management owner | Stability, MCU/PMIC, virtualization | Correlation alone does not prove trigger |
| Proven camera/display/audio/network/storage input before fatal | Corresponding functional domain | Direct-mechanism owner | Functional event is trigger only when the causal link closes |
| Missing/truncated/corrupt package | Forensic collection owner | Release/stability owner | Evidence failure is not the incident root cause |

## 8. Exclusions and confidence controls

State exclusions narrowly:

- `No Java fatal within complete overlapping coverage` can lower JE confidence.
- `No process info` cannot identify or clear a process when collection failed.
- `No panic stack in an intact Hardware Reboot package` supports a non-typical-KE route, but does not prove why the watchdog expired.
- `Wrong symbols` excludes symbol-level attribution; it does not exclude a crash.
- `No matching Build ID` makes a plausible backtrace invalid.
- `Kernel worker name present` does not establish functional ownership.
- `Business warning before fatal` does not establish a trigger without continuity.
- `Warning after reset/destroy` is normally recovery or cleanup, not a prior cause.
- `Reboot recovered the system` does not exclude a software, driver, power, or intermittent hardware fault.

Confidence must reflect the weakest required link, not the number of logs collected.

## 9. Missing-material request

Ask only for artifacts that discriminate live hypotheses:

| Missing item | Owner | What it distinguishes |
|---|---|---|
| Current exception dictionary and revision | Platform/release | Exact JE/NE/ANR/KE/HWT/SWT/Hardware Reboot semantics |
| Manifest, file sizes/hashes, collection status | Forensic tooling | Absence versus evidence failure |
| Build fingerprint, image/module Build IDs | Release/symbol owner | Valid versus invalid symbolization |
| Raw register block and matched disassembly | Kernel/driver | Faulting instruction and operand provenance |
| Tombstone/minidump | Native owner | Native process fault versus kernel/reset path |
| Kernel dump/call trace | Kernel owner | Kernel mechanism and unwind chain |
| Boot IDs, VMID/generation, uptimes | Stability/virtualization | Process, guest, VM, host, or full-system scope |
| Last kick, watchdog owner/caller, reset status | Stability/WDT/MCU | Direct expiry versus requested reset and responsible domain |
| HAL input provenance and contract | Functional/HAL owner | Suspicious versus confirmed invalid trigger input |
| Driver validation/lifetime evidence | Driver owner | Defensive defect, race, lifetime, or memory corruption |
| Power-state and PMIC/MCU timeline | Power owner | Power transition trigger versus unrelated context |

Each request must include an owner, time window or generation, expected discriminator, and deadline suggestion.

## 10. Minimum validation plan

### Package and symbol validation

1. Verify manifest, completeness, time coverage, and lifecycle tuple.
2. Match package version, kernel image, modules, and Build IDs to the symbol set.
3. Symbolize a known control location from the same build to test the pipeline.
4. Confirm PC/fault instruction, fault address/status, and operand interpretation agree.
5. Re-run unwind with the matched image and grade confidence.

### Invalid-input/driver validation

1. Reproduce in an approved lab using a sanitized boundary value defined as invalid by the current contract.
2. Add or enable upstream validation and confirm the invalid value is no longer emitted.
3. Add or enable driver validation and confirm it returns a controlled error rather than panicking.
4. Exercise lifecycle races such as close/reconfigure versus submit, with reference-count and ownership tracing.
5. Use platform-approved memory-safety/debug instrumentation and compare PC/fault evidence.
6. Repeat with valid inputs to confirm no regression.

### Hardware watchdog validation

1. In an approved environment, establish known-good last-kick and reset-source signatures.
2. Compare direct watchdog expiry with software-requested reset signatures.
3. Validate dump persistence and collection independently from the incident trigger.
4. Correlate watchdog owner, VM heartbeat, power state, and MCU/PMIC reset reason in one generation.
5. Do not trigger destructive watchdog or power tests outside an authorized bench.

## 11. Anonymous worked examples

All names and offsets below are placeholders and must never be treated as platform constants.

### Example A: invalid input reaches a driver panic

Observed package:

- Integrity is complete and boot/VM generation matches.
- Type routes to KE under the current dictionary.
- Matched Build IDs place PC at `<driver-helper+offset>`; fault status shows a current-architecture translation fault at `<fault-address>`.
- The current process is `<hal-process>` and entered the driver through an ioctl-style submit path.
- Before the fatal, current-contract fields repeatedly show `<invalid-buffer-size>` and `<invalid-pipe-id>` values.
- The faulting instruction dereferences state derived from that input; the driver does not return an error first.

Correct conclusion:

- Crash execution context: `<hal-process>` syscall context, not automatic business owner.
- Direct mechanism: kernel/driver translation fault at the matched PC.
- Trigger responsibility: upstream/HAL produced or forwarded current-contract-confirmed invalid input.
- Defensive responsibility: driver failed to reject or safely handle that input before dereference.
- Required validation: trace input provenance, reproduce with a sanitized invalid boundary value, add upstream and driver guards independently, and verify a controlled error replaces panic.

Incorrect conclusions:

- `The HAL process name proves the HAL alone caused the panic.`
- `The kernel PC proves the driver alone owns the entire causal chain.`
- `The last business warning is more important than the fault instruction.`

### Example B: Hardware Reboot with no stack

Observed package:

- Integrity and current dictionary identify `Hardware Reboot`.
- Independent reset metadata identifies the current-platform hardware watchdog source.
- Process information is unavailable.
- No panic/Oops/Call trace is present; dump output is unavailable or not persisted.

Correct conclusion:

- Direct mechanism: hardware watchdog reset, with confidence based on corroborating reset sources.
- Classification boundary: not enough evidence for a typical KE or a process owner.
- Live hypotheses for the missing stack: no time to persist before reset, or forensic collection failure.
- Primary route: stability/WDT; request last kick, owner/caller, reset-source fields, lifecycle continuity, and collection status.
- Add power, virtualization, or a functional domain only if their same-generation evidence closes a link.

## 12. Privacy and reporting guardrails

- Report only sanitized process/module names, module-relative offsets, field meanings, and evidence summaries.
- Do not copy raw payloads, keys, tokens, credentials, identity data, memory contents, or full private paths.
- Use placeholders for addresses and identifiers in shared reports.
- Keep raw evidence in its authorized system; cite artifact name, lifecycle tuple, and sanitized line/field reference.
- Do not include customer, vehicle, account, device, or ticket identifiers in examples.
- Preserve enough provenance to reproduce the reasoning without exposing protected content.

## 13. Final report checklist

- [ ] Fixed package order followed without skipping a failed gate.
- [ ] Integrity, truncation, time basis, and coverage stated.
- [ ] Boot/VM/process/thread/CPU identity tuple stated.
- [ ] Exception branch interpreted with the current dictionary only.
- [ ] Build and symbol match explicitly verified or declared invalid.
- [ ] PC/LR/SP/fault address/status assessed before business logs.
- [ ] Unwind confidence reported.
- [ ] First fatal separated from context, reset, recovery, and cleanup.
- [ ] Tombstone and kernel dump kept separate.
- [ ] Hardware Reboot/HW_WDT/no-stack branch handled without forcing KE.
- [ ] Execution context, direct mechanism, upstream trigger, and driver defense separated.
- [ ] Kernel worker/process name not treated as business ownership.
- [ ] Cross-route owners added only with same-generation evidence.
- [ ] Exclusions, contradictions, missing materials, and minimum validation listed.
- [ ] Shared output contains no raw payload, key, or identity data.
