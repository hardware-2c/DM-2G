(function () {
  'use strict';

  var TOKEN_KEY = 'dm2g_portal_token';
  var LANG_KEY = 'dm2g_portal_lang';
  var VALID_TABS = ['overview', 'info', 'security', 'privacy'];

  var I18N = {
    'zh-Hant': {
      title: 'DM-2G 帳號中心',
      loading: '正在載入帳號資訊…',
      nav: {
        overview: '我的帳號',
        info: '帳號資訊',
        security: '密碼及安全',
        privacy: '個人化推薦'
      },
      quickHome: '帳號總覽',
      quickLogin: '登入',
      quickLogout: '登出',
      idPrefix: 'ID: ',
      copied: '已複製帳號 ID',
      copyFailed: '無法自動複製，請長按 ID',
      manage: '管理 →',
      username: '使用者名稱',
      email: '電子郵件地址',
      phone: '手機號碼',
      serverUid: '伺服器 / 遊戲 UID',
      notSet: '未綁定',
      notSelected: '未選擇',
      password: '密碼',
      lastUpdated: '上次更新 ',
      devices: '信任的裝置',
      devicesHint: '凡是受信任的裝置，使用者可在 DM-2G 中檢視與撤銷已登入的裝置工作階段。',
      noDevices: '目前沒有其他登入中的裝置',
      currentDevice: '目前裝置',
      bindEmail: '綁定電子郵件信箱',
      changeEmail: '更換電子郵件信箱綁定',
      bindPhone: '綁定手機號碼',
      unbindPhone: '解除手機號碼綁定',
      deleteTitle: '註銷帳號',
      deleteBtn: '帳號註銷申請',
      deleteHint: '帳號一經註銷將無法恢復，請謹慎操作。',
      deleteDevHint: '開發帳號（beta）受系統保護，無法自助註銷。',
      update: '更新',
      remove: '刪除',
      marketingTitle: '行銷訂閱管理',
      marketingDesc: '我們會不定期發送電子郵件或通知，向您介紹關於 DM\u20112G 的最新動態與版本公告，您隨時可以在此調整接收偏好。即使關閉此項，您仍會收到與帳號安全及重要系統通知相關的訊息。設定變更可能需要一小段時間生效。',
      targetedTitle: '定向廣告',
      targetedDesc: '允許 DM-2G 在必要範圍內使用裝置與瀏覽識別資訊，以評估與改善遊戲內容推薦品質。關閉後，您仍可能看到一般公告或活動資訊，但不再依個人興趣進行定向推薦。',
      terms: '使用條款',
      policy: '隱私政策',
      contact: '聯絡我們',
      loginTitle: '登入 DM-2G 帳號中心',
      loginSubtitle: '請輸入遊戲帳號與密碼以管理您的帳號資訊、安全設定與隱私偏好。',
      loginAccount: '帳號',
      loginPassword: '密碼',
      loginSubmit: '登入',
      loggingIn: '登入中…',
      forgotLink: '忘記密碼？',
      forgotTitle: '重設密碼',
      forgotSubtitle: '輸入帳號名稱或已綁定信箱，以 6 位信箱驗證碼或管理員簽發的 8 碼一次性重設碼重設密碼。',
      forgotAccountLabel: '帳號名稱或已綁定信箱',
      forgotCodeLabel: '驗證碼 / 重設碼',
      forgotCodePlaceholder: '輸入 6 位數字或 XXXX-XXXX',
      forgotSendCode: '發送驗證碼',
      forgotSendingCode: '發送中…',
      forgotCodeSent: '若此帳號已綁定信箱，驗證碼已寄出（10 分鐘內有效）。未綁定信箱或測試帳號請洽管理員取得一次性重設碼。',
      forgotNewPwLabel: '新密碼（至少 6 個字元）',
      forgotConfirmPwLabel: '確認新密碼',
      forgotSubmit: '確認重設密碼',
      forgotSubmitting: '重設中…',
      forgotBack: '返回登入',
      forgotMissingFields: '請填寫帳號、驗證碼與新密碼',
      forgotResetSuccess: '密碼已重設，請使用新密碼登入',
      cancel: '取消',
      confirm: '確認',
      close: '關閉',
      saved: '已儲存設定',
      deviceRemoved: '已移除該裝置工作階段',
      accountDeleted: '帳號已註銷',
      sessionExpired: '登入階段已失效，請重新登入',
      networkError: '無法連線至伺服器，請稍後再試',
      emailModalTitle: '設定電子郵件地址',
      emailPlaceholder: '請輸入電子郵件地址',
      phoneModalTitle: '綁定手機號碼',
      phonePlaceholder: '例如 +85366881234',
      unbindPhoneTitle: '解除手機號碼綁定',
      unbindPhoneDesc: '確定要解除目前的手機號碼綁定嗎？',
      pwModalTitle: '更新密碼',
      pwCurrent: '目前密碼',
      pwNew: '新密碼（至少 6 個字元）',
      pwConfirm: '確認新密碼',
      pwMismatch: '兩次輸入的新密碼不一致',
      deleteModalTitle: '申請註銷帳號',
      deleteModalDesc: '註銷後您的帳號資料與登入工作階段將永久刪除且無法恢復。請輸入密碼並填寫「註銷」確認。',
      deleteConfirmLabel: '請輸入「註銷」以確認',
      legalTermsBody: 'DM-2G 帳號僅供本專案測試與遊戲服務使用。請妥善保管密碼，勿與他人共用帳號。',
      legalPolicyBody: 'DM-2G 僅儲存帳號認證、伺服器分類、遊戲進度與您主動設定的聯絡與偏好資訊，不會向第三方出售個人資料。',
      legalContactBody: '如需協助或回報帳號問題，請透過 DM-2G 專案團隊窗口聯繫管理員。',
      devTag: '（beta）',
      periods: ['凌晨', '清晨', '上午', '下午', '晚上']
    },
    'zh-Hans': {
      title: 'DM-2G 账号中心',
      loading: '正在加载账号信息…',
      nav: {
        overview: '我的账号',
        info: '账号信息',
        security: '密码及安全',
        privacy: '个性化推荐'
      },
      quickHome: '账号总览',
      quickLogin: '登录',
      quickLogout: '退出登录',
      idPrefix: 'ID: ',
      copied: '已复制账号 ID',
      copyFailed: '无法自动复制，请长按 ID',
      manage: '管理 →',
      username: '用户名',
      email: '电子邮件地址',
      phone: '手机号码',
      serverUid: '服务器 / 游戏 UID',
      notSet: '未绑定',
      notSelected: '未选择',
      password: '密码',
      lastUpdated: '上次更新 ',
      devices: '信任的设备',
      devicesHint: '凡是受信任的设备，用户可在 DM-2G 中查看与撤销已登录的设备会话。',
      noDevices: '目前没有其他登录中的设备',
      currentDevice: '当前设备',
      bindEmail: '绑定电子邮件',
      changeEmail: '更换电子邮件绑定',
      bindPhone: '绑定手机号码',
      unbindPhone: '解除手机号码绑定',
      deleteTitle: '注销账号',
      deleteBtn: '账号注销申请',
      deleteHint: '账号一经注销将无法恢复，请谨慎操作。',
      deleteDevHint: '开发账号（beta）受系统保护，无法自助注销。',
      update: '更新',
      remove: '删除',
      marketingTitle: '营销订阅管理',
      marketingDesc: '我们会不定期发送邮件或通知，介绍 DM-2G 的最新动态与版本公告，您随时可以在此调整偏好。关闭后您仍会收到账号安全与重要系统通知。',
      targetedTitle: '定向广告',
      targetedDesc: '允许 DM-2G 在必要范围内使用设备与浏览标识信息，用于改善内容推荐品质。关闭后您仍可能看到一般公告，但不再按兴趣定向推荐。',
      terms: '使用条款',
      policy: '隐私政策',
      contact: '联系我们',
      loginTitle: '登录 DM-2G 账号中心',
      loginSubtitle: '请输入游戏账号与密码以管理账号信息、安全设置与隐私偏好。',
      loginAccount: '账号',
      loginPassword: '密码',
      loginSubmit: '登录',
      loggingIn: '登录中…',
      forgotLink: '忘记密码？',
      forgotTitle: '重置密码',
      forgotSubtitle: '输入账号名称或已绑定邮箱，使用 6 位邮箱验证码或管理员签发的 8 码一次性重置码重置密码。',
      forgotAccountLabel: '账号名称或已绑定邮箱',
      forgotCodeLabel: '验证码 / 重置码',
      forgotCodePlaceholder: '输入 6 位数字或 XXXX-XXXX',
      forgotSendCode: '发送验证码',
      forgotSendingCode: '发送中…',
      forgotCodeSent: '若此账号已绑定邮箱，验证码已寄出（10 分钟内有效）。未绑定邮箱或测试账号请联系管理员获取一次性重置码。',
      forgotNewPwLabel: '新密码（至少 6 个字符）',
      forgotConfirmPwLabel: '确认新密码',
      forgotSubmit: '确认重置密码',
      forgotSubmitting: '重置中…',
      forgotBack: '返回登录',
      forgotMissingFields: '请填写账号、验证码与新密码',
      forgotResetSuccess: '密码已重置，请使用新密码登录',
      cancel: '取消',
      confirm: '确认',
      close: '关闭',
      saved: '已保存设置',
      deviceRemoved: '已移除该设备会话',
      accountDeleted: '账号已注销',
      sessionExpired: '登录已失效，请重新登录',
      networkError: '无法连接服务器，请稍后重试',
      emailModalTitle: '设置电子邮件地址',
      emailPlaceholder: '请输入电子邮件地址',
      phoneModalTitle: '绑定手机号码',
      phonePlaceholder: '例如 +85366881234',
      unbindPhoneTitle: '解除手机号码绑定',
      unbindPhoneDesc: '确定要解除当前的手机号码绑定吗？',
      pwModalTitle: '更新密码',
      pwCurrent: '当前密码',
      pwNew: '新密码（至少 6 个字符）',
      pwConfirm: '确认新密码',
      pwMismatch: '两次输入的新密码不一致',
      deleteModalTitle: '申请注销账号',
      deleteModalDesc: '注销后账号数据与登录会话将永久删除且无法恢复。请输入密码并填写“註銷”确认。',
      deleteConfirmLabel: '请输入“註銷”以确认',
      legalTermsBody: 'DM-2G 账号仅供本项目测试与游戏服务使用。请妥善保管密码，勿与他人共享账号。',
      legalPolicyBody: 'DM-2G 仅保存账号认证、服务器分类、游戏进度与您主动设置的联系和偏好信息，不会向第三方出售个人数据。',
      legalContactBody: '如需协助或反馈账号问题，请联系 DM-2G 项目团队管理员。',
      devTag: '（beta）',
      periods: ['凌晨', '清晨', '上午', '下午', '晚上']
    },
    en: {
      title: 'DM-2G Account Center',
      loading: 'Loading account…',
      nav: {
        overview: 'My Account',
        info: 'Account Info',
        security: 'Password & Security',
        privacy: 'Recommendations'
      },
      quickHome: 'Overview',
      quickLogin: 'Sign In',
      quickLogout: 'Sign Out',
      idPrefix: 'ID: ',
      copied: 'Account ID copied',
      copyFailed: 'Copy failed. Please copy manually.',
      manage: 'Manage →',
      username: 'Username',
      email: 'Email Address',
      phone: 'Phone Number',
      serverUid: 'Server / Game UID',
      notSet: 'Not set',
      notSelected: 'Unselected',
      password: 'Password',
      lastUpdated: 'Last updated ',
      devices: 'Trusted Devices',
      devicesHint: 'Review and revoke signed-in devices across DM-2G sessions.',
      noDevices: 'No active devices found',
      currentDevice: 'This device',
      bindEmail: 'Add Email',
      changeEmail: 'Change Email',
      bindPhone: 'Add Phone',
      unbindPhone: 'Remove Phone',
      deleteTitle: 'Delete Account',
      deleteBtn: 'Request Deletion',
      deleteHint: 'Once deleted, your account cannot be recovered. Please proceed with caution.',
      deleteDevHint: 'Developer accounts (beta) are protected and cannot be self-deleted.',
      update: 'Update',
      remove: 'Delete',
      marketingTitle: 'Marketing Subscriptions',
      marketingDesc: 'Receive occasional updates about DM-2G releases and announcements. Security and essential service notices are still delivered even if disabled.',
      targetedTitle: 'Targeted Ads',
      targetedDesc: 'Allow DM-2G to use device and session identifiers to tailor content recommendations. Turning this off disables interest-based targeting.',
      terms: 'Terms of Service',
      policy: 'Privacy Policy',
      contact: 'Contact Us',
      loginTitle: 'Sign in to DM-2G Account',
      loginSubtitle: 'Use your game account and password to manage profile, security, and privacy settings.',
      loginAccount: 'Account',
      loginPassword: 'Password',
      loginSubmit: 'Sign In',
      loggingIn: 'Signing in…',
      forgotLink: 'Forgot password?',
      forgotTitle: 'Reset Password',
      forgotSubtitle: 'Enter your username or linked email, then use a 6-digit email code or an 8-character one-time code issued by an administrator.',
      forgotAccountLabel: 'Username or linked email',
      forgotCodeLabel: 'Verification / Reset Code',
      forgotCodePlaceholder: '6 digits or XXXX-XXXX',
      forgotSendCode: 'Send Code',
      forgotSendingCode: 'Sending…',
      forgotCodeSent: 'If this account has a linked email, a verification code has been sent (valid for 10 min). Contact an administrator if no email is linked.',
      forgotNewPwLabel: 'New Password (6+ chars)',
      forgotConfirmPwLabel: 'Confirm New Password',
      forgotSubmit: 'Reset Password',
      forgotSubmitting: 'Resetting…',
      forgotBack: 'Back to Sign In',
      forgotMissingFields: 'Please enter account, reset code, and new password',
      forgotResetSuccess: 'Password reset. Please sign in with your new password.',
      cancel: 'Cancel',
      confirm: 'Confirm',
      close: 'Close',
      saved: 'Settings saved',
      deviceRemoved: 'Device session removed',
      accountDeleted: 'Account deleted',
      sessionExpired: 'Session expired. Please sign in again.',
      networkError: 'Network error. Please try again.',
      emailModalTitle: 'Update Email Address',
      emailPlaceholder: 'you@example.com',
      phoneModalTitle: 'Update Phone Number',
      phonePlaceholder: '+85366881234',
      unbindPhoneTitle: 'Remove Phone Number',
      unbindPhoneDesc: 'Remove the currently linked phone number from your account?',
      pwModalTitle: 'Update Password',
      pwCurrent: 'Current Password',
      pwNew: 'New Password (6+ chars)',
      pwConfirm: 'Confirm New Password',
      pwMismatch: 'New passwords do not match',
      deleteModalTitle: 'Delete Account',
      deleteModalDesc: 'This permanently deletes your account and all sessions. Enter your password and type "註銷" to confirm.',
      deleteConfirmLabel: 'Type "註銷" to confirm',
      legalTermsBody: 'DM-2G accounts are provided for game access and testing. Keep your password confidential.',
      legalPolicyBody: 'DM-2G stores authentication data, server region, gameplay data, and optional preferences you set. Data is not sold to third parties.',
      legalContactBody: 'Contact the DM-2G team administrators for account support.',
      devTag: ' (beta)',
      periods: ['Late night ', 'Early AM ', 'AM ', 'PM ', 'Evening ']
    }
  };

  var state = {
    lang: readStorage(LANG_KEY) || 'zh-Hant',
    tab: 'overview',
    token: readStorage(TOKEN_KEY) || '',
    account: null,
    navOpen: false,
    quickOpen: false,
    modalSubmit: null,
    resetCooldown: 0,
    resetSending: false,
    resetTimer: null
  };
  if (!I18N[state.lang]) state.lang = 'zh-Hant';

  function clearResetTimer() {
    if (state.resetTimer) {
      clearInterval(state.resetTimer);
      state.resetTimer = null;
    }
  }

  function updateSendCodeBtn() {
    var btn = el('sendResetCodeBtn');
    if (!btn) return;
    var d = t();
    if (state.resetSending) {
      btn.disabled = true;
      btn.textContent = d.forgotSendingCode;
    } else if (state.resetCooldown > 0) {
      btn.disabled = true;
      btn.textContent = state.resetCooldown + 's';
    } else {
      btn.disabled = false;
      btn.textContent = d.forgotSendCode;
    }
  }

  function startResetCooldown(seconds) {
    clearResetTimer();
    var remaining = Math.max(0, Math.ceil(Number(seconds) || 0));
    state.resetCooldown = remaining;
    updateSendCodeBtn();
    if (remaining <= 0) return;
    state.resetTimer = setInterval(function () {
      remaining -= 1;
      if (remaining <= 0) {
        clearResetTimer();
        state.resetCooldown = 0;
      } else {
        state.resetCooldown = remaining;
      }
      updateSendCodeBtn();
    }, 1000);
  }

  var toastTimer = null;

  function t() {
    return I18N[state.lang] || I18N['zh-Hant'];
  }

  function readStorage(key) {
    try {
      return window.sessionStorage ? window.sessionStorage.getItem(key) || '' : '';
    } catch (e) {
      return '';
    }
  }

  function writeStorage(key, value) {
    try {
      if (!window.sessionStorage) return;
      if (!value) window.sessionStorage.removeItem(key);
      else window.sessionStorage.setItem(key, value);
    } catch (e) {
      // ignore storage errors
    }
  }

  function el(id) {
    return document.getElementById(id);
  }

  function setText(id, value) {
    var node = el(id);
    if (node) node.textContent = value;
  }

  function showToast(msg) {
    var node = el('toast');
    if (!node) return;
    node.textContent = msg;
    node.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.hidden = true;
    }, 2400);
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatDateOnly(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }

  function formatTimestamp(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var h = d.getHours();
    var p = t().periods;
    var label;
    if (h < 5) label = p[0];
    else if (h < 8) label = p[1];
    else if (h < 12) label = p[2];
    else if (h < 18) label = p[3];
    else label = p[4];
    var hour12 = h % 12;
    if (hour12 === 0) hour12 = 12;
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
      label + pad2(hour12) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function createSvgIcon(type) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '19');
    svg.setAttribute('height', '19');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    if (type === 'desktop') {
      var rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', '3');
      rect.setAttribute('y', '4');
      rect.setAttribute('width', '18');
      rect.setAttribute('height', '12');
      rect.setAttribute('rx', '2');
      var stand = document.createElementNS(svgNS, 'path');
      stand.setAttribute('d', 'M8 20h8M12 16v4');
      svg.appendChild(rect);
      svg.appendChild(stand);
    } else if (type === 'ios' || type === 'android') {
      var phone = document.createElementNS(svgNS, 'rect');
      phone.setAttribute('x', '7');
      phone.setAttribute('y', '2.5');
      phone.setAttribute('width', '10');
      phone.setAttribute('height', '19');
      phone.setAttribute('rx', '2');
      var dot = document.createElementNS(svgNS, 'line');
      dot.setAttribute('x1', '10.5');
      dot.setAttribute('y1', '18');
      dot.setAttribute('x2', '13.5');
      dot.setAttribute('y2', '18');
      svg.appendChild(phone);
      svg.appendChild(dot);
    } else {
      var circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', '12');
      circle.setAttribute('cy', '12');
      circle.setAttribute('r', '9');
      var line = document.createElementNS(svgNS, 'path');
      line.setAttribute('d', 'M3.6 9h16.8M3.6 15h16.8');
      var mer = document.createElementNS(svgNS, 'path');
      mer.setAttribute('d', 'M12 3a14.5 14.5 0 0 1 0 18M12 3a14.5 14.5 0 0 0 0 18');
      svg.appendChild(circle);
      svg.appendChild(line);
      svg.appendChild(mer);
    }
    return svg;
  }

  function detectClientDevice() {
    var ua = navigator.userAgent || '';
    if (/micromessenger/i.test(ua)) {
      return {
        name: /iphone|ipad/i.test(ua) ? 'iPhone (微信)' : 'Android (微信)',
        model: /iphone|ipad/i.test(ua) ? 'iOS WeChat WebView' : 'WeChat WebView',
        type: /iphone|ipad/i.test(ua) ? 'ios' : /android/i.test(ua) ? 'android' : 'wechat'
      };
    }
    if (/iphone/i.test(ua)) return { name: 'iPhone', model: 'iOS Safari', type: 'ios' };
    if (/ipad/i.test(ua)) return { name: 'iPad', model: 'iPadOS Safari', type: 'ios' };
    if (/android/i.test(ua)) return { name: 'Android', model: 'Android Browser', type: 'android' };
    if (/macintosh|mac os x/i.test(ua)) return { name: 'Mac 電腦', model: 'macOS 瀏覽器', type: 'desktop' };
    if (/windows/i.test(ua)) return { name: 'Windows 電腦', model: 'Windows 瀏覽器', type: 'desktop' };
    return { name: '網頁瀏覽器', model: '', type: 'web' };
  }

  function apiFetch(path, options) {
    var opts = options || {};
    var headers = { 'Content-Type': 'application/json' };
    if (opts.auth !== false && state.token) {
      headers.Authorization = 'Bearer ' + state.token;
    }
    return fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.text().then(function (raw) {
        var data = {};
        if (raw) {
          try { data = JSON.parse(raw); } catch (e) { data = {}; }
        }
        if (!res.ok) {
          var err = new Error(data.error || t().networkError);
          err.status = res.status;
          err.code = data.code || 'HTTP_ERROR';
          err.retryAfter = Number(data.retryAfter) || 0;
          throw err;
        }
        return data;
      });
    });
  }

  function setViewMode(mode) {
    var isPortal = mode === 'portal';
    var isLogin = mode === 'login';
    var isForgot = mode === 'forgot';
    el('loadingView').hidden = mode !== 'loading';
    el('loginView').hidden = !isLogin;
    var forgotView = el('forgotView');
    if (forgotView) forgotView.hidden = !isForgot;
    el('portalView').hidden = !isPortal;
    el('subbarWrap').hidden = !isPortal;
    el('topbarLoginBtn').hidden = !(isLogin || isForgot);
    el('quickMenuBtn').hidden = !isPortal;
    el('quickHomeBtn').hidden = !isPortal;
    el('quickLogoutBtn').hidden = !isPortal;
    if (!isPortal) {
      closeMenus();
    }
    if (!isForgot) {
      clearResetTimer();
      state.resetCooldown = 0;
      state.resetSending = false;
    }
  }

  function closeMenus() {
    state.navOpen = false;
    state.quickOpen = false;
    el('navDrawer').hidden = true;
    el('navToggleBtn').setAttribute('aria-expanded', 'false');
    el('quickMenu').hidden = true;
    el('quickMenuBtn').setAttribute('aria-expanded', 'false');
  }

  function applyTexts() {
    var d = t();
    document.title = d.title;
    document.documentElement.lang = state.lang;
    setText('loadingText', d.loading);
    setText('topbarLoginBtn', d.quickLogin);
    setText('quickHomeBtn', d.quickHome);
    setText('quickLogoutBtn', d.quickLogout);
    setText('idPrefixLabel', d.idPrefix);

    setText('ovInfoTitle', d.nav.info);
    setText('ovInfoManage', d.manage);
    setText('ovUsernameLabel', d.username);
    setText('ovEmailLabel', d.email);
    setText('ovPhoneLabel', d.phone);
    setText('ovServerUidLabel', d.serverUid);

    setText('ovSecTitle', d.nav.security);
    setText('ovSecManage', d.manage);
    setText('ovPasswordLabel', d.password);
    setText('ovDevicesLabel', d.devices);
    setText('ovDevicesHint', d.devicesHint);

    setText('infoCardTitle', d.nav.info);
    setText('infoUsernameLabel', d.username);
    setText('infoEmailLabel', d.email);
    setText('infoPhoneLabel', d.phone);
    setText('deleteCardTitle', d.deleteTitle);
    setText('deleteAccountBtn', d.deleteBtn);

    setText('secCardTitle', d.nav.security);
    setText('secPasswordLabel', d.password);
    setText('updatePasswordBtn', d.update);
    setText('devicesCardTitle', d.devices);

    setText('privacyCardTitle', d.nav.privacy);
    setText('marketingTitle', d.marketingTitle);
    setText('marketingDesc', d.marketingDesc);
    setText('targetedTitle', d.targetedTitle);
    setText('targetedDesc', d.targetedDesc);

    setText('termsLink', d.terms);
    setText('privacyPolicyLink', d.policy);
    setText('contactLink', d.contact);

    setText('loginTitle', d.loginTitle);
    setText('loginSubtitle', d.loginSubtitle);
    setText('loginAccountLabel', d.loginAccount);
    setText('loginPasswordLabel', d.loginPassword);
    setText('loginSubmitBtn', d.loginSubmit);
    setText('forgotPasswordBtn', d.forgotLink);

    setText('forgotTitle', d.forgotTitle);
    setText('forgotSubtitle', d.forgotSubtitle);
    setText('forgotAccountLabel', d.forgotAccountLabel);
    setText('forgotCodeLabel', d.forgotCodeLabel);
    var forgotCodeInput = el('forgotCodeInput');
    if (forgotCodeInput) forgotCodeInput.placeholder = d.forgotCodePlaceholder;
    setText('forgotNewPwLabel', d.forgotNewPwLabel);
    setText('forgotConfirmPwLabel', d.forgotConfirmPwLabel);
    setText('forgotSubmitBtn', d.forgotSubmit);
    setText('forgotBackBtn', d.forgotBack);
    updateSendCodeBtn();

    setText('modalCancelBtn', d.cancel);
    setText('modalSubmitBtn', d.confirm);
    el('langSelect').value = state.lang;

    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) {
      var key = items[i].getAttribute('data-tab');
      items[i].textContent = d.nav[key] || key;
      items[i].classList.toggle('active', key === state.tab);
    }
    setText('currentSectionTitle', d.nav[state.tab] || d.nav.overview);
  }

  function renderAccount() {
    var d = t();
    var acc = state.account;
    if (!acc) return;

    var displayName = acc.usernameMasked || acc.username || '—';
    if (acc.accountType === 'test') displayName += d.devTag;
    var serverUid = (acc.server || d.notSelected) + ' / ' + (acc.uid || '—');
    var pwText = d.lastUpdated + formatDateOnly(acc.passwordUpdatedAt);

    setText('accountIdValue', acc.accountId || '—');
    setText('ovUsernameVal', displayName);
    setText('ovEmailVal', acc.hasEmail ? acc.emailMasked : d.notSet);
    setText('ovPhoneVal', acc.hasPhone ? acc.phoneMasked : d.notSet);
    setText('ovServerUidVal', serverUid);
    setText('ovPasswordVal', pwText);
    setText('ovDevicesCount', String((acc.devices || []).length));

    setText('infoUsernameVal', displayName);
    setText('infoEmailVal', acc.hasEmail ? acc.emailMasked : d.notSet);
    setText('emailActionBtn', acc.hasEmail ? d.changeEmail : d.bindEmail);
    setText('infoPhoneVal', acc.hasPhone ? acc.phoneMasked : d.notSet);
    setText('phoneActionBtn', acc.hasPhone ? d.unbindPhone : d.bindPhone);

    var delBtn = el('deleteAccountBtn');
    if (acc.accountType === 'test') {
      delBtn.disabled = true;
      setText('deleteCardHint', d.deleteDevHint);
    } else {
      delBtn.disabled = false;
      setText('deleteCardHint', d.deleteHint);
    }

    setText('secPasswordVal', pwText);
    renderDevices(acc.devices || []);

    var prefs = acc.preferences || {};
    el('marketingSwitch').setAttribute('aria-checked', prefs.marketingSubscribed ? 'true' : 'false');
    el('targetedSwitch').setAttribute('aria-checked', prefs.targetedAds ? 'true' : 'false');
  }

  function renderDevices(devices) {
    var d = t();
    var container = el('deviceList');
    while (container.firstChild) container.removeChild(container.firstChild);
    if (!devices.length) {
      var empty = document.createElement('p');
      empty.className = 'helper-copy';
      empty.textContent = d.noDevices;
      container.appendChild(empty);
      return;
    }

    devices.forEach(function (dev) {
      var row = document.createElement('div');
      row.className = 'device-row';

      var badge = document.createElement('div');
      badge.className = 'device-badge' + (dev.deviceType === 'desktop' ? ' device-badge--desktop' : '');
      badge.appendChild(createSvgIcon(dev.deviceType));

      var info = document.createElement('div');
      info.className = 'device-info';

      var nameEl = document.createElement('div');
      nameEl.className = 'device-name';
      nameEl.appendChild(document.createTextNode(dev.deviceName || 'DM-2G'));
      if (dev.isCurrent) {
        var cur = document.createElement('span');
        cur.className = 'device-current';
        cur.textContent = d.currentDevice;
        nameEl.appendChild(cur);
      }
      info.appendChild(nameEl);

      if (dev.deviceModel) {
        var modelEl = document.createElement('div');
        modelEl.className = 'device-model';
        modelEl.textContent = dev.deviceModel;
        info.appendChild(modelEl);
      }

      var timeEl = document.createElement('div');
      timeEl.className = 'device-time';
      timeEl.textContent = formatTimestamp(dev.lastUsedAt || dev.createdAt);
      info.appendChild(timeEl);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link-btn device-remove';
      btn.textContent = d.remove;
      btn.addEventListener('click', function () {
        handleRemoveDevice(dev.id);
      });

      row.appendChild(badge);
      row.appendChild(info);
      row.appendChild(btn);
      container.appendChild(row);
    });
  }

  function switchTab(tab, updateHash) {
    if (VALID_TABS.indexOf(tab) === -1) tab = 'overview';
    state.tab = tab;
    el('tabOverview').hidden = tab !== 'overview';
    el('tabInfo').hidden = tab !== 'info';
    el('tabSecurity').hidden = tab !== 'security';
    el('tabPrivacy').hidden = tab !== 'privacy';
    applyTexts();
    closeMenus();
    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#' + tab);
    }
  }

  function openModal(opts) {
    setText('modalTitle', opts.title || '');
    var desc = el('modalDesc');
    desc.textContent = opts.desc || '';
    desc.hidden = !opts.desc;
    var err = el('modalError');
    err.textContent = '';
    err.hidden = true;
    var fieldsWrap = el('modalFields');
    while (fieldsWrap.firstChild) fieldsWrap.removeChild(fieldsWrap.firstChild);

    (opts.fields || []).forEach(function (f) {
      var group = document.createElement('label');
      group.className = 'field-group';
      var label = document.createElement('span');
      label.className = 'field-label';
      label.textContent = f.label;
      var input = document.createElement('input');
      input.className = 'text-input';
      input.type = f.type || 'text';
      input.name = f.name;
      input.placeholder = f.placeholder || '';
      if (f.autocomplete) input.autocomplete = f.autocomplete;
      group.appendChild(label);
      group.appendChild(input);
      fieldsWrap.appendChild(group);
    });

    el('modalCancelBtn').hidden = Boolean(opts.infoOnly);
    el('modalSubmitBtn').textContent = opts.submitLabel || (opts.infoOnly ? t().close : t().confirm);
    el('modalSubmitBtn').disabled = false;
    state.modalSubmit = opts.onSubmit || null;
    el('modalBackdrop').hidden = false;
  }

  function closeModal() {
    el('modalBackdrop').hidden = true;
    state.modalSubmit = null;
  }

  function showModalError(message) {
    var err = el('modalError');
    err.textContent = message;
    err.hidden = false;
  }

  function handleUnauthorized() {
    state.token = '';
    state.account = null;
    writeStorage(TOKEN_KEY, '');
    setViewMode('login');
    showToast(t().sessionExpired);
  }

  function loadAccount() {
    return apiFetch('/api/account', { method: 'GET' })
      .then(function (data) {
        state.account = data.account;
        setViewMode('portal');
        renderAccount();
        switchTab(state.tab, false);
      })
      .catch(function (err) {
        if (err.status === 401) {
          handleUnauthorized();
          return;
        }
        setViewMode('login');
        showToast(err.message || t().networkError);
      });
  }

  function handleRemoveDevice(deviceId) {
    apiFetch('/api/account', {
      method: 'POST',
      body: { action: 'removeDevice', deviceId: deviceId }
    }).then(function (data) {
      if (data.revokedCurrent) {
        state.token = '';
        state.account = null;
        writeStorage(TOKEN_KEY, '');
        setViewMode('login');
        showToast(t().deviceRemoved);
        return;
      }
      if (state.account) {
        state.account.devices = data.devices || [];
        renderAccount();
      }
      showToast(t().deviceRemoved);
    }).catch(function (err) {
      if (err.status === 401) return handleUnauthorized();
      showToast(err.message || t().networkError);
    });
  }

  function togglePreference(key) {
    if (!state.account) return;
    var prefs = state.account.preferences || {};
    var nextVal = !prefs[key];
    var patch = { action: 'updatePreferences' };
    patch[key] = nextVal;
    var swId = key === 'marketingSubscribed' ? 'marketingSwitch' : 'targetedSwitch';
    el(swId).setAttribute('aria-checked', nextVal ? 'true' : 'false');

    apiFetch('/api/account', {
      method: 'PATCH',
      body: patch
    }).then(function (data) {
      state.account = data.account;
      renderAccount();
      showToast(t().saved);
    }).catch(function (err) {
      el(swId).setAttribute('aria-checked', nextVal ? 'false' : 'true');
      if (err.status === 401) return handleUnauthorized();
      showToast(err.message || t().networkError);
    });
  }

  function bindEvents() {
    el('brandLink').addEventListener('click', function (e) {
      e.preventDefault();
      if (state.account) switchTab('overview', true);
    });

    el('topbarLoginBtn').addEventListener('click', function () {
      closeMenus();
      closeModal();
      setViewMode('login');
      var input = el('loginAccountInput');
      if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
      }
    });

    el('navToggleBtn').addEventListener('click', function () {
      state.quickOpen = false;
      el('quickMenu').hidden = true;
      el('quickMenuBtn').setAttribute('aria-expanded', 'false');
      state.navOpen = !state.navOpen;
      el('navDrawer').hidden = !state.navOpen;
      el('navToggleBtn').setAttribute('aria-expanded', state.navOpen ? 'true' : 'false');
    });

    el('quickMenuBtn').addEventListener('click', function () {
      state.navOpen = false;
      el('navDrawer').hidden = true;
      el('navToggleBtn').setAttribute('aria-expanded', 'false');
      state.quickOpen = !state.quickOpen;
      el('quickMenu').hidden = !state.quickOpen;
      el('quickMenuBtn').setAttribute('aria-expanded', state.quickOpen ? 'true' : 'false');
    });

    el('quickHomeBtn').addEventListener('click', function () {
      if (state.account) switchTab('overview', true);
      else closeMenus();
    });

    el('quickLogoutBtn').addEventListener('click', function () {
      closeMenus();
      var token = state.token;
      state.token = '';
      state.account = null;
      writeStorage(TOKEN_KEY, '');
      setViewMode('login');
      if (token) {
        fetch('/api/logout', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token }
        }).catch(function () {});
      }
    });

    el('langQuickBtn').addEventListener('click', function () {
      el('langSelect').scrollIntoView({ behavior: 'smooth', block: 'center' });
      el('langSelect').focus();
    });

    el('langSelect').addEventListener('change', function (e) {
      var next = e.target.value;
      if (!I18N[next]) return;
      state.lang = next;
      writeStorage(LANG_KEY, next);
      applyTexts();
      if (state.account) renderAccount();
    });

    var navItems = document.querySelectorAll('.nav-item');
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].addEventListener('click', function (e) {
        switchTab(e.currentTarget.getAttribute('data-tab'), true);
      });
    }

    var jumpBtns = document.querySelectorAll('[data-nav]');
    for (var j = 0; j < jumpBtns.length; j++) {
      jumpBtns[j].addEventListener('click', function (e) {
        switchTab(e.currentTarget.getAttribute('data-nav'), true);
      });
    }

    document.addEventListener('click', function (e) {
      if (!el('subbarWrap').contains(e.target) && !el('quickMenu').contains(e.target) && !el('quickMenuBtn').contains(e.target)) {
        closeMenus();
      }
    });

    el('copyIdBtn').addEventListener('click', function () {
      var idVal = state.account && state.account.accountId ? state.account.accountId : '';
      if (!idVal) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(idVal).then(function () {
          showToast(t().copied);
        }).catch(function () {
          showToast(t().copyFailed);
        });
      } else {
        showToast(t().copyFailed);
      }
    });

    el('emailActionBtn').addEventListener('click', function () {
      var d = t();
      openModal({
        title: d.emailModalTitle,
        fields: [{ name: 'email', type: 'email', label: d.email, placeholder: d.emailPlaceholder }],
        onSubmit: function (values) {
          return apiFetch('/api/account', {
            method: 'PATCH',
            body: { action: 'updateEmail', email: values.email || '' }
          }).then(function (data) {
            state.account = data.account;
            renderAccount();
            closeModal();
            showToast(d.saved);
          });
        }
      });
    });

    el('phoneActionBtn').addEventListener('click', function () {
      var d = t();
      if (state.account && state.account.hasPhone) {
        openModal({
          title: d.unbindPhoneTitle,
          desc: d.unbindPhoneDesc,
          onSubmit: function () {
            return apiFetch('/api/account', {
              method: 'PATCH',
              body: { action: 'unbindPhone' }
            }).then(function (data) {
              state.account = data.account;
              renderAccount();
              closeModal();
              showToast(d.saved);
            });
          }
        });
        return;
      }
      openModal({
        title: d.phoneModalTitle,
        fields: [{ name: 'phone', type: 'tel', label: d.phone, placeholder: d.phonePlaceholder }],
        onSubmit: function (values) {
          return apiFetch('/api/account', {
            method: 'PATCH',
            body: { action: 'updatePhone', phone: values.phone || '' }
          }).then(function (data) {
            state.account = data.account;
            renderAccount();
            closeModal();
            showToast(d.saved);
          });
        }
      });
    });

    el('updatePasswordBtn').addEventListener('click', function () {
      var d = t();
      openModal({
        title: d.pwModalTitle,
        fields: [
          { name: 'currentPassword', type: 'password', label: d.pwCurrent, autocomplete: 'current-password' },
          { name: 'newPassword', type: 'password', label: d.pwNew, autocomplete: 'new-password' },
          { name: 'confirmPassword', type: 'password', label: d.pwConfirm, autocomplete: 'new-password' }
        ],
        onSubmit: function (values) {
          if ((values.newPassword || '') !== (values.confirmPassword || '')) {
            return Promise.reject(new Error(d.pwMismatch));
          }
          return apiFetch('/api/account', {
            method: 'PATCH',
            body: {
              action: 'updatePassword',
              currentPassword: values.currentPassword || '',
              newPassword: values.newPassword || ''
            }
          }).then(function (data) {
            state.account = data.account;
            renderAccount();
            closeModal();
            showToast(d.saved);
          });
        }
      });
    });

    el('deleteAccountBtn').addEventListener('click', function () {
      var d = t();
      if (!state.account || state.account.accountType === 'test') return;
      openModal({
        title: d.deleteModalTitle,
        desc: d.deleteModalDesc,
        fields: [
          { name: 'password', type: 'password', label: d.loginPassword, autocomplete: 'current-password' },
          { name: 'confirmText', type: 'text', label: d.deleteConfirmLabel, placeholder: '註銷' }
        ],
        onSubmit: function (values) {
          return apiFetch('/api/account', {
            method: 'POST',
            body: {
              action: 'deleteAccount',
              password: values.password || '',
              confirmText: values.confirmText || ''
            }
          }).then(function () {
            state.token = '';
            state.account = null;
            writeStorage(TOKEN_KEY, '');
            closeModal();
            setViewMode('login');
            showToast(d.accountDeleted);
          });
        }
      });
    });

    el('marketingSwitch').addEventListener('click', function () {
      togglePreference('marketingSubscribed');
    });

    el('targetedSwitch').addEventListener('click', function () {
      togglePreference('targetedAds');
    });

    el('termsLink').addEventListener('click', function () {
      openModal({ title: t().terms, desc: t().legalTermsBody, infoOnly: true });
    });
    el('privacyPolicyLink').addEventListener('click', function () {
      openModal({ title: t().policy, desc: t().legalPolicyBody, infoOnly: true });
    });
    el('contactLink').addEventListener('click', function () {
      openModal({ title: t().contact, desc: t().legalContactBody, infoOnly: true });
    });

    el('modalCloseBtn').addEventListener('click', closeModal);
    el('modalCancelBtn').addEventListener('click', closeModal);
    el('modalBackdrop').addEventListener('click', function (e) {
      if (e.target === el('modalBackdrop')) closeModal();
    });

    el('modalForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!state.modalSubmit) {
        closeModal();
        return;
      }
      var values = {};
      var inputs = el('modalFields').querySelectorAll('input');
      for (var k = 0; k < inputs.length; k++) {
        values[inputs[k].name] = inputs[k].value;
      }
      var submitBtn = el('modalSubmitBtn');
      submitBtn.disabled = true;
      el('modalError').hidden = true;
      Promise.resolve()
        .then(function () { return state.modalSubmit(values); })
        .catch(function (err) {
          submitBtn.disabled = false;
          if (err && err.status === 401 && err.code === 'UNAUTHORIZED') {
            closeModal();
            handleUnauthorized();
            return;
          }
          showModalError((err && err.message) || t().networkError);
        });
    });

    el('forgotPasswordBtn').addEventListener('click', function () {
      var loginAcc = (el('loginAccountInput').value || '').trim();
      var forgotAcc = el('forgotAccountInput');
      if (forgotAcc && !forgotAcc.value && loginAcc) forgotAcc.value = loginAcc;
      el('forgotInfo').hidden = true;
      el('forgotError').hidden = true;
      el('forgotNewPwInput').value = '';
      el('forgotConfirmPwInput').value = '';
      setViewMode('forgot');
      if (forgotAcc) forgotAcc.focus();
    });

    el('forgotBackBtn').addEventListener('click', function () {
      clearResetTimer();
      state.resetCooldown = 0;
      state.resetSending = false;
      el('forgotInfo').hidden = true;
      el('forgotError').hidden = true;
      setViewMode('login');
      var input = el('loginAccountInput');
      if (input) input.focus();
    });

    el('sendResetCodeBtn').addEventListener('click', function () {
      if (state.resetSending || state.resetCooldown > 0) return;
      var d = t();
      var account = (el('forgotAccountInput').value || '').trim();
      var infoEl = el('forgotInfo');
      var errEl = el('forgotError');
      infoEl.hidden = true;
      errEl.hidden = true;
      if (!account) {
        errEl.textContent = d.forgotAccountLabel;
        errEl.hidden = false;
        return;
      }
      state.resetSending = true;
      updateSendCodeBtn();
      apiFetch('/api/account', {
        method: 'POST',
        auth: false,
        body: { action: 'requestPasswordReset', account: account }
      }).then(function (data) {
        state.resetSending = false;
        infoEl.textContent = (data && data.message) || d.forgotCodeSent;
        infoEl.hidden = false;
        startResetCooldown((data && data.cooldownSeconds) || 60);
      }).catch(function (err) {
        state.resetSending = false;
        errEl.textContent = (err && err.message) || d.networkError;
        errEl.hidden = false;
        if (err && err.code === 'RESET_COOLDOWN' && err.retryAfter > 0) {
          startResetCooldown(err.retryAfter);
        } else {
          updateSendCodeBtn();
        }
      });
    });

    el('forgotForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = t();
      var account = (el('forgotAccountInput').value || '').trim();
      var code = (el('forgotCodeInput').value || '').trim();
      var newPassword = el('forgotNewPwInput').value || '';
      var confirmPassword = el('forgotConfirmPwInput').value || '';
      var infoEl = el('forgotInfo');
      var errEl = el('forgotError');
      infoEl.hidden = true;
      errEl.hidden = true;
      if (!account || !code || !newPassword) {
        errEl.textContent = d.forgotMissingFields;
        errEl.hidden = false;
        return;
      }
      if (newPassword !== confirmPassword) {
        errEl.textContent = d.pwMismatch;
        errEl.hidden = false;
        return;
      }
      var btn = el('forgotSubmitBtn');
      btn.disabled = true;
      btn.textContent = d.forgotSubmitting;
      apiFetch('/api/account', {
        method: 'POST',
        auth: false,
        body: { action: 'resetPassword', account: account, code: code, newPassword: newPassword }
      }).then(function () {
        btn.disabled = false;
        btn.textContent = t().forgotSubmit;
        clearResetTimer();
        state.resetCooldown = 0;
        el('forgotCodeInput').value = '';
        el('forgotNewPwInput').value = '';
        el('forgotConfirmPwInput').value = '';
        el('loginAccountInput').value = account;
        el('loginPasswordInput').value = '';
        setViewMode('login');
        showToast(t().forgotResetSuccess);
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = t().forgotSubmit;
        errEl.textContent = (err && err.message) || d.networkError;
        errEl.hidden = false;
      });
    });

    el('loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = t();
      var account = (el('loginAccountInput').value || '').trim();
      var password = el('loginPasswordInput').value || '';
      var errEl = el('loginError');
      errEl.hidden = true;
      if (!account || !password) {
        errEl.textContent = d.loginSubtitle;
        errEl.hidden = false;
        return;
      }
      var btn = el('loginSubmitBtn');
      btn.disabled = true;
      btn.textContent = d.loggingIn;
      apiFetch('/api/login', {
        method: 'POST',
        auth: false,
        body: { account: account, password: password, device: detectClientDevice() }
      }).then(function (data) {
        state.token = data.token;
        writeStorage(TOKEN_KEY, data.token);
        el('loginPasswordInput').value = '';
        btn.disabled = false;
        btn.textContent = t().loginSubmit;
        return loadAccount();
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = t().loginSubmit;
        errEl.textContent = (err && err.message) || d.networkError;
        errEl.hidden = false;
      });
    });
  }

  function bootstrap() {
    applyTexts();
    bindEvents();

    var hash = String(window.location.hash || '').replace(/^#/, '');
    var ticketMatch = hash.match(/(?:^|&)ticket=([a-f0-9]{64})(?:&|$)/i);
    if (VALID_TABS.indexOf(hash) !== -1) {
      state.tab = hash;
    }

    if (ticketMatch) {
      var ticket = ticketMatch[1];
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      setViewMode('loading');
      apiFetch('/api/portal-ticket', {
        method: 'POST',
        auth: false,
        body: { ticket: ticket, device: detectClientDevice() }
      }).then(function (data) {
        state.token = data.token;
        writeStorage(TOKEN_KEY, data.token);
        return loadAccount();
      }).catch(function (err) {
        setViewMode('login');
        showToast((err && err.message) || t().sessionExpired);
      });
      return;
    }

    if (state.token) {
      setViewMode('loading');
      loadAccount();
      return;
    }

    setViewMode('login');
  }

  bootstrap();
})();
