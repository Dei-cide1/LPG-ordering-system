System.txt` is tracked by Git and contains plaintext passwords for admin, staff, and customer accounts. `database/aj_trading.sql` seeds active accounts with matching email addresses. Anyone with repository access can read those passwords; whether the deployed site still accepts them has not been verified.
>
> **Expected:** Repository files and deployment seeds do not expose usable account credentials.
>
> **Acceptance criteria:**
> - Remove plaintext passwords from tracked documentation without copying them into the issue or a replacement file.
> - Reset the affected accounts in every environment where these credentials were used, and invalidate existing sessions.
> - Keep sample accounts limited to development data with credentials that cannot access a deployed environment.
> - Review Git history exposure; deleting `System.txt` in a new commit alone will not remove earlier copies.
> - Confirm the affected credentials no longer authenticate.

Evidence: [System.txt](C:/Users/AMD/Desktop/web/LPG-ordering-system/System.txt:14) and [database/aj_trading.sql](C:/Users/AMD/Desktop/web/LPG-ordering-system/database/aj_trading.sql:268).