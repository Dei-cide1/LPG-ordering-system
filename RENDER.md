# Render Deployment Notes

## Frontend

- Service type: `Static Site`
- Build command: `node scripts/build-render-frontend.mjs`
- Publish directory: `dist/frontend`
- Required env var: `RENDER_API_BASE_URL=https://your-backend.onrender.com/api`

The frontend is now root-served. Pages live at `/pages/...`, assets live at `/assets/...`, and `/` redirects to `/pages/auth/login.html`.

## Backend

- Service type: `Web Service`
- Environment: `Docker`
- Dockerfile: repo root `Dockerfile`
- Port: `80`

Required backend env vars are listed in [backend/.env.example](/C:/xampp/htdocs/LPG-ordering-system/backend/.env.example).

## Database

Use external MySQL for Render deployment. The backend is MySQL-only and will not run against Render Postgres without a rewrite.

## OTP Email

Set:

- `MAIL_DRIVER=resend`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `RESEND_FROM_NAME`

This uses the Resend HTTP API instead of direct SMTP, which is a better fit for Render.

## Product Images

Product image uploads are Cloudinary-only.

Set these in both Render and localhost runs:

- `MEDIA_STORAGE_DRIVER=cloudinary`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_FOLDER`

Behavior:

- upload image -> Cloudinary API
- store returned URL in `products.image`
- frontend uses that URL directly

`products.image` should be treated as a URL field. Use either a hosted URL or a root-relative static asset path such as `/assets/images/example.png`.
