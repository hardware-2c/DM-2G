(function () {
  'use strict';

  var TOKEN_KEY = 'dm2g_admin_token';
  var ADMIN_KEY_STORAGE = 'dm2g_admin_access_key';
  var ADMIN_APP_VERSION = 'v1.0';
  var LANGS = [
    { code: 'zh', label: '繁體中文 (zh)' },
    { code: 'cn', label: '简体中文 (cn)' },
    { code: 'en', label: 'English (en)' },
    { code: 'pt', label: 'Português (pt)' }
  ];
  var GLOSSARY_TERM_CATS = [
    { id: 'system', label: '系統', rule: '各種按鈕點擊的名稱' },
    { id: 'battle', label: '戰鬥', rule: '與戰鬥系統計算相關的算戰鬥' },
    { id: 'story', label: '劇情', rule: '只在劇情中使用的算劇情' },
    { id: 'adventure', label: '冒險', rule: '會在平時遊玩的時候（非戰鬥）使用的算冒險' },
    { id: 'general', label: '一般', rule: '其他分類到一般' }
  ];
  var GLOSSARY_CATS = [
    { id: 'system', label: '系統', rule: '各種按鈕點擊的名稱' },
    { id: 'item', label: '道具', rule: '可以放進背包的算道具（細分：養成素材、智樞、載道、其他素材、消耗品、任務、貴重物）' },
    { id: 'battle', label: '戰鬥', rule: '與戰鬥系統計算相關的算戰鬥' },
    { id: 'story', label: '劇情', rule: '只在劇情中使用的算劇情' },
    { id: 'adventure', label: '冒險', rule: '會在平時遊玩的時候（非戰鬥）使用的算冒險' },
    { id: 'general', label: '一般', rule: '其他分類到一般' }
  ];
  var ITEM_SUBCATS = [
    { id: 'upgrade_material', label: '養成素材' },
    { id: 'zhishu', label: '智樞' },
    { id: 'zaidao', label: '載道' },
    { id: 'other_material', label: '其他素材' },
    { id: 'consumable', label: '消耗品' },
    { id: 'mission', label: '任務' },
    { id: 'valuable', label: '貴重物' }
  ];
  var ITEM_PROP_FILTERS = [
    { id: 'all', label: '全部屬性', cls: '' },
    { id: 'canDirectUse', label: '可直接使用', cls: 'prop-use' },
    { id: 'canUpgrade', label: '可升級', cls: 'prop-upgrade' },
    { id: 'returnOnUse', label: '使用後返還', cls: 'prop-return' }
  ];
  var LESSON_CATS = [
    { id: 'battle', label: '戰鬥' },
    { id: 'adventure', label: '冒險' },
    { id: 'system', label: '系統' }
  ];
  var DRILL_CATS = [
    { id: 'basic', label: '基礎機制' },
    { id: 'break', label: '弱點擊破與減益效果' },
    { id: 'special', label: '特殊機制' }
  ];
  var BANNER_TYPES = [
    { id: 'character', label: '角色卡池' },
    { id: 'weapon', label: '武器／裝備' },
    { id: 'standard', label: '常駐' },
    { id: 'special', label: '限定特殊' }
  ];
  var EVENT_TYPES = [
    { id: 'limited', label: '限時活動' },
    { id: 'permanent', label: '常駐活動' },
    { id: 'checkin', label: '簽到獎勵' },
    { id: 'notice', label: '公告活動' }
  ];
  var TAB_META = {
    glossary: { title: '引用名詞', subtitle: '繁體中文必填，其餘語系可日後補齊；鍵值由系統自動生成，以 {{term:key}} 引用後自動同步（道具已獨立至左側「道具管理」）', addText: '+ 新增名詞' },
    items: { title: '道具管理', subtitle: '獨立維護背包 7 細分道具、四語譯名與屬性（可直接使用、可升級、使用後返還）', addText: '+ 新增道具' },
    lessons: { title: '教學目錄', subtitle: '動態維護教學目錄內容，標題與內文支援 {{term:key}} 與［］橙色重點', addText: '+ 新增教學' },
    drills: { title: '戰術訓練', subtitle: '支援［重點］橙色染色與戰鬥引導步驟，可引用 {{term:key}}', addText: '+ 新增訓練' },
    banners: { title: '卡池管理', subtitle: '動態設定限定與常駐卡池排程與 UP 項目', addText: '+ 新增卡池' },
    events: { title: '活動管理', subtitle: '動態維護遊戲活動、獎勵與上下架時間', addText: '+ 新增活動' },
    reset: { title: '密碼重設', subtitle: '為未綁定信箱帳號或測試帳號簽發 15 分鐘有效的一次性重設碼（僅存雜湊、審計不留明碼）', addText: '' },
    internal: { title: '內測連線', subtitle: '設定管理員登入小程序時自動切換的內測最新版後端網址，並檢視目前管理員帳號（0 開頭 ID / Develop 測試服）', addText: '' },
    audit: { title: '異動紀錄', subtitle: '檢視最近 100 筆後台變更紀錄', addText: '' }
  };
  var REF_TYPE_LABELS = { lesson: '教學', drill: '訓練', banner: '卡池', event: '活動', ui: '遊戲介面', item: '道具返還' };

  var state = {
    token: readStorage(TOKEN_KEY),
    adminKey: readStorage(ADMIN_KEY_STORAGE),
    tab: 'glossary',
    glossaryCategory: 'all',
    glossarySubCategory: 'all',
    itemSubCategory: 'all',
    itemPropFilter: 'all',
    search: '',
    previewLang: 'zh',
    meta: { version: 1, updatedAt: '' },
    admin: null,
    mailConfigured: false,
    mailMode: 'none',
    internalApiBase: '',
    effectiveInternalApiBase: '',
    internalApiBaseSource: 'none',
    admins: [],
    resetResult: null,
    glossary: [],
    glossaryUsage: {},
    lessons: [],
    drills: [],
    banners: [],
    events: [],
    auditLogs: [],
    editor: null,
    lastFocusedInput: null
  };

  function el(id) {
    return document.getElementById(id);
  }

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'value') node.value = String(v);
        else if (k === 'checked') node.checked = Boolean(v);
        else if (k === 'disabled') node.disabled = Boolean(v);
        else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (Array.isArray(children)) {
      children.forEach(function (child) {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function readStorage(key) {
    try { return window.sessionStorage.getItem(key) || ''; } catch (e) { return ''; }
  }

  function writeStorage(key, value) {
    try {
      if (value) window.sessionStorage.setItem(key, value);
      else window.sessionStorage.removeItem(key);
    } catch (e) { /* ignore */ }
  }

  var toastTimer = null;
  function showToast(msg) {
    var t = el('toast');
    t.textContent = msg;
    t.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  function apiFetch(url, options) {
    var opts = options || {};
    var headers = { 'Content-Type': 'application/json' };
    if (opts.auth !== false && state.token) {
      headers.Authorization = 'Bearer ' + state.token;
    }
    if (state.adminKey) {
      headers['X-Admin-Key'] = state.adminKey;
    }
    return fetch(url, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || ('請求失敗 (' + res.status + ')'));
          err.status = res.status;
          err.code = data.code || '';
          err.references = data.references || null;
          throw err;
        }
        return data;
      });
    });
  }

  function glossaryMap() {
    var map = {};
    state.glossary.forEach(function (item) {
      map[item.key] = item.labels || {};
    });
    return map;
  }

  function resolveText(text, lang) {
    if (typeof text !== 'string' || !text) return '';
    var map = glossaryMap();
    return text.replace(/\{\{term:([a-z][a-z0-9_]{1,63})\}\}/g, function (match, key) {
      var labels = map[key];
      if (!labels) return match;
      return (labels[lang] && labels[lang].trim()) ? labels[lang] : (labels.zh || match);
    });
  }

  function pickLoc(obj, lang) {
    if (typeof obj === 'string') return obj;
    if (!obj || typeof obj !== 'object') return '';
    if (obj[lang] && obj[lang].trim()) return obj[lang];
    return obj.zh || obj.cn || obj.en || obj.pt || '';
  }

  function appendHighlightedText(container, text) {
    if (!text) return;
    var re = /［([^［］]+)］/g;
    var last = 0;
    var m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) {
        container.appendChild(h('span', { className: 'hl-plain', text: text.slice(last, m.index) }));
      }
      container.appendChild(h('span', { className: 'hl-emphasis', text: m[1] }));
      last = re.lastIndex;
    }
    if (last < text.length) {
      container.appendChild(h('span', { className: 'hl-plain', text: text.slice(last) }));
    }
  }

  function categoryLabel(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i].label;
    }
    return id || '—';
  }

  function categoryRule(id) {
    for (var i = 0; i < GLOSSARY_CATS.length; i++) {
      if (GLOSSARY_CATS[i].id === id) return GLOSSARY_CATS[i].rule || '';
    }
    return '';
  }

  function itemSubcatLabel(id) {
    if (!id) return '未細分';
    for (var i = 0; i < ITEM_SUBCATS.length; i++) {
      if (ITEM_SUBCATS[i].id === id) return ITEM_SUBCATS[i].label;
    }
    return id;
  }

  function defaultItemProps() {
    return {
      canDirectUse: false,
      canUpgrade: false,
      returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 1 }
    };
  }

  function normalizeItemPropsUi(raw) {
    var base = defaultItemProps();
    if (!raw || typeof raw !== 'object') return base;
    base.canDirectUse = Boolean(raw.canDirectUse);
    base.canUpgrade = Boolean(raw.canUpgrade);
    var ret = raw.returnOnUse && typeof raw.returnOnUse === 'object' ? raw.returnOnUse : null;
    if (ret && ret.enabled) {
      var cnt = Number(ret.count);
      base.returnOnUse = {
        enabled: true,
        itemKey: typeof ret.itemKey === 'string' ? ret.itemKey : '',
        itemLabel: typeof ret.itemLabel === 'string' ? ret.itemLabel : '',
        count: (Number.isInteger(cnt) && cnt >= 1) ? cnt : 1
      };
    } else {
      base.returnOnUse = { enabled: false, itemKey: '', itemLabel: '', count: 1 };
    }
    return base;
  }

  function getGlossaryTerms() {
    return state.glossary.filter(function (term) { return term.category !== 'item'; });
  }

  function getItemTerms() {
    return state.glossary.filter(function (term) { return term.category === 'item'; });
  }

  function formatReturnOnUseText(returnOnUse) {
    if (!returnOnUse || !returnOnUse.enabled) return '';
    var label = (returnOnUse.itemLabel || '').trim();
    if (!label && returnOnUse.itemKey) {
      var map = glossaryMap();
      var entry = map[returnOnUse.itemKey];
      label = (entry && entry.zh) ? entry.zh : returnOnUse.itemKey;
    } else if (label) {
      label = resolveText(label, 'zh');
    }
    if (!label) return '返還未設定';
    var cnt = Number(returnOnUse.count);
    return '返還：' + label + ((Number.isInteger(cnt) && cnt >= 1) ? (' ×' + cnt) : '');
  }

  function syncCategorySelect() {
    var sel = el('categoryFilterSelect');
    if (!sel) return;
    clearNode(sel);
    if (state.tab === 'items') {
      var items = getItemTerms();
      var subCounts = { all: items.length, __none__: 0 };
      ITEM_SUBCATS.forEach(function (c) { subCounts[c.id] = 0; });
      items.forEach(function (term) {
        if (term.subCategory && Object.prototype.hasOwnProperty.call(subCounts, term.subCategory)) {
          subCounts[term.subCategory] += 1;
        } else {
          subCounts.__none__ += 1;
        }
      });
      var subOptions = [{ id: 'all', label: '全部道具' }].concat(ITEM_SUBCATS);
      if (subCounts.__none__ > 0) subOptions.push({ id: '__none__', label: '未細分' });
      subOptions.forEach(function (c) {
        var opt = h('option', { value: c.id, text: c.label + ' (' + (subCounts[c.id] || 0) + ')' });
        if ((state.itemSubCategory || 'all') === c.id) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.value = state.itemSubCategory || 'all';
      return;
    }
    var terms = getGlossaryTerms();
    var counts = { all: terms.length };
    GLOSSARY_TERM_CATS.forEach(function (c) { counts[c.id] = 0; });
    terms.forEach(function (term) {
      counts[term.category] = (counts[term.category] || 0) + 1;
    });
    var options = [{ id: 'all', label: '全部分類' }].concat(GLOSSARY_TERM_CATS);
    options.forEach(function (c) {
      var opt = h('option', { value: c.id, text: c.label + ' (' + (counts[c.id] || 0) + ')' });
      if ((state.glossaryCategory || 'all') === c.id) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.value = state.glossaryCategory || 'all';
  }

  function emptyLoc() {
    return { zh: '', cn: '', en: '', pt: '' };
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function formatTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function isoToLocalInput(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function localInputToIso(val) {
    if (!val) return null;
    var d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }

  function showLogin(errMsg) {
    el('loginScreen').hidden = false;
    el('adminShell').hidden = true;
    var errEl = el('loginError');
    if (errMsg) {
      errEl.textContent = errMsg;
      errEl.hidden = false;
    } else {
      errEl.hidden = true;
    }
  }

  function showShell() {
    el('loginScreen').hidden = true;
    el('adminShell').hidden = false;
  }

  function updateCounts() {
    el('countGlossary').textContent = String(getGlossaryTerms().length);
    var itemsCountEl = el('countItems');
    if (itemsCountEl) itemsCountEl.textContent = String(getItemTerms().length);
    el('countLessons').textContent = String(state.lessons.length);
    el('countDrills').textContent = String(state.drills.length);
    el('countBanners').textContent = String(state.banners.length);
    el('countEvents').textContent = String(state.events.length);
    el('countAudit').textContent = String(state.auditLogs.length);
    el('sidebarVersion').textContent = ADMIN_APP_VERSION;
    if (state.admin) {
      el('adminUsername').textContent = state.admin.username || '管理員';
      el('adminMetaSub').textContent = state.admin.uid ? ('UID ' + state.admin.uid) : ('ID ' + (state.admin.accountId || '—'));
    }
  }

  function populateTermSelect() {
    var sel = el('termInsertSelect');
    clearNode(sel);
    state.glossary.forEach(function (term) {
      var prefix = term.category === 'item' && term.subCategory
        ? '[' + categoryLabel(GLOSSARY_CATS, term.category) + '/' + itemSubcatLabel(term.subCategory) + '] '
        : '[' + categoryLabel(GLOSSARY_CATS, term.category) + '] ';
      sel.appendChild(h('option', {
        value: term.key,
        text: prefix + term.labels.zh + ' (' + term.key + ')'
      }));
    });
    if (!state.glossary.length) {
      sel.appendChild(h('option', { value: '', text: '尚未建立名詞' }));
    }
  }

  function loadSnapshot() {
    el('bannerAlert').hidden = true;
    return apiFetch('/api/admin')
      .then(function (data) {
        state.meta = data.meta || { version: 1, updatedAt: '' };
        state.admin = data.admin || null;
        state.mailConfigured = Boolean(data.mailConfigured);
        state.mailMode = data.mailMode || (state.mailConfigured ? 'smtp' : 'none');
        state.internalApiBase = data.internalApiBase || '';
        state.effectiveInternalApiBase = data.effectiveInternalApiBase || '';
        state.internalApiBaseSource = data.internalApiBaseSource || 'none';
        state.admins = Array.isArray(data.admins) ? data.admins : [];
        state.glossary = Array.isArray(data.glossary) ? data.glossary : [];
        state.glossaryUsage = data.glossaryUsage || {};
        state.lessons = Array.isArray(data.lessons) ? data.lessons : [];
        state.drills = Array.isArray(data.drills) ? data.drills : [];
        state.banners = Array.isArray(data.banners) ? data.banners : [];
        state.events = Array.isArray(data.events) ? data.events : [];
        state.auditLogs = Array.isArray(data.auditLogs) ? data.auditLogs : [];
        updateCounts();
        populateTermSelect();
        showShell();
        renderActiveTab();
      })
      .catch(function (err) {
        if (err && (err.status === 401 || err.status === 403)) {
          if (err.status === 401) {
            state.token = '';
            writeStorage(TOKEN_KEY, '');
          }
          showLogin(err.message || '無權存取管理控制台');
          return;
        }
        el('bannerAlert').textContent = (err && err.message) || '無法載入後台資料';
        el('bannerAlert').hidden = false;
        showShell();
      });
  }

  function matchesSearch(haystack) {
    var q = state.search.trim().toLowerCase();
    if (!q) return true;
    return String(haystack || '').toLowerCase().indexOf(q) !== -1;
  }

  function renderActiveTab() {
    var meta = TAB_META[state.tab];
    el('pageTitle').textContent = meta.title;
    el('pageSubtitle').textContent = meta.subtitle;
    var catSel = el('categoryFilterSelect');
    if (catSel) {
      var showCatSel = state.tab === 'glossary' || state.tab === 'items';
      catSel.hidden = !showCatSel;
      if (showCatSel) {
        catSel.setAttribute('aria-label', state.tab === 'items' ? '按道具細分篩選' : '按分類篩選');
        syncCategorySelect();
      }
    }
    var searchInp = el('searchInput');
    if (searchInp) {
      searchInp.hidden = state.tab === 'reset' || state.tab === 'internal';
    }
    var createBtn = el('createBtn');
    if (meta.addText) {
      createBtn.hidden = false;
      createBtn.textContent = meta.addText;
    } else {
      createBtn.hidden = true;
    }

    var navItems = document.querySelectorAll('.nav-item');
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].classList.toggle('active', navItems[i].getAttribute('data-tab') === state.tab);
    }

    var mount = el('contentMount');
    clearNode(mount);
    if (state.tab === 'glossary') renderGlossary(mount);
    else if (state.tab === 'items') renderItems(mount);
    else if (state.tab === 'lessons') renderLessons(mount);
    else if (state.tab === 'drills') renderDrills(mount);
    else if (state.tab === 'banners') renderBanners(mount);
    else if (state.tab === 'events') renderEvents(mount);
    else if (state.tab === 'reset') renderReset(mount);
    else if (state.tab === 'internal') renderInternal(mount);
    else renderAudit(mount);
  }

  function renderInternal(mount) {
    var sourceLabel = '使用預設端點';
    var sourceCls = 'chip chip-muted';
    if (state.internalApiBaseSource === 'db') {
      sourceLabel = '已指定內測網址';
      sourceCls = 'chip chip-on';
    } else if (state.internalApiBaseSource === 'env') {
      sourceLabel = '環境變數預設';
      sourceCls = 'chip chip-warn';
    }

    var statusChip = h('span', { className: sourceCls, text: sourceLabel });
    var urlInput = h('input', {
      id: 'internalApiBaseInput',
      className: 'input',
      type: 'url',
      value: state.internalApiBase || '',
      placeholder: 'https://dm-2g-git-xxx-rimuru0417tempest-9362.vercel.app',
      autocomplete: 'off'
    });
    var errBox = h('div', { className: 'field-error', hidden: true });
    var saveBtn = h('button', { type: 'submit', className: 'btn btn-primary', text: '儲存設定' });
    var useCurrentBtn = h('button', {
      type: 'button',
      className: 'btn btn-ghost btn-sm',
      text: '套用目前後台網址',
      onClick: function () {
        if (window.location && window.location.origin) {
          urlInput.value = window.location.origin;
          errBox.hidden = true;
        }
      }
    });
    var clearBtn = h('button', {
      type: 'button',
      className: 'btn btn-ghost btn-sm',
      text: '清除覆寫',
      onClick: function () {
        errBox.hidden = true;
        saveBtn.disabled = true;
        clearBtn.disabled = true;
        apiFetch('/api/admin', {
          method: 'POST',
          body: { entity: 'internalConfig', action: 'update', data: { internalApiBase: '' } }
        }).then(function () {
          saveBtn.disabled = false;
          clearBtn.disabled = false;
          showToast('已清除內測網址覆寫');
          return loadSnapshot();
        }).catch(function (err) {
          saveBtn.disabled = false;
          clearBtn.disabled = false;
          errBox.textContent = (err && err.message) || '清除失敗';
          errBox.hidden = false;
        });
      }
    });

    var form = h('form', {
      className: 'reset-form-row',
      onSubmit: function (e) {
        e.preventDefault();
        var nextUrl = (urlInput.value || '').trim();
        errBox.hidden = true;
        saveBtn.disabled = true;
        clearBtn.disabled = true;
        apiFetch('/api/admin', {
          method: 'POST',
          body: { entity: 'internalConfig', action: 'update', data: { internalApiBase: nextUrl } }
        }).then(function () {
          saveBtn.disabled = false;
          clearBtn.disabled = false;
          showToast(nextUrl ? '已更新管理員內測最新版網址' : '已清除內測網址覆寫');
          return loadSnapshot();
        }).catch(function (err) {
          saveBtn.disabled = false;
          clearBtn.disabled = false;
          errBox.textContent = (err && err.message) || '儲存失敗';
          errBox.hidden = false;
        });
      }
    }, [urlInput, saveBtn, useCurrentBtn, clearBtn]);

    var effectiveText = state.effectiveInternalApiBase || '（未覆寫，跟隨小程序預設端點）';
    var currentOrigin = (window.location && window.location.origin) ? window.location.origin : '—';

    mount.appendChild(h('div', { className: 'panel reset-panel' }, [
      h('div', { className: 'reset-head' }, [
        h('h3', { className: 'reset-title', text: '管理員內測最新版端點' }),
        statusChip
      ]),
      h('p', {
        className: 'field-hint',
        text: '管理員登入小程序時會優先從預設入口讀取此網址並自動切換重新登入；若需切回預設端點可按「清除覆寫」。網址須為純 HTTPS 網域（不可含路徑、查詢參數或帳密）。'
      }),
      h('div', { className: 'reset-meta', text: '目前生效端點：' + effectiveText }),
      h('div', { className: 'reset-meta', text: '目前後台來源：' + currentOrigin }),
      form,
      errBox
    ]));

    var admins = Array.isArray(state.admins) ? state.admins : [];
    var tbody = h('tbody');
    if (!admins.length) {
      tbody.appendChild(h('tr', null, [
        h('td', { colSpan: '5', text: '目前尚無管理員帳號' })
      ]));
    } else {
      admins.forEach(function (adm) {
        var displayName = (adm.username || '—') + (adm.accountType === 'test' ? '（beta）' : '');
        var typeText = adm.accountType === 'test' ? 'test (beta)' : (adm.accountType || 'normal');
        tbody.appendChild(h('tr', null, [
          h('td', { className: 'nowrap', text: displayName }),
          h('td', { className: 'nowrap mono', text: adm.accountId || '—' }),
          h('td', { className: 'nowrap mono', text: adm.uid || '尚未建角' }),
          h('td', { className: 'nowrap', text: adm.server || '未選擇' }),
          h('td', { className: 'nowrap', text: typeText })
        ]));
      });
    }

    mount.appendChild(h('div', { className: 'panel reset-panel' }, [
      h('div', { className: 'reset-head' }, [
        h('h3', { className: 'reset-title', text: '目前管理員名單' }),
        h('span', { className: 'chip chip-muted', text: admins.length + ' 人' })
      ]),
      h('div', { className: 'table-wrap' }, [
        h('table', { className: 'data-table' }, [
          h('thead', null, [
            h('tr', null, [
              h('th', { text: '帳號名稱' }),
              h('th', { text: '帳號中心 ID' }),
              h('th', { text: '遊戲 UID' }),
              h('th', { text: '伺服器' }),
              h('th', { text: '帳號類型' })
            ])
          ]),
          tbody
        ])
      ])
    ]));
  }

  function copyResetCode(code) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () {
        showToast('已複製一次性重設碼');
      }).catch(function () { showToast('請手動複製：' + code); });
    } else {
      showToast('請手動複製：' + code);
    }
  }

  function renderReset(mount) {
    var statusChip = h('span', {
      className: state.mailConfigured ? 'chip chip-on' : 'chip chip-warn',
      text: state.mailConfigured
        ? ('已啟用自動寄信（' + (state.mailMode === 'smtp' ? 'SMTP' : (state.mailMode === 'resend' ? 'Resend' : '已設定')) + '）')
        : '未設定 SMTP / Resend 寄信參數'
    });
    var accountInput = h('input', {
      id: 'resetAccountInput',
      className: 'input',
      type: 'text',
      placeholder: '輸入使用者名稱或已綁定電子郵件',
      autocomplete: 'off'
    });
    var errBox = h('div', { className: 'field-error', hidden: true });
    var issueBtn = h('button', { type: 'submit', className: 'btn btn-primary', text: '簽發一次性重設碼' });

    var form = h('form', {
      className: 'reset-form-row',
      onSubmit: function (e) {
        e.preventDefault();
        var account = (accountInput.value || '').trim();
        errBox.hidden = true;
        if (!account) {
          errBox.textContent = '請輸入使用者名稱或已綁定電子郵件';
          errBox.hidden = false;
          return;
        }
        issueBtn.disabled = true;
        apiFetch('/api/admin', {
          method: 'POST',
          body: { entity: 'accountReset', action: 'issue', account: account }
        }).then(function (data) {
          issueBtn.disabled = false;
          state.resetResult = data;
          showToast('已簽發一次性重設碼（15 分鐘有效）');
          renderActiveTab();
        }).catch(function (err) {
          issueBtn.disabled = false;
          errBox.textContent = (err && err.message) || '簽發失敗';
          errBox.hidden = false;
        });
      }
    }, [accountInput, issueBtn]);

    var children = [
      h('div', { className: 'reset-head' }, [
        h('h3', { className: 'reset-title', text: '簽發管理員一次性重設碼' }),
        statusChip
      ]),
      h('p', {
        className: 'field-hint',
        text: '適用於未綁定信箱的普通帳號與開發測試帳號。新簽發後將立即作廢該帳號先前未使用的重設碼；資料庫僅儲存雜湊值，異動紀錄不保留明碼。'
      }),
      form,
      errBox
    ];

    if (state.resetResult && state.resetResult.code) {
      var res = state.resetResult;
      var u = res.user || {};
      var userLabel = (u.username || '—') + (u.accountType === 'test' ? '（beta）' : '');
      children.push(h('div', { className: 'reset-code-box' }, [
        h('div', { className: 'field-label', text: '一次性重設碼（僅顯示於本次畫面，請立即交付使用者）' }),
        h('div', { className: 'reset-code-row' }, [
          h('span', { className: 'reset-code-value', text: res.code }),
          h('button', {
            type: 'button',
            className: 'btn btn-ghost btn-sm',
            text: '複製重設碼',
            onClick: function () { copyResetCode(res.code); }
          })
        ]),
        h('div', {
          className: 'reset-meta',
          text: '目標帳號：' + userLabel +
            '｜UID：' + (u.uid || '尚未建角') +
            '｜伺服器：' + (u.server || '未選擇') +
            '｜信箱：' + (u.hasEmail ? '已綁定' : '未綁定') +
            '｜有效期限至：' + formatTime(res.expiresAt)
        })
      ]));
    }

    mount.appendChild(h('div', { className: 'panel reset-panel' }, children));
  }

  function copyTermToken(key) {
    var token = '{{term:' + key + '}}';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(token).then(function () {
        showToast('已複製 ' + token);
      }).catch(function () { showToast('引用語法：' + token); });
    } else {
      showToast('引用語法：' + token);
    }
  }

  function renderOptionalLangCell(val) {
    if (val && String(val).trim()) {
      return h('td', { className: 'nowrap', text: val });
    }
    return h('td', { className: 'nowrap' }, [h('span', { className: 'cell-missing', text: '待補' })]);
  }

  function renderGlossary(mount) {
    var terms = getGlossaryTerms();
    var catCounts = { all: terms.length };
    GLOSSARY_TERM_CATS.forEach(function (c) { catCounts[c.id] = 0; });
    terms.forEach(function (term) {
      catCounts[term.category] = (catCounts[term.category] || 0) + 1;
    });

    var activeCat = state.glossaryCategory || 'all';
    if (activeCat === 'item') {
      activeCat = 'all';
      state.glossaryCategory = 'all';
    }
    var pills = h('div', { className: 'filter-pills', role: 'group', 'aria-label': '引用名詞分類篩選' });
    var allCats = [{ id: 'all', label: '全部' }].concat(GLOSSARY_TERM_CATS);
    allCats.forEach(function (c) {
      var isActive = activeCat === c.id;
      var cls = 'filter-pill' + (c.id !== 'all' ? ' cat-' + c.id : '') + (isActive ? ' active' : '');
      pills.appendChild(h('button', {
        type: 'button',
        className: cls,
        'data-cat': c.id,
        'aria-pressed': isActive ? 'true' : 'false',
        text: c.label + ' (' + (catCounts[c.id] || 0) + ')',
        onClick: function () {
          state.glossaryCategory = c.id;
          renderActiveTab();
        }
      }));
    });

    var rows = terms.filter(function (term) {
      if (activeCat !== 'all' && term.category !== activeCat) return false;
      return matchesSearch([
        term.key,
        term.category,
        categoryLabel(GLOSSARY_TERM_CATS, term.category),
        term.labels.zh,
        term.labels.cn,
        term.labels.en,
        term.labels.pt,
        term.note
      ].join(' '));
    });

    var hasFilter = activeCat !== 'all' || state.search.trim() !== '';
    var metaChildren = [
      h('span', { text: '顯示 ' + rows.length + ' / ' + terms.length + ' 筆' })
    ];
    if (hasFilter) {
      metaChildren.push(h('button', {
        type: 'button',
        className: 'btn btn-ghost btn-xs',
        text: '清除篩選',
        onClick: function () {
          state.glossaryCategory = 'all';
          state.search = '';
          el('searchInput').value = '';
          renderActiveTab();
        }
      }));
    }

    mount.appendChild(h('div', { className: 'filter-bar' }, [
      pills,
      h('div', { className: 'filter-meta' }, metaChildren)
    ]));

    var rulesGrid = h('div', { className: 'rules-grid' });
    GLOSSARY_TERM_CATS.forEach(function (c) {
      rulesGrid.appendChild(h('div', { className: 'rule-item' }, [
        h('span', { className: 'chip cat-' + c.id, text: c.label }),
        h('span', { text: c.rule })
      ]));
    });
    mount.appendChild(h('details', { className: 'rules-panel', open: 'open' }, [
      h('summary', { text: '分類規則' }),
      rulesGrid,
      h('p', { className: 'field-hint', style: 'margin-top:8px;', text: '道具分類已獨立至左側「道具管理」，支援 7 種背包細分與道具屬性設定（仍共用 {{term:key}} 引用與防誤刪保護）。' })
    ]));

    if (!rows.length) {
      mount.appendChild(h('div', { className: 'empty-state' }, [
        h('div', { text: '找不到符合條件的引用名詞' })
      ]));
      return;
    }

    var tbody = h('tbody');
    rows.forEach(function (term) {
      var refs = state.glossaryUsage[term.key] || [];
      tbody.appendChild(h('tr', null, [
        h('td', { className: 'mono sticky-col', text: term.key }),
        h('td', { className: 'nowrap' }, [
          h('span', { className: 'chip cat-' + term.category, text: categoryLabel(GLOSSARY_TERM_CATS, term.category) })
        ]),
        h('td', { className: 'nowrap', text: term.labels.zh }),
        renderOptionalLangCell(term.labels.cn),
        renderOptionalLangCell(term.labels.en),
        renderOptionalLangCell(term.labels.pt),
        h('td', { className: 'nowrap' }, [h('span', { className: refs.length ? 'chip' : 'chip chip-muted', text: refs.length + ' 處' })]),
        h('td', { className: 'col-actions' }, [
          h('div', { className: 'row-actions' }, [
            h('button', {
              type: 'button', className: 'btn btn-ghost btn-xs', text: '複製引用',
              onClick: function () { copyTermToken(term.key); }
            }),
            h('button', {
              type: 'button', className: 'btn btn-ghost btn-xs', text: '編輯',
              onClick: function () { openEditor('glossary', term); }
            })
          ])
        ])
      ]));
    });

    var table = h('table', { className: 'data-table' }, [
      h('thead', null, [
        h('tr', null, [
          h('th', { className: 'sticky-col', text: '鍵值' }),
          h('th', { text: '分類' }),
          h('th', { text: '繁體 (zh)' }),
          h('th', { text: '简体 (cn)' }),
          h('th', { text: 'English (en)' }),
          h('th', { text: 'Português (pt)' }),
          h('th', { text: '引用' }),
          h('th', { className: 'col-actions', text: '操作' })
        ])
      ]),
      tbody
    ]);
    mount.appendChild(h('div', { className: 'panel' }, [
      h('div', { className: 'table-scroll' }, [table])
    ]));
  }

  function renderItems(mount) {
    var allItems = getItemTerms();
    var subCounts = { all: allItems.length, __none__: 0 };
    ITEM_SUBCATS.forEach(function (sc) { subCounts[sc.id] = 0; });
    allItems.forEach(function (t) {
      if (t.subCategory && Object.prototype.hasOwnProperty.call(subCounts, t.subCategory)) {
        subCounts[t.subCategory] += 1;
      } else {
        subCounts.__none__ += 1;
      }
    });

    var activeSub = state.itemSubCategory || 'all';
    var activeProp = state.itemPropFilter || 'all';

    var subFiltered = allItems.filter(function (term) {
      if (activeSub === 'all') return true;
      if (activeSub === '__none__') return !term.subCategory;
      return term.subCategory === activeSub;
    });

    var propCounts = { all: subFiltered.length, canDirectUse: 0, canUpgrade: 0, returnOnUse: 0 };
    subFiltered.forEach(function (term) {
      var p = normalizeItemPropsUi(term.itemProps);
      if (p.canDirectUse) propCounts.canDirectUse += 1;
      if (p.canUpgrade) propCounts.canUpgrade += 1;
      if (p.returnOnUse.enabled) propCounts.returnOnUse += 1;
    });

    var subPills = h('div', { className: 'filter-pills', role: 'group', 'aria-label': '道具細分篩選' });
    var subOptions = [{ id: 'all', label: '全部道具' }].concat(ITEM_SUBCATS);
    if (subCounts.__none__ > 0) subOptions.push({ id: '__none__', label: '未細分' });
    subOptions.forEach(function (sc) {
      var isSubActive = activeSub === sc.id;
      var scClass = sc.id === 'all' ? '' : (sc.id === '__none__' ? ' subcat-none' : ' subcat-' + sc.id);
      subPills.appendChild(h('button', {
        type: 'button',
        className: 'filter-pill' + scClass + (isSubActive ? ' active' : ''),
        'data-subcat': sc.id,
        'aria-pressed': isSubActive ? 'true' : 'false',
        text: sc.label + ' (' + (subCounts[sc.id] || 0) + ')',
        onClick: function () {
          state.itemSubCategory = sc.id;
          renderActiveTab();
        }
      }));
    });

    var rows = subFiltered.filter(function (term) {
      var p = normalizeItemPropsUi(term.itemProps);
      if (activeProp === 'canDirectUse' && !p.canDirectUse) return false;
      if (activeProp === 'canUpgrade' && !p.canUpgrade) return false;
      if (activeProp === 'returnOnUse' && !p.returnOnUse.enabled) return false;
      var retText = p.returnOnUse.enabled ? formatReturnOnUseText(p.returnOnUse) : '';
      return matchesSearch([
        term.key,
        term.subCategory || '',
        itemSubcatLabel(term.subCategory),
        term.labels.zh,
        term.labels.cn,
        term.labels.en,
        term.labels.pt,
        term.note,
        p.canDirectUse ? '可直接使用' : '',
        p.canUpgrade ? '可升級' : '',
        p.returnOnUse.enabled ? ('使用後返還 ' + retText + ' ' + p.returnOnUse.itemKey + ' ' + p.returnOnUse.itemLabel) : ''
      ].join(' '));
    });

    var hasFilter = activeSub !== 'all' || activeProp !== 'all' || state.search.trim() !== '';
    var metaChildren = [
      h('span', { text: '顯示 ' + rows.length + ' / ' + allItems.length + ' 筆' })
    ];
    if (hasFilter) {
      metaChildren.push(h('button', {
        type: 'button',
        className: 'btn btn-ghost btn-xs',
        text: '清除篩選',
        onClick: function () {
          state.itemSubCategory = 'all';
          state.itemPropFilter = 'all';
          state.search = '';
          el('searchInput').value = '';
          renderActiveTab();
        }
      }));
    }

    mount.appendChild(h('div', { className: 'filter-bar' }, [
      subPills,
      h('div', { className: 'filter-meta' }, metaChildren)
    ]));

    var propPills = h('div', { className: 'subfilter-pills', role: 'group', 'aria-label': '道具屬性篩選' });
    ITEM_PROP_FILTERS.forEach(function (pf) {
      var isPropActive = activeProp === pf.id;
      var pCls = 'filter-pill' + (pf.cls ? ' ' + pf.cls : '') + (isPropActive ? ' active' : '');
      propPills.appendChild(h('button', {
        type: 'button',
        className: pCls,
        'data-prop': pf.id,
        'aria-pressed': isPropActive ? 'true' : 'false',
        text: pf.label + ' (' + (propCounts[pf.id] || 0) + ')',
        onClick: function () {
          state.itemPropFilter = pf.id;
          renderActiveTab();
        }
      }));
    });
    mount.appendChild(h('div', { className: 'subfilter-bar' }, [
      h('span', { className: 'subfilter-label', text: '屬性篩選' }),
      propPills
    ]));

    if (!rows.length) {
      mount.appendChild(h('div', { className: 'empty-state' }, [
        h('div', { text: '找不到符合條件的道具' })
      ]));
      return;
    }

    var tbody = h('tbody');
    rows.forEach(function (term) {
      var refs = state.glossaryUsage[term.key] || [];
      var p = normalizeItemPropsUi(term.itemProps);
      var propNodes = [];
      if (p.canDirectUse) propNodes.push(h('span', { className: 'chip prop-use', text: '可直接使用' }));
      if (p.canUpgrade) propNodes.push(h('span', { className: 'chip prop-upgrade', text: '可升級' }));
      if (p.returnOnUse.enabled) {
        propNodes.push(h('span', { className: 'chip prop-return', text: formatReturnOnUseText(p.returnOnUse) }));
      }
      var propsCell = propNodes.length
        ? h('div', { className: 'item-props-stack' }, propNodes)
        : h('span', { className: 'cell-missing', text: '—' });

      tbody.appendChild(h('tr', null, [
        h('td', { className: 'mono sticky-col', text: term.key }),
        h('td', { className: 'nowrap' }, [
          term.subCategory
            ? h('span', { className: 'chip subcat-' + term.subCategory, text: itemSubcatLabel(term.subCategory) })
            : h('span', { className: 'chip chip-muted', text: '未細分' })
        ]),
        h('td', { className: 'nowrap', text: term.labels.zh }),
        renderOptionalLangCell(term.labels.cn),
        h('td', { className: 'nowrap' }, [propsCell]),
        h('td', { className: 'nowrap' }, [h('span', { className: refs.length ? 'chip' : 'chip chip-muted', text: refs.length + ' 處' })]),
        h('td', { className: 'col-actions' }, [
          h('div', { className: 'row-actions' }, [
            h('button', {
              type: 'button', className: 'btn btn-ghost btn-xs', text: '複製引用',
              onClick: function () { copyTermToken(term.key); }
            }),
            h('button', {
              type: 'button', className: 'btn btn-ghost btn-xs', text: '編輯',
              onClick: function () { openEditor('item', term); }
            })
          ])
        ])
      ]));
    });

    var table = h('table', { className: 'data-table' }, [
      h('thead', null, [
        h('tr', null, [
          h('th', { className: 'sticky-col', text: '鍵值' }),
          h('th', { text: '細分' }),
          h('th', { text: '繁體 (zh)' }),
          h('th', { text: '简体 (cn)' }),
          h('th', { text: '道具屬性' }),
          h('th', { text: '引用' }),
          h('th', { className: 'col-actions', text: '操作' })
        ])
      ]),
      tbody
    ]);
    mount.appendChild(h('div', { className: 'panel' }, [
      h('div', { className: 'table-scroll' }, [table])
    ]));
  }

  function renderLessons(mount) {
    var rows = state.lessons.filter(function (l) {
      return matchesSearch([l.id, l.category, l.title.zh, JSON.stringify(l.pages)].join(' '));
    });
    if (!rows.length) {
      mount.appendChild(h('div', { className: 'empty-state' }, [
        h('div', { text: '目前沒有符合條件的教學目錄。' })
      ]));
      return;
    }
    var grid = h('div', { className: 'card-grid' });
    rows.forEach(function (lesson) {
      var titleResolved = resolveText(pickLoc(lesson.title, 'zh'), 'zh');
      var preview = lesson.pages && lesson.pages[0] ? resolveText(pickLoc(lesson.pages[0].text, 'zh'), 'zh') : '';
      grid.appendChild(h('article', { className: 'item-card' }, [
        h('div', { className: 'item-card-head' }, [
          h('h3', { className: 'item-card-title', text: titleResolved }),
          h('span', { className: lesson.enabled ? 'chip chip-on' : 'chip chip-muted', text: lesson.enabled ? '啟用' : '停用' })
        ]),
        h('div', { className: 'row-actions' }, [
          h('span', { className: 'mono', text: lesson.id }),
          h('span', { className: 'chip cat-' + lesson.category, text: categoryLabel(LESSON_CATS, lesson.category) }),
          h('span', { className: 'chip chip-muted', text: (lesson.pages ? lesson.pages.length : 0) + ' 頁' })
        ]),
        h('p', { className: 'item-card-body', text: preview }),
        h('div', { className: 'item-card-meta' }, [
          h('span', { className: 'field-hint', text: '排序 #' + lesson.sortOrder }),
          h('button', {
            type: 'button', className: 'btn btn-ghost btn-xs', text: '編輯',
            onClick: function () { openEditor('lesson', lesson); }
          })
        ])
      ]));
    });
    mount.appendChild(grid);
  }

  function renderDrills(mount) {
    var rows = state.drills.filter(function (d) {
      return matchesSearch([d.id, d.category, d.title.zh, d.summary.zh, d.mechanic.zh].join(' '));
    });
    if (!rows.length) {
      mount.appendChild(h('div', { className: 'empty-state' }, [
        h('div', { text: '目前沒有符合條件的戰術訓練。' })
      ]));
      return;
    }
    var grid = h('div', { className: 'card-grid' });
    rows.forEach(function (drill) {
      var titleResolved = resolveText(pickLoc(drill.title, 'zh'), 'zh');
      var sumResolved = resolveText(pickLoc(drill.summary, 'zh'), 'zh');
      grid.appendChild(h('article', { className: 'item-card' }, [
        h('div', { className: 'item-card-head' }, [
          h('h3', { className: 'item-card-title', text: titleResolved }),
          h('span', { className: drill.enabled ? 'chip chip-on' : 'chip chip-muted', text: drill.enabled ? '啟用' : '停用' })
        ]),
        h('div', { className: 'row-actions' }, [
          h('span', { className: 'mono', text: drill.id }),
          h('span', { className: 'chip chip-warn', text: categoryLabel(DRILL_CATS, drill.category) }),
          h('span', { className: 'chip chip-muted', text: (drill.guides ? drill.guides.length : 0) + ' 則引導' })
        ]),
        h('p', { className: 'item-card-body', text: sumResolved }),
        h('div', { className: 'item-card-meta' }, [
          h('span', { className: 'field-hint', text: '排序 #' + drill.sortOrder }),
          h('button', {
            type: 'button', className: 'btn btn-ghost btn-xs', text: '編輯與預覽',
            onClick: function () { openEditor('drill', drill); }
          })
        ])
      ]));
    });
    mount.appendChild(grid);
  }

  function renderBanners(mount) {
    var rows = state.banners.filter(function (b) {
      return matchesSearch([b.id, b.poolType, b.title.zh, (b.featuredItems || []).join(' ')].join(' '));
    });
    if (!rows.length) {
      mount.appendChild(h('div', { className: 'empty-state' }, [
        h('div', { text: '目前尚未建立卡池' }),
        h('button', {
          type: 'button', className: 'btn btn-primary btn-sm', text: '+ 建立第一個卡池',
          onClick: function () { openEditor('banner', null); }
        })
      ]));
      return;
    }
    var grid = h('div', { className: 'card-grid' });
    rows.forEach(function (b) {
      grid.appendChild(h('article', { className: 'item-card' }, [
        h('div', { className: 'item-card-head' }, [
          h('h3', { className: 'item-card-title', text: resolveText(pickLoc(b.title, 'zh'), 'zh') }),
          h('span', { className: b.enabled ? 'chip chip-on' : 'chip chip-muted', text: b.enabled ? '上架中' : '草稿' })
        ]),
        h('div', { className: 'row-actions' }, [
          h('span', { className: 'mono', text: b.id }),
          h('span', { className: 'chip', text: categoryLabel(BANNER_TYPES, b.poolType) })
        ]),
        h('p', { className: 'item-card-body', text: resolveText(pickLoc(b.description, 'zh'), 'zh') || '未填寫說明' }),
        h('div', { className: 'item-card-meta' }, [
          h('span', { className: 'field-hint', text: formatTime(b.startAt) + ' ~ ' + formatTime(b.endAt) }),
          h('button', {
            type: 'button', className: 'btn btn-ghost btn-xs', text: '編輯',
            onClick: function () { openEditor('banner', b); }
          })
        ])
      ]));
    });
    mount.appendChild(grid);
  }

  function renderEvents(mount) {
    var rows = state.events.filter(function (ev) {
      return matchesSearch([ev.id, ev.eventType, ev.title.zh, ev.description.zh].join(' '));
    });
    if (!rows.length) {
      mount.appendChild(h('div', { className: 'empty-state' }, [
        h('div', { text: '目前尚未建立活動' }),
        h('button', {
          type: 'button', className: 'btn btn-primary btn-sm', text: '+ 建立第一個活動',
          onClick: function () { openEditor('event', null); }
        })
      ]));
      return;
    }
    var grid = h('div', { className: 'card-grid' });
    rows.forEach(function (ev) {
      grid.appendChild(h('article', { className: 'item-card' }, [
        h('div', { className: 'item-card-head' }, [
          h('h3', { className: 'item-card-title', text: resolveText(pickLoc(ev.title, 'zh'), 'zh') }),
          h('span', { className: ev.enabled ? 'chip chip-on' : 'chip chip-muted', text: ev.enabled ? '上架中' : '草稿' })
        ]),
        h('div', { className: 'row-actions' }, [
          h('span', { className: 'mono', text: ev.id }),
          h('span', { className: 'chip', text: categoryLabel(EVENT_TYPES, ev.eventType) })
        ]),
        h('p', { className: 'item-card-body', text: resolveText(pickLoc(ev.description, 'zh'), 'zh') || '未填寫說明' }),
        h('div', { className: 'item-card-meta' }, [
          h('span', { className: 'field-hint', text: formatTime(ev.startAt) + ' ~ ' + formatTime(ev.endAt) }),
          h('button', {
            type: 'button', className: 'btn btn-ghost btn-xs', text: '編輯',
            onClick: function () { openEditor('event', ev); }
          })
        ])
      ]));
    });
    mount.appendChild(grid);
  }

  function renderAudit(mount) {
    var rows = state.auditLogs.filter(function (a) {
      return matchesSearch([a.actorUsername, a.action, a.entityType, a.entityId, a.summary].join(' '));
    });
    if (!rows.length) {
      mount.appendChild(h('div', { className: 'empty-state' }, [
        h('div', { text: '尚無異動紀錄。' })
      ]));
      return;
    }
    var tbody = h('tbody');
    rows.forEach(function (a) {
      tbody.appendChild(h('tr', null, [
        h('td', { className: 'mono', text: formatTime(a.createdAt) }),
        h('td', { text: a.actorUsername || '—' }),
        h('td', null, [h('span', { className: a.action === 'delete' ? 'chip chip-warn' : 'chip', text: a.action })]),
        h('td', { className: 'mono', text: a.entityType + ':' + a.entityId }),
        h('td', { text: a.summary })
      ]));
    });
    mount.appendChild(h('div', { className: 'panel' }, [
      h('div', { className: 'table-scroll' }, [
        h('table', { className: 'data-table' }, [
          h('thead', null, [
            h('tr', null, [
              h('th', { text: '時間' }),
              h('th', { text: '操作者' }),
              h('th', { text: '動作' }),
              h('th', { text: '目標' }),
              h('th', { text: '摘要' })
            ])
          ]),
          tbody
        ])
      ])
    ]));
  }

  /* ---------- Editor Helpers ---------- */
  function trackFocus(node) {
    node.addEventListener('focus', function () { state.lastFocusedInput = node; });
    return node;
  }

  function makeSelect(options, value, onChange) {
    var sel = h('select', { className: 'select' });
    options.forEach(function (opt) {
      var o = h('option', { value: opt.id, text: opt.label });
      if (opt.id === value) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () { onChange(sel.value); });
    return sel;
  }

  function makeLocGrid(labelPrefix, targetObj, isMultiline, onUpdate) {
    var wrap = h('div', { className: 'sub-card' }, [
      h('div', { className: 'sub-card-head' }, [
        h('h4', { className: 'sub-card-title', text: labelPrefix })
      ])
    ]);
    var grid = h('div', { className: 'lang-grid' });
    LANGS.forEach(function (l) {
      var ctrl = isMultiline
        ? h('textarea', {
            className: 'textarea',
            placeholder: l.code === 'zh' ? '必填（可插入 {{term:key}}）' : '留空則回退至繁體並套用對應語系引用名詞'
          })
        : h('input', {
            className: 'input',
            type: 'text',
            placeholder: l.code === 'zh' ? '必填（可插入 {{term:key}}）' : '留空則回退至繁體'
          });
      ctrl.value = targetObj[l.code] || '';
      trackFocus(ctrl);
      ctrl.addEventListener('input', function () {
        targetObj[l.code] = ctrl.value;
        if (onUpdate) onUpdate();
      });
      grid.appendChild(h('label', { className: 'field' }, [
        h('span', { className: 'field-label', text: l.label }),
        ctrl
      ]));
    });
    wrap.appendChild(grid);
    return wrap;
  }

  function openEditor(entity, existing) {
    var isNew = !existing;
    var draft;
    if (entity === 'item') {
      var defaultSub = state.itemSubCategory && state.itemSubCategory !== 'all' && state.itemSubCategory !== '__none__'
        ? state.itemSubCategory
        : 'upgrade_material';
      draft = existing
        ? clone(existing)
        : { key: '', category: 'item', subCategory: defaultSub, itemProps: defaultItemProps(), labels: emptyLoc(), note: '' };
      draft.category = 'item';
      if (typeof draft.subCategory !== 'string') draft.subCategory = '';
      draft.itemProps = normalizeItemPropsUi(draft.itemProps);
    } else if (entity === 'glossary') {
      var defaultCat = state.glossaryCategory && state.glossaryCategory !== 'all' && state.glossaryCategory !== 'item'
        ? state.glossaryCategory
        : 'battle';
      draft = existing ? clone(existing) : { key: '', category: defaultCat, subCategory: '', labels: emptyLoc(), note: '' };
      if (draft.category === 'item') draft.category = 'general';
      draft.subCategory = '';
    } else if (entity === 'lesson') {
      draft = existing ? clone(existing) : {
        id: '', category: 'battle', sortOrder: 100, enabled: true, title: emptyLoc(),
        pages: [{ image: '/assets/lesson/points.jpg', text: emptyLoc() }]
      };
    } else if (entity === 'drill') {
      draft = existing ? clone(existing) : {
        id: '', category: 'basic', sortOrder: 100, enabled: true,
        image: '/assets/lesson/points.jpg', title: emptyLoc(), summary: emptyLoc(), mechanic: emptyLoc(),
        guides: [{ step: 1, text: emptyLoc(), trigger: '' }],
        rewards: [{ icon: 'special', count: 30 }], note: ''
      };
    } else if (entity === 'banner') {
      draft = existing ? clone(existing) : {
        id: '', poolType: 'character', sortOrder: 100, enabled: false, image: '',
        title: emptyLoc(), description: emptyLoc(), featuredItems: [], startAt: null, endAt: null
      };
    } else {
      draft = existing ? clone(existing) : {
        id: '', eventType: 'limited', sortOrder: 100, enabled: false, image: '',
        title: emptyLoc(), description: emptyLoc(), rewards: [], startAt: null, endAt: null
      };
    }

    state.editor = { entity: entity, isNew: isNew, draft: draft };
    state.lastFocusedInput = null;
    el('editorError').hidden = true;
    el('editorErrorRefs').hidden = true;
    el('editorDeleteBtn').hidden = isNew;
    el('termToolbar').hidden = entity === 'glossary' || entity === 'item';

    var labels = { glossary: '引用名詞', item: '道具', lesson: '教學目錄', drill: '戰術訓練', banner: '卡池', event: '活動' };
    el('editorTitle').textContent = (isNew ? '新增' : '編輯') + labels[entity];
    if (entity === 'item') {
      el('editorHint').textContent = '繁體中文為必填，其餘三語可稍後補齊；道具鍵值由系統自動生成，建立後不可修改；屬性會即時同步至遊戲背包';
    } else if (entity === 'glossary') {
      el('editorHint').textContent = '繁體中文為必填，其餘三語可稍後補齊；名詞鍵值由系統自動生成，建立後不可修改';
    } else {
      el('editorHint').textContent = '使用 {{term:key}} 插入引用名詞，儲存後將即時同步至遊戲';
    }

    renderEditorFields();
    renderEditorPreview();
    el('editorBackdrop').hidden = false;
  }

  function closeEditor() {
    el('editorBackdrop').hidden = true;
    state.editor = null;
    state.lastFocusedInput = null;
  }

  function renderEditorPreview() {
    var box = el('editorPreview');
    if (!state.editor || state.editor.entity === 'glossary' || state.editor.entity === 'item') {
      box.hidden = true;
      return;
    }
    var entity = state.editor.entity;
    var draft = state.editor.draft;
    var lang = state.previewLang;
    clearNode(box);
    box.hidden = false;

    var tabs = h('div', { className: 'preview-lang-tabs' });
    LANGS.forEach(function (l) {
      tabs.appendChild(h('button', {
        type: 'button',
        className: 'preview-lang-btn' + (lang === l.code ? ' active' : ''),
        text: l.code.toUpperCase(),
        onClick: function () {
          state.previewLang = l.code;
          renderEditorPreview();
        }
      }));
    });
    box.appendChild(h('div', { className: 'preview-head' }, [
      h('span', { className: 'preview-title', text: '即時解析預覽（含 {{term:...}} 與［］重點色）' }),
      tabs
    ]));

    var body = h('div', { className: 'preview-body' });
    var addLine = function (label, rawText, highlight) {
      var resolved = resolveText(rawText, lang);
      var line = h('div');
      if (highlight) appendHighlightedText(line, resolved || '—');
      else line.textContent = resolved || '—';
      body.appendChild(h('div', null, [
        h('div', { className: 'preview-label', text: label }),
        line
      ]));
    };

    addLine('標題', pickLoc(draft.title, lang), false);
    if (entity === 'lesson') {
      (draft.pages || []).forEach(function (p, i) {
        addLine('第 ' + (i + 1) + ' 頁說明', pickLoc(p.text, lang), true);
      });
    } else if (entity === 'drill') {
      addLine('關卡外說明', pickLoc(draft.summary, lang), true);
      addLine('專屬機制', pickLoc(draft.mechanic, lang), true);
      (draft.guides || []).forEach(function (g, i) {
        addLine('戰鬥引導 ' + (i + 1), pickLoc(g.text, lang), true);
      });
    } else {
      addLine('說明', pickLoc(draft.description, lang), false);
      if (entity === 'banner' && (draft.featuredItems || []).length) {
        addLine('UP 項目', draft.featuredItems.join('、'), false);
      }
    }
    box.appendChild(body);
  }

  function renderEditorFields() {
    var mount = el('editorFields');
    clearNode(mount);
    var ed = state.editor;
    if (!ed) return;
    var d = ed.draft;

    if (ed.entity === 'glossary' || ed.entity === 'item') {
      var isItem = ed.entity === 'item';
      if (isItem) {
        d.category = 'item';
        d.itemProps = normalizeItemPropsUi(d.itemProps);
      }

      var keyInput = h('input', {
        className: 'input mono',
        type: 'text',
        placeholder: ed.isNew ? '儲存後由系統自動生成' : '',
        value: ed.isNew ? '' : (d.key || ''),
        disabled: true,
        readOnly: true
      });

      var keyChildren = [keyInput];
      if (!ed.isNew && d.key) {
        keyChildren.push(h('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm',
          text: '複製引用',
          onClick: function () { copyTermToken(d.key); }
        }));
      }

      var noteInput = h('input', {
        className: 'input',
        type: 'text',
        value: d.note || '',
        placeholder: isItem ? '道具用途或來源備註' : '術語用途備註'
      });
      noteInput.addEventListener('input', function () { d.note = noteInput.value; });

      if (isItem) {
        var subOptions = [{ id: '', label: '未細分' }].concat(ITEM_SUBCATS);
        var subSelect = makeSelect(subOptions, d.subCategory || '', function (v) {
          d.subCategory = v || '';
        });
        mount.appendChild(h('div', { className: 'grid-2' }, [
          h('label', { className: 'field' }, [
            h('span', { className: 'field-label', text: '道具鍵值 key（系統生成）' }),
            h('div', { className: 'key-row' }, keyChildren),
            ed.isNew ? h('span', { className: 'field-hint', text: '建立後將自動產生唯一鍵值並可複製 {{term:key}}' }) : null
          ]),
          h('label', { className: 'field' }, [
            h('span', { className: 'field-label', text: '道具細分（7 類）' }),
            subSelect,
            h('span', { className: 'field-hint', text: '選擇道具在背包頁面所屬的細分分頁' })
          ])
        ]));

        var props = d.itemProps;
        var directUseChk = h('input', { type: 'checkbox', checked: Boolean(props.canDirectUse) });
        directUseChk.addEventListener('change', function () { props.canDirectUse = directUseChk.checked; });

        var upgradeChk = h('input', { type: 'checkbox', checked: Boolean(props.canUpgrade) });
        upgradeChk.addEventListener('change', function () { props.canUpgrade = upgradeChk.checked; });

        var retPreviewText = h('span', { className: 'field-hint', text: '' });
        function refreshReturnPreview() {
          retPreviewText.textContent = props.returnOnUse.enabled
            ? ('預覽顯示：' + formatReturnOnUseText(props.returnOnUse))
            : '';
        }

        var retEnabledChk = h('input', { type: 'checkbox', checked: Boolean(props.returnOnUse.enabled) });
        var retOptions = [{ id: '', label: '— 不連結引用鍵值（僅自訂文字）—' }];
        state.glossary.forEach(function (term) {
          if (d.key && term.key === d.key) return;
          var kindLabel = term.category === 'item'
            ? ('[道具/' + itemSubcatLabel(term.subCategory) + '] ')
            : ('[' + categoryLabel(GLOSSARY_TERM_CATS, term.category) + '] ');
          retOptions.push({ id: term.key, label: kindLabel + term.labels.zh + ' (' + term.key + ')' });
        });
        var retKeySel = makeSelect(retOptions, props.returnOnUse.itemKey || '', function (v) {
          props.returnOnUse.itemKey = v || '';
          refreshReturnPreview();
        });
        var retLabelInp = h('input', {
          className: 'input',
          type: 'text',
          value: props.returnOnUse.itemLabel || '',
          placeholder: '選填；留空則顯示所選物件繁中名稱，支援 {{term:key}}'
        });
        retLabelInp.addEventListener('input', function () {
          props.returnOnUse.itemLabel = retLabelInp.value;
          refreshReturnPreview();
        });
        var retCountInp = h('input', {
          className: 'input',
          type: 'number',
          min: '1',
          max: '9999999',
          step: '1',
          value: props.returnOnUse.enabled ? String(props.returnOnUse.count || 1) : '1'
        });
        retCountInp.addEventListener('input', function () {
          props.returnOnUse.count = retCountInp.value;
          refreshReturnPreview();
        });
        var retBox = h('div', { className: 'prop-return-box', hidden: !props.returnOnUse.enabled }, [
          h('label', { className: 'field' }, [
            h('span', { className: 'field-label', text: '返還引用物件（選填，可防誤刪）' }),
            retKeySel
          ]),
          h('div', { className: 'grid-2' }, [
            h('label', { className: 'field' }, [
              h('span', { className: 'field-label', text: '自訂返還顯示名稱' }),
              retLabelInp
            ]),
            h('label', { className: 'field' }, [
              h('span', { className: 'field-label', text: '返還數量 *' }),
              retCountInp
            ])
          ]),
          retPreviewText
        ]);
        retEnabledChk.addEventListener('change', function () {
          props.returnOnUse.enabled = retEnabledChk.checked;
          if (retEnabledChk.checked && (!props.returnOnUse.count || Number(props.returnOnUse.count) < 1)) {
            props.returnOnUse.count = 1;
            retCountInp.value = '1';
          }
          retBox.hidden = !retEnabledChk.checked;
          refreshReturnPreview();
        });
        refreshReturnPreview();

        mount.appendChild(h('div', { className: 'sub-card' }, [
          h('h4', { className: 'sub-card-title', text: '道具屬性' }),
          h('div', { className: 'prop-checks-row' }, [
            h('label', { className: 'checkbox-row' }, [directUseChk, h('span', { text: '可直接使用' })]),
            h('label', { className: 'checkbox-row' }, [upgradeChk, h('span', { text: '可升級' })]),
            h('label', { className: 'checkbox-row' }, [retEnabledChk, h('span', { text: '使用後返還其他物件' })])
          ]),
          retBox
        ]));
      } else {
        var catBadge = h('span', { className: 'chip cat-' + d.category, text: categoryLabel(GLOSSARY_TERM_CATS, d.category) });
        var catRuleText = h('span', { text: categoryRule(d.category) });
        var catRuleHint = h('div', { className: 'cat-rule-hint' }, [catBadge, catRuleText]);

        mount.appendChild(h('div', { className: 'grid-2' }, [
          h('label', { className: 'field' }, [
            h('span', { className: 'field-label', text: '名詞鍵值 key（系統生成）' }),
            h('div', { className: 'key-row' }, keyChildren),
            ed.isNew ? h('span', { className: 'field-hint', text: '建立後將自動產生唯一鍵值並可複製 {{term:key}}' }) : null
          ]),
          h('label', { className: 'field' }, [
            h('span', { className: 'field-label', text: '分類 *' }),
            makeSelect(GLOSSARY_TERM_CATS, d.category, function (v) {
              d.category = v;
              catBadge.className = 'chip cat-' + v;
              catBadge.textContent = categoryLabel(GLOSSARY_TERM_CATS, v);
              catRuleText.textContent = categoryRule(v);
            }),
            catRuleHint
          ])
        ]));
      }

      var langWrap = h('div', { className: 'sub-card' }, [
        h('h4', { className: 'sub-card-title', text: '四種語言譯名（繁體中文必填，其他語系可稍後補齊）' })
      ]);
      var grid = h('div', { className: 'lang-grid' });
      LANGS.forEach(function (l) {
        var isZh = l.code === 'zh';
        var inp = h('input', {
          className: 'input',
          type: 'text',
          value: d.labels[l.code] || '',
          required: isZh,
          placeholder: isZh ? '必填' : '選填，可稍後補齊（留空暫顯示繁體中文）'
        });
        inp.addEventListener('input', function () { d.labels[l.code] = inp.value; });
        grid.appendChild(h('label', { className: 'field' }, [
          h('span', { className: 'field-label', text: isZh ? (l.label + ' *') : l.label }),
          inp
        ]));
      });
      langWrap.appendChild(grid);
      mount.appendChild(langWrap);
      mount.appendChild(h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '備註' }), noteInput]));

      if (!ed.isNew) {
        var refs = state.glossaryUsage[d.key] || [];
        var refsCard = h('div', { className: 'sub-card' }, [
          h('h4', { className: 'sub-card-title', text: '目前引用此' + (isItem ? '道具' : '名詞') + '的資料（' + refs.length + ' 筆）' })
        ]);
        if (!refs.length) {
          refsCard.appendChild(h('p', { className: 'field-hint', text: '目前沒有其他內容引用此' + (isItem ? '道具' : '名詞') + '，可安全刪除。' }));
        } else {
          var ul = h('div', { className: 'row-actions', style: 'flex-wrap:wrap;' });
          refs.forEach(function (r) {
            ul.appendChild(h('span', {
              className: 'chip',
              text: (REF_TYPE_LABELS[r.type] || r.type) + ' ' + r.id + '：' + r.title
            }));
          });
          refsCard.appendChild(ul);
        }
        mount.appendChild(refsCard);
      }
      return;
    }

    // Shared top fields for lesson / drill / banner / event
    var idInput = h('input', { className: 'input mono', type: 'text', value: d.id, disabled: !ed.isNew, placeholder: '唯一編號' });
    idInput.addEventListener('input', function () { d.id = idInput.value; });
    var orderInput = h('input', { className: 'input', type: 'number', value: d.sortOrder });
    orderInput.addEventListener('input', function () { d.sortOrder = Number(orderInput.value) || 0; });
    var enabledCheck = h('input', { type: 'checkbox', checked: d.enabled });
    enabledCheck.addEventListener('change', function () { d.enabled = enabledCheck.checked; });

    var catField;
    if (ed.entity === 'lesson') {
      catField = makeSelect(LESSON_CATS, d.category, function (v) { d.category = v; });
    } else if (ed.entity === 'drill') {
      catField = makeSelect(DRILL_CATS, d.category, function (v) { d.category = v; });
    } else if (ed.entity === 'banner') {
      catField = makeSelect(BANNER_TYPES, d.poolType, function (v) { d.poolType = v; });
    } else {
      catField = makeSelect(EVENT_TYPES, d.eventType, function (v) { d.eventType = v; });
    }

    mount.appendChild(h('div', { className: 'grid-3' }, [
      h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '編號 ID *' }), idInput]),
      h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '分類／類型 *' }), catField]),
      h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '排序' }), orderInput])
    ]));

    mount.appendChild(h('label', { className: 'checkbox-row' }, [enabledCheck, h('span', { text: ed.entity === 'lesson' || ed.entity === 'drill' ? '啟用並同步至遊戲' : '立即上架顯示' })]));
    mount.appendChild(makeLocGrid('標題', d.title, false, renderEditorPreview));

    if (ed.entity === 'lesson') {
      var pagesWrap = h('div', { className: 'stack-md' });
      (d.pages || []).forEach(function (page, idx) {
        var imgInput = h('input', { className: 'input mono', type: 'text', value: page.image || '', placeholder: '/assets/lesson/points.jpg' });
        imgInput.addEventListener('input', function () { page.image = imgInput.value; });
        var card = h('div', { className: 'sub-card' }, [
          h('div', { className: 'sub-card-head' }, [
            h('h4', { className: 'sub-card-title', text: '第 ' + (idx + 1) + ' 頁' }),
            d.pages.length > 1 ? h('button', {
              type: 'button', className: 'btn btn-danger btn-xs', text: '移除此頁',
              onClick: function () { d.pages.splice(idx, 1); renderEditorFields(); renderEditorPreview(); }
            }) : null
          ]),
          h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '圖片路徑（/assets/... 或 https://...）' }), imgInput]),
          makeLocGrid('頁面說明', page.text, true, renderEditorPreview)
        ]);
        pagesWrap.appendChild(card);
      });
      pagesWrap.appendChild(h('button', {
        type: 'button', className: 'btn btn-ghost btn-sm', text: '+ 新增頁面',
        onClick: function () { d.pages.push({ image: '/assets/lesson/points.jpg', text: emptyLoc() }); renderEditorFields(); renderEditorPreview(); }
      }));
      mount.appendChild(pagesWrap);
      return;
    }

    if (ed.entity === 'drill') {
      var drillImg = h('input', { className: 'input mono', type: 'text', value: d.image || '', placeholder: '/assets/lesson/points.jpg' });
      drillImg.addEventListener('input', function () { d.image = drillImg.value; });
      var drillNote = h('input', { className: 'input', type: 'text', value: d.note || '', placeholder: '內部備註' });
      drillNote.addEventListener('input', function () { d.note = drillNote.value; });
      mount.appendChild(h('div', { className: 'grid-2' }, [
        h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '示意圖路徑' }), drillImg]),
        h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '備註' }), drillNote])
      ]));
      mount.appendChild(makeLocGrid('關卡外說明（可用［］標註橙色重點）', d.summary, true, renderEditorPreview));
      mount.appendChild(makeLocGrid('關卡專屬機制（可用［］標註橙色重點）', d.mechanic, true, renderEditorPreview));

      var guidesWrap = h('div', { className: 'stack-md' });
      (d.guides || []).forEach(function (g, idx) {
        var triggerInp = h('input', { className: 'input', type: 'text', value: g.trigger || '', placeholder: '觸發時機／目標位置（選填）' });
        triggerInp.addEventListener('input', function () { g.trigger = triggerInp.value; });
        guidesWrap.appendChild(h('div', { className: 'sub-card' }, [
          h('div', { className: 'sub-card-head' }, [
            h('h4', { className: 'sub-card-title', text: '戰鬥引導 #' + (idx + 1) }),
            d.guides.length > 1 ? h('button', {
              type: 'button', className: 'btn btn-danger btn-xs', text: '移除',
              onClick: function () { d.guides.splice(idx, 1); renderEditorFields(); renderEditorPreview(); }
            }) : null
          ]),
          h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '觸發時機' }), triggerInp]),
          makeLocGrid('引導提示', g.text, true, renderEditorPreview)
        ]));
      });
      guidesWrap.appendChild(h('button', {
        type: 'button', className: 'btn btn-ghost btn-sm', text: '+ 新增戰鬥引導',
        onClick: function () { d.guides.push({ step: d.guides.length + 1, text: emptyLoc(), trigger: '' }); renderEditorFields(); renderEditorPreview(); }
      }));
      mount.appendChild(guidesWrap);

      var rewCard = h('div', { className: 'sub-card' }, [
        h('div', { className: 'sub-card-head' }, [
          h('h4', { className: 'sub-card-title', text: '獎勵預覽' }),
          h('button', {
            type: 'button', className: 'btn btn-ghost btn-xs', text: '+ 新增獎勵',
            onClick: function () { d.rewards.push({ icon: 'special', count: 1 }); renderEditorFields(); }
          })
        ])
      ]);
      (d.rewards || []).forEach(function (r, idx) {
        var iconInp = h('input', { className: 'input mono', type: 'text', value: r.icon || '', placeholder: '圖示代碼' });
        iconInp.addEventListener('input', function () { r.icon = iconInp.value; });
        var cntInp = h('input', { className: 'input', type: 'number', value: r.count || 1 });
        cntInp.addEventListener('input', function () { r.count = Number(cntInp.value) || 1; });
        rewCard.appendChild(h('div', { className: 'grid-3' }, [
          iconInp, cntInp,
          h('button', {
            type: 'button', className: 'btn btn-danger btn-xs', text: '移除',
            onClick: function () { d.rewards.splice(idx, 1); renderEditorFields(); }
          })
        ]));
      });
      mount.appendChild(rewCard);
      return;
    }

    // Banner / Event
    var imgField = h('input', { className: 'input mono', type: 'text', value: d.image || '', placeholder: '/assets/... 或 https://...' });
    imgField.addEventListener('input', function () { d.image = imgField.value; });
    var startInp = h('input', { className: 'input', type: 'datetime-local', value: isoToLocalInput(d.startAt) });
    startInp.addEventListener('change', function () { d.startAt = localInputToIso(startInp.value); });
    var endInp = h('input', { className: 'input', type: 'datetime-local', value: isoToLocalInput(d.endAt) });
    endInp.addEventListener('change', function () { d.endAt = localInputToIso(endInp.value); });

    mount.appendChild(h('div', { className: 'grid-3' }, [
      h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '封面圖片路徑' }), imgField]),
      h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '開始時間' }), startInp]),
      h('label', { className: 'field' }, [h('span', { className: 'field-label', text: '結束時間' }), endInp])
    ]));
    mount.appendChild(makeLocGrid('內容說明', d.description, true, renderEditorPreview));

    if (ed.entity === 'banner') {
      var upArea = h('textarea', { className: 'textarea', placeholder: '每行一項 UP 角色／裝備名稱（可引用 {{term:key}}）' });
      upArea.value = (d.featuredItems || []).join('\n');
      trackFocus(upArea);
      upArea.addEventListener('input', function () {
        d.featuredItems = upArea.value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        renderEditorPreview();
      });
      mount.appendChild(h('label', { className: 'field' }, [h('span', { className: 'field-label', text: 'UP 項目列表（每行一筆）' }), upArea]));
    } else {
      var evRew = h('div', { className: 'sub-card' }, [
        h('div', { className: 'sub-card-head' }, [
          h('h4', { className: 'sub-card-title', text: '活動獎勵' }),
          h('button', {
            type: 'button', className: 'btn btn-ghost btn-xs', text: '+ 新增獎勵',
            onClick: function () { d.rewards.push({ label: '', count: 1 }); renderEditorFields(); }
          })
        ])
      ]);
      (d.rewards || []).forEach(function (r, idx) {
        var lblInp = trackFocus(h('input', { className: 'input', type: 'text', value: r.label || '', placeholder: '獎勵名稱（可含 {{term:key}}）' }));
        lblInp.addEventListener('input', function () { r.label = lblInp.value; });
        var cntInp = h('input', { className: 'input', type: 'number', value: r.count || 1 });
        cntInp.addEventListener('input', function () { r.count = Number(cntInp.value) || 1; });
        evRew.appendChild(h('div', { className: 'grid-3' }, [
          lblInp, cntInp,
          h('button', {
            type: 'button', className: 'btn btn-danger btn-xs', text: '移除',
            onClick: function () { d.rewards.splice(idx, 1); renderEditorFields(); }
          })
        ]));
      });
      mount.appendChild(evRew);
    }
  }

  function showEditorError(message, refs) {
    var errEl = el('editorError');
    errEl.textContent = message;
    errEl.hidden = false;
    var refBox = el('editorErrorRefs');
    clearNode(refBox);
    if (Array.isArray(refs) && refs.length) {
      refBox.appendChild(h('div', { text: '仍引用此引用名詞的項目：' }));
      refs.forEach(function (r) {
        refBox.appendChild(h('div', {
          text: '• [' + (REF_TYPE_LABELS[r.type] || r.type) + '] ' + r.id + '：' + r.title
        }));
      });
      refBox.hidden = false;
    } else {
      refBox.hidden = true;
    }
  }

  function submitEditor(e) {
    e.preventDefault();
    if (!state.editor) return;
    var ed = state.editor;
    var d = clone(ed.draft);
    if (ed.entity === 'glossary' || ed.entity === 'item') {
      var isItem = ed.entity === 'item';
      if (!d.labels || !String(d.labels.zh || '').trim()) {
        showEditorError(isItem ? '道具的繁體中文（zh）為必填' : '引用名詞的繁體中文（zh）為必填');
        return;
      }
      if (ed.isNew) {
        delete d.key;
      }
      if (isItem) {
        d.category = 'item';
        var rawProps = (ed.draft && ed.draft.itemProps && typeof ed.draft.itemProps === 'object') ? ed.draft.itemProps : {};
        var rawRet = (rawProps.returnOnUse && typeof rawProps.returnOnUse === 'object') ? rawProps.returnOnUse : {};
        var retEnabled = Boolean(rawRet.enabled);
        var retItemKey = typeof rawRet.itemKey === 'string' ? rawRet.itemKey.trim() : '';
        var retItemLabel = typeof rawRet.itemLabel === 'string' ? rawRet.itemLabel.trim() : '';
        var retCount = 0;
        if (retEnabled) {
          if (!retItemKey && !retItemLabel) {
            showEditorError('勾選使用後返還時，請選擇或填寫返還物件');
            return;
          }
          retCount = Number(rawRet.count);
          if (!Number.isInteger(retCount) || retCount < 1 || retCount > 9999999) {
            showEditorError('返還數量須為 1 至 9999999 的整數');
            return;
          }
        }
        d.itemProps = {
          canDirectUse: Boolean(rawProps.canDirectUse),
          canUpgrade: Boolean(rawProps.canUpgrade),
          returnOnUse: retEnabled
            ? { enabled: true, itemKey: retItemKey, itemLabel: retItemLabel, count: retCount }
            : { enabled: false, itemKey: '', itemLabel: '', count: 0 }
        };
      } else {
        d.subCategory = '';
        delete d.itemProps;
      }
    }
    if (ed.entity === 'drill') {
      d.guides = (d.guides || []).map(function (g, i) {
        return { step: i + 1, text: g.text, trigger: g.trigger || '' };
      });
    }
    el('editorError').hidden = true;
    el('editorErrorRefs').hidden = true;
    var saveBtn = el('editorSaveBtn');
    saveBtn.disabled = true;

    apiFetch('/api/admin', {
      method: 'POST',
      body: { entity: ed.entity, action: 'upsert', data: d }
    }).then(function (res) {
      saveBtn.disabled = false;
      closeEditor();
      if (ed.entity === 'item' && ed.isNew && res && res.id) {
        showToast('已新增道具並生成引用 {{term:' + res.id + '}}');
      } else if (ed.entity === 'glossary' && ed.isNew && res && res.id) {
        showToast('已新增名詞並生成引用 {{term:' + res.id + '}}');
      } else {
        showToast('已儲存並更新版本');
      }
      return loadSnapshot();
    }).catch(function (err) {
      saveBtn.disabled = false;
      showEditorError((err && err.message) || '儲存失敗', err && err.references);
    });
  }

  function deleteCurrent() {
    if (!state.editor || state.editor.isNew) return;
    var ed = state.editor;
    var id = (ed.entity === 'glossary' || ed.entity === 'item') ? ed.draft.key : ed.draft.id;
    var delBtn = el('editorDeleteBtn');
    delBtn.disabled = true;
    el('editorError').hidden = true;
    el('editorErrorRefs').hidden = true;

    apiFetch('/api/admin', {
      method: 'POST',
      body: { entity: ed.entity, action: 'delete', id: id }
    }).then(function () {
      delBtn.disabled = false;
      closeEditor();
      showToast('已刪除 ' + id);
      return loadSnapshot();
    }).catch(function (err) {
      delBtn.disabled = false;
      showEditorError((err && err.message) || '刪除失敗', err && err.references);
    });
  }

  function setDrawerOpen(open) {
    el('sidebar').classList.toggle('open', open);
    el('drawerBackdrop').hidden = !open;
  }

  function bindEvents() {
    el('loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var account = (el('loginAccount').value || '').trim();
      var password = el('loginPassword').value || '';
      var adminKey = (el('loginAdminKey').value || '').trim();
      if (!account || !password) {
        showLogin('請輸入管理員帳號與密碼');
        return;
      }
      var btn = el('loginBtn');
      btn.disabled = true;
      state.adminKey = adminKey;
      writeStorage(ADMIN_KEY_STORAGE, adminKey);

      apiFetch('/api/login', {
        method: 'POST',
        auth: false,
        body: { account: account, password: password }
      }).then(function (data) {
        btn.disabled = false;
        if (!data.user || !data.user.isAdmin) {
          showLogin('此帳號不具備管理員權限');
          return;
        }
        state.token = data.token;
        writeStorage(TOKEN_KEY, data.token);
        el('loginPassword').value = '';
        return loadSnapshot();
      }).catch(function (err) {
        btn.disabled = false;
        showLogin((err && err.message) || '登入失敗');
      });
    });

    el('logoutBtn').addEventListener('click', function () {
      var tok = state.token;
      state.token = '';
      state.adminKey = '';
      writeStorage(TOKEN_KEY, '');
      writeStorage(ADMIN_KEY_STORAGE, '');
      if (tok) {
        fetch('/api/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + tok } }).catch(function () {});
      }
      showLogin('');
    });

    var navList = el('navList');
    navList.addEventListener('click', function (e) {
      var btn = e.target.closest('.nav-item');
      if (!btn) return;
      state.tab = btn.getAttribute('data-tab');
      setDrawerOpen(false);
      renderActiveTab();
    });

    el('menuToggleBtn').addEventListener('click', function () { setDrawerOpen(true); });
    el('sidebarCloseBtn').addEventListener('click', function () { setDrawerOpen(false); });
    el('drawerBackdrop').addEventListener('click', function () { setDrawerOpen(false); });

    var catSel = el('categoryFilterSelect');
    if (catSel) {
      catSel.addEventListener('change', function () {
        if (state.tab === 'items') {
          state.itemSubCategory = catSel.value || 'all';
        } else {
          state.glossaryCategory = catSel.value || 'all';
        }
        renderActiveTab();
      });
    }

    el('searchInput').addEventListener('input', function () {
      state.search = el('searchInput').value || '';
      renderActiveTab();
    });

    el('refreshBtn').addEventListener('click', function () {
      loadSnapshot().then(function () { showToast('已重新同步最新資料'); });
    });

    el('createBtn').addEventListener('click', function () {
      var map = { glossary: 'glossary', items: 'item', lessons: 'lesson', drills: 'drill', banners: 'banner', events: 'event' };
      if (map[state.tab]) openEditor(map[state.tab], null);
    });

    el('editorCloseBtn').addEventListener('click', closeEditor);
    el('editorCancelBtn').addEventListener('click', closeEditor);
    el('editorBackdrop').addEventListener('click', function (e) {
      if (e.target === el('editorBackdrop')) closeEditor();
    });
    el('editorForm').addEventListener('submit', submitEditor);
    el('editorDeleteBtn').addEventListener('click', deleteCurrent);

    el('termInsertBtn').addEventListener('click', function () {
      var key = el('termInsertSelect').value;
      if (!key) return;
      var target = state.lastFocusedInput;
      var snippet = '{{term:' + key + '}}';
      if (!target) {
        copyTermToken(key);
        return;
      }
      var start = typeof target.selectionStart === 'number' ? target.selectionStart : target.value.length;
      var end = typeof target.selectionEnd === 'number' ? target.selectionEnd : start;
      target.value = target.value.slice(0, start) + snippet + target.value.slice(end);
      target.focus();
      if (typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(start + snippet.length, start + snippet.length);
      }
      target.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  function bootstrap() {
    bindEvents();
    if (state.token) loadSnapshot();
    else showLogin('');
  }

  bootstrap();
})();
