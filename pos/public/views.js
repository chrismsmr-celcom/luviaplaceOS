/* Luvia POS — pages de gestion : tableau de bord, CRM, historique, devis, factures, paramètres */
const ORDER = { pending: ['En attente', 'pill'], confirmed: ['Confirmé', 'pill solid'], in_progress: ['En cours', 'pill'], completed: ['Terminé', 'pill solid'], cancelled: ['Annulé', 'pill strike'], refunded: ['Remboursé', 'pill strike'] };
const BOOKING = { pending: 'En attente', on_request: 'Sur demande', confirmed: 'Confirmée', ticketed: 'Billet émis', cancelled: 'Annulée', failed: 'Échec' };
const QUOTE = { draft: ['Brouillon', 'pill mute'], sent: ['Envoyé', 'pill'], accepted: ['Accepté', 'pill solid'], rejected: ['Refusé', 'pill strike'], expired: ['Expiré', 'pill strike'], converted: ['Converti', 'pill solid'] };
const SERVICE = { flight: 'Vol', hotel: 'Hôtel', transfer: 'Transfert', visa: 'Visa', tour: 'Excursion', other: 'Autre' };
const METHOD = { cash: 'Espèces', mobile_money: 'Mobile Money', card: 'Carte bancaire', bank_transfer: 'Virement', other: 'Autre' };
const ROLE = { owner: 'Propriétaire', admin: 'Administrateur', manager: 'Responsable', agent: 'Agent', accountant: 'Comptable' };
const SOURCE = { pos: 'Comptoir', b2c: 'Site luviaplace.com' };
const pill = (map, k) => { const [t, c] = map[k] || [k, 'pill mute']; return `<span class="${c}">${esc(t)}</span>`; };
const nm = r => esc((r.first_name || '') + ' ' + (r.last_name || ''));
const head = (t, s) => `<h1>${esc(t)}</h1><p class="sub">${esc(s || '')}</p>`;
document.addEventListener('click', e => { const r = e.target.closest('tr[data-to]'); if (r) go(r.dataset.to); });

/* ---------- tableau de bord ---------- */
VIEWS.dashboard = async v => {
  v.innerHTML = head('Tableau de bord', 'Situation des 30 derniers jours') + empty('Chargement…');
  const [ord, rep] = await Promise.all([api('/orders'), api('/reports/sales').catch(() => null)]);
  const o = ord.data, live = o.filter(x => !['cancelled', 'refunded'].includes(x.status));
  const owed = live.filter(x => +x.balance_due > 0).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const s = rep && rep.summary, L = (k, val, sub) => `<div><dt>${k}${sub ? `<span class="s">${sub}</span>` : ''}</dt><dd>${val}</dd></div>`;
  const ledger = s ? L('Ventes', money(s.revenue), `${s.orders} dossier${s.orders > 1 ? 's' : ''}`) + L('Encaissé', money(s.collected)) + L('Reste à encaisser', money(s.outstanding))
    + L('Marge brute', money(s.margin), s.orders_without_margin ? `${s.orders_without_margin} dossier${s.orders_without_margin > 1 ? 's' : ''} sans coût fournisseur` : '')
    : L('Dossiers', live.length) + L('Reste à encaisser', money(owed.reduce((t, x) => t + +x.balance_due, 0)));
  v.innerHTML = head('Tableau de bord', 'Situation des 30 derniers jours') + `<div class="cols"><section><h2>Situation</h2><dl class="ledger">${ledger}</dl></section>
    <section><h2>Soldes à relancer</h2>${table([['Dossier'], ['Client'], ['Solde', 'n'], ['Depuis']], owed.slice(0, 6).map(x => `<tr data-to="historique/${x.id}" data-open><td>${esc(x.order_number)}</td><td>${nm(x)}</td><td class="n">${money(x.balance_due, x.currency)}</td><td>${ago(x.created_at)} j</td></tr>`), empty('Aucun solde en attente', 'Tous les dossiers sont soldés.'))}</section></div>
    <h2>Derniers dossiers</h2>${ordersTable(o.slice(0, 8))}`;
};
const ordersTable = list => table([['Dossier'], ['Client'], ['Date'], ['Total', 'n'], ['Payé', 'n'], ['Solde', 'n'], ['Statut']], list.map(x =>
  `<tr data-to="historique/${x.id}" data-open><td>${esc(x.order_number)}</td><td>${nm(x)}</td><td>${day(x.created_at)}</td><td class="n">${money(x.total, x.currency)}</td><td class="n">${money(x.amount_paid, x.currency)}</td><td class="n">${+x.balance_due ? money(x.balance_due, x.currency) : '—'}</td><td>${pill(ORDER, x.status)}</td></tr>`),
  empty('Aucun dossier pour le moment', 'Lancez une recherche de vol ou d\'hôtel pour créer votre premier dossier.'));

/* ---------- historique ---------- */
VIEWS.historique = async (v, id) => {
  const all = (await api('/orders')).data;
  v.innerHTML = head('Historique', 'Tous les dossiers de l\'agence') + `<div class="tools"><input id="q" class="grow" type="search" placeholder="Rechercher un dossier ou un client" aria-label="Rechercher"><select id="f" aria-label="Statut"><option value="">Tous les statuts</option>${Object.entries(ORDER).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select></div><div id="list"></div>`;
  const draw = () => { const q = $('#q').value.toLowerCase(), f = $('#f').value; $('#list').innerHTML = ordersTable(all.filter(x => (!f || x.status === f) && (x.order_number + ' ' + x.first_name + ' ' + x.last_name).toLowerCase().includes(q))); };
  $('#q').oninput = draw; $('#f').onchange = draw; draw();
  if (id) openOrder(id);
};
async function openOrder(id) {
  const p = $('#panel'); p.hidden = false; p.innerHTML = empty('Chargement…');
  try {
    const o = (await api('/orders/' + id)).data, canStatus = ['owner', 'admin', 'manager'].includes(me.role), kv = (k, x, c = '') => `<dt class="${c}">${k}</dt><dd class="${c}">${x}</dd>`;
    p.innerHTML = `<header><div><h1>${esc(o.order_number)}</h1><span class="hint" style="margin:0">${nm(o)} · ${esc(o.phone || o.email || '')}</span></div><button class="iconbtn" id="x" aria-label="Fermer">${ic('x', 18)}</button></header>
    <div>${canStatus ? `<select class="mini" id="st" aria-label="Statut du dossier">${Object.entries(ORDER).map(([k, x]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${x[0]}</option>`).join('')}</select>` : pill(ORDER, o.status)}
      <span class="hint"> Créé le ${day(o.created_at)} · ${esc(SOURCE[o.source] || o.source)}${o.agent_name ? ' · ' + esc(o.agent_name) : ''}</span></div>
    <section><h2>Prestations</h2>${table([['Service'], ['Détail'], ['Prix', 'n']], o.items.map(i => `<tr><td>${SERVICE[i.service_type] || ''}</td><td>${esc(i.description)}</td><td class="n">${money(i.line_total, o.currency)}</td></tr>`), empty('Aucune ligne'))}</section>
    <section><h2>Réservations fournisseurs</h2>${table([['Service'], ['Référence'], ['Statut']], o.bookings.map(b => `<tr><td>${SERVICE[b.service_type] || ''}${b.traveler_name ? '<br><small>' + esc(b.traveler_name) + '</small>' : ''}</td><td>${esc(b.provider_reference || '—')}</td><td><select class="mini" data-b="${b.id}" aria-label="Statut de la réservation">${Object.entries(BOOKING).map(([k, x]) => `<option value="${k}" ${k === b.status ? 'selected' : ''}>${x}</option>`).join('')}</select></td></tr>`), empty('Aucune réservation à suivre'))}
      <p class="hint">Passez une réservation en « Confirmée » uniquement lorsque le fournisseur vous a donné sa référence.</p></section>
    <section><h2>Montants</h2><dl class="kv">${kv('Sous-total', money(o.subtotal, o.currency))}${+o.tax ? kv('Taxes et frais', money(o.tax, o.currency)) : ''}${+o.agency_fee ? kv('Frais d\'agence', money(o.agency_fee, o.currency)) : ''}${+o.discount ? kv('Remise', '− ' + money(o.discount, o.currency)) : ''}${kv('Total', money(o.total, o.currency), 'tot')}${kv('Payé', money(o.amount_paid, o.currency))}${kv('Solde', money(o.balance_due, o.currency))}${o.margin !== null ? kv('Marge brute', money(o.margin, o.currency)) : ''}</dl></section>
    <section><h2>Paiements</h2>${table([['Date'], ['Mode'], ['Montant', 'n']], o.payments.map(x => `<tr><td>${day(x.received_at)}</td><td>${METHOD[x.method] || x.method}${x.reference ? ' · ' + esc(x.reference) : ''}</td><td class="n">${money(x.amount, x.currency)}</td></tr>`), empty('Aucun paiement enregistré'))}</section>
    <div class="actions">${+o.balance_due > 0 && !['cancelled', 'refunded'].includes(o.status) ? '<button class="btn solid" id="pay">Encaisser un paiement</button>' : ''}<button class="btn" id="inv">${ic('receipt', 16)}Émettre une facture</button><button class="btn" id="print">${ic('printer', 16)}Imprimer</button></div>
    ${o.invoices.length ? `<p class="hint">Factures : ${o.invoices.map(i => esc(i.invoice_number)).join(', ')}</p>` : ''}`;
    $('#x').onclick = () => go('historique'); $('#print').onclick = () => window.print();
    $('#inv').onclick = async () => { try { const r = await send('/orders/' + id + '/invoices'); toast('Facture ' + r.data.invoice_number + ' émise'); openOrder(id); } catch (x) { toast(x.message); } };
    if ($('#pay')) $('#pay').onclick = () => ask('Encaisser un paiement', [{ n: 'amount', l: 'Montant (' + o.currency + ')', t: 'number', step: '.01', req: 1, v: o.balance_due }, { n: 'method', l: 'Mode de paiement', opts: Object.entries(METHOD).filter(m => m[0] !== 'other') }, { n: 'reference', l: 'Référence (transaction, reçu…)' }],
      async b => { await send('/orders/' + id + '/payments', { ...b, amount: +b.amount }); toast('Paiement enregistré'); VIEWS.historique($('#view'), id); }, 'Enregistrer le paiement');
    if ($('#st')) $('#st').onchange = async e => { try { await send('/orders/' + id + '/status', { status: e.target.value }, 'PATCH'); toast('Statut mis à jour'); VIEWS.historique($('#view'), id); } catch (x) { toast(x.message); openOrder(id); } };
    $$('select[data-b]', p).forEach(s => s.onchange = async () => { try { await send('/bookings/' + s.dataset.b, { status: s.value }, 'PATCH'); toast('Réservation mise à jour'); } catch (x) { toast(x.message); openOrder(id); } });
  } catch (x) { p.innerHTML = `<header><h1>Dossier introuvable</h1><button class="iconbtn" id="x">${ic('x', 18)}</button></header>${empty('Ce dossier n\'est pas accessible', x.message)}`; $('#x').onclick = () => go('historique'); }
}

/* ---------- devis, factures ---------- */
VIEWS.devis = async v => {
  const list = (await api('/quotes')).data;
  v.innerHTML = head('Devis', 'Propositions envoyées aux clients') + table([['Devis'], ['Client'], ['Date'], ['Total', 'n'], ['Statut'], ['']], list.map(q => `<tr><td>${esc(q.quote_number)}</td><td>${nm(q)}</td><td>${day(q.created_at)}</td><td class="n">${money(q.total, q.currency)}</td><td>${pill(QUOTE, q.status)}</td><td class="n">${
    ['draft', 'sent'].includes(q.status) ? `<button class="btn small" data-accept="${q.id}">Marquer accepté</button>` : q.status === 'accepted' ? `<button class="btn small solid" data-convert="${q.id}" data-c="${q.customer_id}">Créer le dossier</button>` : ''}</td></tr>`),
    empty('Aucun devis', 'Les devis créés apparaissent ici.'));
  v.onclick = async e => {
    const a = e.target.closest('[data-accept]'), c = e.target.closest('[data-convert]');
    try {
      if (a) { await send('/quotes/' + a.dataset.accept + '/accept'); toast('Devis accepté'); VIEWS.devis(v); }
      if (c) { const r = await send('/orders', { customerId: c.dataset.c, quoteId: c.dataset.convert }); toast('Dossier ' + r.data.order_number + ' créé'); go('historique/' + r.data.id); }
    } catch (x) { toast(x.message); }
  };
};
VIEWS.factures = async v => {
  const list = (await api('/invoices')).data;
  v.innerHTML = head('Factures', 'Factures émises par l\'agence') + table([['Facture'], ['Dossier'], ['Client'], ['Émise le'], ['Total', 'n']], list.map(i => `<tr data-to="historique/${i.order_id}" data-open><td>${esc(i.invoice_number)}</td><td>${esc(i.order_number)}</td><td>${nm(i)}</td><td>${day(i.issued_at)}</td><td class="n">${money(i.total, i.currency)}</td></tr>`),
    empty('Aucune facture', 'Émettez une facture depuis le détail d\'un dossier.'));
};

/* ---------- CRM ---------- */
VIEWS.crm = async v => {
  const all = (await api('/customers')).data;
  v.innerHTML = head('Clients', 'Voyageurs et contacts de l\'agence') + `<div class="tools"><input id="q" class="grow" type="search" placeholder="Rechercher par nom, e-mail ou téléphone" aria-label="Rechercher"><button class="btn solid" id="add">${ic('plus', 16)}Ajouter un client</button></div><div id="list"></div>`;
  const draw = () => { const q = $('#q').value.toLowerCase(); $('#list').innerHTML = table([['Nom'], ['Téléphone'], ['E-mail'], ['Nationalité'], ['Ajouté le']], all.filter(c => (c.first_name + ' ' + c.last_name + ' ' + (c.email || '') + ' ' + (c.phone || '')).toLowerCase().includes(q)).map(c =>
    `<tr><td>${nm(c)}</td><td>${esc(c.phone || '—')}</td><td>${esc(c.email || '—')}</td><td>${esc(c.nationality || '—')}</td><td>${day(c.created_at)}</td></tr>`), empty('Aucun client', 'Ajoutez un client ou créez-le pendant la composition d\'un dossier.')); };
  $('#q').oninput = draw; draw();
  $('#add').onclick = () => ask('Nouveau client', [{ n: 'firstName', l: 'Prénom', req: 1 }, { n: 'lastName', l: 'Nom', req: 1 }, { n: 'phone', l: 'Téléphone / WhatsApp' }, { n: 'email', l: 'E-mail', t: 'email' }, { n: 'nationality', l: 'Nationalité (code pays, ex. CD)' }],
    async b => { await send('/customers', b); customersCache = null; toast('Client ajouté'); VIEWS.crm(v); });
};

/* ---------- paramètres ---------- */
/* ---------- operational control ---------- */
VIEWS['admin-control'] = async v => {
 const period=Number(localStorage.getItem('luvia_admin_period'))||30,to=ymd(new Date()),from=addDays(to,-(period-1));
 v.innerHTML=head('Contrôle opérationnel','Pilotage de l’activité et des opérations de votre agence')+'<div class="ops-toolbar"><label>Période<select id="ops-period"><option value="7">7 derniers jours</option><option value="30">30 derniers jours</option><option value="90">90 derniers jours</option></select></label><span>'+day(from)+' — '+day(to)+'</span></div><div class="ops-grid">'+empty('Chargement…')+'</div>';
 $('#ops-period').value=String(period);$('#ops-period').onchange=()=>{localStorage.setItem('luvia_admin_period',$('#ops-period').value);VIEWS['admin-control'](v);};
 const d=await api('/admin/overview?from='+from+'&to='+to),m=d.metrics;
 const k=(label,value,sub)=>'<section class="ops-card"><span>'+esc(label)+'</span><strong>'+value+'</strong><small>'+esc(sub||'')+'</small></section>',moneyByCurrency=(field)=>d.salesByCurrency.map(x=>money(x[field],x.currency)).join(' · ')||'—';
 const status=d.bookingsByStatus.map(x=>'<tr><td>'+esc(BOOKING[x.status]||x.status)+'</td><td class="n">'+x.count+'</td></tr>');
 const agents=d.byAgent.map(x=>'<tr><td>'+esc(x.full_name||'Utilisateur inconnu')+'</td><td class="n">'+x.orders+'</td><td class="n">'+money(x.revenue,x.currency)+' ('+esc(x.currency)+')</td><td class="n">'+money(x.margin,x.currency)+' ('+esc(x.currency)+')</td></tr>');
 const activity=d.recentActivity.map(x=>'<tr><td>'+day(x.created_at)+'</td><td>'+esc(x.actor_name||'Système')+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.entity_type)+'</td></tr>');
 v.innerHTML=head('Contrôle opérationnel','Pilotage de l’activité et des opérations de votre agence')+'<div class="ops-toolbar"><label>Période<select id="ops-period"><option value="7">7 derniers jours</option><option value="30">30 derniers jours</option><option value="90">90 derniers jours</option></select></label><span>'+day(d.period.from)+' — '+day(d.period.to)+'</span></div>'+
 '<div class="ops-grid">'+k('Chiffre d’affaires',moneyByCurrency('revenue'),m.orders+' dossiers')+k('Montant enregistré',moneyByCurrency('recorded_paid'),'Paiements enregistrés sur les dossiers')+k('Solde à encaisser',moneyByCurrency('outstanding'),'Reste dû sur les dossiers')+k('Marge estimée',moneyByCurrency('margin'),m.ordersWithoutMargin+' dossier(s) sans coût fournisseur')+k('Conversion des devis',m.quoteConversion+' %',m.acceptedQuotes+' acceptés / '+m.quotes+' devis')+k('Équipe active',m.activeUsers+' / '+m.totalUsers,'Membres actifs')+k('Clients',m.customers,'Base clients de l’agence')+'</div>'+
 '<div class="cols"><section><h2>Performance par agent</h2>'+table([['Agent'],['Dossiers','n'],['Ventes','n'],['Marge','n']],agents,empty('Aucune vente','Les résultats apparaîtront après les premières ventes.'))+'</section><section><h2>Opérations par statut</h2>'+table([['Statut'],['Réservations','n']],status,empty('Aucune réservation sur la période.'))+'</section></div>'+
 '<section class="ops-section"><h2>Activité récente</h2>'+table([['Date'],['Utilisateur'],['Action'],['Objet']],activity,empty('Aucune activité enregistrée.'))+'</section><p class="hint">'+esc(d.currencyNote)+'</p>';
 $('#ops-period').value=String(period);$('#ops-period').onchange=()=>{localStorage.setItem('luvia_admin_period',$('#ops-period').value);VIEWS['admin-control'](v);};
};

VIEWS.roles = async v => {
 const [r,t]=await Promise.all([api('/roles'),api('/team')]),labels={owner:'Propriétaire',admin:'Administrateur',manager:'Responsable',agent:'Agent',accountant:'Comptable'},canOwner=me.role==='owner';
 const rows=t.data.map(u=>{
  const locked=u.role==='owner'||u.id===me.id||(!canOwner&&u.role==='admin'),choices=[u.role].concat(r.assignableRoles.filter(x=>x!==u.role));
  return '<tr><td>'+esc(u.full_name)+'</td><td>'+esc(u.email)+'</td><td><select data-role="'+esc(u.id)+'" '+(locked?'disabled':'')+'>'+choices.map(role=>'<option value="'+role+'" '+(role===u.role?'selected':'')+'>'+labels[role]+'</option>').join('')+'</select></td><td>'+(u.active?'Actif':'Désactivé')+'</td><td><button class="btn small" data-save-role="'+esc(u.id)+'" '+(locked?'disabled':'')+'>Enregistrer</button> <button class="btn small" data-toggle-user="'+esc(u.id)+'" data-active="'+(!u.active)+'" '+(locked?'disabled':'')+'>'+(u.active?'Désactiver':'Réactiver')+'</button></td></tr>';
 }).join('');
 const matrix=r.roles.map(role=>'<tr><td>'+esc(role.label)+'</td><td>'+role.permissions.map(p=>'<span class="ops-tag">'+esc(p)+'</span>').join(' ')+'</td></tr>');
 v.innerHTML=head('Rôles et permissions','Attribuez un rôle à chaque membre. Les permissions sont appliquées par l’API.')+'<section class="ops-section"><h2>Membres de l’équipe</h2>'+table([['Nom'],['E-mail'],['Rôle'],['Statut'],['Actions']],rows,empty('Aucun membre'))+'</section><section class="ops-section"><h2>Matrice des permissions</h2>'+table([['Rôle'],['Autorisations']],matrix,empty('Aucune permission configurée.'))+'</section><p class="hint">Les rôles sont prédéfinis dans cette version. Le propriétaire conserve le contrôle des comptes administrateurs. Aucun membre ne peut modifier son propre rôle ou désactiver son propre compte.</p>';
 v.querySelectorAll('[data-save-role]').forEach(b=>b.onclick=async()=>{try{const id=b.dataset.saveRole,role=v.querySelector('[data-role="'+id+'"]').value;await send('/team/'+id+'/role',{role},'PATCH');toast('Rôle mis à jour. Le membre devra renouveler sa session.');VIEWS.roles(v);}catch(e){toast(e.message);}});
 v.querySelectorAll('[data-toggle-user]').forEach(b=>b.onclick=async()=>{try{await send('/team/'+b.dataset.toggleUser+'/status',{active:b.dataset.active==='true'},'PATCH');toast('Statut du membre mis à jour.');VIEWS.roles(v);}catch(e){toast(e.message);}});
};

VIEWS['activity-log'] = async v => {
 const d=await api('/audit-logs?limit=100');
 const rows=d.data.map(x=>'<tr><td>'+day(x.created_at)+'</td><td>'+esc(x.actor_name||'Système')+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.entity_type)+'</td><td>'+esc(x.entity_id||'—')+'</td><td><code>'+esc(JSON.stringify(x.metadata||{}))+'</code></td></tr>');
 v.innerHTML=head('Journal d’activité','Historique des actions réalisées dans votre agence')+'<section class="ops-section">'+table([['Date'],['Utilisateur'],['Action'],['Type'],['Référence'],['Détails']],rows,empty('Aucune activité','Les événements d’audit apparaîtront ici.'))+'</section><p class="hint">Le journal affiche jusqu’à 100 événements récents. Il ne doit pas contenir de mots de passe, jetons ou données de paiement sensibles.</p>';
};
VIEWS.settings = async v => {
  const team = (await api('/team')).data, canAdd = ['owner', 'admin'].includes(me.role);
  v.innerHTML = head('Paramètres', 'Agence, équipe et session') + `<div class="cols"><section><h2>Mon compte</h2><dl class="ledger"><div><dt>Agence</dt><dd>${esc(me.organization_name)}</dd></div><div><dt>Identifiant</dt><dd>${esc(me.slug)}</dd></div><div><dt>Utilisateur</dt><dd>${esc(me.full_name)}</dd></div><div><dt>Rôle</dt><dd>${esc(ROLE[me.role] || me.role)}</dd></div></dl>
    <div class="actions"><button class="btn" id="out">${ic('logout', 16)}Se déconnecter</button></div></section>
    <section><h2>Équipe</h2>${table([['Nom'], ['E-mail'], ['Rôle']], team.map(t => `<tr><td>${esc(t.full_name)}</td><td>${esc(t.email)}</td><td>${esc(ROLE[t.role] || t.role)}</td></tr>`), empty('Aucun membre'))}
    ${canAdd ? `<div class="actions"><button class="btn solid" id="inv">${ic('plus', 16)}Ajouter un membre</button></div>` : ''}</section></div>`;
  $('#out').onclick = logout;
  if (canAdd) $('#inv').onclick = () => ask('Nouveau membre', [{ n: 'fullName', l: 'Nom complet', req: 1 }, { n: 'email', l: 'E-mail', t: 'email', req: 1 }, { n: 'password', l: 'Mot de passe provisoire (12 caractères minimum)', t: 'password', req: 1 }, { n: 'role', l: 'Rôle', opts: [['agent', 'Agent'], ['manager', 'Responsable'], ['accountant', 'Comptable'], ['admin', 'Administrateur']] }],
    async b => { await send('/team', b); toast('Membre ajouté'); VIEWS.settings(v); });
};
