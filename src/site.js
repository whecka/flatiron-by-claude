// The Flat Iron Hotel: small, dependency-free enhancements. Everything works without it.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const FI = window.FI || {};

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

  // 1926 / 2026
  const hero = $('[data-era]');
  $$('[data-era-btn]').forEach((b) => b.addEventListener('click', () => {
    hero.dataset.era = b.dataset.eraBtn;
    $$('[data-era-btn]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    const lazy = $('.era--1926 img'); if (lazy) lazy.loading = 'eager';
  }));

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
  filter('rtype', '.room', 'type'); filter('gcat', '.place', 'cat'); filter('gal', '.masonry li', 'cat');

  // Open now (venue hours are in Eastern time)
  $$('[data-hours]').forEach((h) => {
    const spec = JSON.parse(h.dataset.hours), out = $('[data-now]', h);
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const day = parts.weekday.slice(0, 2), now = +parts.hour * 60 + +parts.minute;
    const toMin = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
    const row = spec.find((r) => r.slice(0, -2).includes(day));
    if (!row) return;
    const open = toMin(row.at(-2)), close = toMin(row.at(-1));
    const fmt = (t) => { const h = +t.slice(0, 2), m = t.slice(3); return `${h % 12 || 12}${m !== '00' ? ':' + m : ''}${h < 12 ? 'am' : 'pm'}`; };
    if (now >= open && now < close) { out.textContent = 'Open now'; out.classList.add('is-open'); }
    else out.textContent = now < open ? `Opens ${fmt(row.at(-2))}` : 'Closed now';
  });

  // Gallery lightbox
  const lb = $('.lightbox');
  if (lb) {
    const items = () => $$('.masonry li:not([hidden]) button');
    let i = 0;
    const show = (n) => { const list = items(); i = (n + list.length) % list.length; const b = list[i]; $('img', lb).src = b.dataset.full; $('img', lb).alt = $('img', b).alt; $('.lightbox__cap', lb).textContent = $('img', b).alt; };
    $$('.masonry button').forEach((b) => b.addEventListener('click', () => { show(items().indexOf(b)); lb.showModal(); }));
    $('.lightbox__close', lb).onclick = () => lb.close();
    $('.lightbox__prev', lb).onclick = () => show(i - 1);
    $('.lightbox__next', lb).onclick = () => show(i + 1);
    lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
  }

  // Lazy third parties ---------------------------------------------
  const whenNear = (el, fn) => { if (!el) return; const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: '600px' }); io.observe(el); };
  const script = (src) => { const s = document.createElement('script'); s.src = src; s.async = true; document.head.append(s); };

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
