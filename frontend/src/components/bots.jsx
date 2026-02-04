import React, { useState, useEffect } from "react";

/**
 * BotsPanel - simple, professional-looking UI for managing bots
 *
 * Props:
 * - bots: array of bot objects {id, name, type, params, enabled}
 * - onAddBot(bot)
 * - onUpdateBot(id, patch)
 * - onRemoveBot(id)
 *
 * Notes:
 * - This component is intentionally lightweight and purely UI + local settings.
 * - Algorithms are represented by type + params. For safety demos we do not execute arbitrary code here.
 */

export default function BotsPanel({ asset, bots = [], onAddBot, onUpdateBot, onRemoveBot }) {
  const [interval, setIntervalValue] = useState('3s');
  const [rsa, setRsa] = useState(null);
  const [defaultLotSize, setDefaultLotSize] = useState(0.001);

  // Update lot size for all bots when default lot size changes
  const updateLotSize = (newLotSize) => {
    console.log('Updating lot size to:', newLotSize);
    setDefaultLotSize(newLotSize);
    // Update all bots with the new lot size
    bots.forEach(bot => {
      if (bot.enabled) {
        console.log('Updating bot', bot.name, 'lot size to:', newLotSize);
        onUpdateBot(bot.id, { 
          params: { ...bot.params, amount: newLotSize } 
        });
      }
    });
  };

  // Initialize default lot size from existing bot params
  useEffect(() => {
    if (bots.length > 0) {
      const enabledBot = bots.find(bot => bot.enabled);
      if (enabledBot && enabledBot.params?.amount) {
        setDefaultLotSize(enabledBot.params.amount);
      }
    }
  }, [bots]);

  const presets = [
    {
      key: "momentum",
      label: "Momentum (EMA crossover)",
      params: { lookback: 20, threshold: 0.002, amount: 0.01 },
    },
    {
      key: "rsi",
      label: "RSI (oversold/overbought)",
      params: { period: 14, oversold: 30, overbought: 70, amount: 0.01 },
    },
    {
      key: "fractal",
      label: "Fractal Breakout",
      params: { window: 5, amount: 0.01 },
    },
    {
      key: "parabolic_sar",
      label: "Parabolic SAR",
      params: { step: 0.02, max: 0.2, amount: 0.01 },
    },
    {
      key: "mean_reversion",
      label: "Mean Reversion (z-score)",
      params: { lookback: 50, zscore: 1.5, amount: 0.01 },
    },
    {
      key: "grid",
      label: "Grid (buy/sell grid)",
      params: { gridSize: 5, stepPct: 0.01, amount: 0.01 },
    },
  ];

  // mock RSA calculator based on interval; in real app compute from price series
  const computeRsa = (iv) => {
    const base = iv === '1m' ? 35 : iv === '15m' ? 55 : 70;
    return Math.min(100, Math.max(0, Math.round(base + (Math.random() * 30 - 15))));
  };

  const badge = rsa == null ? '' : rsa > 100 ? 'volatile' : rsa < 30 ? 'lessy' : rsa > 70 ? 'high' : 'normal';

  return (
    <div className="glass-card" style={{ marginBottom: 12, padding: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div>
          <div style={{ fontWeight: 700 }}>Bots</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Activate the Hybrid bot. No custom creation.</div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          {/* Creation removed; predefined bots only */}
        </div>
      </div>

      <div style={{ marginTop: 10 }}>
        <div className="glass-card" style={{ padding: 8, marginBottom: 10, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="small-muted">Interval</span>
            <select className="input" value={interval} onChange={(e) => { const iv = e.target.value; setIntervalValue(iv); setRsa(computeRsa(iv)); }}>
              <option value="3s">3s</option>
              <option value="5s">5s</option>
              <option value="10s">10s</option>
            </select>
            <span className="small-muted">Lot Size</span>
            <input 
              type="number" 
              className="input" 
              value={defaultLotSize} 
              onChange={(e) => updateLotSize(parseFloat(e.target.value) || 0.001)}
              step="0.001"
              min="0.001"
              max="10"
              style={{ width: 80 }}
            />
            <span className="small-muted">Asset</span>
            <span className="mono">{asset}</span>
          </div>
          <div>
            <span className="small-muted">RSA</span>{' '}
            <span className="mono" title="Relative Sentiment/Strength Approx">{rsa ?? '—'}</span>
            {rsa != null && (
              <span className="badge" style={{ marginLeft: 8 }}>{badge}</span>
            )}
          </div>
        </div>
        {bots.length === 0 ? (
          <div style={{ color: "var(--muted)", fontSize: 13 }}>No bots available.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {bots.map((b) => (
              <div key={b.id} className="glass-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 8, borderRadius: 8 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <div style={{ width: 10, height: 10, borderRadius: 3, background: b.enabled ? "var(--accent)" : "#555" }} />
                  <div>
                    <div style={{ fontWeight: 700 }}>{b.name}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>amount: {b.params?.amount ?? defaultLotSize} · iv: {b.interval || '—'} · rules: TP 20% · SL 40% · 4x open</div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <div
                    className={`bot-toggle ${b.enabled ? 'on' : 'off'}`}
                    role="switch"
                    aria-checked={b.enabled}
                    title={b.enabled ? 'Click to deactivate' : 'Click to activate'}
                    onClick={() => onUpdateBot(b.id, { enabled: !b.enabled, interval, params: { ...b.params, amount: defaultLotSize } })}
                  >
                    <div className="knob" />
                  </div>
                  <span className={`status-badge ${b.enabled ? 'active' : 'inactive'}`}>
                    {b.enabled ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom creation removed */}
    </div>
  );
}