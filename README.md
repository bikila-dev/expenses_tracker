# Expense Tracker

A free, private, offline expense tracker. No account, no server, no ads. Your data is stored only on your own device (IndexedDB).

## Features
- Add, **edit** and delete expenses; quick-add presets
- Monthly budgets with progress bar, category breakdown and month-to-month comparison
- English and አማርኛ (Amharic); light and dark mode (follows your device)
- Works fully offline and can be installed to the home screen (PWA)
- Backup/restore with JSON; CSV import/export (opens correctly in Excel, including Amharic text)
- Optional PIN lock (hides the screen only; it does not encrypt data)
- Backup reminder every 30 days, because data lives only on your device

## Use it for free
Host these files on any free static host, then open the link on your phone and choose **Install / Add to Home Screen**:
- **GitHub Pages**: repo → Settings → Pages → deploy from `main` branch, root folder
- **Cloudflare Pages** or **Netlify** (drag-and-drop the folder)

Or just open `expense.html` in a browser (offline install needs https hosting).

## Files
`expense.html` app · `service_worker.js` offline cache · `manifest.json` + `icon-*.png` install info · `index.html` redirect
