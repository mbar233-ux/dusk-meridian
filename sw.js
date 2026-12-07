// Dusk Meridian service worker (v27), written by tools/bundle/build_pages.py: lets the GitHub Pages site work offline
// after one visit. Every game file is stored once under "<file>?v=<hash>", so a new upload only fetches files that changed.
// Pages and scripts: network first (so updates show up), falling back to the stored copy when offline.
// Pictures and sounds: stored copy first. Online play itself still needs the internet (PeerJS broker + WebRTC).
const FILES = {
"art-extras.js": "a7a951bd8a",
"assets/audio/music/compact-dawn.mp3": "d2eb712d62",
"assets/audio/music/compact-stillness.mp3": "c053c36f37",
"assets/audio/music/delver-dawn.mp3": "3563d7ea30",
"assets/audio/music/delver-stillness.mp3": "be91d4c2f0",
"assets/audio/music/gold-dawn.mp3": "f8ca692ff0",
"assets/audio/music/gold-stillness.mp3": "997b62a63c",
"assets/audio/music/hymn.mp3": "b11575df23",
"assets/audio/music/nomad-dawn.mp3": "9490e176bf",
"assets/audio/music/nomad-stillness.mp3": "c90e144512",
"assets/audio/music/synod-dawn.mp3": "f5a3ec8b53",
"assets/audio/music/synod-stillness.mp3": "9103b6a780",
"assets/audio/sfx/alert.mp3": "029046cee8",
"assets/audio/sfx/attack.mp3": "1b52429173",
"assets/audio/sfx/build.mp3": "867104fb79",
"assets/audio/sfx/chime.mp3": "6e18efdf13",
"assets/audio/sfx/click.mp3": "9f281e4f83",
"assets/audio/sfx/defeat.mp3": "ea0992e156",
"assets/audio/sfx/error.mp3": "5c13e9f126",
"assets/audio/sfx/move.mp3": "407c25451d",
"assets/audio/sfx/select.mp3": "397e054e84",
"assets/audio/sfx/shard.mp3": "90b8ea035e",
"assets/audio/sfx/train.mp3": "51e91be6ae",
"assets/audio/sfx/turn.mp3": "390b2b01e9",
"assets/audio/sfx/victory.mp3": "a6d52d3999",
"assets/audio/sfx/yourturn.mp3": "2adcfb022e",
"assets/buildings/bastion.webp": "8f4c127292",
"assets/buildings/delve.webp": "0173cd0f60",
"assets/buildings/drillyard.webp": "ecc106742e",
"assets/buildings/forge.webp": "6d358d9fbc",
"assets/buildings/granary.webp": "a09b560b08",
"assets/buildings/hall.webp": "9f5f3f712e",
"assets/buildings/herbs.webp": "20d754baf1",
"assets/buildings/kiln.webp": "57a0911a94",
"assets/buildings/lanternhouse.webp": "2a3f039bd7",
"assets/buildings/loom.webp": "7c2cfe876e",
"assets/buildings/market.webp": "2dc61b53dc",
"assets/buildings/observatory.webp": "31f081a4c6",
"assets/buildings/pier.webp": "5f1d3cd4fd",
"assets/buildings/pump.webp": "2347548c23",
"assets/buildings/serai.webp": "1c7c9ffad0",
"assets/buildings/spire.webp": "44ee121527",
"assets/buildings/stockade.webp": "c64975a7d6",
"assets/buildings/terraces.webp": "781b6e86cc",
"assets/buildings/workshop.webp": "8435ba60ca",
"assets/events/aurora.webp": "e69a38d2ee",
"assets/events/bloom.webp": "9bbffccdb4",
"assets/events/cantors.webp": "159473b046",
"assets/events/cavein.webp": "daa603b701",
"assets/events/comet.webp": "126304d9e3",
"assets/events/discovery.webp": "dc578b3415",
"assets/events/drought.webp": "e9074a4183",
"assets/events/embassy.webp": "383da52017",
"assets/events/festival.webp": "916ece8c8c",
"assets/events/fire.webp": "0934336169",
"assets/events/flare.webp": "18a519a8e5",
"assets/events/glowcave.webp": "53b1b84282",
"assets/events/harvest.webp": "10c6762ccb",
"assets/events/hymn.webp": "64d71af9da",
"assets/events/insight.webp": "23dd4a3764",
"assets/events/longfrost.webp": "b94f5e061e",
"assets/events/melt.webp": "4eda0214fc",
"assets/events/moths.webp": "5a3c706f42",
"assets/events/omen.webp": "89d78f3acc",
"assets/events/pilgrims.webp": "9500092ddc",
"assets/events/plague.webp": "828468e325",
"assets/events/raiders.webp": "7e78f98799",
"assets/events/rebellion.webp": "0b0190b545",
"assets/events/refugees.webp": "528f793716",
"assets/events/secret.webp": "ae6c1da60d",
"assets/events/silence.webp": "68a0b53da1",
"assets/events/smiths.webp": "b85297a5bc",
"assets/events/starfall.webp": "8de3d07f6d",
"assets/events/storm.webp": "4ed3eec855",
"assets/events/tribute.webp": "da143c73d1",
"assets/events/vein.webp": "ed01d69973",
"assets/leaders/compact-1.webp": "fb1345b631",
"assets/leaders/compact-2.webp": "13161329fa",
"assets/leaders/compact-3.webp": "c492c0e379",
"assets/leaders/delver-1.webp": "285651a05b",
"assets/leaders/delver-2.webp": "f7bfbeef49",
"assets/leaders/delver-3.webp": "48f8c7dcd5",
"assets/leaders/gold-1.webp": "191cf1d0ed",
"assets/leaders/gold-2.webp": "1604339f46",
"assets/leaders/gold-3.webp": "e9474616af",
"assets/leaders/nomad-1.webp": "fc49da6a28",
"assets/leaders/nomad-2.webp": "6e3bc1779e",
"assets/leaders/nomad-3.webp": "2b4c3121a5",
"assets/leaders/synod-1.webp": "bf34f87dec",
"assets/leaders/synod-2.webp": "5b6a8d755f",
"assets/leaders/synod-3.webp": "08bee455a6",
"assets/scenes/defeat.webp": "eba7ac4937",
"assets/scenes/title.webp": "5b45d8ad56",
"assets/scenes/victory.webp": "2c61ebcb88",
"assets/terrain/ash.webp": "55f8d0a281",
"assets/terrain/crater.webp": "aeb51afe68",
"assets/terrain/fen.webp": "86d7740de0",
"assets/terrain/glass.webp": "a7bbf0b194",
"assets/terrain/grove.webp": "3e4063e2d1",
"assets/terrain/meadow.webp": "d6792c6f3e",
"assets/terrain/peaks.webp": "0a561e7c11",
"assets/terrain/ridge.webp": "82595ae927",
"assets/terrain/sea.webp": "ae42c596f3",
"audio.js": "5b5f3a729e",
"dm-chronicle.js": "5945182aaa",
"dm-gold.js": "a57396d5c8",
"dm-late.js": "ad84f3a43d",
"dm-maps.js": "19ef68a492",
"dm-rules.js": "eac9841a8b",
"dm-starfall.js": "19e4b44429",
"icons/icon-180.png": "d71acd94ea",
"icons/icon-192.png": "8edbbfbfb8",
"icons/icon-32.png": "fbb1ab5a49",
"icons/icon-512.png": "173cdfd3d2",
"index.html": "8bf4758bdb",
"manifest.webmanifest": "57073956f7",
"solo.html": "8b56640ff7"
};
const CACHE = 'dm-files', FONTS = 'dm-fonts';
const BASE = new URL('./', self.location).href;
const keyOf = rel => BASE + rel + '?v=' + FILES[rel];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  const have = new Set((await c.keys()).map(r => r.url));
  const need = Object.keys(FILES).filter(f => !have.has(keyOf(f)));
  for (let i = 0; i < need.length; i += 6)
    await Promise.all(need.slice(i, i + 6).map(async f => {
      const r = await fetch(keyOf(f), { cache: 'reload' });
      if (!r.ok) throw new Error('could not fetch ' + f);
      await c.put(keyOf(f), r);
    }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keep = new Set(Object.keys(FILES).map(keyOf));
  const c = await caches.open(CACHE);
  for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
  for (const k of await caches.keys()) if (k !== CACHE && k !== FONTS) await caches.delete(k);
  await self.clients.claim();
})()));
function timeout(p, ms) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]); }
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(FONTS); const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })());
    return;
  }
  if (!req.url.startsWith(BASE)) return;
  let rel = decodeURIComponent(url.pathname.slice(new URL(BASE).pathname.length));
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  if (!(rel in FILES)) return;
  const stored = () => caches.match(keyOf(rel)).then(r => r || caches.match(req, { ignoreSearch: true }));
  if (/\.(html|js|webmanifest)$/.test(rel)) {
    e.respondWith(timeout(fetch(req), 5000).then(r => r.ok ? r : stored().then(s => s || r)).catch(() => stored().then(s => s || Response.error())));
  } else {
    e.respondWith(stored().then(s => s || fetch(req)));
  }
});
