/* حساباتي الشخصية — تطبيق ويب مجاني (GitHub Pages + Firebase) */
const firebaseConfig = {
    apiKey: "AIzaSyD9oKg1wvRYYFMcoxKSfqM7PYanWu52-LI",
    authDomain: "hisabati-6ed13.firebaseapp.com",
    projectId: "hisabati-6ed13",
    storageBucket: "hisabati-6ed13.firebasestorage.app",
    messagingSenderId: "963070409964",
    appId: "1:963070409964:web:ce4dba7019952d5bdfb9c9"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const CUR = 'ج.م';

const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

/* ---------- أدوات ---------- */
function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function normDigits(input) {
    return String(input || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}
function parseAmount(text) {
    const clean = normDigits(text).replace(/[^\d.]/g, '');
    if (!clean) return 0;
    const value = Number(clean);
    if (!isFinite(value) || value <= 0) return 0;
    return Math.round(value * 100);
}
function fmtNum(piasters) {
    const neg = piasters < 0;
    const abs = Math.abs(Math.round(piasters));
    const whole = Math.floor(abs / 100);
    const frac = abs % 100;
    let s = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (frac > 0) s += '.' + (frac < 10 ? '0' + frac : frac);
    return (neg ? '-' : '') + s;
}
function fmt(piasters) { return fmtNum(piasters) + ' ' + CUR; }
function todayISO() {
    const n = new Date();
    return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
}
function isoParts(iso) {
    const p = String(iso).split('-');
    return { y: Number(p[0]), m: Number(p[1]), d: Number(p[2]) };
}
function monthKey(y, m) { return y + '-' + String(m).padStart(2, '0'); }
function parseMonth(k) { const p = k.split('-'); return { y: Number(p[0]), m: Number(p[1]) }; }
function curMonth() { const p = isoParts(todayISO()); return monthKey(p.y, p.m); }
function addMonths(k, delta) {
    const p = parseMonth(k);
    const t = p.y * 12 + (p.m - 1) + delta;
    return monthKey(Math.floor(t / 12), (t % 12) + 1);
}
function monthLabel(k) { const p = parseMonth(k); return MONTHS[p.m - 1] + ' ' + p.y; }
function shortMonth(k) { return MONTHS[parseMonth(k).m - 1]; }
function dayLabel(k, d) {
    const p = parseMonth(k);
    const date = new Date(p.y, p.m - 1, d);
    return DAYS[date.getDay()] + ' ' + d + ' ' + MONTHS[p.m - 1];
}
function isoFor(k, d) { const p = parseMonth(k); return p.y + '-' + String(p.m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
function dueLabel(iso) { if (!iso) return 'بدون موعد'; const p = isoParts(iso); return p.d + ' ' + MONTHS[p.m - 1] + ' ' + p.y; }
function daysUntil(iso) {
    if (!iso) return null;
    const p = isoParts(iso);
    const target = new Date(p.y, p.m - 1, p.d).getTime();
    const n = new Date();
    const today = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    return Math.round((target - today) / 86400000);
}
function uid(list) { let max = 0; for (const item of list) if (item.id > max) max = item.id; return max + 1; }

/* ---------- بيانات افتراضية ---------- */
function seed() {
    return {
        v: 1,
        accounts: [
            { id: 1, name: 'نقدية', kind: 'cash', open: 0 },
            { id: 2, name: 'حساب بنكي', kind: 'bank', open: 0 },
            { id: 3, name: 'محفظة إلكترونية', kind: 'wallet', open: 0 }
        ],
        cats: [
            { id: 1, name: 'طعام وشرب', kind: 'e' },
            { id: 2, name: 'مواصلات', kind: 'e' },
            { id: 3, name: 'فواتير (كهرباء ومياه وغاز)', kind: 'e' },
            { id: 4, name: 'إيجار', kind: 'e' },
            { id: 5, name: 'صحة', kind: 'e' },
            { id: 6, name: 'تعليم', kind: 'e' },
            { id: 7, name: 'تسوق', kind: 'e' },
            { id: 8, name: 'صيانة وإصلاح', kind: 'e' },
            { id: 9, name: 'سداد ديون', kind: 'e' },
            { id: 10, name: 'مصروف آخر', kind: 'e' },
            { id: 11, name: 'راتب', kind: 'i' },
            { id: 12, name: 'أرباح وأعمال حرة', kind: 'i' },
            { id: 13, name: 'دخل آخر', kind: 'i' }
        ],
        budgets: {},
        debts: [],
        txs: {}
    };
}
function rowId(r) { return Array.isArray(r) ? Number(r[0]) : Number(r.i); }
function decodeRow(row, m) {
    if (Array.isArray(row)) {
        const [id, d, k, amt, ac, x, n] = row;
        return { id: Number(id), d: Number(d), k: k, amt: Number(amt), ac: Number(ac), cat: k === 't' ? null : Number(x), to: k === 't' ? Number(x) : null, n: n || '', m: m };
    }
    return { id: Number(row.i), d: Number(row.d), k: row.k, amt: Number(row.a), ac: Number(row.ac), cat: row.k === 't' ? null : Number(row.x), to: row.k === 't' ? Number(row.x) : null, n: row.n || '', m: m };
}
function encodeTx(t) { return { i: t.id, d: t.d, k: t.k, a: t.amt, ac: t.ac, x: t.k === 't' ? t.to : t.cat, n: t.n || '' }; }
function monthTxs(m) { return (state.txs[m] || []).map((r) => decodeRow(r, m)).sort((a, b) => b.d - a.d || b.id - a.id); }
function allTxs() {
    const out = [];
    const keys = Object.keys(state.txs).sort().reverse();
    for (const k of keys) for (const t of monthTxs(k)) out.push(t);
    return out;
}
function catName(id) { const c = state.cats.find((x) => x.id === id); return c ? c.name : 'بدون تصنيف'; }
function acctName(id) { const a = state.accounts.find((x) => x.id === id); return a ? a.name : 'بدون حساب'; }
function kindLabel(k) { return k === 'e' ? 'مصروف' : k === 'i' ? 'دخل' : 'تحويل'; }
function accountBalance(acc, txs) {
    let bal = acc.open || 0;
    for (const t of txs) {
        if (t.k === 'i' && t.ac === acc.id) bal += t.amt;
        else if (t.k === 'e' && t.ac === acc.id) bal -= t.amt;
        else if (t.k === 't') {
            if (t.ac === acc.id) bal -= t.amt;
            if (t.to === acc.id) bal += t.amt;
        }
    }
    return bal;
}
function totalBalance() { let s = 0; for (const a of state.accounts) s += accountBalance(a, allTxs()); return s; }
function totals(txs) {
    let inc = 0, exp = 0;
    for (const t of txs) { if (t.k === 'i') inc += t.amt; else if (t.k === 'e') exp += t.amt; }
    return { inc: inc, exp: exp, net: inc - exp };
}
function catTotals(txs, kind) {
    const map = {};
    for (const t of txs) { if (t.k !== kind || !t.cat) continue; map[t.cat] = (map[t.cat] || 0) + t.amt; }
    return Object.keys(map).map((k) => ({ cat: Number(k), amt: map[k] })).sort((a, b) => b.amt - a.amt);
}
function debtTotals() {
    let forMe = 0, onMe = 0;
    for (const d of state.debts) {
        const rest = Math.max(0, d.total - d.paid);
        if (d.dir === 'for') forMe += rest; else onMe += rest;
    }
    return { forMe: forMe, onMe: onMe };
}

/* ---------- حالة التطبيق ---------- */
let user = null;
let state = null;
let view = 'home';
let draft = null;
let monthSel = curMonth();
let filter = 'all';
let debtTab = 'on';
let unsubDoc = null;
let saveTimer = null;
let authMode = 'in';
let authError = '';
let authBusy = false;
let message = '';
let heardText = '';
let amountText = '';
let confirmingDelete = null;
let recog = null;
let localWriteAt = 0;

function docRef() { return db.collection('users').doc(user.uid).collection('app').doc('main'); }

function loadData() {
    if (unsubDoc) { unsubDoc(); unsubDoc = null; }
    unsubDoc = docRef().onSnapshot(function (snap) {
        if (snap.metadata && snap.metadata.hasPendingWrites) return;
        if (Date.now() - localWriteAt < 2500) return;
        if (snap.exists) {
            const d = snap.data() || {};
            state = Object.assign(seed(), d.data || {});
            if (!state.accounts || !state.accounts.length) state.accounts = seed().accounts;
            if (!state.cats || !state.cats.length) state.cats = seed().cats;
            if (!state.txs) state.txs = {};
            if (!state.debts) state.debts = [];
            if (!state.budgets) state.budgets = {};
        } else {
            state = seed();
            saveNow();
        }
        render();
    }, function (err) {
        message = 'تعذر تحميل البيانات: ' + err.message;
        render();
    });
}

function saveNow() {
    if (!user || !state) return;
    localWriteAt = Date.now();
    docRef().set({ data: state, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(function (e) {
        message = 'تعذر الحفظ: ' + e.message;
        render();
    });
}
function save() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; saveNow(); }, 500);
    render();
}

/* ---------- شاشة الدخول ---------- */
function authHTML() {
    return '<div class="auth">' +
        '<h1>حساباتي الشخصية</h1>' +
        '<div class="sub">سجّل دخولك لتفتح بياناتك من أي جهاز.</div>' +
        '<label class="field"><span>البريد الإلكتروني</span><input id="email" type="email" autocomplete="username" dir="ltr"></label>' +
        '<label class="field"><span>كلمة المرور (٦ أحرف على الأقل)</span><input id="pass" type="password" autocomplete="current-password" dir="ltr"></label>' +
        (authError ? '<div class="err">' + esc(authError) + '</div>' : '') +
        '<div class="actions">' +
        '<button class="btn primary" id="go" onclick="submitAuth()">' + (authMode === 'in' ? 'دخول' : 'إنشاء حساب') + '</button>' +
        '<button class="btn ghost" onclick="switchAuth()">' + (authMode === 'in' ? 'ليس لدي حساب — إنشاء حساب جديد' : 'لدي حساب — دخول') + '</button>' +
        '</div>' +
        '<div class="note">بياناتك محفوظة في حسابك وحده، ولا يراها أحد غيرك. البرنامج مجاني.</div>' +
        '</div>';
}
function switchAuth() { authMode = authMode === 'in' ? 'up' : 'in'; authError = ''; render(); }
function submitAuth() {
    const email = (document.getElementById('email').value || '').trim();
    const pass = document.getElementById('pass').value || '';
    if (!email || pass.length < 6) { authError = 'اكتب بريدًا صحيحًا وكلمة مرور من ٦ أحرف على الأقل.'; render(); return; }
    authBusy = true; authError = '';
    const done = function () { authBusy = false; };
    if (authMode === 'in') {
        auth.signInWithEmailAndPassword(email, pass).catch(function (e) {
            authBusy = false;
            authError = authErrText(e);
            render();
        });
    } else {
        auth.createUserWithEmailAndPassword(email, pass).then(done).catch(function (e) {
            authBusy = false;
            authError = authErrText(e);
            render();
        });
    }
}
function authErrText(e) {
    const code = e && e.code ? e.code : '';
    if (code.indexOf('user-not-found') >= 0) return 'لا يوجد حساب بهذا البريد. اضغط «إنشاء حساب جديد».';
    if (code.indexOf('wrong-password') >= 0 || code.indexOf('invalid-credential') >= 0) return 'كلمة المرور غير صحيحة.';
    if (code.indexOf('email-already-in-use') >= 0) return 'هذا البريد له حساب بالفعل. سجّل الدخول.';
    if (code.indexOf('invalid-email') >= 0) return 'صيغة البريد غير صحيحة.';
    if (code.indexOf('weak-password') >= 0) return 'كلمة المرور ضعيفة، استخدم ٦ أحرف على الأقل.';
    if (code.indexOf('too-many-requests') >= 0) return 'محاولات كثيرة. انتظر قليلاً ثم حاول.';
    if (code.indexOf('network') >= 0) return 'تحقق من الإنترنت.';
    return 'تعذر إتمام العملية: ' + (e && e.message ? e.message : 'خطأ غير معروف');
}

/* ---------- الهيكل ---------- */
function shellHTML() {
    const tabs = [['home', 'الرئيسية'], ['tx', 'الحركات'], ['debts', 'الديون'], ['more', 'المزيد']];
    let body = '';
    if (view === 'home') body = homeHTML();
    else if (view === 'tx') body = txHTML();
    else if (view === 'debts') body = debtsHTML();
    else if (view === 'more') body = moreHTML();
    else if (view === 'form') body = formHTML();
    return '<div class="shell">' +
        '<h1>حساباتي الشخصية</h1>' +
        '<div class="sub">' + monthLabel(curMonth()) + '</div>' +
        '<div class="tabs">' + tabs.map(function (t) {
            const on = view === t[0] || (view === 'form' && t[0] === 'tx');
            return '<button class="' + (on ? 'on' : '') + '" onclick="go(\'' + t[0] + '\')">' + t[1] + '</button>';
        }).join('') + '</div>' +
        (message ? '<div class="callout red"><b>ملاحظة</b>' + esc(message) + ' <a href="#" onclick="clearMsg();return false;">إخفاء</a></div>' : '') +
        body +
        '<div class="foot">البيانات محفوظة في حسابك وتظهر على أي جهاز تسجّل دخولك منه. البرنامج ليس حسابًا بنكيًا، راجع أرقامك قبل الاعتماد عليها.</div>' +
        '</div>';
}
function clearMsg() { message = ''; render(); }
function go(v) {
    if (v === 'form') { draft = emptyDraft(); amountText = ''; heardText = ''; }
    view = v;
    window.scrollTo(0, 0);
    render();
}

/* ---------- الرئيسية ---------- */
function homeHTML() {
    const m = curMonth();
    const mtx = monthTxs(m);
    const t = totals(mtx);
    const bal = totalBalance();
    const debts = debtTotals();
    const cats = catTotals(mtx, 'e').slice(0, 6);
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(addMonths(m, -i));
    const series = months.map(function (k) {
        const tt = totals(monthTxs(k));
        return { k: k, exp: tt.exp };
    });
    const maxExp = Math.max.apply(null, series.map(function (s) { return s.exp; }).concat([1]));
    const recent = allTxs().slice(0, 5);
    let html = '<h2>نظرة سريعة</h2>' +
        '<div class="tiles">' +
        tile('إجمالي الرصيد', fmt(bal), bal < 0 ? 'bad' : '') +
        tile('مصروف ' + monthLabel(m), fmt(t.exp)) +
        tile('دخل ' + monthLabel(m), fmt(t.inc), 'good') +
        tile('صافي الشهر', (t.net >= 0 ? '+' : '') + fmt(t.net), t.net < 0 ? 'bad' : 'good') +
        '</div>' +
        '<div class="actions"><button class="btn primary" onclick="go(\'form\')">تسجيل حركة</button>' +
        '<button class="btn" onclick="go(\'tx\')">كل الحركات</button></div>';
    if (allTxs().length === 0 && state.debts.length === 0) {
        html += '<div class="callout"><b>ابدأ من هنا</b>سجّل أول مصروف أو دخل، أو اضغط زر الميكروفون وقول مثلاً: «دفعت مية جنيه مواصلات».</div>';
    }
    html += '<h2>المستحق</h2>' +
        '<div class="line"><span>مستحق لي (عند الناس)</span><b>' + fmt(debts.forMe) + '</b></div>' +
        '<div class="line"><span>مستحق عليّ (ديون)</span><b>' + fmt(debts.onMe) + '</b></div>' +
        '<div class="actions"><button class="btn" onclick="go(\'debts\')">إدارة الديون</button></div>';
    if (allTxs().length > 0) {
        html += '<h2>حركة المصروف</h2><div class="chart">' + series.map(function (s) {
            const h = Math.max(2, Math.round((s.exp / maxExp) * 100));
            return '<div><span>' + (s.exp ? fmtNum(s.exp) : '') + '</span><i style="height:' + h + '%"></i><b>' + shortMonth(s.k) + '</b></div>';
        }).join('') + '</div><div class="note">المصروف الشهري بالجنيه، بدون التحويلات بين الحسابات.</div>';
    }
    if (cats.length) {
        html += '<h2>أين ذهب المصروف</h2>';
        for (const c of cats) {
            const budget = state.budgets[String(c.cat)] || 0;
            const share = budget > 0 ? Math.min(100, Math.round((c.amt / budget) * 100)) : 0;
            html += '<div style="padding:10px 0;border-bottom:1px solid var(--hairline)">' +
                '<div class="line" style="padding:0"><span>' + esc(catName(c.cat)) + '</span><b>' + fmt(c.amt) + '</b></div>' +
                (budget > 0 ? '<div class="bar"><i class="' + (c.amt > budget ? 'over' : '') + '" style="width:' + share + '%"></i></div>' +
                    '<div class="note">' + (c.amt > budget ? 'تجاوزت الميزانية بمقدار ' + fmt(c.amt - budget) : 'من ميزانية ' + fmt(budget)) + '</div>' : '') +
                '</div>';
        }
    }
    if (recent.length) {
        html += '<h2>آخر ما سجلت</h2>';
        for (const tx of recent) html += rowHTML(tx);
    }
    return html;
}
function tile(label, value, cls) {
    return '<div class="tile"><div class="l">' + esc(label) + '</div><div class="v ' + (cls || '') + '">' + esc(value) + '</div></div>';
}
function rowHTML(tx) {
    const title = tx.k === 't' ? acctName(tx.ac) + ' ← ' + acctName(tx.to) : catName(tx.cat);
    const meta = [kindLabel(tx.k), tx.n || '', tx.k === 't' ? '' : acctName(tx.ac)].filter(Boolean).join(' · ');
    const sign = tx.k === 'i' ? '+' : tx.k === 'e' ? '−' : '';
    return '<button class="row" onclick="editTx(\'' + tx.m + '\',' + tx.id + ')">' +
        '<span class="main"><span class="name">' + esc(title) + '</span><span class="meta">' + esc(meta) + '</span></span>' +
        '<span class="amt ' + (tx.k === 'i' ? 'in' : '') + '">' + sign + fmt(tx.amt) + '</span></button>';
}

/* ---------- الحركات ---------- */
function txHTML() {
    const all = monthTxs(monthSel);
    const t = totals(all);
    const rows = all.filter(function (x) { return filter === 'all' || x.k === filter; });
    const groups = [];
    for (const tx of rows) {
        const last = groups[groups.length - 1];
        if (last && last.day === tx.d) last.items.push(tx);
        else groups.push({ day: tx.d, items: [tx] });
    }
    let html = '<h2>' + monthLabel(monthSel) + '</h2>' +
        '<div class="actions">' +
        '<button class="btn" onclick="shiftMonth(-1)">الشهر السابق</button>' +
        (monthSel >= curMonth() ? '' : '<button class="btn" onclick="shiftMonth(1)">الشهر التالي</button>') +
        '<button class="btn primary" onclick="go(\'form\')">حركة جديدة</button></div>' +
        '<div class="tiles">' + tile('مصروف', fmt(t.exp)) + tile('دخل', fmt(t.inc), 'good') +
        tile('الصافي', (t.net >= 0 ? '+' : '') + fmt(t.net), t.net < 0 ? 'bad' : 'good') + tile('عدد الحركات', String(all.length)) + '</div>' +
        '<h3>اعرض</h3><div class="chips">' +
        [['all', 'الكل'], ['e', 'مصروف'], ['i', 'دخل'], ['t', 'تحويل']].map(function (o) {
            return '<button class="chip ' + (filter === o[0] ? 'on' : '') + '" onclick="setFilter(\'' + o[0] + '\')">' + o[1] + '</button>';
        }).join('') + '</div>';
    if (!groups.length) html += '<div class="empty">لا توجد حركات في هذا الشهر.</div>';
    for (const g of groups) {
        let net = 0;
        for (const item of g.items) { if (item.k === 'e') net += item.amt; else if (item.k === 'i') net -= item.amt; }
        html += '<div class="day"><span>' + dayLabel(monthSel, g.day) + '</span><span style="direction:ltr">صافي اليوم ' + fmt(net) + '</span></div>';
        for (const tx of g.items) html += rowHTML(tx);
    }
    return html;
}
function shiftMonth(d) { monthSel = addMonths(monthSel, d); render(); }
function setFilter(f) { filter = f; render(); }

/* ---------- نموذج الحركة ---------- */
let listening = false;
let voiceSummary = '';
let paying = null;
let clearConfirm = false;

function firstCat(kind) {
    const c = state.cats.find(function (x) { return x.kind === kind; });
    return c ? c.id : state.cats[0].id;
}
function emptyDraft() {
    return { id: null, date: todayISO(), k: 'e', cat: firstCat('e'), ac: state.accounts[0].id, to: null, amt: 0, n: '' };
}
function editTx(m, id) {
    const tx = monthTxs(m).find(function (x) { return x.id === id; });
    if (!tx) return;
    draft = { id: tx.id, date: isoFor(m, tx.d), k: tx.k, cat: tx.cat || firstCat('e'), ac: tx.ac, to: tx.to || null, amt: tx.amt, n: tx.n || '' };
    amountText = (tx.amt / 100).toFixed(tx.amt % 100 ? 2 : 0);
    voiceSummary = '';
    heardText = '';
    confirmingDelete = null;
    view = 'form';
    window.scrollTo(0, 0);
    render();
}
function setKind(k) {
    draft.k = k;
    if (k !== 't') draft.cat = firstCat(k === 'i' ? 'i' : 'e');
    if (k === 't') { draft.to = state.accounts.find(function (a) { return a.id !== draft.ac; }).id; }
    render();
}
function setCat(id) { draft.cat = id; render(); }
function setAcct(id) { draft.ac = id; if (draft.to === id) draft.to = state.accounts.find(function (a) { return a.id !== id; }).id; render(); }
function setTo(id) { draft.to = id; render(); }
function setDate(iso) { draft.date = iso; render(); }
function key(k) {
    if (k === 'del') amountText = amountText.slice(0, -1);
    else if (k === '.') { if (amountText.indexOf('.') < 0) amountText = (amountText || '0') + '.'; }
    else { if (amountText.length < 9) amountText += k; }
    draft.amt = parseAmount(amountText);
    const a = document.getElementById('amt');
    const hint = document.getElementById('amtHint');
    if (a) a.textContent = amountText || '0';
    if (hint) hint.textContent = draft.amt ? '= ' + fmt(draft.amt) : 'اكتب المبلغ أو استخدم الميكروفون';
}
function keypadHTML() {
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'del'];
    return '<div class="keypad">' + keys.map(function (k) {
        return '<button onclick="key(\'' + k + '\')">' + (k === 'del' ? '⌫' : k) + '</button>';
    }).join('') + '</div>';
}
function formHTML() {
    const d = draft;
    const isTransfer = d.k === 't';
    const cats = state.cats.filter(function (c) { return c.kind === (d.k === 'i' ? 'i' : 'e'); });
    let html = '<h2>' + (d.id ? 'تعديل حركة' : 'حركة جديدة') + '</h2>';
    html += '<div class="chips">' + [['e', 'مصروف'], ['i', 'دخل'], ['t', 'تحويل بين حساباتي']].map(function (o) {
        return '<button class="chip ' + (d.k === o[0] ? 'on' : '') + '" onclick="setKind(\'' + o[0] + '\')">' + o[1] + '</button>';
    }).join('') + '</div>';
    html += '<div class="amount" id="amt">' + esc(amountText || '0') + '</div>' +
        '<div class="cur" id="amtHint">' + (d.amt ? '= ' + fmt(d.amt) : 'اكتب المبلغ أو استخدم الميكروفون') + '</div>' +
        keypadHTML();
    if (isTransfer) {
        html += '<h3>من حساب</h3><div class="chips">' + state.accounts.map(function (a) {
            return '<button class="chip ' + (d.ac === a.id ? 'on' : '') + '" onclick="setAcct(' + a.id + ')">' + esc(a.name) + '</button>';
        }).join('') + '</div>';
        html += '<h3>إلى حساب</h3><div class="chips">' + state.accounts.map(function (a) {
            return '<button class="chip ' + (d.to === a.id ? 'on' : '') + '" onclick="setTo(' + a.id + ')">' + esc(a.name) + '</button>';
        }).join('') + '</div>';
    } else {
        html += '<h3>التصنيف</h3><div class="chips">' + cats.map(function (c) {
            return '<button class="chip ' + (d.cat === c.id ? 'on' : '') + '" onclick="setCat(' + c.id + ')">' + esc(c.name) + '</button>';
        }).join('') + '</div>';
        html += '<h3>الحساب</h3><div class="chips">' + state.accounts.map(function (a) {
            return '<button class="chip ' + (d.ac === a.id ? 'on' : '') + '" onclick="setAcct(' + a.id + ')">' + esc(a.name) + '</button>';
        }).join('') + '</div>';
    }
    html += '<h3>التاريخ</h3><div class="chips">' +
        '<button class="chip ' + (d.date === todayISO() ? 'on' : '') + '" onclick="setDate(\'' + todayISO() + '\')">اليوم</button>' +
        '<button class="chip ' + (d.date === shiftISO(-1) ? 'on' : '') + '" onclick="setDate(\'' + shiftISO(-1) + '\')">أمس</button></div>' +
        '<label class="field"><span>تاريخ الحركة</span><input type="date" id="txdate" value="' + esc(d.date) + '" onchange="setDate(this.value)"></label>' +
        '<label class="field"><span>ملاحظة (اختياري) — اكتب اسم الشخص لو الحركة مع شخص</span><input type="text" id="note" value="' + esc(d.n) + '" oninput="draft.n=this.value" placeholder="مثال: لمحمد — سلفة"></label>';
    html += '<div class="voicebox">' + (listening
        ? '<b>بستمع… اتكلم عادي</b>'
        : (voiceSummary ? '<b>فهمت من كلامك</b>' + esc(voiceSummary)
            : '<b>الإدخال بالصوت</b>اضغط الميكروفون وقول مثلاً: «دفعت مية جنيه لمحمد مواصلات امبارح»، ثم راجع الأرقام هنا قبل الحفظ. الصوت يتحول إلى نص داخل المتصفح عبر خدمة التعرف على الكلام في جوجل، والبرنامج لا يحفظ الصوت.')) +
        '<div class="heard" id="heard">' + esc(heardText) + '</div></div>' +
        '<div class="mic"><button class="' + (listening ? 'rec' : '') + '" onclick="startVoice()">' + (listening ? 'إيقاف الاستماع' : '🎤 اتكلم') + '</button></div>';
    html += '<div class="actions"><button class="btn primary" onclick="saveTx()">حفظ الحركة</button>' +
        '<button class="btn ghost" onclick="go(\'tx\')">إلغاء</button>' +
        (d.id ? '<button class="btn danger" onclick="askDelete()">' + (confirmingDelete === d.id ? 'تأكيد الحذف' : 'حذف') + '</button>' : '') + '</div>';
    return html;
}
function saveTx() {
    const amt = parseAmount(amountText) || draft.amt;
    if (!amt) { message = 'اكتب المبلغ أولاً.'; render(); return; }
    if (draft.k === 't' && draft.ac === draft.to) { message = 'اختر حسابين مختلفين للتحويل.'; render(); return; }
    if (!draft.date) { message = 'اختر تاريخ الحركة.'; render(); return; }
    const p = isoParts(draft.date);
    const m = monthKey(p.y, p.m);
    const list = (state.txs[m] || []).slice();
    const id = draft.id || uid(allTxs());
    const row = { i: id, d: p.d, k: draft.k, a: amt, ac: draft.ac, x: draft.k === 't' ? draft.to : draft.cat, n: (draft.n || '').trim() };
    if (draft.id) {
        const i = list.findIndex(function (r) { return rowId(r) === draft.id; });
        if (i >= 0) list[i] = row; else list.push(row);
    } else list.push(row);
    state.txs[m] = list;
    let warn = '';
    if (draft.k === 'e' && draft.cat) {
        const budget = state.budgets[String(draft.cat)] || 0;
        if (budget > 0) {
            const spent = catTotals(monthTxs(m), 'e').find(function (c) { return c.cat === draft.cat; });
            if (spent && spent.amt > budget) warn = 'تنبيه: تجاوزت ميزانية «' + catName(draft.cat) + '» لهذا الشهر بمقدار ' + fmt(spent.amt - budget) + '.';
        }
    }
    message = warn;
    draft = null;
    amountText = '';
    heardText = '';
    voiceSummary = '';
    confirmingDelete = null;
    view = 'tx';
    monthSel = m;
    save();
}
function askDelete() {
    if (confirmingDelete !== draft.id) { confirmingDelete = draft.id; render(); return; }
    const p = isoParts(draft.date);
    const m = monthKey(p.y, p.m);
    state.txs[m] = (state.txs[m] || []).filter(function (r) { return rowId(r) !== draft.id; });
    draft = null;
    amountText = '';
    confirmingDelete = null;
    message = 'تم حذف الحركة.';
    view = 'tx';
    monthSel = m;
    save();
}

/* ---------- الإدخال بالصوت ---------- */
const NUM_WORDS = {
    'مية': 100, 'ميه': 100, 'مائة': 100, 'مئه': 100, 'ميتين': 200, 'مئتين': 200,
    'الف': 1000, 'ألف': 1000, 'الفين': 2000, 'ألفين': 2000, 'مليون': 1000000,
    'عشرة': 10, 'عشره': 10, 'عشرين': 20, 'ثلاثين': 30, 'تلاتين': 30, 'اربعين': 40, 'أربعين': 40,
    'خمسين': 50, 'ستين': 60, 'سبعين': 70, 'تمانين': 80, 'ثمانين': 80, 'تسعين': 90,
    'واحد': 1, 'اتنين': 2, 'اثنين': 2, 'تلاتة': 3, 'تلاته': 3, 'ثلاثة': 3,
    'اربعة': 4, 'أربعة': 4, 'اربعه': 4, 'خمسة': 5, 'خمسه': 5, 'ستة': 6, 'سته': 6,
    'سبعة': 7, 'سبعه': 7, 'تمانية': 8, 'تمانيه': 8, 'ثمانية': 8, 'تسعة': 9, 'تسعه': 9
};
const CAT_WORDS = [
    [/اكل|أكل|طعام|فطار|فطور|غدا|غداء|عشا|عشاء|مطعم|قهوة|ساندوتش|بقالة|سوبرماركت/, 'طعام وشرب'],
    [/مواصلات|مواصلة|تاكسي|مترو|اتوبيس|أوتوبيس|بنزين|سولار|أوبر|اوبر|مشوار|توك توك/, 'مواصلات'],
    [/فاتورة|فاتوره|كهربا|غاز|مياه|نت|انترنت|إنترنت|تليفون|موبايل|شحن/, 'فواتير'],
    [/ايجار|إيجار/, 'إيجار'],
    [/دوا|دواء|دكتور|صيدلية|مستشفى|تحاليل|علاج|اسنان|أسنان/, 'صحة'],
    [/مدرسة|دروس|كتب|جامعة|تعليم|كورس|مدرس/, 'تعليم'],
    [/هدوم|ملابس|جزمة|شوز|تسوق|شوبينج/, 'تسوق'],
    [/صيانة|تصليح|ميكانيكي|كهربائي|سباك/, 'صيانة وإصلاح'],
    [/سددت|دين|سلفة|سلفت|قرض/, 'سداد ديون']
];
function shiftISO(delta) {
    const n = new Date();
    const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + delta);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function wordsAmount(t) {
    const words = t.split(/[\s،,.]+/);
    let total = 0, cur = 0, any = false;
    for (let i = 0; i < words.length; i++) {
        let w = words[i].replace(/[ًٌٍَُِّْـ]/g, '');
        let v = NUM_WORDS[w];
        if (v == null && w.indexOf('و') === 0) { w = w.slice(1); v = NUM_WORDS[w]; }
        if (v == null) continue;
        any = true;
        if (/^(الف|ألف|الفين|ألفين|مليون)$/.test(w)) { total += (cur || 1) * v; cur = 0; }
        else cur += v;
    }
    total += cur;
    return any ? total * 100 : 0;
}
function personFrom(t) {
    const stop = ['جنيه', 'جنية', 'كذا', 'مصاريف', 'مصروف', 'اكل', 'الطعام', 'المواصلات', 'الشهر', 'البيت', 'الحساب', 'حساب', 'نفسي', 'النهارده', 'امبارح'];
    const m = t.match(/(?:^|\s)ل([\u0621-\u064A]{3,})/g);
    if (!m) return '';
    for (const item of m) {
        const w = item.trim().replace(/^ل/, '');
        if (stop.indexOf(w) >= 0) continue;
        if (/^(محمد|احمد|أحمد|محمود|مصطفي|مصطفى|علي|حسن|حسين|ابراهيم|إبراهيم|خالد|عمر|سارة|ساره|فاطمة|فاطمه|مني|منى)$/.test(w) || true) return w;
    }
    return '';
}
function catFromText(t, k) {
    for (const pair of CAT_WORDS) {
        if (pair[0].test(t)) {
            const c = state.cats.find(function (x) { return x.name === pair[1]; });
            if (c) return c.id;
        }
    }
    if (k === 'i') {
        if (/راتب|مرتب/.test(t)) { const c = state.cats.find(function (x) { return x.name === 'راتب'; }); if (c) return c.id; }
        const c2 = state.cats.find(function (x) { return x.name === 'دخل آخر'; });
        return c2 ? c2.id : null;
    }
    return null;
}
function startVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
        message = 'هذا المتصفح لا يدعم الإدخال بالصوت. استخدم كروم على أندرويد، أو اكتب الحركة بالكيبورد.';
        render();
        return;
    }
    if (recog) { try { recog.stop(); } catch (e) { } return; }
    try {
        recog = new SR();
        recog.lang = 'ar-EG';
        recog.interimResults = true;
        recog.continuous = false;
        recog.maxAlternatives = 1;
        heardText = '';
        listening = true;
        recog.onresult = function (ev) {
            let t = '';
            for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
            heardText = t;
            const b = document.getElementById('heard');
            if (b) b.textContent = t;
        };
        recog.onerror = function (ev) {
            listening = false;
            recog = null;
            const code = ev && ev.error ? ev.error : '';
            if (code === 'not-allowed' || code === 'service-not-allowed') message = 'لم يُسمح باستخدام الميكروفون. اسمح به من إعدادات المتصفح ثم حاول مرة أخرى.';
            else if (code === 'no-speech') message = 'لم أسمع كلامًا. اضغط الميكروفون وحاول مرة أخرى.';
            else if (code === 'network') message = 'خدمة التعرف على الكلام تحتاج إنترنت. تحقق من الاتصال أو اكتب الحركة.';
            else message = 'تعذر الاستماع (' + code + '). جرّب مرة أخرى أو اكتب الحركة.';
            render();
        };
        recog.onend = function () {
            listening = false;
            recog = null;
            applyVoice(heardText);
        };
        recog.start();
        render();
    } catch (e) {
        listening = false;
        recog = null;
        message = 'تعذر تشغيل الميكروفون: ' + e.message;
        render();
    }
}
function applyVoice(text) {
    const raw = String(text || '').trim();
    if (!raw) { render(); return; }
    const t = normDigits(raw);
    let k = 'e';
    if (/(قبضت|استلمت|دخل|راتب|مرتب|إيراد|ايراد|وارد|كسبت|جالي)/.test(t)) k = 'i';
    if (/(حولت|تحويل|نقلت)/.test(t)) k = 't';
    let amt = 0;
    const digits = t.match(/\d+(?:\.\d+)?/);
    if (digits) amt = parseAmount(digits[0]);
    if (!amt) amt = wordsAmount(t);
    let date = todayISO();
    if (/اول امبارح|أول امبارح|قبل امبارح/.test(t)) date = shiftISO(-2);
    else if (/امبارح|أمس|امس/.test(t)) date = shiftISO(-1);
    const person = personFrom(t);
    const cat = catFromText(t, k);
    draft.k = k;
    draft.date = date;
    if (amt) { draft.amt = amt; amountText = String(Math.round(amt / 100)) + (amt % 100 ? '.' + String(amt % 100).padStart(2, '0') : ''); }
    if (cat) draft.cat = cat;
    if (k === 't') draft.to = state.accounts.find(function (a) { return a.id !== draft.ac; }).id;
    draft.n = raw;
    const parts = [];
    if (amt) parts.push('المبلغ ' + fmt(amt));
    parts.push(kindLabel(k));
    if (cat) parts.push(catName(cat));
    if (person) parts.push('الشخص ' + person);
    parts.push('التاريخ ' + dueLabel(date));
    voiceSummary = parts.join(' · ') + ' — راجع الأرقام ثم اضغط حفظ.';
    render();
}

/* ---------- الديون ---------- */
function debtsHTML() {
    const list = state.debts.filter(function (d) { return d.dir === debtTab; });
    const t = debtTotals();
    let html = '<h2>الديون</h2>' +
        '<div class="chips">' +
        '<button class="chip ' + (debtTab === 'on' ? 'on' : '') + '" onclick="setDebtTab(\'on\')">مستحق عليّ ' + fmt(t.onMe) + '</button>' +
        '<button class="chip ' + (debtTab === 'for' ? 'on' : '') + '" onclick="setDebtTab(\'for\')">مستحق لي ' + fmt(t.forMe) + '</button></div>';
    if (!list.length) html += '<div class="empty">لا يوجد ديون مسجلة في هذا القسم.</div>';
    for (const d of list) {
        const rest = Math.max(0, d.total - d.paid);
        const pct = d.total > 0 ? Math.round((d.paid / d.total) * 100) : 0;
        const du = daysUntil(d.due);
        const dueTxt = d.due ? (du === null ? '' : du < 0 ? 'متأخر ' + Math.abs(du) + ' يوم' : du === 0 ? 'الموعد اليوم' : 'باقي ' + du + ' يوم') : 'بدون موعد';
        html += '<div style="border-bottom:1px solid var(--hairline);padding:12px 0">' +
            '<div class="line" style="padding:0"><span><b>' + esc(d.name) + '</b>' + (d.n ? '<br><span class="note">' + esc(d.n) + '</span>' : '') + '</span><b>' + fmt(rest) + '</b></div>' +
            '<div class="bar"><i class="' + (rest === 0 ? '' : '') + '" style="width:' + pct + '%"></i></div>' +
            '<div class="note">' + fmt(d.paid) + ' من ' + fmt(d.total) + ' · ' + dueTxt + '</div>' +
            (paying && paying.id === d.id
                ? '<label class="field"><span>المبلغ المسدد الآن</span><input type="number" inputmode="decimal" id="payamt" value="' + esc(paying.text) + '" oninput="paying.text=this.value"></label>' +
                '<div class="actions"><button class="btn primary" onclick="payDebt(' + d.id + ')">تأكيد السداد</button>' +
                '<button class="btn" onclick="payFull(' + d.id + ')">سداد الكل (' + fmt(rest) + ')</button>' +
                '<button class="btn ghost" onclick="paying=null;render()">إلغاء</button></div>'
                : '<div class="actions"><button class="btn" onclick="startPay(' + d.id + ')">سداد</button>' +
                '<button class="btn ghost" onclick="delDebt(' + d.id + ')">حذف</button></div>') +
            '</div>';
    }
    html += '<h2>إضافة دين</h2>' +
        '<label class="field"><span>اسم الشخص أو الجهة</span><input type="text" id="dn" placeholder="مثال: محمد"></label>' +
        '<label class="field"><span>المبلغ الكلي</span><input type="number" inputmode="decimal" id="dt" placeholder="0"></label>' +
        '<label class="field"><span>الاتجاه</span></label><div class="chips">' +
        '<button class="chip ' + (debtTab === 'on' ? 'on' : '') + '" onclick="setDebtTab(\'on\')">عليّ أنا</button>' +
        '<button class="chip ' + (debtTab === 'for' ? 'on' : '') + '" onclick="setDebtTab(\'for\')">لي عند شخص</button></div>' +
        '<label class="field"><span>موعد السداد (اختياري)</span><input type="date" id="dd"></label>' +
        '<label class="field"><span>ملاحظة (اختياري)</span><input type="text" id="dnote"></label>' +
        '<div class="actions"><button class="btn primary" onclick="addDebt()">إضافة الدين</button></div>';
    return html;
}
function setDebtTab(t) { debtTab = t; render(); }
function startPay(id) {
    const d = state.debts.find(function (x) { return x.id === id; });
    paying = { id: id, text: String(((d.total - d.paid) / 100).toFixed(0)) };
    render();
}
function payDebt(id) {
    const d = state.debts.find(function (x) { return x.id === id; });
    const el = document.getElementById('payamt');
    const amt = parseAmount(el ? el.value : (paying && paying.text));
    if (!amt) { message = 'اكتب مبلغ السداد.'; render(); return; }
    d.paid = Math.min(d.total, (d.paid || 0) + amt);
    paying = null;
    message = 'تم تسجيل سداد ' + fmt(amt) + ' لـ ' + d.name + '.';
    save();
}
function payFull(id) {
    const d = state.debts.find(function (x) { return x.id === id; });
    d.paid = d.total;
    paying = null;
    message = 'تم سداد «' + d.name + '» بالكامل.';
    save();
}
function delDebt(id) {
    state.debts = state.debts.filter(function (x) { return x.id !== id; });
    message = 'تم حذف الدين.';
    save();
}
function addDebt() {
    const name = (document.getElementById('dn').value || '').trim();
    const amt = parseAmount(document.getElementById('dt').value);
    const due = document.getElementById('dd').value || null;
    const n = (document.getElementById('dnote').value || '').trim();
    if (!name) { message = 'اكتب اسم الشخص أو الجهة.'; render(); return; }
    if (!amt) { message = 'اكتب مبلغ الدين.'; render(); return; }
    state.debts.push({ id: uid(state.debts), name: name, total: amt, paid: 0, dir: debtTab, due: due, n: n });
    message = 'تم تسجيل الدين.';
    save();
}

/* ---------- المزيد ---------- */
function moreHTML() {
    const txs = allTxs();
    let html = '<h2>حساباتي</h2>';
    for (const a of state.accounts) {
        html += '<div style="border-bottom:1px solid var(--hairline);padding:10px 0">' +
            '<div class="line" style="padding:0"><span>' + esc(a.name) + '</span><b>' + fmt(accountBalance(a, txs)) + '</b></div>' +
            '<label class="field" style="margin:8px 0 0"><span>رصيد افتتاحي (ما كان معك قبل البدء)</span><input type="number" inputmode="decimal" value="' + ((a.open || 0) / 100) + '" onchange="setOpen(' + a.id + ',this.value)"></label>' +
            (state.accounts.length > 1 ? '<div class="actions"><button class="btn ghost" onclick="delAccount(' + a.id + ')">حذف هذا الحساب</button></div>' : '') +
            '</div>';
    }
    html += '<label class="field"><span>حساب جديد</span><input type="text" id="acname" placeholder="مثال: محفظة فودافون كاش"></label>' +
        '<div class="actions"><button class="btn" onclick="addAccount()">إضافة حساب</button></div>';

    html += '<h2>الميزانيات الشهرية</h2><div class="note">اكتب الحد الذي تريد ألا يتجاوزه مصروف كل تصنيف في الشهر. صفر يعني بدون حد.</div>';
    for (const c of state.cats.filter(function (x) { return x.kind === 'e'; })) {
        html += '<label class="field"><span>' + esc(c.name) + '</span><input type="number" inputmode="decimal" value="' + ((state.budgets[String(c.id)] || 0) / 100) + '" onchange="setBudget(' + c.id + ',this.value)"></label>';
    }

    html += '<h2>التصنيفات</h2><div class="chips">' + state.cats.map(function (c) {
        return '<button class="chip" onclick="delCat(' + c.id + ')">' + esc(c.name) + ' ✕</button>';
    }).join('') + '</div><div class="note">اضغط على التصنيف لحذفه. الحركات المسجلة تبقى محفوظة.</div>' +
        '<label class="field"><span>تصنيف جديد (مصروف)</span><input type="text" id="catname" placeholder="مثال: قهوة وشاي"></label>' +
        '<div class="actions"><button class="btn" onclick="addCat()">إضافة تصنيف</button></div>';

    html += '<h2>النسخ الاحتياطي</h2><div class="note">نزّل نسخة من بياناتك على جهازك، أو استعد نسخة قديمة.</div>' +
        '<div class="actions"><button class="btn" onclick="exportData()">تنزيل نسخة</button>' +
        '<button class="btn" onclick="document.getElementById(\'imp\').click()">استيراد نسخة</button></div>' +
        '<input type="file" id="imp" accept="application/json,.json" style="display:none" onchange="importData(this)">';

    html += '<h2>الإدخال بالصوت</h2><div class="callout"><b>تنبيه مهم</b>' +
        'الإدخال بالصوت يعمل داخل متصفح كروم، والمتصفح يرسل تسجيل صوتك إلى خدمة التعرف على الكلام في جوجل ليحوله إلى نص. ' +
        'البرنامج نفسه لا يرسل صوتك إلى أي مكان آخر ولا يحفظ الصوت عنده. لو ما تريدش ذلك، اكتب الحركة بالكيبورد، وكل شيء يعمل بدون صوت.</div>';

    html += '<h2>حسابك</h2><div class="line"><span>البريد الإلكتروني</span><b style="direction:ltr">' + esc(user.email || '') + '</b></div>' +
        '<div class="note">بياناتك محفوظة في حسابك وحده على خدمة فايربيز المجانية، وتظهر على أي جهاز تسجّل دخولك منه. لا أحد غيرك يستطيع قراءتها.</div>' +
        '<div class="actions"><button class="btn" onclick="signOut()">تسجيل الخروج</button>' +
        '<button class="btn danger" onclick="clearAll()">' + (clearConfirm ? 'تأكيد حذف كل البيانات' : 'حذف كل البيانات') + '</button></div>';
    return html;
}
function setOpen(id, value) {
    const a = state.accounts.find(function (x) { return x.id === id; });
    a.open = parseAmount(value);
    save();
}
function addAccount() {
    const name = (document.getElementById('acname').value || '').trim();
    if (!name) { message = 'اكتب اسم الحساب.'; render(); return; }
    state.accounts.push({ id: uid(state.accounts), name: name, kind: 'cash', open: 0 });
    message = 'تم إضافة الحساب.';
    save();
}
function delAccount(id) {
    const used = allTxs().some(function (t) { return t.ac === id || t.to === id; });
    if (used) { message = 'لا يمكن حذف حساب عليه حركات. حوّل حركاته أو اتركه.'; render(); return; }
    state.accounts = state.accounts.filter(function (a) { return a.id !== id; });
    save();
}
function setBudget(id, value) {
    const amt = parseAmount(value);
    if (amt > 0) state.budgets[String(id)] = amt;
    else delete state.budgets[String(id)];
    save();
}
function addCat() {
    const name = (document.getElementById('catname').value || '').trim();
    if (!name) { message = 'اكتب اسم التصنيف.'; render(); return; }
    state.cats.push({ id: uid(state.cats), name: name, kind: 'e' });
    message = 'تم إضافة التصنيف.';
    save();
}
function delCat(id) {
    const c = state.cats.find(function (x) { return x.id === id; });
    if (!c) return;
    const used = allTxs().some(function (t) { return t.cat === id; });
    if (used) { message = 'التصنيف «' + c.name + '» عليه حركات، لا يمكن حذفه.'; render(); return; }
    state.cats = state.cats.filter(function (x) { return x.id !== id; });
    delete state.budgets[String(id)];
    save();
}
function exportData() {
    const payload = { app: 'hisabati', version: 1, exportedAt: new Date().toISOString(), data: state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hisabati-backup-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
    message = 'تم تنزيل النسخة على جهازك.';
    render();
}
function importData(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
        try {
            const parsed = JSON.parse(reader.result);
            const d = parsed && parsed.data ? parsed.data : parsed;
            if (!d || !d.accounts || !d.txs) throw new Error('ملف غير صالح');
            state = Object.assign(seed(), d);
            message = 'تم استيراد النسخة.';
            saveNow();
            render();
        } catch (e) {
            message = 'تعذر قراءة الملف: ' + e.message;
            render();
        }
    };
    reader.readAsText(file);
}
function clearAll() {
    if (!clearConfirm) { clearConfirm = true; render(); return; }
    state = seed();
    clearConfirm = false;
    message = 'تم حذف كل البيانات والبدء من جديد.';
    saveNow();
    render();
}
function signOut() { auth.signOut(); }

/* ---------- التشغيل ---------- */
function render() {
    const root = document.getElementById('app');
    if (!root) return;
    if (!user) { root.innerHTML = authHTML(); return; }
    if (!state) { root.innerHTML = '<div class="loading">جارٍ تحميل بياناتك…</div>'; return; }
    if (view === 'form' && !draft) view = 'home';
    root.innerHTML = shellHTML();
}
function init() {
    auth.onAuthStateChanged(function (u) {
        user = u || null;
        if (user) {
            clearConfirm = false;
            if (!state) loadData(); else loadData();
        } else {
            state = null;
            if (unsubDoc) { unsubDoc(); unsubDoc = null; }
            render();
        }
    });
}
init();
