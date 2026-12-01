/* Luvia POS — noyau : API, authentification, routage, barre d'outils, panier */
const API = '/api/pos/v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
let token = localStorage.getItem('luvia_pos_token') || '', me = null;
const VIEWS = {};

async function api(path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) } });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && token && path !== '/auth/login') { logout(); throw Error('Session expirée. Reconnectez-vous.'); }
  if (!r.ok) throw Error(d.error || 'Erreur serveur');
  return d;
}
const send = (path, body, method = 'POST') => api(path, { method, body: JSON.stringify(body || {}) });
const money = (v, c = 'USD') => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 }).format(+v || 0);
const moneyR = (v, c = 'USD') => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(+v || 0);
const day = v => v ? new Date(v).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const ago = v => Math.max(0, Math.floor((Date.now() - new Date(v)) / 864e5));
const ymd = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); }
const empty = (t, s) => `<div class="empty"><b>${esc(t)}</b>${esc(s || '')}</div>`;
const table = (head, rows, none) => rows.length
  ? `<div class="tablewrap"><table><thead><tr>${head.map(h => `<th class="${h[1] || ''}">${esc(h[0])}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : `<div class="tablewrap">${none}</div>`;
const stars = n => `<span class="stars" title="${n} étoiles">${Array.from({ length: Math.round(n) }, () => ic('star', 12)).join('')}</span>`;

/* ---------- formulaire en dialogue ---------- */
function ask(title, fields, onSubmit, cta = 'Enregistrer') {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${fields.map(f => `<label>${esc(f.l)}${f.opts
    ? `<select name="${f.n}">${f.opts.map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select>`
    : `<input name="${f.n}" type="${f.t || 'text'}" ${f.req ? 'required' : ''} ${f.step ? `step="${f.step}"` : ''} value="${esc(f.v ?? '')}">`}</label>`).join('')}
    <p class="error" id="dlg-error" role="alert"></p><menu><button type="button" class="btn" value="x">Annuler</button><button class="btn solid">${esc(cta)}</button></menu></form>`;
  d.querySelector('[value=x]').onclick = () => d.close();
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    try { await onSubmit(Object.fromEntries(new FormData(e.target))); d.close(); } catch (x) { $('#dlg-error').textContent = x.message; }
  };
  d.showModal();
}

/* ---------- authentification ---------- */
function enter(u) {
  me = u; $('#auth').hidden = true; $('#app').hidden = false;
  $('#org').textContent = u.organization_name || ''; $('#user').textContent = u.full_name || '';
  buildDock(); renderCartBtn(); route();
}
function logout() { token = ''; localStorage.removeItem('luvia_pos_token'); sessionStorage.removeItem('luvia_cart'); me = null; $('#app').hidden = true; $('#auth').hidden = false; closePop(); showAuthPanel('login'); }
function showAuthPanel(name) {
  ['login','register','forgot','reset'].forEach(id => { const el=$('#auth-'+id+'-panel'); if(el) el.hidden=id!==name; });
  $('#auth').classList.toggle('auth-register-mode',name==='register');
}
$('#login').onsubmit = async e => {
  e.preventDefault(); const b = $('#login-btn'); $('#auth-error').textContent = ''; b.disabled = true; b.firstElementChild.textContent = 'Connexion…';
  try { const d = await send('/auth/login', Object.fromEntries(new FormData(e.target))); token = d.token; localStorage.setItem('luvia_pos_token', token); enter(d.user); }
  catch (x) { $('#auth-error').textContent = x.message === 'Invalid credentials' ? 'Identifiant, e-mail ou mot de passe incorrect.' : x.message; }
  finally { b.disabled = false; b.firstElementChild.textContent = 'Se connecter'; }
};
$('#show-register').onclick=()=>showAuthPanel('register');
$('#show-login').onclick=()=>showAuthPanel('login');
$('#show-forgot').onclick=()=>{ $('#forgot-message').textContent=''; showAuthPanel('forgot'); };
$('#back-to-login').onclick=()=>showAuthPanel('login');
$('#register [name="organizationName"]').addEventListener('input',e=>{
 const slug=$('#register [name="slug"]'); if(slug.dataset.edited) return;
 slug.value=e.target.value.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
});
$('#register [name="slug"]').addEventListener('input',e=>{e.target.dataset.edited='1';e.target.value=e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,'').replace(/-+/g,'-').replace(/^-|-$/g,'');});
$('#register').onsubmit=async e=>{
 e.preventDefault(); const b=$('#register-btn'); const error=$('#register-error'); error.textContent='';
 const body=Object.fromEntries(new FormData(e.target)); b.disabled=true; b.firstElementChild.textContent='Création…';
 try { const d=await send('/auth/register',body); token=d.token; localStorage.setItem('luvia_pos_token',token); history.replaceState(null,'',location.pathname); enter(d.user); }
 catch(x){error.textContent=x.message;}
 finally{b.disabled=false;b.firstElementChild.textContent='Créer mon espace';}
};
$('#forgot').onsubmit=async e=>{
 e.preventDefault(); const b=$('#forgot-btn'),msg=$('#forgot-message'); msg.textContent=''; b.disabled=true; b.firstElementChild.textContent='Envoi…';
 try { const d=await send('/auth/forgot-password',Object.fromEntries(new FormData(e.target))); msg.textContent=d.message||'Si le compte existe, un lien de réinitialisation vient d’être envoyé.'; }
 catch(x){msg.textContent=x.message;}
 finally{b.disabled=false;b.firstElementChild.textContent='Envoyer le lien de réinitialisation';}
};
const resetToken=new URLSearchParams(location.search).get('reset');
if(resetToken){showAuthPanel('reset');}
$('#reset-password').onsubmit=async e=>{
 e.preventDefault(); const b=$('#reset-btn'),msg=$('#reset-message'),data=Object.fromEntries(new FormData(e.target)); msg.textContent='';
 if(data.password!==data.confirmPassword){msg.textContent='Les deux mots de passe ne correspondent pas.';return;}
 b.disabled=true;b.firstElementChild.textContent='Enregistrement…';
 try{await send('/auth/reset-password',{token:resetToken,password:data.password});history.replaceState(null,'',location.pathname);e.target.reset();msg.textContent='Mot de passe modifié. Vous pouvez maintenant vous connecter.';showAuthPanel('login');$('#auth-error').textContent='Votre mot de passe a été mis à jour.';}
 catch(x){msg.textContent=x.message;}
 finally{b.disabled=false;b.firstElementChild.textContent='Enregistrer le nouveau mot de passe';}
};
$$('[data-soon]').forEach(a => a.onclick = e => e.preventDefault());

/* ---------- routage ---------- */
const go = r => { location.hash = '#/' + r; };
const NAV = { dashboard: 'dashboard', search: 'search', crm: 'management', historique: 'management', drive: 'management', devis: 'management', factures: 'management', settings: 'settings' };
async function route() {
  if (!me) return;
  const [, name = 'dashboard', arg, extra] = location.hash.split('/');
  const key = VIEWS[name] ? name : 'dashboard', v = $('#view');
  $$('.dk').forEach(b => b.classList.toggle('on', b.dataset.id === NAV[key]));
  closePanel(); closePop(); document.body.classList.remove('has-results');
  v.className = 'view' + (key === 'search' ? ' map' : ''); v.style.animation = 'none'; void v.offsetWidth; v.style.animation = '';
  if (key !== 'search' && window.S && window.S.map) { window.S.map.remove(); window.S.map = null; }
  document.title = 'Luvia POS';
  try { await VIEWS[key](v, arg, extra); } catch (x) { v.innerHTML = empty('Impossible de charger cette page', x.message); }
}
window.addEventListener('hashchange', route);
function closePanel() { const p = $('#panel'); p.hidden = true; p.innerHTML = ''; }

/* ---------- barre d'outils ---------- */
const DOCK = [
  { id: 'dashboard', icon: 'dashboard', label: 'Tableau de bord', to: 'dashboard' },
  { id: 'search', icon: 'search', label: 'Recherche', title: 'Rechercher', items: [
    { icon: 'plane', t: 'Vols', d: 'Billets en temps réel', to: 'search/flight' },
    { icon: 'hotel', t: 'Hôtels', d: 'Disponibilités et tarifs', to: 'search/hotel' },
    { icon: 'shield', t: 'Assurance', d: 'Voyage et annulation', soon: 1 },
    { icon: 'visa', t: 'Visa', d: 'Dossiers et formalités', soon: 1 },
    { icon: 'car', t: 'Voiture', d: 'Location et transferts', soon: 1 },
    { icon: 'compass', t: 'Expériences', d: 'Activités et excursions', soon: 1 }] },
  { id: 'management', icon: 'briefcase', label: 'Gestion', title: 'Gestion', items: [
    { icon: 'users', t: 'CRM', d: 'Clients et voyageurs', to: 'crm' },
    { icon: 'history', t: 'Historique', d: 'Dossiers et paiements', to: 'historique' },
    { icon: 'folder', t: 'Drive', d: 'Documents des dossiers', soon: 1 },
    { icon: 'clipboard', t: 'Devis', d: 'Propositions clients', to: 'devis' },
    { icon: 'receipt', t: 'Factures', d: 'Factures émises', to: 'factures' }] },
  { id: 'comm', icon: 'chat', label: 'Communication', title: 'Communication', items: [
    { icon: 'sparkles', t: 'Luvia AI', d: 'Assistant de l\'agence', soon: 1 },
    { icon: 'lifebuoy', t: 'Support', d: 'Aide et contact', soon: 1 },
    { icon: 'mail', t: 'Mail', d: 'Messagerie clients', soon: 1 }] },
  { sep: 1 },
  { id: 'settings', icon: 'settings', label: 'Paramètres', to: 'settings' }
];
function buildDock() {
  $('#dock').innerHTML = DOCK.map(d => d.sep ? '<i class="sep"></i>' : `<button class="dk" data-id="${d.id}" data-label="${d.label}" ${d.items ? 'data-pop="1" aria-haspopup="menu"' : ''} aria-label="${d.label}">${ic(d.icon, 24)}</button>`).join('');
  $$('.dk').forEach(b => {
    const d = DOCK.find(x => x.id === b.dataset.id);
    if (d.items) {
      b.onmouseenter = () => openPop(b, d); b.onmouseleave = schedulePopClose;
      b.onfocus = () => { if (b.matches(':focus-visible')) openPop(b, d); };
      b.onclick = () => ($('#pop').classList.contains('open') && popFor === b) ? closePop() : openPop(b, d);
    } else b.onclick = () => go(d.to);
  });
}
let popFor = null, popTimer;
function openPop(btn, d) {
  clearTimeout(popTimer); const p = $('#pop'); popFor = btn; $$('.dk').forEach(x => x.classList.toggle('hot', x === btn));
  p.innerHTML = `<h3>${esc(d.title)}</h3>` + d.items.map((i, n) => `<button class="pi ${i.soon ? 'soon' : ''}" role="menuitem" data-n="${n}"><span class="ico">${ic(i.icon, 19)}</span><span><b>${i.t}</b><small>${i.d}</small></span>${i.soon ? '<em>Bientôt</em>' : ''}</button>`).join('');
  p.hidden = false; const r = btn.getBoundingClientRect(), w = 300;
  p.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + 'px';
  requestAnimationFrame(() => p.classList.add('open'));
  $$('.pi', p).forEach(b => b.onclick = () => { const i = d.items[b.dataset.n]; if (i.soon) return toast(i.t + ' : bientôt disponible'); closePop(); go(i.to); });
}
function schedulePopClose() { clearTimeout(popTimer); popTimer = setTimeout(closePop, 240); }
function closePop() { const p = $('#pop'); p.classList.remove('open'); $$('.dk').forEach(x => x.classList.remove('hot')); popFor = null; setTimeout(() => { if (!p.classList.contains('open')) p.hidden = true; }, 260); }
$('#pop').onmouseenter = () => clearTimeout(popTimer); $('#pop').onmouseleave = schedulePopClose;
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); closePanel(); $('#cartpanel').hidden = true; } });
document.addEventListener('click', e => { if (!e.target.closest('#pop,.dk')) closePop(); });

/* ---------- panier (dossier en cours de composition) ---------- */
const cart = { items: JSON.parse(sessionStorage.getItem('luvia_cart') || '[]') };
const saveCart = () => { sessionStorage.setItem('luvia_cart', JSON.stringify(cart.items)); renderCartBtn(); };
function renderCartBtn() { const b = $('#cartbtn'); b.dataset.n = cart.items.length; b.innerHTML = `${ic('bag', 18)}Dossier en cours<i>${cart.items.length}</i>`; b.onclick = openCart; }
function addToCart(item) {
  if (cart.items.length && cart.items[0].currency !== item.currency) return toast('Une seule devise par dossier : videz le dossier en cours.');
  cart.items.push({ ...item, key: Math.random().toString(36).slice(2) }); saveCart(); toast('Ajouté au dossier'); if (!$('#cartpanel').hidden) openCart();
}
let customersCache = null;
async function openCart() {
  const p = $('#cartpanel'); p.hidden = false; closePanel();
  if (!customersCache) customersCache = (await api('/customers')).data;
  const cur = cart.items[0]?.currency || 'USD', sub = cart.items.reduce((s, i) => s + (+i.price || 0), 0);
  p.innerHTML = `<header><div><h1>Dossier en cours</h1><span class="hint" style="margin:0">${cart.items.length} prestation${cart.items.length > 1 ? 's' : ''}</span></div><button class="iconbtn" id="cx" aria-label="Fermer">${ic('x', 18)}</button></header>
  ${cart.items.length ? '' : empty('Le dossier est vide', 'Ajoutez un vol ou un hôtel depuis la recherche.')}
  <label>Client<select id="cust"><option value="">Choisir un client…</option>${customersCache.map(c => `<option value="${c.id}" ${cart.customerId === c.id ? 'selected' : ''}>${esc(c.first_name + ' ' + c.last_name)}</option>`).join('')}</select></label>
  <button class="btn small" id="newc">${ic('plus', 15)}Nouveau client</button>
  <section>${cart.items.map(i => `<div class="cartrow"><div><b>${esc(i.title)}</b><small>${esc(i.detail || '')}</small><small>Prix fournisseur : ${money(i.cost, i.currency)}</small></div><div style="text-align:right"><input data-k="${i.key}" type="number" min="0" step=".01" value="${i.price}" aria-label="Prix de vente"><button class="link" data-rm="${i.key}">Retirer</button></div></div>`).join('')}</section>
  <label style="margin-top:16px">Frais d'agence (${cur})<input id="fee" type="number" min="0" step=".01" value="${cart.fee || 0}"></label>
  <dl class="kv"><dt>Prestations</dt><dd>${money(sub, cur)}</dd><dt class="tot">Total</dt><dd class="tot" id="ctot">${money(sub + (+cart.fee || 0), cur)}</dd></dl>
  <div class="actions"><button class="btn solid" id="mk" ${cart.items.length ? '' : 'disabled'}>Créer le dossier</button><button class="btn" id="clr">Vider</button></div>
  <p class="hint">Le prix de vente est modifiable : la différence avec le prix fournisseur forme votre marge. Le paiement s'enregistre ensuite dans le dossier.</p>`;
  $('#cx').onclick = () => { p.hidden = true; };
  $('#cust').onchange = e => { cart.customerId = e.target.value; };
  $('#fee').oninput = e => { cart.fee = +e.target.value || 0; $('#ctot').textContent = money(sub + cart.fee, cur); };
  $$('[data-k]', p).forEach(i => i.onchange = () => { cart.items.find(x => x.key === i.dataset.k).price = Math.max(0, +i.value || 0); saveCart(); openCart(); });
  $$('[data-rm]', p).forEach(b => b.onclick = () => { cart.items = cart.items.filter(x => x.key !== b.dataset.rm); saveCart(); openCart(); });
  $('#clr').onclick = () => { cart.items = []; cart.fee = 0; saveCart(); p.hidden = true; };
  $('#newc').onclick = () => ask('Nouveau client', [{ n: 'firstName', l: 'Prénom', req: 1 }, { n: 'lastName', l: 'Nom', req: 1 }, { n: 'phone', l: 'Téléphone / WhatsApp' }, { n: 'email', l: 'E-mail', t: 'email' }],
    async b => { const r = await send('/customers', b); customersCache = null; cart.customerId = r.data.id; await openCart(); });
  $('#mk').onclick = async () => {
    if (!cart.customerId) return toast('Choisissez un client');
    try {
      const r = await send('/orders', { customerId: cart.customerId, currency: cur, agencyFee: cart.fee || 0, items: cart.items.map(i => ({ description: i.title + (i.detail ? ' — ' + i.detail : ''), serviceType: i.type, quantity: 1, unitCost: i.cost, unitPrice: i.price, provider: 'liteapi', providerOfferId: i.providerId, startDate: i.startDate, endDate: i.endDate, details: i.providerData || {} })) });
      cart.items = []; cart.fee = 0; cart.customerId = null; saveCart(); p.hidden = true; toast('Dossier ' + r.data.order_number + ' créé'); go('historique/' + r.data.id);
    } catch (x) { toast(x.message); }
  };
}

(async () => { if (token) { try { enter((await api('/auth/me')).user); } catch { logout(); } } })();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/pos/sw.js', { scope: '/pos/' }).catch(() => {});
