// Flat Iron Hotel static site build. Zero runtime dependencies.
// Usage: node tools/build.mjs   ->  writes ./dist
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { root, site, images, imeta, esc, attr, slugify, tel, money, bookUrl, pic, preloadHero, svgMono, icons, layout, hotelSchema, hotelId, breadcrumbs, ASSETS } from './lib.mjs';

const C = (f) => JSON.parse(fs.readFileSync(path.join(root, 'content', f), 'utf8'));
const roomsData = C('rooms.json'), venues = C('venues.json'), menus = C('menus.json'), spaces = C('spaces.json');
const offers = C('offers.json'), faq = C('faq.json'), guide = C('destinations.json'), press = C('press.json');
const DIST = path.join(root, 'dist');
const pages = [];
const page = (p, html, opts = {}) => pages.push({ p, html, ...opts });
const U = site.url;

/* ---------------- components ---------------- */
const btn = (href, label, cls = 'btn--red', extra = '') => `<a class="btn ${cls}" href="${href}"${extra}>${label}</a>`;
const lead = (t) => `<p class="lede">${t}</p>`;

function hero({ img, imgMobile, title, eyebrow, lede: l, actions = '', tone = 'dark', size = 'tall', extra = '', logo = '', name = '' }) {
  if (logo) return `<section class="hero hero--${size} hero--venue">
  <div class="hero__media">${pic(img, { sizes: '100vw', eager: true })}</div>
  <div class="hero__body wrap">
    <h1 class="hero__logo">${logo}<span class="sr">${name}</span></h1>
    <p class="hero__tag">${title}</p>
    ${l ? `<p class="hero__lede">${l}</p>` : ''}
    ${actions ? `<div class="actions">${actions}</div>` : ''}
  </div>
</section>`;
  return `<section class="hero hero--${size} hero--${tone}">
  <div class="hero__media">${pic(img, { sizes: '100vw', eager: true })}</div>
  <div class="hero__body wrap">
    ${logo}
    <h1 class="hero__title">${title}</h1>
    ${l ? `<p class="hero__lede">${l}</p>` : ''}
    ${actions ? `<div class="actions">${actions}</div>` : ''}
    ${extra}
  </div>
</section>`;
}

function bookingBar(opts = {}) {
  return `<form class="bookbar" action="https://be.synxis.com/" method="get" data-bookbar>
  <input type="hidden" name="Hotel" value="97524"><input type="hidden" name="Chain" value="5154"><input type="hidden" name="config" value="SBE_THE_FLAT_IRON_HOTEL_V1"><input type="hidden" name="theme" value="SBE_THE_FLAT_IRON_HOTEL_V1">
  ${opts.rate ? `<input type="hidden" name="rate" value="${opts.rate}">` : ''}${opts.room ? `<input type="hidden" name="room" value="${opts.room}">` : ''}
  <label class="bookbar__f"><span>Arrive</span><input type="date" name="arrive" required></label>
  <label class="bookbar__f"><span>Depart</span><input type="date" name="depart" required></label>
  <label class="bookbar__f bookbar__f--sm"><span>Adults</span><select name="adult">${[1, 2, 3, 4].map((n) => `<option${n === 2 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
  <label class="bookbar__f bookbar__f--sm"><span>Children</span><select name="child">${[0, 1, 2, 3].map((n) => `<option>${n}</option>`).join('')}</select></label>
  <button class="btn btn--red bookbar__go" type="submit">Check availability</button>
  <p class="bookbar__note">Best rate when you book direct. Marriott Bonvoy members earn points.</p>
</form>`;
}

function sectionHead(title, intro = '', id = '', cls = '') {
  return `<header class="shead ${cls}"><h2${id ? ` id="${id}"` : ''}>${title}</h2>${intro ? `<p>${intro}</p>` : ''}</header>`;
}

function roomImages(slug) { return Object.keys(imeta).filter((k) => k.startsWith(`room-${slug}-`)).sort((a, b) => +a.split('-').pop() - +b.split('-').pop()); }

/** Image that opens full screen in the shared lightbox. */
function zoom(k, sizes) {
  const m = imeta[k];
  return `<button type="button" class="zoom" data-full="/assets/img/${k}-${m.widths.at(-1)}.webp" aria-label="View larger: ${attr(images[k].alt || '')}">${pic(k, { sizes })}</button>`;
}
function carousel(keys, label, sizes = '(min-width: 1000px) 55vw, 92vw') {
  return `<div class="carousel" data-carousel>
  <ul class="carousel__track" aria-label="${attr(label)}" tabindex="0" data-lb-group>${keys.map((k, i) => `<li class="carousel__slide">${zoom(k, sizes)}</li>`).join('')}</ul>
  ${keys.length > 1 ? `<div class="carousel__ui"><button class="carousel__btn" data-dir="-1" aria-label="Previous photo">${icons.chevL}</button><span class="carousel__count" aria-hidden="true"><b>1</b> / ${keys.length}</span><button class="carousel__btn" data-dir="1" aria-label="Next photo">${icons.chevR}</button></div>` : ''}
</div>`;
}

function roomCard(r) {
  const img = roomImages(r.images)[0];
  return `<li class="rcard" data-type="${r.type}">
  <a href="/rooms-and-suites/${r.slug}/" class="rcard__link">
    <div class="rcard__img">${pic(img, { sizes: '(min-width: 1100px) 25vw, (min-width: 700px) 45vw, 80vw' })}</div>
    <h3 class="rcard__name">${esc(r.name)}</h3>
    <p class="rcard__phrase">“${esc(r.tagline)}”</p>
    <p class="rcard__meta">${esc(r.beds)}</p>
  </a>
</li>`;
}

function hoursBlock(v) {
  return `<div class="hours" data-hours='${attr(JSON.stringify(v.hoursSpec))}'>
  <h3 class="hours__h">Hours <span class="hours__now" data-now></span></h3>
  <table><tbody>${v.hours.map(([d, h]) => `<tr><th scope="row">${d}</th><td>${h}</td></tr>`).join('')}</tbody></table>
  <p class="hours__where"><a href="${v.map}">${esc(v.where)}</a><br>Asheville, NC 28801<br><a href="${tel(v.phone)}">${v.phone}</a></p>
</div>`;
}

function menuBlock(key, title = 'Menu') {
  const m = menus[key];
  return `<section class="menu-card" aria-labelledby="menu-${key}">
  <h2 class="menu-card__title" id="menu-${key}">${title}</h2>
  <nav class="menu-card__nav" aria-label="${attr(title)} sections" data-menunav><div class="menu-card__chips">${m.map((c) => `<a class="chip" href="#m-${key}-${slugify(c.name)}">${esc(c.name)}</a>`).join('')}</div></nav>
  <div class="menu-card__cols">${m.map((c) => `<section class="mcat" id="m-${key}-${slugify(c.name)}"><h3>${esc(c.name)}</h3><ul>${c.items.map(([n, d, p]) => `<li><span class="mi__n">${esc(n)}</span><span class="mi__p">${money(p)}</span>${d ? `<span class="mi__d">${esc(d)}</span>` : ''}</li>`).join('')}</ul></section>`).join('')}</div>
  ${menus.notes?.[key] ? `<p class="menu-card__note">${esc(menus.notes[key])}</p>` : ''}
  <p class="menu-card__note">Menus change with the seasons; prices in USD.</p>
</section>`;
}

function strip(keys, label) {
  return `<div class="strip" data-strip>
  <ul class="strip__track" aria-label="${attr(label)}" tabindex="0" data-lb-group>${keys.map((k) => `<li style="--ar:${(imeta[k].w / imeta[k].h).toFixed(3)}">${zoom(k, '(min-width: 900px) 34vw, 75vw')}</li>`).join('')}</ul>
  <div class="strip__ui wrap"><button class="carousel__btn" data-dir="-1" aria-label="Previous photos">${icons.chevL}</button><button class="carousel__btn" data-dir="1" aria-label="Next photos">${icons.chevR}</button></div>
</div>`;
}

function ctaBand({ title, text, href, label, img, tone = 'dark' }) {
  return `<section class="band band--${tone}">
  ${img ? `<div class="band__media">${pic(img, { sizes: '100vw' })}</div>` : ''}
  <div class="wrap band__body"><h2>${title}</h2><p>${text}</p>${btn(href, label, tone === 'dark' ? 'btn--light' : 'btn--red')}</div>
</section>`;
}

function venueSchema(v, id, extra = {}) {
  const days = { Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' };
  const o = {
    '@type': v.schemaType, '@id': `${U}/${v.slug}/#${id}`, name: v.name, url: `${U}/${v.slug}/`, description: v.lede,
    telephone: '+1-' + v.phone, containedInPlace: { '@id': hotelId },
    address: { '@type': 'PostalAddress', streetAddress: site.address.street, addressLocality: 'Asheville', addressRegion: 'NC', postalCode: '28801', addressCountry: 'US' },
    geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
    ...extra,
  };
  if (v.hoursSpec) o.openingHoursSpecification = v.hoursSpec.map((row) => {
    const close = row.at(-1), open = row.at(-2);
    return { '@type': 'OpeningHoursSpecification', dayOfWeek: row.slice(0, -2).map((d) => days[d]), opens: open, closes: close === '24:00' ? '23:59' : close };
  });
  if (v.menu) o.hasMenu = { '@type': 'Menu', name: `${v.name} menu`, hasMenuSection: menus[v.menu].map((c) => ({ '@type': 'MenuSection', name: c.name, hasMenuItem: c.items.map(([n, d, p]) => ({ '@type': 'MenuItem', name: n, ...(d ? { description: d } : {}), offers: { '@type': 'Offer', price: p, priceCurrency: 'USD' } })) })) };
  return o;
}

/* ---------------- shared: photo row, Asheville map ---------------- */
function photoRow(keys, label, cls = '') {
  return `<ul class="prow ${cls}" aria-label="${attr(label)}">${keys.map((k) => `<li style="--ar:${(imeta[k].w / imeta[k].h).toFixed(3)}">${pic(k, { sizes: '(min-width: 1100px) 22vw, (min-width: 700px) 34vw, 62vw' })}</li>`).join('')}</ul>`;
}
const MAPBOX = 'pk.eyJ1Ijoic2hhbmVlZGF3c29uIiwiYSI6ImNtanViOWYyMDRuMzUzZHExZ3kxZmVqNW4ifQ.ghfnvP9Ksot7j0sHFLrUnw';
const NEIGHBORS = ['asheville-bee-charmer', 'battery-park-book-exchange-and-champagne-bar', 'pritchard-park-drum-circle', 'grove-arcade', 'asheville-pinball-museum', 'basilica-of-saint-lawrence', 'the-chocolate-fetish', 'flour', 'sandw-building', 'harrahs-cherokee-center', 'public-service-building', 'woolworth-walk'];
const walkLabel = (n) => (n >= 60 ? `${Math.floor(n / 60)} hr ${n % 60 ? (n % 60) + ' min' : ''}` : `${n} min`) + ' walk';
/** Photo cards + lazy Mapbox map. full=true lists every place (guide page); otherwise starts on next-door neighbors. */
function cityMap({ full = false } = {}) {
  const cats = [...new Set(guide.places.map((p) => p.category))].sort();
  const places = [...guide.places].sort((a, b) => {
    const ia = NEIGHBORS.indexOf(a.slug), ib = NEIGHBORS.indexOf(b.slug);
    if (!full && (ia !== -1 || ib !== -1)) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.walk - b.walk || a.name.localeCompare(b.name);
  });
  const start = full ? 'all' : 'near';
  const staticMap = `https://api.mapbox.com/styles/v1/mapbox/light-v10/static/pin-l+243532(${site.geo.lng},${site.geo.lat})/${site.geo.lng},${site.geo.lat},15.2,0/720x640@2x?access_token=${MAPBOX}&attribution=false&logo=false`;
  return `<div class="city" data-city data-token="${MAPBOX}" data-lng="${site.geo.lng}" data-lat="${site.geo.lat}">
  <div class="filter city__filter" role="radiogroup" aria-label="Show places">
    ${full ? '<label class="chip"><input type="radio" name="city" value="all" checked><span>All</span></label>' : ''}
    <label class="chip"><input type="radio" name="city" value="near"${full ? '' : ' checked'}><span>Next-door neighbors</span></label>
    ${cats.map((c) => `<label class="chip"><input type="radio" name="city" value="${slugify(c)}"><span>${esc(c)}</span></label>`).join('')}
  </div>
  <div class="city__grid">
    <ul class="city__list" aria-live="polite">${places.map((p) => {
      const show = start === 'all' || NEIGHBORS.includes(p.slug);
      return `<li class="pcard" id="${full ? p.slug : 'near-' + p.slug}" data-cat="${slugify(p.category)}"${NEIGHBORS.includes(p.slug) ? ' data-near' : ''}${show ? '' : ' hidden'} data-lng="${p.lng}" data-lat="${p.lat}" data-name="${attr(p.name)}" data-url="${attr(p.url || '')}">
      <button type="button" class="pcard__btn" aria-label="Show ${attr(p.name)} on the map"></button>
      <span class="pcard__img"><img src="/assets/img/dest-${p.slug}-300.webp" alt="" width="150" height="150" loading="lazy" decoding="async"></span>
      <span class="pcard__body"><span class="pcard__name">${esc(p.name)}</span><span class="pcard__meta">${icons.walk}${walkLabel(p.walk)}<span class="pcard__cat">${esc(p.category)}</span></span><span class="pcard__blurb">${esc(p.blurb)}</span>
      ${full ? `<span class="pcard__links">${p.url ? `<a href="${attr(p.url)}" rel="noopener">Website</a>` : ''}<a href="https://www.google.com/maps/dir/?api=1&amp;origin=20+Battery+Park+Ave+Asheville+NC&amp;destination=${encodeURIComponent(p.name + ', ' + (p.address || 'Asheville, NC'))}&amp;travelmode=walking" rel="noopener">Directions</a></span>` : ''}</span>
    </li>`; }).join('')}</ul>
    <div class="city__map" data-map><img class="city__static" src="${staticMap}" alt="Map of downtown Asheville around the Flat Iron Hotel" loading="lazy" width="720" height="640"></div>
  </div>
</div>`;
}

/* ---------------- HOME ---------------- */
function home() {
  const R = roomsData.rooms;
  const floors = [
    { lvl: 'Roof', name: 'The Flat Iron Rooftop', href: '/rooftop/', note: 'Cocktails across three patios, from 4pm (2pm weekends)', img: 'roof-sunset' },
    { lvl: 'Roof, mornings', name: 'The Rooftop Caffé', href: '/rooftop-caffe/', note: 'Breakfast in the sky, from 7am', img: 'caffe-couple' },
    { lvl: 'Guest floors', name: 'Rooms & Suites', href: '/rooms-and-suites/', note: '71 former offices, a free treat pantry on every floor', img: 'room-apex-1' },
    { lvl: 'Second floor', name: 'Iron Works Lounge', href: '/events/', note: 'A lounge for guests and a home for gatherings', img: 'space-ironworks' },
    { lvl: 'Ground floor', name: 'Luminosa', href: '/dining/', note: 'MICHELIN Green Star + Bib Gourmand', img: 'lumi-spread' },
    { lvl: 'Below ground', name: 'Red Ribbon Society', href: '/red-ribbon-society/', note: 'The speakeasy in the old boiler room', img: 'rrs-home' },
  ];
  const lumi = venues.luminosa;
  const body = `
<section class="hero hero--home">
  <div class="hero__media">${pic('hero-home', { sizes: '100vw', eager: true })}</div>
  <div class="hero__body wrap">
    <h1 class="hero__title">Iconic hospitality at Asheville’s heart</h1>
    <p class="hero__lede">A 71-room boutique hotel in the restored 1926 Flat Iron Building, with MICHELIN-recognized dining, a rooftop with Blue Ridge views, and a speakeasy below.</p>
  </div>
</section>
<div class="wrap bookwrap">${bookingBar()}</div>

<section class="awards wrap" aria-label="Recognition">
  <ul>${site.awards.map((a) => `<li><strong>${esc(a.title)}</strong><span>${esc(a.by)}</span></li>`).join('')}</ul>
</section>

<section class="intro wrap">
  <div class="intro__text">
    ${pic('cut-stamp', { sizes: '96px', cls: 'intro__seal', alt: '' })}
    <h2 class="display">Welcome, fellow traveler</h2>
    <p class="lede">Come delight in Asheville’s beloved 1926 office building, restored as a boutique hotel and house of taste. Wood-fired Italian-Appalachian cooking, elegant comfort, historic touches, Blue Ridge views, and swanky secrets are all waiting one elevator ride away.</p>
    <ul class="ticks">
      <li>A glass of prosecco or pilsner at check-in</li>
      <li>A ride in the hand-operated 1926 elevator</li>
      <li>Coffee, tea, cider, and treats on every guest floor</li>
      <li>Postcards in your room, and an antique mail chute to send them</li>
    </ul>
    <p class="actions">${btn('/rooms-and-suites/', 'See rooms & suites')} ${btn('/history/', 'Read our story', 'btn--line')}</p>
  </div>
  <div class="intro__pics">
    <figure class="intro__a">${pic('home-elevator', { sizes: '(min-width: 900px) 26vw, 60vw' })}</figure>
    <figure class="intro__b">${pic('caffe-couple', { sizes: '(min-width: 900px) 22vw, 50vw' })}</figure>
  </div>
</section>

<section class="rooms-teaser" aria-labelledby="rooms-h">
  <div class="wrap">${sectionHead('Rooms & Suites', 'Seventy-one former offices, once home to detectives, architects, and tailors, reimagined in a style we call Appalachian Deco.', 'rooms-h')}</div>
  <ul class="rail wrap">${R.map(roomCard).join('')}</ul>
  <p class="wrap center">${btn('/rooms-and-suites/', 'Compare all rooms', 'btn--line')}</p>
</section>

${photoRow(['strip-hallway', 'home-piano', 'strip-king', 'hist-postcard', 'strip-parkway', 'home-lobby'], 'Around the hotel')}

<section class="floors theme-dark" aria-labelledby="floors-h">
  <div class="wrap floors__inner">
    <div class="floors__intro">
      <h2 id="floors-h" class="display">Flavor on every floor</h2>
      <p>The kitchen at Luminosa feeds the whole building, from the three-cornered rooftop where the first country star made his radio debut, to the sultry speakeasy beneath the street.</p>
      <p class="floors__aside">Also: complimentary treats, coffee, tea, and sparkling water in the guest pantry on every floor.</p>
    </div>
    <ol class="floors__list" aria-label="The Flat Iron, top to bottom">
      ${floors.map((f) => `<li class="floor"><a href="${f.href}"><span class="floor__lvl">${f.lvl}</span><span class="floor__name">${esc(f.name)}</span><span class="floor__note">${esc(f.note)}</span><span class="floor__img">${pic(f.img, { sizes: '200px' })}</span></a></li>`).join('')}
    </ol>
  </div>
</section>

<section class="lumi-band theme-lumi" aria-labelledby="lumi-h">
  <div class="wrap lumi-band__inner">
    <div class="lumi-band__text">
      <h2 id="lumi-h">${svgMono('luminosa', 'lumi-band__logo', 'Luminosa')}</h2>
      <p class="lumi-band__tag">Modern Appalachian meets Italian tradition</p>
      <p class="lede">Scratch-made pizzas and pastas, vegetables from local growers cooked over a live wood fire, and cocktails built from what the kitchen saves. More importantly: a local favorite.</p>
      <ul class="lumi-band__awards">
        <li><img src="/assets/svg/green-star.svg" alt="" width="52" height="52" loading="lazy"><span><strong>MICHELIN Green Star</strong>for sustainable gastronomy</span></li>
        <li><img src="/assets/svg/bib.svg" alt="" width="52" height="52" loading="lazy"><span><strong>Bib Gourmand</strong>for great food at a good value</span></li>
      </ul>
      <p class="lumi-band__chefs">${esc(lumi.chefs)}</p>
      <p class="actions">${btn(lumi.reserve, 'Reserve a table')} ${btn('/dining/', 'Discover Luminosa', 'btn--line')}</p>
    </div>
    <div class="lumi-band__pics">
      <figure class="lb1">${pic('lumi-spread', { sizes: '(min-width: 900px) 34vw, 92vw' })}</figure>
      <figure class="lb2">${pic('lumi-woodfired', { sizes: '(min-width: 900px) 20vw, 45vw' })}</figure>
      <figure class="lb3">${pic('lumi-graham-plating', { sizes: '(min-width: 900px) 20vw, 45vw' })}</figure>
    </div>
  </div>
</section>

<section class="offer-hero theme-dark" aria-labelledby="stars-h">
  <div class="offer-hero__media">${pic('lumi-iconic', { sizes: '100vw' })}</div>
  <div class="wrap offer-hero__body">
    <p class="offer-hero__kick">A MICHELIN-inspired package</p>
    <h2 id="stars-h" class="display">Savor the Stars</h2>
    <ol class="steps">
      <li><span>Evening</span>Dinner at Luminosa with a food &amp; beverage credit</li>
      <li><span>Later</span>A nightcap below ground at Red Ribbon Society</li>
      <li><span>Overnight</span>Take the elevator home to your room</li>
      <li><span>Morning</span>Coffee and a pastry at the Rooftop Caffé</li>
    </ol>
    <p class="actions">${btn(tel(site.phone), `Call ${site.phone} to book`, 'btn--light')} ${btn('/special-offers/', 'All offers', 'btn--line-light')}</p>
  </div>
</section>

${photoRow(['strip-jackson', 'gal-asheville-11', 'strip-grove', 'offer-hiker', 'strip-orangepeel', 'gal-asheville-16'], 'Around Asheville')}

<section class="near wrap" aria-labelledby="near-h">
  ${sectionHead('The heart of Asheville', 'Step outside and you’re already there. Tap a place to see the walk from our front door.', 'near-h')}
  ${cityMap()}
  <p class="center near__more">${btn('/asheville/', 'Explore all 65 places', 'btn--line')}</p>
</section>

${ctaBand({ title: 'Gather where the land meets the sky', text: 'Rooftop toasts, speakeasy suppers, sunlit meetings, and weddings for 10 to 100 guests.', href: '/events/', label: 'Plan an event', img: 'gather-hero' })}
`;
  page('/', layout({
    path: '/', title: 'The Flat Iron Hotel | Boutique Hotel in Downtown Asheville, NC', description: 'Boutique hotel in Asheville’s restored 1926 Flat Iron Building: 71 rooms, MICHELIN-recognized Luminosa, a rooftop bar with Blue Ridge views, and a speakeasy.',
    body, theme: 'paper', headerTone: 'over', preload: preloadHero('hero-home'),
    schema: [hotelSchema(), { '@type': 'WebPage', '@id': U + '/#webpage', url: U + '/', name: site.name, about: { '@id': hotelId }, isPartOf: { '@id': U + '/#website' } }],
  }));
}

/* ---------------- ROOMS ---------------- */
function rooms() {
  const R = roomsData.rooms;
  const body = `
${hero({ img: 'rooms-hero', title: 'Rooms & Suites', lede: esc(roomsData.intro.lede), size: 'mid' })}
<div class="wrap bookwrap">${bookingBar()}</div>
<section class="wrap roomlist" aria-label="All rooms">
  <div class="filter" role="radiogroup" aria-label="Show">
    ${['all', 'room', 'suite'].map((t, i) => `<label class="chip"><input type="radio" name="rtype" value="${t}"${i === 0 ? ' checked' : ''}><span>${t === 'all' ? 'All' : t === 'room' ? 'Rooms' : 'Suites'}</span></label>`).join('')}
  </div>
  ${R.map((r, i) => `<article class="room" id="${r.slug}" data-type="${r.type}">
    ${carousel(roomImages(r.images), r.name + ' photos')}
    <div class="room__text">
      <h2 class="room__name"><a href="/rooms-and-suites/${r.slug}/">${esc(r.name)}</a></h2>
      <p class="room__phrase">“${esc(r.tagline)}”</p>
      <dl class="facts"><div><dt>Beds</dt><dd>${esc(r.beds)}</dd></div><div><dt>Guests</dt><dd>Up to ${r.guests}</dd></div>${r.perks ? `<div><dt>Perks</dt><dd>${r.perks.map(esc).join(', ')}</dd></div>` : ''}</dl>
      <p>${esc(r.description)}</p>
      <p class="actions">${btn(bookUrl({ room: r.code }), 'Book this room')}${r.accessibleCode ? ' ' + btn(bookUrl({ room: r.accessibleCode }), 'Book accessible', 'btn--line') : ''} <a class="more" href="/rooms-and-suites/${r.slug}/">Room details</a></p>
    </div>
  </article>`).join('')}
</section>
<section class="amen theme-dark">
  <div class="wrap amen__inner">
    <h2 class="display">In every room</h2>
    <ul class="amen__list">${roomsData.amenities.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
    <p class="amen__note">Accessible Queen and Double Queen rooms feature roll-in showers, grab bars, lowered vanities and switches, and 32-inch-plus doorways. <a href="/accessibility-statement/">Accessibility details</a></p>
  </div>
</section>
${ctaBand({ title: 'Seize the day, spend the night', text: 'Planning a retreat, a celebration, or a good old meetup? We’ll hold a block of rooms and handle the rest.', href: '/events/', label: 'Plan a group stay', img: 'lobby-stairs', tone: 'dark' })}`;
  page('/rooms-and-suites/', layout({
    path: '/rooms-and-suites/', title: 'Rooms & Suites in Downtown Asheville', description: 'Eight room types in a restored 1926 office building, from the Apex King Suite to the Nook. Appalachian Deco design, Bellino linens, downtown Asheville views.',
    body, preload: preloadHero('rooms-hero'), headerTone: 'over',
    schema: [breadcrumbs([['Home', '/'], ['Rooms & Suites', '/rooms-and-suites/']]), { '@type': 'ItemList', itemListElement: R.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${U}/rooms-and-suites/${r.slug}/`, name: r.name })) }],
  }));

  R.forEach((r, i) => {
    const imgs = roomImages(r.images);
    const others = R.filter((x) => x.slug !== r.slug).slice(0, 3);
    const body = `
<nav class="crumbs wrap" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/rooms-and-suites/">Rooms &amp; Suites</a> / <span aria-current="page">${esc(r.name)}</span></nav>
<article class="roompage wrap">
  <div class="roompage__media">${carousel(imgs, r.name + ' photos', '(min-width: 1000px) 60vw, 100vw')}</div>
  <div class="roompage__text">
    <h1 class="room__name">${esc(r.name)}</h1>
    <p class="room__phrase">“${esc(r.tagline)}”</p>
    <dl class="facts"><div><dt>Beds</dt><dd>${esc(r.beds)}</dd></div><div><dt>Guests</dt><dd>Up to ${r.guests}</dd></div><div><dt>Type</dt><dd>${r.type === 'suite' ? 'Suite' : 'Room'}</dd></div>${r.perks ? `<div><dt>Perks</dt><dd>${r.perks.map(esc).join(', ')}</dd></div>` : ''}</dl>
    <p class="lede">${esc(r.description)}</p>
    <p class="actions">${btn(bookUrl({ room: r.code }), 'Book this room')}${r.accessibleCode ? ' ' + btn(bookUrl({ room: r.accessibleCode }), 'Book accessible', 'btn--line') : ''}</p>
    <h2 class="h-small">Amenities</h2>
    <ul class="amen__list amen__list--light">${roomsData.amenities.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
  </div>
</article>
<div class="wrap bookwrap">${bookingBar({ room: r.code })}</div>
<section class="wrap others" aria-labelledby="others-h"><h2 id="others-h" class="h-small">You might also like</h2><ul class="rail rail--3">${others.map(roomCard).join('')}</ul></section>`;
    page(`/rooms-and-suites/${r.slug}/`, layout({
      path: `/rooms-and-suites/${r.slug}/`, title: `${r.name} | Rooms & Suites`, description: `${r.name} at the Flat Iron Hotel, Asheville. ${r.summary}`,
      body, ogImage: imgs[0], bookOpts: { room: r.code },
      schema: [breadcrumbs([['Home', '/'], ['Rooms & Suites', '/rooms-and-suites/'], [r.name, `/rooms-and-suites/${r.slug}/`]]),
        { '@type': r.type === 'suite' ? 'Suite' : 'HotelRoom', name: r.name, description: r.description, url: `${U}/rooms-and-suites/${r.slug}/`, image: imgs.slice(0, 3).map((k) => `${U}/assets/img/${k}-960.webp`), occupancy: { '@type': 'QuantitativeValue', maxValue: r.guests }, bed: r.beds, amenityFeature: roomsData.amenities.map((n) => ({ '@type': 'LocationFeatureSpecification', name: n, value: true })), containedInPlace: { '@id': hotelId } }],
    }));
  });
}

/* ---------------- VENUES ---------------- */
function venuePage(key, cfg) {
  const v = venues[key];
  page(`/${v.slug}/`, layout({ path: `/${v.slug}/`, title: cfg.title, description: cfg.description, body: cfg.body(v), theme: cfg.theme, headerTone: 'over', preload: preloadHero(cfg.hero),
    schema: [breadcrumbs([['Home', '/'], [v.name, `/${v.slug}/`]]), venueSchema(v, cfg.id, cfg.schemaExtra || {})] }));
}

function luminosa() {
  venuePage('luminosa', {
    id: 'restaurant', hero: 'lumi-pasta-plate', theme: 'lumi',
    title: 'Luminosa | MICHELIN Green Star Restaurant in Asheville',
    description: 'Luminosa, at the Flat Iron Hotel, pairs wood-fired Italian tradition with modern Appalachian foodways. MICHELIN Green Star and Bib Gourmand. Dinner nightly, Sunday brunch.',
    schemaExtra: { servesCuisine: venues.luminosa.cuisine, acceptsReservations: venues.luminosa.reserve, award: venues.luminosa.awards, sameAs: [venues.luminosa.site, venues.luminosa.michelin.url] },
    body: (v) => `
${hero({ img: 'lumi-pasta-plate', title: 'Wood-fired Italian tradition, the Blue Ridge way', lede: esc(v.lede), name: 'Luminosa', logo: svgMono('luminosa', 'vlogo'), actions: btn(v.reserve, 'Reserve on OpenTable', 'btn--light') + btn(v.site, 'Visit luminosaavl.com', 'btn--line-light') })}
<section class="wrap split">
  <div>
    <p class="badges"><img src="/assets/svg/green-star.svg" alt="" width="44" height="44"><img src="/assets/svg/bib.svg" alt="" width="44" height="44"></p>
    <h2 class="display">A MICHELIN Green Star and Bib Gourmand</h2>
    <p class="lede">${esc(v.michelin.text)} <a href="${v.michelin.url}">Read the MICHELIN Guide review</a>.</p>
    <p>Led by ${esc(v.chefs)}, the kitchen cooks over a live wood fire, makes its pasta by hand every day, and treats vegetables like the main event.</p>
  </div>
  <figure class="split__img">${pic('lumi-graham-plating', { sizes: '(min-width: 900px) 40vw, 90vw' })}</figure>
</section>
<section class="quote wrap"><blockquote><p>“${esc(v.chefQuote.text)}”</p><cite>${esc(v.chefQuote.by)}</cite></blockquote></section>
${strip(['lumi-dough', 'lumi-rutabaga', 'lumi-green-pasta', 'lumi-host-desk', 'lumi-woodfired', 'lumi-semifreddo', 'lumi-kitchen', 'lumi-candlelit', 'lumi-server'], 'Luminosa photos')}
<section class="wrap split split--rev">
  <figure class="split__img">${pic('lumi-guests', { sizes: '(min-width: 900px) 45vw, 90vw' })}</figure>
  <div>
    <h2 class="display">What to expect</h2>
    <ul class="ticks ticks--lg">${v.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
  </div>
</section>
<section class="wrap split split--hours">
  <div class="mosaic2">${pic('lumi-dining-hall', { sizes: '(min-width: 900px) 28vw, 45vw' })}${pic('lumi-spread', { sizes: '(min-width: 900px) 28vw, 45vw' })}</div>
  ${hoursBlock(v)}
</section>
<section class="reviews wrap" aria-label="What guests say"><ul>${v.reviews.map((r) => `<li><blockquote><p>“${esc(r)}”</p></blockquote></li>`).join('')}</ul></section>
<section class="wrap info3">
  <div><h3 class="h-small">Reservations</h3><p>Book on <a href="${v.reserve}">OpenTable</a>. Parties of nine or fewer can also email <a href="mailto:${v.email}">${v.email}</a>.</p></div>
  <div><h3 class="h-small">Find us</h3><p>Ground floor of the Flat Iron Hotel<br>20 Battery Park Ave, Asheville<br><a href="${tel(v.phone)}">${v.phone}</a></p></div>
  <div><h3 class="h-small">Dietary needs</h3><p>Vegan, vegetarian, and gluten-free options on every menu. Let your server know and the kitchen will adapt.</p></div>
</section>
${ctaBand({ title: 'Dine in style with the people who matter most', text: 'A semi-private dining room for 20, or the whole restaurant for up to 88 guests.', href: '/events/#spaces', label: 'Plan a private dinner', img: 'lumi-dining-hall' })}`,
  });
}

function crosslink(href, img, line, name) {
  return `<section class="wrap crosslink"><a href="${href}">
  <span class="crosslink__img">${pic(img, { sizes: '(min-width: 900px) 60vw, 100vw' })}</span>
  <span class="crosslink__body"><span class="crosslink__line">${line}</span><strong>${name}</strong><span class="crosslink__go">${icons.arrow}</span></span>
</a></section>`;
}

function rooftop() {
  venuePage('rooftop', {
    id: 'bar', hero: 'roof-horizon', theme: 'roof',
    title: 'The Flat Iron Rooftop | Rooftop Bar in Downtown Asheville',
    description: 'Cocktails, local pours, and Luminosa bites on three patios with Blue Ridge views, atop the 1926 Flat Iron Building. Hours, menu, and history.',
    body: (v) => `
${hero({ img: 'roof-horizon', title: 'Spirits, song, and sky', lede: esc(v.lede), name: 'The Flat Iron Rooftop', logo: svgMono('rooftop', 'vlogo') })}
<section class="wrap split">
  <div class="poem">${v.poem.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
  ${hoursBlock(v)}
</section>
${strip(['roof-sunset', 'roof-bunting', 'roof-drinks', 'roof-patio1', 'roof-interior', 'roof-patio2', 'roof-night', 'roof-patio3'], 'Rooftop photos')}
<section class="wrap split split--rev history-note">
  <figure>${pic('roof-towers', { sizes: '(min-width: 900px) 40vw, 90vw' })}<figcaption>WWNC staff beneath the radio towers on the Flat Iron roof.</figcaption></figure>
  <div><h2 class="display">Asheville’s first radio station played here</h2><p class="lede">${esc(v.history)}</p><p>On Friday nights, listen for the drum circle drifting up from Pritchard Park.</p></div>
</section>
<div class="wrap">${menuBlock('rooftop')}</div>
${crosslink('/rooftop-caffe/', 'caffe-couple-wide', 'And when the day breaks, breakfast awaits.', 'The Rooftop Caffé')}
${ctaBand({ title: 'Book the rooftop', text: 'Three patios and an indoor bar for up to 90 at a reception, or 45 seated.', href: '/events/#spaces', label: 'Plan an event', img: 'space-rooftop' })}`,
  });
}

function caffe() {
  venuePage('caffe', {
    id: 'cafe', hero: 'caffe-overlook', theme: 'caffe',
    title: 'The Rooftop Caffé | Rooftop Breakfast in Asheville',
    description: 'Breakfast on the Flat Iron rooftop: coffee, tea, house-baked pastries, and breakfast sandwiches from Luminosa’s kitchen, served from 7am with views of downtown Asheville.',
    schemaExtra: { servesCuisine: ['Breakfast', 'Coffee'] },
    body: (v) => `
${hero({ img: 'caffe-overlook', title: 'Start your day in the sky', lede: esc(v.lede), name: 'The Rooftop Caffé', logo: svgMono('caffe', 'vlogo') })}
<section class="wrap split">
  <div><h2 class="display">Breakfast, on a rooftop</h2><p class="lede">Superbly crafted coffee and tea, house-baked pastries, and soufflé-egg sandwiches from the hyperlocal kitchen at Luminosa. The setting: a former radio station between three patios, each looking out where the city meets the land and the land meets the sky.</p><p class="note-card">If you’re staying with us in the Nook room, your $25 credit works here.</p></div>
  ${hoursBlock(v)}
</section>
${strip(['caffe-peek', 'caffe-bacon', 'caffe-granola', 'caffe-muffins', 'caffe-pour', 'caffe-spread', 'caffe-iced'], 'Caffé photos')}
<div class="wrap">${menuBlock('caffe')}</div>
${crosslink('/rooftop/', 'roof-sunset', 'As the day wanes, return to the sky.', 'The Flat Iron Rooftop')}`,
  });
}

function rrs() {
  venuePage('rrs', {
    id: 'bar', hero: 'rrs-hero', theme: 'rrs',
    title: 'Red Ribbon Society | Speakeasy Bar in Downtown Asheville',
    description: 'Asheville’s truest speakeasy, in the Flat Iron’s old boiler room: Prohibition-era cocktails with hyperlocal ingredients, wood-fired bites, and velvet and brass.',
    body: (v) => `
${hero({ img: 'rrs-hero', title: 'Descend and delight', lede: esc(v.lede), name: 'Red Ribbon Society', logo: svgMono('rrs-light', 'vlogo vlogo--rrs') })}
<section class="wrap split">
  <div><h2 class="display">Prohibition cocktails with Asheville flair</h2><p class="lede">Find the hallway, take the stairs, and leave the street behind. Cocktails here are built from weeds, cuttings, and remnants from Luminosa’s kitchen, poured to jazz classics and whispered conversation.</p></div>
  ${hoursBlock(v)}
</section>
${strip(['rrs-descent', 'rrs-descent-3', 'rrs-bar', 'rrs-chemist', 'rrs-rosita', 'rrs-pour', 'rrs-tray', 'rrs-kewanee', 'rrs-light'], 'Red Ribbon Society photos')}
<div class="wrap">${menuBlock('rrs')}</div>
${ctaBand({ title: 'The most secluded gatherings in town', text: 'Book Red Ribbon Society for up to 24 seated or 40 standing.', href: '/events/#spaces', label: 'Plan a private event', img: 'rrs-events' })}`,
  });
}

/* ---------------- EVENTS ---------------- */
const spaceImgs = { rooftop: ['space-rooftop', 'roof-patio3', 'roof-patio2', 'roof-patio1', 'roof-night'], 'red-ribbon-society': ['space-rrs', 'gather-rrs-2', 'space-rrs-2', 'gather-rrs-4'], 'iron-works': ['space-ironworks', 'gather-iw-2', 'gather-iw-3', 'space-ironworks-2', 'gather-iw-5', 'gather-iw-6'], luminosa: ['space-luminosa', 'gather-lumi-2', 'gather-lumi-3', 'gather-lumi-4', 'gather-lumi-5', 'gather-lumi-6', 'gather-lumi-7', 'gather-lumi-pdr'], 'luminosa-apex': ['space-apex', 'gather-apex-2', 'gather-apex-3', 'gather-apex-4'], 'lb-jackson': ['space-lbjackson'], broadcast: ['space-broadcast'] };
function events() {
  const S = spaces;
  const body = `
${hero({ img: 'gather-hero', title: 'Gather & Celebrate', lede: esc(S.intro.lede), actions: btn('#inquire', 'Start an inquiry', 'btn--light'), size: 'mid' })}
<section class="wrap occasions" aria-labelledby="occ-h">
  ${sectionHead('Every kind of occasion', '', 'occ-h')}
  <ul class="occ">${S.occasions.map((o) => `<li><figure>${pic(o.img, { sizes: '(min-width: 1000px) 30vw, 80vw' })}</figure><h3>${esc(o.title)}</h3><p>${esc(o.text)}</p></li>`).join('')}</ul>
</section>
<section class="wrap" id="spaces" aria-labelledby="spaces-h">
  ${sectionHead('Seven spaces, top to bottom', 'Capacities below are maximums; our team will tailor the layout to your group.', 'spaces-h')}
  <div class="tablewrap"><table class="cap">
    <caption class="sr">Event space capacities</caption>
    <thead><tr><th scope="col">Space</th><th scope="col">Seated</th><th scope="col">Reception</th><th scope="col">Sq ft</th><th scope="col">Privacy</th></tr></thead>
    <tbody>${S.spaces.map((s) => `<tr><th scope="row"><a href="#space-${s.slug}">${esc(s.name)}</a></th><td>${s.seated}</td><td>${s.reception}</td><td>${s.sqft.toLocaleString()}</td><td>${s.privacy}</td></tr>`).join('')}</tbody>
  </table></div>
  <div class="spaces">${S.spaces.map((s) => `<article class="space" id="space-${s.slug}">${carousel(spaceImgs[s.slug] || [s.img], s.name + ' photos', '(min-width: 900px) 50vw, 92vw')}<div><h3>${esc(s.name)}</h3><p>${esc(s.text)}</p><p class="space__cap">${s.seated} seated · ${s.reception} reception · ${s.sqft.toLocaleString()} sq ft · ${s.privacy}</p></div></article>`).join('')}</div>
</section>
<section class="inquire theme-dark" id="inquire" aria-labelledby="inq-h">
  <div class="wrap inquire__inner">
    <div class="inquire__intro">
      <h2 id="inq-h" class="display">Let’s get in touch</h2>
      <p>Tell us about your gathering and our sales team will reply within one business day. Prefer email? Write to ${esc(S.contact.name)}, ${esc(S.contact.role.toLowerCase())}, at <a href="mailto:${S.contact.email}">${S.contact.email}</a>.</p>
    </div>
    <div class="inquire__form" data-tripleseat="${S.tripleseat.leadFormId}" data-key="${S.tripleseat.publicKey}">
      <p class="inquire__loading">Loading the inquiry form… If it doesn’t appear, email <a href="mailto:${S.contact.email}">${S.contact.email}</a>.</p>
    </div>
  </div>
</section>`;
  page('/events/', layout({ path: '/events/', title: 'Private Events, Weddings & Meetings in Asheville', description: 'Weddings, private dinners, meetings, and retreats for 10 to 100 guests in downtown Asheville: a rooftop, a speakeasy, Luminosa, and private lounges.', body, headerTone: 'over', preload: preloadHero('gather-hero'),
    schema: [breadcrumbs([['Home', '/'], ['Gather & Celebrate', '/events/']]), { '@type': 'EventVenue', '@id': `${U}/events/#venue`, name: 'Flat Iron Hotel event spaces', url: `${U}/events/`, containedInPlace: { '@id': hotelId }, maximumAttendeeCapacity: 100, containsPlace: S.spaces.map((s) => ({ '@type': 'Place', name: s.name, maximumAttendeeCapacity: s.reception, description: s.text })) }] }));
}

/* ---------------- OFFERS ---------------- */
function offerCta(o) { return o.cta === 'book' ? btn(bookUrl({ rate: o.rate }), 'Book this offer') : btn(tel(site.phone), `Call ${site.phone} to book`); }
function offersPages() {
  const list = offers.offers.filter((o) => o.active !== false);
  const body = `
${hero({ img: 'offer-winter', title: 'Special Offers', lede: esc(offers.intro.lede), size: 'mid' })}
<section class="wrap offers">${list.map((o, i) => `<article class="offer${i % 2 ? ' offer--rev' : ''}">
  <figure>${pic(o.img, { sizes: '(min-width: 900px) 45vw, 92vw' })}</figure>
  <div><h2 class="display"><a href="/special-offers/${o.slug}/">${esc(o.name)}</a></h2><p class="offer__when">${esc(o.season)}</p><p class="lede">${esc(o.teaser)}</p>${o.includes ? `<ul class="ticks">${o.includes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<p class="terms">${esc(o.terms)}</p><p class="actions">${offerCta(o)} <a class="more" href="/special-offers/${o.slug}/">Offer details</a></p></div>
</article>`).join('')}</section>
${ctaBand({ title: 'An offer for later', text: 'When a new package rolls out (and they always do), subscribers hear first.', href: '#news-h', label: 'Get Postcards from the Flat Iron', tone: 'paper' })}`;
  page('/special-offers/', layout({ path: '/special-offers/', title: 'Hotel Deals & Packages in Asheville', description: 'Book direct for exclusive Flat Iron Hotel packages: Winter Escape savings, the MICHELIN-inspired Savor the Stars night, and a guided fly fishing experience.', body, headerTone: 'over', preload: preloadHero('offer-winter'),
    schema: [breadcrumbs([['Home', '/'], ['Special Offers', '/special-offers/']]), { '@type': 'ItemList', itemListElement: list.map((o, i) => ({ '@type': 'ListItem', position: i + 1, url: `${U}/special-offers/${o.slug}/`, name: o.name })) }] }));
  list.forEach((o) => {
    const body = `
<nav class="crumbs wrap" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/special-offers/">Special Offers</a> / <span aria-current="page">${esc(o.name)}</span></nav>
<article class="wrap split offerpage">
  <figure>${pic(o.img, { sizes: '(min-width: 900px) 50vw, 100vw', eager: true })}</figure>
  <div><h1 class="display">${esc(o.name)}</h1><p class="offer__when">${esc(o.season)}</p><p class="lede">${esc(o.text)}</p>${o.includes ? `<h2 class="h-small">Included</h2><ul class="ticks">${o.includes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<p class="terms">${esc(o.terms)}</p><p class="actions">${offerCta(o)}</p></div>
</article>
${o.cta === 'book' ? `<div class="wrap bookwrap">${bookingBar({ rate: o.rate })}</div>` : ''}`;
    page(`/special-offers/${o.slug}/`, layout({ path: `/special-offers/${o.slug}/`, title: `${o.name} | Special Offers`, description: `${o.name} at the Flat Iron Hotel, Asheville. ${o.teaser}`, body, ogImage: o.img, bookOpts: { rate: o.rate },
      schema: [breadcrumbs([['Home', '/'], ['Special Offers', '/special-offers/'], [o.name, `/special-offers/${o.slug}/`]]), { '@type': 'Offer', name: o.name, description: o.text, url: `${U}/special-offers/${o.slug}/`, offeredBy: { '@id': hotelId }, itemOffered: { '@type': 'HotelRoom', name: 'Room at The Flat Iron Hotel' } }] }));
  });
}

/* ---------------- ASHEVILLE GUIDE ---------------- */
function asheville() {
  const body = `
${hero({ img: 'gal-asheville-5', title: 'Guide to Asheville', lede: esc(guide.intro.lede), size: 'mid' })}
${photoRow(['strip-jackson', 'gal-asheville-11', 'strip-grove', 'offer-hiker', 'strip-orangepeel', 'gal-asheville-16'], 'Asheville scenes', 'prow--tight')}
<section class="wrap guide" aria-label="Places">${cityMap({ full: true })}</section>
${ctaBand({ title: 'Ask the front desk', text: 'Our team lives here and loves it. Stop by on your way out, or call ahead for dinner ideas, directions, and what’s on this week.', href: tel(site.phone), label: `Call ${site.phone}`, img: 'gal-asheville-12' })}`;
  page('/asheville/', layout({ path: '/asheville/', title: 'Things to Do Near the Flat Iron Hotel in Downtown Asheville', description: '65 favorite restaurants, bars, galleries, museums, and music venues near the Flat Iron Hotel in downtown Asheville, with walking times and a map.', body, headerTone: 'over', preload: preloadHero('gal-asheville-5'),
    schema: [breadcrumbs([['Home', '/'], ['Asheville Guide', '/asheville/']]), { '@type': 'ItemList', name: 'Places near the Flat Iron Hotel', itemListElement: guide.places.map((d, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Place', name: d.name, description: d.blurb, ...(d.address ? { address: d.address } : {}), ...(d.lat ? { geo: { '@type': 'GeoCoordinates', latitude: d.lat, longitude: d.lng } } : {}), ...(d.url ? { url: d.url } : {}) } })) }] }));
}

/* ---------------- HISTORY ---------------- */
function history() {
  const tl = [
    ['1925', 'An idea on a wedge', 'At the height of Asheville’s 1920s boom, developer L. B. Jackson announces an office tower for the sharp corner of Battery Park Avenue and Wall Street. New York–trained architect Albert C. Wirth draws a nine-story, Beaux-Arts wedge in tan brick and limestone, crowned with copper.', 'hist-rendering'],
    ['1926', 'Built in about a year', 'The Flat Iron takes its first tenants in January 1926. Over the decades its halls fill with doctors and dentists, florists and barbers, dance instructors, architects, and private detectives.', 'hist-postcard'],
    ['1927', 'Asheville goes on the air', 'On February 21, WWNC, the city’s first radio station, signs on from studios at the top of the building, with an antenna strung between towers on the roof. That year, a young Jimmie Rodgers, later called the Father of Country Music, gives his first radio performance here.', 'hist-towers'],
    ['1929', 'A star over the city', 'A great illuminated star is fixed to the radio towers to encourage holiday giving, the start of a tradition Asheville remembers fondly.', 'roof-star'],
    ['1979', 'Part of the historic district', 'The Flat Iron is recognized as a contributing building in the Downtown Asheville Historic District.', 'hist-lobby'],
    ['2019–2024', 'A five-year restoration', 'The building is carefully restored as a hotel: original terrazzo, the hand-operated elevator, and antique signage for the businesses that once filled its halls.', 'hist-hallway'],
    ['2024', 'Doors open again', 'In May 2024, the Flat Iron Hotel welcomes its first guests and diners. That December, a handcrafted star shines from the roof once more.', 'hist-opening'],
  ];
  const body = `
${hero({ img: 'hist-skyline', title: 'What a century of love can do', lede: 'For nearly 100 years, the Flat Iron was an office building at the center of Asheville. Here is how a wedge of brick and limestone became one of the South’s most celebrated hotels.', size: 'mid' })}
<section class="wrap timeline" aria-label="Timeline">
  <ol>${tl.map(([y, h, t, img]) => `<li class="tl"><p class="tl__year">${y}</p><div class="tl__body"><h2>${h}</h2><p>${t}</p></div><figure class="tl__img">${pic(img, { sizes: '(min-width: 900px) 30vw, 90vw' })}</figure></li>`).join('')}</ol>
</section>
<section class="quote wrap"><blockquote><p>“${esc(site.quote.text)}”</p><cite>${esc(site.quote.by)}</cite></blockquote></section>
${ctaBand({ title: 'Stay in a piece of history', text: 'Seventy-one former offices, a hand-operated elevator, and a century of stories, one floor at a time.', href: '/rooms-and-suites/', label: 'See rooms & suites', img: 'hist-wwnc' })}`;
  page('/history/', layout({ path: '/history/', title: 'History of the Flat Iron Building, Asheville (1926)', description: 'The story of Asheville’s 1926 Flat Iron Building: architect Albert C. Wirth, WWNC radio, Jimmie Rodgers’ first broadcast, and its 2024 rebirth as a hotel.', body, headerTone: 'over', preload: preloadHero('hist-skyline'),
    schema: [breadcrumbs([['Home', '/'], ['Our Story', '/history/']]), { '@type': 'LandmarksOrHistoricalBuildings', name: 'Flat Iron Building (Asheville, North Carolina)', address: { '@type': 'PostalAddress', streetAddress: '20 Battery Park Ave', addressLocality: 'Asheville', addressRegion: 'NC', postalCode: '28801' }, description: 'A nine-story Beaux-Arts wedge-shaped office building designed by Albert C. Wirth, completed in 1926 and restored as the Flat Iron Hotel in 2024.', sameAs: 'https://en.wikipedia.org/wiki/Flat_Iron_Building_(Asheville,_North_Carolina)' }] }));
}

/* ---------------- GALLERY ---------------- */
function gallery() {
  const groups = { hotel: 'The Hotel', fb: 'Food & Drink', asheville: 'Asheville' };
  const keys = Object.keys(imeta).filter((k) => k.startsWith('gal-'));
  const body = `
<section class="wrap page-head"><h1 class="display">A sight to behold</h1><p class="lede">The hotel, the plates and pours, and the city just outside.</p></section>
<section class="wrap" aria-label="Photos">
  <div class="filter" role="radiogroup" aria-label="Filter photos">
    <label class="chip"><input type="radio" name="gal" value="all" checked><span>All</span></label>
    ${Object.entries(groups).map(([k, v]) => `<label class="chip"><input type="radio" name="gal" value="${k}"><span>${esc(v)}</span></label>`).join('')}
  </div>
  <ul class="masonry" data-lb-group>${keys.map((k) => `<li data-cat="${k.split('-')[1]}">${zoom(k, '(min-width: 1100px) 25vw, (min-width: 700px) 33vw, 50vw')}</li>`).join('')}</ul>
</section>
`;
  page('/gallery/', layout({ path: '/gallery/', title: 'Photo Gallery', description: 'Photos of the Flat Iron Hotel in downtown Asheville: rooms and suites, Luminosa, the rooftop bar and caffé, Red Ribbon Society, and the city around us.', body, schema: [breadcrumbs([['Home', '/'], ['Gallery', '/gallery/']])] }));
}

/* ---------------- FAQ ---------------- */
function faqPage() {
  const linkify = (s) => esc(s)
    .replace(/828-579-2106/g, `<a href="${tel(site.phone)}">828-579-2106</a>`)
    .replace(/([\w.-]+@[\w.-]+\.\w+)/g, '<a href="mailto:$1">$1</a>')
    .replace('our special offers', '<a href="/special-offers/">our special offers</a>')
    .replace('our Asheville guide', '<a href="/asheville/">our Asheville guide</a>')
    .replace('our event inquiry form', '<a href="/events/#inquire">our event inquiry form</a>')
    .replace('Book on OpenTable', `Book on <a href="${venues.luminosa.reserve}">OpenTable</a>`);
  const body = `
<section class="wrap page-head"><h1 class="display">${esc(faq.intro.title)}</h1><p class="lede">${linkify(faq.intro.lede)}</p>
<nav class="chips" aria-label="FAQ topics">${faq.groups.map((g) => `<a class="chip" href="#${g.id}">${esc(g.name)}</a>`).join('')}</nav></section>
<div class="wrap faq">${faq.groups.map((g) => `<section id="${g.id}" aria-labelledby="${g.id}-h"><h2 id="${g.id}-h">${esc(g.name)}</h2>${g.items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${linkify(a)}</p></details>`).join('')}</section>`).join('')}</div>`;
  page('/frequently-asked-questions/', layout({ path: '/frequently-asked-questions/', title: 'FAQs: Parking, Pets, Check-in & More', description: 'Flat Iron Hotel FAQs: check-in 4pm, check-out 11am, $30 valet parking, dog-friendly rooms, Marriott Bonvoy points, accessibility, dining, and events.', body,
    schema: [breadcrumbs([['Home', '/'], ['FAQs', '/frequently-asked-questions/']]), { '@type': 'FAQPage', mainEntity: faq.groups.flatMap((g) => g.items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))) }] }));
}

/* ---------------- PRESS ---------------- */
function pressPage() {
  const body = `
${hero({ img: 'press-halls', title: 'The word on the street', lede: 'When reporters come to rest under this copper-ridged roof, they leave with plenty to say. Press inquiries: <a href="mailto:theflatironhotel@sprouthouseagency.com">theflatironhotel@sprouthouseagency.com</a>', size: 'mid' })}
<section class="wrap pressgrid-wrap"><ul class="pressgrid">${press.items.map((p) => `<li><a href="${attr(p.url)}" rel="noopener">
  <span class="pressgrid__img">${pic(p.img, { sizes: '(min-width: 1100px) 30vw, (min-width: 700px) 45vw, 92vw' })}</span>
  <span class="press__outlet">${esc(p.outlet)}</span><span class="press__title">${esc(p.title)}</span><span class="press__ex">${esc(p.excerpt)}</span><span class="press__go">Read the story ${icons.arrow}</span></a></li>`).join('')}</ul></section>`;
  page('/press/', layout({ path: '/press/', title: 'Press & Awards', description: 'The Flat Iron Hotel in the news: Travel + Leisure, Southern Living, Garden & Gun, CNN, U.S. News, and the MICHELIN Guide on Luminosa.', body, headerTone: 'over', preload: preloadHero('press-halls'), schema: [breadcrumbs([['Home', '/'], ['Press', '/press/']])] }));
}

/* ---------------- LEGAL ---------------- */
function legal(file, p, title, desc, heroImg) {
  const lines = fs.readFileSync(path.join(root, 'content/legal', file), 'utf8').split('\n').filter(Boolean);
  let html = '', inList = false;
  for (const l of lines) {
    if (l.startsWith('H2: ')) { if (inList) { html += '</ul>'; inList = false; } html += `<h2>${esc(l.slice(4))}</h2>`; continue; }
    const m = l.match(/^([A-Z][\w ]{2,40}): (.+)$/);
    const short = l.length < 90 && !/[.:]$/.test(l) && !m;
    if (short) { if (!inList) { html += '<ul class="ticks">'; inList = true; } html += `<li>${esc(l)}</li>`; continue; }
    if (inList) { html += '</ul>'; inList = false; }
    let t = esc(l).replace(/([\w.-]+@[\w.-]+\.\w+)/g, '<a href="mailto:$1">$1</a>');
    html += m ? `<p><strong>${esc(m[1])}:</strong> ${t.slice(esc(m[1]).length + 2)}</p>` : `<p>${t}</p>`;
  }
  if (inList) html += '</ul>';
  const body = `<section class="wrap page-head"><h1 class="display">${title}</h1></section><article class="wrap prose">${html}</article>`;
  page(p, layout({ path: p, title, description: desc, body, schema: [breadcrumbs([['Home', '/'], [title, p]])] }));
}

function notFound() {
  const body = `<section class="nf">
  <div class="nf__media">${pic('404-elevator', { sizes: '100vw', eager: true })}</div>
  <div class="wrap nf__body"><p class="nf__code" aria-hidden="true">404</p><h1 class="display">Wrong floor</h1><p class="lede">The page you’re after isn’t on this floor. Let the attendant take you somewhere better.</p>
  <ul class="nf__links"><li><a href="/rooms-and-suites/">Rooms &amp; Suites</a></li><li><a href="/dining/">Luminosa</a></li><li><a href="/rooftop/">The Rooftop</a></li><li><a href="/red-ribbon-society/">Red Ribbon Society</a></li><li><a href="/">The lobby</a></li></ul></div>
</section>`;
  page('/404.html', layout({ path: '/404.html', title: 'Page not found', description: 'This page could not be found.', body, noindex: true, theme: 'dark', headerTone: 'over' }), { file: '404.html', noSitemap: true });
}

/* ---------------- extras: sitemap, robots, llms, redirects ---------------- */
function extras() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = pages.filter((x) => !x.noSitemap).map((x) => `<url><loc>${U}${x.p}</loc><lastmod>${today}</lastmod></url>`).join('');
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${U}/sitemap.xml\n`);
  const v = venues;
  write('llms.txt', `# ${site.name}

> ${site.description} Address: 20 Battery Park Ave, Asheville, NC 28801. Phone: ${site.phone}. Operated by ${site.parent.name}; a Design Hotels member participating in Marriott Bonvoy.

## Key facts
- Opened as a hotel: May 2024, after a five-year restoration of the 1926 Flat Iron Building (architect Albert C. Wirth; developer L. B. Jackson).
- Rooms: 71, in eight types (Apex King Suite, King, Double Queen, Premier King Suite, Double Queen Suite, Queen, Bunk Suite, Nook). Accessible Queen and Double Queen rooms available.
- Check-in 4pm; check-out 11am; minimum check-in age 21. Valet parking $30/day. Dogs welcome (up to two, 50 lb each, $150 per stay). Non-smoking.
- Dining: Luminosa (MICHELIN Green Star + Bib Gourmand; Italian and modern Appalachian; Executive Chef Graham House, Chef de Cuisine Jacob Maust; dinner nightly, Sunday brunch). The Flat Iron Rooftop (bar). The Rooftop Caffé (breakfast on the roof). Red Ribbon Society (basement speakeasy).
- Recognition: ${site.awards.map((a) => `${a.title} (${a.by})`).join('; ')}.
- Events: 10 to 100 guests across seven spaces, from the rooftop (90 reception) to the Broadcast Room (16 seated).

## Pages
- [Rooms & Suites](${U}/rooms-and-suites/): all eight room types with beds, occupancy, photos, and booking links
${roomsData.rooms.map((r) => `- [${r.name}](${U}/rooms-and-suites/${r.slug}/): ${r.summary}`).join('\n')}
- [Luminosa](${U}/dining/): restaurant overview and reservations
- [The Flat Iron Rooftop](${U}/rooftop/): hours, full menu, and the WWNC radio history
- [The Rooftop Caffé](${U}/rooftop-caffe/): breakfast hours and menu
- [Red Ribbon Society](${U}/red-ribbon-society/): speakeasy hours and menu
- [Gather & Celebrate](${U}/events/): event spaces with capacities and an inquiry form
- [Special Offers](${U}/special-offers/): current packages
- [Asheville Guide](${U}/asheville/): 65 nearby places with walking times
- [Our Story](${U}/history/): building history timeline
- [FAQs](${U}/frequently-asked-questions/): policies, parking, pets, Bonvoy
- [Press](${U}/press/): coverage and awards
`);
  write('_redirects', `# Legacy WordPress URLs -> new paths (301)
/room/apex-suite/            /rooms-and-suites/apex/                301
/room/king/                  /rooms-and-suites/king/                301
/room/premier-king-suite/    /rooms-and-suites/premier/             301
/room/double-queen-suite/    /rooms-and-suites/double-queen-suite/  301
/room/double-queen-suite-2/  /rooms-and-suites/double-queen/        301
/room/double-bunk/           /rooms-and-suites/bunk/                301
/room/queen/                 /rooms-and-suites/queen/               301
/room/nook/                  /rooms-and-suites/nook/                301
/room/*                      /rooms-and-suites/                     301
/offer/:slug/                /special-offers/:slug/                 301
/offer/fall-for-asheville/   /special-offers/                       302
/north-carolina-hotel-deals/ /special-offers/                       301
/1926-2/                     /history/                              301
/1926/                       /history/                              301
/the-hotel/                  /history/                              301
/destination/*               /asheville/                            301
/destination-category/*      /asheville/                            301
/press/*                     /press/                                301
/event-form-success          /events/?sent=1                        302
/wp-admin/*                  /                                      301
/feed/*                      /                                      301
`);

}

/* ---------------- write ---------------- */
function write(rel, content) {
  const f = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
}
function copyDir(src, dst, filter = () => true) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, filter); else if (filter(e.name)) fs.copyFileSync(s, d);
  }
}
const minCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const minJs = (s) => s.replace(/^\s*\/\/.*$/gm, '').replace(/\n\s+/g, '\n').trim();
const hash = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 8);

// Clean dist but keep processed images (dist/assets/img is the image pipeline's output)
fs.mkdirSync(DIST, { recursive: true });
for (const e of fs.readdirSync(DIST)) if (e !== 'assets') fs.rmSync(path.join(DIST, e), { recursive: true, force: true });
for (const e of fs.existsSync(path.join(DIST, 'assets')) ? fs.readdirSync(path.join(DIST, 'assets')) : []) if (e !== 'img') fs.rmSync(path.join(DIST, 'assets', e), { recursive: true, force: true });
const css = minCss(fs.readFileSync(path.join(root, 'src/site.css'), 'utf8'));
const js = minJs(fs.readFileSync(path.join(root, 'src/site.js'), 'utf8'));
ASSETS.css = `/assets/site.${hash(css)}.css`;
ASSETS.cssInline = css;
ASSETS.js = `/assets/site.${hash(js)}.js`;

home(); rooms(); luminosa(); rooftop(); caffe(); rrs(); events(); offersPages(); asheville(); history(); gallery(); faqPage(); pressPage();
legal('privacy.txt', '/privacy-policy/', 'Privacy Policy', 'How the Flat Iron Hotel collects, uses, and protects your personal information.');
legal('accessibility.txt', '/accessibility-statement/', 'Accessibility', 'Accessible rooms, public spaces, and website accessibility at the Flat Iron Hotel in Asheville.');
notFound();

for (const pg of pages) write(pg.file || (pg.p.replace(/^\//, '') + 'index.html'), pg.html);
write(ASSETS.css.slice(1), css);
write(ASSETS.js.slice(1), js);
copyDir(path.join(root, 'assets/fonts'), path.join(DIST, 'assets/fonts'));
copyDir(path.join(root, 'assets/svg'), path.join(DIST, 'assets/svg'));
fs.copyFileSync(path.join(root, 'assets/svg/favicon.png'), path.join(DIST, 'favicon.png'));
extras();
write('_headers', `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  X-Frame-Options: SAMEORIGIN\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n`);
const tsBlock = fs.readFileSync(path.join(root, 'content/tripleseat-embed.html'), 'utf8').replace(/window\.parent\.location\.href\s*=\s*'[^']*'/, "window.parent.location.href = '/events/?sent=1'");
write('tripleseat-form.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Event inquiry</title>
<link rel="stylesheet" href="https://use.typekit.net/${site.typekit}.css">
<style>@font-face{font-family:"Storica";src:url(/assets/fonts/storica-semibold.woff2) format("woff2")}@font-face{font-family:"Cheltenham";src:url(/assets/fonts/cheltenham.woff2) format("woff2")}html,body{margin:0;background:transparent}#tripleseat_embed_form{margin:0 auto!important}</style></head><body>${tsBlock}
<script>new ResizeObserver(()=>parent.postMessage({tsHeight:document.documentElement.scrollHeight},location.origin)).observe(document.body)</script></body></html>`);
console.log(`Built ${pages.length} pages -> dist/  (css ${(css.length / 1024).toFixed(1)}KB, js ${(js.length / 1024).toFixed(1)}KB)`);
