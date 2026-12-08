// Shared helpers and the page shell for the Flat Iron static build.
import fs from 'node:fs';
import path from 'node:path';

export const root = path.resolve(new URL('..', import.meta.url).pathname);
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, 'content', f), 'utf8'));

export const site = read('site.json');
export const images = read('images.json');
export let imeta = {};
try { imeta = read('_image-meta.json'); } catch { console.warn('No image meta yet: run tools/images.mjs'); }

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const attr = esc;
export const slugify = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const tel = (p) => 'tel:+1' + p.replace(/\D/g, '');
export const money = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/** Booking engine URL. opts: { room, rate, accessible } */
export function bookUrl(opts = {}) {
  let u = site.booking;
  if (opts.room) u += `&room=${encodeURIComponent(opts.room)}`;
  if (opts.rate) u += `&rate=${encodeURIComponent(opts.rate)}`;
  return u;
}

/** Responsive <picture>. key from images.json. */
export function pic(key, { sizes = '100vw', cls = '', eager = false, alt, imgCls = '', fetchpriority } = {}) {
  const m = imeta[key];
  const item = images[key];
  if (!item) throw new Error('Unknown image ' + key);
  const a = alt ?? item.alt ?? '';
  if (!m) return `<img class="${imgCls}" src="/assets/img/${key}.webp" alt="${attr(a)}" loading="lazy">`;
  const set = (ext) => m.widths.map((w) => `/assets/img/${key}-${w}.${ext} ${w}w`).join(', ');
  const largest = m.widths.at(-1);
  const h = Math.round((m.h / m.w) * largest);
  const load = eager ? `loading="eager" fetchpriority="${fetchpriority || 'high'}"` : 'loading="lazy"';
  return `<picture${cls ? ` class="${cls}"` : ''}><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img${imgCls ? ` class="${imgCls}"` : ''} src="/assets/img/${key}-${m.widths.includes(960) ? 960 : largest}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${largest}" height="${h}" alt="${attr(a)}" ${load} decoding="async"${m.cutout ? "" : ` style="background:${m.color}"`}></picture>`;
}

/** Path for preloading the hero image. */
export function preloadHero(key, sizes = '100vw') {
  const m = imeta[key];
  if (!m) return '';
  const set = m.widths.map((w) => `/assets/img/${key}-${w}.avif ${w}w`).join(', ');
  return `<link rel="preload" as="image" type="image/avif" imagesrcset="${set}" imagesizes="${sizes}" fetchpriority="high">`;
}

export function svg(name) {
  const px = name.replace(/[^a-z0-9]/gi, '');
  return fs.readFileSync(path.join(root, 'assets/svg', name + '.svg'), 'utf8')
    .replace(/\sid="([^"]+)"/g, (m, id) => ` id="${px}-${id}"`).replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${px}-${id})`).replace(/href="#([^"]+)"/g, (m, id) => `href="#${px}-${id}"`)
    .replace(/<\?xml[^>]*>/, '')
    .replace(/(<svg[^>]*?)\s(id|data-name)="[^"]*"/g, '$1').replace(/(<svg[^>]*?)\s(id|data-name)="[^"]*"/g, '$1');
}
/** Inline SVG recolored to currentColor. */
export function svgMono(name, cls = '', label = '') {
  return svg(name)
    .replace(/fill(:\s*|=")#[0-9a-fA-F]{3,6}/g, (m, p) => `fill${p}currentColor`)
    .replace('<svg', `<svg class="${cls}" ${label ? `role="img" aria-label="${attr(label)}"` : 'aria-hidden="true" focusable="false"'}`);
}

export const icons = {
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5z" fill="currentColor"/></svg>',
  ig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM21.9 7.1c-.1-1.6-.4-3-1.6-4.2S17.6 1.3 16 1.2C14.3 1.1 9.7 1.1 8 1.2c-1.6.1-3 .4-4.2 1.6S2.2 5.5 2.1 7.1C2 8.8 2 13.2 2.1 14.9c.1 1.6.4 3 1.6 4.2s2.6 1.5 4.2 1.6c1.7.1 6.3.1 8 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.1-1.7.1-6.1 0-7.8zm-2.1 9.7a3.3 3.3 0 0 1-1.9 1.9c-1.3.5-4.4.4-5.9.4s-4.6.1-5.9-.4a3.3 3.3 0 0 1-1.9-1.9c-.5-1.3-.4-4.4-.4-5.8s-.1-4.5.4-5.8a3.3 3.3 0 0 1 1.9-1.9c1.3-.5 4.4-.4 5.9-.4s4.6-.1 5.9.4a3.3 3.3 0 0 1 1.9 1.9c.5 1.3.4 4.4.4 5.8s.1 4.5-.4 5.8z" fill="currentColor"/></svg>',
  fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8z" fill="currentColor"/></svg>',
  arrow: '<svg viewBox="0 0 32 12" aria-hidden="true"><path d="M0 6h30M25 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  walk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2a5.1 5.1 0 0 1-4.4-2.4l-1-1.6A2 2 0 0 0 12 6c-.3 0-.5 0-.8.1L6 8.3V13h2V9.6z" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
  chevL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
  chevR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
};

/* ---------- Structured data ---------- */
export const hotelId = `${site.url}/#hotel`;
export function hotelSchema() {
  const a = site.address;
  return {
    '@type': ['Hotel', 'LodgingBusiness'],
    '@id': hotelId,
    name: site.name,
    alternateName: ['The Flat Iron', 'Flat Iron Hotel Asheville'],
    description: site.description,
    url: site.url + '/',
    telephone: '+1-' + site.phone,
    email: site.email,
    image: [`${site.url}/assets/img/og-default.jpg`],
    logo: `${site.url}/assets/svg/logo-dark.svg`,
    priceRange: '$$$',
    address: { '@type': 'PostalAddress', streetAddress: a.street, addressLocality: a.city, addressRegion: a.region, postalCode: a.zip, addressCountry: a.country },
    geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
    hasMap: site.map,
    checkinTime: site.checkin, checkoutTime: site.checkout,
    numberOfRooms: site.rooms,
    petsAllowed: true,
    smokingAllowed: false,
    currenciesAccepted: 'USD',
    paymentAccepted: 'Credit Card',
    knowsLanguage: ['en', 'es', 'ru'],
    foundingDate: '2024-05',
    award: site.awards.map((x) => `${x.title}, ${x.by}`),
    amenityFeature: ['Free high-speed Wi-Fi', 'Valet parking', 'Pet friendly', 'Restaurant', 'Rooftop bar', 'Speakeasy bar', 'Breakfast café', 'Meeting rooms', 'Event spaces', 'Restored 1926 elevator', 'Wheelchair-accessible public spaces', 'Luggage storage', 'Daily housekeeping']
      .map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })),
    containsPlace: [
      { '@id': `${site.url}/dining/#restaurant` },
      { '@id': `${site.url}/rooftop/#bar` },
      { '@id': `${site.url}/rooftop-caffe/#cafe` },
      { '@id': `${site.url}/red-ribbon-society/#bar` },
    ],
    parentOrganization: { '@type': 'Organization', name: site.parent.name, url: site.parent.url },
    sameAs: [site.social.instagram, site.social.facebook, 'https://en.wikipedia.org/wiki/Flat_Iron_Building_(Asheville,_North_Carolina)'],
  };
}
export function breadcrumbs(trail) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site.url + href })),
  };
}

/* ---------- Shell ---------- */
export function contactList(cls = '') {
  const a = site.address;
  return `<ul class="contact ${cls}">
    <li>${icons.pin}<a href="${site.map}">${a.street}, ${a.city}, ${a.region} ${a.zip}</a></li>
    <li>${icons.phone}<a href="${tel(site.phone)}">${site.phone}</a></li>
    <li>${icons.mail}<a href="mailto:${site.email}">${site.email}</a></li>
  </ul>`;
}
const dine = () => site.nav.find((n) => n.children);
const navHtml = () => site.nav.map((n) => n.children
  ? `<li class="menu__group"><span class="menu__big menu__big--group">${esc(n.label)}</span><ul class="menu__sub">${n.children.map((c) => `<li><a href="${c.href}"><span class="menu__subname">${esc(c.label)}</span><span class="menu__note">${esc(c.note)}</span></a></li>`).join('')}</ul></li>`
  : `<li><a href="${n.href}"><span class="menu__big">${esc(n.label)}</span></a></li>`).join('');

export function layout({ path: p, title, description, body, theme = 'paper', schema = [], ogImage, preload = '', headerTone = 'light', noindex = false, bookOpts = {} }) {
  const url = site.url + p;
  const fullTitle = title.includes('Flat Iron') ? title : `${title} | The Flat Iron`;
  const ogW = ogImage && imeta[ogImage] ? (imeta[ogImage].widths.includes(1600) ? 1600 : imeta[ogImage].widths.at(-1)) : 0;
  const og = ogW ? `${site.url}/assets/img/${ogImage}-${ogW}.webp` : `${site.url}/assets/img/og-default.jpg`;
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': `${site.url}/#website`, url: site.url + '/', name: site.name, publisher: { '@id': hotelId } }, ...schema] };
  const a = site.address;
  return `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${attr(description)}">
<link rel="canonical" href="${url}">
${noindex ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="max-image-preview:large">'}
<meta name="theme-color" content="#243532">
<meta property="og:type" content="website"><meta property="og:site_name" content="${site.name}"><meta property="og:title" content="${attr(fullTitle)}"><meta property="og:description" content="${attr(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${og}"><meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/svg/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" sizes="270x270"><link rel="apple-touch-icon" href="/favicon.png">
<link rel="preload" href="/assets/fonts/flattenham.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/storica-semibold.woff2" as="font" type="font/woff2" crossorigin>
${preload}
<style>${ASSETS.cssInline}</style>
<link rel="preconnect" href="https://use.typekit.net" crossorigin>
<link rel="stylesheet" href="https://use.typekit.net/${site.typekit}.css" media="print" onload="this.media='all'">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script src="${ASSETS.js}" defer></script>
</head>
<body class="theme-${theme}" data-header="${headerTone}">
<a class="skip" href="#main">Skip to content</a>
<header class="hdr" id="top">
  <div class="hdr__bar">
    <a class="hdr__logo" href="/" aria-label="The Flat Iron Hotel, home">${svgMono('logo-light', 'logo')}</a>
    <nav class="hdr__quick" aria-label="Quick links">
      <a href="/rooms-and-suites/">Rooms</a>
      <div class="hdr__dd"><button type="button" aria-expanded="false" aria-controls="dd-dine">Dine &amp; Drink</button>
        <ul id="dd-dine" class="hdr__ddlist">${dine().children.map((c) => `<li><a href="${c.href}"><span>${esc(c.label)}</span><small>${esc(c.note)}</small></a></li>`).join('')}</ul></div>
      <a href="/events/">Gather</a><a href="/special-offers/">Offers</a>
    </nav>
    <a class="btn btn--red hdr__book" href="${bookUrl(bookOpts)}" data-book>Book</a>
    <button class="hdr__menu" aria-expanded="false" aria-controls="menu" aria-label="Menu"><span class="burger" aria-hidden="true"></span><span class="hdr__menu-t">Menu</span></button>
  </div>
</header>
<div class="menu" id="menu" hidden>
  <div class="menu__inner">
    <nav aria-label="Main"><ul class="menu__list">${navHtml()}</ul></nav>
    <aside class="menu__side">
      ${svgMono('emblem-light', 'menu__emblem')}
      ${contactList('contact--light')}
      <figure class="menu__photo">${pic('space-rooftop', { sizes: '(min-width: 800px) 30vw, 90vw', alt: 'The Flat Iron Rooftop at dusk' })}</figure>
      <ul class="menu__small">${site.footerNav.map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join('')}</ul>
    </aside>
  </div>
</div>
<main id="main">
${body}
</main>
<dialog class="lightbox" aria-label="Photo viewer"><button class="lightbox__close" aria-label="Close">${icons.close}</button><button class="lightbox__nav lightbox__prev" aria-label="Previous photo">${icons.chevL}</button><figure class="lightbox__fig"><img alt=""><figcaption class="lightbox__cap"></figcaption></figure><button class="lightbox__nav lightbox__next" aria-label="Next photo">${icons.chevR}</button></dialog>
${footer()}
<nav class="dock" aria-label="Quick actions">
  <a href="${tel(site.phone)}">${icons.phone}<span>Call</span></a>
  <a href="${site.map}">${icons.pin}<span>Directions</span></a>
  <a class="dock__book" href="${bookUrl(bookOpts)}" data-book>Book a room</a>
</nav>
<div class="consent" id="consent" hidden role="region" aria-label="Cookie preferences">
  <p>We use cookies for analytics and to remember your preferences. <a href="/privacy-policy/">Privacy policy</a></p>
  <div><button class="btn btn--ghost" data-consent="deny">Decline</button><button class="btn btn--red" data-consent="accept">Accept</button></div>
</div>
<script>window.FI={gtm:"${site.gtm}",klaviyo:"${site.klaviyo.company}",booking:"${site.booking}"};</script>
</body>
</html>`;
}

function footer() {
  return `<footer class="ftr">
  <div class="ftr__photo">${pic('home-footer', { sizes: '100vw', alt: 'The Flat Iron Hotel in downtown Asheville, seen from the hills' })}
    <span class="ftr__stamp">${pic('cut-stamp', { sizes: '150px', alt: '' })}</span>
  </div>
  <section class="news" aria-labelledby="news-h">
    <div class="wrap news__inner">
      <div>
        <h2 id="news-h" class="news__h">Postcards from the Flat Iron</h2>
        <p>Stories, scoops, deals, and other assorted dessert for your inbox.</p>
      </div>
      <div class="news__form">
        <div class="klaviyo-form-${site.klaviyo.form}" data-klaviyo></div>
        <noscript><p>Follow along on <a href="${site.social.instagram}">Instagram</a>.</p></noscript>
      </div>
    </div>
  </section>
  <div class="wrap ftr__grid">
    <div class="ftr__brand">
      ${svgMono('logo-light', 'ftr__logo')}
      <p class="ftr__tag">An Asheville icon since 1926.</p>
      ${contactList('contact--light')}
      <p class="ftr__note">Check-in 4pm, check-out 11am. Valet parking $30 a night.</p>
      <ul class="ftr__social">
        <li><a href="${site.social.instagram}" aria-label="Instagram">${icons.ig}</a></li>
        <li><a href="${site.social.facebook}" aria-label="Facebook">${icons.fb}</a></li>
      </ul>
    </div>
    <nav aria-label="Stay and dine">
      <h2 class="ftr__h">Stay &amp; dine</h2>
      <ul><li><a href="/rooms-and-suites/">Rooms &amp; Suites</a></li><li><a href="/dining/">Luminosa</a></li><li><a href="/rooftop/">The Flat Iron Rooftop</a></li><li><a href="/rooftop-caffe/">The Rooftop Caffé</a></li><li><a href="/red-ribbon-society/">Red Ribbon Society</a></li><li><a href="/events/">Gather &amp; Celebrate</a></li><li><a href="/special-offers/">Special Offers</a></li></ul>
    </nav>
    <nav aria-label="More">
      <h2 class="ftr__h">More</h2>
      <ul><li><a href="/asheville/">Asheville Guide</a></li><li><a href="/history/">Our Story</a></li>${site.footerNav.map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join('')}</ul>
    </nav>
    <figure class="ftr__pics" aria-hidden="true">
      <span>${pic('home-elevator', { sizes: '180px', alt: '' })}</span>
      <span>${pic('rrs-home', { sizes: '180px', alt: '' })}</span>
    </figure>
  </div>
  <div class="wrap ftr__base">
    <p>© ${new Date().getFullYear()} ${site.name}. Operated by <a href="${site.parent.url}">${site.parent.name}</a>.</p>
    <a class="ftr__bonvoy" href="/frequently-asked-questions/#marriott"><img src="/assets/svg/marriott-light.webp" alt="Marriott Bonvoy participating hotel" width="144" height="25" loading="lazy"></a>
    <button class="ftr__cookies" data-consent="open">Cookie settings</button>
  </div>
</footer>`;
}

export const ASSETS = { css: '/assets/site.css', js: '/assets/site.js' };
