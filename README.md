# The Flat Iron Hotel — website (2027 rebuild)

A from-scratch static rebuild of ashevilleflatiron.com. No WordPress, no page builder, no runtime framework: 28 pre-rendered HTML pages, one 35 KB stylesheet (inlined), 7 KB of JavaScript, self-hosted brand fonts, and AVIF/WebP images at five sizes.

```
content/      All words and data. Edit these, then rebuild.
  site.json         name, phone, address, nav, awards, IDs (GTM, Klaviyo, Typekit), booking URL
  rooms.json        8 room types: copy, beds, guests, SynXis room codes, perks
  venues.json       Luminosa, Rooftop, Caffé, Red Ribbon Society: copy, hours, phones
  menus.json        Rooftop, Caffé, and RRS menus (name, description, price)
  spaces.json       event occasions + 7 spaces with capacities, Tripleseat IDs
  offers.json       packages (set "active": false to hide one; "rate" = SynXis rate code)
  faq.json          37 Q&As in 8 groups (also published as FAQPage schema)
  destinations.json 65 Asheville places with walk/drive minutes and coordinates
  press.json        press items
  images.json       every photo used: key -> source file + alt text
  legal/            privacy + accessibility text
src/          site.css, site.js
tools/        build.mjs (pages), lib.mjs (layout, helpers, schema), images.mjs (image pipeline),
              serve.mjs (local preview with Netlify-like compression), shoot.py (screenshots)
assets/       fonts (subset WOFF2), svg (logos, Michelin marks)
dist/         The finished site. Deploy this folder as-is.
```

## Edit, build, preview
```
node tools/build.mjs          # rebuilds dist/ in about a second (no npm install needed)
node tools/serve.mjs          # preview at http://localhost:8081
```
Changing photos: add the file to the Website New folder, add a key to `content/images.json`, then
`npm i sharp@0.33 && node tools/images.mjs "<path to Website New>"` (only new or changed images are processed).

## Deploy (Netlify)
This repo is linked to the Netlify project `flatiron-by-claude`: every push to `main` publishes `dist/` as committed
(no build step on Netlify, because the photo pipeline needs the originals in "Website New"). Build locally with
`node tools/images.mjs && node tools/build.mjs`, then commit `dist/`. The repo is public because Netlify's free plan
only builds private repos for the account owner; nothing in it is secret (the Mapbox key is a public browser key). Redirects from every old WordPress URL are in `dist/_redirects`, and cache
and security headers in `dist/_headers`.

## What changed vs. the WordPress site
- Booking bar on every key page that deep-links SynXis with dates, guests, room code, or rate code.
- Room detail pages (/rooms-and-suites/apex/ etc.) with HotelRoom schema; offer detail pages.
- Real menus as HTML (indexable, Menu schema) with live "Open now" status from venue hours.
- Structured data on every page: Hotel, Restaurant/BarOrPub/Cafe with hours, FAQPage, BreadcrumbList,
  ItemList, Offer, EventVenue, historic landmark; sitemap.xml, robots.txt, and an expanded llms.txt.
- Third parties load only when needed: Tripleseat form in a lazy iframe, Klaviyo when the footer nears view,
  GTM after first interaction (opt-out banner; honors Global Privacy Control).
- Mobile action dock (Call, Directions, Book), filterable rooms, guide, and gallery, gallery lightbox.

## Open items for the team
- Typekit kit `afm8upj` (sweet-sans-pro) must allow the production domain; elsewhere labels fall back to a system face.
- Confirm occupancy for Double Queen and Bunk Suite (the old site lists "2 guests" for both).
- Fall for Asheville is hidden (`active: false`); flip it back on next autumn.
- The Klaviyo signup form (YhT3kV) renders inside the red "Postcards" band; check its styling in Klaviyo.
