# dsh-openai-siwc

English | [中文](README.zh.md)

An LLM provider plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH). It uses OpenAI's official **Sign in with ChatGPT — ChatGPT plan usage for open-source clients** (SIWC) so DSH can call models with your ChatGPT account and plan.

> This is a community plugin. It is **not affiliated with or endorsed by OpenAI or DeepSeek**.
> The protocol is implemented strictly from the official documentation: <https://developers.openai.com/siwc/token-sharing-open-source/sign-in> (see [`docs/research/openai-siwc-protocol.md`](docs/research/openai-siwc-protocol.md)).

> **Independently maintained fork.** This repository is based on the original [@hackforjoy/dsh-openai-siwc](https://github.com/HackForJoy/dsh-openai-siwc) plugin by kai-xx and contributors, and is maintained independently by [denebwang](https://github.com/denebwang). Fixes and features that differ from upstream are recorded in [CHANGELOG.md](CHANGELOG.md). The package name `@hackforjoy/dsh-openai-siwc` and provider id `openai-siwc` are kept for compatibility with existing profiles; future installations and upgrades use this fork's `main` branch.

It is **not**:

- traditional Codex OAuth (what DSH's built-in `openai-codex` provider uses);
- an OpenAI API key provider. It never treats a SIWC token as an API key and never falls back to another billing path when a request fails.

## Requirements

- Per OpenAI, ChatGPT plan usage is for **eligible ChatGPT Plus / Pro users** in open-source, locally run apps. An ineligible account (for example ChatGPT Free) is refused during sign-in, at the code exchange (`invalid_grant`).
- Compatibility: DSH `^0.3.0-rc.5 || ^0.4.0-rc.1` with Cordis 4.2/4.3 and Schemastery 3.20/3.21 respectively. Use a Node.js version supported by DSH (plugin minimum: 22). Version 0.4.2 was typechecked and tested against both SDK baselines with mock OpenAI endpoints. The settings page prefers `remote:openaiSiwc` and falls back to the DSH 0.3 service key. No profile changes are required.
- For Plus users, the five-hour usage limit is shared across every app that uses the ChatGPT plan. Manage usage and app access at <https://chatgpt.com/settings/usage>.

## Install

This fork is installed from its `main` branch on GitHub. Its `prepare` script compiles `lib/` during installation, so no prebuilt tarball is required. Install into a profile with the DSH CLI (it records the plugin in the profile's `dependencies` and `dsh.profile.bundles`):

```sh
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"   # macOS example; point at your DSH CLI
"$DSH" plugin --profile <profile> add "github:denebwang/dsh-openai-siwc#main"
```

On Windows, the DSH Desktop CLI wrapper is typically `%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd`. On the DSH Desktop **Plugins** page, enter `github:denebwang/dsh-openai-siwc#main` in **Add plugin**. Replace `main` with a full commit hash to pin an exact build.

Then start the profile (for example `"$DSH" <profile>`). The bundled `cordis.patch.yml` mounts the plugin under the id `openai-siwc`.

- Consider trying it in a separate profile, or even a separate `DSH_HOME` (e.g. `DSH_HOME=~/.dsh-siwc-test`), before adding it to the profile you use every day.
- pnpm warns about missing `@deepseek-ai/*` peer dependencies. That is expected: the DSH host provides them (DSH's own third-party plugin `dsh-subagent-codex` works the same way).
- **Upgrade**: update from this fork's `main` branch through **Plugins → Plugin Market → Installed**, or rerun the CLI `add` command above and restart DSH. Do not use `@hackforjoy/dsh-openai-siwc` from npm for this fork: the npm package belongs to the original project and does not contain this fork's changes. With `#main` in the Git spec, the plugin market offers an update whenever `main` receives a new commit (install without `#main` to follow the default branch with version-gated updates). An existing `link:`, `file:`, or npm install must be replaced with this Git spec to receive market updates.
- pnpm may stop the first attempt because it blocks Git dependency build scripts; allow this package's build scripts and retry. A Git install downloads the development dependencies used to compile the Host output, so it needs network access and a `pnpm` command available to the build.

To install from source, see [Development](#development).

## Configuration (optional)

Override by id in the profile's `cordis.patch.yml`:

```yaml
- id: openai-siwc
  name: '@hackforjoy/dsh-openai-siwc'
  config:
    defaultContextWindow: 128000     # only for models whose catalog entry has no context_window
    models:
      some-model-slug:
        contextWindow: 200000        # per-model override
    hiddenModels:
      - model-slug-to-hide
      - another-model-slug         # exact model ids; changes apply live
    retryPolicy:                   # live provider retry policy (executed by dsh-llm-retry)
      mode: normal                 # or "always"
      maxRetries: 5                # default 5 bounded retries
      retryableCodes:              # defaults include SIWC_SHARING_LIMIT and QUOTA
        - EMPTY_RESPONSE
        - INVALID_TOOL_ARGUMENTS
        - RATE_LIMIT
        - SERVER
        - TIMEOUT
        - TRANSPORT
        - SIWC_SHARING_LIMIT
        - QUOTA
      backoff:
        initialDelayMs: 1000       # default 1000 ms
        maxDelayMs: 30000          # default 30000 ms (also caps Retry-After in normal mode)
        jitterRatio: 0.1           # default 0.1
    errorLogging: true               # write redacted request errors locally
    streamIdleTimeoutMs: 300000      # longest silence tolerated on an open stream
    maxRequestImageBytes: 20971520   # base64 image budget per request; DSH offloads the oldest images beyond it
```

`hiddenModels` is a live list of exact model ids to omit from the catalog this provider advertises to DSH. Hidden models are no longer offered for new selection in the DSH model picker. DSH preserves an already-selected model when its catalog entry disappears, so an existing session that already uses a hidden model can keep sending with it; hiding is a visibility filter, not a hard request block. Core resolution and streaming also still accept an exact id from a non-GUI caller. Matching is exact after trimming whitespace, not a wildcard; `/siwc models` shows the full account catalog and marks hidden entries. Changes through this config or the Plugins page apply without restarting the plugin and announce the updated catalog. The settings page below edits the same list.

The OpenAI endpoints are **not configurable**, so a tampered configuration cannot send tokens elsewhere.

## Settings page

Open **Settings → OpenAI SIWC** in the DSH Web GUI. The page shows the current ChatGPT account, whether plan usage was granted, and any last sign-in or model-list error. From there you can **Sign in with ChatGPT**, **Sign in again**, **Use another account** (equivalent to `/siwc login new`), or **Sign out** after confirming. **Sign in again** reuses the saved registration of the account currently signed in; when signed out, the default sign-in reuses the most recently saved account. **Use another account** registers another ChatGPT account instead of reusing a saved registration.

The **Plan balance** card shows **Unavailable** on purpose. OpenAI's SIWC contract currently exposes only the public `/v1/models` and `/v1/responses` endpoints; it provides no supported way to read a remaining ChatGPT plan balance or reset time from these sign-ins. This page does not call undocumented ChatGPT backend endpoints, borrow another app's Codex credentials, or estimate a number. Use **View usage in ChatGPT** to open the official usage page. See OpenAI's [models and inference](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference) and [errors and recovery](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery) documentation for the supported contract and usage-limit errors.

The **Request retry** card on **Settings → OpenAI SIWC** lets you view and live-edit `retryPolicy` directly (mode, max retries, `SIWC_SHARING_LIMIT` / `QUOTA` and other retryable error codes, backoff delays, and restore defaults) through DSH's ConfigEditor without restarting DSH.

The **Model filter** card lists the models returned by the signed-in account's `/v1/models`, including models already hidden, with a **Hide** checkbox for each. Choose **Save filter** to persist the selection through DSH's ConfigEditor to the plugin's `hiddenModels` setting; **Reset** discards unsaved changes. Configured hidden ids that are not in the current account's catalog are listed separately so they can be shown again. Saving announces the updated catalog to DSH and does not restart the plugin. If this profile does not expose plugin configuration editing, the card is read-only; signed out, it shows a sign-in hint and any saved hidden ids.

## Sign in

The primary entry is **Settings → OpenAI SIWC**. Signing in from the page opens your **system browser** and updates the page when the callback finishes.

1. Open **Settings → OpenAI SIWC** and click **Sign in with ChatGPT**. If you are already signed in, use **Sign in again** or **Use another account** (`/siwc login new` is the equivalent slash command).
2. The plugin opens your **system browser** (as the official docs require). Sign in to ChatGPT, confirm the agent name ("DSH OpenAI SIWC"), and **allow ChatGPT plan usage**.
3. The browser returns to `http://127.0.0.1:<random port>/auth/callback` and shows "Sign-in finished"; the settings page updates to **Signed in** with the account email.

The same flow is available from a slash command: run `/siwc login` (or `/siwc login new`) **inside a conversation**. The empty composer on the DSH home page does not display command output. The authorization URL goes only to the browser; it never appears in the settings page, command output, or session logs. If plan usage is not granted, the plugin keeps the sign-in but requests fail with `SIWC_PLAN_USAGE_DISABLED` — sign in again and allow it.

## Usage

- Pick a model under **ChatGPT plan (Sign in with ChatGPT)** in the model picker. The list comes from your account's `GET /v1/models` (only `visibility: "list"` entries), minus models hidden by **Settings → OpenAI SIWC → Model filter** or `hiddenModels`, and refreshes when you switch accounts.
- Supported: text, streaming, multi-turn conversations, tool calls (wrapped in a namespace named `dsh`, as the docs require), image input, and reasoning effort. Model capabilities — input types, context window, reasoning levels — come from the account's model catalog; nothing is guessed.
- Slash commands (when DSH mounts the commands service):
  - `/siwc login [new]` — sign in (see above);
  - `/siwc status` — sign-in state, plan usage, granted scopes, token lifetime, the last sign-in failure and model-list error (never any token);
  - `/siwc models` — fetch the current account's model list; entries hidden from the DSH model picker are marked;
  - `/siwc logout` — sign out (see below).

### Differences from other providers

| DSH parameter | Behavior | Why |
|---|---|---|
| `temperature` | **Error** `UNSUPPORTED_PARAMETER` | Forbidden by the docs; silently dropping it would change the output |
| `stop` | **Error** `UNSUPPORTED_PARAMETER` | The Responses API has no stop sequences |
| `reasoningEffort` | Sent as `reasoning.effort` | Levels come from the account catalog, intersected with the values the API accepts (the catalog's `ultra` is rejected by the API and therefore dropped). "Default" leaves the server's own default |
| `maxTokens` | **Not sent**, logged once | The docs forbid `max_output_tokens`. DSH's compaction and session titles always pass it; it is only a cap, so omitting it does not affect correctness |
| Image input | Image-capable models (per catalog): inline data URLs, including images in tool results. Text-only models: text placeholders | At most 20 MiB of base64 images per request by default (`maxRequestImageBytes`); beyond that DSH offloads the oldest images |
| Reasoning replay | Encrypted reasoning items are replayed for the same account registration and model when a reasoning effort other than `none` is selected; summary text is not replayed | Keeps reasoning state across turns while `store: false` |

## Sign out

Use the **Sign out** button on **Settings → OpenAI SIWC** and confirm the inline prompt, or run `/siwc logout` in a conversation.

Stops using the tokens, revokes the refresh token with OpenAI (retrying on failure), then deletes the local tokens. The issued client id and this host's id are kept for the next sign-in. If revocation cannot be confirmed, the plugin says so; you can then disconnect the app in ChatGPT settings.

> Deleting the `openai-siwc/session` record in DSH settings is **local only** and does not revoke the session remotely.

## Uninstall

1. Run `/siwc logout` first (revokes the remote session);
2. `"$DSH" plugin --profile <profile> remove @hackforjoy/dsh-openai-siwc`, then restart DSH;
3. Uninstalling does **not** delete credential records (by DSH design). For a full cleanup, delete `openai-siwc/session` and `openai-siwc/registry` in DSH settings. Without the registry, the next sign-in registers a new client and host id.

## Credential storage

Credentials live in the DSH credential store (default `~/.dsh/.credentials.yaml`, mode `0600`, atomic writes) as two records:

- `openai-siwc/registry` — this host's id (`urn:uuid:…`) and registered accounts (client_id, sub, email);
- `openai-siwc/session` — the current account's access/refresh/ID tokens, granted scopes, and expiry.

Refresh runs inside DSH's cross-process exclusive write, so several DSH processes never race a rotating refresh token. See [`docs/security/threat-model.md`](docs/security/threat-model.md) for the security design and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## Troubleshooting

| Symptom / code | Cause and fix |
|---|---|
| `MISSING_CREDENTIAL` | Not signed in. Use **Settings → OpenAI SIWC → Sign in with ChatGPT** or run `/siwc login` |
| `SIWC_PLAN_USAGE_DISABLED` | Plan usage was not granted at sign-in. Sign in again from the settings page or run `/siwc login` and allow it |
| Sign-in fails with `invalid_grant` | Most often the account is not Plus/Pro (Free accounts are refused at the code exchange). After upgrading, run `/siwc login` again; the plugin reuses the client id it kept |
| "Could not open the system browser" | No system browser could be launched (e.g. a headless machine); the plugin only supports running locally |
| Sign-in reports "declined in the browser" | Authorization was declined. Sign in again and allow it, or use another provider (such as your own API key) |
| Sign-in reports "Registration incomplete" | The callback carried no issued client_id. Sign in again |
| Sign-in reports "ID token failed validation" | The ID token failed signature or claim checks and was not stored. Check the system clock and retry |
| `SIWC_INVALID_PROMPT` (`invalid_prompt`) | OpenAI rejected the prompt. Review the provider detail and conversation context before submitting a revised request. No automatic retry. |
| `SIWC_SHARING_LIMIT` (`subscription_sharing_usage_limit_exceeded`) | OpenAI reported a shared usage limit (not necessarily an empty plan). Retried automatically up to 5 times by default via DSH's `retryPolicy` (`1s`–`30s` backoff, configurable live). If retries still fail, check the applicable windows at <https://chatgpt.com/settings/usage>. |
| `QUOTA` (`insufficient_quota` / quota-exhausted errors) | OpenAI reported a quota or usage limit. Retried automatically under the default `retryPolicy` (`maxRetries: 5`, configurable live). If retries still fail, check usage at <https://chatgpt.com/settings/usage>. |
| `SIWC_NOT_ELIGIBLE` | Plan usage is unavailable for this user, workspace, or policy. Not retried |
| `SIWC_UNSUPPORTED_CAPABILITY` | The request used an unsupported input, tool, or model; `param=` in the message names it |
| `AUTH` (401) | The token or permission was not accepted. Check `/siwc status`; sign in again only after the session is confirmed revoked |
| `SERVER` (503, or a stream `server_error` / `service_unavailable_error`) | Temporary; the message keeps the provider `type=` and detail, and DSH retries per its retry policy with credentials kept |
| `RATE_LIMIT` (stream `rate_limit_exceeded`) | Temporary throttling; DSH retries per its retry policy |
| `SIWC_UNCLASSIFIED_ERROR` | A terminal stream error whose payload had no recognized code or HTTP status. The message keeps a redacted payload excerpt and the request id; it is not retried automatically |
| `TRANSPORT`: "stream ended before response.completed" | Connection interrupted; retry |
| Empty model list | Not signed in, or the fetch failed; `/siwc status` shows the last error |

Every error message includes the available HTTP status, provider error code/type, OpenAI request id, and redacted provider detail, and never a token.

### Request diagnostics

Open **Settings → OpenAI SIWC → Request diagnostics** and select **Refresh**, or run `/siwc status`. The page shows the last error since plugin load or a credential update, not a live balance. A connected-app cap of 100% only sets the highest share of weekly usage the app may consume. It does not reserve usage, increase shared limits or enable paid credits. [OpenAI explains the limits](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites).

`errorLogging` defaults to `true`. The first failed models or Responses request creates `$DSH_HOME/state/openai-siwc/errors.jsonl` (default `~/.dsh/state/openai-siwc/errors.jsonl`). One JSON line per failure includes UTC time, route, model when known, request ID, HTTP transport status, separate stream event/status, the provider code/type, original redacted error fields and selected limit / retry headers when provided. A stream opened with HTTP 200 may fail later. Never infer a particular quota window from a generic header. Error messages are limited to 16,384 characters on disk in `original` and 500 in the summary. No request bodies, normal model output, raw header dumps or OAuth exchanges are collected. Provider messages may echo sensitive fragments: review before sharing. The file rotates at 2 MiB with one `.1` backup. Disable `errorLogging` to stop future writes; existing files are retained. A write failure does not replace the original error.

## Development

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck   # tsc --noEmit (including tests)
pnpm test        # vitest: unit + integration tests (real DSH services + local mock OpenAI)
pnpm build       # output to lib/
pnpm pack:verify # pack and print the SHA-256 of the build artifact
```

Install a local build into DSH: `"$DSH" plugin --profile <profile> add "file:/absolute/path/hackforjoy-dsh-openai-siwc-<version>.tgz"`. Re-installing the same version requires `remove` then `add`.

The settings page is `client.js` at the package root. It is plain browser JavaScript for DSH's installed Client module loader and has no bundle step; the Host operations it calls live in `src/remote.ts`.

The integration tests mount the real `@deepseek-ai/dsh-llm`, `dsh-authorization`, `dsh-credentials-local`, and `dsh-attachment-local` (all on temp directories) against `tests/helpers/mock-openai.ts`. The mock implements the official protocol strictly — PKCE is verified, `redirect_uri`/`resource`/`client_id` must match, refresh tokens rotate and reuse is rejected, forbidden fields are refused — and reproduces live behavior observed on the real endpoint (SSE without `Content-Type`, `x-oai-request-id`). `DSH_HOME` points at a temp directory, so tests never touch a real `~/.dsh`.

Releases, npm publication, and release checksums described by older versions of this document belong to the original [HackForJoy/dsh-openai-siwc](https://github.com/HackForJoy/dsh-openai-siwc/releases) project and do not include this fork's changes. This fork is distributed from its `main` branch; its version history is in [CHANGELOG.md](CHANGELOG.md).

See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute and [CHANGELOG.md](CHANGELOG.md) for release notes.

## Verification status and limitations

- **Verified against the real service (DSH 0.2.1-rc.3, an eligible ChatGPT account)**: sign-in, sign-in again after logout, model list, streaming text, multi-turn, tool-call round trips, token refresh and rotation, reasoning effort, image input, logout with remote revocation; no tokens in logs or session files.
- **DSH 0.3.0-rc.2 compatibility**: typechecked and tested against the 0.3.0-rc.2 SDK. The only failing test on Windows is the pre-existing owner-only credential-mode assertion, which cannot pass on that platform. Live-service verification was not repeated on 0.3.0.
- **Settings page and model filter on DSH 0.3.0-rc.2**: the installed Client registers **Settings → OpenAI SIWC** and its navigation icon. The Host operations pass integration tests for sign-in, saved-account selection, cancellation, sign-out, the quota-unavailable state, the unconfirmed-revocation warning, model-filter reads and saves, and non-disclosure of tokens, including calls through the real Host Gateway against the local mock OpenAI server. A Client contract test validates all five Remote descriptors with the real Typert registry. The page was opened in the running desktop profile and visually checked in the dark theme: the model filter listed the account's live models; toggling **Hide** enabled **Save filter** and showed the unsaved hint; saving showed the success notice and persisted the hidden id to the profile's `hiddenModels` through ConfigEditor; and showing the model again and saving restored an empty hidden list. Omission from the composer's model picker was not separately observed, and light theme, screen-reader navigation, and an end-to-end real OpenAI sign-in from the page were not exercised in this environment.
- Not yet verified against the real service: adding a second account with `/siwc login new`; a real `IMAGE_OFFLOAD_REQUIRED` (the server's image limit is unpublished).
- Behavior the official docs leave open, as observed on the real service: [`docs/research/openai-siwc-protocol.md` §16](docs/research/openai-siwc-protocol.md).
- One active account at a time (several can be saved and chosen at sign-in).
- Architecture decisions: [`docs/adr/ADR-001-siwc-provider-plugin.md`](docs/adr/ADR-001-siwc-provider-plugin.md).

## License

MIT — see [LICENSE](LICENSE).
