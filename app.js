const DEFAULT_URL = 'https://pjacpgpysrdnotdezxrh.supabase.co';
  // নিচে আপনার Supabase Anon / Publishable Key বসালে নতুন ইউজাররা সেটআপ ছাড়াই সরাসরি সাইন-আপ করতে পারবে:
  const DEFAULT_ANON_KEY = '';
  const AUTO_REFRESH_INTERVAL_SEC = 60;
  const DEFAULT_ASSETS = {
    nifty:    { name: 'Nifty 50 ETF',   type: 'ইক্যুইটি সূচক',        taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    gold:     { name: 'Gold ETF',       type: 'নিরাপদ হেজ',          taxCat: 'GOLD',   isCrypto: false, broker: 'Groww',   isCustom: false },
    silver:   { name: 'Silver ETF',     type: 'কমোডিটি হেজ',        taxCat: 'GOLD',   isCrypto: false, broker: 'Groww',   isCustom: false },
    tcs:      { name: 'TCS',            type: 'আইটি লার্জ-ক্যাপ',    taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    hdfc:     { name: 'HDFC Bank',      type: 'ব্যাংকিং লিডার',      taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    reliance: { name: 'Reliance Ind.',  type: 'ব্লু-চিপ লার্জ-ক্যাপ', taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    infy:     { name: 'Infosys',        type: 'আইটি লার্জ-ক্যাপ',    taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    icici:    { name: 'ICICI Bank',     type: 'ব্যাংকিং লিডার',      taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    sbi:      { name: 'SBI',            type: 'পিএসইউ ব্যাংক',       taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    jwl:      { name: 'Jupiter Wagons', type: 'রেলওয়ে ও ইন্ডাস্ট্রিয়াল', taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    olaelec:  { name: 'Ola Electric Mobility', type: 'ইভি অটোমোবাইল', taxCat: 'EQUITY', isCrypto: false, broker: 'Groww',   isCustom: false },
    btc:      { name: 'Bitcoin (BTC)',  type: 'ক্রিপ্টো (উচ্চ ঝুঁকি)', taxCat: 'CRYPTO', isCrypto: true,  broker: 'Binance', isCustom: false },
    eth:      { name: 'Ethereum (ETH)', type: 'ক্রিপ্টো (উচ্চ ঝুঁকি)', taxCat: 'CRYPTO', isCrypto: true,  broker: 'Binance', isCustom: false },
    sol:      { name: 'Solana (SOL)',   type: 'ক্রিপ্টো (উচ্চ ঝুঁকি)', taxCat: 'CRYPTO', isCrypto: true,  broker: 'Binance', isCustom: false }
  };
  let customAssetsList = [];
  let ASSETS = { ...DEFAULT_ASSETS };

  function syncAssetsFromState() {
    const raw = (stateData && stateData.profile && Array.isArray(stateData.profile.custom_assets))
      ? stateData.profile.custom_assets
      : [];
    customAssetsList = raw;
    const merged = { ...DEFAULT_ASSETS };
    for (const item of raw) {
      if (!item || !item.id) continue;
      const id = String(item.id).toLowerCase();
      if (merged[id]) continue;
      const isCrypto = item.type === 'CRYPTO';
      merged[id] = {
        name: String(item.name || item.symbol || id),
        type: isCrypto ? 'কাস্টম ক্রিপ্টো' : 'কাস্টম স্টক / ETF',
        taxCat: isCrypto ? 'CRYPTO' : (item.taxCat === 'GOLD' ? 'GOLD' : 'EQUITY'),
        isCrypto,
        broker: isCrypto ? 'Binance' : 'Groww',
        symbol: item.symbol || '',
        isCustom: true
      };
    }
    ASSETS = merged;
    refreshAssetDropdowns();
  }

  function refreshAssetDropdowns() {
    const syncSel = document.getElementById('syncAsset');
    if (syncSel) {
      const prev = syncSel.value;
      syncSel.innerHTML = Object.entries(ASSETS).map(([id, info]) =>
        '<option value="' + escapeHtml(id) + '">' + escapeHtml(info.name) + ' (' + escapeHtml(info.broker) + ')</option>'
      ).join('');
      if (prev && ASSETS[prev]) syncSel.value = prev;
    }
    const pbSel = document.getElementById('pbAssetFilter');
    if (pbSel) {
      const prevPb = pbSel.value || 'ALL';
      pbSel.innerHTML = '<option value="ALL">সব অ্যাসেট</option>' + Object.entries(ASSETS).map(([id, info]) =>
        '<option value="' + escapeHtml(id) + '">' + escapeHtml(info.name) + '</option>'
      ).join('');
      pbSel.value = (prevPb === 'ALL' || ASSETS[prevPb]) ? prevPb : 'ALL';
    }
    const btSel = document.getElementById('btAsset');
    if (btSel) {
      const prevBt = btSel.value || 'nifty';
      btSel.innerHTML = Object.entries(ASSETS).map(([id, info]) =>
        '<option value="' + escapeHtml(id) + '">' + escapeHtml(info.name) + ' (' + escapeHtml(info.broker) + ')</option>'
      ).join('');
      btSel.value = (prevBt && ASSETS[prevBt]) ? prevBt : 'nifty';
    }
  }

  let currency = 'INR';
  let USD_RATE = 85.0;
  let goldTaxSlab = Number(localStorage.getItem('sy_tax_slab') ?? 10);
  let autoLiveEnabled = localStorage.getItem('sy_auto_live') !== 'off';
  let isAdminUnlocked = false;
  let authSession = null; // { access_token, refresh_token, user }
  let userProfile = null; // { id, username, email, phone, sync_id, initial_capital }
  let pendingSignUp = null; // { username, email, phone, initial_capital }
  let resendCooldown = 0;
  let forgotCooldown = 0;
  let recoveryAccessToken = '';
  let pendingAdminAction = null;
  let countdownSec = AUTO_REFRESH_INTERVAL_SEC;
  let isFetchingRates = false;
  let isChatSending = false;
  let timerHandle = null;

  let stateData = { cash: 10000, practice_day: 1, holdings: {} };
  let memoryData = { initial_capital: 10000, win_count: 0, loss_count: 0, total_trades: 0, strategy_weights: { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: [] };
  let logsData = [];
  let liveMarketOverride = null;
  let liveNewsList = [];
  let newsLoadedOnce = false;
  let activeNewsFilter = 'ALL';
  let activePassbookType = 'ALL';
  let activePassbookAsset = 'ALL';
  let chartInstance = null;
  let allocChartInstance = null;
  let backtestChartInstance = null;
  let chartDisplayMode = 'value'; // 'value' | 'benchmark'
  let benchmarkNiftySeries = null;
  let parsedCsvTrades = [];
  let isDarkMode = localStorage.getItem('sy_dark_mode') === 'on';
  let activeWalletMode = localStorage.getItem('sy_wallet_mode') === 'REAL' ? 'REAL' : 'PAPER';
  let liveRegimeOverride = null;
  let pendingCommitteePlan = null;
  let chatHistory = [];

  function getChatStorageKey() {
    return activeWalletMode === 'REAL' ? 'sy_chat_history_REAL' : 'sy_chat_history';
  }
  function loadChatHistoryForWallet() {
    chatHistory = [];
    try {
      const savedChat = JSON.parse(localStorage.getItem(getChatStorageKey()) || '[]');
      if (Array.isArray(savedChat) && savedChat.length) chatHistory = savedChat.slice(-20);
    } catch (_) {}
    if (!chatHistory.length) {
      chatHistory = [{
        role: 'ai',
        text: activeWalletMode === 'REAL'
          ? '💎 Real / Broker Wallet চ্যাট প্রস্তুত! এখানে আপনার আসল Groww / Binance হোল্ডিংস নিয়ে AI X-Ray, রিব্যালেন্স, ট্যাক্স ও ট্রেড সিঙ্ক নিয়ে প্রশ্ন করুন (আপনার Paper প্র্যাকটিস আলাদা থাকবে)।'
          : '🧪 Paper Wallet চ্যাট প্রস্তুত! লাইভ মার্কেট রেট, RSI, MACD, নিউজ ও আপনার প্র্যাকটিস পোর্টফোলিও নিয়ে যেকোনো প্রশ্ন করুন।',
        steps: [
          'Ask: "What should I buy/sell today based on RSI, MACD & AI Score?"',
          'Sync a real trade: "Bought Nifty ETF ₹500 on Groww" or use the Sync / CSV form below.'
        ],
        suggested_sync: null
      }];
    }
  }
  loadChatHistoryForWallet();

  if (!chatHistory.length) {
    chatHistory = [{
      role: 'ai',
      text: 'নমস্কার! আমি আপনার SafeYield AI অ্যাডভাইজার। লাইভ মার্কেট রেট, RSI, নিউজ ও আপনার পোর্টফোলিও দেখে কোনটা কিনবেন বা বেচবেন—সব স্টেপ-বাই-স্টেপ বলে দেব। আপনি বাস্তবে Groww বা Binance-এ ট্রেড করে এখানে লিখলেই আমি পোর্টফোলিও সিঙ্ক করে দেব।',
      steps: [
        'জিজ্ঞাসা করুন: "আজ কী কিনবো ও বেচবো?"',
        'রিয়েল ট্রেড সিঙ্ক করতে লিখুন: "Groww-এ Nifty ETF ₹650 কিনেছি" বা নিচের সিঙ্ক ফর্ম ব্যবহার করুন।'
      ],
      suggested_sync: null
    }];
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCfg() {
    const ext = (typeof window !== 'undefined' && window.SAFEYIELD_CONFIG && typeof window.SAFEYIELD_CONFIG === 'object') ? window.SAFEYIELD_CONFIG : {};
    const extKey = String(ext.SUPABASE_ANON_KEY || ext.key || '').trim();
    const extUrl = String(ext.SUPABASE_URL || ext.url || '').trim();
    const savedKey = localStorage.getItem('sy_key') || localStorage.getItem('sb_key') || localStorage.getItem('supabase_key') || extKey || DEFAULT_ANON_KEY || '';
    const savedUrl = localStorage.getItem('sy_url') || localStorage.getItem('sb_url') || extUrl || DEFAULT_URL;
    const activeSync = (userProfile && userProfile.sync_id)
      ? userProfile.sync_id
      : (localStorage.getItem('sy_sync') || localStorage.getItem('sync_id') || '');
    return { url: savedUrl.trim(), key: savedKey.trim(), syncId: activeSync.trim() };
  }

  function getAuthToken() {
    return (authSession && authSession.access_token) ? authSession.access_token : '';
  }

  function fmt(inr) {
    const val = Number(inr || 0);
    if (currency === 'USD') return '$' + (val / USD_RATE).toFixed(2);
    return '₹' + val.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function toBnNum(n) {
    const d = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
    return String(n).replace(/\d/g, x => d[Number(x)]);
  }

  function setCurrency(c) {
    currency = c;
    document.getElementById('btnINR').classList.toggle('active', c === 'INR');
    document.getElementById('btnUSD').classList.toggle('active', c === 'USD');
    renderAll();
  }

  function changeTaxSlab(val) {
    goldTaxSlab = Number(val || 0);
    localStorage.setItem('sy_tax_slab', String(goldTaxSlab));
    renderAll();
  }

  function updateAutoLiveUI() {
    const btn = document.getElementById('autoLiveBtn');
    const badge = document.getElementById('autoTimerBadge');
    if (btn) {
      btn.textContent = autoLiveEnabled ? (typeof t === 'function' ? t('btn_auto_on') : '⏱️ Auto-Live: ON') : (typeof t === 'function' ? t('btn_auto_off') : '⏸️ Auto-Live: OFF');
      btn.classList.toggle('auto-on', autoLiveEnabled);
      btn.classList.toggle('auto-off', !autoLiveEnabled);
    }
    if (badge) {
      if (!autoLiveEnabled) badge.textContent = '⏸️ অটো-আপডেট বন্ধ';
      else if (isFetchingRates) badge.textContent = '📡 লাইভ রেট আপডেট হচ্ছে...';
      else badge.textContent = '⏱️ পরের আপডেট: ' + toBnNum(countdownSec) + ' সে.';
    }
  }

  function toggleAutoLive() {
    autoLiveEnabled = !autoLiveEnabled;
    localStorage.setItem('sy_auto_live', autoLiveEnabled ? 'on' : 'off');
    if (autoLiveEnabled) {
      countdownSec = AUTO_REFRESH_INTERVAL_SEC;
      fetchLiveRatesOnly(true);
    }
    updateAutoLiveUI();
  }

  function startAutoLiveTimer() {
    if (timerHandle) clearInterval(timerHandle);
    updateAutoLiveUI();
    timerHandle = setInterval(() => {
      if (!autoLiveEnabled || document.hidden || !authSession || !userProfile) return;
      const c = getCfg();
      if (!c.key || isFetchingRates) return;
      countdownSec--;
      if (countdownSec <= 0) {
        countdownSec = AUTO_REFRESH_INTERVAL_SEC;
        fetchLiveRatesOnly(true);
      }
      updateAutoLiveUI();
    }, 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && autoLiveEnabled && authSession && userProfile && getCfg().key) {
      countdownSec = AUTO_REFRESH_INTERVAL_SEC;
      fetchLiveRatesOnly(true);
    }
  });

  function switchTab(id, btn) {
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const target = document.getElementById('tab-' + id);
    if (target) target.classList.add('active');
    const navBtn = btn || document.getElementById('nav-' + id);
    if (navBtn) navBtn.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (id === 'news' && !newsLoadedOnce) fetchLiveNewsOnly();
    if (id === 'chat') {
      renderChatMessages();
      populateReconcileForm();
    }
  }

  function openChatTab(scrollToSync = false) {
    switchTab('chat', document.getElementById('nav-chat'));
    if (scrollToSync) {
      setTimeout(() => {
        const el = document.getElementById('syncPanelTrade');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }
  }

  function switchSyncMode(mode) {
    const map = [
      ['trade', 'syncTabTrade', 'syncPanelTrade'],
      ['reconcile', 'syncTabRecon', 'syncPanelRecon'],
      ['csv', 'syncTabCsv', 'syncPanelCsv'],
      ['binance', 'syncTabBinance', 'syncPanelBinance']
    ];
    for (const [m, tabId, panelId] of map) {
      const tb = document.getElementById(tabId);
      const pn = document.getElementById(panelId);
      if (tb) tb.classList.toggle('active', mode === m);
      if (pn) pn.style.display = (mode === m) ? 'block' : 'none';
    }
    if (mode === 'reconcile') populateReconcileForm();
    if (mode === 'binance') updateBinanceRoUI();
  }

  function autoMatchBroker() {
    const asset = document.getElementById('syncAsset').value;
    const brokerEl = document.getElementById('syncBroker');
    if (ASSETS[asset] && brokerEl) brokerEl.value = ASSETS[asset].broker;
  }

  function setNewsFilter(cat, btn) {
    activeNewsFilter = cat;
    document.querySelectorAll('.nf-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderNewsList();
  }

  // ===== v6.4.2 PER-USER CUSTOM VIEW-ONLY PIN (NO HARDCODED DEFAULT PIN) =====
  let pinModalMode = 'unlock'; // 'unlock' | 'create' | 'change' | 'remove' | 'forgot'

  function getUserPinStorageKey() {
    const uid = (userProfile && (userProfile.id || userProfile.username)) ? String(userProfile.id || userProfile.username) : '';
    return uid ? ('sy_user_pin_hash_' + uid) : '';
  }

  function hasUserPin() {
    const k = getUserPinStorageKey();
    return Boolean(k && localStorage.getItem(k));
  }

  async function hashUserPin(rawPin) {
    const uid = (userProfile && (userProfile.id || userProfile.username)) ? String(userProfile.id || userProfile.username) : 'sy';
    const data = new TextEncoder().encode(uid + '::' + String(rawPin || '').trim());
    if (window.crypto && window.crypto.subtle) {
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return btoa(uid + ':' + String(rawPin || '').trim());
  }

  function updateLockUI() {
    const btn = document.getElementById('lockBtn');
    if (!btn) return;
    if (!hasUserPin()) {
      isAdminUnlocked = true;
      btn.textContent = (typeof t === 'function' ? t('btn_create_pin') : '🔐 Create PIN');
      btn.classList.remove('auto-on', 'auto-off');
      btn.title = 'Create your own 4–6 digit View-Only lock PIN';
      return;
    }
    if (isAdminUnlocked) {
      btn.textContent = (typeof t === 'function' ? t('btn_lock_now') : '🔓 Lock (View-Only)');
      btn.classList.remove('auto-off');
      btn.classList.add('auto-on');
      btn.title = 'Click to lock screen in View-Only mode';
    } else {
      btn.textContent = (typeof t === 'function' ? t('btn_locked') : '🔒 View-Only');
      btn.classList.remove('auto-on');
      btn.classList.add('auto-off');
      btn.title = 'Locked in View-Only mode — click to unlock with your PIN';
    }
  }

  function showPinPane(mode) {
    pinModalMode = mode;
    const panes = {
      unlock: 'pinUnlockPane',
      create: 'pinCreatePane',
      change: 'pinCreatePane',
      remove: 'pinRemovePane',
      forgot: 'pinForgotPane'
    };
    ['pinUnlockPane', 'pinCreatePane', 'pinRemovePane', 'pinForgotPane'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = (panes[mode] === id) ? 'block' : 'none';
    });
    const titleEl = document.getElementById('pinModalTitle');
    if (mode === 'unlock') {
      if (titleEl) titleEl.textContent = '🔒 Unlock View-Only Mode';
      document.getElementById('pinInput').value = '';
      document.getElementById('pinErr').textContent = '';
      setTimeout(() => document.getElementById('pinInput').focus(), 80);
    } else if (mode === 'create' || mode === 'change') {
      const isChange = mode === 'change';
      if (titleEl) titleEl.textContent = isChange ? '🔄 Change View-Only PIN' : '🔐 Create View-Only PIN';
      document.getElementById('pinCreateDesc').textContent = isChange
        ? 'Enter your current PIN and choose a new 4–6 digit personal PIN.'
        : 'Set your own 4–6 digit PIN to lock trades, deposits & edits in View-Only mode anytime.';
      document.getElementById('pinOldWrap').style.display = isChange ? 'block' : 'none';
      document.getElementById('pinOldInput').value = '';
      document.getElementById('pinNewInput').value = '';
      document.getElementById('pinConfirmInput').value = '';
      document.getElementById('pinCreateErr').textContent = '';
      document.getElementById('pinCreateSubmitBtn').textContent = isChange ? '✅ Update PIN' : '✅ Save & Enable PIN';
      setTimeout(() => document.getElementById(isChange ? 'pinOldInput' : 'pinNewInput').focus(), 80);
    } else if (mode === 'remove') {
      if (titleEl) titleEl.textContent = '🗑️ Remove View-Only PIN';
      document.getElementById('pinRemoveInput').value = '';
      document.getElementById('pinRemoveErr').textContent = '';
      setTimeout(() => document.getElementById('pinRemoveInput').focus(), 80);
    } else if (mode === 'forgot') {
      if (titleEl) titleEl.textContent = '🔑 Reset Forgotten PIN';
      document.getElementById('pinResetAcctPwd').value = '';
      document.getElementById('pinForgotErr').textContent = '';
      setTimeout(() => document.getElementById('pinResetAcctPwd').focus(), 80);
    }
  }

  function openCreatePinModal(isChange = false) {
    closeProfileModal();
    showPinPane(isChange ? 'change' : 'create');
    document.getElementById('pinModal').classList.add('open');
  }

  function openRemovePinModal() {
    closeProfileModal();
    showPinPane('remove');
    document.getElementById('pinModal').classList.add('open');
  }

  function openForgotPinPane() {
    showPinPane('forgot');
  }

  function toggleAdminLock() {
    if (!hasUserPin()) {
      openCreatePinModal(false);
      return;
    }
    if (isAdminUnlocked) {
      isAdminUnlocked = false;
      updateLockUI();
      if (typeof showToast === 'function') showToast('🔒 View-Only Lock enabled! Enter your PIN to unlock trades & edits.', 'info');
    } else {
      requireAdmin(() => {});
    }
  }

  function requireAdmin(callback) {
    if (!hasUserPin() || isAdminUnlocked) { callback(); return; }
    pendingAdminAction = callback;
    showPinPane('unlock');
    document.getElementById('pinModal').classList.add('open');
  }

  function closePinModal() {
    document.getElementById('pinModal').classList.remove('open');
    pendingAdminAction = null;
  }

  async function verifyPin() {
    const entered = (document.getElementById('pinInput').value || '').trim();
    const storedHash = localStorage.getItem(getUserPinStorageKey()) || '';
    if (!entered) {
      document.getElementById('pinErr').textContent = '⚠️ Please enter your PIN.';
      return;
    }
    const enteredHash = await hashUserPin(entered);
    if (storedHash && enteredHash === storedHash) {
      isAdminUnlocked = true;
      updateLockUI();
      document.getElementById('pinModal').classList.remove('open');
      if (typeof showToast === 'function') showToast('🔓 View-Only Lock unlocked!', 'ok');
      const act = pendingAdminAction;
      pendingAdminAction = null;
      if (typeof act === 'function') act();
    } else {
      document.getElementById('pinErr').textContent = '❌ Wrong PIN! Try again or use Forgot PIN.';
    }
  }

  async function saveCustomPin() {
    const k = getUserPinStorageKey();
    if (!k) { document.getElementById('pinCreateErr').textContent = '⚠️ Please sign in first.'; return; }
    const isChange = pinModalMode === 'change';
    const oldPin = (document.getElementById('pinOldInput').value || '').trim();
    const newPin = (document.getElementById('pinNewInput').value || '').trim();
    const confPin = (document.getElementById('pinConfirmInput').value || '').trim();
    const errEl = document.getElementById('pinCreateErr');

    if (isChange) {
      const storedHash = localStorage.getItem(k) || '';
      if (!oldPin || (await hashUserPin(oldPin)) !== storedHash) {
        errEl.textContent = '❌ Current PIN is incorrect.';
        return;
      }
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      errEl.textContent = '⚠️ PIN must be 4 to 6 digits (numbers only).';
      return;
    }
    if (newPin !== confPin) {
      errEl.textContent = '⚠️ PIN and Confirm PIN do not match.';
      return;
    }

    const hashed = await hashUserPin(newPin);
    localStorage.setItem(k, hashed);
    localStorage.removeItem('sy_pin'); // Clear legacy hardcoded default if present
    isAdminUnlocked = true;
    updateLockUI();
    closePinModal();
    if (typeof showToast === 'function') {
      showToast(isChange ? '✅ View-Only PIN updated successfully!' : '✅ Personal PIN created! Tap "Lock (View-Only)" anytime to lock.', 'ok');
    }
  }

  async function confirmRemovePin() {
    const k = getUserPinStorageKey();
    const curPin = (document.getElementById('pinRemoveInput').value || '').trim();
    const errEl = document.getElementById('pinRemoveErr');
    const storedHash = localStorage.getItem(k) || '';
    if (!curPin || (await hashUserPin(curPin)) !== storedHash) {
      errEl.textContent = '❌ Current PIN is incorrect.';
      return;
    }
    localStorage.removeItem(k);
    localStorage.removeItem('sy_pin');
    isAdminUnlocked = true;
    updateLockUI();
    closePinModal();
    if (typeof showToast === 'function') showToast('🗑️ View-Only PIN removed.', 'info');
  }

  async function verifyAccountPasswordToResetPin() {
    const pwd = document.getElementById('pinResetAcctPwd').value || '';
    const errEl = document.getElementById('pinForgotErr');
    const btn = document.getElementById('pinResetVerifyBtn');
    if (pwd.length < 8) {
      errEl.textContent = '⚠️ Enter your SafeYield account password (min 8 chars).';
      return;
    }
    if (!userProfile || !userProfile.email) {
      errEl.textContent = '⚠️ Account email not found — please Sign Out & Sign In again.';
      return;
    }
    btn.disabled = true;
    btn.textContent = '⏳ Verifying...';
    errEl.textContent = '';
    try {
      const tRes = await sbAuthCall('/auth/v1/token?grant_type=password', {
        email: userProfile.email,
        password: pwd
      });
      if (!tRes.access_token) throw new Error('Password verification failed.');
      authSession = { access_token: tRes.access_token, refresh_token: tRes.refresh_token, user: tRes.user };
      saveAuthLocal();
      const k = getUserPinStorageKey();
      if (k) localStorage.removeItem(k);
      localStorage.removeItem('sy_pin');
      isAdminUnlocked = true;
      updateLockUI();
      showPinPane('create');
      if (typeof showToast === 'function') showToast('✅ Password verified! Create your new View-Only PIN.', 'ok');
    } catch (e) {
      errEl.textContent = '❌ Wrong account password. Try again.';
    } finally {
      btn.disabled = false;
      btn.textContent = '✅ Verify & Reset PIN';
    }
  }

  function openSetupPublic() {
    const c = getCfg();
    document.getElementById('cfgUrl').value = c.url;
    document.getElementById('cfgKey').value = c.key;
    document.getElementById('cfgSync').value = c.syncId;
    document.getElementById('setupModal').classList.add('open');
  }

  function openSetup() {
    requireAdmin(() => {
      openSetupPublic();
    });
  }
  function closeSetup() { document.getElementById('setupModal').classList.remove('open'); }
  function saveSetup() {
    localStorage.setItem('sy_url', document.getElementById('cfgUrl').value.trim() || DEFAULT_URL);
    localStorage.setItem('sy_key', document.getElementById('cfgKey').value.trim());
    localStorage.setItem('sy_sync', document.getElementById('cfgSync').value.trim());
    closeSetup();
    updateAuthServerStatus();
    if (authSession && userProfile) refreshAll(true);
  }

  async function fetchWithTimeout(url, options, ms = 15000) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { ...options, signal: ctrl.signal });
      clearTimeout(id);
      return res;
    } catch (e) {
      clearTimeout(id);
      if (e && e.name === 'AbortError') {
        throw new Error('সার্ভার থেকে উত্তর আসতে নির্ধারিত সময়ের চেয়ে বেশি লেগেছে (Timeout) — আবার চেষ্টা করুন');
      }
      throw e;
    }
  }

  async function callAutopilotApi(payload, timeoutMs = 45000) {
    const c = getCfg();
    if (!c.key) throw new Error('আগে ⚙️ সার্ভার সেটআপে Supabase Key দিন');
    const jwt = getAuthToken();
    const headers = { 'Content-Type': 'application/json', 'apikey': c.key };
    if (jwt) headers['Authorization'] = 'Bearer ' + jwt;
    else if (c.key.startsWith('eyJ')) headers['Authorization'] = 'Bearer ' + c.key;
    const bodyObj = { sync_id: c.syncId, wallet_mode: activeWalletMode, lang: (typeof currentLang !== 'undefined' ? currentLang : 'en'), ...payload };
    if (jwt && !bodyObj.user_jwt) bodyObj.user_jwt = jwt;
    const r = await fetchWithTimeout(c.url + '/functions/v1/ai-autopilot', {
      method: 'POST', headers, body: JSON.stringify(bodyObj)
    }, timeoutMs);
    const rawTxt = await r.text();
    let data = {};
    try { data = JSON.parse(rawTxt); } catch (_) {
      throw new Error('সার্ভার রেসপন্স ত্রুটি (' + r.status + ') — একটু পর আবার চেষ্টা করুন');
    }
    if (!r.ok || !data.ok) throw new Error(data.error || 'Server error (' + r.status + ')');
    return data;
  }

  async function sbGet(path) {
    const c = getCfg();
    if (!c.key) return { ok: false, status: 401, data: [] };
    const headers = { 'apikey': c.key, 'Content-Type': 'application/json' };
    if (c.key.startsWith('eyJ')) headers['Authorization'] = 'Bearer ' + c.key;
    const r = await fetchWithTimeout(c.url + path, { headers }, 8000);
    if (!r.ok) return { ok: false, status: r.status, data: [] };
    return { ok: true, status: r.status, data: await r.json() };
  }

  async function refreshAll(alsoFetchLive = false) {
    const c = getCfg();
    if (!authSession || !userProfile) return;
    document.getElementById('syncBadge').textContent = '☁️ @' + userProfile.username + ' (' + userProfile.sync_id + ')';
    if (!c.key) {
      document.getElementById('lastUpdated').textContent = '⚠️ ⚙️ সেটআপে Supabase Key দিন';
      renderAll();
      return;
    }
    document.getElementById('lastUpdated').textContent = 'ডেটা সিঙ্ক হচ্ছে...';
    try {
      const dash = await callAutopilotApi({ mode: 'get_dashboard' }, 18000);
      if (dash.profile) {
        userProfile = dash.profile;
        saveAuthLocal();
        updateProfileHeaderUI();
      }
      const defCap = activeWalletMode === 'REAL' ? 0 : Number((userProfile && userProfile.initial_capital) || 10000);
      stateData = dash.state || { cash: defCap, practice_day: 1, holdings: {}, profile: {} };
      syncAssetsFromState();
      memoryData = dash.memory || { initial_capital: defCap, win_count: 0, loss_count: 0, total_trades: 0, strategy_weights: { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: [] };
      logsData = Array.isArray(dash.logs) ? dash.logs : [];
      document.getElementById('lastUpdated').textContent = 'সিঙ্ক: ' + new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      renderAll();
      maybePromptOnboarding();
      if (alsoFetchLive) fetchLiveRatesOnly(true);
    } catch (e) {
      document.getElementById('lastUpdated').textContent = '⚠️ ' + (e.message || 'নেটওয়ার্ক ধীর');
      renderAll();
    }
  }

  async function fetchLiveRatesOnly(silent = false) {
    const c = getCfg();
    const msg = document.getElementById('runStatus');
    const liveBtn = document.getElementById('liveRateBtn');
    if (!c.key) { if (!silent) openSetup(); return; }
    if (isFetchingRates) return;
    isFetchingRates = true;
    updateAutoLiveUI();
    if (!silent && liveBtn) { liveBtn.disabled = true; liveBtn.textContent = '⏳ আসছে...'; }
    try {
      const data = await callAutopilotApi({ mode: 'rates_only' }, 15000);
      if (!data.market) throw new Error('লাইভ রেট পাওয়া যায়নি');
      liveMarketOverride = data.market;
      if (data.market_regime) liveRegimeOverride = data.market_regime;
      const t = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      document.getElementById('lastUpdated').textContent = '📡 লাইভ রেট আপডেট: ' + t;
      if (!silent && msg) msg.innerHTML = '📡 <b>সর্বশেষ লাইভ মার্কেট রেট আপডেট হয়েছে (' + t + ')</b> — কোনো ট্রেড বা দিন পরিবর্তন হয়নি।';
      countdownSec = AUTO_REFRESH_INTERVAL_SEC;
      renderAll();
    } catch (e) {
      if (!silent && msg) msg.innerHTML = '<span style="color:#fca5a5;">⚠️ লাইভ রেট এরর: ' + e.message + '</span>';
    } finally {
      isFetchingRates = false;
      if (liveBtn) { liveBtn.disabled = false; liveBtn.textContent = '📡 লাইভ রেট'; }
      updateAutoLiveUI();
    }
  }

  async function fetchLiveNewsOnly() {
    const c = getCfg();
    const btn = document.getElementById('refreshNewsBtn');
    const sub = document.getElementById('newsUpdatedText');
    if (!c.key) { renderNewsList(); return; }
    if (btn) { btn.disabled = true; btn.textContent = '⏳ নিউজ আসছে...'; }
    if (sub) sub.textContent = 'লাইভ ফিন্যান্স ও মার্কেট নিউজ লোড হচ্ছে...';
    try {
      const data = await callAutopilotApi({ mode: 'news_only' }, 15000);
      if (!Array.isArray(data.news)) throw new Error('লাইভ নিউজ পাওয়া যায়নি');
      liveNewsList = data.news;
      newsLoadedOnce = true;
      const t = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      if (sub) sub.textContent = '✅ লাইভ ফিন্যান্স নিউজ আপডেট হয়েছে (' + t + ') — মোট ' + liveNewsList.length + 'টি খবর';
      renderNewsList();
    } catch (e) {
      if (sub) sub.textContent = '⚠️ আগের সেভ করা নিউজ দেখাচ্ছে।';
      renderNewsList();
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔄 লাইভ নিউজ আনো'; }
    }
  }

  async function runAutopilot() {
    if (!isAdminUnlocked) { requireAdmin(() => runAutopilot()); return; }
    const btn = document.getElementById('runBtn');
    const msg = document.getElementById('runStatus');
    const c = getCfg();
    if (!c.key) {
      msg.innerHTML = '<span style="color:#fde68a;">⚠️ আগে উপরে <b>⚙️ সেটআপ</b> বাটনে গিয়ে Supabase Key সেভ করুন।</span>';
      openSetup();
      return;
    }
    btn.disabled = true;
    btn.textContent = '⏳ লাইভ বাজার, RSI ও কম্পাউন্ডিং বিশ্লেষণ চলছে...';
    msg.textContent = '';
    try {
      const data = await callAutopilotApi({ ai_control_mode: getAiControlMode() }, 45000);
      liveMarketOverride = null;
      const lockNote = data.same_day_locked ? ' (আজকের দিন আগেই সম্পন্ন — তাই দিন বাড়ানো হয়নি)' : '';
      msg.innerHTML = '✅ <b>দিন ' + data.day_completed + ' সম্পন্ন</b> (' + (data.brain_mode === 'GEMINI_AI' ? 'Gemini AI' : 'Quant AI Engine') + ') — <b>' + data.strategy_used + '</b>' + lockNote;
      await refreshAll(false);
    } catch (e) {
      msg.innerHTML = '<span style="color:#fca5a5;">⚠️ এরর: ' + e.message + '</span>';
    } finally {
      btn.disabled = false;
      btn.textContent = '🚀 এখনই AI রিসার্চ ও ট্রেড চালাও';
    }
  }

  // ===== CHATBOX FUNCTIONS =====
  function saveChatHistory() {
    try { localStorage.setItem(getChatStorageKey(), JSON.stringify(chatHistory.slice(-20))); } catch (_) {}
  }

  function clearChatHistory() {
    chatHistory = [{
      role: 'ai',
      text: 'চ্যাট পরিষ্কার করা হয়েছে। লাইভ মার্কেট রিসার্চ, কিনবেন-বেচবেন পরামর্শ বা রিয়েল পোর্টফোলিও সিঙ্ক নিয়ে যেকোনো প্রশ্ন করুন।',
      steps: [],
      suggested_sync: null
    }];
    saveChatHistory();
    renderChatMessages();
  }

  function renderChatMessages() {
    const box = document.getElementById('chatMessages');
    if (!box) return;
    box.innerHTML = chatHistory.map((m, idx) => {
      if (m.role === 'user') {
        return '<div class="chat-msg user">' + escapeHtml(m.text) + '</div>';
      }
      const stepsHtml = (Array.isArray(m.steps) && m.steps.length)
        ? '<ol class="chat-steps">' + m.steps.map(s => '<li>' + escapeHtml(s) + '</li>').join('') + '</ol>'
        : '';
      let syncHtml = '';
      if (m.suggested_sync && m.suggested_sync.asset_id && m.suggested_sync.amount_inr > 0) {
        const s = m.suggested_sync;
        const aName = (ASSETS[s.asset_id] && ASSETS[s.asset_id].name) || s.asset_id;
        const actBn = s.action === 'SELL' ? 'বিক্রি (SELL)' : 'কেনা (BUY)';
        if (m.synced_done) {
          syncHtml = '<div class="chat-sync-card">✅ <b>SafeYield পোর্টফোলিওতে সফলভাবে সিঙ্ক হয়েছে!</b> (' + escapeHtml(s.broker || 'Broker') + ' • ' + actBn + ' • ' + escapeHtml(aName) + ' • ' + fmt(s.amount_inr) + ')</div>';
        } else {
          syncHtml = '<div class="chat-sync-card">' +
            '<div><b>🔄 রিয়েল ট্রেড শনাক্ত হয়েছে:</b> ' + escapeHtml(s.broker || 'Groww/Binance') + ' — <b>' + actBn + ' ' + escapeHtml(aName) + '</b> (' + fmt(s.amount_inr) + ')</div>' +
            '<button type="button" class="chat-sync-btn" onclick="confirmChatSync(' + idx + ')">✅ SafeYield পোর্টফোলিওতে সিঙ্ক করুন (PIN)</button>' +
          '</div>';
        }
      }
      const modeTag = m.brain_mode ? '<div style="font-size:10.5px;color:var(--muted);margin-bottom:3px;">🤖 ' + (m.brain_mode === 'GEMINI_AI' ? 'Gemini AI Advisor' : 'Quant AI Advisor') + '</div>' : '';
      return '<div class="chat-msg ai">' + modeTag + '<div>' + escapeHtml(m.text).replace(/\n/g, '<br>') + '</div>' + stepsHtml + syncHtml + '</div>';
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  function sendQuickChat(text) {
    document.getElementById('chatInput').value = text;
    sendChatMessage();
  }

  async function sendChatMessage() {
    if (isChatSending) return;
    const input = document.getElementById('chatInput');
    const btn = document.getElementById('chatSendBtn');
    const msgText = (input.value || '').trim();
    if (!msgText) return;

    const c = getCfg();
    if (!c.key) {
      openSetup();
      return;
    }

    const compactHistory = chatHistory.filter(x => !x.loading).slice(-6).map(x => ({ role: x.role, text: x.text }));
    const latestSnap = liveMarketOverride || ((logsData[0] && logsData[0].market_snapshot) ? logsData[0].market_snapshot : null);
    const cachedMarket = (latestSnap && Object.keys(ASSETS).every(k => latestSnap[k] && latestSnap[k].price)) ? latestSnap : undefined;
    let cachedNews = undefined;
    if (liveNewsList.length) {
      cachedNews = liveNewsList.slice(0, 8).map(n => n.title).filter(Boolean);
    } else if (logsData[0] && Array.isArray(logsData[0].news_headlines) && logsData[0].news_headlines.length) {
      cachedNews = logsData[0].news_headlines.slice(0, 8);
    }

    input.value = '';
    chatHistory.push({ role: 'user', text: msgText });
    chatHistory.push({ role: 'ai', text: '⏳ লাইভ রেট ও আপনার পোর্টফোলিও বিশ্লেষণ করছি...', steps: [], suggested_sync: null, loading: true });
    renderChatMessages();

    isChatSending = true;
    btn.disabled = true;
    try {
      const data = await callAutopilotApi({
        mode: 'chat_advisor',
        message: msgText,
        history: compactHistory,
        cached_market: cachedMarket,
        cached_news: cachedNews
      }, 60000);

      chatHistory = chatHistory.filter(x => !x.loading);
      chatHistory.push({
        role: 'ai',
        brain_mode: data.brain_mode || 'QUANT_ENGINE',
        text: data.reply_bn || 'বিশ্লেষণ সম্পন্ন হয়েছে।',
        steps: Array.isArray(data.steps) ? data.steps : [],
        suggested_sync: data.suggested_sync || null,
        synced_done: false
      });
      if (data.market) liveMarketOverride = data.market;
      saveChatHistory();
      renderChatMessages();
      renderAll();
    } catch (e) {
      chatHistory = chatHistory.filter(x => !x.loading);
      chatHistory.push({
        role: 'ai',
        text: '⚠️ চ্যাট রিস্পন্স আনতে সমস্যা হয়েছে: ' + e.message,
        steps: [],
        suggested_sync: null
      });
      saveChatHistory();
      renderChatMessages();
    } finally {
      isChatSending = false;
      btn.disabled = false;
    }
  }

  function confirmChatSync(chatIdx) {
    const item = chatHistory[chatIdx];
    if (!item || !item.suggested_sync) return;
    requireAdmin(async () => {
      const s = item.suggested_sync;
      try {
        await callAutopilotApi({
          mode: 'manual_sync',
          broker: s.broker || (ASSETS[s.asset_id]?.broker || 'Groww'),
          action: s.action || 'BUY',
          asset_id: s.asset_id,
          amount_inr: Number(s.amount_inr || 0),
          actual_price: Number(s.price || 0) || undefined,
          note: s.note || 'চ্যাটবক্স থেকে রিয়েল ট্রেড সিঙ্ক'
        }, 20000);
        chatHistory[chatIdx].synced_done = true;
        saveChatHistory();
        renderChatMessages();
        await refreshAll(true);
      } catch (e) {
        alert('সিঙ্ক এরর: ' + e.message);
      }
    });
  }

  // ===== REAL PORTFOLIO SYNC FUNCTIONS =====
  function submitManualTradeSync() {
    const broker = document.getElementById('syncBroker').value;
    const action = document.getElementById('syncAction').value;
    const asset_id = document.getElementById('syncAsset').value;
    const amount_inr = Number(document.getElementById('syncAmount').value || 0);
    const actual_price = Number(document.getElementById('syncPrice').value || 0);
    const actual_qty = Number(document.getElementById('syncQty').value || 0);
    const note = (document.getElementById('syncNote').value || '').trim();
    const msgEl = document.getElementById('syncTradeMsg');

    if (amount_inr <= 0) {
      msgEl.style.color = '#dc2626';
      msgEl.textContent = '⚠️ সঠিক টাকার পরিমাণ (₹) দিন।';
      return;
    }

    requireAdmin(async () => {
      const btn = document.getElementById('syncTradeBtn');
      btn.disabled = true;
      btn.textContent = '⏳ পোর্টফোলিও সিঙ্ক হচ্ছে...';
      msgEl.style.color = '#0f766e';
      msgEl.textContent = 'Supabase-এ আপডেট হচ্ছে...';
      try {
        const data = await callAutopilotApi({
          mode: 'manual_sync',
          broker, action, asset_id, amount_inr,
          actual_price: actual_price > 0 ? actual_price : undefined,
          actual_qty: actual_qty > 0 ? actual_qty : undefined,
          note: note || (broker + ' রিয়েল ট্রেড সিঙ্ক')
        }, 20000);
        msgEl.style.color = '#15803d';
        msgEl.textContent = '✅ সফলভাবে সিঙ্ক হয়েছে! নতুন ক্যাশ: ' + fmt(data.cash) + ' • মোট পোর্টফোলিও: ' + fmt(data.portfolio_value);
        document.getElementById('syncAmount').value = '';
        document.getElementById('syncPrice').value = '';
        document.getElementById('syncQty').value = '';
        document.getElementById('syncNote').value = '';
        await refreshAll(true);
      } catch (e) {
        msgEl.style.color = '#dc2626';
        msgEl.textContent = '⚠️ এরর: ' + e.message;
      } finally {
        btn.disabled = false;
        btn.textContent = '✅ রিয়েল ট্রেড SafeYield-এ সিঙ্ক করুন (PIN)';
      }
    });
  }

  function populateReconcileForm() {
    const cashInput = document.getElementById('reconCash');
    const container = document.getElementById('reconAssetRows');
    if (!cashInput || !container) return;
    cashInput.value = Number(stateData.cash ?? 10000).toFixed(2);
    const hold = stateData.holdings || {};
    container.innerHTML = Object.entries(ASSETS).map(([id, info]) => {
      const h = hold[id] || { investedINR: 0, qty: 0 };
      return '<div class="recon-row">' +
        '<div><b>' + info.name + '</b><br><small style="color:var(--muted);">' + info.broker + '</small></div>' +
        '<input id="recon_inv_' + id + '" type="number" step="0.01" value="' + Number(h.investedINR || 0).toFixed(2) + '" />' +
        '<input id="recon_qty_' + id + '" type="number" step="0.000001" value="' + (h.qty ? Number(h.qty).toFixed(6) : '') + '" placeholder="অটো" />' +
      '</div>';
    }).join('');
  }

  function submitReconcilePortfolio() {
    const cash = Number(document.getElementById('reconCash').value || 0);
    const msgEl = document.getElementById('reconMsg');
    if (cash < 0) {
      msgEl.style.color = '#dc2626';
      msgEl.textContent = '⚠️ ক্যাশ ০-এর কম হতে পারবে না।';
      return;
    }
    const holdingsPayload = {};
    for (const id of Object.keys(ASSETS)) {
      const inv = Number(document.getElementById('recon_inv_' + id)?.value || 0);
      const qtyRaw = document.getElementById('recon_qty_' + id)?.value;
      const qty = qtyRaw ? Number(qtyRaw) : 0;
      if (inv > 0 || qty > 0) {
        holdingsPayload[id] = { investedINR: inv, qty };
      }
    }

    requireAdmin(async () => {
      const btn = document.getElementById('reconSaveBtn');
      btn.disabled = true;
      btn.textContent = '⏳ পোর্টফোলিও মিলানো হচ্ছে...';
      msgEl.style.color = '#0f766e';
      msgEl.textContent = 'ডেটা সেভ হচ্ছে...';
      try {
        const data = await callAutopilotApi({
          mode: 'reconcile_portfolio',
          cash,
          holdings: holdingsPayload
        }, 20000);
        msgEl.style.color = '#15803d';
        msgEl.textContent = '✅ এন্ড-অফ-ডে রিকনসাইল সম্পন্ন! SafeYield এখন আপনার Groww ও Binance-এর সাথে মিলে গেছে। মোট মূল্য: ' + fmt(data.portfolio_value);
        await refreshAll(true);
      } catch (e) {
        msgEl.style.color = '#dc2626';
        msgEl.textContent = '⚠️ এরর: ' + e.message;
      } finally {
        btn.disabled = false;
        btn.textContent = '⚖️ এন্ড-অফ-ডে পোর্টফোলিও মিলিয়ে সেভ করুন (PIN)';
      }
    });
  }

  // ===== PORTFOLIO & TAX ENGINE =====
  function computePortfolioStats() {
    const latest = logsData[0] || null;
    const snap = liveMarketOverride || ((latest && latest.market_snapshot) ? latest.market_snapshot : {});
    if (snap.btc && snap.btc.usdInr > 50) USD_RATE = Number(snap.btc.usdInr);
    const cash = Number(stateData.cash ?? 10000);
    const hold = stateData.holdings || {};
    let invVal = 0, invCost = 0;

    let equityNetPnl = 0;
    let goldNetPnl = 0;
    let cryptoTaxableGain = 0;
    let cryptoSellTurnover = 0;
    let stockTurnover = 0;
    let cryptoTurnover = 0;
    let realizedPnl = 0;

    for (const l of logsData) {
      for (const a of (l.actions_taken || [])) {
        const id = String(a.asset_id || '').toLowerCase();
        const info = ASSETS[id];
        if (!info) continue;
        const amt = Number(a.amount_inr || 0);
        if (a.action === 'BUY' || a.action === 'SELL') {
          if (info.isCrypto) cryptoTurnover += amt;
          else stockTurnover += amt;
        }
        if (a.action === 'SELL') {
          const pnl = Number(a.pnl_inr || 0);
          realizedPnl += pnl;
          if (info.taxCat === 'EQUITY') equityNetPnl += pnl;
          else if (info.taxCat === 'GOLD') goldNetPnl += pnl;
          else if (info.taxCat === 'CRYPTO') {
            cryptoSellTurnover += amt;
            if (pnl > 0) cryptoTaxableGain += pnl;
          }
        }
      }
    }

    for (const [id, h] of Object.entries(hold)) {
      if (!h || !h.qty) continue;
      const info = ASSETS[id] || { taxCat: 'EQUITY', isCrypto: false };
      const p = snap[id] && snap[id].price;
      const cost = Number(h.investedINR || 0);
      const val = p ? h.qty * p : cost;
      const pnl = val - cost;
      invCost += cost;
      invVal += val;

      if (info.isCrypto) {
        cryptoTurnover += val;
        cryptoSellTurnover += val;
        if (pnl > 0) cryptoTaxableGain += pnl;
      } else {
        stockTurnover += val;
        if (info.taxCat === 'EQUITY') equityNetPnl += pnl;
        else if (info.taxCat === 'GOLD') goldNetPnl += pnl;
      }
    }

    const total = cash + invVal;
    const isRealW = activeWalletMode === 'REAL';
    const rawMemInit = (memoryData && typeof memoryData.initial_capital === 'number') ? Number(memoryData.initial_capital) : null;
    const baseInitCap = isRealW
      ? (rawMemInit !== null ? rawMemInit : 0)
      : Number((rawMemInit && rawMemInit > 0) ? rawMemInit : ((userProfile && userProfile.initial_capital) || 10000));
    const cashFlows = (stateData && stateData.profile && Array.isArray(stateData.profile.cash_flows)) ? stateData.profile.cash_flows : [];
    let netFlows = 0;
    for (const cf of cashFlows) {
      const a = Number(cf && cf.amount_inr || 0);
      if (cf.type === 'DEPOSIT') netFlows += a;
      else if (cf.type === 'WITHDRAW') netFlows -= a;
    }
    const initCap = isRealW
      ? Math.max(0, baseInitCap + netFlows)
      : Math.max(100, baseInitCap + netFlows);
    const diff = initCap > 0 ? (total - initCap) : 0;
    const diffPct = initCap > 0 ? (diff / initCap) * 100 : 0;
    const unrealizedPnl = invVal - invCost;
    const xirrPct = (initCap > 0 && total > 0) ? computeXIRR(baseInitCap || initCap, cashFlows, total, logsData) : 0;

    const equityTax = equityNetPnl > 0 ? equityNetPnl * 0.20 : 0;
    const goldTax = goldNetPnl > 0 ? goldNetPnl * (goldTaxSlab / 100) : 0;
    const cryptoTax = cryptoTaxableGain * 0.30;
    const baseTax = equityTax + goldTax + cryptoTax;
    const cess = baseTax * 0.04;
    const cryptoTds = cryptoSellTurnover * 0.01;
    const brokerageStt = (stockTurnover * 0.0015) + (cryptoTurnover * 0.002);

    const totalTaxAndCharges = baseTax + cess + cryptoTds + brokerageStt;
    const netTotalAfterTax = total - totalTaxAndCharges;
    const netProfitAfterTax = initCap > 0 ? (netTotalAfterTax - initCap) : 0;
    const netProfitPct = initCap > 0 ? (netProfitAfterTax / initCap) * 100 : 0;

    const stockCap = Math.max(500, Math.round(total * 0.25));
    const cryptoCap = Math.max(200, Math.round(total * 0.08));
    const cashBuffer = Math.max(250, Math.min(2000, Math.round(total * 0.05)));

    return {
      latest, snap, cash, hold, invVal, invCost, total, initCap, baseInitCap, cashFlows, xirrPct, diff, diffPct,
      unrealizedPnl, realizedPnl, stockCap, cryptoCap, cashBuffer,
      tax: {
        equityNetPnl, equityTax, goldNetPnl, goldTax,
        cryptoTaxableGain, cryptoTax, cryptoTds, cess, brokerageStt,
        totalTaxAndCharges, netTotalAfterTax, netProfitAfterTax, netProfitPct
      }
    };
  }

  function renderAll() {
    const st = computePortfolioStats();
    const day = Number(stateData.practice_day || 1);
    const slabEl = document.getElementById('taxSlabSelect');
    if (slabEl) slabEl.value = String(goldTaxSlab);

    document.getElementById('heroTotal').textContent = fmt(st.total);
    const pnlEl = document.getElementById('heroPnl');
    pnlEl.textContent = (st.diff >= 0 ? '+' : '') + fmt(st.diff) + ' (' + (st.diffPct >= 0 ? '+' : '') + st.diffPct.toFixed(2) + '%)';
    pnlEl.classList.toggle('neg', st.diff < 0);

    document.getElementById('dayLabel').textContent = 'দিন ' + day + ' / ৩০';
    const pct = Math.min(100, Math.round((day / 30) * 100));
    document.getElementById('pctLabel').textContent = pct + '% সম্পন্ন';
    renderMissionSparkline(st, day);

    document.getElementById('heroInvested').textContent = fmt(st.invVal);
    document.getElementById('heroCash').textContent = fmt(st.cash);
    document.getElementById('heroTrades').textContent = (memoryData.total_trades || 0) + ' (' + (memoryData.win_count || 0) + '/' + (memoryData.loss_count || 0) + ')';
    const bMode = st.latest && st.latest.brain_mode;
    document.getElementById('brainBadge').textContent = bMode === 'GEMINI_AI' ? '🧠 Gemini AI সক্রিয়' : (bMode === 'REAL_SYNC' ? '🔄 রিয়েল সিঙ্ক সক্রিয়' : '⚙️ Quant AI Engine সক্রিয়');

    const xirrEl = document.getElementById('heroXirr');
    if (xirrEl) {
      xirrEl.textContent = 'XIRR: ' + (st.xirrPct >= 0 ? '+' : '') + st.xirrPct.toFixed(1) + '%';
    }
    const wXirr = document.getElementById('walletXirrTag');
    if (wXirr) {
      wXirr.textContent = 'XIRR: ' + (st.xirrPct >= 0 ? '+' : '') + st.xirrPct.toFixed(1) + '%';
    }
    const gCur = document.getElementById('goalCurrent');
    if (gCur && !gCur.dataset.userEdited) {
      gCur.value = String(Math.round(st.total));
    }

    updatePortfolioModeUI();
    updateAiControlModeUI();
    updateRiskProfileUI();
    updateBinanceRoUI();
    renderMarketMoodCard(st);
    renderBaselineComparison(st);
    renderLatestDecision(st.latest);
    renderWhyAiSaidNo();
    renderAllocationAndRisk(st);
    renderBrainTab(st.snap);
    renderNewsAndPredictions(st.latest, st.snap);
    renderMonthlyReport(st, day);
    renderWallet(st);
    renderCashFlowHistory(st);
    renderChart();
    calculateGoalSip();
  }

  function renderMonthlyReport(st, day) {
    const hero = document.getElementById('reportHeroCard');
    hero.classList.toggle('loss', st.tax.netProfitAfterTax < 0);
    const isDone = day >= 30;
    document.getElementById('reportStatusPill').textContent = isDone
      ? '🎉 ৩০-দিনের মিশন সম্পন্ন • চূড়ান্ত মাসিক রিপোর্ট'
      : '📊 লাইভ মাসিক রিপোর্ট • দিন ' + day + ' / ৩০ চলছে';

    const dirText = st.tax.netProfitAfterTax >= 0 ? 'নেট লাভ' : 'নেট লোকসান';
    document.getElementById('reportVerdictTitle').textContent =
      'ট্যাক্স বাদে হাতে: ' + fmt(st.tax.netTotalAfterTax) + ' (' + dirText + ')';
    document.getElementById('reportVerdictSub').textContent =
      'গ্রস লাভ/লস: ' + (st.diff >= 0 ? '+' : '') + fmt(st.diff) + ' • ট্যাক্স ও চার্জ বাদে: ' + (st.tax.netProfitAfterTax >= 0 ? '+' : '') + fmt(st.tax.netProfitAfterTax) + ' (' + (st.tax.netProfitPct >= 0 ? '+' : '') + st.tax.netProfitPct.toFixed(2) + '%)';

    document.getElementById('repInitCap').textContent = fmt(st.initCap);
    document.getElementById('repCurrVal').textContent = fmt(st.total);
    document.getElementById('repTotalTax').textContent = '-' + fmt(st.tax.totalTaxAndCharges);
    document.getElementById('repNetVal').textContent = fmt(st.tax.netTotalAfterTax);

    document.getElementById('taxSummaryBox').innerHTML =
      '<div style="display:flex;justify-content:space-between;font-size:13.5px;"><span>গ্রস লাভ/লোকসান (Before Tax):</span><b>' + (st.diff >= 0 ? '+' : '') + fmt(st.diff) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:13.5px;margin-top:4px;color:#b45309;"><span>মোট আনুমানিক ট্যাক্স, TDS ও ব্রোকারেজ:</span><b>-' + fmt(st.tax.totalTaxAndCharges) + '</b></div>' +
      '<div class="tax-net-row">' +
        '<span style="font-weight:700;font-size:14.5px;color:#0f172a;">✅ আসল নেট লাভ (ট্যাক্স বাদে):</span>' +
        '<strong style="font-size:17px;color:' + (st.tax.netProfitAfterTax >= 0 ? '#15803d' : '#b91c1c') + ';">' + (st.tax.netProfitAfterTax >= 0 ? '+' : '') + fmt(st.tax.netProfitAfterTax) + ' (' + (st.tax.netProfitPct >= 0 ? '+' : '') + st.tax.netProfitPct.toFixed(2) + '%)</strong>' +
      '</div>';

    document.getElementById('taxBreakdownBody').innerHTML =
      '<tr><td><b>Equity STCG Tax</b><br><small style="color:var(--muted);">ইক্যুইটি ও স্টক লাভ: ' + fmt(st.tax.equityNetPnl) + '</small></td><td>২০% (Sec 111A)</td><td>' + fmt(st.tax.equityTax) + '</td></tr>' +
      '<tr><td><b>Gold / Silver ETF Tax</b><br><small style="color:var(--muted);">Gold / Silver ETF লাভ: ' + fmt(st.tax.goldNetPnl) + '</small></td><td>স্ল্যাব ' + goldTaxSlab + '%</td><td>' + fmt(st.tax.goldTax) + '</td></tr>' +
      '<tr><td><b>Crypto VDA Tax</b><br><small style="color:var(--muted);">করযোগ্য লাভ: ' + fmt(st.tax.cryptoTaxableGain) + '</small></td><td>ফ্ল্যাট ৩০% (No Set-Off)</td><td>' + fmt(st.tax.cryptoTax) + '</td></tr>' +
      '<tr><td><b>Crypto 1% TDS</b></td><td>বিক্রির ওপর ১%</td><td>' + fmt(st.tax.cryptoTds) + '</td></tr>' +
      '<tr><td><b>Health &amp; Edu Cess</b></td><td>ট্যাক্সের ওপর ৪%</td><td>' + fmt(st.tax.cess) + '</td></tr>' +
      '<tr><td><b>STT ও ব্রোকারেজ চার্জ</b></td><td>~০.১৫% স্টক / ০.২% ক্রিপ্টো</td><td>' + fmt(st.tax.brokerageStt) + '</td></tr>' +
      '<tr style="background:#fef3c7;"><td><b>মোট আনুমানিক কাটা যাবে</b></td><td>—</td><td><b>' + fmt(st.tax.totalTaxAndCharges) + '</b></td></tr>';

    const reinvestedPower = Math.max(0, st.total - st.initCap);
    document.getElementById('compoundingSummaryGrid').innerHTML =
      '<div class="weight-item">' +
        '<strong>💰 লাভ পুনঃবিনিয়োগ (Compounding)</strong>' +
        '<p style="font-size:12.5px;color:var(--muted);margin-top:4px;">মূলধন <b>' + fmt(st.initCap) + '</b> থেকে বেড়ে <b>' + fmt(st.total) + '</b> হয়েছে। বাড়তি <b>' + fmt(reinvestedPower) + '</b> এখন নিজের মূলধন হিসেবেই পরবর্তী ট্রেডে যুক্ত হচ্ছে।</p>' +
      '</div>' +
      '<div class="weight-item">' +
        '<strong>📈 অটো-লিমিট বৃদ্ধি (Dynamic Cap)</strong>' +
        '<p style="font-size:12.5px;color:var(--muted);margin-top:4px;">বর্তমান পোর্টফোলিও অনুযায়ী প্রতি স্টক/ETF-এর সীমা <b>' + fmt(st.stockCap) + '</b> (২৫%) এবং প্রতি ক্রিপ্টো সীমা <b>' + fmt(st.cryptoCap) + '</b> (৮%)।</p>' +
      '</div>';

    const tbody = document.getElementById('reportAssetBody');
    const rows = [];
    for (const [id, info] of Object.entries(ASSETS)) {
      const h = st.hold[id];
      if (!h || !h.qty) continue;
      const p = st.snap[id] && st.snap[id].price;
      const curVal = p ? h.qty * p : h.investedINR;
      const pnl = curVal - h.investedINR;
      const pnlPct = h.investedINR ? (pnl / h.investedINR) * 100 : 0;
      rows.push('<tr>' +
        '<td data-label="অ্যাসেট" class="rep-asset-name"><b>' + escapeHtml(info.name) + '</b></td>' +
        '<td data-label="ইনভেস্ট">' + fmt(h.investedINR) + '</td>' +
        '<td data-label="বর্তমান মূল্য"><b>' + fmt(curVal) + '</b></td>' +
        '<td data-label="লাভ / লস" style="color:' + (pnl >= 0 ? '#15803d' : '#b91c1c') + ';font-weight:700;">' + (pnl >= 0 ? '+' : '') + fmt(pnl) + ' (' + (pnlPct >= 0 ? '+' : '') + pnlPct.toFixed(1) + '%)</td>' +
      '</tr>');
    }
    rows.push('<tr class="rep-cash-row"><td data-label="অ্যাসেট" class="rep-asset-name"><b>💵 হাতে নগদ (Cash)</b></td><td data-label="ইনভেস্ট">—</td><td data-label="বর্তমান মূল্য"><b>' + fmt(st.cash) + '</b></td><td data-label="লাভ / লস">সুরক্ষিত</td></tr>');
    tbody.innerHTML = rows.join('');

    const counts = { 'Buy on Dip': 0, 'Smart SIP': 0, 'Gold Hedge': 0, 'Profit Lock': 0, 'Real Sync': 0 };
    for (const l of logsData) {
      const s = String(l.strategy_used || '');
      for (const k of Object.keys(counts)) {
        if (s.includes(k)) counts[k]++;
      }
    }
    const stratHtml = Object.entries(counts).map(([k, v]) =>
      '<div class="weight-item" style="display:flex;justify-content:space-between;align-items:center;"><span><b>' + k + '</b></span><span class="tag tag-neut">' + v + ' বার</span></div>'
    ).join('');
    document.getElementById('reportStrategyBox').innerHTML = '<div class="grid-2">' + stratHtml + '</div>';
  }

  function copyMonthlyReport() {
    const st = computePortfolioStats();
    const day = Number(stateData.practice_day || 1);
    const text = `SafeYield AI মাসিক রিপোর্ট (দিন ${day}/30)
শুরুর মূলধন: ₹${st.initCap}
মোট গ্রস মূল্য: ₹${st.total.toFixed(2)} (${st.diff >= 0 ? '+' : ''}₹${st.diff.toFixed(2)})
আনুমানিক সরকারি ট্যাক্স ও চার্জ: -₹${st.tax.totalTaxAndCharges.toFixed(2)}
ট্যাক্স বাদে আসল নেট মূল্য: ₹${st.tax.netTotalAfterTax.toFixed(2)}
আসল নেট লাভ/লস: ${st.tax.netProfitAfterTax >= 0 ? '+' : ''}₹${st.tax.netProfitAfterTax.toFixed(2)} (${st.tax.netProfitPct >= 0 ? '+' : ''}${st.tax.netProfitPct.toFixed(2)}%)
মোট ট্রেড: ${memoryData.total_trades || 0} (লাভ: ${memoryData.win_count || 0}, লস: ${memoryData.loss_count || 0})`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => alert('ট্যাক্সসহ মাসিক রিপোর্ট কপি হয়ে গেছে!'));
    } else {
      alert(text);
    }
  }

  function renderLatestDecision(latest) {
    const box = document.getElementById('latestDecisionBox');
    if (!latest) {
      box.innerHTML = '<p style="color:var(--muted);font-size:13px;">এখনও কোনো ট্রেড ডেটা লোড হয়নি। উপরে <b>⚙️ সেটআপ</b>-এ Supabase Key দিয়ে <b>আপডেট</b> চাপুন।</p>';
      return;
    }
    const actionsHtml = (latest.actions_taken || []).map(a => {
      const cls = a.action === 'BUY' ? 'tag-buy' : (a.action === 'SELL' ? 'tag-sell' : 'tag-hold');
      const extras = [];
      if (a.confidence) extras.push('🎯 কনফিডেন্স: ' + a.confidence + '%');
      if (a.target_pct) extras.push('📈 টার্গেট: +' + a.target_pct + '%');
      if (a.stop_loss_pct) extras.push('🛡️ স্টপ-লস: -' + Math.abs(a.stop_loss_pct) + '%');
      if (a.votes) extras.push('🏛️ ' + escapeHtml(a.votes));
      const extraRow = extras.length ? '<div style="font-size:11.5px;color:var(--primary);margin-top:3px;font-weight:600;">' + extras.join(' • ') + '</div>' : '';
      return '<div class="action-row">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<span><span class="tag ' + cls + '">' + escapeHtml(a.action) + '</span> <b>' + escapeHtml(a.asset_name || a.asset_id) + '</b></span>' +
          '<b>' + (a.amount_inr ? fmt(a.amount_inr) : 'হোল্ড/সিঙ্ক') + '</b>' +
        '</div>' +
        extraRow +
        '<div style="color:var(--muted);font-size:12.5px;margin-top:4px;">📌 <b>কারণ:</b> ' + escapeHtml(a.reason_bn || '') + '</div>' +
      '</div>';
    }).join('');

    box.innerHTML = '<div class="log-box" style="margin-bottom:0;">' +
      '<div class="log-head">' +
        '<b>দিন ' + latest.day_number + ' • স্ট্র্যাটেজি: <span style="color:var(--primary);">' + escapeHtml(latest.strategy_used || 'Multi-Strategy') + '</span></b>' +
        '<span style="font-size:12px;color:var(--muted);">' + new Date(latest.created_at).toLocaleString('bn-BD') + '</span>' +
      '</div>' +
      '<p style="font-size:13.5px;margin-bottom:6px;">' + escapeHtml(latest.summary_bn || '') + '</p>' +
      actionsHtml +
      (latest.lesson_bn ? '<div class="lesson-box">💡 <b>AI-এর শিক্ষা:</b> ' + escapeHtml(latest.lesson_bn) + '</div>' : '') +
    '</div>';
  }

  function renderBrainTab(snap) {
    const w = memoryData.strategy_weights || { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 };
    const wMap = [
      { k: 'dip_buying', label: '📉 Buy on Dip (ডিসকাউন্টে কেনা)' },
      { k: 'smart_sip', label: '📅 Smart SIP (ধাপে ধাপে বিনিয়োগ)' },
      { k: 'gold_hedge', label: '🥇 Gold Hedge (সুরক্ষা ব্যালেন্স)' },
      { k: 'profit_lock', label: '🔒 Profit Lock (মুনাফা সুরক্ষা)' }
    ];
    document.getElementById('weightsGrid').innerHTML = wMap.map(item => {
      const val = Number(w[item.k] || 1);
      const pct = Math.min(100, Math.round((val / 1.8) * 100));
      return '<div class="weight-item">' +
        '<div class="weight-top"><span>' + item.label + '</span><span>' + val.toFixed(2) + 'x গুরুত্ব</span></div>' +
        '<div class="w-bar"><div class="w-fill" style="width:' + pct + '%"></div></div>' +
      '</div>';
    }).join('');

    const tbody = document.getElementById('indicatorBody');
    const keys = Object.keys(ASSETS);
    if (!Object.keys(snap).length) {
      tbody.innerHTML = '<tr><td colspan="8" style="color:var(--muted);">ডেটা সিঙ্ক হলে লাইভ RSI, MACD ও AI স্কোর দেখা যাবে।</td></tr>';
    } else {
      tbody.innerHTML = keys.map(id => {
        const m = snap[id] || {};
        const rsi = Number(m.rsi14 || 50);
        const dip = Number(m.dipFromHighPct || 0);
        const macdHist = (typeof m.macdHist === 'number') ? m.macdHist : 0;
        const aiScore = (typeof m.aiScore === 'number') ? m.aiScore : Math.max(20, Math.min(92, Math.round(50 + (50 - rsi) * 0.6 + dip * 2.2)));
        let sig = '<span class="tag tag-neut">নিরপেক্ষ (Hold)</span>';
        if (m.fallingKnife) sig = '<span class="tag tag-knife">⚠️ Falling Knife</span>';
        else if (aiScore >= 74 || (dip >= 4 && rsi < 42)) sig = '<span class="tag tag-strong-buy">🔥 Strong Buy</span>';
        else if (dip >= 2.5 || rsi < 48 || aiScore >= 62) sig = '<span class="tag tag-buy">কেনার সুযোগ (Buy)</span>';
        else if (rsi > 68 || aiScore <= 32) sig = '<span class="tag tag-sell">অতিরিক্ত দাম (Profit Lock)</span>';
        const scoreCls = aiScore >= 65 ? 'tag-score-hi' : (aiScore >= 42 ? 'tag-score-md' : 'tag-score-lo');
        const macdTxt = macdHist > 0 ? '<span style="color:#15803d;font-weight:700;">▲ Bull</span>' : (macdHist < 0 ? '<span style="color:#b91c1c;font-weight:700;">▼ Bear</span>' : '<span style="color:var(--muted);">● Flat</span>');
        const volTxt = (typeof m.volRatio === 'number') ? (' • Vol ' + m.volRatio.toFixed(1) + 'x') : '';
        const p52Txt = (typeof m.pos52w === 'number') ? (' • 52W ' + Math.round(m.pos52w * 100) + '%') : '';
        const bbNote = '<br><small style="color:var(--muted);">' + escapeHtml(m.trend || '—') + volTxt + p52Txt + '</small>';
        const chg = Number(m.changePct || 0);
        const customCtrl = ASSETS[id].isCustom
          ? '<span class="tag tag-custom">কাস্টম</span><button type="button" class="asset-del-btn" title="মুছে ফেলুন" onclick="handleRemoveCustomAsset(\'' + escapeHtml(id) + '\')">✕</button>'
          : '';
        return '<tr>' +
          '<td data-label="অ্যাসেট" class="ind-asset-cell"><div><b>' + escapeHtml(ASSETS[id].name) + '</b>' + customCtrl + '<br><small style="color:var(--muted);">' + escapeHtml(ASSETS[id].type) + (m.source ? ' • ' + escapeHtml(m.source) : '') + '</small></div></td>' +
          '<td data-label="বর্তমান দাম"><b>' + (m.price ? fmt(m.price) : '—') + '</b>' + (m.usdtPrice ? '<br><small style="color:var(--muted);">$' + Number(m.usdtPrice).toLocaleString('en-US', {maximumFractionDigits: 2}) + ' USDT</small>' : '') + '</td>' +
          '<td data-label="১-দিন %" style="color:' + (chg >= 0 ? '#15803d' : '#b91c1c') + ';font-weight:700;">' + (chg >= 0 ? '+' : '') + chg + '%</td>' +
          '<td data-label="RSI (14)"><b>' + rsi + '</b></td>' +
          '<td data-label="MACD ও ট্রেন্ড" class="ind-macd-cell">' + macdTxt + bbNote + '</td>' +
          '<td data-label="AI স্কোর"><span class="tag ' + scoreCls + '">' + aiScore + '/100</span></td>' +
          '<td data-label="হাই থেকে নিচে">' + dip + '% নিচে</td>' +
          '<td data-label="AI সিগন্যাল">' + sig + '</td>' +
        '</tr>';
      }).join('');
    }

    const allBox = document.getElementById('allLogsBox');
    if (!logsData.length) {
      allBox.innerHTML = '<p style="color:var(--muted);font-size:13px;">এখনও কোনো লগ লোড হয়নি।</p>';
    } else {
      allBox.innerHTML = logsData.slice(0, 15).map(l => {
        const dtStr = l.created_at ? new Date(l.created_at).toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
        const acts = (l.actions_taken || []).map(a => {
          const amtTxt = a.amount_inr ? ' (' + fmt(a.amount_inr) + (a.price ? ' @ ' + fmt(a.price) : '') + ')' : '';
          const pnlTxt = (a.action === 'SELL' && typeof a.pnl_inr === 'number') ? ' • লাভ/লস: ' + (a.pnl_inr >= 0 ? '+' : '') + fmt(a.pnl_inr) : '';
          return '<div style="font-size:12.5px;margin-top:4px;">• <b>' + escapeHtml(a.action) + ' ' + escapeHtml(a.asset_name || a.asset_id) + amtTxt + pnlTxt + ':</b> ' + escapeHtml(a.reason_bn || '') + '</div>';
        }).join('');
        return '<div class="log-box">' +
          '<div class="log-head"><span><b>দিন ' + l.day_number + ' — ' + escapeHtml(l.strategy_used || '') + '</b> <small style="color:var(--muted);">(' + dtStr + ')</small></span><span class="tag tag-neut">মোট মূল্য: ' + fmt(l.portfolio_value) + '</span></div>' +
          '<p style="font-size:13px;">' + escapeHtml(l.summary_bn || '') + '</p>' + acts +
        '</div>';
      }).join('');
    }
  }

  function renderNewsAndPredictions(latest, snap) {
    const niftyChg = Number((snap.nifty && snap.nifty.changePct) || 0);
    const niftyRsi = Number((snap.nifty && snap.nifty.rsi14) || 50);
    const goldChg = Number((snap.gold && snap.gold.changePct) || 0);
    const btcChg = Number((snap.btc && snap.btc.changePct) || 0);

    const sTag = document.getElementById('sentimentTag');
    if (niftyChg > 0.4 && niftyRsi < 65) {
      sTag.className = 'tag tag-bull'; sTag.textContent = 'Bullish (ইতিবাচক বাজার)';
    } else if (niftyChg < -0.5) {
      sTag.className = 'tag tag-bear'; sTag.textContent = 'Cautious / Bearish (সতর্ক অবস্থান)';
    } else {
      sTag.className = 'tag tag-neut'; sTag.textContent = 'Consolidation (স্থিতিশীল)';
    }

    document.getElementById('predictionContainer').innerHTML =
      '<div class="pred-box">' +
        '<div style="font-weight:700;font-size:14.5px;margin-bottom:6px;">🎯 AI স্বল্পমেয়াদী পূর্বাভাস ও কৌশলগত দিকনির্দেশনা</div>' +
        '<ul style="padding-left:18px;font-size:13.5px;display:flex;flex-direction:column;gap:6px;">' +
          '<li><b>ভারতীয় ইক্যুইটি (Nifty 50):</b> বর্তমান RSI <b>' + niftyRsi + '</b>। বড় পতনে <b>Buy on Dip</b> কার্যকর থাকবে।</li>' +
          '<li><b>সোনা (Gold ETF):</b> অস্থির বাজারে সেরা সুরক্ষা কবচ (পরিবর্তন: ' + (goldChg >= 0 ? '+' : '') + goldChg + '%)।</li>' +
          '<li><b>ক্রিপ্টো মার্কেট (BTC &amp; ETH):</b> উচ্চ অস্থিরতা (BTC: ' + (btcChg >= 0 ? '+' : '') + btcChg + '%)—মোট মূলধনের ৮% সীমা ও <b>-৭% Stop-Loss</b> চালু।</li>' +
        '</ul>' +
      '</div>';

    renderNewsList();
  }

  function classifyFallbackTitle(title) {
    const low = String(title).toLowerCase();
    let cat = 'MARKET';
    if (low.includes('rbi') || low.includes('inflation') || low.includes('gdp') || low.includes('rupee') || low.includes('repo') || low.includes('economy')) cat = 'MACRO';
    else if (low.includes('gold') || low.includes('fed') || low.includes('oil') || low.includes('crude') || low.includes('tariff') || low.includes('war') || low.includes('us ')) cat = 'GLOBAL';
    else if (low.includes('bitcoin') || low.includes('btc') || low.includes('eth') || low.includes('crypto')) cat = 'CRYPTO';
    const isBear = /fall|drop|crash|slump|war|loss|selloff|plunge|weak|tariff|hike|fear|crisis/.test(low);
    const isBull = /rally|gain|surge|jump|rise|high|record|cut|inflow|boost|strong|profit/.test(low);
    const isHigh = /rbi|fed|nifty|sensex|crash|rally|oil|crude|inflation|repo|fii|tariff|war|gold|bitcoin/.test(low);
    return {
      title, link: 'https://news.google.com/search?q=' + encodeURIComponent(title) + '&hl=en-IN&gl=IN',
      source: 'Market Feed', pubDate: '', category: cat,
      sentiment: isBear ? 'BEARISH' : (isBull ? 'BULLISH' : 'NEUTRAL'),
      impact: isHigh ? 'HIGH' : 'MEDIUM'
    };
  }

  function renderNewsList() {
    const box = document.getElementById('newsFeedBox');
    if (!box) return;
    const latest = logsData[0] || null;
    let items = [];
    if (liveNewsList.length) items = liveNewsList;
    else if (latest && Array.isArray(latest.news_headlines) && latest.news_headlines.length) items = latest.news_headlines.map(t => typeof t === 'string' ? classifyFallbackTitle(t) : t);
    else items = ['Indian equity benchmarks eye FII inflows and crude oil movement', 'RBI policy outlook and inflation trend remain key triggers', 'Gold ETFs remain preferred portfolio hedge amid global cues'].map(classifyFallbackTitle);

    const filtered = items.filter(it => activeNewsFilter === 'ALL' ? true : (activeNewsFilter === 'HIGH' ? it.impact === 'HIGH' : it.category === activeNewsFilter));
    if (!filtered.length) {
      box.innerHTML = '<p style="color:var(--muted);font-size:13px;">এই ক্যাটাগরিতে এখন কোনো খবর নেই। উপরে <b>সব খবর</b> বা <b>🔄 লাইভ নিউজ আনো</b> চাপুন।</p>';
      return;
    }
    const catLabel = { MARKET: '📈 শেয়ার বাজার', MACRO: '🏛️ RBI ও অর্থনীতি', GLOBAL: '🌍 গ্লোবাল ও গোল্ড', CRYPTO: '₿ ক্রিপ্টো' };
    box.innerHTML = filtered.map(it => {
      const sentBadge = it.sentiment === 'BEARISH' ? '<span class="tag tag-bear">▼ চাপ / সতর্কতা</span>' : (it.sentiment === 'BULLISH' ? '<span class="tag tag-bull">▲ ইতিবাচক</span>' : '<span class="tag tag-neut">● নিরপেক্ষ</span>');
      const impBadge = it.impact === 'HIGH' ? '<span class="tag tag-high">🔥 হাই ইমপ্যাক্ট</span>' : '';
      const catBadge = '<span class="tag tag-cat">' + (catLabel[it.category] || '📊 ফিন্যান্স') + '</span>';
      const impactNote = it.sentiment === 'BEARISH' ? 'মার্কেট প্রভাব: অস্থিরতা বাড়তে পারে—ডিসকাউন্ট ও Gold Hedge জরুরি।' : (it.sentiment === 'BULLISH' ? 'মার্কেট প্রভাব: ইতিবাচক মোমেন্টাম—আগের পজিশনে লাভ বাড়ার সম্ভাবনা।' : 'মার্কেট প্রভাব: স্বাভাবিক গতি—Smart SIP ও RSI দেখে ট্রেড চলবে।');
      const timeStr = it.pubDate ? new Date(it.pubDate).toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      return '<div class="news-card ' + (it.impact === 'HIGH' ? 'high-impact' : '') + '">' +
        '<div class="news-badges">' + catBadge + impBadge + sentBadge + '</div>' +
        '<h4><a href="' + escapeHtml(it.link || '#') + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(it.title) + ' ↗</a></h4>' +
        '<div class="news-meta"><span>📰 ' + escapeHtml(it.source || 'Finance News') + '</span><span>' + timeStr + '</span></div>' +
        '<div class="news-impact-box">' + impactNote + '</div>' +
      '</div>';
    }).join('');
  }

  function renderWallet(st) {
    document.getElementById('walletCapSub').textContent = 'কম্পাউন্ডিং সীমা: প্রতি স্টক/ETF সর্বোচ্চ ' + fmt(st.stockCap) + ' (২৫%) • প্রতি ক্রিপ্টো সর্বোচ্চ ' + fmt(st.cryptoCap) + ' (৮%) • ন্যূনতম ক্যাশ ' + fmt(st.cashBuffer);
    const entries = Object.entries(st.hold).filter(([, h]) => h && h.qty > 0);
    let html = '<div class="weight-item" style="margin-bottom:10px;background:#ecfdf5;">' +
      '<div style="display:flex;justify-content:space-between;"><b>💵 হাতে নগদ (Cash Buffer)</b><b>' + fmt(st.cash) + '</b></div>' +
      '<small style="color:var(--muted);">Groww + Binance মিলিয়ে হাতে থাকা মোট নগদ টাকা</small>' +
    '</div>';

    if (!entries.length) {
      html += '<p style="color:var(--muted);font-size:13px;">বর্তমানে কোনো অ্যাসেট কেনা নেই।</p>';
    } else {
      html += entries.map(([id, h]) => {
        const info = ASSETS[id] || { name: id, isCrypto: false, broker: 'Broker' };
        const cap = info.isCrypto ? st.cryptoCap : st.stockCap;
        const curPrice = st.snap[id] && st.snap[id].price;
        const curVal = curPrice ? h.qty * curPrice : h.investedINR;
        const pnl = curVal - h.investedINR;
        const pnlPct = h.investedINR ? (pnl / h.investedINR) * 100 : 0;
        return '<div class="weight-item" style="margin-bottom:8px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<span><b>' + info.name + '</b> <span class="tag tag-cat" style="font-size:10px;">' + info.broker + '</span></span>' +
            '<b style="color:' + (pnl >= 0 ? '#15803d' : '#b91c1c') + ';">' + fmt(curVal) + ' (' + (pnl >= 0 ? '+' : '') + pnlPct.toFixed(2) + '%)</b>' +
          '</div>' +
          '<div style="font-size:12.5px;color:var(--muted);margin-top:4px;">বিনিয়োগ: ' + fmt(h.investedINR) + ' / সীমা ' + fmt(cap) + ' • পরিমাণ: ' + Number(h.qty).toFixed(4) + ' ইউনিট' + (h.partialBooked ? ' <span class="tag tag-trail" style="font-size:10px;">📈 50% Booked • Trailing Stop Active</span>' : (h.peakPrice ? ' • Peak: ' + fmt(h.peakPrice) : '')) + '</div>' +
        '</div>';
      }).join('');
    }
    document.getElementById('walletList').innerHTML = html;
    renderTradePassbook();
  }

  function buildTradeHistoryList() {
    const rows = [];
    for (const l of logsData) {
      const ts = l.created_at || '';
      const dayNum = l.day_number || 1;
      const isReal = l.brain_mode === 'REAL_SYNC';
      const sourceLabel = isReal ? 'রিয়েল সিঙ্ক' : (l.brain_mode === 'GEMINI_AI' ? 'Gemini AI' : 'Quant AI');
      for (const a of (l.actions_taken || [])) {
        const act = String(a.action || '').toUpperCase();
        if (act !== 'BUY' && act !== 'SELL') continue;
        const id = String(a.asset_id || '').toLowerCase();
        const info = ASSETS[id] || { name: a.asset_name || id, broker: 'Broker' };
        const amt = Number(a.amount_inr || 0);
        const price = Number(a.price || 0);
        const qty = (amt > 0 && price > 0) ? (amt / price) : 0;
        const pnl = (act === 'SELL' && typeof a.pnl_inr === 'number') ? Number(a.pnl_inr) : null;
        rows.push({
          created_at: ts,
          day_number: dayNum,
          action: act,
          asset_id: id,
          asset_name: a.asset_name || info.name,
          broker: info.broker,
          source: sourceLabel,
          isReal,
          amount_inr: amt,
          price,
          qty,
          pnl_inr: pnl,
          reason_bn: a.reason_bn || ''
        });
      }
    }
    return rows;
  }

  function setPassbookFilter(type, btn) {
    activePassbookType = type;
    ['pbAllBtn', 'pbBuyBtn', 'pbSellBtn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('active');
    });
    if (btn) btn.classList.add('active');
    renderTradePassbook();
  }

  function setPassbookAssetFilter(assetId) {
    activePassbookAsset = assetId || 'ALL';
    renderTradePassbook();
  }

  function renderTradePassbook() {
    const body = document.getElementById('tradePassbookBody');
    const sumBox = document.getElementById('passbookSummary');
    if (!body || !sumBox) return;

    const allTrades = buildTradeHistoryList();
    let buySum = 0, buyCnt = 0, sellSum = 0, sellCnt = 0, realizedSum = 0;
    for (const t of allTrades) {
      if (t.action === 'BUY') { buySum += t.amount_inr; buyCnt++; }
      else if (t.action === 'SELL') {
        sellSum += t.amount_inr; sellCnt++;
        if (t.pnl_inr !== null) realizedSum += t.pnl_inr;
      }
    }

    sumBox.innerHTML =
      '<div class="pb-stat" style="background:#f0fdf4;border-color:#bbf7d0;"><small>মোট কেনা (BUY)</small><strong style="color:#166534;">' + fmt(buySum) + ' (' + toBnNum(buyCnt) + 'টি)</strong></div>' +
      '<div class="pb-stat" style="background:#fef2f2;border-color:#fecaca;"><small>মোট বিক্রি (SELL)</small><strong style="color:#991b1b;">' + fmt(sellSum) + ' (' + toBnNum(sellCnt) + 'টি)</strong></div>' +
      '<div class="pb-stat" style="background:#eff6ff;border-color:#bfdbfe;"><small>বুক করা লাভ/লস</small><strong style="color:' + (realizedSum >= 0 ? '#15803d' : '#b91c1c') + ';">' + (realizedSum >= 0 ? '+' : '') + fmt(realizedSum) + '</strong></div>';

    const filtered = allTrades.filter(t => {
      if (activePassbookType !== 'ALL' && t.action !== activePassbookType) return false;
      if (activePassbookAsset !== 'ALL' && t.asset_id !== activePassbookAsset) return false;
      return true;
    });

    if (!filtered.length) {
      body.innerHTML = '<tr><td colspan="6" style="color:var(--muted);text-align:center;padding:16px;">এই ফিল্টারে কোনো BUY বা SELL ট্রেড পাওয়া যায়নি।</td></tr>';
      return;
    }

    body.innerHTML = filtered.map(t => {
      const d = t.created_at ? new Date(t.created_at) : null;
      const datePart = d ? d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: '2-digit' }) : '—';
      const timePart = d ? d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }) : '';
      const actTag = t.action === 'BUY'
        ? '<span class="tag tag-buy">কেনা (BUY)</span>'
        : '<span class="tag tag-sell">বিক্রি (SELL)</span>';
      const srcTag = '<div style="margin-top:3px;"><span class="tag ' + (t.isReal ? 'tag-neut' : 'tag-cat') + '" style="font-size:10px;">' + escapeHtml(t.source) + '</span></div>';
      const qtyStr = t.qty > 0 ? (t.qty < 0.01 ? t.qty.toFixed(6) : t.qty.toFixed(4)) + ' ইউনিট' : '—';
      const priceStr = t.price > 0 ? fmt(t.price) : '—';
      let pnlCell = '<span style="color:var(--muted);">—</span>';
      if (t.action === 'SELL' && t.pnl_inr !== null) {
        const col = t.pnl_inr >= 0 ? '#15803d' : '#b91c1c';
        pnlCell = '<b style="color:' + col + ';">' + (t.pnl_inr >= 0 ? '+' : '') + fmt(t.pnl_inr) + '</b>';
      }
      return '<tr>' +
        '<td data-label="তারিখ ও সময়" class="pb-time"><b>' + datePart + '</b><br>' + timePart + '<br><span style="color:#0f766e;">দিন ' + toBnNum(t.day_number) + '</span></td>' +
        '<td data-label="ধরন">' + actTag + srcTag + '</td>' +
        '<td data-label="অ্যাসেট" class="pb-asset-cell"><b>' + escapeHtml(t.asset_name) + '</b> <span class="tag tag-cat" style="font-size:10px;">' + escapeHtml(t.broker) + '</span><div class="pb-reason">' + escapeHtml(t.reason_bn) + '</div></td>' +
        '<td data-label="রেট ও পরিমাণ"><b>' + priceStr + '</b><br><small style="color:var(--muted);">' + qtyStr + '</small></td>' +
        '<td data-label="মোট টাকা"><b>' + fmt(t.amount_inr) + '</b></td>' +
        '<td data-label="লাভ / লস" class="pb-pnl-cell">' + pnlCell + '</td>' +
      '</tr>';
    }).join('');
  }

  function exportTradePassbookCSV() {
    const trades = buildTradeHistoryList();
    if (!trades.length) { alert('এখনও কোনো ট্রেড হিস্ট্রি নেই।'); return; }
    const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const header = ['Date_Time_IST', 'Day', 'Type', 'Source', 'Broker', 'Asset', 'Unit_Price_INR', 'Quantity', 'Total_Amount_INR', 'Realized_PnL_INR', 'Reason'];
    const lines = [header.join(',')];
    for (const t of trades) {
      const dt = t.created_at ? new Date(t.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '';
      lines.push([
        esc(dt), t.day_number, t.action, esc(t.source), esc(t.broker), esc(t.asset_name),
        t.price || '', t.qty ? t.qty.toFixed(6) : '', t.amount_inr,
        t.pnl_inr !== null ? t.pnl_inr : '', esc(t.reason_bn)
      ].join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'safeyield-trade-passbook.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }


  function setChartMode(mode) {
    chartDisplayMode = mode;
    const bVal = document.getElementById('benchBtnVal');
    const bPct = document.getElementById('benchBtnPct');
    if (bVal) bVal.classList.toggle('active', mode === 'value');
    if (bPct) bPct.classList.toggle('active', mode === 'benchmark');
    if (mode === 'benchmark' && !benchmarkNiftySeries) {
      loadBenchmarkSeries();
    }
    renderChart();
  }

  async function loadBenchmarkSeries() {
    try {
      const res = await callAutopilotApi({ mode: 'get_benchmark' }, 14000);
      if (Array.isArray(res.nifty_series) && res.nifty_series.length >= 2) {
        benchmarkNiftySeries = res.nifty_series;
        renderChart();
      }
    } catch (_) {}
  }

  function renderChart() {
    if (typeof Chart === 'undefined') return;
    const ctx = document.getElementById('growthChart');
    if (!ctx) return;
    const rev = [...logsData].reverse();
    const baseCap = Number(memoryData.initial_capital || (userProfile && userProfile.initial_capital) || 10000);
    const labels = ['শুরু (দিন ০)', ...rev.map(l => 'দিন ' + l.day_number)];
    const values = [baseCap, ...rev.map(l => Number(l.portfolio_value || baseCap))];
    const tickColor = isDarkMode ? '#94a3b8' : '#64748b';
    const gridColor = isDarkMode ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.07)';
    const subEl = document.getElementById('growthChartSub');

    if (chartInstance) chartInstance.destroy();

    if (chartDisplayMode === 'benchmark') {
      if (subEl) subEl.textContent = 'আপনার পোর্টফোলিও রিটার্ন (%) বনাম Nifty 50 সূচক বনাম ৭% ব্যাংক FD';
      const portPct = values.map(v => Math.round(((v - baseCap) / baseCap) * 10000) / 100);
      const fdPct = labels.map((_, idx) => Math.round((idx * (7 / 365)) * 100) / 100);
      let niftyPct = labels.map((_, idx) => {
        if (idx === 0) return 0;
        if (Array.isArray(benchmarkNiftySeries) && benchmarkNiftySeries.length >= 2) {
          const tail = benchmarkNiftySeries.slice(-labels.length);
          const p0 = tail[0] || 1;
          const pt = tail[Math.min(idx, tail.length - 1)] || p0;
          return Math.round(((pt - p0) / p0) * 10000) / 100;
        }
        const logSnap = rev[idx - 1]?.market_snapshot?.nifty;
        return logSnap && typeof logSnap.changePct === 'number' ? Math.round(logSnap.changePct * 100) / 100 : 0;
      });
      chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'SafeYield পোর্টফোলিও (%)',
              data: portPct,
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              borderWidth: 2.5,
              fill: true,
              tension: 0.3,
              pointRadius: 3
            },
            {
              label: 'Nifty 50 (%)',
              data: niftyPct,
              borderColor: '#3b82f6',
              borderWidth: 2,
              borderDash: [5, 4],
              fill: false,
              tension: 0.3,
              pointRadius: 2
            },
            {
              label: '7% ব্যাংক FD (%)',
              data: fdPct,
              borderColor: '#f59e0b',
              borderWidth: 1.8,
              borderDash: [2, 3],
              fill: false,
              tension: 0.2,
              pointRadius: 0
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: true, labels: { color: tickColor, boxWidth: 12, font: { size: 11 } } } },
          scales: {
            x: { ticks: { color: tickColor }, grid: { color: gridColor } },
            y: { ticks: { color: tickColor, callback: v => (v >= 0 ? '+' : '') + v + '%' }, grid: { color: gridColor } }
          }
        }
      });
      return;
    }

    if (subEl) subEl.textContent = 'প্রতিদিনের পোর্টফোলিও ভ্যালু ও কম্পাউন্ডিং ফলাফল';
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'মোট পোর্টফোলিও মূল্য (₹)',
          data: values,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.14)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.3,
          pointRadius: 4,
          pointBackgroundColor: '#10b981'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: tickColor }, grid: { color: gridColor } },
          y: { ticks: { color: tickColor, callback: v => '₹' + v.toLocaleString('en-IN') }, grid: { color: gridColor } }
        }
      }
    });
  }


  // ===== AUTHENTICATION, PROFILE & EMAIL OTP =====
  function saveAuthLocal() {
    try {
      if (authSession) localStorage.setItem('sy_auth_session', JSON.stringify(authSession));
      else localStorage.removeItem('sy_auth_session');
      if (userProfile) localStorage.setItem('sy_user_profile', JSON.stringify(userProfile));
      else localStorage.removeItem('sy_user_profile');
    } catch (_) {}
  }

  function loadAuthLocal() {
    try {
      const s = JSON.parse(localStorage.getItem('sy_auth_session') || 'null');
      const p = JSON.parse(localStorage.getItem('sy_user_profile') || 'null');
      if (s && s.access_token) authSession = s;
      if (p && p.sync_id) userProfile = p;
    } catch (_) {}
  }

  function updateAuthServerStatus() {
    const el = document.getElementById('authServerStatus');
    const fbBtn = document.getElementById('authSetupFallbackBtn');
    if (!el) return;
    const c = getCfg();
    if (c.key) {
      el.style.color = '#15803d';
      el.textContent = '✅ Server Connected (Supabase Auth Ready)';
      if (fbBtn) fbBtn.style.display = 'none';
    } else {
      el.style.color = '#b45309';
      el.textContent = '⚠️ Server config not found';
      if (fbBtn) fbBtn.style.display = 'inline-flex';
    }
  }

  function updateProfileHeaderUI() {
    const pill = document.getElementById('profilePillBtn');
    if (pill && userProfile) {
      pill.textContent = '👤 @' + userProfile.username;
    }
    const syncB = document.getElementById('syncBadge');
    if (syncB && userProfile) {
      syncB.textContent = '☁️ @' + userProfile.username + ' (' + userProfile.sync_id + ')';
    }
  }

  function showAuthScreen() {
    document.body.classList.add('auth-active');
    document.getElementById('authShell').style.display = 'flex';
    document.getElementById('appShell').style.display = 'none';
    updateAuthServerStatus();
    startAuthBgAnimation();
  }

  function showAppShell() {
    document.body.classList.remove('auth-active');
    stopAuthBgAnimation();
    document.getElementById('authShell').style.display = 'none';
    document.getElementById('appShell').style.display = 'block';
    isAdminUnlocked = true; // Logged-in user owns their own account
    updateLockUI();
    updateProfileHeaderUI();
  }

  function switchAuthTab(tab) {
    const isSi = tab === 'signin';
    document.getElementById('authTabsBar').style.display = 'grid';
    document.getElementById('tabBtnSignin').classList.toggle('active', isSi);
    document.getElementById('tabBtnSignup').classList.toggle('active', !isSi);
    document.getElementById('authSigninPane').style.display = isSi ? 'block' : 'none';
    document.getElementById('authSignupPane').style.display = isSi ? 'none' : 'block';
    document.getElementById('authOtpPane').style.display = 'none';
    document.getElementById('authForgotPane').style.display = 'none';
    document.getElementById('authResetPane').style.display = 'none';
    document.getElementById('siMsg').textContent = '';
    document.getElementById('suMsg').textContent = '';
    document.getElementById('fpMsg').textContent = '';
    document.getElementById('rpMsg').textContent = '';
  }

  function selectCapitalPreset(val, btn) {
    document.getElementById('suCapital').value = String(val);
    document.querySelectorAll('.cap-chip').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
  }

  function setAuthMsg(elId, text, isErr) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = 'auth-msg ' + (isErr ? 'err' : 'ok');
    el.textContent = text;
  }

  async function sbAuthCall(path, bodyObj) {
    const c = getCfg();
    if (!c.key) throw new Error('Please configure your Supabase Key in Server Setup first.');
    const r = await fetchWithTimeout(c.url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': c.key },
      body: JSON.stringify(bodyObj)
    }, 18000);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = data.msg || data.error_description || data.message || data.error || ('Auth error ' + r.status);
      throw new Error(m);
    }
    return data;
  }

  async function sbUpdatePasswordWithToken(token, newPassword) {
    const c = getCfg();
    if (!c.key) throw new Error('Please configure your Supabase Key in Server Setup first.');
    if (!token) throw new Error('Verification token not found — please try again.');
    const r = await fetchWithTimeout(c.url + '/auth/v1/user', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'apikey': c.key,
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({ password: newPassword })
    }, 18000);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = data.msg || data.error_description || data.message || data.error || ('Update error ' + r.status);
      throw new Error(m);
    }
    return data;
  }

  function openForgotPasswordPane() {
    const prefill = (document.getElementById('siIdentifier').value || '').trim();
    document.getElementById('authTabsBar').style.display = 'none';
    document.getElementById('authSigninPane').style.display = 'none';
    document.getElementById('authSignupPane').style.display = 'none';
    document.getElementById('authOtpPane').style.display = 'none';
    document.getElementById('authResetPane').style.display = 'none';
    document.getElementById('authForgotPane').style.display = 'block';
    document.getElementById('fpIdentifier').value = prefill;
    document.getElementById('fpMsg').textContent = '';
    setTimeout(() => document.getElementById('fpIdentifier').focus(), 100);
  }

  function startForgotCooldown() {
    forgotCooldown = 45;
    const btn = document.getElementById('fpSubmitBtn');
    const tick = setInterval(() => {
      forgotCooldown--;
      if (!btn || forgotCooldown <= 0) {
        clearInterval(tick);
        if (btn) { btn.disabled = false; btn.textContent = '📧 Send Password Reset Link'; }
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ Please wait (' + forgotCooldown + 's)';
    }, 1000);
  }

  async function handleForgotPassword() {
    const rawId = (document.getElementById('fpIdentifier').value || '').trim().toLowerCase();
    if (!rawId) {
      setAuthMsg('fpMsg', '⚠️ Please enter your username or email address.', true);
      return;
    }
    const btn = document.getElementById('fpSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Sending reset link...';
    setAuthMsg('fpMsg', '', false);
    try {
      let emailToUse = rawId;
      if (!rawId.includes('@')) {
        const resolved = await callAutopilotApi({ mode: 'resolve_login', username: rawId }, 15000);
        if (!resolved.email) throw new Error('Username not found. Please check and try again.');
        emailToUse = resolved.email;
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailToUse)) {
        throw new Error('Please enter a valid email address.');
      }

      const redirectUrl = window.location.origin + window.location.pathname;
      await sbAuthCall('/auth/v1/recover?redirect_to=' + encodeURIComponent(redirectUrl), {
        email: emailToUse
      });
      setAuthMsg('fpMsg', '✅ Password reset link sent to ' + emailToUse + '. Check your inbox (or Spam folder) and click Reset Password.', false);
      startForgotCooldown();
    } catch (e) {
      let m = e.message || 'Could not send reset link.';
      if (/rate limit|too many/i.test(m)) m = 'A link was sent recently — please wait 1 minute before trying again.';
      setAuthMsg('fpMsg', '❌ ' + m, true);
      btn.disabled = false;
      btn.textContent = '📧 Send Password Reset Link';
    }
  }

  function openResetPasswordPane() {
    showAuthScreen();
    document.getElementById('authTabsBar').style.display = 'none';
    document.getElementById('authSigninPane').style.display = 'none';
    document.getElementById('authSignupPane').style.display = 'none';
    document.getElementById('authOtpPane').style.display = 'none';
    document.getElementById('authForgotPane').style.display = 'none';
    document.getElementById('authResetPane').style.display = 'block';
    document.getElementById('rpNewPassword').value = '';
    document.getElementById('rpConfirmPassword').value = '';
    document.getElementById('rpMsg').textContent = '';
    setTimeout(() => document.getElementById('rpNewPassword').focus(), 100);
  }

  function cancelPasswordReset() {
    recoveryAccessToken = '';
    switchAuthTab('signin');
  }

  async function handleConfirmPasswordReset() {
    const p1 = document.getElementById('rpNewPassword').value || '';
    const p2 = document.getElementById('rpConfirmPassword').value || '';
    if (p1.length < 8) {
      setAuthMsg('rpMsg', '⚠️ New password must be at least 8 characters long.', true);
      return;
    }
    if (p1 !== p2) {
      setAuthMsg('rpMsg', '⚠️ New password and confirm password do not match.', true);
      return;
    }
    if (!recoveryAccessToken) {
      setAuthMsg('rpMsg', '⚠️ Reset session expired — request a new link from Forgot Password.', true);
      return;
    }
    const btn = document.getElementById('rpSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Saving password...';
    setAuthMsg('rpMsg', '', false);
    try {
      const uRes = await sbUpdatePasswordWithToken(recoveryAccessToken, p1);
      recoveryAccessToken = '';
      document.getElementById('rpNewPassword').value = '';
      document.getElementById('rpConfirmPassword').value = '';
      switchAuthTab('signin');
      if (uRes && uRes.email) document.getElementById('siIdentifier').value = uRes.email;
      setAuthMsg('siMsg', '✅ Password updated successfully! Sign in with your new password.', false);
      setTimeout(() => document.getElementById('siPassword').focus(), 100);
    } catch (e) {
      let m = e.message || 'Password update failed.';
      if (/different from the old password/i.test(m)) m = 'New password must be different from your current password.';
      setAuthMsg('rpMsg', '❌ ' + m, true);
    } finally {
      btn.disabled = false;
      btn.textContent = '✅ Save New Password';
    }
  }

  function toggleProfilePwdForm() {
    const f = document.getElementById('profilePwdForm');
    if (!f) return;
    const isHidden = f.style.display === 'none';
    f.style.display = isHidden ? 'block' : 'none';
    document.getElementById('profNewPwd').value = '';
    document.getElementById('profConfirmPwd').value = '';
    document.getElementById('profPwdMsg').textContent = '';
  }

  async function handleChangePasswordLoggedIn() {
    const p1 = document.getElementById('profNewPwd').value || '';
    const p2 = document.getElementById('profConfirmPwd').value || '';
    if (p1.length < 8) {
      setAuthMsg('profPwdMsg', '⚠️ নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।', true);
      return;
    }
    if (p1 !== p2) {
      setAuthMsg('profPwdMsg', '⚠️ দুটি পাসওয়ার্ড মেলেনি।', true);
      return;
    }
    const token = getAuthToken();
    if (!token) {
      setAuthMsg('profPwdMsg', '⚠️ সেশন পাওয়া যায়নি—আবার সাইন ইন করুন।', true);
      return;
    }
    const btn = document.getElementById('profPwdBtn');
    btn.disabled = true;
    btn.textContent = '⏳ আপডেট হচ্ছে...';
    setAuthMsg('profPwdMsg', '', false);
    try {
      await sbUpdatePasswordWithToken(token, p1);
      document.getElementById('profNewPwd').value = '';
      document.getElementById('profConfirmPwd').value = '';
      setAuthMsg('profPwdMsg', '✅ পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!', false);
    } catch (e) {
      let m = e.message || 'সমস্যা হয়েছে';
      if (/different from the old password/i.test(m)) m = 'New password must be different from your current password.';
      setAuthMsg('profPwdMsg', '❌ ' + m, true);
    } finally {
      btn.disabled = false;
      btn.textContent = '✅ পাসওয়ার্ড আপডেট করুন';
    }
  }

  async function handleSignUp() {
    const username = (document.getElementById('suUsername').value || '').trim().toLowerCase();
    const email = (document.getElementById('suEmail').value || '').trim().toLowerCase();
    const phoneDigits = (document.getElementById('suPhone').value || '').replace(/\D/g, '');
    const capital = Number(document.getElementById('suCapital').value || 10000);
    const password = document.getElementById('suPassword').value || '';
    const confirmPassword = document.getElementById('suConfirmPassword').value || '';

    if (!/^[a-z0-9_-]{3,20}$/.test(username)) {
      setAuthMsg('suMsg', '⚠️ Username must be 3–20 characters (lowercase letters, numbers, _ or - only).', true);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setAuthMsg('suMsg', '⚠️ Please enter a valid email address.', true);
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      setAuthMsg('suMsg', '⚠️ Please enter a valid 10-digit Indian mobile number (starting with 6–9).', true);
      return;
    }
    if (isNaN(capital) || capital < 1000 || capital > 10000000) {
      setAuthMsg('suMsg', '⚠️ Starting capital must be between ₹1,000 and ₹1,00,00,000.', true);
      return;
    }
    if (password.length < 8) {
      setAuthMsg('suMsg', '⚠️ Password must be at least 8 characters long.', true);
      return;
    }
    if (password !== confirmPassword) {
      setAuthMsg('suMsg', '⚠️ Password and Confirm Password do not match.', true);
      return;
    }

    const btn = document.getElementById('suSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Verifying...';
    setAuthMsg('suMsg', '', false);
    try {
      // 1. Check username uniqueness
      const chk = await callAutopilotApi({ mode: 'check_username', username, email }, 15000);
      if (!chk.available) {
        throw new Error(chk.reason || 'This username or email is already registered.');
      }

      // 2. Call Supabase Auth SignUp with redirect_to back to this exact page (Default Email Confirm Link)
      const phoneFull = '+91' + phoneDigits;
      const redirectUrl = window.location.origin + window.location.pathname;
      const suRes = await sbAuthCall('/auth/v1/signup?redirect_to=' + encodeURIComponent(redirectUrl), {
        email,
        password,
        data: { username, phone: phoneFull, initial_capital: capital }
      });

      pendingSignUp = {
        username, email, phone: phoneFull,
        initial_capital: capital
      };
      try { localStorage.setItem('sy_pending_signup', JSON.stringify(pendingSignUp)); } catch (_) {}

      // If Supabase returned an active session directly, finalize right away
      if (suRes.access_token) {
        authSession = { access_token: suRes.access_token, refresh_token: suRes.refresh_token, user: suRes.user };
        await finalizeVerifiedProfile();
        return;
      }

      // Show Email Confirm Link instruction screen
      document.getElementById('otpTargetEmail').textContent = email;
      document.getElementById('otpMsg').textContent = '';
      document.getElementById('authTabsBar').style.display = 'none';
      document.getElementById('authSignupPane').style.display = 'none';
      document.getElementById('authOtpPane').style.display = 'block';
      startResendCooldown();
    } catch (e) {
      setAuthMsg('suMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = '📧 Send Verification Link';
    }
  }

  function backToSignUp() {
    document.getElementById('authTabsBar').style.display = 'grid';
    document.getElementById('authOtpPane').style.display = 'none';
    document.getElementById('authSignupPane').style.display = 'block';
  }

  function startResendCooldown() {
    resendCooldown = 45;
    const btn = document.getElementById('resendOtpBtn');
    const tick = setInterval(() => {
      resendCooldown--;
      if (!btn || resendCooldown <= 0) {
        clearInterval(tick);
        if (btn) { btn.disabled = false; btn.textContent = '🔄 Resend Link'; }
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ Please wait (' + resendCooldown + 's)';
    }, 1000);
  }

  async function handleResendOtp() {
    if (!pendingSignUp || !pendingSignUp.email) return;
    try {
      const redirectUrl = window.location.origin + window.location.pathname;
      await sbAuthCall('/auth/v1/resend?redirect_to=' + encodeURIComponent(redirectUrl), {
        type: 'signup',
        email: pendingSignUp.email
      });
      setAuthMsg('otpMsg', '✅ A new verification link has been sent to your email.', false);
      startResendCooldown();
    } catch (e) {
      setAuthMsg('otpMsg', '❌ Could not resend link: ' + e.message, true);
    }
  }

  function goToSignInAfterLink() {
    const emailPrefill = (pendingSignUp && pendingSignUp.email) ? pendingSignUp.email : '';
    switchAuthTab('signin');
    if (emailPrefill) document.getElementById('siIdentifier').value = emailPrefill;
    setAuthMsg('siMsg', '✅ Once you have clicked the email verification link, sign in below.', false);
    setTimeout(() => document.getElementById('siPassword').focus(), 100);
  }

  function loadPendingSignUpLocal() {
    if (pendingSignUp) return pendingSignUp;
    try {
      const saved = JSON.parse(localStorage.getItem('sy_pending_signup') || 'null');
      if (saved && saved.email) return saved;
    } catch (_) {}
    return null;
  }

  async function finalizeVerifiedProfile() {
    const p = loadPendingSignUpLocal() || {};
    const res = await callAutopilotApi({
      mode: 'init_user_profile',
      username: p.username || undefined,
      phone: p.phone || undefined,
      initial_capital: p.initial_capital || undefined
    }, 20000);
    userProfile = res.profile;
    pendingSignUp = null;
    try { localStorage.removeItem('sy_pending_signup'); } catch (_) {}
    saveAuthLocal();
    showAppShell();
    await refreshAll(true);
  }

  async function handleSignIn() {
    const rawId = (document.getElementById('siIdentifier').value || '').trim().toLowerCase();
    const password = document.getElementById('siPassword').value || '';
    if (!rawId) { setAuthMsg('siMsg', '⚠️ Please enter your username or email address.', true); return; }
    if (password.length < 8) { setAuthMsg('siMsg', '⚠️ Password must be at least 8 characters.', true); return; }

    const btn = document.getElementById('siSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Signing in...';
    setAuthMsg('siMsg', '', false);
    try {
      let emailToUse = rawId;
      if (!rawId.includes('@')) {
        const resolved = await callAutopilotApi({ mode: 'resolve_login', username: rawId }, 15000);
        if (!resolved.email) throw new Error('Username not found. Please check and try again.');
        emailToUse = resolved.email;
      }

      const tRes = await sbAuthCall('/auth/v1/token?grant_type=password', {
        email: emailToUse,
        password
      });
      if (!tRes.access_token) throw new Error('Sign in failed. Please try again.');
      authSession = { access_token: tRes.access_token, refresh_token: tRes.refresh_token, user: tRes.user };

      const profRes = await callAutopilotApi({ mode: 'get_my_profile' }, 18000);
      userProfile = profRes.profile;
      try { localStorage.removeItem('sy_pending_signup'); } catch (_) {}
      saveAuthLocal();
      document.getElementById('siPassword').value = '';
      showAppShell();
      await refreshAll(true);
    } catch (e) {
      let m = e.message || 'Sign in failed.';
      if (/email not confirmed/i.test(m)) m = 'Your email is not verified yet. Please check your inbox or Spam folder and click the confirmation link.';
      else if (/invalid login credentials/i.test(m)) m = 'Invalid username/email or password.';
      setAuthMsg('siMsg', '❌ ' + m, true);
    } finally {
      btn.disabled = false;
      btn.textContent = '🔓 Sign In';
    }
  }

  async function restoreSessionOnBoot() {
    // 1. Check if returning from Supabase Email Confirm Link (#access_token=... or #error=...)
    const hashStr = (window.location.hash || '').replace(/^#/, '');
    if (hashStr && (hashStr.includes('access_token=') || hashStr.includes('error='))) {
      const params = new URLSearchParams(hashStr);
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (_) {}

      const errDesc = params.get('error_description') || params.get('error');
      if (errDesc) {
        showAuthScreen();
        switchAuthTab('signin');
        setAuthMsg('siMsg', '⚠️ Verification link expired or already used (' + errDesc + '). If already verified, please Sign In below.', true);
        return;
      }

      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token') || '';
      const authType = (params.get('type') || '').toLowerCase();

      if (accessToken && authType === 'recovery') {
        recoveryAccessToken = accessToken;
        openResetPasswordPane();
        return;
      }

      if (accessToken) {
        authSession = { access_token: accessToken, refresh_token: refreshToken, user: null };
        try {
          await finalizeVerifiedProfile();
          return;
        } catch (e) {
          showAuthScreen();
          switchAuthTab('signin');
          setAuthMsg('siMsg', '⚠️ Email verified, but profile sync had an issue: ' + e.message + ' — please Sign In.', true);
          return;
        }
      }
    }

    // 2. Normal saved session restore
    loadAuthLocal();
    if (!authSession || !authSession.access_token) {
      showAuthScreen();
      return;
    }
    try {
      const profRes = await callAutopilotApi({ mode: 'get_my_profile' }, 15000);
      userProfile = profRes.profile;
      saveAuthLocal();
      showAppShell();
      await refreshAll(true);
    } catch (e) {
      // Try refreshing expired JWT token using refresh_token
      if (authSession && authSession.refresh_token) {
        try {
          const refRes = await sbAuthCall('/auth/v1/token?grant_type=refresh_token', {
            refresh_token: authSession.refresh_token
          });
          if (refRes.access_token) {
            authSession = { access_token: refRes.access_token, refresh_token: refRes.refresh_token, user: refRes.user };
            const profRes2 = await callAutopilotApi({ mode: 'get_my_profile' }, 15000);
            userProfile = profRes2.profile;
            saveAuthLocal();
            showAppShell();
            await refreshAll(true);
            return;
          }
        } catch (_) {}
      }
      authSession = null;
      userProfile = null;
      saveAuthLocal();
      showAuthScreen();
    }
  }

  function openProfileModal() {
    if (!userProfile) return;
    const p = userProfile;
    document.getElementById('profileDetailsBox').innerHTML =
      '<div class="profile-row"><span style="color:var(--muted);">ইউজারনেম</span><b>@' + escapeHtml(p.username) + '</b></div>' +
      '<div class="profile-row"><span style="color:var(--muted);">ইমেইল</span><span><b>' + escapeHtml(p.email) + '</b> <span class="tag tag-buy">✓ ভেরিফায়েড</span></span></div>' +
      '<div class="profile-row"><span style="color:var(--muted);">মোবাইল নম্বর</span><span><b>' + escapeHtml(p.phone || '—') + '</b> <span class="tag tag-neut">সেভড</span></span></div>' +
      '<div class="profile-row"><span style="color:var(--muted);">শুরুর মূলধন</span><b>' + fmt(p.initial_capital || 10000) + '</b></div>' +
      '<div class="profile-row" style="border-bottom:none;"><span style="color:var(--muted);">পোর্টফোলিও Sync ID</span><span class="tag tag-cat">' + escapeHtml(p.sync_id) + '</span></div>';

    const pf = document.getElementById('profilePwdForm');
    if (pf) pf.style.display = 'none';
    const pm = document.getElementById('profPwdMsg');
    if (pm) pm.textContent = '';
    const pinTag = document.getElementById('profPinStatusTag');
    const pinActs = document.getElementById('profPinActions');
    if (pinTag && pinActs) {
      if (hasUserPin()) {
        pinTag.className = 'tag tag-buy';
        pinTag.textContent = '✓ PIN Active';
        pinActs.innerHTML =
          '<button type="button" class="pill active" style="font-size:12px;padding:5px 11px;" onclick="openCreatePinModal(true)">🔄 Change PIN</button>' +
          '<button type="button" class="pill" style="font-size:12px;padding:5px 11px;color:#b91c1c;border-color:#fecaca;" onclick="openRemovePinModal()">🗑️ Remove PIN</button>';
      } else {
        pinTag.className = 'tag tag-cat';
        pinTag.textContent = 'Not Set';
        pinActs.innerHTML =
          '<button type="button" class="pill active" style="font-size:12px;padding:5px 11px;" onclick="openCreatePinModal(false)">➕ Create View-Only PIN</button>';
      }
    }
    const lp = document.getElementById('langSelectProfile');
    if (lp && typeof currentLang !== 'undefined') lp.value = currentLang;
    document.getElementById('profileModal').classList.add('open');
  }

  function closeProfileModal() {
    document.getElementById('profileModal').classList.remove('open');
  }

  function handleSignOut() {
    closeProfileModal();
    authSession = null;
    userProfile = null;
    liveMarketOverride = null;
    logsData = [];
    stateData = { cash: 10000, practice_day: 1, holdings: {} };
    syncAssetsFromState();
    memoryData = { initial_capital: 10000, win_count: 0, loss_count: 0, total_trades: 0, strategy_weights: { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: [] };
    saveAuthLocal();
    switchAuthTab('signin');
    showAuthScreen();
  }


  // ===== CUSTOM ASSETS (+ ADD / REMOVE) =====
  function onCustomAssetTypeChange() {
    const t = document.getElementById('caType').value;
    const isCrypto = t === 'CRYPTO';
    document.getElementById('caTaxWrap').style.display = isCrypto ? 'none' : 'block';
    document.getElementById('caSymbolLabel').textContent = isCrypto
      ? 'Binance কয়েন সিম্বল (যেমন: BNB, XRP, DOGE, ADA)'
      : 'NSE সিম্বল (যেমন: ITC, WIPRO, ZOMATO, BANKBEES)';
    document.getElementById('caSymbol').placeholder = isCrypto ? 'যেমন: BNB বা XRP' : 'যেমন: ITC বা TATAMOTORS';
  }

  function prefillCustomAsset(type, sym, name, taxCat) {
    document.getElementById('caType').value = type;
    onCustomAssetTypeChange();
    if (type !== 'CRYPTO' && taxCat) document.getElementById('caTaxCat').value = taxCat;
    document.getElementById('caSymbol').value = sym;
    document.getElementById('caName').value = name;
    setAuthMsg('caMsg', '', false);
  }

  function renderCustomAssetsListInModal() {
    const wrap = document.getElementById('caListWrap');
    const box = document.getElementById('caCustomList');
    if (!wrap || !box) return;
    if (!customAssetsList.length) {
      wrap.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    wrap.style.display = 'block';
    box.innerHTML = customAssetsList.map(item =>
      '<div class="custom-list-item">' +
        '<div><b>' + escapeHtml(item.name || item.id) + '</b> <span class="tag tag-cat" style="font-size:10px;">' + escapeHtml(item.broker || (item.type === 'CRYPTO' ? 'Binance' : 'Groww')) + '</span><br><small style="color:var(--muted);">' + escapeHtml(item.binanceSymbol || item.symbol || item.id) + '</small></div>' +
        '<button type="button" class="asset-del-btn" style="padding:4px 9px;font-size:11.5px;" onclick="handleRemoveCustomAsset(\'' + escapeHtml(item.id) + '\')">🗑️ মুছুন</button>' +
      '</div>'
    ).join('');
  }

  function openAddAssetModal() {
    document.getElementById('caType').value = 'STOCK';
    onCustomAssetTypeChange();
    document.getElementById('caSymbol').value = '';
    document.getElementById('caName').value = '';
    setAuthMsg('caMsg', '', false);
    renderCustomAssetsListInModal();
    document.getElementById('addAssetModal').classList.add('open');
    setTimeout(() => document.getElementById('caSymbol').focus(), 100);
  }

  function closeAddAssetModal() {
    document.getElementById('addAssetModal').classList.remove('open');
  }

  async function handleAddCustomAsset() {
    const type = document.getElementById('caType').value;
    const rawSym = (document.getElementById('caSymbol').value || '').trim().toUpperCase();
    const name = (document.getElementById('caName').value || '').trim();
    const taxCat = type === 'CRYPTO' ? 'CRYPTO' : (document.getElementById('caTaxCat').value || 'EQUITY');

    if (!rawSym || rawSym.length < 2 || rawSym.length > 20) {
      setAuthMsg('caMsg', '⚠️ সঠিক সিম্বল দিন (যেমন: ITC, TATAMOTORS, BANKBEES, BNB, XRP)।', true);
      return;
    }

    const btn = document.getElementById('caSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ লাইভ দাম যাচাই হচ্ছে...';
    setAuthMsg('caMsg', '', false);
    try {
      const data = await callAutopilotApi({
        mode: 'add_custom_asset',
        asset_type: type,
        symbol: rawSym,
        name,
        tax_cat: taxCat
      }, 22000);

      if (!stateData.profile || typeof stateData.profile !== 'object') stateData.profile = {};
      stateData.profile.custom_assets = Array.isArray(data.custom_assets) ? data.custom_assets : [];
      if (data.market) liveMarketOverride = data.market;
      syncAssetsFromState();
      renderCustomAssetsListInModal();
      renderAll();
      document.getElementById('caSymbol').value = '';
      document.getElementById('caName').value = '';
      const addedInfo = data.added || {};
      const liveP = addedInfo.live_price ? ' (বর্তমান দাম: ' + fmt(addedInfo.live_price) + ')' : '';
      setAuthMsg('caMsg', '✅ ' + (addedInfo.name || rawSym) + ' সফলভাবে যোগ হয়েছে!' + liveP, false);
    } catch (e) {
      setAuthMsg('caMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = '✅ লাইভ রেট যাচাই করে যোগ করুন';
    }
  }

  async function handleRemoveCustomAsset(assetId) {
    const info = ASSETS[assetId];
    const label = info ? info.name : assetId;
    if (!confirm('আপনি কি "' + label + '" তালিকা থেকে মুছে ফেলতে চান?')) return;
    try {
      const data = await callAutopilotApi({
        mode: 'remove_custom_asset',
        asset_id: assetId
      }, 18000);
      if (!stateData.profile || typeof stateData.profile !== 'object') stateData.profile = {};
      stateData.profile.custom_assets = Array.isArray(data.custom_assets) ? data.custom_assets : [];
      if (liveMarketOverride && liveMarketOverride[assetId]) delete liveMarketOverride[assetId];
      syncAssetsFromState();
      renderCustomAssetsListInModal();
      renderAll();
      setAuthMsg('caMsg', '✅ "' + label + '" তালিকা থেকে মুছে ফেলা হয়েছে।', false);
    } catch (e) {
      alert('মুছে ফেলতে সমস্যা: ' + e.message);
    }
  }


  // ===== LOGIN SCREEN INTERACTIVE MOUSE-REACTIVE AI CONSTELLATION CANVAS (v6.4.3) =====
  let authBgRaf = null;
  let authBgNodes = [];
  let authBgParticles = [];
  let authBgRipples = [];
  let authBgEventsBound = false;
  const authMouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false, nx: 0, ny: 0 };

  function initAuthBgScene(w, h) {
    authBgNodes = [];
    const nodeCount = w < 720 ? 38 : 82;
    for (let i = 0; i < nodeCount; i++) {
      // Distribute nicely across full viewport with extra density on both left and right sides of the login card
      let x = Math.random() * w;
      if (w >= 860 && i < Math.floor(nodeCount * 0.72)) {
        x = (i % 2 === 0)
          ? (Math.random() * (w * 0.36))
          : (w * 0.64 + Math.random() * (w * 0.36));
      }
      authBgNodes.push({
        x,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.52,
        vy: (Math.random() - 0.5) * 0.46,
        r: 1.8 + Math.random() * 2.3,
        phase: Math.random() * Math.PI * 2,
        accent: i % 5 === 0
      });
    }
    authBgParticles = [];
    for (let i = 0; i < 40; i++) {
      authBgParticles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vy: -0.14 - Math.random() * 0.32,
        r: 0.9 + Math.random() * 1.8,
        alpha: 0.16 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function bindAuthBgInteraction() {
    if (authBgEventsBound) return;
    authBgEventsBound = true;

    const isAuthVisible = () => {
      const sh = document.getElementById('authShell');
      return sh && sh.style.display !== 'none';
    };

    window.addEventListener('resize', () => {
      if (authBgRaf) initAuthBgScene(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('mousemove', (e) => {
      if (!isAuthVisible()) return;
      authMouse.tx = e.clientX;
      authMouse.ty = e.clientY;
      if (!authMouse.active) {
        authMouse.x = e.clientX;
        authMouse.y = e.clientY;
      }
      authMouse.active = true;
      authMouse.nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      authMouse.ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      authMouse.active = false;
    });

    window.addEventListener('touchmove', (e) => {
      if (!isAuthVisible() || !e.touches || !e.touches[0]) return;
      const t0 = e.touches[0];
      authMouse.tx = t0.clientX;
      authMouse.ty = t0.clientY;
      if (!authMouse.active) { authMouse.x = t0.clientX; authMouse.y = t0.clientY; }
      authMouse.active = true;
    }, { passive: true });

    window.addEventListener('touchend', () => {
      authMouse.active = false;
    }, { passive: true });

    window.addEventListener('click', (e) => {
      if (!isAuthVisible()) return;
      // Only trigger click ripple when clicking the interactive backdrop outside the login card
      if (e.target && e.target.closest && e.target.closest('.auth-card')) return;
      authBgRipples.push({ x: e.clientX, y: e.clientY, r: 8, maxR: 135, alpha: 0.72 });
      // Gently burst nearby nodes outward and spawn 3 luminous particles
      for (let i = 0; i < authBgNodes.length; i++) {
        const n = authBgNodes[i];
        const dx = n.x - e.clientX, dy = n.y - e.clientY;
        const d = Math.hypot(dx, dy);
        if (d > 2 && d < 160) {
          const push = (1 - d / 160) * 1.45;
          n.vx += (dx / d) * push;
          n.vy += (dy / d) * push;
        }
      }
      if (authBgNodes.length < 98) {
        for (let k = 0; k < 3; k++) {
          const ang = Math.random() * Math.PI * 2;
          authBgNodes.push({
            x: e.clientX + Math.cos(ang) * 12,
            y: e.clientY + Math.sin(ang) * 12,
            vx: Math.cos(ang) * (0.6 + Math.random() * 0.6),
            vy: Math.sin(ang) * (0.6 + Math.random() * 0.6),
            r: 2.0 + Math.random() * 1.8,
            phase: Math.random() * Math.PI * 2,
            accent: k === 0
          });
        }
      }
    });
  }

  function drawGlowingShield(ctx, cx, cy, scale, t) {
    ctx.save();
    ctx.translate(cx, cy);

    // 3D Isometric Digital Radar / Circuit Rings beneath shield
    ctx.save();
    ctx.translate(0, 74 * scale);
    ctx.scale(1, 0.36);
    for (let ring = 1; ring <= 4; ring++) {
      const rad = (44 + ring * 26) * scale;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.strokeStyle = ring % 2 === 0
        ? 'rgba(45, 212, 191, ' + (0.30 - ring * 0.045) + ')'
        : 'rgba(16, 185, 129, ' + (0.36 - ring * 0.06) + ')';
      ctx.lineWidth = ring === 1 ? 2.1 : 1.2;
      if (ring === 3) ctx.setLineDash([10 * scale, 8 * scale]);
      else ctx.setLineDash([]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const sweep = (t * 0.55) % (Math.PI * 2);
    ctx.beginPath();
    ctx.arc(0, 0, 122 * scale, sweep, sweep + 1.15);
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.68)';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();

    // Ambient halo behind shield
    const halo = ctx.createRadialGradient(0, -4 * scale, 10 * scale, 0, -4 * scale, 92 * scale);
    halo.addColorStop(0, 'rgba(45, 212, 191, 0.30)');
    halo.addColorStop(0.55, 'rgba(16, 185, 129, 0.12)');
    halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, -4 * scale, 92 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Shield Path
    const bob = Math.sin(t * 1.4) * 3.5 * scale;
    ctx.translate(0, bob);
    const s = scale;
    ctx.beginPath();
    ctx.moveTo(0, -68 * s);
    ctx.bezierCurveTo(32 * s, -54 * s, 54 * s, -50 * s, 58 * s, -42 * s);
    ctx.bezierCurveTo(58 * s, 14 * s, 38 * s, 48 * s, 0, 68 * s);
    ctx.bezierCurveTo(-38 * s, 48 * s, -58 * s, 14 * s, -58 * s, -42 * s);
    ctx.bezierCurveTo(-54 * s, -50 * s, -32 * s, -54 * s, 0, -68 * s);
    ctx.closePath();

    const shieldGrad = ctx.createLinearGradient(-50 * s, -65 * s, 50 * s, 65 * s);
    shieldGrad.addColorStop(0, 'rgba(45, 212, 191, 0.24)');
    shieldGrad.addColorStop(0.5, 'rgba(15, 118, 110, 0.34)');
    shieldGrad.addColorStop(1, 'rgba(6, 78, 59, 0.44)');
    ctx.fillStyle = shieldGrad;
    ctx.shadowColor = 'rgba(52, 211, 153, 0.72)';
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.lineWidth = 2.3 * s;
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.84)';
    ctx.stroke();

    // Padlock Shackle & Body
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, -14 * s, 13 * s, Math.PI, 0, false);
    ctx.lineTo(13 * s, -2 * s);
    ctx.moveTo(-13 * s, -14 * s);
    ctx.lineTo(-13 * s, -2 * s);
    ctx.strokeStyle = '#d1fae5';
    ctx.lineWidth = 4.0 * s;
    ctx.lineCap = 'round';
    ctx.stroke();

    const bw = 38 * s, bh = 30 * s, bx = -bw / 2, by = -3 * s, br = 6 * s;
    ctx.beginPath();
    ctx.moveTo(bx + br, by);
    ctx.lineTo(bx + bw - br, by);
    ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + br);
    ctx.lineTo(bx + bw, by + bh - br);
    ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - br, by + bh);
    ctx.lineTo(bx + br, by + bh);
    ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - br);
    ctx.lineTo(bx, by + br);
    ctx.quadraticCurveTo(bx, by, bx + br, by);
    ctx.closePath();
    ctx.fillStyle = 'rgba(209, 250, 229, 0.90)';
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.arc(0, 9 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-1.8 * s, 10 * s, 3.6 * s, 9 * s);
    ctx.restore();
  }

  function drawHolographicChart(ctx, x, y, w, h, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, -0.055, 0, 1, 0, 0);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(6, 78, 59, 0.20)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.08)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(0, 0, w, h, 14) : ctx.rect(0, 0, w, h);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(45, 212, 191, 0.09)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 5; i++) {
      const gy = (h / 6) * i;
      ctx.beginPath(); ctx.moveTo(14, gy); ctx.lineTo(w - 14, gy); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(167, 243, 208, 0.55)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('SafeYield AI • Live Quant Feed', 18, 24);

    const candles = [
      [0.16, 0.28, 0.12, 0.34, true], [0.26, 0.22, 0.18, 0.32, false],
      [0.24, 0.36, 0.20, 0.42, true], [0.34, 0.45, 0.30, 0.52, true],
      [0.44, 0.38, 0.34, 0.49, false], [0.40, 0.54, 0.36, 0.60, true],
      [0.52, 0.62, 0.48, 0.68, true], [0.60, 0.55, 0.50, 0.66, false],
      [0.56, 0.72, 0.52, 0.78, true], [0.70, 0.64, 0.60, 0.76, false],
      [0.66, 0.80, 0.61, 0.86, true], [0.78, 0.88, 0.73, 0.94, true],
      [0.84, 0.78, 0.74, 0.90, false], [0.80, 0.91, 0.76, 0.96, true]
    ];
    const padX = 24, padY = 34;
    const cw = (w - padX * 2) / candles.length;
    const ch = h - padY - 18;
    const linePts = [];

    candles.forEach((c, idx) => {
      const wave = Math.sin(t * 1.1 + idx * 0.45) * 0.015;
      const open = c[0] + wave, close = c[1] + wave;
      const low = Math.min(c[2] + wave, open, close), high = Math.max(c[3] + wave, open, close);
      const bull = c[4];
      const cx = padX + idx * cw + cw * 0.5;
      const yHigh = padY + ch * (1 - high), yLow = padY + ch * (1 - low);
      const yTop = padY + ch * (1 - Math.max(open, close)), yBot = padY + ch * (1 - Math.min(open, close));
      linePts.push([cx, (yTop + yBot) * 0.5]);

      ctx.strokeStyle = bull ? 'rgba(52, 211, 153, 0.80)' : 'rgba(45, 212, 191, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cx, yHigh); ctx.lineTo(cx, yLow); ctx.stroke();

      ctx.fillStyle = bull ? 'rgba(16, 185, 129, 0.80)' : 'rgba(13, 148, 136, 0.42)';
      ctx.fillRect(cx - cw * 0.28, yTop, cw * 0.56, Math.max(4, yBot - yTop));
    });

    ctx.beginPath();
    linePts.forEach((p, idx) => { if (idx === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.78)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(52, 211, 153, 0.85)';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawLeftCandles(ctx, w, h, t) {
    ctx.save();
    const bars = [0.22, 0.30, 0.26, 0.38, 0.44, 0.35, 0.50, 0.58, 0.48, 0.64, 0.72, 0.60];
    const areaW = w < 720 ? w * 0.85 : w * 0.36;
    const step = areaW / bars.length;
    const baseY = h + 8;

    ctx.beginPath();
    bars.forEach((b, i) => {
      const wave = Math.sin(t * 0.9 + i * 0.5) * 0.018;
      const x = 18 + i * step + step * 0.5;
      const y = baseY - (b + wave) * h * 0.42;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.30)';
    ctx.lineWidth = 2;
    ctx.stroke();

    bars.forEach((b, i) => {
      const wave = Math.sin(t * 0.9 + i * 0.5) * 0.018;
      const bh = (b + wave) * h * 0.38;
      const x = 18 + i * step + step * 0.25;
      const bw = Math.max(6, step * 0.40);
      const topY = baseY - bh;

      ctx.strokeStyle = 'rgba(110, 231, 183, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + bw / 2, topY - 24); ctx.lineTo(x + bw / 2, baseY); ctx.stroke();

      const g = ctx.createLinearGradient(0, topY, 0, baseY);
      g.addColorStop(0, 'rgba(52, 211, 153, 0.62)');
      g.addColorStop(0.45, 'rgba(16, 185, 129, 0.22)');
      g.addColorStop(1, 'rgba(6, 78, 59, 0.02)');
      ctx.fillStyle = g;
      ctx.fillRect(x, topY, bw, bh);
    });
    ctx.restore();
  }

  function renderAuthBgFrame(nowMs) {
    const shell = document.getElementById('authShell');
    const canvas = document.getElementById('authBgCanvas');
    if (!shell || !canvas || shell.style.display === 'none') {
      authBgRaf = null;
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      initAuthBgScene(w, h);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Smooth cursor lerp
    if (authMouse.active) {
      authMouse.x += (authMouse.tx - authMouse.x) * 0.22;
      authMouse.y += (authMouse.ty - authMouse.y) * 0.22;
    }

    const t = (nowMs || 0) * 0.001;
    const px = authMouse.active ? authMouse.nx * 10 : 0;
    const py = authMouse.active ? authMouse.ny * 8 : 0;

    // 1. Subtle Fintech Floor Grid
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.05)';
    ctx.lineWidth = 1;
    const gridGap = 48;
    for (let gx = 0; gx < w; gx += gridGap) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    for (let gy = 0; gy < h; gy += gridGap) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
    ctx.restore();

    // 2. Ambient Fintech Elements (Subtle Parallax with Mouse)
    ctx.save();
    ctx.translate(-px * 0.45, -py * 0.45);
    drawLeftCandles(ctx, w, h, t);
    ctx.restore();

    ctx.save();
    ctx.translate(px * 0.65, py * 0.65);
    if (w >= 860) {
      const chartW = Math.min(410, w * 0.29);
      const chartH = Math.min(235, h * 0.32);
      drawHolographicChart(ctx, w - chartW - 26, Math.max(36, h * 0.12), chartW, chartH, t);
      const shieldScale = Math.min(1.08, Math.max(0.72, w / 1320));
      drawGlowingShield(ctx, w * 0.82, h * 0.67, shieldScale, t);
    } else {
      drawGlowingShield(ctx, w * 0.82, h * 0.86, 0.55, t);
    }
    ctx.restore();

    // 3. Soft Glowing Cursor Aura when Mouse Moves Across Backdrop
    if (authMouse.active) {
      const aura = ctx.createRadialGradient(authMouse.x, authMouse.y, 4, authMouse.x, authMouse.y, 180);
      aura.addColorStop(0, 'rgba(45, 212, 191, 0.18)');
      aura.addColorStop(0.45, 'rgba(16, 185, 129, 0.08)');
      aura.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(authMouse.x, authMouse.y, 180, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Full-Screen Interactive Constellation Network (Both Sides — Grab Lines + Live Geometric Triangles)
    const maxNodeDist = w < 720 ? 115 : 148;
    const grabDist = w < 720 ? 150 : 195;
    const nearMouse = [];

    for (let i = 0; i < authBgNodes.length; i++) {
      const n = authBgNodes[i];
      // Dampen burst velocity smoothly back to calm drift
      const speed = Math.hypot(n.vx, n.vy);
      if (speed > 0.72) { n.vx *= 0.975; n.vy *= 0.975; }

      // Subtle magnetic drift toward mouse cursor when close
      if (authMouse.active) {
        const mdx = authMouse.x - n.x, mdy = authMouse.y - n.y;
        const md = Math.hypot(mdx, mdy);
        if (md < grabDist) {
          nearMouse.push({ node: n, dist: md });
          if (md > 34) {
            n.x += (mdx / md) * 0.22;
            n.y += (mdy / md) * 0.22;
          }
        }
      }

      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 8) { n.x = 8; n.vx = Math.abs(n.vx); }
      else if (n.x > w - 8) { n.x = w - 8; n.vx = -Math.abs(n.vx); }
      if (n.y < 8) { n.y = 8; n.vy = Math.abs(n.vy); }
      else if (n.y > h - 8) { n.y = h - 8; n.vy = -Math.abs(n.vy); }
    }

    // Node-to-Node Connecting Lines across entire background
    for (let i = 0; i < authBgNodes.length; i++) {
      const a = authBgNodes[i];
      for (let j = i + 1; j < authBgNodes.length; j++) {
        const b = authBgNodes[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        if (Math.abs(dx) > maxNodeDist || Math.abs(dy) > maxNodeDist) continue;
        const dist = Math.hypot(dx, dy);
        if (dist < maxNodeDist) {
          const alpha = (1 - dist / maxNodeDist) * 0.42;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = 'rgba(110, 231, 183, ' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Interactive Cursor Grab Lines & Dynamic Geometric Triangles (like the video!)
    if (authMouse.active && nearMouse.length) {
      // Translucent geometric triangle mesh between cursor and pairs of connected nearby nodes
      for (let i = 0; i < nearMouse.length; i++) {
        const a = nearMouse[i].node;
        const dA = nearMouse[i].dist;
        const lineAlpha = (1 - dA / grabDist) * 0.85;

        // Crisp glowing grab line from mouse pointer to node
        ctx.beginPath();
        ctx.moveTo(authMouse.x, authMouse.y);
        ctx.lineTo(a.x, a.y);
        ctx.strokeStyle = 'rgba(167, 243, 208, ' + lineAlpha.toFixed(3) + ')';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Fill subtle translucent triangle when two nearby nodes are also close to each other
        for (let j = i + 1; j < Math.min(nearMouse.length, i + 6); j++) {
          const b = nearMouse[j].node;
          const dAB = Math.hypot(a.x - b.x, a.y - b.y);
          if (dAB < maxNodeDist * 1.15) {
            const triAlpha = (1 - Math.max(dA, nearMouse[j].dist) / grabDist) * 0.095;
            ctx.beginPath();
            ctx.moveTo(authMouse.x, authMouse.y);
            ctx.lineTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(45, 212, 191, ' + triAlpha.toFixed(3) + ')';
            ctx.fill();
          }
        }
      }

      // Crisp cursor hub dot
      ctx.beginPath();
      ctx.arc(authMouse.x, authMouse.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.92)';
      ctx.shadowColor = 'rgba(45, 212, 191, 0.95)';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Draw Glowing Nodes
    for (let i = 0; i < authBgNodes.length; i++) {
      const n = authBgNodes[i];
      const pulse = 0.65 + 0.35 * Math.sin(t * 2.1 + n.phase);
      const boost = (authMouse.active && Math.hypot(authMouse.x - n.x, authMouse.y - n.y) < grabDist) ? 1.35 : 1.0;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * (0.9 + 0.18 * pulse) * boost, 0, Math.PI * 2);
      ctx.fillStyle = n.accent
        ? 'rgba(253, 230, 138, ' + (0.62 + 0.35 * pulse).toFixed(2) + ')'
        : 'rgba(167, 243, 208, ' + (0.55 + 0.40 * pulse).toFixed(2) + ')';
      ctx.shadowColor = n.accent ? 'rgba(251, 191, 36, 0.85)' : 'rgba(45, 212, 191, 0.9)';
      ctx.shadowBlur = boost > 1 ? 13 : 8;
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // 5. Click Ripple Rings
    for (let i = authBgRipples.length - 1; i >= 0; i--) {
      const rp = authBgRipples[i];
      rp.r += 3.4;
      rp.alpha *= 0.93;
      if (rp.r >= rp.maxR || rp.alpha < 0.02) { authBgRipples.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(110, 231, 183, ' + rp.alpha.toFixed(3) + ')';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 6. Floating Ambient Data Particles
    for (let i = 0; i < authBgParticles.length; i++) {
      const p = authBgParticles[i];
      p.y += p.vy;
      if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
      const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + p.phase);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(110, 231, 183, ' + (p.alpha * tw).toFixed(2) + ')';
      ctx.fill();
    }

    authBgRaf = requestAnimationFrame(renderAuthBgFrame);
  }

  function startAuthBgAnimation() {
    bindAuthBgInteraction();
    if (!authBgRaf) {
      initAuthBgScene(window.innerWidth, window.innerHeight);
      authBgRaf = requestAnimationFrame(renderAuthBgFrame);
    }
  }

  function stopAuthBgAnimation() {
    if (authBgRaf) {
      cancelAnimationFrame(authBgRaf);
      authBgRaf = null;
    }
    authMouse.active = false;
  }


  // ===== v6.0 DARK MODE =====
  function applyDarkMode() {
    document.body.classList.toggle('dark-mode', isDarkMode);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = isDarkMode ? (typeof t === 'function' ? t('btn_light') : '☀️ Light') : (typeof t === 'function' ? t('btn_dark') : '🌙 Dark');
  }

  function toggleDarkMode() {
    isDarkMode = !isDarkMode;
    localStorage.setItem('sy_dark_mode', isDarkMode ? 'on' : 'off');
    applyDarkMode();
    renderChart();
    if (typeof computePortfolioStats === 'function') {
      renderAllocationAndRisk(computePortfolioStats());
    }
  }

  // ===== v6.4 TRUE DUAL-WALLET ISOLATION (PAPER WALLET vs REAL/BROKER WALLET) =====
  function getPortfolioMode() {
    return activeWalletMode === 'REAL' ? 'REAL' : 'PAPER';
  }

  function updatePortfolioModeUI() {
    const mode = getPortfolioMode();
    const isReal = mode === 'REAL';
    const btn = document.getElementById('portfolioModeBtn');
    if (btn) {
      btn.textContent = isReal ? (typeof t === 'function' ? t('mode_real') : '💎 Real Mode') : (typeof t === 'function' ? t('mode_paper') : '🧪 Paper Mode');
      btn.classList.toggle('mode-real', isReal);
      btn.classList.toggle('mode-paper', !isReal);
    }
    const wsP = document.getElementById('walletSwitchPaper');
    const wsR = document.getElementById('walletSwitchReal');
    if (wsP) wsP.classList.toggle('active', !isReal);
    if (wsR) wsR.classList.toggle('active', isReal);

    const heroEl = document.getElementById('heroCard');
    if (heroEl) heroEl.classList.toggle('hero-real', isReal);
    const heroLbl = document.getElementById('heroModeLabel');
    if (heroLbl) {
      heroLbl.textContent = isReal
        ? (typeof t === 'function' ? t('hero_label_real') : '💎 Real / Broker Wallet • Isolated Live Tracking')
        : (typeof t === 'function' ? t('hero_label') : '30-Day Smart Compounding Mission • Live Portfolio Value');
    }
    const syncB = document.getElementById('syncBadge');
    if (syncB && userProfile) {
      syncB.textContent = (isReal ? '💎 Real: @' : '🧪 Paper: @') + userProfile.username;
    }

    // Show helpful empty-wallet banner when Real Wallet has no holdings/cash yet
    const emptyBan = document.getElementById('realEmptyBanner');
    if (emptyBan) {
      const hasHold = Object.values((stateData && stateData.holdings) || {}).some(h => h && Number(h.qty || 0) > 0);
      const hasCash = Number((stateData && stateData.cash) || 0) > 0;
      emptyBan.style.display = (isReal && !hasHold && !hasCash) ? 'block' : 'none';
    }
  }

  async function switchWalletMode(nextMode) {
    const target = String(nextMode || 'PAPER').toUpperCase() === 'REAL' ? 'REAL' : 'PAPER';
    if (target === activeWalletMode) return;
    activeWalletMode = target;
    localStorage.setItem('sy_wallet_mode', activeWalletMode);
    loadChatHistoryForWallet();
    renderChatMessages();
    updatePortfolioModeUI();
    showToast(
      activeWalletMode === 'REAL'
        ? '💎 Switched to Real / Broker Wallet (Paper ₹10,000 stays safe & separate!)'
        : '🧪 Switched to Paper Wallet (Virtual Practice)',
      'info'
    );
    await refreshAll(false);
    // Persist user's last viewed wallet preference silently
    callAutopilotApi({ mode: 'set_portfolio_mode', portfolio_mode: activeWalletMode }, 10000).catch(() => {});
  }

  async function togglePortfolioMode() {
    await switchWalletMode(getPortfolioMode() === 'REAL' ? 'PAPER' : 'REAL');
  }

  // ===== v6.0 XIRR & CAPITAL DEPOSIT / WITHDRAW =====
  function computeXIRR(baseInitCap, cashFlows, currentVal, logs) {
    try {
      const nowMs = Date.now();
      let startMs = nowMs - 30 * 86400000;
      if (Array.isArray(logs) && logs.length) {
        const oldest = logs[logs.length - 1];
        if (oldest && oldest.created_at) {
          const t = new Date(oldest.created_at).getTime();
          if (!isNaN(t) && t < nowMs) startMs = t;
        }
      }
      const flows = [{ t: startMs, amt: -Math.abs(baseInitCap || 10000) }];
      for (const cf of (cashFlows || [])) {
        const a = Number(cf && cf.amount_inr || 0);
        if (a <= 0) continue;
        const dt = cf.date ? new Date(cf.date).getTime() : nowMs;
        flows.push({ t: isNaN(dt) ? nowMs : dt, amt: cf.type === 'DEPOSIT' ? -a : a });
      }
      flows.push({ t: nowMs, amt: Math.max(0, Number(currentVal || 0)) });

      const totalDays = Math.max(1, (nowMs - startMs) / 86400000);
      const netIn = flows.slice(0, -1).reduce((s, f) => s - f.amt, 0);
      if (netIn <= 0) return 0;
      const simpleRet = (currentVal - netIn) / netIn;
      if (totalDays < 5) {
        return Math.max(-99, Math.min(300, simpleRet * 100));
      }

      // Newton-Raphson XIRR solver
      let rate = Math.max(-0.85, Math.min(2.5, simpleRet * (365 / totalDays)));
      const t0 = flows[0].t;
      for (let iter = 0; iter < 35; iter++) {
        let f = 0, df = 0;
        for (const fl of flows) {
          const yrs = (fl.t - t0) / (365 * 86400000);
          const denom = Math.pow(1 + rate, yrs);
          if (!isFinite(denom) || denom <= 0) break;
          f += fl.amt / denom;
          df -= (yrs * fl.amt) / (denom * (1 + rate));
        }
        if (Math.abs(f) < 1e-4) break;
        if (!df || !isFinite(df)) break;
        const nextR = rate - f / df;
        if (!isFinite(nextR) || nextR <= -0.99 || nextR > 10) break;
        rate = nextR;
      }
      return Math.max(-99, Math.min(500, rate * 100));
    } catch (_) {
      return 0;
    }
  }

  async function submitCapitalFlow() {
    if (hasUserPin() && !isAdminUnlocked) { requireAdmin(() => submitCapitalFlow()); return; }
    const type = document.getElementById('cfType').value;
    const amount_inr = Number(document.getElementById('cfAmount').value || 0);
    const note = (document.getElementById('cfNote').value || '').trim();
    const msgEl = document.getElementById('cfMsg');
    if (amount_inr < 100) {
      msgEl.style.color = '#dc2626';
      msgEl.textContent = '⚠️ কমপক্ষে ₹100 দিন।';
      return;
    }
    const btn = document.getElementById('cfSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ সেভ হচ্ছে...';
    msgEl.textContent = '';
    try {
      const data = await callAutopilotApi({ mode: 'capital_flow', flow_type: type, amount_inr, note }, 18000);
      msgEl.style.color = '#15803d';
      msgEl.textContent = '✅ ' + (type === 'DEPOSIT' ? 'ডিপোজিট' : 'উইথড্র') + ' সেভ হয়েছে! নতুন ক্যাশ: ' + fmt(data.cash);
      document.getElementById('cfAmount').value = '';
      document.getElementById('cfNote').value = '';
      await refreshAll(false);
    } catch (e) {
      msgEl.style.color = '#dc2626';
      msgEl.textContent = '❌ ' + e.message;
    } finally {
      btn.disabled = false;
      btn.textContent = '💾 ক্যাপিটাল এন্ট্রি সেভ করুন';
    }
  }

  function renderCashFlowHistory(st) {
    const box = document.getElementById('cfHistoryBox');
    if (!box) return;
    const flows = Array.isArray(st.cashFlows) ? st.cashFlows : [];
    if (!flows.length) {
      box.innerHTML = '<div style="color:var(--muted);">নেট ইনভেস্টেড মূলধন: <b>' + fmt(st.initCap) + '</b> • এখনও কোনো অতিরিক্ত ডিপোজিট/উইথড্র এন্ট্রি নেই।</div>';
      return;
    }
    const items = [...flows].reverse().slice(0, 6).map(f => {
      const dt = f.date ? new Date(f.date).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }) : '';
      const isDep = f.type === 'DEPOSIT';
      return '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border);">' +
        '<span><span class="tag ' + (isDep ? 'tag-buy' : 'tag-sell') + '">' + (isDep ? 'ডিপোজিট' : 'উইথড্র') + '</span> ' + escapeHtml(f.note || '') + ' <small style="color:var(--muted);">(' + dt + ')</small></span>' +
        '<b style="color:' + (isDep ? '#15803d' : '#b91c1c') + ';">' + (isDep ? '+' : '-') + fmt(f.amount_inr) + '</b>' +
      '</div>';
    }).join('');
    box.innerHTML = '<div style="margin-bottom:5px;color:var(--muted);">নেট ইনভেস্টেড মূলধন: <b>' + fmt(st.initCap) + '</b> (শুরুর ' + fmt(st.baseInitCap) + ' + ক্যাশ ফ্লো)</div>' + items;
  }

  // ===== v6.0 ALLOCATION DONUT + RISK METER + AI HEALTH SCORE =====
  function renderAllocationAndRisk(st) {
    let eqVal = 0, goldVal = 0, cryVal = 0;
    let maxSinglePct = 0, maxSingleName = '';
    const total = Math.max(1, st.total);
    let holdingsCount = 0;

    for (const [id, h] of Object.entries(st.hold || {})) {
      if (!h || !h.qty) continue;
      holdingsCount++;
      const info = ASSETS[id] || { name: id, taxCat: 'EQUITY', isCrypto: false };
      const p = st.snap[id] && st.snap[id].price;
      const v = p ? h.qty * p : Number(h.investedINR || 0);
      const pct = (v / total) * 100;
      if (pct > maxSinglePct) { maxSinglePct = pct; maxSingleName = info.name; }
      if (info.isCrypto || info.taxCat === 'CRYPTO') cryVal += v;
      else if (info.taxCat === 'GOLD') goldVal += v;
      else eqVal += v;
    }

    const cashVal = Math.max(0, st.cash);
    const eqPct = (eqVal / total) * 100;
    const goldPct = (goldVal / total) * 100;
    const cryPct = (cryVal / total) * 100;
    const cashPct = (cashVal / total) * 100;

    // Risk score (0 = safest, 100 = highest risk)
    let riskScore = Math.round(eqPct * 0.45 + goldPct * 0.2 + cryPct * 1.45 + Math.max(0, maxSinglePct - 25) * 1.2);
    riskScore = Math.max(5, Math.min(98, riskScore));

    // AI Health score (0-100)
    let health = 72;
    if (holdingsCount >= 3) health += 10;
    else if (holdingsCount === 0) health -= 12;
    if (goldPct >= 8 && goldPct <= 35) health += 8;
    if (cashPct >= 5 && cashPct <= 30) health += 6;
    if (cryPct > 18) health -= 18;
    if (maxSinglePct > 30) health -= 14;
    if (st.diffPct > 0) health += 4;
    health = Math.max(25, Math.min(98, Math.round(health)));

    const healthBadge = document.getElementById('aiHealthBadge');
    if (healthBadge) healthBadge.textContent = '🤖 AI হেলথ স্কোর: ' + health + '/100';

    const riskLbl = document.getElementById('riskMeterLabel');
    const riskMrk = document.getElementById('riskMeterMarker');
    if (riskMrk) riskMrk.style.left = riskScore + '%';
    if (riskLbl) {
      if (riskScore < 35) { riskLbl.textContent = 'নিরাপদ (Low Risk • ' + riskScore + ')'; riskLbl.style.color = '#15803d'; }
      else if (riskScore < 65) { riskLbl.textContent = 'ভারসাম্যপূর্ণ (Balanced • ' + riskScore + ')'; riskLbl.style.color = '#d97706'; }
      else { riskLbl.textContent = 'উচ্চ ঝুঁকি (High Risk • ' + riskScore + ')'; riskLbl.style.color = '#dc2626'; }
    }

    const listEl = document.getElementById('allocBreakdownList');
    if (listEl) {
      const rows = [
        ['#10b981', '📈 ইক্যুইটি ও স্টক', eqVal, eqPct],
        ['#f59e0b', '🥇 গোল্ড / সিলভার হেজ', goldVal, goldPct],
        ['#8b5cf6', '₿ ক্রিপ্টো', cryVal, cryPct],
        ['#3b82f6', '💵 হাতে নগদ (Cash)', cashVal, cashPct]
      ];
      listEl.innerHTML = rows.map(r =>
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + r[0] + ';margin-right:6px;"></span>' + r[1] + '</span>' +
          '<b>' + fmt(r[2]) + ' (' + r[3].toFixed(1) + '%)</b>' +
        '</div>'
      ).join('');
    }

    const warnEl = document.getElementById('allocWarningBox');
    if (warnEl) {
      const warns = [];
      if (cryPct > 15) warns.push('⚠️ ক্রিপ্টো এক্সপোজার ' + cryPct.toFixed(1) + '% (নিরাপদ সীমা ≤ ১৫%)—লাভ থাকলে কিছুটা রিব্যালেন্স করুন।');
      if (maxSinglePct > 28) warns.push('⚠️ ' + maxSingleName + '-এ একা ' + maxSinglePct.toFixed(1) + '% টাকা আছে—অন্য অ্যাসেটে ডাইভার্সিফাই করা নিরাপদ।');
      if (cashPct > 60) warns.push('💡 হাতে ' + cashPct.toFixed(1) + '% ক্যাশ পড়ে আছে—Buy on Dip বা Smart SIP-এ কাজে লাগাতে পারেন।');
      if (!warns.length) warns.push('✅ আপনার পোর্টফোলিও অ্যালোকেশন ও রিস্ক ব্যালেন্স সুন্দর অবস্থানে আছে।');
      warnEl.innerHTML = warns.join('<br>');
    }

    if (typeof Chart !== 'undefined') {
      const ctx = document.getElementById('allocationChart');
      if (ctx) {
        if (allocChartInstance) allocChartInstance.destroy();
        allocChartInstance = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: ['ইক্যুইটি', 'গোল্ড/সিলভার', 'ক্রিপ্টো', 'ক্যাশ'],
            datasets: [{
              data: [eqVal, goldVal, cryVal, cashVal],
              backgroundColor: ['#10b981', '#f59e0b', '#8b5cf6', '#3b82f6'],
              borderColor: isDarkMode ? '#111827' : '#ffffff',
              borderWidth: 2
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '64%',
            plugins: { legend: { display: false } }
          }
        });
      }
    }
  }

  // ===== v6.0 STRATEGY BACKTESTING LAB =====
  async function runStrategyBacktest() {
    const asset_id = document.getElementById('btAsset').value || 'nifty';
    const range = document.getElementById('btRange').value || '6mo';
    const capital = Number(document.getElementById('btCapital').value || 10000);
    const btn = document.getElementById('btRunBtn');
    const msg = document.getElementById('btStatusMsg');
    const wrap = document.getElementById('btResultsWrap');

    btn.disabled = true;
    btn.textContent = '⏳ আসল মার্কেট ডেটা এনে ব্যাকটেস্ট চলছে...';
    msg.textContent = '';
    try {
      const data = await callAutopilotApi({
        mode: 'backtest_strategy',
        asset_id,
        range,
        capital
      }, 28000);
      wrap.style.display = 'block';
      const s = data.summary || {};
      const best = s.winner || 'Buy on Dip + Profit Lock';
      msg.style.color = '#15803d';
      msg.textContent = '✅ ' + escapeHtml(data.asset_name || asset_id) + ' (' + data.days + ' ট্রেডিং দিন) — সেরা স্ট্র্যাটেজি: ' + best;

      const cards = [
        { k: 'dip', title: '📉 Buy on Dip + Profit Lock', d: s.dip_strategy || {} },
        { k: 'sip', title: '📅 Smart SIP', d: s.smart_sip || {} },
        { k: 'bh',  title: '📦 Buy & Hold', d: s.buy_hold || {} }
      ];
      document.getElementById('btMetricsGrid').innerHTML = cards.map(c => {
        const isWin = best === c.title.replace(/^[^\s]+\s/, '');
        const ret = Number(c.d.return_pct || 0);
        return '<div class="bt-card ' + (isWin ? 'winner' : '') + '">' +
          '<small>' + c.title + (isWin ? ' 🏆' : '') + '</small>' +
          '<strong style="color:' + (ret >= 0 ? '#15803d' : '#b91c1c') + ';">' + fmt(c.d.final_value || capital) + ' (' + (ret >= 0 ? '+' : '') + ret.toFixed(2) + '%)</strong>' +
          '<div style="font-size:11px;color:var(--muted);margin-top:3px;">Max Drawdown: -' + Number(c.d.max_drawdown_pct || 0).toFixed(1) + '% • ট্রেড: ' + (c.d.trades || 0) + '</div>' +
        '</div>';
      }).join('');

      if (typeof Chart !== 'undefined') {
        const ctx = document.getElementById('backtestChart');
        if (backtestChartInstance) backtestChartInstance.destroy();
        const tickColor = isDarkMode ? '#94a3b8' : '#64748b';
        const gridColor = isDarkMode ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.07)';
        backtestChartInstance = new Chart(ctx, {
          type: 'line',
          data: {
            labels: data.labels || [],
            datasets: [
              { label: 'Buy on Dip + Profit Lock', data: data.curves?.dip || [], borderColor: '#10b981', borderWidth: 2.3, tension: 0.25, pointRadius: 0 },
              { label: 'Smart SIP', data: data.curves?.sip || [], borderColor: '#3b82f6', borderWidth: 2, borderDash: [4, 3], tension: 0.25, pointRadius: 0 },
              { label: 'Buy & Hold', data: data.curves?.buy_hold || [], borderColor: '#f59e0b', borderWidth: 1.8, tension: 0.25, pointRadius: 0 }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: true, labels: { color: tickColor, boxWidth: 12, font: { size: 11 } } } },
            scales: {
              x: { ticks: { color: tickColor, maxTicksLimit: 7 }, grid: { color: gridColor } },
              y: { ticks: { color: tickColor, callback: v => '₹' + Math.round(v).toLocaleString('en-IN') }, grid: { color: gridColor } }
            }
          }
        });
      }
    } catch (e) {
      msg.style.color = '#dc2626';
      msg.textContent = '❌ ব্যাকটেস্ট এরর: ' + e.message;
    } finally {
      btn.disabled = false;
      btn.textContent = '▶️ আসল হিস্টোরিক্যাল ডেটায় ব্যাকটেস্ট চালাও';
    }
  }

  // ===== v6.0 GOAL & SIP CALCULATOR =====
  function calculateGoalSip() {
    const out = document.getElementById('goalSipOutput');
    if (!out) return;
    const target = Math.max(1000, Number(document.getElementById('goalTarget')?.value || 100000));
    const years = Math.max(0.5, Number(document.getElementById('goalYears')?.value || 2));
    const annualRet = Math.max(1, Number(document.getElementById('goalReturn')?.value || 14));
    const current = Math.max(0, Number(document.getElementById('goalCurrent')?.value || 0));

    const n = Math.round(years * 12);
    const r = (annualRet / 100) / 12;
    const fvCurrent = current * Math.pow(1 + r, n);
    const gap = Math.max(0, target - fvCurrent);
    const sip = gap > 0 ? (gap * r) / (Math.pow(1 + r, n) - 1) : 0;
    const totalSipInvested = sip * n;
    const totalInvested = current + totalSipInvested;
    const estGain = Math.max(0, target - totalInvested);
    const achievedPct = Math.min(100, Math.round((current / target) * 100));

    out.innerHTML =
      '<div style="display:flex;justify-content:space-between;font-size:13.5px;"><span>প্রতি মাসে প্রয়োজনীয় SIP:</span><strong style="font-size:17px;color:#0f766e;">' + fmt(Math.ceil(sip)) + ' / মাস</strong></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-top:5px;"><span>মোট সময়: <b>' + n + ' মাস</b> • মোট জমা: <b>' + fmt(totalInvested) + '</b></span><span>আনুমানিক কম্পাউন্ড লাভ: <b style="color:#15803d;">+' + fmt(estGain) + '</b></span></div>' +
      '<div style="margin-top:8px;height:8px;background:rgba(15,23,42,0.12);border-radius:99px;overflow:hidden;"><div style="height:100%;width:' + achievedPct + '%;background:#10b981;border-radius:99px;"></div></div>' +
      '<small style="display:block;margin-top:4px;font-size:11.5px;">বর্তমান অগ্রগতি: ' + achievedPct + '% (আপনার বর্তমান ' + fmt(current) + ' টাকা ' + years + ' বছরে ~' + fmt(fvCurrent) + ' হতে পারে)</small>';
  }

  // ===== v6.0 GROWW / BINANCE CSV AUTO-IMPORT =====
  function parseCsvLine(line) {
    const out = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function matchAssetFromCsvSymbol(raw) {
    const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const map = {
      NIFTYBEES: 'nifty', NIFTY50: 'nifty', GOLDBEES: 'gold', SILVERBEES: 'silver',
      TCS: 'tcs', HDFCBANK: 'hdfc', HDFC: 'hdfc', RELIANCE: 'reliance', INFY: 'infy', INFOSYS: 'infy',
      ICICIBANK: 'icici', ICICI: 'icici', SBIN: 'sbi', SBI: 'sbi',
      JWL: 'jwl', JUPITERWAGONS: 'jwl', JUPITER: 'jwl',
      OLAELEC: 'olaelec', OLAELECTRIC: 'olaelec', OLAELECTRICMOBILITY: 'olaelec', OLA: 'olaelec',
      BTCUSDT: 'btc', BTCINR: 'btc', BTC: 'btc', ETHUSDT: 'eth', ETHINR: 'eth', ETH: 'eth',
      SOLUSDT: 'sol', SOLINR: 'sol', SOL: 'sol'
    };
    if (map[s]) return map[s];
    for (const [id, info] of Object.entries(ASSETS)) {
      const sym = String(info.symbol || '').toUpperCase().replace(/\.(NS|BO)|-INR|USDT/g, '').replace(/[^A-Z0-9]/g, '');
      if (s === id.toUpperCase() || (sym && s.startsWith(sym))) return id;
    }
    return '';
  }

  function handleCsvFileSelect(ev) {
    const file = ev.target && ev.target.files && ev.target.files[0];
    const msg = document.getElementById('csvMsg');
    const wrap = document.getElementById('csvPreviewWrap');
    parsedCsvTrades = [];
    if (!file) { wrap.style.display = 'none'; return; }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '').replace(/^\uFEFF/, '');
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length < 2) throw new Error('CSV ফাইলে কোনো ট্রেড ডেটা নেই।');
        const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase());
        const findCol = (pats) => headers.findIndex(h => pats.some(p => h.includes(p)));

        const idxSym = findCol(['symbol', 'stock', 'market', 'pair', 'asset', 'scrip', 'coin']);
        const idxSide = findCol(['type', 'side', 'action', 'buy/sell', 'order type']);
        const idxQty = findCol(['qty', 'quantity', 'executed', 'amount', 'units']);
        const idxPrice = findCol(['price', 'rate', 'avg']);
        const idxTotal = findCol(['total', 'value', 'net', 'inr']);
        const brokerSel = document.getElementById('csvBrokerType').value;

        for (let i = 1; i < Math.min(lines.length, 105); i++) {
          const cols = parseCsvLine(lines[i]);
          const rawSym = idxSym >= 0 ? cols[idxSym] : cols[0];
          const asset_id = matchAssetFromCsvSymbol(rawSym);
          if (!asset_id) continue;
          const rawSide = String(idxSide >= 0 ? cols[idxSide] : 'BUY').toUpperCase();
          const action = rawSide.includes('SELL') ? 'SELL' : 'BUY';
          const qty = Math.abs(parseFloat(String(idxQty >= 0 ? cols[idxQty] : '0').replace(/[^0-9.\-]/g, '')) || 0);
          let price = Math.abs(parseFloat(String(idxPrice >= 0 ? cols[idxPrice] : '0').replace(/[^0-9.\-]/g, '')) || 0);
          let total = Math.abs(parseFloat(String(idxTotal >= 0 ? cols[idxTotal] : '0').replace(/[^0-9.\-]/g, '')) || 0);

          const isCrypto = ASSETS[asset_id].isCrypto;
          if (isCrypto && String(rawSym).toUpperCase().includes('USDT')) {
            price = price * USD_RATE;
            total = total * USD_RATE;
          }
          if (total <= 0 && qty > 0 && price > 0) total = qty * price;
          if (total <= 0) continue;

          const broker = brokerSel === 'AUTO' ? ASSETS[asset_id].broker : brokerSel;
          parsedCsvTrades.push({
            broker,
            action,
            asset_id,
            qty: qty > 0 ? qty : undefined,
            price: price > 0 ? Math.round(price * 100) / 100 : undefined,
            amount_inr: Math.round(total * 100) / 100
          });
        }

        if (!parsedCsvTrades.length) {
          wrap.style.display = 'none';
          msg.style.color = '#dc2626';
          msg.textContent = '⚠️ CSV থেকে মিলে যাওয়া কোনো ট্রেড পাওয়া যায়নি। নিশ্চিত করুন ফাইলে Symbol, Type (BUY/SELL), Quantity, Price কলাম আছে এবং অ্যাসেটটি তালিকায় যোগ করা আছে।';
          return;
        }
        msg.textContent = '';
        wrap.style.display = 'block';
        document.getElementById('csvPreviewCount').textContent = '✅ ' + parsedCsvTrades.length + 'টি ট্রেড শনাক্ত হয়েছে (প্রিভিউ):';
        document.getElementById('csvPreviewBody').innerHTML = parsedCsvTrades.slice(0, 25).map(t =>
          '<tr><td>' + escapeHtml(t.broker) + '</td><td><span class="tag ' + (t.action === 'BUY' ? 'tag-buy' : 'tag-sell') + '">' + t.action + '</span></td><td><b>' + escapeHtml(ASSETS[t.asset_id].name) + '</b></td><td>' + (t.qty ? Number(t.qty).toFixed(4) : 'অটো') + '</td><td><b>' + fmt(t.amount_inr) + '</b></td></tr>'
        ).join('');
      } catch (e) {
        wrap.style.display = 'none';
        msg.style.color = '#dc2626';
        msg.textContent = '❌ CSV পড়তে সমস্যা: ' + e.message;
      }
    };
    reader.readAsText(file);
  }

  async function submitBulkCsvImport() {
    if (!parsedCsvTrades.length) return;
    if (hasUserPin() && !isAdminUnlocked) { requireAdmin(() => submitBulkCsvImport()); return; }
    const btn = document.getElementById('csvImportBtn');
    const msg = document.getElementById('csvMsg');
    btn.disabled = true;
    btn.textContent = '⏳ বাল্ক ইমপোর্ট হচ্ছে...';
    msg.textContent = '';
    try {
      const res = await callAutopilotApi({ mode: 'bulk_csv_sync', trades: parsedCsvTrades }, 25000);
      msg.style.color = '#15803d';
      msg.textContent = '✅ সফলভাবে ' + (res.imported_count || parsedCsvTrades.length) + 'টি ট্রেড পোর্টফোলিও ও পাসবুকে সিঙ্ক হয়েছে!';
      parsedCsvTrades = [];
      document.getElementById('csvPreviewWrap').style.display = 'none';
      document.getElementById('csvFileInput').value = '';
      await refreshAll(true);
    } catch (e) {
      msg.style.color = '#dc2626';
      msg.textContent = '❌ ইমপোর্ট এরর: ' + e.message;
    } finally {
      btn.disabled = false;
      btn.textContent = '📥 সব ট্রেড SafeYield-এ ইমপোর্ট করুন';
    }
  }

  // ===== v6.0 BINANCE READ-ONLY API SYNC =====
  function updateBinanceRoUI() {
    const stEl = document.getElementById('binanceRoStatus');
    if (!stEl) return;
    const ro = stateData && stateData.profile && stateData.profile.binance_ro;
    if (ro && ro.configured) {
      stEl.style.color = '#15803d';
      stEl.textContent = '✅ Binance Read-Only API সংযুক্ত (Key: ' + (ro.key_hint || '****') + ')';
    } else {
      stEl.style.color = 'var(--muted)';
      stEl.textContent = 'স্ট্যাটাস: কনফিগার করা নেই';
    }
  }

  async function saveBinanceReadOnly() {
    const api_key = (document.getElementById('binApiKey').value || '').trim();
    const api_secret = (document.getElementById('binApiSecret').value || '').trim();
    const msg = document.getElementById('binSyncMsg');
    if (api_key.length < 16 || api_secret.length < 16) {
      msg.style.color = '#dc2626';
      msg.textContent = '⚠️ সঠিক Binance Read-Only API Key ও Secret Key দিন।';
      return;
    }
    const btn = document.getElementById('binSaveBtn');
    btn.disabled = true;
    msg.textContent = '';
    try {
      const res = await callAutopilotApi({ mode: 'save_binance_ro', api_key, api_secret }, 18000);
      if (!stateData.profile || typeof stateData.profile !== 'object') stateData.profile = {};
      stateData.profile.binance_ro = res.binance_ro || { configured: true };
      document.getElementById('binApiKey').value = '';
      document.getElementById('binApiSecret').value = '';
      updateBinanceRoUI();
      msg.style.color = '#15803d';
      msg.textContent = '✅ Binance Read-Only API Key সুরক্ষিতভাবে সেভ হয়েছে। এখন সিঙ্ক বাটনে চাপুন।';
    } catch (e) {
      msg.style.color = '#dc2626';
      msg.textContent = '❌ ' + e.message;
    } finally {
      btn.disabled = false;
    }
  }

  async function syncBinanceReadOnlyNow() {
    const btn = document.getElementById('binSyncBtn');
    const msg = document.getElementById('binSyncMsg');
    btn.disabled = true;
    btn.textContent = '⏳ Binance থেকে লাইভ ব্যালেন্স আনা হচ্ছে...';
    msg.textContent = '';
    try {
      const res = await callAutopilotApi({ mode: 'sync_binance_ro' }, 22000);
      msg.style.color = '#15803d';
      msg.textContent = '✅ ' + (res.message_bn || 'Binance স্পট ব্যালেন্স সিঙ্ক সম্পন্ন!');
      await refreshAll(true);
    } catch (e) {
      msg.style.color = '#dc2626';
      msg.textContent = '❌ ' + e.message;
    } finally {
      btn.disabled = false;
      btn.textContent = '🔄 Binance স্পট ব্যালেন্স অটো-সিঙ্ক করুন';
    }
  }

  // ===== v6.0 TELEGRAM DIP & PROFIT-LOCK ALERTS =====
  function openAlertsModal() {
    const tg = (stateData && stateData.profile && stateData.profile.telegram) || {};
    document.getElementById('tgBotToken').value = '';
    document.getElementById('tgBotToken').placeholder = tg.configured ? 'সংরক্ষিত আছে (বদলাতে চাইলে নতুন টোকেন দিন)' : 'যেমন: 7123456:AAH...';
    document.getElementById('tgChatId').value = tg.chat_id || '';
    document.getElementById('tgRsiBelow').value = String(tg.rsi_below ?? 40);
    document.getElementById('tgDipPct').value = String(tg.dip_pct ?? 3);
    document.getElementById('tgProfitPct').value = String(tg.profit_pct ?? 10);
    document.getElementById('tgEnabled').checked = tg.enabled !== false;
    setAuthMsg('tgMsg', tg.configured ? '✅ Telegram অ্যালার্ট কনফিগার করা আছে।' : '', false);
    document.getElementById('alertsModal').classList.add('open');
  }

  function closeAlertsModal() {
    document.getElementById('alertsModal').classList.remove('open');
  }

  async function saveTelegramAlerts() {
    const bot_token = (document.getElementById('tgBotToken').value || '').trim();
    const chat_id = (document.getElementById('tgChatId').value || '').trim();
    const rsi_below = Number(document.getElementById('tgRsiBelow').value || 40);
    const dip_pct = Number(document.getElementById('tgDipPct').value || 3);
    const profit_pct = Number(document.getElementById('tgProfitPct').value || 10);
    const enabled = document.getElementById('tgEnabled').checked;
    if (!chat_id) { setAuthMsg('tgMsg', '⚠️ Telegram Chat ID দিন।', true); return; }

    const btn = document.getElementById('tgSaveBtn');
    btn.disabled = true;
    try {
      const res = await callAutopilotApi({
        mode: 'save_alert_config',
        bot_token: bot_token || undefined,
        chat_id, rsi_below, dip_pct, profit_pct, enabled
      }, 16000);
      if (!stateData.profile || typeof stateData.profile !== 'object') stateData.profile = {};
      stateData.profile.telegram = res.telegram || { configured: true, chat_id, rsi_below, dip_pct, profit_pct, enabled };
      document.getElementById('tgBotToken').value = '';
      setAuthMsg('tgMsg', '✅ Telegram অ্যালার্ট সেটিংস সেভ হয়েছে!', false);
    } catch (e) {
      setAuthMsg('tgMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
    }
  }

  async function testTelegramAlert() {
    const btn = document.getElementById('tgTestBtn');
    btn.disabled = true;
    setAuthMsg('tgMsg', '⏳ টেস্ট মেসেজ পাঠানো হচ্ছে...', false);
    try {
      await callAutopilotApi({ mode: 'test_telegram_alert' }, 16000);
      setAuthMsg('tgMsg', '✅ আপনার Telegram-এ টেস্ট নোটিফিকেশন পাঠানো হয়েছে—চেক করুন!', false);
    } catch (e) {
      setAuthMsg('tgMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
    }
  }

  async function checkTelegramAlertsNow() {
    const btn = document.getElementById('tgCheckNowBtn');
    btn.disabled = true;
    setAuthMsg('tgMsg', '⏳ লাইভ মার্কেট ও পোর্টফোলিও চেক হচ্ছে...', false);
    try {
      const res = await callAutopilotApi({ mode: 'check_alerts_now' }, 22000);
      setAuthMsg('tgMsg', '✅ ' + (res.message_bn || 'অ্যালার্ট চেক সম্পন্ন!'), false);
    } catch (e) {
      setAuthMsg('tgMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
    }
  }


  // ===== v6.3 FLOATING TOAST NOTIFICATIONS =====
  let toastTimer = null;
  function showToast(msg, kind = 'info') {
    const el = document.getElementById('syToast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'sy-toast show' + (kind === 'ok' ? ' ok' : (kind === 'err' ? ' err' : ''));
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3400);
  }

  // ===== v6.3 BEGINNER QUICK LEARN GLOSSARY =====
  let activeLearnKey = '';
  function showLearnTip(key) {
    const box = document.getElementById('learnTipAnswer');
    if (!box) return;
    if (activeLearnKey === key && box.style.display === 'block') {
      box.style.display = 'none';
      activeLearnKey = '';
      return;
    }
    activeLearnKey = key;
    box.textContent = (typeof t === 'function') ? t(key) : key;
    box.style.display = 'block';
  }

  // ===== v6.3 CLEAR DEPOSIT & WITHDRAW BUTTONS + QUICK MODAL =====
  let modalCashType = 'DEPOSIT';

  function selectWalletCashType(type) {
    const isDep = type !== 'WITHDRAW';
    const hid = document.getElementById('cfType');
    if (hid) hid.value = isDep ? 'DEPOSIT' : 'WITHDRAW';
    const bDep = document.getElementById('cfBtnDeposit');
    const bWd = document.getElementById('cfBtnWithdraw');
    if (bDep) bDep.classList.toggle('active', isDep);
    if (bWd) bWd.classList.toggle('active', !isDep);
    const sub = document.getElementById('cfSubmitBtn');
    if (sub) {
      sub.textContent = isDep ? '➕ Confirm Deposit' : '➖ Confirm Withdraw';
      sub.style.background = isDep
        ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
        : 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)';
    }
  }

  function setWalletCashAmt(val) {
    const inp = document.getElementById('cfAmount');
    if (inp) inp.value = String(val);
  }

  function openCashFlowModal(type = 'DEPOSIT') {
    if (hasUserPin() && !isAdminUnlocked) { requireAdmin(() => openCashFlowModal(type)); return; }
    selectModalCashType(type);
    const availEl = document.getElementById('modalAvailCash');
    if (availEl) availEl.textContent = fmt(Number(stateData.cash || 0));
    const amtEl = document.getElementById('mcfAmount');
    const noteEl = document.getElementById('mcfNote');
    if (amtEl) amtEl.value = '';
    if (noteEl) noteEl.value = '';
    setAuthMsg('mcfMsg', '', false);
    document.getElementById('cashFlowModal').classList.add('open');
    setTimeout(() => { if (amtEl) amtEl.focus(); }, 100);
  }

  function closeCashFlowModal() {
    document.getElementById('cashFlowModal').classList.remove('open');
  }

  function selectModalCashType(type) {
    modalCashType = type === 'WITHDRAW' ? 'WITHDRAW' : 'DEPOSIT';
    const isDep = modalCashType === 'DEPOSIT';
    const bDep = document.getElementById('mcfBtnDep');
    const bWd = document.getElementById('mcfBtnWd');
    if (bDep) bDep.classList.toggle('active', isDep);
    if (bWd) bWd.classList.toggle('active', !isDep);
    const sub = document.getElementById('mcfSubmitBtn');
    if (sub) {
      sub.textContent = isDep ? '➕ Confirm Deposit' : '➖ Confirm Withdraw';
      sub.style.background = isDep
        ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
        : 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)';
    }
  }

  async function submitModalCashFlow() {
    const amount_inr = Number(document.getElementById('mcfAmount').value || 0);
    const note = (document.getElementById('mcfNote').value || '').trim();
    if (amount_inr < 100) {
      setAuthMsg('mcfMsg', '⚠️ Please enter at least ₹100.', true);
      return;
    }
    const btn = document.getElementById('mcfSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Saving...';
    setAuthMsg('mcfMsg', '', false);
    try {
      const data = await callAutopilotApi({
        mode: 'capital_flow',
        flow_type: modalCashType,
        amount_inr,
        note: note || (modalCashType === 'DEPOSIT' ? 'Cash Deposit' : 'Profit Withdrawal')
      }, 18000);
      closeCashFlowModal();
      showToast('✅ ' + (modalCashType === 'DEPOSIT' ? 'Deposited ' : 'Withdrew ') + fmt(amount_inr) + ' • Cash: ' + fmt(data.cash), 'ok');
      await refreshAll(false);
    } catch (e) {
      setAuthMsg('mcfMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
      selectModalCashType(modalCashType);
    }
  }

  // ===== v6.3 AI CONTROL MODE (AI_AUTO vs AI_COPILOT) & BASELINE COMPARISON =====
  function getAiControlMode() {
    const m = stateData && stateData.profile && stateData.profile.ai_control_mode;
    return m === 'AI_COPILOT' ? 'AI_COPILOT' : 'AI_AUTO';
  }

  function updateAiControlModeUI() {
    const mode = getAiControlMode();
    const btn = document.getElementById('aiModePillBtn');
    if (btn) {
      btn.textContent = mode === 'AI_COPILOT'
        ? (typeof t === 'function' ? t('ai_copilot_badge') : '🧭 AI Co-Pilot')
        : (typeof t === 'function' ? t('ai_auto_badge') : '🤖 AI Sandbox');
      btn.classList.toggle('ai-mode-auto', mode === 'AI_AUTO');
      btn.classList.toggle('ai-mode-copilot', mode === 'AI_COPILOT');
    }
  }

  async function toggleAiControlMode() {
    const nextMode = getAiControlMode() === 'AI_AUTO' ? 'AI_COPILOT' : 'AI_AUTO';
    const label = nextMode === 'AI_AUTO' ? 'Full AI Sandbox (Auto-Manage Virtual Copy)' : 'AI Co-Pilot (Advice Only, Manual Control)';
    if (!confirm('Switch AI mode to: ' + label + '?')) return;
    try {
      await callAutopilotApi({ mode: 'set_ai_mode', ai_control_mode: nextMode }, 15000);
      if (!stateData.profile || typeof stateData.profile !== 'object') stateData.profile = {};
      stateData.profile.ai_control_mode = nextMode;
      updateAiControlModeUI();
      renderBaselineComparison(computePortfolioStats());
      showToast('✅ Switched to ' + label, 'ok');
    } catch (e) {
      showToast('❌ ' + e.message, 'err');
    }
  }

  function renderBaselineComparison(st) {
    const body = document.getElementById('baselineComparisonBody');
    if (!body) return;
    const prof = (stateData && stateData.profile) || {};
    const baseHold = prof.baseline_holdings;
    const baseCash = Number(prof.baseline_cash ?? 0);
    const hasBase = baseHold && typeof baseHold === 'object' && (Object.keys(baseHold).length > 0 || baseCash > 0);
    const aiModeTxt = getAiControlMode() === 'AI_COPILOT' ? '🧭 AI Co-Pilot (Advisor)' : '🤖 Full AI Sandbox';

    if (!hasBase) {
      body.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:#f8fafc;border:1px dashed #94a3b8;">' +
          '<div style="font-size:12.5px;color:var(--muted);">Import your existing broker holdings (Groww, Zerodha, Angel One, Binance) to see instant <b>AI Portfolio X-Ray</b> mistakes &amp; track <b>Old Portfolio vs AI Portfolio</b>.</div>' +
          '<button type="button" class="pill active" onclick="openOnboardingWizard(false)">🩺 Run Portfolio X-Ray</button>' +
        '</div>';
      return;
    }

    let oldVal = baseCash;
    for (const [id, h] of Object.entries(baseHold)) {
      if (!h || !h.qty) continue;
      const liveP = st.snap && st.snap[id] && st.snap[id].price;
      oldVal += liveP ? (Number(h.qty) * Number(liveP)) : Number(h.investedINR || 0);
    }
    const aiVal = st.total;
    const alpha = aiVal - oldVal;
    const alphaPct = oldVal > 0 ? (alpha / oldVal) * 100 : 0;
    const brokerName = prof.primary_broker || 'Broker';
    const xrayIssues = Array.isArray(prof.last_xray_issues) ? prof.last_xray_issues : [];

    body.innerHTML =
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<span class="tag tag-cat">🏦 ' + escapeHtml(brokerName) + ' Mirror</span>' +
        '<span class="tag tag-neut">' + aiModeTxt + '</span>' +
      '</div>' +
      '<div class="baseline-grid">' +
        '<div class="baseline-card">' +
          '<small>📌 Untouched Old Portfolio Today</small>' +
          '<strong>' + fmt(oldVal) + '</strong>' +
        '</div>' +
        '<div class="baseline-card ai-win">' +
          '<small>🤖 Current SafeYield AI Portfolio</small>' +
          '<strong style="color:#0d9488;">' + fmt(aiVal) + '</strong>' +
        '</div>' +
        '<div class="baseline-card">' +
          '<small>⚡ AI Difference (Alpha)</small>' +
          '<strong style="color:' + (alpha >= 0 ? '#15803d' : '#b91c1c') + ';">' + (alpha >= 0 ? '+' : '') + fmt(alpha) + ' (' + (alphaPct >= 0 ? '+' : '') + alphaPct.toFixed(2) + '%)</strong>' +
        '</div>' +
      '</div>' +
      (xrayIssues.length ? '<div style="margin-top:8px;font-size:12px;color:var(--muted);">🩺 <b>X-Ray Notes:</b> ' + escapeHtml(xrayIssues.slice(0, 2).join(' • ')) + '</div>' : '');
  }

  // ===== v6.3 4-STEP ONBOARDING WIZARD & INSTANT AI PORTFOLIO X-RAY =====
  let obStep = 1;
  let obStartType = 'EXISTING'; // 'EXISTING' | 'FRESH'
  let obAiMode = 'AI_AUTO'; // 'AI_AUTO' | 'AI_COPILOT'
  let obAutoPromptedOnce = false;
  let lastXraySummary = { score: 75, issues: [], fixes: [] };

  function maybePromptOnboarding() {
    if (obAutoPromptedOnce || activeWalletMode === 'REAL') return;
    const prof = (stateData && stateData.profile) || {};
    if (prof.onboarding_done) return;
    if (localStorage.getItem('sy_ob_skipped_' + (userProfile ? userProfile.username : '')) === '1') return;
    // Only auto-prompt brand new users with no trade history yet
    if (Array.isArray(logsData) && logsData.length === 0 && Object.keys(stateData.holdings || {}).length === 0) {
      obAutoPromptedOnce = true;
      openOnboardingWizard(true);
    }
  }

  function openOnboardingWizard(isAutoBoot = false) {
    obStep = 1;
    obStartType = 'EXISTING';
    obAiMode = getAiControlMode();
    selectObStartType('EXISTING');
    selectObAiMode(obAiMode);
    const list = document.getElementById('obHoldingsList');
    if (list) {
      list.innerHTML = '';
      // Only pre-populate from current holdings if user is already in Real Wallet; otherwise give clean starter rows so Paper holdings aren't accidentally copied into Real!
      const curH = (activeWalletMode === 'REAL' && stateData && stateData.holdings) ? stateData.holdings : {};
      const entries = Object.entries(curH).filter(([, h]) => h && h.qty > 0);
      if (entries.length) {
        entries.forEach(([id, h]) => {
          const avgP = h.qty > 0 ? Math.round((h.investedINR / h.qty) * 100) / 100 : 0;
          addObHoldingRow({ asset_id: id, qty: Number(h.qty).toFixed(4), price: avgP });
        });
      } else {
        addObHoldingRow({ asset_id: 'tcs', qty: '', price: '' });
        addObHoldingRow({ asset_id: 'nifty', qty: '', price: '' });
      }
    }
    setAuthMsg('obMsg', '', false);
    renderObStepUI();
    document.getElementById('onboardingModal').classList.add('open');
  }

  function closeOnboardingWizard() {
    document.getElementById('onboardingModal').classList.remove('open');
  }

  function skipOnboardingWizard() {
    if (userProfile && userProfile.username) {
      localStorage.setItem('sy_ob_skipped_' + userProfile.username, '1');
    }
    closeOnboardingWizard();
    showToast('You can open Portfolio X-Ray anytime from the 🩺 X-Ray button.', 'info');
  }

  function selectObStartType(type) {
    obStartType = type === 'FRESH' ? 'FRESH' : 'EXISTING';
    const c1 = document.getElementById('obChoiceExisting');
    const c2 = document.getElementById('obChoiceFresh');
    if (c1) c1.classList.toggle('selected', obStartType === 'EXISTING');
    if (c2) c2.classList.toggle('selected', obStartType === 'FRESH');
    const tw = document.getElementById('obTargetWallet');
    if (tw) tw.value = obStartType === 'EXISTING' ? 'REAL' : 'PAPER';
  }

  function selectObAiMode(mode) {
    obAiMode = mode === 'AI_COPILOT' ? 'AI_COPILOT' : 'AI_AUTO';
    const m1 = document.getElementById('obModeAuto');
    const m2 = document.getElementById('obModeCopilot');
    if (m1) m1.classList.toggle('selected', obAiMode === 'AI_AUTO');
    if (m2) m2.classList.toggle('selected', obAiMode === 'AI_COPILOT');
  }

  function addObHoldingRow(prefill = {}) {
    const list = document.getElementById('obHoldingsList');
    if (!list) return;
    const opts = Object.entries(ASSETS).map(([id, info]) =>
      '<option value="' + escapeHtml(id) + '"' + (prefill.asset_id === id ? ' selected' : '') + '>' + escapeHtml(info.name) + ' (' + escapeHtml(info.broker) + ')</option>'
    ).join('');
    const row = document.createElement('div');
    row.className = 'ob-holding-row';
    row.innerHTML =
      '<select class="ob-asset-sel" onchange="updateObHoldingsPreview()">' + opts + '</select>' +
      '<input type="number" class="ob-qty-inp" step="0.0001" min="0" placeholder="Qty (e.g. 5)" value="' + escapeHtml(prefill.qty ?? '') + '" oninput="updateObHoldingsPreview()" />' +
      '<input type="number" class="ob-price-inp" step="0.01" min="0" placeholder="Avg Price (₹)" value="' + escapeHtml(prefill.price ?? '') + '" oninput="updateObHoldingsPreview()" />' +
      '<button type="button" class="asset-del-btn" style="padding:5px 8px;" onclick="removeObHoldingRow(this)">✕</button>';
    list.appendChild(row);
    updateObHoldingsPreview();
  }

  function removeObHoldingRow(btn) {
    const row = btn && btn.closest('.ob-holding-row');
    if (row) row.remove();
    updateObHoldingsPreview();
  }

  function collectObHoldings() {
    const rows = document.querySelectorAll('#obHoldingsList .ob-holding-row');
    const map = {};
    let totalInv = 0;
    rows.forEach((r) => {
      const id = r.querySelector('.ob-asset-sel')?.value || '';
      const qty = Number(r.querySelector('.ob-qty-inp')?.value || 0);
      const price = Number(r.querySelector('.ob-price-inp')?.value || 0);
      if (!id || qty <= 0 || price <= 0) return;
      const inv = qty * price;
      if (!map[id]) map[id] = { qty: 0, investedINR: 0 };
      map[id].qty += qty;
      map[id].investedINR = Math.round((map[id].investedINR + inv) * 100) / 100;
      totalInv += inv;
    });
    return { holdings: map, totalInv: Math.round(totalInv * 100) / 100 };
  }

  function updateObHoldingsPreview() {
    const { holdings, totalInv } = collectObHoldings();
    const extra = Math.max(0, Number(document.getElementById('obExtraCash')?.value || 0));
    const el = document.getElementById('obHoldingsSummary');
    if (el) {
      const cnt = Object.keys(holdings).length;
      el.textContent = 'Detected: ' + cnt + ' holding(s) worth ' + fmt(totalInv) + ' + Extra Virtual Cash ' + fmt(extra) + ' = Total ' + fmt(totalInv + extra);
    }
  }

  function buildObXrayReport() {
    const issues = [];
    const fixes = [];
    let score = 78;

    if (obStartType === 'FRESH') {
      const freshCash = Math.max(1000, Number(document.getElementById('obFreshCash')?.value || 10000));
      score = 86;
      issues.push('No active holdings yet — 100% of ' + fmt(freshCash) + ' is currently sitting idle in cash.');
      fixes.push('Deploy gradually using Smart SIP + Buy on Dip (max 15–18% per session) instead of investing all at once.');
      fixes.push('Build a balanced core: 55% Nifty 50 / Blue-chip Stocks, 20% Gold/Silver Hedge, ≤10% Crypto, 15% Cash Buffer.');
    } else {
      const { holdings, totalInv } = collectObHoldings();
      const extraCash = Math.max(0, Number(document.getElementById('obExtraCash')?.value || 0));
      const totalPort = Math.max(1, totalInv + extraCash);
      const keys = Object.keys(holdings);
      let eqVal = 0, goldVal = 0, cryVal = 0;

      if (keys.length < 3) {
        score -= 14;
        issues.push('Low Diversification: Only ' + keys.length + ' asset(s) detected — a drop in one stock hurts the entire portfolio.');
        fixes.push('Spread risk across at least 3–5 uncorrelated assets (Index ETF + Large-Cap Stocks + Gold ETF).');
      }
      for (const [id, h] of Object.entries(holdings)) {
        const info = ASSETS[id] || { name: id, taxCat: 'EQUITY', isCrypto: false };
        const pct = (h.investedINR / totalPort) * 100;
        if (info.isCrypto || info.taxCat === 'CRYPTO') cryVal += h.investedINR;
        else if (info.taxCat === 'GOLD') goldVal += h.investedINR;
        else eqVal += h.investedINR;

        if (pct > 30) {
          score -= 16;
          issues.push('Over-Concentration: ' + info.name + ' alone holds ' + pct.toFixed(1) + '% of your portfolio (safe limit ≤ 25%).');
          fixes.push('Trim or stop adding to ' + info.name + ' until it falls under 25%; route new cash to undervalued Nifty/Gold.');
        }
      }
      const goldPct = (goldVal / totalPort) * 100;
      const cryPct = (cryVal / totalPort) * 100;
      const cashPct = (extraCash / totalPort) * 100;

      if (goldPct < 5) {
        score -= 8;
        issues.push('Missing Safe Hedge: 0% Gold/Silver ETF — portfolio has no cushion during stock market crashes.');
        fixes.push('Allocate 10–20% into Gold ETF (GOLDBEES) to stabilize drawdowns.');
      }
      if (cryPct > 15) {
        score -= 18;
        issues.push('High Crypto Risk: Crypto is ' + cryPct.toFixed(1) + '% (above safe 8–15% cap, plus 30% VDA tax in India).');
        fixes.push('Apply strict -7% stop-loss & +10% profit-lock on crypto to protect capital.');
      }
      if (cashPct < 5) {
        score -= 6;
        issues.push('Zero Dip-Buying Cash: Less than 5% cash buffer available to buy quality stocks during dips.');
        fixes.push('Keep 5–15% cash reserve or book +10% profits to fund future Buy on Dip entries.');
      }
      if (!issues.length) {
        score = 92;
        issues.push('No major structural mistakes detected! Your base allocation looks disciplined.');
        fixes.push('Maintain Profit-Lock (+10%) and use RSI/MACD dip alerts for compounding.');
      }
    }

    score = Math.max(25, Math.min(96, Math.round(score)));
    lastXraySummary = { score, issues, fixes };

    const scoreEl = document.getElementById('obXrayScore');
    if (scoreEl) scoreEl.textContent = 'Health Score: ' + score + '/100';
    document.getElementById('obXrayIssues').innerHTML =
      '<b>⚠️ Issues / Mistakes Detected:</b><ul style="padding-left:18px;margin-top:5px;">' +
      issues.map(x => '<li>' + escapeHtml(x) + '</li>').join('') + '</ul>';
    document.getElementById('obXrayFixes').innerHTML =
      '<b>✅ Recommended AI Fixes &amp; Action Plan:</b><ul style="padding-left:18px;margin-top:5px;">' +
      fixes.map(x => '<li>' + escapeHtml(x) + '</li>').join('') + '</ul>';
  }

  function renderObStepUI() {
    for (let s = 1; s <= 4; s++) {
      const pane = document.getElementById('obStep' + s);
      if (pane) pane.style.display = (s === obStep) ? 'block' : 'none';
      const dot = document.getElementById('obDot' + s);
      if (dot) {
        dot.classList.toggle('done', s < obStep);
        dot.classList.toggle('active', s === obStep);
      }
    }
    if (obStep === 2) {
      document.getElementById('obExistingWrap').style.display = obStartType === 'EXISTING' ? 'block' : 'none';
      document.getElementById('obFreshWrap').style.display = obStartType === 'FRESH' ? 'block' : 'none';
      if (obStartType === 'EXISTING') updateObHoldingsPreview();
    }
    if (obStep === 3) {
      buildObXrayReport();
    }
    document.getElementById('obBackBtn').style.display = obStep > 1 ? 'inline-flex' : 'none';
    document.getElementById('obNextBtn').style.display = obStep < 4 ? 'inline-flex' : 'none';
    document.getElementById('obFinishBtn').style.display = obStep === 4 ? 'inline-flex' : 'none';
  }

  function nextObStep() {
    setAuthMsg('obMsg', '', false);
    if (obStep === 2 && obStartType === 'EXISTING') {
      const { holdings } = collectObHoldings();
      const extraCash = Number(document.getElementById('obExtraCash')?.value || 0);
      if (Object.keys(holdings).length === 0 && extraCash < 1000) {
        setAuthMsg('obMsg', '⚠️ Add at least 1 holding (Qty & Buy Price) or ₹1,000+ extra cash.', true);
        return;
      }
    }
    if (obStep < 4) {
      obStep++;
      renderObStepUI();
    }
  }

  function prevObStep() {
    setAuthMsg('obMsg', '', false);
    if (obStep > 1) {
      obStep--;
      renderObStepUI();
    }
  }

  async function finishOnboardingWizard() {
    if (hasUserPin() && !isAdminUnlocked) { requireAdmin(() => finishOnboardingWizard()); return; }
    const btn = document.getElementById('obFinishBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Saving Setup...';
    setAuthMsg('obMsg', '', false);
    try {
      let payload;
      if (obStartType === 'FRESH') {
        const cash = Math.max(1000, Number(document.getElementById('obFreshCash')?.value || 10000));
        payload = {
          mode: 'save_onboarding',
          start_type: 'FRESH',
          broker: 'Virtual Practice',
          cash,
          holdings: {},
          ai_control_mode: obAiMode,
          xray_score: lastXraySummary.score,
          xray_issues: lastXraySummary.issues
        };
      } else {
        const { holdings } = collectObHoldings();
        const extraCash = Math.max(0, Number(document.getElementById('obExtraCash')?.value || 0));
        const broker = document.getElementById('obBroker')?.value || 'Groww';
        payload = {
          mode: 'save_onboarding',
          start_type: 'EXISTING',
          broker,
          cash: extraCash,
          holdings,
          ai_control_mode: obAiMode,
          xray_score: lastXraySummary.score,
          xray_issues: lastXraySummary.issues
        };
      }
      const targetWallet = (document.getElementById('obTargetWallet')?.value === 'PAPER') ? 'PAPER' : 'REAL';
      payload.wallet_mode = targetWallet;
      await callAutopilotApi(payload, 22000);
      activeWalletMode = targetWallet;
      localStorage.setItem('sy_wallet_mode', activeWalletMode);
      loadChatHistoryForWallet();
      renderChatMessages();
      closeOnboardingWizard();
      showToast(
        targetWallet === 'REAL'
          ? '🎉 Saved to 💎 Real / Broker Wallet! Your Paper practice remains 100% untouched.'
          : '🎉 Saved to 🧪 Paper Wallet! Ready to explore.',
        'ok'
      );
      await refreshAll(true);
    } catch (e) {
      setAuthMsg('obMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = (typeof t === 'function') ? t('ob_finish') : '✅ Launch My SafeYield Workspace';
    }
  }


  // ===== v7.1 RISK PROFILES (AI AUTO-ADAPTIVE + SAFE / BALANCED / GROWTH) =====
  const V7_RISK_META = {
    AUTO_ADAPTIVE: '🤖 AI অটো মোড চালু: বাজার পড়লে নিজেই 🛡️ Safe, স্বাভাবিক বাজারে ⚖️ Balanced, আর শক্তিশালী আপট্রেন্ড ও লাভে 🚀 Growth বেছে নেবে।',
    SAFE:          '🛡️ নিরাপদ (Safe): প্রতি স্টক ২০% • সেক্টর ৩৫% • ক্রিপ্টো ০% • ক্যাশ বাফার ১৫% • স্টপ-লস -৮% • +৮% লাভে ৫০% প্রফিট-লক + ট্রেলিং -৪.৫%',
    BALANCED:      '⚖️ ব্যালেন্সড (Balanced): প্রতি স্টক ২৫% • সেক্টর ৪০% • ক্রিপ্টো ৮% • ক্যাশ বাফার ৮% • স্টপ-লস -১০% • +১০% লাভে ৫০% প্রফিট-লক + ট্রেলিং -৫%',
    GROWTH:        '🚀 গ্রোথ (Growth): প্রতি স্টক ৩০% • সেক্টর ৪৫% • ক্রিপ্টো ১২% • ক্যাশ বাফার ৫% • স্টপ-লস -১২% • +১৪% লাভে ৫০% প্রফিট-লক + ট্রেলিং -৬%'
  };

  function toggleRiskGuideDrawer() {
    const d = document.getElementById('rpGuideDrawer');
    if (d) d.classList.toggle('open');
  }

  function getAutoSelectedBaseMode() {
    const reg = liveRegimeOverride || (stateData && stateData.profile && stateData.profile.last_regime) || null;
    const regime = reg ? String(reg.regime || 'SIDEWAYS') : 'SIDEWAYS';
    if (regime === 'SHIELD') return 'SAFE';
    if (regime === 'BULL') return 'GROWTH';
    return 'BALANCED';
  }

  function getRiskProfile() {
    const raw = String((stateData && stateData.profile && stateData.profile.risk_profile) || localStorage.getItem('sy_risk_profile') || 'AUTO_ADAPTIVE').toUpperCase();
    return (raw === 'SAFE' || raw === 'BALANCED' || raw === 'GROWTH' || raw === 'AUTO_ADAPTIVE') ? raw : 'AUTO_ADAPTIVE';
  }

  function updateRiskProfileUI() {
    const rp = getRiskProfile();
    const map = { AUTO_ADAPTIVE: 'rpBtnAuto', SAFE: 'rpBtnSafe', BALANCED: 'rpBtnBalanced', GROWTH: 'rpBtnGrowth' };
    Object.entries(map).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('active', k === rp);
    });
    const hint = document.getElementById('rpRulesHint');
    if (hint) {
      if (rp === 'AUTO_ADAPTIVE') {
        const eff = getAutoSelectedBaseMode();
        const badge = eff === 'SAFE' ? '🛡️ Safe' : (eff === 'GROWTH' ? '🚀 Growth' : '⚖️ Balanced');
        hint.textContent = '🤖 AI অটো সক্রিয় (বর্তমান বাজার অনুযায়ী AI বেছে নিয়েছে: ' + badge + ') • বিস্তারিত জানতে উপরে "❓ কোন মোডে কী হয়?" চাপুন';
      } else {
        hint.textContent = V7_RISK_META[rp] || V7_RISK_META.BALANCED;
      }
    }
  }

  async function setRiskProfile(nextRp) {
    const rp = (nextRp === 'SAFE' || nextRp === 'BALANCED' || nextRp === 'GROWTH' || nextRp === 'AUTO_ADAPTIVE') ? nextRp : 'AUTO_ADAPTIVE';
    if (hasUserPin() && !isAdminUnlocked) { requireAdmin(() => setRiskProfile(rp)); return; }
    localStorage.setItem('sy_risk_profile', rp);
    if (!stateData.profile || typeof stateData.profile !== 'object') stateData.profile = {};
    stateData.profile.risk_profile = rp;
    updateRiskProfileUI();
    showToast(rp === 'AUTO_ADAPTIVE' ? '🤖 AI Auto-Adaptive Risk Mode enabled!' : ('✅ Risk Profile updated: ' + rp), 'ok');
    try {
      await callAutopilotApi({ mode: 'set_risk_profile', risk_profile: rp }, 15000);
    } catch (e) {
      showToast('⚠️ Saved locally (sync retry needed): ' + e.message, 'err');
    }
  }

  // ===== v7.0 DAILY MARKET MOOD TRAFFIC LIGHT =====
  function renderMarketMoodCard(st) {
    const card = document.getElementById('marketMoodCard');
    if (!card) return;
    const reg = liveRegimeOverride || (stateData && stateData.profile && stateData.profile.last_regime) || null;
    const nifty = (st && st.snap && st.snap.nifty) || {};
    const gold = (st && st.snap && st.snap.gold) || {};

    let regime = reg ? reg.regime : 'SIDEWAYS';
    let title = reg ? reg.mood_label : '🟡 Caution / Smart SIP Zone';
    let sub = reg ? reg.mood_summary : 'Balanced market conditions — Smart SIP & confirmed dips active.';
    const nChg = Number(reg ? reg.nifty_chg : (nifty.changePct || 0));
    const nRsi = Number(reg ? reg.nifty_rsi : (nifty.rsi14 || 50));
    const gChg = Number(reg ? reg.gold_chg : (gold.changePct || 0));

    if (!reg && nifty.price) {
      if (nChg <= -1.2 || nRsi < 35) {
        regime = 'SHIELD';
        title = '🔴 Shield Mode (Protect Capital)';
        sub = 'Nifty is weak — falling-knife protection favors Cash & Gold ETF.';
      } else if (nChg >= 0.1 && nRsi >= 44 && nRsi <= 68) {
        regime = 'BULL';
        title = '🟢 Bullish (Healthy Entry Window)';
        sub = 'Healthy trend — Buy on Dip & Smart SIP signals active.';
      }
    }

    card.className = 'mood-card ' + (regime === 'BULL' ? 'bull' : (regime === 'SHIELD' ? 'shield' : 'sideways'));
    document.getElementById('mlGreen')?.classList.toggle('on', regime === 'BULL');
    document.getElementById('mlYellow')?.classList.toggle('on', regime === 'SIDEWAYS');
    document.getElementById('mlRed')?.classList.toggle('on', regime === 'SHIELD');
    const tEl = document.getElementById('moodTitleText');
    const sEl = document.getElementById('moodSubText');
    const bEl = document.getElementById('moodStatsBadges');
    if (tEl) tEl.textContent = title;
    if (sEl) sEl.textContent = sub;
    if (bEl) {
      bEl.innerHTML =
        '<span class="tag ' + (nChg >= 0 ? 'tag-bull' : 'tag-bear') + '">Nifty ' + (nChg >= 0 ? '+' : '') + nChg.toFixed(2) + '% (RSI ' + nRsi + ')</span>' +
        '<span class="tag tag-cat">Gold ' + (gChg >= 0 ? '+' : '') + gChg.toFixed(2) + '%</span>' +
        '<span class="tag ' + (regime === 'SHIELD' ? 'tag-sell' : 'tag-neut') + '">' + (regime === 'SHIELD' ? '🛡️ Shield ON' : '🛡️ Shield Standby') + '</span>';
    }
  }

  // ===== v7.0 "WHY AI SAID NO" DISPLAY IN DASHBOARD =====
  function renderWhyAiSaidNo() {
    const box = document.getElementById('whyAiSaidNoBox');
    if (!box) return;
    const rej = (stateData && stateData.profile && Array.isArray(stateData.profile.last_rejected)) ? stateData.profile.last_rejected : [];
    const comm = (stateData && stateData.profile && stateData.profile.last_committee) || null;
    if (!rej.length && !comm) { box.innerHTML = ''; return; }
    let html = '';
    if (comm) {
      html += '<div class="committee-grid" style="margin-top:10px;">' +
        '<div class="analyst-card"><strong>📊 Technical &amp; Volume</strong>' + escapeHtml(comm.technical || '') + '</div>' +
        '<div class="analyst-card"><strong>🌍 Macro &amp; Sentiment</strong>' + escapeHtml(comm.macro || '') + '</div>' +
        '<div class="analyst-card"><strong>🛡️ Chief Risk Officer</strong>' + escapeHtml(comm.risk || '') + '</div>' +
      '</div>';
    }
    if (rej.length) {
      html += '<div class="why-no-box">' +
        '<div style="font-weight:700;margin-bottom:4px;">' + escapeHtml(typeof t === 'function' ? t('why_no_title') : '🚫 Why AI Said NO (Traps Avoided)') + '</div>' +
        rej.map(r => '<div class="why-no-item"><b>' + escapeHtml(r.asset_name || r.asset_id) + '</b> <span style="opacity:0.85;">(' + escapeHtml(r.analyst || 'Risk VETO') + '):</span> ' + escapeHtml(r.reason || '') + '</div>').join('') +
      '</div>';
    }
    box.innerHTML = html;
  }

  // ===== v7.0 1-TAP PREVIEW & APPROVE AI COMMITTEE WORKFLOW =====
  async function runAutopilotPreview() {
    if (hasUserPin() && !isAdminUnlocked) { requireAdmin(() => runAutopilotPreview()); return; }
    const btn = document.getElementById('runBtn');
    const msg = document.getElementById('runStatus');
    const c = getCfg();
    if (!c.key) { openSetup(); return; }

    btn.disabled = true;
    btn.textContent = '⏳ 3-Analyst Committee analyzing market, volume & risks...';
    if (msg) msg.textContent = '';

    try {
      const plan = await callAutopilotApi({
        mode: 'preview_autopilot',
        ai_control_mode: getAiControlMode(),
        risk_profile: getRiskProfile()
      }, 45000);

      pendingCommitteePlan = plan;
      if (plan.market) liveMarketOverride = plan.market;
      if (plan.market_regime) liveRegimeOverride = plan.market_regime;
      renderMarketMoodCard(computePortfolioStats());
      openCommitteePreviewModal(plan);
    } catch (e) {
      if (msg) msg.innerHTML = '<span style="color:#fca5a5;">⚠️ Error: ' + escapeHtml(e.message) + '</span>';
      showToast('❌ ' + e.message, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = (typeof t === 'function') ? t('btn_run_ai_v7') : '🧠 Preview AI Committee Plan (Approve / Skip)';
    }
  }

  function openCommitteePreviewModal(plan) {
    const sub = document.getElementById('commPreviewSubtitle');
    if (sub) {
      sub.textContent = 'Day ' + (plan.day_number || 1) + ' • ' + (plan.brain_mode === 'GEMINI_AI' ? 'Gemini AI Committee' : 'Quant AI Committee') + ' • Strategy: ' + (plan.strategy_used || 'Multi-Factor');
    }
    const regStrip = document.getElementById('commRegimeStrip');
    if (regStrip) {
      const r = plan.market_regime || {};
      const effBadge = plan.risk_profile === 'AUTO_ADAPTIVE'
        ? ('🤖 AI Auto → ' + escapeHtml(plan.effective_risk_profile || 'BALANCED'))
        : ('Manual: ' + escapeHtml(plan.risk_profile || 'BALANCED'));
      regStrip.innerHTML =
        '<span class="tag ' + (r.regime === 'BULL' ? 'tag-bull' : (r.regime === 'SHIELD' ? 'tag-bear' : 'tag-hold')) + '">' + escapeHtml(r.mood_label || 'Market Check') + '</span>' +
        '<span class="tag tag-neut">' + effBadge + '</span>' +
        '<span class="tag tag-cat">Cash: ' + fmt(plan.cash_available || 0) + ' (Buffer: ' + fmt(plan.cash_buffer || 0) + ')</span>' +
        (plan.auto_risk_reason ? '<div style="width:100%;font-size:11.5px;color:#0f766e;font-weight:600;margin-top:3px;">💡 ' + escapeHtml(plan.auto_risk_reason) + '</div>' : '');
    }
    const grid = document.getElementById('commAnalystsGrid');
    const c = plan.committee || {};
    if (grid) {
      grid.innerHTML =
        '<div class="analyst-card"><strong>📊 Technical &amp; Volume</strong>' + escapeHtml(c.technical || 'RSI, MACD, Bollinger & Volume verified.') + '</div>' +
        '<div class="analyst-card"><strong>🌍 Macro &amp; Sentiment</strong>' + escapeHtml(c.macro || 'Market regime & news checked.') + '</div>' +
        '<div class="analyst-card"><strong>🛡️ Chief Risk Officer</strong>' + escapeHtml(c.risk || 'Risk limits & sector caps enforced.') + '</div>';
    }

    const acts = Array.isArray(plan.proposed_actions) ? plan.proposed_actions : [];
    const list = document.getElementById('commActionsList');
    if (list) {
      list.innerHTML = acts.map((a, idx) => {
        const cls = a.action === 'BUY' ? 'tag-buy' : (a.action === 'SELL' ? 'tag-sell' : 'tag-hold');
        return '<label class="prop-row">' +
          '<input type="checkbox" class="comm-act-chk" data-idx="' + idx + '" checked />' +
          '<div class="prop-body">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">' +
              '<span><span class="tag ' + cls + '">' + escapeHtml(a.action) + '</span> <b>' + escapeHtml(a.asset_name || a.asset_id) + '</b></span>' +
              '<b>' + (a.amount_inr ? fmt(a.amount_inr) : 'HOLD') + (a.price ? ' @ ' + fmt(a.price) : '') + '</b>' +
            '</div>' +
            '<div style="color:var(--muted);margin-top:4px;line-height:1.45;">' + escapeHtml(a.reason_bn || '') + '</div>' +
            '<div class="prop-meta">' +
              (a.votes ? '<span class="tag tag-neut">🏛️ ' + escapeHtml(a.votes) + '</span>' : '') +
              (a.confidence ? '<span class="tag tag-cat">🎯 ' + a.confidence + '%</span>' : '') +
              (a.target_pct ? '<span class="tag tag-buy">📈 Target +' + a.target_pct + '%</span>' : '') +
              (a.stop_loss_pct ? '<span class="tag tag-sell">🛡️ SL -' + Math.abs(a.stop_loss_pct) + '%</span>' : '') +
            '</div>' +
          '</div>' +
        '</label>';
      }).join('');
    }

    const rejBox = document.getElementById('commRejectedBox');
    const rej = Array.isArray(plan.rejected_candidates) ? plan.rejected_candidates : [];
    if (rejBox) {
      if (rej.length) {
        rejBox.innerHTML = '<div class="why-no-box">' +
          '<div style="font-weight:700;margin-bottom:4px;">' + escapeHtml(typeof t === 'function' ? t('why_no_title') : '🚫 Why AI Said NO (Traps Avoided)') + '</div>' +
          rej.map(r => '<div class="why-no-item"><b>' + escapeHtml(r.asset_name || r.asset_id) + '</b> (' + escapeHtml(r.analyst || 'Risk VETO') + '): ' + escapeHtml(r.reason || '') + '</div>').join('') +
        '</div>';
      } else {
        rejBox.innerHTML = '';
      }
    }

    const appBtn = document.getElementById('commApproveBtn');
    if (appBtn) {
      appBtn.textContent = plan.ai_control_mode === 'AI_COPILOT'
        ? '📝 Log Co-Pilot Advice (No Auto-Trade)'
        : ((typeof t === 'function') ? t('comm_approve_btn') : '✅ Approve & Execute Selected');
    }
    setAuthMsg('commExecMsg', '', false);
    document.getElementById('committeePreviewModal').classList.add('open');
  }

  function closeCommitteePreview() {
    document.getElementById('committeePreviewModal').classList.remove('open');
  }

  async function executeApprovedCommitteePlan() {
    if (!pendingCommitteePlan) { closeCommitteePreview(); return; }
    const chks = document.querySelectorAll('#commActionsList .comm-act-chk');
    const selected = [];
    chks.forEach((el) => {
      if (el.checked) {
        const idx = Number(el.getAttribute('data-idx'));
        if (pendingCommitteePlan.proposed_actions[idx]) {
          selected.push(pendingCommitteePlan.proposed_actions[idx]);
        }
      }
    });
    if (!selected.length) {
      setAuthMsg('commExecMsg', '⚠️ Please select at least 1 action or click "Skip for Today".', true);
      return;
    }

    const btn = document.getElementById('commApproveBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Executing approved trades...';
    setAuthMsg('commExecMsg', '', false);
    try {
      const data = await callAutopilotApi({
        mode: 'execute_approved_plan',
        ai_control_mode: getAiControlMode(),
        risk_profile: getRiskProfile(),
        brain_mode: pendingCommitteePlan.brain_mode,
        strategy_used: pendingCommitteePlan.strategy_used,
        market_summary_bn: pendingCommitteePlan.market_summary_bn,
        lesson_learned_bn: pendingCommitteePlan.lesson_learned_bn,
        committee: pendingCommitteePlan.committee,
        rejected_candidates: pendingCommitteePlan.rejected_candidates,
        approved_actions: selected
      }, 30000);

      closeCommitteePreview();
      pendingCommitteePlan = null;
      liveMarketOverride = null;
      const msg = document.getElementById('runStatus');
      const lockNote = data.same_day_locked ? ' (Today already logged)' : '';
      if (msg) {
        msg.innerHTML = '✅ <b>Day ' + data.day_completed + ' Executed</b> (' + escapeHtml(data.strategy_used || 'Committee') + ')' + lockNote;
      }
      showToast('🎉 Approved Committee Plan Executed! Portfolio: ' + fmt(data.portfolio_value), 'ok');
      await refreshAll(false);
    } catch (e) {
      setAuthMsg('commExecMsg', '❌ ' + e.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = (typeof t === 'function') ? t('comm_approve_btn') : '✅ Approve & Execute Selected';
    }
  }


  // ===== v7.3 30-DAY MISSION SPARKLINE GRAPH (TRADED DAYS = UP/DOWN GRAPH, REMAINING = STRAIGHT LINE) =====
  function showMissionDayTip(text) {
    const el = document.getElementById('progTipText');
    if (!el) return;
    if (!text) {
      el.textContent = '';
      el.classList.remove('visible');
      return;
    }
    el.textContent = text;
    el.classList.add('visible');
  }

  function renderMissionSparkline(st, rawDay) {
    const svg = document.getElementById('missionSparkSvg');
    if (!svg) return;

    const totalDays = 30;
    const curDay = Math.max(1, Math.min(totalDays, Number(rawDay || 1)));
    const baseCap = st.initCap > 0
      ? st.initCap
      : Number((memoryData && memoryData.initial_capital) || (userProfile && userProfile.initial_capital) || 10000);

    // Map chronological logs to day numbers 0..curDay
    const rev = [...(logsData || [])].reverse();
    const dayVals = { 0: baseCap };
    for (const l of rev) {
      const d = Math.round(Number(l && l.day_number));
      const v = Number(l && l.portfolio_value);
      if (d >= 1 && d <= totalDays && !isNaN(v) && v > 0) {
        dayVals[d] = v;
      }
    }
    // Live current portfolio total anchors the current active day
    if (st && typeof st.total === 'number' && st.total > 0) {
      dayVals[curDay] = st.total;
    }

    // Build contiguous series for Day 0 .. curDay
    const series = [baseCap];
    for (let d = 1; d <= curDay; d++) {
      series.push(typeof dayVals[d] === 'number' ? dayVals[d] : series[d - 1]);
    }

    // SVG coordinates
    const W = 600, H = 56;
    const padX = 8, padTop = 8, padBot = 9;
    const plotW = W - padX * 2;
    const plotH = H - padTop - padBot;

    let minV = Math.min(...series);
    let maxV = Math.max(...series);
    const span = maxV - minV;
    if (span < Math.max(1, baseCap * 0.002)) {
      const bump = Math.max(50, baseCap * 0.01);
      minV = baseCap - bump;
      maxV = baseCap + bump;
    } else {
      minV -= span * 0.16;
      maxV += span * 0.16;
    }

    const xOf = (d) => padX + (d / totalDays) * plotW;
    const yOf = (val) => padTop + (1 - (val - minV) / Math.max(0.0001, maxV - minV)) * plotH;
    const yBase = yOf(baseCap);

    const pts = series.map((val, d) => ({
      d,
      val,
      x: Math.round(xOf(d) * 10) / 10,
      y: Math.round(yOf(val) * 10) / 10
    }));

    const lastPt = pts[pts.length - 1];
    const xEnd = Math.round(xOf(totalDays) * 10) / 10;

    let out = '<defs>' +
      '<linearGradient id="mgUpFill" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#10b981" stop-opacity="0.34"/>' +
        '<stop offset="100%" stop-color="#10b981" stop-opacity="0.02"/>' +
      '</linearGradient>' +
      '<linearGradient id="mgDownFill" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#fb7185" stop-opacity="0.30"/>' +
        '<stop offset="100%" stop-color="#fb7185" stop-opacity="0.02"/>' +
      '</linearGradient>' +
    '</defs>';

    // 1. Subtle start-capital horizontal reference line across all 30 days
    out += '<line x1="' + padX + '" y1="' + yBase.toFixed(1) + '" x2="' + xEnd + '" y2="' + yBase.toFixed(1) + '" stroke="rgba(255,255,255,0.12)" stroke-width="1" stroke-dasharray="3 4" />';

    // 2. Remaining future days (curDay -> 30): Clean straight flat line!
    if (curDay < totalDays) {
      out += '<line x1="' + lastPt.x + '" y1="' + lastPt.y + '" x2="' + xEnd + '" y2="' + lastPt.y + '" stroke="rgba(255,255,255,0.32)" stroke-width="2.6" stroke-linecap="round" />';
      // Subtle future milestone ticks (e.g. Day 15, 20, 25, 30) along the straight line
      for (const mDay of [10, 15, 20, 25, 30]) {
        if (mDay > curDay) {
          const mx = Math.round(xOf(mDay) * 10) / 10;
          out += '<circle cx="' + mx + '" cy="' + lastPt.y + '" r="2.1" fill="rgba(255,255,255,0.40)" />';
        }
      }
    }

    // 3. Traded portion (Day 0 -> curDay): Up segments in Green, Down segments in Red
    const floorY = (H - 3).toFixed(1);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const delta = p1.val - p0.val;
      const isUp = delta > 0.01;
      const isDown = delta < -0.01;
      const col = isUp ? '#10b981' : (isDown ? '#fb7185' : '#38bdf8');
      const fillId = isDown ? 'url(#mgDownFill)' : 'url(#mgUpFill)';

      // Subtle shaded area under each traded day segment
      out += '<polygon points="' + p0.x + ',' + floorY + ' ' + p0.x + ',' + p0.y + ' ' + p1.x + ',' + p1.y + ' ' + p1.x + ',' + floorY + '" fill="' + fillId + '" />';
      // Colored graph line segment
      out += '<line x1="' + p0.x + '" y1="' + p0.y + '" x2="' + p1.x + '" y2="' + p1.y + '" stroke="' + col + '" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />';
    }

    // 4. Interactive day dots + hover/tap tooltips for traded days
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prevV = i > 0 ? pts[i - 1].val : baseCap;
      const dDelta = p.val - prevV;
      const col = i === 0 ? '#94a3b8' : (dDelta > 0.01 ? '#34d399' : (dDelta < -0.01 ? '#fb7185' : '#38bdf8'));
      const totalDiffPct = baseCap > 0 ? ((p.val - baseCap) / baseCap) * 100 : 0;
      const dayDeltaPct = prevV > 0 ? (dDelta / prevV) * 100 : 0;
      const tipStr = (i === 0 ? 'শুরু (দিন ০): ' : ('দিন ' + p.d + ': ')) + fmt(p.val) +
        (i > 0 ? (' (' + (dayDeltaPct >= 0 ? '+' : '') + dayDeltaPct.toFixed(2) + '% | মোট ' + (totalDiffPct >= 0 ? '+' : '') + totalDiffPct.toFixed(2) + '%)') : '');
      const safeTip = escapeHtml(tipStr).replace(/'/g, '&#39;');

      const isLast = i === pts.length - 1;
      if (isLast) {
        out += '<circle class="mg-pulse" cx="' + p.x + '" cy="' + p.y + '" r="4.2" fill="' + col + '" />';
        out += '<circle cx="' + p.x + '" cy="' + p.y + '" r="4.2" fill="' + col + '" stroke="#ffffff" stroke-width="1.6" />';
      } else {
        out += '<circle cx="' + p.x + '" cy="' + p.y + '" r="2.6" fill="' + col + '" />';
      }
      // Larger invisible hit area for effortless tap/hover on mobile & desktop
      out += '<circle class="mg-hit" cx="' + p.x + '" cy="' + p.y + '" r="9" fill="transparent" ' +
        'onmouseenter="showMissionDayTip(\'' + safeTip + '\')" ' +
        'onclick="showMissionDayTip(\'' + safeTip + '\')" ' +
        'onmouseleave="showMissionDayTip(\'\')"><title>' + safeTip + '</title></circle>';
    }

    svg.innerHTML = out;

    const leg = document.getElementById('missionGraphLegend');
    if (leg) {
      const remTxt = curDay < totalDays
        ? ('বাকি ' + (totalDays - curDay) + ' দিন (সোজা লাইন)')
        : '৩০ দিন সম্পূর্ণ হয়েছে!';
      leg.innerHTML =
        '<span><i class="mg-dot up"></i> গ্রোথ (Up)</span>' +
        '<span><i class="mg-dot down"></i> ডাউন (Down)</span>' +
        '<span><i class="mg-line-flat"></i> ' + remTxt + '</span>';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    applyDarkMode();
    if (typeof applyTranslations === 'function') applyTranslations();
    selectWalletCashType('DEPOSIT');
    syncAssetsFromState();
    renderChatMessages();
    calculateGoalSip();
    startAutoLiveTimer();
    updateLockUI();
    updateAuthServerStatus();
    startAuthBgAnimation();
    restoreSessionOnBoot();
    const gCur = document.getElementById('goalCurrent');
    if (gCur) gCur.addEventListener('input', () => { gCur.dataset.userEdited = '1'; });
  });