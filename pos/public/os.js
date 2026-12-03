/* Luvia OS — espace de travail agence : navigation, shell et tableau de bord. */
Object.assign(ICONS, {
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  bars: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  store: '<path d="M3 9l1-5h16l1 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  crown: '<path d="m2 6 5 5 5-7 5 7 5-5-2 13H4z"/>',
  trend: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  pie: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  panelLeft: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  briefcaseBusiness: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  carFront: '<path d="m5 11 1.5-5h11L19 11"/><path d="M3 11h18v8H3z"/><path d="M6 19v2M18 19v2M6 15h.01M18 15h.01"/>',
  receiptText: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  building: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 21v-4h6v4M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-7"/>',
  megaphone: '<path d="m3 11 18-5v12L3 13z"/><path d="M11 14v6M7 13l2 7"/>',
  shieldCheck: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',
  fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  headset: '<path d="M3 14v-3a9 9 0 0 1 18 0v3"/><path d="M5 14h2v6H5a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2zM17 14h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2z"/>',
  userRound: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  calendarClock: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M12 14v3l2 1"/>',
  planeTakeoff: '<path d="M2 22h20M3 17l18-5-5-4-4 1-4-7-2 1 2 7-5 2-2-2-2 1z"/>',
  creditCard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20M7 15h3"/>',
  handCoins: '<path d="M11 15h2a2 2 0 0 0 0-4H9a4 4 0 0 0-3 1l-3 2v5h11l7-5a2 2 0 0 0-2-3l-5 2"/><circle cx="16" cy="5" r="3"/><path d="M16 2v6"/>'
});

let MODE = localStorage.getItem('luvia_pos_mode') === 'map' ? 'map' : 'os';
let SIDE_MODE = ['expanded','collapsed','expand-on-hover'].includes(localStorage.getItem('luvia_sidebar_mode'))
  ? localStorage.getItem('luvia_sidebar_mode') : 'expanded';
const SUPPORT = 'mailto:christopher-ag@cerbereag.site';
const NAV_SECTIONS = [
  { id:'workspace', icon:'briefcase', title:'Espace de travail', hint:'Les opérations quotidiennes', items:[
    ['dashboard','Tableau de bord','dashboard'],
    ['all-bookings','Toutes les réservations','historique'],
    ['pending-bookings','En attente',null], ['confirmed-bookings','Confirmées',null],
    ['cancelled-bookings','Annulées',null], ['refunds','Remboursements',null],
    ['new-booking','Nouvelle réservation','search/hotel','plus']
  ]},
  { id:'sales', icon:'plane', title:'Vente & réservation', hint:'Le cœur du logiciel', items:[
    ['pos','Point de vente (POS)','search/hotel'], ['flights','Vols','search/flight'], ['hotels','Hôtels','search/hotel'],
    ['cars','Voitures',null], ['insurance','Assurances',null], ['experiences','Expériences',null], ['packages','Packages / séjours',null],
    ['quotes','Devis','devis'], ['all-quotes','Tous les devis','devis'], ['draft-quotes','Brouillons',null],
    ['sent-quotes','Envoyés',null], ['accepted-quotes','Acceptés',null], ['rejected-quotes','Refusés',null],
    ['orders','Commandes','historique'], ['all-orders','Toutes les commandes','historique'],
    ['pending-payments','Paiements en attente',null], ['completed-orders','Commandes finalisées',null]
  ]},
  { id:'customers', icon:'users', title:'Gestion clients', hint:'Le CRM de l’agence', items:[
    ['crm','Vue d’ensemble CRM','crm'], ['contacts','Contacts / Clients','crm'], ['leads','Prospects (Leads)',null],
    ['companies','Entreprises',null], ['groups','Groupes de clients',null], ['activities','Activités',null],
    ['tasks','Tâches',null], ['appointments','Rendez-vous',null], ['calls','Appels',null], ['notes','Notes',null],
    ['campaigns','Campagnes',null], ['emails','Emails',null], ['automations','Automatisations',null], ['promotions','Promotions',null]
  ]},
  { id:'ota', icon:'globe', title:'Mon agence en ligne', hint:'Votre propre OTA', items:[
    ['ota-overview','Vue d’ensemble',null], ['site-editor','Éditeur de site',null], ['site-pages','Pages du site',null],
    ['catalog','Catalogue de voyages',null], ['branding','Personnalisation / Branding',null], ['domain','Nom de domaine',null],
    ['seo','SEO',null], ['preview','Prévisualisation',null], ['ota-bookings','Réservations OTA',null],
    ['online-customers','Clients en ligne',null], ['abandoned-carts','Paniers abandonnés',null], ['promo-codes','Codes promotionnels',null],
    ['payment-methods','Moyens de paiement',null], ['currencies','Devises',null], ['languages','Langues',null], ['booking-settings','Paramètres de réservation',null]
  ]},
  { id:'ai-tools', icon:'sparkles', title:'Intelligence artificielle', hint:'Votre assistante et vos automatisations', items:[
    ['ai-new','Nouvelle conversation',null], ['ai-history','Historique',null], ['ai-quotes','Génération de devis',null],
    ['ai-itinerary','Création d’itinéraires',null], ['ai-search','Recherche de voyages',null], ['ai-automation','Automatisations IA',null],
    ['ai-replies','Réponses automatiques',null], ['ai-followups','Relances clients',null], ['ai-leads','Qualification des prospects',null],
    ['ai-bookings','Automatisation des réservations',null], ['agent-running','Tâches en cours',null], ['agent-history','Historique des actions',null],
    ['agent-permissions','Autorisations',null], ['agent-settings','Paramètres de l’agent',null]
  ]},
  { id:'finance', icon:'wallet', title:'Finances', hint:'Trésorerie et facturation', items:[
    ['finance-overview','Vue financière',null], ['transactions','Transactions',null], ['payments','Tous les paiements',null],
    ['received','Paiements reçus',null], ['awaiting','Paiements en attente',null], ['refunds-fin','Remboursements',null],
    ['invoices','Factures clients','factures'], ['supplier-invoices','Factures fournisseurs',null], ['credit-notes','Avoirs',null],
    ['agency-commissions','Commissions de l’agence',null], ['platform-commissions','Commissions de la plateforme',null],
    ['expenses','Dépenses',null], ['financial-reports','Rapports financiers',null]
  ]},
  { id:'agency', icon:'building', title:'Gestion de l’agence', hint:'Équipe et opérations internes', items:[
    ['team','Membres de l’équipe','settings'], ['admin-control','Contrôle opérationnel','admin-control'], ['roles','Rôles et permissions','roles'], ['activity-log','Journal d’activité','activity-log'], ['invitations','Invitations',null],
    ['documents','Documents',null], ['tickets','Billets',null], ['vouchers','Bons de réservation',null],
    ['agency-invoices','Factures',null], ['customer-documents','Documents clients',null]
  ]},
  { id:'analytics', icon:'chart', title:'Analytics & rapports', hint:'Suivre les performances', items:[
    ['performance','Vue d’ensemble',null], ['sales-performance','Performance commerciale',null], ['sales-products','Ventes par produit',null],
    ['agent-performance','Performance des agents',null], ['acquisition','Acquisition clients',null], ['quote-conversion','Conversion des devis',null],
    ['ota-performance','Performance du site OTA',null], ['revenue-commissions','Revenus et commissions',null], ['export','Export des données',null]
  ]},
  { id:'marketplace', icon:'store', title:'Marketplace', hint:'Services pour votre agence', items:[
    ['discover','Découvrir',null], ['domains','Domaines',null], ['pro-email','Emails professionnels',null],
    ['training','Formations',null], ['certifications','Certifications',null], ['templates','Templates de sites',null],
    ['marketing-tools','Outils marketing',null], ['integrations','Extensions et intégrations',null], ['pro-services','Services professionnels',null]
  ]},
  { id:'settings', icon:'settings', title:'Paramètres', hint:'Configurer votre espace', items:[
    ['agency-settings','Mon agence','settings'], ['general','Informations générales',null], ['identity','Logo et identité visuelle',null],
    ['contact-details','Coordonnées et adresse',null], ['plan','Abonnement et forfait',null], ['billing-history','Historique des paiements',null],
    ['preferences','Préférences',null], ['language','Langue',null], ['currency','Devise',null], ['timezone','Fuseau horaire',null],
    ['notifications','Notifications',null], ['security','Sécurité',null], ['password','Mot de passe',null],
    ['two-factor','Authentification à deux facteurs',null], ['sessions','Sessions actives',null]
  ]},
  { id:'help', icon:'headset', title:'Aide & support', hint:'Nous sommes là pour aider', items:[
    ['help-center','Centre d’aide',null], ['tutorials','Tutoriels',null], ['documentation','Documentation',null],
    ['training-help','Formation',null], ['contact-support','Contacter le support',null,'mail'],
    ['report-issue','Signaler un problème',null], ['changelog','Nouveautés',null]
  ]}
];
const ACTIVE_ROUTES = new Set(['dashboard','historique','search','crm','devis','factures','settings','admin-control','roles','activity-log']);
function sidebarModeLabel(){return SIDE_MODE==='expanded'?'Réduire le menu':SIDE_MODE==='collapsed'?'Déployer au survol':'Fixer le menu ouvert';}
function cycleSidebarMode(){
  SIDE_MODE = SIDE_MODE==='expanded'?'collapsed':SIDE_MODE==='collapsed'?'expand-on-hover':'expanded';
  localStorage.setItem('luvia_sidebar_mode',SIDE_MODE); applySidebarMode();
}
function applySidebarMode(){
  document.body.classList.remove('sidebar-expanded','sidebar-collapsed','sidebar-hover');
  document.body.classList.add('sidebar-'+(SIDE_MODE==='expand-on-hover'?'hover':SIDE_MODE));
  const b=$('#side-mode');
  if(b){const label=sidebarModeLabel();b.title=label;b.setAttribute('aria-label',label);b.innerHTML=ic(SIDE_MODE==='expanded'?'panelLeft':'menu',18);}
}
function buildSide(){
  const sectionHTML = s => {
    const active = s.items.some(i => i[2] && location.hash === '#/'+i[2] || i[2] && location.hash.startsWith('#/'+i[2]+'/'));
    const children = s.items.map(i => {
      const gates = {'admin-control':['owner','admin','manager'],'roles':['owner','admin'],'activity-log':['owner','admin']};
      const allowed = !gates[i[2]] || gates[i[2]].includes(me.role);
      const enabled = (!!i[2] || i[3]==='mail') && allowed;
      const action = i[3]==='mail' ? 'data-mail="1"' : enabled && i[2] ? `data-to="${i[2]}"` : 'disabled aria-disabled="true"';
      return `<button class="sb-s" data-nav-id="${i[0]}" ${action} title="${enabled?'': allowed?'Fonctionnalité non disponible dans cette version':'Accès réservé à un rôle autorisé'}" ${allowed?'':'hidden'}>${i[3]==='plus'?ic('plus',13):''}${i[1]}${!enabled?'<small>À venir</small>':''}</button>`;
    }).join('');
    return `<section class="sb-section ${active?'open':''}" data-section="${s.id}">
      <button class="sb-i sb-section-toggle" type="button" data-grp title="${s.title}" aria-label="${s.title}" aria-expanded="${active?'true':'false'}">
        ${ic(s.icon,18)}<span>${s.title}</span>${ic('down',14)}
      </button><div class="sb-sub"><p>${s.hint}</p>${children}</div>
    </section>`;
  };
  const s=$('#side');
  s.innerHTML=`<div class="sb-head"><a class="sb-brand" href="#/dashboard"><img src="/pos/icon.svg" width="32" height="32" alt=""><span><b>Luvia</b><small>Agency OS</small></span></a>
      <button id="side-mode" class="side-mode" type="button" aria-label="${sidebarModeLabel()}" title="${sidebarModeLabel()}">${ic('panelLeft',18)}</button></div>
    <nav class="sb-nav" aria-label="Navigation principale">
      <button class="sb-ai-shortcut" type="button" disabled aria-disabled="true" title="Assistante IA : bientôt disponible">${ic('sparkles',18)}<span>Assistante IA</span><small>À venir</small></button>
      ${NAV_SECTIONS.map(sectionHTML).join('')}
    </nav>
    <div class="sb-up">${ic('crown',17)}<b>Luvia Business</b><p>Des outils pour développer votre agence.</p><button class="sb-cta" type="button" disabled aria-disabled="true">Découvrir les offres ${ic('arrowRight',14)}</button></div>
    <div class="sb-me"><button class="sb-user" data-to="settings"><span class="av">${esc((me.full_name||'?').charAt(0).toUpperCase())}</span><span><b>${esc(me.full_name||'')}</b><small>${esc(me.organization_name||'')}</small></span></button><button class="osib" id="sb-out" aria-label="Se déconnecter">${ic('logout',17)}</button></div>`;
  s.onclick=e=>{
    const g=e.target.closest('[data-grp]'),t=e.target.closest('[data-to]'),mail=e.target.closest('[data-mail]'),out=e.target.closest('#sb-out');
    if(g){const section=g.closest('.sb-section'),was=section.classList.contains('open');$$('#side .sb-section').forEach(x=>{x.classList.remove('open');x.querySelector('[data-grp]')?.setAttribute('aria-expanded','false');});if(!was){section.classList.add('open');g.setAttribute('aria-expanded','true');}}
    else if(t)go(t.dataset.to);
    else if(mail)GenMailSupport();
    else if(out)logout();
  };
  $('#side-mode').onclick=cycleSidebarMode;
  applySidebarMode();
}
function GenMailSupport(){location.href=SUPPORT;}
function buildTop(){
  const t=$('#ostop');
  t.innerHTML=`<button class="osib" id="burger" aria-label="Ouvrir le menu">${ic('menu',20)}</button>
    <label class="ossearch">${ic('search',18)}<input id="osq" type="search" placeholder="Rechercher une réservation, un client…" autocomplete="off" aria-label="Rechercher"><kbd>Ctrl K</kbd></label>
    <div class="osright"><button class="osib bell" id="bell" aria-label="Soldes à relancer">${ic('bell',19)}<i id="belln" hidden></i></button><span class="lang">${ic('globe',16)}FR</span><span id="tbslot"></span>
    <button class="agency" id="agency"><span class="av">${esc((me.organization_name||'?').charAt(0).toUpperCase())}</span><span><b>${esc(me.organization_name||'')}</b><small>${esc((typeof ROLE!=='undefined'&&ROLE[me.role])||me.role||'')}</small></span></button></div>`;
  $('#burger').onclick=()=>document.body.classList.toggle('side-open');
  $('#bell').onclick=()=>go('historique');$('#agency').onclick=()=>go('settings');
  $('#osq').onkeydown=e=>{if(e.key==='Enter'&&e.target.value.trim()){window.__osq=e.target.value.trim();e.target.value='';location.hash==='#/historique'?route():go('historique');}};
}
function applyMode(){
  document.body.classList.toggle('os',MODE==='os');
  const tbr=$('.tbr'),host=MODE==='os'?$('#tbslot'):$('.topbar');
  if(tbr&&host)host.appendChild(tbr);
  const b=$('#modebtn');
  if(b){b.innerHTML=MODE==='os'?`${ic('pin',17)}<span>Mode carte</span>`:`${ic('dashboard',17)}<span>Mode bureau</span>`;b.onclick=()=>setMode(MODE==='os'?'map':'os');b.title=MODE==='os'?'Mode carte':'Mode bureau';}
}
function setMode(m){MODE=m;localStorage.setItem('luvia_pos_mode',m);document.body.classList.remove('side-open');applyMode();if(m==='map'&&!/^#\/search/.test(location.hash))go('search/hotel');else route();}
function osInit(){buildSide();buildTop();applyMode();}
function osSync(key,arg){
  if(MODE!=='os')return;
  const target=key==='search'?(arg==='flight'?'flights':'hotels'):key==='historique'?'all-bookings':key==='crm'?'crm':key==='devis'?'quotes':key==='factures'?'invoices':key;
  $$('#side [data-nav-id]').forEach(b=>b.classList.toggle('on',b.dataset.navId===target));
  const section=$('#side .sb-section:has(.sb-s.on)');
  if(section){$$('#side .sb-section').forEach(x=>{x.classList.toggle('open',x===section);x.querySelector('[data-grp]')?.setAttribute('aria-expanded',x===section?'true':'false');});}
  document.body.classList.remove('side-open');
}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&MODE==='os'&&$('#osq')){e.preventDefault();$('#osq').focus();}});
document.addEventListener('click',e=>{if(document.body.classList.contains('side-open')&&!e.target.closest('#side,#burger'))document.body.classList.remove('side-open');});

/* la recherche de la barre du haut ouvre l'historique déjà filtré */
const histBase = VIEWS.historique;
VIEWS.historique = async (v, id) => {
  await histBase(v, id);
  if (window.__osq) { const q = $('#q'); if (q) { q.value = window.__osq; q.dispatchEvent(new Event('input')); } window.__osq = ''; }
};

/* ---------- tableau de bord (mode bureau) ---------- */
const classicDashboard = VIEWS.dashboard;
VIEWS.dashboard = (v, ...a) => MODE === 'os' ? osDashboard(v) : classicDashboard(v, ...a);

const SVC_COL = { flight: '#334155', hotel: '#475569', tour: '#64748b', visa: '#94a3b8', transfer: '#cbd5e1', other: '#e2e8f0' };
const ST_CLS = { pending: 'amber', confirmed: 'green', in_progress: 'blue', completed: 'green', cancelled: 'gray', refunded: 'gray', on_request: 'amber', ticketed: 'green', failed: 'gray' };
const stp = (map, k) => `<span class="st ${ST_CLS[k] || 'gray'}">${esc(Array.isArray(map[k]) ? map[k][0] : (map[k] || k))}</span>`;
const initials = r => esc(((r.first_name || ' ')[0] + (r.last_name || ' ')[0]).trim().toUpperCase() || '?');
const sumBy = (l, f) => l.reduce((s, x) => s + (+x[f] || 0), 0);
let sparkId = 0;
function spark(a) {
  const W = 96, H = 38, mx = Math.max(...a, 1), n = a.length, g = 'sg' + (++sparkId);
  const d = a.map((v, i) => (i ? 'L' : 'M') + (n > 1 ? i * W / (n - 1) : W / 2).toFixed(1) + ' ' + (H - 4 - (H - 8) * v / mx).toFixed(1)).join('');
  return `<svg class="spk" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#64748b" stop-opacity=".22"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/></linearGradient></defs><path d="${d}L${W} ${H}L0 ${H}Z" fill="url(#${g})"/><path d="${d}" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const delta = (a, b) => { const d = b ? Math.round((a - b) / b * 100) : null; return d === null ? '<small class="dl">—</small>' : `<small class="dl ${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '↑' : '↓'} ${Math.abs(d)} %</small>`; };
const kpi = (icon, label, val, sub) => `<div class="card kpi c3"><span class="kico">${ic(icon, 22)}</span><div><b>${val}</b><span>${label}</span>${sub}</div></div>`;

function lineChart(vals, labels) {
  const W = 640, H = 240, L = 34, R = 14, T = 18, B = 28, n = vals.length, mx = Math.max(3, ...vals);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(s => mx / s <= 5) || 2000, ymax = Math.ceil(mx / step) * step;
  const x = i => L + (W - L - R) * (n > 1 ? i / (n - 1) : .5), y = v => T + (H - T - B) * (1 - v / ymax);
  let d = `M${x(0)} ${y(vals[0])}`; for (let i = 1; i < n; i++) { const m = (x(i - 1) + x(i)) / 2; d += `C${m} ${y(vals[i - 1])} ${m} ${y(vals[i])} ${x(i)} ${y(vals[i])}`; }
  const grid = Array.from({ length: ymax / step + 1 }, (_, k) => k * step).map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="gl"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('');
  const every = Math.ceil(n / 7), lab = labels.map((l, i) => i % every === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${l}</text>` : '').join('');
  const pts = vals.map((v, i) => { const tx = Math.min(W - 64, Math.max(L + 4, x(i) - 58)), t = `${v} réservation${v > 1 ? 's' : ''}`;
    return `<g class="pt${i === n - 1 ? ' last' : ''}"><circle cx="${x(i)}" cy="${y(v)}" r="14" fill="transparent"/><circle class="dot" cx="${x(i)}" cy="${y(v)}" r="4.5"/><g class="tipg"><rect x="${tx}" y="${y(v) - 40}" width="116" height="26" rx="8"/><text x="${tx + 58}" y="${y(v) - 23}" text-anchor="middle">${t}</text></g></g>`; }).join('');
  return `<svg class="lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution des réservations"><defs><linearGradient id="lcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2563eb" stop-opacity=".18"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/></linearGradient></defs>${grid}${lab}<path d="${d}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z" fill="url(#lcg)"/><path d="${d}" fill="none" stroke="#2563eb" stroke-width="2.4" stroke-linecap="round"/>${pts}</svg>`;
}
function donut(rows, cur) {
  const tot = sumBy(rows, 'revenue'); if (!tot) return empty('Aucune vente sur la période', 'Les ventes par service apparaîtront ici.');
  let off = 0; const C = 2 * Math.PI * 40;
  const arcs = rows.map(r => { const len = C * r.revenue / tot, a = `<circle r="40" cx="60" cy="60" fill="none" stroke="${SVC_COL[r.service_type] || SVC_COL.other}" stroke-width="16" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`; off += len; return a; }).join('');
  return `<div class="dn-wrap"><div class="dn"><svg viewBox="0 0 120 120" aria-hidden="true"><circle r="40" cx="60" cy="60" fill="none" stroke="#eef2f8" stroke-width="16"/>${arcs}</svg><div><b>${moneyR(tot, cur)}</b><small>Total</small></div></div>
    <ul class="lg">${rows.map(r => `<li><i style="background:${SVC_COL[r.service_type] || SVC_COL.other}"></i>${esc(SERVICE[r.service_type] || r.service_type)}<b>${Math.round(r.revenue / tot * 100)} %</b></li>`).join('')}</ul></div>`;
}

async function osDashboard(v) {
  const P = +localStorage.getItem('luvia_os_period') || 7, to = ymd(new Date()), from = addDays(to, -(P - 1)), first = (me.full_name || '').split(' ')[0];
  v.classList.add('dashv');
  v.innerHTML = `<div class="dh"><div><h1>Bonjour ${esc(first)} 👋</h1><p class="sub">Voici un aperçu de votre activité sur les ${P} derniers jours.</p></div><label class="per">${ic('calendar', 16)}<select id="per" aria-label="Période">${[7, 30, 90].map(n => `<option value="${n}" ${n === P ? 'selected' : ''}>${n} derniers jours</option>`).join('')}</select></label></div><div class="dash" id="dash">${empty('Chargement…')}</div>`;
  $('#per').onchange = e => { localStorage.setItem('luvia_os_period', e.target.value); osDashboard(v); };
  const [ord, rep, dep] = await Promise.all([api('/orders'), api(`/reports/sales?from=${from}&to=${to}`).catch(() => null), api('/dashboard/departures').catch(() => ({ data: [] }))]);
  const o = ord.data, live = o.filter(x => !['cancelled', 'refunded'].includes(x.status)), dk = x => ymd(new Date(x.created_at));
  const inR = (x, a, b) => dk(x) >= a && dk(x) <= b, cur = live.filter(x => inR(x, from, to)), prev = live.filter(x => inR(x, addDays(from, -P), addDays(from, -1)));
  const cc = (live[0] || {}).currency || 'USD', ds = Array.from({ length: P }, (_, i) => addDays(from, i)), byDay = d => cur.filter(x => dk(x) === d);
  const uniq = l => new Set(l.map(x => x.customer_id)).size, owed = live.filter(x => +x.balance_due > 0);
  const total = sumBy(cur, 'total'), paid = sumBy(cur, 'amount_paid'), rate = total ? Math.round(paid / total * 100) : 0;
  const lab = ds.map(d => { const t = new Date(d + 'T12:00:00'); return P === 7 ? t.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') : t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', ''); });
  const svc = rep ? rep.byServiceType.filter(r => +r.revenue > 0).map(r => ({ ...r, revenue: +r.revenue })) : [];
  const bn = $('#belln'); if (bn) { bn.hidden = !owed.length; bn.textContent = owed.length > 9 ? '9+' : owed.length; }
  const qa = [['hotel', 'Rechercher un hôtel', 'search/hotel'], ['plane', 'Rechercher un vol', 'search/flight'], ['receipt', 'Relancer les soldes', 'historique'], ['users', 'Gérer mes clients', 'crm']];
  const quick = [['plane', 'Nouvelle réservation', 'data-to="search/hotel"'], ['users', 'Ajouter un client', 'id="addc"'], ['globe', 'Créer mon site OTA', 'data-soon="Mon OTA"'], ['receipt', 'Voir mes factures', 'data-to="factures"']];
  $('#dash').innerHTML = `
    ${kpi('plane', 'Réservations', cur.length, delta(cur.length, prev.length), ds.map(d => byDay(d).length))}
    ${kpi('wallet', 'Chiffre d\'affaires', moneyR(total, cc), delta(total, sumBy(prev, 'total')), ds.map(d => sumBy(byDay(d), 'total')))}
    ${kpi('users', 'Clients actifs', uniq(cur), delta(uniq(cur), uniq(prev)), ds.map(d => uniq(byDay(d))))}
    ${kpi('check', 'Taux d\'encaissement', rate + ' %', `<div class="bar" aria-hidden="true"><i style="width:${rate}%"></i></div>`)}
    <section class="card c5"><header><h3>${ic('trend', 17)}Évolution des réservations</h3></header>${live.length ? lineChart(ds.map(d => byDay(d).length), lab) : empty('Aucun dossier', 'Créez votre première réservation pour voir la courbe.')}</section>
    <section class="card c4"><header><h3>${ic('plane', 17)}Départs à venir</h3><a class="more" href="#/historique">Voir tout ${ic('arrowRight', 13)}</a></header>${dep.data.length ? dep.data.map(b => `<button class="lr" data-to="historique/${b.order_id}"><span class="tile">${ic(b.service_type === 'hotel' ? 'hotel' : 'plane', 20)}</span><span class="lm"><b>${esc(b.traveler_name || b.order_number)}</b><small>${esc(SERVICE[b.service_type] || '')} · ${day(b.start_date)}${b.provider_reference ? ' · ' + esc(b.provider_reference) : ''}</small></span>${stp(BOOKING, b.status)}</button>`).join('') : empty('Aucun départ programmé', 'Les réservations avec une date de début apparaissent ici.')}</section>
    <section class="card c3 ai"><header><h3>${ic('sparkles', 17)}Votre assistante IA</h3><em class="soon">Bientôt</em></header><div class="bub"><span class="bot">${ic('sparkles', 16)}</span><p>Bonjour ! Comment puis-je vous aider aujourd'hui ?</p></div><div class="qa">${qa.map(a => `<button data-to="${a[2]}">${ic(a[0], 15)}${a[1]}</button>`).join('')}</div><div class="aiin"><input disabled placeholder="Luvia AI arrive bientôt…" aria-label="Question pour Luvia AI"><button class="send" disabled aria-label="Envoyer">${ic('send', 16)}</button></div></section>
    <section class="card c3"><header><h3>${ic('pie', 17)}Ventes par service</h3></header>${donut(svc, cc)}</section>
    <section class="card c4"><header><h3>${ic('history', 17)}Dernières réservations</h3><a class="more" href="#/historique">Voir tout ${ic('arrowRight', 13)}</a></header>${o.length ? o.slice(0, 4).map(x => `<button class="lr" data-to="historique/${x.id}"><span class="av sm">${initials(x)}</span><span class="lm"><b>${nm(x)}</b><small>${esc(x.order_number)}</small></span><span class="amt">${moneyR(x.total, x.currency)}</span>${stp(ORDER, x.status)}</button>`).join('') : empty('Aucun dossier pour le moment', 'Lancez une recherche pour créer votre premier dossier.')}</section>
    <section class="card c2"><header><h3>Actions rapides</h3></header><div class="qk">${quick.map(a => `<button ${a[2]}>${ic(a[0], 17)}${a[1]}</button>`).join('')}</div></section>
    <section class="cta c3"><div><h3>Créez votre propre site de réservation en quelques minutes</h3><button data-soon="Mon OTA">Créer mon OTA ${ic('arrowRight', 14)}</button></div></section>`;
  v.onclick = e => {
    const t = e.target.closest('[data-to]'), so = e.target.closest('[data-soon]');
    if (t && !t.closest('#side')) go(t.dataset.to);
    else if (so) toast(so.dataset.soon + ' : bientôt disponible');
    else if (e.target.closest('#addc')) ask('Nouveau client', [{ n: 'firstName', l: 'Prénom', req: 1 }, { n: 'lastName', l: 'Nom', req: 1 }, { n: 'phone', l: 'Téléphone / WhatsApp' }, { n: 'email', l: 'E-mail', t: 'email' }],
      async b => { await send('/customers', b); customersCache = null; toast('Client ajouté'); osDashboard(v); });
  };
}
