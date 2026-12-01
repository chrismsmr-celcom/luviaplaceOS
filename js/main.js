// ============================================
// main.js - Fichier principal LuviaPlace (CORRIGÉ)
// ============================================

(function() {
    'use strict';

    // ============================================
    // CONFIGURATION
    // ============================================
    var API_BASE_URL = window.location.origin;
    var sharedState = { dest: '' };

    // ============================================
    // UTILITAIRES
    // ============================================
    function scrollHorizontal(id, amount) {
        var c = document.getElementById(id);
        if (c) c.scrollBy({ left: amount, behavior: 'smooth' });
    }
    window.scrollHorizontal = scrollHorizontal;

    function getNights(a, b) {
        if (!a || !b) return 1;
        var d = Math.ceil(Math.abs(new Date(b) - new Date(a)) / 86400000);
        return d > 0 ? d : 1;
    }

    function formatDate(d) {
        return d.toISOString().slice(0, 10);
    }

    function addDays(base, days) {
        var d = new Date(base);
        d.setDate(d.getDate() + days);
        return d;
    }

    function getDefaultCheckin() {
        return formatDate(addDays(new Date(), 1));
    }

    function getDefaultCheckout() {
        return formatDate(addDays(new Date(), 4));
    }

    var toastEl = document.getElementById('toast');
    var toastTimer;

    function showToast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function() {
            toastEl.classList.remove('show');
        }, 3200);
    }

    function flagFieldError(el) {
        if (!el) return;
        var f = el.closest('.field') || el;
        f.classList.add('field-error');
        setTimeout(function() {
            f.classList.remove('field-error');
        }, 1600);
    }

    function mapWithConcurrency(items, limit, worker) {
        return new Promise(function(resolve) {
            var results = new Array(items.length),
                next = 0,
                done = 0;
            if (items.length === 0) { resolve(results); return; }

            function runNext() {
                if (next >= items.length) return;
                var i = next++;
                worker(items[i], i).then(function(r) {
                    results[i] = r;
                    done++;
                    if (done === items.length) resolve(results);
                    else runNext();
                }).catch(function() {
                    results[i] = null;
                    done++;
                    if (done === items.length) resolve(results);
                    else runNext();
                });
            }
            for (var k = 0; k < Math.min(limit, items.length); k++) runNext();
        });
    }

    // Villes avec plusieurs aéroports
    var MULTI_AIRPORT_CITIES = {
        'londres': 'LON',
        'london': 'LON',
        'paris': 'PAR',
        'new york': 'NYC',
        'tokyo': 'TYO',
        'moscou': 'MOW',
        'moscow': 'MOW'
    };

    // ============================================
    // API CALLS
    // ============================================
    async function searchPlaces(query) {
        if (!query || query.length < 2) return [];
        try {
            var res = await fetch(API_BASE_URL + '/search-places?query=' + encodeURIComponent(query) + '&environment=production');
            var data = await res.json();
            if (data.success && data.data) {
                return data.data.map(function(p) {
                    return {
                        placeId: p.placeId || p.id,
                        name: p.name || p.displayName || p.label || 'Lieu sans nom',
                        address: p.address || p.formattedAddress || '',
                        country: p.country || ''
                    };
                });
            }
            return [];
        } catch (e) {
            console.error('Erreur searchPlaces:', e);
            return [];
        }
    }

    async function searchHotels(params) {
        try {
            var qp = new URLSearchParams({
                checkin: params.checkin || getDefaultCheckin(),
                checkout: params.checkout || getDefaultCheckout(),
                adults: params.adults || 2,
                environment: params.environment || 'production',
                limit: params.limit || 200
            });
            if (params.placeId) qp.append('placeId', params.placeId);
            if (params.aiSearch) qp.append('city', params.aiSearch);
            if (params.hotelId) qp.append('hotelId', params.hotelId);
            var res = await fetch(API_BASE_URL + '/search-hotels?' + qp.toString(), { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return await res.json();
        } catch (e) {
            console.error('Erreur searchHotels:', e);
            return { success: false, hotels: [], error: e.message };
        }
    }

    async function getUserLocation() {
        var services = [
            { url: 'https://ipapi.co/json/', parse: function(d) { return { city: d.city, country: d.country_name || d.country, countryCode: d.country_code || d.country }; } },
            { url: 'https://geolocation-db.com/json/', parse: function(d) { return { city: d.city, country: d.country_name, countryCode: d.country_code }; } }
        ];
        for (var i = 0; i < services.length; i++) {
            try {
                var controller = new AbortController();
                var t = setTimeout(function() { controller.abort(); }, 5000);
                var res = await fetch(services[i].url, { signal: controller.signal });
                clearTimeout(t);
                if (!res.ok) continue;
                var data = await res.json();
                var loc = services[i].parse(data);
                if (loc.city && loc.city !== 'unknown' && loc.city !== 'undefined') return loc;
            } catch (e) {}
        }
        try {
            var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
            var map = {
                'Africa/Kinshasa': { city: 'Kinshasa', country: 'RDC', countryCode: 'CD' },
                'Africa/Lubumbashi': { city: 'Lubumbashi', country: 'RDC', countryCode: 'CD' },
                'Europe/Paris': { city: 'Paris', country: 'France', countryCode: 'FR' },
                'Europe/London': { city: 'Londres', country: 'Royaume-Uni', countryCode: 'GB' }
            };
            if (tz && map[tz]) return map[tz];
            if (tz) {
                var region = tz.split('/')[0];
                if (region === 'Africa') return { city: 'Kinshasa', country: 'RDC', countryCode: 'CD' };
                if (region === 'Europe') return { city: 'Paris', country: 'France', countryCode: 'FR' };
            }
        } catch (e) {}
        return { city: 'Kinshasa', country: 'RDC', countryCode: 'CD' };
    }

    // ============================================
    // DONNÉES STATIQUES
    // ============================================
    var RECOMMENDED_CITIES = [
        { name: 'Paris', placeId: 'ChIJD7fiBh9u5kcRYJSMaMOCCwQ' },
        { name: 'Londres', placeId: 'ChIJdd4hrwug2EcRmSrV3Vo6llI' },
        { name: 'Milan', placeId: 'ChIJ51cu8IcbhkcRp5qU6z_f2rM' },
        { name: 'Le Cap', placeId: 'ChIJ1-4miA9QzB0R2I6FhH8uO5I' },
        { name: 'Marrakech', placeId: 'ChIJsbqj5zvepQ0R8X5Fg87gFJQ' }
    ];

    var COLLECTIONS = [
        { id: 'nairobi-top-20', title: "Our Top 20 Hotels in Nairobi", image: 'https://nuitee-hotels.b-cdn.net/hotels/ex_2fb9d9b9_z.jpg?height=480&quality=80&sharpen=true', hotelNames: ['Glee Nairobi, a Preferred LVX Hotel', 'Hyatt House Nairobi Westlands', 'Pan Pacific Serviced Suites Nairobi', 'Radisson Blu Hotel Nairobi Upper Hill', 'Fairview Hotel Nairobi, Vignette Collection by IHG', 'Hilton Garden Inn Nairobi Airport', 'Hemingways Nairobi'] },
        { id: 'kinshasa-exception', title: "Séjours d'exception à Kinshasa", image: 'https://nuitee-hotels.b-cdn.net/hotels/553418150.jpg?height=480&quality=80&sharpen=true', hotelNames: ['Protea Hotel by Marriott Kinshasa', 'Hotel Finesse', 'Ixoras Hotel', 'Four Points By Sheraton Kinshasa', 'Hilton Kinshasa', 'Léon Hôtel Kinshasa', 'Golden Tulip Kin-Oasis Kinshasa'] },
        { id: 'international-ideal', title: "Votre hébergement idéal pour l'international", image: 'https://nuitee-hotels.b-cdn.net/hotels/345067577.jpg?width=1200&height=800&quality=85&sharpen=true', hotelNames: ['Hyatt Place Dubai Al Rigga', 'Novotel Paris Centre Bercy', 'Royal Beach Tel Aviv by Isrotel exclusive', 'Fairmont Century Plaza Los Angeles at Beverly Hills', 'Only YOU Hotel Málaga'] },
        { id: 'kivu-escape', title: "Escapades au bord du lac Kivu", image: 'https://nuitee-hotels.b-cdn.net/hotels/291961649.jpg?width=1200&height=800&quality=85&sharpen=true', hotelNames: ['Lake Kivu Serena Hotel', 'Kivu Lodge', 'Bella Vista Hotel', 'Hotel Des Mille Collines', 'Kivu Paradise Resort'] }
    ];

    // ============================================
    // AFFICHAGE DES HÔTELS
    // ============================================
    function displayHotelsScroll(containerId, hotelsData, title) {
        var container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';

        if (!hotelsData || hotelsData.success === false) {
            container.innerHTML = '<div class="error-state">' + window.t('hotel.error') + '</div>';
            return;
        }
        if (!hotelsData.hotels || hotelsData.hotels.length === 0) {
            container.innerHTML = '<div class="empty-state">' + window.t('hotel.no_results') + '</div>';
            return;
        }

        var hotels = hotelsData.hotels.filter(function(h) { return h.minPrice && h.minPrice > 0; }).slice(0, 6);
        if (hotels.length === 0) {
            container.innerHTML = '<div class="empty-state">' + window.t('hotel.no_offers') + '</div>';
            return;
        }

        var checkin = getDefaultCheckin(),
            checkout = getDefaultCheckout(),
            nights = getNights(checkin, checkout);
        var currentLang = localStorage.getItem('luviaplace_language') || 'fr';
        var currentCurrency = localStorage.getItem('luviaplace_currency') || 'USD';

        hotels.forEach(async function(hotel) {
            var starRating = hotel.starRating || 3,
                fullStars = Math.min(Math.round(starRating), 5);
            var starHtml = '★'.repeat(fullStars) + '☆'.repeat(5 - fullStars);
            var pricePerNightUSD = Math.round(hotel.minPrice / nights);
            var rating = hotel.rating || 0;

            var ratingText = '';
            if (rating >= 8) ratingText = window.t('hotel.excellent');
            else if (rating >= 7) ratingText = window.t('hotel.very_good');
            else ratingText = window.t('hotel.good');

            var reviewCount = hotel.reviewCount || 0;
            var hotelId = hotel.id || '';

            var convertedPrice = pricePerNightUSD;
            if (typeof window.convertPrice === 'function') {
                convertedPrice = window.convertPrice(pricePerNightUSD, 'USD', currentCurrency);
            }
            var formattedPrice = '';
            if (typeof window.formatPrice === 'function') {
                formattedPrice = window.formatPrice(convertedPrice, currentCurrency);
            } else {
                formattedPrice = '$' + convertedPrice.toFixed(2);
            }

            var div = document.createElement('div');
            div.className = 'hotel-card-scroll';
            div.tabIndex = 0;
            div.setAttribute('role', 'link');

            var goTo = function() {
                if (hotelId) window.location.href = 'hotel-detail.html?hotelId=' + encodeURIComponent(hotelId) + '&checkin=' + checkin + '&checkout=' + checkout + '&adults=2';
            };
            div.addEventListener('click', goTo);
            div.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault();
                    goTo(); }
            });

            var img = document.createElement('img');
            img.loading = 'lazy';
            img.alt = hotel.name || 'Hôtel';
            img.src = hotel.main_photo || ('https://picsum.photos/seed/' + encodeURIComponent(hotelId || Math.random()) + '/500/380');

            var photo = document.createElement('div');
            photo.className = 'photo';
            photo.appendChild(img);

            var body = document.createElement('div');
            body.className = 'body';

            var translatedReviews = reviewCount + ' ' + window.t('hotel.reviews');
            var translatedPerNight = window.t('search.per_night');

            body.innerHTML =
                '<div class="stars">' + starHtml + '</div>' +
                '<h3>' + (hotel.name || 'Hôtel sans nom') + '</h3>' +
                '<div class="location">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                '<path d="M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12z"/>' +
                '<circle cx="12" cy="9" r="2.4"/>' +
                '</svg>' +
                '<span>' + (hotel.address || hotel.city || 'Adresse non disponible') + '</span>' +
                '</div>' +
                '<div class="card-bottom">' +
                '<div class="score-pill">' +
                '<div class="score-num">' + (rating > 0 ? rating.toFixed(1) : 'N/A') + '</div>' +
                '<div class="score-text">' + ratingText + '<b>' + translatedReviews + '</b></div>' +
                '</div>' +
                '<div class="price">' +
                '<div class="amount">' + formattedPrice + '</div>' +
                '<div class="per">' + translatedPerNight + '</div>' +
                '</div>' +
                '</div>';

            div.appendChild(photo);
            div.appendChild(body);
            container.appendChild(div);
        });
    }

    function displayCollections(results) {
        var container = document.getElementById('collectionsContainer');
        if (!container) return;
        container.innerHTML = '';
        results.forEach(function(result) {
            var collection = result.collection,
                hotels = result.hotels,
                found = result.total,
                expected = result.expected;
            var div = document.createElement('div');
            div.className = 'collection-card';
            div.tabIndex = 0;
            div.setAttribute('role', 'link');
            div.setAttribute('aria-label', collection.title);
            var goTo = function() { window.location.href = 'collection.html?id=' + encodeURIComponent(collection.id); };
            div.addEventListener('click', goTo);
            div.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault();
                    goTo(); } });
            var preview = hotels.slice(0, 2).map(function(h) { return h.name; }).join(' • ') + (found > 2 ? ' • +' + (found - 2) + ' autres' : '');
            div.innerHTML = '<img src="' + collection.image + '" alt="" loading="lazy"><div class="info"><div class="top"><h4></h4><div class="collection-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M7 17L17 7M9 7h8v8"/></svg></div></div><div class="count">' + found + '/' + expected + ' propriétés</div><div style="font-size:11px;opacity:.75;margin-top:4px;"></div></div>';
            div.querySelector('h4').textContent = collection.title;
            div.querySelector('.info > div:last-child').textContent = preview;
            container.appendChild(div);
        });
    }

    // ============================================
    // CHARGEMENT DES DONNÉES
    // ============================================
    async function loadCollectionByName(collection) {
        var checkin = getDefaultCheckin(),
            checkout = getDefaultCheckout();
        var matches = await mapWithConcurrency(collection.hotelNames, 4, async function(hotelName) {
            var result = await searchHotels({ checkin: checkin, checkout: checkout, adults: 2, aiSearch: hotelName, environment: 'production', limit: 3 });
            if (!result.success || !result.hotels || result.hotels.length === 0) return null;
            var matched = null,
                best = 0;
            result.hotels.forEach(function(hotel) {
                var nameLower = (hotel.name || '').toLowerCase(),
                    searchLower = hotelName.toLowerCase(),
                    score = 0;
                if (nameLower === searchLower) score = 100;
                else if (nameLower.includes(searchLower) || searchLower.includes(nameLower)) score = 50;
                else {
                    var words2 = searchLower.split(' ');
                    score = nameLower.split(' ').filter(function(w) { return w.length > 2 && words2.indexOf(w) !== -1; }).length * 10;
                }
                if (score > best) { best = score;
                    matched = hotel; }
            });
            return matched && matched.id ? matched : null;
        });
        var allHotels = matches.filter(Boolean);
        return { collection: collection, hotels: allHotels, total: allHotels.length, expected: collection.hotelNames.length };
    }

    async function loadAllCollections() {
        var container = document.getElementById('collectionsContainer');
        if (container) container.innerHTML = COLLECTIONS.map(function() { return '<div class="skeleton-collection"><div class="skeleton-line skeleton w70"></div><div class="skeleton-line skeleton w40"></div></div>'; }).join('');
        try {
            var results = await mapWithConcurrency(COLLECTIONS, 2, loadCollectionByName);
            displayCollections(results.filter(Boolean));
        } catch (e) {
            if (container) container.innerHTML = '<div class="error-state">Impossible de charger les collections pour le moment.</div>';
        }
    }

    async function loadRecommendations() {
        var checkin = getDefaultCheckin(),
            checkout = getDefaultCheckout();
        var container = document.getElementById('recommendedHotels');
        if (container) container.innerHTML = Array.from({ length: 3 }).map(function() { return '<div class="skeleton-scroll"><div class="skeleton-photo skeleton"></div><div class="body"><div class="skeleton-line skeleton w90"></div><div class="skeleton-line skeleton w70"></div><div class="skeleton-line skeleton w50"></div><div class="skeleton-line skeleton w40"></div></div></div>'; }).join('');
        for (var i = 0; i < RECOMMENDED_CITIES.length; i++) {
            var city = RECOMMENDED_CITIES[i];
            try {
                var result = await searchHotels({ checkin: checkin, checkout: checkout, adults: 2, placeId: city.placeId, environment: 'production', limit: 6 });
                if (result.success && result.hotels && result.hotels.length > 0) { displayHotelsScroll('recommendedHotels', result, city.name); return; }
            } catch (e) {}
        }
        displayHotelsScroll('recommendedHotels', { success: false }, null);
    }

    async function loadNearbyHotels() {
        var checkin = getDefaultCheckin(),
            checkout = getDefaultCheckout();
        var container = document.getElementById('nearbyHotels');
        if (container) container.innerHTML = Array.from({ length: 3 }).map(function() { return '<div class="skeleton-scroll"><div class="skeleton-photo skeleton"></div><div class="body"><div class="skeleton-line skeleton w90"></div><div class="skeleton-line skeleton w70"></div><div class="skeleton-line skeleton w50"></div><div class="skeleton-line skeleton w40"></div></div></div>'; }).join('');
        var loc = await getUserLocation();
        var city = loc ? loc.city : 'Kinshasa',
            cc = loc ? loc.countryCode : 'CD';
        var attempts = [city + ', ' + cc, cc, 'Kinshasa, CD'];
        for (var i = 0; i < attempts.length; i++) {
            try {
                var result = await searchHotels({ checkin: checkin, checkout: checkout, adults: 1, aiSearch: attempts[i], environment: 'production', limit: 10 });
                if (result.success && result.hotels && result.hotels.length > 0) { displayHotelsScroll('nearbyHotels', result, i === 0 ? city : null); return; }
            } catch (e) {}
        }
        displayHotelsScroll('nearbyHotels', { success: false }, null);
    }

    // ============================================
    // INITIALISATION - DOMContentLoaded (CORRIGÉ)
    // ============================================
    document.addEventListener('DOMContentLoaded', function() {
        var tomorrow = addDays(new Date(), 1);
        var commonConfig = { dateFormat: 'Y-m-d', locale: 'fr', altInput: true, altFormat: 'd M Y', minDate: formatDate(tomorrow), animate: true, monthSelectorType: 'dropdown' };

        function setupDateRange(startId, endId, startOffset, endOffset, onNights) {
            var startEl = document.getElementById(startId),
                endEl = document.getElementById(endId);
            if (!startEl || !endEl) return null;
            var startDefault = formatDate(addDays(new Date(), startOffset)),
                endDefault = formatDate(addDays(new Date(), endOffset));
            startEl.value = startDefault;
            endEl.value = endDefault;
            var endPicker = flatpickr(endEl, Object.assign({}, commonConfig, { defaultDate: endDefault, minDate: startDefault, onChange: function(d, str) { if (onNights) onNights(startEl.value, str); } }));
            var startPicker = flatpickr(startEl, Object.assign({}, commonConfig, { defaultDate: startDefault, onChange: function(d, str) { endPicker.set('minDate', str); if (onNights) onNights(str, endEl.value); } }));
            if (onNights) onNights(startDefault, endDefault);
            return { startPicker: startPicker, endPicker: endPicker };
        }

        function updateNightsNote(noteId, start, end) {
            var note = document.getElementById(noteId);
            if (!note) return;
            var n = getNights(start, end);
            note.textContent = n > 0 ? n + ' nuit' + (n > 1 ? 's' : '') : '';
        }

        // ✅ Vérifier que les éléments existent avant de les utiliser
        var hotelCheckin = document.getElementById('hotelCheckin');
        var hotelCheckout = document.getElementById('hotelCheckout');
        if (hotelCheckin && hotelCheckout) {
            setupDateRange('hotelCheckin', 'hotelCheckout', 1, 4, function(s, e) { updateNightsNote('hotelNightsNote', s, e); });
        }

        var flightDeparture = document.getElementById('flightDeparture');
        var flightReturn = document.getElementById('flightReturn');
        if (flightDeparture && flightReturn) {
            setupDateRange('flightDeparture', 'flightReturn', 1, 8);
        }

        var pkgCheckin = document.getElementById('pkgCheckin');
        var pkgCheckout = document.getElementById('pkgCheckout');
        if (pkgCheckin && pkgCheckout) {
            setupDateRange('pkgCheckin', 'pkgCheckout', 1, 8, function(s, e) { updateNightsNote('pkgNightsNote', s, e); });
        }

        // ✅ Vérifier que les dates de vol existent
        var legDates = document.querySelectorAll('.leg-date');
        if (legDates.length > 0) {
            legDates.forEach(function(el, idx) {
                flatpickr(el, Object.assign({}, commonConfig, { defaultDate: formatDate(addDays(new Date(), 1 + idx * 3)) }));
            });
        }

        // --- Onglets ---
        var serviceTabs = document.querySelectorAll('#serviceTabs .service-tab');
        if (serviceTabs.length > 0) {
            serviceTabs.forEach(function(tab) {
                tab.addEventListener('click', function() {
                    document.querySelectorAll('#serviceTabs .service-tab').forEach(function(t) { t.setAttribute('aria-selected', 'false'); });
                    tab.setAttribute('aria-selected', 'true');
                    document.querySelectorAll('.search-panel').forEach(function(p) { p.hidden = true; });
                    var panel = document.querySelector('.search-panel[data-panel="' + tab.dataset.tab + '"]');
                    if (panel) {
                        panel.hidden = false;
                        panel.querySelectorAll('.shared-dest').forEach(function(el) {
                            if (sharedState.dest) el.value = sharedState.dest;
                        });
                    }
                });
            });
            
            var hotelTab = document.querySelector('#serviceTabs .service-tab[data-tab="hotel"]');
            if (hotelTab) {
                hotelTab.click();
            } else {
                console.warn('⚠️ Onglet hôtel non trouvé sur cette page');
            }
        }

        // ✅ INITIALISATION DE L'ÉTAT DE CONNEXION
        var cachedUser = localStorage.getItem('luviaplace_user');
        if (cachedUser) {
            try {
                var user = JSON.parse(cachedUser);
                if (user && user.email) {
                    var loginBtns = document.querySelectorAll('#loginBtn, .btn-primary[data-i18n="nav.login"]');
                    var name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Utilisateur';
                    loginBtns.forEach(function(btn) {
                        btn.textContent = '👤 ' + name;
                        btn.classList.add('logged-in');
                        btn.dataset.loggedIn = 'true';
                    });
                    
                    var accountTrigger = document.getElementById('accountTrigger');
                    if (accountTrigger) {
                        accountTrigger.style.display = 'flex';
                        var avatarName = document.getElementById('avatarName');
                        var avatarInitials = document.getElementById('avatarInitials');
                        if (avatarName) avatarName.textContent = name;
                        if (avatarInitials) {
                            var initials = name.split(' ').map(function(n) { return n[0]; }).join('').toUpperCase().slice(0, 2);
                            avatarInitials.textContent = initials;
                        }
                    }
                }
            } catch (e) {
                console.warn('⚠️ Erreur lecture cache utilisateur:', e);
            }
        }

        // --- Autocomplétion ---
        var suggestDropdowns = document.querySelectorAll('.suggest-dropdown');
        if (suggestDropdowns.length > 0) {
            var recentSearches = ['Kinshasa, Gombe', 'Lubumbashi, Karavia', 'Goma, bord du lac'];

            function buildSuggestDropdown(container, allowAllAirports) {
                var html = '<div class="sd-label">Récents</div>' + recentSearches.map(function(s) { return '<div class="sd-item" data-value="' + s + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/></svg>' + s + '</div>'; }).join('');
                html += '<div class="sd-item sd-geoloc" data-geoloc="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.4"/></svg>Autour de moi</div>';
                container.innerHTML = html;
            }

            function closeAllDropdowns() { document.querySelectorAll('.suggest-dropdown.open').forEach(function(d) { d.classList.remove('open'); }); }

            function closeAllPopovers() { document.querySelectorAll('.popover.open').forEach(function(p) { p.classList.remove('open'); }); }

            suggestDropdowns.forEach(function(dd) {
                var isFlightField = !!dd.closest('#simpleFlightFields');
                buildSuggestDropdown(dd);
                var input = dd.closest('.field') ? dd.closest('.field').querySelector('input[type=text]') : null;
                if (!input) return;
                input.addEventListener('focus', function() { closeAllDropdowns();
                    closeAllPopovers();
                    buildSuggestDropdown(dd);
                    dd.classList.add('open'); });
                dd.addEventListener('click', function(e) {
                    var item = e.target.closest('.sd-item');
                    if (!item) return;
                    if (item.dataset.geoloc) {
                        input.value = 'Position actuelle';
                        getUserLocation().then(function(loc) { if (loc && loc.city) { input.value = loc.city + ', ' + (loc.countryCode || loc.country || '');
                                input.dispatchEvent(new Event('input')); } });
                    } else { input.value = item.dataset.value; }
                    input.dispatchEvent(new Event('input'));
                    dd.classList.remove('open');
                });
                var debounceTimer;
                input.addEventListener('input', function(e) {
                    if (input.classList.contains('shared-dest')) sharedState.dest = e.target.value;
                    clearTimeout(debounceTimer);
                    var query = e.target.value.trim();
                    if (query.length < 2) { buildSuggestDropdown(dd); return; }
                    debounceTimer = setTimeout(function() {
                        searchPlaces(query).then(function(places) {
                            var extra = '';
                            if (isFlightField) {
                                var key = query.trim().toLowerCase();
                                if (MULTI_AIRPORT_CITIES[key]) extra = '<div class="sd-item sd-all-airports" data-value="Tous les aéroports, ' + query + ' (' + MULTI_AIRPORT_CITIES[key] + ')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 16l20-8-8 20-3-8-9-4z"/></svg>Tous les aéroports (' + MULTI_AIRPORT_CITIES[key] + ')</div>';
                            }
                            if (places.length === 0 && !extra) { dd.innerHTML = '<div class="sd-empty">Aucun résultat</div>'; return; }
                            dd.innerHTML = extra + '<div class="sd-label">Suggestions</div>' + places.slice(0, 6).map(function(p) {
                                var displayText = p.name + (p.address ? ', ' + p.address : '');
                                return '<div class="sd-item" data-place-id="' + p.placeId + '" data-value="' + displayText.replace(/"/g, '&quot;') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/></svg>' + displayText + '</div>';
                            }).join('');
                            dd.classList.add('open');
                        });
                    }, 300);
                });
            });
            document.addEventListener('click', function(e) { if (!e.target.closest('.field') && !e.target.closest('.leg-row')) { closeAllDropdowns();
                    closeAllPopovers(); } });
        }

        // --- Compteurs ---
        var counts = { rooms: 1, adults: 2, children: 0, fadults: 1, fchildren: 0, finfantslap: 0, finfantsseat: 0, krooms: 1, kadults: 2, kchildren: 0 };
        var mins = { rooms: 1, adults: 1, fadults: 1, krooms: 1, kadults: 1 };

        function renderChildAges(key, selector) {
            var container = document.querySelector(selector);
            if (!container) return;
            var n = counts[key];
            container.style.display = n > 0 ? 'flex' : 'none';
            container.innerHTML = '';
            for (var i = 0; i < n; i++) {
                var sel = document.createElement('select');
                sel.setAttribute('aria-label', "Âge de l'enfant " + (i + 1));
                sel.innerHTML = '<option value="">Âge de l\'enfant ' + (i + 1) + '</option>' + Array.from({ length: 18 }, function(_, a) { return '<option value="' + a + '">' + a + ' an' + (a > 1 ? 's' : '') + '</option>'; }).join('');
                container.appendChild(sel);
            }
        }

        function updateSummaries() {
            var hotelBtn = document.querySelector('[data-panel=hotel] .guests-summary');
            if (hotelBtn) hotelBtn.textContent = counts.rooms + ' chambre' + (counts.rooms > 1 ? 's' : '') + ', ' + counts.adults + ' adulte' + (counts.adults > 1 ? 's' : '') + (counts.children ? ', ' + counts.children + ' enfant' + (counts.children > 1 ? 's' : '') : '');
            var flightBtn = document.querySelector('[data-panel=flight] .guests-summary');
            var cabinSel = document.querySelector('.cabin-select');
            var cabinLabel = cabinSel ? cabinSel.options[cabinSel.selectedIndex].text : 'Économie';
            var totalInfants = counts.finfantslap + counts.finfantsseat;
            if (flightBtn) flightBtn.textContent = counts.fadults + ' adulte' + (counts.fadults > 1 ? 's' : '') + (counts.fchildren ? ', ' + counts.fchildren + ' enf.' : '') + (totalInfants ? ', ' + totalInfants + ' bébé' + (totalInfants > 1 ? 's' : '') : '') + ', ' + cabinLabel;
            var pkgBtn = document.querySelector('[data-panel=package] .guests-summary');
            if (pkgBtn) pkgBtn.textContent = counts.krooms + ' chambre' + (counts.krooms > 1 ? 's' : '') + ', ' + counts.kadults + ' adulte' + (counts.kadults > 1 ? 's' : '') + (counts.kchildren ? ', ' + counts.kchildren + ' enfant' + (counts.kchildren > 1 ? 's' : '') : '');
        }

        var stepBtns = document.querySelectorAll('.step-btn');
        if (stepBtns.length > 0) {
            stepBtns.forEach(function(btn) {
                btn.addEventListener('click', function() {
                    var key = btn.dataset.step,
                        dir = parseInt(btn.dataset.dir, 10),
                        min = mins[key] || 0;
                    counts[key] = Math.max(min, counts[key] + dir);
                    document.querySelectorAll('.step-count[data-count="' + key + '"]').forEach(function(s) { s.textContent = counts[key]; });
                    if (key === 'children') renderChildAges('children', '[data-ages="hotel"]');
                    if (key === 'kchildren') renderChildAges('kchildren', '[data-ages="package"]');
                    updateSummaries();
                });
            });
        }

        var cabinSelect = document.querySelector('.cabin-select');
        if (cabinSelect) cabinSelect.addEventListener('change', updateSummaries);
        updateSummaries();

        var guestsSummary = document.querySelectorAll('.guests-summary');
        if (guestsSummary.length > 0) {
            guestsSummary.forEach(function(btn) {
                btn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    var pop = btn.closest('.field').querySelector('.popover');
                    if (!pop) return;
                    var wasOpen = pop.classList.contains('open');
                    closeAllPopovers();
                    closeAllDropdowns();
                    if (!wasOpen) pop.classList.add('open');
                });
            });
        }

        var closePopoverBtns = document.querySelectorAll('[data-close-popover]');
        if (closePopoverBtns.length > 0) {
            closePopoverBtns.forEach(function(btn) { btn.addEventListener('click', closeAllPopovers); });
        }

        // --- Pills (trajet vol) ---
        var pillGroups = document.querySelectorAll('.pill-toggle');
        if (pillGroups.length > 0) {
            pillGroups.forEach(function(group) {
                group.querySelectorAll('.pill-btn').forEach(function(btn) {
                    btn.addEventListener('click', function() {
                        group.querySelectorAll('.pill-btn').forEach(function(b) { b.setAttribute('aria-pressed', 'false'); });
                        btn.setAttribute('aria-pressed', 'true');
                        if (group.dataset.toggle === 'tripType') {
                            var simple = document.getElementById('simpleFlightFields');
                            var legs = document.getElementById('legsContainer');
                            var returnField = document.querySelector('[data-panel=flight] [data-role="return-date"]');
                            if (btn.dataset.trip === 'multi') { simple.hidden = true;
                                legs.hidden = false; } else {
                                simple.hidden = false;
                                legs.hidden = true;
                                if (returnField) returnField.style.display = btn.dataset.trip === 'oneway' ? 'none' : '';
                            }
                        }
                    });
                });
            });
        }

        // --- Multi-destination ---
        var legsContainer = document.getElementById('legsContainer');
        var addLegBtn = document.getElementById('addLegBtn');
        if (legsContainer && addLegBtn) {
            addLegBtn.addEventListener('click', function() {
                var rows = legsContainer.querySelectorAll('.leg-row');
                if (rows.length >= 4) { showToast('Maximum 4 vols pour un itinéraire multi-destinations.'); return; }
                var newRow = rows[rows.length - 1].cloneNode(true);
                newRow.dataset.leg = rows.length;
                newRow.querySelectorAll('input[type=text]:not(.leg-date)').forEach(function(i) { i.value = ''; });
                var dateInput = newRow.querySelector('.leg-date');
                dateInput.value = '';
                dateInput.removeAttribute('data-fp');
                if (dateInput._flatpickr) dateInput._flatpickr.destroy();
                legsContainer.insertBefore(newRow, addLegBtn);
                flatpickr(dateInput, Object.assign({}, commonConfig, { defaultDate: formatDate(addDays(new Date(), 1 + rows.length * 3)) }));
                bindLegRemove(newRow);
            });

            function bindLegRemove(row) {
                row.querySelector('.leg-remove').addEventListener('click', function() {
                    if (legsContainer.querySelectorAll('.leg-row').length <= 2) { showToast('Un itinéraire multi-destinations nécessite au moins 2 vols.'); return; }
                    row.remove();
                });
            }
            legsContainer.querySelectorAll('.leg-row').forEach(bindLegRemove);
        }

        // --- Recherche ---
        function requireValue(id, message) {
            var el = document.getElementById(id);
            var value = el ? el.value.trim() : '';
            if (!value) { flagFieldError(el);
                showToast(message); }
            return value;
        }

        var searchBtns = document.querySelectorAll('[data-search]');
        if (searchBtns.length > 0) {
            searchBtns.forEach(function(btn) {
                btn.addEventListener('click', function() {
                    var type = btn.dataset.search,
                        params;

                    if (type === 'hotel') {
                        var destination = requireValue('hotelDestination', 'Veuillez indiquer une destination.');
                        if (!destination) return;
                        params = new URLSearchParams({ destination: destination, checkin: document.getElementById('hotelCheckin').value, checkout: document.getElementById('hotelCheckout').value, rooms: counts.rooms, adults: counts.adults, children: counts.children });
                        window.location.href = 'resultats-hebergement.html?' + params.toString();

                    } else if (type === 'flight') {
                        var tripType = document.querySelector('[data-toggle=tripType] .pill-btn[aria-pressed=true]').dataset.trip;
                        var cabin = (document.querySelector('.cabin-select') || {}).value || 'ECONOMY';

                        if (tripType === 'multi') {
                            var legs = [];
                            var valid = true;
                            legsContainer.querySelectorAll('.leg-row').forEach(function(row) {
                                var o = row.querySelector('.leg-origin').value.trim();
                                var d = row.querySelector('.leg-destination').value.trim();
                                var dt = row.querySelector('.leg-date').value;
                                if (!o || !d || !dt) valid = false;
                                legs.push({ origin: o, destination: d, date: dt });
                            });
                            if (!valid) { showToast('Merci de compléter tous les vols de votre itinéraire.'); return; }
                            params = new URLSearchParams({ tripType: 'multi', legs: JSON.stringify(legs), adults: counts.fadults, children: counts.fchildren, infantsLap: counts.finfantslap, infantsSeat: counts.finfantsseat, cabin: cabin });
                            window.location.href = 'resultats-vols.html?' + params.toString();
                        } else {
                            var origin = requireValue('flightOrigin', "Veuillez indiquer une ville d'origine.");
                            var dest = requireValue('flightDestination', 'Veuillez indiquer une destination.');
                            if (!origin || !dest) return;
                            params = new URLSearchParams({ tripType: tripType, origin: origin, destination: dest, departure: document.getElementById('flightDeparture').value, adults: counts.fadults, children: counts.fchildren, infantsLap: counts.finfantslap, infantsSeat: counts.finfantsseat, cabin: cabin });
                            if (tripType === 'round') params.append('return', document.getElementById('flightReturn').value);
                            window.location.href = 'resultats-vols.html?' + params.toString();
                        }

                    } else if (type === 'package') {
                        var pkgDest = requireValue('pkgDestination', 'Veuillez indiquer une destination.');
                        if (!pkgDest) return;
                        params = new URLSearchParams({
                            origin: document.getElementById('pkgOrigin').value,
                            destination: pkgDest,
                            checkin: document.getElementById('pkgCheckin').value,
                            checkout: document.getElementById('pkgCheckout').value,
                            rooms: counts.krooms,
                            adults: counts.kadults,
                            children: counts.kchildren,
                            activities: document.getElementById('pkgActivities').checked ? '1' : '0',
                            type: document.getElementById('pkgType').value
                        });
                        window.location.href = 'resultats-package.html?' + params.toString();
                    }
                });
            });
        }

        // --- Chargement des données ---
        // ✅ Vérifier que les éléments existent avant de charger
        if (document.getElementById('recommendedHotels')) {
            loadRecommendations();
        }
        if (document.getElementById('nearbyHotels')) {
            loadNearbyHotels();
        }
        if (document.getElementById('collectionsContainer')) {
            loadAllCollections();
        }

        // --- Recherches récentes ---
        // ✅ Vérifier que la section existe avant de l'initialiser
        if (document.getElementById('recentSearchesCarousel')) {
            showRecentSkeletons(3);
            setTimeout(function() {
                displayRecentSearches();
            }, 300);
            setupSearchSaving();
        }

        // --- Intersection Observer pour les animations ---
        var revealElements = document.querySelectorAll('.reveal');
        if (revealElements.length > 0) {
            var observer = new IntersectionObserver(function(entries) {
                entries.forEach(function(e) {
                    if (e.isIntersecting) e.target.classList.add('in');
                });
            }, { threshold: 0.12 });
            revealElements.forEach(function(el) {
                observer.observe(el);
            });
        }

        console.log('LuviaPlace connecté au backend :', API_BASE_URL);
    });

    // ============================================
    // GESTIONNAIRE MODALE LANGUE + DEVISES
    // ============================================
    (function() {
        'use strict';

        var overlay = document.getElementById('langModalOverlay');
        var toggleBtn = document.getElementById('langToggleBtn');
        var closeBtn = document.getElementById('langModalClose');
        var applyBtn = document.querySelector('.lang-modal-apply');

        var langOptions = document.querySelectorAll('.lang-option');
        var currencyOptions = document.querySelectorAll('.currency-option');
        var tabs = document.querySelectorAll('.lang-currency-tab');
        var panels = {
            language: document.getElementById('langPanel'),
            currency: document.getElementById('currencyPanel')
        };

        var selectedLang = localStorage.getItem('luviaplace_language') || 'fr';
        var selectedCurrency = localStorage.getItem('luviaplace_currency') || 'USD';

        function openModal() {
            if (overlay) {
                overlay.classList.add('open');
                document.body.style.overflow = 'hidden';
                updateSelections();
            }
        }

        function closeModal() {
            if (overlay) {
                overlay.classList.remove('open');
                document.body.style.overflow = '';
            }
        }

        function switchTab(tabId) {
            tabs.forEach(function(tab) {
                tab.classList.toggle('active', tab.dataset.tab === tabId);
            });
            Object.keys(panels).forEach(function(key) {
                panels[key].classList.toggle('active', key === tabId);
            });
        }

        function updateSelections() {
            langOptions.forEach(function(opt) {
                opt.classList.toggle('active', opt.dataset.lang === selectedLang);
            });
            currencyOptions.forEach(function(opt) {
                opt.classList.toggle('active', opt.dataset.currency === selectedCurrency);
            });
        }

        function applyChanges() {
            if (typeof window.changeLanguage === 'function') {
                window.changeLanguage(selectedLang);
            } else {
                localStorage.setItem('luviaplace_language', selectedLang);
                document.documentElement.lang = selectedLang;
            }

            localStorage.setItem('luviaplace_currency', selectedCurrency);

            document.dispatchEvent(new CustomEvent('currencyChanged', {
                detail: { currency: selectedCurrency }
            }));

            closeModal();
        }

        if (toggleBtn) toggleBtn.addEventListener('click', openModal);
        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        if (overlay) overlay.addEventListener('click', function(e) { if (e.target === this) closeModal(); });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') closeModal();
        });

        tabs.forEach(function(tab) {
            tab.addEventListener('click', function() {
                switchTab(this.dataset.tab);
            });
        });

        langOptions.forEach(function(opt) {
            opt.addEventListener('click', function() {
                langOptions.forEach(function(o) { o.classList.remove('active'); });
                this.classList.add('active');
                selectedLang = this.dataset.lang;
            });
        });

        currencyOptions.forEach(function(opt) {
            opt.addEventListener('click', function() {
                currencyOptions.forEach(function(o) { o.classList.remove('active'); });
                this.classList.add('active');
                selectedCurrency = this.dataset.currency;
            });
        });

        if (applyBtn) applyBtn.addEventListener('click', applyChanges);

        document.addEventListener('DOMContentLoaded', function() {
            updateSelections();
        });

        window.openLanguageModal = openModal;
        window.closeLanguageModal = closeModal;
        window.getSelectedCurrency = function() { return selectedCurrency; };

        console.log('🌍 Modale langue + devises initialisée');
    })();

    // ============================================
    // ÉCOUTER LES CHANGEMENTS DE DEVISES
    // ============================================
    document.addEventListener('currencyChanged', function(e) {
        console.log('💰 Devise changée vers:', e.detail.currency);
        loadRecommendations();
        loadNearbyHotels();
    });

})();
// ============================================
// FONCTIONS GLOBALES - POPOVERS & DROPDOWNS
// ============================================

/**
 * Ferme tous les popovers ouverts
 */
function closeAllPopovers() {
    document.querySelectorAll('.popover.open').forEach(function(p) {
        p.classList.remove('open');
    });
}

/**
 * Ferme tous les dropdowns de suggestion ouverts
 */
function closeAllDropdowns() {
    document.querySelectorAll('.suggest-dropdown.open').forEach(function(d) {
        d.classList.remove('open');
    });
}

/**
 * Ferme tous les popovers ET les dropdowns
 */
function closeAllPopoversAndDropdowns() {
    closeAllPopovers();
    closeAllDropdowns();
}

// Exposer les fonctions globalement
window.closeAllPopovers = closeAllPopovers;
window.closeAllDropdowns = closeAllDropdowns;
window.closeAllPopoversAndDropdowns = closeAllPopoversAndDropdowns;

// ============================================
// AUTHENTIFICATION SUPABASE - GOOGLE (CORRIGÉ)
// ============================================
(function() {
    'use strict';

    // ✅ Vérifier que Supabase est disponible
    if (typeof window.supabase === 'undefined' || !window.supabase.createClient) {
        console.warn('⚠️ Supabase non chargé, authentification désactivée');
        return;
    }

    const SUPABASE_URL = 'https://ukbekfcjfcjcqrpxfpmq.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVrYmVrZmNqZmNqY3FycHhmcG1xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzNDk2NzcsImV4cCI6MjA4OTkyNTY3N30.KK3nxQOLTi3IZjYoRtrNC6mS_ixSsrZMI3J4WfxJVYU';

    let supabase = null;
    
    try {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
                autoRefreshToken: true,
                persistSession: true,
                detectSessionInUrl: true,
                flowType: 'pkce'
            }
        });
        console.log('✅ Supabase client initialisé');
    } catch (e) {
        console.error('❌ Erreur initialisation Supabase:', e);
        return;
    }

    if (!supabase) {
        console.warn('⚠️ Supabase non disponible');
        return;
    }

    function getRedirectUrl() {
        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        if (isLocalhost) {
            return `http://localhost:${window.location.port || '10000'}`;
        }
        return window.location.origin;
    }

    const authModal = document.getElementById('authModalOverlay');
    const authModalClose = document.getElementById('authModalClose');
    const loginBtn = document.getElementById('loginBtn');
    const googleBtn = document.getElementById('googleSignInBtn');
    const guestBtn = document.getElementById('guestContinueBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const authUserInfo = document.getElementById('authUserInfo');
    const authLoginSection = document.getElementById('authLoginSection');
    const userName = document.getElementById('userName');
    const userEmail = document.getElementById('userEmail');
    const userAvatar = document.getElementById('userAvatar');

    let currentUser = null;

    function showAuthToast(message, type) {
        type = type || 'info';
        let toast = document.getElementById('authToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'authToast';
            toast.className = 'auth-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.className = 'auth-toast show';
        if (type === 'error') toast.classList.add('error');
        if (type === 'success') toast.classList.add('success');
        clearTimeout(toast._timer);
        toast._timer = setTimeout(function() {
            toast.classList.remove('show');
        }, 3500);
    }

    function openAuthModal() {
        if (authModal) {
            authModal.classList.add('open');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeAuthModal() {
        if (authModal) {
            authModal.classList.remove('open');
            document.body.style.overflow = '';
        }
    }

    function updateUserUI(user) {
        var loginBtnEl = document.getElementById('loginBtn');
        var accountTrigger = document.getElementById('accountTrigger');
        var avatarName = document.getElementById('avatarName');
        var avatarInitials = document.getElementById('avatarInitials');

        var authUserInfoEl = document.getElementById('authUserInfo');
        var authLoginSectionEl = document.getElementById('authLoginSection');
        var userNameEl = document.getElementById('userName');
        var userEmailEl = document.getElementById('userEmail');
        var userAvatarEl = document.getElementById('userAvatar');

        // ✅ ÉLÉMENTS DU DROPDOWN
        var accountName = document.getElementById('accountName');
        var accountEmail = document.getElementById('accountEmail');
        var accountAvatar = document.getElementById('accountAvatar');

        if (user) {
            if (authUserInfoEl) authUserInfoEl.style.display = 'block';
            if (authLoginSectionEl) authLoginSectionEl.style.display = 'none';

            var name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Utilisateur';
            var email = user.email || 'email@exemple.com';

            // Mettre à jour les infos dans la modale d'authentification
            if (userNameEl) userNameEl.textContent = name;
            if (userEmailEl) userEmailEl.textContent = email;

            var initials = name.split(' ').map(function(n) { return n[0]; }).join('').toUpperCase().slice(0, 2);
            if (userAvatarEl) userAvatarEl.textContent = initials;

            // ✅ Mettre à jour le bouton login (le cacher)
            if (loginBtnEl) {
                loginBtnEl.style.display = 'none';
                loginBtnEl.dataset.loggedIn = 'true';
            }

            // ✅ Mettre à jour le trigger de l'avatar
            if (accountTrigger) {
                accountTrigger.style.display = 'flex';
            }
            if (avatarName) avatarName.textContent = name;
            if (avatarInitials) avatarInitials.textContent = initials;

            // ✅ Mettre à jour LE DROPDOWN
            if (accountName) accountName.textContent = name;
            if (accountEmail) accountEmail.textContent = email;
            if (accountAvatar) accountAvatar.textContent = initials;

            // ✅ Émettre l'événement
            document.dispatchEvent(new CustomEvent('userLoggedIn', {
                detail: { user: user }
            }));

            console.log('✅ Utilisateur connecté:', name, email);

        } else {
            if (authUserInfoEl) authUserInfoEl.style.display = 'none';
            if (authLoginSectionEl) authLoginSectionEl.style.display = 'block';

            if (loginBtnEl) {
                loginBtnEl.style.display = 'block';
                loginBtnEl.dataset.loggedIn = 'false';
            }
            if (accountTrigger) accountTrigger.style.display = 'none';

            document.dispatchEvent(new CustomEvent('userLoggedOut'));
            console.log('🔓 Utilisateur déconnecté');
        }

        localStorage.setItem('luviaplace_user', JSON.stringify(user));
    }

    // ✅ ÉVÉNEMENT CLIC SUR L'AVATAR
    document.addEventListener('DOMContentLoaded', function() {
        var accountTrigger = document.getElementById('accountTrigger');
        
        if (accountTrigger) {
            accountTrigger.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                
                if (window.accountDropdown && window.accountDropdown.toggle) {
                    window.accountDropdown.toggle();
                }
            });
        }
    });

    async function signInWithGoogle() {
        try {
            if (googleBtn) {
                googleBtn.disabled = true;
                googleBtn.innerHTML = '<span>⏳ Connexion en cours...</span>';
            }

            var redirectUrl = getRedirectUrl();
            console.log('🔗 URL de redirection:', redirectUrl);

            var result = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: redirectUrl,
                    queryParams: {
                        access_type: 'offline',
                        prompt: 'consent'
                    }
                }
            });

            if (result.error) throw result.error;
            console.log('✅ Redirection vers Google...');

        } catch (error) {
            console.error('❌ Erreur connexion Google:', error);
            showAuthToast('Erreur de connexion: ' + error.message, 'error');

            if (googleBtn) {
                googleBtn.disabled = false;
                googleBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" style="width:20px;height:20px;">
                        <path fill="#EA4335" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                        <path fill="#4285F4" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#34A853" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    <span>Se connecter avec Google</span>
                `;
            }
        }
    }

    async function signOut() {
        try {
            var result = await supabase.auth.signOut();
            if (result.error) throw result.error;
            currentUser = null;
            updateUserUI(null);
            closeAuthModal();
            showAuthToast('Déconnecté avec succès', 'success');
        } catch (error) {
            console.error('❌ Erreur déconnexion:', error.message);
            showAuthToast('Erreur lors de la déconnexion', 'error');
        }
    }

    async function getSession() {
        try {
            var result = await supabase.auth.getSession();
            if (result.error) throw result.error;

            if (result.data?.session?.user) {
                currentUser = result.data.session.user;
                updateUserUI(result.data.session.user);
                return result.data.session.user;
            } else {
                var cached = localStorage.getItem('luviaplace_user');
                if (cached) {
                    try {
                        var user = JSON.parse(cached);
                        if (user?.email) {
                            var userResult = await supabase.auth.getUser();
                            if (!userResult.error && userResult.data?.user) {
                                updateUserUI(userResult.data.user);
                                return userResult.data.user;
                            }
                        }
                    } catch (e) {}
                }
                updateUserUI(null);
                return null;
            }
        } catch (error) {
            console.error('❌ Erreur récupération session:', error.message);
            updateUserUI(null);
            return null;
        }
    }

    async function handleAuthCallback() {
        try {
            var urlParams = new URLSearchParams(window.location.search);
            var code = urlParams.get('code');
            var accessToken = urlParams.get('access_token');

            if (code || accessToken) {
                console.log('✅ Token détecté, récupération de la session...');
                var result = await supabase.auth.getSession();

                if (result.error) {
                    console.error('❌ Erreur récupération session:', result.error);
                    return;
                }

                if (result.data?.session?.user) {
                    currentUser = result.data.session.user;
                    updateUserUI(result.data.session.user);
                    closeAuthModal();
                    showAuthToast('Bienvenue ' + (result.data.session.user.user_metadata?.full_name || result.data.session.user.email), 'success');
                    window.history.replaceState({}, document.title, window.location.pathname);
                }
            }
        } catch (error) {
            console.error('❌ Erreur callback:', error);
        }
    }

    // ============================================
    // ✅ ÉVÉNEMENTS
    // ============================================

    if (loginBtn) {
        var newLoginBtn = loginBtn.cloneNode(true);
        loginBtn.parentNode.replaceChild(newLoginBtn, loginBtn);
        
        var updatedLoginBtn = document.getElementById('loginBtn');
        
        updatedLoginBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();

            var isLoggedIn = this.dataset.loggedIn === 'true' || currentUser !== null;

            if (isLoggedIn) {
                if (window.accountDropdown && window.accountDropdown.toggle) {
                    window.accountDropdown.toggle();
                } else {
                    var dropdown = document.getElementById('accountDropdown');
                    var overlay = document.getElementById('accountDropdownOverlay');
                    if (dropdown) dropdown.classList.toggle('active');
                    if (overlay) overlay.classList.toggle('active');
                }
            } else {
                openAuthModal();
            }
        });
    }

    if (authModalClose) {
        authModalClose.addEventListener('click', closeAuthModal);
    }

    if (authModal) {
        authModal.addEventListener('click', function(e) {
            if (e.target === this) closeAuthModal();
        });
    }

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeAuthModal();
            if (window.accountDropdown && window.accountDropdown.close) {
                window.accountDropdown.close();
            }
        }
    });

    if (googleBtn) {
        googleBtn.addEventListener('click', signInWithGoogle);
    }

    if (guestBtn) {
        guestBtn.addEventListener('click', function() {
            closeAuthModal();
            showAuthToast('Vous naviguez en tant qu\'invité', 'info');
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            signOut();
        });
    }

    // ============================================
    // INITIALISATION
    // ============================================
    document.addEventListener('DOMContentLoaded', async function() {
        console.log('🔐 Initialisation de l\'authentification...');
        
        // ✅ Récupérer l'utilisateur depuis le cache
        var cachedUser = localStorage.getItem('luviaplace_user');
        if (cachedUser) {
            try {
                var user = JSON.parse(cachedUser);
                if (user && user.email) {
                    // ✅ Mettre à jour l'UI immédiatement
                    updateUserUI(user);
                    if (typeof window.accountDropdown !== 'undefined' && window.accountDropdown.updateUI) {
                        window.accountDropdown.updateUI(user);
                    }
                }
            } catch (e) {
                console.warn('⚠️ Erreur lecture cache:', e);
            }
        }
        
        await getSession();
        await handleAuthCallback();

        var urlParams = new URLSearchParams(window.location.search);
        var error = urlParams.get('error');
        var errorDescription = urlParams.get('error_description');

        if (error) {
            console.error('❌ Erreur OAuth:', error, errorDescription);
            showAuthToast('Erreur de connexion: ' + (errorDescription || error), 'error');
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    });

    // ============================================
    // EXPOSER LES FONCTIONS
    // ============================================
    window.auth = {
        supabase: supabase,
        signInWithGoogle: signInWithGoogle,
        signOut: signOut,
        getSession: getSession,
        getUser: function() { return currentUser; },
        isLoggedIn: function() { return !!currentUser; },
        openModal: openAuthModal,
        closeModal: closeAuthModal,
        showToast: showAuthToast
    };

    window.openAuthModal = openAuthModal;
    window.closeAuthModal = closeAuthModal;

    console.log('🔐 Authentification Supabase initialisée');

})();

// ============================================
// ACCOUNT DROPDOWN - GESTION DU MENU UTILISATEUR (CORRIGÉ)
// ============================================
(function() {
    'use strict';

    var accountDropdown = document.getElementById('accountDropdown');
    var accountDropdownOverlay = document.getElementById('accountDropdownOverlay');
    var accountName = document.getElementById('accountName');
    var accountEmail = document.getElementById('accountEmail');
    var accountAvatar = document.getElementById('accountAvatar');
    var accountLogoutBtn = document.getElementById('accountLogoutBtn');

    // ✅ Vérifier que les éléments existent
    if (!accountDropdown || !accountDropdownOverlay) {
        console.warn('⚠️ Éléments dropdown manquants, désactivation');
        return;
    }

    var isDropdownOpen = false;

    function openAccountDropdown() {
        accountDropdown.classList.add('active');
        isDropdownOpen = true;
        accountDropdownOverlay.classList.add('active');
        if (window.innerWidth <= 600) {
            document.body.style.overflow = 'hidden';
        }
    }

    function closeAccountDropdown() {
        accountDropdown.classList.remove('active');
        isDropdownOpen = false;
        accountDropdownOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    function toggleAccountDropdown() {
        if (isDropdownOpen) {
            closeAccountDropdown();
        } else {
            openAccountDropdown();
        }
    }

    function updateAccountUI(user) {
        if (user) {
            var name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Utilisateur';
            var email = user.email || 'email@exemple.com';

            if (accountName) accountName.textContent = name;
            if (accountEmail) accountEmail.textContent = email;

            var initials = name.split(' ').map(function(n) { return n[0]; }).join('').toUpperCase().slice(0, 2);
            if (accountAvatar) accountAvatar.textContent = initials;

            closeAccountDropdown();

        } else {
            closeAccountDropdown();
        }
    }

    if (accountDropdownOverlay) {
        accountDropdownOverlay.addEventListener('click', closeAccountDropdown);
    }

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && isDropdownOpen) {
            closeAccountDropdown();
        }
    });

    document.addEventListener('click', function(e) {
        var isLoginBtnClick = e.target.closest('#loginBtn');
        var isDropdownContent = e.target.closest('.account-dropdown');

        if (isLoginBtnClick) return;
        if (isDropdownContent) return;

        if (isDropdownOpen) {
            closeAccountDropdown();
        }
    });

    if (accountLogoutBtn) {
        accountLogoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();

            if (typeof window.auth !== 'undefined' && window.auth.signOut) {
                window.auth.signOut();
            } else {
                document.dispatchEvent(new CustomEvent('userLoggedOut'));
            }
            closeAccountDropdown();
        });
    }

    document.addEventListener('userLoggedIn', function(e) {
        if (e.detail && e.detail.user) {
            updateAccountUI(e.detail.user);
        }
        closeAccountDropdown();
    });

    document.addEventListener('userLoggedOut', function() {
        updateAccountUI(null);
        closeAccountDropdown();
    });

    document.addEventListener('DOMContentLoaded', function() {
        var cachedUser = localStorage.getItem('luviaplace_user');
        if (cachedUser) {
            try {
                var user = JSON.parse(cachedUser);
                if (user?.email) {
                    updateAccountUI(user);
                }
            } catch (e) {}
        }
    });

    window.accountDropdown = {
        open: openAccountDropdown,
        close: closeAccountDropdown,
        toggle: toggleAccountDropdown,
        updateUI: updateAccountUI,
        isOpen: function() { return isDropdownOpen; }
    };

    console.log('👤 Account dropdown initialisé');

})();

// ============================================
// RÉCUPÉRATION LUVIA COINS
// ============================================
document.addEventListener('userLoggedIn', function(e) {
    var user = e.detail.user;
    console.log('🎉 Utilisateur connecté, bienvenue !');
    if (user && user.id) {
        fetchLuviaCoins(user.id);
    }
});

async function fetchLuviaCoins(userId) {
    try {
        var response = await fetch('/api/loyalty/coins?userId=' + encodeURIComponent(userId));
        var data = await response.json();

        if (data.success) {
            console.log('💰 LuviaCoins:', data.coins);
            var coinsElement = document.getElementById('luviaCoins');
            if (coinsElement) {
                coinsElement.textContent = data.coins + ' LuviaCoins';
            }
        }
    } catch (error) {
        console.error('❌ Erreur récupération coins:', error);
    }
}

// ============================================
// RECHERCHES RÉCENTES - CAROUSEL
// ============================================

var RECENT_SEARCHES_KEY = 'luviaplace_recent_searches';
var MAX_RECENT_SEARCHES = 6;
var RECENT_CAROUSEL_IMAGE = 'https://images.unsplash.com/photo-1717343824623-06293a62a70d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTR8fG1hcHxlbnwwfHwwfHx8MA%3D%3D';

function escapeHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ============================================
// FORMATER UNE DATE POUR L'AFFICHAGE
// ============================================
function formatDisplayDate(dateStr) {
    if (!dateStr) return '';
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('fr-FR', { 
        day: 'numeric',
        month: 'short'
    });
}

// ============================================
// SAUVEGARDER UNE RECHERCHE
// ============================================
function saveRecentSearch(searchData) {
    try {
        var searches = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
        
        var exists = searches.some(function(s) {
            return s.destination === searchData.destination && 
                   s.checkin === searchData.checkin && 
                   s.checkout === searchData.checkout &&
                   s.type === searchData.type;
        });
        
        if (!exists) {
            var newSearch = Object.assign({}, searchData, {
                timestamp: new Date().toISOString(),
                id: Date.now()
            });
            searches.unshift(newSearch);
            
            if (searches.length > MAX_RECENT_SEARCHES) {
                searches = searches.slice(0, MAX_RECENT_SEARCHES);
            }
            
            localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(searches));
            displayRecentSearches();
        }
        
        return searches;
    } catch (error) {
        console.error('❌ Erreur sauvegarde recherche:', error);
        return [];
    }
}

// ============================================
// RÉCUPÉRER LES RECHERCHES RÉCENTES
// ============================================
function getRecentSearches() {
    try {
        return JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
    } catch (error) {
        console.error('❌ Erreur récupération recherches:', error);
        return [];
    }
}

// ============================================
// CONSTRUIRE L'URL DE REDIRECTION
// ============================================
function buildSearchUrl(search) {
    if (search.type === 'flight') {
        var params = new URLSearchParams({
            tripType: search.tripType || 'round',
            origin: search.origin || '',
            destination: search.destination || '',
            departure: search.departure || '',
            adults: search.adults || 1
        });
        if (search.tripType === 'round' && search.return) {
            params.append('return', search.return);
        }
        return 'resultats-vols.html?' + params.toString();
    } else if (search.type === 'package') {
        var params = new URLSearchParams({
            destination: search.destination || '',
            checkin: search.checkin || '',
            checkout: search.checkout || '',
            rooms: search.rooms || 1,
            adults: search.adults || 2,
            children: search.children || 0
        });
        return 'resultats-package.html?' + params.toString();
    } else {
        var params = new URLSearchParams({
            destination: search.destination || '',
            checkin: search.checkin || '',
            checkout: search.checkout || '',
            rooms: search.rooms || 1,
            adults: search.adults || 2,
            children: search.children || 0
        });
        return 'resultats-hebergement.html?' + params.toString();
    }
}

// ============================================
// AFFICHER LES SKELETONS
// ============================================
function showRecentSkeletons(count) {
    var container = document.getElementById('recentSearchesCarousel');
    if (!container) return;
    
    container.innerHTML = Array.from({ length: count || 3 }).map(function() {
        return `
            <div class="recent-search-skeleton">
                <div class="skeleton-img"></div>
                <div style="flex:1;min-width:0;">
                    <div class="skeleton-line w70"></div>
                    <div class="skeleton-line w50" style="margin-bottom:0;"></div>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// AFFICHER LES RECHERCHES RÉCENTES
// ============================================
function displayRecentSearches() {
    var section = document.getElementById('recentSearchesSection');
    var container = document.getElementById('recentSearchesCarousel');
    
    if (!section || !container) return;
    
    var searches = getRecentSearches();
    
    if (searches.length === 0) {
        section.classList.remove('visible');
        container.innerHTML = '';
        return;
    }
    
    section.classList.add('visible');
    
    container.innerHTML = searches.map(function(search) {
        var title = search.destination || 'Recherche';
        if (search.type === 'flight') {
            title = (search.origin || '') + ' → ' + (search.destination || '');
        } else if (search.type === 'package') {
            title = 'Package ' + (search.destination || '');
        }
        
        var dates = '';
        var guests = '';
        
        if (search.type === 'flight') {
            dates = formatDisplayDate(search.departure);
            if (search.tripType === 'round' && search.return) {
                dates += ' → ' + formatDisplayDate(search.return);
            }
            guests = (search.adults || 1) + ' passager' + (search.adults > 1 ? 's' : '');
        } else {
            dates = formatDisplayDate(search.checkin) + ' → ' + formatDisplayDate(search.checkout);
            var totalGuests = (search.adults || 2) + (search.children || 0);
            guests = totalGuests + ' client' + (totalGuests > 1 ? 's' : '');
        }
        
        var url = buildSearchUrl(search);
        
        return `
            <a href="${url}" class="recent-search-card" data-search-id="${search.id}" data-search-type="${search.type || 'hotel'}">
                <img src="${RECENT_CAROUSEL_IMAGE}" alt="${escapeHtml(title)}" class="recent-search-card__image" loading="lazy">
                <div class="recent-search-card__content">
                    <div class="recent-search-card__title">${escapeHtml(title)}</div>
                    <div class="recent-search-card__details">
                        <span>${escapeHtml(dates)}</span>
                        <span>${escapeHtml(guests)}</span>
                    </div>
                </div>
                <button class="recent-search-card__remove" onclick="event.preventDefault();event.stopPropagation();removeRecentSearch(${search.id})" aria-label="Supprimer cette recherche">
                    ×
                </button>
            </a>
        `;
    }).join('');
}

// ============================================
// SUPPRIMER UNE RECHERCHE
// ============================================
function removeRecentSearch(searchId) {
    try {
        var searches = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
        searches = searches.filter(function(s) { return s.id !== searchId; });
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(searches));
        displayRecentSearches();
    } catch (error) {
        console.error('❌ Erreur suppression recherche:', error);
    }
}

// ============================================
// VIDER TOUTES LES RECHERCHES RÉCENTES
// ============================================
function clearRecentSearches() {
    if (confirm('Voulez-vous supprimer toutes vos recherches récentes ?')) {
        localStorage.removeItem(RECENT_SEARCHES_KEY);
        displayRecentSearches();
    }
}

// ============================================
// INTERCEPTEUR DE RECHERCHE
// ============================================
function setupSearchSaving() {
    var hotelSearchBtn = document.querySelector('[data-search="hotel"]');
    if (hotelSearchBtn) {
        hotelSearchBtn.addEventListener('click', function() {
            var destination = document.getElementById('hotelDestination')?.value || '';
            var checkin = document.getElementById('hotelCheckin')?.value || '';
            var checkout = document.getElementById('hotelCheckout')?.value || '';
            
            if (destination) {
                saveRecentSearch({
                    type: 'hotel',
                    destination: destination,
                    checkin: checkin,
                    checkout: checkout,
                    rooms: parseInt(document.querySelector('[data-panel=hotel] .step-count[data-count="rooms"]')?.textContent || '1'),
                    adults: parseInt(document.querySelector('[data-panel=hotel] .step-count[data-count="adults"]')?.textContent || '2'),
                    children: parseInt(document.querySelector('[data-panel=hotel] .step-count[data-count="children"]')?.textContent || '0')
                });
            }
        });
    }
    
    var flightSearchBtn = document.querySelector('[data-search="flight"]');
    if (flightSearchBtn) {
        flightSearchBtn.addEventListener('click', function() {
            var origin = document.getElementById('flightOrigin')?.value || '';
            var destination = document.getElementById('flightDestination')?.value || '';
            var departure = document.getElementById('flightDeparture')?.value || '';
            var returnDate = document.getElementById('flightReturn')?.value || '';
            var tripType = document.querySelector('[data-toggle=tripType] .pill-btn[aria-pressed="true"]')?.dataset?.trip || 'round';
            
            if (origin && destination) {
                saveRecentSearch({
                    type: 'flight',
                    tripType: tripType,
                    origin: origin,
                    destination: destination,
                    departure: departure,
                    return: returnDate,
                    adults: parseInt(document.querySelector('[data-panel=flight] .step-count[data-count="fadults"]')?.textContent || '1')
                });
            }
        });
    }
    
    var pkgSearchBtn = document.querySelector('[data-search="package"]');
    if (pkgSearchBtn) {
        pkgSearchBtn.addEventListener('click', function() {
            var destination = document.getElementById('pkgDestination')?.value || '';
            var checkin = document.getElementById('pkgCheckin')?.value || '';
            var checkout = document.getElementById('pkgCheckout')?.value || '';
            
            if (destination) {
                saveRecentSearch({
                    type: 'package',
                    destination: destination,
                    checkin: checkin,
                    checkout: checkout,
                    rooms: parseInt(document.querySelector('[data-panel=package] .step-count[data-count="krooms"]')?.textContent || '1'),
                    adults: parseInt(document.querySelector('[data-panel=package] .step-count[data-count="kadults"]')?.textContent || '2'),
                    children: parseInt(document.querySelector('[data-panel=package] .step-count[data-count="kchildren"]')?.textContent || '0')
                });
            }
        });
    }
}

// ============================================
// EXPOSER LES FONCTIONS GLOBALEMENT
// ============================================
window.saveRecentSearch = saveRecentSearch;
window.getRecentSearches = getRecentSearches;
window.displayRecentSearches = displayRecentSearches;
window.removeRecentSearch = removeRecentSearch;
window.clearRecentSearches = clearRecentSearches;
window.showRecentSkeletons = showRecentSkeletons;
window.setupSearchSaving = setupSearchSaving;
