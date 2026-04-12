# Deployment Checklist

1. Copy [backend/.env.example](/C:/xampp/htdocs/LPG-ordering-system/backend/.env.example) to `backend/.env` and set:
   - `APP_ENV=production`
   - `APP_DEBUG=false`
   - database credentials
   - a strong `JWT_SECRET`
   - production `CORS_ALLOWED_ORIGINS`
2. Set the frontend API base URL in [frontend/assets/js/config.js](/C:/xampp/htdocs/LPG-ordering-system/frontend/assets/js/config.js) by assigning `window.API_CONFIG.baseUrl` for the deployed host if auto-detection is not correct.
3. Ensure these directories are writable by the web server user:
   - `backend/uploads/products`
   - `backend/logs`
4. Keep Apache `.htaccess` enabled for [backend/uploads/products/.htaccess](/C:/xampp/htdocs/LPG-ordering-system/backend/uploads/products/.htaccess) so uploaded files cannot execute as scripts.
5. Confirm production PHP is not displaying errors in responses and that `backend/logs/php-error.log` is being written.
6. Verify the deployed API root responds at `/backend/api/` and the frontend pages can authenticate and load data.
