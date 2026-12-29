# QA 02 — AI reliability and prediction

## Decision · 27 December 2026

True training resume passed twice. The QA workspace now contains a [saved three-image CPU result](http://localhost:3001/results/cmy5o9ypn0003w1c839h8hm1e) with **one verified automatic link to a fictional record**. This was a tuning example. No automatic candidate qualified on the fixed 12-crop holdout. Keep manual review as the default. The workstation's original RapidOCR-only setting is restored.

Phase 1 now has **47 of 48 passes**. T05 is closed at the engine and application-service level. A04 remains open. Although the owner reported signing in, Dashboard redirected to sign-in in the available in-app browser. Reconnecting to the tab later timed out and the tab listing still showed sign-in. No fresh authenticated UI acceptance is claimed. No password, session token or browser cookie was used to work around that boundary.

The checks used the running Windows web app on localhost:3001, authenticated loopback FastAPI on 127.0.0.1:8000, the existing **QA - Functional Testing** project and its trusted QA Santu 50 detector. Training used the application's preparation, Zod client, job synchronization and model registration code through a local QA runner. Direct engine probes and isolated SQLite tests are identified separately. There was no new browser upload or training-form click in this phase. Phase 1 records the actual browser interactions.

## Test matrix

Evidence paths beginning with a QA tag refer to `storage/qa-02/<tag>.json` or `storage/files/engine-jobs/<tag>/`. Full job IDs are listed below. Status refers to the expected behavior of each test, including negative cases.

| ID | Feature and method | Expected | Observation and evidence | Status | Defect |
|---|---|---|---|---|---|
| A04 | Browser login | Dashboard survives navigation and reload after logout | Available session redirected to sign-in | Blocked | — |
| E01 | HTTP health, hardware and client schemas | Authenticated readiness, CPU and CUDA available | 200 ready, CPU and RTX 3070 Laptop GPU, unauthenticated 401. System versions parsed by the real TS client | Pass | — |
| E02 | HTTP request validation | Reject unsupported or missing input before compute | Invalid device, empty IDs and IoU 2 returned 422. Mismatched lengths, invalid model key, absent weights and missing image returned 400. Missing custom checkpoint also blocked preflight | Pass | — |
| E03 | Client timeout, outage and recovery | Observe a real timeout, recover and retain a running job | A 1 ms client deadline expired, next health succeeded. Stopped only the identified LocalVision uvicorn process during `qa02-interruption`. Connection refused during outage, 200 after restart, surviving worker completed 10 images and 26 detections | Pass | — |
| E04 | Concurrency and idempotency | Respect CUDA exclusion, allow CPU work and prevent duplicate execution | A second CUDA job returned 409. `qa02-ten` and `qa02-cpu` overlapped. Identical submissions returned the same PID. Changed request with reused ID returned 409 | Pass | D03 |
| E05 | Failure, cancellation and restart | Terminal states have no completed output | `qa02-corrupt` failed at 0%. `qa02-cancel-fixed` and `qa02-running-cancel` cancelled. Repeated cancellation remained terminal, results returned 409. `qa02-after-cancel` succeeded. Failed, interrupted and cancelled examples retained their states after restart | Pass | D01 |
| T01 | Pretrained and dataset selection | Official checkpoint, expected labels and settings | QA v2 preflight ready with small-split warning. Three new bounded pretrained starts. Phase 1 also completed and registered a 1-epoch pretrained job | Pass | — |
| T02 | Custom fine-tuning | Train from trusted selected weights | `custom` started with Santu SHA-256, trained, evaluated and registered | Pass | — |
| T03 | Scratch | Architecture YAML, no source weights | `scratch` forwarded pretrained false, trained, evaluated and registered | Pass | — |
| T04 | Cancellation | No successful job or model | `cancel` stopped at 20%, run metadata cancelled and no registered model | Pass | D01 |
| T05 | True resume | Restore verified last.pt and append epochs | `resumed2` and `resumed3` continued from 2 through 5. No new run directory, original CSV prefix unchanged | Pass | D01, D02 |
| T06 | Unsafe resume | Reject incompatible history, cancelled and finalized runs | Preflight rejected `recovery1`, cancelled job and already resumed `recovery3`. Corruption, wrong source and wrong restoration covered by Python tests | Pass | D02 |
| M01 | All model files and runtime loads | Trusted files, matching mappings on CPU and CUDA | 13/13 passed loading and class checks. See `models.json` and `loading.json` | Pass | — |
| M02 | Evaluation data | UI loader equals source split data | 26 split payloads, aggregate and class scores, history lengths and plot availability checked. No fresh visual chart review | Pass | — |
| P01 | Library, ten and mixed | Preserve count, selection order, file identity and results | Ten real QA images repeated, three explicit library IDs in non-database order, saved 3-image demo. Phase 1 R02/R03 covered new and mixed browser inputs | Pass | D04 |
| P02 | Duplicate input | No mismatched saved counts or repeated work | Prior raw duplicate processed twice. Corrected HTTP path returned 400, TS route rejected before job creation. Reversed selection stayed paired in the regression test | Pass | D04 |
| P03 | Geometry and sensitivity | Consistent IDs, scores, dimensions and coordinates | Real CPU/CUDA probes with different sizes, thresholds and IoUs. See `geometry.json` and annotations below | Pass | — |
| O01 | OCR evaluation | Compare identical samples, keep disagreements for review | 8 tuning, 12 held out, 17 additional transcriptions and 7 unreadable/partial crops. No holdout improvement in exact reads | Pass | — |
| K01 | Live worker → SQLite → reopen | Exact project-scoped automatic match with unique vehicle | Saved demo has one `automatic-ocr` snapshot and 12 other detection snapshots. Verified after reconnect | Pass | — |
| K02 | Conflict, correction, duplicates, isolation | Preserve manual path and historical data | Real prediction replay with fictional isolated SQLite and mocked route authorization. Unmatched, duplicate, conflicting, corrected and historical cases passed | Pass | — |
| K03 | Ambiguity and high-confidence errors | No link on ambiguity, conflict or single-engine confidence alone | Python association and Vitest identifier fixtures plus real disagreement. Correlated wrong agreement remains possible | Pass | — |
| X01 | Export, import and CPU inference | Validate package integrity, require trust, preserve scores | 10 packaged artifacts, corrupted package rejected, CPU detections identical. Duplicate manifest regression fixed | Pass | D05 |
| X02 | ONNX, OpenVINO and Pop!_OS | Only claim supported and tested targets | No application exporter/runner for these formats. No Linux host tested | Not Run | — |

## Training and resume evidence

The QA v2 import had 16/6/5 images and 57/13/15 annotations in train/validation/test. Class 0 was `license-plate` and class 1 was `vehicle`. YOLO11n used 320 px, batch 4, CUDA device 0, workers 0, AMP off, seed 42, patience 5, AdamW and learning rate 0.001. The app configuration came from the Phase 1 UI-created QA job with the explicit mode, optimizer, learning rate, patience and epoch changes above. I compared the selected configuration to each actual Ultralytics `args.yaml`, including augmentation, scheduler inputs, caching and determinism. The resumed YAML changed the model and resume reference to the selected last checkpoint. The official source digest began `0ebbc80d4a76`. Fine-tuning used `5d7119dc671d`. Scratch had no source hash.

| QA02 job | Database / engine ID | State | Training seconds | Validation mAP50 / mAP50–95 | Test mAP50 / mAP50–95 |
|---|---|---|---:|---|---|
| recovery1 | cmy5nshca0001w15s5wrkh9m4 | Interrupted, CSV ahead of checkpoint | 8.88 last progress | — | — |
| recovery2 | cmy5nthjs0001w1ywm29j4085 | Interrupted at 2/5 | 4.72 last progress | — | — |
| resumed2 | cmy5nv0cr0001w1dceyfexhx6 | Completed 5/5 | 14.25 | .20658 / .02971 | .16188 / .04822 |
| scratch | cmy5nzi2g0001w1886hre17u3 | Completed 1/1 | 7.72 | .00505 / .00247 | .00835 / .00199 |
| custom | cmy5nzv4w0001w1fgyo3t5ect | Completed 1/1 | 7.92 | .82207 / .59462 | .53976 / .34919 |
| cancel | cmy5o07lo0001w1hgmzcwxdm2 | Cancelled at 20% | 4.08 last progress | — | — |
| recovery3 | cmy5o0f3e0001w16c6bvsb2vq | Interrupted at 2/5 | 9.88 last progress | — | — |
| resumed3 | cmy5o0t0c0001w1b86zlaassd | Completed 5/5 | 21.68 | .20658 / .02971 | .16188 / .04822 |

Only identified QA worker processes were stopped for the interruption trials. The first stop landed after CSV epoch 2 and before the weight file advanced beyond epoch 1. That run was correctly refused, with its QA-only stale metadata reconciled separately from the saved status. Its original metadata is preserved under `storage/qa-02/recovery1/`. The next two stops checked the checkpoint modification time and archive integrity after the CSV update. Each saved original checkpoint and CSV is retained under `storage/qa-02/recovery2/` or `recovery3/`.

The two resume events recorded checkpoint hashes `44cd142213062196efe530260d00489e992ca02d1c590b65405e7eb30695aaec` and `3795df9f6ef246bee4a834a3b99cf5332d75f8d962106f1e289b9b3585fdf4c3`. Each matched the preserved input file. Both trainers started human epoch 3, loaded 255 optimizer state entries and reconstructed the scheduler at zero-based last_epoch 1. Ultralytics 8.3.253 reconstructs the schedule from the epoch and arguments. A separately serialized scheduler or bitwise equivalence to uninterrupted training is not claimed.

The final trace advanced through 40, 60, 80, 99 and 100%, including evaluation before the final job state. The CSV had exactly epochs 1–5 and its first two rows were byte-for-byte unchanged. Session-relative CSV time restarts on resume. Reported training duration combines measured time through the last saved progress and the resumed segment, omitting downtime and any unobserved fraction before interruption. Validation and test evaluation are separate. These deliberately small runs test behavior and have no deployment-quality implication.

Open [resumed3](http://localhost:3001/training-jobs/cmy5o0t0c0001w1b86zlaassd) or [its evaluation](http://localhost:3001/evaluation?modelId=cmy5o18o70003w1b8qefzz4jn). The run folder is `storage/files/runs/job-cmy5o0f3e0001w16c6bvsb2vq/`. Resumes append to the original run. Source jobs remain interrupted in history. The final best and last hashes were rechecked against run metadata. Finalized checkpoints are ineligible for further resume.

## Model integrity and portability

All eight pre-existing records and five new QA models passed local readiness, SHA-256 sidecar, task, ordered mapping, CPU and CUDA load checks. The eleven dataset-linked models matched their project and dataset YAML class order. The two portable copies have no local dataset association by design. All eleven run-local best files matched the registered digest. Portable packages provide the weight in model storage. All thirteen records had training curves, confusion and PR plots available to the Evaluation loader. The comparison checked the loader data against independent on-disk evaluation JSON for both splits, including class names, indices, scores and history lengths. No metrics were re-estimated for the existing full models.

| Model | Epochs | Validation mAP50 / mAP50–95 | Test mAP50 / mAP50–95 |
|---|---:|---|---|
| Construction PPE YOLO11n | 50 | .74900 / .54372 | .76689 / .54872 |
| YOLO11n Test Dec 21, 2026 | 5 | .60035 / .42649 | .61528 / .42849 |
| test fruites | 3 | .74460 / .48591 | .58170 / .39763 |
| Fruites test 3 | 20 | .80794 / .53591 | .88607 / .60259 |
| Santu, QA Santu 50 and QA02 Santu round trip | 50 each | .87963 / .67104 | .86260 / .68422 |
| Esmeralda | 50 | .96328 / .67271 | .91165 / .63153 |
| QA bounded smoke | 1 | .49750 / .45078 | .34919 / .29922 |

The other four records are the completed QA02 training rows above. Santu validation Precision/Recall were .89556/.80721 and test .84827/.79608. Esmeralda validation was .93431/.91747 and test .87603/.85442. Esmeralda's class order is Car, License-plate, Motorcycle. Their test images and taxonomies differ. Neither these metrics nor the OCR example establish a controlled ranking.

The real application package export of QA Santu 50 produced 5,696,555 bytes with ZIP SHA-256 `8b9c2294c01ef49e7c5ba7a8d974d243619b10b9bd50174b0541f783e916abe2`. The manifest covered one .pt, two split JSON files and seven plots. Import produced an initially untrusted REGISTERED record. I compared the known original digest `5d7119dc671d66016dde4fad531b48111855cc4a14a4314ef2730167e529420e`, used the application checkpoint validator and engine task check, then marked only this QA copy validated. I labeled it **QA02 Santu round trip** to distinguish it. Version collision handling assigned a distinct suffix. Model ID `cmy5o1hf70001w1ns5npv27hi`, 50 epochs, original start date, 808.23 s, class order, both sets of metrics and identical representative CPU detections were preserved. A tampered in-memory weight was rejected. See `roundtrip.json` and `portable-17c8ae8c-e410-4b68-a5ae-b3f7e8175c58` under runs.

Only the PyTorch package is supported here. The app rejects other formats. ONNX and OpenVINO exporter packages were absent. Installed ONNX Runtime serves OCR. No optional exporters were installed. Linux inspection covered the launcher's `ai/.venv/bin/python`, process sessions, root-relative package keys and CPU dependency profile (`ai/requirements/cpu.txt`, `app.txt`, optional `ocr-experimental.txt`). Use the README Pop!_OS setup, system Tesseract with English data, and a Linux executable path. Revalidate the trusted package on the destination. Windows absolute training paths are unsuitable for cross-machine resume. Intel CPU throughput and Linux execution remain unmeasured.

## Real inference

Santu QA copy, 0.25 confidence and 0.45 NMS IoU unless indicated. Times are engine prediction durations and exclude model construction, HTTP and queue delay. Each completed matrix row was checked against the persisted prediction JSON, the requested source hashes and IDs, ordered class map, confidence interval, annotated dimensions and in-bounds pixel boxes. Reconstructing pixel corners from normalized center/size differed by less than 0.001 px. Single and batch preprocessing can yield different detections.

| Engine tag (qa02-) | Input and device | Images | Detections | Seconds |
|---|---|---:|---:|---:|
| cpu | QA-7 CPU | 1 | 2 | .33 |
| portable | QA-7 imported copy CPU | 1 | 2 | .27 |
| ten | QA-1 to QA-10 CUDA | 10 | 26 | 1.58 |
| repeat | same CUDA selection, identical detections | 10 | 26 | 1.42 |
| mixed | explicit QA-11, QA-7, QA-12 CUDA | 3 | 14 | .81 |
| shapes | blank 300×600, PPE portrait 1152×2048, landscape 1024×768 CUDA | 3 | 0 + 1 + 3 | 1.00 |
| high | ten at confidence .90 | 10 | 15 | 1.59 |
| wide | ten at NMS IoU .90 | 10 | 32 | 1.47 |
| sensitive | ten at confidence .10 | 10 | 31 | 1.34 |
| dup | same ID twice, pre-fix | 2 | 4 | .84 |
| after-cancel | QA-7 CUDA | 1 | 2 | .76 |
| interruption | ten CUDA, RapidOCR, service restart | 10 | 26 | 37.75 |

The separate saved CPU demo ran with consensus OCR in 6.51 s and returned 13 detections. It used QA-7, QA-10 and QA-12. The Phase 1 browser mix of QA-7 and new QA-11 was independently rechecked in SQLite. Its two submitted IDs and two returned IDs still matched. The Phase 2 three-ID probe used library files only.

### Ground-truth spot check

The first ten Santu test images were identified using `storage/qa-functional-1227/image-index.json`. Match predictions by descending confidence to the best remaining same-class label at IoU ≥ .50. Counts are matched / extra relative to labels / missed labels, not mAP.

| Settings | Plates | Vehicles | Same-class prediction pairs with IoU > .50 |
|---|---|---|---:|
| .25 / .45 | 10 / 0 / 2 | 14 / 2 / 5 | 0 |
| .90 / .45 | 5 / 0 / 7 | 9 / 1 / 10 | 0 |
| .10 / .45 | 10 / 1 / 2 | 15 / 5 / 4 | 0 |
| .25 / .90 | 10 / 2 / 2 | 14 / 6 / 5 | 7 |

Plate misses occurred on QA-3 and QA-4. No extra default box overlapped an opposite-class label at .50. High NMS IoU admitted overlapping boxes. QA-7's plate matched at IoU .862 in the single CPU run. Its clear red pickup was detected but has no corresponding vehicle annotation. Visual review of the QA-12 annotated PNG showed three correctly positioned plate boxes on three different vehicles, with more visible vehicles than labeled. The associated zero-based detection indices were 7, 5 and 4. A blurred plate can have a correct box and unusable text. The blank image returned no detections. The PPE portrait returned one vehicle prediction at .537. These checks cannot establish layout alignment in a newly authenticated browser.

## OCR and Knowledge Base

The fixed eight tuning and twelve holdout crops used existing visual transcriptions. I reviewed the contact sheets independently from the readings. The additional challenge set had 17 transcribed crops and seven with incomplete, blurred or obscured text. Source hashes were checked for separation from the original sets. Transcriptions are visual references and some punctuation/spacing is debatable. No unreadable string was assigned an invented target. No database text guided OCR.

The tuning pass tested grayscale resizing, contrast, thresholding, margins, text-line selection and perspective correction. The opt-in consensus adapter now tries rectified word images only after a completely unreadable Tesseract pass. It uses up to three RapidOCR regions for geometry, with grayscale contrast, 80 px line height, border cleanup and white padding. Tesseract receives only pixels. Every region must be read, and the weakest word score is retained. It preserves the original unreadable result. A recognized disagreement is never replaced. The recognizers share geometry and their errors can correlate. Eligibility still requires independent recognized texts, both scores ≥ .70, exact matching after normalization, a unique spatial association and a valid vehicle index. An actual link also requires one active project record. No fuzzy character substitutions or removal of spaces or separators.

| Set | RapidOCR exact | Tesseract original exact | Tesseract with retry exact | OCR gate before → after |
|---|---:|---:|---:|---:|
| Tuning | 2/8 | 0/8 | 1/8 | 0 → 1 |
| Fixed holdout | 2/12 | 0/12 | 0/12 | 0 → 0 |
| Additional transcribed | 2/17 | 0/17 | 0/17 | 0 → 0 |
| Unknown text | unscored | unscored | unscored | 0 → 0 of 7 |

The fallback produced some incorrect low-confidence text on the holdout. No held-out exact improvement or general automatic matching reliability was established. Retain manual review. High scores alone are unsafe, as shown by misread or missing characters on crops 8 and 18. The client keeps manual identifiers distinct from observations.

**Live saved result.** On the QA-7 tuning image, I inspected the plate on the pickup and verified the text. The detector returned vehicle .950 and plate .868. RapidOCR returned BBX 3499 at .9741. Original Tesseract was unreadable. Its rectified readings were BBX at .9468 and 3499 at .7076. The associated vehicle was detection 0. The real engine and application synchronization persisted an `automatic-ocr` link to **QA02 fictional pickup**, a deliberately fictional QA record created for this check. The normalized key was `bbx 3499`. The record conveys no actual ownership information.

On QA-10, RapidOCR read BEHM 927 at .9919 and Tesseract BEHY 927 at .4713. No automatic link occurred. QA-12 returned three unreadable RapidOCR observations and low-confidence Tesseract fragments. They all stayed unlinked. In isolated SQLite, replay of fresh real detector/OCR output verified no cross-project match, duplicate identifier rejection, correct automatic matching, explicit human-reviewed BEHM 927 entry through the link route, record edits, disconnect, reopen and preserved original predictions and historical details. That test mocks management authorization. The workspace conflict was deliberately left available for manual inspection. Ambiguous spatial containment and conflicting high-confidence readings were tested separately with fixtures.

### Crop evidence

Each cell shows raw text and score rounded to three decimals. A dash means unreadable or unavailable. The retry column shows the final verification reading, with “same” when unchanged. A check mark indicates exact comparison using NFKC, trim and case-insensitive matching. Full unrounded scores, normalized values, flags, original outputs and retry provenance are in `storage/qa-02/ocr.json` and `extra.json`. The only passing OCR gate was crop 6. Unknown targets are unscored.

| Set | Crop | Expected | RapidOCR | Tesseract original | Final verification |
|---|---:|---|---|---|---|
| Tune | 3 | UW-3932 | UW-3932 SEP VIRGINIA L5 (0.904) | — | same |
| Tune | 6 | BBX 3499 | BBX 3499 (0.974) ✓ | — | BBX 3499 (0.708) ✓ |
| Tune | 8 | XF 1521 | XF1521 (0.998) | — | same |
| Tune | 9 | BEHM 927 | BEHM 927 (0.992) ✓ | BEHY 927 (0.471) | same |
| Tune | 10 | HV13 OTP | HV130TP (0.912) | PHVI3 018 \| (0.324) | same |
| Tune | 15 | GLENIE | ENIE OLD (0.879) | ! GLENIE \| (0.517) | same |
| Tune | 18 | VK04 NMJ | VKD4NMJ (0.935) | — | VRO4 NHS (0.360) |
| Tune | 21 | VI47 JAR | VI4 4 A R www.mwaotsbww.co.ol (0.916) | — | same |
| Holdout | 48 | 729-XRV | 729-XRV WASHINGRON (0.904) | — | same |
| Holdout | 51 | 81-ZF-JD | 81-ZF-JD (0.843) ✓ | — | ay (0.249) |
| Holdout | 61 | BJ 03 LB | BJ·03·LB SOUTH WALES NEW (0.959) | — | same |
| Holdout | 73 | 6NCE831 | ohnopnr 6NCE831 (0.747) | — | same |
| Holdout | 76 | M20 CPR | M20CPR (0.912) | KOTPR (0.000) | same |
| Holdout | 77 | N HZ 1002 | oHZ 1002 N D (0.943) | — | same |
| Holdout | 78 | CY-110-KS | CY-110-KSE 28 (0.859) | Bcy-110-Ks (0.158) | same |
| Holdout | 79 | 990 XWK | 990~XWK Beautifal British Columbe (0.891) | — | same |
| Holdout | 90 | 10 000 51 | 10 .000 51 -627-0-7-0113113107-0-0602 (0.886) | — | same |
| Holdout | 93 | M PX 9357 | MoPX9357 D (0.975) | — | same |
| Holdout | 94 | 303-WVD | 303-WVD (0.942) ✓ | — | 303-WW0 (0.116) |
| Holdout | 96 | PIW4215 | PIW4215 CEORGIA 8815 (0.898) | — | PIWd215 ®CEORGIA® chee (0.140) |
| Additional | 1 | 1063 HFG | 1063HFG (0.996) | #1063 HFG) (0.445) | same |
| Additional | 2 | SB JM 2006 | SBOJ JM2006 (0.899) | — | same |
| Additional | 7 | CD 056 01 | CD·056·01 222339613 SADASA CBMW (0.914) | — | same |
| Additional | 11 | Unknown | — | ace (0.316) | same |
| Additional | 12 | Unknown | — | re, (0.608) | same |
| Additional | 13 | Unknown | — | om (0.302) | same |
| Additional | 17 | Unknown | — | — | same |
| Additional | 26 | WM64 UMA | WM64UMA (0.949) | — | WM64 UMA. (0.803) |
| Additional | 32 | C26727 | C26727 BELIZEC.A BELIZECITY (0.978) | — | same |
| Additional | 36 | 1 NBT | NBT (0.990) | — | NBI (0.477) |
| Additional | 37 | M5 CEU | M5 EU C (0.989) | — | MS EU dy (0.427) |
| Additional | 38 | NTP 561M | NTP 561M (0.950) ✓ | — | same |
| Additional | 42 | Unknown | WESTERN AUSTR 1CNC-1 (0.964) | — | WESTERN AUSTR, {CNC (0.169) |
| Additional | 43 | C63 AMG | C63AMG AffalterbachEdition (0.990) | — | C63 AMG Affaiterbach Edition (0.764) |
| Additional | 44 | Unknown | — | Es: ~, (0.092) | same |
| Additional | 50 | B 76 ZHN | B 76 6 ZHN RO MITMOTORSINT (0.949) | — | same |
| Additional | 57 | 5752 FXX | 5752FXX (0.996) | an, (0.206) | same |
| Additional | 63 | 6FNY261 | 6EVY261 BARBARA (0.963) | eevv26L (0.000) | same |
| Additional | 64 | B 87 GLA | 8 1 G 8 RO (0.864) | B87 GLA. (0.610) | same |
| Additional | 72 | BT11 AHV | B BTIIA AHV. (0.907) | BTII AHV (0.642) | same |
| Additional | 74 | Unknown | 皖TA·45 W (0.811) | — | same |
| Additional | 75 | C8M UK | UK CBM (0.959) | — | “UK CBM (0.720) |
| Additional | 83 | 0695 DVH | 6 9 5 H V E (0.922) | — | same |
| Additional | 95 | SPARTAS | SPARTAS (0.969) ✓ | — | same |

## Defects and retests

| ID / severity | Observed and expected | Root cause and correction | Retest |
|---|---|---|---|
| QA02-D01 · High | Dead worker left run.json running while the job was interrupted. A late PID check could also replace a newer terminal state | Hard stops skip Python exception handlers. The API now re-reads terminal state, reconciles unfinished run metadata after exit, preserves completed run records, serializes polling with cancellation, handles exited launcher processes and waits for shutdown. Exact worker arguments prevent partial ID matches. Process RSS includes worker children | Real cancellation at 20%, interrupt/resume, queued and running inference cancellations, terminal-state restart checks and simulated stale readers in `ai/tests/test_reliability.py` |
| QA02-D02 · High | Terminal poll dropped the epoch and a hard interruption lacked prior elapsed time. A successful return with an old best.pt and old CSV alone could satisfy completion | The worker now reports final epoch, measured duration and zero remaining time. Resume records input SHA, scheduler, optimizer count and actual start. Checks reject mismatched run metadata, corrupt checkpoints, reset epochs, overwritten history or no new rows. Elapsed time includes preserved progress | `resumed2` reproduced missing terminal epoch. `resumed3` reported 5/5 and 100% with matching input digest, optimizer and scheduler. Negative restoration fixtures passed |
| QA02-D03 · Medium | A reused job ID previously returned the old result for a different payload | Existing directory was treated as unconditional success. Engine compares saved specification, returns conflict on change and excludes overlapping writers for the same run | Real HTTP 409 for changed request, same PID for identical request, regression in `test_reliability.py` |
| QA02-D04 · Medium | Duplicate IDs could be persisted as three requested inputs with only two submitted. Unordered database rows changed selection order | The route compared only distinct counts and passed database order directly. It rejects duplicate IDs with localized text and maps requested IDs to authorized keys in selection order. Engine also rejects duplicate IDs and keys | Both route regressions failed before correction and passed after. Direct duplicate accepted before, HTTP 400 after. See `tests/qa-engine-integrity.test.ts` |
| QA02-D05 · Medium | A package could list the same weight twice instead of covering a second ZIP entry | Length alone could not prove one-to-one coverage. The package inspector now requires unique manifest paths and a checksum for every artifact | The repeated-entry test failed before correction and passed after. A real validated package and tampered copy were checked separately |

The OCR change is experimental. It adds no dependencies to the existing RapidOCR profile. No migration, retraining of any original model, package installation, staging, commit or push was performed.

## Data protection and resources

Before changes, SQLite online backup and quick_check verified `storage/backups/localvision-platform-management-2026-12-27T09-40-50-066Z-69ad181d-6a1b-467a-980a-2ca1cf3edafa.db`. The later read-only comparison found every original row intact in 14 project, data, class, model, image, job and Knowledge Base tables. Authentication and operational logs were excluded. SQLite quick_check returned ok and foreign_key_check was empty. The QA additions were nine application jobs, five model records, one explicitly fictional entry and 13 result snapshots. Existing datasets, images, trained checkpoints and results were retained.

Evidence lives locally under ignored `storage/qa-02/`, including runner files, original checkpoint copies, traces, OCR matrices, model inventory, geometry comparisons and `saved.json`. Engine-only probes have 16 `qa02-*` job directories plus their available outputs in `storage/files/analysis/`. Three QA-only inputs under `storage/files/images/cmy5lwqyw0006w1h818ezhwzc/qa02/` are a blank image, a portrait copy and an intentionally corrupt probe. They and direct engine outputs have no library or application job records and can appear in storage diagnostics. No automatic cleanup was performed. The live demo's app job is `cmy5o9ypn0003w1c839h8hm1e`. All files containing local image paths, credentials or model data remain outside the report and Git.

Windows, Python 3.11.9, PyTorch 2.7.1+cu128, CUDA 12.8, Ultralytics 8.3.253, RTX 3070 Laptop GPU with 8192 MiB. The largest sampled process-tree RSS in the final resume trace was 1,975,173,120 bytes. PyTorch maximum reserved memory at the sampled epochs reached 406,847,488 bytes. The ten-image CUDA trace sampled 1,326,538,752 bytes RSS. These sampled values are not process lifetime maxima. Whole-GPU memory usage was about 1576 MiB initially and 1303 MiB in a later idle check. No queued/running jobs or remaining LocalVision worker processes were found. This is a bounded check, not a long leak test.

## Final verification

| Check | Result |
|---|---|
| TypeScript | `npm.cmd run typecheck` passed |
| ESLint | `npm.cmd run lint` passed |
| Vitest | 161 passed across 61 files, two workers, 20.45 s. Three opt-in real prediction inputs were supplied |
| Python | 38 passed in 3.40 s. One Starlette TestClient/httpx deprecation warning |
| Production | Next.js 16.5.1 Turbopack build passed, 29/29 static pages generated |
| Browser | Sign-in and redirect observed. Fresh protected-page acceptance remains blocked |

Reproduce the checks in this workspace with the original local evidence files present. A clean checkout does not include these ignored files. The real-output tests are opt-in.

```powershell
Set-Location -LiteralPath (git rev-parse --show-toplevel)
$env:LOCALVISION_PHASE3_PREDICTIONS = (Resolve-Path 'storage/phase3-qa-c49292f9448a/cpu-predictions.json').Path
$env:LOCALVISION_REAL_CONSENSUS_PREDICTIONS = (Resolve-Path 'storage/plate-ocr-evaluation/real-consensus-predictions.json').Path
$env:LOCALVISION_QA02_DEMO = (Resolve-Path 'storage/qa-02/demo.json').Path
$env:LOCALVISION_TESSERACT = 'C:\Program Files\Tesseract-OCR\tesseract.exe'
npm.cmd run typecheck
npm.cmd run lint
npx.cmd vitest run --maxWorkers=2
& 'ai/.venv/Scripts/python.exe' -m pytest ai/tests -q
npm.cmd run build
```

## Owner acceptance

1. The existing services were left running. For a later cold start from the repository root with both ports free, use `npm.cmd run start:local` with the existing local configuration for ports 3001 and 8000. Leave the unrelated port 3000 alone.
2. Sign in directly in the in-app browser at [localhost:3001](http://localhost:3001/sign-in). Confirm Dashboard opens, refresh and keep the authenticated tab open. No credential needs to be sent in chat.
3. In **QA - Functional Testing**, open [Results](http://localhost:3001/results/cmy5o9ypn0003w1c839h8hm1e). Select QA-7 and the license plate. Confirm the saved fictional pickup and the automatic method. QA-10 should require review. QA-12 should show separate boxes without automatic record links. Inspect zoom and opacity and reopen the result.
4. In Training Jobs inspect **QA02 resumed3**, then open its Evaluation and compare the two saved splits with this report. The earlier interrupted source remains historical. No rerun is needed.
5. Fresh predictions use the restored RapidOCR-only profile. To reproduce the experimental consensus behavior on a future cold start in a separate PowerShell session, set `$env:LOCALVISION_OCR_BACKEND = 'consensus'` before `npm.cmd run start:local`. Use the trusted QA Santu 50 model, plate class `license-plate`, vehicle class `vehicle`, CPU, confidence .25, IoU .45 and QA-7, QA-10, QA-12. Close that session after stopping the services to revert to the local default. Treat every suggested identifier as requiring review.
