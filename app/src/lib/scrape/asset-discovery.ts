/**
 * Browser-injectable scripts for enhanced website analysis.
 * Run inside Playwright's page.evaluate() during onboarding scrape.
 *
 * Adapted from: ai-website-cloner-reference SKILL.md
 * - Asset discovery (images, videos, logos, favicons, OG, backgrounds)
 * - Brand color extraction via getComputedStyle
 * - Font detection
 * - Multi-state content discovery (tabs, accordions, carousels)
 */

/* ================================================================
   Types
   ================================================================ */

export interface DiscoveredImage {
  src: string;
  alt: string;
  width: number;
  height: number;
  parentClasses: string;
  parentTag: string;
  isLogo: boolean;
  isHero: boolean;
  sectionContext: string;
}

export interface DiscoveredFont {
  family: string;
  element: string;
  weight: string;
  size: string;
}

export interface PageMetadata {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogType: string;
  ogImage: string;
  canonical: string;
}

export interface SocialLinks {
  linkedin?: string;
  instagram?: string;
  facebook?: string;
  twitter?: string;
  youtube?: string;
  tiktok?: string;
  pinterest?: string;
  github?: string;
  threads?: string;
}

export interface ContactInfo {
  emails: string[];
  phones: string[];
  addresses: string[];
  kvk: string;
  btw: string;
}

export interface AssetDiscoveryResult {
  images: DiscoveredImage[];
  videos: { src: string; type: string; poster: string }[];
  backgroundImages: { src: string; element: string; width: number; height: number }[];
  favicons: { href: string; rel: string; sizes: string }[];
  ogImages: { content: string; property: string }[];
  brandColors: Record<string, string>;
  fonts: DiscoveredFont[];
  metadata: PageMetadata;
  socialLinks: SocialLinks;
  contactInfo: ContactInfo;
}

export interface FaqItem {
  q: string;
  a: string;
  source: 'details' | 'accordion';
}

export interface PricingItem {
  name: string;
  price: string;
  content: string;
}

export interface TestimonialItem {
  quote: string;
  author: string;
}

export interface ContentBlocks {
  faq: FaqItem[];
  pricing: PricingItem[];
  testimonials: TestimonialItem[];
}

export interface InteractiveElement {
  index: number;
  tag: string;
  text: string;
  role: string;
  ariaSelected: string | null;
  classes: string;
  type: 'tab' | 'accordion' | 'carousel' | 'unknown';
}

export interface MultiStateDiscoveryResult {
  count: number;
  elements: InteractiveElement[];
}

/* ================================================================
   Asset Discovery Script
   ================================================================ */

export const ASSET_DISCOVERY_SCRIPT = `
(function() {
  function safeGetComputed(el, prop) {
    try { return getComputedStyle(el)[prop] || ''; } catch { return ''; }
  }

  var results = {
    images: Array.from(document.querySelectorAll('img')).map(function(img) {
      var parentEl = img.parentElement;
      var parentCls = (parentEl && parentEl.className) ? parentEl.className.toString() : '';
      var imgCls = img.className ? img.className.toString() : '';
      var imgSrc = img.src || img.currentSrc || '';
      var imgAlt = img.alt || '';
      return {
        src: imgSrc,
        alt: imgAlt,
        width: img.naturalWidth || 0,
        height: img.naturalHeight || 0,
        parentClasses: parentCls.slice(0, 200),
        parentTag: parentEl ? parentEl.tagName : '',
        isLogo: !!(
          imgAlt.toLowerCase().indexOf('logo') !== -1 ||
          imgSrc.toLowerCase().indexOf('logo') !== -1 ||
          imgCls.toLowerCase().indexOf('logo') !== -1 ||
          parentCls.toLowerCase().indexOf('logo') !== -1
        ),
        isHero: (img.naturalWidth > 800 && img.naturalHeight > 400),
        sectionContext: (function() {
          var sec = img.closest('section');
          if (sec && sec.id) return sec.id;
          var hero = img.closest('[class*="hero"]');
          if (hero) return 'hero';
          var about = img.closest('[class*="about"]');
          if (about) return 'about';
          var team = img.closest('[class*="team"]');
          if (team) return 'team';
          return 'unknown';
        })()
      };
    }),

    videos: Array.from(document.querySelectorAll('video, iframe[src*="youtube"], iframe[src*="vimeo"]')).map(function(v) {
      var source = v.querySelector ? v.querySelector('source') : null;
      return {
        src: v.src || (source ? source.src : '') || '',
        type: v.tagName === 'IFRAME' ? 'embed' : 'native',
        poster: v.poster || ''
      };
    }),

    backgroundImages: (function() {
      var acc = [];
      var els = document.querySelectorAll('section, div, header, footer, [class*="hero"], [class*="banner"]');
      for (var i = 0; i < els.length && i < 50; i++) {
        var bg = safeGetComputed(els[i], 'backgroundImage');
        if (bg && bg !== 'none' && bg.indexOf('url(') !== -1) {
          var match = bg.match(/url\\(['"]?([^'"\\)]+)['"]?\\)/);
          if (match) {
            acc.push({
              src: match[1],
              element: els[i].tagName + (els[i].className ? '.' + els[i].className.toString().split(' ')[0] : ''),
              width: els[i].clientWidth,
              height: els[i].clientHeight
            });
          }
        }
      }
      return acc;
    })(),

    favicons: Array.from(document.querySelectorAll('link[rel*="icon"]')).map(function(l) {
      return { href: l.href, rel: l.rel, sizes: l.sizes ? l.sizes.toString() : '' };
    }),

    ogImages: Array.from(document.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"]')).map(function(m) {
      return { content: m.content || '', property: m.getAttribute('property') || m.getAttribute('name') || '' };
    }),

    brandColors: (function() {
      var colors = {};
      // CSS custom properties
      var root = getComputedStyle(document.documentElement);
      for (var j = 0; j < root.length; j++) {
        var prop = root[j];
        if (prop.indexOf('--') === 0 && (prop.indexOf('color') !== -1 || prop.indexOf('primary') !== -1 || prop.indexOf('brand') !== -1 || prop.indexOf('accent') !== -1)) {
          colors[prop] = root.getPropertyValue(prop).trim();
        }
      }
      // Key element colors
      var body = getComputedStyle(document.body);
      colors['_bodyBg'] = body.backgroundColor;
      colors['_bodyColor'] = body.color;
      var h1 = document.querySelector('h1');
      if (h1) colors['_h1Color'] = safeGetComputed(h1, 'color');
      var links = document.querySelectorAll('a');
      if (links.length) colors['_linkColor'] = safeGetComputed(links[0], 'color');
      var btns = document.querySelectorAll('button, [class*="btn"], [class*="button"], [class*="cta"]');
      if (btns.length) {
        colors['_buttonBg'] = safeGetComputed(btns[0], 'backgroundColor');
        colors['_buttonColor'] = safeGetComputed(btns[0], 'color');
      }
      var nav = document.querySelector('nav, header');
      if (nav) {
        colors['_navBg'] = safeGetComputed(nav, 'backgroundColor');
        colors['_navColor'] = safeGetComputed(nav, 'color');
      }
      return colors;
    })(),

    fonts: (function() {
      var seen = {};
      var fonts = [];
      var elements = document.querySelectorAll('h1,h2,h3,h4,h5,p,a,button,span,li,nav');
      for (var k = 0; k < elements.length && fonts.length < 10; k++) {
        var ff = safeGetComputed(elements[k], 'fontFamily');
        if (ff && !seen[ff]) {
          seen[ff] = true;
          fonts.push({
            family: ff,
            element: elements[k].tagName,
            weight: safeGetComputed(elements[k], 'fontWeight'),
            size: safeGetComputed(elements[k], 'fontSize')
          });
        }
      }
      return fonts;
    })(),

    metadata: {
      title: document.title || '',
      description: (document.querySelector('meta[name="description"]') || {}).content || '',
      ogTitle: (document.querySelector('meta[property="og:title"]') || {}).content || '',
      ogDescription: (document.querySelector('meta[property="og:description"]') || {}).content || '',
      ogType: (document.querySelector('meta[property="og:type"]') || {}).content || '',
      ogImage: (document.querySelector('meta[property="og:image"]') || {}).content || '',
      canonical: (document.querySelector('link[rel="canonical"]') || {}).href || ''
    },

    socialLinks: (function() {
      var patterns = {
        linkedin: /linkedin\\.com\\/(company|in|school)\\//i,
        instagram: /instagram\\.com\\/(?!p\\/|reel\\/|explore\\/|stories\\/)[a-z0-9_\\.]+/i,
        facebook: /facebook\\.com\\/(?!sharer|dialog|plugins|v\\d|tr\\?)[a-z0-9\\.\\-]+/i,
        twitter: /(?:twitter|x)\\.com\\/(?!intent|i\\/|hashtag|share|home|search)[a-z0-9_]+/i,
        youtube: /youtube\\.com\\/(@[a-z0-9_\\-]+|channel\\/|c\\/|user\\/)/i,
        tiktok: /tiktok\\.com\\/@[a-z0-9_\\.]+/i,
        pinterest: /pinterest\\.[a-z]+\\/(?!pin\\/create)[a-z0-9_\\-]+/i,
        github: /github\\.com\\/[a-z0-9][a-z0-9\\-]*\\b(?!\\.io)/i,
        threads: /threads\\.net\\/@[a-z0-9_\\.]+/i
      };
      var found = {};
      var links = document.querySelectorAll('a[href]');
      for (var i = 0; i < links.length; i++) {
        var href = links[i].href || '';
        if (!href) continue;
        for (var k in patterns) {
          if (!found[k] && patterns[k].test(href)) {
            found[k] = href.split('?')[0].split('#')[0];
          }
        }
      }
      return found;
    })(),

    contactInfo: (function() {
      var info = { emails: [], phones: [], addresses: [], kvk: '', btw: '' };
      var seen = {};

      var mails = document.querySelectorAll('a[href^="mailto:"]');
      for (var m = 0; m < mails.length && info.emails.length < 5; m++) {
        var em = (mails[m].href || '').replace(/^mailto:/i, '').split('?')[0].trim();
        if (em && !seen['e_' + em]) { info.emails.push(em); seen['e_' + em] = 1; }
      }

      var tels = document.querySelectorAll('a[href^="tel:"]');
      for (var t = 0; t < tels.length && info.phones.length < 5; t++) {
        var ph = (tels[t].href || '').replace(/^tel:/i, '').trim();
        if (ph && !seen['p_' + ph]) { info.phones.push(ph); seen['p_' + ph] = 1; }
      }

      var scripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (var s = 0; s < scripts.length; s++) {
        try {
          var raw = scripts[s].textContent || '';
          if (!raw) continue;
          var parsed = JSON.parse(raw);
          var queue = Array.isArray(parsed) ? parsed.slice() : [parsed];
          var visited = 0;
          while (queue.length && visited < 20) {
            visited++;
            var it = queue.shift();
            if (!it || typeof it !== 'object') continue;
            if (it['@graph'] && Array.isArray(it['@graph'])) {
              for (var g = 0; g < it['@graph'].length; g++) queue.push(it['@graph'][g]);
            }
            var typ = it['@type'] || '';
            var typStr = Array.isArray(typ) ? typ.join(',') : String(typ);
            if (typStr.indexOf('Organization') !== -1 || typStr.indexOf('LocalBusiness') !== -1 || typStr.indexOf('Corporation') !== -1) {
              if (it.address) {
                var addrs = Array.isArray(it.address) ? it.address : [it.address];
                for (var ai = 0; ai < addrs.length; ai++) {
                  var a = addrs[ai];
                  if (typeof a === 'string') { info.addresses.push(a); continue; }
                  var parts = [a.streetAddress, a.postalCode, a.addressLocality, a.addressCountry].filter(Boolean);
                  if (parts.length) info.addresses.push(parts.join(', '));
                }
              }
              if (it.telephone && info.phones.indexOf(it.telephone) === -1) info.phones.push(it.telephone);
              if (it.email && info.emails.indexOf(it.email) === -1) info.emails.push(it.email);
              if (it.vatID) info.btw = String(it.vatID);
              if (it.taxID) { if (!info.btw) info.btw = String(it.taxID); }
            }
          }
        } catch (e) {}
      }

      var text = document.body ? (document.body.textContent || '').slice(0, 80000) : '';
      var kvkMatch = text.match(/\\bKvK[:\\s.\\-nr]*?(\\d{8})\\b/i);
      if (kvkMatch) info.kvk = kvkMatch[1];
      var btwMatch = text.match(/\\bNL\\s?\\d{9}\\s?B\\s?\\d{2}\\b/i);
      if (btwMatch && !info.btw) info.btw = btwMatch[0].replace(/\\s+/g, '');

      if (info.addresses.length === 0) {
        var addrMatch = text.match(/[A-Z][a-zA-Z]+(?:straat|laan|weg|plein|park|dreef|hof|kade|gracht|singel)\\s+\\d+[a-zA-Z]?(?:[\\s,]+)(?:\\d{4}\\s?[A-Z]{2})[\\s,]+[A-Z][a-zA-Z]+/);
        if (addrMatch) info.addresses.push(addrMatch[0].replace(/\\s+/g, ' ').trim());
      }

      return info;
    })()
  };

  return JSON.stringify(results);
})()
`;

/* ================================================================
   Multi-State Discovery Script
   ================================================================ */

export const MULTI_STATE_SCRIPT = `
(function() {
  var interactiveElements = Array.from(new Set([
    ...document.querySelectorAll('[role="tab"], [data-tab], .tab, .nav-tab, .nav-pill'),
    ...document.querySelectorAll('[class*="accordion"] button, [class*="faq"] button, details summary'),
    ...document.querySelectorAll('[class*="carousel"] button[class*="next"], [class*="slider"] button[class*="next"]')
  ]));

  return JSON.stringify({
    count: interactiveElements.length,
    elements: interactiveElements.slice(0, 30).map(function(el, i) {
      return {
        index: i,
        tag: el.tagName,
        text: (el.textContent || '').trim().slice(0, 100),
        role: el.getAttribute('role') || '',
        ariaSelected: el.getAttribute('aria-selected'),
        classes: (el.className ? el.className.toString() : '').slice(0, 200),
        type: el.closest('[role="tablist"]') ? 'tab' :
              (el.closest('[class*="accordion"]') || el.closest('details')) ? 'accordion' :
              (el.closest('[class*="carousel"]') || el.closest('[class*="slider"]')) ? 'carousel' : 'unknown'
      };
    })
  });
})()
`;

/* ================================================================
   Content Blocks Script (FAQ / pricing / testimonials)
   ================================================================ */

export const CONTENT_BLOCKS_SCRIPT = `
(function() {
  function clean(s, max) {
    if (!s) return '';
    var t = String(s).replace(/\\s+/g, ' ').trim();
    return t.slice(0, max || 500);
  }

  var faq = [];
  var pricing = [];
  var testimonials = [];

  // ----- FAQ: details/summary pairs -----
  var dets = document.querySelectorAll('details');
  for (var d = 0; d < dets.length && faq.length < 40; d++) {
    var sum = dets[d].querySelector('summary');
    if (!sum) continue;
    var q = clean(sum.textContent, 300);
    var clone = dets[d].cloneNode(true);
    var s2 = clone.querySelector('summary');
    if (s2) s2.remove();
    var a = clean(clone.textContent, 1500);
    if (q && a && q.length > 5 && a.length > 10) faq.push({ q: q, a: a, source: 'details' });
  }

  // ----- FAQ: accordion patterns -----
  var accSelectors = [
    '[class*="faq"] [class*="item"]',
    '[class*="accordion"] [class*="item"]',
    '[class*="faq"] > div',
    '[data-accordion-item]',
    '[class*="vraag"]',
    'dl > div'
  ].join(',');
  var accs = document.querySelectorAll(accSelectors);
  for (var i = 0; i < accs.length && faq.length < 40; i++) {
    var item = accs[i];
    var qEl = item.querySelector('h2, h3, h4, h5, [class*="question"], [class*="vraag"], [class*="title"], button, dt');
    var aEl = item.querySelector('[class*="answer"], [class*="antwoord"], [class*="content"], [class*="body"], dd, p');
    if (!qEl || !aEl) continue;
    var qt = clean(qEl.textContent, 300);
    var at = clean(aEl.textContent, 1500);
    if (qt && at && qt !== at && qt.length > 5 && at.length > 10) {
      // Dedup against details-sourced items
      var dup = false;
      for (var f = 0; f < faq.length; f++) { if (faq[f].q === qt) { dup = true; break; } }
      if (!dup) faq.push({ q: qt, a: at, source: 'accordion' });
    }
  }

  // ----- Pricing cards -----
  var priceRegex = /(?:€|\\$|£)\\s?\\d+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{2})?\\s?(?:€|\\$|£|EUR|USD|\\/mnd|\\/maand|per\\s+maand|per\\s+user)/i;
  var cardSel = [
    '[class*="pricing"] [class*="card"]',
    '[class*="pricing"] [class*="plan"]',
    '[class*="pricing"] [class*="tier"]',
    '[class*="plan-card"]',
    '[class*="price-card"]',
    '[class*="tier"]'
  ].join(',');
  var cards = document.querySelectorAll(cardSel);
  for (var c = 0; c < cards.length && pricing.length < 12; c++) {
    var body = clean(cards[c].textContent, 1500);
    if (!priceRegex.test(body)) continue;
    var nameEl = cards[c].querySelector('h2, h3, h4, [class*="name"], [class*="title"]');
    var priceEl = cards[c].querySelector('[class*="price"], [class*="amount"], [class*="cost"]');
    pricing.push({
      name: nameEl ? clean(nameEl.textContent, 120) : '',
      price: priceEl ? clean(priceEl.textContent, 80) : '',
      content: body
    });
  }

  // ----- Testimonials / reviews -----
  var tSel = [
    '[class*="testimonial"]',
    '[class*="review"]',
    '[class*="quote"]',
    '[class*="klant"][class*="zeg"]',
    'blockquote'
  ].join(',');
  var ts = document.querySelectorAll(tSel);
  for (var q2 = 0; q2 < ts.length && testimonials.length < 20; q2++) {
    var quote = clean(ts[q2].textContent, 800);
    if (!quote || quote.length < 30) continue;
    var nmEl = ts[q2].querySelector('[class*="name"], [class*="author"], [class*="naam"], cite, footer');
    var author = nmEl ? clean(nmEl.textContent, 150) : '';
    // Dedup quotes
    var dupQ = false;
    for (var tt = 0; tt < testimonials.length; tt++) { if (testimonials[tt].quote === quote) { dupQ = true; break; } }
    if (!dupQ) testimonials.push({ quote: quote, author: author });
  }

  return JSON.stringify({ faq: faq, pricing: pricing, testimonials: testimonials });
})()
`;

/* ================================================================
   Parsers
   ================================================================ */

export function parseAssetDiscoveryResult(raw: string): AssetDiscoveryResult {
  return JSON.parse(raw);
}

export function parseMultiStateResult(raw: string): MultiStateDiscoveryResult {
  return JSON.parse(raw);
}

export function parseContentBlocksResult(raw: string): ContentBlocks {
  const parsed = JSON.parse(raw) as Partial<ContentBlocks>;
  return {
    faq: Array.isArray(parsed.faq) ? parsed.faq : [],
    pricing: Array.isArray(parsed.pricing) ? parsed.pricing : [],
    testimonials: Array.isArray(parsed.testimonials) ? parsed.testimonials : [],
  };
}

/* ================================================================
   Aggregation helpers — merge per-page data across full crawl
   ================================================================ */

export function mergeSocialLinks(pages: Array<{ socialLinks?: Partial<SocialLinks> }>): SocialLinks {
  const out: SocialLinks = {};
  for (const p of pages) {
    const sl = p.socialLinks;
    if (!sl) continue;
    (Object.keys(sl) as (keyof SocialLinks)[]).forEach((k) => {
      if (!out[k] && sl[k]) out[k] = sl[k]!;
    });
  }
  return out;
}

export function mergeContactInfo(pages: Array<{ contactInfo?: Partial<ContactInfo> }>): ContactInfo {
  const out: ContactInfo = { emails: [], phones: [], addresses: [], kvk: '', btw: '' };
  const seenE = new Set<string>();
  const seenP = new Set<string>();
  const seenA = new Set<string>();
  for (const p of pages) {
    const c = p.contactInfo;
    if (!c) continue;
    (c.emails ?? []).forEach((e) => { const k = e.toLowerCase(); if (!seenE.has(k)) { seenE.add(k); out.emails.push(e); } });
    (c.phones ?? []).forEach((ph) => { const k = ph.replace(/\s+/g, ''); if (!seenP.has(k)) { seenP.add(k); out.phones.push(ph); } });
    (c.addresses ?? []).forEach((a) => { const k = a.toLowerCase().replace(/\s+/g, ' '); if (!seenA.has(k)) { seenA.add(k); out.addresses.push(a); } });
    if (!out.kvk && c.kvk) out.kvk = c.kvk;
    if (!out.btw && c.btw) out.btw = c.btw;
  }
  return out;
}

export function mergeContentBlocks(pages: Array<{ contentBlocks?: Partial<ContentBlocks> }>): ContentBlocks {
  const out: ContentBlocks = { faq: [], pricing: [], testimonials: [] };
  const seenFaq = new Set<string>();
  const seenPrice = new Set<string>();
  const seenQuote = new Set<string>();
  for (const p of pages) {
    const cb = p.contentBlocks;
    if (!cb) continue;
    (cb.faq ?? []).forEach((item) => {
      const key = item.q.toLowerCase().slice(0, 80);
      if (!seenFaq.has(key)) { seenFaq.add(key); out.faq.push(item); }
    });
    (cb.pricing ?? []).forEach((item) => {
      const key = (item.name + '|' + item.price).toLowerCase();
      if (!seenPrice.has(key)) { seenPrice.add(key); out.pricing.push(item); }
    });
    (cb.testimonials ?? []).forEach((item) => {
      const key = item.quote.toLowerCase().slice(0, 100);
      if (!seenQuote.has(key)) { seenQuote.add(key); out.testimonials.push(item); }
    });
  }
  return out;
}
