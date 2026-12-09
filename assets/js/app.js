/* ==========================================================================
   Enfantillage — shared site logic
   Header, mega menus, search, cart, wishlist, product cards, quick view,
   scroll reveal + parallax. Used by every page.
   ========================================================================== */
(async function () {
  'use strict';

  // wait for the live catalog (normally instant: cached in the browser or by the CDN), no loading screen
  await window.ENF_COMMERCE?.ready;
  const P = window.PRODUCTS || [];
  /* pictures: in-stock toys are stored with the site (sm = card, lg = gallery).
     Sold-out toys (p.r) had their photos in the old WordPress media library, which went offline when this
     site took over enfantillagestore.com. Until that library is back somewhere, they show a placeholder.
     To bring them back: set OLD_PHOTOS to the library's new address, e.g. 'https://shop.enfantillagestore.com/wp-content/uploads/'. */
  /* the current offer: 15% off everything, taken off automatically by the checkout (no code), from midnight on
     8 December 2026 (Beirut time). No end date yet: to end it, set OFFER_UNTIL (and ENF_DISCOUNT_UNTIL in the plugin).
     until: shown as "until …" in the texts when set ('' = no end date). cashback: 0 = no voucher with this offer.
     Change the numbers here and the whole site follows (the checkout plugin has the same numbers).
     Preview before it starts with ?campaign=on, or without it with ?campaign=off. */
  const OFFER_FROM = Date.parse('2026-12-08T00:00:00+02:00'), OFFER_UNTIL = Infinity;
  const CAMPAIGN = { code: 'TILLO20', pct: 15, cashback: 0, until: '', voucherPct: 10, voucherUntil: '25 December',
    active: (Date.now() >= OFFER_FROM || /[?&]campaign=on\b/.test(location.search)) && Date.now() < OFFER_UNTIL && !/[?&]campaign=off\b/.test(location.search) };
  CAMPAIGN.till = CAMPAIGN.until ? ` until ${CAMPAIGN.until}` : '';
  // the 10% vouchers earned in the 30% campaign (ended 30 November) stay usable in the store until 25 December
  CAMPAIGN.voucherActive = Date.now() < Date.parse('2026-12-26T00:00:00+02:00');
  // pools, swim and beach toys: kept out of the home page's winter picks (they stay in the shop)
  const isSummer = p => !!p && (p.c || []).includes('outdoor') &&
    /\b(POOLS?|SWIM\w*|FLOAT\w*|GOGGLES?|AQUASHADES|SNORKEL\w*|INFLATABLE|LOUNGE\w*|BEACH|SAND|WATER|SPRINKLER\w*|SURF\w*|ARMBANDS?|LIFE ?JACKETS?|KICKBOARD|DIVE|DIVING|SUMMER|SPLASH\w*|SUNGLASSES|SPRAY|ARM ?BANDS?|RINGS?|PLAY CENTER|PUMPS?|FILTER\w*|SKIMMER|MASK|SOLAR|H2OGO|HOSE|PATCH\w*|SHARK|FISH)\b/i.test(p.n);
  // everything that mentions the offer checks CAMPAIGN.active. auto: the checkout takes it off by itself (no code;
  // the old TILLO20 code is retired). The prices on the site show it once the WordPress plugin reports it.
  CAMPAIGN.auto = CAMPAIGN.active;
  CAMPAIGN.how = 'on everything, no code needed';
  const OLD_PHOTOS = '';
  const NO_PHOTO = 'assets/img/no-photo.svg';
  const MAP_URL = 'https://www.google.com/maps/search/?api=1&query=Enfantillage%2C%20Mazraat%20Yachouh%2C%20Lebanon';
  P.forEach(p => { p.i = p._live ? p.i : !p.r ? `assets/img/products/sm/${p.id}.webp` : OLD_PHOTOS ? OLD_PHOTOS + p.r : NO_PHOTO; });
  const imgLg = (p, k = 0) => `assets/img/products/lg/${p.id}-${k}.webp`;
  /* every picture of a product; sold-out items need their details loaded first */
  const gallery = (p, d) => p._live ? (d?.img?.length ? d.img : p._images.length ? p._images : [p.i]) : !p.r ? Array.from({ length: p.g || 1 }, (_, k) => imgLg(p, k))
    : OLD_PHOTOS && d && d.img ? d.img.map(u => /^https?:/.test(u) ? u : OLD_PHOTOS + u) : [p.i];
  // any picture that fails to load falls back to the placeholder instead of a broken icon
  addEventListener('error', e => {
    const im = e.target;
    if (im && im.tagName === 'IMG' && !im.dataset.noPhoto && /assets\/img\/products|wp-content/.test(im.src)) { im.dataset.noPhoto = 1; im.src = NO_PHOTO; }
  }, true);
  /* descriptions, refs and sold-out galleries live in 20 small files (id % 20), loaded on demand */
  const detailChunks = {};
  const liveDetails = new Map();
  const loadDetail = id => window.ENF_COMMERCE?.enabled
    ? (liveDetails.get(id) || (() => {
      const request = fetch('/api/commerce?resource=product&id=' + encodeURIComponent(id), { signal: AbortSignal.timeout(15000) })
        .then(r => { if (!r.ok) throw new Error('Details unavailable'); return r.json(); })
        .then(({ product }) => {
          if (product.id !== id) throw new Error('Invalid product');
          const doc = new DOMParser().parseFromString(product.description || product.short_description || '', 'text/html');
          doc.querySelectorAll('script,style,iframe,object').forEach(el => el.remove());
          doc.querySelectorAll('br').forEach(el => el.replaceWith('\n'));
          doc.querySelectorAll('p,div,li,h1,h2,h3,h4').forEach(el => el.append('\n'));
          const img = (product.images || []).map(i => { try { const u = new URL(i.src); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } }).filter(Boolean);
          return { img, d: (doc.body.textContent || '').trim(), sku: String(product.sku || ''), cat: product.categories.map(c => c.name) };
        }).catch(() => { liveDetails.delete(id); return null; });
      liveDetails.set(id, request);
      return request;
    })())
    : (detailChunks[id % 20] || (detailChunks[id % 20] =
    fetch(`assets/data/details/${id % 20}.json`).then(r => r.json()).catch(() => ({})))).then(all => all[id]);
  const productUrl = p => `product.html?id=${p._parentId || p.id}${p._parentId ? '&option=' + p.id : ''}`;
  const byId = new Map([...P.map(p => [p.id, p]), ...(window.ENF_COMMERCE?.cartProducts || new Map())]);

  /* ---------- palette ---------- */
  const COLORS = {
    red:   { c: '#e8222b', soft: '#ffe7e8', dark: '#b3151c' },
    green: { c: '#3db54a', soft: '#e3f6e5', dark: '#2a8a35' },
    blue:  { c: '#00a6e4', soft: '#def4fd', dark: '#0080b0' },
    pink:  { c: '#ec1c8c', soft: '#fde4f1', dark: '#b5126a' },
    teal:  { c: '#12b5c1', soft: '#dcf6f8', dark: '#0b8a93' },
    navy:  { c: '#25318c', soft: '#e6e8f7', dark: '#1a2266' },
  };
  const COLOR_KEYS = Object.keys(COLORS);
  const colorVars = k => { const x = COLORS[k] || COLORS.navy; return `--c:${x.c};--c-soft:${x.soft};--c-dark:${x.dark}`; };
  const hashColor = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COLOR_KEYS[h % COLOR_KEYS.length]; };

  /* ---------- catalog config ---------- */
  const CATEGORIES = [
    { key: 'baby',     name: 'Baby & Toddler',        color: 'pink',  img: 20700 },
    { key: 'outdoor',  name: 'Outdoor & Pool',        color: 'blue',  img: 17148 },
    { key: 'rideon',   name: 'Ride-ons & Bikes',      color: 'red',   img: 52531 },
    { key: 'building', name: 'Building Sets',         color: 'navy',  img: 31572 },
    { key: 'dolls',    name: 'Dolls',                 color: 'pink',  img: 56039 },
    { key: 'stem',     name: 'STEM & Learning',       color: 'green', img: 26621 },
    { key: 'creative', name: 'Arts & Crafts',         color: 'teal',  img: 54119 },
    { key: 'vehicles', name: 'Cars & RC',             color: 'red',   img: 54669 },
    { key: 'games',    name: 'Games & Puzzles',       color: 'blue',  img: 53537 },
    { key: 'plush',    name: 'Plush & Soft Toys',     color: 'green', img: 20577 },
    { key: 'figures',  name: 'Figures & Collectibles',color: 'navy',  img: 31156 },
    { key: 'pretend',  name: 'Pretend Play',          color: 'teal',  img: 55164 },
    { key: 'style',    name: 'Beauty & Accessories',  color: 'pink',  img: 53794 },
  ];

  const AGES = [
    { key: '0-3',   num: '0–3',   unit: 'years', label: 'Babies & Toddlers', color: 'pink' },
    { key: '3-5', num: '3–5', unit: 'years', label: 'Preschoolers', color: 'blue' },
    { key: '3-6',   num: '3–6',   unit: 'years', label: 'Preschoolers',      color: 'blue' },
    { key: '5-8',   num: '5–8',   unit: 'years', label: 'Little Explorers',  color: 'green' },
    { key: '8-11',  num: '8–11',  unit: 'years', label: 'Big Kids',          color: 'red' },
    { key: '11-16', num: '11–16', unit: 'years', label: 'Tweens & Teens',    color: 'teal' },
    { key: '17+',   num: '17+',   unit: 'years', label: 'Grown-up Fun',      color: 'navy' },
  ];

  /* Brand display names, colors and official logos (files in assets/img/brands).
     Every brand in the catalog is listed automatically; entries here only refine how it looks. */
  /* text: true = a text logo we made because no official logo exists online; replace when the store has the real file */
  const BRAND_INFO = {
    'LEGO': { name: 'LEGO', color: 'red', logo: 'lego.svg' },
    'STEP2': { name: 'Step2', color: 'blue', logo: 'step2.svg' },
    'LITTLE TIKES': { name: 'Little Tikes', color: 'red', logo: 'littletikes.svg' },
    'BARBIE': { name: 'Barbie', color: 'pink', logo: 'barbie.svg' },
    'NINTENDO': { name: 'Nintendo', color: 'red', logo: 'nintendo.svg' },
    'INTEX': { name: 'Intex', color: 'blue', logo: 'intex.png' },
    'BESTWAY': { name: 'Bestway', color: 'teal', logo: 'bestway.png' },
    'PLAY-DOH': { name: 'Play-Doh', color: 'blue', logo: 'playdoh.png' },
    'HUFFY': { name: 'Huffy', color: 'navy', logo: 'huffy.png' },
    'TINY LOVE': { name: 'Tiny Love', color: 'green', logo: 'tinylove.png' },
    'TOMMEE TIPPEE': { name: 'Tommee Tippee', color: 'teal', logo: 'tommeetippee.svg' },
    'SILVERLIT': { name: 'Silverlit', color: 'red', logo: 'silverlit.png' },
    'KIDYWOLF': { name: 'Kidywolf', color: 'navy', logo: 'kidywolf.png' },
    'DOOMOO': { name: 'Doomoo', color: 'green', logo: 'doomoo.png' },
    'TOBAR': { name: 'Tobar', color: 'pink', logo: 'tobar.png' },
    'ODYSSEY TOYS': { name: 'Odyssey Toys', color: 'navy', logo: 'odyssey.png' },
    'INFANTINO': { name: 'Infantino', color: 'pink', logo: 'infantino.png' },
    'FEBER': { name: 'Feber', color: 'red', logo: 'feber.svg' },
    'TOWNLEY': { name: 'Townley Girl', color: 'pink', logo: 'townley.png' },
    'RAINBOW HIGH': { name: 'Rainbow High', color: 'pink', logo: 'rainbowhigh.png' },
    'LISCIANI GIOCHI': { name: 'Lisciani', color: 'green', logo: 'lisciani.png' },
    'BEBECONFORT': { name: 'Bébéconfort', color: 'teal', logo: 'txt-bebeconfort.png', text: true },
    'WOWWEE': { name: 'WowWee', color: 'blue', logo: 'wowwee.svg' },
    'B TOYS': { name: 'B. Toys', color: 'teal', logo: 'btoys.svg' },
    'NEEDOH': { name: 'NeeDoh', color: 'green', logo: 'needoh.svg' },
    'POKEMON': { name: 'Pokémon', logo: 'pokemon.png' },
    'SENTOSPHÈRE': { name: 'Sentosphère', logo: 'sentosphere.png' },
    'SCIENCE4YOU': { name: 'Science4you', logo: 'science4you.png' },
    'MGA': { name: 'MGA', logo: 'mga.svg' }, "MGA'S MINIVERSE": { name: "MGA's Miniverse", logo: 'miniverse.png' },
    'SBV': { name: 'SBV', logo: 'txt-sbv.png', text: true }, 'HGL': { name: 'HGL', logo: 'hgl.png' }, 'IMC TOYS': { name: 'IMC Toys', logo: 'imctoys.png' },
    'LEAPFROG': { name: 'LeapFrog', logo: 'leapfrog.svg' }, 'FISHER PRICE': { name: 'Fisher-Price' },
    'PAW PATROL': { name: 'PAW Patrol', logo: 'pawpatrol.png' }, 'POP MART': { name: 'POP MART' }, 'MRBEAST': { name: 'MrBeast', logo: 'mrbeast.png' },
    'L.O.L SURPRISE': { name: 'L.O.L. Surprise!', logo: 'lol.png' }, 'NETFLIX K-POP': { name: 'K-Pop Demon Hunters', logo: 'txt-netflix-k-pop.png', text: true },
    "GABBY'S DOLLHOUSE": { name: "Gabby's Dollhouse", logo: 'gabbysdollhouse.png' }, 'JAKKS': { name: 'JAKKS Pacific' },
    'XOX KWEENIE': { name: 'XOX Kweenie', logo: 'xoxkweenie.png' }, 'SKY CASTLE': { name: 'Sky Castle', logo: 'skycastle.png' },
    'BLOKEES': { logo: 'blokees.svg' },
    'PLAYMOBIL': { logo: 'playmobil.svg' },
    'BABYJEM': { logo: 'babyjem.png' },
    'VITAL BABY': { logo: 'vitalbaby.png' },
    'WOW GENERATION': { logo: 'wowgeneration.png' },
    'GALT': { logo: 'galt.png' },
    'GOLIATH': { logo: 'goliath.svg' },
    'ZURU': { logo: 'zuru.svg' },
    'SKILLMATICS': { logo: 'skillmatics.png' },
    'JOIE': { logo: 'joie.png' },
    'CUDDLE BARN': { logo: 'cuddlebarn.png' },
    'MADMIA': { logo: 'madmia.png' },
    'BUKI': { logo: 'buki.png' },
    'CANAL TOYS': { logo: 'canaltoys.png' },
    'MAISTO': { logo: 'maisto.png' },
    'STICKI ROLLS': { logo: 'stickirolls.png' },
    'PHATMOJO': { logo: 'phatmojo.svg' },
    'ALPHANOVA': { logo: 'alphanova.svg' },
    'OUR GENERATION': { logo: 'ourgeneration.svg' },
    'NICE': { logo: 'nice.png' },
    'SQUISHMALLOWS': { logo: 'squishmallows.png' },
    'NATHAN': { logo: 'nathan.png' },
    'TOSSIT': { logo: 'tossit.png' },
    'MAGBLOX': { logo: 'magblox.png' },
    'STARLUX': { logo: 'starlux.png' },
    'DORA': { logo: 'dora.svg' },
    'HELLO KITTY': { logo: 'hellokitty.png' },
    'CLEMENTONI': { logo: 'clementoni.png' },
    'DISNEY STITCH': { logo: 'stitch.svg' },
    'SMOBY': { logo: 'smoby.svg' },
    'BBURAGO': { name: 'Bburago', logo: 'bburago.png' },
    'GEOMAG': { logo: 'geomag.png' },
    'BEYBLADE X': { name: 'Beyblade X', logo: 'beybladex.svg' },
    'BEAVER': { logo: 'beaver.png' },
    'FISHER PRICE': { logo: 'fisherprice.svg' },
    'HOT WHEELS': { logo: 'hotwheels.svg' },
    'SPIN MASTER': { name: 'Spin Master', logo: 'spinmaster.png' },
    'ECOIFFIER': { logo: 'ecoiffier.svg' },
    'BABY EINSTEIN': { logo: 'babyeinstein.png' },
    'GRACO': { logo: 'graco.png' },
    'RAZOR': { logo: 'razor.svg' },
    'FUNKO': { name: 'Funko', logo: 'funko.svg' },
    "RUBIK'S": { name: "Rubik's", logo: 'rubiks.svg' },
    'BRIGHT STARTS': { logo: 'brightstarts.png' },
    'BABYMOOV': { name: 'Babymoov', logo: 'babymoov.png' },
    'SCHMIDT': { logo: 'schmidt.png' },
    'MATCHBOX': { logo: 'matchbox.png' },
    'BRATZ': { logo: 'bratz.png' },
    'POP MART': { logo: 'popmart.svg' },
    'INGENUITY': { logo: 'ingenuity.png' },
    'EVENFLO': { logo: 'evenflo.png' },
    'JAKKS': { logo: 'jakks.png' },
    'NENUCO': { logo: 'nenuco.png' },
    'RAINBOW LOOM': { logo: 'rainbowloom.png' },
    'PILSAN': { logo: 'pilsan.svg' },
    'VTECH': { name: 'VTech', logo: 'vtech.svg' },
    'CREALIGN': { name: "Créa Lign'", logo: 'crealign.png' },
    'MARTINELIA': { logo: 'martinelia.png' },
    'COOKEEZ MAKERY': { logo: 'cookeez.png' },
    'MINECRAFT': { logo: 'minecraft.svg' },
    'BABY BREZZA': { logo: 'babybrezza.png' },
    'PLAKKS': { logo: 'plakks.png' },
    'HEX BOTS': { name: 'HEXBUG', logo: 'hexbug.png' },
    'WANGE': { logo: 'wange.svg' },
    'AMBASSADOR': { logo: 'ambassador.png' },
    'INFUNBEBE': { name: 'Infunbebe', logo: 'infunbebe.png' },
    'XTREM BOTS': { name: 'Xtrem Bots', logo: 'xtrembots.png' },
    'CARRERA': { logo: 'carrera.png' },
    'FEELO': { logo: 'feelo.png' },
    'MATTEL': { logo: 'mattel.svg' },
    'POUR PALZ': { logo: 'pourpalz.png' },
    'MEGABLEU': { name: 'Megableu', logo: 'megableu.png' },
    'MAGIC STUDIO': { logo: 'magicstudio.svg' },
    'MINIONS': { logo: 'minions.svg' },
    'MS RACHEL': { name: 'Ms Rachel', logo: 'msrachel.png' },
    'HYOJO': { logo: 'hyojo.png' },
    'PEPPLE': { name: 'Pebble Gear', logo: 'pebblegear.png' },
    'COOL MAKER': { name: 'Cool Maker', logo: 'coolmaker.png' },
    'ONE PIECE': { logo: 'onepiece.png' },
    'HEADU': { logo: 'headu.svg' },
    'KAB KOO': { name: 'KOO', logo: 'koo.png' },
    'MOMI': { logo: 'momi.png' },
    'ABACUS': { logo: 'abacus.svg' },
    'TOYKRAFTT': { name: 'ToyKraftt', logo: 'toykraftt.png' },
    'EDU FUN': { logo: 'edufun.png' },
    'KLEIN': { logo: 'klein.png' },
    'RAVENSBURGER': { logo: 'ravensburger.svg' },
    'INFINI FUN': { logo: 'infinifun.png' },
    'CAM': { name: 'CAM', logo: 'cam.png' },
    'SWINGBALL': { logo: 'swingball.png' },
    'COMPOUND KINGS': { logo: 'compoundkings.png' },
    'AIRHEADS SINGLES': { name: 'Airheads', logo: 'airheads.png' },
    'FOODIBLES': { logo: 'foodibles.png' },
    'BITZEE': { logo: 'bitzee.png' },
    'PORODO': { logo: 'porodo.png' },
    'DREAMWORKS': { name: 'DreamWorks', logo: 'dreamworks.svg' },
    'MAMA KIDDIES': { name: 'Mamakiddies', logo: 'mamakiddies.png' },
    'GIOCHI PREZIOSI': { logo: 'giochipreziosi.svg' },
    'CRAYOLA': { logo: 'crayola.png' },
    'LEXIBOOK': { logo: 'lexibook.png' },
    'CHICCO': { logo: 'chicco.svg' },
    'NANCY': { logo: 'nancy.png' },
    'HAPPI HOBBI': { logo: 'happihobbi.png' },
    'MAKE IT REAL': { logo: 'makeitreal.png' },
    'ASALVO': { logo: 'asalvo.png' },
    'KIDDIELAND': { logo: 'kiddieland.png' },
    'CRY BABIES': { logo: 'crybabies.png' },
    'RUBBLE & CREW': { logo: 'rubblecrew.png' },
    'YEDOO': { logo: 'yedoo.svg' },
    'HELLOBABY': { name: 'HelloBaby', logo: 'hellobaby.png' },
    'DISNEY': { logo: 'disney.svg' },
    'CRA-Z-ART': { name: 'Cra-Z-Art', logo: 'crazart.png' },
    'WISE BLOCK': { logo: 'wiseblock.png' },
    'B KIDS': { name: 'B Kids', logo: 'bkids.png' },
    'KINETIC SAND': { logo: 'kineticsand.png' },
    'BUCKYBALLS': { logo: 'buckyballs.png' },
    'BAYER DESIGN': { logo: 'bayerdesign.png' },
    'CRYSTALYNX DRAGONS': { name: 'CrystaLynx', logo: 'crystalynx.png' },
    'MOCHTOYS': { logo: 'mochtoys.png' },
    'STRIKESPHERE': { logo: 'strikesphere.png' },
    'COTTON CUTIES': { name: 'Cotton Cuties', logo: 'txt-cotton-cuties.png', text: true },
    'BE BLIP': { name: 'Be Blip', logo: 'txt-be-blip.png', text: true },
    'LABUBU': { name: 'Labubu', logo: 'txt-labubu.png', text: true },
    'FOTORAMA': { name: 'Fotorama', logo: 'txt-fotorama.png', text: true },
    'KIDS HITS': { name: 'Kids Hits', logo: 'txt-kids-hits.png', text: true },
    'MINI GLAM': { name: 'Mini Glam', logo: 'txt-mini-glam.png', text: true },
    'SUPER ANTI-STRESS': { name: 'Super Anti-Stress', logo: 'txt-super-anti-stress.png', text: true },
    'HISTONE': { name: 'Histone', logo: 'txt-histone.png', text: true },
    'DAESUNG': { name: 'Daesung', logo: 'txt-daesung.png', text: true },
    'PRISMIC': { name: 'Prismic', logo: 'txt-prismic.png', text: true },
    'FISCH MICROFIGURES': { name: 'Fisch', logo: 'txt-fisch-microfigures.png', text: true },
    'POPPY PLAYTIME': { name: 'Poppy Playtime', logo: 'txt-poppy-playtime.png', text: true },
    'ASKIDS': { name: 'Askids', logo: 'txt-askids.png', text: true },
    'BIGGIES': { name: 'Biggies', logo: 'txt-biggies.png', text: true },
    'AUBY': { name: 'Auby', logo: 'txt-auby.png', text: true },
    'KID OBY': { name: 'Kid Oby', logo: 'txt-kid-oby.png', text: true },
    'SHAKER MAKER': { name: 'Shaker Maker', logo: 'txt-shaker-maker.png', text: true },
    'JURASSIC WORLD': { name: 'Jurassic World', logo: 'txt-jurassic-world.png', text: true },
    'PICOCICI': { name: 'Picocici', logo: 'txt-picocici.png', text: true },
    'LITTLE LONG LEGS': { name: 'Little Long Legs', logo: 'txt-little-long-legs.png', text: true },
    'SUPERHEATED': { name: 'Superheated', logo: 'txt-superheated.png', text: true },
    'TWINKLE STAR': { name: 'Twinkle Star', logo: 'txt-twinkle-star.png', text: true },
    'MOMENT': { name: 'Moment', logo: 'txt-moment.png', text: true },
    'LEBEI': { name: 'Lebei', logo: 'txt-lebei.png', text: true },
    'BLOX FRUITS': { name: 'Blox Fruits', logo: 'txt-blox-fruits.png', text: true },
    'XIONG CHENG': { name: 'Xiong Cheng', logo: 'txt-xiong-cheng.png', text: true },
    'HAND ROOM': { name: 'Hand Room', logo: 'txt-hand-room.png', text: true },
    'CRAZON': { name: 'Crazon', logo: 'txt-crazon.png', text: true },
    'HANKY PANKY': { name: 'Hanky Panky', logo: 'txt-hanky-panky.png', text: true },
    'BILDO': { name: 'Bildo', logo: 'txt-bildo.png', text: true },
    'LUMICALIN': { name: 'Lumicalin', logo: 'txt-lumicalin.png', text: true },
    'VAPOR STRIKE': { name: 'Vapor Strike', logo: 'txt-vapor-strike.png', text: true },
    'CREA MANIA': { name: 'Crea Mania', logo: 'txt-crea-mania.png', text: true },
    'FUNNY HOME': { name: 'Funny Home', logo: 'txt-funny-home.png', text: true },
    'SUN & SPORT': { name: 'Sun & Sport', logo: 'txt-sun-sport.png', text: true },
    'ZIG ZAG': { name: 'Zig Zag', logo: 'txt-zig-zag.png', text: true },
    'LASER X': { name: 'Laser X', logo: 'txt-laser-x.png', text: true },
    'NSI': { name: 'NSI', logo: 'txt-nsi.png', text: true },
    'ECOKINS': { name: 'Ecokins', logo: 'txt-ecokins.png', text: true },
    'BEBE DOUX': { name: 'Bébé Doux', logo: 'txt-bebe-doux.png', text: true },
    'REBEL FACTORY': { name: 'Rebel Factory', logo: 'txt-rebel-factory.png', text: true },
    'INFLATE & PLAY': { name: 'Inflate & Play', logo: 'txt-inflate-play.png', text: true },
    'PLAIE SAFE': { name: 'PLAi', logo: 'txt-plaie-safe.png', text: true },
    'YIXIONG TOYS': { name: 'Yixiong Toys', logo: 'txt-yixiong-toys.png', text: true },
  };
  const titleCase = k => k.toLowerCase().replace(/(^|[\s\-/&(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const brandCounts = {}, brandTotals = {};
  P.forEach(p => { if (p.b) { brandTotals[p.b] = (brandTotals[p.b] || 0) + 1; if (p.s) brandCounts[p.b] = (brandCounts[p.b] || 0) + 1; } });
  /* all catalog brands, biggest first */
  const BRANDS = Object.keys(brandTotals).map(key => {
    const info = BRAND_INFO[key] || {};
    return { key, name: info.name || titleCase(key), color: info.color || hashColor(key), logo: info.logo, n: brandCounts[key] || 0, t: brandTotals[key] };
  }).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

  const CHARACTERS = [
    { key: 'mario',       name: 'Super Mario',       color: 'red',   img: 30977 },
    { key: 'barbie',      name: 'Barbie',            color: 'pink',  img: 54021 },
    { key: 'sonic',       name: 'Sonic',             color: 'blue',  img: 31150 },
    { key: 'stitch',      name: 'Stitch',            color: 'teal',  img: 54596 },
    { key: 'pokemon',     name: 'Pokémon',           color: 'red',   img: 54592 },
    { key: 'minions',     name: 'Minions',           color: 'blue',  img: 54595 },
    { key: 'princess',    name: 'Disney Princess',   color: 'pink',  img: 53794 },
    { key: 'harrypotter', name: 'Harry Potter',      color: 'navy',  img: 31379 },
    { key: 'rainbowhigh', name: 'Rainbow High',      color: 'pink',  img: 54223 },
    { key: 'marvel',      name: 'Marvel',            color: 'red',   img: 31382 },
    { key: 'lol',         name: 'L.O.L. Surprise!',  color: 'teal',  img: 54287 },
    { key: 'kpop',        name: 'K-Pop Demon Hunters', color: 'navy', img: 52837 },
    { key: 'unicorn',     name: 'Unicorns',          color: 'pink',  img: 54925 },
    { key: 'dino',        name: 'Dinosaurs',         color: 'green', img: 31948 },
  ];

  /* brand logo <img> (official logos live in assets/img/brands) */
  const brandLogo = (b, cls = '') => b.logo ? `<img class="${cls}" src="assets/img/brands/${b.logo}" alt="${b.name}">` : '';
  const brandMatch = (p, key) => p.b === key;
  // a picture for a section tile: the chosen toy if we have its photo, otherwise another matching toy that has one
  const imgOf = (id, fallbackFilter) => {
    const own = byId.get(id);
    if (own && !own.r) return own.i;
    return ((fallbackFilter && P.find(p => !p.r && fallbackFilter(p))) || P.find(p => !p.r) || {}).i;
  };

  /* ---------- icons ---------- */
  const PATHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12.5h12L22 7H6.2"/>',
    heart: '<path d="M12 20.5s-7.6-4.5-9.4-9.4C1.2 7.3 3.8 4 7.3 4c2 0 3.6 1.1 4.7 2.7C13.1 5.1 14.7 4 16.7 4c3.5 0 6.1 3.3 4.7 7.1-1.8 4.9-9.4 9.4-9.4 9.4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M12 8S10.5 3 8 3.5 6.5 8 12 8zm0 0s1.5-5 4-4.5S17.5 8 12 8z"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
    pin: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    returns: '<path d="M4 10h11a5 5 0 0 1 0 10H9"/><path d="m8 6-4 4 4 4"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    blocks: '<rect x="3" y="12" width="8" height="8" rx="1.5"/><rect x="13" y="12" width="8" height="8" rx="1.5"/><rect x="8" y="4" width="8" height="8" rx="1.5"/>',
    baby: '<circle cx="12" cy="9" r="5"/><path d="M9.5 9h.01M14.5 9h.01M10 11.5c1 .8 3 .8 4 0"/><path d="M7 21c0-3 2.2-5 5-5s5 2 5 5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    bike: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-8h5l3 8M10 8 8 5H6M14 8l-4 8"/>',
    facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V8z"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>',
    squiggle: '<path d="M3 14c2-4 4-4 6 0s4 4 6 0 4-4 6 0" stroke-width="3"/>',
  };
  const icon = (name, cls = 'icon', sw = 2.2) =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;

  /* balloon from the logo — used as decoration everywhere */
  const balloon = (color, w = 50, cls = '') =>
    `<svg class="${cls}" viewBox="0 0 50 84" width="${w}" aria-hidden="true"><path d="M25 2C12 2 4 12 4 24c0 14 12 26 21 28 9-2 21-14 21-28C46 12 38 2 25 2z" fill="${color}"/><path d="M21 52l4 6 4-6z" fill="${color}"/><ellipse cx="16" cy="18" rx="4" ry="7" fill="#fff" opacity=".5" transform="rotate(-20 16 18)"/><path d="M25 58c-3 6 3 10 0 16s2 6 0 8" stroke="${color}" stroke-width="1.6" fill="none" opacity=".8"/></svg>`;
  /* Tillo, the Enfantillage mascot */
  /* Tillo as a figure: the image plus a Santa hat that only shows in the Christmas theme.
     Tap any Tillo and he jumps (see mascot.js). */
  /* at Christmas Tillo wears his own festive outfit (hat, scarf and snowflake shirt) */
  const TILLO_SET = window.ENF_THEME === 'christmas' ? '-xmas' : '';
  const tilloSrc = big => `assets/img/mascot/tillo${TILLO_SET}${big ? '' : '-sm'}.webp`;
  const tillo = (cls = '', w = 120, alt = 'Tillo, the Enfantillage mascot') =>
    `<span class="tillo ${cls}" style="width:${w}px" data-tillo><img src="${tilloSrc(w > 180)}" alt="${alt}" width="${w}" height="${Math.round(w * 1.5)}" loading="lazy"></span>`;
  const starSvg = (color, w = 18) =>
    `<svg viewBox="0 0 24 24" width="${w}" aria-hidden="true"><path d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.2 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="${color}"/></svg>`;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' $';
  const brandName = key => (BRAND_INFO[key] || {}).name || titleCase(key);

  /* "new" = in-stock toys added to the store in the last 30 days (IDs grow with the date added);
     when the store didn't say, the 60 most recently added */
  const newAfter = window.ENF_COMMERCE?.newAfterId;
  const NEW_IDS = new Set(newAfter ? P.filter(p => p.s && p.id > newAfter).map(p => p.id)
    : P.filter(p => p.s).sort((a, b) => b.id - a.id).slice(0, 60).map(p => p.id));

  /* ---------- storage (per-viewer conveniences only) ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  let cart = store.get('enf_cart', {});
  cart = cart && typeof cart === 'object' && !Array.isArray(cart)
    ? Object.fromEntries(Object.entries(cart).filter(([id,q]) => /^[1-9]\d{0,9}$/.test(id) && Number.isInteger(q) && q > 0 && q <= 99)) : {};
  let favs = new Set(store.get('enf_favs', []));

  /* ==========================================================================
     Product card
     ========================================================================== */
  /* price block: sale price, "from" for products with options, or ask-in-store when the old site had no price */
  // price after the campaign code (WooCommerce takes it off every toy at checkout, rounded like the store: 0.1 $)
  const codePrice = n => Math.round((n - Math.round(n * CAMPAIGN.pct / 10) / 10) * 100) / 100;
  const codeLine = p => CAMPAIGN.active && !CAMPAIGN.auto && p.p && p.s ? `<small class="price__code">${money(codePrice(p.p))} with ${CAMPAIGN.code}</small>` : '';
  function priceHTML(p, cls = 'price') {
    if (!p.p) return `<div class="${cls} price--ask">Ask in store</div>`;
    return `<div class="${cls}${p.o ? ' price--sale' : ''}">${p.o ? `<s>${money(p.o)}</s>` : ''}${p.v ? '<small>from</small> ' : ''}${money(p.p)}${codeLine(p)}</div>`;
  }

  const offPct = p => !p.o ? 0 : CAMPAIGN.auto && window.ENF_COMMERCE?.autoDiscount ? CAMPAIGN.pct : Math.round((1 - p.p / p.o) * 100);

  function card(p, opts = {}) {
    const pct = offPct(p);
    const badges = [];
    if (!p.s) badges.push('<span class="badge badge--out">Sold out</span>');
    else if (pct >= 5) badges.push(`<span class="badge badge--sale">-${pct}%</span>`);
    if (NEW_IDS.has(p.id)) badges.push('<span class="badge badge--new">NEW</span>');
    else if (opts.hot) badges.push('<span class="badge badge--hot">HOT</span>');
    const brandColor = COLORS[hashColor(p.b)].c;
    const added = cart[p.id] ? ' is-added' : '';
    return `<article class="card${opts.reveal ? ' reveal' : ''}${p.s ? '' : ' is-out'}" ${opts.reveal ? `data-from="${opts.reveal}"` : ''} style="--d:${opts.delay || 0}s" data-id="${p.id}">
      <div class="card__media">
        <div class="card__badges">${badges.join('')}</div>
        <a href="${productUrl(p)}" class="card__link" aria-label="${esc(p.n)}"><img src="${esc(p.i)}" alt="${esc(p.n)}" loading="lazy" width="300" height="300"></a>
        <button class="card__quick" data-quick="${p.id}" type="button">${icon('eye', 'icon', 2.4).replace('class="icon"', 'class="icon" style="width:16px;height:16px"')} Quick look</button>
      </div>
      <button class="card__fav${favs.has(p.id) ? ' is-on' : ''}" data-fav="${p.id}" type="button" aria-label="Add to wishlist">${icon('heart', 'icon', 2.2).replace('class="icon"', 'class="icon" style="width:20px;height:20px"')}</button>
      <div class="card__body">
        ${p.b ? `<div class="card__brand" style="--c:${brandColor}">${esc(brandName(p.b))}</div>` : ''}
        <h3 class="card__name"><a href="${productUrl(p)}">${esc(p.n)}</a></h3>
        <div class="card__foot">
          ${priceHTML(p)}
          ${p.p && p.s && (!p._live || p._canAdd) ? `<button class="add-btn${added}" data-add="${p.id}" type="button" aria-label="Add ${esc(p.n)} to cart">
            ${icon('cart', 'icon i-cart', 2.4)}${icon('check', 'icon i-check', 3)}
          </button>` : p._live && p.v && p.s ? `<a class="ask-btn" href="${productUrl(p)}" aria-label="Choose options for ${esc(p.n)}">${icon('arrow', 'icon', 2.4)}</a>` : `<a class="ask-btn" href="tel:+9613720233" aria-label="${p.s ? 'Call the store about' : 'Sold out. Call the store about'} ${esc(p.n)}">${icon('phone', 'icon', 2.4)}</a>`}
        </div>
      </div>
    </article>`;
  }

  /* ==========================================================================
     Header / nav / footer markup
     ========================================================================== */
  const shopUrl = params => 'shop.html' + (params ? '?' + new URLSearchParams(params).toString() : '');
  const countBy = f => P.filter(f).length;

  function megaCategories() {
    const cols = [
      { title: 'Toys', color: 'red', links: [['Building Sets', { cat: 'building' }], ['Dolls & Dollhouses', { cat: 'dolls' }], ['Cars & RC', { cat: 'vehicles' }], ['Figures & Collectibles', { cat: 'figures' }], ['Plush & Soft Toys', { cat: 'plush' }], ['Pretend Play', { cat: 'pretend' }]] },
      { title: 'Learn & Create', color: 'green', links: [['STEM & Learning', { cat: 'stem' }], ['Arts & Crafts', { cat: 'creative' }], ['Games & Puzzles', { cat: 'games' }], ['Play-Doh', { brand: 'PLAY-DOH' }], ['Nail Art & Beauty', { q: 'nail' }], ['Drawing & Tracing', { q: 'draw' }]] },
      { title: 'Baby', color: 'pink', links: [['All Baby & Toddler', { cat: 'baby' }], ['Rockers & Bouncers', { q: 'rocker' }], ['Car Seats', { q: 'car seat' }], ['Feeding', { brand: 'TOMMEE TIPPEE' }], ['Pillows & Sleep', { brand: 'DOOMOO' }], ['Play Gyms & Mats', { q: 'mat' }]] },
      { title: 'Outdoor', color: 'blue', links: [['All Outdoor & Pool', { cat: 'outdoor' }], ['Pools', { q: 'pool' }], ['Slides & Swings', { q: 'slide' }], ['Playhouses', { q: 'playhouse' }], ['Bicycles', { q: 'bicycle' }], ['Ride-on Cars', { cat: 'rideon' }]] },
    ];
    return `<div class="mega"><div class="wrap mega__inner">
      ${cols.map(c => `<div class="mega__col" style="${colorVars(c.color)}"><h4>${c.title}</h4>${c.links.map(([t, q]) => `<a href="${shopUrl(q)}">${t}</a>`).join('')}</div>`).join('')}
      <a class="mega__promo" href="${shopUrl({ sale: 1 })}">
        <img src="${esc(imgOf(54021))}" alt="">
        <h3>Offer Zone</h3><p>Real savings on ${countBy(p => p.o)} toys right now</p>
      </a>
    </div></div>`;
  }
  function megaAges() {
    return `<div class="mega"><div class="wrap mega__tiles">${AGES.map(a => `<a class="mega__tile" style="${colorVars(a.color)}" href="${shopUrl({ age: a.key })}"><big>${a.num}</big>${a.unit}<small>${a.label}</small></a>`).join('')}</div></div>`;
  }
  function megaBrands() {
    return `<div class="mega"><div class="wrap mega__brands">${[...BRANDS].sort((a, b) => !!b.logo - !!a.logo).slice(0, 23).map(b => `<a href="${shopUrl({ brand: b.key })}" style="${colorVars(b.color)}"${b.logo ? ' class="has-logo"' : ''}>${b.logo ? brandLogo(b) : esc(b.name)}</a>`).join('')}<a href="brands.html" style="${colorVars('navy')}">All ${BRANDS.length} brands →</a></div></div>`;
  }
  function megaChars() {
    return `<div class="mega"><div class="wrap mega__tiles mega__tiles--chars">${CHARACTERS.map(c => `<a class="mega__tile" style="${colorVars(c.color)}" href="${shopUrl({ char: c.key })}"><img src="${esc(imgOf(c.img, p => p.h.includes(c.key)))}" alt="" loading="lazy">${esc(c.name)}</a>`).join('')}</div></div>`;
  }

  function headerHTML(current) {
    const maxOff = Math.max(0, ...P.filter(p => p.o).map(offPct));
    const navIcon = (name, color) => `<span class="nav__emoji" style="${colorVars(color)}">${icon(name, '', 2.4)}</span>`;
    return `
    <div class="ticker" role="region" aria-label="Store announcements"><div class="ticker__track">
      ${[0, 1].map(() => `
        ${CAMPAIGN.active ? `<span class="ticker__item"><span class="ticker__dot" style="--c:var(--sun)"></span><a href="${shopUrl({ promo: 1 })}"><b>${CAMPAIGN.pct}% off everything</b>${CAMPAIGN.till}, no code needed →</a></span>` : ''}
        ${CAMPAIGN.voucherActive ? `<span class="ticker__item"><span class="ticker__dot" style="--c:var(--green)"></span><b>Got a ${CAMPAIGN.voucherPct}% voucher?</b> Use it in our store in Mazraat Yachouh until <b>${CAMPAIGN.voucherUntil}</b></span>` : ''}<span class="ticker__item"><span class="ticker__dot" style="--c:var(--sun)"></span>Delivery anywhere in Lebanon for <b>5 $</b></span>
        <span class="ticker__item"><span class="ticker__dot" style="--c:var(--pink)"></span>Holiday wishlists are open — find the perfect gift with our <b>Gift Finder</b></span>
        <span class="ticker__item"><span class="ticker__dot" style="--c:var(--blue)"></span>Visit our store in <b>Mazraat Yachouh</b></span>
        <span class="ticker__item"><span class="ticker__dot" style="--c:var(--red)"></span>Up to <b>${maxOff}% off</b> in the Offer Zone</span>`).join('')}
    </div></div>
    <header class="header" id="header">
      <div class="wrap header__row">
        <button class="burger" data-open="menu" aria-label="Open menu">${icon('menu')}</button>
        <a class="logo" href="index.html" aria-label="Enfantillage home">
          <span class="logo__stack">
            <img class="logo__word" src="assets/img/logo-word.png" alt="Enfantillage" width="700" height="400">
            <span class="logo__sway">
              <img class="logo__balloons" src="assets/img/logo-balloons.png" alt="" width="700" height="400">
              <svg class="logo__hat" viewBox="0 0 64 56" aria-hidden="true"><path d="M8 44 C14 22 30 6 52 8 C46 16 44 26 46 40 Z" fill="#e8222b"/><path d="M52 8 C56 10 58 14 57 18" stroke="#c5141c" stroke-width="3" fill="none"/><circle cx="57" cy="20" r="6" fill="#fff"/><rect x="2" y="40" width="50" height="12" rx="6" fill="#fff"/></svg>
            </span>
            <i class="logo__spark logo__spark--1"></i><i class="logo__spark logo__spark--2"></i><i class="logo__spark logo__spark--3"></i>
          </span>
        </a>
        <div class="search" id="search">
          <form class="search__box" action="shop.html" role="search">
            <input class="search__input" name="q" type="search" autocomplete="off" placeholder="Search toys, brands, characters…" aria-label="Search">
            <button class="search__btn" type="submit" aria-label="Search">${icon('search', 'icon', 2.6)}</button>
          </form>
          <div class="search__suggest" id="suggest"></div>
        </div>
        <nav class="actions" aria-label="Account">
          <a class="action action--hide-sm" href="info.html#contact">${icon('phone')}<span class="action__label">Help</span></a>
          <a class="action" href="${shopUrl({ fav: 1 })}" id="favAction">${icon('heart')}<span class="action__label">Wishlist</span><span class="action__count" data-fav-count>0</span></a>
          <button class="action" data-open="cart" id="cartAction">${icon('cart')}<span class="action__label">Cart</span><span class="action__count" data-cart-count>0</span></button>
        </nav>
      </div>
      <nav class="nav" aria-label="Main">
        <div class="wrap"><ul class="nav__list">
          <li class="nav__item" style="--c:var(--red)"><a class="nav__link" href="${shopUrl()}">${navIcon('grid', 'red')}Categories ${icon('down', 'caret', 3)}</a>${megaCategories()}</li>
          <li class="nav__item" style="--c:var(--blue)"><a class="nav__link" href="index.html#ages">${navIcon('star', 'blue')}Shop by Age ${icon('down', 'caret', 3)}</a>${megaAges()}</li>
          <li class="nav__item" style="--c:var(--green)"><a class="nav__link" href="index.html#brands">${navIcon('tag', 'green')}Brands ${icon('down', 'caret', 3)}</a>${megaBrands()}</li>
          <li class="nav__item" style="--c:var(--pink)"><a class="nav__link" href="index.html#characters">${navIcon('sparkle', 'pink')}Characters ${icon('down', 'caret', 3)}</a>${megaChars()}</li>
          <li class="nav__item" style="--c:var(--pink)"><a class="nav__link${current === 'baby' ? ' is-current' : ''}" href="${shopUrl({ cat: 'baby' })}">Baby</a></li>
          <li class="nav__item" style="--c:var(--blue)"><a class="nav__link${current === 'outdoor' ? ' is-current' : ''}" href="${shopUrl({ cat: 'outdoor' })}">Outdoor & Pool</a></li>
          <li class="nav__item" style="--c:var(--green)"><a class="nav__link" href="${shopUrl({ new: 1 })}">New Arrivals</a></li>
          <li class="nav__item" style="--c:var(--teal)"><a class="nav__link" href="index.html#gift-finder">Gift Finder</a></li>
          <li class="nav__item nav__item--offer"><a class="nav__link" href="${shopUrl({ sale: 1 })}">Offer Zone <span class="nav__pill">-${maxOff}%</span></a></li>
        </ul></div>
      </nav>
    </header>

    <div class="drawer-backdrop" data-close></div>
    <div class="drawer-clip">
    <aside class="drawer drawer--left" id="menuDrawer" aria-label="Menu">
      <div class="drawer__head"><img src="assets/img/logo.png" alt="Enfantillage" style="height:52px"><button class="drawer__close" data-close aria-label="Close menu">${icon('x')}</button></div>
      <div class="drawer__body">
        ${macc('Categories', 'red', CATEGORIES.map(c => [c.name, shopUrl({ cat: c.key })]))}
        ${macc('Shop by Age', 'blue', AGES.map(a => [`${a.num} years · ${a.label}`, shopUrl({ age: a.key })]))}
        ${macc('Brands', 'green', [...BRANDS.filter(b => b.n >= 5).map(b => [b.name, shopUrl({ brand: b.key })]), [`All ${BRANDS.length} brands →`, 'brands.html']])}
        ${macc('Characters', 'pink', CHARACTERS.map(c => [c.name, shopUrl({ char: c.key })]))}
        <a class="macc__btn" href="${shopUrl({ new: 1 })}"><span><span class="dot" style="--c:var(--green)"></span>New Arrivals</span></a>
        <a class="macc__btn" href="index.html#gift-finder"><span><span class="dot" style="--c:var(--teal)"></span>Gift Finder</span></a>
        <a class="macc__btn" href="${shopUrl({ sale: 1 })}" style="color:var(--red)"><span><span class="dot"></span>Offer Zone</span><span class="nav__pill">-${maxOff}%</span></a>
      </div>
      <div class="drawer__foot" style="display:flex;gap:10px">
        <a class="btn btn--navy btn--sm" href="info.html">${icon('sparkle', 'icon', 2.4)} Help & info</a>
        <a class="btn btn--pink btn--sm" href="tel:+9613720233">${icon('phone', 'icon', 2.4)} Call us</a>
      </div>
    </aside>

    <aside class="drawer drawer--right" id="cartDrawer" aria-label="Shopping cart">
      <div class="drawer__head"><h3 class="drawer__title-tillo"><span class="drawer__title-icon" aria-hidden="true">${icon('gift', 'icon', 2.4)}</span> Your Toy Box</h3><button class="drawer__close" data-close aria-label="Close cart">${icon('x')}</button></div>
      <div class="drawer__body" id="cartBody"></div>
      <div class="drawer__foot" id="cartFoot"></div>
    </aside>
    </div>

    <div class="modal" id="quick" aria-hidden="true">
      <div class="modal__backdrop" data-close-modal></div>
      <div class="modal__card" role="dialog" aria-modal="true" aria-label="Product quick view"></div>
    </div>
    <div class="toast" id="toast" role="status" aria-live="polite"><span class="toast__tillo toast__icon" aria-hidden="true">${icon('gift', 'icon', 2.4)}</span><span class="toast__msg"></span></div>
    `;
  }
  function macc(title, color, links) {
    return `<div class="macc" style="--c:var(--${color})"><button class="macc__btn" type="button"><span><span class="dot"></span>${title}</span>${icon('down', 'icon', 2.6)}</button><div class="macc__panel"><div>${links.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join('')}</div></div></div>`;
  }

  function footerHTML() {
    return `
    <footer class="footer">
      <svg class="wave" viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden="true"><path d="M0 48V24C120 0 240 0 360 16s240 32 360 16S960 0 1080 8s240 32 360 24v16z" fill="currentColor"/></svg>
      <div class="wrap footer__grid">
        <div>
          <a class="footer__logo" href="index.html"><img src="assets/img/logo.png" alt="Enfantillage"></a>
          <p>Lebanon’s happy place for toys, games, baby essentials and outdoor fun — big brands, little prices, endless smiles.</p>
          <div class="socials">
            <a href="https://www.facebook.com/enfantillagestore/" target="_blank" rel="noopener" aria-label="Facebook">${icon('facebook')}</a>
            <a href="https://www.instagram.com/enfantillagestore/" target="_blank" rel="noopener" aria-label="Instagram">${icon('instagram')}</a>
          </div>
        </div>
        <div><h4>Shop</h4><ul>
          <li><a href="${shopUrl({ new: 1 })}">New Arrivals</a></li>
          <li><a href="${shopUrl({ cat: 'baby' })}">Baby & Toddler</a></li>
          <li><a href="${shopUrl({ cat: 'outdoor' })}">Outdoor & Pool</a></li>
          <li><a href="${shopUrl({ cat: 'rideon' })}">Ride-ons & Bikes</a></li>
          <li><a href="${shopUrl({ cat: 'building' })}">Building Sets</a></li>
          <li><a href="${shopUrl({ sale: 1 })}">Offer Zone</a></li>
        </ul></div>
        <div><h4>Help</h4><ul>
          <li><a href="info.html#about">About us</a></li>
          <li><a href="info.html#contact">Contact us</a></li>
          <li><a href="info.html#delivery">Delivery</a></li>
          <li><a href="info.html#returns">Exchanges</a></li>
          <li><a href="info.html#faq">FAQ</a></li>
          <li><a href="info.html#terms">Terms & privacy</a></li>
        </ul></div>
        <div><h4>Visit us</h4><ul class="footer__contact">
          <li>${icon('pin')}<span><a href="${MAP_URL}" target="_blank" rel="noopener">Mazraat Yachouh, Lebanon</a></span></li>
          <li>${icon('phone')}<span><a href="tel:+9614921863">+961 4 921 863</a><br><a href="tel:+9613720233">+961 3 720 233</a></span></li>
          <li>${icon('mail')}<span><a href="mailto:info@enfantillagestore.com">info@enfantillagestore.com</a></span></li>
        </ul></div>
      </div>
      <div class="wrap footer__bottom">
        <span>© 2026 Enfantillage WY SARL. All rights reserved. Made by Envision.</span>
        <span class="pay"><span>Cash on delivery</span><span class="pay__whish"><img class="pay-logo" src="assets/img/pay/whish-money.svg" alt="Whish Money" width="80" height="18"></span></span>
      </div>
    </footer>
    <button class="to-top to-top--plain" id="toTop" aria-label="Back to top"><span class="to-top__up" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg></span></button>
    <nav class="mbar" aria-label="Quick links">
      <a href="index.html" class="${location.pathname.endsWith('shop.html') ? '' : 'is-current'}">${icon('home')}Home</a>
      <button type="button" data-open="menu">${icon('grid')}Shop</button>
      <a href="index.html#gift-finder">${icon('gift')}Gifts</a>
      <a href="${shopUrl({ fav: 1 })}">${icon('heart')}Wishlist<span class="action__count" data-fav-count>0</span></a>
      <button type="button" data-open="cart" id="mCartAction">${icon('cart')}Cart<span class="action__count" data-cart-count>0</span></button>
    </nav>`;
  }

  /* ==========================================================================
     Cart + wishlist
     ========================================================================== */
  const cartCount = () => Object.values(cart).reduce((a, b) => a + b, 0);
  const cartTotal = () => Object.entries(cart).reduce((s, [id, q]) => s + (byId.get(+id)?.p || 0) * q, 0);
  // 5 $ anywhere in Lebanon; 15 $ (once) when a large toy is in the box, as the checkout charges it
  const DELIVERY_FEE = 5;
  const largeFee = () => window.ENF_COMMERCE?.largeDeliveryFee || 0;
  const isLarge = p => !!(p && p.big && largeFee());
  const deliveryFor = ids => ids.some(id => isLarge(byId.get(+id))) ? largeFee() : DELIVERY_FEE;

  function syncCounts() {
    const n = cartCount();
    document.querySelectorAll('[data-cart-count]').forEach(el => { el.textContent = n; el.classList.toggle('has-items', n > 0); });
    document.querySelectorAll('[data-fav-count]').forEach(el => { el.textContent = favs.size; el.classList.toggle('has-items', favs.size > 0); });
  }

  function renderCart() {
    const body = document.getElementById('cartBody');
    const foot = document.getElementById('cartFoot');
    if (!body) return;
    const lines = Object.entries(cart);
    const needsReview = lines.some(([id,q]) => {const p=byId.get(+id);return !p || !p.s || q > (p._maxQty || 99) || (p._live && !p._canAdd);});
    const total = cartTotal();
    if (!lines.length) {
      body.innerHTML = `<div class="cart-empty"><div class="empty-art" aria-hidden="true">${balloon('#e8222b', 54)}${balloon('#ffc83d', 44)}${balloon('#00a6e4', 50)}</div><h3 style="color:var(--navy);font-size:24px;margin:10px 0 4px">Your toy box is empty!</h3><p>Let’s fill it with something fun.</p><br><a class="btn btn--red" href="shop.html">Start shopping</a></div>`;
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = `
      <div class="ship-meter">${CAMPAIGN.auto ? `<b>${CAMPAIGN.pct}% off everything</b> ${window.ENF_COMMERCE?.autoDiscount ? 'is already included in these prices' : 'is taken off at checkout'}${CAMPAIGN.till}. ` : ''}Final prices and availability are checked at checkout.</div>
      ${needsReview ? '<p role="alert">Some items or quantities need checking. Reduce quantities or remove unavailable items before checkout.</p>' : ''}
      ${lines.map(([id, q]) => { const p = byId.get(+id) || {id:Number(id),n:'Unavailable toy',i:NO_PHOTO,b:'',s:false,p:0}; return `
        <div class="cart-line">
          <img src="${esc(p.i)}" alt="">
          <div><h5>${esc(p.n)}</h5><small>${esc(brandName(p.b))}</small><br>
            ${p.s ? `<span class="qty"><button type="button" data-qty="${p.id}" data-d="-1" aria-label="Decrease">−</button><span>${q}</span><button type="button" data-qty="${p.id}" data-d="1" aria-label="Increase">+</button></span>` : `<button type="button" data-qty="${p.id}" data-d="${-q}">Remove unavailable item</button>`}
          </div>
          <div class="cart-line__price">${p.s ? money(p.p * q) : 'Unavailable'}</div>
        </div>`; }).join('')}`;
    foot.innerHTML = `<div class="cart-total"><span>Subtotal</span><span>${money(total)}</span></div>
      <p style="font-size:13px;color:var(--ink-soft);margin-bottom:12px">${lines.some(([id]) => isLarge(byId.get(+id))) ? `Delivery: <b>${money(largeFee())}</b> anywhere in Lebanon, as your box has a large toy.` : 'Delivery: 5 $ anywhere in Lebanon.'}</p>
      <a class="btn btn--green" style="width:100%" href="checkout.html">Checkout ${icon('arrow', 'icon', 2.6)}</a>
      <p class="cart-pay">Pay by <b>cash on delivery</b> or <img src="assets/img/pay/whish-money.svg" alt="Whish Money" width="62" height="14"></p>`;
  }

  function addToCart(id, fromEl, qty = 1) {
    const prod = byId.get(id);
    if (!prod || !prod.p || !prod.s || !Number.isInteger(qty) || qty < 1 || window.ENF_COMMERCE?.failed) return false;
    if (prod._live && !prod._canAdd) { toast('Please choose an available option on the product page.'); return false; }
    if ((cart[id] || 0) + qty > (prod._maxQty || 99)) { toast('This quantity is not available. Please reduce the quantity.'); return false; }
    cart[id] = (cart[id] || 0) + qty;
    store.set('enf_cart', cart);
    renderCart();
    flyToCart(id, fromEl);
    document.querySelectorAll(`[data-add="${id}"]`).forEach(b => b.classList.add('is-added'));
    const p = byId.get(id);
    toast(`${qty > 1 ? qty + ' × ' : ''}<b>${esc(p.n.length > 38 ? p.n.slice(0, 36) + '…' : p.n)}</b> added to your toy box`);
    return true;
  }
  function setQty(id, d) {
    if (d > 0 && (!byId.get(id)?.s || (cart[id] || 0) + d > (byId.get(id)?._maxQty || 99))) { toast('This quantity is not available.'); return; }
    cart[id] = (cart[id] || 0) + d;
    if (cart[id] <= 0) { delete cart[id]; document.querySelectorAll(`[data-add="${id}"]`).forEach(b => b.classList.remove('is-added')); }
    store.set('enf_cart', cart);
    renderCart(); syncCounts();
  }
  function toggleFav(id, btn) {
    if (favs.has(id)) favs.delete(id); else favs.add(id);
    store.set('enf_favs', [...favs]);
    document.querySelectorAll(`[data-fav="${id}"]`).forEach(b => {
      b.classList.toggle('is-on', favs.has(id));
      if (favs.has(id)) { b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
    });
    syncCounts();
    if (favs.has(id) && btn) burst(btn, ['#ec1c8c', '#e8222b', '#ffc83d'], 10);
    document.dispatchEvent(new CustomEvent('favs:change'));
  }

  function visibleCartTarget() {
    const m = document.getElementById('mCartAction');
    if (m && m.offsetParent !== null) return m;
    return document.getElementById('cartAction');
  }
  function flyToCart(id, fromEl) {
    const target = visibleCartTarget();
    const finish = () => { syncCounts(); if (target) { target.classList.remove('bump'); void target.offsetWidth; target.classList.add('bump'); } };
    const src = fromEl && (fromEl.closest('.card')?.querySelector('.card__media img') || fromEl.closest('.modal__card')?.querySelector('#qvMain') || (fromEl.closest('.pdp') && document.getElementById('pdpMain')));
    if (!src || !target || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    const a = src.getBoundingClientRect(), b = target.getBoundingClientRect();
    const fly = document.createElement('div');
    fly.className = 'fly';
    fly.innerHTML = `<img src="${esc(byId.get(id).i)}" alt="">`;
    const sx = a.left + a.width / 2 - 35, sy = a.top + a.height / 2 - 35;
    const ex = b.left + b.width / 2 - 35, ey = b.top + b.height / 2 - 35;
    fly.style.left = sx + 'px'; fly.style.top = sy + 'px';
    document.body.appendChild(fly);
    const dx = ex - sx, dy = ey - sy;
    fly.animate([
      { transform: 'translate(0,0) scale(1.2)', opacity: 1 },
      { transform: `translate(${dx * .5}px, ${dy * .5 - 140}px) scale(.9) rotate(-20deg)`, opacity: 1, offset: .5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(15deg)`, opacity: .6 },
    ], { duration: 850, easing: 'cubic-bezier(.5,0,.4,1)' }).onfinish = () => { fly.remove(); finish(); };
  }

  /* confetti burst from an element (or the center of the screen) */
  function burst(el, colors = ['#e8222b', '#3db54a', '#00a6e4', '#ec1c8c', '#ffc83d', '#12b5c1'], n = 40) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.background = colors[i % colors.length];
      c.style.left = cx + 'px'; c.style.top = cy + 'px';
      if (i % 3 === 0) c.style.borderRadius = '50%';
      document.body.appendChild(c);
      const ang = Math.random() * Math.PI * 2, dist = 60 + Math.random() * (n > 20 ? 220 : 70);
      const tx = Math.cos(ang) * dist, ty = Math.sin(ang) * dist - 60;
      c.animate([
        { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
        { transform: `translate(${tx}px, ${ty}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: .6 },
        { transform: `translate(${tx * 1.1}px, ${ty + 160}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 600, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => c.remove();
    }
  }

  let toastTimer;
  function toast(html) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.querySelector('.toast__msg').innerHTML = html;
    const face = t.querySelector('.toast__tillo'); face.style.animation = 'none'; void face.offsetWidth; face.style.animation = '';
    t.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-shown'), 2600);
  }

  /* ==========================================================================
     Quick view
     ========================================================================== */
  let lastFocus;
  /* main picture + thumbnails; shared by the quick view and the product page */
  function galleryHTML(shots, alt, mainId) {
    return `<div class="gallery__main"><img src="${esc(shots[0])}" alt="${esc(alt)}" id="${mainId}"></div>
      ${shots.length > 1 ? `<div class="gallery__thumbs">${shots.map((src, k) => `<button type="button" class="gallery__thumb${k ? '' : ' is-on'}" data-shot="${esc(src)}" data-main="${mainId}" aria-label="Picture ${k + 1} of ${shots.length}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}`;
  }
  /* description block from the old store (plain text, keeps line breaks) */
  const descHTML = d => d && d.d
    // the store's texts sometimes have a ? where an apostrophe was (you?ve, it?s): put the apostrophe back
    ? `<p>${esc(d.d.replace(/([A-Za-z])\?(s|t|ve|re|ll|m|d)\b/g, '$1’$2')).replace(/\n/g, '<br>')}</p>${d.sku ? `<small>Ref. ${esc(d.sku)}</small>` : ''}`
    : (d && d.sku ? `<small>Ref. ${esc(d.sku)}</small>` : '');

  function openQuick(id) {
    const p = byId.get(id);
    if (!p) return;
    const m = document.getElementById('quick');
    const pct = offPct(p);
    const cats = CATEGORIES.filter(c => p.c.includes(c.key));
    const ages = AGES.filter(a => p.a.includes(a.key));
    const chars = CHARACTERS.filter(c => p.h.includes(c.key));
    m.querySelector('.modal__card').innerHTML = `
      <button class="drawer__close modal__close" data-close-modal aria-label="Close">${icon('x')}</button>
      <div class="modal__media" id="qvMedia">${galleryHTML(gallery(p), p.n, 'qvMain')}</div>
      <div class="modal__info">
        ${p.b ? `<a class="card__brand" style="--c:${COLORS[hashColor(p.b)].c}" href="${shopUrl({ brand: p.b })}">${esc(brandName(p.b))}</a>` : ''}
        <h3>${esc(p.n)}</h3>
        <div class="modal__meta">
          ${ages.map(a => `<span style="${colorVars(a.color)}">Ages ${a.num}</span>`).join('')}
          ${cats.map(c => `<span style="${colorVars(c.color)}">${esc(c.name)}</span>`).join('')}
          ${chars.map(c => `<span style="${colorVars(c.color)}">${esc(c.name)}</span>`).join('')}
        </div>
        ${p.p ? `<div class="modal__price">${p.v ? '<small>from</small> ' : ''}${money(p.p)}${p.o ? `<s>${money(p.o)}</s> <span class="badge badge--sale" style="vertical-align:middle">-${pct}%</span>` : ''}</div>`
              : '<div class="modal__price price--ask">Ask in store for the price</div>'}
        <span class="stock${p.s ? '' : ' is-out'}">${p.s ? 'In stock — ready to play' : 'Sold out for now'}</span>
        <div class="modal__desc" id="qvDesc"><span class="modal__loading">Loading details…</span></div>
        <div class="modal__actions">
          ${p.p && p.s && (!p._live || p._canAdd) ? `<button class="btn btn--red" type="button" data-add="${p.id}">${icon('cart', 'icon', 2.4)} Add to cart</button>`
                : p._live && p.v && p.s ? `<a class="btn btn--red" href="${productUrl(p)}">Choose options ${icon('arrow', 'icon', 2.4)}</a>` : `<a class="btn btn--red" href="tel:+9613720233">${icon('phone', 'icon', 2.4)} Call the store</a>`}
          <button class="btn btn--white" type="button" data-fav-btn="${p.id}">${icon('heart', 'icon', 2.4)} ${favs.has(p.id) ? 'Saved' : 'Wishlist'}</button>
        </div>
        <a class="modal__more" href="${productUrl(p)}">See the full product page ${icon('arrow', 'icon', 2.6)}</a>
      </div>`;
    loadDetail(p.id).then(d => {
      const box = m.querySelector('#qvDesc');
      if (!box || m.querySelector('#qvMain')?.alt !== p.n) return;   // another product was opened meanwhile
      box.innerHTML = descHTML(d);
      if ((p._live || p.r) && d?.img?.length) m.querySelector('#qvMedia').innerHTML = galleryHTML(gallery(p, d), p.n, 'qvMain');
    });
    lastFocus = document.activeElement;
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => m.querySelector('.modal__close').focus(), 50);
  }
  function closeQuick() {
    const m = document.getElementById('quick');
    if (!m.classList.contains('is-open')) return;
    m.classList.remove('is-open');
    m.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    lastFocus && lastFocus.focus && lastFocus.focus();
  }

  /* ==========================================================================
     Drawers
     ========================================================================== */
  function openDrawer(which) {
    const d = document.getElementById(which === 'cart' ? 'cartDrawer' : 'menuDrawer');
    if (which === 'cart') renderCart();
    d.classList.add('is-open');
    document.querySelector('.drawer-backdrop').classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawers() {
    document.querySelectorAll('.drawer.is-open, .filters.is-open').forEach(d => d.classList.remove('is-open'));
    document.querySelector('.drawer-backdrop')?.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  /* ==========================================================================
     Search: animated placeholder + live suggestions
     ========================================================================== */
  /* ==========================================================================
     Spelling fix for search: a typo like "bdby", "legoo" or "barbei" is matched to the closest real word
     from the shop's own toy names, brands, characters and categories (no guessing of meanings).
     ========================================================================== */
  let SPELL = null;
  // "PJ Masks", "Play-Doh", "Hot Wheels" also match when typed as one word (pjmasks, playdoh, hotwheels)
  const compactText = s => s.replace(/[ \t\-–'’.&]+/g, '');
  function searchHit(p, terms) {
    const s = (p.n + ' ' + p.b).toLowerCase();
    let c = null;
    // the item code (SKU, e.g. 4M-05546) also finds the toy
    return terms.every(t => s.includes(t) || (p.k && p.k.includes(t)) || (c === null ? (c = compactText(s)) : c).includes(t));
  }
  function spellIndex() {
    if (SPELL) return SPELL;
    const freq = new Map();
    const add = text => String(text || '').toLowerCase().split(/[^a-z0-9]+/).forEach(w => { if (w.length >= 3 && !/^\d+$/.test(w)) freq.set(w, (freq.get(w) || 0) + 1); });
    P.forEach(p => { add(p.n); add(p.b); add(brandName(p.b)); });
    [...CATEGORIES, ...CHARACTERS, ...BRANDS].forEach(x => { add(x.name); add(x.key); });
    const text = '\n' + P.map(p => (p.n + ' ' + p.b + ' ' + brandName(p.b)).toLowerCase()).join('\n');
    SPELL = { freq, words: [...freq.keys()], text, compact: compactText(text), cache: new Map() };
    return SPELL;
  }
  // edit distance with swapped neighbours counting as one typo (Damerau-Levenshtein, optimal string alignment)
  function typoDistance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur.push(v); if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  function fixWord(w, loose) {
    const S = spellIndex();
    if (w.length < 3 || /\d/.test(w) || S.text.includes(w)) return w;   // short, numbers, or already found somewhere
    const key = (loose ? '~' : '') + w;
    if (S.cache.has(key)) return S.cache.get(key);
    // careful pass: one typo for short words, two for long ones, short words keep their first letter.
    // loose pass (only when the careful one finds no toys): two typos from 5 letters, any first letter.
    const max = loose ? (w.length <= 4 ? 1 : 2) : (w.length <= 6 ? 1 : 2);
    let best = w, bestD = max + 1, bestScore = -1;
    for (const cand of S.words) {
      if (!loose && w.length <= 4 && cand[0] !== w[0]) continue;
      const d = typoDistance(w, cand, Math.min(max, bestD));
      if (d > max) continue;
      // closest first; then the same first letter; then the most common word in the shop
      const score = (cand[0] === w[0] ? 1e6 : 0) + S.freq.get(cand);
      if (d < bestD || (d === bestD && score > bestScore)) { best = cand; bestD = d; bestScore = score; }
    }
    // no close word: keep it as typed (joined names like "playdoh" or "hotwheels" still match as one word)
    const out = bestD <= max ? best : w;
    S.cache.set(key, out);
    return out;
  }
  // "bdby walker" → { q: 'baby walker', fixed: true }
  function fixQuery(q) {
    const words = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = terms => P.some(p => searchHit(p, terms));
    let out = words.map(w => fixWord(w, false));
    if (words.length && !found(out)) {
      const loose = words.map(w => fixWord(w, true));
      if (found(loose)) out = loose;
    }
    return { q: out.join(' '), terms: out, fixed: out.some((w, i) => w !== words[i]) };
  }

  function initSearch() {
    const wrap = document.getElementById('search');
    const input = wrap.querySelector('input');
    const box = document.getElementById('suggest');
    const prompts = ['Search for LEGO…', 'Search for Barbie…', 'Search for Super Mario…', 'Search for pools…', 'Search for bikes…', 'Search for Play-Doh…', 'Search for baby rockers…'];
    let pi = 0, ci = 0, del = false, timer;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function typeLoop() {
      if (document.activeElement === input || input.value) { timer = setTimeout(typeLoop, 800); return; }
      const word = prompts[pi];
      ci += del ? -1 : 1;
      input.placeholder = word.slice(0, ci) || ' ';
      let wait = del ? 35 : 70;
      if (!del && ci === word.length) { del = true; wait = 1600; }
      else if (del && ci === 0) { del = false; pi = (pi + 1) % prompts.length; wait = 300; }
      timer = setTimeout(typeLoop, wait);
    }
    if (!reduce) typeLoop();

    const popular = [['LEGO', { brand: 'LEGO' }], ['Barbie', { char: 'barbie' }], ['Super Mario', { char: 'mario' }], ['Pools', { q: 'pool' }], ['Bicycles', { q: 'bicycle' }], ['Play-Doh', { brand: 'PLAY-DOH' }], ['Stitch', { char: 'stitch' }], ['Cozy Coupe', { q: 'cozy coupe' }]];
    let active = -1;
    function render() {
      const q = input.value.trim().toLowerCase();
      active = -1;
      if (!q) {
        box.innerHTML = `<div class="suggest__label">Popular right now</div><div class="suggest__chips">${popular.map(([t, p]) => `<a class="suggest__chip" href="${shopUrl(p)}">${t}</a>`).join('')}</div>
          <div class="suggest__label">Trending toys</div>${P.filter(p => p.s).slice(0, 4).map(itemHTML).join('')}`;
        return;
      }
      // typos are fixed from the shop's own words ("bdby" → "baby")
      const fix = fixQuery(q);
      const terms = fix.terms, fq = fix.q;
      const prods = P.filter(p => searchHit(p, terms)).sort((a, b) => b.s - a.s).slice(0, 6);
      const brands = BRANDS.filter(b => b.name.toLowerCase().includes(fq)).slice(0, 4).map(b => [b.name, { brand: b.key }]);
      const chars = CHARACTERS.filter(c => c.name.toLowerCase().includes(fq)).slice(0, 3).map(c => [c.name, { char: c.key }]);
      const cats = CATEGORIES.filter(c => c.name.toLowerCase().includes(fq)).slice(0, 3).map(c => [c.name, { cat: c.key }]);
      const chips = [...cats, ...chars, ...brands];
      box.innerHTML = (fix.fixed && (prods.length || chips.length) ? `<div class="suggest__label">Showing results for “${esc(fq)}”</div>` : '') +
        (chips.length ? `<div class="suggest__label">Jump to</div><div class="suggest__chips">${chips.map(([t, p]) => `<a class="suggest__chip" href="${shopUrl(p)}">${esc(t)}</a>`).join('')}</div>` : '') +
        (prods.length ? `<div class="suggest__label">Toys</div>${prods.map(itemHTML).join('')}<a class="suggest__chip" style="display:block;text-align:center;margin:8px" href="${shopUrl({ q: input.value.trim() })}">See all results for “${esc(fix.fixed ? fq : input.value.trim())}”</a>`
          : /^\d{8,14}$/.test(q.replace(/[\s-]/g, '')) && /^[\d\s-]+$/.test(q) ? `<div class="suggest__empty">Barcode ${esc(q.replace(/[\s-]/g, ''))}: press Enter to find the toy</div>`
          : `<div class="suggest__empty">No toys found for “${esc(input.value)}” — try another word!</div>`);
    }
    const itemHTML = p => `<a class="suggest__item" href="${productUrl(p)}"><img src="${esc(p.i)}" alt=""><span><small>${esc(brandName(p.b))}</small>${esc(p.n)}</span><b>${!p.s ? 'Sold out' : p.p ? money(p.p) : 'Ask'}</b></a>`;
    input.addEventListener('focus', () => { render(); wrap.classList.add('is-open'); });
    input.addEventListener('input', render);
    input.addEventListener('keydown', e => {
      const items = [...box.querySelectorAll('.suggest__item')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((it, i) => it.classList.toggle('is-active', i === active));
      } else if (e.key === 'Enter' && active >= 0 && items[active]) {
        e.preventDefault(); location.href = items[active].href;
      } else if (e.key === 'Escape') { wrap.classList.remove('is-open'); input.blur(); }
    });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) wrap.classList.remove('is-open'); });
    const urlQ = new URLSearchParams(location.search).get('q');
    if (urlQ) input.value = urlQ;
  }

  /* ==========================================================================
     Scroll: header shrink, reveal, parallax, back-to-top
     ========================================================================== */
  let revealObserver;
  function observeReveals(root = document) {
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(entries => {
        entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); revealObserver.unobserve(en.target); } });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    }
    root.querySelectorAll('.reveal:not(.is-in)').forEach(el => revealObserver.observe(el));
  }

  function initScroll() {
    const header = document.getElementById('header');
    const toTop = document.getElementById('toTop');
    const paras = [...document.querySelectorAll('[data-speed]')];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ticking = false;
    function onScroll() {
      const y = scrollY;
      header.classList.toggle('is-scrolled', y > 40);
      toTop.classList.toggle('is-shown', y > 900);
      if (!reduce) {
        const vh = innerHeight;
        paras.forEach(el => {
          const host = el.offsetParent || el.parentElement;
          const r = host.getBoundingClientRect();
          if (r.bottom < -200 || r.top > vh + 200) return;
          const progress = (r.top + r.height / 2 - vh / 2);
          el.style.transform = `translate3d(0, ${progress * parseFloat(el.dataset.speed)}px, 0) rotate(${progress * (parseFloat(el.dataset.rot) || 0)}deg)`;
        });
      }
      ticking = false;
    }
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* horizontal rails with arrow buttons */
  function initRail(wrapEl) {
    const rail = wrapEl.querySelector('.rail');
    const prev = wrapEl.querySelector('.arrow-btn--prev');
    const next = wrapEl.querySelector('.arrow-btn--next');
    if (!rail || !prev || !next) return;
    const update = () => {
      prev.disabled = rail.scrollLeft < 8;
      next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 8;
    };
    const step = () => Math.max(rail.clientWidth * 0.8, 240);
    prev.onclick = () => rail.scrollBy({ left: -step(), behavior: 'smooth' });
    next.onclick = () => rail.scrollBy({ left: step(), behavior: 'smooth' });
    rail.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
    // drag-to-scroll with a mouse (touch already scrolls natively)
    let down = false, sx = 0, sl = 0, moved = false;
    rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft; rail.style.scrollSnapType = 'none'; rail.style.scrollBehavior = 'auto'; });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 5) moved = true; rail.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { if (!down) return; down = false; rail.style.scrollSnapType = ''; rail.style.scrollBehavior = ''; });
    rail.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    rail._update = update;
  }

  /* ==========================================================================
     Global event delegation
     ========================================================================== */
  function initEvents() {
    document.addEventListener('click', e => {
      const t = e.target;
      const add = t.closest('[data-add]');
      if (add) { e.preventDefault(); addToCart(+add.dataset.add, add); return; }
      const fav = t.closest('[data-fav]');
      if (fav) { e.preventDefault(); toggleFav(+fav.dataset.fav, fav); return; }
      const favBtn = t.closest('[data-fav-btn]');
      if (favBtn) { const id = +favBtn.dataset.favBtn; toggleFav(id, favBtn); favBtn.lastChild.textContent = favs.has(id) ? ' Saved' : ' Wishlist'; return; }
      const shot = t.closest('[data-shot]');
      if (shot) {
        const main = document.getElementById(shot.dataset.main || 'qvMain');
        main.src = shot.dataset.shot;
        main.animate([{ opacity: .3, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
        shot.parentElement.querySelectorAll('.gallery__thumb').forEach(b => b.classList.toggle('is-on', b === shot));
        return;
      }
      const quick = t.closest('[data-quick]');
      if (quick) { e.preventDefault(); document.getElementById('search').classList.remove('is-open'); openQuick(+quick.dataset.quick); return; }
      const qty = t.closest('[data-qty]');
      if (qty) { setQty(+qty.dataset.qty, +qty.dataset.d); return; }
      const open = t.closest('[data-open]');
      if (open) { openDrawer(open.dataset.open); return; }
      if (t.closest('[data-close]')) { closeDrawers(); return; }
      if (t.closest('[data-close-modal]')) { closeQuick(); return; }
      const acc = t.closest('.macc__btn');
      if (acc && acc.tagName === 'BUTTON') { acc.parentElement.classList.toggle('is-open'); return; }
      if (t.closest('.mbar a[href*="#"], .drawer a[href*="#"]')) closeDrawers();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeQuick(); closeDrawers(); } });
  }

  /* ==========================================================================
     Boot
     ========================================================================== */
  function boot() {
    const h = document.getElementById('site-header');
    const f = document.getElementById('site-footer');
    if (h) h.outerHTML = headerHTML(document.body.dataset.current);
    // Checkout must not advertise an unverified coupon or cashback promise.
    if (document.body.dataset.current === 'checkout') document.querySelector('.ticker')?.remove();
    if (f) f.outerHTML = footerHTML();
    if (window.ENF_COMMERCE?.failed) {
      const notice = document.createElement('p'); notice.setAttribute('role', 'alert'); notice.className = 'co-preview';
      notice.textContent = 'Live stock and prices are unavailable. Online ordering is paused. Please call the store.'; document.body.prepend(notice);
    }
    initEvents();
    initSearch();
    syncCounts();
    renderCart();
    document.dispatchEvent(new CustomEvent('site:ready'));
    initScroll();
    observeReveals();
  }

  window.ENF = {
    P, byId, COLORS, colorVars, hashColor, CATEGORIES, AGES, BRANDS, CHARACTERS, isSummer, fixQuery, searchHit,
    tillo, brandMatch, brandLogo, imgOf, imgLg, gallery, galleryHTML, descHTML, loadDetail, productUrl, priceHTML, offPct, isLarge, deliveryFor, largeFee, codeLine, codePrice, titleCase, addToCart, getCart: () => cart, setCart: c => { cart = c; store.set('enf_cart', cart); renderCart(); syncCounts(); }, CAMPAIGN, cartTotal, icon, balloon, starSvg, esc, money, brandName, card, shopUrl,
    observeReveals, initRail, burst, toast, NEW_IDS, getFavs: () => favs,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
