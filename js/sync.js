// Account + automatic sync (offline-first).
// The app always reads and writes its own IndexedDB, so it works with no internet.
// When you are signed in, this file copies changes to the Laravel server and brings the server's
// changes back, in the background. Uses globals from expense.html (db, t, mergePayload,
// refreshAllViews, appSettings, currentLanguage, cyrb53, localISO) and from api.js / auth.js.

const ACCT_KEY = "expenseAccount";   // { email, name }; the login token itself is kept by api.js
let cloudBusy = false, cloudQueued = false, cloudDirtyTimer = null, cloudFingerprint = null;

function getAccount() {
    try { return JSON.parse(localStorage.getItem(ACCT_KEY) || "null"); } catch (e) { return null; }
}
function isSignedIn() { return !!(getToken() && getAccount()); }
function syncStateKey(email) { return "expenseSyncState:" + String(email).toLowerCase(); }
function loadSyncState(email) {
    try { return JSON.parse(localStorage.getItem(syncStateKey(email)) || "null"); } catch (e) { return null; }
}
function saveSyncState(email, state) {
    try { localStorage.setItem(syncStateKey(email), JSON.stringify(state)); } catch (e) {}
}
function setAcctStatus(msg) {
    const el = document.getElementById("acctStatus");
    if (el) el.textContent = msg;
}

function renderAccountCard() {
    const out = document.getElementById("acctSignedOut");
    if (!out) return;
    const signedIn = isSignedIn();
    out.style.display = signedIn ? "none" : "";
    document.getElementById("acctSignedIn").style.display = signedIn ? "" : "none";
    if (signedIn) {
        const a = getAccount();
        document.getElementById("acctWho").textContent = t("acctSignedInAs", { email: a.email });
    }
    const server = document.getElementById("acctServer");
    if (server && document.activeElement !== server) server.value = localStorage.getItem("apiUrl") || "";
}

// Save the server address; refuse plain http for anything but a local test server
function saveServerAddress() {
    const input = document.getElementById("acctServer");
    const value = (input.value || "").trim().replace(/\/+$/, "");
    if (/^http:\/\//i.test(value) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(value)) {
        alert(t("acctHttps"));
        return false;
    }
    if (value) localStorage.setItem("apiUrl", value); else localStorage.removeItem("apiUrl");
    return true;
}

// ---------------------------------------------------------------- sign in / out

async function acctSignIn() {
    const email = document.getElementById("acctEmail").value.trim();
    const password = document.getElementById("acctPassword").value;
    if (!email || !password) { setAcctStatus(t("acctNeedFields")); return; }
    if (!saveServerAddress()) return;
    setAcctStatus(t("syncWorking"));
    try {
        const result = await loginUser(email, password);
        acctFinishSignIn(result.user);
    } catch (err) {
        setAcctStatus(err.message);
    }
}

async function acctRegister() {
    const name = document.getElementById("acctName").value.trim();
    const email = document.getElementById("acctEmail").value.trim();
    const password = document.getElementById("acctPassword").value;
    if (!email || !password) { setAcctStatus(t("acctNeedFields")); return; }
    if (!name) { setAcctStatus(t("acctNeedName")); return; }
    if (!saveServerAddress()) return;
    setAcctStatus(t("syncWorking"));
    try {
        const payload = {
            name, email, password,
            locale: currentLanguage,
            calendar_type: appSettings.calendar,
            default_budget: appSettings.defaultBudget || 0
        };
        const currency = (appSettings.currency || "").trim();
        if (currency) payload.currency = currency;
        const result = await registerUser(payload);
        acctFinishSignIn(result.user);
    } catch (err) {
        setAcctStatus(err.message);
    }
}

function acctFinishSignIn(user) {
    localStorage.setItem(ACCT_KEY, JSON.stringify({ email: user.email, name: user.name }));
    document.getElementById("acctPassword").value = "";
    renderAccountCard();
    cloudSyncNow(true);
}

function acctSignOutLocal() {
    clearToken();
    localStorage.removeItem(ACCT_KEY);
    renderAccountCard();
}

async function acctSignOut() {
    try { await apiRequest("/logout", "POST"); } catch (e) { /* offline or expired: sign out here anyway */ }
    acctSignOutLocal();
    setAcctStatus("");
}

// ---------------------------------------------------------------- what changed on this device

function readAll(storeName) {
    return new Promise((resolve, reject) => {
        const req = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function collectChanges(lastPush) {
    const [expenses, tombstones, budgets, categories, templates] = await Promise.all(
        ["expenses", "tombstones", "budgets", "categories", "templates"].map(readAll)
    );
    const n = v => Number.isFinite(+v) ? +v : 0;
    return {
        // Expenses and deletions: only what changed since the last successful sync (everything the first time)
        expenses: expenses.filter(e => e.uid && n(e.updatedAt) >= lastPush)
            .map(e => ({ uid: e.uid, date: e.date, category: e.category, amount: +e.amount, notes: e.notes || "", updatedAt: n(e.updatedAt) })),
        deleted: tombstones.filter(x => n(x.deletedAt) >= lastPush)
            .map(x => ({ uid: x.uid, deletedAt: n(x.deletedAt) })),
        // Small lists: always sent in full (the server only keeps what is newer)
        budgets: budgets.map(b => ({ ym: b.ym, amount: +b.amount, updatedAt: n(b.updatedAt) })),
        categories: categories.map(c => c.name),
        templates: templates.map(x => ({ category: x.category, amount: +x.amount, notes: x.notes || "" }))
    };
}

// A short fingerprint of the local data: when it changes, something was edited on this device
async function localFingerprint() {
    const [e, tb, b, c, tp] = await Promise.all(
        ["expenses", "tombstones", "budgets", "categories", "templates"].map(readAll)
    );
    const text = [
        e.map(x => `${x.uid}:${x.updatedAt}:${x.amount}`).join("|"),
        tb.map(x => `${x.uid}:${x.deletedAt}`).join("|"),
        b.map(x => `${x.ym}:${x.amount}`).join("|"),
        c.map(x => x.name).join("|"),
        tp.map(x => `${x.category}:${x.amount}:${x.notes}`).join("|")
    ].join("#");
    return String(cyrb53(text));
}

// ---------------------------------------------------------------- the sync itself

async function cloudSyncNow(manual = false) {
    if (!isSignedIn()) return;
    if (cloudBusy) { cloudQueued = true; return; }
    if (!navigator.onLine) { if (manual) setAcctStatus(t("acctOffline")); return; }

    const account = getAccount();
    let state = loadSyncState(account.email);
    if (!state) {
        // First sync for this account on this device: make sure the user knows data will be uploaded and combined
        const count = (typeof allExpensesCache !== "undefined") ? allExpensesCache.length : 0;
        if (count > 0 && !confirm(t("acctFirstSync", { count }))) { acctSignOutLocal(); return; }
        state = { cursor: 0, lastPush: -1 };
    }

    cloudBusy = true;
    if (manual) setAcctStatus(t("syncWorking"));
    const startedAt = Date.now();   // edits made while the request is running are picked up next time
    try {
        const changes = await collectChanges(state.lastPush);
        const res = await apiRequest("/sync", "POST", { since: Math.max(0, (state.cursor || 0) - 5), ...changes });

        const stats = await mergePayload({
            expenses: res.expenses || [],
            tombstones: res.deleted || [],
            budgets: res.budgets || [],
            categories: res.categories || [],
            templates: res.templates || []
        });

        saveSyncState(account.email, { cursor: res.cursor, lastPush: startedAt, lastSyncAt: Date.now() });
        try { localStorage.setItem("expenseLastBackup", Date.now()); } catch (e) {}
        const reminder = document.getElementById("backupReminder");
        if (reminder) reminder.style.display = "none";

        refreshAllViews();
        cloudFingerprint = await localFingerprint();
        setAcctStatus(t("acctSynced", { time: new Date().toLocaleTimeString(), added: stats.added, updated: stats.updated, removed: stats.removed }));
    } catch (err) {
        if (err.status === 401) { acctSignOutLocal(); setAcctStatus(t("acctExpired")); }
        else if (err.status === 0) { setAcctStatus(t("acctOffline")); }
        else { setAcctStatus(err.message); }
    } finally {
        cloudBusy = false;
        if (cloudQueued) { cloudQueued = false; setTimeout(() => cloudSyncNow(false), 500); }
    }
}

// ---------------------------------------------------------------- automatic triggers

// After the app redraws, wait a moment, and sync if the local data actually changed
async function cloudCheckDirty() {
    if (!isSignedIn() || cloudBusy || !db) return;
    try {
        const fp = await localFingerprint();
        if (cloudFingerprint === null || fp !== cloudFingerprint) {
            cloudFingerprint = fp;
            cloudSyncNow(false);
        }
    } catch (e) { /* ignore */ }
}

const originalRefreshAllViews = refreshAllViews;
refreshAllViews = function () {
    const result = originalRefreshAllViews.apply(this, arguments);
    renderAccountCard();
    clearTimeout(cloudDirtyTimer);
    cloudDirtyTimer = setTimeout(cloudCheckDirty, 1500);
    return result;
};

window.addEventListener("online", () => cloudSyncNow(false));
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !isSignedIn()) return;
    const state = loadSyncState(getAccount().email);
    if (!state || Date.now() - (state.lastSyncAt || 0) > 60000) cloudSyncNow(false);
});
setInterval(() => { if (document.visibilityState === "visible") cloudSyncNow(false); }, 5 * 60 * 1000);

renderAccountCard();
