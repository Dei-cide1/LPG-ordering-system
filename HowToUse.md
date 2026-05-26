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
    ServerName ajtrading.local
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

Then open:

- `C:\Windows\System32\drivers\etc\hosts`

Add:

```text
127.0.0.1 ajtrading.local
```

Then restart Apache in XAMPP.

After that, the frontend will work at:

- `http://ajtrading.local/`

And the backend API will work at:

- `http://ajtrading.local/api`

---

## 1.4 Create The Database

Open phpMyAdmin:

- `http://localhost/phpmyadmin`

Create the database:

```sql
CREATE DATABASE IF NOT EXISTS aj_trading;
```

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

# 2. Run With Docker

## 2.1 Requirements

- Docker Desktop installed
- Docker Compose available

---

## 2.2 Create Docker Env File

Create:

- `.env.docker`

You can copy from:

- [.env.docker.example](C:/xampp/htdocs/LPG-ordering-system/.env.docker.example)

Example:

```env
APP_ENV=development
APP_DEBUG=true
APP_PUBLIC_URL=http://localhost:8080
APP_PORT=8080

CORS_ALLOWED_ORIGINS=http://localhost:8080,http://127.0.0.1:8080

DB_HOST=mysql
DB_PORT=3306
DB_NAME=aj_trading
DB_USER=lpg_user
DB_PASS=lpg_password

JWT_SECRET=replace-with-a-long-random-secret
JWT_ISSUER=aj-trading-system
JWT_TTL_SECONDS=86400

MEDIA_STORAGE_DRIVER=cloudinary
PRODUCT_IMAGE_MAX_BYTES=2097152
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
CLOUDINARY_FOLDER=lpg-ordering-system/products

MAIL_DRIVER=smtp
SMTP_HOST=mailpit
SMTP_PORT=1025
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=no-reply@example.test
SMTP_FROM_NAME=AJ Trading LPG
SMTP_ENCRYPTION=none

BREVO_API_KEY=
BREVO_FROM_EMAIL=
BREVO_FROM_NAME=AJ Trading LPG

MYSQL_DATABASE=aj_trading
MYSQL_USER=lpg_user
MYSQL_PASSWORD=lpg_password
MYSQL_ROOT_PASSWORD=root_password
MYSQL_PORT=3307

MAILPIT_PORT=8025
```

Notes:

- Docker frontend/backend are served from the same container on:
  - `http://localhost:8080`
- Docker MySQL is exposed on:
  - `localhost:3307`
- Mailpit UI is exposed on:
  - `http://localhost:8025`

---

## 2.3 Start Docker Stack

From the project root:

```powershell
docker compose --env-file .env.docker up --build
```

This starts:

- `app`
- `mysql`
- `mailpit`

The database is initialized automatically from:

- [aj_trading.sql](C:/xampp/htdocs/LPG-ordering-system/database/aj_trading.sql)

---

## 2.4 Open The App

Open:

- `http://localhost:8080`

This should serve the frontend root.

API base should resolve automatically to:

- `http://localhost:8080/api`

---

## 2.5 Verify Docker Setup

### Frontend

- `http://localhost:8080`

### API

- `http://localhost:8080/api`

### Mailpit

- `http://localhost:8025`

If `MAIL_DRIVER=smtp` and `SMTP_HOST=mailpit`, OTP emails go to Mailpit instead of real inboxes.

### Database

If you want to inspect the Docker MySQL database using a client:

- host: `127.0.0.1`
- port: `3307`
- database: `aj_trading`
- user: value of `MYSQL_USER`
- password: value of `MYSQL_PASSWORD`

---

## 2.6 Use Real OTP In Docker

If you want Docker to send real email instead of Mailpit:

### Option A: Brevo API

Set:

```env
MAIL_DRIVER=brevo
BREVO_API_KEY=your-brevo-api-key
BREVO_FROM_EMAIL=your-verified-sender@example.com
BREVO_FROM_NAME=AJ Trading LPG
```

### Option B: SMTP

Set:

```env
MAIL_DRIVER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-smtp-login
SMTP_PASSWORD=your-smtp-password
SMTP_FROM_EMAIL=your-sender@example.com
SMTP_FROM_NAME=AJ Trading LPG
SMTP_ENCRYPTION=tls
```

Then restart:

```powershell
docker compose --env-file .env.docker up --build
```

---

## 2.7 Docker Troubleshooting

### Problem: app runs but image upload fails

Check:

- `MEDIA_STORAGE_DRIVER=cloudinary`
- Cloudinary env values are present in `.env.docker`

### Problem: OTP not arriving

If using Mailpit:

- open `http://localhost:8025`

If using Brevo or SMTP:

- verify credentials
- verify sender configuration

### Problem: DB not updated after schema changes

Cause:

- Docker MySQL volume persists old data

Fix:

```powershell
docker compose down -v
docker compose --env-file .env.docker up --build
```

Warning:

- `down -v` deletes Docker MySQL volume data

---

# 3. Which Local Mode Should You Use?

## Use XAMPP when:

- you want real local SMTP/Brevo testing quickly
- you want phpMyAdmin
- you want simpler manual local control

## Use Docker when:

- you want a full isolated stack
- you want Mailpit for fake OTP testing
- you want reproducible local startup

---

# 4. Recommended Development Workflow

### For daily frontend/backend development

- Use XAMPP if you are already editing inside `htdocs`

### For safe OTP testing without real email

- Use Docker + Mailpit

### For real OTP and real image upload validation

- Use XAMPP + Brevo/SMTP + Cloudinary

---

# 5. Quick Start Summary

## XAMPP

1. Configure local virtual host
2. Import `database/aj_trading.sql`
3. Create `backend/.env`
4. Start Apache and MySQL
5. Open `http://ajtrading.local/`

## Docker

1. Copy `.env.docker.example` to `.env.docker`
2. Fill env values
3. Run:

```powershell
docker compose --env-file .env.docker up --build
```

4. Open:
   - `http://localhost:8080`
   - `http://localhost:8025` for Mailpit
