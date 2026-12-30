# dsh-openai-siwc

[English](README.md) | 中文

为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）提供的 LLM provider 插件。它通过 OpenAI 官方的 **Sign in with ChatGPT —— 面向开源客户端的 ChatGPT plan usage** 机制（SIWC），让 DSH 使用你的 ChatGPT 账号和套餐额度调用模型。

> 这是社区插件，**与 OpenAI、DeepSeek 均无隶属或背书关系**。
> 协议实现只以官方文档为依据：<https://developers.openai.com/siwc/token-sharing-open-source/sign-in>（详见 [`docs/research/openai-siwc-protocol.md`](docs/research/openai-siwc-protocol.md)）。

> **独立维护的分支（fork）。** 本仓库基于原插件 [@hackforjoy/dsh-openai-siwc](https://github.com/HackForJoy/dsh-openai-siwc)（由 kai-xx 与贡献者开发）继续开发，现由 [denebwang](https://github.com/denebwang) 自行维护。与上游不同的修复和功能记录在 [CHANGELOG.md](CHANGELOG.md)。为兼容已有 profile，包名继续使用 `@hackforjoy/dsh-openai-siwc`，插件 id 继续使用 `openai-siwc`；此后安装与升级均以本 fork 的 `main` 分支为准。

它**不是**下面这两样东西：

- 不是传统的 Codex OAuth（DSH 内置的 `openai-codex` provider 用的是那种）；
- 不是 OpenAI API Key provider。它不会把 SIWC token 当作 API key，也不会在失败时切换到其他计费方式。

## 使用条件

- OpenAI 官方说明：ChatGPT plan usage 面向**合格的 ChatGPT Plus / Pro 用户**，适用于开源、本地运行的应用。不符合资格的账号（例如 ChatGPT Free）在登录的换码阶段就会被拒绝（`invalid_grant`）。
- 兼容性：DSH `^0.3.0-rc.5 || ^0.4.0-rc.1`，分别搭配 Cordis 4.2/4.3 和 Schemastery 3.20/3.21。请使用 DSH 支持的 Node.js 版本（插件最低要求为 22）。插件 0.4.2 已在两个基线 SDK 上通过类型检查和模拟 OpenAI 服务测试。设置页优先使用 `remote:openaiSiwc`，在 DSH 0.3 上回退到旧服务键，无需迁移配置。
- Plus 用户的 5 小时用量上限在所有使用 ChatGPT plan 的应用间共享。用量与授权管理：<https://chatgpt.com/settings/usage>。

## 安装

本 fork 直接从 GitHub 的 `main` 分支安装。安装时包的 `prepare` 脚本会编译 `lib/`，不依赖预构建的 tarball。使用 DSH 自带的 CLI 安装到某个 profile（会自动写入该 profile 的 `dependencies` 和 `dsh.profile.bundles`）：

```sh
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"   # macOS 示例；请换成你的 DSH CLI 路径
"$DSH" plugin --profile <profile> add "github:denebwang/dsh-openai-siwc#main"
```

在 Windows 上，DSH Desktop 提供的 CLI 包装脚本通常位于 `%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd`。在 DSH Desktop 的 **插件（Plugins）→ 添加插件（Add plugin）** 中填写 `github:denebwang/dsh-openai-siwc#main` 即可。需要固定到具体构建时，把 `main` 换成一个完整的提交哈希。

然后启动该 profile（例如 `"$DSH" <profile>`）。插件随包提供的 `cordis.patch.yml` 会以 id `openai-siwc` 挂载插件。

- 建议先装进一个独立的测试 profile，甚至独立的 `DSH_HOME`（例如 `DSH_HOME=~/.dsh-siwc-test`），不要直接改日常使用的 profile。
- pnpm 会提示缺少 `@deepseek-ai/*` peer 依赖，这是正常的：这些包由 DSH 宿主提供（DSH 官方的第三方插件 `dsh-subagent-codex` 也是这样）。
- **升级**：通过 **插件 → 插件市场 → 已安装** 从本 fork 的 `main` 分支更新，或重新执行上面的 CLI `add` 命令后重启 DSH。不要为本 fork 安装 npm 上的 `@hackforjoy/dsh-openai-siwc`：那个 npm 包属于原项目，不包含本 fork 的改动。Git 地址中写有 `#main` 时，只要 `main` 出现新提交，插件市场就会提供更新；如果希望跟随默认分支、仅在版本号提升时更新，可以省略 `#main`。已有的 `link:`、`file:` 或 npm 安装需要替换成这个 Git 地址，才能接收市场的更新。
- pnpm 会拦截 Git 依赖的构建脚本，首次安装可能被停下并要求授权；允许这个包的构建脚本后重试即可。从 Git 安装会下载编译 Host 输出所需的开发依赖，因此需要网络访问，并且构建过程中要能执行 `pnpm` 命令。

从源码安装请见下文"开发"一节。

## 配置（可选）

在 profile 的 `cordis.patch.yml` 中按 id 覆盖：

```yaml
- id: openai-siwc
  name: '@hackforjoy/dsh-openai-siwc'
  config:
    defaultContextWindow: 128000     # 仅用于目录中没有给出 context_window 的模型
    models:
      some-model-slug:
        contextWindow: 200000        # 按模型覆盖
    hiddenModels:
      - model-slug-to-hide
      - another-model-slug         # 精确模型 ID；修改无需重启即可生效
    retryPolicy:                   # 实时生效的请求重试策略（由 dsh-llm-retry 执行）
      mode: normal                 # 或 "always"
      maxRetries: 5                # 默认最多自动重试 5 次
      retryableCodes:              # 默认包含 SIWC_SHARING_LIMIT 和 QUOTA
        - EMPTY_RESPONSE
        - INVALID_TOOL_ARGUMENTS
        - RATE_LIMIT
        - SERVER
        - TIMEOUT
        - TRANSPORT
        - SIWC_SHARING_LIMIT
        - QUOTA
      backoff:
        initialDelayMs: 1000       # 默认初始退避 1000 ms
        maxDelayMs: 30000          # 默认最大退避 30000 ms（normal 模式下也是 Retry-After 上限）
        jitterRatio: 0.1           # 默认抖动比例 0.1
    errorLogging: true               # 将脱敏的请求错误记录到本地
    streamIdleTimeoutMs: 300000      # 流式响应允许的最长静默时间
    maxRequestImageBytes: 20971520   # 单个请求的 base64 图片上限，超出时由 DSH 卸载最早的图片
```

`hiddenModels` 是一份实时生效的精确模型 ID 列表，这些模型会从此提供商向 DSH 广告的目录中移除。隐藏后，它们不再作为新选择出现在 DSH 模型选择器中。DSH 会在目录条目消失时保留已经选中的模型，因此现有会话若已使用某个隐藏模型，仍可继续用它发送；隐藏是可见性过滤，不是强制请求拦截。非 GUI 调用仍可按精确 ID 解析和推理。匹配在去除首尾空白后按精确值进行，不支持通配符；`/siwc models` 会显示完整账号目录并标记已被隐藏的条目。通过此配置或 Plugins 页面修改后无需重启插件即可生效，并会通知 DSH 更新模型目录。下方设置页编辑的是同一份列表。

OpenAI 端点**不可配置**（防止 token 被发往其他地址）。

## 设置页

在 DSH Web 界面打开 **设置 → OpenAI SIWC**。页面会显示当前 ChatGPT 账号、是否已授予套餐用量权限，以及最近一次登录失败或模型列表错误。你可以在这里使用 **使用 ChatGPT 登录**、**重新登录**、**使用其他账号**（等同于 `/siwc login new`），或在确认后 **退出登录**。**重新登录** 会复用当前已登录账号的已保存注册；退出后，默认登录会复用最近一次保存的账号。**使用其他账号** 会注册另一个 ChatGPT 账号，而不是复用已保存的注册。

**套餐额度** 卡片会明确显示 **不可用**。OpenAI 目前只对 SIWC 开放 `/v1/models` 和 `/v1/responses` 两个公开接口，没有提供受支持的方式来读取 ChatGPT 套餐的剩余额度或重置时间。此页面不会调用未公开的 ChatGPT 后端接口、借用其他应用的 Codex 凭据，也不会估算数字。点击 **在 ChatGPT 中查看用量** 可打开官方用量页。支持的接口约定和用量上限错误请见 OpenAI 的[模型与推理](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference)与[错误与恢复](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery)文档。

**请求重试** 卡片可直接查看并修改 `retryPolicy`（重试模式、最大重试次数、`SIWC_SHARING_LIMIT` / `QUOTA` 与其他可重试错误码、退避等待时间，以及恢复默认），保存后通过 DSH 的 ConfigEditor 持久化并实时生效，无需重启 DSH。

**模型过滤** 卡片会列出当前已登录账号的 `/v1/models` 返回的模型（包括当前已隐藏的模型），每个模型有 **隐藏** 复选框。点击 **保存过滤设置** 会通过 DSH 的 ConfigEditor 把选择持久化到插件的 `hiddenModels` 设置；**重置** 会放弃未保存的更改。已配置但不在当前账号目录中的隐藏 ID 会单独列出，方便重新显示。保存后会通知 DSH 更新模型目录，无需重启插件。如果当前配置不提供插件配置编辑，此卡片为只读；未登录时会显示登录提示和已保存的隐藏 ID。

## 登录

主要入口是 **设置 → OpenAI SIWC**。从页面登录会打开**系统浏览器**，并在回调完成后更新页面。

1. 打开 **设置 → OpenAI SIWC**，点击 **使用 ChatGPT 登录**。如果已经登录，可以使用 **重新登录** 或 **使用其他账号**（对应 `/siwc login new`）。
2. 插件会打开**系统浏览器**（官方要求）。在浏览器中登录 ChatGPT，确认 agent 名称（"DSH OpenAI SIWC"），并**允许使用 ChatGPT plan**。
3. 浏览器回到 `http://127.0.0.1:<随机端口>/auth/callback`，显示 "Sign-in finished" 后即可关闭；设置页会更新为 **已登录** 并显示账号邮箱。

同一个流程也可以通过斜杠命令使用：在**会话中**执行 `/siwc login`（或 `/siwc login new`）。DSH 首页的空白输入框不会显示命令输出。授权链接只交给浏览器，不会出现在设置页、命令输出或会话日志中。如果没有授予 plan usage 权限，插件会保留登录状态，但推理请求会报 `SIWC_PLAN_USAGE_DISABLED`。重新登录并允许即可。

## 使用

- 在模型选择器中选择 **ChatGPT plan (Sign in with ChatGPT)** 下的模型。模型列表来自你账号的 `GET /v1/models`（只显示 `visibility: "list"` 的模型），减去 **设置 → OpenAI SIWC → 模型过滤** 或 `hiddenModels` 隐藏的模型，换账号后会刷新。
- 支持文本、流式输出、多轮对话、工具调用（工具被包进名为 `dsh` 的 namespace，这是官方要求）、图片输入和推理强度选择。模型能力（输入类型、上下文窗口、推理档位）都来自账号的模型目录，不做猜测。
- 斜杠命令（需要 DSH 加载 commands 服务）：
  - `/siwc login [new]`：登录（见上文）；
  - `/siwc status`：登录状态、plan usage 状态、授予的 scope、token 剩余时间、最近一次登录失败和模型列表错误（不显示任何 token）；
  - `/siwc models`：实时拉取当前账号的模型列表；已从 DSH 模型选择器隐藏的条目会被标记；
  - `/siwc logout`：登出（见下文）。

### 与其他 provider 的行为差异

| DSH 参数 | 行为 | 原因 |
|---|---|---|
| `temperature` | **报错** `UNSUPPORTED_PARAMETER` | 官方禁止该字段；静默丢弃会改变输出 |
| `stop` | **报错** `UNSUPPORTED_PARAMETER` | Responses API 没有 stop 序列 |
| `reasoningEffort` | 映射为 `reasoning.effort` | 可选档位来自账号模型目录，并与 API 允许的值取交集（例如目录中的 `ultra` 不被 API 接受，会被去掉）。选择 Default 时使用服务端自己的默认值 |
| `maxTokens` | **不发送**，记录一次日志 | 官方禁止 `max_output_tokens`。DSH 的 compaction 和会话标题总会带上它；它只是上限，忽略不影响正确性 |
| 图片输入 | 目录声明支持图片的模型：以内联 data URL 发送（含工具结果中的图片）；纯文本模型：用文本占位符代替 | 单个请求默认最多 20 MiB base64 图片（`maxRequestImageBytes`），超出时由 DSH 卸载最早的图片 |
| 推理内容回放 | 选择非 `none` 的推理强度时，同一账号注册与模型会回放加密推理条目；摘要文本不回放 | 在 `store:false` 下跨轮保持推理状态 |

## 登出

在 **设置 → OpenAI SIWC** 点击 **退出登录** 并确认页面内的提示，或在会话中执行 `/siwc logout`。

依次执行：停止使用 token → 向 OpenAI 撤销 refresh token（失败时重试）→ 删除本地 token。已注册的 client_id 和本机 host id 会保留，下次登录时复用。如果撤销未能确认，插件会明确提示，此时可以在 ChatGPT 设置中手动断开该 app。

> 在 DSH 设置中直接删除 `openai-siwc/session` 记录**只做本地删除，不会远程撤销**。

## 卸载

1. 先执行 `/siwc logout`（撤销远程会话）；
2. 执行 `"$DSH" plugin --profile <profile> remove @hackforjoy/dsh-openai-siwc`，然后重启 DSH；
3. 卸载**不会**自动删除凭证记录（DSH 的设计）。如需彻底清理，请在 DSH 设置中删除 `openai-siwc/session` 和 `openai-siwc/registry`。删除 registry 后，下次登录会注册一个新的 client 和 host id。

## 凭证存储

凭证存放在 DSH 凭证存储中（默认 `~/.dsh/.credentials.yaml`，权限 `0600`，原子写入），包括两条记录：

- `openai-siwc/registry`：本机 host id（`urn:uuid:…`）以及已注册账号（client_id、sub、email）；
- `openai-siwc/session`：当前账号的 access/refresh/ID token、授予的 scope 和过期时间。

刷新在 DSH 的跨进程独占写入中执行，多个 DSH 进程不会争用同一个轮换的 refresh token。安全设计见 [`docs/security/threat-model.md`](docs/security/threat-model.md)；漏洞报告方式见 [SECURITY.md](SECURITY.md)。

## 常见问题

| 现象 / 错误码 | 原因与处理 |
|---|---|
| `MISSING_CREDENTIAL` | 未登录。在 **设置 → OpenAI SIWC** 点击 **使用 ChatGPT 登录**，或执行 `/siwc login` |
| `SIWC_PLAN_USAGE_DISABLED` | 登录时没有授予 plan usage。请在设置页重新登录，或执行 `/siwc login` 并允许 |
| 登录报 `invalid_grant` | 最常见的原因是账号不是 Plus/Pro（Free 账号会在换码这一步被拒绝）。升级后重新执行 `/siwc login`，插件会复用已保留的 client ID |
| "Could not open the system browser" | 插件无法启动系统浏览器（例如在无图形界面的环境中）；本插件只支持在本机运行 |
| 登录报 "declined in the browser" | 在浏览器中拒绝了授权。可以重新登录并允许，或改用其他 provider（例如你自己的 API key） |
| 登录报 "Registration incomplete" | 回调中没有颁发的 client_id。重新登录 |
| 登录报 "ID token failed validation" | ID token 未通过签名或 claim 校验，插件拒绝保存。检查系统时间后重试 |
| `SIWC_INVALID_PROMPT`（`invalid_prompt`） | OpenAI 拒绝了提示词。请结合上游详情检查请求和上下文，修改后再提交。不会自动重试。 |
| `SIWC_SHARING_LIMIT`（`subscription_sharing_usage_limit_exceeded`） | OpenAI 返回了订阅共享用量限制（不代表套餐已用尽）。默认按 `retryPolicy` 自动重试最多 5 次（`1s`–`30s` 指数退避，可实时配置）。若多次重试后仍失败，请在 <https://chatgpt.com/settings/usage> 核对相应周期。 |
| `QUOTA`（`insufficient_quota` 等额度耗尽错误） | OpenAI 返回了额度或用量限制。默认按 `retryPolicy` 自动重试最多 5 次（可实时配置）。若多次重试后仍失败，请在 <https://chatgpt.com/settings/usage> 核对用量。 |
| `SIWC_NOT_ELIGIBLE` | 该用户、workspace 或策略不支持 plan usage。不会重试 |
| `SIWC_UNSUPPORTED_CAPABILITY` | 请求中包含不支持的输入、工具或模型；错误信息里的 `param=` 指出了具体是哪一项 |
| `AUTH`（401） | token 或权限未被接受。先执行 `/siwc status`；只有当会话确认已被撤销时才需要重新登录 |
| `SERVER`（503，或流中的 `server_error` / `service_unavailable_error`） | 临时故障；错误消息保留提供方的 `type=` 和详情，DSH 会按重试策略重试，凭证会保留 |
| `RATE_LIMIT`（流中的 `rate_limit_exceeded`） | 临时限流；DSH 会按重试策略重试 |
| `SIWC_UNCLASSIFIED_ERROR` | 流式终端错误的载荷中没有可识别的错误码或 HTTP 状态。错误消息保留脱敏后的载荷摘要和 request id；不会自动重试 |
| `TRANSPORT`："stream ended before response.completed" | 连接中断，可以重试 |
| 模型列表为空 | 未登录，或拉取失败；`/siwc status` 会显示最近一次错误 |

所有错误消息都包含可用的 HTTP 状态、提供方的错误 code/type、OpenAI 的 request id（如果有）和脱敏后的提供方详情，但不包含任何 token。

### 请求诊断

在 **设置 → OpenAI SIWC → 请求诊断** 中点“刷新”，或运行 `/siwc status`。页面摘要显示插件加载或登录凭据更新后的最近一次失败，不表示仍在受限。应用限额 100% 只是允许该应用最多使用每周用量的 100%，不会预留额度、提高套餐总限额或自动启用付费额度。详见 [OpenAI 的用量说明](https://help.openai.com/zh-hans-cn/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites)。

`errorLogging` 默认开启。模型列表或推理请求首次失败后创建 `$DSH_HOME/state/openai-siwc/errors.jsonl`（默认为 `~/.dsh/state/openai-siwc/errors.jsonl`）。每行一条，包含 UTC 时间、接口、可用的模型、请求 ID、实际 HTTP 状态、流事件和流内状态、上游错误码和类型、脱敏的原始错误字段，以及服务端提供的部分限额和重试响应头。HTTP 200 仅说明流已建立，不代表流最终成功。通用限流响应头不等于订阅额度。`original` 中的原始消息最多保留 16,384 个字符，摘要上限为 500。不会收集请求正文、正常模型输出、全部请求头或 OAuth 交换记录。上游错误可能回显敏感片段，转发前请检查。单文件 2 MiB，另保留一份 `.1` 备份。设置 `errorLogging: false` 可停写，不会删除已有文件；写入异常也不会覆盖原始错误。

## 开发

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck   # tsc --noEmit（含测试）
pnpm test        # vitest：单元测试 + 集成测试（真实的 DSH 服务 + 本地 mock OpenAI）
pnpm build       # 输出到 lib/
pnpm pack:verify # 打包并输出 SHA-256，用于校验构建产物
```

从源码安装到 DSH：`"$DSH" plugin --profile <profile> add "file:/绝对路径/hackforjoy-dsh-openai-siwc-<版本>.tgz"`。版本号不变时重新安装，需要先 `remove` 再 `add`。

设置页是包根目录的 `client.js`，是供 DSH 已安装 Client 模块加载器直接使用的浏览器 JavaScript，无需打包；它调用的 Host 操作位于 `src/remote.ts`。

集成测试会挂载真实的 `@deepseek-ai/dsh-llm`、`dsh-authorization`、`dsh-credentials-local`、`dsh-attachment-local`（全部写在临时目录），并对接 `tests/helpers/mock-openai.ts`。这个 mock 严格实现官方协议：校验 PKCE，强制 `redirect_uri`/`resource`/`client_id` 一致，refresh token 轮换并拒绝重用，拒绝禁用字段，并模拟线上实测到的行为（SSE 不带 `Content-Type`、`x-oai-request-id`）。测试会把 `DSH_HOME` 指向临时目录，绝不触碰真实的 `~/.dsh`。

旧版文档中提到的 GitHub Release、npm 发布和校验文件属于原项目 [HackForJoy/dsh-openai-siwc](https://github.com/HackForJoy/dsh-openai-siwc/releases)，不包含本 fork 的改动。本 fork 从自己的 `main` 分支分发，版本历史见 [CHANGELOG.md](CHANGELOG.md)。

贡献方式见 [CONTRIBUTING.md](CONTRIBUTING.md)，变更记录见 [CHANGELOG.md](CHANGELOG.md)。

## 验收状态与限制

- **真实环境验收（DSH 0.2.1-rc.3，具备资格的 ChatGPT 账号）**：登录、退出后再次登录、模型列表、流式文本、多轮对话、工具调用往返、令牌刷新与轮换、推理强度、图片输入、登出与远程撤销均已通过；日志与会话文件中没有 token。
- **DSH 0.3.0-rc.2 兼容性**：已通过 0.3.0-rc.2 SDK 的类型检查和测试；在 Windows 上只有原有的“凭据文件仅属主可读”断言失败，该断言在 Windows 上无法成立。未在 0.3.0 上重新进行真实服务验收。
- **DSH 0.3.0-rc.2 的设置页与模型过滤**：已安装的 Client 注册了 **设置 → OpenAI SIWC** 及其导航图标。Host 操作通过集成测试，覆盖登录、保存账号的选择、取消、登出、额度不可用状态、远程撤销未确认的警告、模型过滤读取与保存，以及不泄露 token，其中包含通过真实 Host Gateway 调用本地 mock OpenAI 服务的测试。Client 契约测试使用真实 Typert registry 校验全部五个 Remote 描述符。已在运行中的 desktop profile 中打开页面并在深色主题下完成视觉检查：模型过滤列出了账号的实时模型；勾选 **隐藏** 后 **保存过滤设置** 可用并显示未保存提示；保存后显示成功提示，并通过 ConfigEditor 将隐藏 ID 写入 profile 的 `hiddenModels`；重新显示该模型并再次保存后，已恢复为空隐藏列表。未单独在输入区模型选择器中目视确认该模型已被移除；浅色主题、屏幕阅读器导航，以及从页面向真实 OpenAI 服务完成端到端登录未在当前环境中验证。
- 尚未在真实环境验证：`/siwc login new` 添加第二个账号、`IMAGE_OFFLOAD_REQUIRED` 的真实触发（服务端的图片上限未公布）。
- 官方文档未明确、通过真实环境确认的事项见 [`docs/research/openai-siwc-protocol.md` §16](docs/research/openai-siwc-protocol.md)。
- 只支持单个活动账号（可以保存多个账号并在登录时选择）。
- 架构决策见 [`docs/adr/ADR-001-siwc-provider-plugin.md`](docs/adr/ADR-001-siwc-provider-plugin.md)。

## 许可证

MIT，见 [LICENSE](LICENSE)。
