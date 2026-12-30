# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [0.4.4] - 2026-12-30

- Added a **Request retry** card to **Settings → OpenAI SIWC** (`client.js`) backed by `getRetryPolicy` and `setRetryPolicy` on `SiwcUiRemote` and `ConfigEditor`. Users can view and live-edit retry mode (`normal`/`always`), max retries, `SIWC_SHARING_LIMIT` / `QUOTA` / transient retryable error codes, and backoff timing (`initialDelayMs`, `maxDelayMs`, `jitterRatio`), or restore defaults without restarting DSH.

## [0.4.3] - 2026-12-30

- Added a live-configurable `retryPolicy` for `openai-siwc` (`providerRetryPolicy` + volatile `Config.retryPolicy` with live `registration.replace`), defaulting to bounded `normal` retries (`maxRetries: 5`, `1s`–`30s` exponential backoff, `0.1` jitter) that include `SIWC_SHARING_LIMIT` and `QUOTA` alongside DSH's default transient codes.
- Classified unrecognized quota-exhausted HTTP and stream errors (`insufficient_quota`, `usage_limit_reached`, etc.) as `QUOTA` while keeping `subscription_sharing_usage_limit_exceeded` distinct as `SIWC_SHARING_LIMIT`.

## [0.4.2] - 2026-12-27

- Target the DSH 0.4.0-rc.1 SDK (Cordis 4.3, Schemastery 3.21), retaining support for DSH 0.3 from 0.3.0-rc.5. The settings Client resolves `remote:openaiSiwc` first and falls back to the legacy service key. Package, provider and credential identifiers are unchanged.
- Test both service keys, clean build output portably and run the POSIX credential mode assertion only on platforms that expose it.

## [0.4.1] - 2026-12-26

- Distinguish `SIWC_INVALID_PROMPT` and `SIWC_SHARING_LIMIT` across HTTP and terminal stream errors. The latter replaces generic `QUOTA` so DSH preserves the upstream explanation rather than implying account exhaustion. Neither is retried automatically.
- Preserve optional DSH tool arguments with explicit `strict: false` for both immediate and deferred function tools. The Host still validates tool inputs.
- Added redacted, rotating local request diagnostics, `errorLogging`, an English/Chinese settings summary and `/siwc status` hints. Transport status and stream failure status are reported separately; the plugin never estimates a balance or switches billing paths.

## [0.4.0] - 2026-12-22

### Added

- Prompt-cache affinity for the Responses route: derive `prompt_cache_key` from the DSH session id (hashed when longer than 64 characters), send the same value in the `session-id` header, and emit tools introduced mid-conversation as in-place developer `additional_tools` items so top-level `tools` stays stable.
- Encrypted reasoning replay for efforts other than `none`: request `reasoning.encrypted_content`, retain the provider's encrypted reasoning items in DSH `replayState` scoped to the signed-in account registration and model, and replay them on later turns.

### Changed

- This repository is now maintained independently by denebwang as a fork based on the original `HackForJoy/dsh-openai-siwc` plugin. Package metadata and both READMEs now point to `denebwang/dsh-openai-siwc`, and installation/upgrade instructions use this fork's `main` branch (`github:denebwang/dsh-openai-siwc#main`). The npm package name `@hackforjoy/dsh-openai-siwc` and provider id `openai-siwc` are kept for compatibility with existing profiles.
- Version bumped from 0.3.0 to 0.4.0.

### Fixed

- Stream terminal `error` and `response.failed` events are now decoded from both flat fields and nested `error` objects, including payloads whose `error.code` is `null`. The provider's `error.type` and message are retained: transient `server_error` and `service_unavailable_error` map to retryable `SERVER`, and `rate_limit_exceeded` maps to retryable `RATE_LIMIT`, instead of becoming a blank non-retryable `SIWC_REQUEST_REJECTED`. Unrecognized terminal payloads keep a redacted excerpt and the request id under the non-retryable `SIWC_UNCLASSIFIED_ERROR`, and `event: error` frames without a payload `type` or valid JSON are still surfaced with their provider detail.

## [0.3.0] - 2026-12-16

### Added

- Model filtering through the optional `hiddenModels` Config list of exact model slugs. Hidden entries are omitted from the provider's advertised DSH catalog, so they are no longer offered for new selection in the DSH model picker. Existing sessions keep an already-selected model when its catalog entry disappears and can still send with it; hiding is a visibility filter, not a hard request block. Exact-id core resolution and streaming remain available. `/siwc models` shows the full account catalog and marks hidden entries.
- A **Model filter** card on the OpenAI SIWC settings page. It lists the signed-in account's catalog with per-model **Hide** checkboxes, supports **Save filter** and **Reset**, reports catalog or save errors, and separately shows configured hidden ids that are not in the current account catalog so they can be shown again. Signed-out and read-only compositions get appropriate guidance.

### Changed

- `hiddenModels` is a volatile Config field. Edits from the settings page or the Plugins configuration form apply to the live list without restarting the plugin; the adapter uses the updated list on the next catalog read and DSH is notified through `llm/models-updated`.
- The settings page's Host Remote now also serves `getModelFilter` and `setHiddenModels`. The setter asks DSH's ConfigEditor to persist the list, rejects unavailable editing or invalid values, and never returns credentials.
- Package version is now 0.3.0; metadata descriptions and both READMEs document model filtering and its picker/catalog semantics.
- The package now has a `prepare` script that builds the Host output when installed from a Git ref. A GitHub spec can be installed without a prebuilt tarball after pnpm's one-time approval of the package's build script; both READMEs document the Git install path.

## [0.2.0] - 2026-12-16

### Added

- A settings page under **Settings → OpenAI SIWC**. It shows the current ChatGPT account, whether plan usage was granted, and the last sign-in or model-list error. The page provides **Sign in with ChatGPT**, **Sign in again**, **Use another account** (equivalent to `/siwc login new`), and a confirmed **Sign out** action.
- The page drives the same registered authorization flow and credential store as `/siwc login`, through a small Client-callable Host Remote Service (`openaiSiwc`). Tokens stay in the Host; the Client receives only account facts and action results. The sign-in attempt is withdrawn when the page closes or the user cancels the wait.
- Localized English and Chinese settings copy, a navigation icon for **Settings → OpenAI SIWC**, and localized package title/description plus an original package icon for Plugin Manager.
- A **Plan balance** card that explicitly reports **Unavailable** and links to the official ChatGPT usage page. OpenAI's SIWC API currently exposes no supported way to read remaining ChatGPT plan usage or reset times, so the page does not estimate or display an unsupported number.

### Changed

- Requires DSH `>=0.3.0-rc.2 <0.4.0-0` and declares `@deepseek-ai/dsh-typert-protocol` as a Host-provided peer dependency.
- English and Chinese READMEs now document the settings page as the primary sign-in entry; the slash commands remain available.
- Settings page feedback was refined: after a successful sign-in or sign-out the old account card is cleared while the fresh status loads; cancellation shows a pending state immediately; inline sign-out confirmation supports Escape and moves keyboard focus with the inline controls; and theme state colors are used on borders rather than small text so labels keep readable contrast.

### Fixed

- The `/siwc` command and the settings page now share one sign-in and status implementation, so account selection, browser opening, cancellation, and local/remote sign-out behavior stay consistent.
- Reusing a saved ChatGPT registration now prefers the account currently signed in, or the most recently saved account after sign-out, instead of always reusing the first saved registration. This prevents **Sign in again** from switching back to an older saved account when several accounts exist.
- Switching accounts now warns when revocation of the previous account session could not be confirmed, in both command output and the settings page.

## [0.1.5] - 2026-12-15

### Fixed

- DeepSeek Harness 0.3.0-rc.1 and newer refused to install or load the plugin, because the `engines.dsh` range stopped before 0.3.0. The range is now `>=0.3.0-rc.1 <0.4.0-0`; the `@deepseek-ai/cordis` peer accepts `~4.2.0` and `@deepseek-ai/schemastery` accepts `~3.20.0`, matching what DSH 0.3 ships.
- DSH 0.3's `LlmError` constructor accepts only built-in failure codes. Custom SIWC codes and `UNSUPPORTED_PARAMETER`/`INVARIANT` are now raised through `LlmError.fromFailure`, preserving their codes and provider facts.

### Changed

- Tests now run against the DSH 0.3.0-rc.2 SDK, cordis 4.2.0, and schemastery 3.20.0, using the new `ImageRequestTarget` fields (`maxImageBytes`/`imageTargetBytes`) required by the DSH 0.2.2-rc.5 image resize contract.
- DSH 0.2.x is no longer accepted: the updated SDK calls are not available in earlier releases.

## [0.1.4] - 2026-11-11

### Fixed

- DeepSeek Harness 0.2.2-rc.1 refused to install or load the plugin, because the `engines.dsh` range stopped before 0.2.2. The range is now `>=0.2.1-rc.3 <0.2.3-0`. The `@deepseek-ai/cordis` peer accepts `~4.0.5 || ~4.1.0` and `@deepseek-ai/schemastery` accepts `~3.18.5 || ~3.19.0`, matching what DSH 0.2.1 and 0.2.2 ship. The 0.2.2 SDK changes are additive, so there are no functional changes.

### Changed

- Tests now run against the DSH 0.2.2-rc.1 SDK, cordis 4.1.0, and schemastery 3.19.0.

## [0.1.3] - 2026-11-04

### Fixed

- DeepSeek Harness 0.2.1-rc.5 refused to install or load the plugin: the `@deepseek-ai/dsh-*` peer dependencies were pinned to exactly `0.2.1-rc.3`, and DSH requires every such peer to match its running version. The plugin now declares `engines.dsh` `>=0.2.1-rc.3 <0.2.2-0`, which DSH checks instead of the peers, and the peers use the same range. 0.2.1-rc.5 ships the same SDK code as 0.2.1-rc.3, so there are no functional changes.

## [0.1.2] - 2026-10-28

### Fixed

- Credential time fields are validated strictly. A token response whose `expires_in` is not a positive finite number (including `0`, negative values, and `1e999`, which JSON parses as `Infinity`) is rejected as malformed, so it is never saved as a session.
- A stored session whose `expiresAt` is not a positive finite number, or whose `earliestRefreshAt` is present but not a finite number, is treated as malformed: the plugin reports it as signed out instead of using its token.

## [0.1.1] - 2026-10-28

First release published from GitHub Actions through npm Trusted Publishing, with provenance. No functional changes.

### Changed

- README (English and Chinese) documents the GitHub Release assets and how to verify them (`sha256sum -c SHA256SUMS`), and notes that 0.1.0 was published manually without provenance.
- `pnpm pack:verify` builds the tarball with `npm pack`, matching how releases are packed.

## [0.1.0] - 2026-10-28

First release. Compatible with DeepSeek Harness 0.2.1-rc.3.

### Added

- `openai-siwc` LLM provider for DeepSeek Harness using OpenAI Sign in with ChatGPT (ChatGPT plan usage for open-source clients).
- Sign-in through `/siwc login [new]`: dynamic client registration, `127.0.0.1` loopback callback, PKCE S256, state and nonce, ID token validation against the published JWKS, plan-usage scope check; the issued client id is kept across a failed code exchange.
- Credentials in the DSH credential store with cross-process serialized refresh; `/siwc logout` revokes the session remotely.
- Streaming inference over the Responses API (`store: false`, `stream: true`), tool calls in a namespace, multi-turn history, error mapping per the official recovery guidance.
- Model capabilities from the account catalog: input modalities, context window, and reasoning efforts (limited to values the API accepts); inline image input with DSH's image-offload budget.
- `/siwc status` and `/siwc models` diagnostics with redaction.

[Unreleased]: https://github.com/HackForJoy/dsh-openai-siwc/compare/v0.1.5...HEAD
[0.1.5]: https://github.com/HackForJoy/dsh-openai-siwc/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/HackForJoy/dsh-openai-siwc/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/HackForJoy/dsh-openai-siwc/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/HackForJoy/dsh-openai-siwc/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/HackForJoy/dsh-openai-siwc/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/HackForJoy/dsh-openai-siwc/releases/tag/v0.1.0
