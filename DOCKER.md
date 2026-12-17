# Run with Docker

The Docker stack serves the frontend and API from one address. It includes MySQL and Mailpit for local email testing.

1. Copy `.env.docker.example` to `.env` in the project root.
2. Replace `JWT_SECRET`, `DB_PASS`, `MYSQL_PASSWORD`, and `MYSQL_ROOT_PASSWORD` with strong values. `DB_PASS` and `MYSQL_PASSWORD` must match. Add Cloudinary credentials if product image uploads are needed.
3. Run `docker compose up -d --build`.
4. Open `http://localhost:8080`. The API is at `http://localhost:8080/api/`, and test emails appear at `http://localhost:8025`.

On a fresh database, create the first admin with the [account setup instructions](database/README.md). The default import does not create login accounts.

Set `APP_PORT` in `.env` if port 8080 is occupied. The database is published on `MYSQL_PORT` for local administration. Docker initializes it from `database/aj_trading.sql` on the first start; later starts use the persistent `mysql-data` volume. To view logs, run `docker compose logs -f frontend app mysql`.

For a public server, set `APP_ENV=production`, `APP_DEBUG=false`, and `APP_PUBLIC_URL` to its HTTPS address. Set SMTP or Brevo credentials for real email delivery and Cloudinary credentials for product uploads. Place a TLS reverse proxy in front of the frontend container and restrict the published MySQL and Mailpit ports.
