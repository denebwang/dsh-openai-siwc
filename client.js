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
      quotaGroup: 'Plan balance',
      remainingQuota: 'Remaining ChatGPT plan balance',
      quotaUnavailable: 'Unavailable',
      quotaUnavailableDetail: "OpenAI's Sign in with ChatGPT API does not currently expose remaining plan usage or reset times. This page does not estimate or display an unsupported number.",
      usageLink: 'View usage in ChatGPT',
      lastSignInError: 'Last sign-in error',
      catalogError: 'Model list error',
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
      quotaGroup: '套餐额度',
      remainingQuota: 'ChatGPT 套餐剩余额度',
      quotaUnavailable: '不可用',
      quotaUnavailableDetail: 'OpenAI 的 Sign in with ChatGPT 接口目前不提供剩余额度或重置时间查询。此页面不会估算或显示未经官方支持的数字。',
      usageLink: '在 ChatGPT 中查看用量',
      lastSignInError: '上次登录错误',
      catalogError: '模型列表错误',
    };

    /**
     * The Client Gateway requires every parameter to declare a strict codec,
     * and the Typert registry requires strict codecs to carry a type symbol
     * and a create() factory. This page sends one boolean; the Host validates
     * the value and remains the authority for every business argument.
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
.siwc-diagnostic-time {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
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
          calls = ctx.get(`remote.${REMOTE_NAMESPACE}`) || ctx.remote[REMOTE_NAMESPACE];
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
              if (!alive.current) return;
              setStatus((previous) => ({
                ...previous,
                loading: false,
                error: errorMessage(error) || t('unknownError'),
                mountUnavailable: false,
              }));
              return;
            }
            if (!alive.current) return;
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
              error: null,
              mountUnavailable: false,
            });
            if (!result.value.signedIn) {
              setLogout((previous) => (previous.confirming ? { ...previous, confirming: false } : previous));
            }
          }, [calls]);

          useEffect(() => {
            void loadStatus();
          }, [loadStatus]);

          const refresh = async () => {
            setNotice(null);
            await loadStatus();
          };

          const startLogin = async (useNew) => {
            if (!calls || status.loading || loginBusy || logout.busy || logout.confirming) return;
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
            if (refreshAfter && alive.current) await loadStatus({ invalidateData: true });
          };

          const cancelLogin = () => {
            if (!loginAbort.current) return;
            setLoginCancelling(true);
            loginAbort.current.abort();
          };

          const requestSignOut = () => {
            if (!calls || status.loading || loginBusy || logout.busy) return;
            focusAfterActionRef.current = 'signOut';
            setNotice(null);
            setLogout({ busy: false, confirming: true });
          };

          const cancelSignOut = () => {
            setLogout({ busy: false, confirming: false });
          };

          const confirmSignOut = async () => {
            if (!calls || status.loading || logout.busy) return;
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
            if (refreshAfter && alive.current) await loadStatus({ invalidateData: true });
          };

          const data = status.data;
          const busy = loginBusy || logout.busy;
          const refreshDisabled = status.loading || busy || logout.confirming || !calls;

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
                    disabled: status.loading,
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
                    disabled: status.loading,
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
                        disabled: status.loading,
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
                'aria-busy': status.loading || busy,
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
              data ? renderQuotaGroup() : null,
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
