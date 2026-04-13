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

export interface AssetDiscoveryResult {
  images: DiscoveredImage[];
  videos: { src: string; type: string; poster: string }[];
  backgroundImages: { src: string; element: string; width: number; height: number }[];
  favicons: { href: string; rel: string; sizes: string }[];
  ogImages: { content: string; property: string }[];
  brandColors: Record<string, string>;
  fonts: DiscoveredFont[];
  metadata: PageMetadata;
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
    }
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
   Parsers
   ================================================================ */

export function parseAssetDiscoveryResult(raw: string): AssetDiscoveryResult {
  return JSON.parse(raw);
}

export function parseMultiStateResult(raw: string): MultiStateDiscoveryResult {
  return JSON.parse(raw);
}
