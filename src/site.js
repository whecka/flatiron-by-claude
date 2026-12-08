// The Flat Iron Hotel: small, dependency-free enhancements. Everything works without it.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const FI = window.FI || {};

  const whenNear = (el, fn, margin = '600px') => { if (!el) return; const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin }); io.observe(el); };
  const script = (src) => { const s = document.createElement('script'); s.src = src; s.async = true; document.head.append(s); };

  // Header: solid after scrolling past the hero; mobile dock appears after the first screen
  const hdr = $('.hdr'), dock = $('.dock');
  const onScroll = () => {
    const y = window.scrollY;
    hdr && hdr.classList.toggle('is-solid', y > 40 || document.body.dataset.header !== 'over');
    dock && dock.classList.toggle('is-on', y > window.innerHeight * 0.5);
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Current section in quick nav
  $$('.hdr__quick a').forEach((a) => { if (location.pathname.startsWith(a.getAttribute('href'))) a.setAttribute('aria-current', 'page'); });

  // Full-screen menu
  const btn = $('.hdr__menu'), menu = $('#menu');
  const setMenu = (open) => {
    btn.setAttribute('aria-expanded', open); menu.hidden = !open;
    document.body.classList.toggle('menu-open', open); hdr.classList.toggle('is-solid', open || window.scrollY > 40 || document.body.dataset.header !== 'over');
    if (open) $('a', menu)?.focus(); else btn.focus();
  };
  btn?.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && btn?.getAttribute('aria-expanded') === 'true') setMenu(false); });

  // Booking bar: sensible dates, depart always after arrive
  const addDay = (v) => { const [y, m, d] = v.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10); };
  const todayIso = () => { const t = new Date(); return new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  $$('[data-bookbar]').forEach((f) => {
    const a = f.elements.arrive, d = f.elements.depart;
    a.min = todayIso(); d.min = addDay(a.min);
    const sync = () => { if (!a.value) return; const n = addDay(a.value); d.min = n; if (!d.value || d.value <= a.value) d.value = n; };
    a.addEventListener('change', sync); a.addEventListener('input', sync);
    f.addEventListener('submit', (e) => {
      if (!a.value) { e.preventDefault(); a.focus(); try { a.showPicker(); } catch {} return; }
      sync(); window.dataLayer?.push({ event: 'booking_search', arrive: a.value, depart: d.value });
    });
  });

  // Header: Dine & Drink dropdown (click/tap; hover and focus are handled in CSS on wide screens)
  $$('.hdr__dd').forEach((dd) => {
    const b = $('button', dd);
    b.addEventListener('click', () => b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('click', (e) => { if (!dd.contains(e.target)) b.setAttribute('aria-expanded', 'false'); });
    dd.addEventListener('keydown', (e) => { if (e.key === 'Escape') { b.setAttribute('aria-expanded', 'false'); b.focus(); } });
  });

  // Photo strips: arrow buttons scroll by most of a screen
  $$('[data-strip]').forEach((st) => {
    const t = $('.strip__track', st);
    $$('.carousel__btn', st).forEach((b) => b.addEventListener('click', () => t.scrollBy({ left: +b.dataset.dir * t.clientWidth * 0.8, behavior: 'smooth' })));
  });

  // Menus: highlight the section in view in the sticky menu nav
  $$('[data-menunav]').forEach((nav) => {
    const links = $$('a', nav), map = new Map(links.map((a) => [a.hash.slice(1), a]));
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((l) => l.removeAttribute('aria-current'));
      const a = map.get(e.target.id); if (!a) return;
      a.setAttribute('aria-current', 'true');
      const box = a.parentElement; box.scrollTo({ left: a.offsetLeft - box.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
    }), { rootMargin: '-35% 0px -60% 0px' });
    map.forEach((a, id) => { const el = document.getElementById(id); el && io.observe(el); });
  });

  // Carousels (scroll-snap + buttons + counter)
  $$('[data-carousel]').forEach((c) => {
    const t = $('.carousel__track', c), count = $('.carousel__count b', c);
    $$('.carousel__btn', c).forEach((b) => b.addEventListener('click', () => {
      const w = t.clientWidth, i = Math.round(t.scrollLeft / w), n = t.children.length;
      t.scrollTo({ left: ((i + +b.dataset.dir + n) % n) * w, behavior: 'smooth' });
    }));
    t.addEventListener('scroll', () => { if (count) count.textContent = Math.round(t.scrollLeft / t.clientWidth) + 1; }, { passive: true });
  });

  // Radio filters: rooms (data-type), guide (data-cat), gallery (data-cat)
  const filter = (name, sel, key) => $$(`input[name=${name}]`).forEach((r) => r.addEventListener('change', () => {
    $$(sel).forEach((el) => { el.hidden = r.value !== 'all' && el.dataset[key] !== r.value; });
  }));
  filter('rtype', '.room', 'type'); filter('gal', '.masonry li', 'cat');

  // Open now (venue hours are in Eastern time; a day can have several services)
  $$('[data-hours]').forEach((h) => {
    const spec = JSON.parse(h.dataset.hours), out = $('[data-now]', h);
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const day = parts.weekday.slice(0, 2), now = +parts.hour * 60 + +parts.minute;
    const toMin = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
    const fmt = (t) => { const hh = +t.slice(0, 2), m = t.slice(3); return `${hh % 12 || 12}${m !== '00' ? ':' + m : ''}${hh < 12 ? 'am' : 'pm'}`; };
    const rows = spec.filter((r) => r.slice(0, -2).includes(day)).sort((a, b) => toMin(a.at(-2)) - toMin(b.at(-2)));
    if (!rows.length) { out.textContent = 'Closed today'; return; }
    if (rows.some((r) => now >= toMin(r.at(-2)) && now < toMin(r.at(-1)))) { out.textContent = 'Open now'; out.classList.add('is-open'); return; }
    const next = rows.find((r) => now < toMin(r.at(-2)));
    out.textContent = next ? `Opens ${fmt(next.at(-2))}` : 'Closed now';
  });

  // Lightbox: any [data-full] button opens it; arrows step through its group (hidden items skipped)
  const lb = $('.lightbox');
  if (lb) {
    let list = [], i = 0;
    const img = $('img', lb), cap = $('.lightbox__cap', lb);
    const show = (n) => { i = (n + list.length) % list.length; const b = list[i], im = $('img', b); img.src = b.dataset.full; img.alt = im ? im.alt : ''; cap.textContent = img.alt; lb.classList.toggle('is-single', list.length < 2); };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-full]'); if (!b) return;
      const g = b.closest('[data-lb-group]');
      list = g ? $$('[data-full]', g).filter((x) => !x.closest('[hidden]')) : [b];
      show(list.indexOf(b)); lb.showModal();
    });
    $('.lightbox__close', lb).onclick = () => lb.close();
    $('.lightbox__prev', lb).onclick = () => show(i - 1);
    $('.lightbox__next', lb).onclick = () => show(i + 1);
    lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('close', () => { img.removeAttribute('src'); });
    let x0 = null;
    lb.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  // Asheville: category chips, photo cards, and a Mapbox map that loads only when it nears the screen
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('[data-city]').forEach((city) => {
    const cards = $$('.pcard', city), list = $('.city__list', city), mapEl = $('[data-map]', city);
    let api = null;
    const visible = () => cards.filter((c) => !c.hidden);
    $$('input[name=city]', city).forEach((r) => r.addEventListener('change', () => {
      cards.forEach((c) => { c.hidden = !(r.value === 'all' || (r.value === 'near' ? c.hasAttribute('data-near') : c.dataset.cat === r.value)); c.classList.remove('is-active'); });
      list.scrollTo({ top: 0, left: 0 });
      api && api.update(visible());
    }));
    const pick = (c, fromMap) => {
      cards.forEach((x) => x.classList.toggle('is-active', x === c));
      if (fromMap) c.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      api && api.focus(c);
    };
    cards.forEach((c) => $('.pcard__btn', c).addEventListener('click', () => pick(c)));
    whenNear(mapEl, () => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css'; document.head.append(css);
      const s = document.createElement('script'); s.src = 'https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js'; s.async = true;
      s.onload = () => { api = cityMap(mapEl, city.dataset, (c) => pick(c, true), cards); api.update(visible()); };
      document.head.append(s);
    }, '300px');
  });
  function cityMap(el, d, onPick, cards) {
    const G = '#243532', R = '#a01123', P = '#f2eee3';
    const hotel = [+d.lng, +d.lat];
    mapboxgl.accessToken = d.token;
    const map = new mapboxgl.Map({ container: el, style: 'mapbox://styles/mapbox/light-v10?optimize=true', center: hotel, zoom: 15, attributionControl: false, cooperativeGestures: true });
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new mapboxgl.AttributionControl({ compact: true }));
    const pin = document.createElement('img'); pin.src = '/assets/svg/map-pin.svg'; pin.alt = 'The Flat Iron Hotel'; pin.style.width = '34px';
    new mapboxgl.Marker({ element: pin, anchor: 'bottom' }).setLngLat(hotel).addTo(map);
    let ready = false, pending = null, popup = null;
    const fc = (l) => ({ type: 'FeatureCollection', features: l.map((c) => ({ type: 'Feature', properties: { i: cards.indexOf(c) }, geometry: { type: 'Point', coordinates: [+c.dataset.lng, +c.dataset.lat] } })) });
    map.on('load', () => {
      const st = $('.city__static', el); st && st.remove();
      map.addSource('pts', { type: 'geojson', data: fc([]), cluster: true, clusterRadius: 30, clusterMaxZoom: 13 });
      map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': R, 'line-width': 3.5, 'line-dasharray': [1, 1.6] }, layout: { 'line-cap': 'round' } });
      map.addLayer({ id: 'cl', type: 'circle', source: 'pts', filter: ['has', 'point_count'], paint: { 'circle-color': G, 'circle-radius': ['step', ['get', 'point_count'], 16, 5, 22, 20, 28], 'circle-opacity': 0.9 } });
      map.addLayer({ id: 'cl-n', type: 'symbol', source: 'pts', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 13 }, paint: { 'text-color': P } });
      map.addLayer({ id: 'pt', type: 'circle', source: 'pts', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': G, 'circle-radius': 7, 'circle-stroke-width': 2, 'circle-stroke-color': P } });
      map.on('click', 'pt', (e) => onPick(cards[e.features[0].properties.i]));
      map.on('click', 'cl', (e) => map.getSource('pts').getClusterExpansionZoom(e.features[0].properties.cluster_id, (err, z) => !err && map.easeTo({ center: e.features[0].geometry.coordinates, zoom: z })));
      ['pt', 'cl'].forEach((l) => { map.on('mouseenter', l, () => (map.getCanvas().style.cursor = 'pointer')); map.on('mouseleave', l, () => (map.getCanvas().style.cursor = '')); });
      ready = true; if (pending) api.update(pending);
    });
    const api = {
      update(l) {
        if (!ready) { pending = l; return; }
        map.getSource('pts').setData(fc(l));
        map.getSource('route').setData({ type: 'FeatureCollection', features: [] });
        popup && popup.remove();
        const b = new mapboxgl.LngLatBounds(hotel, hotel);
        l.forEach((c) => b.extend([+c.dataset.lng, +c.dataset.lat]));
        map.fitBounds(b, { padding: 50, maxZoom: 16, duration: reduce ? 0 : 800 });
      },
      focus(c) {
        if (!ready) return;
        const ll = [+c.dataset.lng, +c.dataset.lat];
        popup && popup.remove();
        const box = document.createElement('div'); box.className = 'mpop';
        const h = document.createElement('strong'); h.textContent = c.dataset.name; box.append(h);
        if (c.dataset.url) { const a = document.createElement('a'); a.href = c.dataset.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Website'; box.append(a); }
        popup = new mapboxgl.Popup({ closeOnClick: false, focusAfterOpen: false, maxWidth: '260px', offset: 12 }).setLngLat(ll).setDOMContent(box).addTo(map);
        map.fitBounds(new mapboxgl.LngLatBounds(hotel, hotel).extend(ll), { padding: 80, maxZoom: 17, duration: reduce ? 0 : 800 });
        fetch(`https://api.mapbox.com/directions/v5/mapbox/walking/${hotel.join(',')};${ll.join(',')}?geometries=geojson&access_token=${d.token}`)
          .then((r) => r.json()).then((j) => { const g = j.routes && j.routes[0] && j.routes[0].geometry; g && map.getSource('route').setData({ type: 'Feature', geometry: g }); }).catch(() => {});
      },
    };
    return api;
  }

  // Lazy third parties ---------------------------------------------

  // Tripleseat event inquiry form, isolated in a lazy iframe so it never blocks the page
  const ts = $('[data-tripleseat]');
  whenNear(ts, () => {
    const f = document.createElement('iframe');
    f.title = 'Event inquiry form'; f.loading = 'lazy';
    f.src = '/tripleseat-form.html';
    ts.replaceChildren(f);
    addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.tsHeight) f.style.height = e.data.tsHeight + 'px'; });
  });
  if (/[?&]sent=1/.test(location.search)) { const p = $('.inquire__intro'); p && p.insertAdjacentHTML('beforeend', '<p role="status"><strong>Thank you. Your inquiry is in, and our sales team will be in touch shortly.</strong></p>'); }

  // Klaviyo newsletter embed loads only when the footer comes into view
  whenNear($('[data-klaviyo]'), () => script(`https://static.klaviyo.com/onsite/js/${FI.klaviyo}/klaviyo.js?company_id=${FI.klaviyo}`));

  // Consent (opt-out, honors Global Privacy Control) + Google Tag Manager after idle
  const KEY = 'fi-consent';
  const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, v); } catch {} } };
  const banner = $('#consent');
  const gpc = navigator.globalPrivacyControl === true;
  let gtmLoaded = false;
  const loadGTM = () => {
    if (gtmLoaded || !FI.gtm || store.get() === 'deny' || gpc) return; gtmLoaded = true;
    window.dataLayer = window.dataLayer || []; window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    script(`https://www.googletagmanager.com/gtm.js?id=${FI.gtm}`);
  };
  if (!store.get() && !gpc && banner) setTimeout(() => (banner.hidden = false), 1200);
  $$('[data-consent]').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.consent;
    if (v === 'open') { banner.hidden = false; return; }
    store.set(v); banner.hidden = true; if (v === 'accept') loadGTM();
  }));
  const kick = () => { ['scroll', 'pointerdown', 'keydown'].forEach((t) => removeEventListener(t, kick)); loadGTM(); };
  ['scroll', 'pointerdown', 'keydown'].forEach((t) => addEventListener(t, kick, { once: true, passive: true }));
  addEventListener('load', () => setTimeout(loadGTM, 3500));
})();
