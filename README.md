# Expense Tracker

A free, private, offline expense tracker. No account, no server, no ads. Your data is stored only on your own device (IndexedDB).

## Features
- Add, **edit** and delete expenses; quick-add presets
- Monthly budgets with progress bar, category breakdown and month-to-month comparison
- English and አማርኛ (Amharic); light and dark mode (follows your device)
- Works fully offline and can be installed to the home screen (PWA)
- Backup/restore with JSON; CSV import/export (opens correctly in Excel, including Amharic text)
- **Ethiopian calendar** (Settings → Calendar): dates, months and budgets shown in Meskerem–Pagume; data is still stored as standard dates, so CSV/JSON stay compatible
- **Encrypted sync between devices** (optional): AES-256-GCM file protected by your passphrase; edits and deletions merge correctly
- Optional PIN lock (hides the screen only; it does not encrypt data)
- Backup reminder every 30 days, because data lives only on your device

## How encrypted sync works
No server and no account are involved.
1. On device A, enter a passphrase (8+ characters) and tap **Share/Download sync file**.
2. Send the file to device B (WhatsApp, Telegram, email, Drive...). It is unreadable without the passphrase.
3. On device B, enter the same passphrase and tap **Merge from sync file**.
4. To bring both fully up to date, create a file on B and merge it on A.

The newest edit of each expense wins, and a deletion wins unless the expense was edited afterwards. Budgets merge by newest change; categories and presets are combined (deleted categories do not propagate). The passphrase is never stored and cannot be recovered. Encryption needs https (or localhost).

## Use it for free
Host these files on any free static host, then open the link on your phone and choose **Install / Add to Home Screen**:
- **GitHub Pages**: repo → Settings → Pages → deploy from `main` branch, root folder
- **Cloudflare Pages** or **Netlify** (drag-and-drop the folder)

Or just open `expense.html` in a browser (offline install needs https hosting).

## Files
`expense.html` app · `service_worker.js` offline cache · `manifest.json` + `icon-*.png` install info · `index.html` redirect

## Account & automatic sync
Works offline first. Sign in (Account card) to sync with your Laravel API: set the address in the card or `DEFAULT_API_URL` in `js/api.js`.
Backend: `POST /api/sync` (see the backend repo's CHANGES.md). Run `php artisan migrate` there first.
