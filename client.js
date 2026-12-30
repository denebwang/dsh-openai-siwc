/**
 * OpenAI SIWC settings page.
 *
 * This is a plain browser module for DSH's installed Client module loader.
 * It has no build step and imports only the browser's React table. The page
 * reads and changes state through the Host operations declared by
 * `src/remote.ts`; no credential material ever crosses into this module.
 */
window.__ModuleLoader__.load({
  id: '@hackforjoy/dsh-openai-siwc',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const {
      useCallback,
      useEffect,
      useId,
      useRef,
      useState,
      useSyncExternalStore,
    } = React;

    const PACKAGE_ID = '@hackforjoy/dsh-openai-siwc';
    const REMOTE_NAMESPACE = 'openaiSiwc';
    const SETTINGS_SECTION_ID = 'openai-siwc';
    const LOCALE_NAMESPACE = 'openai-siwc';

    const EN = {
      nav: 'OpenAI SIWC',
      title: 'OpenAI SIWC',
      subtitle: 'Sign in with your ChatGPT plan and manage the OpenAI SIWC provider.',
      refresh: 'Refresh',
      loading: 'Reading sign-in status…',
      refreshing: 'Refreshing…',
      loadError: 'Could not read the sign-in status.',
      remoteUnavailable: 'The OpenAI SIWC settings service is unavailable.',
      retry: 'Try again',
      unknownError: 'An unexpected error occurred.',
      accountGroup: 'ChatGPT account',
      accountStatus: 'Status',
      signedIn: 'Signed in',
      signedOut: 'Not signed in',
      signedOutDescription: 'Sign in with ChatGPT to use the ChatGPT plan with the OpenAI SIWC provider.',
      planUsage: 'Plan usage permission',
      enabled: 'Granted',
      disabled: 'Not granted',
      planUsageWarningTitle: 'Plan usage is not enabled',
      planUsageWarning: 'This sign-in did not grant chatgpt.tokens.use.direct. OpenAI SIWC requests will fail until you sign in again and allow plan usage.',
      signIn: 'Sign in with ChatGPT',
      signInAgain: 'Sign in again',
      signInNew: 'Use another account',
      signInHint: 'Sign-in opens ChatGPT in your system browser. Return here after completing it.',
      signingIn: 'Waiting for ChatGPT sign-in in your browser…',
      cancellingSignIn: 'Cancelling sign-in…',
      cancel: 'Cancel',
      cancelled: 'Sign-in cancelled.',
      signInSuccess: 'Signed in to ChatGPT.',
      previousRevocationWarning: 'Signed in, but ChatGPT did not confirm that the previous account session was revoked. You can disconnect this app in ChatGPT Settings to be sure.',
      signInBrowserError: 'Could not open the system browser.',
      signInFailed: 'Sign-in failed.',
      signOut: 'Sign out',
      signingOut: 'Signing out…',
      signOutSuccess: 'Signed out of ChatGPT.',
      signOutRevocationWarning: 'Signed out locally, but ChatGPT did not confirm remote revocation. You can disconnect this app in ChatGPT Settings.',
      signOutNothing: 'There was no saved sign-in to remove.',
      signOutFailed: 'Could not sign out.',
      confirmSignOut: 'Sign out of ChatGPT? This removes local tokens and tries to revoke the session.',
      keepSignedIn: 'Keep signed in',
      requestLogGroup: 'Request diagnostics',
      diagnosticsStale: 'Refresh failed. Showing the previous summary.',
      diagnosticsUpdated: 'Diagnostics updated',
      lastRequestError: 'Last request failure',
      noRequestError: 'No failures recorded since the plugin loaded or credentials changed.',
      sharingLimit: 'ChatGPT limited shared usage. This does not necessarily mean the plan is empty. Check the usage windows in ChatGPT.',
      invalidPrompt: 'OpenAI rejected the prompt. Review the request and conversation context before revising it.',
      providerDetail: 'Provider detail (redacted)',
      requestId: 'Request ID',
      logFile: 'Local error log',
      logHelp: 'Created on the first failure. The log keeps redacted error fields, not requests. Refresh this page to update the summary.',
      logFailed: 'The last error could not be saved. Check folder permissions and free disk space.',
      logDisabled: 'Saving to disk is off. Only an in-memory summary is available.',
      quotaGroup: 'Plan balance',
      remainingQuota: 'Remaining ChatGPT plan balance',
      quotaUnavailable: 'Unavailable',
      quotaUnavailableDetail: "OpenAI's Sign in with ChatGPT API does not currently expose remaining plan usage or reset times. An app cap of 100% does not increase weekly or shared plan limits.",
      usageLink: 'View usage in ChatGPT',
      lastSignInError: 'Last sign-in error',
      catalogError: 'Model list error',
      modelFilterGroup: 'Model filter',
      modelFilterDescription: 'Choose which models from this ChatGPT account appear in the DSH model picker. Hidden models stay saved and can be shown again at any time; saving updates the picker without restarting DSH.',
      modelFilterLoading: 'Reading models…',
      modelFilterLoadError: 'Could not read the model filter.',
      modelFilterCatalogError: 'Could not read this account’s model list.',
      modelFilterSignIn: 'Sign in to load the models offered by this ChatGPT account.',
      modelFilterEmpty: 'This account currently offers no models to this plugin.',
      modelFilterNotEditable: 'Model filtering is read-only in this profile because plugin configuration editing is unavailable. Set hiddenModels in this plugin’s profile configuration to change it.',
      modelFilterUnlistedTitle: 'Hidden IDs not in the account’s current model list',
      modelFilterSavedHiddenTitle: 'Saved hidden IDs',
      modelFilterHide: 'Hide',
      modelFilterShow: 'Show',
      modelFilterSave: 'Save filter',
      modelFilterReset: 'Reset',
      modelFilterSaving: 'Saving model filter…',
      modelFilterSaved: 'Model filter saved. The DSH model picker now uses the updated list.',
      modelFilterSaveFailed: 'Could not save the model filter.',
      modelFilterUnsaved: 'Unsaved changes.',
      retryGroup: 'Request retry',
      retryDescription: 'Automatically retry failed model requests at DSH agent-step boundaries (including sharing limits and quota errors). Saving applies immediately without restarting DSH.',
      retryLoading: 'Reading retry policy…',
      retryLoadError: 'Could not read the retry policy.',
      retryNotEditable: 'Retry settings are read-only in this profile because plugin configuration editing is unavailable. Set retryPolicy in this plugin’s profile configuration to change it.',
      retryMode: 'Retry mode',
      retryModeNormal: 'Bounded retries (default)',
      retryModeAlways: 'Always retry until success or cancel',
      retryMaxRetries: 'Max retries',
      retryMaxRetriesHint: 'Set to 0 to disable automatic retries.',
      retrySharingLimit: 'Retry subscription sharing limit (SIWC_SHARING_LIMIT)',
      retrySharingLimitHint: 'Retry when OpenAI returns subscription_sharing_usage_limit_exceeded.',
      retryQuota: 'Retry quota exhaustion (QUOTA)',
      retryQuotaHint: 'Retry when OpenAI returns insufficient_quota or similar usage-limit errors.',
      retryOtherCodes: 'Other retryable error codes',
      retryBackoff: 'Backoff delay',
      retryInitialDelay: 'Initial delay (ms)',
      retryMaxDelay: 'Max delay (ms)',
      retryMaxDelayHint: 'Also caps Retry-After in bounded mode.',
      retryJitterRatio: 'Jitter ratio (0–1)',
      retrySave: 'Save retry settings',
      retrySaving: 'Saving retry settings…',
      retrySaved: 'Retry settings saved and applied immediately.',
      retrySaveFailed: 'Could not save the retry settings.',
      retryReset: 'Reset',
      retryRestoreDefaults: 'Restore defaults',
      retryUnsaved: 'Unsaved changes.',
      retryInvalidInput: 'Enter valid numbers (max retries ≥ 0, 0 < initial delay ≤ max delay, jitter 0–1) and keep at least one retryable code.',
    };

    const ZH = {
      nav: 'OpenAI SIWC',
      title: 'OpenAI SIWC',
      subtitle: '使用 ChatGPT 套餐登录，并管理 OpenAI SIWC 提供商。',
      refresh: '刷新',
      loading: '正在读取登录状态…',
      refreshing: '正在刷新…',
      loadError: '无法读取登录状态。',
      remoteUnavailable: 'OpenAI SIWC 设置服务不可用。',
      retry: '重试',
      unknownError: '发生未知错误。',
      accountGroup: 'ChatGPT 账号',
      accountStatus: '登录状态',
      signedIn: '已登录',
      signedOut: '未登录',
      signedOutDescription: '使用 ChatGPT 账号登录后，即可在 OpenAI SIWC 提供商中使用 ChatGPT 套餐。',
      planUsage: '套餐用量权限',
      enabled: '已授予',
      disabled: '未授予',
      planUsageWarningTitle: '套餐用量未启用',
      planUsageWarning: '本次登录未授予 chatgpt.tokens.use.direct。OpenAI SIWC 请求会失败，请重新登录并允许套餐用量。',
      signIn: '使用 ChatGPT 登录',
      signInAgain: '重新登录',
      signInNew: '使用其他账号',
      signInHint: '登录会在系统浏览器中打开 ChatGPT。完成登录后返回此页面即可。',
      signingIn: '正在等待在浏览器中完成 ChatGPT 登录…',
      cancellingSignIn: '正在取消登录…',
      cancel: '取消',
      cancelled: '已取消登录。',
      signInSuccess: '已登录 ChatGPT。',
      previousRevocationWarning: '已登录，但 ChatGPT 未确认撤销上一个账号的会话。你可以前往 ChatGPT 设置中断开此应用以确保安全。',
      signInBrowserError: '无法打开系统浏览器。',
      signInFailed: '登录失败。',
      signOut: '退出登录',
      signingOut: '正在退出登录…',
      signOutSuccess: '已退出 ChatGPT 登录。',
      signOutRevocationWarning: '已在本地退出，但 ChatGPT 未确认远程撤销。你可以前往 ChatGPT 设置中断开此应用。',
      signOutNothing: '没有可移除的已保存登录。',
      signOutFailed: '无法退出登录。',
      confirmSignOut: '确定退出 ChatGPT 登录？这会移除本地令牌并尝试撤销会话。',
      keepSignedIn: '保持登录',
      requestLogGroup: '请求诊断',
      diagnosticsStale: '刷新失败，当前显示上一次的诊断摘要。',
      diagnosticsUpdated: '诊断已更新',
      lastRequestError: '最近一次请求失败',
      noRequestError: '插件加载或登录凭据更新后，尚未记录请求失败。',
      sharingLimit: 'ChatGPT 限制了本次共享用量，不代表套餐已用尽。请在 ChatGPT 中核对各用量周期。',
      invalidPrompt: 'OpenAI 拒绝了提示词。请检查请求内容和对话上下文，修改后再提交。',
      providerDetail: '上游错误详情（已脱敏）',
      requestId: '请求 ID',
      logFile: '本地错误日志',
      logHelp: '首次失败时创建，只保存脱敏错误信息，不保存请求正文。点击页面顶部的“刷新”更新摘要。',
      logFailed: '最近一次错误未能写入日志，请检查目录权限和磁盘可用空间。',
      logDisabled: '已关闭文件日志，仅在内存中保留最近一次失败的摘要。',
      quotaGroup: '套餐额度',
      remainingQuota: 'ChatGPT 套餐剩余额度',
      quotaUnavailable: '不可用',
      quotaUnavailableDetail: 'OpenAI 的 Sign in with ChatGPT 接口目前不提供剩余额度或重置时间查询。应用限额 100% 仅表示可使用每周用量的最高比例，不会增加总用量或取消共享限制。',
      usageLink: '在 ChatGPT 中查看用量',
      lastSignInError: '上次登录错误',
      catalogError: '模型列表错误',
      modelFilterGroup: '模型过滤',
      modelFilterDescription: '选择此 ChatGPT 账号中的哪些模型出现在 DSH 模型选择器中。隐藏的模型仍会保存，可随时重新显示；保存后无需重启 DSH，模型选择器会更新。',
      modelFilterLoading: '正在读取模型…',
      modelFilterLoadError: '无法读取模型过滤设置。',
      modelFilterCatalogError: '无法读取此账号的模型列表。',
      modelFilterSignIn: '登录后即可读取此 ChatGPT 账号提供的模型。',
      modelFilterEmpty: '此账号目前没有向该插件提供模型。',
      modelFilterNotEditable: '当前配置不支持在此页保存模型过滤设置，因为无法编辑插件配置。请在此插件的 profile 配置中设置 hiddenModels 以修改隐藏的模型。',
      modelFilterUnlistedTitle: '已隐藏但不在账号当前模型列表中的模型 ID',
      modelFilterSavedHiddenTitle: '已保存的隐藏模型 ID',
      modelFilterHide: '隐藏',
      modelFilterShow: '显示',
      modelFilterSave: '保存过滤设置',
      modelFilterReset: '重置',
      modelFilterSaving: '正在保存模型过滤设置…',
      modelFilterSaved: '模型过滤设置已保存。DSH 模型选择器已使用更新后的列表。',
      modelFilterSaveFailed: '无法保存模型过滤设置。',
      modelFilterUnsaved: '有未保存的更改。',
      retryGroup: '请求重试',
      retryDescription: '在 DSH 对话步骤失败时自动重试模型请求（包含订阅共享用量限制与额度耗尽错误）。保存后无需重启 DSH 即可生效。',
      retryLoading: '正在读取重试策略…',
      retryLoadError: '无法读取重试策略。',
      retryNotEditable: '当前配置不支持在此页保存重试设置，因为无法编辑插件配置。请在此插件的 profile 配置中设置 retryPolicy。',
      retryMode: '重试模式',
      retryModeNormal: '按次数重试（默认）',
      retryModeAlways: '持续重试直到成功或取消',
      retryMaxRetries: '最大重试次数',
      retryMaxRetriesHint: '设为 0 可关闭自动重试。',
      retrySharingLimit: '重试订阅共享用量限制（SIWC_SHARING_LIMIT）',
      retrySharingLimitHint: '遇到 subscription_sharing_usage_limit_exceeded 时自动重试。',
      retryQuota: '重试额度耗尽错误（QUOTA）',
      retryQuotaHint: '遇到 insufficient_quota 等额度耗尽错误时自动重试。',
      retryOtherCodes: '其他可重试错误码',
      retryBackoff: '退避等待时间',
      retryInitialDelay: '初始等待（毫秒）',
      retryMaxDelay: '最大等待（毫秒）',
      retryMaxDelayHint: '按次数重试模式下，超过此值的 Retry-After 将不再继续等待。',
      retryJitterRatio: '抖动比例（0–1）',
      retrySave: '保存重试设置',
      retrySaving: '正在保存重试设置…',
      retrySaved: '重试设置已保存并立即生效。',
      retrySaveFailed: '无法保存重试设置。',
      retryReset: '重置',
      retryRestoreDefaults: '恢复默认',
      retryUnsaved: '有未保存的更改。',
      retryInvalidInput: '请输入有效数值（重试次数 ≥ 0，0 < 初始等待 ≤ 最大等待，抖动 0–1），并至少保留一个可重试错误码。',
    };

    /**
     * The Client Gateway requires every parameter to declare a strict codec,
     * and the Typert registry requires strict codecs to carry a type symbol
     * and a create() factory. This page sends one boolean and one list of
     * model slugs; the Host validates the values and remains the authority
     * for every business argument.
     */
    const BOOLEAN_CODEC = {
      mode: 'strict',
      typeSymbol: 'boolean',
      create() {
        return {
          parse(value) {
            if (typeof value !== 'boolean') throw new TypeError('openai-siwc: expected a boolean');
            return value;
          },
          safeParse(value) {
            return typeof value === 'boolean'
              ? { success: true, data: value }
              : { success: false, error: new TypeError('openai-siwc: expected a boolean') };
          },
        };
      },
    };

    const STRING_ARRAY_CODEC = {
      mode: 'strict',
      typeSymbol: 'string[]',
      create() {
        const accepts = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');
        return {
          parse(value) {
            if (!accepts(value)) throw new TypeError('openai-siwc: expected an array of strings');
            return value;
          },
          safeParse(value) {
            return accepts(value)
              ? { success: true, data: value }
              : { success: false, error: new TypeError('openai-siwc: expected an array of strings') };
          },
        };
      },
    };

    const RETRY_POLICY_CODEC = {
      mode: 'strict',
      typeSymbol: 'RetryPolicyConfig',
      create() {
        const acceptsBackoff = (backoff) => {
          if (backoff === undefined) return true;
          if (!backoff || typeof backoff !== 'object' || Array.isArray(backoff)) return false;
          for (const key of ['initialDelayMs', 'maxDelayMs', 'jitterRatio']) {
            if (backoff[key] !== undefined && (typeof backoff[key] !== 'number' || !Number.isFinite(backoff[key]))) {
              return false;
            }
          }
          return true;
        };
        const accepts = (value) => {
          if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
          if (value.mode !== 'normal' && value.mode !== 'always') return false;
          if (!acceptsBackoff(value.backoff)) return false;
          if (value.mode === 'normal') {
            if (value.maxRetries !== undefined && (!Number.isInteger(value.maxRetries) || value.maxRetries < 0)) {
              return false;
            }
            if (
              value.retryableCodes !== undefined &&
              (!Array.isArray(value.retryableCodes) ||
                value.retryableCodes.some((code) => typeof code !== 'string' || code.length === 0))
            ) {
              return false;
            }
          }
          return true;
        };
        return {
          parse(value) {
            if (!accepts(value)) throw new TypeError('openai-siwc: expected a valid retryPolicy object');
            return value;
          },
          safeParse(value) {
            return accepts(value)
              ? { success: true, data: value }
              : { success: false, error: new TypeError('openai-siwc: expected a valid retryPolicy object') };
          },
        };
      },
    };

    /**
     * Minimal client-side descriptors for the Host Service in src/remote.ts.
     * Both sides speak plain JSON and the Host applies source-mode dispatch.
     * Results use the src-json mode: the Host owns their shape and this page
     * reads them only after the authenticated transport returns them.
     */
    const REMOTE_CONTRIBUTION = {
      package: PACKAGE_ID,
      descriptors: [
        {
          id: `${PACKAGE_ID}#${REMOTE_NAMESPACE}/getStatus`,
          service: REMOTE_NAMESPACE,
          namespace: REMOTE_NAMESPACE,
          method: 'getStatus',
          invocation: { kind: 'direct' },
          parameters: [],
          result: { mode: 'src-json' },
        },
        {
          id: `${PACKAGE_ID}#${REMOTE_NAMESPACE}/getModelFilter`,
          service: REMOTE_NAMESPACE,
          namespace: REMOTE_NAMESPACE,
          method: 'getModelFilter',
          invocation: { kind: 'direct' },
          parameters: [],
          result: { mode: 'src-json' },
        },
        {
          id: `${PACKAGE_ID}#${REMOTE_NAMESPACE}/login`,
          service: REMOTE_NAMESPACE,
          namespace: REMOTE_NAMESPACE,
          method: 'login',
          invocation: { kind: 'direct' },
          parameters: [
            {
              name: 'useNew',
              wire: 'useNew',
              source: 'json',
              codec: BOOLEAN_CODEC,
              strictCodec: BOOLEAN_CODEC,
            },
          ],
          cancellation: { parameter: 'signal' },
          result: { mode: 'src-json' },
        },
        {
          id: `${PACKAGE_ID}#${REMOTE_NAMESPACE}/logout`,
          service: REMOTE_NAMESPACE,
          namespace: REMOTE_NAMESPACE,
          method: 'logout',
          invocation: { kind: 'direct' },
          parameters: [],
          result: { mode: 'src-json' },
        },
        {
          id: `${PACKAGE_ID}#${REMOTE_NAMESPACE}/setHiddenModels`,
          service: REMOTE_NAMESPACE,
          namespace: REMOTE_NAMESPACE,
          method: 'setHiddenModels',
          invocation: { kind: 'direct' },
          parameters: [
            {
              name: 'hiddenModels',
              wire: 'hiddenModels',
              source: 'json',
              codec: STRING_ARRAY_CODEC,
              strictCodec: STRING_ARRAY_CODEC,
            },
          ],
          result: { mode: 'src-json' },
        },
        {
          id: `${PACKAGE_ID}#${REMOTE_NAMESPACE}/getRetryPolicy`,
          service: REMOTE_NAMESPACE,
          namespace: REMOTE_NAMESPACE,
          method: 'getRetryPolicy',
          invocation: { kind: 'direct' },
          parameters: [],
          result: { mode: 'src-json' },
        },
        {
          id: `${PACKAGE_ID}#${REMOTE_NAMESPACE}/setRetryPolicy`,
          service: REMOTE_NAMESPACE,
          namespace: REMOTE_NAMESPACE,
          method: 'setRetryPolicy',
          invocation: { kind: 'direct' },
          parameters: [
            {
              name: 'policy',
              wire: 'policy',
              source: 'json',
              codec: RETRY_POLICY_CODEC,
              strictCodec: RETRY_POLICY_CODEC,
            },
          ],
          result: { mode: 'src-json' },
        },
      ],
    };

    const CSS = `
.siwc-settings {
  display: flex;
  flex-direction: column;
  gap: 28px;
  width: 100%;
  min-width: 0;
  padding: 8px 0;
  color: var(--dsw-alias-label-primary);
  box-sizing: border-box;
}
.siwc-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  min-width: 0;
}
.siwc-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1 1 240px;
  min-width: 0;
}
.siwc-title {
  margin: 0;
  font-size: 18px;
  line-height: 28px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.siwc-subtitle {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.siwc-notices {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.siwc-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.siwc-group-title {
  margin: 0;
  font-size: 13px;
  line-height: 22px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.siwc-card {
  min-width: 0;
  padding: 0 16px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  box-sizing: border-box;
}
.siwc-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  min-width: 0;
}
.siwc-row + .siwc-row {
  border-top: 0.5px solid var(--dsw-alias-border-l1);
}
.siwc-row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}
.siwc-row-label {
  font-size: 13px;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.siwc-row-description {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.siwc-badge {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  margin-top: 1px;
  padding: 2px 8px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  white-space: nowrap;
}
.siwc-badge-success { border-color: var(--dsw-alias-state-success-primary); }
.siwc-badge-warn { border-color: var(--dsw-alias-state-warn-primary); }
.siwc-badge-neutral { border-color: var(--dsw-alias-border-l2); }
.siwc-actions {
  padding: 12px 0;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
  min-width: 0;
}
.siwc-actions-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.siwc-hint {
  margin-top: 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.siwc-filter-description {
  margin: 0;
  padding: 14px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.siwc-filter-hint {
  padding: 12px 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.siwc-filter-status {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
  min-width: 0;
}
.siwc-filter-feedback {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0 0;
  min-width: 0;
}
.siwc-filter-list {
  display: flex;
  flex-direction: column;
  margin-top: 12px;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
  min-width: 0;
}
.siwc-filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  min-width: 0;
}
.siwc-filter-row + .siwc-filter-row {
  border-top: 0.5px solid var(--dsw-alias-border-l1);
}
.siwc-filter-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}
.siwc-filter-name {
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.siwc-filter-slug {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.siwc-filter-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 18px;
  min-height: 32px;
  padding: 5px 0 5px 8px;
  cursor: pointer;
}
.siwc-filter-toggle-disabled {
  opacity: 0.55;
  cursor: default;
}
.siwc-filter-checkbox {
  width: 16px;
  height: 16px;
  margin: 0;
  flex: 0 0 auto;
  accent-color: var(--dsw-alias-brand-primary);
}
.siwc-filter-checkbox:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.siwc-filter-checkbox:disabled {
  cursor: default;
}
.siwc-filter-unlisted {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
  min-width: 0;
}
.siwc-filter-unlisted-title {
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.siwc-filter-unlisted-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}
.siwc-filter-unlisted-row .siwc-filter-slug {
  flex: 1 1 auto;
  min-width: 0;
}
.siwc-filter-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 0;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
  min-width: 0;
}
.siwc-filter-actions .siwc-hint {
  margin-top: 0;
}
.siwc-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 6px 12px;
  box-sizing: border-box;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  white-space: normal;
}
.siwc-button:hover:not(:disabled) {
  background: var(--dsw-alias-bg-overlay);
}
.siwc-button:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.siwc-button:disabled {
  opacity: 0.55;
  cursor: default;
}
.siwc-button-primary {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-brand-primary);
}
.siwc-button-primary:hover:not(:disabled) {
  background: var(--dsw-alias-bg-overlay);
}
.siwc-button-danger {
  border-color: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-label-primary);
  background: transparent;
}
.siwc-button-danger:hover:not(:disabled) {
  background: var(--dsw-alias-bg-overlay);
}
.siwc-alert {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
  padding: 10px 12px;
  box-sizing: border-box;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 20px;
}
.siwc-alert-success { border-color: var(--dsw-alias-state-success-primary); }
.siwc-alert-warn { border-color: var(--dsw-alias-state-warn-primary); }
.siwc-alert-error { border-color: var(--dsw-alias-state-error-primary); }
.siwc-alert-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 240px;
  min-width: 0;
}
.siwc-alert-title {
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.siwc-alert-text {
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.siwc-alert-action {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}
.siwc-confirm {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.siwc-confirm-text {
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}
.siwc-confirm-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.siwc-busy {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.siwc-busy-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}
.siwc-busy-label {
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}
.siwc-progress {
  position: relative;
  width: 100%;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
}
.siwc-progress-bar {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 40%;
  border-radius: inherit;
  background: var(--dsw-alias-brand-primary);
  transform: translateX(-100%);
  animation: siwc-progress 1.25s ease-in-out infinite;
}
@keyframes siwc-progress {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(350%); }
}
@media (prefers-reduced-motion: reduce) {
  .siwc-progress-bar {
    width: 100%;
    transform: none;
    animation: none;
    opacity: 0.55;
  }
}
.siwc-loading {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.siwc-diagnostics {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 0;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
  min-width: 0;
}
.siwc-diagnostic {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.siwc-diagnostic-label {
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
}
.siwc-diagnostic-message {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.siwc-log-detail {
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.siwc-log-detail summary {
  cursor: pointer;
}
.siwc-log-detail .siwc-diagnostic-message {
  white-space: pre-wrap;
}
.siwc-diagnostic-time {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.siwc-retry-control {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}
.siwc-retry-input,
.siwc-retry-select {
  min-height: 32px;
  padding: 5px 10px;
  box-sizing: border-box;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
}
.siwc-retry-input {
  width: 112px;
}
.siwc-retry-select {
  min-width: 196px;
}
.siwc-retry-input:focus-visible,
.siwc-retry-select:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.siwc-retry-input:disabled,
.siwc-retry-select:disabled {
  opacity: 0.55;
  cursor: default;
}
.siwc-retry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  width: 100%;
  margin-top: 8px;
}
.siwc-retry-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.siwc-retry-field label {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.siwc-retry-field .siwc-retry-input {
  width: 100%;
}
.siwc-retry-codes {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin-top: 8px;
}
`;

    function errorMessage(error) {
      if (error && typeof error === 'object' && typeof error.message === 'string') return error.message;
      if (typeof error === 'string') return error;
      try {
        return JSON.stringify(error);
      } catch {
        return String(error);
      }
    }

    function formatTimestamp(value) {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
    }

    function sameMembers(left, right) {
      const values = new Set(left);
      return left.length === right.length && right.every((value) => values.has(value));
    }

    const OTHER_RETRY_CODES = [
      'RATE_LIMIT',
      'SERVER',
      'TIMEOUT',
      'TRANSPORT',
      'EMPTY_RESPONSE',
      'INVALID_TOOL_ARGUMENTS',
      'MALFORMED_RESPONSE',
      'STREAM_CLOSED',
    ];

    function draftFromRetryPolicy(policy, fallbackDefaults) {
      const defaults = fallbackDefaults || {
        mode: 'normal',
        maxRetries: 5,
        retryableCodes: [
          'EMPTY_RESPONSE',
          'INVALID_TOOL_ARGUMENTS',
          'RATE_LIMIT',
          'SERVER',
          'TIMEOUT',
          'TRANSPORT',
          'SIWC_SHARING_LIMIT',
          'QUOTA',
        ],
        initialDelayMs: 1000,
        maxDelayMs: 30000,
        jitterRatio: 0.1,
      };
      const isAlways = policy && policy.mode === 'always';
      return {
        mode: isAlways ? 'always' : 'normal',
        maxRetries: String(
          !isAlways && typeof policy?.maxRetries === 'number' ? policy.maxRetries : defaults.maxRetries,
        ),
        retryableCodes: Array.isArray(policy?.retryableCodes)
          ? policy.retryableCodes.filter((code) => typeof code === 'string' && code.length > 0)
          : defaults.retryableCodes.slice(),
        initialDelayMs: String(
          typeof policy?.initialDelayMs === 'number' ? policy.initialDelayMs : defaults.initialDelayMs,
        ),
        maxDelayMs: String(typeof policy?.maxDelayMs === 'number' ? policy.maxDelayMs : defaults.maxDelayMs),
        jitterRatio: String(typeof policy?.jitterRatio === 'number' ? policy.jitterRatio : defaults.jitterRatio),
      };
    }

    function parseRetryDraft(draft) {
      if (!draft) return null;
      const initialDelayMs = Number(draft.initialDelayMs);
      const maxDelayMs = Number(draft.maxDelayMs);
      const jitterRatio = Number(draft.jitterRatio);
      if (
        !Number.isFinite(initialDelayMs) ||
        initialDelayMs <= 0 ||
        initialDelayMs > 2147483647 ||
        !Number.isFinite(maxDelayMs) ||
        maxDelayMs <= 0 ||
        maxDelayMs > 2147483647 ||
        initialDelayMs > maxDelayMs ||
        !Number.isFinite(jitterRatio) ||
        jitterRatio < 0 ||
        jitterRatio > 1
      ) {
        return null;
      }
      const backoff = { initialDelayMs, maxDelayMs, jitterRatio };
      if (draft.mode === 'always') {
        return { mode: 'always', backoff };
      }
      const maxRetries = Number(draft.maxRetries);
      if (!Number.isSafeInteger(maxRetries) || maxRetries < 0) return null;
      const seen = new Set();
      const retryableCodes = [];
      for (const code of Array.isArray(draft.retryableCodes) ? draft.retryableCodes : []) {
        if (typeof code === 'string' && code.length > 0 && !seen.has(code)) {
          seen.add(code);
          retryableCodes.push(code);
        }
      }
      if (retryableCodes.length === 0) return null;
      return { mode: 'normal', maxRetries, retryableCodes, backoff };
    }

    function retryDraftDiffers(draft, saved) {
      if (!draft || !saved) return false;
      if (draft.mode !== saved.mode) return true;
      if (
        Number(draft.initialDelayMs) !== saved.initialDelayMs ||
        Number(draft.maxDelayMs) !== saved.maxDelayMs ||
        Number(draft.jitterRatio) !== saved.jitterRatio
      ) {
        return true;
      }
      if (saved.mode === 'always') return false;
      if (Number(draft.maxRetries) !== saved.maxRetries) return true;
      return !sameMembers(draft.retryableCodes, saved.retryableCodes || []);
    }

    function Alert({ tone = 'neutral', title, children, action }) {
      return h(
        'div',
        {
          className: `siwc-alert siwc-alert-${tone}`,
          role: tone === 'error' ? 'alert' : 'status',
        },
        h(
          'div',
          { className: 'siwc-alert-body' },
          title ? h('div', { className: 'siwc-alert-title' }, title) : null,
          children ? h('div', { className: 'siwc-alert-text' }, children) : null,
        ),
        action ? h('div', { className: 'siwc-alert-action' }, action) : null,
      );
    }

    function Badge({ tone = 'neutral', children }) {
      return h('span', { className: `siwc-badge siwc-badge-${tone}` }, children);
    }

    function Progress({ label }) {
      return h(
        'div',
        {
          className: 'siwc-progress',
          role: 'progressbar',
          'aria-label': label,
          'aria-valuetext': label,
        },
        h('div', { className: 'siwc-progress-bar' }),
      );
    }

    function SettingsIcon({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
          style: { display: 'block', flex: 'none' },
        },
        h('rect', { x: 3, y: 4.5, width: 18, height: 13, rx: 4.5 }),
        h('path', { d: 'M7 17.5v3.2l4.2-3.2' }),
        h('path', {
          d: 'M12 8.1l1.05 2.85L16 12l-2.95 1.05L12 15.9l-1.05-2.85L8 12l2.95-1.05L12 8.1Z',
          fill: 'currentColor',
          stroke: 'none',
        }),
      );
    }

    return {
      inject: ['slots', 'locale', 'remote'],
      async apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(LOCALE_NAMESPACE, { en: EN, zh: ZH }),
          'openai-siwc: settings locale',
        );
        const t = ctx.locale.bind(LOCALE_NAMESPACE);
        const subscribeLocale = (listener) => ctx.locale.subscribe(listener);
        const readLocale = () => ctx.locale.getSnapshot();

        let mountError = null;
        let calls;
        try {
          await ctx.remote.$mount(REMOTE_CONTRIBUTION);
          calls = ctx.get(`remote:${REMOTE_NAMESPACE}`)
            || ctx.get(`remote.${REMOTE_NAMESPACE}`) // Cordis 4.2 (DSH 0.3)
            || ctx.remote[REMOTE_NAMESPACE];
          if (!calls) throw new Error(`Remote namespace ${REMOTE_NAMESPACE} was not installed.`);
        } catch (error) {
          mountError = errorMessage(error);
          console.error('[openai-siwc] Could not mount the settings Remote.', error);
        }

        function SettingsPage() {
          // Re-render when the user switches language; bind() reads the current locale on each call.
          useSyncExternalStore(subscribeLocale, readLocale);

          const headingId = useId();
          const accountHeadingId = `${headingId}-account`;
          const modelFilterHeadingId = `${headingId}-model-filter`;
          const retryHeadingId = `${headingId}-retry`;
          const quotaHeadingId = `${headingId}-quota`;
          const confirmTextId = `${headingId}-confirm-signout`;
          const alive = useRef(true);
          const loginAbort = useRef(null);
          const primaryLoginRef = useRef(null);
          const signOutRef = useRef(null);
          const keepSignedInRef = useRef(null);
          const cancelLoginRef = useRef(null);
          const titleRef = useRef(null);
          const previousFocusState = useRef({ busy: false, confirming: false });
          const focusAfterActionRef = useRef('primary');
          const filterFeedbackRef = useRef(null);
          const filterPrimaryControlRef = useRef(null);
          const previousFilterSaving = useRef(false);
          const focusAfterFilterReset = useRef(false);
          const filterLoadId = useRef(0);
          const retryLoadId = useRef(0);
          const statusLoadId = useRef(0);

          const [status, setStatus] = useState({
            loading: true,
            data: null,
            error: null,
            mountUnavailable: !calls,
          });
          const [loginBusy, setLoginBusy] = useState(false);
          const [loginCancelling, setLoginCancelling] = useState(false);
          const [logout, setLogout] = useState({ busy: false, confirming: false });
          const [notice, setNotice] = useState(null);
          const [filter, setFilter] = useState({
            loading: true,
            data: null,
            error: null,
            saving: false,
            saveError: null,
            saved: false,
          });
          const [filterDraft, setFilterDraft] = useState([]);
          const [retryState, setRetryState] = useState({
            loading: true,
            data: null,
            error: null,
            saving: false,
            saveError: null,
            saved: false,
          });
          const [retryDraft, setRetryDraft] = useState(null);

          useEffect(() => {
            alive.current = true;
            return () => {
              alive.current = false;
              if (loginAbort.current) {
                loginAbort.current.abort();
                loginAbort.current = null;
              }
            };
          }, []);

          const loadStatus = useCallback(async (options) => {
            const loadId = ++statusLoadId.current;
            if (!calls) {
              if (alive.current) {
                setStatus({
                  loading: false,
                  data: null,
                  error: mountError,
                  mountUnavailable: true,
                });
              }
              return;
            }
            setStatus((previous) => ({
              ...previous,
              ...(options && options.invalidateData === true ? { data: null } : {}),
              loading: true,
              error: null,
              mountUnavailable: false,
            }));

            let result;
            try {
              result = await calls.getStatus();
            } catch (error) {
              if (!alive.current || statusLoadId.current !== loadId) return;
              setStatus((previous) => ({
                ...previous,
                loading: false,
                error: errorMessage(error) || t('unknownError'),
                mountUnavailable: false,
              }));
              return;
            }
            if (!alive.current || statusLoadId.current !== loadId) return;
            if (!result || result.ok !== true || !result.value || typeof result.value !== 'object') {
              const detail = result && result.ok === false ? errorMessage(result.error) : '';
              setStatus((previous) => ({
                ...previous,
                loading: false,
                error: detail || t('unknownError'),
                mountUnavailable: false,
              }));
              return;
            }
            setStatus({
              loading: false,
              data: result.value,
              updatedAt: Date.now(),
              error: null,
              mountUnavailable: false,
            });
            if (!result.value.signedIn) {
              setLogout((previous) => (previous.confirming ? { ...previous, confirming: false } : previous));
            }
          }, [calls]);

          const loadModelFilter = useCallback(async (options) => {
            if (!calls) {
              filterLoadId.current += 1;
              if (alive.current) {
                setFilter({
                  loading: false,
                  data: null,
                  error: mountError,
                  saving: false,
                  saveError: null,
                  saved: false,
                });
                setFilterDraft([]);
              }
              return;
            }
            const loadId = filterLoadId.current + 1;
            filterLoadId.current = loadId;
            const isCurrentLoad = () => alive.current && filterLoadId.current === loadId;
            if (options && options.invalidateData === true) setFilterDraft([]);
            setFilter((previous) => ({
              ...previous,
              ...(options && options.invalidateData === true ? { data: null } : {}),
              loading: true,
              error: null,
              saveError: null,
              saved: false,
            }));

            let result;
            try {
              result = await calls.getModelFilter();
            } catch (error) {
              if (!isCurrentLoad()) return;
              setFilter((previous) => ({
                ...previous,
                loading: false,
                error: errorMessage(error) || t('unknownError'),
              }));
              return;
            }
            if (!isCurrentLoad()) return;
            if (
              !result ||
              result.ok !== true ||
              !result.value ||
              typeof result.value !== 'object' ||
              !Array.isArray(result.value.hiddenModels) ||
              !Array.isArray(result.value.models)
            ) {
              const detail = result && result.ok === false ? errorMessage(result.error) : '';
              setFilter((previous) => ({
                ...previous,
                loading: false,
                error: detail || t('unknownError'),
              }));
              return;
            }
            const hiddenModels = result.value.hiddenModels.filter((slug) => typeof slug === 'string');
            setFilter({
              loading: false,
              data: { ...result.value, hiddenModels },
              error: null,
              saving: false,
              saveError: null,
              saved: false,
            });
            setFilterDraft(hiddenModels);
            // The parallel status read may have finished before this catalog error.
            if (result.value.catalogError) await loadStatus();
          }, [calls, loadStatus]);

          const loadRetryPolicy = useCallback(async () => {
            if (!calls || typeof calls.getRetryPolicy !== 'function') {
              retryLoadId.current += 1;
              if (alive.current) {
                setRetryState({
                  loading: false,
                  data: null,
                  error: mountError,
                  saving: false,
                  saveError: null,
                  saved: false,
                });
                setRetryDraft(null);
              }
              return;
            }
            const loadId = retryLoadId.current + 1;
            retryLoadId.current = loadId;
            const isCurrentLoad = () => alive.current && retryLoadId.current === loadId;
            setRetryState((previous) => ({
              ...previous,
              loading: true,
              error: null,
              saveError: null,
              saved: false,
            }));

            let result;
            try {
              result = await calls.getRetryPolicy();
            } catch (error) {
              if (!isCurrentLoad()) return;
              setRetryState((previous) => ({
                ...previous,
                loading: false,
                error: errorMessage(error) || t('unknownError'),
              }));
              return;
            }
            if (!isCurrentLoad()) return;
            if (!result || result.ok !== true || !result.value || !result.value.policy) {
              const detail = result && result.ok === false ? errorMessage(result.error) : '';
              setRetryState((previous) => ({
                ...previous,
                loading: false,
                error: detail || t('unknownError'),
              }));
              return;
            }
            setRetryState({
              loading: false,
              data: result.value,
              error: null,
              saving: false,
              saveError: null,
              saved: false,
            });
            setRetryDraft(draftFromRetryPolicy(result.value.policy, result.value.defaults));
          }, [calls]);

          useEffect(() => {
            void loadStatus();
            void loadModelFilter();
            void loadRetryPolicy();
          }, [loadStatus, loadModelFilter, loadRetryPolicy]);

          const refresh = async () => {
            setNotice(null);
            // Keep unsaved drafts intact while still refreshing account status.
            await Promise.all([
              loadStatus(),
              filterDirty ? Promise.resolve() : loadModelFilter(),
              retryDirty ? Promise.resolve() : loadRetryPolicy(),
            ]);
          };

          const startLogin = async (useNew) => {
            if (!calls || status.loading || loginBusy || logout.busy || logout.confirming || filter.saving) return;
            focusAfterActionRef.current = 'primary';
            setNotice(null);
            setLogout({ busy: false, confirming: false });
            setLoginCancelling(false);
            setLoginBusy(true);
            const controller = new AbortController();
            loginAbort.current = controller;
            let refreshAfter = false;
            try {
              let result;
              try {
                result = await calls.login(useNew === true, controller.signal);
              } catch (error) {
                if (!alive.current) return;
                setNotice(
                  controller.signal.aborted
                    ? { tone: 'neutral', textKey: 'cancelled' }
                    : { tone: 'error', titleKey: 'signInFailed', detail: errorMessage(error) || t('unknownError') },
                );
                return;
              }
              if (!alive.current) return;

              if (result && result.ok === true && result.value && typeof result.value === 'object') {
                const outcome = result.value;
                switch (outcome.status) {
                  case 'authorized': {
                    const warnings = Array.isArray(outcome.warnings) ? outcome.warnings : [];
                    setNotice({
                      tone: 'success',
                      textKey: 'signInSuccess',
                      ...(warnings.includes('previous-revocation-unconfirmed')
                        ? { warningKey: 'previousRevocationWarning' }
                        : {}),
                    });
                    refreshAfter = true;
                    break;
                  }
                  case 'cancelled':
                    setNotice({ tone: 'neutral', textKey: 'cancelled' });
                    break;
                  case 'browser-unavailable':
                    setNotice({
                      tone: 'error',
                      titleKey: 'signInBrowserError',
                      detail: outcome.message || t('unknownError'),
                    });
                    break;
                  default:
                    setNotice({
                      tone: 'error',
                      titleKey: 'signInFailed',
                      detail: outcome.message || t('unknownError'),
                    });
                    break;
                }
              } else if (controller.signal.aborted || (result && result.ok === false && result.error && result.error.code === 'gateway/cancelled')) {
                setNotice({ tone: 'neutral', textKey: 'cancelled' });
              } else {
                setNotice({
                  tone: 'error',
                  titleKey: 'signInFailed',
                  detail:
                    result && result.ok === false
                      ? errorMessage(result.error) || t('unknownError')
                      : t('unknownError'),
                });
              }
            } finally {
              if (loginAbort.current === controller) loginAbort.current = null;
              if (alive.current) {
                setLoginBusy(false);
                setLoginCancelling(false);
              }
            }
            if (refreshAfter && alive.current) {
              await Promise.all([
                loadStatus({ invalidateData: true }),
                loadModelFilter({ invalidateData: true }),
              ]);
            }
          };

          const cancelLogin = () => {
            if (!loginAbort.current) return;
            setLoginCancelling(true);
            loginAbort.current.abort();
          };

          const requestSignOut = () => {
            if (!calls || status.loading || loginBusy || logout.busy || filter.saving) return;
            focusAfterActionRef.current = 'signOut';
            setNotice(null);
            setLogout({ busy: false, confirming: true });
          };

          const cancelSignOut = () => {
            setLogout({ busy: false, confirming: false });
          };

          const confirmSignOut = async () => {
            if (!calls || status.loading || logout.busy || filter.saving) return;
            focusAfterActionRef.current = 'primary';
            setNotice(null);
            setLogout({ busy: true, confirming: false });
            let refreshAfter = false;
            try {
              let result;
              try {
                result = await calls.logout();
              } catch (error) {
                if (!alive.current) return;
                setNotice({ tone: 'error', titleKey: 'signOutFailed', detail: errorMessage(error) || t('unknownError') });
                return;
              }
              if (!alive.current) return;
              if (result && result.ok === true && result.value && typeof result.value === 'object') {
                const outcome = result.value;
                if (outcome.status === 'signed-out') {
                  if (!outcome.hadSession) setNotice({ tone: 'neutral', textKey: 'signOutNothing' });
                  else if (outcome.revoked) setNotice({ tone: 'success', textKey: 'signOutSuccess' });
                  else setNotice({ tone: 'warn', textKey: 'signOutRevocationWarning' });
                  refreshAfter = true;
                } else {
                  setNotice({
                    tone: 'error',
                    titleKey: 'signOutFailed',
                    detail: outcome.message || t('unknownError'),
                  });
                }
              } else {
                setNotice({
                  tone: 'error',
                  titleKey: 'signOutFailed',
                  detail:
                    result && result.ok === false
                      ? errorMessage(result.error) || t('unknownError')
                      : t('unknownError'),
                });
              }
            } finally {
              if (alive.current) setLogout({ busy: false, confirming: false });
            }
            if (refreshAfter && alive.current) {
              await Promise.all([
                loadStatus({ invalidateData: true }),
                loadModelFilter({ invalidateData: true }),
              ]);
            }
          };

          const toggleModelHidden = (slug, hide) => {
            if (!filter.data || !filter.data.editable || filter.saving || filter.loading) return;
            setFilterDraft((previous) => {
              const next = previous.filter((value) => value !== slug);
              if (hide) next.push(slug);
              return next;
            });
            setFilter((previous) => ({ ...previous, saved: false, saveError: null }));
          };

          const showHiddenModel = (slug) => {
            if (!filter.data || !filter.data.editable || filter.saving || filter.loading) return;
            setFilterDraft((previous) => previous.filter((value) => value !== slug));
            setFilter((previous) => ({ ...previous, saved: false, saveError: null }));
          };

          const resetModelFilter = () => {
            if (!filter.data || filter.saving || filter.loading) return;
            focusAfterFilterReset.current = true;
            setFilterDraft(filter.data.hiddenModels.slice());
            setFilter((previous) => ({ ...previous, saved: false, saveError: null }));
          };

          const saveModelFilter = async () => {
            if (!calls || !filter.data || filter.saving || filter.loading || !filter.data.editable) return;
            setFilter((previous) => ({ ...previous, saving: true, saved: false, saveError: null }));
            let result;
            try {
              result = await calls.setHiddenModels(filterDraft.slice());
            } catch (error) {
              if (!alive.current) return;
              setFilter((previous) => ({
                ...previous,
                saving: false,
                saveError: errorMessage(error) || t('unknownError'),
              }));
              return;
            }
            if (!alive.current) return;
            if (result && result.ok === true && result.value && typeof result.value === 'object') {
              const value = result.value;
              if (value.status === 'saved' && Array.isArray(value.hiddenModels)) {
                const hiddenModels = value.hiddenModels.filter((slug) => typeof slug === 'string');
                const hidden = new Set(hiddenModels);
                const data = {
                  ...filter.data,
                  hiddenModels,
                  models: filter.data.models.map((model) => ({ ...model, hidden: hidden.has(model.id) })),
                };
                setFilter({
                  loading: false,
                  data,
                  error: null,
                  saving: false,
                  saveError: null,
                  saved: true,
                });
                setFilterDraft(hiddenModels);
                return;
              }
              if (value.status === 'error') {
                setFilter((previous) => ({
                  ...previous,
                  saving: false,
                  saveError: value.message || t('unknownError'),
                }));
                return;
              }
            }
            const detail = result && result.ok === false ? errorMessage(result.error) : '';
            setFilter((previous) => ({
              ...previous,
              saving: false,
              saveError: detail || t('unknownError'),
            }));
          };

          const updateRetryDraft = (patch) => {
            if (!retryState.data || !retryState.data.editable || retryState.saving || retryState.loading) return;
            setRetryDraft((previous) => (previous ? { ...previous, ...patch } : previous));
            setRetryState((previous) => ({ ...previous, saved: false, saveError: null }));
          };

          const toggleRetryCode = (code, enabled) => {
            if (!retryState.data || !retryState.data.editable || retryState.saving || retryState.loading) return;
            setRetryDraft((previous) => {
              if (!previous) return previous;
              const next = previous.retryableCodes.filter((item) => item !== code);
              if (enabled) next.push(code);
              return { ...previous, retryableCodes: next };
            });
            setRetryState((previous) => ({ ...previous, saved: false, saveError: null }));
          };

          const resetRetryPolicy = () => {
            if (!retryState.data || retryState.saving || retryState.loading) return;
            setRetryDraft(draftFromRetryPolicy(retryState.data.policy, retryState.data.defaults));
            setRetryState((previous) => ({ ...previous, saved: false, saveError: null }));
          };

          const restoreDefaultRetryPolicy = () => {
            if (!retryState.data || !retryState.data.editable || retryState.saving || retryState.loading) return;
            setRetryDraft(draftFromRetryPolicy(retryState.data.defaults, retryState.data.defaults));
            setRetryState((previous) => ({ ...previous, saved: false, saveError: null }));
          };

          const saveRetryPolicy = async () => {
            if (!calls || !retryState.data || retryState.saving || retryState.loading || !retryState.data.editable) return;
            const parsed = parseRetryDraft(retryDraft);
            if (!parsed) {
              setRetryState((previous) => ({ ...previous, saved: false, saveError: t('retryInvalidInput') }));
              return;
            }
            setRetryState((previous) => ({ ...previous, saving: true, saved: false, saveError: null }));
            let result;
            try {
              result = await calls.setRetryPolicy(parsed);
            } catch (error) {
              if (!alive.current) return;
              setRetryState((previous) => ({
                ...previous,
                saving: false,
                saveError: errorMessage(error) || t('unknownError'),
              }));
              return;
            }
            if (!alive.current) return;
            if (result && result.ok === true && result.value && typeof result.value === 'object') {
              const value = result.value;
              if (value.status === 'saved' && value.policy) {
                const nextData = { ...retryState.data, policy: value.policy };
                setRetryState({
                  loading: false,
                  data: nextData,
                  error: null,
                  saving: false,
                  saveError: null,
                  saved: true,
                });
                setRetryDraft(draftFromRetryPolicy(value.policy, nextData.defaults));
                return;
              }
              if (value.status === 'error') {
                setRetryState((previous) => ({
                  ...previous,
                  saving: false,
                  saveError: value.message || t('unknownError'),
                }));
                return;
              }
            }
            const detail = result && result.ok === false ? errorMessage(result.error) : '';
            setRetryState((previous) => ({
              ...previous,
              saving: false,
              saveError: detail || t('unknownError'),
            }));
          };

          const data = status.data;
          const busy = loginBusy || logout.busy;
          const filterDirty = filter.data ? !sameMembers(filterDraft, filter.data.hiddenModels) : false;
          const retryDirty = retryState.data ? retryDraftDiffers(retryDraft, retryState.data.policy) : false;
          const filterControlsDisabled =
            !filter.data ||
            !filter.data.editable ||
            filter.loading ||
            filter.saving ||
            status.loading ||
            loginBusy ||
            logout.busy ||
            logout.confirming;
          const retryControlsDisabled =
            !retryState.data ||
            !retryState.data.editable ||
            retryState.loading ||
            retryState.saving ||
            status.loading ||
            loginBusy ||
            logout.busy ||
            logout.confirming;
          const refreshDisabled =
            status.loading ||
            busy ||
            filter.loading ||
            filter.saving ||
            retryState.loading ||
            retryState.saving ||
            logout.confirming ||
            !calls;

          // Move keyboard focus with the inline controls that replace a clicked
          // action, and return it to a stable control when the action settles.
          useEffect(() => {
            const wasBusy = previousFocusState.current.busy;
            const wasConfirming = previousFocusState.current.confirming;
            previousFocusState.current = { busy, confirming: logout.confirming };
            const active = typeof document === 'undefined' ? null : document.activeElement;

            if (!wasConfirming && logout.confirming) {
              keepSignedInRef.current?.focus();
              return;
            }
            if (wasConfirming && !logout.confirming && !busy) {
              (signOutRef.current || primaryLoginRef.current || titleRef.current)?.focus();
              return;
            }
            if (!wasBusy && busy) {
              if (loginBusy) cancelLoginRef.current?.focus();
              return;
            }
            if (wasBusy && !busy) {
              if (typeof document !== 'undefined' && active !== null && active !== document.body) return;
              const target = focusAfterActionRef.current === 'signOut'
                ? (signOutRef.current || primaryLoginRef.current)
                : primaryLoginRef.current;
              (target || titleRef.current)?.focus();
            }
          }, [busy, logout.confirming, loginBusy]);

          // Saving disables the action that started it; put focus on the
          // resulting notice (or error) instead of dropping it to the page.
          useEffect(() => {
            const wasSaving = previousFilterSaving.current;
            previousFilterSaving.current = filter.saving;
            if (wasSaving && !filter.saving && (filter.saved || filter.saveError)) {
              (filterFeedbackRef.current || filterPrimaryControlRef.current)?.focus();
            }
          }, [filter.saving, filter.saved, filter.saveError]);

          // Reset disables itself once the draft is clean again; focus the
          // first remaining filter control so keyboard navigation continues.
          useEffect(() => {
            if (!focusAfterFilterReset.current) return;
            focusAfterFilterReset.current = false;
            filterPrimaryControlRef.current?.focus();
          }, [filterDraft]);

          let initialNode = null;
          if (!data && status.loading) {
            initialNode = h(
              'div',
              { className: 'siwc-loading', role: 'status', 'aria-live': 'polite' },
              h('span', null, t('loading')),
              h(Progress, { label: t('loading') }),
            );
          } else if (!data) {
            initialNode = h(Alert, {
              tone: 'error',
              title: t(status.mountUnavailable ? 'remoteUnavailable' : 'loadError'),
              children: status.error || undefined,
              action:
                !status.mountUnavailable && calls
                  ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'siwc-button',
                        onClick: () => void refresh(),
                        disabled: status.loading,
                      },
                      t('retry'),
                    )
                  : undefined,
            });
          }

          const alerts = [];
          if (data && status.error) {
            alerts.push(
              h(Alert, {
                key: 'status-error',
                tone: 'error',
                title: t('loadError'),
                children: status.error,
                action: h(
                  'button',
                  {
                    type: 'button',
                    className: 'siwc-button',
                    onClick: () => void refresh(),
                    disabled: refreshDisabled,
                  },
                  t('retry'),
                ),
              }),
            );
          }
          if (notice) {
            alerts.push(
              h(Alert, {
                key: 'notice',
                tone: notice.tone,
                title: notice.titleKey ? t(notice.titleKey) : undefined,
                children: notice.textKey ? t(notice.textKey) : notice.detail,
              }),
            );
            if (notice.warningKey) {
              alerts.push(
                h(Alert, {
                  key: 'notice-warning',
                  tone: 'warn',
                  children: t(notice.warningKey),
                }),
              );
            }
          }
          if (data && data.signedIn && !data.planUsage) {
            alerts.push(
              h(Alert, {
                key: 'plan-usage',
                tone: 'warn',
                title: t('planUsageWarningTitle'),
                children: t('planUsageWarning'),
              }),
            );
          }

          const renderAccountActions = () => {
            if (logout.confirming && data.signedIn) {
              return h(
                'div',
                { className: 'siwc-actions' },
                h(
                  'div',
                  {
                    className: 'siwc-confirm',
                    role: 'group',
                    'aria-label': t('confirmSignOut'),
                    'aria-describedby': confirmTextId,
                    onKeyDown: (event) => {
                      if (event.key !== 'Escape') return;
                      event.preventDefault();
                      event.stopPropagation();
                      cancelSignOut();
                    },
                  },
                  h('div', { className: 'siwc-confirm-text', id: confirmTextId }, t('confirmSignOut')),
                  h(
                    'div',
                    { className: 'siwc-confirm-actions' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'siwc-button',
                        onClick: cancelSignOut,
                        disabled: logout.busy || status.loading,
                        ref: keepSignedInRef,
                        'aria-describedby': confirmTextId,
                      },
                      t('keepSignedIn'),
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'siwc-button siwc-button-danger',
                        onClick: () => void confirmSignOut(),
                        disabled: logout.busy || status.loading,
                        'aria-describedby': confirmTextId,
                      },
                      t('signOut'),
                    ),
                  ),
                ),
              );
            }
            if (loginBusy) {
              const label = loginCancelling ? t('cancellingSignIn') : t('signingIn');
              return h(
                'div',
                { className: 'siwc-actions' },
                h(
                  'div',
                  { className: 'siwc-busy', role: 'status', 'aria-live': 'polite' },
                  h(
                    'div',
                    { className: 'siwc-busy-top' },
                    h('span', { className: 'siwc-busy-label' }, label),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'siwc-button',
                        onClick: cancelLogin,
                        disabled: loginCancelling,
                        ref: cancelLoginRef,
                      },
                      t('cancel'),
                    ),
                  ),
                  h(Progress, { label }),
                ),
              );
            }
            if (logout.busy) {
              return h(
                'div',
                { className: 'siwc-actions' },
                h(
                  'div',
                  { className: 'siwc-busy', role: 'status', 'aria-live': 'polite' },
                  h('span', { className: 'siwc-busy-label' }, t('signingOut')),
                  h(Progress, { label: t('signingOut') }),
                ),
              );
            }
            return h(
              'div',
              { className: 'siwc-actions' },
              h(
                'div',
                { className: 'siwc-actions-row' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'siwc-button siwc-button-primary',
                    onClick: () => void startLogin(false),
                    disabled: status.loading || filter.saving,
                    ref: primaryLoginRef,
                  },
                  t(data.signedIn ? 'signInAgain' : 'signIn'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'siwc-button',
                    onClick: () => void startLogin(true),
                    disabled: status.loading || filter.saving,
                  },
                  t('signInNew'),
                ),
                data.signedIn
                  ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'siwc-button siwc-button-danger',
                        onClick: requestSignOut,
                        disabled: status.loading || filter.saving,
                        ref: signOutRef,
                      },
                      t('signOut'),
                    )
                  : null,
              ),
              h('div', { className: 'siwc-hint' }, t('signInHint')),
            );
          };

          const renderAccountGroup = () => {
            const rows = [];
            if (data.signedIn) {
              rows.push(
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h('div', { className: 'siwc-row-label' }, t('accountStatus')),
                    data.email
                      ? h('div', { className: 'siwc-row-description' }, data.email)
                      : null,
                  ),
                  h(Badge, { tone: 'success' }, t('signedIn')),
                ),
              );
              rows.push(
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h('div', { className: 'siwc-row-label' }, t('planUsage')),
                  ),
                  h(
                    Badge,
                    { tone: data.planUsage ? 'success' : 'warn' },
                    t(data.planUsage ? 'enabled' : 'disabled'),
                  ),
                ),
              );
            } else {
              rows.push(
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h('div', { className: 'siwc-row-label' }, t('accountStatus')),
                    h('div', { className: 'siwc-row-description' }, t('signedOutDescription')),
                  ),
                  h(Badge, { tone: 'neutral' }, t('signedOut')),
                ),
              );
            }

            const diagnostics = [];
            if (data.lastSignInError) {
              diagnostics.push(
                h(
                  'div',
                  { className: 'siwc-diagnostic', key: 'sign-in-error' },
                  h('div', { className: 'siwc-diagnostic-label' }, t('lastSignInError')),
                  h('div', { className: 'siwc-diagnostic-message' }, data.lastSignInError.message),
                  data.lastSignInError.at
                    ? h('div', { className: 'siwc-diagnostic-time' }, formatTimestamp(data.lastSignInError.at))
                    : null,
                ),
              );
            }
            if (data.catalogError) {
              diagnostics.push(
                h(
                  'div',
                  { className: 'siwc-diagnostic', key: 'catalog-error' },
                  h('div', { className: 'siwc-diagnostic-label' }, t('catalogError')),
                  h('div', { className: 'siwc-diagnostic-message' }, data.catalogError),
                ),
              );
            }

            return h(
              'section',
              { className: 'siwc-group', 'aria-labelledby': accountHeadingId },
              h('h3', { id: accountHeadingId, className: 'siwc-group-title' }, t('accountGroup')),
              h(
                'div',
                { className: 'siwc-card' },
                rows,
                renderAccountActions(),
                diagnostics.length
                  ? h('div', { className: 'siwc-diagnostics' }, diagnostics)
                  : null,
              ),
            );
          };

          const renderModelFilterGroup = () => {
            const heading = h('h3', { id: modelFilterHeadingId, className: 'siwc-group-title' }, t('modelFilterGroup'));

            if (filter.loading && !filter.data) {
              return h(
                'section',
                { className: 'siwc-group', 'aria-labelledby': modelFilterHeadingId },
                heading,
                h(
                  'div',
                  { className: 'siwc-card' },
                  h(
                    'div',
                    { className: 'siwc-filter-status', role: 'status', 'aria-live': 'polite' },
                    h('span', null, t('modelFilterLoading')),
                    h(Progress, { label: t('modelFilterLoading') }),
                  ),
                ),
              );
            }

            if (!filter.data) {
              return h(
                'section',
                { className: 'siwc-group', 'aria-labelledby': modelFilterHeadingId },
                heading,
                h(
                  'div',
                  { className: 'siwc-card' },
                  h(
                    'div',
                    { className: 'siwc-filter-feedback' },
                    h(Alert, {
                      tone: 'error',
                      title: t('modelFilterLoadError'),
                      children: filter.error || undefined,
                      action: calls
                        ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'siwc-button',
                              onClick: () => void loadModelFilter(),
                              disabled: filter.loading || filter.saving,
                            },
                            t('retry'),
                          )
                        : undefined,
                    }),
                  ),
                ),
              );
            }

            const info = filter.data;
            const editable = info.editable === true;
            const models = info.models.filter(
              (model) => model && typeof model.id === 'string' && model.id.length > 0,
            );
            const hiddenDraft = new Set(filterDraft);
            const catalogIds = new Set(models.map((model) => model.id));
            const catalogLoaded = info.catalogLoaded === true;
            const unlistedHidden = catalogLoaded ? filterDraft.filter((slug) => !catalogIds.has(slug)) : [];
            const savedHidden = catalogLoaded ? unlistedHidden : filterDraft;
            const retryButton = calls
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'siwc-button',
                    onClick: () => void loadModelFilter(),
                    disabled: filter.loading || filter.saving,
                  },
                  t('retry'),
                )
              : undefined;

            const feedback = [];
            if (!editable) {
              feedback.push(
                h(Alert, {
                  key: 'filter-readonly',
                  tone: 'warn',
                  children: t('modelFilterNotEditable'),
                }),
              );
            }
            if (filter.saved) {
              feedback.push(
                h(Alert, {
                  key: 'filter-saved',
                  tone: 'success',
                  children: t('modelFilterSaved'),
                }),
              );
            }
            if (filter.saveError) {
              feedback.push(
                h(Alert, {
                  key: 'filter-save-error',
                  tone: 'error',
                  title: t('modelFilterSaveFailed'),
                  children: filter.saveError,
                }),
              );
            }
            if (filter.error) {
              feedback.push(
                h(Alert, {
                  key: 'filter-refresh-error',
                  tone: 'error',
                  title: t('modelFilterLoadError'),
                  children: filter.error,
                  action: retryButton,
                }),
              );
            }
            if (info.catalogError) {
              feedback.push(
                h(Alert, {
                  key: 'filter-catalog-error',
                  tone: 'error',
                  title: t('modelFilterCatalogError'),
                  children: info.catalogError,
                  action: retryButton,
                }),
              );
            }

            const body = [
              h('p', { className: 'siwc-filter-description' }, t('modelFilterDescription')),
            ];
            if (feedback.length) {
              body.push(h('div', { className: 'siwc-filter-feedback', ref: filterFeedbackRef, tabIndex: -1 }, feedback));
            }
            if (filter.loading) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-filter-status', role: 'status', 'aria-live': 'polite' },
                  h('span', null, t('refreshing')),
                  h(Progress, { label: t('refreshing') }),
                ),
              );
            }
            if (filter.saving) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-filter-status', role: 'status', 'aria-live': 'polite' },
                  h('span', null, t('modelFilterSaving')),
                  h(Progress, { label: t('modelFilterSaving') }),
                ),
              );
            }
            if (!info.signedIn) {
              body.push(h('div', { className: 'siwc-filter-hint' }, t('modelFilterSignIn')));
            } else if (models.length === 0 && !info.catalogError) {
              body.push(h('div', { className: 'siwc-filter-hint' }, t('modelFilterEmpty')));
            }
            if (models.length) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-filter-list' },
                  models.map((model, index) => {
                    const hidden = hiddenDraft.has(model.id);
                    const name = typeof model.name === 'string' && model.name ? model.name : model.id;
                    const accessibleName = name === model.id ? name : `${name} (${model.id})`;
                    return h(
                      'div',
                      { className: 'siwc-filter-row', key: model.id },
                      h(
                        'div',
                        { className: 'siwc-filter-main' },
                        h('span', { className: 'siwc-filter-name' }, name),
                        h('span', { className: 'siwc-filter-slug' }, model.id),
                      ),
                      h(
                        'label',
                        {
                          className: `siwc-filter-toggle${filterControlsDisabled ? ' siwc-filter-toggle-disabled' : ''}`,
                        },
                        h('input', {
                          type: 'checkbox',
                          className: 'siwc-filter-checkbox',
                          ref: index === 0 ? filterPrimaryControlRef : undefined,
                          checked: hidden,
                          disabled: filterControlsDisabled,
                          onChange: (event) => toggleModelHidden(model.id, event.target.checked),
                          'aria-label': `${t('modelFilterHide')} ${accessibleName}`,
                        }),
                        h('span', null, t('modelFilterHide')),
                      ),
                    );
                  }),
                ),
              );
            }
            if (savedHidden.length) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-filter-unlisted' },
                  h(
                    'div',
                    { className: 'siwc-filter-unlisted-title' },
                    t(catalogLoaded ? 'modelFilterUnlistedTitle' : 'modelFilterSavedHiddenTitle'),
                  ),
                  savedHidden.map((slug, index) =>
                    h(
                      'div',
                      { className: 'siwc-filter-unlisted-row', key: slug },
                      h('span', { className: 'siwc-filter-slug' }, slug),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'siwc-button',
                          ref: models.length === 0 && index === 0 ? filterPrimaryControlRef : undefined,
                          onClick: () => showHiddenModel(slug),
                          disabled: filterControlsDisabled,
                          'aria-label': `${t('modelFilterShow')} ${slug}`,
                        },
                        t('modelFilterShow'),
                      ),
                    ),
                  ),
                ),
              );
            }
            if (editable) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-filter-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'siwc-button siwc-button-primary',
                      onClick: () => void saveModelFilter(),
                      disabled: filterControlsDisabled || !filterDirty,
                    },
                    filter.saving ? t('modelFilterSaving') : t('modelFilterSave'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'siwc-button',
                      onClick: resetModelFilter,
                      disabled: filterControlsDisabled || !filterDirty,
                    },
                    t('modelFilterReset'),
                  ),
                  filterDirty ? h('span', { className: 'siwc-hint' }, t('modelFilterUnsaved')) : null,
                ),
              );
            }

            return h(
              'section',
              {
                className: 'siwc-group',
                'aria-labelledby': modelFilterHeadingId,
                'aria-busy': filter.loading || filter.saving,
              },
              heading,
              h('div', { className: 'siwc-card' }, ...body),
            );
          };

          const renderRequestLog = (log) => {
            const last = log.last;
            const hint = last?.code === 'SIWC_SHARING_LIMIT' ? t('sharingLimit')
              : last?.code === 'SIWC_INVALID_PROMPT' ? t('invalidPrompt') : null;
            const heading = `${headingId}-requests`;
            const line = (text) => h('div', { className: 'siwc-diagnostic-message' }, text);
            const label = (text) => h('div', { className: 'siwc-row-label' }, text);
            const note = (text) => h('div', { className: 'siwc-row-description' }, text);
            const row = (...children) => h('div', { className: 'siwc-row' },
              h('div', { className: 'siwc-row-main' }, ...children));
            return h('section', { className: 'siwc-group', 'aria-labelledby': heading },
              h('h3', { id: heading, className: 'siwc-group-title' }, t('requestLogGroup')),
              h('div', { className: 'siwc-diagnostic-time', role: 'status' },
                status.loading ? t('refreshing') : status.error ? t('diagnosticsStale')
                  : `${t('diagnosticsUpdated')} · ${formatTimestamp(status.updatedAt)}`),
              h('div', { className: 'siwc-card' },
                last ? row(
                  label(t('lastRequestError')),
                  note([formatTimestamp(last.at), last.model, `/v1/${last.route}`].filter(Boolean).join(' · ')),
                  hint ? line(hint) : null,
                  line([last.providerCode || last.code, last.providerType, last.param].filter(Boolean).join(' · ')),
                  last.requestId ? line(`${t('requestId')}: ${last.requestId}`) : null,
                  h('details', { className: 'siwc-log-detail' },
                    h('summary', null, t('providerDetail')),
                    line([last.httpStatus && `HTTP ${last.httpStatus}`, last.event, last.eventStatus, last.code].filter(Boolean).join(' · ')),
                    line(last.message)),
                ) : row(note(t('noRequestError'))),
                row(label(t('logFile')),
                  log.enabled ? line(log.path) : null,
                  note(t(log.enabled ? 'logHelp' : 'logDisabled')),
                  log.enabled && last?.saved === false ? h('div', { role: 'alert' }, t('logFailed')) : null),
              ),
            );
          };

          const renderRetryPolicyGroup = () => {
            const heading = h('h3', { id: retryHeadingId, className: 'siwc-group-title' }, t('retryGroup'));
            if (!retryState.data && retryState.loading) {
              return h(
                'section',
                { className: 'siwc-group', 'aria-labelledby': retryHeadingId, 'aria-busy': true },
                heading,
                h(
                  'div',
                  { className: 'siwc-card' },
                  h(
                    'div',
                    { className: 'siwc-loading', role: 'status', 'aria-live': 'polite' },
                    h('span', null, t('retryLoading')),
                    h(Progress, { label: t('retryLoading') }),
                  ),
                ),
              );
            }
            if (!retryState.data || !retryDraft) {
              return h(
                'section',
                { className: 'siwc-group', 'aria-labelledby': retryHeadingId },
                heading,
                h(
                  'div',
                  { className: 'siwc-card' },
                  h(
                    'div',
                    { className: 'siwc-row' },
                    h(Alert, {
                      tone: 'error',
                      title: t('retryLoadError'),
                      children: retryState.error || undefined,
                      action: calls
                        ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'siwc-button',
                              onClick: () => void loadRetryPolicy(),
                              disabled: retryState.loading,
                            },
                            t('retry'),
                          )
                        : undefined,
                    }),
                  ),
                ),
              );
            }

            const editable = retryState.data.editable === true;
            const codeSet = new Set(retryDraft.retryableCodes);
            const customCodes = retryDraft.retryableCodes.filter(
              (code) => code !== 'SIWC_SHARING_LIMIT' && code !== 'QUOTA' && !OTHER_RETRY_CODES.includes(code),
            );
            const extraCodes = [...OTHER_RETRY_CODES, ...customCodes];
            const isDefaultDraft = !retryDraftDiffers(retryDraft, retryState.data.defaults);
            const modeId = `${retryHeadingId}-mode`;
            const maxRetriesId = `${retryHeadingId}-max`;
            const initDelayId = `${retryHeadingId}-init-delay`;
            const maxDelayId = `${retryHeadingId}-max-delay`;
            const jitterId = `${retryHeadingId}-jitter`;

            const body = [
              h(
                'div',
                { className: 'siwc-row' },
                h(
                  'div',
                  { className: 'siwc-row-main' },
                  h('div', { className: 'siwc-row-description' }, t('retryDescription')),
                ),
              ),
            ];

            if (!editable) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(Alert, { tone: 'neutral', children: t('retryNotEditable') }),
                ),
              );
            }
            if (retryState.saveError) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(Alert, { tone: 'error', title: t('retrySaveFailed'), children: retryState.saveError }),
                ),
              );
            }
            if (retryState.saved) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(Alert, { tone: 'success', children: t('retrySaved') }),
                ),
              );
            }

            body.push(
              h(
                'div',
                { className: 'siwc-row' },
                h(
                  'div',
                  { className: 'siwc-row-main' },
                  h('label', { className: 'siwc-row-label', htmlFor: modeId }, t('retryMode')),
                ),
                h(
                  'div',
                  { className: 'siwc-retry-control' },
                  h(
                    'select',
                    {
                      id: modeId,
                      className: 'siwc-retry-select',
                      value: retryDraft.mode,
                      disabled: retryControlsDisabled,
                      onChange: (event) => updateRetryDraft({ mode: event.target.value }),
                    },
                    h('option', { value: 'normal' }, t('retryModeNormal')),
                    h('option', { value: 'always' }, t('retryModeAlways')),
                  ),
                ),
              ),
            );

            if (retryDraft.mode === 'normal') {
              body.push(
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h('label', { className: 'siwc-row-label', htmlFor: maxRetriesId }, t('retryMaxRetries')),
                    h('div', { className: 'siwc-row-description' }, t('retryMaxRetriesHint')),
                  ),
                  h(
                    'div',
                    { className: 'siwc-retry-control' },
                    h('input', {
                      id: maxRetriesId,
                      type: 'number',
                      min: 0,
                      step: 1,
                      className: 'siwc-retry-input',
                      value: retryDraft.maxRetries,
                      disabled: retryControlsDisabled,
                      onChange: (event) => updateRetryDraft({ maxRetries: event.target.value }),
                    }),
                  ),
                ),
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h('div', { className: 'siwc-row-label' }, t('retrySharingLimit')),
                    h('div', { className: 'siwc-row-description' }, t('retrySharingLimitHint')),
                  ),
                  h(
                    'label',
                    {
                      className: `siwc-filter-toggle${retryControlsDisabled ? ' siwc-filter-toggle-disabled' : ''}`,
                    },
                    h('input', {
                      type: 'checkbox',
                      className: 'siwc-filter-checkbox',
                      checked: codeSet.has('SIWC_SHARING_LIMIT'),
                      disabled: retryControlsDisabled,
                      onChange: (event) => toggleRetryCode('SIWC_SHARING_LIMIT', event.target.checked),
                      'aria-label': t('retrySharingLimit'),
                    }),
                  ),
                ),
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h('div', { className: 'siwc-row-label' }, t('retryQuota')),
                    h('div', { className: 'siwc-row-description' }, t('retryQuotaHint')),
                  ),
                  h(
                    'label',
                    {
                      className: `siwc-filter-toggle${retryControlsDisabled ? ' siwc-filter-toggle-disabled' : ''}`,
                    },
                    h('input', {
                      type: 'checkbox',
                      className: 'siwc-filter-checkbox',
                      checked: codeSet.has('QUOTA'),
                      disabled: retryControlsDisabled,
                      onChange: (event) => toggleRetryCode('QUOTA', event.target.checked),
                      'aria-label': t('retryQuota'),
                    }),
                  ),
                ),
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h(
                      'details',
                      { className: 'siwc-log-detail' },
                      h('summary', null, t('retryOtherCodes')),
                      h(
                        'div',
                        { className: 'siwc-retry-codes' },
                        extraCodes.map((code) =>
                          h(
                            'label',
                            {
                              key: code,
                              className: `siwc-filter-toggle${retryControlsDisabled ? ' siwc-filter-toggle-disabled' : ''}`,
                            },
                            h('input', {
                              type: 'checkbox',
                              className: 'siwc-filter-checkbox',
                              checked: codeSet.has(code),
                              disabled: retryControlsDisabled,
                              onChange: (event) => toggleRetryCode(code, event.target.checked),
                            }),
                            h('span', { className: 'siwc-filter-slug' }, code),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            }

            body.push(
              h(
                'div',
                { className: 'siwc-row' },
                h(
                  'div',
                  { className: 'siwc-row-main' },
                  h('div', { className: 'siwc-row-label' }, t('retryBackoff')),
                  h('div', { className: 'siwc-row-description' }, t('retryMaxDelayHint')),
                  h(
                    'div',
                    { className: 'siwc-retry-grid' },
                    h(
                      'div',
                      { className: 'siwc-retry-field' },
                      h('label', { htmlFor: initDelayId }, t('retryInitialDelay')),
                      h('input', {
                        id: initDelayId,
                        type: 'number',
                        min: 1,
                        step: 100,
                        className: 'siwc-retry-input',
                        value: retryDraft.initialDelayMs,
                        disabled: retryControlsDisabled,
                        onChange: (event) => updateRetryDraft({ initialDelayMs: event.target.value }),
                      }),
                    ),
                    h(
                      'div',
                      { className: 'siwc-retry-field' },
                      h('label', { htmlFor: maxDelayId }, t('retryMaxDelay')),
                      h('input', {
                        id: maxDelayId,
                        type: 'number',
                        min: 1,
                        step: 1000,
                        className: 'siwc-retry-input',
                        value: retryDraft.maxDelayMs,
                        disabled: retryControlsDisabled,
                        onChange: (event) => updateRetryDraft({ maxDelayMs: event.target.value }),
                      }),
                    ),
                    h(
                      'div',
                      { className: 'siwc-retry-field' },
                      h('label', { htmlFor: jitterId }, t('retryJitterRatio')),
                      h('input', {
                        id: jitterId,
                        type: 'number',
                        min: 0,
                        max: 1,
                        step: 0.05,
                        className: 'siwc-retry-input',
                        value: retryDraft.jitterRatio,
                        disabled: retryControlsDisabled,
                        onChange: (event) => updateRetryDraft({ jitterRatio: event.target.value }),
                      }),
                    ),
                  ),
                ),
              ),
            );

            if (editable) {
              body.push(
                h(
                  'div',
                  { className: 'siwc-filter-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'siwc-button siwc-button-primary',
                      onClick: () => void saveRetryPolicy(),
                      disabled: retryControlsDisabled || !retryDirty,
                    },
                    retryState.saving ? t('retrySaving') : t('retrySave'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'siwc-button',
                      onClick: resetRetryPolicy,
                      disabled: retryControlsDisabled || !retryDirty,
                    },
                    t('retryReset'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'siwc-button',
                      onClick: restoreDefaultRetryPolicy,
                      disabled: retryControlsDisabled || isDefaultDraft,
                    },
                    t('retryRestoreDefaults'),
                  ),
                  retryDirty ? h('span', { className: 'siwc-hint' }, t('retryUnsaved')) : null,
                ),
              );
            }

            return h(
              'section',
              {
                className: 'siwc-group',
                'aria-labelledby': retryHeadingId,
                'aria-busy': retryState.loading || retryState.saving,
              },
              heading,
              h('div', { className: 'siwc-card' }, ...body),
            );
          };

          const renderQuotaGroup = () => {
            const usageUrl =
              typeof data.usageUrl === 'string' && /^https:\/\/(?:[\w-]+\.)*chatgpt\.com\//i.test(data.usageUrl)
                ? data.usageUrl
                : 'https://chatgpt.com/settings/usage';
            return h(
              'section',
              { className: 'siwc-group', 'aria-labelledby': quotaHeadingId },
              h('h3', { id: quotaHeadingId, className: 'siwc-group-title' }, t('quotaGroup')),
              h(
                'div',
                { className: 'siwc-card' },
                h(
                  'div',
                  { className: 'siwc-row' },
                  h(
                    'div',
                    { className: 'siwc-row-main' },
                    h('div', { className: 'siwc-row-label' }, t('remainingQuota')),
                    h('div', { className: 'siwc-row-description' }, t('quotaUnavailableDetail')),
                  ),
                  h(Badge, { tone: 'neutral' }, t('quotaUnavailable')),
                ),
                h(
                  'div',
                  { className: 'siwc-actions' },
                  h(
                    'a',
                    {
                      className: 'siwc-button',
                      href: usageUrl,
                      target: '_blank',
                      rel: 'noopener noreferrer',
                    },
                    t('usageLink'),
                  ),
                ),
              ),
            );
          };

          return h(
            React.Fragment,
            null,
            h('style', null, CSS),
            h(
              'div',
              {
                className: 'siwc-settings',
                'aria-busy': status.loading || busy || filter.loading || filter.saving || retryState.loading || retryState.saving,
              },
              h(
                'div',
                { className: 'siwc-header' },
                h(
                  'div',
                  { className: 'siwc-heading' },
                  h('h2', { className: 'siwc-title', id: headingId, ref: titleRef, tabIndex: -1 }, t('title')),
                  h('p', { className: 'siwc-subtitle' }, t('subtitle')),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'siwc-button',
                    onClick: () => void refresh(),
                    disabled: refreshDisabled,
                    'aria-label': t('refresh'),
                  },
                  t('refresh'),
                ),
              ),
              alerts.length ? h('div', { className: 'siwc-notices' }, alerts) : null,
              initialNode,
              data ? renderAccountGroup() : null,
              data?.requestLog ? renderRequestLog(data.requestLog) : null,
              data ? renderQuotaGroup() : null,
              calls && (retryState.loading || retryState.data || retryState.error) ? renderRetryPolicyGroup() : null,
              calls && (filter.loading || filter.data || filter.error) ? renderModelFilterGroup() : null,
            ),
          );
        }

        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            {
              name: 'settings.section',
              id: SETTINGS_SECTION_ID,
              order: 15,
              label: () => t('nav'),
            },
            SettingsPage,
          ),
        );
        ctx.slots.inject('settings.section.icon', () =>
          ctx.slots.register(
            {
              name: 'settings.section.icon',
              id: SETTINGS_SECTION_ID,
              order: 15,
            },
            SettingsIcon,
          ),
        );
      },
    };
  },
});
