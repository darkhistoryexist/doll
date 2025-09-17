# Selina Synthetic Trading App

A full-stack synthetic trading application with automated bot trading capabilities.

## Features

- **Real-time Trading Interface**: Interactive candlestick charts with technical indicators
- **Automated Bot Trading**: Hybrid strategy bot with multiple technical analysis signals
- **Portfolio Management**: Track positions, P&L, and trading history
- **Multiple Assets**: Support for sBTC, sETH, sGOLD, sEURUSD, sNIFTY, and SEL
- **Risk Management**: Take profit and stop loss automation
- **Modern UI**: Glassmorphism design with responsive layout

## Tech Stack

### Backend
- **Laravel 11** - PHP framework
- **SQLite/PostgreSQL** - Database
- **Laravel Sanctum** - API authentication
- **Laravel Queues** - Background job processing
- **Docker** - Containerization

### Frontend
- **React 18** - UI framework
- **Vite** - Build tool
- **Web Workers** - Off-main-thread bot execution
- **Chart.js** - Trading charts
- **CSS Grid/Flexbox** - Responsive layout

## Project Structure

```
GLUDO/
├── backend/                 # Laravel API
│   ├── app/
│   │   ├── Http/Controllers/
│   │   ├── Jobs/            # Bot execution jobs
│   │   └── Models/
│   ├── database/
│   │   ├── migrations/
│   │   └── seeders/
│   ├── routes/
│   │   └── api.php
│   ├── Dockerfile
│   └── composer.json
├── frontend/                # React app
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── services/        # API services & Web Workers
│   │   ├── utils/           # Trading strategies
│   │   └── styles/
│   ├── public/
│   └── package.json
└── README.md
```

## Quick Start

### Local Development

1. **Backend Setup**
   ```bash
   cd backend
   composer install
   cp .env.example .env
   php artisan key:generate
   php artisan migrate
   php artisan serve
   ```

2. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

3. **Access Application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:8000

### Bot Trading

1. Navigate to the **Bots** tab in the left panel
2. Click **Activate** on the Hybrid Bot
3. The bot will automatically:
   - Analyze price data using 4 technical indicators
   - Open BUY/SELL positions based on signal consensus
   - Manage risk with 20% TP and 40% SL
   - Open up to 4 concurrent positions

## Deployment to Render

### Backend (Web Service)

1. **Create Web Service**
   - Connect GitHub repository
   - Root Directory: `backend`
   - Runtime: Docker
   - Instance: Small/Starter

2. **Environment Variables**
   ```
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://your-backend.onrender.com
   LOG_CHANNEL=stderr
   SESSION_DRIVER=cookie
   CACHE_DRIVER=file
   QUEUE_CONNECTION=database
   DB_CONNECTION=pgsql
   DB_HOST=your-postgres-host
   DB_PORT=5432
   DB_DATABASE=your-db-name
   DB_USERNAME=your-db-user
   DB_PASSWORD=your-db-password
   SANCTUM_STATEFUL_DOMAINS=your-frontend-domain
   ```

3. **Database Setup**
   - Create PostgreSQL database in Render
   - Run migrations: `php artisan migrate --force`
   - Generate app key: `php artisan key:generate --show`

### Frontend (Static Site)

1. **Create Static Site**
   - Connect GitHub repository
   - Root Directory: `frontend`
   - Build Command: `npm ci && npm run build`
   - Publish Directory: `dist`

2. **Environment Variables**
   ```
   VITE_API_URL=https://your-backend.onrender.com
   ```

3. **Proxy Configuration**
   - Add redirect rule: `/api/*` → `https://your-backend.onrender.com/api/:splat` (Status: 200)

### Background Worker (Optional)

1. **Create Background Worker**
   - Root Directory: `backend`
   - Runtime: Docker
   - Start Command: `php artisan queue:work --tries=1 --max-time=3600`

## Trading Strategies

### Hybrid Bot Strategy
The hybrid bot combines 4 technical indicators:

1. **EMA Crossover** (9/20 periods)
2. **RSI** (14 period, 30/70 levels)
3. **Fractal Breakout** (5 period window)
4. **Parabolic SAR** (0.02 step, 0.2 max)

**Signal Logic:**
- Requires 2+ indicators to agree for BUY/SELL
- Uses momentum tiebreaker for equal votes
- Opens up to 4 concurrent positions
- 20% take profit, 40% stop loss

## API Endpoints

### Authentication
- `POST /api/login` - User login
- `POST /api/logout` - User logout
- `GET /api/user` - Get current user

### Trading
- `POST /api/trades/open` - Open new position
- `POST /api/trades/close` - Close position
- `GET /api/trades` - Get trade history
- `GET /api/positions` - Get open positions

### Bot Management
- `GET /api/bots` - Get bot status
- `POST /api/bots/enable` - Enable bot
- `POST /api/bots/disable` - Disable bot

## Configuration

### Bot Parameters
```javascript
{
  "type": "hybrid",
  "interval": "3s",
  "params": {
    "amount": 0.01,
    "threshold": 0.002
  },
  "rules": {
    "takeProfitPct": 20,
    "stopLossPct": 40,
    "openBatch": 4
  }
}
```

### Risk Management
- **Position Sizing**: Configurable per bot
- **Leverage**: 10x default
- **Take Profit**: 20% of notional
- **Stop Loss**: 40% of notional
- **Max Positions**: 4 concurrent per bot

## Development

### Adding New Strategies
1. Add strategy function to `frontend/src/utils/strategies.js`
2. Add case to `runStrategy()` function
3. Update worker fallback in `frontend/src/services/strategyWorker.js`

### Adding New Assets
1. Update asset list in `frontend/src/App.jsx`
2. Add price fetching logic in `fetchPrices()`
3. Update default prices in `currentPrices` state

## Troubleshooting

### Bot Not Trading
1. Check console for errors
2. Verify bot is activated
3. Use "Test Bot Now" debug button
4. Check worker logs in console

### Panel Not Visible
1. Look for red "Panel Hidden" button
2. Click the handle (») on the left side
3. Check console for panel state logs

### API Connection Issues
1. Verify `VITE_API_URL` environment variable
2. Check CORS configuration
3. Ensure backend is running and accessible

## License

This project is for educational and demonstration purposes.

## Support

For issues and questions, please check the console logs and ensure all environment variables are properly configured.
