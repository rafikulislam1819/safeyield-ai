<div align="center">

# 🛡️ SafeYield AI

**AI-Powered Indian Stock & Crypto Portfolio Tracker, Virtual Sandbox & Quantitative Research Dashboard**

[![Live Demo](https://img.shields.io/badge/Live%20App-GitHub%20Pages-10b981?style=for-the-badge&logo=github)](https://rafikulislam1819.github.io/safeyield-ai/)
[![Version](https://img.shields.io/badge/Version-v6.4.3%20Pro-0f766e?style=for-the-badge)](https://github.com/rafikulislam1819/safeyield-ai)
[![Backend](https://img.shields.io/badge/Backend-Supabase%20Edge%20Functions-3ecf8e?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![AI Engine](https://img.shields.io/badge/AI-Google%20Gemini-4285f4?style=for-the-badge&logo=google)](https://ai.google.dev/)

[**🚀 Launch Live App**](https://rafikulislam1819.github.io/safeyield-ai/) • [Features](#-key-features) • [Tech Stack](#-tech-stack) • [Architecture](#-project-structure) • [Setup](#-deployment--setup)

</div>

---

## 📌 Overview

**SafeYield AI** is a full-stack personal finance, portfolio analytics, and hands-on investing lab tailored for Indian retail investors. It combines **Google Gemini AI** with a deterministic **Quantitative Technical Analysis Engine** to help users practice strategies risk-free, diagnose mistakes in their existing broker holdings, track real investments, and calculate Indian capital gains taxes and true annualized returns (XIRR).

---

## ✨ Key Features

### 💼 True Dual-Wallet Isolation
* **🧪 Paper Wallet (Virtual Practice):** Test strategies like *Buy on Dip*, *Smart SIP*, and *Profit Lock (+10%)* with virtual capital without risking real money.
* **💎 Real / Broker Wallet:** Track actual holdings from **Groww, Zerodha, Angel One, Upstox, Binance, or CoinDCX** with completely separate cash, holdings, passbook, XIRR, tax report, and AI chat history.

### 🩺 4-Step Onboarding & Instant AI Portfolio X-Ray
* Import existing broker holdings (asset, quantity, average buy price) and optional extra virtual cash.
* **Instant Health Score (0–100):** Automatically flags low diversification, single-stock over-concentration (`>25%`), missing Gold/Silver hedge, high crypto exposure, and zero dip-buying cash buffer.
* **Old Portfolio vs. AI Portfolio:** Tracks an untouched frozen baseline of original holdings alongside AI-managed performance to measure real alpha.
* **Flexible AI Modes:** Switch anytime between **🤖 Full AI Sandbox** (auto-manages a virtual mirror copy) and **🧭 AI Co-Pilot** (advisory signals only, 100% manual control).

### 🧠 Quantitative AI Engine & Advisor Chat
* **Live Multi-Factor Indicators:** Real-time NSE & Binance prices with **RSI (14)**, **MACD (12, 26, 9)**, **Bollinger Bands (%B)**, **EMA 20 / 50**, 30-day **Dip %**, and composite **AI Score (0–100)**.
* **14 Built-in Assets + Custom Watchlist:** Includes Nifty 50 ETF, Gold ETF, Silver ETF, TCS, HDFC Bank, Reliance, Infosys, ICICI Bank, SBI, Jupiter Wagons (`JWL`), Ola Electric (`OLAELEC`), BTC, ETH, and SOL—plus up to **12 custom NSE stocks/ETFs or Binance coins**.
* **Conversational Trade Sync:** Ask portfolio questions in your preferred language or type a completed trade (e.g., *"Bought Nifty ETF ₹500 on Groww"*) to sync with one click.

### 🔄 Multi-Channel Broker Sync & Analytics
* **Sync Options:** Quick Trade Log, End-of-Day Full Reconciliation, **Groww/Binance CSV Auto-Import**, and **Binance Read-Only API** balance sync.
* **Indian Tax & Net Profit Calculator:** Estimates Equity STCG (`20%` Sec 111A), Crypto VDA Tax (`30%` + `1%` TDS, no loss set-off), Gold ETF slab tax, `4%` Cess, and brokerage/STT charges.
* **Deposit / Withdraw Cash & XIRR:** Newton-Raphson **XIRR** calculation that accurately reflects every SIP deposit and profit withdrawal.
* **Strategy Backtesting Lab & Wealth Planner:** Test *Buy on Dip + Profit Lock* vs. *Smart SIP* vs. *Buy & Hold* on 3M/6M/1Y historical market data, plus an interactive **Goal & SIP Calculator**.

### 🔒 Security, Alerts & Multi-Language UX
* **Supabase Authentication:** Secure email verification, unique usernames, and password recovery.
* **Personal View-Only App Lock PIN:** Optional per-user 4–6 digit PIN (SHA-256 hashed) to lock trades, cash flows, and settings when sharing your screen—with *Change PIN*, *Remove PIN*, and *Forgot PIN* recovery via account password.
* **Telegram Alerts:** Instant notifications for RSI dips, target drawdowns, and `+10%` profit-lock milestones.
* **6 Languages & Adaptive UI:** Clean English sign-in with an interactive mouse-reactive constellation canvas, plus in-app switching across **English, বাংলা, हिन्दी, मराठी, தமிழ், and తెలుగు**, Dark/Light themes, and `₹ INR` / `$ USD` toggle.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+), Chart.js, HTML5 Canvas |
| **Backend & Database** | Supabase (PostgreSQL, Auth, Deno Edge Functions in TypeScript) |
| **AI & Intelligence** | Google Gemini API (`gemini-2.5-flash`) + Custom Quantitative Scoring Engine |
| **Market & News Feeds** | Yahoo Finance (NSE Stocks & ETFs), Binance Public Market API, Google News RSS |
| **Hosting & CI/CD** | GitHub Pages (Frontend) + GitHub Actions Auto-Deploy (Supabase Edge Functions) |

---

## 📂 Project Structure

```text
safeyield-ai/
├── index.html                                  # Main application shell & modals
├── style.css                                   # Responsive light/dark fintech UI
├── i18n.js                                     # 6-language translation dictionary
├── app.js                                      # Core frontend logic, charts, X-Ray & sync
├── config.js                                   # Public Supabase client configuration
├── supabase/
│   └── functions/
│       └── ai-autopilot/
│           └── index.ts                        # Backend Edge Function (AI, market, sync, auth)
└── .github/
    └── workflows/
        └── deploy-supabase.yml                 # Auto-deploy Edge Function on push to main
```

---

## ⚙️ Deployment & Setup

1. **Frontend (GitHub Pages):**
   * Configure `SUPABASE_URL` and `SUPABASE_ANON_KEY` inside `config.js`.
   * Enable **GitHub Pages** from the `main` branch root folder.

2. **Backend (Supabase Edge Functions):**
   * Set `GEMINI_API_KEY` and `SB_ADMIN_KEY` in **Supabase Project Settings → Edge Functions → Secrets**.
   * Add `SUPABASE_ACCESS_TOKEN` in **GitHub Repository → Settings → Secrets → Actions** to enable automatic Edge Function deployment via `.github/workflows/deploy-supabase.yml`.

---

## ⚠️ Disclaimer

**SafeYield AI** is built strictly as a personal portfolio tracker, virtual trading sandbox, and educational research tool. It is **not** SEBI-registered investment, financial, or tax advice. Stock and cryptocurrency markets involve risk—always verify prices, tax rules, and orders independently before making real financial decisions.

---

<div align="center">
Built with ❤️ by <a href="https://github.com/rafikulislam1819">Rafikul Islam</a>
</div>
