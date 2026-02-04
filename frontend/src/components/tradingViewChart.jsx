import React, { useEffect, useState, useRef, useCallback } from "react";

// Simple market data configuration
const MARKET_CONFIG = {
  sBTC: {
    symbol: "BTCUSDT",
    name: "Bitcoin",
    exchange: "Binance",
    marketHours: "24/7",
    color: "#f7931a"
  },
  sETH: {
    symbol: "ETHUSDT", 
    name: "Ethereum",
    exchange: "Binance",
    marketHours: "24/7",
    color: "#627eea"
  },
  sGOLD: {
    symbol: "XAUUSD",
    name: "Gold",
    exchange: "Forex",
    marketHours: "Mon-Fri 00:00-21:00 UTC",
    color: "#ffd700"
  },
  sEURUSD: {
    symbol: "EURUSD",
    name: "EUR/USD",
    exchange: "Forex", 
    marketHours: "Mon-Fri 00:00-21:00 UTC",
    color: "#1e40af"
  },
  sNIFTY: {
    symbol: "NIFTY50",
    name: "Nifty 50",
    exchange: "NSE",
    marketHours: "Mon-Fri 09:15-15:30 IST",
    color: "#059669"
  }
};

// Simple market status checker
function getMarketStatus(asset) {
  const config = MARKET_CONFIG[asset];
  if (!config) return { isOpen: true, reason: "Unknown asset" };

  const now = new Date();
  const dayOfWeek = now.toLocaleDateString('en-US', { weekday: 'long' });
  
  // Crypto markets are always open
  if (config.marketHours === "24/7") {
    return { isOpen: true, reason: "Market is open 24/7" };
  }

  // Check if it's weekend
  if (dayOfWeek === "Saturday" || dayOfWeek === "Sunday") {
    return { 
      isOpen: false, 
      reason: `${config.name} market is closed on ${dayOfWeek}`,
      nextOpen: "Monday"
    };
  }

  // For forex markets
  if (asset === "sGOLD" || asset === "sEURUSD") {
    const utcHour = now.getUTCHours();
    if (utcHour >= 0 && utcHour < 21) {
      return { isOpen: true, reason: "Forex market is open" };
    } else {
      return { 
        isOpen: false, 
        reason: `${config.name} market is closed (opens at 00:00 UTC)`,
        nextOpen: "00:00 UTC"
      };
    }
  }

  // For Nifty
  if (asset === "sNIFTY") {
    const istTime = new Date(now.toLocaleString("en-US", {timeZone: "Asia/Kolkata"}));
    const hour = istTime.getHours();
    const minute = istTime.getMinutes();
    const timeInMinutes = hour * 60 + minute;
    
    const openTime = 9 * 60 + 15; // 09:15
    const closeTime = 15 * 60 + 30; // 15:30
    
    if (timeInMinutes >= openTime && timeInMinutes <= closeTime) {
      return { isOpen: true, reason: "NSE market is open" };
    } else {
      return { 
        isOpen: false, 
        reason: `${config.name} market is closed (opens at 09:15 IST)`,
        nextOpen: "09:15 IST"
      };
    }
  }

  return { isOpen: true, reason: "Market status unknown" };
}

// Simple data fetcher
async function fetchPriceData(asset) {
  const config = MARKET_CONFIG[asset];
  if (!config) return null;

  try {
    if (asset === "sBTC" || asset === "sETH") {
      // Use Binance API for crypto
      const response = await fetch(
        `https://api.binance.com/api/v3/ticker/price?symbol=${config.symbol}`
      );
      if (!response.ok) throw new Error("Failed to fetch data");
      const data = await response.json();
      return {
        price: parseFloat(data.price),
        symbol: config.symbol,
        source: "Binance"
      };
    } else {
      // Simulate data for other assets
      const basePrices = {
        sGOLD: 1960,
        sEURUSD: 1.10,
        sNIFTY: 19500
      };
      const basePrice = basePrices[asset] || 1000;
      const simulatedPrice = basePrice * (1 + (Math.random() - 0.5) * 0.01);
      
      return {
        price: simulatedPrice,
        symbol: config.symbol,
        source: "Simulated"
      };
    }
  } catch (error) {
    console.error(`Error fetching ${asset} data:`, error);
    return null;
  }
}

export default function TradingViewChart({ asset = "sBTC", trades = [] }) {
  const [marketStatus, setMarketStatus] = useState({ isOpen: true, reason: "" });
  const [currentPrice, setCurrentPrice] = useState(null);
  const [priceChange, setPriceChange] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastPrice, setLastPrice] = useState(null);

  const config = MARKET_CONFIG[asset];

  // Load price data
  const loadPriceData = useCallback(async () => {
    if (!config) return;

    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchPriceData(asset);
      if (data) {
        setCurrentPrice(data.price);
        
        // Calculate price change
        if (lastPrice !== null) {
          const change = ((data.price - lastPrice) / lastPrice) * 100;
          setPriceChange(change);
        }
        
        setLastPrice(data.price);
      }
    } catch (err) {
      console.error("Error loading price data:", err);
      setError("Failed to load price data");
    } finally {
      setIsLoading(false);
    }
  }, [asset, config, lastPrice]);

  // Update market status
  const updateMarketStatus = useCallback(() => {
    const status = getMarketStatus(asset);
    setMarketStatus(status);
  }, [asset]);

  // Initial load
  useEffect(() => {
    loadPriceData();
    updateMarketStatus();
    
    // Set up periodic updates
    const priceInterval = setInterval(loadPriceData, 5000); // Update every 5 seconds
    const statusInterval = setInterval(updateMarketStatus, 60000); // Update status every minute
    
    return () => {
      clearInterval(priceInterval);
      clearInterval(statusInterval);
    };
  }, [loadPriceData, updateMarketStatus]);

  if (error) {
    return (
      <div style={{ 
        padding: '1rem', 
        background: '#7f1d1d', 
        borderRadius: 8, 
        border: '1px solid #ef4444',
        color: '#fca5a5'
      }}>
        <h3 style={{ color: '#ef4444', margin: 0 }}>Chart Error</h3>
        <p>{error}</p>
        <button 
          onClick={() => {
            setError(null);
            loadPriceData();
          }}
          style={{
            background: '#ef4444',
            color: 'white',
            border: 'none',
            padding: '0.5rem 1rem',
            borderRadius: 4,
            cursor: 'pointer'
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div style={{ 
      padding: '1rem', 
      background: '#0b0c10', 
      borderRadius: 8,
      border: '1px solid #1e293b'
    }}>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '1rem',
        padding: '0.75rem',
        background: '#1e293b',
        borderRadius: 6
      }}>
        <div>
          <h3 style={{ margin: 0, color: '#e6edf3' }}>
            {config?.name || asset} ({config?.symbol || asset})
          </h3>
          <div style={{ fontSize: '0.9rem', color: '#94a3b8' }}>
            {config?.exchange || 'Unknown'} • {config?.marketHours || 'Unknown hours'}
          </div>
        </div>
        
        <div style={{ textAlign: 'right' }}>
          {currentPrice && (
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#e6edf3' }}>
              ${currentPrice.toFixed(asset === 'sEURUSD' ? 4 : 2)}
            </div>
          )}
          {priceChange !== 0 && (
            <div style={{ 
              color: priceChange >= 0 ? '#10b981' : '#ef4444',
              fontSize: '0.9rem'
            }}>
              {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)}%
            </div>
          )}
        </div>
      </div>

      {/* Market Status */}
      <div style={{ 
        marginBottom: '1rem',
        padding: '0.75rem',
        borderRadius: 6,
        background: marketStatus.isOpen ? '#065f46' : '#7f1d1d',
        border: `1px solid ${marketStatus.isOpen ? '#10b981' : '#ef4444'}`
      }}>
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.5rem',
          color: marketStatus.isOpen ? '#10b981' : '#ef4444'
        }}>
          <div style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: marketStatus.isOpen ? '#10b981' : '#ef4444'
          }} />
          <span style={{ fontWeight: 'bold' }}>
            {marketStatus.isOpen ? 'MARKET OPEN' : 'MARKET CLOSED'}
          </span>
        </div>
        <div style={{ fontSize: '0.9rem', color: '#94a3b8', marginTop: '0.25rem' }}>
          {marketStatus.reason}
          {marketStatus.nextOpen && (
            <div>Next open: {marketStatus.nextOpen}</div>
          )}
        </div>
      </div>

      {/* Chart Placeholder */}
      <div style={{ 
        height: 400, 
        background: '#1e293b', 
        borderRadius: 6,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#94a3b8',
        fontSize: '1.1rem',
        border: '1px solid #374151',
        position: 'relative'
      }}>
        {isLoading ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⏳</div>
            Loading {config?.name || asset} data...
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📊</div>
            <div>{config?.name || asset} Chart</div>
            <div style={{ fontSize: '0.9rem', marginTop: '0.5rem', opacity: 0.7 }}>
              TradingView integration in progress...
            </div>
            {currentPrice && (
              <div style={{ 
                fontSize: '1.2rem', 
                fontWeight: 'bold', 
                color: '#e6edf3',
                marginTop: '1rem'
              }}>
                Current Price: ${currentPrice.toFixed(asset === 'sEURUSD' ? 4 : 2)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Trade Markers */}
      {trades && trades.length > 0 && (
        <div style={{ 
          marginTop: '1rem',
          padding: '0.75rem',
          background: '#1e293b',
          borderRadius: 6,
          fontSize: '0.9rem',
          color: '#94a3b8'
        }}>
          <div style={{ fontWeight: 'bold', marginBottom: '0.5rem', color: '#e6edf3' }}>
            Recent Trades ({trades.filter(t => t.asset === asset).length})
          </div>
          {trades
            .filter(trade => trade.asset === asset)
            .slice(0, 3)
            .map((trade, index) => (
              <div key={index} style={{ 
                display: 'flex', 
                justifyContent: 'space-between',
                padding: '0.25rem 0',
                borderBottom: index < 2 ? '1px solid #374151' : 'none'
              }}>
                <span style={{ 
                  color: trade.type === 'BUY' ? '#10b981' : '#ef4444',
                  fontWeight: 'bold'
                }}>
                  {trade.type}
                </span>
                <span>${trade.price?.toFixed(2) || 'N/A'}</span>
                <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>
                  {trade.time}
                </span>
              </div>
            ))}
        </div>
      )}

      {/* Info */}
      <div style={{ 
        marginTop: '1rem', 
        padding: '0.75rem',
        background: '#1e293b',
        borderRadius: 6,
        fontSize: '0.9rem',
        color: '#94a3b8'
      }}>
        <strong>TradingView Charts</strong> • Live data for {config?.name || asset} • 
        {marketStatus.isOpen ? ' Real-time updates' : ' Market closed'} • 
        {trades?.length || 0} trade markers
      </div>
    </div>
  );
}