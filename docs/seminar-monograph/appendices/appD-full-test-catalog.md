# Danh mục kiểm thử và tái lập thực nghiệm

Danh mục kiểm kê 154 tệp dưới tests, gồm fixture, helper và bộ test. Có 1219 khai báo có tiêu đề tĩnh hoặc template literal, tính cả suite. Con số này khác số ca đã thực thi. Một phần test được sinh động theo dữ liệu hoặc dùng hàm bao, do đó có thể chỉ thấy tại mã nguồn.

## D.1. Tái lập

Chạy từ thư mục gốc theo manifest của repo. Phép đo voice giữ fixture 3 Android và 3 iOS. E2E real protocol dùng ADB binary thật, socket loopback và thiết bị giả. Nếu thiếu Ollama hoặc ADB không mở được profile, ghi lỗi môi trường ở cột riêng. Việc kiểm vai trò và consent dùng dữ liệu thử nghiệm, độc lập với thiết bị khách.

~~~powershell
npm run typecheck
npm run test:voice
node --test tests/qa-remediation-regression.test.ts tests/remote-access.test.mjs
npm run test:e2e
~~~

{{TABLE Chỉ mục tệp kiểm thử và số khai báo được phân tích tĩnh.}}

| Tệp | Dòng | Khai báo |
|---|---:|---:|
| `tests/action-candidates.test.cjs` | 114 | 11 |
| `tests/agent-api.integration.cjs` | 40 | 0 |
| `tests/agent-candidates.integration.cjs` | 60 | 0 |
| `tests/agent-reasoning.integration.cjs` | 103 | 0 |
| `tests/agent-reasoning.test.cjs` | 121 | 12 |
| `tests/agent-v2-catalog-cache.test.cjs` | 122 | 15 |
| `tests/agent-v2-m6a.test.cjs` | 206 | 9 |
| `tests/agent-v2-m6b.test.cjs` | 171 | 12 |
| `tests/agent-v2-m6c.test.cjs` | 184 | 14 |
| `tests/agent.integration.cjs` | 37 | 0 |
| `tests/agent.test.cjs` | 199 | 23 |
| `tests/android-executor.test.cjs` | 199 | 15 |
| `tests/android-exploration.integration.cjs` | 117 | 0 |
| `tests/android-observer-api.integration.cjs` | 90 | 7 |
| `tests/android-observer.integration.cjs` | 102 | 0 |
| `tests/autonomous-task.test.cjs` | 125 | 8 |
| `tests/browser-organic-results.test.cjs` | 60 | 4 |
| `tests/browser-title-evidence.test.cjs` | 33 | 4 |
| `tests/chrome-command-planning.test.cjs` | 103 | 8 |
| `tests/command-engine-controls.test.cjs` | 75 | 5 |
| `tests/connection-history.test.cjs` | 40 | 4 |
| `tests/core-freeze-c17-panel-route.test.cjs` | 280 | 14 |
| `tests/core-freeze-c17-selection.test.cjs` | 106 | 13 |
| `tests/core-freeze-c18-idempotency.test.cjs` | 280 | 14 |
| `tests/dashboard-execution-logs.test.cjs` | 61 | 1 |
| `tests/dashboard-live-device-selection.test.cjs` | 35 | 2 |
| `tests/development-policy.test.cjs` | 37 | 4 |
| `tests/dynamic-recovery.test.cjs` | 168 | 14 |
| `tests/e2e-real-protocol.test.cjs` | 184 | 7 |
| `tests/engine-merge-boundaries.test.cjs` | 105 | 3 |
| `tests/engine-merge-catalog-gate.test.cjs` | 143 | 3 |
| `tests/engine-merge-p1-v2.test.cjs` | 210 | 7 |
| `tests/engine-merge-single-path.test.cjs` | 222 | 9 |
| `tests/engine-merge-source-characterization.test.cjs` | 169 | 4 |
| `tests/fixtures/agent-v2-m2b-development.cjs` | 27 | 0 |
| `tests/fixtures/agent-v2-m3c-readonly.json` | 12 | 0 |
| `tests/fixtures/agent-v2-open-world-holdout.cjs` | 13 | 0 |
| `tests/fixtures/agent-v2-semantic-heldout-v2.cjs` | 32 | 0 |
| `tests/fixtures/m5b-development.cjs` | 60 | 0 |
| `tests/fixtures/search-protocol.cjs` | 12 | 0 |
| `tests/general-agent-v2-contracts.test.cjs` | 64 | 6 |
| `tests/general-agent-v2-discovery-execution.test.cjs` | 138 | 6 |
| `tests/general-agent-v2-m2b.test.cjs` | 69 | 4 |
| `tests/general-agent-v2-m3c.test.cjs` | 181 | 10 |
| `tests/general-agent-v2-m3d.test.cjs` | 190 | 10 |
| `tests/general-agent-v2-m4b.test.cjs` | 87 | 6 |
| `tests/general-agent-v2-m4d.test.cjs` | 93 | 9 |
| `tests/general-agent-v2-m4e.test.cjs` | 72 | 8 |
| `tests/general-agent-v2-m5b-security.test.cjs` | 74 | 5 |
| `tests/general-agent-v2-m5b.test.cjs` | 62 | 3 |
| `tests/general-agent-v2-open-world.test.cjs` | 107 | 6 |
| `tests/general-agent-v2-persisted.test.cjs` | 338 | 18 |
| `tests/general-agent-v2-runtime.test.cjs` | 303 | 15 |
| `tests/general-agent-v2-search-reliability.test.cjs` | 152 | 8 |
| `tests/general-agent-v2-search.test.cjs` | 167 | 7 |
| `tests/general-agent-v2-widgets.test.cjs` | 195 | 11 |
| `tests/groq-router.test.cjs` | 114 | 14 |
| `tests/helpers/fake-adb-server.cjs` | 95 | 0 |
| `tests/helpers/fake-wda-server.cjs` | 49 | 1 |
| `tests/helpers/internal-legacy-router.cjs` | 39 | 0 |
| `tests/helpers/internal-legacy-unified-service.cjs` | 342 | 0 |
| `tests/helpers/offline-integration-guard.cjs` | 34 | 0 |
| `tests/helpers/phone-history-schema.sql` | 451 | 0 |
| `tests/helpers/react-skill-console.mjs` | 25 | 0 |
| `tests/helpers/teach-replay-fixture.mjs` | 70 | 0 |
| `tests/history-api-import.test.mjs` | 356 | 21 |
| `tests/history-postgres.test.mjs` | 533 | 25 |
| `tests/history-ui.test.mjs` | 182 | 9 |
| `tests/history-worker-postgres.test.mjs` | 58 | 1 |
| `tests/history-worker.test.mjs` | 219 | 5 |
| `tests/hybrid-android.integration.cjs` | 41 | 0 |
| `tests/launcher-localized-labels.test.cjs` | 46 | 3 |
| `tests/legacy-retirement-postgres.test.mjs` | 24 | 11 |
| `tests/media-playback-postcondition.test.cjs` | 183 | 9 |
| `tests/media-playback-verifier.test.cjs` | 110 | 8 |
| `tests/milestone25-resolution.test.cjs` | 267 | 27 |
| `tests/milestone25.integration.cjs` | 83 | 0 |
| `tests/multi-application.test.cjs` | 167 | 16 |
| `tests/multi-candidates.test.cjs` | 117 | 10 |
| `tests/multi-device-runtime.test.cjs` | 380 | 22 |
| `tests/native-app.integration.cjs` | 39 | 0 |
| `tests/ollama-timeout.test.cjs` | 17 | 2 |
| `tests/owner-approval-ui.test.mjs` | 31 | 4 |
| `tests/owner-authorized-test-mode.test.cjs` | 179 | 10 |
| `tests/owner-passkey.test.mjs` | 65 | 8 |
| `tests/qa-remediation-regression.test.ts` | 369 | 7 |
| `tests/quick-command-templates.test.cjs` | 33 | 2 |
| `tests/read-state-execution.test.cjs` | 173 | 4 |
| `tests/read-state-semantics.test.cjs` | 163 | 9 |
| `tests/read-state-session-binding.test.cjs` | 148 | 5 |
| `tests/remote-access.test.mjs` | 113 | 2 |
| `tests/safe-refactoring-planning.test.cjs` | 59 | 2 |
| `tests/safe-refactoring-ui.test.cjs` | 36 | 2 |
| `tests/state-aware-navigation.integration.cjs` | 53 | 0 |
| `tests/state-aware-navigation.test.cjs` | 294 | 19 |
| `tests/state-observer.test.cjs` | 282 | 32 |
| `tests/teach-admin-admission.test.mjs` | 92 | 9 |
| `tests/teach-admin-http.test.mjs` | 25 | 1 |
| `tests/teach-admin-service.test.mjs` | 72 | 5 |
| `tests/teach-cleanup-ui.test.mjs` | 34 | 2 |
| `tests/teach-clearance-reauthorization.test.mjs` | 207 | 11 |
| `tests/teach-companion-transport.test.mjs` | 19 | 4 |
| `tests/teach-continuation.test.mjs` | 159 | 12 |
| `tests/teach-dashboard-api.test.mjs` | 157 | 9 |
| `tests/teach-dashboard-ui.test.cjs` | 145 | 5 |
| `tests/teach-draft-postgres.test.mjs` | 209 | 11 |
| `tests/teach-draft-ui.test.cjs` | 98 | 1 |
| `tests/teach-durable-lifecycle.test.mjs` | 71 | 8 |
| `tests/teach-durable-recovery.test.mjs` | 163 | 13 |
| `tests/teach-live-integration.test.mjs` | 208 | 17 |
| `tests/teach-live-runtime.test.mjs` | 148 | 21 |
| `tests/teach-live-stream.test.mjs` | 36 | 4 |
| `tests/teach-live-ui.test.cjs` | 98 | 9 |
| `tests/teach-orphan-disposition.test.mjs` | 135 | 18 |
| `tests/teach-portability-integration.test.mjs` | 49 | 2 |
| `tests/teach-portability.test.mjs` | 67 | 5 |
| `tests/teach-postgres-bootstrap.test.mjs` | 158 | 10 |
| `tests/teach-replay-console.test.mjs` | 74 | 8 |
| `tests/teach-replay-integration.test.mjs` | 160 | 17 |
| `tests/teach-replay-ui.test.mjs` | 28 | 2 |
| `tests/teach-replay.test.mjs` | 137 | 10 |
| `tests/teach-retirement-native-inspection.test.mjs` | 40 | 7 |
| `tests/teach-semantic-compiler.test.mjs` | 65 | 5 |
| `tests/teach-skill-compiler.test.mjs` | 50 | 6 |
| `tests/teach-skill-dsl.test.mjs` | 265 | 27 |
| `tests/teach-sql-parity.test.mjs` | 17 | 1 |
| `tests/teach-storage.test.mjs` | 173 | 25 |
| `tests/teach-worker-admission.test.mjs` | 85 | 4 |
| `tests/temporal-command-boundary.test.cjs` | 75 | 6 |
| `tests/temporal-m7a-editor-protocol.test.cjs` | 220 | 8 |
| `tests/temporal-m7a-fixes.test.cjs` | 189 | 13 |
| `tests/temporal-m7a-scroll-grounding.test.cjs` | 170 | 15 |
| `tests/ui-exploration.test.cjs` | 428 | 52 |
| `tests/unified-agent-m7a-fixes.test.cjs` | 107 | 10 |
| `tests/unified-agent-m7a.test.cjs` | 257 | 20 |
| `tests/unified-engine-coverage.test.cjs` | 50 | 4 |
| `tests/upgrade-foundation.test.cjs` | 153 | 15 |
| `tests/visual-grounding.integration.cjs` | 113 | 0 |
| `tests/visual-grounding.test.cjs` | 137 | 16 |
| `tests/voice-controller/device-manager.test.ts` | 73 | 6 |
| `tests/voice-controller/fleet-planner.test.ts` | 55 | 5 |
| `tests/voice-controller/gemini.test.ts` | 42 | 3 |
| `tests/voice-controller/integration.test.ts` | 149 | 10 |
| `tests/voice-controller/package.json` | 1 | 0 |
| `tests/voice-controller/parser.test.ts` | 111 | 14 |
| `tests/wifi-confirmation-route.test.cjs` | 103 | 4 |
| `tests/wifi-control.test.cjs` | 115 | 10 |
| `tests/wifi-network.test.cjs` | 80 | 6 |
| `tests/wireless-api.test.cjs` | 38 | 2 |
| `tests/wireless-connectivity.test.cjs` | 136 | 10 |
| `tests/wireless-preview.test.cjs` | 26 | 2 |
| `tests/youtube-ad-search.integration.cjs` | 53 | 0 |
| `tests/youtube-ordinal-v2.test.cjs` | 265 | 7 |
| `tests/youtube-reliability.test.cjs` | 451 | 24 |

## D.2. Danh mục khai báo và dấu vết dòng

### tests/action-candidates.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 22 | `test` | changed destination path requires same-origin redirect provenance, canonical and bidirectional language identity |
| 37 | `test` | candidate is grounded in a real snapshot element and does not contain a selector or coordinates |
| 43 | `test` | unrelated clickable controls and private tab content are not navigation candidates |
| 47 | `test` | hidden, offscreen, disabled, foreign-app, sensitive and unsaved-input candidates are rejected |
| 56 | `test` | model cannot invent a candidate ID, raw action, old snapshot or another subgoal |
| 63 | `test` | fresh observation rebinds equivalent evidence but rejects stale/changed/sensitive state |
| 70 | `test` | no candidate abstains without calling a model; ABSTAIN is never silently changed to BACK |
| 79 | `test` | Action Verifier requires removed overlay, same app and the expected native destination |
| 86 | `test` | Executor verifies BACK instead of treating dispatch as success, and preconditions run before sending it |
| 96 | `test` | Agent Loop independently rejects an old candidate or a changed action even without a reasoning counter |
| 109 | `test` | snapshot-source counters enforce one global budget and do not contain URL or page text |

### tests/agent-reasoning.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 23 | `test` | explicit search-only goal verifies results without silently weakening a selection request |
| 29 | `test` | model schema constrains inferred targets and allows only evidenced overlay navigation actions |
| 40 | `test` | competing address controls stop without asking a model to guess activation |
| 47 | `test` | a tab-search EditText is not the browser address bar |
| 52 | `test` | real adapter telemetry is derived from server metrics, not fabricated token counts |
| 61 | `test` | timeout, HTTP failure and invalid JSON are distinct safe outcomes with one counted call |
| 68 | `test` | BACK requires a proven reversible layer, not a guessed unknown screen |
| 77 | `test` | UI change while model reasons discards the action and cannot dispatch against stale state |
| 87 | `test` | BACK is verified only when an observed layer disappears and a valid search control returns |
| 96 | `test` | streaming probe validates complete JSON and measures first content without exposing content |
| 103 | `test` | missing stream final packet cannot be reported as a healthy model response |
| 107 | `test` | native browser overview is observed without attaching DOM or activating a different tab |

### tests/agent-v2-catalog-cache.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 18 | `test` | OFFLINE_TESTED M5c persistent hit/miss and restarted reader |
| 28 | `test` | M5c physical device and launcher alias isolation |
| 36 | `test` | M5c cache bounded to eight devices and 500 entries |
| 40 | `test` | M5c unresolved backoff never creates a label and expires |
| 44 | `test` | M5c parses package revisions, not disabled originals |
| 48 | `test` | M5c partial extraction returns all hits and prioritizes unresolved exact packages |
| 56 | `test` | M5c fresh metadata and physical identity revalidated on cache hit; version change re-extracts |
| 64 | `test` | M5c transport replacement during extraction cannot persist a foreign label |
| 70 | `test` | M5c cancelled scan preserves completed entry without continuing work |
| 76 | `test` | M5c names cannot bypass fresh launchability, ambiguity, unknown, or alias rules |
| 91 | `test` | M5c warmup non-blocking, single device at a time and no active-task competition |
| 96 | `test` | M5c task admission drains a cancelled background scan before execution |
| 101 | `test` | M5c existing external Session or reservation prevents background ADB work |
| 111 | `test` | M5c stale active poll followed by near-deadline completion suppresses cleanup CANCEL |
| 117 | `test` | M5c active cancellation records timestamps and missing/foreign tasks never cancel |

### tests/agent-v2-m6a.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 25 | `test` | M6a animated unrelated preview must not invalidate the identical grounded shutter |
| 44 | `test` | M6a duplicated shutter is not unique and cannot obtain a candidate |
| 49 | `test` | M6a absent shutter never invents a coordinate |
| 57 | `test` | M6a camera full-control requires issued journal ticket, auto-effect then matches ordinary owner |
| 78 | `test` | M6a normal confirmation, backend-only auto-review flag and foreign scope retain their boundaries |
| 95 | `test` | M6a ambiguous default camera resolver is rejected without label fallback |
| 143 | `test` | M6a a duplicate target appearing after grant is NOT_SENT even without a preview change |
| 150 | `test` | M6a journaled exact calculation and new record acquire typed grants without full-control blanket LOCAL_WRITE |
| 170 | `test` | M6a closed camera fallback rejects fabricated receipts, ordinary owner and cloned permit |

### tests/agent-v2-m6b.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 37 | `test` | M6b duration conjunction is not a second goal; unsupported trailing goal remains covered |
| 42 | `test` | M6b timezone contract rejects bad zones and preserves explicit zone |
| 46 | `test` | M6b legacy structured form remains available without changing V1/AP schema |
| 94 | `test` | M6b OFFLINE TIMER proves exact original duration, RUNNING and real monotonic decrement |
| 107 | `test` | M6b inaccessible provider blocks with zero writes |
| 110 | `test` | M6b truncated inventory cannot authorize mutation |
| 113 | `test` | M6b forged, foreign-session, expired grant and stale inventory are rejected without effects |
| 133 | `test` | M6b pre-existing matching alarm, timer or different timezone never reused |
| 142 | `test` | M6b UNKNOWN_EFFECT and fresh grants cannot replay the same outcome |
| 147 | `test` | M6b normal ASK, scoped owner ALLOW, full-control journal + issued proof required |
| 159 | `test` | M6b minimal AM/PM assistance occurs before catalog/session/effects |
| 167 | `test` | M6b native extras are closed, 24h and do not carry dismissal/delete actions |

### tests/agent-v2-m6c.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 53 | `test` | M6c ambiguous 3:30 emits one minimal question with default suggestion and no device effect |
| 63 | `test` | M6c shared picker resource IDs resolve by unit and parent structure, not index/package |
| 68 | `test` | M6c missing period/range evidence blocks alarm before field writes |
| 72 | `test` | M6c native 24h range evidence survives value change only for unchanged structure |
| 77 | `test` | M6c 12h AM/PM must expose a unique selected period |
| 83 | `test` | M6c duplicate time precondition and malformed/stale inventories cannot open new editor |
| 94 | `test` | M6c new-only proof requires two fresh distinct complete inventories and authentic commit |
| 103 | `test` | M6c stale UI and changed form cannot authorize Save |
| 108 | `test` | M6c RTC_WAKEUP alone never becomes new-alarm/system clock evidence |
| 113 | `test` | M6c unknown Save is never replayed; polling may find independent late evidence |
| 126 | `test` | M6c timer running readback decreases with independently measured monotonic time |
| 138 | `test` | M6c stale or ambiguous remaining time is not running evidence |
| 142 | `test` | M6c UI candidates remain node/session bound and cannot request a destructive control |
| 170 | `test` | M6c native complete inventory requires both native top/bottom termination and accounts scrolls |

### tests/agent.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 70 | `test` | planner creates criteria, not immutable action arrays, for three distinct applications |
| 76 | `test` | generic loop verifies Chrome, Settings and YouTube goals in mocks with one execution context |
| 83 | `test` | already-observed results skip search actions instead of replaying a fixed script |
| 87 | `test` | unexpected benign dialog is dismissed once and its disappearance is verified before continuing |
| 92 | `test` | slow loading is observed without a fixed sleep, extra AI or premature completion |
| 97 | `test` | missing element is BLOCKED and assistance is explicitly non-resumable after cleanup |
| 102 | `test` | wrong foreground causes bounded replan rather than weakening completion criteria |
| 107 | `test` | unverified result click is not repeated when destination cannot be proven |
| 111 | `test` | late destination evidence can complete after timeout without sending a second click |
| 117 | `test` | AI completion claim without snapshot criteria is rejected |
| 121 | `test` | unsupported/shell actions and AI-generated coordinates fail validation before dispatch |
| 126 | `test` | policy denies sensitive/foreign targets and arbitrary text even if a model proposes them |
| 134 | `test` | sensitive request or flag cannot be erased by the internal planner |
| 138 | `test` | planner cannot silently drop requested query, app or ordinal |
| 143 | `test` | iteration loop, steps, snapshots, replans and time budgets all terminate and close context |
| 152 | `test` | unchanged scene/zero progress is detected even if a model keeps asking to observe |
| 156 | `test` | cancellation and cleanup errors are observable, never reported complete |
| 162 | `test` | reasoning is bounded/cached on unchanged state and never receives screenshot or full hierarchy |
| 169 | `test` | Ollama adapter uses the existing model, a separate schema/prompt and real deadline/usage counters |
| 175 | `test` | backend poll accounting enforces the global snapshot budget, not only agent outer loops |
| 181 | `test` | a verified status bit without a real completion snapshot cannot complete the goal |
| 186 | `test` | recent executor postcondition snapshot is accepted only after independently checking the final criterion |
| 195 | `test` | planner refuses close/change/screenshot outcomes rather than silently treating them as OPEN_APP |

### tests/android-executor.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 33 | `test` | XML parser decodes labels, ignores invisible/disabled nodes and selects YouTube search |
| 46 | `test` | video cards are ordered by position and unknown targets never fall back to a click |
| 57 | `test` | modern YouTube cards use localized play-video accessibility labels without resource IDs |
| 71 | `test` | thumbnail inside an accessibility card counts as one video and ads are excluded |
| 85 | `test` | plan validation rejects unknown targets, unsupported apps and wrong semantic context |
| 94 | `test` | Appium validates video ordinals beyond five while ADB retains its limit |
| 109 | `test` | WAIT_FOR retries the hierarchy; CLICK uses fresh bounds |
| 122 | `test` | WAIT_FOR times out without issuing a tap |
| 128 | `test` | preflight rejects missing Unicode keyboard before any mutating action |
| 135 | `test` | ASCII text preserves spaces and remote-shell metacharacters |
| 147 | `test` | Unicode text uses UTF-8 base64 and restores the previous keyboard on failure |
| 162 | `test` | INPUT_TEXT rejects a screen with no focused input |
| 168 | `test` | preflight rejects a missing package without opening it |
| 174 | `test` | Unicode input verifies the committed text and restores the keyboard |
| 189 | `test` | WAIT_FOR retries transient UIAutomator idle failures and cleans temporary files |

### tests/android-observer-api.integration.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 35 | `test` | sensitive plan rejected without session |
| 42 | `test` | sensitive semantics are blocked despite a false AI flag, without session |
| 48 | `test` | unknown click semantics require confirmation, without session |
| 53 | `test` | foreground verified and streamed SUCCESS |
| 59 | `test` | unverified key is SENT, not SUCCESS |
| 64 | `test` | missing target TIMEOUT stops later actions and closes session |
| 72 | `test` | overlapping execution rejected; cancellation releases lock |

### tests/autonomous-task.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 22 | `test` | product goal phrases preserve app, exact query and final ordinal without model calls |
| 34 | `test` | free storage outcome rejects RAM, search rows, loading and unrelated sizes |
| 44 | `test` | observed Samsung internal storage computes free space from a bound used/total pair, never RAM or SD card |
| 57 | `test` | assistance is bound to evidence, single-use, cancellable and expires |
| 70 | `test` | cancel token is single-use, disposed after execution and aborts the pending assistance |
| 79 | `test` | timeout is not labelled as user cancellation and an aborted request cannot publish assistance |
| 86 | `test` | assistance API validates origin, strict payload, evidence identity and rejects replays without device access |
| 107 | `test` | paused activation resumes the original execution and still independently verifies the destination before closing |

### tests/browser-organic-results.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 12 | `test` | observed Google redirect resolves from an explicit unique moved document without fetching its target |
| 22 | `test` | normal article links are not fetched and HTTP redirect headers are explicit evidence |
| 27 | `test` | redirects reject private destinations, credentials, scripts, ambiguous anchors and unbounded bodies |
| 37 | `test` | Google article ordinals exclude observed ad attributes and video cards without source-URL semantics |

### tests/browser-title-evidence.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 8 | `test` | literal hostname branding requires exact article title, H1, canonical and navigation provenance |
| 17 | `test` | partial or semantically different article names are not matched by deleting arbitrary suffixes |
| 22 | `test` | full title remains supported but title and H1 fragments cannot be concatenated into fake evidence |
| 26 | `test` | hostname branding never overrides readiness, URL or captcha failure in destination verification |

### tests/chrome-command-planning.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 25 | `test` | Chrome search prepares the address bar before typing and never waits for video_list |
| 37 | `test` | second article is preserved for numeric and written Vietnamese ordinals |
| 49 | `test` | standalone selection never invents or repeats a query |
| 55 | `test` | unsupported outcomes are not silently absorbed as search text; bounds are enforced |
| 62 | `test` | incomplete Chrome plans and cross-app browser targets fail validation before execution |
| 70 | `test` | Agent planner recognizes article selection without asking the model or dropping the ordinal |
| 78 | `test` | internal legacy interpret handler returns complete Chrome plan locally and rejects malformed model plans |
| 91 | `test` | quick commands return a validated plan without calling the model |

### tests/command-engine-controls.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 26 | `test` | OFFLINE switching tabs changes only the requested analysis engine and leaves execution explicit |
| 44 | `test` | OFFLINE keyboard tab navigation selects and focuses the requested mode |
| 53 | `test` | OFFLINE pending/busy controls cannot switch modes using the keyboard |
| 62 | `test` | OFFLINE full panel keeps one device selector, unified execution controls and safe no-device state |
| 70 | `test` | OFFLINE group execution retains a separate clearly labelled V1/V2 radio choice without another dropdown |

### tests/connection-history.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 11 | `test` | connection history is bounded to four fixed-height rows without discarding older endpoints |
| 23 | `test` | connection history puts latest success first and uses newest registry position for equal or missing dates |
| 29 | `test` | long errors stay within a history row and remain available as full escaped tooltips |
| 35 | `test` | busy/pending protections remain and empty history does not reserve an empty frame |

### tests/core-freeze-c17-panel-route.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 110 | `test` | C17 OFFLINE component: A offline/B READY disables Execute and reanalysis, never posts to B |
| 123 | `test` | C17 OFFLINE component: recovery keeps old plan invalid until explicit reanalysis issues a fresh reference |
| 136 | `test` | C17 OFFLINE component: serial change cannot attach A plan to B, including switching back |
| 146 | `test` | C17 OFFLINE component: same-physical alias switch still requires a new serial-bound plan |
| 154 | `test` | C17 OFFLINE component: expiry label is distinct and reanalysis is disabled when the selected device disappears |
| 167 | `test` | C17 OFFLINE component: changed physical identity and unverified identity invalidate without granting effects |
| 177 | `test` | C17 OFFLINE component: a delayed analysis is discarded when the selected device disconnects |
| 186 | `test` | C17 OFFLINE Dashboard hook: verified history retains missing A while B stays READY and survives a discovery error |
| 198 | `test` | C17 OFFLINE Dashboard hook: same verified physical identity permits USB to Wi-Fi fallback |
| 206 | `test` | C17 OFFLINE Dashboard hook: an unobserved demo ID is discarded and multiple READY devices are not auto-selected |
| 242 | `test` | C17 OFFLINE production route: plan A plus client device B is rejected before any context or dispatch |
| 253 | `test` | C17 OFFLINE production route: A offline never dispatches A plan to READY B |
| 263 | `test` | C17 OFFLINE production route: physical replacement on the same serial rejects the old plan |
| 272 | `test` | C17 OFFLINE production route: reference-only execution remains bound to original A and dispatches exactly once |

### tests/core-freeze-c17-selection.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 17 | `test` | C17 OFFLINE: retain explicit A when A is offline and B remains READY |
| 24 | `test` | C17 OFFLINE: unauthorized A does not redirect selection to READY B |
| 30 | `test` | C17 OFFLINE: disappearance of A does not make B an implicit replacement |
| 36 | `test` | C17 OFFLINE: an empty discovery keeps the explicit serial without inventing a live device |
| 43 | `test` | C17 OFFLINE: initial auto-selection requires exactly one READY device |
| 50 | `test` | C17 OFFLINE: initial choice ignores offline devices when exactly one is READY |
| 55 | `test` | C17 OFFLINE: verified physical alias may replace a disconnected transport of the same device |
| 65 | `test` | C17 OFFLINE: recovery does not change the selected serial |
| 71 | `test` | C17 OFFLINE: demo IDs absent from verified discovery history are discarded |
| 78 | `test` | C17 OFFLINE: verified USB history permits same-physical Wi-Fi fallback after USB disappears |
| 87 | `test` | C17 OFFLINE: an unverified alias cannot replace known A even if physicalId is copied |
| 95 | `test` | C17 OFFLINE: discovery history records only live identity-verified devices and is not mutated |
| 103 | `test` | C17 OFFLINE: explicitly selecting B is honored rather than retaining A |

### tests/core-freeze-c18-idempotency.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 102 | `test` | C18 OFFLINE production route sequential duplicate returns byte-identical initial reply and STARTs once |
| 112 | `test` | C18 OFFLINE production route concurrent duplicate shares admission while context is pending |
| 122 | `test` | C18 OFFLINE different key cannot replay a consumed plan |
| 138 | `test` | C18 OFFLINE different keys with separately authorized device-bound plans execute independently |
| 148 | `test` | C18 OFFLINE cached snapshot is isolated from caller mutation and later progress |
| 157 | `test` | C18 OFFLINE duplicate key remains bound after original plan is pruned |
| 163 | `test` | C18 OFFLINE context failure is cached, not silently retried when context recovers |
| 169 | `test` | C18 OFFLINE UNKNOWN_EFFECT remains unknown and neither duplicate nor new key replays START |
| 177 | `test` | C18 OFFLINE settled key TTL does not remove plan anti-replay |
| 183 | `test` | C18 OFFLINE cache capacity rejects new admission, retains duplicate, and releases expired settled entries |
| 195 | `test` | C18 OFFLINE pending entries never expire or evict, even past TTL at capacity |
| 209 | `test` | C18 OFFLINE process/service replacement cannot reuse a cached key as execution authorization |
| 263 | `test` | C18 OFFLINE component one Execute click calls fetch once with UUID and locks button synchronously |
| 274 | `test` | C18 OFFLINE component never auto-retries failure; a new explicit click gets a fresh UUID |

### tests/dashboard-execution-logs.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 31 | `test` | batched progress in the same millisecond has unique log keys and replay-safe ordering |

### tests/dashboard-live-device-selection.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 13 | `test` | real ADB devices replace demo defaults and preserve the selected USB device |
| 29 | `test` | when no authorized device is present, the selection falls back to empty and no stale demo IDs remain |

### tests/development-policy.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 16 | `test` | strict and invalid modes fail closed; production ignores development override |
| 21 | `test` | local development permits data-changing, unknown and AI-sensitive plans and observed toggles |
| 26 | `test` | destructive plan targets, actions and native controls stay blocked in development |
| 33 | `test` | development mode does not disable geometry or occlusion validation |

### tests/dynamic-recovery.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 33 | `test` | SIMULATION: popup suspends parent, independently verifies removal and preserves criteria |
| 44 | `test` | SIMULATION: unexpected foreground restores only the authorized app |
| 50 | `test` | SIMULATION: missing control is observed again without a mutation, then resumes when present |
| 57 | `test` | SIMULATION: nested popup during loading resumes child then parent with one shared budget |
| 66 | `test` | SIMULATION: unchanged popup is never BACKed twice; duplicate evidence is bounded |
| 73 | `test` | SIMULATION: depth/count/attempt limits and deadline do not reset parent budget |
| 86 | `test` | SIMULATION: stale evidence, sensitive text descendants, CAPTCHA and unsaved input are denied |
| 98 | `test` | SIMULATION: recovery cannot hide a failed parent mutation and authorize its replay |
| 104 | `test` | SIMULATION integration: parent -> popup recovery -> fresh resume -> independently verified completion |
| 120 | `test` | SIMULATION integration: cancellation stops the entire tree before dispatch and isolates another execution |
| 129 | `test` | `SIMULATION integration: ${code} cannot complete recovery` |
| 135 | `test` | SIMULATION: Dashboard renders actual recovery events, escapes UI text and shows parent resume |
| 148 | `test` | SIMULATION: maximum three distinct obstacles and inherited action scope are enforced |
| 161 | `test` | SIMULATION integration: recovery revalidates the candidate and never BACKs a disappeared layer |

### tests/e2e-real-protocol.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 42 | `test` | the adb binary is real and talks ADB protocol to the fake server |
| 53 | `test` | DeviceManager discovers 2 Android via adb.exe and 2 iPhones via real WDA /status |
| 64 | `test` | REAL OLLAMA: complex Vietnamese sentence -> JSON -> adb.exe + HTTP, byte-exact on every device |
| 120 | `test` | Vietnamese text on Android goes through ADBKeyboard base64; ASCII still uses `input text` |
| 137 | `test` | PARALLEL over real sockets: 4 devices x 150ms/request finish in ~one device time |
| 159 | `test` | FAULT TOLERANCE on real sockets: android_2 hangs and ios_2 tunnel dies; android_1 + ios_1 still finish |
| 175 | `test` | dangerous command sends nothing to any server until confirmed |

### tests/engine-merge-boundaries.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 47 | `test` | OFFLINE ported P1 reaches V2 typed preparation without engine selection or execution |
| 81 | `test` | OFFLINE retained typed reads and writes keep exact state and dependency order without adding an app to reads |
| 96 | `test` | OFFLINE AM/PM clarification creates no plan/execution and blocks replay after a backend preparation error |

### tests/engine-merge-catalog-gate.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 53 | `test` | OFFLINE legacy gate is one source constant, not an environment/client/test switch |
| 59 | `test` | OFFLINE production runtime GET/CANCEL/ASSIST remain available with legacy START disabled |
| 69 | `test` | OFFLINE production legacy assistance STOP/CONFIRM/CANCEL still forwards to owned tasks |

### tests/engine-merge-p1-v2.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 60 | `test` | OFFLINE V2 P1 preserves every clause, exact query, browser surface and first ordinal with no model preparation |
| 69 | `test` | OFFLINE V2 deeper browser ordinals stop in preparation without a model or Session |
| 74 | `test` | OFFLINE P1 router uses only V2 and rejects client engine selection and cut capabilities |
| 82 | `test` | OFFLINE V2 prior search must be issued, bound to the parent query, and not a clone |
| 92 | `test` | OFFLINE V2 registered proof contains exact URL/title and authentic search provenance, never dispatch alone |
| 115 | `test` | OFFLINE V2 candidate identity rejects changed first URL, duplicate browser containers and foreign grants before effect |
| 195 | `test` | OFFLINE production organic extractor output feeds V2 first-result selection, excluding sponsored products and video cards |

### tests/engine-merge-single-path.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 152 | `test` | OFFLINE Unified V2 counterpart: simultaneous execution and replay dispatch one source-bound task |
| 159 | `test` | OFFLINE Unified V2 counterpart: CONFIRM cannot authorize typed Wi-Fi; full-control uses original journal and exact undo |
| 171 | `test` | OFFLINE Unified V2 counterpart: normal mode does not gain setting permission |
| 175 | `test` | OFFLINE Unified V2 counterpart: cancellation reaches original execution and retains final evidence |
| 181 | `test` | OFFLINE Unified V2 counterpart: same physical device cannot have two facade executions |
| 193 | `test` | OFFLINE Unified API lost response never replays START and cancel reconciles original task |
| 198 | `test` | OFFLINE Unified API AM/PM question creates no plan or effect; selected answer prepares V2 |
| 204 | `test` | OFFLINE legacy control plane still supports GET, CANCEL and assistance without reopening START |
| 212 | `test` | OFFLINE Unified markup has one entry point, catalog labels and errors, no legacy or group start selectors |

### tests/engine-merge-source-characterization.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 50 | `test` | OFFLINE P1 organic DOM collection skips sponsored product/video cards and keeps article URL identity |
| 74 | `test` | OFFLINE P1 destination requires prior verified search and exact first selection; title alone is insufficient |
| 108 | `test` | OFFLINE P2 counts ordinary video identity, not sponsored products or Shorts |
| 126 | `test` | OFFLINE P2 first-video proof requires matching MediaSession PLAYING and distinct advancing samples |

### tests/general-agent-v2-contracts.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 8 | `test` | compound outcomes retain exact source spans and quoted values are never instructions |
| 16 | `test` | accented/unaccented Clock names are app data; close verbs and negation remain distinct |
| 25 | `test` | legacy cannot downgrade calculation or compound effects to OPEN_APP |
| 32 | `test` | arithmetic uses bounded numeric AST, not executable user code |
| 36 | `test` | compiler preserves typed capture dataflow and blocks record requests without a supported schema |
| 52 | `test` | tampered coverage and invented spans are rejected |

### tests/general-agent-v2-discovery-execution.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 28 | `test` | M1 native predicate catalog returns independent evidence classes and rejects ambiguous/foreign facts |
| 48 | `test` | M1 live result observed before submit can complete as stable outcome state, never from typed text or stale empty alone |
| 74 | `test` | M2 new-language source-bound primitives bind only existing executor/verifier contracts |
| 90 | `test` | M2 rejects source omissions, slot invention, effects hidden as reads, negation changes and invalid dependencies |
| 103 | `test` | M2 reviewed novel Vietnamese command resumes one execution, launches only source app and completes via backend proof |
| 123 | `test` | M3 route hints persist only issued independently verified transitions and isolate physical device/package version |

### tests/general-agent-v2-m2b.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 13 | `test` | slotting preserves original grapheme ranges, quoted connectors and exact clause coverage |
| 21 | `test` | per-clause model protocol contains only issued IDs; source reconstruction retains validators and dependencies |
| 37 | `test` | read-only review remains disabled and cannot cover mutating or unknown-app slots |
| 49 | `test` | keyboard provider uses only scoped dumpsys readback and rejects unknown/conflicting state and forged receipts |

### tests/general-agent-v2-m3c.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 20 | `test` | M3c receipt-level NOT_SENT expiration re-grounds once with a new grant and unchanged TTL |
| 47 | `test` | M3c UNKNOWN/forged/foreign/cloned receipts cannot authorize replay; authentic receipt is single-use |
| 68 | `test` | M3c activation precedes editing; independent focus readback allows direct focused or transitioned input only |
| 88 | `test` | M3c invalid-element-state input dispatch is UNKNOWN and never retried |
| 99 | `test` | M3c structural bottom navigation and overflow search are grounded hops, never parent completion or guessed clicks |
| 113 | `test` | M3c navigation no-change/duplicate-target loops stop and consume exploration budget |
| 122 | `test` | M3c unlabeled selectable peer navigation derives search intent only from a unique child and one active sibling |
| 141 | `test` | M3c successful activation dispatch is independently read back before a separate replacement grant |
| 156 | `test` | M3c exact native fallback selector retains clickable identity when parent and decoration share bounds/class |
| 165 | `test` | M3c navigation hop can prove a newly appeared collapsed search surface, not a result or completed search |

### tests/general-agent-v2-m3d.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 47 | `test` | M3d failed clear, stale body and password never authorize query entry or completion |
| 60 | `test` | M3d native showing-hint is required to distinguish an empty editable from literal hint-valued input |
| 71 | `test` | M3d uncertain clear cannot proceed to entry; observed empty-field recovery is bounded and cannot discard data |
| 89 | `test` | M3d executor confirms unlabelled editable only after acknowledged issued activation and independent native password/keyboard readbacks |
| 103 | `test` | M3d safe activation partitions center coverage, full overlays, nested controls and viewport clip |
| 115 | `test` | M3d exact record correlation recognizes a generic collection, not history, editable echo, duplicate lists or stale records |
| 137 | `test` | M3d transient loading is observed again without clicking or accepting launch as content completion |
| 146 | `test` | M3d Dashboard SSR renders typed user-action metadata and current-screen reference without claiming completion |
| 169 | `test` | M3d consent is typed user action with screenshot reference, zero clicks, and repeated fresh classification on resume |
| 182 | `test` | M3d singleton clauses keep full validation and skip inference, forced protocol yields the same binding |

### tests/general-agent-v2-m4b.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 21 | `test` | M4b closed schemas reject model commands, extra keys and missing verifier authorization |
| 25 | `test` | M4b resolver rejects ambiguity, wrong package and SMS before dispatch |
| 35 | `test` | M4b screen verification requires fresh native and independent exact resumed activity |
| 45 | `test` | M4b independent state mismatch, unavailable and ambiguous readbacks never complete |
| 57 | `test` | M4b cloud redaction strips source, private values, system prompt and UI labels |
| 65 | `test` | M4b executor authenticates proof and prohibits effect replay even after unknown transport outcome |

### tests/general-agent-v2-m4d.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 16 | `test` | M4d opt-in, physical isolation, copied scopes, revocation and per-effect allowlist |
| 30 | `test` | M4d source preserves compound dependency arguments, rejects mutation injection |
| 34 | `test` | M4d state corroboration rejects histories, transitions, default brightness, ambiguity and unsupported settings |
| 45 | `test` | M4d fallback is bounded and only NOT_SENT permits another strategy |
| 64 | `test` | M4d mutation has pre/post proof, audit file, single inverse and restored exact previous value |
| 72 | `test` | M4d missing independent pre-state cannot write; UNKNOWN original is not replayed but may be undone from fresh evidence |
| 77 | `test` | M4d intervening state is never overwritten during undo; missing recipient cannot authorize a send |
| 82 | `test` | M4d an unchanged baseline after UNKNOWN dispatch is not a claimed restoration |
| 86 | `test` | M4d operator API cannot supply a custom effect allowlist and a regular owner mode cannot dispatch a typed mutation |

### tests/general-agent-v2-m4e.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 19 | `test` | M4e both real failing queries now skip inference with full review values |
| 26 | `test` | M4e quoted connectors stay literal, ambiguous unquoted connectors clarify |
| 30 | `test` | M4e unique app qualifiers preserve full contiguous value |
| 37 | `test` | M4e incomplete direct value, omitted actions and destructive injection still rejected |
| 44 | `test` | M4e pre-rank skips singleton, excludes writes, and abstains on zero |
| 51 | `test` | M4e multiple compatible IDs call once on reduced set; incompatible answer abstains |
| 57 | `test` | M4e cloud command opt-in authenticates source and withholds sensitive, editable and long text |
| 67 | `test` | M4e unresolved read identity abstains after a valid model ID instead of treating choice as proof |

### tests/general-agent-v2-m5b-security.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 13 | `test` | `OFFLINE_TESTED M5b V${version} request guard: ${source}` |
| 23 | `test` | M5b direct V1 planning refuses excluded requests before model/discovery |
| 28 | `test` | M5b legacy and Dashboard HTTP boundaries reject foreign/missing Origin and non-JSON before dispatch |
| 36 | `test` | M5b Action Plan/interpret cannot accept an unsafe source or client authority/source override |
| 52 | `test` | M5b worker API uses the same guard, cannot spoof source/grants and cannot borrow device owner |

### tests/general-agent-v2-m5b.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 23 | `test` | M5b display-label resource provenance and installed exact matching |
| 36 | `test` | M5b backend source/plan/device ticket is single-use, non-spoofable and expiring |
| 50 | `test` | M5b development preference does not authorize legacy dispatch |

### tests/general-agent-v2-open-world.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 26 | `test` | open goals preserve unbound requests and dependencies without fabricating execution contracts |
| 39 | `test` | universal model records structural roles, unknowns, unique identity and explicit hierarchy only |
| 55 | `test` | new widget roles do not turn arbitrary clickable controls into navigation candidates |
| 63 | `test` | next-action reasoner receives original goal, outstanding outcomes, effects and budget, never arbitrary execution output |
| 80 | `test` | composite completion requires all independent predicates; partial evidence and screen change cannot complete |
| 90 | `test` | FROZEN SIMULATED application and initial-state holdout: runtime completes only verified selection, never retries uncertain dispatch |

### tests/general-agent-v2-persisted.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 16 | `test` | device readiness requires explicit awake/unlocked evidence and rejects contradictory metadata |
| 25 | `test` | locked preflight requires human acknowledgement plus fresh unlock proof before app discovery |
| 99 | `test` | owner-authorized new record saves without effect prompts but cannot overwrite existing editors or invent persistence |
| 114 | `test` | post-Save identity strategy runs through the real generic form executor without a draft ID |
| 129 | `test` | exact-fields/creation-time strategy requires a complete baseline, unique full match and independent reopen |
| 154 | `test` | resource-less native tabs use class semantics and selected-state verification across apps/languages |
| 169 | `test` | source-text proposals preserve UTF-16 spans without model arithmetic and reject ambiguity, omissions and invented data |
| 185 | `test` | native spinner editable fields sharing a resource ID cannot verify a value written into the other field |
| 204 | `test` | OFFLINE generic form fills exact values, saves once, exits and reopens the same stable record identity on two apps/layout languages |
| 212 | `test` | OFFLINE Save dispatch is not persistence: absent/wrong/duplicate identity, wrong field/readback, denied approval and uncertain response never complete/replay Save |
| 222 | `test` | field hints are observed and fingerprinted; model/JSON cannot change candidate scope or dispatch after hint/field changes |
| 233 | `test` | OFFLINE structured alarm form verifies 24h hour/minute/enabled before Save and after identity-bound reopen on varied values/apps |
| 242 | `test` | OFFLINE alarm disabled after Save, ambiguous 12h picker, existing editor and missing persistence never complete |
| 251 | `test` | OFFLINE exact-URI view verifies the active intent, not the latest thumbnail; forged/wrong/replayed grants and mismatched URI fail |
| 281 | `test` | OFFLINE graph keeps the capture producer across an intervening app launch; unbound or explicit Gallery UI-search goals stay blocked |
| 288 | `test` | OFFLINE complete capture -> different app -> exact-URI verification stays in one Session and retains one media identity |
| 313 | `test` | OFFLINE approval expiry is single-use, and RPC diagnostics expose no arguments or selector content |
| 326 | `test` | OFFLINE reviewed write proposals require exact supported values and preserve verifier/capability bounds |

### tests/general-agent-v2-runtime.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 45 | `test` | SIMULATED V2: graph, generic field/button actions, independent arithmetic outcome and cross-app metadata all run in one Session |
| 56 | `test` | unsupported persisted outcomes block before Session or side effects; all requested outcomes remain visible |
| 64 | `test` | uncertain mutation and incorrect displayed result never complete or replay the effect |
| 74 | `test` | candidate and effect grants reject foreign/stale/invented/modified targets and cannot be replayed or revoked |
| 88 | `test` | artifact store accepts registered evidence only and denies wrong device/execution/physical identity/consumer and stale artifacts |
| 100 | `test` | typed assistance binds device/execution, denial, expiry/cancel and single-use choices |
| 113 | `test` | runtime V2 is opt-in; two simulated devices retain separate graph/session/action state and legacy command shape remains accepted |
| 133 | `test` | playback intent requires advancing media evidence while open-only video remains supported |
| 151 | `test` | V2 permission handoff retains one execution/session; cancel/deny never authorizes permission clicks |
| 178 | `test` | queue reports queue/service time separately, rejects expired admission and preserves ownership when diagnostics fail |
| 193 | `test` | generic navigation uses constrained candidate IDs or same-session human choice; malformed/invented output sends no click |
| 224 | `test` | the production grounded executor enforces grant, native reference and password guard before clear/value RPC |
| 248 | `test` | benign dialog recovery is grounded, verified and bounded; sensitive overlays never offer BACK |
| 274 | `test` | device catalog is bounded/cached and never invents display labels or chooses ambiguous package matches |
| 289 | `test` | V2 UI renders outcome coverage and typed assistance without claiming blocked tasks completed |

### tests/general-agent-v2-search-reliability.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 16 | `test` | search from old results survives unrelated content updates but binds the same fresh native control |
| 30 | `test` | search input without focus offers a grounded focus operation, not an unfocused IME submit |
| 38 | `test` | a changed search target is classified NOT_SENT, distinct from a lost dispatch response |
| 55 | `test` | collapsed search query takes priority over an unrelated menu; benign popup dismissal is scoped and single-use |
| 71 | `test` | indexed semantic choices bind exact values and negation; unsupported intent is preserved without an executable capability |
| 92 | `test` | Dashboard SSR preserves V1 default and renders source interpretation, search outcome and bounded diagnostic without claiming blocked completion |
| 110 | `test` | counted native collections verify only after a single submit receipt; unrelated or suggestion lists do not |
| 131 | `test` | live-as-you-type requires exact readback, independent query summary, changed results and two distinct stable observations |

### tests/general-agent-v2-search.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 49 | `test` | generic SEARCH reuses native toolbar and menu layouts across apps, preserves query and never opens a result |
| 60 | `test` | ambiguous/dirty fields, wrong query/app, uncertain dispatch and unsubmitted results never complete or replay |
| 77 | `test` | native SEARCH executor sends one focused IME submit with an issued grant, never clicks a result or replays |
| 112 | `test` | search discovery excludes duplicate buttons, injected labels, secrets and unsaved unrelated inputs |
| 127 | `test` | an unchanged old result list cannot verify a newly submitted query even with a fresh snapshot ID |
| 143 | `test` | shared clause coverage retains later English actions and treats negation inside a quoted query as data |
| 155 | `test` | semantic compilation preserves all clauses, negation and exact values without model node IDs or dependencies |

### tests/general-agent-v2-widgets.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 40 | `test` | OFFLINE keypad: each requested key is freshly grounded and read back before equals/result completion |
| 47 | `test` | OFFLINE keypad never replays uncertain input, accepts wrong readback or overwrites a preexisting expression |
| 56 | `test` | OFFLINE keypad rejects stale, duplicate, changed-device and changed-expression candidates |
| 67 | `test` | OFFLINE toggle requires scoped effect confirmation and observed desired state; denial does not click |
| 81 | `test` | OFFLINE toggle verifier rejects disabled and duplicate controls, permission overlays and wrong device |
| 92 | `test` | OFFLINE localized buttons use their observed glyphs; a clickable formula containing 1 is not a second key |
| 99 | `test` | OFFLINE expression readback derives spoken operators from actual observed buttons, not an app or language dictionary |
| 107 | `test` | OFFLINE MediaStore requires issued inventories, unique new owned nonempty media and physical provenance |
| 137 | `test` | OFFLINE capture executes one observed shutter only after approval and verifies a saved URI, not a thumbnail |
| 161 | `test` | OFFLINE localized arithmetic requires observed locale plus executed expression trace; 6.000 is not guessed as 6000 |
| 169 | `test` | OFFLINE constrained decomposition keeps spans, rejects omissions/effects/code and requires human review before discovery |

### tests/groq-router.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 30 | `test` | Groq success uses structured schema, closed projection and no private prompt |
| 43 | `test` | Groq Retry-After skips subsequent cloud request |
| 48 | `test` | Groq three failures open short circuit |
| 53 | `test` | Groq process-local rate budget proactively falls back |
| 58 | `test` | Groq missing key does not attempt HTTP; local used |
| 63 | `test` | Cancellation never triggers local fallback |
| 66 | `test` | Cloud disabled by default; V1 model config not changed |
| 70 | `test` | Local invalid choice is rejected once, never retried into execution |
| 75 | `test` | Cloud public schema rejects private literals before HTTP and emits only sanitized error |
| 78 | `test` | Proposal adapter has no grant, journal, verifier or device executor dependencies |
| 84 | `test` | Provider serialization never exposes key and projection is idempotent |
| 88 | `test` | Open-ended model strings or absent public choices stay local |
| 93 | `test` | M4e richer opt-in sends only authenticated owner command and exact manifest |
| 104 | `test` | M4e sensitive and editable command contexts never enter cloud body or manifest |

### tests/helpers/fake-wda-server.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 21 | `re.test` | `${r.method} ${r.path}` |

### tests/history-api-import.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 58 | `test` | API accepts only local same-origin GETs and forwards default pagination once |
| 69 | `test` | API rejects foreign authorities/origins and mutations before preflight or repository reads |
| 90 | `test` | API rejects duplicate, unknown, malformed and out-of-range queries before storage |
| 107 | `test` | API forwards pagination, filters, Unicode search and detail id without changing repository results |
| 127 | `test` | API waits for preflight; rejected preflight never calls repository.read |
| 143 | `test` | API database failures are 503 with no result arrays or vendor/credential text |
| 158 | `test` | API preserves safe domain failure codes and missing detail is a 404 |
| 165 | `test` | source inspection rejects corrupted JSON and non-array/oversized sources without echoing input |
| 176 | `test` | inspection checksum covers original bytes, rejects duplicates/invalid rows and leaves missing identity for quarantine |
| 209 | `test` | explicit import is idempotent by stable execution/quarantine ids and leaves source bytes unchanged |
| 226 | `test` | missing identity reaches real repository quarantine without a transaction or invented physical device |
| 237 | `test` | invalid task times are quarantined; legacy aggregate numbers never fabricate verified steps or model calls |
| 251 | `test` | wireless import uses only supplied verified identities and labels timestamps as legacy approximations |
| 265 | `test` | corrupted import stops before any repository method, including wireless registration |
| 270 | `test` | import stops on a transaction failure with no automatic retry; an explicit rerun dedupes committed stable ids |
| 288 | `test` | real repository transaction failure stops importer after one attempt without retry or resume |
| 297 | `test` | quarantine failures stop import before task writes instead of reporting a successful summary |
| 305 | `test` | sink offer is nonblocking, waits for readiness, copies input and performs projection only |
| 319 | `test` | sink failed readiness/write has explicit failure state and does not auto-retry |
| 335 | `test` | sink coalesces cumulative snapshots while a write is active and never replays intermediate updates |
| 352 | `test` | unchanged cumulative polling skips already acknowledged projections without treating a failure as cached success |

### tests/history-postgres.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 117 | `test` | history inserts, paginates, filters and reads actual persisted rows through a fresh repository |
| 146 | `test` | history updates one execution and existing step from running to terminal |
| 160 | `test` | sequential, duplicate-reference and concurrent ingestion is idempotent for all child rows |
| 177 | `test` | older snapshots, later legacy imports and unfinished snapshots cannot replace terminal live history |
| 188 | `test` | unchanged live polling still prevents an intermediate older snapshot from overwriting current history |
| 199 | `test` | Unicode hardware metadata survives while command, UI, reasons and authorization secrets are omitted |
| 224 | `test` | `unknown effect (${kind}) uses CHECK-compatible UNVERIFIED and retains sourceStatus` |
| 237 | `test` | missing identity or unresolved device is quarantined idempotently with zero executions |
| 253 | `test` | invalid device FK and an execution rebound to another physical device fail without corrupting history |
| 265 | `test` | failure after a child write rolls back the complete execution transaction |
| 279 | `test` | database outage rejects reads and writes with no empty-page or in-memory success fallback |
| 294 | `test` | a failed ROLLBACK still rejects, sanitizes errors and releases the transaction connection |
| 310 | `test` | client TLS evidence reports encrypted/authorized true then false and always releases without queries |
| 367 | `test` | preflight rejects a 16-table catalog read-only instead of installing or repairing schema |
| 379 | `test` | preflight rejects the wrong branch before catalog access and performs no writes |
| 393 | `test` | `preflight rejects ${label} before any transaction, SQL or write` |
| 402 | `test` | USB and Wi-Fi share one physical row; repeated polling adds no connection events |
| 417 | `test` | explicit disconnect, omitted transport and reconnect create transitions without polling duplicates |
| 436 | `test` | execution reads ignore foreign HISTORY_SNAPSHOT audit rows with plain-text reasons |
| 458 | `test` | foreign plain-text DEVICE audit reasons do not break connection reads or device reconciliation |
| 485 | `test` | schema-qualified repository works under public search_path without new tables or schema changes |
| 501 | `test` | exact command search sends only a digest to PostgreSQL and preserves Unicode matching |
| 508 | `test` | existing uppercase physical hashes resolve to one physical device without schema changes |
| 515 | `test` | unchanged connection observations advance freshness without inventing another transition |
| 524 | `test` | a verified Wi-Fi endpoint rebound to another physical phone disconnects the old transport without merging devices |

### tests/history-ui.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 15 | `test` | operational Wi-Fi endpoint registry is labelled separately from PostgreSQL connection history |
| 63 | `test` | history SSR performs no request and adds no execution controls |
| 72 | `test` | 503 is explicit, clears rows, keeps safe diagnostics and never falls back or retries |
| 83 | `test` | refresh aborts old reads, ignores late responses and unmount aborts the latest read |
| 97 | `test` | API error bodies cannot expose credentials in list or detail errors |
| 120 | `test` | execution list shows source_status UNKNOWN_EFFECT beside UNVERIFIED without opening detail |
| 132 | `test` | filters apply on submit, pagination resets, tabs use their contract fields |
| 154 | `test` | detail retains UNVERIFIED and audit source UNKNOWN_EFFECT; changing selection ignores stale detail |
| 174 | `test` | transport failures and non-PostgreSQL replies show errors without private values or empty success |

### tests/history-worker-postgres.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 16 | `test` | OFFLINE Worker new task → projector → PostgreSQL fixture → Dashboard API persists once across retry and restart with zero native effect |

### tests/history-worker.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 126 | `test` | rejected history preflight cannot change empty worker tasks, owners, shutdown or durable checkpoint |
| 143 | `test` | raw history repository failure remains generic and cannot block worker polling or checkpoint shutdown |
| 155 | `test` | synthetic persisted tasks restore without dispatch and remain durable through shutdown and restart |
| 194 | `test` | typed history commit uncertainty latches the sink and never automatically retries a write |
| 210 | `test` | raw Error cannot claim the typed commit-unknown verdict |

### tests/launcher-localized-labels.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 24 | `test` | OFFLINE a distinct activity label cannot inherit unrelated package translations |
| 29 | `test` | OFFLINE locale aliases do not resolve an ambiguous installed package |
| 35 | `test` | OFFLINE extractor revision invalidates old single-label cache without deleting it |

### tests/legacy-retirement-postgres.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 14 | `test` | OFFLINE proposed migration failure rolls back DDL/marker and keeps original baseline |
| 15 | `test` | OFFLINE migration preserves original lifecycle function/ten tables; normal repository remains compatible |
| 16 | `test` | OFFLINE retirement keeps original status/IDs/reason, UNVERIFIED audit and active quarantine |
| 17 | `test` | OFFLINE one scoped atomic admission creates one HELD successor without replacing original |
| 18 | `test` | OFFLINE duplicate retirement/clearance, wrong request/source and wrong physical audit are rejected |
| 19 | `test` | OFFLINE real UNKNOWN cannot be relabeled as a historical gap through the repository contract |
| 20 | `test` | OFFLINE expired clearance prevents retirement; later expiry prevents fresh admission |
| 21 | `test` | OFFLINE concurrent revision checks admit one successor (PGlite serialized fixture, not real MVCC timing) |
| 22 | `test` | OFFLINE successor insert/audit failure rolls back clearance/state atomically |
| 23 | `test` | OFFLINE interrupted transaction rolls back retirement and leaves no audit/clearance |
| 24 | `test` | OFFLINE reconnect/new repository reads consumed clearance; no blind retry after a lost response |

### tests/media-playback-postcondition.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 30 | `test` | progress proof expires when the next distinct sample stops advancing |
| 46 | `test` | reusing a verified snapshot cannot reuse its proof, even if the session advances |
| 57 | `test` | paused or unavailable samples remove earlier proof from a reused observation |
| 75 | `test` | playback samples cannot cross ordinal, result identity, or origin bindings |
| 88 | `test` | matching destination text cannot override contradictory playback evidence |
| 125 | `test` | requirePlayback preserves an explicit accounting veto without querying media |
| 132 | `test` | accounting approval still requires bound advancing playback and preserves ordinal two |
| 142 | `test` | title-only or frozen playback leaves the sent click unverified without replay |
| 154 | `test` | E2-shaped missing title/progress evidence keeps V1 BLOCKED after one uncertain click |

### tests/media-playback-verifier.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 14 | `test` | parses only a unique active playing package session, including titles with commas |
| 20 | `test` | requires two distinct post-click snapshots and advancing playback, preserving evidence |
| 34 | `test` | empty watch metadata identifies a player destination but does not prove the selected title |
| 44 | `test` | constant PlaybackState baseline uses Android elapsed realtime with explicit clock evidence |
| 57 | `test` | clock fallback rejects invalid timestamps, frozen clocks, paused or wrong media |
| 65 | `test` | wrong title, package, stale snapshot, inline preview, paused and unavailable metadata fail closed |
| 80 | `test` | executor verifies fallback after click and refreshes playback proof for the agent next observation |
| 101 | `test` | an explicit accounting verification rejection cannot be overridden by media fallback |

### tests/milestone25-resolution.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 29 | `test` | resolver accepts a visible uncovered semantic native target |
| 33 | `test` | resolver delegates a measured label to its clickable ancestor, not the owner center |
| 38 | `test` | resolver rejects hidden disabled offscreen and ancestor-clipped targets |
| 45 | `test` | resolver refuses covering controls and ambiguous duplicate activation labels |
| 52 | `test` | resolver does not guess activation for an unlabeled child or product card |
| 58 | `test` | fresh interaction validation rejects changed content, geometry, app and stale element references |
| 70 | `test` | explicit title duration channel identity ignores volatile views but not a different channel |
| 76 | `test` | merged watch metadata recognizes a video page without inventing a modern_title node |
| 85 | `test` | independent policy allows proven search navigation without changing the AI flag |
| 94 | `test` | HTML resource IDs in native Chrome hierarchy are located by observed XPath, not Android ID completion |
| 99 | `test` | navigation policy never treats executable URL schemes as a safe search |
| 106 | `test` | false-negative sensitive flag never bypasses policy; unknown and non-search input require control |
| 115 | `test` | password and unknown-password fields are rejected before clear or typing |
| 154 | `test` | Web Context reads real DOM and restores native on the same Session |
| 160 | `test` | Chrome DOM must match the observed native tab address rather than just its app package |
| 166 | `test` | native-only and ambiguous contexts never claim DOM or select an arbitrary Web Context |
| 173 | `test` | Chromedriver incompatibility is diagnosed and native context is restored |
| 180 | `test` | session errors propagate and a failed context restore stops all fallback |
| 187 | `test` | context timeout returns native fallback only after successful restore |
| 192 | `test` | Web Context safely scrolls, clicks and verifies a heading-link destination |
| 198 | `test` | covered DOM result is rejected before click |
| 209 | `test` | context operations serialize and release their gate after failure |
| 215 | `test` | nested context verification is reentrant while independent native operations remain serialized |
| 226 | `test` | late callbacks cannot reuse a finished context-operation ownership token |
| 240 | `test` | Appium classifies incompatible Chromedriver without exposing server messages |
| 246 | `test` | an invalid custom Chromedriver path is rejected before Session creation |
| 258 | `test` | a loaded error page at the expected URL is never a successful destination |

### tests/multi-application.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 43 | `test` | camera intent resolves different vendor packages without launching or installing |
| 51 | `test` | app names use exact package tokens; missing and ambiguous names never use partial guesses |
| 58 | `test` | missing launcher, chooser, injection and cancellation reject before any actions |
| 66 | `test` | generic planner preserves app, native outcome and process-owned per-device evidence |
| 73 | `test` | discovered app opening stays device-bound and cannot authorize other apps or later mutations |
| 83 | `test` | planner does not drop unsupported capture, send and delete outcomes or invent the app |
| 91 | `test` | native candidates require observed unique read navigation; sensitive descendants stay blocked |
| 101 | `test` | duplicates, stale evidence, foreign phone/package and WebView cannot authorize a native click |
| 109 | `test` | native page completion requires matching destination heading, not a visible tab or arbitrary change |
| 117 | `test` | generic find only checks visibility and offers grounded scrolling when the target is absent |
| 124 | `test` | reasoning can choose supplied native IDs but cannot invent selectors or claim completion |
| 132 | `test` | one exact native read control does not need a model call but still returns revalidatable grounding |
| 138 | `test` | simulated full native loop verifies app and page then closes the original execution |
| 146 | `test` | generic recovery leaves absent targets to grounded candidates instead of opaque legacy exploration |
| 152 | `test` | heading ancestry proves native page but a clickable container or tab title cannot |
| 159 | `test` | foreground package behind keyguard or absent native content does not prove a ready app |

### tests/multi-candidates.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 23 | `test` | information goal preserves the requested outcome and does not accept a search row as capacity evidence |
| 37 | `test` | real-shaped UI yields distinct search and scroll choices but unrelated clickable labels are excluded |
| 42 | `test` | candidate selection binds goal-related navigation among multiple choices and raw or stale choices fail |
| 52 | `test` | similar labels can differ in meaning; duplicate identical labels cannot authorize random activation |
| 57 | `test` | observed attribute conjunction distinguishes a result title from an identically named breadcrumb, not identical rows |
| 67 | `test` | policy recomputes control semantics and blocks toggles, forged verification and stale preconditions |
| 80 | `test` | model mock chooses a manifest ID and failed candidates are not proposed again |
| 94 | `test` | search and scroll require different verified transitions; unrelated changes and foreign app fail |
| 107 | `test` | read-only destination family is goal-limited, not authorization for arbitrary app switching |
| 111 | `test` | an unverified grounded action cannot complete a read location goal |

### tests/multi-device-runtime.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 54 | `test` | SIMULATION: an authorized Wi-Fi device can start and complete an Agent task |
| 64 | `test` | SIMULATION: two independent Agents dispatch concurrently; A recovery does not stop B |
| 80 | `test` | SIMULATION: same batch goal produces separate executions; cancelling A does not cancel B |
| 91 | `test` | SIMULATION: batch cancel, same-device exclusion, duplicate serial and request idempotency |
| 101 | `test` | SIMULATION: device error and reconnect never restart an unverified action or affect B |
| 110 | `test` | SIMULATION: USB and Wi-Fi aliases are one scheduled physical device, not two independent Agents |
| 124 | `test` | SIMULATION: loss of Wi-Fi aborts only its execution; reconnect does not resume or switch to USB |
| 140 | `test` | SIMULATION: discovered disconnect aborts only its active runtime and restores no execution on reconnect |
| 149 | `test` | SIMULATION: detached viewers and restored journals do not own or auto-resume tasks |
| 159 | `test` | SIMULATION: reasoning fair queue is serial, bounded and recovers from request failure |
| 172 | `test` | SIMULATION: queued cancel/timeout remove only their job; running lease is not released before I/O settles |
| 182 | `test` | SIMULATION: parallel Sessions bind unique ports/UDID; closing A leaves B intact |
| 203 | `test` | SIMULATION: Dashboard retains multi-selection, renders independent progress and keeps per-device cancel controls |
| 246 | `test` | SIMULATION: Human Assistance is bound to device/execution/token; confirming A never resumes B |
| 261 | `test` | SIMULATION HTTP integration: authenticated worker survives detached viewers; journal restart blocks interrupted work |
| 290 | `test` | Origin validation uses real loopback authority and rejects foreign origin, port, protocol and rebinding |
| 297 | `test` | SIMULATION: separate Ollama clients share one queue without mixing prompts or budgets |
| 314 | `test` | SIMULATION: cross-device hierarchy is rejected before dispatch or completion |
| 325 | `test` | SIMULATION HTTP: polling excludes image bytes; evidence is fetched only for the matching waiting device |
| 345 | `test` | SIMULATION: uncertain Session creation retains its port lease; known refusal releases only its own lease |
| 356 | `test` | SIMULATION: opening the same Session concurrently cannot create a second driver |
| 366 | `test` | SIMULATION: an Agent waiting for reasoning does not lock another device Android executor |

### tests/ollama-timeout.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 8 | `test` | slow CPU model startup can use the configured timeout beyond three minutes |
| 12 | `test` | timeouts retain finite bounds and recover from invalid configuration |

### tests/owner-approval-ui.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 17 | `test` | OFFLINE owner continuation requires consent before one combined authenticate-and-open click |
| 21 | `test` | OFFLINE cancelled Windows Hello never posts continuation authorization |
| 24 | `test` | OFFLINE an unknown OPEN reply disables further submits and does not repeat authentication or authorization |
| 29 | `test` | OFFLINE unsupported embedded browser explains why consent alone cannot enable the Passkey button |

### tests/owner-authorized-test-mode.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 29 | `test` | owner authorization is explicit, process-issued, physical/execution/device bound, expiring and revocable |
| 46 | `test` | owner mode removes effect confirmation only; normal V2 still requires it and wrong outcome never completes |
| 63 | `test` | revocation between fresh observation and dispatch prevents writes, including already-consumed grants |
| 75 | `test` | destructive goals and observed destructive controls are denied, never expanded by owner consent |
| 91 | `test` | unfamiliar generic menu commands need navigation evidence even with owner authorization |
| 100 | `test` | expected owner physical identity is checked before Appium creation even if transport serial is reused |
| 109 | `test` | runtime validates selected physical identity and V2 opt-in; restart never restores authority |
| 126 | `test` | disabling mode cancels an active owner execution but leaves another device waiting for technical assistance |
| 144 | `test` | worker HTTP checks identity/origin, persists audit, and restarts with owner mode OFF |
| 169 | `test` | Dashboard owner-mode control exposes explicit on/off and device scope without changing V1 default |

### tests/owner-passkey.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 27 | `test` | OFFLINE real WebAuthn verifier accepts a valid software-authenticator registration; bootstrap is consumed once |
| 32 | `test` | OFFLINE protected first enrollment refuses missing/wrong/expired bootstrap and requires UV |
| 36 | `test` | OFFLINE registration verifies RP challenge/origin and does not echo assertion data |
| 39 | `test` | OFFLINE signed owner approval binds purpose/session/revision/physical/source and is single-use |
| 45 | `test` | OFFLINE owner authentication refuses foreign credential, invalid signature, missing UV and wrong origin |
| 49 | `test` | OFFLINE expired approval, process restart and failed durable counter/audit write cannot authorize mutations |
| 53 | `test` | OFFLINE origin/host guards reject cross-origin and same-origin assertions cannot claim owner without a passkey |
| 61 | `test` | OFFLINE continuation review lasts ten minutes while ceremony and approval stay bounded to sixty seconds |

### tests/qa-remediation-regression.test.ts

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 26 | `test` | 1. Coordinate boundary mapping: 1.0 maps to width-1 / height-1 and rejects invalid inputs |
| 43 | `test` | 2. object-contain rendered image coordinates ignore clicks in black bars |
| 54 | `test` | 3. Control action schema rejects null, invalid key, bad duration, control chars; safely splits CR/LF |
| 73 | `test` | 4. Rust fallback distinguishes ECONNREFUSED (unreachable) from post-send Timeout (no duplicate tap) |
| 101 | `test` | 5. Multi-LLM BYOK: encrypted storage, plaintext migration, pinned URLs, saved key reuse, provider switch, reset & 6 adapters |
| 185 | `test` | 6. Live Rust Core smoke: health, PNA, Origin 403, missing/wrong token 401 (with & without Origin), /batch-shell 404, wake missing 409, bad serial/IP/pair 400 |
| 297 | `test` | 7. Live Mock WDA Simulator smoke: real PNG header decode, strict 400/404 validation |

### tests/quick-command-templates.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 10 | `test` | quick commands create valid deterministic plans for supported Vietnamese phrases |
| 29 | `test` | quick commands never guess a partial or multi-step request |

### tests/read-state-execution.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 120 | `test` | OFFLINE two READ_STATE goals share the original Appium Session and verify every source clause |
| 142 | `test` | OFFLINE cancellation between independent reads produces no evidence and closes the same Session |
| 158 | `test` | OFFLINE changed physical identity after the read pair cannot produce evidence |
| 163 | `test` | OFFLINE absent package still blocks non-read intents before effects |

### tests/read-state-semantics.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 45 | `test` | OFFLINE typed read contract retains independent readback and session grants |
| 61 | `test` | OFFLINE mixed reads preserve exact full-source coverage and dependencies |
| 71 | `test` | OFFLINE mixed app/read/capture retains effects without assigning the read an app |
| 80 | `test` | OFFLINE reads cannot convert explicit writes into read-only coverage |
| 89 | `test` | OFFLINE quoted read language remains search data |
| 95 | `test` | OFFLINE forged state, source span, slot, device and execution bindings are rejected |
| 133 | `test` | OFFLINE app/read preparation still validates the separate app binding |
| 142 | `test` | OFFLINE an unresolved mixed clause blocks preparation without dropping the read |
| 158 | `test` | OFFLINE V1 coverage and temporal clarification boundaries remain intact |

### tests/read-state-session-binding.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 19 | `test` | OFFLINE Android READ_STATE adapter performs no handler resolution or ADB discovery |
| 79 | `test` | OFFLINE unknown device readiness blocks READ_STATE before Session creation |
| 85 | `test` | OFFLINE a revoked owner device grant cannot reach READ_STATE dispatch |
| 94 | `test` | OFFLINE app-free READ_STATE rejects fabricated evidence and still closes its Session |
| 102 | `test` | OFFLINE unresolved mixed READ_STATE never invokes a model or opens a Session |

### tests/remote-access.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 11 | `test` | accounts can reconnect to devices and video signaling requires consent from the paired phone |
| 84 | `test` | Next route issues HttpOnly cookies, rejects cross-origin requests and restores the account |

### tests/safe-refactoring-planning.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 39 | `test` | OFFLINE wrapper is lazy, reuses one source reference and forwards the exact promise/error |
| 49 | `test` | OFFLINE source binding preserves opt-in, authentic source and sensitive withholding without a network call |

### tests/safe-refactoring-ui.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 9 | `test` | OFFLINE characterization: initial Dashboard markup after unified single-path UI is stable |
| 21 | `test` | OFFLINE characterization: legacy queue has no entry-point or dynamic references outside its own two-file island |

### tests/state-aware-navigation.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 95 | `test` | SIMULATED: media, fullscreen, focused search, Chrome page, Settings submenu and unknown are evidence classified |
| 105 | `test` | `SIMULATED: ${initial} reaches search without reset or unnecessary navigation` |
| 120 | `test` | SIMULATED: already focused input skips navigation and a Chrome page keeps its address bar |
| 129 | `test` | SIMULATED: Settings uses the observed Up control and preserves the parent target |
| 138 | `test` | SIMULATED: three different starting screens navigate independently with no cross-device state |
| 147 | `test` | SIMULATED: unchanged BACK never repeats or completes; unknown UI requests assistance |
| 153 | `test` | SIMULATED: stale, cross-device, wrong-app, foreign and sensitive route evidence is rejected |
| 166 | `test` | SIMULATED: navigation cancellation, disconnect and changed device isolate other executions and close once |
| 179 | `test` | SIMULATED: UI changed while choosing a route discards the decision instead of using a stale element |
| 188 | `test` | SIMULATED: navigation deadline and shared step budget are not reset |
| 195 | `test` | SIMULATED: multiple valid routes use one constrained reasoning call with execution identity |
| 202 | `test` | SIMULATED: a UI change during reasoning never activates the old candidate |
| 210 | `test` | SIMULATED: generic accessible applications use observed Up, not a vendor-specific action sequence |
| 223 | `test` | SIMULATED: Dashboard renders screen, required capability and actual verification without chain of thought |
| 235 | `test` | SIMULATED: executor submits an existing exact search query without relying on a previous INPUT_TEXT |
| 248 | `test` | SIMULATED: an unverified navigation dispatch cannot resume the parent goal |
| 255 | `test` | SIMULATED: filled unfocused forms and loading pages cannot authorize an Up gesture |
| 268 | `test` | SIMULATED: ticking video content does not invalidate a stable route, but changed route evidence does |
| 284 | `test` | SIMULATED: continuously changing playback counters still allow a verified navigation step |

### tests/state-observer.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 36 | `test` | snapshot schema validates structured UI without inventing missing booleans |
| 42 | `test` | YouTube search results can render ads and a channel before any ordinary video |
| 54 | `test` | condition already present returns on first probe |
| 59 | `test` | condition appearing late succeeds at the first matching observation |
| 64 | `test` | absent target times out and never becomes success |
| 67 | `test` | unrecognized UI returns UNKNOWN at deadline |
| 70 | `test` | `${code} stops polling immediately` |
| 75 | `test` | cancellation ends polling and prevents later condition evaluation |
| 81 | `test` | Appium errors distinguish invalid session and socket hang up without exposing stack traces |
| 89 | `test` | session is reused and cleanup executes DELETE once |
| 106 | `test` | device lock prevents overlapping contexts and releases after cleanup |
| 113 | `test` | generic UI understanding recognizes an address field from Chrome-like attributes, not YouTube IDs |
| 119 | `test` | Settings text resolves to its clickable parent and cannot toggle a control by ambiguity |
| 126 | `test` | duplicate IDs require disambiguation; accessibility label wins for a validated node |
| 132 | `test` | semantic registry matches cannot silently choose one of duplicate search buttons |
| 137 | `test` | stale or invented snapshot element selection cannot resolve |
| 143 | `test` | disabled, offscreen and clipped video elements cannot be clicked |
| 149 | `test` | loading container alone never proves YouTube search results |
| 154 | `test` | sensitive plan is refused before any execution |
| 157 | `test` | XPath literal handles both quote types as data |
| 160 | `test` | parser retains hierarchy and only attributes actually provided |
| 164 | `test` | Appium class-name XML tags are parsed as actual elements, like ADB node tags |
| 168 | `test` | browser results use URL-bearing WebView cards and exclude ambiguous sponsored groups |
| 176 | `test` | browser search and page-open postconditions need URL and real content evidence |
| 187 | `test` | known connection refusal during session creation does not leave an uncertain session |
| 194 | `test` | socket hang up during DELETE retains the session for explicit cleanup retry |
| 209 | `test` | invalid session response during DELETE proves the session is already closed |
| 218 | `test` | CLICK without a trusted postcondition is dispatched, never VERIFIED |
| 229 | `test` | video_list uses a configurable exploration budget, other waits retain their deadline |
| 249 | `test` | CLICK precondition failure never dispatches an action |
| 259 | `test` | observed sensitive control is refused even when the supplied target is innocuous |
| 271 | `test` | INPUT_TEXT must verify committed text after dispatch |

### tests/teach-admin-admission.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 37 | `test` | OFFLINE signed certificate and database receipt reject tamper, foreign issuer, expired approval and stale readback |
| 47 | `test` | OFFLINE ADMIN_STAGE persists UNVERIFIED marker and original journal provenance while holding the existing reservation |
| 54 | `test` | OFFLINE exact signed stage/commit/fresh admission hands off one reservation and duplicate OPEN creates only one native Session |
| 62 | `test` | OFFLINE legacy stage denies wrong physical identity, wrong source, wrong original journal and expired/foreign authentication |
| 67 | `test` | OFFLINE UNKNOWN native effect and unavailable Appium inventory deny staging, never release original ownership or claim proof |
| 71 | `test` | OFFLINE simultaneous stage and replayed commit cannot create a second fence or authorize fresh without separate purpose |
| 77 | `test` | OFFLINE lost Worker response/restart preserves marker but cannot recreate its private reservation or replay OPEN |
| 81 | `test` | OFFLINE disk failure, audit corruption and stale database readback fail closed before native creation |
| 87 | `test` | OFFLINE pre-existing effects, invented client auth fields, duplicate fresh authorization and clearance scope are rejected |

### tests/teach-admin-http.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 11 | `test` | OFFLINE real Worker HTTP authenticates admin schema, source, public-response redaction and old-client denial without native OPEN |

### tests/teach-admin-service.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 47 | `test` | OFFLINE real WebAuthn approval -> existing service -> PGlite retirement -> signed Worker readback, original stays UNVERIFIED |
| 55 | `test` | OFFLINE approval reference/checkbox/foreign client cannot substitute for genuine Owner authentication |
| 61 | `test` | OFFLINE UNKNOWN native safety inspection prevents DB retirement and fresh OPEN even with valid Passkey approval |
| 65 | `test` | OFFLINE lost DB commit response is never replayed; readback exposes ADMIN state without inventing Worker commit proof |
| 69 | `test` | OFFLINE DB readback mismatch cannot be signed as clearance or authorize native dispatch |

### tests/teach-cleanup-ui.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 25 | `test` | OFFLINE auto-closed native session exposes explicit cleanup reconciliation without replay or new grants |
| 29 | `test` | OFFLINE backend cleanup refusal remains held and never retries or reports RELEASED |

### tests/teach-clearance-reauthorization.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 78 | `test` | OFFLINE expired unused clearance: real UV signature -> atomic reauthorization -> one fake native OPEN; old history preserved |
| 92 | `test` | OFFLINE unused unexpired clearance can be explicitly superseded; duplicate/concurrent request shares one operation |
| 100 | `test` | OFFLINE two distinct approvals racing for the same original revision yield only one successor |
| 106 | `test` | OFFLINE no fresh UV, wrong purpose, expired approval and audit failure never stage or mutate |
| 121 | `test` | OFFLINE physical mismatch/disconnect and pending runtime effect cannot be called clear |
| 133 | `test` | OFFLINE shutdown cannot release an inspection fence while reauthorization is in flight |
| 144 | `test` | OFFLINE restart at RETIRED needs a newly acquired real reservation; a stale external lock stays blocked |
| 160 | `test` | OFFLINE SQL successor conflict rolls back audit/clearance/revision and preserves original quarantine |
| 173 | `test` | OFFLINE HTTP strict binding/origin/confirmation and missing v3 migration fail before native stage |
| 181 | `test` | OFFLINE corrupt/consumed/source-rebound prior markers cannot be used to acquire a fresh lease |
| 191 | `test` | OFFLINE v3 installation keeps ten tables, v2 bytes and original lifecycle guard; SQL install failure rolls back |

### tests/teach-companion-transport.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 8 | `test` | OFFLINE native transport decodes split multipart frames with original dimensions and capture time |
| 12 | `test` | OFFLINE native transport rejects unbounded frame headers before accepting image data |
| 15 | `test` | OFFLINE native observer events cannot claim physical origin, verified receipt or arbitrary raw fields |
| 19 | `test` | OFFLINE native transport refuses a revoked pairing token |

### tests/teach-continuation.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 89 | `test` | OFFLINE continuation: signed UV approval, released predecessor, atomic new child, immutable parent, one native OPEN |
| 96 | `test` | OFFLINE continuation native absence refusal creates no successor or ledger |
| 99 | `test` | OFFLINE continuation duplicate approvals race: one persisted stage and one child |
| 104 | `test` | OFFLINE continuation unknown DB commit never repeats mutation or native OPEN |
| 109 | `test` | OFFLINE continuation DB rollback preserves historical parent and no ledger; audit cannot update/delete |
| 117 | `test` | OFFLINE continuation lost Worker stage survives restart as blocked, never retries OPEN |
| 121 | `test` | OFFLINE continuation requires fresh UV, strict origin and installed v4 before native stage |
| 126 | `test` | OFFLINE continuation rejects wrong predecessor and stale approval |
| 132 | `test` | OFFLINE continuation supports a second proven-cleanup generation without changing original audit |
| 137 | `test` | OFFLINE unused v4 rollback restores v3 guard and preserves parent/previous sessions |
| 143 | `test` | OFFLINE unavailable Appium/current native state is detected before asking the owner for a Passkey review |
| 147 | `test` | OFFLINE admission diagnostics disclose no capability and never retry a failed native stage |

### tests/teach-dashboard-api.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 50 | `test` | G1 real App Router offline flow: declared search -> review -> single DRAFT -> library/readback |
| 88 | `test` | G1 mutation origin/CSRF guards run before creating sessions |
| 96 | `test` | G1 fixture mode/consent is explicit and a client cannot register a physical device |
| 105 | `test` | G1 actions require RECORDING and current revision; stale append never increments the timeline |
| 112 | `test` | G1 unsupported/destructive/secret inputs are rejected without echo or partial declarations |
| 125 | `test` | G1 ambiguous declarations cannot be saved or silently upgraded to observed |
| 136 | `test` | G1 save requires confirmation, rejects altered binding and leaves only one DRAFT |
| 145 | `test` | G1 domain mapping never exposes vendor SQL/messages or creates remote consent |
| 152 | `test` | G1 library uses same in-memory repository across requests and a new store starts empty |

### tests/teach-dashboard-ui.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 61 | `test` | G1 real panel handlers and real routes: four declared steps -> review -> one saved DRAFT -> refresh/readback |
| 97 | `test` | G1 ambiguous review offers a new declaration session and never enables save |
| 112 | `test` | G1 mode switch unmounts control component and disables switching during control work |
| 123 | `test` | G1 initial offline panel displays no observed/verified claims and no network on SSR |
| 134 | `test` | G1 control markup is byte-identical after removing only the approved mode chooser |

### tests/teach-draft-postgres.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 66 | `test` | G2.1 PostgreSQL repository on PGlite: confirmed DRAFT, all metadata and schemas in one transaction |
| 90 | `test` | G2.1 Library/readback survives a new repository and application service instance |
| 126 | `test` | G2.1 concurrent/sequential Save uses one operation, altered binding never inserts another DRAFT |
| 136 | `test` | G2.1 revision conflict preserves the current persisted metadata |
| 144 | `test` | G2.1 connection failure is sanitized and does not fallback to memory |
| 155 | `test` | G2.1 lost COMMIT acknowledgement is UNKNOWN, never retried, and can be checked in a fresh Library |
| 168 | `test` | G2.1 actual pg transaction adapter marks lost COMMIT as uncertain and discards the connection |
| 176 | `test` | G2.1 schema-qualified reads and writes work under public search_path; application never writes hash/evidence |
| 188 | `test` | G2.1 declarations never create devices, sessions, runtime receipts, snapshots, executions or tests |
| 195 | `test` | G2.1 client authority flags/storage selection are rejected before PostgreSQL I/O |
| 204 | `test` | G2.1 existing explicit G1 memory mode remains usable without a PostgreSQL repository |

### tests/teach-draft-ui.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 77 | `test` | G2.1 UI uses backend PGlite label, Save and Library through the PostgreSQL repository |

### tests/teach-durable-lifecycle.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 14 | `test` | OFFLINE durable binding/revision/hash survives JSON without authority or query fields |
| 19 | `test` | OFFLINE lifecycle rejects corruption, unknown versions, wrong binding, forbidden extras and false cleanup |
| 25 | `test` | OFFLINE crash after intent or binding is not cleanup proof; UNKNOWN stays sticky after close |
| 47 | `test` | OFFLINE native Session ID is checkpointed before initialization, DELETE ACK plus independent absence before resources release |
| 52 | `test` | OFFLINE disk error before CREATE prevents native RPC; failure after binding never fabricates cleanup |
| 57 | `test` | OFFLINE lost native CREATE response retains uncertainty with no invented ID and no retry |
| 61 | `test` | OFFLINE DELETE failure keeps cleanup unproven and never releases resources |
| 65 | `test` | OFFLINE absence verifier refuses network errors, generic 404 and a still-live exact Session |

### tests/teach-durable-recovery.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 49 | `test` | OFFLINE journal persists native binding before OPEN response; duplicate OPEN shares admission and never journals capability |
| 57 | `test` | OFFLINE lost HTTP admission response + Worker restart recovers by new owner proof without old capability or native OPEN replay |
| 64 | `test` | OFFLINE restart snapshot during CREATE intent never guesses native Session or resumes admission |
| 72 | `test` | OFFLINE HTTP timeout/disconnect after Session creation preserves binding; recovery never retransmits OPEN |
| 82 | `test` | OFFLINE disk error before native CREATE prevents effects and cannot become cleanup proof |
| 88 | `test` | OFFLINE cleanup failure and UNKNOWN pending effect both block recovery without retry |
| 97 | `test` | OFFLINE recovery rejects foreign/expired owner, wrong physical device, revision conflict and missing independent proof |
| 108 | `test` | OFFLINE corrupt checkpoint preserves bytes and refuses startup, legacy missing attestation never becomes proof |
| 115 | `test` | OFFLINE restore retains lifecycle evidence beyond legacy history window and rejects exact-task binding corruption |
| 130 | `test` | OFFLINE lost OPEN response persists retained DB ownership; authenticated exact recovery releases once and records audit after readback |
| 141 | `test` | OFFLINE lost DB COMMIT response never repeats release; fresh service reads already released state |
| 149 | `test` | OFFLINE DB revision change blocks release and simulated evidence cannot authorize PostgreSQL mode |
| 158 | `test` | OFFLINE cleanup proof reconciles Stop DB transition committed before release, without rewriting REVIEWING as success |

### tests/teach-live-integration.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 87 | `test` | G3 actual authenticated Worker + PGlite: record search, Compile no INSERT, confirmed existing Save API and fresh repository readback |
| 110 | `test` | G3 no device, unauthorized and locked admission have no dispatch or invented receipt |
| 114 | `test` | G3 same physical device cannot be taken by a second tab or legacy cancellation |
| 119 | `test` | G3 recorder request ownership, cross-origin and client-forged receipts are rejected before Worker effects |
| 125 | `test` | G3 same OPEN key is idempotent and a different owner cannot replay it |
| 129 | `test` | G3 duplicate STEP before/after persistence yields one grant and one action row |
| 136 | `test` | G3 consent revocation before STEP blocks dispatch; cleanup still releases proven ownership |
| 141 | `test` | G3 missing consent and missing branch binding reject before device ownership or DB session creation |
| 145 | `test` | G3 DB failure after native ACK retains truthful receipt, pauses, prevents dispatch replay and Compile |
| 151 | `test` | G3 UNKNOWN native effect cannot resume, exclude, replay or Compile |
| 156 | `test` | G3 mismatched Worker receipt interrupts orchestration without writing forged snapshots/actions |
| 160 | `test` | G3 Next memory loss does not replay actions; explicit owner cleanup reconciles the original Worker Session |
| 166 | `test` | G3 cancel during in-flight action waits for receipt persistence before ownership release |
| 172 | `test` | G3 pause blocks native dispatch; parameterization needs owner review before compilation |
| 179 | `test` | G3 Worker /teach requires existing bearer auth, rejects foreign Origin and unknown operations |
| 185 | `test` | G3 lost OPEN response retains physical DB ownership, never repeats admission, explicit original Worker cleanup is required |
| 201 | `test` | G3 physical annotation persists honest provenance and never dispatches or becomes a verified receipt |

### tests/teach-live-runtime.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 42 | `test` | G3 coordinate mapping respects letterboxing, offsets, scaling and rotated dimensions |
| 50 | `test` | G3 overlapping controls and letterbox gestures never choose an arbitrary target |
| 56 | `test` | G3 window privacy requires a bound focused window and complete explicit flags |
| 65 | `test` | G3 closed command schema rejects grants, arbitrary keys, coordinates and foreign authority |
| 70 | `test` | G3 observed foreground is NOT_SENT with independent verification, never a fabricated ACK |
| 74 | `test` | G3 one click repeated concurrently returns the same receipt and consumes the grant once |
| 81 | `test` | G3 search step preserves the actual user value and denies value replacement before dispatch |
| 84 | `test` | G3 four semantic search actions are verified through issued grants without any model call |
| 94 | `test` | G3 sensitive native fields are absent from frame labels, receipt snapshots and errors |
| 98 | `test` | G3 rotation between frame and action is NOT_SENT; no raw coordinate fallback |
| 101 | `test` | G3 wrong owner, unknown frame, paused state and key reuse cannot dispatch |
| 105 | `test` | G3 unknown dispatch remains UNKNOWN/INTERRUPTED and never automatically repeats |
| 108 | `test` | G3 uncertain Session cleanup retains reservation; repeated Stop does not release it |
| 111 | `test` | G3 locked device cannot supply a clickable frame or invoke an input primitive |
| 114 | `test` | G3 safe frame pipeline emits a transient JPEG bound to unchanged native geometry |
| 120 | `test` | G3 privacy change during capture suppresses the frame instead of exposing the captured bitmap |
| 125 | `test` | G3 wrong screenshot dimensions and unavailable image transport never issue a clickable frame |
| 129 | `test` | G3 stale frame and unresolved candidate have zero effect, with no coordinate fallback |
| 136 | `test` | G3 OPEN from another app delegates to the existing action executor and verifies foreground independently |
| 142 | `test` | G3 heartbeat expiry records its exact reason without raising or disabling the lease timeout |
| 146 | `test` | G3 repeated close retains the first operator reason and closes the native session once |

### tests/teach-live-stream.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 14 | `test` | OFFLINE stream sends bounded SSE frames, reports termination, and releases the stream lease |
| 22 | `test` | OFFLINE duplicate stream claim is rejected before response streaming |
| 27 | `test` | OFFLINE foreign origin is rejected before a stream lease is claimed |
| 32 | `test` | OFFLINE stream route is read-only and rejects POST |

### tests/teach-live-ui.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 48 | `test` | G3 initial unified SSR preserves the original control Dashboard byte-for-byte below the new tabs |
| 55 | `test` | G3 mode integration keeps the original declaration panel and locks mode changes during recording |
| 63 | `test` | G3 live UI uses an explicit screen stream and does not claim physical-touch capture |
| 69 | `test` | G3 one Start/step click, even double-invoked before render, sends exactly one app fetch |
| 74 | `test` | G3 INPUT_TEXT uses the query bound at Start and does not accept a freeform replacement |
| 81 | `test` | G3 review confirmation gates the reused Save endpoint, UNKNOWN response never retries |
| 89 | `test` | G3 refresh restores original ownership via GET; Next memory loss never auto-replays OPEN or STEP |
| 93 | `test` | G3 restored owner tab uses the backend-bound query rather than the form default |
| 96 | `test` | G3 manual physical clarification records annotation without redispatching the user action |

### tests/teach-orphan-disposition.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 22 | `test` | OFFLINE legacy unattested pending effects remain blocked even with explicit risk acceptance |
| 26 | `test` | OFFLINE exact original recording/execution/request/revision/physical binding required |
| 31 | `test` | OFFLINE foreign, expired, revoked, wrong-purpose and unauthenticated owners cannot produce review readiness |
| 34 | `test` | OFFLINE explicit risk acceptance is bound to the authentication event and expires |
| 37 | `test` | OFFLINE preflight must cover every source once, fresh, clear and on the same physical identity |
| 42 | `test` | OFFLINE deterministic review is immutable, unverified and quarantined, never an execution grant |
| 47 | `test` | OFFLINE invalid/secret-bearing client extras are rejected without echoing values in errors |
| 75 | `test` | OFFLINE proposed SQL keeps original guard body, existing tables and normal G3 repository lifecycle |
| 82 | `test` | OFFLINE administrative state persists audit atomically, never RELEASED or PROVEN |
| 88 | `test` | OFFLINE duplicate approval returns same record; same key different binding is rejected |
| 92 | `test` | OFFLINE competing revisions serialize to one administrative transition; not evidence of real PostgreSQL MVCC timing |
| 97 | `test` | OFFLINE wrong physical identity, UNKNOWN effect and audit-write failure leave ownership/revision unchanged |
| 102 | `test` | OFFLINE interrupted transaction rolls back both disposition and audit; no automatic retry |
| 107 | `test` | OFFLINE lost commit response/new repository reads durable decision without reapplying a mutation |
| 111 | `test` | OFFLINE administrative quarantine blocks new DB sessions before old clients could dispatch native OPEN |
| 116 | `test` | OFFLINE rollback is append-only requarantine; cannot erase audit or downgrade to verified cleanup |
| 122 | `test` | OFFLINE Worker restart with legacy journal never fabricates attestation or sends native OPEN |
| 130 | `test` | OFFLINE readiness module/proposed SQL have no production API/Worker import or automatic migration |

### tests/teach-portability-integration.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 31 | `test` | G5.1 owner revocation plus cleanup journal failure is BLOCKED with no unhandled rejection or false cancellation success |
| 43 | `test` | G3_RECORDED→G4_COMPILER→G5_REPLAY→G6_PORTABILITY stays one contract chain on another simulated physical profile |

### tests/teach-portability.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 29 | `test` | G6 missing targets, unresolved label parameters and translated arbitrary navigation never receive a coordinate fallback |
| 37 | `test` | G3→G4→G5→G6 contract compatibility preserves v1 DSL and separates synthetic receipt provenance |
| 45 | `test` | G5.1 presentation accepts only bound non-regressing checkpoints and exact verified prefix; ACK is not VERIFIED |
| 54 | `test` | G5.1 storage excludes parameters and corrupt reconnect handles have sanitized diagnostics |
| 59 | `test` | G5.1 native OFF capability read never calls Worker/DB and owner scope must match physical identity and expiry |

### tests/teach-postgres-bootstrap.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 70 | `test` | G22B production routes share one factory pool across declarations, Save, Library and version readback |
| 85 | `test` | G22B new bootstrap instance preserves PostgreSQL DRAFT but loses unsaved declaration/reference |
| 94 | `test` | G22B bootstrap survives module reload without another pool and rejects changed connection binding |
| 102 | `test` | G22B guards reject foreign origin before bootstrap; client cannot select mode, SQL or authority |
| 114 | `test` | G22B missing URL or unknown server mode fails closed without allocating/falling back |
| 121 | `test` | G22B selected PostgreSQL unavailable produces sanitized HTTP 500, never memory success |
| 130 | `test` | G22B revoked consent blocks API Save without changing Neon-like fixture records |
| 136 | `test` | G22B concurrent and sequential API Save dispatch one transaction, preserve replay binding |
| 145 | `test` | G22B lost COMMIT acknowledgement keeps UNKNOWN and never dispatches a second API Save |
| 152 | `test` | G22B stale revisions remain rejected and explicit offline mode stays independent of DATABASE_URL |

### tests/teach-replay-console.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 35 | `test` | G5.1 SSR console is native OFF and performs no observation, grant or Worker call |
| 41 | `test` | G5.1 one native click is one OPEN; parameters/owner binding persist only as a reconnect reference, no token in UI |
| 47 | `test` | G5.1 Pause/Resume/Cancel use the same lease and exact checkpoint, and read-only refresh never starts or resumes |
| 53 | `test` | G5.1 native flag OFF and lost owner prevent Resume but original-lease Cancel remains available |
| 56 | `test` | G5.1 unknown OPEN is never retried across double clicks or remount; pending handle contains no parameters |
| 61 | `test` | G5.1 unverified ACK, UNKNOWN effect and wrong physical checkpoint never render a verified step or permit Resume |
| 66 | `test` | G5.1 storage unavailable prevents OPEN; diagnostic never echoes transport/private values |
| 69 | `test` | G5.1 console shows verified prefix and recovery/verification journal summaries without reflecting raw snapshot text |

### tests/teach-replay-integration.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 78 | `test` | G3→G4→stored v1→G5 uses existing storage with public search_path and never changes saved definition |
| 85 | `test` | G5 offline preview is NOT_DISPATCHED; supervised gate and invalid payload reject before any Worker call |
| 92 | `test` | G5 unknown outcome is not retried, and wrong owner cannot read/cancel/resume the original Session |
| 97 | `test` | G5 original Worker pause/resume keeps Session, verified prefix and signed checkpoint; forged checkpoint has zero effects |
| 104 | `test` | G5 stale native geometry/expired grant fail before a driver effect |
| 107 | `test` | G5 native grant expiry is denied rather than replayed |
| 110 | `test` | G5 another task/tab cannot preempt the shared physical reservation; owner revocation reaches real controller |
| 116 | `test` | G5 HTTP request idempotency: concurrent OPEN uses one reservation, changed binding never starts another |
| 120 | `test` | G5 required owner mode, literal-lossless query and unsupported operations block before Session creation |
| 125 | `test` | G5 control route requires original owner capability and local origin before reaching Worker |
| 130 | `test` | G5 bound replay capability cannot be used to inject manual G3 steps through /teach |
| 135 | `test` | G5 real primitive recovery after ACK uses one grounded benign Back and never repeats INPUT |
| 139 | `test` | G5 sensitive native dialog after ACK is never dismissed automatically |
| 142 | `test` | G5 system permission overlay without Dialog class blocks before any effect |
| 146 | `test` | OFFLINE native snapshot rotation between verified steps re-grounds changed resource ID without replaying input |
| 150 | `test` | OFFLINE native search results change on each fresh read without selecting any ordinal result |
| 153 | `test` | G5 simulated Worker restart restores only a historical checkpoint; no new controller, grant or automatic resume |

### tests/teach-replay-ui.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 15 | `test` | G5 preview SSR has no Worker fetch, real execution button or VERIFIED claim |
| 19 | `test` | G5 preview form double submit issues one app fetch, displays NOT_DISPATCHED and never auto-retries an error |

### tests/teach-replay.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 97 | `test` | G5 duplicate start requests share one operation; verified effects are never replayed |
| 100 | `test` | G5 browser refresh reconciles same checkpoint without dispatch; pause/resume stays in same Session |
| 105 | `test` | G5 corrupted checkpoint, wrong execution and public hash cannot grant resume |
| 110 | `test` | G5 Next/Worker restart cannot trust a client checkpoint or lost owner capability |
| 116 | `test` | G5 cancellation while an RPC may have sent retains UNKNOWN and never repeats effect |
| 120 | `test` | G5 independent cleanup failure prevents a COMPLETED claim and retains ownership |
| 123 | `test` | G5 journal unavailable before any RPC blocks and cleans the original Session without a fake success |
| 127 | `test` | G5 checkpoint publication waits for the existing journal flush and survives JSON round-trip |
| 130 | `test` | G5 step timeout interrupts an in-flight effect once and never auto-retries |
| 134 | `test` | G5 altered program metadata or adapter identity cannot change the bound execution |

### tests/teach-retirement-native-inspection.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 30 | `test` | OFFLINE Appium 3 inventory uses documented /appium/sessions and only read-only ADB/RPC |
| 31 | `test` | OFFLINE Appium 2 legacy inventory keeps /sessions without feature escalation |
| 34 | `test` | OFFLINE nonempty inventory blocks admission even without selected-device capabilities |
| 36 | `test` | OFFLINE Appium not ready is UNKNOWN and does not request inventory |
| 38 | `test` | OFFLINE malformed effect journal cannot be discarded as no pending effect |
| 39 | `test` | OFFLINE fresh physical identity mismatch blocks after server inventory |
| 40 | `test` | OFFLINE fresh keyguard read blocks a locked phone even with empty inventory |

### tests/teach-semantic-compiler.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 23 | `test` | G3_TO_G4_TO_G5_CONTRACT_COMPATIBILITY: recorded receipt envelope compiles losslessly to unchanged v1 DSL |
| 39 | `test` | G4 parameter extraction requires owner review; query literals never become portable coordinates or authority |
| 50 | `test` | G4 rejects extra parameters and unsupported schema/ordinal rather than truncating or silently upgrading |
| 55 | `test` | G2 semantic fixtures: search stays runnable; video legacy operations preserve meaning and report terminal verifier limitation |
| 62 | `test` | G4 semantic matching tolerates resource-id variation without accepting different roles or ambiguous labels |

### tests/teach-skill-compiler.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 14 | `test` | C4 Dashboard semantic demonstration compiles to four validated steps and only a query parameter |
| 21 | `test` | C4 exact Vietnamese/English sample queries produce the same parameterized DSL without a model |
| 36 | `test` | C4 deterministic, immutable input and no console/I/O/model entry points |
| 40 | `test` | T9 compiler refuses a secret before parameterization and never echoes input in diagnostics |
| 43 | `test` | T7 navigation cannot disguise data deletion |
| 47 | `test` | C4 unknown verifier and excessive timeout remain rejected by C2 validator |

### tests/teach-skill-dsl.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 38 | `test` | C2 valid YouTube search is a typed data draft, never a verified/published skill |
| 44 | `test` | C2 search with only commit/keyboard evidence lacks terminal proof and remains pending |
| 49 | `test` | C2 seven operation families, with observation/assertion aliases and real registered verifiers |
| 61 | `test` | C2 literal search value and declarative label parameter bind exactly |
| 77 | `test` | C2 forbidden-key contract has exactly the eleven owner-specified names, not SQL-inferred names |
| 89 | `test` | C2 an unknown operation and an unknown verifier are separately diagnosed |
| 101 | `test` | C2 parameterized ordinal selection is outside the MVP even without a literal index |
| 109 | `test` | C2 a search role cannot hide a password resource hint |
| 117 | `test` | C2 parameter references must exist, be strings and be required |
| 123 | `test` | C2 verifier must match operation, exact target, query and scope |
| 132 | `test` | C2 search entry/submit cannot occur without activation and entry provenance |
| 140 | `test` | C2 reopening an app invalidates search scope and prevents an invented final search assertion |
| 146 | `test` | C2 app scope and optional duplicate target cannot be overridden |
| 150 | `test` | C2 twenty steps and total 120000 ms are accepted exactly; larger budgets are rejected |
| 158 | `test` | C2 repeated step ID, unknown effect/onFail and zero/oversized per-step timeout fail closed |
| 164 | `test` | C2 bounded SCROLL and benign BACK are auxiliary, not a final outcome claim |
| 172 | `test` | C2 skill validation and schema parsing do not mutate frozen input and are deterministic |
| 177 | `test` | T9 validator/schema errors never echo unrecognized keys, secrets or raw received values |
| 190 | `test` | T9 getters, toJSON, cycles and extreme nesting cannot execute or leak through diagnostics |
| 199 | `test` | T9 credential-shaped literal values are rejected without appearing in results |
| 205 | `test` | C2 sanitizer projects structural semantics only, even for explicitly safe search input |
| 225 | `test` | T9 raw XML, image payload, nested unknown values and hostile field names never enter snapshot output |
| 230 | `test` | C2 sensitive and unknown ancestor status propagates to apparently safe children |
| 237 | `test` | C2 malformed snapshot/cycle/getter is unknown and does not invoke input code |
| 243 | `test` | C2 ephemeral geometry/identity are separate and cannot serialize into a persisted snapshot or inspect log |
| 251 | `test` | T9 pure validation/sanitization produces no console log or error output |
| 259 | `test` | C2 modules have no execution, database, model or I/O entry points |

### tests/teach-sql-parity.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 10 | `test` | SQL parity: Teach DSL keys exactly match the owner package teach_has_forbidden_keys |

### tests/teach-storage.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 46 | `test` | C1 physical identity matches the runtime canonical tuple; transport serial never persists raw |
| 53 | `test` | C1 USB and Wi-Fi registrations with the same physical tuple upsert one device |
| 56 | `test` | C1 a numeric transport identifier is accepted transiently and only its hash is persisted |
| 60 | `test` | C1 duplicate physical identity rows are blocked, never silently merged |
| 64 | `test` | C1 session lifecycle and optimistic revision lock preserve an interrupted ownership |
| 72 | `test` | C1 normal CREATED -> RECORDING -> REVIEWING -> COMPILED -> FINISHED is valid |
| 75 | `test` | C1 wrong session transition remains TH002 and no stale revision is rewritten |
| 78 | `test` | C1 snapshots persist only sanitized semantics and an explicit redaction status |
| 83 | `test` | T9 sensitive and unknown snapshots omit raw values and never create screenshot/assets |
| 88 | `test` | C1 actions/snapshots cannot be recorded before RECORDING |
| 92 | `test` | C1 action uses domain step, receipt, ordering and snapshots from the same session |
| 99 | `test` | C1 actual DB guard rejects a snapshot device mismatch and rolls back |
| 102 | `test` | C1 draft/version reads validate DSL; DB alone creates content_hash and evidence level |
| 108 | `test` | C1 a tested version is read-only; a new version preserves the old execution binding |
| 118 | `test` | C1 execution identity mismatch and current_version mismatch retain domain errors |
| 124 | `test` | C1 consent is never minted by service; revoked consent blocks writes but cleanup still releases ownership |
| 132 | `test` | C1 rollback is atomic when a later short SQL operation fails |
| 137 | `test` | T7/T9 malformed/destructive/secret DSL is rejected before any repository I/O |
| 143 | `test` | C1 asset writer refuses arbitrary user objects even when called outside service |
| 144 | `test` | C1 retention removes only returned private assets, preserves skills and blocks escaping references |
| 152 | `test` | C1 periodic retention is explicit, bounded, and stoppable |
| 153 | `test` | C1 SQL remains schema-qualified under search_path public, with no app writes to evidence/hash fields |
| 157 | `test` | C1 concurrent updates with the same revision allow exactly one writer |
| 162 | `test` | C1 pg adapter commits/rolls back short transactions and always releases a fake pool client |
| 169 | `test` | C1 asset containment rejects a junction/symlink to a directory outside private assets |

### tests/teach-worker-admission.test.mjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 63 | `test` | OFFLINE admission timeout remains unknown and never retries the mutation |
| 70 | `test` | OFFLINE aborted caller still prevents admission before any request |
| 76 | `test` | OFFLINE admission still enforces runtime source binding before dispatch |
| 85 | `test` | OFFLINE updated continuation transport forwards one command after all authority/source feature checks |

### tests/temporal-command-boundary.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 37 | `test` | OFFLINE ambiguous creation synonym still asks AM/PM before execution |
| 45 | `test` | OFFLINE invalid and negated alarms cannot become executable launch-only goals |
| 52 | `test` | OFFLINE quoted search data and the Settings application name keep their boundaries |
| 59 | `test` | OFFLINE mixed destructive source remains denied before every engine |
| 63 | `test` | OFFLINE legacy launch-only coverage cannot discard the newly recognized alarm clause |
| 67 | `test` | OFFLINE preparation preserves both outcomes without model calls or device effects |

### tests/temporal-m7a-editor-protocol.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 121 | `test` | M7a numeric editor focuses, writes, freshly binds focus/value, and sends Done once |
| 133 | `test` | M7a already focused exact numeric field needs no focus click |
| 137 | `test` | M7a an unsafe focus target cannot receive even the focus click |
| 141 | `test` | M7a acknowledged click without focused native readback never clears or types |
| 175 | `test` | M7a revoked owner authorization after typing prevents Done |
| 189 | `test` | M7a numeric substeps share one issued journal ticket and never become outcome verification |
| 197 | `test` | M7a Done ACK with unchanged parent model blocks the runner before Start |
| 206 | `test` | M7a ordinary calculation SET_VALUE retains clear/value without focus or Done |

### tests/temporal-m7a-fixes.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 66 | `test` | M7a timer accepts matching composite values and widgets with no composite description |
| 75 | `test` | M7a unrelated duration descriptions cannot bind to the picker |
| 80 | `test` | M7a field transition rejects editor-only echo when enclosing picker disagrees |
| 85 | `test` | M7a changed composite description revokes a previously grounded Start before dispatch |
| 91 | `test` | M7a runner stops before Start for inconsistent editor readback |
| 133 | `test` | M7a alarm rejects same-package tab drift before any scroll |
| 137 | `test` | M7a alarm rejects same-package tab drift immediately after scroll |
| 141 | `test` | M7a alarm rejects a fresh snapshot from another device before scrolling |
| 145 | `test` | M7a alarm still requires continuity even when native scrolling reports bottom |
| 149 | `test` | M7a alarm preserves native termination plus overlapping-row inventory |
| 157 | `test` | M7a unknown Start is sent once and needs independent decreasing running evidence |
| 170 | `test` | M7a absent running countdown blocks at the readback deadline without Start replay |
| 183 | `test` | M7a unchanged countdown never verifies or authorizes another Start |

### tests/temporal-m7a-scroll-grounding.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 91 | `test` | M7a anonymous collection uses a fresh structural selector and native ID, never guessed coordinates |
| 97 | `test` | M7a disabled collection container with readable switch children remains natively locatable |
| 110 | `test` | M7a changed native rectangle blocks before gesture |
| 114 | `test` | M7a stale source after native lookup blocks before gesture |
| 118 | `test` | M7a keyguard is checked again after native lookup |
| 122 | `test` | M7a unknown native scroll response is not retried with bounds |
| 126 | `test` | M7a native termination must still be boolean |
| 130 | `test` | M7a native element targeting preserves the top-search budget |
| 135 | `test` | M7a post-scroll tab drift remains blocked even for native element gestures |
| 139 | `test` | M7a scan over five seconds rebases only unchanged rows wholly visible in the final snapshot |
| 145 | `test` | M7a slow scan cannot refresh an offscreen row using a later snapshot |
| 149 | `test` | M7a short overlapping-page scan retains its original timestamp and multi-frame evidence |
| 155 | `test` | M7a final full view cannot hide changed switch values |
| 163 | `test` | M7a final snapshot must itself remain fresh to rebase |
| 167 | `test` | M7a rebase cannot bypass missing row overlap |

### tests/ui-exploration.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 63 | `test` | configuration bounds reject blind large jumps and unlimited exploration |
| 68 | `test` | already visible exact target verifies without scrolling |
| 73 | `test` | ordinal discovery rewinds to origin instead of numbering the current viewport |
| 79 | `test` | partially visible second video is remembered then revalidated in the new viewport |
| 91 | `test` | overlap deduplication preserves ordinal across virtualized viewports |
| 97 | `test` | ordinal goals in the same query reuse anchored memory without another origin rewind |
| 104 | `test` | sixth video is discovered across viewports without substituting a visible ordinal |
| 114 | `test` | no overlap means AMBIGUOUS rather than treating skipped rows as adjacent |
| 119 | `test` | bounded backward refinement recovers ordinal overlap before counting the next video |
| 126 | `test` | horizontal video shelves are not counted as ordinary vertical-list results |
| 134 | `test` | ads and Shorts are not counted as ordinary video results |
| 142 | `test` | capitalized Vietnamese sponsored descriptions with an em dash never count as videos |
| 148 | `test` | a labeled ad thumbnail is excluded without rejecting the entire video list |
| 158 | `test` | an ad-only viewport is scrolled past before selecting the first ordinary video |
| 167 | `test` | false canScrollMore with changed ad content is not proof of end of list |
| 176 | `test` | empty video viewports use a larger bounded scroll then restore overlap scrolling |
| 189 | `test` | same content in the same viewport cannot be counted twice |
| 195 | `test` | metadata mutation for the same title is ambiguity, not a new item |
| 201 | `test` | peer scroll containers remain ambiguous and no gesture is sent |
| 206 | `test` | horizontal carousel is excluded from vertical exploration |
| 210 | `test` | nested region enclosing goal evidence wins over its parent |
| 217 | `test` | no region and end of list are NOT_FOUND, not success |
| 223 | `test` | scroll count limit is enforced before another gesture |
| 227 | `test` | unchanged UI triggers bounded observations, never repeated blind gestures |
| 231 | `test` | `${code} is preserved and no gesture is issued` |
| 235 | `test` | cancellation interrupts before exploration |
| 239 | `test` | scope changes abort exploration rather than leaking remembered ordinals |
| 243 | `test` | snapshot read exceeding deadline cannot return FOUND |
| 248 | `test` | scroll controller validates region again and supports all directions |
| 261 | `test` | YouTube ordinal scrolling stays on the observed results list when a nested shelf appears |
| 268 | `test` | scroll controller rejects stale region and non-boolean canScrollMore |
| 274 | `test` | video verifier requires selected title as well as player state |
| 282 | `test` | YouTube title parsing preserves hyphens in the real title and uses duration as metadata boundary |
| 295 | `test` | browser ordinal uses the same explorer and deduplicates URL/title cards across pages |
| 301 | `test` | generic list ordinal uses descendant labels, not reused resource IDs |
| 316 | `test` | explicit Settings-like label outside the viewport is discovered after scrolling |
| 321 | `test` | loading data is observed before any next gesture |
| 330 | `test` | unreliable ad boundaries produce ambiguity before counting ordinary results |
| 338 | `test` | memory does not invent identities for unlabeled thumbnail-only videos |
| 342 | `test` | non-boolean scroll result is a backend failure, never an end-of-list assertion |
| 348 | `test` | ADB deadline expiration is TIMEOUT, not a fabricated USB disconnect |
| 351 | `test` | memory storage is bounded |
| 357 | `test` | modern YouTube watch screen is distinguished from an inline search-preview player |
| 363 | `test` | reordered previously discovered rows cannot be silently appended |
| 370 | `test` | invalid environment limits are a configuration error, not a device failure |
| 376 | `test` | ADB permission failure is CONFIG_ERROR, not a fabricated disconnect |
| 380 | `test` | a clickable control covering a group center prevents a misleading parent click |
| 385 | `test` | a video with nested product actions is ambiguous without a validated video activation control |
| 391 | `test` | accessible metadata may confirm the complete selected title but recommendations may not |
| 403 | `test` | delegated title activation requires current native text, clickable owner and containment |
| 420 | `test` | invalid native geometry cannot be treated as an interactable target |
| 424 | `test` | browser toolbar collapse does not reset scope when result continuity is preserved |

### tests/unified-agent-m7a-fixes.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 39 | `test` | OFFLINE period clarification preserves other clauses and timezone |
| 52 | `test` | OFFLINE concurrent period answers prepare exactly once |
| 57 | `test` | OFFLINE expiry and invalid choice mint no plan |
| 63 | `test` | OFFLINE destructive mixed source cannot obtain a clarification ticket |
| 67 | `test` | OFFLINE Dashboard clarification uses a separate preflight contract without execution |
| 72 | `test` | OFFLINE production temporal adapter opts into native collection targeting |
| 82 | `test` | OFFLINE expired plan remains non-executable and explicit reanalysis issues a new reference |
| 91 | `test` | OFFLINE reanalysis revokes even an unexpired old reference before awaiting a new plan |
| 96 | `test` | OFFLINE consumed/unknown plans cannot be reanalyzed to replay an uncertain effect |
| 101 | `test` | OFFLINE strict clarification/reanalysis contracts reject client source, device, engine and rights |

### tests/unified-agent-m7a.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 54 | `test` | OFFLINE unsupported debug engine and non-Appium V2 never fall back |
| 59 | `test` | OFFLINE strict execute contract cannot accept source/plan/engine/grants |
| 64 | `test` | OFFLINE analyze is read-only, natural-language view contains no authorization or client plan |
| 80 | `test` | OFFLINE expiry and restart require analysis again with zero effects |
| 89 | `test` | OFFLINE removed engine selection cannot authorize appended navigation |
| 95 | `test` | OFFLINE removed debug Action Plan cannot obtain an ordinal plan |
| 101 | `test` | OFFLINE unknown V2 coverage returns no executable plan and no alternate engine |
| 105 | `test` | OFFLINE SENT, missing verification and failed postconditions cannot become COMPLETED |
| 113 | `test` | OFFLINE V2 raw assistance, verifier evidence and status survive facade; cancel stays native |
| 120 | `test` | OFFLINE lost worker response reconciles same execution and cancellation without START replay |
| 127 | `test` | OFFLINE explicit worker admission rejection is NOT_SENT and does not become an endless unknown execution |
| 156 | `test` | OFFLINE worker prepares V1 once, no Session in analyze, single-use prepared goal |
| 165 | `test` | OFFLINE worker rejects prepared goal after owner scope changes without opening Session |
| 175 | `test` | OFFLINE old API request schemas remain compatible and enforce original authorization |
| 182 | `test` | OFFLINE Dashboard default has one command input without engine tabs |
| 191 | `test` | OFFLINE unified assistance is bound to original engine, physical device and waiting execution |
| 216 | `test` | OFFLINE V2 prepare/execute preserves complete graph and independently verifies; no extra planner call |
| 223 | `test` | OFFLINE prepared V2 never bypasses fresh observation or invents completion on a foreign device |
| 229 | `test` | OFFLINE prepared model interpretation still requires original V2 Human Assistance |
| 238 | `test` | OFFLINE real loopback Worker /planning requires bearer, strict references and executes stored V1 goal |

### tests/unified-engine-coverage.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 17 | `test` | OFFLINE catalog routes experimental playback only to V2 while preserving internal V1 verifier criteria |
| 25 | `test` | OFFLINE removed debug selection and disabled playback create no plan or fallback |
| 43 | `test` | OFFLINE destructive mixed requests are denied before an engine-coverage suggestion |
| 47 | `test` | OFFLINE debug Action Plan is removed and supported V2 still requires Appium |

### tests/upgrade-foundation.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 17 | `test` | Wi-Fi input rejects public addresses, hostnames, shell arguments and invalid ports before ADB |
| 25 | `test` | pair uses explicit argument array, and failed exit-0 adb connect is never a success |
| 33 | `test` | authorized Wi-Fi selection is preserved while unauthorized/offline devices remain unselectable |
| 40 | `test` | hybrid local rules only accept complete unambiguous allowlisted commands |
| 47 | `test` | missing cloud key fails visibly without sending data or silently falling back |
| 54 | `test` | free local command route bypasses inference but validates backend and preserves multi-step requests |
| 67 | `test` | cloud adapter wraps union output, uses strict schema, restores optionals and does not store responses |
| 79 | `test` | schema optional cleanup preserves required null fields and follows definitions |
| 85 | `test` | queued inference forwards cancellation to the worker request |
| 103 | `test` | local provider never sends a key to Ollama; cloud refusal cannot become a plan |
| 110 | `test` | cloud HTTP errors never echo upstream diagnostics or credentials |
| 117 | `test` | voice recording is transcribed for review only, using server credentials and Vietnamese context |
| 133 | `test` | voice and remote-control mutations reject cross-origin requests without opening tools or a microphone |
| 139 | `test` | wireless mutations reject a cross-origin browser before reaching ADB |
| 144 | `test` | quality gate cannot claim 95% from empty evidence, simulations, duplicates or assisted outcomes |

### tests/visual-grounding.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 38 | `test` | coherent paired screenshot/native evidence is geometry only, cropped and requires a human |
| 44 | `test` | human-confirmed point is revalidated, sent once and cannot be replayed |
| 50 | `test` | changed native content before collection prevents capture |
| 54 | `test` | different screenshot pixels make evidence BLOCKED even if XML is unchanged |
| 60 | `test` | image/device scale mismatch and rotated screenshot cannot authorize a point |
| 65 | `test` | invalid bounds, offscreen and system-inset points are rejected |
| 71 | `test` | competing overlapping clickable nodes and sensitive auxiliary controls remain blocked |
| 77 | `test` | changed hierarchy, orientation or pixels after confirmation prevents tap |
| 86 | `test` | sensitive flag, missing consent, incorrect goal and expired evidence cannot bypass policy |
| 95 | `test` | timeout, Session error and cancellation propagate without a tap |
| 103 | `test` | visual capture has a fixed screenshot budget and blocks sensitive input before screenshot |
| 109 | `test` | fingerprint includes enabled state and native package while ignoring snapshot UUID |
| 113 | `test` | review HTML escapes model/UI strings and maps CSS pointer to screenshot crop coordinates |
| 119 | `test` | blank secure/uniform screenshot is never treated as sufficient visual evidence |
| 124 | `test` | duplicate content candidates and a title unrelated to the node cannot create approval evidence |
| 132 | `test` | a fresh diagnostic image after a changed screen never authorizes the old ordinal |

### tests/voice-controller/device-manager.test.ts

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 21 | `test` | parseAdbDevices reads serial, state, model and ignores noise |
| 29 | `test` | parseIosDevices: idevice_id, tidevice and pymobiledevice3 formats |
| 35 | `test` | MOCK_MODE=true env creates 3 Android + 3 iOS devices |
| 46 | `test` | real scan: friendly ids, iOS ports, fallback across tools, stable ids on re-scan |
| 61 | `test` | real scan with no adb installed: no crash, a warning instead |
| 66 | `test` | select(): platform filter, SUBSET ids, missing ids |

### tests/voice-controller/fleet-planner.test.ts

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 13 | `test` | model receives selected devices and the observed app, then returns launch and exact label actions |
| 26 | `test` | rejects an app missing from one intended Android device and an empty explicit scope |
| 32 | `test` | uses the correct platform for steps that apply to just one device |
| 40 | `test` | rejects coordinates and invented iOS bundles and forwards a clarification from the model |
| 49 | `test` | exact label lookup refuses duplicates and ignores partial matches or disabled controls |

### tests/voice-controller/gemini.test.ts

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 6 | `test` | Gemini key stays in the header and the planner reads only the final candidate |
| 22 | `test` | missing key avoids network and HTTP errors omit upstream bodies |
| 29 | `test` | Android reasoning uses the Gemini endpoint and passes the decision schema |

### tests/voice-controller/integration.test.ts

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 14 | `test` | E2E: "mở tíc tóc trên cả dàn" -> exact ADB + WDA requests on all 6 devices |
| 29 | `test` | E2E: tap by label / type text / swipe translate to the right commands |
| 53 | `test` | E2E: percent taps and system navigation per platform |
| 63 | `test` | adb text escaping |
| 69 | `test` | PARALLEL: 6 devices run concurrently, not one after another |
| 93 | `test` | FAULT TOLERANCE: android_2 times out mid-way, the other 5 finish 100% |
| 106 | `test` | FAULT TOLERANCE: USB disconnect / WDA failure / one unauthorized phone |
| 119 | `test` | SAFETY: dangerous command is blocked until confirmed; missing ids are reported |
| 132 | `test` | iOS has no "clear app data": that device reports FAILED, Android succeeds |
| 139 | `test` | STOP_ALL aborts in-flight work on every device |

### tests/voice-controller/parser.test.ts

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 8 | `test` | "mở tíc tóc trên cả dàn" -> OPEN_APP TikTok on ALL |
| 15 | `test` | "ai phôn 1 và 3 bấm đăng nhập rồi gõ admin" -> IOS subset, TAP then INPUT_TEXT |
| 25 | `test` | "xóa hết dữ liệu facebook trên android" -> need_confirmation === true |
| 32 | `test` | ASR noise: "an đờ roi 2 lướt lên" (the "roi" inside the platform alias is not a separator) |
| 38 | `test` | no diacritics + chained actions |
| 45 | `test` | mixed platforms with ids: "ios 1 va android 2 ve man hinh chinh" |
| 51 | `test` | system navigation vocabulary |
| 59 | `test` | typing + Enter, and STOP_ALL |
| 65 | `test` | dangerous commands always need confirmation |
| 71 | `test` | every parse result satisfies the strict schema; gibberish is rejected |
| 79 | `test` | LLM path: valid JSON is used and normalized |
| 89 | `test` | LLM path: a model that forgets need_confirmation is overridden |
| 96 | `test` | LLM path: garbage / invalid JSON falls back to rules (auto) or throws (llm mode) |
| 105 | `test` | LIVE Ollama (runs only when the server is up and the model is pulled) |

### tests/wifi-confirmation-route.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 41 | `test` | internal legacy handler: enable confirmation is explicit, bound to ON and cannot authorize OFF |
| 54 | `test` | internal legacy handler never opens Session before confirmation; confirmed request runs once on the bound device |
| 70 | `test` | internal legacy handler: connection confirmation authorizes one exact SSID, not other networks or general input actions |
| 87 | `test` | internal legacy handler: local development skips Wi-Fi confirmation without disabling same-origin enforcement |

### tests/wifi-control.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 10 | `test` | enable request is bounded, requires confirmation and cannot reuse disable authorization |
| 21 | `test` | opening Wi-Fi is navigation only; enabling/disabling is never silently folded into it |
| 29 | `test` | Wi-Fi navigation opens public settings intent and observes without clicking or changing state |
| 43 | `test` | explicit Wi-Fi off request produces two steps, no repeated BACK or model hallucinations |
| 49 | `test` | confirmation is device/plan-bound, expiring and single use |
| 58 | `test` | Samsung non-clickable switch resolves only to its measured Wi-Fi activation owner |
| 65 | `test` | sets desired state once and verifies switch plus OS; already at desired state never toggles |
| 84 | `test` | changed owner or unknown checked state never dispatches a toggle |
| 96 | `test` | transient Wi-Fi revalidation failure is observed again before any interaction |
| 107 | `test` | permanent ambiguity times out, and cancellation stops stabilization without a click |

### tests/wifi-network.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 18 | `test` | connection plan preserves arbitrary SSID and is strictly bound to exact two-step goal |
| 32 | `test` | OS connection evidence requires exact case-sensitive SSID and completed supplicant, not scan results |
| 39 | `test` | visible network label must be unique in observed Wi-Fi settings |
| 65 | `test` | joining clicks grounded network once, waits for human credentials, and verifies real OS SSID |
| 68 | `test` | already connected is idempotent; duplicate/stale targets do not click; wrong network never completes |
| 75 | `test` | executor refuses connect without exact SSID authorization even when toggle ON is authorized |

### tests/wireless-api.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 19 | `test` | wireless API requires local same origin even with development policy; no raw shell or pairing-code payloads |
| 34 | `test` | wireless mutation API rate limit is bounded and does not issue a ninth ADB operation |

### tests/wireless-connectivity.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 15 | `test` | transport detection covers USB, IPv4 endpoints and Android TLS/mDNS serials |
| 20 | `test` | State Observer refuses a changed physical device before requesting any hierarchy |
| 28 | `test` | endpoint validation rejects public, loopback, other LANs, shell injection, invalid ports and raw commands |
| 37 | `test` | physical identity requires consistent manufacturer/model/hardware evidence, not IP |
| 43 | `test` | slow identity observation reports TIMEOUT, while discovery does not hide other devices |
| 48 | `test` | SIMULATED USB/Wi-Fi alias locks exclude a second Session cross-process key while an independent device remains available |
| 59 | `test` | Dashboard deduplicates physical aliases, retains Wi-Fi selection and accepts Wi-Fi after USB is absent |
| 67 | `test` | SIMULATED Appium Wi-Fi uses endpoint UDID and unique port lease; identity loss stops new actions and cleanup is explicit |
| 85 | `test` | SIMULATED USB conversion verifies identity, reconnect is bounded, busy disconnect is blocked and no raw command or action resumes |
| 129 | `test` | discovery accepts ADB TLS connect service on allowed LAN, never pairing/public endpoints |

### tests/wireless-preview.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 16 | `test` | SIMULATED wireless screenshot uses the selected transport and verifies identity before returning bytes |
| 20 | `test` | untrusted endpoint or mid-capture identity change cannot return another phone preview |

### tests/youtube-ordinal-v2.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 161 | `test` | OFFLINE existing LAUNCH recovery blocks an unresolved menu without guessing or looping actions |
| 176 | `test` | OFFLINE scroll without overlap never substitutes an ordinal |
| 180 | `test` | OFFLINE playing screen without search/navigation evidence stays BLOCKED without HOME/BACK guessing |
| 204 | `test` | OFFLINE provenance/candidate/grant binding cannot be cloned, changed, replayed or moved between Sessions/devices |
| 219 | `test` | OFFLINE fabricated playback/clone receipt and unsafe metadata cannot attest completion |
| 242 | `test` | OFFLINE catalog bounds, no dropped clauses, hard deny and no legacy reactivation |
| 249 | `test` | OFFLINE stale order, hidden player title and reused/forged playback receipt fail closed |

### tests/youtube-reliability.test.cjs

| Dòng | Loại | Tiêu đề |
|---:|---|---|
| 6 | `test` | REAL_UI_REGRESSION agreeing navigation/channel badge labels are one channel, never two competing identities |
| 10 | `test` | OFFLINE channel labels genuinely disagreeing remain ambiguous |
| 14 | `test` | OFFLINE do not erase arbitrary comma-bearing channel names while removing known badge suffix |
| 69 | `test` | REAL_UI_REGRESSION nested player without accessible title needs independent UI channel/duration/advance AND matching MediaSession title/channel/advance |
| 96 | `test` | OFFLINE app-qualified search keeps two original clauses, exact query, implied foreground guard and mandatory playback child |
| 104 | `test` | OFFLINE current livestream excluded; archived live with a finite duration remains an ordinary replay |
| 109 | `test` | OFFLINE player controls are revealed only from an observed safe overlay, then exit by a fresh explicit navigation target |
| 123 | `test` | OFFLINE state and clock parsing stay deterministic and do not confuse search results/mini-player with a watch destination |
| 129 | `test` | OFFLINE resume Play requires an acknowledged selection, explicit matching UI title/channel and a unique scoped native Play button; one shot only |
| 144 | `test` | REAL_UI_REGRESSION close an observed mini-player only by its unique semantic native control, never an ad link or free BACK |
| 160 | `test` | REAL_UI_REGRESSION populated video_info_loading_layout is a metadata wrapper; an actual loading indicator still blocks playback proof |
| 183 | `test` | OFFLINE paused native composite identity requires a fresh independent exact MediaSession before one Play, and cannot attest completion |
| 201 | `test` | OFFLINE mini-player locate failure is NOT_SENT and does not consume its one dispatch; UNKNOWN still consumes it |
| 216 | `test` | OFFLINE occluded mini-player close is omitted; an observed Search remains available with independent native exclusive-point validation |
| 231 | `test` | OFFLINE native video discovery has a finite configurable budget while verification limits and the outer execution budget remain independent |
| 241 | `test` | OFFLINE numeric titles and duration-like title fragments never replace the exact duration metadata field |
| 263 | `test` | OFFLINE a completed invalid identity read stays unverified; interruption fix does not relax malformed identity or hardware-serial agreement |
| 269 | `test` | OFFLINE V2 reuses one still-valid post-Reveal snapshot instead of losing transient controls to a redundant source read; dispatch remains scoped |
| 304 | `test` | REAL_UI_REGRESSION one unlabeled native skip_ad_button may dismiss an observed ad; ACK alone never proves requested playback |
| 327 | `test` | OFFLINE localized Skip is one-shot after dispatch even without acknowledgement; no second ad click is offered |
| 334 | `test` | OFFLINE video search can dismiss a pre-existing ad only once; it still needs a separately committed exact query/results proof |
| 362 | `test` | REAL_UI_REGRESSION dismiss an ended-video suggestion by its scoped Cancel, never Play now or an arbitrary Close; one shot with native readback |
| 383 | `test` | OFFLINE a genuine NOT_SENT selection receipt permits only fresh grounding/new grant; an UNKNOWN selection never does |
| 421 | `test` | OFFLINE explicit fullscreen exit may reach the normal player but cannot accept a paused fullscreen surface |
