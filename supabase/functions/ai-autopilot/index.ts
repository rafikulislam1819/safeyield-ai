import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

type AssetDef = {
  y: string;
  n: string;
  t: 'STOCK' | 'CRYPTO';
  broker: string;
  sector: string;
  binance?: string;
  taxCat?: 'EQUITY' | 'GOLD' | 'CRYPTO';
};

type RiskProfileKey = 'SAFE' | 'BALANCED' | 'GROWTH';

const RISK_PROFILES: Record<RiskProfileKey, {
  label: string;
  maxStockPct: number;
  maxCryptoPct: number;
  maxSectorPct: number;
  minCashPct: number;
  maxDeployPct: number;
  stockStopLossPct: number;
  cryptoStopLossPct: number;
  trailingDropPct: number;
  profitTargetPct: number;
}> = {
  SAFE: {
    label: 'Safe Shield',
    maxStockPct: 0.20,
    maxCryptoPct: 0.00,
    maxSectorPct: 0.35,
    minCashPct: 0.15,
    maxDeployPct: 0.14,
    stockStopLossPct: 8,
    cryptoStopLossPct: 5,
    trailingDropPct: 4.5,
    profitTargetPct: 8,
  },
  BALANCED: {
    label: 'Balanced Pro',
    maxStockPct: 0.25,
    maxCryptoPct: 0.08,
    maxSectorPct: 0.40,
    minCashPct: 0.08,
    maxDeployPct: 0.18,
    stockStopLossPct: 10,
    cryptoStopLossPct: 7,
    trailingDropPct: 5,
    profitTargetPct: 10,
  },
  GROWTH: {
    label: 'Growth Alpha',
    maxStockPct: 0.30,
    maxCryptoPct: 0.12,
    maxSectorPct: 0.45,
    minCashPct: 0.05,
    maxDeployPct: 0.24,
    stockStopLossPct: 12,
    cryptoStopLossPct: 9,
    trailingDropPct: 6,
    profitTargetPct: 14,
  },
};

const DEFAULT_ASSETS: Record<string, AssetDef> = {
  nifty:    { y: 'NIFTYBEES.NS',  n: 'Nifty 50 ETF',          t: 'STOCK',  broker: 'Groww',   sector: 'INDEX',      taxCat: 'EQUITY' },
  gold:     { y: 'GOLDBEES.NS',   n: 'Gold ETF',              t: 'STOCK',  broker: 'Groww',   sector: 'GOLD_HEDGE', taxCat: 'GOLD' },
  silver:   { y: 'SILVERBEES.NS', n: 'Silver ETF',            t: 'STOCK',  broker: 'Groww',   sector: 'GOLD_HEDGE', taxCat: 'GOLD' },
  tcs:      { y: 'TCS.NS',        n: 'TCS',                   t: 'STOCK',  broker: 'Groww',   sector: 'IT',         taxCat: 'EQUITY' },
  hdfc:     { y: 'HDFCBANK.NS',   n: 'HDFC Bank',             t: 'STOCK',  broker: 'Groww',   sector: 'BANKING',    taxCat: 'EQUITY' },
  reliance: { y: 'RELIANCE.NS',   n: 'Reliance Ind.',         t: 'STOCK',  broker: 'Groww',   sector: 'ENERGY',     taxCat: 'EQUITY' },
  infy:     { y: 'INFY.NS',       n: 'Infosys',               t: 'STOCK',  broker: 'Groww',   sector: 'IT',         taxCat: 'EQUITY' },
  icici:    { y: 'ICICIBANK.NS',  n: 'ICICI Bank',            t: 'STOCK',  broker: 'Groww',   sector: 'BANKING',    taxCat: 'EQUITY' },
  sbi:      { y: 'SBIN.NS',       n: 'SBI',                   t: 'STOCK',  broker: 'Groww',   sector: 'BANKING',    taxCat: 'EQUITY' },
  jwl:      { y: 'JWL.NS',        n: 'Jupiter Wagons',        t: 'STOCK',  broker: 'Groww',   sector: 'INFRA',      taxCat: 'EQUITY' },
  olaelec:  { y: 'OLAELEC.NS',    n: 'Ola Electric Mobility', t: 'STOCK',  broker: 'Groww',   sector: 'AUTO_EV',    taxCat: 'EQUITY' },
  btc:      { y: 'BTC-INR',       n: 'Bitcoin (BTC)',         t: 'CRYPTO', broker: 'Binance', sector: 'CRYPTO',     binance: 'BTCUSDT', taxCat: 'CRYPTO' },
  eth:      { y: 'ETH-INR',       n: 'Ethereum (ETH)',        t: 'CRYPTO', broker: 'Binance', sector: 'CRYPTO',     binance: 'ETHUSDT', taxCat: 'CRYPTO' },
  sol:      { y: 'SOL-INR',       n: 'Solana (SOL)',          t: 'CRYPTO', broker: 'Binance', sector: 'CRYPTO',     binance: 'SOLUSDT', taxCat: 'CRYPTO' },
};

const LANG_NAMES: Record<string, string> = {
  en: 'English',
  bn: 'Bengali (বাংলা)',
  hi: 'Hindi (हिन्दी)',
  mr: 'Marathi (मराठी)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
};

const MEM_CACHE: Record<string, { ts: number; data: any }> = {};
const CACHE_TTL_MS = 60_000;

function getLangName(code: any) {
  const c = String(code || 'en').toLowerCase();
  return LANG_NAMES[c] || 'English';
}

function getRiskProfileKey(raw: any): RiskProfileKey {
  const u = String(raw || 'BALANCED').toUpperCase();
  if (u === 'SAFE' || u === 'GROWTH') return u;
  return 'BALANCED';
}

function buildAssetMap(customList: any[]): Record<string, AssetDef> {
  const map: Record<string, AssetDef> = { ...DEFAULT_ASSETS };
  if (!Array.isArray(customList)) return map;
  for (const item of customList.slice(0, 12)) {
    if (!item || !item.id || !item.symbol) continue;
    const id = String(item.id).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
    if (!id || map[id]) continue;
    const isCrypto = item.type === 'CRYPTO';
    map[id] = {
      y: String(item.symbol),
      n: String(item.name || item.symbol),
      t: isCrypto ? 'CRYPTO' : 'STOCK',
      broker: isCrypto ? 'Binance' : 'Groww',
      sector: isCrypto ? 'CRYPTO' : (item.taxCat === 'GOLD' ? 'GOLD_HEDGE' : 'CUSTOM_EQUITY'),
      binance: isCrypto ? String(item.binanceSymbol || '') : undefined,
      taxCat: isCrypto ? 'CRYPTO' : (item.taxCat === 'GOLD' ? 'GOLD' : 'EQUITY'),
    };
  }
  return map;
}

function sanitizeProfileForClient(profile: Record<string, any>) {
  const safe = { ...(profile || {}) };
  if (safe.telegram && typeof safe.telegram === 'object') {
    safe.telegram = {
      configured: Boolean(safe.telegram.bot_token && safe.telegram.chat_id),
      chat_id: safe.telegram.chat_id || '',
      rsi_below: Number(safe.telegram.rsi_below ?? 40),
      dip_pct: Number(safe.telegram.dip_pct ?? 3),
      profit_pct: Number(safe.telegram.profit_pct ?? 10),
      enabled: safe.telegram.enabled !== false,
    };
  }
  if (safe.binance_ro && typeof safe.binance_ro === 'object') {
    const k = String(safe.binance_ro.api_key || '');
    safe.binance_ro = {
      configured: Boolean(k && safe.binance_ro.api_secret),
      key_hint: k.length >= 8 ? `${k.slice(0, 4)}...${k.slice(-4)}` : '****',
    };
  }
  return safe;
}

function getAssetCap(type: 'STOCK' | 'CRYPTO', totalPortfolio: number, rpKey: RiskProfileKey = 'BALANCED') {
  const rp = RISK_PROFILES[rpKey] || RISK_PROFILES.BALANCED;
  if (type === 'CRYPTO') {
    if (rp.maxCryptoPct <= 0) return 0;
    return Math.max(200, Math.round(totalPortfolio * rp.maxCryptoPct));
  }
  return Math.max(500, Math.round(totalPortfolio * rp.maxStockPct));
}

function getCashBuffer(totalPortfolio: number, rpKey: RiskProfileKey = 'BALANCED') {
  const rp = RISK_PROFILES[rpKey] || RISK_PROFILES.BALANCED;
  return Math.max(250, Math.min(3500, Math.round(totalPortfolio * rp.minCashPct)));
}

function getISTDateStr(d: Date) {
  const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function bnToEnDigits(s: string) {
  const map: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  return s.replace(/[০-৯]/g, (c) => map[c] ?? c);
}

function calcRSI(c: number[], period = 14) {
  if (c.length < 3) return 50;
  let g = 0, l = 0;
  const start = Math.max(1, c.length - period);
  for (let i = start; i < c.length; i++) {
    const d = c[i] - c[i - 1];
    if (d >= 0) g += d; else l -= d;
  }
  return l === 0 ? 75 : Math.round((100 - 100 / (1 + g / l)) * 10) / 10;
}

function calcEMASeries(c: number[], period: number): number[] {
  if (!c.length) return [];
  const k = 2 / (period + 1);
  const out: number[] = [c[0]];
  for (let i = 1; i < c.length; i++) out.push(c[i] * k + out[i - 1] * (1 - k));
  return out;
}

function calcMACD(c: number[]) {
  if (c.length < 26) return { macd: 0, macdSignal: 0, macdHist: 0 };
  const e12 = calcEMASeries(c, 12);
  const e26 = calcEMASeries(c, 26);
  const macdLine = e12.map((v, i) => v - e26[i]);
  const sigLine = calcEMASeries(macdLine, 9);
  const macd = macdLine[macdLine.length - 1];
  const macdSignal = sigLine[sigLine.length - 1];
  const macdHist = macd - macdSignal;
  return { macd: Math.round(macd * 100) / 100, macdSignal: Math.round(macdSignal * 100) / 100, macdHist: Math.round(macdHist * 100) / 100 };
}

function calcBollinger(c: number[], price: number) {
  const win = c.slice(-20);
  if (win.length < 5) return { bbUpper: price, bbLower: price, bbPos: 0.5 };
  const mean = win.reduce((a, b) => a + b, 0) / win.length;
  const sd = Math.sqrt(win.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / win.length);
  const upper = mean + 2 * sd;
  const lower = mean - 2 * sd;
  const pos = Math.max(0, Math.min(1, (price - lower) / Math.max(0.0001, upper - lower)));
  return { bbUpper: Math.round(upper * 100) / 100, bbLower: Math.round(lower * 100) / 100, bbPos: Math.round(pos * 100) / 100 };
}

function calcVolatilityPct(c: number[]) {
  const win = c.slice(-15);
  if (win.length < 4) return 1.5;
  const rets: number[] = [];
  for (let i = 1; i < win.length; i++) if (win[i - 1] > 0) rets.push((win[i] - win[i - 1]) / win[i - 1]);
  if (!rets.length) return 1.5;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const sd = Math.sqrt(rets.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / rets.length);
  return Math.round(sd * 10000) / 100;
}

function calcATRPercent(highs: number[], lows: number[], closes: number[], price: number) {
  const n = Math.min(highs.length, lows.length, closes.length);
  if (n < 5 || price <= 0) return 1.6;
  const trs: number[] = [];
  const start = Math.max(1, n - 14);
  for (let i = start; i < n; i++) {
    const h = highs[i], l = lows[i], pc = closes[i - 1];
    if (typeof h === 'number' && typeof l === 'number' && typeof pc === 'number') {
      trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
  }
  if (!trs.length) return 1.6;
  const atr = trs.reduce((a, b) => a + b, 0) / trs.length;
  return Math.round((atr / price) * 10000) / 100;
}

function calcCompositeAIScore(
  rsi: number, dipPct: number, macdHist: number, bbPos: number,
  price: number, ema20: number, ema50: number, volRatio: number, pos52w: number, isCrypto: boolean
) {
  let score = 50;
  if (rsi < 35) score += 18; else if (rsi < 45) score += 11; else if (rsi > 72) score -= 22; else if (rsi > 64) score -= 10;
  if (dipPct >= 5) score += 14; else if (dipPct >= 2.5) score += 9; else if (dipPct >= 1.2) score += 4;
  if (bbPos <= 0.22) score += 10; else if (bbPos >= 0.88) score -= 12;
  if (macdHist > 0) score += 9; else if (macdHist < 0 && rsi > 45) score -= 6;
  if (ema20 > 0 && price >= ema20 * 0.96 && price <= ema20 * 1.03) score += 5;
  // Volume confirmation bonus
  if (volRatio >= 1.25 && macdHist >= 0) score += 6;
  else if (volRatio < 0.55) score -= 4;
  // Falling-knife penalty: weak near 52W low & below EMA50 with negative MACD
  if (pos52w < 0.22 && price < ema50 * 0.93 && macdHist < 0) score -= 16;
  if (isCrypto) score -= 4;
  return Math.max(10, Math.min(96, Math.round(score)));
}

function evaluateMarketRegime(mkt: Record<string, any>, richNews: any[]) {
  const nifty = mkt.nifty || {};
  const gold = mkt.gold || {};
  const bullNews = richNews.filter((n: any) => n.sentiment === 'BULLISH').length;
  const bearNews = richNews.filter((n: any) => n.sentiment === 'BEARISH').length;
  const price = Number(nifty.price || 0);
  const ema50 = Number(nifty.ema50 || price);
  const ema200 = Number(nifty.ema200 || ema50);
  const chg = Number(nifty.changePct || 0);
  const rsi = Number(nifty.rsi14 || 50);

  let regime: 'BULL' | 'SIDEWAYS' | 'SHIELD' = 'SIDEWAYS';
  let moodLabel = '🟡 Caution / Smart SIP Zone';
  let moodSummary = 'Mixed market cues — deploy selectively via Smart SIP & confirmed dips.';

  const belowLongTerm = price > 0 && ema50 > 0 && price < ema50 * 0.985 && (ema200 > 0 ? price < ema200 : true);
  const crashDrop = chg <= -1.4 || (chg <= -0.8 && bearNews >= bullNews + 2);

  if (belowLongTerm || crashDrop || rsi < 33) {
    regime = 'SHIELD';
    moodLabel = '🔴 Shield Mode (Protect Capital)';
    moodSummary = 'Falling-knife protection active: Nifty is weak/bearish — pausing risky equity dips, favoring Cash & Gold ETF.';
  } else if (price >= ema50 * 0.995 && chg >= -0.3 && bullNews >= bearNews && rsi >= 44 && rsi <= 70) {
    regime = 'BULL';
    moodLabel = '🟢 Bullish (Healthy Entry Window)';
    moodSummary = 'Uptrend confirmed above 50-EMA with supportive sentiment — Buy on Dip & Momentum SIP active.';
  }

  return {
    regime,
    mood_label: moodLabel,
    mood_summary: moodSummary,
    nifty_price: price,
    nifty_chg: chg,
    nifty_rsi: rsi,
    gold_chg: Number(gold.changePct || 0),
    bull_news: bullNews,
    bear_news: bearNews,
  };
}

async function fetchJsonWithTimeout(url: string, ms = 5500, headers?: Record<string, string>) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', ...(headers || {}) }, signal: ctrl.signal });
    clearTimeout(id);
    if (!r.ok) return null;
    return await r.json();
  } catch (_) { clearTimeout(id); return null; }
}

async function verifyAuthUser(sbUrl: string, apiKey: string, jwt: string) {
  if (!jwt) return null;
  try {
    const r = await fetch(`${sbUrl}/auth/v1/user`, { headers: { apikey: apiKey, Authorization: `Bearer ${jwt}` } });
    if (!r.ok) return null;
    const u = await r.json();
    return u && u.id ? u : null;
  } catch (_) { return null; }
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sendTelegramMessage(botToken: string, chatId: string, text: string) {
  if (!botToken || !chatId) throw new Error('Telegram Bot Token or Chat ID is missing.');
  const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.description || `Telegram HTTP ${r.status}`);
  return true;
}

async function getUsdInrRate() {
  const cached = MEM_CACHE['usdinr'];
  if (cached && Date.now() - cached.ts < 300_000) return cached.data;
  const fxJson = await fetchJsonWithTimeout('https://query1.finance.yahoo.com/v8/finance/chart/INR=X?interval=1d&range=5d', 4500);
  const fxMeta = fxJson?.chart?.result?.[0]?.meta?.regularMarketPrice;
  const rate = typeof fxMeta === 'number' && fxMeta > 50 ? Math.round(fxMeta * 100) / 100 : 85.0;
  MEM_CACHE['usdinr'] = { ts: Date.now(), data: rate };
  return rate;
}

async function getBinanceCryptoRates(assetMap: Record<string, AssetDef>) {
  const res: Record<string, any> = {};
  const cryptoEntries = Object.entries(assetMap).filter(([, info]) => info.t === 'CRYPTO' && info.binance);
  if (!cryptoEntries.length) return res;
  const usdInr = await getUsdInrRate();
  const symToId: Record<string, string> = {};
  const syms: string[] = [];
  for (const [id, info] of cryptoEntries) { const s = String(info.binance).toUpperCase(); symToId[s] = id; syms.push(s); }
  const encodedSyms = encodeURIComponent(JSON.stringify(syms));
  let binRows = await fetchJsonWithTimeout(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${encodedSyms}`, 5000);
  if (!Array.isArray(binRows)) binRows = await fetchJsonWithTimeout(`https://api.binance.com/api/v3/ticker/24hr?symbols=${encodedSyms}`, 4500);
  if (!Array.isArray(binRows)) {
    const settled = await Promise.all(syms.map(async (s) => {
      const row = await fetchJsonWithTimeout(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(s)}`, 4000);
      return row && row.symbol ? row : null;
    }));
    binRows = settled.filter(Boolean);
  }
  if (Array.isArray(binRows)) {
    for (const row of binRows) {
      const id = symToId[String(row?.symbol || '').toUpperCase()];
      if (!id) continue;
      const usdtPrice = Number(row.lastPrice);
      const ch = Number(row.priceChangePercent);
      if (usdtPrice > 0) {
        res[id] = { price: Math.round(usdtPrice * usdInr * 100) / 100, usdtPrice: Math.round(usdtPrice * 100) / 100, usdInr, changePct: isNaN(ch) ? undefined : Math.round(ch * 100) / 100, source: 'Binance' };
      }
    }
  }
  return res;
}

async function getMarket(assetMap: Record<string, AssetDef>, sbFetch?: (p: string, m?: string, d?: any, pref?: string) => Promise<Response>) {
  const keyIds = Object.keys(assetMap).sort().join(',');
  const cacheKey = `mkt_v7:${keyIds}`;
  const isDefaultOnly = keyIds === Object.keys(DEFAULT_ASSETS).sort().join(',');
  const memHit = MEM_CACHE[cacheKey];
  if (memHit && Date.now() - memHit.ts < CACHE_TTL_MS) return memHit.data;

  if (isDefaultOnly && sbFetch) {
    try {
      const cr = await sbFetch(`/rest/v1/market_cache?cache_key=eq.${encodeURIComponent('default_v7')}&select=payload,updated_at`);
      if (cr.ok) {
        const rows = await cr.json();
        if (Array.isArray(rows) && rows[0]?.payload && rows[0]?.updated_at && Date.now() - new Date(rows[0].updated_at).getTime() < CACHE_TTL_MS) {
          MEM_CACHE[cacheKey] = { ts: Date.now(), data: rows[0].payload };
          return rows[0].payload;
        }
      }
    } catch (_) {}
  }

  const out: Record<string, any> = {};
  const [binanceCrypto] = await Promise.all([
    getBinanceCryptoRates(assetMap),
    Promise.all(Object.entries(assetMap).map(async ([id, info]) => {
      try {
        const json = await fetchJsonWithTimeout(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(info.y)}?interval=1d&range=1y`, 6800);
        const ch = json?.chart?.result?.[0];
        const quote = ch?.indicators?.quote?.[0] || {};
        const meta = ch?.meta || {};
        const closes: number[] = (quote.close || []).filter((x: any) => typeof x === 'number' && !isNaN(x));
        const highs: number[] = (quote.high || []).filter((x: any) => typeof x === 'number' && !isNaN(x));
        const lows: number[] = (quote.low || []).filter((x: any) => typeof x === 'number' && !isNaN(x));
        const vols: number[] = (quote.volume || []).filter((x: any) => typeof x === 'number' && !isNaN(x) && x > 0);

        const price = meta.regularMarketPrice || closes[closes.length - 1] || 0;
        const prev = closes.length >= 2 ? closes[closes.length - 2] : (meta.chartPreviousClose || price);
        const last30 = closes.slice(-22);
        const hi = last30.length ? Math.max(...last30, price) : price;
        const high52w = Number(meta.fiftyTwoWeekHigh || (closes.length ? Math.max(...closes, price) : price));
        const low52w = Number(meta.fiftyTwoWeekLow || (closes.length ? Math.min(...closes, price) : price));
        const pos52w = high52w > low52w ? Math.max(0, Math.min(1, (price - low52w) / (high52w - low52w))) : 0.5;

        const avgVol20 = vols.length >= 5 ? (vols.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, vols.length)) : 0;
        const latestVol = Number(meta.regularMarketVolume || vols[vols.length - 1] || 0);
        const volRatio = avgVol20 > 0 && latestVol > 0 ? Math.round((latestVol / avgVol20) * 100) / 100 : 1.0;

        const s14 = closes.slice(-14);
        const sma14 = s14.length ? s14.reduce((a, b) => a + b, 0) / s14.length : price;
        const ema20Arr = calcEMASeries(closes, 20);
        const ema50Arr = calcEMASeries(closes, 50);
        const ema200Arr = calcEMASeries(closes, Math.min(200, Math.max(50, closes.length)));
        const ema20 = ema20Arr.length ? ema20Arr[ema20Arr.length - 1] : price;
        const ema50 = ema50Arr.length ? ema50Arr[ema50Arr.length - 1] : price;
        const ema200 = ema200Arr.length ? ema200Arr[ema200Arr.length - 1] : ema50;

        const rsi14 = calcRSI(closes, 14);
        const { macd, macdSignal, macdHist } = calcMACD(closes);
        const { bbUpper, bbLower, bbPos } = calcBollinger(closes, price);
        const volatilityPct = calcVolatilityPct(closes);
        const atrPct = calcATRPercent(highs, lows, closes, price);
        const dipFromHighPct = hi ? Math.round(((hi - price) / hi) * 10000) / 100 : 0;
        const trend = price > ema20 * 1.01 && ema20 >= ema50 ? 'STRONG_UP' : (price > ema20 * 1.005 ? 'UP' : (price < ema20 * 0.99 ? 'DOWN' : 'SIDEWAYS'));
        const aiScore = calcCompositeAIScore(rsi14, dipFromHighPct, macdHist, bbPos, price, ema20, ema50, volRatio, pos52w, info.t === 'CRYPTO');
        const fallingKnife = pos52w < 0.22 && price < ema50 * 0.93 && macdHist < 0;

        out[id] = {
          name: info.n, type: info.t, broker: info.broker, sector: info.sector,
          price: price > 0 ? Math.round(price * 100) / 100 : null,
          changePct: prev ? Math.round(((price - prev) / prev) * 10000) / 100 : 0,
          sma14: sma14 > 0 ? Math.round(sma14 * 100) / 100 : null,
          ema20: ema20 > 0 ? Math.round(ema20 * 100) / 100 : null,
          ema50: ema50 > 0 ? Math.round(ema50 * 100) / 100 : null,
          ema200: ema200 > 0 ? Math.round(ema200 * 100) / 100 : null,
          rsi14, macd, macdSignal, macdHist, bbUpper, bbLower, bbPos,
          volatilityPct, atrPct, volRatio,
          high52w: high52w > 0 ? Math.round(high52w * 100) / 100 : null,
          low52w: low52w > 0 ? Math.round(low52w * 100) / 100 : null,
          pos52w: Math.round(pos52w * 100) / 100,
          fallingKnife, dipFromHighPct, trend, aiScore,
          source: info.t === 'STOCK' ? 'NSE' : 'Binance Fallback',
        };
      } catch (_) {
        out[id] = { name: info.n, type: info.t, broker: info.broker, sector: info.sector, price: null, changePct: 0, sma14: null, ema20: null, ema50: null, ema200: null, rsi14: 50, macdHist: 0, bbPos: 0.5, volatilityPct: 1.5, atrPct: 1.6, volRatio: 1.0, pos52w: 0.5, fallingKnife: false, dipFromHighPct: 0, trend: 'UNKNOWN', aiScore: 50, source: 'N/A' };
      }
    })),
  ]);

  for (const [id, b] of Object.entries(binanceCrypto)) {
    if (b && b.price > 0 && out[id]) {
      const ratio = out[id].price && out[id].price > 0 ? b.price / out[id].price : 1;
      out[id].price = b.price; out[id].usdtPrice = b.usdtPrice; out[id].usdInr = b.usdInr;
      if (typeof b.changePct === 'number') out[id].changePct = b.changePct;
      if (out[id].sma14) out[id].sma14 = Math.round(out[id].sma14 * ratio * 100) / 100;
      if (out[id].ema20) out[id].ema20 = Math.round(out[id].ema20 * ratio * 100) / 100;
      if (out[id].ema50) out[id].ema50 = Math.round(out[id].ema50 * ratio * 100) / 100;
      if (out[id].ema200) out[id].ema200 = Math.round(out[id].ema200 * ratio * 100) / 100;
      out[id].source = b.source;
    }
  }

  MEM_CACHE[cacheKey] = { ts: Date.now(), data: out };
  if (isDefaultOnly && sbFetch) {
    sbFetch('/rest/v1/market_cache?on_conflict=cache_key', 'POST', { cache_key: 'default_v7', payload: out, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates').catch(() => {});
  }
  return out;
}

function cleanXml(str: string) {
  return str.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

async function getRichNews() {
  const hit = MEM_CACHE['news_v6'];
  if (hit && Date.now() - hit.ts < 180_000) return hit.data;
  const feeds = [
    { cat: 'MARKET', url: 'https://news.google.com/rss/search?q=Nifty+50+OR+Sensex+OR+FII+DII+Indian+stock+market+when:2d&hl=en-IN&gl=IN&ceid=IN:en' },
    { cat: 'MACRO',  url: 'https://news.google.com/rss/search?q=RBI+repo+rate+OR+India+inflation+OR+Indian+rupee+economy+when:3d&hl=en-IN&gl=IN&ceid=IN:en' },
    { cat: 'GLOBAL', url: 'https://news.google.com/rss/search?q=Gold+price+India+OR+crude+oil+OR+US+Fed+interest+rate+OR+tariff+market+when:3d&hl=en-IN&gl=IN&ceid=IN:en' },
    { cat: 'CRYPTO', url: 'https://news.google.com/rss/search?q=Bitcoin+price+OR+Ethereum+OR+Solana+OR+Binance+crypto+market+when:2d&hl=en-IN&gl=IN&ceid=IN:en' },
  ];
  const seen = new Set<string>();
  const results: any[] = [];
  await Promise.all(feeds.map(async (f) => {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), 4500);
    try {
      const xml = await (await fetch(f.url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: ctrl.signal })).text();
      clearTimeout(id);
      for (const m of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 5)) {
        const block = m[1];
        const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
        const link = cleanXml(block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
        const pubDate = cleanXml(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '');
        const source = cleanXml(block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || 'Finance News');
        let title = cleanXml(rawTitle);
        if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(' - ' + source).length).trim();
        const key = title.toLowerCase().slice(0, 60);
        if (!title || seen.has(key)) continue;
        seen.add(key);
        const low = title.toLowerCase();
        const isBear = /fall|drop|crash|slump|war|loss|selloff|plunge|weak|tariff|hike|fear|crisis|tank|slip|down/.test(low);
        const isBull = /rally|gain|surge|jump|rise|high|record|cut|inflow|boost|strong|profit|up|rebound/.test(low);
        const isHigh = /rbi|fed|nifty|sensex|crash|rally|oil|crude|inflation|repo|fii|tariff|war|gold|bitcoin|gdp|binance/.test(low);
        results.push({ title, link, source, pubDate, category: f.cat, sentiment: isBear ? 'BEARISH' : (isBull ? 'BULLISH' : 'NEUTRAL'), impact: isHigh ? 'HIGH' : 'MEDIUM' });
      }
    } catch (_) { clearTimeout(id); }
  }));
  results.sort((a, b) => (b.pubDate ? new Date(b.pubDate).getTime() : 0) - (a.pubDate ? new Date(a.pubDate).getTime() : 0));
  const out = results.slice(0, 18);
  MEM_CACHE['news_v6'] = { ts: Date.now(), data: out };
  return out;
}

function detectUserTradeIntent(rawMsg: string, assetMap: Record<string, AssetDef>) {
  const norm = bnToEnDigits(rawMsg || '').toLowerCase();
  const isSell = /বিক্রি|বেচে|বেচলাম|sold|sell korechi|bechi|bikri/.test(norm);
  const isBuy = /কিনেছি|কিনলাম|কিনে|bought|buy korechi|kinechi|kinlam|invest korechi|লাগিয়েছি/.test(norm);
  if (!isBuy && !isSell) return null;
  let asset_id = '';
  if (/nifty|নিফটি/.test(norm)) asset_id = 'nifty';
  else if (/gold|গোল্ড|সোনা/.test(norm)) asset_id = 'gold';
  else if (/silver|সিলভার|রূপা/.test(norm)) asset_id = 'silver';
  else if (/tcs|টিসিএস/.test(norm)) asset_id = 'tcs';
  else if (/hdfc|এইচডিএফসি/.test(norm)) asset_id = 'hdfc';
  else if (/reliance|রিলায়েন্স|রিলায়েন্স/.test(norm)) asset_id = 'reliance';
  else if (/infy|infosys|ইনফোসিস/.test(norm)) asset_id = 'infy';
  else if (/icici|আইসিআইসিআই/.test(norm)) asset_id = 'icici';
  else if (/\bsbi\b|এসবিআই/.test(norm)) asset_id = 'sbi';
  else if (/jupiter|jwl|জুপিটার/.test(norm)) asset_id = 'jwl';
  else if (/ola|ওলা/.test(norm)) asset_id = 'olaelec';
  else if (/btc|bitcoin|বিটকয়েন/.test(norm)) asset_id = 'btc';
  else if (/eth|ethereum|ইথেরিয়াম/.test(norm)) asset_id = 'eth';
  else if (/\bsol\b|solana|সোলানা/.test(norm)) asset_id = 'sol';
  if (!asset_id) {
    for (const [id, info] of Object.entries(assetMap)) {
      const symBase = info.y.replace(/\.NS$|-INR$/i, '').toLowerCase();
      if (norm.includes(id) || norm.includes(symBase) || norm.includes(info.n.toLowerCase())) { asset_id = id; break; }
    }
  }
  if (!asset_id || !assetMap[asset_id]) return null;
  const nums = [...norm.matchAll(/\b(\d{2,6}(?:\.\d+)?)\b/g)].map(m => Number(m[1])).filter(n => n >= 50 && n !== 50 && n <= 500000);
  const amount_inr = nums.length ? nums[0] : 0;
  if (!amount_inr || amount_inr < 50) return null;
  const broker = /binance|বাইনান্স|বাইনেন্স/.test(norm) ? 'Binance' : (/groww|গ্রো/.test(norm) ? 'Groww' : assetMap[asset_id].broker);
  return { action: isSell ? 'SELL' : 'BUY', asset_id, amount_inr: Math.round(amount_inr * 100) / 100, broker, note: `Detected from chat (${broker})` };
}

async function callGeminiJson(key: string, prompt: string, fastMode = false): Promise<{ data: any | null; err: string }> {
  const endpoints = [
    { u: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', cfg: fastMode ? { temperature: 0.25, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } } : { temperature: 0.25, responseMimeType: 'application/json' } },
    { u: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', cfg: { temperature: 0.25, responseMimeType: 'application/json' } },
  ];
  let lastErr = '';
  for (const ep of endpoints) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 24000);
    try {
      const r = await fetch(ep.u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: ep.cfg }), signal: ctrl.signal });
      clearTimeout(timer);
      if (!r.ok) { lastErr = `HTTP ${r.status}`; continue; }
      const txt = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const s = txt.indexOf('{'), e = txt.lastIndexOf('}');
      const p = JSON.parse(s >= 0 && e > s ? txt.slice(s, e + 1) : txt);
      if (p && typeof p === 'object') return { data: p, err: '' };
      lastErr = 'JSON err';
    } catch (e: any) { clearTimeout(timer); lastErr = e?.message || 'Err'; }
  }
  return { data: null, err: lastErr };
}

// ===== v7.0 3-ANALYST AI COMMITTEE + LOSS PROTECTION ENGINE =====
function buildSectorExposure(hold: Record<string, any>, mkt: Record<string, any>, assetMap: Record<string, AssetDef>) {
  const sec: Record<string, number> = {};
  for (const [id, h] of Object.entries(hold)) {
    if (!h?.qty) continue;
    const info = assetMap[id];
    const sector = info?.sector || 'OTHER';
    const val = mkt[id]?.price ? h.qty * mkt[id].price : Number(h.investedINR || 0);
    sec[sector] = (sec[sector] || 0) + val;
  }
  return sec;
}

function quantCommitteePlan(
  mkt: Record<string, any>,
  cash: number,
  hold: Record<string, any>,
  w: any,
  richNews: any[],
  totalPortfolio: number,
  assetMap: Record<string, AssetDef>,
  rpKey: RiskProfileKey
) {
  const rp = RISK_PROFILES[rpKey] || RISK_PROFILES.BALANCED;
  const regimeInfo = evaluateMarketRegime(mkt, richNews);
  const sectorVal = buildSectorExposure(hold, mkt, assetMap);
  const actions: any[] = [];
  const rejected: any[] = [];
  const strats: string[] = [];

  // 1. Evaluate existing holdings for Partial Profit-Lock, Trailing Stop-Loss, Hard Stop-Loss & Over-Concentration
  for (const [id, h] of Object.entries(hold)) {
    const m = mkt[id];
    const info = assetMap[id];
    if (!m?.price || !info || !h?.qty || !h?.investedINR) continue;
    const curVal = h.qty * m.price;
    const pnlPct = ((curVal - h.investedINR) / h.investedINR) * 100;
    const peakPrice = Math.max(Number(h.peakPrice || m.price), m.price);
    const dropFromPeakPct = peakPrice > 0 ? ((peakPrice - m.price) / peakPrice) * 100 : 0;
    const pctOfPort = totalPortfolio > 0 ? (curVal / totalPortfolio) * 100 : 0;
    const slLimit = info.t === 'CRYPTO' ? rp.cryptoStopLossPct : rp.stockStopLossPct;

    // A) Partial Profit Booking (50%) on hitting target for the first time
    if (pnlPct >= rp.profitTargetPct && !h.partialBooked) {
      actions.push({
        action: 'SELL', asset_id: id, asset_name: info.n,
        amount_inr: Math.round(curVal * 0.5),
        sell_ratio: 0.5,
        is_partial_profit: true,
        price: m.price, confidence: 89, target_pct: rp.profitTargetPct, stop_loss_pct: rp.trailingDropPct,
        votes: '3/3 Approved',
        reason_bn: `Partial Profit-Lock (50%): ${info.n} hit +${pnlPct.toFixed(1)}% (RSI ${m.rsi14}). Locking half the profit & keeping 50% with -${rp.trailingDropPct}% Trailing Stop-Loss.`,
      });
      strats.push('Partial Profit-Lock');
    }
    // B) Trailing Stop-Loss on already partial-booked winner (or any position that ran +6%+ then reversed)
    else if ((h.partialBooked || peakPrice >= (h.investedINR / h.qty) * 1.07) && dropFromPeakPct >= rp.trailingDropPct) {
      actions.push({
        action: 'SELL', asset_id: id, asset_name: info.n,
        amount_inr: Math.round(curVal),
        sell_ratio: 1,
        price: m.price, confidence: 91, target_pct: rp.profitTargetPct, stop_loss_pct: rp.trailingDropPct,
        votes: '3/3 Approved',
        reason_bn: `Trailing Stop-Loss: ${info.n} pulled back -${dropFromPeakPct.toFixed(1)}% from peak ₹${peakPrice.toFixed(1)} — securing remaining gains.`,
      });
      strats.push('Trailing Stop-Loss');
    }
    // C) Hard Stop-Loss (both Crypto AND Stocks to prevent -50%/-70% wipeouts)
    else if (pnlPct <= -slLimit) {
      actions.push({
        action: 'SELL', asset_id: id, asset_name: info.n,
        amount_inr: Math.round(curVal),
        sell_ratio: 1,
        price: m.price, confidence: 93, target_pct: rp.profitTargetPct, stop_loss_pct: slLimit,
        votes: '3/3 Risk Veto-Exit',
        reason_bn: `Capital Protection Stop-Loss: ${info.n} is down ${pnlPct.toFixed(1)}% (limit -${slLimit}% for ${rp.label} profile) — exiting to prevent deep drawdown.`,
      });
      strats.push('Dynamic Stop-Loss');
    }
    // D) Over-concentration trim (> maxStockPct + 8%)
    else if (pctOfPort > (rp.maxStockPct * 100 + 8)) {
      const trimAmt = Math.round(curVal - totalPortfolio * rp.maxStockPct);
      if (trimAmt >= 300) {
        actions.push({
          action: 'SELL', asset_id: id, asset_name: info.n,
          amount_inr: trimAmt,
          sell_ratio: Math.min(0.85, trimAmt / curVal),
          price: m.price, confidence: 84, target_pct: rp.profitTargetPct, stop_loss_pct: slLimit,
          votes: '3/3 Risk Rebalance',
          reason_bn: `AI Rebalance: ${info.n} reached ${pctOfPort.toFixed(1)}% of portfolio (limit ${Math.round(rp.maxStockPct * 100)}%) — trimming excess risk.`,
        });
        strats.push('AI Rebalance');
      }
    }
  }

  // 2. Evaluate BUY candidates through the 3-Analyst Committee
  const buf = getCashBuffer(totalPortfolio, rpKey);
  const maxPerRun = Math.max(800, Math.round(totalPortfolio * rp.maxDeployPct));
  let rem = Math.min(maxPerRun, Math.max(0, cash - buf));
  const maxSectorInr = Math.round(totalPortfolio * rp.maxSectorPct);

  const scoredCands: any[] = [];
  for (const [id, m] of Object.entries(mkt)) {
    const info = assetMap[id];
    if (!info || !m?.price) continue;

    // Chief Risk Officer VETO Checks (Record in "Why AI Said NO"!)
    if (info.t === 'CRYPTO' && rp.maxCryptoPct <= 0) {
      rejected.push({ asset_id: id, asset_name: info.n, analyst: '🛡️ Risk Officer VETO', reason: `Crypto disabled in "${rp.label}" profile (0% max).` });
      continue;
    }
    if (regimeInfo.regime === 'SHIELD' && info.sector !== 'GOLD_HEDGE' && id !== 'nifty') {
      rejected.push({ asset_id: id, asset_name: info.n, analyst: '🌍 Macro Shield VETO', reason: `Market in Shield Mode (Nifty weak) — paused risky stock/crypto entries.` });
      continue;
    }
    if (m.fallingKnife) {
      rejected.push({ asset_id: id, asset_name: info.n, analyst: '📊 Tech + Quality VETO', reason: `Falling-Knife trap: near 52W low (${Math.round((m.pos52w || 0) * 100)}%) & negative MACD.` });
      continue;
    }
    if (Number(m.rsi14 || 50) > 68) {
      rejected.push({ asset_id: id, asset_name: info.n, analyst: '📊 Technical Analyst', reason: `Overbought (RSI ${m.rsi14}) — avoiding buying at peak.` });
      continue;
    }

    const cap = getAssetCap(info.t, totalPortfolio, rpKey);
    const curHeld = Number(hold[id]?.investedINR || 0);
    const room = cap - curHeld;
    if (room < 200) {
      rejected.push({ asset_id: id, asset_name: info.n, analyst: '🛡️ Risk Officer VETO', reason: `Single-asset cap (${Math.round((info.t === 'CRYPTO' ? rp.maxCryptoPct : rp.maxStockPct) * 100)}%) already reached.` });
      continue;
    }

    const curSec = Number(sectorVal[info.sector] || 0);
    const secRoom = maxSectorInr - curSec;
    if (secRoom < 200) {
      rejected.push({ asset_id: id, asset_name: info.n, analyst: '🛡️ Risk Officer VETO', reason: `${info.sector} sector limit (${Math.round(rp.maxSectorPct * 100)}%) full — protecting diversification.` });
      continue;
    }

    const effectiveRoom = Math.min(room, secRoom);
    let score = Number(m.aiScore || 50);
    if (m.dipFromHighPct >= 2.5) score += 8 * (w.dip_buying || 1);
    if (m.macdHist > 0) score += 6;
    if (m.volRatio >= 1.2) score += 5;
    if (regimeInfo.regime === 'SHIELD' && info.sector === 'GOLD_HEDGE') score += 18;
    if (id === 'nifty') score += 6 * (w.smart_sip || 1);
    if (info.sector === 'GOLD_HEDGE') score += 5 * (w.gold_hedge || 1);
    if (m.atrPct > 4.2) score -= 6;

    // 3-Analyst Vote count
    const techYes = (m.aiScore >= 56 || m.dipFromHighPct >= 2.2 || m.rsi14 < 46) && (m.volRatio >= 0.65);
    const macroYes = regimeInfo.regime === 'BULL' || (regimeInfo.regime === 'SIDEWAYS' && (id === 'nifty' || info.sector === 'GOLD_HEDGE' || m.aiScore >= 60)) || (regimeInfo.regime === 'SHIELD' && info.sector === 'GOLD_HEDGE');
    const riskYes = !m.fallingKnife && effectiveRoom >= 200;
    const yesVotes = (techYes ? 1 : 0) + (macroYes ? 1 : 0) + (riskYes ? 1 : 0);

    if (yesVotes < 2 || !riskYes) {
      rejected.push({ asset_id: id, asset_name: info.n, analyst: '📊 Technical/Macro', reason: `Only ${yesVotes}/3 committee votes (AI Score ${m.aiScore}/100, Vol ${m.volRatio}x) — waiting for stronger signal.` });
      continue;
    }

    scoredCands.push({ id, info, m, room: effectiveRoom, score, yesVotes });
  }

  scoredCands.sort((a, b) => b.score - a.score);

  for (const c of scoredCands.slice(0, 2)) {
    if (rem < 200) {
      rejected.push({ asset_id: c.id, asset_name: c.info.n, analyst: '🛡️ Risk Officer', reason: `Cash buffer (₹${buf}) preserved — keeping dry powder for future dips.` });
      continue;
    }
    const amt = Math.min(rem >= 500 ? Math.round(rem * 0.55) : rem, c.room);
    if (amt >= 200) {
      const dip = c.m.dipFromHighPct >= 2.5 || c.m.rsi14 < 46 || c.m.bbPos <= 0.25;
      const sl = c.info.t === 'CRYPTO' ? rp.cryptoStopLossPct : rp.stockStopLossPct;
      actions.push({
        action: 'BUY', asset_id: c.id, asset_name: c.info.n,
        amount_inr: amt, price: c.m.price,
        confidence: Math.min(95, Math.max(65, Number(c.m.aiScore || 72))),
        target_pct: rp.profitTargetPct, stop_loss_pct: sl,
        votes: `${c.yesVotes}/3 Approved`,
        reason_bn: regimeInfo.regime === 'SHIELD'
          ? `Shield Mode Hedge: Buying ${c.info.n} (AI Score ${c.m.aiScore}/100, Vol ${c.m.volRatio}x) to protect portfolio during weak market.`
          : (dip
            ? `Confirmed Dip (${c.yesVotes}/3): ${c.info.n} is ${c.m.dipFromHighPct}% below high (RSI ${c.m.rsi14}, Vol ${c.m.volRatio}x, 52W ${Math.round((c.m.pos52w || 0.5) * 100)}%) — safe Buy on Dip.`
            : `Smart SIP (${c.yesVotes}/3): ${c.info.n} trending ${c.m.trend} with AI Score ${c.m.aiScore}/100 & Vol ${c.m.volRatio}x.`),
      });
      rem -= amt;
      sectorVal[c.info.sector] = (sectorVal[c.info.sector] || 0) + amt;
      strats.push(regimeInfo.regime === 'SHIELD' ? 'Market Shield' : (dip ? 'Buy on Dip' : (c.info.sector === 'GOLD_HEDGE' ? 'Gold Hedge' : 'Smart SIP')));
    }
  }

  if (!actions.length) {
    actions.push({
      action: 'HOLD', asset_id: 'nifty', asset_name: 'Portfolio Cash Shield',
      amount_inr: 0, price: mkt.nifty?.price || 0, confidence: 82, votes: '3/3 Approved',
      reason_bn: regimeInfo.regime === 'SHIELD'
        ? 'Shield Mode active: Holding cash & safe assets until market stabilizes.'
        : 'All risk caps & safety buffers respected — no forced trades today.',
    });
    strats.push(regimeInfo.regime === 'SHIELD' ? 'Market Shield (Hold)' : 'Disciplined Hold');
  }

  const st = [...new Set(strats)].join(' + ');
  const committee = {
    technical: `Scanned ${Object.keys(mkt).length} assets for RSI, MACD, Bollinger, ATR & Volume Spike; blocked falling-knife traps.`,
    macro: `${regimeInfo.mood_label} — Nifty ${regimeInfo.nifty_chg >= 0 ? '+' : ''}${regimeInfo.nifty_chg}% (RSI ${regimeInfo.nifty_rsi}), News ${regimeInfo.bull_news} Bull / ${regimeInfo.bear_news} Bear.`,
    risk: `Profile: ${rp.label} • Max Stock ${Math.round(rp.maxStockPct * 100)}%, Sector ${Math.round(rp.maxSectorPct * 100)}%, Crypto ${Math.round(rp.maxCryptoPct * 100)}%, Stop-Loss -${rp.stockStopLossPct}% / Trailing -${rp.trailingDropPct}%.`,
  };

  return {
    market_summary_bn: `3-Analyst Committee (${rp.label} • ${regimeInfo.regime}): Applied "${st}". ${regimeInfo.mood_summary}`,
    strategy_used: st,
    lesson_learned_bn: 'Multi-analyst consensus + sector caps + trailing stop-loss protects capital first and lets winners compound.',
    committee,
    market_regime: regimeInfo,
    rejected_candidates: rejected.slice(0, 5),
    actions,
  };
}

function quantChatReply(msg: string, mkt: Record<string, any>, cash: number, hold: Record<string, any>, news: string[], totalPortfolio: number, detectedSync: any, assetMap: Record<string, AssetDef>, rpKey: RiskProfileKey, lang = 'en') {
  const isEn = lang === 'en';
  const rp = RISK_PROFILES[rpKey] || RISK_PROFILES.BALANCED;
  if (detectedSync && assetMap[detectedSync.asset_id]) {
    const info = assetMap[detectedSync.asset_id];
    return {
      reply_bn: isEn
        ? `Detected your ${detectedSync.broker} trade (${detectedSync.action} ${info.n} ₹${detectedSync.amount_inr}). Click the green Sync button below to update your active wallet.`
        : `আপনার ${detectedSync.broker}-এর ট্রেড (${info.n} — ${detectedSync.action} ₹${detectedSync.amount_inr}) শনাক্ত করেছি। নিচের সবুজ সিঙ্ক বাটনে ক্লিক করলেই বর্তমান ওয়ালেট আপডেট হয়ে যাবে।`,
      steps: [isEn ? 'Click the green Sync button below.' : 'নিচের সবুজ সিঙ্ক বাটনে ক্লিক করুন।'],
      suggested_sync: detectedSync,
    };
  }
  const steps: string[] = [];
  for (const [id, h] of Object.entries(hold)) {
    const m = mkt[id];
    if (!m?.price || !h?.qty || !h?.investedINR) continue;
    const val = h.qty * m.price, pnl = ((val - h.investedINR) / h.investedINR) * 100;
    if (pnl >= rp.profitTargetPct) steps.push(`${m.broker}: Partial Profit-Lock (50%) on ${m.name} (+${pnl.toFixed(1)}%, RSI ${m.rsi14}) + Trailing Stop -${rp.trailingDropPct}%.`);
    else if (pnl <= -(m.type === 'CRYPTO' ? rp.cryptoStopLossPct : rp.stockStopLossPct)) steps.push(`${m.broker}: Stop-Loss review on ${m.name} (${pnl.toFixed(1)}%).`);
  }
  const buf = getCashBuffer(totalPortfolio, rpKey);
  const avail = Math.max(0, cash - buf);
  const ranked = Object.entries(mkt).filter(([id, m]) => m?.price && assetMap[id] && !m.fallingKnife).map(([id, m]) => {
    const cap = getAssetCap(assetMap[id].t, totalPortfolio, rpKey);
    const room = Math.max(0, cap - (hold[id]?.investedINR || 0));
    const score = Number(m.aiScore || 50) + (id === 'nifty' ? 5 : 0) + ((id === 'gold' || id === 'silver') ? 4 : 0);
    return { id, m, room, score };
  }).filter(x => x.room >= 200).sort((a, b) => b.score - a.score);

  if (avail >= 250 && ranked.length) {
    let rem = Math.min(avail, Math.max(800, Math.round(totalPortfolio * rp.maxDeployPct)));
    for (const c of ranked.slice(0, 2)) {
      const amt = Math.min(Math.round(rem * 0.55), c.room);
      if (amt >= 200) {
        steps.push(`${c.m.broker}: BUY ${c.m.name} ₹${amt} (Price ₹${c.m.price}, AI Score ${c.m.aiScore}/100, RSI ${c.m.rsi14}, Vol ${c.m.volRatio || 1}x).`);
        rem -= amt;
      }
    }
  } else {
    steps.push(`Cash is ₹${Math.round(cash)} — hold new entries to preserve ₹${buf} (${rp.label} buffer).`);
  }
  return {
    reply_bn: `SafeYield v7.0 Committee (${rp.label}) Analysis for your ₹${Math.round(totalPortfolio)} wallet:`,
    steps,
    suggested_sync: null,
  };
}

function runBacktestSimulation(closes: number[], dates: string[], capital: number, isCrypto: boolean) {
  const n = closes.length;
  const bhShares = capital / closes[0];
  const bhCurve: number[] = [], dipCurve: number[] = [], sipCurve: number[] = [];
  let dCash = capital, dShares = 0, dCost = 0, dPeak = 0, dPartial = false, dTrades = 0;
  const stepGap = Math.max(1, Math.floor(n / 10));
  const tranche = capital / 10;
  let sCash = capital, sShares = 0, sTrades = 0;
  const calcMaxDD = (arr: number[]) => {
    let peak = arr[0] || 1, maxDD = 0;
    for (const v of arr) { if (v > peak) peak = v; const dd = ((peak - v) / peak) * 100; if (dd > maxDD) maxDD = dd; }
    return Math.round(maxDD * 100) / 100;
  };
  for (let i = 0; i < n; i++) {
    const p = closes[i];
    bhCurve.push(Math.round(bhShares * p * 100) / 100);
    if (i % stepGap === 0 && sCash >= tranche * 0.9) { const spend = Math.min(sCash, tranche); sShares += spend / p; sCash -= spend; sTrades++; }
    sipCurve.push(Math.round((sCash + sShares * p) * 100) / 100);
    const hist = closes.slice(Math.max(0, i - 21), i + 1);
    const rsi = calcRSI(hist, 14);
    const hi = Math.max(...hist);
    const dipPct = hi > 0 ? ((hi - p) / hi) * 100 : 0;
    if (dShares > 0 && dCost > 0) {
      if (p > dPeak) dPeak = p;
      const curVal = dShares * p, pnlPct = ((curVal - dCost) / dCost) * 100;
      const trailDrop = dPeak > 0 ? ((dPeak - p) / dPeak) * 100 : 0;
      if (pnlPct >= 10 && !dPartial) {
        dCash += curVal * 0.5; dShares *= 0.5; dCost *= 0.5; dPartial = true; dTrades++;
      } else if ((dPartial && trailDrop >= 5) || pnlPct <= -(isCrypto ? 7 : 10)) {
        dCash += curVal; dShares = 0; dCost = 0; dPeak = 0; dPartial = false; dTrades++;
      }
    }
    if (dCash >= capital * 0.15 && (dipPct >= 2.5 || rsi < 46 || (i === 0 && dShares === 0))) {
      const spend = Math.min(dCash, capital * 0.35); dShares += spend / p; dCost += spend; dCash -= spend; dPeak = Math.max(dPeak, p); dTrades++;
    }
    dipCurve.push(Math.round((dCash + dShares * p) * 100) / 100);
  }
  const finalDip = dipCurve[n - 1] || capital, finalSip = sipCurve[n - 1] || capital, finalBh = bhCurve[n - 1] || capital;
  const dipRet = Math.round(((finalDip - capital) / capital) * 10000) / 100;
  const sipRet = Math.round(((finalSip - capital) / capital) * 10000) / 100;
  const bhRet = Math.round(((finalBh - capital) / capital) * 10000) / 100;
  let winner = 'Buy on Dip + Trailing Stop';
  if (sipRet >= dipRet && sipRet >= bhRet) winner = 'Smart SIP';
  else if (bhRet > dipRet && bhRet > sipRet) winner = 'Buy & Hold';
  const stride = Math.max(1, Math.ceil(n / 45));
  const labels: string[] = [], cDip: number[] = [], cSip: number[] = [], cBh: number[] = [];
  for (let i = 0; i < n; i += stride) { labels.push(dates[i]); cDip.push(dipCurve[i]); cSip.push(sipCurve[i]); cBh.push(bhCurve[i]); }
  if ((n - 1) % stride !== 0) { labels.push(dates[n - 1]); cDip.push(finalDip); cSip.push(finalSip); cBh.push(finalBh); }
  return {
    days: n, labels, curves: { dip: cDip, sip: cSip, buy_hold: cBh },
    summary: {
      winner,
      dip_strategy: { final_value: finalDip, return_pct: dipRet, max_drawdown_pct: calcMaxDD(dipCurve), trades: dTrades },
      smart_sip:    { final_value: finalSip, return_pct: sipRet, max_drawdown_pct: calcMaxDD(sipCurve), trades: sTrades },
      buy_hold:     { final_value: finalBh,  return_pct: bhRet,  max_drawdown_pct: calcMaxDD(bhCurve),  trades: 1 },
    },
  };
}

async function evaluateAlertsForUser(mkt: Record<string, any>, hold: Record<string, any>, tg: any) {
  const lines: string[] = [];
  const rsiLim = Number(tg?.rsi_below ?? 40), dipLim = Number(tg?.dip_pct ?? 3), profLim = Number(tg?.profit_pct ?? 10);
  for (const [, m] of Object.entries(mkt)) {
    if (!m?.price || m.fallingKnife) continue;
    if (Number(m.dipFromHighPct || 0) >= dipLim || Number(m.rsi14 || 50) <= rsiLim) {
      lines.push(`🟢 <b>Dip Opportunity:</b> ${m.name} — ₹${m.price} (RSI ${m.rsi14}, Vol ${m.volRatio || 1}x, AI Score ${m.aiScore}/100)`);
    }
  }
  for (const [id, h] of Object.entries(hold)) {
    const m = mkt[id];
    if (!m?.price || !h?.qty || !h?.investedINR) continue;
    const pnlPct = ((h.qty * m.price - h.investedINR) / h.investedINR) * 100;
    if (pnlPct >= profLim) lines.push(`🏆 <b>Profit-Lock Alert:</b> ${m.name} is +${pnlPct.toFixed(1)}% (Value ₹${Math.round(h.qty * m.price)})`);
    else if (pnlPct <= -(m.type === 'CRYPTO' ? 7 : 10)) lines.push(`🔴 <b>Stop-Loss Warning:</b> ${m.name} is down ${pnlPct.toFixed(1)}%!`);
  }
  return lines;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const reqLang = String(body.lang || 'en').toLowerCase();
    const reqLangName = getLangName(reqLang);
    const walletMode: 'PAPER' | 'REAL' = String(body.wallet_mode || '').toUpperCase() === 'REAL' ? 'REAL' : 'PAPER';

    if (body.mode === 'news_only') {
      const news = await getRichNews();
      return new Response(JSON.stringify({ ok: true, mode: 'news_only', news }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const gKey = (Deno.env.get('GEMINI_API_KEY') || body.gemini_key || '').trim();
    const sbUrl = Deno.env.get('SUPABASE_URL') || '';
    const adminSecretKey = (Deno.env.get('SB_ADMIN_KEY') || '').trim();
    const serviceKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
    const anonKey = (Deno.env.get('SUPABASE_ANON_KEY') || req.headers.get('apikey') || '').trim();
    const candidates = [adminSecretKey, serviceKey, anonKey].filter(Boolean);

    const sbFetch = async (path: string, method = 'GET', data?: any, prefer?: string) => {
      let lastRes: Response | null = null;
      for (const k of candidates) {
        const hdr: Record<string, string> = { 'Content-Type': 'application/json', apikey: k };
        if (k.startsWith('eyJ')) hdr['Authorization'] = `Bearer ${k}`;
        if (prefer) hdr['Prefer'] = prefer;
        const res = await fetch(`${sbUrl}${path}`, { method, headers: hdr, body: data ? JSON.stringify(data) : undefined });
        lastRes = res;
        if (res.status !== 401 && res.status !== 403) return res;
      }
      return lastRes!;
    };

    if (body.mode === 'check_username') {
      const u = String(body.username || '').trim().toLowerCase();
      const em = String(body.email || '').trim().toLowerCase();
      const r1 = await sbFetch(`/rest/v1/user_profiles?username=eq.${encodeURIComponent(u)}&select=id`);
      const rows1 = r1.ok ? await r1.json() : [];
      if (Array.isArray(rows1) && rows1.length) return new Response(JSON.stringify({ ok: true, available: false, reason: 'This username is already taken — please pick another.' }), { headers: { ...cors, 'Content-Type': 'application/json' } });
      if (em) {
        const r2 = await sbFetch(`/rest/v1/user_profiles?email=eq.${encodeURIComponent(em)}&select=id`);
        const rows2 = r2.ok ? await r2.json() : [];
        if (Array.isArray(rows2) && rows2.length) return new Response(JSON.stringify({ ok: true, available: false, reason: 'An account already exists with this email — please Sign In.' }), { headers: { ...cors, 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ ok: true, available: true }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'resolve_login') {
      const u = String(body.username || '').trim().toLowerCase();
      const r = await sbFetch(`/rest/v1/user_profiles?username=eq.${encodeURIComponent(u)}&select=email`);
      const rows = r.ok ? await r.json() : [];
      const email = Array.isArray(rows) && rows[0]?.email ? rows[0].email : '';
      return new Response(JSON.stringify({ ok: true, email }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'get_benchmark') {
      const hit = MEM_CACHE['bench_nifty'];
      if (hit && Date.now() - hit.ts < 600_000) return new Response(JSON.stringify({ ok: true, nifty_series: hit.data }), { headers: { ...cors, 'Content-Type': 'application/json' } });
      const j = await fetchJsonWithTimeout('https://query1.finance.yahoo.com/v8/finance/chart/NIFTYBEES.NS?interval=1d&range=3mo', 6000);
      const closes: number[] = (j?.chart?.result?.[0]?.indicators?.quote?.[0]?.close || []).filter((x: any) => typeof x === 'number' && !isNaN(x));
      MEM_CACHE['bench_nifty'] = { ts: Date.now(), data: closes };
      return new Response(JSON.stringify({ ok: true, nifty_series: closes }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    // ===== DAILY SCHEDULED CRON (Auto-Trade Paper Sandbox + Telegram Alerts) =====
    if (body.mode === 'daily_cron') {
      const [mkt, richNews] = await Promise.all([getMarket(DEFAULT_ASSETS, sbFetch), getRichNews()]);
      const allSt = await sbFetch('/rest/v1/safeyield_state?select=sync_id,cash,practice_day,holdings,profile');
      const rows = allSt.ok ? await allSt.json() : [];
      const todayIST = getISTDateStr(new Date());
      let sentUsers = 0, autoTraded = 0;

      for (const row of (Array.isArray(rows) ? rows : [])) {
        const sid = String(row?.sync_id || '');
        const prof = row?.profile || {};
        // 1. Send Telegram alerts if configured
        const tg = prof.telegram;
        if (tg?.enabled && tg?.bot_token && tg?.chat_id) {
          const lines = await evaluateAlertsForUser(mkt, row.holdings || {}, tg);
          if (lines.length) {
            await sendTelegramMessage(tg.bot_token, tg.chat_id, `🛡️ <b>SafeYield AI v7.0 Daily Alert</b>\n\n${lines.slice(0, 8).join('\n')}`).then(() => { sentUsers++; }).catch(() => {});
          }
        }
        // 2. Auto-run Paper Wallet AI Sandbox once per day if enabled (non-::real & AI_AUTO)
        if (!sid || sid.endsWith('::real') || prof.ai_control_mode === 'AI_COPILOT' || prof.auto_daily_trade === false) continue;
        const lastLogR = await sbFetch(`/rest/v1/ai_logs?sync_id=eq.${encodeURIComponent(sid)}&brain_mode=neq.REAL_SYNC&order=created_at.desc&limit=1&select=created_at`);
        const lastRows = lastLogR.ok ? await lastLogR.json() : [];
        const lastRun = Array.isArray(lastRows) && lastRows[0]?.created_at ? getISTDateStr(new Date(lastRows[0].created_at)) : '';
        if (lastRun === todayIST) continue;

        const mR0 = await sbFetch(`/rest/v1/ai_memory?sync_id=eq.${encodeURIComponent(sid)}&select=*`);
        const mRows0 = mR0.ok ? await mR0.json() : [];
        const mem0 = Array.isArray(mRows0) && mRows0[0] ? mRows0[0] : { initial_capital: 10000, win_count: 0, loss_count: 0, total_trades: 0, strategy_weights: { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: [] };
        let uCash = Number(row.cash ?? 10000);
        const uDay = Number(row.practice_day ?? 1);
        const uHold: Record<string, any> = row.holdings && typeof row.holdings === 'object' ? { ...row.holdings } : {};
        const uRp = getRiskProfileKey(prof.risk_profile);
        let preInv0 = 0;
        for (const [k, h] of Object.entries(uHold)) preInv0 += mkt[k]?.price ? h.qty * mkt[k].price : Number(h.investedINR || 0);
        const preTot0 = uCash + preInv0;
        const plan = quantCommitteePlan(mkt, uCash, uHold, mem0.strategy_weights || {}, richNews, preTot0, DEFAULT_ASSETS, uRp);
        const exec0: any[] = [];
        let w0 = Number(mem0.win_count || 0), l0 = Number(mem0.loss_count || 0), tr0 = Number(mem0.total_trades || 0);
        for (const ac of plan.actions) {
          const id = ac.asset_id, m = mkt[id];
          if (!m?.price) continue;
          if (ac.action === 'SELL' && uHold[id]?.qty > 0) {
            const sr = Math.min(1, Number(ac.sell_ratio || 1));
            const sv = uHold[id].qty * m.price * sr, cs = uHold[id].investedINR * sr, pf = sv - cs;
            uCash += sv;
            if (sr >= 0.98) delete uHold[id];
            else { uHold[id] = { ...uHold[id], qty: uHold[id].qty * (1 - sr), investedINR: Math.max(0, uHold[id].investedINR - cs), partialBooked: true, peakPrice: Math.max(Number(uHold[id].peakPrice || m.price), m.price) }; }
            tr0++; if (pf >= 0) w0++; else l0++;
            exec0.push({ ...ac, amount_inr: Math.round(sv), pnl_inr: Math.round(pf) });
          } else if (ac.action === 'BUY' && ac.amount_inr >= 200 && uCash >= ac.amount_inr) {
            uCash -= ac.amount_inr;
            if (!uHold[id]) uHold[id] = { qty: 0, investedINR: 0, peakPrice: m.price, partialBooked: false };
            uHold[id].qty += ac.amount_inr / m.price;
            uHold[id].investedINR += ac.amount_inr;
            uHold[id].peakPrice = Math.max(Number(uHold[id].peakPrice || m.price), m.price);
            tr0++;
            exec0.push(ac);
          } else if (ac.action === 'HOLD') exec0.push(ac);
        }
        let postInv0 = 0; for (const [k, h] of Object.entries(uHold)) postInv0 += mkt[k]?.price ? h.qty * mkt[k].price : Number(h.investedINR || 0);
        const postTot0 = Math.round((uCash + postInv0) * 100) / 100;
        const ic0 = Number(mem0.initial_capital || 10000);
        const nextDay0 = Math.min(30, uDay + 1);
        await sbFetch('/rest/v1/safeyield_state?on_conflict=sync_id', 'POST', { sync_id: sid, cash: Math.round(uCash * 100) / 100, practice_day: nextDay0, holdings: uHold, profile: prof, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates');
        await sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', { sync_id: sid, initial_capital: ic0, win_count: w0, loss_count: l0, total_trades: tr0, strategy_weights: mem0.strategy_weights || {}, lessons: mem0.lessons || [], last_portfolio_value: postTot0, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates');
        await sbFetch('/rest/v1/ai_logs', 'POST', { sync_id: sid, day_number: uDay, brain_mode: 'QUANT_ENGINE', strategy_used: `Auto-Cron: ${plan.strategy_used}`, summary_bn: plan.market_summary_bn, lesson_bn: plan.lesson_learned_bn, news_headlines: richNews.slice(0, 6).map((x: any) => x.title), market_snapshot: mkt, actions_taken: exec0, portfolio_value: postTot0, pnl_pct: ic0 > 0 ? Math.round(((postTot0 - ic0) / ic0) * 10000) / 100 : 0 });
        autoTraded++;
      }
      return new Response(JSON.stringify({ ok: true, mode: 'daily_cron', notified_users: sentUsers, auto_traded_users: autoTraded }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const authHdr = req.headers.get('Authorization') || '';
    const bearerJwt = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : '';
    const userJwt = String(body.user_jwt || bearerJwt || '').trim();
    const authUser = userJwt ? await verifyAuthUser(sbUrl, anonKey || adminSecretKey || serviceKey, userJwt) : null;

    const getProfileByUserId = async (uid: string) => {
      const pr = await sbFetch(`/rest/v1/user_profiles?id=eq.${encodeURIComponent(uid)}&select=*`);
      const rows = pr.ok ? await pr.json() : [];
      return Array.isArray(rows) && rows[0] ? rows[0] : null;
    };

    const ensureProfileForAuthUser = async (u: any, overrides?: any) => {
      const existing = await getProfileByUserId(u.id);
      if (existing) return existing;
      const meta = u.user_metadata || {};
      const email = String(u.email || '').trim().toLowerCase();
      let username = String(overrides?.username || meta.username || email.split('@')[0] || 'user').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
      if (username.length < 3) username = 'user_' + u.id.slice(0, 6);
      const phone = String(overrides?.phone || meta.phone || '').trim();
      let initialCap = Number(overrides?.initial_capital ?? meta.initial_capital ?? 10000);
      if (isNaN(initialCap) || initialCap < 1000 || initialCap > 10000000) initialCap = 10000;
      const uChk = await sbFetch(`/rest/v1/user_profiles?username=eq.${encodeURIComponent(username)}&select=id`);
      const uRows = uChk.ok ? await uChk.json() : [];
      if (Array.isArray(uRows) && uRows.length > 0) username = `${username.slice(0, 14)}_${u.id.slice(0, 4)}`;
      const syncId = `user-${username}`;
      const insP = await sbFetch('/rest/v1/user_profiles', 'POST', { id: u.id, username, email, phone, sync_id: syncId, initial_capital: initialCap }, 'return=representation');
      if (!insP.ok) throw new Error('Profile save failed: ' + await insP.text());
      const inserted = await insP.json();
      const profile = Array.isArray(inserted) && inserted[0] ? inserted[0] : { id: u.id, username, email, phone, sync_id: syncId, initial_capital: initialCap };
      await Promise.all([
        sbFetch('/rest/v1/safeyield_state?on_conflict=sync_id', 'POST', { sync_id: syncId, cash: initialCap, practice_day: 1, holdings: {}, profile: { username, phone, custom_assets: [], portfolio_mode: 'PAPER', ai_control_mode: 'AI_AUTO', risk_profile: 'BALANCED', cash_flows: [], onboarding_done: false }, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates'),
        sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', { sync_id: syncId, initial_capital: initialCap, win_count: 0, loss_count: 0, total_trades: 0, strategy_weights: { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: [], last_portfolio_value: initialCap, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates'),
      ]);
      return profile;
    };

    if (body.mode === 'rates_only') {
      let customList: any[] = [];
      let rateSyncId = String(body.sync_id || '').trim().replace(/::real$/, '');
      if (authUser) { const p = await getProfileByUserId(authUser.id); if (p?.sync_id) rateSyncId = p.sync_id; }
      if (rateSyncId) {
        const stR0 = await sbFetch(`/rest/v1/safeyield_state?sync_id=eq.${encodeURIComponent(rateSyncId)}&select=profile`);
        const rows0 = stR0.ok ? await stR0.json() : [];
        if (Array.isArray(rows0) && Array.isArray(rows0[0]?.profile?.custom_assets)) customList = rows0[0].profile.custom_assets;
      }
      const [mkt, richNews] = await Promise.all([getMarket(buildAssetMap(customList), sbFetch), getRichNews()]);
      const market_regime = evaluateMarketRegime(mkt, richNews);
      return new Response(JSON.stringify({ ok: true, mode: 'rates_only', market: mkt, market_regime }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'init_user_profile') {
      if (!authUser) return new Response(JSON.stringify({ ok: false, error: 'Session not found — please Sign In again.' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } });
      const profile = await ensureProfileForAuthUser(authUser, body);
      return new Response(JSON.stringify({ ok: true, profile }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'get_my_profile') {
      if (!authUser) return new Response(JSON.stringify({ ok: false, error: 'Session expired — please Sign In.' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } });
      const profile = await ensureProfileForAuthUser(authUser);
      return new Response(JSON.stringify({ ok: true, profile }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'get_dashboard') {
      if (!authUser) return new Response(JSON.stringify({ ok: false, error: 'Please Sign In first.' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } });
      const profile = await ensureProfileForAuthUser(authUser);
      const baseSyncId = profile.sync_id;
      const activeSyncId = walletMode === 'REAL' ? `${baseSyncId}::real` : baseSyncId;

      const reqs: Promise<Response>[] = [
        sbFetch(`/rest/v1/safeyield_state?sync_id=eq.${encodeURIComponent(activeSyncId)}&select=*`),
        sbFetch(`/rest/v1/ai_memory?sync_id=eq.${encodeURIComponent(activeSyncId)}&select=*`),
        sbFetch(`/rest/v1/ai_logs?sync_id=eq.${encodeURIComponent(activeSyncId)}&order=created_at.desc&limit=200`),
      ];
      if (walletMode === 'REAL') {
        reqs.push(sbFetch(`/rest/v1/safeyield_state?sync_id=eq.${encodeURIComponent(baseSyncId)}&select=profile`));
      }
      const resArr = await Promise.all(reqs);
      const stRows = resArr[0].ok ? await resArr[0].json() : [];
      const mRows = resArr[1].ok ? await resArr[1].json() : [];
      const lRows = resArr[2].ok ? await resArr[2].json() : [];
      const baseRows = (walletMode === 'REAL' && resArr[3] && resArr[3].ok) ? await resArr[3].json() : [];
      const sharedBaseProf = (Array.isArray(baseRows) && baseRows[0]?.profile) ? baseRows[0].profile : {};

      const defaultWalletCap = walletMode === 'REAL' ? 0 : (profile.initial_capital || 10000);
      const rawSt = Array.isArray(stRows) && stRows[0]
        ? stRows[0]
        : { cash: defaultWalletCap, practice_day: 1, holdings: {}, profile: { portfolio_mode: walletMode, ai_control_mode: walletMode === 'REAL' ? 'AI_COPILOT' : 'AI_AUTO', risk_profile: 'BALANCED', cash_flows: [] } };

      const mergedProfile = walletMode === 'REAL'
        ? {
            ...(rawSt.profile || {}),
            portfolio_mode: 'REAL',
            risk_profile: (rawSt.profile && rawSt.profile.risk_profile) || sharedBaseProf.risk_profile || 'BALANCED',
            custom_assets: Array.isArray(sharedBaseProf.custom_assets) ? sharedBaseProf.custom_assets : [],
            telegram: sharedBaseProf.telegram || (rawSt.profile && rawSt.profile.telegram),
            binance_ro: sharedBaseProf.binance_ro || (rawSt.profile && rawSt.profile.binance_ro),
          }
        : { ...(rawSt.profile || {}), portfolio_mode: 'PAPER', risk_profile: (rawSt.profile && rawSt.profile.risk_profile) || 'BALANCED' };

      const safeState = { ...rawSt, profile: sanitizeProfileForClient(mergedProfile) };
      const defaultMem = {
        initial_capital: defaultWalletCap, win_count: 0, loss_count: 0, total_trades: 0,
        strategy_weights: { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: [],
      };
      return new Response(JSON.stringify({
        ok: true, wallet_mode: walletMode, profile, state: safeState,
        memory: Array.isArray(mRows) && mRows[0] ? mRows[0] : defaultMem,
        logs: Array.isArray(lRows) ? lRows : [],
      }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const authRequiredModes = [
      'chat_advisor', 'manual_sync', 'reconcile_portfolio', 'add_custom_asset', 'remove_custom_asset',
      'capital_flow', 'set_portfolio_mode', 'set_ai_mode', 'set_risk_profile', 'save_onboarding',
      'backtest_strategy', 'bulk_csv_sync', 'save_binance_ro', 'sync_binance_ro',
      'save_alert_config', 'test_telegram_alert', 'check_alerts_now', 'preview_autopilot', 'execute_approved_plan',
    ];
    let activeProfile: any = null;
    if (authUser) activeProfile = await ensureProfileForAuthUser(authUser);
    else if (authRequiredModes.includes(String(body.mode || ''))) {
      return new Response(JSON.stringify({ ok: false, error: 'Please Sign In first.' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const baseSyncId = (activeProfile ? activeProfile.sync_id : (body.sync_id || 'rafikul-2026').trim()).replace(/::real$/, '');
    const syncId = walletMode === 'REAL' ? `${baseSyncId}::real` : baseSyncId;
    const defaultCap = walletMode === 'REAL' ? 0 : Number(activeProfile?.initial_capital || 10000);

    const loadReqs: Promise<Response>[] = [
      sbFetch(`/rest/v1/safeyield_state?sync_id=eq.${encodeURIComponent(syncId)}&select=*`),
      sbFetch(`/rest/v1/ai_memory?sync_id=eq.${encodeURIComponent(syncId)}&select=*`),
    ];
    if (walletMode === 'REAL') {
      loadReqs.push(sbFetch(`/rest/v1/safeyield_state?sync_id=eq.${encodeURIComponent(baseSyncId)}&select=*`));
    }
    const loaded = await Promise.all(loadReqs);
    const stRows = loaded[0].ok ? await loaded[0].json() : [];
    const mRows = loaded[1].ok ? await loaded[1].json() : [];
    const baseStRows = (walletMode === 'REAL' && loaded[2] && loaded[2].ok) ? await loaded[2].json() : [];

    const uSt = Array.isArray(stRows) && stRows.length
      ? stRows[0]
      : { cash: defaultCap, practice_day: 1, holdings: {}, profile: { portfolio_mode: walletMode, ai_control_mode: walletMode === 'REAL' ? 'AI_COPILOT' : 'AI_AUTO', risk_profile: 'BALANCED', cash_flows: [] } };
    const baseSt = walletMode === 'REAL'
      ? (Array.isArray(baseStRows) && baseStRows.length ? baseStRows[0] : { cash: Number(activeProfile?.initial_capital || 10000), practice_day: 1, holdings: {}, profile: {} })
      : uSt;

    let cash = Number(uSt.cash ?? defaultCap), day = Number(uSt.practice_day ?? 1);
    const hold: Record<string, { qty: number; investedINR: number; peakPrice?: number; partialBooked?: boolean }> = uSt.holdings && typeof uSt.holdings === 'object' ? { ...uSt.holdings } : {};
    const stProfile: Record<string, any> = uSt.profile && typeof uSt.profile === 'object' ? { ...uSt.profile } : {};
    const baseProfile: Record<string, any> = baseSt.profile && typeof baseSt.profile === 'object' ? { ...baseSt.profile } : {};
    const riskProfileKey: RiskProfileKey = getRiskProfileKey(body.risk_profile || stProfile.risk_profile || baseProfile.risk_profile || 'BALANCED');

    const customAssets: any[] = Array.isArray(baseProfile.custom_assets) ? [...baseProfile.custom_assets] : [];
    const sharedTelegram = baseProfile.telegram || stProfile.telegram || null;
    const sharedBinanceRo = baseProfile.binance_ro || stProfile.binance_ro || null;
    const assetMap = buildAssetMap(customAssets);

    const mem = Array.isArray(mRows) && mRows.length
      ? mRows[0]
      : { initial_capital: defaultCap, win_count: 0, loss_count: 0, total_trades: 0, strategy_weights: { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: [], last_portfolio_value: defaultCap };
    let initCap = Number(mem.initial_capital ?? defaultCap);

    const saveStateProfile = async (newCash = cash, newHold = hold, newDay = day) => {
      stProfile.portfolio_mode = walletMode;
      stProfile.risk_profile = riskProfileKey;
      return await sbFetch('/rest/v1/safeyield_state?on_conflict=sync_id', 'POST', {
        sync_id: syncId, cash: Math.round(newCash * 100) / 100, practice_day: newDay, holdings: newHold, profile: stProfile, updated_at: new Date().toISOString(),
      }, 'resolution=merge-duplicates');
    };

    const saveBaseSharedProfile = async () => {
      if (walletMode === 'PAPER') return await saveStateProfile();
      return await sbFetch('/rest/v1/safeyield_state?on_conflict=sync_id', 'POST', {
        sync_id: baseSyncId,
        cash: Number(baseSt.cash ?? (activeProfile?.initial_capital || 10000)),
        practice_day: Number(baseSt.practice_day ?? 1),
        holdings: baseSt.holdings || {},
        profile: baseProfile,
        updated_at: new Date().toISOString(),
      }, 'resolution=merge-duplicates');
    };

    // ===== SET RISK PROFILE (SAFE / BALANCED / GROWTH) =====
    if (body.mode === 'set_risk_profile') {
      const rp = getRiskProfileKey(body.risk_profile);
      stProfile.risk_profile = rp;
      baseProfile.risk_profile = rp;
      await saveStateProfile();
      if (walletMode === 'REAL') await saveBaseSharedProfile();
      return new Response(JSON.stringify({ ok: true, risk_profile: rp, rules: RISK_PROFILES[rp] }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'save_onboarding') {
      const aiMode = String(body.ai_control_mode || (walletMode === 'REAL' ? 'AI_COPILOT' : 'AI_AUTO')).toUpperCase() === 'AI_COPILOT' ? 'AI_COPILOT' : 'AI_AUTO';
      const broker = String(body.broker || 'Groww').trim();
      const newCash = Math.max(0, Math.round(Number(body.cash ?? (walletMode === 'REAL' ? 0 : 10000)) * 100) / 100);
      const rawHold = body.holdings && typeof body.holdings === 'object' ? body.holdings : {};
      const cleanHold: Record<string, { qty: number; investedINR: number; peakPrice?: number; partialBooked?: boolean }> = {};
      let holdInvSum = 0;
      for (const [id, item] of Object.entries(rawHold as Record<string, any>)) {
        if (!assetMap[id]) continue;
        const qty = Math.max(0, Number(item?.qty || 0));
        const inv = Math.max(0, Number(item?.investedINR || 0));
        if (qty > 0 && inv > 0) {
          cleanHold[id] = { qty, investedINR: Math.round(inv * 100) / 100, peakPrice: Math.round((inv / qty) * 100) / 100, partialBooked: false };
          holdInvSum += cleanHold[id].investedINR;
        }
      }
      const totalStartCap = Math.max(0, Math.round((newCash + holdInvSum) * 100) / 100);
      stProfile.onboarding_done = true;
      stProfile.primary_broker = broker;
      stProfile.ai_control_mode = aiMode;
      stProfile.baseline_holdings = cleanHold;
      stProfile.baseline_cash = newCash;
      stProfile.baseline_created_at = new Date().toISOString();
      stProfile.last_xray_score = Number(body.xray_score || 75);
      stProfile.last_xray_issues = Array.isArray(body.xray_issues) ? body.xray_issues.slice(0, 5) : [];

      await saveStateProfile(newCash, cleanHold, day);
      await sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', {
        sync_id: syncId, initial_capital: totalStartCap, win_count: mem.win_count || 0, loss_count: mem.loss_count || 0, total_trades: mem.total_trades || 0,
        strategy_weights: mem.strategy_weights || { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: mem.lessons || [], last_portfolio_value: totalStartCap, updated_at: new Date().toISOString(),
      }, 'resolution=merge-duplicates');
      return new Response(JSON.stringify({ ok: true, mode: 'save_onboarding', wallet_mode: walletMode, total_start_capital: totalStartCap, ai_control_mode: aiMode }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'set_ai_mode') {
      const am = String(body.ai_control_mode || 'AI_AUTO').toUpperCase() === 'AI_COPILOT' ? 'AI_COPILOT' : 'AI_AUTO';
      stProfile.ai_control_mode = am;
      await saveStateProfile();
      return new Response(JSON.stringify({ ok: true, wallet_mode: walletMode, ai_control_mode: am }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'set_portfolio_mode') {
      const pm = String(body.portfolio_mode || 'PAPER').toUpperCase() === 'REAL' ? 'REAL' : 'PAPER';
      baseProfile.last_wallet_mode = pm;
      await saveBaseSharedProfile();
      return new Response(JSON.stringify({ ok: true, portfolio_mode: pm }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'capital_flow') {
      const fType = String(body.flow_type || 'DEPOSIT').toUpperCase() === 'WITHDRAW' ? 'WITHDRAW' : 'DEPOSIT';
      const amt = Math.round(Number(body.amount_inr || 0) * 100) / 100;
      if (amt < 100) return new Response(JSON.stringify({ ok: false, error: 'Minimum amount is ₹100.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      if (fType === 'WITHDRAW' && amt > cash) return new Response(JSON.stringify({ ok: false, error: `Available cash is ₹${Math.round(cash)} — cannot withdraw more.` }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      cash = fType === 'DEPOSIT' ? cash + amt : Math.max(0, cash - amt);
      const flows: any[] = Array.isArray(stProfile.cash_flows) ? [...stProfile.cash_flows] : [];
      flows.push({ id: crypto.randomUUID(), date: new Date().toISOString(), type: fType, amount_inr: amt, note: String(body.note || (fType === 'DEPOSIT' ? 'Cash Deposit' : 'Profit Withdrawal')) });
      stProfile.cash_flows = flows.slice(-100);
      await saveStateProfile(cash);
      return new Response(JSON.stringify({ ok: true, wallet_mode: walletMode, cash: Math.round(cash * 100) / 100, cash_flows: stProfile.cash_flows }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'backtest_strategy') {
      const id = String(body.asset_id || 'nifty').toLowerCase();
      const info = assetMap[id];
      if (!info) return new Response(JSON.stringify({ ok: false, error: 'Asset not found.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const range = ['3mo', '6mo', '1y'].includes(String(body.range)) ? String(body.range) : '6mo';
      const capital = Math.max(1000, Math.min(10000000, Number(body.capital || 10000)));
      const yJson = await fetchJsonWithTimeout(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(info.y)}?interval=1d&range=${range}`, 8000);
      const res0 = yJson?.chart?.result?.[0];
      const tsArr: number[] = res0?.timestamp || [];
      const rawCloses: any[] = res0?.indicators?.quote?.[0]?.close || [];
      const closes: number[] = [], dates: string[] = [];
      for (let i = 0; i < Math.min(tsArr.length, rawCloses.length); i++) {
        if (typeof rawCloses[i] === 'number' && !isNaN(rawCloses[i]) && rawCloses[i] > 0) {
          closes.push(rawCloses[i]);
          dates.push(new Date(tsArr[i] * 1000).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }));
        }
      }
      if (closes.length < 15) return new Response(JSON.stringify({ ok: false, error: 'Not enough historical data.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      return new Response(JSON.stringify({ ok: true, mode: 'backtest_strategy', asset_name: info.n, ...runBacktestSimulation(closes, dates, capital, info.t === 'CRYPTO') }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'bulk_csv_sync') {
      const tradesIn: any[] = Array.isArray(body.trades) ? body.trades.slice(0, 100) : [];
      if (!tradesIn.length) return new Response(JSON.stringify({ ok: false, error: 'No trades to import.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const mkt = await getMarket(assetMap, sbFetch);
      let wins = Number(mem.win_count || 0), losses = Number(mem.loss_count || 0), totalTrades = Number(mem.total_trades || 0);
      const execActs: any[] = [];
      let addedBuyCapital = 0;
      for (const tr of tradesIn) {
        const id = String(tr.asset_id || '').toLowerCase(), info = assetMap[id];
        if (!info) continue;
        const action = String(tr.action || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
        const amt = Number(tr.amount_inr || 0);
        if (amt <= 0) continue;
        const price = Number(tr.price || 0) > 0 ? Number(tr.price) : Number(mkt[id]?.price || 0);
        if (price <= 0) continue;
        const qty = Number(tr.qty || 0) > 0 ? Number(tr.qty) : (amt / price);
        const broker = String(tr.broker || info.broker);
        if (action === 'BUY') {
          if (walletMode === 'REAL' && cash < amt) addedBuyCapital += (amt - cash);
          cash = Math.max(0, cash - amt);
          if (!hold[id]) hold[id] = { qty: 0, investedINR: 0, peakPrice: price, partialBooked: false };
          hold[id].qty += qty; hold[id].investedINR += amt;
          hold[id].peakPrice = Math.max(Number(hold[id].peakPrice || price), price);
          totalTrades++;
          execActs.push({ action: 'BUY', asset_id: id, asset_name: info.n, amount_inr: Math.round(amt * 100) / 100, price, reason_bn: `[${broker} CSV] Imported` });
        } else if (hold[id] && hold[id].qty > 0) {
          const curQty = hold[id].qty, sellQty = Math.min(curQty, qty), ratio = sellQty / curQty, costSold = hold[id].investedINR * ratio, pnlInr = amt - costSold;
          cash += amt;
          if (ratio >= 0.98) delete hold[id]; else { hold[id].qty = curQty - sellQty; hold[id].investedINR = Math.max(0, hold[id].investedINR - costSold); }
          totalTrades++; if (pnlInr >= 0) wins++; else losses++;
          execActs.push({ action: 'SELL', asset_id: id, asset_name: info.n, amount_inr: Math.round(amt * 100) / 100, price, pnl_inr: Math.round(pnlInr * 100) / 100, reason_bn: `[${broker} CSV] Imported` });
        }
      }
      if (!execActs.length) return new Response(JSON.stringify({ ok: false, error: 'No valid trades processed.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      if (walletMode === 'REAL' && addedBuyCapital > 0) initCap = Math.round((initCap + addedBuyCapital) * 100) / 100;
      let postInv = 0; for (const [k, h] of Object.entries(hold)) postInv += mkt[k]?.price ? h.qty * mkt[k].price : h.investedINR;
      const postTot = Math.round((cash + postInv) * 100) / 100;
      const pnlPct = initCap > 0 ? Math.round(((postTot - initCap) / initCap) * 10000) / 100 : 0;
      await saveStateProfile(cash, hold);
      await sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', { sync_id: syncId, initial_capital: initCap, win_count: wins, loss_count: losses, total_trades: totalTrades, strategy_weights: mem.strategy_weights || { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: mem.lessons || [], last_portfolio_value: postTot, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates');
      await sbFetch('/rest/v1/ai_logs', 'POST', { sync_id: syncId, day_number: day, brain_mode: 'REAL_SYNC', strategy_used: 'Real Sync (CSV Import)', summary_bn: `Imported ${execActs.length} broker trades from CSV.`, lesson_bn: 'CSV import keeps SafeYield aligned with real trades.', news_headlines: [], market_snapshot: mkt, actions_taken: execActs, portfolio_value: postTot, pnl_pct: pnlPct });
      return new Response(JSON.stringify({ ok: true, imported_count: execActs.length, cash: Math.round(cash * 100) / 100, portfolio_value: postTot }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'save_binance_ro') {
      const api_key = String(body.api_key || '').trim(), api_secret = String(body.api_secret || '').trim();
      if (api_key.length < 16 || api_secret.length < 16) return new Response(JSON.stringify({ ok: false, error: 'Provide valid Read-Only API Key and Secret.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      baseProfile.binance_ro = { api_key, api_secret };
      if (walletMode === 'PAPER') stProfile.binance_ro = baseProfile.binance_ro;
      await saveBaseSharedProfile();
      return new Response(JSON.stringify({ ok: true, binance_ro: sanitizeProfileForClient(baseProfile).binance_ro }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'sync_binance_ro') {
      const ro = sharedBinanceRo;
      if (!ro?.api_key || !ro?.api_secret) return new Response(JSON.stringify({ ok: false, error: 'Save your Binance Read-Only API Key first.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const qs = `timestamp=${Date.now()}&recvWindow=10000`;
      const sig = await hmacSha256Hex(ro.api_secret, qs);
      const acc = await fetchJsonWithTimeout(`https://api.binance.com/api/v3/account?${qs}&signature=${sig}`, 8000, { 'X-MBX-APIKEY': ro.api_key });
      if (!acc || !Array.isArray(acc.balances)) return new Response(JSON.stringify({ ok: false, error: 'Could not read Binance balances — verify Read-Only key & IP rules.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const mkt = await getMarket(assetMap, sbFetch), usdInr = await getUsdInrRate();
      let syncedCoins = 0;
      for (const bal of acc.balances) {
        const coin = String(bal.asset || '').toUpperCase(), qty = Number(bal.free || 0) + Number(bal.locked || 0);
        if (qty <= 0) continue;
        const matched = Object.entries(assetMap).find(([, info]) => info.t === 'CRYPTO' && info.binance === `${coin}USDT`);
        if (matched) {
          const [aid] = matched, liveP = Number(mkt[aid]?.price || 0);
          if (liveP > 0 && qty * liveP >= 25) { hold[aid] = { qty, investedINR: hold[aid]?.investedINR || Math.round(qty * liveP * 100) / 100, peakPrice: Math.max(Number(hold[aid]?.peakPrice || liveP), liveP) }; syncedCoins++; }
        }
      }
      let postInv = 0; for (const [k, h] of Object.entries(hold)) postInv += mkt[k]?.price ? h.qty * mkt[k].price : h.investedINR;
      const postTot = Math.round((cash + postInv) * 100) / 100;
      if (walletMode === 'REAL' && initCap === 0 && postTot > 0) {
        initCap = postTot;
        await sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', { sync_id: syncId, initial_capital: initCap, win_count: mem.win_count || 0, loss_count: mem.loss_count || 0, total_trades: mem.total_trades || 0, strategy_weights: mem.strategy_weights || { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: mem.lessons || [], last_portfolio_value: postTot, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates');
      }
      await saveStateProfile(cash, hold);
      return new Response(JSON.stringify({ ok: true, message_bn: `Synced ${syncedCoins} Binance spot holding(s) into ${walletMode} wallet (USD/INR ₹${usdInr}).`, cash, portfolio_value: postTot }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'save_alert_config') {
      const prevTg = sharedTelegram || {};
      const bot_token = String(body.bot_token || prevTg.bot_token || '').trim(), chat_id = String(body.chat_id || prevTg.chat_id || '').trim();
      if (!bot_token || !chat_id) return new Response(JSON.stringify({ ok: false, error: 'Provide both Telegram Bot Token and Chat ID.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      baseProfile.telegram = { bot_token, chat_id, rsi_below: Math.max(15, Math.min(60, Number(body.rsi_below ?? 40))), dip_pct: Math.max(1, Math.min(20, Number(body.dip_pct ?? 3))), profit_pct: Math.max(3, Math.min(50, Number(body.profit_pct ?? 10))), enabled: body.enabled !== false };
      if (walletMode === 'PAPER') stProfile.telegram = baseProfile.telegram;
      await saveBaseSharedProfile();
      return new Response(JSON.stringify({ ok: true, telegram: sanitizeProfileForClient(baseProfile).telegram }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'test_telegram_alert') {
      const tg = sharedTelegram;
      if (!tg?.bot_token || !tg?.chat_id) return new Response(JSON.stringify({ ok: false, error: 'Save Telegram Bot Token & Chat ID first.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      await sendTelegramMessage(tg.bot_token, tg.chat_id, `🛡️ <b>SafeYield AI v7.0 Test Alert</b>\n\n✅ Connected!\n• RSI < ${tg.rsi_below}\n• Dip ≥ ${tg.dip_pct}%\n• Profit-Lock ≥ +${tg.profit_pct}%`);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'check_alerts_now') {
      const tg = sharedTelegram;
      if (!tg?.bot_token || !tg?.chat_id) return new Response(JSON.stringify({ ok: false, error: 'Save Telegram settings first.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const mkt = await getMarket(assetMap, sbFetch), lines = await evaluateAlertsForUser(mkt, hold, tg);
      if (!lines.length) return new Response(JSON.stringify({ ok: true, alerts_sent: 0, message_bn: 'No active Dip or Profit-Lock alerts triggered right now.' }), { headers: { ...cors, 'Content-Type': 'application/json' } });
      await sendTelegramMessage(tg.bot_token, tg.chat_id, `🔔 <b>SafeYield AI v7.0 Live Alerts (${walletMode} • ${lines.length})</b>\n\n${lines.slice(0, 10).join('\n')}`);
      return new Response(JSON.stringify({ ok: true, alerts_sent: lines.length, message_bn: `Sent ${lines.length} live alert(s) to Telegram!` }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'add_custom_asset') {
      if (customAssets.length >= 12) return new Response(JSON.stringify({ ok: false, error: 'Maximum 12 custom assets allowed.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const isCrypto = String(body.asset_type || 'STOCK').toUpperCase() === 'CRYPTO';
      const rawClean = String(body.symbol || '').trim().toUpperCase().replace(/\s+/g, '');
      const baseTicker = isCrypto ? rawClean.replace(/(USDT|-USD|-INR)$/i, '').replace(/[^A-Z0-9]/g, '') : rawClean.replace(/\.(NS|BO)$/i, '').replace(/[^A-Z0-9&-]/g, '');
      if (!baseTicker || baseTicker.length < 2 || baseTicker.length > 18) return new Response(JSON.stringify({ ok: false, error: 'Invalid symbol.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const id = baseTicker.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (assetMap[id]) return new Response(JSON.stringify({ ok: false, error: `"${baseTicker}" is already tracked.` }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const yahooSym = isCrypto ? `${baseTicker}-INR` : (rawClean.endsWith('.BO') ? rawClean : `${baseTicker}.NS`);
      const binanceSym = isCrypto ? `${baseTicker}USDT` : '';
      let detectedName = String(body.name || '').trim(), livePrice = 0;
      if (isCrypto) {
        const bRow = await fetchJsonWithTimeout(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(binanceSym)}`, 5000);
        const lp = Number(bRow?.lastPrice || 0);
        if (lp <= 0) return new Response(JSON.stringify({ ok: false, error: `"${binanceSym}" not found on Binance.` }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
        livePrice = Math.round(lp * (await getUsdInrRate()) * 100) / 100;
        if (!detectedName) detectedName = `${baseTicker} (Crypto)`;
      } else {
        const yJson = await fetchJsonWithTimeout(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=1d&range=5d`, 6000);
        const meta = yJson?.chart?.result?.[0]?.meta, p = Number(meta?.regularMarketPrice || 0);
        if (p <= 0) return new Response(JSON.stringify({ ok: false, error: `Live NSE price not found for "${yahooSym}".` }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
        livePrice = Math.round(p * 100) / 100;
        if (!detectedName) detectedName = String(meta?.shortName || meta?.longName || baseTicker).slice(0, 28);
      }
      const newEntry = { id, symbol: yahooSym, binanceSymbol: binanceSym, name: detectedName, type: isCrypto ? 'CRYPTO' : 'STOCK', taxCat: isCrypto ? 'CRYPTO' : (String(body.tax_cat || 'EQUITY').toUpperCase() === 'GOLD' ? 'GOLD' : 'EQUITY'), broker: isCrypto ? 'Binance' : 'Groww' };
      baseProfile.custom_assets = [...customAssets, newEntry];
      if (walletMode === 'PAPER') stProfile.custom_assets = baseProfile.custom_assets;
      await saveBaseSharedProfile();
      const freshMarket = await getMarket(buildAssetMap(baseProfile.custom_assets), sbFetch);
      return new Response(JSON.stringify({ ok: true, mode: 'add_custom_asset', added: { ...newEntry, live_price: livePrice }, custom_assets: baseProfile.custom_assets, market: freshMarket }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'remove_custom_asset') {
      const remId = String(body.asset_id || '').trim().toLowerCase();
      if (!remId || DEFAULT_ASSETS[remId]) return new Response(JSON.stringify({ ok: false, error: 'Default assets cannot be removed.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      if (hold[remId] && Number(hold[remId].qty || 0) > 0) return new Response(JSON.stringify({ ok: false, error: 'Sell this holding before removing it.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      baseProfile.custom_assets = customAssets.filter((x) => String(x?.id || '').toLowerCase() !== remId);
      if (walletMode === 'PAPER') stProfile.custom_assets = baseProfile.custom_assets;
      await saveBaseSharedProfile();
      return new Response(JSON.stringify({ ok: true, mode: 'remove_custom_asset', custom_assets: baseProfile.custom_assets }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'chat_advisor') {
      const userMsg = String(body.message || '').trim();
      const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
      const cachedMkt = body.cached_market && typeof body.cached_market === 'object' && Object.keys(assetMap).every((k) => body.cached_market[k]?.price && typeof body.cached_market[k]?.aiScore === 'number') ? body.cached_market : null;
      const cachedNews = Array.isArray(body.cached_news) && body.cached_news.length > 0 ? body.cached_news.slice(0, 8) : null;
      const [mkt, newsTitles] = await Promise.all([
        cachedMkt ? Promise.resolve(cachedMkt) : getMarket(assetMap, sbFetch),
        cachedNews ? Promise.resolve(cachedNews) : getRichNews().then((arr) => arr.slice(0, 8).map((n) => n.title)),
      ]);
      let preInv = 0;
      const hSum: Record<string, any> = {};
      for (const [id, h] of Object.entries(hold)) {
        if (!h?.qty) continue;
        const val = mkt[id]?.price ? h.qty * mkt[id].price : h.investedINR;
        preInv += val;
        hSum[id] = { investedINR: Math.round(h.investedINR), currentValueINR: Math.round(val), pnlPct: h.investedINR ? Math.round(((val - h.investedINR) / h.investedINR) * 1000) / 10 : 0 };
      }
      const preTot = cash + preInv, buf = getCashBuffer(preTot, riskProfileKey), rp = RISK_PROFILES[riskProfileKey];
      const detectedSync = detectUserTradeIntent(userMsg, assetMap), allowedAssetIds = Object.keys(assetMap).join('|');
      let brainMode = 'QUANT_ENGINE', chatRes: any = null;
      if (gKey) {
        const prompt = `You are SafeYield AI v7.0 Pro — a 3-Analyst Investment Committee (Technical+Volume, Macro+Sentiment, Chief Risk Officer) for an Indian investor.
IMPORTANT: Write reply_bn and steps in ${reqLangName}.
Active Isolated Wallet: ${walletMode} | Risk Profile: ${rp.label} (Max Stock ${Math.round(rp.maxStockPct * 100)}%, Max Sector ${Math.round(rp.maxSectorPct * 100)}%, Max Crypto ${Math.round(rp.maxCryptoPct * 100)}%, Stop-Loss -${rp.stockStopLossPct}%, Trailing -${rp.trailingDropPct}%).
Tracked assets: ${allowedAssetIds}. Cite RSI, MACD, Volume Ratio, 52W position, Falling-Knife checks & Indian tax (Equity STCG 20%, Crypto 30% + 1% TDS).
If user says they already bought/sold in real life, populate "suggested_sync" with {action:"BUY"|"SELL", asset_id:"one of ${allowedAssetIds}", amount_inr:number, broker:"Groww"|"Binance", note:string}; else null.
Return ONLY valid JSON:
{"reply_bn":"clear data-backed reply in ${reqLangName}","steps":["step 1","step 2","step 3"],"suggested_sync":null}
PORTFOLIO:${JSON.stringify({ wallet_mode: walletMode, risk_profile: riskProfileKey, day, initial_capital_inr: initCap, total_portfolio_inr: Math.round(preTot), cash_inr: Math.round(cash), holdings: hSum })}
MARKET:${JSON.stringify(mkt)}
NEWS:${JSON.stringify(newsTitles)}
HISTORY:${JSON.stringify(history)}
USER_MESSAGE:${JSON.stringify(userMsg)}`;
        const gOut = await callGeminiJson(gKey, prompt, true);
        if (gOut.data && gOut.data.reply_bn) { brainMode = 'GEMINI_AI'; chatRes = gOut.data; if (!chatRes.suggested_sync && detectedSync) chatRes.suggested_sync = detectedSync; }
      }
      if (!chatRes) chatRes = quantChatReply(userMsg, mkt, cash, hold, newsTitles, preTot, detectedSync, assetMap, riskProfileKey, reqLang);
      return new Response(JSON.stringify({ ok: true, mode: 'chat_advisor', wallet_mode: walletMode, brain_mode: brainMode, reply_bn: chatRes.reply_bn, steps: Array.isArray(chatRes.steps) ? chatRes.steps : [], suggested_sync: chatRes.suggested_sync || null, market: cachedMkt ? undefined : mkt }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'manual_sync') {
      const mkt = await getMarket(assetMap, sbFetch);
      const id = String(body.asset_id || '').toLowerCase(), info = assetMap[id], action = String(body.action || 'BUY').toUpperCase(), broker = String(body.broker || info?.broker || 'Groww').trim(), amt = Number(body.amount_inr || 0);
      if (!info || amt <= 0) return new Response(JSON.stringify({ ok: false, error: 'Provide valid asset and amount.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const price = Number(body.actual_price || 0) > 0 ? Number(body.actual_price) : Number(mkt[id]?.price || 0);
      if (!price || price <= 0) return new Response(JSON.stringify({ ok: false, error: 'Live price unavailable — enter actual price.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
      const qty = Number(body.actual_qty || 0) > 0 ? Number(body.actual_qty) : (amt / price);
      let wins = Number(mem.win_count || 0), losses = Number(mem.loss_count || 0), trades = Number(mem.total_trades || 0), pnlInr = 0;
      if (action === 'BUY') {
        if (walletMode === 'REAL' && cash < amt) initCap = Math.round((initCap + (amt - cash)) * 100) / 100;
        cash = Math.max(0, cash - amt); if (!hold[id]) hold[id] = { qty: 0, investedINR: 0, peakPrice: price, partialBooked: false }; hold[id].qty += qty; hold[id].investedINR += amt; hold[id].peakPrice = Math.max(Number(hold[id].peakPrice || price), price); trades++;
      } else if (action === 'SELL') {
        if (!hold[id] || hold[id].qty <= 0) return new Response(JSON.stringify({ ok: false, error: `${info.n} not in holdings.` }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
        const curQty = hold[id].qty, sellQty = Math.min(curQty, qty), sellRatio = sellQty / curQty, costSold = hold[id].investedINR * sellRatio;
        pnlInr = amt - costSold; cash += amt;
        if (sellRatio >= 0.98) delete hold[id]; else { hold[id].qty = curQty - sellQty; hold[id].investedINR = Math.max(0, hold[id].investedINR - costSold); }
        trades++; if (pnlInr >= 0) wins++; else losses++;
      }
      let postInv = 0; for (const [k, h] of Object.entries(hold)) postInv += mkt[k]?.price ? h.qty * mkt[k].price : h.investedINR;
      const postTot = Math.round((cash + postInv) * 100) / 100;
      const pnlPct = initCap > 0 ? Math.round(((postTot - initCap) / initCap) * 10000) / 100 : 0;
      const actObj: any = { action, asset_id: id, asset_name: info.n, amount_inr: Math.round(amt * 100) / 100, price, reason_bn: `[${broker}] ${String(body.note || `${action} order synced`)}` };
      if (action === 'SELL') actObj.pnl_inr = Math.round(pnlInr * 100) / 100;
      await saveStateProfile(cash, hold);
      await sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', { sync_id: syncId, initial_capital: initCap, win_count: wins, loss_count: losses, total_trades: trades, strategy_weights: mem.strategy_weights || { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: mem.lessons || [], last_portfolio_value: postTot, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates');
      await sbFetch('/rest/v1/ai_logs', 'POST', { sync_id: syncId, day_number: day, brain_mode: 'REAL_SYNC', strategy_used: `Real Sync (${broker})`, summary_bn: `Synced ${broker} ${action} ${info.n} (₹${Math.round(amt)}).`, lesson_bn: 'Portfolio aligned with broker.', news_headlines: [], market_snapshot: mkt, actions_taken: [actObj], portfolio_value: postTot, pnl_pct: pnlPct });
      return new Response(JSON.stringify({ ok: true, mode: 'manual_sync', wallet_mode: walletMode, cash: Math.round(cash * 100) / 100, portfolio_value: postTot, pnl_pct: pnlPct }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    if (body.mode === 'reconcile_portfolio') {
      const mkt = await getMarket(assetMap, sbFetch), newCash = Math.max(0, Number(body.cash ?? cash)), rawHold = body.holdings && typeof body.holdings === 'object' ? body.holdings : {};
      const newHold: Record<string, { qty: number; investedINR: number; peakPrice?: number; partialBooked?: boolean }> = {};
      let invSum = 0;
      for (const [id, item] of Object.entries(rawHold as Record<string, any>)) {
        if (!assetMap[id]) continue;
        const inv = Math.max(0, Number(item?.investedINR || 0)); let qty = Math.max(0, Number(item?.qty || 0)); const liveP = Number(mkt[id]?.price || 0);
        if (qty <= 0 && inv > 0 && liveP > 0) qty = inv / liveP;
        if (qty > 0 && inv > 0) { newHold[id] = { qty, investedINR: Math.round(inv * 100) / 100, peakPrice: Math.max(liveP || 0, inv / qty), partialBooked: false }; invSum += newHold[id].investedINR; }
      }
      if (walletMode === 'REAL' && initCap === 0) initCap = Math.round((newCash + invSum) * 100) / 100;
      let postInv = 0; for (const [k, h] of Object.entries(newHold)) postInv += mkt[k]?.price ? h.qty * mkt[k].price : h.investedINR;
      const postTot = Math.round((newCash + postInv) * 100) / 100;
      const pnlPct = initCap > 0 ? Math.round(((postTot - initCap) / initCap) * 10000) / 100 : 0;
      await saveStateProfile(newCash, newHold);
      await sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', { sync_id: syncId, initial_capital: initCap, win_count: mem.win_count || 0, loss_count: mem.loss_count || 0, total_trades: mem.total_trades || 0, strategy_weights: mem.strategy_weights || { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 }, lessons: mem.lessons || [], last_portfolio_value: postTot, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates');
      await sbFetch('/rest/v1/ai_logs', 'POST', { sync_id: syncId, day_number: day, brain_mode: 'REAL_SYNC', strategy_used: 'Real Sync (End-of-Day)', summary_bn: `End-of-Day portfolio reconciled (Total ₹${postTot}).`, lesson_bn: 'Regular reconciliation keeps AI advice accurate.', news_headlines: [], market_snapshot: mkt, actions_taken: [{ action: 'HOLD', asset_id: 'nifty', asset_name: 'Portfolio Sync', amount_inr: 0, reason_bn: `Cash ₹${Math.round(newCash)} and ${Object.keys(newHold).length} holdings reconciled.` }], portfolio_value: postTot, pnl_pct: pnlPct });
      return new Response(JSON.stringify({ ok: true, mode: 'reconcile_portfolio', wallet_mode: walletMode, cash: Math.round(newCash * 100) / 100, portfolio_value: postTot, pnl_pct: pnlPct }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    // ===== v7.0 AUTOPILOT ENGINE: PREVIEW_AUTOPILOT / EXECUTE_APPROVED_PLAN / DIRECT RUN =====
    const isPreviewOnly = body.mode === 'preview_autopilot';
    const isApprovedExec = body.mode === 'execute_approved_plan';
    const aiControlMode = String(body.ai_control_mode || stProfile.ai_control_mode || (walletMode === 'REAL' ? 'AI_COPILOT' : 'AI_AUTO')).toUpperCase() === 'AI_COPILOT' ? 'AI_COPILOT' : 'AI_AUTO';
    const rp = RISK_PROFILES[riskProfileKey];

    const [mkt, richNews] = await Promise.all([getMarket(assetMap, sbFetch), getRichNews()]);
    const news = richNews.slice(0, 8).map((n: any) => n.title);
    const regimeInfo = evaluateMarketRegime(mkt, richNews);

    // Refresh peakPrice for Trailing Stop-Loss tracking on every scan
    for (const [id, h] of Object.entries(hold)) {
      if (h?.qty && mkt[id]?.price) {
        h.peakPrice = Math.max(Number(h.peakPrice || mkt[id].price), mkt[id].price);
      }
    }

    const lastLogR = await sbFetch(`/rest/v1/ai_logs?sync_id=eq.${encodeURIComponent(syncId)}&brain_mode=neq.REAL_SYNC&order=created_at.desc&limit=1&select=created_at`);
    const lastLogRows = lastLogR.ok ? await lastLogR.json() : [];
    const todayIST = getISTDateStr(new Date());
    const lastRunIST = Array.isArray(lastLogRows) && lastLogRows[0]?.created_at ? getISTDateStr(new Date(lastLogRows[0].created_at)) : '';
    const sameDayLocked = lastRunIST === todayIST;

    const w = mem.strategy_weights || { dip_buying: 1, smart_sip: 1, gold_hedge: 1, profit_lock: 1 };
    const lessons: any[] = Array.isArray(mem.lessons) ? [...mem.lessons] : [];

    let preInv = 0;
    const hSum: Record<string, any> = {};
    for (const [id, h] of Object.entries(hold)) {
      const val = mkt[id]?.price ? h.qty * mkt[id].price : h.investedINR;
      preInv += val;
      hSum[id] = {
        investedINR: Math.round(h.investedINR), currentValueINR: Math.round(val),
        pnlPct: h.investedINR ? Math.round(((val - h.investedINR) / h.investedINR) * 1000) / 10 : 0,
        peakPrice: h.peakPrice || mkt[id]?.price || 0, partialBooked: Boolean(h.partialBooked),
      };
    }
    const preTot = cash + preInv, prevV = Number(mem.last_portfolio_value || initCap), buf = getCashBuffer(preTot, riskProfileKey);
    if (prevV > 0 && preTot > prevV * 1.005) { w.dip_buying = Math.min(1.6, Math.round(((w.dip_buying || 1) + 0.05) * 100) / 100); w.smart_sip = Math.min(1.6, Math.round(((w.smart_sip || 1) + 0.04) * 100) / 100); }
    else if (prevV > 0 && preTot < prevV * 0.99) { w.gold_hedge = Math.min(1.8, Math.round(((w.gold_hedge || 1) + 0.08) * 100) / 100); w.profit_lock = Math.min(1.8, Math.round(((w.profit_lock || 1) + 0.05) * 100) / 100); }

    let mode = 'QUANT_ENGINE';
    let dec: any = null;
    let gErr = '';

    if (isApprovedExec && Array.isArray(body.approved_actions)) {
      mode = String(body.brain_mode || 'QUANT_ENGINE');
      dec = {
        market_summary_bn: String(body.market_summary_bn || `User-approved ${rp.label} committee plan executed.`),
        strategy_used: String(body.strategy_used || 'Committee Approved'),
        lesson_learned_bn: String(body.lesson_learned_bn || 'Reviewing committee reasoning before execution builds disciplined investing.'),
        committee: body.committee || null,
        rejected_candidates: Array.isArray(body.rejected_candidates) ? body.rejected_candidates : [],
        actions: body.approved_actions,
      };
    } else {
      const quantBase = quantCommitteePlan(mkt, cash, hold, w, richNews, preTot, assetMap, riskProfileKey);
      if (gKey) {
        const stockIds = Object.entries(assetMap).filter(([, v]) => v.t === 'STOCK').map(([k]) => k).join(',');
        const cryptoIds = Object.entries(assetMap).filter(([, v]) => v.t === 'CRYPTO').map(([k]) => k).join(',');
        const prompt = `You are SafeYield AI v7.0 Pro — a 3-Analyst Investment Committee for an Indian investor.
IMPORTANT: Write ALL text fields (market_summary_bn, lesson_learned_bn, committee.{technical,macro,risk}, action reason_bn, rejected_candidates[].reason) in ${reqLangName}.
Risk Profile: ${rp.label} (Max stock ${Math.round(rp.maxStockPct * 100)}%, Max sector ${Math.round(rp.maxSectorPct * 100)}%, Max crypto ${Math.round(rp.maxCryptoPct * 100)}%, Cash buffer Rs.${buf}, Stock SL -${rp.stockStopLossPct}%, Crypto SL -${rp.cryptoStopLossPct}%, Partial Profit-Lock 50% at +${rp.profitTargetPct}% + Trailing Stop -${rp.trailingDropPct}%).
Market Regime: ${regimeInfo.regime} (${regimeInfo.mood_label}). If SHIELD, NEVER recommend risky stock/crypto buys — favor Cash & Gold/Silver ETF.
Avoid any asset with fallingKnife=true or RSI>68.
Return ONLY valid JSON:
{"market_summary_bn":"summary","strategy_used":"Strategy Name","lesson_learned_bn":"1-line lesson","committee":{"technical":"1-line tech+volume verdict","macro":"1-line macro+sentiment verdict","risk":"1-line CRO risk check"},"rejected_candidates":[{"asset_id":"tcs","asset_name":"TCS","analyst":"Risk/Tech","reason":"why AI said NO"}],"actions":[{"action":"BUY","asset_id":"nifty","amount_inr":800,"sell_ratio":1,"confidence":84,"target_pct":10,"stop_loss_pct":10,"votes":"3/3 Approved","reason_bn":"clear reason"}]}
QUANT_PRECHECK:${JSON.stringify({ regime: regimeInfo, quant_actions: quantBase.actions, quant_rejected: quantBase.rejected_candidates })}
DATA:${JSON.stringify({ wallet_mode: walletMode, risk_profile: riskProfileKey, day_of_30: day, initial_capital_inr: initCap, total_portfolio_inr: Math.round(preTot), cash_inr: Math.round(cash), holdings: hSum, market: mkt, news, weights: w })}`;
        const gRes = await callGeminiJson(gKey, prompt, false);
        if (gRes.data && Array.isArray(gRes.data.actions)) {
          dec = {
            ...quantBase,
            ...gRes.data,
            committee: gRes.data.committee || quantBase.committee,
            rejected_candidates: (Array.isArray(gRes.data.rejected_candidates) && gRes.data.rejected_candidates.length) ? gRes.data.rejected_candidates : quantBase.rejected_candidates,
            market_regime: regimeInfo,
          };
          mode = 'GEMINI_AI';
        } else {
          gErr = gRes.err;
          dec = quantBase;
        }
      } else {
        dec = quantBase;
      }
    }

    // Chief Risk Officer hard safety filter on every proposed action (even Gemini's!)
    const sectorValNow = buildSectorExposure(hold, mkt, assetMap);
    const maxSectorInr = Math.round(preTot * rp.maxSectorPct);
    const safeProposed: any[] = [];
    const croRejects: any[] = Array.isArray(dec.rejected_candidates) ? [...dec.rejected_candidates] : [];
    let simCash = cash;

    for (const ac of (dec.actions || []).slice(0, 4)) {
      const id = String(ac.asset_id || '').toLowerCase(), info = assetMap[id], m = mkt[id];
      if (!info || !m?.price) continue;
      if (ac.action === 'BUY') {
        if (info.t === 'CRYPTO' && rp.maxCryptoPct <= 0) {
          croRejects.push({ asset_id: id, asset_name: info.n, analyst: '🛡️ CRO VETO', reason: `Blocked: Crypto is 0% in ${rp.label} profile.` });
          continue;
        }
        if (m.fallingKnife) {
          croRejects.push({ asset_id: id, asset_name: info.n, analyst: '🛡️ CRO VETO', reason: `Blocked: Falling-knife risk near 52W low.` });
          continue;
        }
        if (regimeInfo.regime === 'SHIELD' && info.sector !== 'GOLD_HEDGE' && id !== 'nifty') {
          croRejects.push({ asset_id: id, asset_name: info.n, analyst: '🛡️ Shield VETO', reason: `Blocked: Market Shield Mode active.` });
          continue;
        }
        const dynCap = getAssetCap(info.t, preTot, riskProfileKey);
        const secRoom = Math.max(0, maxSectorInr - (sectorValNow[info.sector] || 0));
        const amt = Math.min(Number(ac.amount_inr || 500), Math.max(0, dynCap - (hold[id]?.investedINR || 0)), secRoom, Math.max(0, simCash - buf));
        if (amt >= 200) {
          simCash -= amt;
          sectorValNow[info.sector] = (sectorValNow[info.sector] || 0) + amt;
          safeProposed.push({
            ...ac, action: 'BUY', asset_id: id, asset_name: info.n,
            amount_inr: Math.round(amt), price: m.price,
            confidence: Number(ac.confidence || m.aiScore || 78),
            target_pct: Number(ac.target_pct || rp.profitTargetPct),
            stop_loss_pct: Number(ac.stop_loss_pct || (info.t === 'CRYPTO' ? rp.cryptoStopLossPct : rp.stockStopLossPct)),
            votes: ac.votes || '3/3 Approved',
          });
        } else {
          croRejects.push({ asset_id: id, asset_name: info.n, analyst: '🛡️ CRO Limit', reason: `Skipped: Asset/sector cap or ₹${buf} cash buffer reached.` });
        }
      } else if (ac.action === 'SELL' && hold[id]?.qty > 0) {
        const curVal = hold[id].qty * m.price;
        const sr = ac.sell_ratio ? Math.max(0.15, Math.min(1, Number(ac.sell_ratio))) : (Number(ac.amount_inr || curVal) < curVal * 0.85 ? Math.max(0.15, Number(ac.amount_inr) / curVal) : 1);
        safeProposed.push({
          ...ac, action: 'SELL', asset_id: id, asset_name: info.n,
          amount_inr: Math.round(curVal * sr), sell_ratio: sr, price: m.price,
          confidence: Number(ac.confidence || 88),
          target_pct: Number(ac.target_pct || rp.profitTargetPct),
          stop_loss_pct: Number(ac.stop_loss_pct || rp.trailingDropPct),
          votes: ac.votes || '3/3 Approved',
        });
      } else if (ac.action === 'HOLD') {
        safeProposed.push({ ...ac, action: 'HOLD', asset_id: id, asset_name: info.n, amount_inr: 0, price: m.price, confidence: Number(ac.confidence || 80), votes: ac.votes || '3/3 Approved' });
      }
    }

    if (!safeProposed.length) {
      safeProposed.push({ action: 'HOLD', asset_id: 'nifty', asset_name: 'Portfolio Shield', amount_inr: 0, price: mkt.nifty?.price || 0, confidence: 82, votes: '3/3 Approved', reason_bn: 'Safety rules active — holding cash & existing holdings steady.' });
    }

    // ===== PREVIEW MODE: Return full Committee Report without executing trades =====
    if (isPreviewOnly) {
      return new Response(JSON.stringify({
        ok: true,
        mode: 'preview_autopilot',
        wallet_mode: walletMode,
        risk_profile: riskProfileKey,
        ai_control_mode: aiControlMode,
        brain_mode: mode,
        day_number: day,
        same_day_locked: sameDayLocked,
        strategy_used: dec.strategy_used || 'Multi-Analyst Committee',
        market_summary_bn: dec.market_summary_bn || '',
        lesson_learned_bn: dec.lesson_learned_bn || '',
        committee: dec.committee || null,
        market_regime: regimeInfo,
        proposed_actions: safeProposed,
        rejected_candidates: croRejects.slice(0, 5),
        cash_available: Math.round(cash * 100) / 100,
        cash_buffer: buf,
        market: mkt,
      }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    // ===== EXECUTE MODE (Direct or User-Approved Plan) =====
    const exec: any[] = [];
    let wins = Number(mem.win_count || 0), losses = Number(mem.loss_count || 0), trades = Number(mem.total_trades || 0);
    for (const ac of safeProposed) {
      const id = ac.asset_id, info = assetMap[id], m = mkt[id];
      if (!info || !m?.price) continue;

      if (aiControlMode === 'AI_COPILOT') {
        exec.push({ ...ac, action: 'HOLD', asset_name: `${info.n} (Co-Pilot: ${ac.action})`, reason_bn: `[Co-Pilot Advice] ${ac.reason_bn}` });
        continue;
      }

      if (ac.action === 'SELL' && hold[id]?.qty > 0) {
        const curVal = hold[id].qty * m.price;
        const sellRatio = Math.max(0.15, Math.min(1, Number(ac.sell_ratio || 1)));
        const sv = curVal * sellRatio;
        const costSold = hold[id].investedINR * sellRatio;
        const pf = sv - costSold;
        cash += sv;
        if (sellRatio >= 0.98) {
          delete hold[id];
        } else {
          hold[id] = {
            ...hold[id],
            qty: hold[id].qty * (1 - sellRatio),
            investedINR: Math.max(0, hold[id].investedINR - costSold),
            partialBooked: Boolean(ac.is_partial_profit || hold[id].partialBooked),
            peakPrice: Math.max(Number(hold[id].peakPrice || m.price), m.price),
          };
        }
        trades++; if (pf >= 0) wins++; else losses++;
        exec.push({ ...ac, amount_inr: Math.round(sv), pnl_inr: Math.round(pf) });
      } else if (ac.action === 'BUY') {
        const amt = Math.min(Number(ac.amount_inr || 0), Math.max(0, cash - buf));
        if (amt >= 200) {
          cash -= amt;
          if (!hold[id]) hold[id] = { qty: 0, investedINR: 0, peakPrice: m.price, partialBooked: false };
          hold[id].qty += amt / m.price;
          hold[id].investedINR += amt;
          hold[id].peakPrice = Math.max(Number(hold[id].peakPrice || m.price), m.price);
          trades++;
          exec.push({ ...ac, amount_inr: Math.round(amt) });
        }
      } else if (ac.action === 'HOLD') {
        exec.push(ac);
      }
    }
    if (!exec.length) exec.push({ action: 'HOLD', asset_id: 'nifty', asset_name: 'Portfolio', amount_inr: 0, price: mkt.nifty?.price || 0, confidence: 80, votes: '3/3 Approved', reason_bn: 'Safety limits full — holding steady.' });

    let postInv = 0; for (const [id, h] of Object.entries(hold)) postInv += mkt[id]?.price ? h.qty * mkt[id].price : h.investedINR;
    const postTot = Math.round((cash + postInv) * 100) / 100;
    const pnlPct = initCap > 0 ? Math.round(((postTot - initCap) / initCap) * 10000) / 100 : 0;
    const nextDay = sameDayLocked ? day : Math.min(30, day + 1);
    if (dec.lesson_learned_bn) lessons.push({ day, date: new Date().toISOString(), note: dec.lesson_learned_bn, strategy: dec.strategy_used || 'Committee' });

    // Store latest committee & rejected_candidates in profile so dashboard shows "Why AI Said NO" cleanly!
    stProfile.last_committee = dec.committee || null;
    stProfile.last_rejected = croRejects.slice(0, 5);
    stProfile.last_regime = regimeInfo;

    const w1 = await saveStateProfile(cash, hold, nextDay);
    const w2 = await sbFetch('/rest/v1/ai_memory?on_conflict=sync_id', 'POST', { sync_id: syncId, initial_capital: initCap, win_count: wins, loss_count: losses, total_trades: trades, strategy_weights: w, lessons: lessons.slice(-15), last_portfolio_value: postTot, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates');
    const stratTag = aiControlMode === 'AI_COPILOT' ? `Co-Pilot: ${dec.strategy_used || 'Advisory'}` : (dec.strategy_used || '');
    const w3 = await sbFetch('/rest/v1/ai_logs', 'POST', { sync_id: syncId, day_number: day, brain_mode: mode, strategy_used: stratTag, summary_bn: dec.market_summary_bn || '', lesson_bn: dec.lesson_learned_bn || '', news_headlines: news, market_snapshot: mkt, actions_taken: exec, portfolio_value: postTot, pnl_pct: pnlPct });

    if (!w1.ok || !w2.ok || !w3.ok) return new Response(JSON.stringify({ ok: false, error: `DB Save Error: ${w1.status}/${w2.status}/${w3.status}` }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (sharedTelegram?.enabled && sharedTelegram?.bot_token && sharedTelegram?.chat_id) {
      const alertLines = await evaluateAlertsForUser(mkt, hold, sharedTelegram);
      if (alertLines.length) sendTelegramMessage(sharedTelegram.bot_token, sharedTelegram.chat_id, `🚀 <b>SafeYield AI v7.0 (${walletMode}) Day ${day} Report</b>\nPortfolio: ₹${postTot} (${pnlPct >= 0 ? '+' : ''}${pnlPct}%)\nRegime: ${regimeInfo.mood_label}\n\n${alertLines.slice(0, 6).join('\n')}`).catch(() => {});
    }

    const stratLabel = gKey && mode !== 'GEMINI_AI' ? `${stratTag} (Gemini: ${gErr || 'fallback'})` : stratTag;
    return new Response(JSON.stringify({
      ok: true, wallet_mode: walletMode, sync_id: syncId, risk_profile: riskProfileKey,
      day_completed: day, next_day: nextDay, same_day_locked: sameDayLocked,
      brain_mode: mode, ai_control_mode: aiControlMode, strategy_used: stratLabel,
      summary_bn: dec.market_summary_bn, lesson_bn: dec.lesson_learned_bn,
      committee: dec.committee, market_regime: regimeInfo, rejected_candidates: croRejects.slice(0, 5),
      actions_taken: exec, news_headlines: news, portfolio_value: postTot, cash: Math.round(cash * 100) / 100, pnl_pct: pnlPct,
    }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e: any) {
    return new Response(JSON.stringify({ ok: false, error: e?.message || 'Error' }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
});
