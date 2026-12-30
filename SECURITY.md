# Security notes

## What is in place

| Area | Protection |
| --- | --- |
| Forms and AI endpoints | Every field is validated on the server (length, type, allowed values). Unknown fields are dropped. Objects sent where text is expected are rejected. |
| Abuse | Rate limits per visitor: enquiries 8/hour, chat 40/hour, AI helpers 20-30/hour, everything 300 per 15 minutes. A hidden "honeypot" field catches simple bots. |
| AI cost | At most `AI_DAILY_LIMIT` model calls per day (default 300). After that the site uses its built-in answers. Visitor text is always sent as data, never as instructions, and the chat can only draft an enquiry; the visitor must press Send. |
| Uploads | PDF, JPG, PNG, WebP only, judged by file contents. Max 3 files of 5 MB. Saved with random names in a private folder (`server/storage/uploads`), mode 600, never served by the API. |
| Browser access | CORS allows only the addresses in `ALLOWED_ORIGINS`. In production it must be set and must use https. |
| Responses | `helmet` headers, `Cache-Control: no-store`, no framework banner, errors never include stack traces or file paths. |
| Storage | MongoDB queries are sanitised (`sanitizeFilter`). Without MongoDB, enquiries are appended to one file with mode 600. |
| Secrets | Read from environment variables only. `.env` is git-ignored. The API key never reaches the browser. |
| Dependencies | `npm audit` is clean in `server/` and `client/` at the time of writing. |
| Website | React escapes all text. No `dangerouslySetInnerHTML`. Saved layouts opened in the configurator are cleaned and size-limited. `client/public/.htaccess` adds a Content-Security-Policy and other headers. |

## What you still need to do

1. Put real values in Render: `NODE_ENV=production`, `ALLOWED_ORIGINS=https://your-site`, `MONGODB_URI`, and (optional) `ANTHROPIC_API_KEY`.
2. In MongoDB Atlas allow only the connection you need, use a user with access to one database, and turn on backups.
3. Treat uploaded PDFs as untrusted. Open them with a normal, updated PDF viewer; do not run anything from them.
4. Run `npm audit` in both folders every month and update when it reports something.
5. If you add an admin page later, protect it with real authentication and escape enquiry text when showing it.
6. Edit the `connect-src` and `img-src` hosts in `client/public/.htaccess` to match your API address and photo sources.

## Reporting a problem

Email the address on the contact page. Please do not publish details before it is fixed.
