# Database setup and account rotation

Import `aj_trading.sql` into a fresh MySQL database. It creates the schema and loads the catalog, service areas, and settings. It creates no user accounts. Docker imports it automatically when initializing a new database volume.

For local UI testing with sample order history, optionally import `demo-data.sql` immediately after the base import and before creating real accounts. The fixture accounts use example addresses and are inactive. For sign-in testing, create a fresh admin, then use the app to create dedicated test staff and customer accounts.

## Create the first admin

Generate a unique password in a password manager. Send it as a single line over stdin from your secret manager or a masked prompt. Use an email address controlled by the admin.

| Environment | Command receiving the password on stdin |
| --- | --- |
| PHP host | `php backend/bin/manage-account.php create-admin admin@example.test` |
| Docker Compose | `docker compose exec -T app php /var/www/html/bin/manage-account.php create-admin admin@example.test` |

## Rotate credentials in an existing database

1. Confirm the CLI targets the intended environment. Identify any accounts that used the previously documented passwords, then run the command above with `rotate-password` in place of `create-admin`, using a unique new password for each affected account. The command revokes existing sessions and clears pending password reset and email change codes.
2. Rotate any live credentials or keys that were present in the tracked `backend/.env` with their providers. Update the deployed environment before retiring credentials where a transition is needed. Include the JWT signing secret if it was used.
3. Verify that account owners can sign in with their new credentials and old sessions are rejected. The SQL import is for fresh installations. Use the rotation command for an existing database.
4. Review whether any sensitive content still needs to be purged from Git history after rotation. Coordinate any rewrite with collaborators using [GitHub's removal guide](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).
