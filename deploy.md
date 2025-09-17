# Deployment Guide for Render

## Quick Deploy Steps

### 1. Push to GitHub
```bash
git add .
git commit -m "Initial commit for Render deployment"
git push origin main
```

### 2. Create Render Services

#### Backend (Web Service)
1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click "New" → "Web Service"
3. Connect your GitHub repository
4. Configure:
   - **Name**: `selina-backend`
   - **Root Directory**: `backend`
   - **Runtime**: `Docker`
   - **Instance Type**: `Starter` (free tier)

#### Database (PostgreSQL)
1. Click "New" → "PostgreSQL"
2. Configure:
   - **Name**: `selina-db`
   - **Plan**: `Starter` (free tier)
   - **Region**: `Oregon` (or nearest to you)

#### Frontend (Static Site)
1. Click "New" → "Static Site"
2. Connect your GitHub repository
3. Configure:
   - **Name**: `selina-frontend`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm ci && npm run build`
   - **Publish Directory**: `dist`

### 3. Environment Variables

#### Backend Environment Variables
Add these in Render → Your Backend Service → Environment:

```
APP_ENV=production
APP_DEBUG=false
APP_URL=https://selina-backend.onrender.com
LOG_CHANNEL=stderr
SESSION_DRIVER=cookie
CACHE_DRIVER=file
QUEUE_CONNECTION=database

# Database (get from your PostgreSQL service)
DB_CONNECTION=pgsql
DB_HOST=<your-postgres-host>
DB_PORT=5432
DB_DATABASE=<your-db-name>
DB_USERNAME=<your-db-user>
DB_PASSWORD=<your-db-password>

# CORS (update after frontend is deployed)
SANCTUM_STATEFUL_DOMAINS=selina-frontend.onrender.com
CORS_ALLOWED_ORIGINS=https://selina-frontend.onrender.com
```

#### Frontend Environment Variables
Add these in Render → Your Frontend Service → Environment:

```
VITE_API_URL=https://selina-backend.onrender.com
```

### 4. Database Setup

After backend is deployed, run these commands in Render → Your Backend Service → Shell:

```bash
# Generate application key
php artisan key:generate --show
# Copy the key and add it as APP_KEY in environment variables

# Run migrations
php artisan migrate --force

# Create storage link
php artisan storage:link
```

### 5. Frontend Proxy Setup

In Render → Your Frontend Service → Redirects/Rewrites:

Add this rule:
- **Source**: `/api/*`
- **Destination**: `https://selina-backend.onrender.com/api/:splat`
- **Status**: `200`

### 6. Background Worker (Optional)

For bot processing, create a Background Worker:

1. Click "New" → "Background Worker"
2. Configure:
   - **Name**: `selina-worker`
   - **Root Directory**: `backend`
   - **Runtime**: `Docker`
   - **Start Command**: `php artisan queue:work --tries=1 --max-time=3600`
   - **Environment Variables**: Same as backend

### 7. Test Deployment

1. **Frontend**: Visit `https://selina-frontend.onrender.com`
2. **Backend API**: Visit `https://selina-backend.onrender.com/api/health`
3. **Bot Trading**: 
   - Login with any email
   - Go to Bots tab
   - Activate Hybrid Bot
   - Watch for trades in Positions/History

### 8. Troubleshooting

#### Common Issues:

1. **CORS Errors**
   - Update `CORS_ALLOWED_ORIGINS` with your frontend URL
   - Redeploy backend after changes

2. **Database Connection**
   - Verify all DB environment variables are correct
   - Check if PostgreSQL service is running

3. **Bot Not Working**
   - Check browser console for errors
   - Verify worker service is running
   - Use "Test Bot Now" debug button

4. **Build Failures**
   - Check build logs in Render dashboard
   - Ensure all dependencies are in package.json/composer.json

#### Debug Commands:

```bash
# Check backend logs
# Go to Render → Your Backend Service → Logs

# Check database connection
php artisan tinker
# Then run: DB::connection()->getPdo();

# Test API endpoints
curl https://selina-backend.onrender.com/api/health
```

### 9. Custom Domain (Optional)

1. In Render → Your Frontend Service → Settings → Custom Domains
2. Add your domain
3. Update DNS records as instructed
4. Update CORS settings with new domain

### 10. Monitoring

- **Uptime**: Render provides basic uptime monitoring
- **Logs**: Available in each service's logs tab
- **Metrics**: Basic metrics in Render dashboard

## Cost Optimization

- **Free Tier**: Includes 750 hours/month for web services
- **Database**: PostgreSQL starter plan is free
- **Static Site**: Free with custom domain support
- **Worker**: Optional, uses same free tier hours

## Security Notes

- All environment variables are encrypted in Render
- HTTPS is enabled by default
- CORS is properly configured
- Database credentials are auto-generated and secure

## Next Steps

After successful deployment:

1. Set up monitoring and alerts
2. Configure custom domain
3. Set up CI/CD for automatic deployments
4. Add error tracking (Sentry, etc.)
5. Implement proper logging and analytics
