import React from "react";

// Simple fallback component for testing
export default function SimpleChart({ asset = "sBTC" }) {
  return (
    <div style={{ 
      padding: '2rem', 
      background: '#0b0c10', 
      borderRadius: 8,
      border: '1px solid #1e293b',
      textAlign: 'center'
    }}>
      <h2 style={{ color: '#e6edf3', marginBottom: '1rem' }}>
        📊 {asset} Chart
      </h2>
      <div style={{ 
        height: 400, 
        background: '#1e293b', 
        borderRadius: 6,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#94a3b8',
        fontSize: '1.1rem'
      }}>
        Chart placeholder for {asset}
        <br />
        <small style={{ fontSize: '0.9rem', marginTop: '0.5rem', display: 'block' }}>
          TradingView charts will be loaded here
        </small>
      </div>
      <div style={{ 
        marginTop: '1rem', 
        padding: '0.75rem',
        background: '#1e293b',
        borderRadius: 6,
        fontSize: '0.9rem',
        color: '#94a3b8'
      }}>
        ✅ App is working! TradingView integration in progress...
      </div>
    </div>
  );
}
