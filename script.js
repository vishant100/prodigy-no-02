/* ===================== DistroHub – Local Shop Distribution Manager =====================
   Vanilla JS + LocalStorage. Sections: helpers, data, UI helpers, views, actions, init. */
'use strict';

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const dAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const today = () => dAgo(0);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COMPANY = { name: 'DistroHub Wholesale Pvt Ltd', addr: '12 Industrial Area, Delhi 110020', phone: '+91 98100 00000', gst: 'GSTIN 07ABCDE1234F1Z5' };
const KEY = 'distrohub_db_v1';
const st = { page: {}, q: {}, period: 'Daily', gq: '' };
let db, charts = [];

/* ---------- Data layer ---------- */
function seed() {
  const D = { categories: ['Grocery', 'Snacks', 'Household', 'Beverages'], orders: [], payments: [], deliveries: [], activity: [], user: { name: 'Admin', email: 'admin@distrohub.com' }, n: 1001 };
  D.products = [['Basmati Rice 5kg', 'Grocery', 420, 480, 120, 30], ['Sunflower Oil 1L', 'Grocery', 110, 130, 18, 25], ['Tata Salt 1kg', 'Grocery', 20, 26, 200, 50],
    ['Biscuit Carton', 'Snacks', 210, 250, 60, 20], ['Detergent 1kg', 'Household', 95, 120, 12, 15], ['Green Tea 100g', 'Beverages', 140, 185, 45, 10]]
    .map((p, i) => ({ id: 'p' + i, sku: 'SKU-10' + i, name: p[0], cat: p[1], buy: p[2], sell: p[3], stock: p[4], min: p[5], desc: '', img: '' }));
  D.shops = [['Sharma General Store', 'Rakesh Sharma', 'Karol Bagh'], ['Gupta Kirana', 'Anil Gupta', 'Lajpat Nagar'], ['City Mart', 'Neha Verma', 'Dwarka'], ['Fresh Basket', 'Imran Khan', 'Rohini']]
    .map((s, i) => ({ id: 's' + i, name: s[0], owner: s[1], mobile: '981000010' + i, wa: '981000010' + i, addr: `Shop ${i + 1}, Main Market`, area: s[2], reg: dAgo(90 - i * 12) }));
  // [shop, [[product, qty]], discount%, delivery, daysAgo, status, paid fraction]
  [[0, [[0, 10], [2, 20]], 0, 100, 0, 'Pending', 0], [1, [[1, 12], [3, 8]], 5, 50, 2, 'Shipped', .5], [2, [[5, 15]], 0, 0, 6, 'Delivered', 1],
   [3, [[0, 6], [4, 10]], 2, 80, 12, 'Delivered', 1], [0, [[3, 10]], 0, 60, 35, 'Delivered', 1], [1, [[2, 40]], 0, 0, 62, 'Delivered', 1]].forEach(o => {
    const items = o[1].map(([p, q]) => ({ pid: 'p' + p, qty: q, price: D.products[p].sell }));
    const sub = items.reduce((a, i) => a + i.qty * i.price, 0), total = Math.round(sub * (1 - o[2] / 100) + o[3]);
    const id = 'ORD-' + D.n++;
    D.orders.push({ id, shop: 's' + o[0], date: dAgo(o[4]), items, disc: o[2], del: o[3], total, status: o[5] });
    if (o[6]) D.payments.push({ id: 'PAY-' + D.n++, order: id, shop: 's' + o[0], method: 'UPI', amount: Math.round(total * o[6]), date: dAgo(o[4]) });
    D.deliveries.push({ id: 'DEL-' + id, order: id, staff: o[5] === 'Pending' ? 'Unassigned' : 'Ravi Kumar', phone: '9876500001', date: dAgo(o[4]), status: o[5] === 'Pending' ? 'Pending' : o[5] === 'Shipped' ? 'Out for Delivery' : 'Delivered' });
  });
  return D;
}
const load = () => { try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!db) { db = seed(); save(); } };
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const log = t => { db.activity.unshift({ t, d: new Date().toLocaleString() }); db.activity.length = Math.min(db.activity.length, 12); };
const shop = id => db.shops.find(s => s.id === id), prod = id => db.products.find(p => p.id === id), order = id => db.orders.find(o => o.id === id);
const paid = o => db.payments.filter(p => p.order === o.id).reduce((a, p) => a + p.amount, 0);
const due = o => o.status === 'Cancelled' ? 0 : Math.max(0, o.total - paid(o));
const payStatus = o => o.status === 'Cancelled' ? 'Cancelled' : due(o) === 0 ? 'Paid' : paid(o) > 0 ? 'Partial' : 'Due';
const live = () => db.orders.filter(o => o.status !== 'Cancelled');
const lowStock = () => db.products.filter(p => p.stock <= p.min);
const badge = (t, c) => `<span class="badge ${c || ''}">${t}</span>`;
const payBadge = s => badge(s, s === 'Paid' ? 'ok' : s === 'Partial' ? 'warn' : 'bad');
const uid = p => p + Date.now().toString(36).toUpperCase().slice(-5);

/* ---------- UI helpers ---------- */
function toast(m, type = '') { const e = document.createElement('div'); e.className = 'toast ' + type; e.textContent = m; $('#toasts').append(e); setTimeout(() => e.remove(), 2800); }
function modal(title, body, wide) {
  $('#modal-box').innerHTML = `<div class="mh"><h3>${title}</h3><button class="icon" data-close aria-label="Close">✕</button></div><div class="mb">${body}</div>`;
  $('#modal-box').classList.toggle('wide', !!wide); $('#modal').classList.add('open');
}
const closeModal = () => $('#modal').classList.remove('open');
function confirmBox(msg, fn) { // confirmation popup before delete
  modal('Please confirm', `<p>${msg}</p><div class="row end"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="yes">Delete</button></div>`);
  $('#yes').onclick = () => { fn(); closeModal(); };
}
/* Generic form modal with validation. field: {k,l,type,o,req,pat,msg} ; select options: string or [value,label] */
function formModal(title, fields, vals, onSave) {
  const files = {};
  const inp = f => f.type === 'select' ? `<select name="${f.k}">${f.o.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${v == vals[f.k] ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`
    : f.type === 'textarea' ? `<textarea name="${f.k}" rows="2">${esc(vals[f.k])}</textarea>`
    : f.type === 'file' ? `<input name="${f.k}" type="file" accept="image/*">`
    : `<input name="${f.k}" type="${f.type || 'text'}" ${f.type === 'number' ? 'min="0" step="any"' : ''} value="${esc(vals[f.k])}">`;
  modal(title, `<form id="f" novalidate>${fields.map(f => `<label>${f.l}${inp(f)}<small class="err"></small></label>`).join('')}<div class="row end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Save</button></div></form>`);
  $$('#f input[type=file]').forEach(i => i.onchange = () => { // resize image to keep LocalStorage small
    const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), k = 120 / Math.max(im.width, im.height, 120); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); files[i.name] = c.toDataURL('image/jpeg', .7); }; im.src = r.result; }; if (i.files[0]) r.readAsDataURL(i.files[0]);
  });
  $('#f').onsubmit = e => {
    e.preventDefault(); let ok = true; const o = {};
    fields.forEach(f => {
      const el = $(`#f [name=${f.k}]`), v = el.value.trim(), er = el.parentNode.querySelector('.err'); er.textContent = '';
      if (f.type === 'file') { o[f.k] = files[f.k] ?? vals[f.k] ?? ''; return; }
      if (f.req && !v) { er.textContent = 'This field is required'; ok = false; }
      else if (f.pat && v && !f.pat.test(v)) { er.textContent = f.msg || 'Invalid value'; ok = false; }
      else if (f.type === 'number' && v && +v < 0) { er.textContent = 'Cannot be negative'; ok = false; }
      o[f.k] = f.type === 'number' ? +v : v;
    });
    if (ok) onSave(o);
  };
}
/* Table with search + pagination */
function table(id, cols, rows, rowFn, pp = 6) {
  const q = (st.q[id] || '').toLowerCase();
  rows = rows.filter(r => !q || JSON.stringify({ ...r, img: 0 }).toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(rows.length / pp)), p = Math.min(st.page[id] || 1, pages); st.page[id] = p;
  return `<div class="card"><input class="tsearch" data-t="${id}" placeholder="Search…" value="${esc(st.q[id] || '')}"><div class="tw"><table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.slice((p - 1) * pp, p * pp).map(rowFn).join('') || `<tr><td colspan="${cols.length}" class="empty">Nothing here yet.</td></tr>`}</tbody></table></div>
  <div class="pager"><button class="btn ghost sm" data-pg="${id}" data-d="-1" ${p < 2 ? 'disabled' : ''}>Prev</button><span>${p} / ${pages}</span><button class="btn ghost sm" data-pg="${id}" data-d="1" ${p >= pages ? 'disabled' : ''}>Next</button></div></div>`;
}
const act = (a, id, ic, cls = 'ghost') => `<button class="btn ${cls} sm" data-act="${a}" data-id="${id}" title="${a}"><i class="fa-solid fa-${ic}"></i></button>`;
function chart(id, type, labels, data, label, color = '#2f80ed') {
  const c = $('#' + id); if (!c || !window.Chart) return;
  charts.push(new Chart(c, { type, data: { labels, datasets: [{ label, data, backgroundColor: type === 'doughnut' ? ['#2f80ed', '#0b2a5b', '#7fb5ff', '#16a34a', '#d97706', '#dc2626'] : color + 'cc', borderColor: color, borderRadius: 6, tension: .35 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: type === 'doughnut' } } } }));
}
const sumBy = (rows, keyFn, valFn) => { const m = {}; rows.forEach(r => { const k = keyFn(r); m[k] = (m[k] || 0) + valFn(r); }); return m; };

/* ---------- Views (each returns [html, afterRenderFn]) ---------- */
const NAV = [['dashboard', 'Dashboard', 'gauge-high'], ['products', 'Products', 'box'], ['shops', 'Shops', 'store'], ['orders', 'Orders', 'cart-shopping'], ['distribution', 'Distribution', 'truck'], ['invoices', 'Invoices', 'file-invoice'], ['payments', 'Payments', 'wallet'], ['reports', 'Reports', 'chart-line']];
const VIEWS = {
  dashboard() {
    const L = live(), ts = L.filter(o => o.date === today()).reduce((a, o) => a + o.total, 0);
    const cards = [['Total Products', db.products.length, 'box'], ['Registered Shops', db.shops.length, 'store'], ['Total Orders', db.orders.length, 'cart-shopping'], ['Distributed', db.deliveries.filter(d => d.status === 'Delivered').length, 'truck'], ["Today's Sales", money(ts), 'indian-rupee-sign'], ['Pending Payments', money(L.reduce((a, o) => a + due(o), 0)), 'clock']];
    return [`<div class="head"><h2>Dashboard</h2></div><div class="stats">${cards.map(c => `<div class="stat"><i class="fa-solid fa-${c[2]}"></i><div><b>${c[1]}</b><span>${c[0]}</span></div></div>`).join('')}</div>
    <div class="cols"><div class="card"><h3>Monthly sales overview</h3><div class="chartbox"><canvas id="c1"></canvas></div></div>
    <div class="card"><h3>Low stock products</h3><ul class="list">${lowStock().map(p => `<li>${esc(p.name)}${badge(p.stock + ' left', 'bad')}</li>`).join('') || '<li class="mut">All products are well stocked.</li>'}</ul></div></div>
    <div class="cols"><div class="card"><h3>Recent orders</h3><div class="tw"><table><tbody>${db.orders.slice(-5).reverse().map(o => `<tr><td>${o.id}</td><td>${esc(shop(o.shop)?.name)}</td><td>${money(o.total)}</td><td>${badge(o.status)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><h3>Recent activity</h3><ul class="list">${db.activity.slice(0, 6).map(a => `<li><span>${esc(a.t)}</span><small class="mut">${a.d.split(',')[1] || ''}</small></li>`).join('') || '<li class="mut">No activity yet.</li>'}</ul></div></div>`,
    () => { const m = sumBy(L, o => o.date.slice(0, 7), o => o.total), k = Object.keys(m).sort(); chart('c1', 'bar', k, k.map(x => m[x]), 'Sales ₹'); }];
  },
  products() {
    return [`<div class="head"><h2>Products</h2><div class="row"><button class="btn ghost" data-act="cats"><i class="fa-solid fa-tags"></i> Categories</button><button class="btn" data-act="addProduct"><i class="fa-solid fa-plus"></i> Add product</button></div></div>
    <div class="row" style="margin-bottom:12px"><select id="catFilter" style="max-width:200px"><option value="">All categories</option>${db.categories.map(c => `<option ${st.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>` +
    table('products', ['', 'Name', 'SKU', 'Category', 'Buy', 'Sell', 'Stock', 'Actions'], db.products.filter(p => !st.cat || p.cat === st.cat), p => `<tr><td>${p.img ? `<img class="thumb" src="${p.img}">` : '<div class="thumb"><i class="fa-solid fa-box"></i></div>'}</td><td>${esc(p.name)}</td><td>${esc(p.sku)}</td><td>${esc(p.cat)}</td><td>${money(p.buy)}</td><td>${money(p.sell)}</td><td>${p.stock <= p.min ? badge(p.stock + ' (low)', 'bad') : p.stock}</td><td class="acts">${act('editProduct', p.id, 'pen')}${act('delProduct', p.id, 'trash', 'danger')}</td></tr>`)];
  },
  shops() {
    return [`<div class="head"><h2>Shops</h2><button class="btn" data-act="addShop"><i class="fa-solid fa-plus"></i> Add shop</button></div>` +
    table('shops', ['Shop', 'Owner', 'Mobile', 'Area', 'Registered', 'Orders', 'Pending', 'Actions'], db.shops, s => { const os = live().filter(o => o.shop === s.id); return `<tr><td>${esc(s.name)}</td><td>${esc(s.owner)}</td><td>${esc(s.mobile)}</td><td>${esc(s.area)}</td><td>${s.reg}</td><td>${os.length}</td><td>${money(os.reduce((a, o) => a + due(o), 0))}</td><td class="acts">${act('viewShop', s.id, 'eye')}${act('editShop', s.id, 'pen')}${act('delShop', s.id, 'trash', 'danger')}</td></tr>`; })];
  },
  orders() {
    return [`<div class="head"><h2>Orders</h2><button class="btn" data-act="newOrder"><i class="fa-solid fa-plus"></i> Create order</button></div>` +
    table('orders', ['Order ID', 'Shop', 'Date', 'Total', 'Payment', 'Status', 'Actions'], [...db.orders].reverse(), o => `<tr><td>${o.id}</td><td>${esc(shop(o.shop)?.name)}</td><td>${o.date}</td><td>${money(o.total)}</td><td>${payBadge(payStatus(o))}</td>
      <td><select data-os="${o.id}">${['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td><td class="acts">${act('invoice', o.id, 'file-invoice')}${act('delOrder', o.id, 'trash', 'danger')}</td></tr>`)];
  },
  distribution() {
    const hist = db.deliveries.filter(d => d.status === 'Delivered').length;
    return [`<div class="head"><h2>Distribution</h2><span class="mut">${hist} delivered · ${db.deliveries.length - hist} in progress</span></div>` +
    table('dist', ['Order', 'Shop', 'Delivery person', 'Contact', 'Date', 'Status', 'Update'], [...db.deliveries].reverse(), d => { const o = order(d.order); return `<tr><td>${d.order}</td><td>${esc(shop(o?.shop)?.name)}</td><td>${esc(d.staff)}</td><td>${esc(d.phone)}</td><td>${d.date || '—'}</td><td>${badge(d.status, d.status === 'Delivered' ? 'ok' : d.status === 'Failed' ? 'bad' : 'warn')}</td><td>${act('editDel', d.id, 'pen')}</td></tr>`; })];
  },
  invoices() {
    return [`<div class="head"><h2>Billing &amp; Invoices</h2></div>` + table('inv', ['Invoice', 'Shop', 'Date', 'Amount', 'Payment', 'Actions'], [...db.orders].reverse(), o => `<tr><td>INV-${o.id.slice(4)}</td><td>${esc(shop(o.shop)?.name)}</td><td>${o.date}</td><td>${money(o.total)}</td><td>${payBadge(payStatus(o))}</td><td>${act('invoice', o.id, 'eye')}</td></tr>`)];
  },
  payments() {
    const sw = db.shops.map(s => { const os = live().filter(o => o.shop === s.id); const b = os.reduce((a, o) => a + o.total, 0), p = os.reduce((a, o) => a + paid(o), 0); return { id: s.id, name: s.name, b, p, d: b - p }; });
    return [`<div class="head"><h2>Payments</h2><button class="btn" data-act="addPayment"><i class="fa-solid fa-plus"></i> Record payment</button></div>
    <div class="stats"><div class="stat"><i class="fa-solid fa-circle-check"></i><div><b>${money(db.payments.reduce((a, p) => a + p.amount, 0))}</b><span>Total paid</span></div></div><div class="stat"><i class="fa-solid fa-clock"></i><div><b>${money(live().reduce((a, o) => a + due(o), 0))}</b><span>Pending amount</span></div></div></div>
    <div class="card"><h3>Shop-wise payment report</h3><div class="tw"><table><thead><tr><th>Shop</th><th>Billed</th><th>Paid</th><th>Pending</th></tr></thead><tbody>${sw.map(s => `<tr><td>${esc(s.name)}</td><td>${money(s.b)}</td><td>${money(s.p)}</td><td>${money(s.d)}</td></tr>`).join('')}</tbody></table></div></div>
    <h3 style="margin-bottom:10px">Payment history</h3>` + table('pay', ['ID', 'Order', 'Shop', 'Method', 'Amount', 'Date'], [...db.payments].reverse(), p => `<tr><td>${p.id}</td><td>${p.order}</td><td>${esc(shop(p.shop)?.name)}</td><td>${p.method}</td><td>${money(p.amount)}</td><td>${p.date}</td></tr>`)];
  },
  reports() {
    const pend = live().filter(o => due(o) > 0);
    return [`<div class="head"><h2>Reports &amp; Analytics</h2><div class="tabs">${['Daily', 'Weekly', 'Monthly'].map(t => `<button class="btn ${st.period === t ? '' : 'ghost'} sm" data-act="period" data-id="${t}">${t}</button>`).join('')}</div></div>
    <div class="cols"><div class="card"><h3>${st.period} sales report</h3><div class="chartbox"><canvas id="r1"></canvas></div></div><div class="card"><h3>Product-wise sales</h3><div class="chartbox"><canvas id="r2"></canvas></div></div></div>
    <div class="cols"><div class="card"><h3>Shop-wise sales</h3><div class="chartbox"><canvas id="r3"></canvas></div></div>
    <div class="card"><h3>Distribution report</h3><ul class="list">${['Pending', 'Assigned', 'Out for Delivery', 'Delivered', 'Failed'].map(s => `<li>${s}<b>${db.deliveries.filter(d => d.status === s).length}</b></li>`).join('')}</ul></div></div>
    <div class="card"><h3>Pending payment report</h3><div class="tw"><table><tbody>${pend.map(o => `<tr><td>${o.id}</td><td>${esc(shop(o.shop)?.name)}</td><td>${o.date}</td><td>${money(due(o))}</td></tr>`).join('') || '<tr><td class="empty">No pending payments.</td></tr>'}</tbody></table></div></div>
    <div class="card"><h3>Stock report</h3><div class="tw"><table><tbody>${db.products.map(p => `<tr><td>${esc(p.name)}</td><td>${p.stock} units</td><td>${money(p.stock * p.buy)} value</td><td>${p.stock <= p.min ? badge('Low', 'bad') : badge('OK', 'ok')}</td></tr>`).join('')}</tbody></table></div></div>`,
    () => {
      const L = live(), len = st.period === 'Daily' ? 10 : st.period === 'Weekly' ? 10 : 7;
      const key = o => st.period === 'Monthly' ? o.date.slice(0, 7) : st.period === 'Weekly' ? 'W-' + Math.floor((new Date(today()) - new Date(o.date)) / 6048e5) : o.date;
      const m = sumBy(L, key, o => o.total), k = Object.keys(m).sort().slice(-len);
      chart('r1', 'line', k, k.map(x => m[x]), 'Sales ₹');
      const pm = {}; L.forEach(o => o.items.forEach(i => pm[prod(i.pid)?.name] = (pm[prod(i.pid)?.name] || 0) + i.qty * i.price));
      chart('r2', 'doughnut', Object.keys(pm), Object.values(pm), 'Sales');
      const sm = sumBy(L, o => shop(o.shop)?.name, o => o.total); chart('r3', 'bar', Object.keys(sm), Object.values(sm), 'Sales ₹', '#0b2a5b');
    }];
  },
  search() {
    const q = st.gq.toLowerCase(), hit = a => a.filter(x => JSON.stringify({ ...x, img: 0 }).toLowerCase().includes(q));
    const sec = (t, rows, fn) => `<div class="card"><h3>${t} (${rows.length})</h3><ul class="list">${rows.map(fn).join('') || '<li class="mut">No matches</li>'}</ul></div>`;
    return [`<div class="head"><h2>Search results for “${esc(st.gq)}”</h2></div>` + sec('Products', hit(db.products), p => `<li>${esc(p.name)}<span>${money(p.sell)}</span></li>`) + sec('Shops', hit(db.shops), s => `<li>${esc(s.name)}<span>${esc(s.area)}</span></li>`) + sec('Orders', hit(db.orders), o => `<li>${o.id} · ${esc(shop(o.shop)?.name)}<span>${money(o.total)}</span></li>`)];
  }
};

/* ---------- Render & routing ---------- */
function render() {
  const r = (location.hash.slice(1) || 'dashboard'), name = VIEWS[r] ? r : 'dashboard';
  charts.forEach(c => c.destroy()); charts = [];
  const [html, after] = VIEWS[name]();
  $('#view').innerHTML = html;
  $('#nav').innerHTML = NAV.map(n => `<a class="navlink ${n[0] === name ? 'active' : ''}" href="#${n[0]}"><i class="fa-solid fa-${n[2]}"></i> ${n[1]}</a>`).join('');
  const n = lowStock().length; $('#bell').textContent = n; $('#bell').style.display = n ? '' : 'none';
  $('#uname').textContent = db.user.name; $('#avatar').textContent = db.user.name[0].toUpperCase();
  $('#sidebar').classList.remove('open'); after && after();
}
window.addEventListener('hashchange', render);

/* ---------- Order creation ---------- */
function orderForm() {
  if (!db.shops.length || !db.products.length) return toast('Add at least one shop and one product first', 'err');
  modal('Create order', `<form id="of" novalidate><label>Shop<select id="oShop">${db.shops.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
  <div id="lines"></div><button type="button" class="btn ghost sm" id="addLine">+ Add product</button>
  <div class="grid2" style="margin-top:14px"><label>Discount %<input id="oDisc" type="number" min="0" max="100" value="0"></label><label>Delivery charges ₹<input id="oDel" type="number" min="0" value="0"></label>
  <label>Payment<select id="oPay"><option>Credit / Due</option><option>Cash</option><option>UPI</option><option>Online</option></select></label><label>Order date<input id="oDate" type="date" value="${today()}"></label></div>
  <h3 id="oTotal"></h3><small class="err" id="oErr"></small><div class="row end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Confirm order</button></div></form>`, true);
  const calc = () => { let sub = 0; $$('.line').forEach(l => { const p = prod($('select', l).value), q = +$('input', l).value || 0; $('.lp', l).textContent = money(p.sell * q); sub += p.sell * q; });
    const t = Math.round(sub * (1 - (+$('#oDisc').value || 0) / 100) + (+$('#oDel').value || 0)); $('#oTotal').textContent = `Total: ${money(t)} (subtotal ${money(sub)})`; return { sub, t }; };
  const addLine = () => { const d = document.createElement('div'); d.className = 'line'; d.innerHTML = `<select>${db.products.map(p => `<option value="${p.id}">${esc(p.name)} (${p.stock} in stock)</option>`).join('')}</select><input type="number" min="1" value="1"><span class="lp"></span><button type="button" class="icon">✕</button>`; $('button', d).onclick = () => { d.remove(); calc(); }; $('#lines').append(d); calc(); };
  addLine(); $('#addLine').onclick = addLine; $('#of').oninput = calc;
  $('#of').onsubmit = e => {
    e.preventDefault(); const want = {}, er = $('#oErr'); er.textContent = '';
    $$('.line').forEach(l => { const id = $('select', l).value; want[id] = (want[id] || 0) + (+$('input', l).value || 0); });
    const ids = Object.keys(want); if (!ids.length) return er.textContent = 'Add at least one product.';
    for (const id of ids) { if (want[id] < 1) return er.textContent = 'Quantity must be at least 1.'; if (want[id] > prod(id).stock) return er.textContent = `Only ${prod(id).stock} units of ${prod(id).name} in stock.`; }
    const disc = +$('#oDisc').value || 0; if (disc < 0 || disc > 100) return er.textContent = 'Discount must be 0–100%.';
    const { t } = calc(), id = 'ORD-' + db.n++, method = $('#oPay').value;
    ids.forEach(i => prod(i).stock -= want[i]); // stock reduction on confirmation
    const o = { id, shop: $('#oShop').value, date: $('#oDate').value || today(), items: ids.map(i => ({ pid: i, qty: want[i], price: prod(i).sell })), disc, del: +$('#oDel').value || 0, total: t, status: 'Pending' };
    db.orders.push(o); db.deliveries.push({ id: 'DEL-' + id, order: id, staff: 'Unassigned', phone: '', date: '', status: 'Pending' });
    if (!method.startsWith('Credit')) db.payments.push({ id: 'PAY-' + db.n++, order: id, shop: o.shop, method, amount: t, date: o.date });
    log(`Order ${id} created for ${shop(o.shop).name}`); save(); closeModal(); render(); toast('Order created: ' + id);
  };
}

/* ---------- Invoice ---------- */
function showInvoice(id) {
  const o = order(id), s = shop(o.shop), sub = o.items.reduce((a, i) => a + i.qty * i.price, 0), dv = Math.round(sub * o.disc / 100);
  modal('Invoice', `<div id="invoice" class="inv"><div class="row"><div><h2>${COMPANY.name}</h2><div>${COMPANY.addr}<br>${COMPANY.phone}<br>${COMPANY.gst}</div></div><div style="text-align:right"><h3>INVOICE</h3>No: INV-${id.slice(4)}<br>Date: ${o.date}<br>Status: ${payStatus(o)}</div></div>
  <div style="margin-bottom:12px"><b>Bill to:</b> ${esc(s.name)}<br>${esc(s.owner)} · ${esc(s.mobile)}<br>${esc(s.addr)}, ${esc(s.area)}</div>
  <table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>${o.items.map(i => `<tr><td>${esc(prod(i.pid)?.name || 'Deleted product')}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.qty * i.price)}</td></tr>`).join('')}</tbody></table>
  <div class="tot"><div><span>Subtotal</span><span>${money(sub)}</span></div><div><span>Discount (${o.disc}%)</span><span>-${money(dv)}</span></div><div><span>Delivery</span><span>${money(o.del)}</span></div><div><b>Grand total</b><b>${money(o.total)}</b></div><div><span>Paid</span><span>${money(paid(o))}</span></div><div><span>Balance due</span><span>${money(due(o))}</span></div></div></div>
  <div class="row end"><button class="btn ghost" data-act="print"><i class="fa-solid fa-print"></i> Print</button><button class="btn" data-act="print"><i class="fa-solid fa-file-pdf"></i> Download PDF</button></div>`, true);
}

/* ---------- Actions (event delegation) ---------- */
const PROD_F = () => [{ k: 'name', l: 'Product name', req: 1 }, { k: 'sku', l: 'Product ID / SKU', req: 1 }, { k: 'cat', l: 'Category', type: 'select', o: db.categories }, { k: 'buy', l: 'Purchase price ₹', type: 'number', req: 1 }, { k: 'sell', l: 'Selling price ₹', type: 'number', req: 1 }, { k: 'stock', l: 'Available stock', type: 'number', req: 1 }, { k: 'min', l: 'Minimum stock alert', type: 'number', req: 1 }, { k: 'desc', l: 'Description', type: 'textarea' }, { k: 'img', l: 'Product image', type: 'file' }];
const SHOP_F = [{ k: 'name', l: 'Shop name', req: 1 }, { k: 'owner', l: 'Owner name', req: 1 }, { k: 'mobile', l: 'Mobile number', req: 1, pat: /^\d{10}$/, msg: 'Enter a 10-digit number' }, { k: 'wa', l: 'WhatsApp number', pat: /^\d{10}$/, msg: 'Enter a 10-digit number' }, { k: 'addr', l: 'Shop address', req: 1 }, { k: 'area', l: 'Area / location', req: 1 }, { k: 'reg', l: 'Registration date', type: 'date', req: 1 }];
function saveEntity(list, o, id, label, name) {
  if (id) Object.assign(list.find(x => x.id === id), o); else list.push({ id: uid(label[0]), ...o });
  log(`${id ? 'Updated' : 'Added'} ${label}: ${name}`); save(); closeModal(); render(); toast(`${label[0].toUpperCase() + label.slice(1)} ${id ? 'updated' : 'added'}`);
}
const ACT = {
  addProduct() { formModal('Add product', PROD_F(), { cat: db.categories[0], stock: 0, min: 10 }, o => { if (db.products.some(p => p.sku === o.sku)) return toast('SKU already exists', 'err'); saveEntity(db.products, o, null, 'product', o.name); }); },
  editProduct(id) { formModal('Edit product', PROD_F(), prod(id), o => saveEntity(db.products, o, id, 'product', o.name)); },
  delProduct(id) { confirmBox(`Delete ${esc(prod(id).name)}?`, () => { log('Deleted product ' + prod(id).name); db.products = db.products.filter(p => p.id !== id); save(); render(); toast('Product deleted'); }); },
  cats() {
    const draw = () => { $('#catList').innerHTML = db.categories.map(c => `<li>${esc(c)}<button class="btn danger sm" data-c="${esc(c)}">Delete</button></li>`).join(''); $$('#catList button').forEach(b => b.onclick = () => { if (db.products.some(p => p.cat === b.dataset.c)) return toast('Category is in use by products', 'err'); db.categories = db.categories.filter(c => c !== b.dataset.c); save(); draw(); render(); }); };
    modal('Product categories', `<ul class="list" id="catList"></ul><div class="row"><input id="newCat" placeholder="New category" style="flex:1"><button class="btn" id="addCat">Add</button></div>`); draw();
    $('#addCat').onclick = () => { const v = $('#newCat').value.trim(); if (!v || db.categories.includes(v)) return toast('Enter a unique category name', 'err'); db.categories.push(v); save(); $('#newCat').value = ''; draw(); render(); };
  },
  addShop() { formModal('Add shop', SHOP_F, { reg: today() }, o => saveEntity(db.shops, o, null, 'shop', o.name)); },
  editShop(id) { formModal('Edit shop', SHOP_F, shop(id), o => saveEntity(db.shops, o, id, 'shop', o.name)); },
  delShop(id) { confirmBox(`Delete ${esc(shop(id).name)}? Its orders will remain in history.`, () => { db.shops = db.shops.filter(s => s.id !== id); save(); render(); toast('Shop deleted'); }); },
  viewShop(id) { const s = shop(id), os = db.orders.filter(o => o.shop === id);
    modal(esc(s.name), `<p><b>Owner:</b> ${esc(s.owner)}<br><b>Mobile:</b> ${esc(s.mobile)} · <b>WhatsApp:</b> ${esc(s.wa || '—')}<br><b>Address:</b> ${esc(s.addr)}, ${esc(s.area)}<br><b>Registered:</b> ${s.reg}</p><h3 style="margin:14px 0 6px">Orders (${os.length})</h3><ul class="list">${os.map(o => `<li>${o.id} · ${o.date}<span>${money(o.total)} ${payBadge(payStatus(o))}</span></li>`).join('') || '<li class="mut">No orders yet</li>'}</ul>`); },
  newOrder: orderForm,
  delOrder(id) { confirmBox(`Delete order ${id}? Stock will be restored.`, () => { const o = order(id); if (o.status !== 'Cancelled') o.items.forEach(i => { const p = prod(i.pid); if (p) p.stock += i.qty; });
    db.orders = db.orders.filter(x => x.id !== id); db.payments = db.payments.filter(p => p.order !== id); db.deliveries = db.deliveries.filter(d => d.order !== id); log('Deleted order ' + id); save(); render(); toast('Order deleted'); }); },
  invoice: showInvoice,
  print() { window.print(); }, // use "Save as PDF" in the print dialog to download a PDF
  editDel(id) { const d = db.deliveries.find(x => x.id === id);
    formModal('Update delivery · ' + d.order, [{ k: 'staff', l: 'Delivery person name', req: 1 }, { k: 'phone', l: 'Contact number', req: 1, pat: /^\d{10}$/, msg: 'Enter a 10-digit number' }, { k: 'date', l: 'Delivery date', type: 'date', req: 1 }, { k: 'status', l: 'Status', type: 'select', o: ['Pending', 'Assigned', 'Out for Delivery', 'Delivered', 'Failed'] }], d, o => {
      Object.assign(d, o); const ord = order(d.order); if (o.status === 'Delivered') ord.status = 'Delivered'; else if (o.status === 'Out for Delivery') ord.status = 'Shipped';
      log(`Delivery ${d.order} → ${o.status}`); save(); closeModal(); render(); toast('Delivery updated'); }); },
  addPayment() { const open = live().filter(o => due(o) > 0); if (!open.length) return toast('No pending payments', 'err');
    formModal('Record payment', [{ k: 'order', l: 'Order', type: 'select', o: open.map(o => [o.id, `${o.id} · ${shop(o.shop)?.name} · due ${money(due(o))}`]) }, { k: 'method', l: 'Method', type: 'select', o: ['Cash', 'UPI', 'Online'] }, { k: 'amount', l: 'Amount ₹', type: 'number', req: 1 }, { k: 'date', l: 'Payment date', type: 'date', req: 1 }], { date: today() }, o => {
      const ord = order(o.order); if (o.amount <= 0) return toast('Enter an amount above 0', 'err'); if (o.amount > due(ord)) return toast('Amount exceeds the pending balance', 'err');
      db.payments.push({ id: 'PAY-' + db.n++, order: ord.id, shop: ord.shop, method: o.method, amount: o.amount, date: o.date }); log(`Payment ${money(o.amount)} for ${ord.id}`); save(); closeModal(); render(); toast('Payment recorded'); }); },
  period(id) { st.period = id; render(); },
  alerts() { modal('Low stock alerts', `<ul class="list">${lowStock().map(p => `<li>${esc(p.name)}${badge(p.stock + ' / min ' + p.min, 'bad')}</li>`).join('') || '<li class="mut">No alerts.</li>'}</ul>`); },
  theme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('distrohub_theme', t); render(); },
  menu() { $('#sidebar').classList.toggle('open'); },
  profile() { formModal('User profile', [{ k: 'name', l: 'Name', req: 1 }, { k: 'email', l: 'Email', req: 1, pat: /^\S+@\S+\.\S+$/, msg: 'Enter a valid email' }], db.user, o => { db.user = o; save(); closeModal(); render(); toast('Profile saved'); }); },
  logout() { localStorage.removeItem('distrohub_in'); $('#login').classList.add('show'); }
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act],[data-close],[data-pg]'); if (!t) return;
  if ('close' in t.dataset) return closeModal();
  if (t.dataset.pg) { st.page[t.dataset.pg] += +t.dataset.d; return render(); }
  ACT[t.dataset.act]?.(t.dataset.id);
});
document.addEventListener('input', e => { // table search
  if (e.target.dataset.t) { st.q[e.target.dataset.t] = e.target.value; st.page[e.target.dataset.t] = 1; render(); const i = $(`[data-t=${e.target.dataset.t}]`); i.focus(); i.setSelectionRange(99, 99); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'catFilter') { st.cat = e.target.value; render(); }
  if (e.target.dataset.os) { // order status change (restores stock on cancel)
    const o = order(e.target.dataset.os), v = e.target.value;
    if (v === 'Cancelled' && o.status !== 'Cancelled') o.items.forEach(i => { const p = prod(i.pid); if (p) p.stock += i.qty; });
    if (o.status === 'Cancelled' && v !== 'Cancelled') { if (o.items.some(i => (prod(i.pid)?.stock ?? 0) < i.qty)) { toast('Not enough stock to reopen this order', 'err'); return render(); } o.items.forEach(i => prod(i.pid).stock -= i.qty); }
    o.status = v; const d = db.deliveries.find(x => x.order === o.id); if (d && v === 'Delivered') d.status = 'Delivered';
    log(`Order ${o.id} → ${v}`); save(); render(); toast('Order status updated');
  }
});
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
$('#gsearch').addEventListener('input', e => { st.gq = e.target.value.trim(); if (st.gq.length > 1) { location.hash === '#search' ? render() : location.hash = 'search'; } else if (location.hash === '#search') location.hash = 'dashboard'; });
$('#loginForm').addEventListener('submit', e => {
  e.preventDefault(); const em = $('#lEmail').value.trim(), pw = $('#lPass').value;
  if (!/^\S+@\S+\.\S+$/.test(em)) return $('#lErr').textContent = 'Enter a valid email address.';
  if (pw.length < 4) return $('#lErr').textContent = 'Password must be at least 4 characters.';
  localStorage.setItem('distrohub_in', '1'); $('#lErr').textContent = ''; $('#login').classList.remove('show'); toast('Welcome back, ' + db.user.name);
});

/* ---------- Init ---------- */
document.documentElement.dataset.theme = localStorage.getItem('distrohub_theme') || 'light';
load(); render();
if (!localStorage.getItem('distrohub_in')) $('#login').classList.add('show');