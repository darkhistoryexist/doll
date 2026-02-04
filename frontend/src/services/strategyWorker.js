/* Web Worker for running strategy evaluations off the main thread */

importScripts('/src/utils/strategies.js');

// strategies.js is ES module; to keep it simple in a worker with importScripts,
// we’ll inline minimal evaluator in messages if import fails. We attempt dynamic import first.

let runStrategy = null;

(async () => {
  try {
    const mod = await import(/* @vite-ignore */ '/src/utils/strategies.js');
    runStrategy = mod.runStrategy;
  } catch (e) {
    // Fallback minimal copier with a few simple strategies
    function sma(values, period) {
      if (!values || values.length < period) return null;
      const slice = values.slice(-period);
      return slice.reduce((s, v) => s + v, 0) / period;
    }
    function ema(values, period) {
      if (!values || values.length < period) return null;
      const k = 2 / (period + 1);
      let emaPrev = sma(values.slice(0, period), period);
      for (let i = period; i < values.length; i++) {
        emaPrev = values[i] * k + emaPrev * (1 - k);
      }
      return emaPrev;
    }
    function rsi(values, period = 14) {
      if (!values || values.length <= period) return null;
      let gains = 0, losses = 0;
      for (let i = values.length - period; i < values.length; i++) {
        const diff = values[i] - values[i - 1];
        if (diff > 0) gains += diff; else losses += Math.abs(diff);
      }
      const avgGain = gains / period;
      const avgLoss = losses / period;
      if (avgLoss === 0) return 100;
      const rs = avgGain / avgLoss;
      return 100 - 100 / (1 + rs);
    }
    function rsiSignal(prices, params) {
      const v = rsi(prices, (params&&params.period)||14);
      if (v == null) return 0;
      if (v <= ((params&&params.oversold)||30)) return 1;
      if (v >= ((params&&params.overbought)||70)) return -1;
      return 0;
    }
    function emaCrossoverSignal(prices, params) {
      const fast = ema(prices, (params&&params.fast)||9);
      const slow = ema(prices, (params&&params.slow)||20);
      if (fast == null || slow == null) return 0;
      const thr = (params&&params.threshold)||0.002;
      if (fast > slow * (1 + thr)) return 1;
      if (fast < slow * (1 - thr)) return -1;
      return 0;
    }
    function fractalBreakoutSignal(prices, params) {
      const window = (params&&params.window)||5;
      if (prices.length < window * 2 + 1) return 0;
      const len = prices.length;
      const center = len - window - 1;
      const left = prices.slice(center - window, center);
      const right = prices.slice(center + 1, center + window + 1);
      const centerPrice = prices[center];
      const leftMax = Math.max(...left);
      const rightMax = Math.max(...right);
      const leftMin = Math.min(...left);
      const rightMin = Math.min(...right);
      if (centerPrice > leftMax && centerPrice > rightMax) return 1;
      if (centerPrice < leftMin && centerPrice < rightMin) return -1;
      return 0;
    }
    function parabolicSarSignal(prices, params = { step: 0.02, max: 0.2 }) {
      const len = prices.length;
      if (len < 5) return 0;
      const isLong = prices[len - 1] >= prices[len - 2];
      let ep = isLong ? Math.max(...prices.slice(-5)) : Math.min(...prices.slice(-5));
      let af = params.step;
      let sar = prices[len - 2];
      for (let i = len - 4; i < len; i++) {
        sar = sar + af * (ep - sar);
        const p = prices[i];
        if (isLong) {
          if (p > ep) { ep = p; af = Math.min(params.max, af + params.step); }
          if (p < sar) { 
            isLong = false; 
            ep = Math.min(...prices.slice(Math.max(0, i-4), i+1)); 
            af = params.step; 
            sar = ep; 
          }
        } else {
          if (p < ep) { ep = p; af = Math.min(params.max, af + params.step); }
          if (p > sar) { 
            isLong = true; 
            ep = Math.max(...prices.slice(Math.max(0, i-4), i+1)); 
            af = params.step; 
            sar = ep; 
          }
        }
      }
      return isLong ? 1 : -1;
    }
    
    // Simplified SENTRI signal for trading integration
    function sentriSignal(prices, config = {}) {
      // Simplified version that works with price arrays for trading signals
      // Returns -1 (sell), 0 (hold), 1 (buy) based on spoofing detection
      
      if (!prices || prices.length < 20) return 0;
      
      // Simple spoofing detection based on price volatility and patterns
      const recentPrices = prices.slice(-20);
      const volatility = calculateVolatility(recentPrices);
      const priceChange = recentPrices[recentPrices.length - 1] - recentPrices[recentPrices.length - 2];
      const avgChange = recentPrices.slice(-10).reduce((sum, price, i) => {
        if (i === 0) return 0;
        return sum + (price - recentPrices[i - 1]);
      }, 0) / 9;
      
      // Detect potential spoofing: sudden large price movements with high volatility
      const spoofingThreshold = volatility * 2;
      const isPotentialSpoof = Math.abs(priceChange) > spoofingThreshold && 
                              Math.abs(priceChange) > Math.abs(avgChange) * 3;
      
      if (isPotentialSpoof) {
        // If spoofing detected, return opposite signal to protect against manipulation
        return priceChange > 0 ? -1 : 1; // Counter-trend signal when spoofing detected
      }
      
      return 0; // No spoofing detected, neutral signal
    }

    function calculateVolatility(prices) {
      if (prices.length < 2) return 0;
      const changes = [];
      for (let i = 1; i < prices.length; i++) {
        changes.push((prices[i] - prices[i-1]) / prices[i-1]);
      }
      const mean = changes.reduce((sum, change) => sum + change, 0) / changes.length;
      const variance = changes.reduce((sum, change) => sum + Math.pow(change - mean, 2), 0) / changes.length;
      return Math.sqrt(variance);
    }
    
    function zscoreMeanReversionSignal(prices, params) {
      const lookback = (params&&params.lookback)||50;
      const zscore = (params&&params.zscore)||1.5;
      if (prices.length < lookback) return 0;
      const recent = prices.slice(-lookback);
      const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
      const variance = recent.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / recent.length;
      const std = Math.sqrt(variance);
      if (std === 0) return 0;
      const current = prices[prices.length - 1];
      const z = (current - mean) / std;
      if (z > zscore) return -1;
      if (z < -zscore) return 1;
      return 0;
    }
    function gridSignal(prices, params) {
      const gridSize = (params&&params.gridSize)||5;
      const stepPct = (params&&params.stepPct)||0.01;
      if (prices.length < 2) return 0;
      const current = prices[prices.length - 1];
      const prev = prices[prices.length - 2];
      const change = (current - prev) / prev;
      if (Math.abs(change) > stepPct) {
        return change > 0 ? -1 : 1;
      }
      return 0;
    }
    runStrategy = function (bot, prices) {
      switch (bot?.type) {
        case 'momentum':
          return emaCrossoverSignal(prices, bot.params||{});
        case 'rsi':
          return rsiSignal(prices, bot.params||{});
        case 'fractal':
          return fractalBreakoutSignal(prices, bot.params||{});
        case 'parabolic_sar':
          return parabolicSarSignal(prices, bot.params||{});
        case 'mean_reversion':
          return zscoreMeanReversionSignal(prices, bot.params||{});
        case 'grid':
          return gridSignal(prices, bot.params||{});
        case 'hybrid': {
          const s1 = emaCrossoverSignal(prices, { fast: 9, slow: 20, threshold: (bot.params&&bot.params.threshold)||0.002 });
          const s2 = rsiSignal(prices, { period: 14, oversold: 30, overbought: 70 });
          const s3 = fractalBreakoutSignal(prices, { window: 5 });
          const s4 = parabolicSarSignal(prices, { step: 0.02, max: 0.2 });
          const s5 = sentriSignal(prices, (bot.params&&bot.params.sentri)||{});
          const votes = [s1, s2, s3, s4, s5];
          const sum = votes.reduce((a, b) => a + (b > 0 ? 1 : b < 0 ? -1 : 0), 0);
          if (sum > 2) return 1; // at least 3 buys (increased threshold for 5 signals)
          if (sum < -2) return -1; // at least 3 sells (increased threshold for 5 signals)
          // Tiebreaker: recent momentum direction
          if (prices && prices.length >= 2) {
            const d = prices[prices.length - 1] - prices[prices.length - 2];
            if (d !== 0) return d > 0 ? 1 : -1;
          }
          return 0;
        }
        default:
          return 0;
      }
    };
  }
})();

self.onmessage = (e) => {
  const { id, bots, asset, lastPrice } = e.data || {};
  console.log('Worker received:', { id, bots: bots?.length, asset, lastPrice });
  try {
    if (!Array.isArray(bots) || typeof lastPrice !== 'number') {
      console.log('Invalid payload received');
      self.postMessage({ id, error: 'Invalid payload' });
      return;
    }
    const series = new Array(60).fill(lastPrice).map((v, i) => v * (1 + (Math.sin((Date.now() / 1000 + i) / 10) * 0.01)));
    const results = bots.map((bot) => {
      const signal = runStrategy ? runStrategy(bot, series) : 0;
      console.log('Worker bot signal:', bot.name, signal);
      return { id: bot.id, signal };
    });
    console.log('Worker sending results:', results);
    self.postMessage({ id, asset, results });
  } catch (err) {
    console.error('Worker error:', err);
    self.postMessage({ id, error: err?.message || String(err) });
  }
};


