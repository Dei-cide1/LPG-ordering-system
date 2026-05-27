# How To Use

This file explains how to run the system locally using:

- XAMPP
- Docker

The instructions follow the current repo structure and runtime model.

## Current Local Runtime Model

### XAMPP

Use XAMPP when you want:

- direct local development
- real SMTP/Brevo OTP testing
- phpMyAdmin access

### Docker

Use Docker when you want:

- one-command local stack startup
- isolated MySQL
- Mailpit for fake email testing
- reproducible local environment

---







# 1. Run With XAMPP

## 1.1 Requirements

- XAMPP installed
- Apache enabled
- MySQL enabled
- project located at:
  - `C:\xampp\htdocs\LPG-ordering-system`

## 1.2 Important Local Setup Rule

The frontend is now **root-served**.

It expects URLs like:

- `/`
- `/pages/auth/login.html`
- `/assets/...`
- `/api/...`

Because of that, the clean XAMPP setup is a **local Apache virtual host**.

Without that, opening `http://localhost/LPG-ordering-system/frontend/index.html` will break root-relative paths.

---

## 1.3 Configure Apache Virtual Host

Open:

- `C:\xampp\apache\conf\extra\httpd-vhosts.conf`

Add:

```apache
<VirtualHost *:80>
    ServerName localhost
    DocumentRoot "C:/xampp/htdocs/LPG-ordering-system/frontend"

    <Directory "C:/xampp/htdocs/LPG-ordering-system/frontend">
        Options Indexes FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>

    Alias /api "C:/xampp/htdocs/LPG-ordering-system/backend/api"
    <Directory "C:/xampp/htdocs/LPG-ordering-system/backend/api">
        Options Indexes FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

Then restart Apache in XAMPP.

After that, the frontend will work at:

- `http://127.0.0.1/ or http://localhost/` or pwedi din if nakainstall liveserver extension sa vscode and go live pwedi ilagay ung http://127.0.0.1:5500/ sa backend/.env CORS_ALLOWED_ORIGINS= para magkaiba ng Port na ginagamit si frontend and backend
bale isesearch lang localhost mapupunta agad sa landing page since narewrite ung root directory

And the backend API will work at:

- `http://127.0.0.1/ or http://localhost/`

---

## 1.4 Create The Database

Open phpMyAdmin:

- `http://localhost/phpmyadmin`

Then import:

- [aj_trading.sql](C:/xampp/htdocs/LPG-ordering-system/database/aj_trading.sql)

Database name to use:

- `aj_trading`

---

## 1.5 Configure Backend Environment

Create or update:

- [backend/.env](C:/xampp/htdocs/LPG-ordering-system/backend/.env)

Recommended XAMPP example:

```env
APP_ENV=development
APP_DEBUG=true
APP_TIMEZONE=Asia/Manila
APP_PUBLIC_URL=http://ajtrading.local/api

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=aj_trading
DB_USER=root
DB_PASS=

CORS_ALLOWED_ORIGINS=http://ajtrading.local

JWT_SECRET=replace-with-a-long-random-secret
JWT_ISSUER=aj-trading-system
JWT_TTL_SECONDS=86400

MAIL_DRIVER=brevo
BREVO_API_KEY=your-brevo-api-key
BREVO_FROM_EMAIL=your-verified-sender@example.com
BREVO_FROM_NAME=AJ Trading LPG

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-smtp-login
SMTP_PASSWORD=your-smtp-password
SMTP_FROM_EMAIL=your-sender@example.com
SMTP_FROM_NAME=AJ Trading LPG
SMTP_ENCRYPTION=tls

PRODUCT_IMAGE_MAX_BYTES=2097152
MEDIA_STORAGE_DRIVER=cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
CLOUDINARY_FOLDER=lpg-ordering-system/products
```

Notes:

- If using Brevo API, set:
  - `MAIL_DRIVER=brevo`
- If using SMTP instead, set:
  - `MAIL_DRIVER=smtp`
- Product image upload currently requires:
  - `MEDIA_STORAGE_DRIVER=cloudinary`

---

## 1.6 Start XAMPP

In XAMPP Control Panel:

- Start `Apache`
- Start `MySQL`

Then open:

- `http://ajtrading.local/`

---

## 1.7 Verify XAMPP Setup

Check these:

### Frontend

- `http://ajtrading.local/`
- should open landing page or login entry flow

### API

- `http://ajtrading.local/api`
- should return API metadata JSON

### OTP

If using Brevo:

- request OTP from registration or forgot-password
- check your real inbox

### Product Images

- login as admin
- create or edit product
- upload image
- image should become a Cloudinary URL

---

## 1.8 XAMPP Troubleshooting

### Problem: assets or pages return 404

Cause:

- frontend not being served as the document root

Fix:

- use the virtual host setup above

### Problem: `/api` returns 404

Cause:

- missing Apache alias or rewrite issue

Fix:

- make sure `/api` is aliased to:
  - `backend/api`
- make sure Apache `AllowOverride All` is enabled for that directory

### Problem: OTP fails

Check:

- `MAIL_DRIVER`
- Brevo credentials or SMTP credentials
- sender verification

### Problem: image upload fails

Check:

- `MEDIA_STORAGE_DRIVER=cloudinary`
- Cloudinary env values

---


after cofiguring env and xanp...
Frontend URL: http://localhost/
Backend URL: http://localhost/
