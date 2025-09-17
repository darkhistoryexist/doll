import React, { useState, useEffect, useRef, useMemo, Suspense, lazy } from "react";
import WalletConnect from "./components/walletConnect.jsx";
const CandlestickChart = lazy(() => import("./components/candlestickchart.jsx"));
import TradePanel from "./components/tradePanel.jsx";
import BotsPanel from "./components/bots.jsx";
import PortfolioPanel from "./components/portfolio.jsx";
import PositionsPanel from "./components/positions.jsx";
import HistoryPanel from "./components/history.jsx";
import "./styles/app.css";
import * as strategies from "./utils/strategies.js";
import Login from "./components/login.jsx";
import { apiRequest, getAuthToken, setAuthToken } from "./services/api.js";
const Admin = lazy(() => import("./components/admin.jsx"));

export default function App() {
  // --- app state ---
  const [account, setAccount] = useState(null);
  const [cashBalance, setCashBalance] = useState(null);
  const [positions, setPositions] = useState({});
  const [selectedAsset, setSelectedAsset] = useState("sBTC");
  const selectedAssetRef = useRef(selectedAsset);
  selectedAssetRef.current = selectedAsset;

  const [trades, setTrades] = useState([]);

  const [bots, setBots] = useState([
    { id: "hybrid-1", name: "Hybrid Bot", type: "hybrid", interval: "3s", params: { amount: 0.01 }, rules: { takeProfitPct: 20, stopLossPct: 40, openBatch: 4 }, enabled: false },
  ]);
  const botsRef = useRef(bots);
  botsRef.current = bots;

  const [theme, setTheme] = useState("dark");
  const evalIntervalRef = useRef(null);
  const workerRef = useRef(null);
  const workerReqIdRef = useRef(0);
  const [user, setUser] = useState(null);
  const [showLogin, setShowLogin] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  // left nav panel open/closed
  const [leftOpen, setLeftOpen] = useState(true);
  
  // Debug panel state
  useEffect(() => {
    console.log('Left panel state:', leftOpen);
  }, [leftOpen]);

  // bottom positions panel open/closed
  const [bottomOpen, setBottomOpen] = useState(false);

  // left panel navigation state
  const [leftPanelTab, setLeftPanelTab] = useState("portfolio");

  // ---- MISSING CONSTANTS ADDED HERE ----
  // Keep constants in sync with CSS (.left-panel width / closed transform / bottom heights)
  const BASE_LEFT = 18;
  const PANEL_OPEN_WIDTH = 360;
  const PANEL_CLOSED_WIDTH = 72;
  const HANDLE_OVERLAP = 12;
  // bottom sizes (for handle placement only)
  const BOTTOM_OPEN_HEIGHT = 320;
  const BOTTOM_CLOSED_HEIGHT = 56;
  // --------------------------------------

  // current market prices (polled) — include new assets with sane defaults
  const [currentPrices, setCurrentPrices] = useState({
    sBTC: null,
    sETH: null,
    SEL: 0.02,
    sGOLD: 1960,
    sEURUSD: 1.10,
    sNIFTY: 19500,
  });

  // toggle — overlay animation (no layout shift)
  const toggleLeft = () => {
    setLeftOpen((v) => !v);
    setTimeout(() => {
      try {
        window.dispatchEvent(new Event("resize"));
      } catch (e) {}
    }, 420);
  };

  const toggleBottom = () => {
    setBottomOpen((v) => !v);
    setTimeout(() => {
      try {
        window.dispatchEvent(new Event("resize"));
      } catch (e) {}
    }, 420);
  };

  // --- helpers & persistence (unchanged) ---
  useEffect(() => {
    try {
      const savedBots = localStorage.getItem("selina_bots");
      if (savedBots) setBots(JSON.parse(savedBots));

      const savedTrades = localStorage.getItem("selina_trades");
      if (savedTrades) setTrades(JSON.parse(savedTrades));

      const savedBalance = localStorage.getItem("selina_balance");
      if (savedBalance !== null) setCashBalance(Number(savedBalance));
      else setCashBalance((b) => (b == null ? 1000 : b));

      const savedPositions = localStorage.getItem("selina_positions");
      if (savedPositions) setPositions(JSON.parse(savedPositions));
    } catch (e) {
      console.warn("Failed to load saved state:", e);
    }
  }, []);

  useEffect(() => {
    // try to fetch current user if token exists
    const token = getAuthToken();
    if (!token) return;
    apiRequest('/me').then(setUser).catch(() => setAuthToken(''));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("selina_bots", JSON.stringify(bots));
    } catch (e) {}
  }, [bots]);

  useEffect(() => {
    try {
      localStorage.setItem("selina_trades", JSON.stringify(trades));
    } catch (e) {}
  }, [trades]);

  useEffect(() => {
    try {
      if (cashBalance != null) localStorage.setItem("selina_balance", String(cashBalance));
    } catch (e) {}
  }, [cashBalance]);

  useEffect(() => {
    try {
      localStorage.setItem("selina_positions", JSON.stringify(positions));
    } catch (e) {}
  }, [positions]);

  useEffect(() => {
    botsRef.current = bots;
  }, [bots]);

  // --- price polling (1s) ---
  const fetchPrices = async () => {
    try {
      // We keep BTC/ETH real via Binance; other pairs use simulated defaults for now
      const symbols = ["BTCUSDT", "ETHUSDT"];
      const resArr = await Promise.all(
        symbols.map((s) =>
          fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${s}`).then((r) => r.json())
        )
      );
      const next = { ...currentPrices };
      resArr.forEach((r) => {
        if (r && r.symbol && r.price) {
          if (r.symbol === "BTCUSDT") next.sBTC = Number(parseFloat(r.price).toFixed(6));
          if (r.symbol === "ETHUSDT") next.sETH = Number(parseFloat(r.price).toFixed(6));
        }
      });

      // Ensure our simulated pairs stay present (won't be overwritten)
      next.sGOLD = next.sGOLD ?? 1960;
      next.sEURUSD = next.sEURUSD ?? 1.10;
      next.sNIFTY = next.sNIFTY ?? 19500;
      next.SEL = next.SEL ?? 0.02;

      setCurrentPrices(next);
    } catch (e) {
      // keep last known or sensible defaults
      setCurrentPrices((p) => ({
        ...p,
        SEL: p.SEL ?? 0.02,
        sBTC: p.sBTC ?? 20000,
        sETH: p.sETH ?? 1500,
        sGOLD: p.sGOLD ?? 1960,
        sEURUSD: p.sEURUSD ?? 1.10,
        sNIFTY: p.sNIFTY ?? 19500,
      }));
    }
  };

  useEffect(() => {
    fetchPrices();
    const id = setInterval(fetchPrices, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- bots runner moved to Web Worker for off-main-thread evaluation ---
  useEffect(() => {
    // cleanup old timer
    if (evalIntervalRef.current) { clearInterval(evalIntervalRef.current); evalIntervalRef.current = null; }

    // (re)create worker if missing
    if (!workerRef.current) {
      try {
        workerRef.current = new Worker(new URL('./services/strategyWorker.js', import.meta.url));
      } catch (e) {
        console.warn('Failed to init worker, falling back to main thread:', e);
      }
    }

    const enabled = botsRef.current.filter((b) => b.enabled);
    console.log('Enabled bots:', enabled.length, enabled.map(b => ({ id: b.id, name: b.name, enabled: b.enabled })));
    if (enabled.length === 0) return;

    const onMessage = (ev) => {
      const { results, error } = ev.data || {};
      if (error || !Array.isArray(results)) return;
      results.forEach((r) => {
        const bot = enabled.find((b) => b.id === r.id);
        if (!bot) return;
        const asset = selectedAssetRef.current || 'sBTC';
        const lastPrice = currentPrices[asset] ?? (asset === 'sBTC' ? 20000 : asset === 'sETH' ? 1500 : 0.02);
        const amount = typeof bot.params?.amount === 'string' ? parseFloat(bot.params.amount) : bot.params?.amount ?? 0.001;
        const price = lastPrice;
        const batch = bot.rules?.openBatch || 1;
        if (r.signal === 1) for (let i=0;i<batch;i++) handleTrade('BUY', amount, price, { bot: bot.name, algo: bot.type, rules: bot.rules });
        else if (r.signal === -1) for (let i=0;i<batch;i++) handleTrade('SELL', amount, price, { bot: bot.name, algo: bot.type, rules: bot.rules });
      });
    };

    // Use the shortest interval among enabled bots; defaults
    const defaultIntervalMs = 3000;
    const parseIv = (iv) => (iv === '3s' ? 3000 : iv === '5s' ? 5000 : iv === '10s' ? 10000 : defaultIntervalMs);
    const intervalMs = Math.min(...enabled.map((b) => parseIv(b.interval || '')) , defaultIntervalMs);
    evalIntervalRef.current = setInterval(() => {
      const enabledBots = botsRef.current.filter((b) => b.enabled);
      console.log('Bot execution check - enabled bots:', enabledBots.length);
      if (enabledBots.length === 0) return;
      const asset = selectedAssetRef.current || 'sBTC';
      const lastPrice = currentPrices[asset] ?? (asset === 'sBTC' ? 20000 : asset === 'sETH' ? 1500 : 0.02);
      console.log('Executing bots for asset:', asset, 'price:', lastPrice);
      if (workerRef.current) {
        workerRef.current.onmessage = onMessage;
        workerRef.current.postMessage({ id: ++workerReqIdRef.current, bots: enabledBots, asset, lastPrice });
      } else {
        // fallback: compute on main thread
        const series = new Array(60).fill(lastPrice).map((v, i) => v * (1 + (Math.sin((Date.now() / 1000 + i) / 10) * 0.01)));
        enabledBots.forEach((bot) => {
        const signal = strategies.runStrategy(bot, series);
          console.log('Bot signal:', bot.name, signal);
          const amount = typeof bot.params?.amount === 'string' ? parseFloat(bot.params.amount) : bot.params?.amount ?? 0.001;
          const batch = bot.rules?.openBatch || 1;
          if (signal === 1) for (let i=0;i<batch;i++) handleTrade('BUY', amount, lastPrice, { bot: bot.name, algo: bot.type, rules: bot.rules });
          else if (signal === -1) for (let i=0;i<batch;i++) handleTrade('SELL', amount, lastPrice, { bot: bot.name, algo: bot.type, rules: bot.rules });
        });
      }
    }, intervalMs);

    return () => {
      if (evalIntervalRef.current) { clearInterval(evalIntervalRef.current); evalIntervalRef.current = null; }
    };
  }, [bots, currentPrices]);

  const computeEquity = () => {
    let cash = typeof cashBalance === "number" ? cashBalance : 0;
    let total = cash;
    for (const assetKey of Object.keys(positions)) {
      const posArr = positions[assetKey] || [];
      const price = currentPrices[assetKey] ?? (assetKey === "sBTC" ? 20000 : assetKey === "sETH" ? 1500 : 0.02);
      posArr.forEach((pos) => {
        const notional = pos.amount * pos.entryPrice;
        const margin = notional / pos.leverage;
        let unrealized = 0;
        if (pos.side === "LONG") unrealized = (price - pos.entryPrice) * pos.amount;
        else unrealized = (pos.entryPrice - price) * pos.amount;
        total += margin + unrealized;
      });
    }
    return Number(total.toFixed(8));
  };

  const equity = useMemo(() => computeEquity(), [positions, currentPrices, cashBalance]);

  const handleTrade = async (type, amount, price, extra = {}) => {
    const amt = typeof amount === "string" ? parseFloat(amount) : amount;
    const marketPrice = price ?? currentPrices[selectedAsset] ?? (selectedAsset === "sBTC" ? 20000 : selectedAsset === "sETH" ? 1500 : 0.02);
    const p = typeof marketPrice === "string" ? parseFloat(marketPrice) : marketPrice;
    if (!amt || amt <= 0) {
      console.warn("Invalid trade amount", amount);
      return;
    }

    const leverage = 100;

    const notional = amt * p;
    const margin = notional / leverage;

    if (typeof cashBalance !== "number" || cashBalance < margin - 1e-12) {
      console.warn("Insufficient cash for margin", cashBalance, margin);
      alert("Insufficient demo cash to open position with 100x leverage");
      return;
    }

    const pos = {
      id: Date.now(),
      side: type === "BUY" ? "LONG" : "SHORT",
      amount: amt,
      entryPrice: Number(p.toFixed ? p.toFixed(8) : p),
      leverage,
      asset: selectedAsset,
      openedAt: new Date().toLocaleString(),
      openedAtTs: Date.now(),
      ...extra,
    };

    setCashBalance((prev) => Number(((prev || 0) - margin).toFixed(8)));

    let dbId = null;
    setPositions((prev) => {
      const next = { ...(prev || {}) };
      next[selectedAsset] = (next[selectedAsset] || []).concat([pos]);
      return next;
    });

    const newTrade = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      type,
      amount: Number(amt.toFixed ? amt.toFixed(8) : amt),
      price: Number(p?.toFixed ? p.toFixed(8) : p) || null,
      asset: selectedAsset,
      time: new Date().toLocaleString(),
      ts: Date.now(),
      leverage,
      ...extra,
    };

    setTrades((prev) => [newTrade, ...(prev || [])]);

    // persist to backend (best-effort)
    try {
      const resp = await apiRequest('/trades/open', { method: 'POST', body: { asset: selectedAsset, side: type, qty: amt, entry_price: p, opened_at: new Date().toISOString() } });
      dbId = resp?.id;
      if (dbId) {
        setPositions((prev) => {
          const next = { ...(prev || {}) };
          const arr = next[selectedAsset] || [];
          const idx = arr.findIndex((x) => x.id === pos.id);
          if (idx !== -1) arr[idx] = { ...arr[idx], dbId };
          next[selectedAsset] = arr;
          return next;
        });
      }
    } catch (e) {}
  };

  const closePosition = async (asset, positionId, closePrice) => {
    const price = closePrice ?? (currentPrices[asset] ?? (asset === "sBTC" ? 20000 : asset === "sETH" ? 1500 : 0.02));
    setPositions((prev) => {
      const next = { ...prev };
      const arr = (next[asset] || []).slice();
      const idx = arr.findIndex((p) => p.id === positionId);
      if (idx === -1) return prev;
      const pos = arr[idx];
      const notional = pos.amount * pos.entryPrice;
      const margin = notional / pos.leverage;
      let pnl = 0;
      if (pos.side === "LONG") pnl = (price - pos.entryPrice) * pos.amount;
      else pnl = (pos.entryPrice - price) * pos.amount;
      setCashBalance((prevCash) => Number(((prevCash || 0) + margin + pnl).toFixed(8)));
      arr.splice(idx, 1);
      next[asset] = arr;
      return next;
    });
    setTrades((prev) => [
      { id: Date.now() + Math.floor(Math.random() * 1000), type: "CLOSE", asset, price: closePrice, time: new Date().toLocaleString() },
      ...(prev || []),
    ]);

    // best-effort persist close
    try {
      await apiRequest('/trades/close', { method: 'POST', body: { trade_id: positionId, exit_price: price } });
    } catch (e) {}
  };

  // Auto close monitor: TP when profit >= takeProfitPct% of notional; SL when loss >= stopLossPct% of notional
  useEffect(() => {
    const id = setInterval(() => {
      setPositions((prev) => {
        const next = { ...prev };
        let cashDelta = 0;
        for (const assetKey of Object.keys(next)) {
          const arr = next[assetKey] || [];
          const price = currentPrices[assetKey] ?? (assetKey === 'sBTC' ? 20000 : assetKey === 'sETH' ? 1500 : 0.02);
          for (let i = arr.length - 1; i >= 0; i--) {
            const pos = arr[i];
            const tpPct = pos.rules?.takeProfitPct ?? null;
            const slPct = pos.rules?.stopLossPct ?? null;
            if (!tpPct) continue;
            const notional = pos.amount * pos.entryPrice;
            const margin = notional / pos.leverage;
            const pnl = pos.side === 'LONG' ? (price - pos.entryPrice) * pos.amount : (pos.entryPrice - price) * pos.amount;
            if (pnl >= (tpPct / 100) * notional || (slPct != null && -pnl >= (slPct / 100) * notional)) {
              cashDelta += margin + pnl;
              // persist close if we have db id
              if (pos.dbId) {
                try { apiRequest('/trades/close', { method: 'POST', body: { trade_id: pos.dbId, exit_price: price } }); } catch (e) {}
              }
              arr.splice(i, 1);
            }
          }
          next[assetKey] = arr;
        }
        if (cashDelta !== 0) setCashBalance((prevCash) => Number(((prevCash || 0) + cashDelta).toFixed(8)));
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [currentPrices]);

  const clearHistory = () => {
    setTrades([]);
    try {
      localStorage.removeItem("selina_trades");
    } catch (e) {}
  };

  const addBot = (bot) => setBots((prev) => [{ ...bot, id: String(Date.now()) }, ...prev]);
  const updateBot = (id, patch) => {
    console.log('Updating bot:', id, patch);
    setBots((prev) => {
      const updated = prev.map((b) => (b.id === id ? { ...b, ...patch } : b));
      console.log('Bot state after update:', updated);
      return updated;
    });
  };
  const removeBot = (id) => setBots((prev) => prev.filter((b) => b.id !== id));

  // Manual test function to force bot execution
  const testBotExecution = () => {
    console.log('=== MANUAL BOT TEST ===');
    const enabledBots = bots.filter((b) => b.enabled);
    console.log('Enabled bots for test:', enabledBots);
    
    if (enabledBots.length === 0) {
      console.log('No enabled bots found. Activate a bot first.');
      return;
    }
    
    const asset = selectedAsset;
    const lastPrice = currentPrices[asset] ?? (asset === 'sBTC' ? 20000 : asset === 'sETH' ? 1500 : 0.02);
    console.log('Test asset:', asset, 'price:', lastPrice);
    
    // Force execution using main thread fallback
    const series = new Array(60).fill(lastPrice).map((v, i) => v * (1 + (Math.sin((Date.now() / 1000 + i) / 10) * 0.01)));
    console.log('Test series sample:', series.slice(-5));
    
    enabledBots.forEach((bot) => {
      const signal = strategies.runStrategy(bot, series);
      console.log('Test bot signal:', bot.name, signal);
      const amount = typeof bot.params?.amount === 'string' ? parseFloat(bot.params.amount) : bot.params?.amount ?? 0.001;
      const batch = bot.rules?.openBatch || 1;
      if (signal === 1) {
        console.log('Opening BUY trades for', bot.name);
        for (let i=0;i<batch;i++) handleTrade('BUY', amount, lastPrice, { bot: bot.name, algo: bot.type, rules: bot.rules });
      } else if (signal === -1) {
        console.log('Opening SELL trades for', bot.name);
        for (let i=0;i<batch;i++) handleTrade('SELL', amount, lastPrice, { bot: bot.name, algo: bot.type, rules: bot.rules });
      } else {
        console.log('No signal for', bot.name);
      }
    });
    console.log('=== END TEST ===');
  };

  // handle left-handle left position so it remains visible
  const handleLeft = leftOpen ? BASE_LEFT + PANEL_OPEN_WIDTH - HANDLE_OVERLAP : BASE_LEFT;

  if (!user) {
    return (
      <div className={`app ${theme === "dark" ? "theme-dark" : "theme-light"}`}>
        <Login fullScreen onSuccess={async () => {
          try { const me = await apiRequest('/me'); setUser(me); } catch {}
        }} />
      </div>
    );
  }

  const isSudo = user?.email === 'factscrying@gmail.com';

  return (
    <div className={`app ${theme === "dark" ? "theme-dark" : "theme-light"}`}>
      {/* Debug panel visibility */}
      {!leftOpen && (
        <div style={{ 
          position: 'fixed', 
          top: 10, 
          left: 10, 
          zIndex: 9999, 
          background: 'red', 
          color: 'white', 
          padding: '5px 10px', 
          borderRadius: 4,
          fontSize: 12
        }}>
          Panel Hidden - Click to Show
          <button 
            onClick={() => setLeftOpen(true)}
            style={{ marginLeft: 8, background: 'white', color: 'red', border: 'none', padding: '2px 6px', borderRadius: 3 }}
          >
            Show
          </button>
        </div>
      )}
      
      {/* Left fixed mirror panel (overlay; does not shift layout) */}
      <aside className={`left-panel ${leftOpen ? "open" : "closed"}`} aria-hidden={!leftOpen}>
        <div className="left-panel-inner">
          <div className="left-panel-header">
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <img src="/selina-logo.png" alt="Selina" className="left-logo" onError={(e) => (e.target.style.display = "none")} />
              <div>
                <div style={{ fontWeight: 800 }}>Selina</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>Portfolio & Bots</div>
              </div>
            </div>

            <button
              className="left-panel-toggle"
              aria-label={leftOpen ? "Collapse panel" : "Open panel"}
              onClick={toggleLeft}
            >
              {leftOpen ? "⟨" : "⟩"}
            </button>
          </div>

          <div className="left-panel-body">
            {/* Navigation tabs */}
            <div className="left-panel-nav">
              <button 
                className={`left-nav-tab ${leftPanelTab === "portfolio" ? "active" : ""}`}
                onClick={() => setLeftPanelTab("portfolio")}
              >
                Portfolio
              </button>
              <button 
                className={`left-nav-tab ${leftPanelTab === "bots" ? "active" : ""}`}
                onClick={() => setLeftPanelTab("bots")}
              >
                Bots
              </button>
            </div>

            {/* Tab content */}
            <div className="left-panel-content">
              {leftPanelTab === "portfolio" && (
                <div style={{ padding: 10 }}>
                  <PortfolioPanel positions={positions} currentPrices={currentPrices} />
                </div>
              )}
              
              {leftPanelTab === "bots" && (
                <div style={{ padding: 10 }}>
                  <BotsPanel asset={selectedAsset} bots={bots} onAddBot={addBot} onUpdateBot={updateBot} onRemoveBot={removeBot} />
                  
                  {/* Manual test button */}
                  <div style={{ marginTop: 12, padding: 8, background: 'rgba(0,212,255,0.1)', borderRadius: 8, border: '1px solid rgba(0,212,255,0.2)' }}>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>Debug Tools:</div>
                    <button 
                      className="btn small" 
                      onClick={testBotExecution}
                      style={{ background: 'var(--accent-grad)', marginRight: 8 }}
                    >
                      Test Bot Now
                    </button>
                    <button 
                      className="btn small" 
                      onClick={() => console.log('Current bot state:', bots)}
                      style={{ background: 'var(--ui-soft)' }}
                    >
                      Log Bot State
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Slim handle — clickable and always visible to reopen the left panel */}
      <div
        className={`left-handle ${leftOpen ? "open" : "closed"}`}
        role="button"
        tabIndex={0}
        aria-label={leftOpen ? "Collapse left panel" : "Open left panel"}
        onClick={toggleLeft}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") toggleLeft();
        }}
        style={{ left: handleLeft }}
      >
        <div className="left-handle-inner">{leftOpen ? "«" : "»"}</div>
      </div>

      {/* header / main / footer no longer shift left when panel toggles */}
      <header className="app-header">
        <div className="header-left">
          <img src="/selina-logo.png" alt="Selina" className="logo" onError={(e) => (e.target.style.display = "none")} />
          <div>
            <h1 className="app-title">Selina Synthetic Trading App</h1>
            <div className="subtitle">Demo Margin Trading · Synthetic Assets</div>
          </div>
        </div>

        <div className="header-right header-summary">
          <div className="account-summary">
            <div className="summary-item">
              <div className="summary-label">Cash</div>
              <div className="summary-value mono">{cashBalance != null ? cashBalance : "—"}</div>
            </div>
            <div className="summary-item">
              <div className="summary-label">Equity</div>
              <div className="summary-value mono">{equity != null ? equity : "—"}</div>
            </div>
          </div>

          <div style={{ marginLeft: 12 }}>
            <WalletConnect
              account={account}
              setAccount={setAccount}
              setBalance={(b) => {
                setCashBalance(typeof b === "string" ? Number(b) : b);
              }}
            />
          </div>

          <div style={{ marginLeft: 12 }}>
            {user ? (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="small-muted">Signed in as</span>
                <span className="mono" title={user.email}>{user.email}</span>
                <button className="btn small" onClick={async () => {
                  try {
                    await apiRequest('/logout', { method: 'POST' });
                  } catch {}
                  setAuthToken('');
                  setUser(null);
                }}>Logout</button>
              </div>
            ) : (
              <div>
                <button className="btn small" onClick={() => setShowLogin(v => !v)}>
                  {showLogin ? 'Close Login' : 'Login'}
                </button>
                {showLogin && (
                  <div style={{ position: 'absolute', right: 18, top: 64, background: 'var(--panel-bg)', padding: 12, borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
                    <Login onSuccess={async () => {
                      setShowLogin(false);
                      try {
                        const me = await apiRequest('/me');
                        setUser(me);
                      } catch {}
                    }} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="app-main">
        <section className="panel chart-panel" aria-label="Chart panel">
          <div className="panel-header">
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <h2 className="panel-title">{selectedAsset}/Market Live Chart</h2>

              <select
                value={selectedAsset}
                onChange={(e) => setSelectedAsset(e.target.value)}
                className="input asset-select"
                title="Select asset"
              >
                <option value="SEL">SEL (Selina)</option>
                <option value="sBTC">sBTC (Synthetic BTC)</option>
                <option value="sETH">sETH (Synthetic ETH)</option>
                <option value="sGOLD">sGOLD (Gold)</option>
                <option value="sEURUSD">sEURUSD (EUR / USD)</option>
                <option value="sNIFTY">sNIFTY (Nifty 50)</option>
              </select>
            </div>

            <div className="panel-actions">
              <button className="btn small" onClick={() => alert("Chart controls not implemented")}>
                Chart Controls
              </button>
              {isSudo && (
                <div style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                  <span className="small-muted">Sudo Mode</span>
                  <button
                    className="btn small ghost"
                    title={showAdmin ? 'Show Trading Chart' : 'Show Admin'}
                    onClick={() => setShowAdmin(v => !v)}
                  >
                    {showAdmin ? 'Chart' : 'Admin'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="panel-body">
            <Suspense fallback={<div className="small-muted">Loading…</div>}>
              {isSudo && showAdmin ? (
                <Admin />
              ) : (
                <CandlestickChart asset={selectedAsset} trades={trades} />
              )}
            </Suspense>
          </div>
        </section>

        {!isSudo && (
          <aside className="panel side-panel" aria-label="Trade panel">
            <div className="panel-header">
              <h3 className="panel-title">Trade Panel</h3>
              <div className="small-muted">
                Wallet: {account ? <span className="mono">{account === "demo" ? "Demo Account" : `${String(account).slice(0, 6)}...${String(account).slice(-4)}`}</span> : <span className="muted">Not connected</span>}
              </div>
            </div>

            <div className="panel-body">
              <TradePanel asset={selectedAsset} balanceCash={cashBalance} equity={equity} onTrade={(t, a, p, e) => handleTrade(t, a, p, e)} />

              <div style={{ marginTop: 12 }}>
                <div className="small-muted">Cash: {cashBalance ?? "—"}</div>
                <div className="small-muted">Equity: {equity ?? "—"}</div>
                <div className="small-muted">Open positions: {(positions[selectedAsset] || []).length}</div>
              </div>

              <div style={{ marginTop: 12 }}>
                <HistoryPanel 
                  hours={24} 
                  title="Last 24h Trades" 
                  isAdmin={user?.email === 'factscrying@gmail.com'} 
                />
              </div>
            </div>
          </aside>
        )}
      </main>

      <div className="history-and-bots" style={{ padding: "0 18px 18px" }}>
        <section className="panel history-panel" style={{ flex: 1 }}>
          <div className="panel-header">
            <h3 className="panel-title">Trade History</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn small ghost"
                onClick={() => {
                  navigator.clipboard?.writeText(JSON.stringify(trades, null, 2));
                  alert("Copied history to clipboard");
                }}
              >
                Export
              </button>
              <button className="btn small danger" onClick={clearHistory}>
                Clear
              </button>
            </div>
          </div>

          <div className="panel-body">
            {trades.length === 0 ? (
              <div className="no-trades">No trades yet. Execute a trade to populate history.</div>
            ) : (
              <div className="history-table-wrap">
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Asset</th>
                      <th>Amount</th>
                      <th>Price</th>
                      <th>Leverage</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((t) => (
                      <tr key={t.id}>
                        <td className={`trade-type ${t.type}`}>{t.type}</td>
                        <td>{t.asset}</td>
                        <td className="mono">{t.amount}</td>
                        <td>{t.price ? `$${t.price}` : "—"}</td>
                        <td>{t.leverage ? `${t.leverage}x` : "—"}</td>
                        <td className="mono small-muted">{t.time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom overlay positions panel (big rectangular) */}
      {!isSudo && (
      <aside className={`bottom-panel ${bottomOpen ? "open" : "closed"}`} aria-hidden={!bottomOpen}>
        <div className="bottom-panel-inner">
          <div className="bottom-panel-header">
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ fontWeight: 800 }}>Open Positions</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{Object.keys(positions).reduce((s, a) => s + (positions[a] || []).length, 0)} total</div>
            </div>

            <button
              className="bottom-panel-toggle"
              aria-label={bottomOpen ? "Collapse positions" : "Open positions"}
              onClick={toggleBottom}
            >
              {bottomOpen ? "↓" : "↑"}
            </button>
          </div>

          <div className="bottom-panel-body">
            <div style={{ padding: 12 }}>
              <PositionsPanel positions={positions} currentPrices={currentPrices} onClosePosition={closePosition} />
            </div>
          </div>
        </div>
      </aside>
      )}

      {/* Bottom handle (centered) — always visible small rail to open/close bottom panel */}
      {!isSudo && (
      <div
        className={`bottom-handle ${bottomOpen ? "open" : "closed"}`}
        role="button"
        tabIndex={0}
        aria-label={bottomOpen ? "Collapse positions panel" : "Open positions panel"}
        onClick={toggleBottom}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") toggleBottom();
        }}
      >
        <div className="bottom-handle-inner">{bottomOpen ? "▼" : "▲"}</div>
      </div>
      )}

      <footer className="app-footer" style={{ padding: "12px 18px" }}>
        <div>
          &copy; {new Date().getFullYear()} Selina Synthetic Trading App — Contract:
          <code className="mono" style={{ marginLeft: 8 }}>
            0xab69946664AAF7D1164FA2fcf4a2429e062f2178
          </code>
        </div>
      </footer>
    </div>
  );
}
