/* Luvia POS — recherche : carte Mapbox interactive, hôtels et vols (LiteAPI) */
const S = { mode: 'hotel', map: null, markers: new Map(), hotels: [], flights: [], sel: null, cfg: null, iata: null, place: null,
  hq: { dest: '', cc: '', nat: 'CD', cur: 'USD', ci: addDays(ymd(new Date()), 14), co: addDays(ymd(new Date()), 17) },
  rooms: [{ adults: 2, children: [] }],
  fq: { trip: 'round', legs: [{ origin: '', destination: '', date: addDays(ymd(new Date()), 14) }], ret: addDays(ymd(new Date()), 21), adults: 1, children: [], infants: [], cabin: 'ECONOMY', direct: false, refundable: false, cur: 'USD' } };
window.S = S;
const TODAY = () => ymd(new Date()), MAXD = () => addDays(TODAY(), 330);
const nights = () => Math.max(1, Math.round((Date.parse(S.hq.co) - Date.parse(S.hq.ci)) / 864e5));
const ageOpts = (from, to, sel) => Array.from({ length: to - from + 1 }, (_, i) => from + i).map(a => `<option value="${a}" ${a === sel ? 'selected' : ''}>${a === 0 ? 'Moins d\'1 an' : a + (a > 1 ? ' ans' : ' an')}</option>`).join('');
const stepper = (label, sub, key, val, min, max) => `<div class="stp"><span>${label}<small>${sub}</small></span><div><button type="button" data-st="${key}" data-d="-1" ${val <= min ? 'disabled' : ''} aria-label="Moins de ${label}">${ic('minus', 14)}</button><output>${val}</output><button type="button" data-st="${key}" data-d="1" ${val >= max ? 'disabled' : ''} aria-label="Plus de ${label}">${ic('plus', 14)}</button></div></div>`;

VIEWS.search = async (v, mode) => {
  S.mode = mode === 'flight' ? 'flight' : 'hotel'; document.body.classList.remove('has-results');
  if (S.map) { S.map.remove(); S.map = null; } S.markers.clear();
  v.innerHTML = '<div id="map"></div><div class="sp" id="sp"></div><div class="deckwrap"><div class="deckbar" id="deckbar" hidden></div><div class="deck" id="deck" hidden></div></div>';
  setMapLayout(localStorage.getItem('luvia_map_layout')||'standard');
  renderSP(); initMap();
};

/* ---------- carte ---------- */
async function initMap() {
  try { if (!S.cfg) S.cfg = await api('/config'); } catch { S.cfg = {}; }
  if (typeof mapboxgl === 'undefined' || !S.cfg.mapboxToken) {
    $('#map').outerHTML = `<div class="noconf"><div>${ic('pin', 28)}<h2 style="margin:10px 0 6px">Carte non configurée</h2><p class="hint">Ajoutez la variable <b>MAPBOX_TOKEN</b> (jeton public Mapbox, commençant par pk.) dans l'environnement du serveur. La recherche fonctionne sans carte.</p></div></div>`; return;
  }
  mapboxgl.accessToken = S.cfg.mapboxToken;
  S.map = new mapboxgl.Map({ container: 'map', style: 'mapbox://styles/mapbox/streets-v12', center: [15.3, -4.3], zoom: 2.4, pitchWithRotate: false, dragRotate: false });
  S.map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');
  S.map.on('load', () => { if (S.mode === 'hotel' && S.hotels.length) { drawPins(); drawDeck(); } if (S.mode === 'flight' && S.flights.length) { drawDeck(); drawRoute(); } });
}
const pad = () => document.body.classList.contains('os') ? { top: 38, bottom: 38, left: 36, right: 36 } : ({ top: 90, bottom: 340, left: innerWidth > 980 ? 450 : 30, right: 40 });
function setMapLayout(mode) { const v=$('#view'); if(!v)return; v.classList.remove('map-wide','map-hidden'); if(mode==='wide')v.classList.add('map-wide'); if(mode==='hidden')v.classList.add('map-hidden'); localStorage.setItem('luvia_map_layout',mode); if(S.map)requestAnimationFrame(()=>S.map.resize()); }
function mapLayoutControls() { const mode=localStorage.getItem('luvia_map_layout')||'standard'; return '<div class="map-layout-controls" aria-label="Disposition de la carte"><span>Carte</span><button type="button" data-map-layout="standard" class="'+(mode==='standard'?'on':'')+'">Standard</button><button type="button" data-map-layout="wide" class="'+(mode==='wide'?'on':'')+'">Agrandir</button><button type="button" data-map-layout="hidden" class="'+(mode==='hidden'?'on':'')+'">Masquer</button></div>'; }
async function geocode(q) {
  if (!S.cfg?.mapboxToken || !q) return null;
  try {
    const r = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(q)}&limit=1&language=fr&access_token=${S.cfg.mapboxToken}`);
    const f = (await r.json()).features?.[0]; if (!f) return null;
    return { center: f.geometry.coordinates, bbox: f.properties?.bbox || f.bbox };
  } catch { return null; }
}
async function flyToPlace(q) {
  const g = await geocode(q); if (!g || !S.map) return;
  if (g.bbox) S.map.fitBounds([[g.bbox[0], g.bbox[1]], [g.bbox[2], g.bbox[3]]], { padding: pad(), duration: 1600, maxZoom: 12 }); else S.map.flyTo({ center: g.center, zoom: 11, duration: 1600 });
}
function drawPins() {
  S.markers.forEach(m => m.remove()); S.markers.clear(); if (!S.map) return;
  const b = new mapboxgl.LngLatBounds();
  S.hotels.forEach(h => {
    if (!h.latitude || !h.longitude) return;
    const el = document.createElement('div'), btn = document.createElement('button'); btn.className = 'pin'; btn.textContent = moneyR(h.price, h.currency); btn.setAttribute('aria-label', h.name + ', ' + moneyR(h.price, h.currency)); el.appendChild(btn);
    btn.onclick = e => { e.stopPropagation(); selectHotel(h.id, { scroll: true, open: false }); };
    S.markers.set(h.id, new mapboxgl.Marker({ element: el }).setLngLat([h.longitude, h.latitude]).addTo(S.map)); b.extend([h.longitude, h.latitude]);
  });
  if (!b.isEmpty()) S.map.fitBounds(b, { padding: pad(), duration: 1400, maxZoom: 14 });
  if (S.sel) S.markers.get(S.sel)?.getElement().firstChild.classList.add('on');
}
function drawRoute() {
  if (!S.map || !S.iata) return; const l = S.fq.legs[0], A = iataFind(l.origin), B = iataFind(l.destination);
  ['route', 'route-pts'].forEach(i => { if (S.map.getLayer(i)) S.map.removeLayer(i); if (S.map.getSource(i)) S.map.removeSource(i); });
  S.markers.forEach(m => m.remove()); S.markers.clear();
  if (!A?.lng || !B?.lng) return;
  const pts = Array.from({ length: 41 }, (_, i) => { const t = i / 40, mx = (A.lng + B.lng) / 2, my = (A.lat + B.lat) / 2 + Math.hypot(B.lng - A.lng, B.lat - A.lat) * .18; return [(1 - t) ** 2 * A.lng + 2 * (1 - t) * t * mx + t * t * B.lng, (1 - t) ** 2 * A.lat + 2 * (1 - t) * t * my + t * t * B.lat]; });
  S.map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: pts } } });
  S.map.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#0a0a0a', 'line-width': 2.5, 'line-dasharray': [2, 2] } });
  [[A, l.origin], [B, l.destination]].forEach(([p, c]) => { const el = document.createElement('div'); el.innerHTML = `<span class="pin">${esc(c)}</span>`; S.markers.set(c, new mapboxgl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(S.map)); });
  S.map.fitBounds([[Math.min(A.lng, B.lng), Math.min(A.lat, B.lat)], [Math.max(A.lng, B.lng), Math.max(A.lat, B.lat)]], { padding: pad(), duration: 1400, maxZoom: 6 });
}

/* ---------- autocomplétion ---------- */
function attachAC(input, list, fetcher, onPick) {
  let items = [], k = -1; const close = () => { list.hidden = true; k = -1; };
  const draw = () => { list.innerHTML = items.map((it, i) => `<button type="button" class="${i === k ? 'k' : ''}" data-i="${i}">${ic(it.icon || 'pin', 16)}<span>${esc(it.label)}<small>${esc(it.sub || '')}</small></span></button>`).join(''); list.hidden = !items.length; $$('button', list).forEach(b => b.onmousedown = e => { e.preventDefault(); pick(+b.dataset.i); }); };
  const pick = i => { const it = items[i]; if (!it) return; input.value = it.value; close(); onPick(it); };
  input.addEventListener('input', debounce(async () => { const q = input.value.trim(); if (q.length < 2) return close(); try { items = await fetcher(q); k = -1; draw(); } catch { close(); } }, 220));
  input.addEventListener('keydown', e => { if (list.hidden) return; if (e.key === 'ArrowDown') { k = Math.min(items.length - 1, k + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { k = Math.max(0, k - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter' && k >= 0) { pick(k); e.preventDefault(); } else if (e.key === 'Escape') close(); });
  input.addEventListener('blur', () => setTimeout(close, 120));
}
const placeFetcher = async q => (await (await fetch('/search-places?language=fr&query=' + encodeURIComponent(q))).json()).data.slice(0, 7).map(p => ({ label: p.name, sub: p.address || p.country, value: p.name, placeId: p.placeId, country: p.country }));
async function loadIata() {
  if (S.iata) return S.iata; S.iata = [];
  try {
    const d = (await (await fetch('/data/iata-codes?language=fr')).json()).data || [];
    S.iata = d.map(x => ({ code: String(x.iataCode || x.code || x.iata_code || x.iata || '').toUpperCase(), name: x.name || x.airportName || x.airport || '', city: x.city || x.cityName || '', country: x.country || x.countryName || '', lat: Number(x.latitude ?? x.lat), lng: Number(x.longitude ?? x.lon ?? x.lng) })).filter(x => x.code.length === 3);
  } catch { }
  return S.iata;
}
const iataFind = c => S.iata?.find(x => x.code === String(c).toUpperCase());
const iataFetcher = async q => { const list = await loadIata(), s = q.toLowerCase(); return list.filter(x => x.code.toLowerCase().startsWith(s) || (x.city + ' ' + x.name).toLowerCase().includes(s)).sort((a, b) => (b.code.toLowerCase() === s) - (a.code.toLowerCase() === s)).slice(0, 7).map(x => ({ icon: 'plane', label: `${x.code} · ${x.city || x.name}`, sub: [x.name, x.country].filter(Boolean).join(' · '), value: x.code })); };

/* ---------- panneau de recherche ---------- */
function renderSP() {
  const sp = $('#sp'); if (!sp) return;
  sp.innerHTML = mapLayoutControls() + `<div class="seg" role="tablist"><button data-m="hotel" class="${S.mode === 'hotel' ? 'on' : ''}">${ic('hotel', 17)}Hôtels</button><button data-m="flight" class="${S.mode === 'flight' ? 'on' : ''}">${ic('plane', 17)}Vols</button></div>` + (S.mode === 'hotel' ? hotelForm() : flightForm());
  $$('[data-map-layout]',sp).forEach(b=>b.onclick=()=>{setMapLayout(b.dataset.mapLayout);$$('[data-map-layout]',sp).forEach(x=>x.classList.toggle('on',x===b));});
  $$('.seg button', sp).forEach(b => b.onclick = () => go('search/' + b.dataset.m));
  S.mode === 'hotel' ? wireHotel(sp) : wireFlight(sp);
}
const roomsHTML = () => S.rooms.map((r, i) => `<div class="room"><header>Chambre ${i + 1}${S.rooms.length > 1 ? `<button type="button" class="link" data-rm="${i}">Retirer</button>` : ''}</header>
  ${stepper('Adultes', '18 ans et plus', 'ra:' + i, r.adults, 1, 8)}${stepper('Enfants', '0 à 17 ans', 'rc:' + i, r.children.length, 0, 6)}
  ${r.children.length ? `<div class="ages">${r.children.map((a, j) => `<select data-age="${i}:${j}" aria-label="Âge de l'enfant ${j + 1}">${ageOpts(0, 17, a)}</select>`).join('')}</div>` : ''}</div>`).join('');
function hotelForm() {
  const q = S.hq;
  return `<label>Destination<div class="ac"><input id="dest" autocomplete="off" placeholder="Paris, Dubaï, Kinshasa…" value="${esc(q.dest)}"><div class="aclist" id="acl" hidden></div></div></label>
  <div class="row2"><label>Code pays<input id="cc" maxlength="2" placeholder="FR" value="${esc(q.cc)}" style="text-transform:uppercase"></label><label>Nationalité du client<input id="nat" maxlength="2" value="${esc(q.nat)}" style="text-transform:uppercase"></label></div>
  <div class="row2"><label>Arrivée<input id="ci" type="date" min="${TODAY()}" max="${MAXD()}" value="${q.ci}"></label><label>Départ<input id="co" type="date" min="${addDays(q.ci, 1)}" value="${q.co}"></label></div>
  <div id="rooms">${roomsHTML()}</div>
  <div class="row2" style="align-items:end"><button type="button" class="btn small" id="addroom" ${S.rooms.length >= 4 ? 'disabled' : ''}>${ic('plus', 14)}Chambre</button><label style="margin:0">Devise<select id="cur">${['USD', 'EUR'].map(c => `<option ${c === q.cur ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
  <button class="btn solid big" id="go" style="margin-top:16px">${ic('search', 18)}<span>Rechercher · ${nights()} nuit${nights() > 1 ? 's' : ''}</span></button>`;
}
function readHotel() { const q = S.hq; q.dest = $('#dest').value.trim(); q.cc = $('#cc').value.trim().toUpperCase(); q.nat = ($('#nat').value.trim() || 'CD').toUpperCase(); q.ci = $('#ci').value; q.co = $('#co').value; q.cur = $('#cur').value; }
function wireHotel(sp) {
  attachAC($('#dest'), $('#acl'), placeFetcher, it => { S.place = { placeId: it.placeId, name: it.value }; flyToPlace(it.label + ' ' + (it.sub || '')); });
  $('#dest').oninput = () => { if (S.place && S.place.name !== $('#dest').value) S.place = null; };
  $('#ci').onchange = () => { readHotel(); if (S.hq.co <= S.hq.ci) S.hq.co = addDays(S.hq.ci, 1); renderSP(); };
  $('#co').onchange = () => { readHotel(); renderSP(); };
  $('#addroom').onclick = () => { readHotel(); S.rooms.push({ adults: 2, children: [] }); renderSP(); };
  sp.onclick = e => {
    const st = e.target.closest('[data-st]'), rm = e.target.closest('[data-rm]');
    if (st) { readHotel(); const [t, i] = st.dataset.st.split(':'), r = S.rooms[+i], d = +st.dataset.d; if (t === 'ra') r.adults += d; else if (d > 0) r.children.push(7); else r.children.pop(); renderSP(); }
    if (rm) { readHotel(); S.rooms.splice(+rm.dataset.rm, 1); renderSP(); }
  };
  sp.onchange = e => { const a = e.target.dataset.age; if (a) { const [i, j] = a.split(':'); S.rooms[+i].children[+j] = +e.target.value; } };
  $('#go').onclick = searchHotels;
}
async function searchHotels() {
  readHotel(); const q = S.hq;
  if (!q.dest && !q.cc) return toast('Indiquez une destination');
  if (!(S.place && S.place.name === q.dest) && !(q.dest && q.cc.length === 2)) return toast('Choisissez une suggestion ou indiquez le code pays (ex. FR)');
  if (!q.ci || !q.co || q.co <= q.ci) return toast('Vérifiez les dates');
  const b = $('#go'); b.disabled = true; b.lastElementChild.textContent = 'Recherche…'; showSkeleton(); flyToPlace(q.dest + ' ' + q.cc);
  try {
    const body = { checkin: q.ci, checkout: q.co, currency: q.cur, guestNationality: q.nat, maxRatesPerHotel: 3, occupancies: S.rooms.map(r => ({ adults: r.adults, ...(r.children.length ? { children: r.children } : {}) })) };
    if (S.place && S.place.name === q.dest) body.placeId = S.place.placeId; else { body.cityName = q.dest; body.countryCode = q.cc; }
    const r = await send('/integrations/liteapi/hotels/search', body);
    S.hotels = r.data; S.sel = null; closePanel(); drawDeck(); drawPins();
    if (!S.hotels.length) toast('Aucun hôtel disponible pour ces critères');
  } catch (x) { S.hotels = []; drawDeck(); toast(x.message); }
  finally { const g = $('#go'); if (g) { g.disabled = false; g.lastElementChild.textContent = `Rechercher · ${nights()} nuit${nights() > 1 ? 's' : ''}`; } }
}

/* ---------- résultats : carrousel ---------- */
function showSkeleton() { const d = $('#deck'); d.hidden = false; d.innerHTML = '<div class="sk"></div>'.repeat(5); $('#deckbar').hidden = true; }
function drawDeck() {
  const d = $('#deck'), bar = $('#deckbar'); if (!d) return;
  const list = S.mode === 'hotel' ? S.hotels : S.flights;
  document.body.classList.toggle('has-results', list.length > 0);
  if (!list.length) { d.hidden = true; bar.hidden = true; return; }
  d.hidden = false; bar.hidden = false;
  const where = S.mode === 'hotel' ? S.hq.dest : `${S.fq.legs[0].origin} → ${S.fq.legs[0].destination}`;
  bar.innerHTML = `<span class="tag">${list.length} ${S.mode === 'hotel' ? 'hôtel' : 'offre'}${list.length > 1 ? 's' : ''} · ${esc(where)}</span><span class="nav"><button class="btn small editq" id="editq">Modifier</button><button class="iconbtn" data-n="-1" aria-label="Précédent">${ic('left', 18)}</button><button class="iconbtn" data-n="1" aria-label="Suivant">${ic('right', 18)}</button><button class="iconbtn" id="dx" aria-label="Masquer les résultats">${ic('x', 18)}</button></span>`;
  $$('[data-n]', bar).forEach(b => b.onclick = () => d.scrollBy({ left: +b.dataset.n * 290, behavior: 'smooth' }));
  $('#dx', bar).onclick = () => { d.hidden = true; bar.hidden = true; document.body.classList.remove('has-results'); };
  $('#editq', bar).onclick = () => $('#dx', bar).click();
  d.innerHTML = S.mode === 'hotel' ? S.hotels.slice(0, 80).map(hotelCard).join('') : S.flights.slice(0, 60).map(flightCard).join('');
  $$('.hc', d).forEach(c => {
    c.onclick = () => selectHotelOrFlight(c.dataset.id);
    c.onmouseenter = () => S.markers.get(c.dataset.id)?.getElement().firstChild.classList.add('on');
    c.onmouseleave = () => { if (S.sel !== c.dataset.id) S.markers.get(c.dataset.id)?.getElement().firstChild.classList.remove('on'); };
  });
}
function hotelCard(h) {
  const n = nights(), photo = h.main_photo ? `style="background-image:url('${esc(h.main_photo)}')"` : '';
  return `<button class="hc ${S.sel === h.id ? 'on' : ''}" data-id="${esc(h.id)}"><div class="ph" ${photo}>${h.main_photo ? '' : `<span class="nophoto">${ic('hotel', 34)}</span>`}${h.refundable ? '<span class="pill">Annulation gratuite</span>' : ''}</div><div class="bd"><b>${esc(h.name)}</b>
    <div class="meta">${h.starRating ? stars(h.starRating) : ''}${h.rating ? `<span>${Number(h.rating).toFixed(1)}${h.reviewCount ? ' · ' + h.reviewCount + ' avis' : ''}</span>` : ''}</div>
    <div class="meta" style="margin-top:-4px">${esc(h.city || h.address || '')}</div><div class="price"><strong>${moneyR(h.price, h.currency)}</strong><small>${n} nuit${n > 1 ? 's' : ''} · ${moneyR(h.price / n, h.currency)}/nuit</small></div></div></button>`;
}
function selectHotelOrFlight(id) { S.mode === 'hotel' ? selectHotel(id, { open: true }) : openFlight(S.flights.find(f => f.id === id)); }
function selectHotel(id, o = {}) {
  S.markers.forEach(m => m.getElement().firstChild.classList.remove('on')); S.sel = id;
  const h = S.hotels.find(x => x.id === id); if (!h) return;
  S.markers.get(id)?.getElement().firstChild.classList.add('on');
  if (S.map && h.latitude && h.longitude) S.map.flyTo({ center: [h.longitude, h.latitude], zoom: Math.max(S.map.getZoom(), 13.5), duration: 900, padding: { left: innerWidth > 980 ? 400 : 0 } });
  $$('.hc').forEach(c => c.classList.toggle('on', c.dataset.id === id));
  const c = $(`.hc[data-id="${CSS.escape(id)}"]`); if (o.scroll && c) c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  if (o.open) openHotel(h);
}

/* ---------- détail hôtel ---------- */
const occSummary = () => S.rooms.map(r => `${r.adults} adulte${r.adults > 1 ? 's' : ''}${r.children.length ? `, ${r.children.length} enfant${r.children.length > 1 ? 's' : ''} (${r.children.join(', ')} ans)` : ''}`).join(' | ');
async function openHotel(h) {
  const p = $('#panel'); p.hidden = false; $('#cartpanel').hidden = true; const n = nights();
  const offers = h.offers?.length ? h.offers : [{ offerId: h.offerId, name: h.roomName, boardName: h.boardName, price: h.price, currency: h.currency, refundable: h.refundable }];
  const paint = d => {
    const imgs = (d?.hotelImages || []).map(i => i.url).filter(Boolean).slice(0, 14); if (!imgs.length && h.main_photo) imgs.push(h.main_photo);
    p.innerHTML = `<header><div><h1>${esc(h.name)}</h1><div class="meta">${h.starRating ? stars(h.starRating) : ''}<span>${esc([h.address, h.city].filter(Boolean).join(', '))}</span></div></div><button class="iconbtn" id="x" aria-label="Fermer">${ic('x', 18)}</button></header>
    ${imgs.length ? `<div class="gal">${imgs.map(u => `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">`).join('')}</div>` : ''}
    <div class="meta" style="margin-top:12px">${h.rating ? `<b style="color:var(--ink)">${Number(h.rating).toFixed(1)} / 10</b><span>${h.reviewCount || 0} avis</span>` : '<span>Pas encore d\'avis</span>'}<span>${n} nuit${n > 1 ? 's' : ''} · ${esc(S.hq.ci)} → ${esc(S.hq.co)}</span></div>
    ${d?.description ? `<section><h2>Présentation</h2><div class="clamp" id="desc">${esc(String(d.description).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())}</div><button class="link" id="more">Lire la suite</button></section>` : d === null ? '<section><div class="sk" style="width:100%;height:90px"></div></section>' : ''}
    <section><h2>Tarifs et conditions</h2>${offers.map((o, i) => `<div class="offer"><div><b>${esc(o.name)}</b><small>${esc(o.boardName || 'Repas selon conditions')}</small><small>${o.refundable ? 'Annulation gratuite' + (o.cancelBefore ? ' jusqu\'au ' + day(o.cancelBefore) : ' selon conditions') : 'Non remboursable'}</small></div><div class="pr"><strong>${moneyR(o.price, o.currency)}</strong><button class="btn small solid" data-add="${i}">Ajouter</button></div></div>`).join('')}
      <p class="hint">Prix total du séjour pour ${esc(occSummary())}. Le prix peut évoluer jusqu'à la réservation.</p></section>
    ${d?.hotelFacilities?.length ? `<section><h2>Équipements</h2><div class="fac">${d.hotelFacilities.slice(0, 18).map(f => `<span>${esc(f)}</span>`).join('')}</div></section>` : ''}`;
    $('#x').onclick = () => closePanel(); const m = $('#more'); if (m) m.onclick = () => { $('#desc').classList.remove('clamp'); m.remove(); };
    $$('[data-add]', p).forEach(b => b.onclick = () => { const o = offers[b.dataset.add]; addToCart({ type: 'hotel', title: h.name, detail: `${o.name} · ${n} nuit${n > 1 ? 's' : ''} · ${S.hq.ci} → ${S.hq.co} · ${occSummary()}`, price: o.price, cost: o.price, currency: o.currency, providerId: o.offerId, startDate: S.hq.ci, endDate: S.hq.co, providerData: { hotelId: h.hotelId, offerId: o.offerId, occupancies: S.rooms } }); });
  };
  paint(null);
  try { const d = (await (await fetch('/hotel-details?hotelId=' + encodeURIComponent(h.hotelId) + '&language=fr')).json()).data; if (S.sel === h.id) paint(d || {}); } catch { if (S.sel === h.id) paint({}); }
}

/* ---------- vols ---------- */
const cabins = [['ECONOMY', 'Économique'], ['PREMIUM_ECONOMY', 'Premium économique'], ['BUSINESS', 'Affaires'], ['FIRST', 'Première']];
function legRow(l, i, multi) {
  return `<div class="row2"><label>${multi ? 'Vol ' + (i + 1) + ' · ' : ''}Départ<div class="ac"><input data-orig="${i}" maxlength="40" autocomplete="off" placeholder="FIH" value="${esc(l.origin)}" style="text-transform:uppercase"><div class="aclist" hidden></div></div></label><label>Arrivée<div class="ac"><input data-dest="${i}" maxlength="40" autocomplete="off" placeholder="CDG" value="${esc(l.destination)}" style="text-transform:uppercase"><div class="aclist" hidden></div></div></label></div>
  ${multi ? `<div class="row2"><label>Date<input type="date" data-date="${i}" min="${TODAY()}" max="${MAXD()}" value="${l.date}"></label>${i > 1 ? `<button type="button" class="btn small" data-rmleg="${i}" style="align-self:center;margin-top:10px">Retirer</button>` : '<span></span>'}</div>` : ''}`;
}
function flightForm() {
  const f = S.fq, multi = f.trip === 'multi';
  return `<div class="seg"><button data-trip="round" class="${f.trip === 'round' ? 'on' : ''}">Aller-retour</button><button data-trip="one" class="${f.trip === 'one' ? 'on' : ''}">Aller simple</button><button data-trip="multi" class="${multi ? 'on' : ''}">Multi-villes</button></div>
  ${f.legs.slice(0, multi ? 5 : 1).map((l, i) => legRow(l, i, multi)).join('')}
  ${multi ? `<button type="button" class="btn small" id="addleg" ${f.legs.length >= 5 ? 'disabled' : ''}>${ic('plus', 14)}Ajouter un vol</button>` : `<div class="row2"><label>Date aller<input type="date" data-date="0" min="${TODAY()}" max="${MAXD()}" value="${f.legs[0].date}"></label>${f.trip === 'round' ? `<label>Date retour<input type="date" id="ret" min="${f.legs[0].date}" max="${MAXD()}" value="${f.ret}"></label>` : '<span></span>'}</div>`}
  <div class="room" style="margin-top:12px">${stepper('Adultes', '12 ans et plus', 'fa', f.adults, 1, 9)}${stepper('Enfants', '2 à 11 ans', 'fc', f.children.length, 0, 8)}${f.children.length ? `<div class="ages">${f.children.map((a, j) => `<select data-cage="${j}" aria-label="Âge enfant ${j + 1}">${ageOpts(2, 11, a)}</select>`).join('')}</div>` : ''}
  ${stepper('Bébés', 'Moins de 2 ans', 'fi', f.infants.length, 0, f.adults)}${f.infants.length ? `<div class="ages">${f.infants.map((a, j) => `<select data-iage="${j}" aria-label="Âge bébé ${j + 1}">${ageOpts(0, 1, a)}</select>`).join('')}</div>` : ''}</div>
  <div class="row2"><label>Classe<select id="cabin">${cabins.map(c => `<option value="${c[0]}" ${c[0] === f.cabin ? 'selected' : ''}>${c[1]}</option>`).join('')}</select></label><label>Devise<select id="fcur">${['USD', 'EUR'].map(c => `<option ${c === f.cur ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
  <div class="toggles"><label><input type="checkbox" id="direct" ${f.direct ? 'checked' : ''}>Vols directs</label><label><input type="checkbox" id="refund" ${f.refundable ? 'checked' : ''}>Remboursables</label></div>
  <button class="btn solid big" id="go">${ic('search', 18)}<span>Rechercher les vols</span></button>`;
}
function readFlight() {
  const f = S.fq; $$('[data-orig]').forEach(i => f.legs[+i.dataset.orig].origin = i.value.trim().toUpperCase().slice(0, 3)); $$('[data-dest]').forEach(i => f.legs[+i.dataset.dest].destination = i.value.trim().toUpperCase().slice(0, 3));
  $$('[data-date]').forEach(i => f.legs[+i.dataset.date].date = i.value); if ($('#ret')) f.ret = $('#ret').value;
  f.cabin = $('#cabin').value; f.cur = $('#fcur').value; f.direct = $('#direct').checked; f.refundable = $('#refund').checked;
}
function wireFlight(sp) {
  const f = S.fq;
  $$('.ac', sp).forEach(w => { const inp = $('input', w); attachAC(inp, $('.aclist', w), iataFetcher, it => { inp.value = it.value; }); });
  loadIata();
  sp.onclick = e => {
    const t = e.target.closest('[data-trip]'), st = e.target.closest('[data-st]'), rl = e.target.closest('[data-rmleg]');
    if (t) { readFlight(); f.trip = t.dataset.trip; if (f.trip === 'multi' && f.legs.length < 2) f.legs.push({ origin: f.legs[0].destination, destination: '', date: addDays(f.legs[0].date, 7) }); renderSP(); }
    if (st) { readFlight(); const k = st.dataset.st, d = +st.dataset.d; if (k === 'fa') { f.adults += d; f.infants.length > f.adults && f.infants.pop(); } else if (k === 'fc') d > 0 ? f.children.push(7) : f.children.pop(); else d > 0 ? f.infants.push(0) : f.infants.pop(); renderSP(); }
    if (rl) { readFlight(); f.legs.splice(+rl.dataset.rmleg, 1); renderSP(); }
  };
  sp.onchange = e => { const d = e.target.dataset; if (d.cage !== undefined) f.children[+d.cage] = +e.target.value; if (d.iage !== undefined) f.infants[+d.iage] = +e.target.value; };
  if ($('#addleg')) $('#addleg').onclick = () => { readFlight(); const l = f.legs[f.legs.length - 1]; f.legs.push({ origin: l.destination, destination: '', date: addDays(l.date, 5) }); renderSP(); };
  $('#go').onclick = searchFlights;
}
async function searchFlights() {
  readFlight(); const f = S.fq, multi = f.trip === 'multi', legs = f.legs.slice(0, multi ? 5 : 1).map(l => ({ ...l }));
  if (f.trip === 'round') legs.push({ origin: legs[0].destination, destination: legs[0].origin, date: f.ret });
  for (const l of legs) { if (!/^[A-Z]{3}$/.test(l.origin) || !/^[A-Z]{3}$/.test(l.destination)) return toast('Renseignez les codes aéroport (3 lettres, ex. FIH, CDG)'); if (!l.date || l.date < TODAY()) return toast('Vérifiez les dates'); if (l.date > MAXD()) return toast('Les dates doivent être dans moins de 11 mois'); }
  if (f.trip === 'round' && f.ret < legs[0].date) return toast('Le retour doit suivre l\'aller');
  const body = { legs: legs.map((l, i) => ({ ...l, ...(f.trip === 'round' ? { direction: i ? 'INBOUND' : 'OUTBOUND' } : {}) })), adults: f.adults, children: f.children.length, infants: f.infants.length, currency: f.cur, country: 'CD', cabinClass: f.cabin };
  if (f.children.length) body.childrenAges = f.children; if (f.infants.length) body.infantAges = f.infants;
  if (f.direct || f.refundable) body.filters = { ...(f.direct ? { maxStops: 0 } : {}), ...(f.refundable ? { refundableOnly: true } : {}) };
  S.fl = legs; const b = $('#go'); b.disabled = true; b.lastElementChild.textContent = 'Recherche…'; showSkeleton();
  try {
    await loadIata(); const r = await send('/integrations/liteapi/flights/search', body);
    S.rawFlights = r.data; S.flights = flightsFrom(r.data, f.cur); S.sel = null; closePanel(); drawDeck(); drawRoute();
    if (!S.flights.length) toast('Aucune offre pour ces critères');
  } catch (x) { S.flights = []; drawDeck(); toast(x.message); }
  finally { const g = $('#go'); if (g) { g.disabled = false; g.lastElementChild.textContent = 'Rechercher les vols'; } }
}
/* Lecture tolérante de la réponse LiteAPI (journeys → offers). Ajoutez ?debug à l'adresse pour voir la réponse brute. */
const pick = (...v) => v.find(x => x !== undefined && x !== null && x !== '');
const hhmm = x => { const m = String(x ?? '').match(/(?:T|^)(\d{2}:\d{2})/); return m ? m[1] : (x || '—'); };
function dur(x) { if (typeof x === 'number') return `${Math.floor(x / 60)} h ${String(x % 60).padStart(2, '0')}`; const m = String(x || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?/); return m ? `${m[1] || 0} h ${String(m[2] || 0).padStart(2, '0')}` : (x || ''); }
function flightsFrom(data, cur) {
  const out = []; (Array.isArray(data) ? data : []).forEach((j, ji) => { const offers = Array.isArray(j.offers) && j.offers.length ? j.offers : [j]; offers.forEach((o, oi) => out.push(normFlight(j, o, `${ji}-${oi}`, cur))); });
  return out.filter(f => f.price > 0);
}
function normFlight(j, o, k, cur) {
  const segs = pick(j.segments, o.segments, j.legs, o.legs, j.itineraries?.[0]?.segments, []) || [], a = segs[0] || {}, z = segs[segs.length - 1] || a;
  const price = [o.price?.amount, o.price?.total, o.totalAmount, o.total?.amount, o.total, o.amount, typeof o.price === 'number' ? o.price : null, j.price?.amount, j.totalAmount].map(Number).find(n => n > 0) || 0;
  const stops = pick(o.stops, j.stops, segs.length ? segs.length - 1 : undefined);
  return { id: String(pick(o.offerId, j.offerId, o.id, j.id, k)) + '#' + k, offerId: pick(o.offerId, j.offerId, o.id, j.id), price, currency: pick(o.price?.currency, o.currency, j.currency, cur),
    airline: pick(o.owner?.name, j.owner?.name, o.airline?.name, j.airline?.name, o.airlineName, j.airlineName, a.marketingCarrier?.name, a.carrier?.name, a.airline?.name, typeof a.carrier === 'string' ? a.carrier : null, 'Compagnie aérienne'),
    code: pick(o.owner?.iataCode, j.owner?.iataCode, a.marketingCarrier?.iataCode, a.carrier?.iataCode, ''),
    dep: hhmm(pick(j.departureTime, o.departureTime, a.departureTime, a.departure?.time, a.departure?.at, a.departureDateTime)), arr: hhmm(pick(j.arrivalTime, o.arrivalTime, z.arrivalTime, z.arrival?.time, z.arrival?.at, z.arrivalDateTime)),
    duration: dur(pick(j.duration, o.duration, a.duration, j.totalDuration)), stops: typeof stops === 'number' ? stops : null, bag: pick(o.baggage?.included, j.baggage?.included), cheapest: !!(o.isCheapest || j.isCheapest), refundable: pick(o.refundable, j.refundable, o.fareRules?.refundable), fare: pick(o.fareFamily, j.fareFamily, ''), exp: pick(o.expiration, j.expiration), segs, raw: { j, o } };
}
function flightCard(f) {
  const l = S.fl || [], O = l[0]?.origin || '', D = l[0]?.destination || '', bag = f.bag === true ? 'Bagage inclus' : f.bag === false ? 'Sans bagage en soute' : (typeof f.bag === 'string' ? f.bag : '');
  return `<button class="hc fc ${S.sel === f.id ? 'on' : ''}" data-id="${esc(f.id)}"><div class="bd"><div style="display:flex;justify-content:space-between;align-items:center"><b>${esc(f.airline)}</b>${f.cheapest ? '<span class="pill solid">Meilleur prix</span>' : ''}</div>
  <div class="route"><div><b>${esc(f.dep)}</b><small>${esc(O)}</small></div><div class="ln"><span>${esc(f.duration || (f.stops === 0 ? 'Direct' : ''))}</span></div><div style="text-align:right"><b>${esc(f.arr)}</b><small>${esc(D)}</small></div></div>
  <div class="meta">${f.stops === null ? '' : f.stops === 0 ? 'Direct' : f.stops + ' escale' + (f.stops > 1 ? 's' : '')}${bag ? ' · ' + esc(bag) : ''}${f.refundable === true ? ' · Remboursable' : ''}</div><div class="price"><strong>${moneyR(f.price, f.currency)}</strong><small>total passagers</small></div></div></button>`;
}
function openFlight(f) {
  if (!f) return; S.sel = f.id; $$('.hc').forEach(c => c.classList.toggle('on', c.dataset.id === f.id));
  const p = $('#panel'), l = S.fl || [], pax = S.fq.adults + S.fq.children.length + S.fq.infants.length; p.hidden = false; $('#cartpanel').hidden = true;
  const route = l.map(x => `${x.origin} → ${x.destination}`).join(' · '), dates = l.map(x => day(x.date)).join(' · ');
  p.innerHTML = `<header><div><h1>${esc(f.airline)}</h1><span class="hint" style="margin:0">${esc(route)}</span></div><button class="iconbtn" id="x" aria-label="Fermer">${ic('x', 18)}</button></header>
  <dl class="kv"><dt>Dates</dt><dd>${esc(dates)}</dd><dt>Départ → arrivée</dt><dd>${esc(f.dep)} → ${esc(f.arr)}</dd>${f.duration ? `<dt>Durée</dt><dd>${esc(f.duration)}</dd>` : ''}${f.stops !== null ? `<dt>Escales</dt><dd>${f.stops === 0 ? 'Vol direct' : f.stops}</dd>` : ''}<dt>Passagers</dt><dd>${pax}</dd><dt>Classe</dt><dd>${esc(cabins.find(c => c[0] === S.fq.cabin)?.[1] || '')}</dd>${f.fare ? `<dt>Tarif</dt><dd>${esc(f.fare)}</dd>` : ''}${f.refundable !== undefined ? `<dt>Remboursement</dt><dd>${f.refundable ? 'Remboursable' : 'Non remboursable'}</dd>` : ''}<dt class="tot">Prix total</dt><dd class="tot">${money(f.price, f.currency)}</dd></dl>
  <p class="hint">Le prix affiché est indicatif : il est revérifié auprès de la compagnie avant la réservation, et les offres expirent rapidement.</p>
  <div class="actions"><button class="btn solid" id="addf">${ic('plus', 16)}Ajouter au dossier</button></div>
  ${/[?&]debug/.test(location.href + location.hash) ? `<section><h2>Réponse brute</h2><pre style="white-space:pre-wrap;font-size:11px;max-height:260px;overflow:auto;background:#f5f5f5;padding:10px;border-radius:10px">${esc(JSON.stringify(f.raw, null, 1).slice(0, 6000))}</pre></section>` : ''}`;
  $('#x').onclick = closePanel;
  $('#addf').onclick = () => addToCart({ type: 'flight', title: `${f.airline} · ${route}`, detail: `${dates} · ${pax} passager${pax > 1 ? 's' : ''} · ${cabins.find(c => c[0] === S.fq.cabin)?.[1]}`, price: f.price, cost: f.price, currency: f.currency, providerId: f.offerId, startDate: l[0]?.date, endDate: l[l.length - 1]?.date, providerData: { offerId: f.offerId, legs: l, passengers: { adults: S.fq.adults, children: S.fq.children, infants: S.fq.infants } } });
}
