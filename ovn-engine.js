/* ==========================================================================
   ovn-engine.js (v24.6) — Unified Ogden Valley News Feed, Reader, Flipbook, Events
                         & Unified Site-Wide Search (/apps/search)
   Host via GitHub Pages: https://ogdenvalleynews.github.io/ovn-content/ovn-engine.js
   Updated for OVN Publisher v24 (Unified Photo Galleries, Paragraph Spacing,
   Alignment, Fonts, Size, Color, Sup/Sub, 8 Bullet Styles, 0.25in Tabs,
   and Smart Cover/Scale-Down Card Thumbnails)
   ========================================================================== */
(function() {
  'use strict';

  var REPO_BASE = 'https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/';
  var PAGES_BASE = 'https://ogdenvalleynews.github.io/ovn-content/';
  var FEED_BUCKET_MS = 2 * 60 * 1000;

  function getFeedCacheBucket() {
    return String(Math.floor(Date.now() / FEED_BUCKET_MS));
  }

  function fetchJsonWithRetry(file, retries, delayMs) {
    var maxRetries = typeof retries === 'number' ? retries : 3;
    var baseDelay = typeof delayMs === 'number' ? delayMs : 450;
    var bucket = getFeedCacheBucket();

    function attempt(n) {
      var base = (n % 2 === 1) ? PAGES_BASE : REPO_BASE;
      var url = base + file + '?v=' + bucket;
      return fetch(url).then(function(res) {
        if (res.ok) return res.json();
        var retryable = res.status === 503 || res.status === 429 || res.status >= 500;
        if (retryable && n < maxRetries) {
          var wait = baseDelay * (n + 1) + Math.floor(Math.random() * 150);
          return new Promise(function(resolve) { setTimeout(resolve, wait); }).then(function() {
            return attempt(n + 1);
          });
        }
        throw new Error('HTTP ' + res.status);
      }).catch(function(err) {
        if (n < maxRetries) {
          var wait = baseDelay * (n + 1) + Math.floor(Math.random() * 150);
          return new Promise(function(resolve) { setTimeout(resolve, wait); }).then(function() {
            return attempt(n + 1);
          });
        }
        throw err;
      });
    }

    return attempt(0);
  }
  var EMAILJS_PUBLIC_KEY = '5iNU30CA3HTnNuwdd';
  var EMAILJS_SERVICE_ID = 'service_mig1p94';
  var EMAILJS_TEMPLATE_ID = 'template_97wixfi';
  var DEFAULT_PAGE_SIZE = 10;
  var GLOBAL_SEARCH_PAGE_SIZE = 15;
  var EVENTS_SCROLL_OFFSET = 190;
  var SEARCH_CACHE_KEY = 'ovn_global_search_cache_v24';
  var SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
  var GLOBAL_HASH_PREFIX = 'ovn:';

  var OVN_FONT_STACKS = {
    georgia: 'Georgia, "Times New Roman", serif',
    times: '"Times New Roman", Times, serif',
    garamond: 'Garamond, "Palatino Linotype", Georgia, serif',
    arial: 'Arial, Helvetica, sans-serif',
    verdana: 'Verdana, Geneva, sans-serif',
    trebuchet: '"Trebuchet MS", Helvetica, sans-serif',
    courier: '"Courier New", Courier, monospace'
  };

  var SECTIONS = {
    articles: {
      file: 'ovn-articles.json',
      displayName: 'Newspaper Articles',
      group: 'Articles',
      hashPrefix: 'article:',
      defaultHomeMax: 5,
      legacyMaxVar: 'OVN_ARTICLES_MAX_ITEMS',
      homeHasSearch: false,
      portrait: false,
      signoff: false,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Newspaper Archive Page',
      trackHome: 'Newspaper Home Page',
      loading: 'Loading Articles...',
      empty: 'No articles available at this time.',
      error: 'No articles available right now.',
      nounPlural: 'articles',
      nounSingular: 'Article',
      backArchive: 'Back to All Articles',
      searchPlaceholder: 'Search articles by headline, author, or keyword...',
      emailSubjectPrefix: '',
      emailIntro: 'shared an article with you from The  Valley News:'
    },
    featured: {
      file: 'ovn-featured.json',
      displayName: 'Featured Articles',
      group: 'Articles',
      hashPrefix: 'featured:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_FEATURED_MAX_ITEMS',
      portrait: false,
      signoff: false,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Featured Archive Page',
      trackHome: 'Featured Home Page',
      loading: 'Loading Featured Articles...',
      empty: 'No featured articles available at this time.',
      error: 'No featured articles available right now.',
      nounPlural: 'featured articles',
      nounSingular: 'Featured Article',
      backArchive: 'Back to All Featured Articles',
      searchPlaceholder: 'Search featured articles by headline, author, or keyword...',
      emailSubjectPrefix: '',
      emailIntro: 'shared a featured article with you from The  Valley News:'
    },
    'business-highlights': {
      file: 'ovn-business-highlights.json',
      displayName: 'Business Highlights',
      group: 'Business',
      hashPrefix: 'bizhighlight:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_BIZ_HIGHLIGHTS_MAX_ITEMS',
      portrait: false,
      signoff: false,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Business Highlights Archive Page',
      trackHome: 'Business Highlights Home Page',
      loading: 'Loading Business Highlights...',
      empty: 'No Business Highlights available at this time.',
      error: 'No Business Highlights available right now.',
      nounPlural: 'business highlights',
      nounSingular: 'Business Highlight',
      backArchive: 'Back to All Business Highlights',
      searchPlaceholder: 'Search business highlights by title, business, or keyword...',
      emailSubjectPrefix: 'Business Highlight: ',
      emailIntro: 'shared a Business Highlight with you from The  Valley News:'
    },
    'business-news': {
      file: 'ovn-business-news.json',
      displayName: 'Business News',
      group: 'Business',
      hashPrefix: 'biznews:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_BIZ_NEWS_MAX_ITEMS',
      portrait: false,
      signoff: false,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Business News Archive Page',
      trackHome: 'Business News Home Page',
      loading: 'Loading Business News...',
      empty: 'No Business News available at this time.',
      error: 'No Business News available right now.',
      nounPlural: 'business news articles',
      nounSingular: 'Business News Article',
      backArchive: 'Back to All Business News',
      searchPlaceholder: 'Search business news by headline, author, or keyword...',
      emailSubjectPrefix: 'Business News: ',
      emailIntro: 'shared a Business News article with you from The  Valley News:'
    },
    council: {
      file: 'ovn-councilcorner.json',
      displayName: 'Council Corner',
      group: 'City',
      hashPrefix: 'council:',
      defaultHomeMax: 1,
      legacyMaxVar: 'OVN_COUNCIL_MAX_ITEMS',
      portrait: true,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Council Archive Page',
      trackHome: 'Council Home Page',
      loading: 'Loading Council Corner...',
      empty: 'No Council Corner updates available at this time.',
      error: 'No Council Corner updates available right now.',
      nounPlural: 'updates',
      nounSingular: 'Council Corner',
      backArchive: 'Back to All Updates',
      searchPlaceholder: 'Search updates by headline, date, or keyword...',
      emailSubjectPrefix: 'Council Corner: ',
      emailIntro: 'shared a Council Corner update with you from The  Valley News:'
    },
    mayor: {
      file: 'ovn-mayorsmessage.json',
      displayName: "Mayor's Message",
      group: 'City',
      hashPrefix: 'mayor:',
      defaultHomeMax: 1,
      legacyMaxVar: 'OVN_MAYOR_MAX_ITEMS',
      portrait: true,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Mayor Archive Page',
      trackHome: 'Mayor Home Page',
      loading: "Loading Mayor's Messages...",
      empty: "No Mayor's Messages available at this time.",
      error: "No Mayor's Messages available right now.",
      nounPlural: 'messages',
      nounSingular: "Mayor's Message",
      backArchive: 'Back to All Messages',
      searchPlaceholder: 'Search messages by headline, date, or keyword...',
      emailSubjectPrefix: "Mayor's Message: ",
      emailIntro: "shared a Mayor's Message with you from The  Valley News:"
    },
    hmayor: {
      file: 'ovn-huntsvillemayor.json',
      displayName: "Huntsville Mayor's Message",
      group: 'City',
      hashPrefix: 'hmayor:',
      defaultHomeMax: 1,
      legacyMaxVar: 'OVN_HMAYOR_MAX_ITEMS',
      portrait: true,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Huntsville Mayor Archive Page',
      trackHome: 'Huntsville Mayor Home Page',
      loading: "Loading Huntsville Mayor's Messages...",
      empty: "No Huntsville Mayor's Messages available at this time.",
      error: "No Huntsville Mayor's Messages available right now.",
      nounPlural: 'messages',
      nounSingular: "Huntsville Mayor's Message",
      backArchive: 'Back to All Messages',
      searchPlaceholder: 'Search messages by headline, date, or keyword...',
      emailSubjectPrefix: "Huntsville Mayor's Message: ",
      emailIntro: "shared a Huntsville Mayor's Message with you from The  Valley News:"
    },
    ovcgen: {
      file: 'ovn-ogden-valley-news.json',
      displayName: 'OVC News',
      group: 'City',
      hashPrefix: 'ovcgen:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_OVCGEN_MAX_ITEMS',
      portrait: false,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'OVC News Archive Page',
      trackHome: 'OVC News Home Page',
      loading: 'Loading OVC News...',
      empty: 'No OVC News articles available at this time.',
      error: 'No OVC News articles available right now.',
      nounPlural: 'articles',
      nounSingular: 'OVC News',
      backArchive: 'Back to All Articles',
      searchPlaceholder: 'Search articles by headline, date, or keyword...',
      emailSubjectPrefix: 'OVC News: ',
      emailIntro: 'shared an OVC News article with you from The Ogden Valley News:'
    },
    huntsvillenews: {
      file: 'ovn-huntsville-news.json',
      displayName: 'Huntsville News',
      group: 'City',
      hashPrefix: 'huntsvillenews:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_HUNTSVILLENEWS_MAX_ITEMS',
      portrait: false,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Huntsville News Archive Page',
      trackHome: 'Huntsville News Home Page',
      loading: 'Loading Huntsville News...',
      empty: 'No Huntsville News articles available at this time.',
      error: 'No Huntsville News articles available right now.',
      nounPlural: 'articles',
      nounSingular: 'Huntsville News',
      backArchive: 'Back to All Articles',
      searchPlaceholder: 'Search Huntsville News by headline, date, or keyword...',
      emailSubjectPrefix: 'Huntsville News: ',
      emailIntro: 'shared a Huntsville News article with you from The Ogden Valley News:'
    },
    county: {
      file: 'ovn-county.json',
      displayName: 'County News',
      group: 'County',
      hashPrefix: 'county:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_COUNTY_MAX_ITEMS',
      portrait: false,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'County Archive Page',
      trackHome: 'County Home Page',
      loading: 'Loading County News...',
      empty: 'No County articles available at this time.',
      error: 'No County articles available right now.',
      nounPlural: 'articles',
      nounSingular: 'County Article',
      backArchive: 'Back to All County Articles',
      searchPlaceholder: 'Search county articles by headline, date, or keyword...',
      emailSubjectPrefix: 'County News: ',
      emailIntro: 'shared a County News article with you from The Ogden Valley News:'
    },
    state: {
      file: 'ovn-state.json',
      displayName: 'State News',
      group: 'State',
      hashPrefix: 'state:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_STATE_MAX_ITEMS',
      portrait: false,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'State Archive Page',
      trackHome: 'State Home Page',
      loading: 'Loading State News...',
      empty: 'No State articles available at this time.',
      error: 'No State articles available right now.',
      nounPlural: 'articles',
      nounSingular: 'State Article',
      backArchive: 'Back to All State Articles',
      searchPlaceholder: 'Search state articles by headline, date, or keyword...',
      emailSubjectPrefix: 'State News: ',
      emailIntro: 'shared a State News article with you from The Ogden Valley News:'
    },
    nation: {
      file: 'ovn-nation.json',
      displayName: 'National News',
      group: 'Nation',
      hashPrefix: 'nation:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_NATION_MAX_ITEMS',
      portrait: false,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Nation Archive Page',
      trackHome: 'Nation Home Page',
      loading: 'Loading National News...',
      empty: 'No National articles available at this time.',
      error: 'No National articles available right now.',
      nounPlural: 'articles',
      nounSingular: 'National Article',
      backArchive: 'Back to All National Articles',
      searchPlaceholder: 'Search national articles by headline, date, or keyword...',
      emailSubjectPrefix: 'National News: ',
      emailIntro: 'shared a National News article with you from The Ogden Valley News:'
    },
    letters: {
      file: 'ovn-letters.json',
      displayName: 'Letters to the Editor',
      group: 'Opinion',
      hashPrefix: 'letter:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_LETTERS_MAX_ITEMS',
      portrait: true,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Letters Archive Page',
      trackHome: 'Letters Home Page',
      loading: 'Loading Letters to the Editor...',
      empty: 'No Letters to the Editor available at this time.',
      error: 'No Letters to the Editor available right now.',
      nounPlural: 'letters',
      nounSingular: 'Letter to the Editor',
      backArchive: 'Back to All Letters',
      searchPlaceholder: 'Search letters by headline, author, or keyword...',
      emailSubjectPrefix: 'Letter to the Editor: ',
      emailIntro: 'shared a Letter to the Editor with you from The Ogden Valley News:'
    },
    commentaries: {
      file: 'ovn-commentaries.json',
      displayName: 'Guest Commentaries',
      group: 'Opinion',
      hashPrefix: 'commentary:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_COMMENTARIES_MAX_ITEMS',
      portrait: true,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Commentaries Archive Page',
      trackHome: 'Commentaries Home Page',
      loading: 'Loading Guest Commentaries...',
      empty: 'No Guest Commentaries available at this time.',
      error: 'No Guest Commentaries available right now.',
      nounPlural: 'commentaries',
      nounSingular: 'Guest Commentary',
      backArchive: 'Back to All Commentaries',
      searchPlaceholder: 'Search commentaries by headline, author, or keyword...',
      emailSubjectPrefix: 'Guest Commentary: ',
      emailIntro: 'shared a Guest Commentary with you from The Ogden Valley News:'
    },
    editorials: {
      file: 'ovn-editorials.json',
      displayName: 'Editorials',
      group: 'Opinion',
      hashPrefix: 'editorial:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_EDITORIALS_MAX_ITEMS',
      portrait: true,
      signoff: true,
      flipbook: false,
      isObituary: false,
      trackArchive: 'Editorial Archive Page',
      trackHome: 'Editorial Home Page',
      loading: 'Loading Editorials...',
      empty: 'No Editorials available at this time.',
      error: 'No Editorials available right now.',
      nounPlural: 'editorials',
      nounSingular: 'Editorial',
      backArchive: 'Back to All Editorials',
      searchPlaceholder: 'Search editorials by headline, date, or keyword...',
      emailSubjectPrefix: 'Editorial: ',
      emailIntro: 'shared an Editorial with you from The Ogden Valley News:'
    },
    history: {
      file: 'ovn-history.json',
      displayName: 'Historical Articles',
      group: 'History',
      hashPrefix: 'history:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_HISTORY_MAX_ITEMS',
      portrait: false,
      signoff: false,
      flipbook: true,
      isObituary: false,
      trackArchive: 'Historical Archive Page',
      trackHome: 'Historical Home Page',
      loading: 'Loading Historical Articles...',
      empty: 'No historical articles available at this time.',
      error: 'No historical articles available right now.',
      nounPlural: 'entries',
      nounSingular: 'Historical Article',
      backArchive: 'Back to All Historical Articles',
      searchPlaceholder: 'Search historical articles by title, source, or keyword...',
      emailSubjectPrefix: '',
      emailIntro: 'shared a historical article with you from The Ogden Valley News:'
    },
    obituaries: {
      file: 'ovn-obituaries.json',
      displayName: 'Obituaries',
      group: 'Obituaries',
      hashPrefix: 'obit:',
      defaultHomeMax: 3,
      legacyMaxVar: 'OVN_OBITS_MAX_ITEMS',
      portrait: true,
      signoff: false,
      flipbook: false,
      isObituary: true,
      trackArchive: 'Obituaries Archive Page',
      trackHome: 'Obituaries Home Page',
      loading: 'Loading Obituaries...',
      empty: 'No obituaries available at this time.',
      error: 'No obituaries available right now.',
      nounPlural: 'obituaries',
      nounSingular: 'Obituary',
      backArchive: 'Back to All Obituaries',
      searchPlaceholder: 'Search obituaries by name, hometown, or keyword...',
      emailSubjectPrefix: 'Obituary: ',
      emailIntro: 'shared an obituary with you from The Ogden Valley News:'
    },
    events: {
      file: 'ovn-events.json',
      displayName: 'Calendar of Events',
      group: 'Events',
      kind: 'events',
      defaultHomeMax: 5,
      legacyMaxVar: 'OVN_EVENTS_MAX_ITEMS',
      loadingArchive: 'Loading Events...',
      loadingHome: 'Loading Upcoming Events...',
      emptyHome: 'No upcoming events at this time.',
      errorArchive: 'No events available right now.',
      errorHome: 'No upcoming events available right now.',
      searchPlaceholder: 'Search events by date, location, or keyword...',
      emailSubjectPrefix: 'Event: ',
      emailIntro: 'shared a community event with you from The Ogden Valley News:'
    },
    galleries: {
      file: 'ovn-galleries.json',
      displayName: 'Photo Galleries',
      group: 'Galleries',
      kind: 'galleries',
      hashPrefix: 'gallery:',
      defaultHomeMax: 6,
      legacyMaxVar: 'OVN_GALLERIES_MAX_ITEMS',
      trackArchive: 'Photo Galleries Hub',
      trackHome: 'Photo Galleries Home',
      loading: 'Loading Photo Galleries...',
      empty: 'No photo galleries available at this time.',
      error: 'No photo galleries available right now.',
      nounPlural: 'galleries',
      nounSingular: 'Photo Gallery',
      backArchive: 'Back to All Photo Galleries',
      searchPlaceholder: 'Search photo galleries by title, category, or photo caption...',
      emailSubjectPrefix: 'Photo Gallery: ',
      emailIntro: 'shared a photo gallery with you from The Ogden Valley News:'
    }
  };

  var ALL_PREFIXES = [GLOBAL_HASH_PREFIX];
  Object.keys(SECTIONS).forEach(function(k) {
    if (SECTIONS[k].hashPrefix) ALL_PREFIXES.push(SECTIONS[k].hashPrefix);
  });

  var memSearchCache = null;

  /* ---------- Smart Card Thumbnail Fit (Cover vs. Scale-Down) ---------- */
  function fitThumb(img) {
    if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return;
    var w = img.clientWidth;
    var h = img.clientHeight;
    if (!w || !h) return;
    var isSmaller = img.naturalWidth < w || img.naturalHeight < h;
    img.classList.toggle('ovn-thumb-fit', isSmaller);
  }

  function bindThumbFits(root) {
    var scope = root || document;
    if (!scope.querySelectorAll) return;
    scope.querySelectorAll('.ovn-thumb').forEach(function(img) {
      if (!img.dataset.ovnFitBound) {
        img.dataset.ovnFitBound = '1';
        img.addEventListener('load', function() { fitThumb(img); });
      }
      fitThumb(img);
    });
  }

  window.addEventListener('resize', function() { bindThumbFits(document); });
  window.addEventListener('load', function() { bindThumbFits(document); });

  /* ---------- Shared Utilities ---------- */
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function applyInlineStyleTags(str) {
    var s = str;
    for (var pass = 0; pass < 8; pass++) {
      var before = s;
      s = s.replace(/\[sup\]((?:(?!\[\/?sup\])[\s\S])*?)\[\/sup\]/gi, '<sup>$1</sup>');
      s = s.replace(/\[sub\]((?:(?!\[\/?sub\])[\s\S])*?)\[\/sub\]/gi, '<sub>$1</sub>');
      s = s.replace(/\[font=([a-z0-9_-]+)\]((?:(?!\[\/?font\b)[\s\S])*?)\[\/font\]/gi, function(m, fn, tx) {
        var fam = OVN_FONT_STACKS[fn.toLowerCase()];
        return fam ? '<span style="font-family:' + escapeHtml(fam) + ';">' + tx + '</span>' : tx;
      });
      s = s.replace(/\[size=(\d{1,2})(?:px)?\]((?:(?!\[\/?size\b)[\s\S])*?)\[\/size\]/gi, function(m, sz, tx) {
        var n = Math.max(8, Math.min(72, parseInt(sz, 10) || 18));
        return '<span style="font-size:' + n + 'px;line-height:1.25;">' + tx + '</span>';
      });
      s = s.replace(/\[color=(#[0-9a-f]{3,6})\]((?:(?!\[\/?color\b)[\s\S])*?)\[\/color\]/gi, function(m, col, tx) {
        return '<span style="color:' + col.toLowerCase() + ';">' + tx + '</span>';
      });
      if (s === before) break;
    }
    return s;
  }

  function linkify(str, includeBareDomains) {
    var tokens = [];
    function stash(htmlStr) {
      var id = '@@OVNLNK' + tokens.length + '@@';
      tokens.push(htmlStr);
      return id;
    }
    var escaped = escapeHtml(str);

    // 1. Markdown links: [Label](https://..., mailto:..., /page, #hash)
    escaped = escaped.replace(/\[([^\[\]\n]+?)\]\(([^\)\s]+)\)/g, function(m, label, rawHref) {
      var href = rawHref.replace(/&amp;/g, '&');
      var isExt = /^https?:\/\//i.test(href);
      var isSafe = isExt || /^mailto:/i.test(href) || href.charAt(0) === '/' || href.charAt(0) === '#';
      if (!isSafe) return m;
      var target = isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
      return stash('<a href="' + escapeHtml(href) + '"' + target + ' style="color:#0056b3;text-decoration:underline;word-break:break-word;">' + label + '</a>');
    });

    // 2. Plain URLs, emails, and (for Events) bare domains like example.org
    if (includeBareDomains) {
      escaped = escaped.replace(
        /\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b|(https?:\/\/[^\s<]+?)([.,!?;:)\]]*(?=\s|$))|\b((?:www\.)?[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.(?:com|org|gov|edu|net|us)(?:\/[^\s<]*)?)([.,!?;:)\]]*(?=\s|$))/gi,
        function(match, email, url, urlPunct, domain, domPunct) {
          if (email) {
            return stash('<a href="mailto:' + email + '" style="color:#0056b3;text-decoration:underline;word-break:break-word;">' + email + '</a>');
          }
          if (url) {
            return stash('<a href="' + url + '" target="_blank" rel="noopener noreferrer" style="color:#0056b3;text-decoration:underline;word-break:break-word;">' + url + '</a>') + (urlPunct || '');
          }
          if (domain) {
            return stash('<a href="https://' + domain + '" target="_blank" rel="noopener noreferrer" style="color:#0056b3;text-decoration:underline;word-break:break-word;">' + domain + '</a>') + (domPunct || '');
          }
          return match;
        }
      );
    } else {
      escaped = escaped.replace(
        /(https?:\/\/[^\s<]+?)([.,!?;:)\]]*(?=\s|$))|\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,
        function(match, url, punct, email) {
          if (url) {
            return stash('<a href="' + url + '" target="_blank" rel="noopener noreferrer" style="color:#0056b3;text-decoration:underline;word-break:break-word;">' + url + '</a>') + (punct || '');
          }
          return stash('<a href="mailto:' + email + '" style="color:#0056b3;text-decoration:underline;word-break:break-word;">' + email + '</a>');
        }
      );
    }

    // 3. Bold, Underline, Italic & v20 Inline Typography (Font, Size, Color, Sup, Sub)
    escaped = escaped.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/__([^_\n]+?)__/g, '<u>$1</u>');
    escaped = escaped.replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
    escaped = applyInlineStyleTags(escaped);

    // 4. Restore stashed links
    return escaped.replace(/@@OVNLNK(\d+)@@/g, function(m, idx) {
      return tokens[parseInt(idx, 10)] || m;
    });
  }

  function parseTableRow(line) {
    var s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    var safe = s.replace(/\\\|/g, '@@OVNPIPE@@');
    return safe.split('|').map(function(c) {
      return c.replace(/@@OVNPIPE@@/g, '|').trim();
    });
  }

  function isTableSep(line) {
    return /^\|?[\s:\-|]+\|?$/.test(line.trim()) && line.indexOf('-') !== -1;
  }

  function renderTable(rows, includeBareDomains) {
    if (!rows.length) return '';
    var hasHeader = rows.length >= 2 && isTableSep(rows[1]);
    var html = '<div class="ovn-table-wrap"><table class="ovn-table">';
    var bodyStart = 0;
    if (hasHeader) {
      var hCells = parseTableRow(rows[0]);
      if (hCells.some(function(c) { return c !== ''; })) {
        html += '<thead><tr>' + hCells.map(function(c) { return '<th>' + linkify(c, includeBareDomains) + '</th>'; }).join('') + '</tr></thead>';
      }
      bodyStart = 2;
    }
    html += '<tbody>';
    for (var i = bodyStart; i < rows.length; i++) {
      if (isTableSep(rows[i])) continue;
      var cells = parseTableRow(rows[i]);
      html += '<tr>' + cells.map(function(c) { return '<td>' + linkify(c, includeBareDomains) + '</td>'; }).join('') + '</tr>';
    }
    html += '</tbody></table></div>';
    return html;
  }

  function countLeadingSpaces(line) {
    var n = 0;
    for (var i = 0; i < line.length; i++) {
      if (line[i] === ' ') n++;
      else if (line[i] === '\t') n += 2;
      else break;
    }
    return n;
  }

  function parseIndentToSteps(raw) {
    var m = String(raw || '').trim().match(/^(\d+(?:\.\d+)?)\s*(in|px)?$/i);
    if (!m) return 0;
    var val = parseFloat(m[1]);
    var unit = (m[2] || 'in').toLowerCase();
    var steps = unit === 'px' ? Math.round(val / 24) : Math.round(val / 0.25);
    return Math.max(0, Math.min(12, isNaN(steps) ? 0 : steps));
  }

  function peelLineModifiers(trimmed) {
    var out = { gap: null, indent: 0, bullet: null, align: null, text: trimmed };
    while (true) {
      var gm = out.text.match(/^\[GAP:\s*(\d+)(?:px)?\]\s*([\s\S]*)$/i);
      if (gm) {
        out.gap = Math.max(0, Math.min(120, parseInt(gm[1], 10)));
        out.text = gm[2];
        continue;
      }
      var im = out.text.match(/^\[INDENT:\s*([^\]]+)\]\s*([\s\S]*)$/i);
      if (im) {
        out.indent = parseIndentToSteps(im[1]);
        out.text = im[2];
        continue;
      }
      var am = out.text.match(/^\[ALIGN:\s*(left|center|right|justify)\]\s*([\s\S]*)$/i);
      if (am) {
        out.align = am[1].toLowerCase();
        out.text = am[2];
        continue;
      }
      var bm = out.text.match(/^\[BULLET:\s*(disc|circle|square|dash|diamond|arrow|check|star)\]\s*([\s\S]*)$/i);
      if (bm) {
        out.bullet = bm[1].toLowerCase();
        out.text = bm[2];
        continue;
      }
      break;
    }
    return out;
  }

  function isOrderedLineAtDepth(trimmed, depth) {
    return depth >= 2 ? /^(?:\d+|[a-z]{1,2}|[ivxlcdm]{1,5})\.\s+/.test(trimmed) : /^\d+\.\s+/.test(trimmed);
  }

  function stripOrderedMarker(trimmed) {
    return trimmed.replace(/^(?:\d+|[a-z]{1,2}|[ivxlcdm]{1,5})\.\s+/, '');
  }

  function createListWriter() {
    var stack = [];
    return {
      inOl: function() { return stack.length > 0 && stack[0].tag === 'ol'; },
      closeTop: function() {
        var top = stack.pop();
        if (!top) return '';
        return (top.liOpen ? '</li>' : '') + '</' + top.tag + '>';
      },
      closeAll: function() {
        var out = '';
        while (stack.length) out += this.closeTop();
        return out;
      },
      addItem: function(tag, depth, contentHtml, bulletStyle, indentSteps) {
        var out = '';
        while (stack.length > depth) out += this.closeTop();
        if (stack.length === depth && stack[depth - 1].tag !== tag) out += this.closeTop();
        if (stack.length === depth && tag === 'ul' && bulletStyle && stack[depth - 1].bullet !== bulletStyle) {
          out += this.closeTop();
        }
        while (stack.length < depth - 1) {
          out += '<' + tag + '><li>';
          stack.push({ tag: tag, liOpen: true, bullet: null });
        }
        if (stack.length < depth) {
          var cls = [];
          if (tag === 'ul' && bulletStyle) cls.push('ovn-b-' + bulletStyle);
          if (indentSteps && indentSteps > 0) cls.push('ovn-indent-' + indentSteps);
          var attr = cls.length ? (' class="' + cls.join(' ') + '"') : '';
          out += '<' + tag + attr + '>';
          stack.push({ tag: tag, liOpen: false, bullet: bulletStyle || null });
        }
        var cur = stack[depth - 1];
        if (cur.liOpen) out += '</li>';
        out += '<li>' + contentHtml;
        cur.liOpen = true;
        return out;
      }
    };
  }

  function renderEventText(str) {
    if (!str) return '';
    var lines = String(str).split(/\r?\n/);
    var html = '';
    var lw = createListWriter();
    var tableBuf = [];
    var pendingListMods = {};
    var needBreakBeforeText = false;

    function closeList() {
      var closed = lw.closeAll();
      if (closed) { html += closed; needBreakBeforeText = false; }
    }
    function flushTable() {
      if (tableBuf.length) {
        html += renderTable(tableBuf, true);
        tableBuf = [];
        needBreakBeforeText = false;
      }
    }

    lines.forEach(function(line) {
      var trimmed = line.trim();
      if (!trimmed) { flushTable(); closeList(); pendingListMods = {}; return; }
      if (trimmed.charAt(0) === '|' && trimmed.charAt(trimmed.length - 1) === '|' && trimmed.indexOf('|', 1) !== -1) {
        closeList();
        pendingListMods = {};
        tableBuf.push(trimmed);
        return;
      }
      flushTable();

      var depth = Math.min(8, Math.floor(countLeadingSpaces(line) / 2) + 1);
      var pm = peelLineModifiers(trimmed);

      if (!pm.text && (pm.bullet || pm.indent > 0)) {
        pendingListMods[depth] = { bullet: pm.bullet, indent: pm.indent };
        return;
      }

      var pend = pendingListMods[depth] || {};
      delete pendingListMods[depth];
      var useBullet = pm.bullet || pend.bullet || null;
      var useIndent = pm.indent || pend.indent || 0;
      var tx = pm.text;

      if (/^[-*•]\s+/.test(tx)) {
        html += lw.addItem('ul', depth, linkify(tx.replace(/^[-*•]\s+/, ''), true), useBullet, useIndent);
      } else if (isOrderedLineAtDepth(tx, depth)) {
        html += lw.addItem('ol', depth, linkify(stripOrderedMarker(tx), true), null, useIndent);
      } else {
        closeList();
        var cls = [];
        if (useIndent > 0) cls.push('ovn-indent-' + useIndent);
        if (pm.align && pm.align !== 'left') cls.push('ovn-p-' + pm.align);
        if (cls.length) {
          html += '<div class="' + cls.join(' ') + '">' + linkify(tx, true) + '</div>';
          needBreakBeforeText = false;
        } else {
          if (needBreakBeforeText) html += '<br>';
          html += linkify(tx, true);
          needBreakBeforeText = true;
        }
      }
    });
    closeList();
    flushTable();
    return html;
  }

  function getTodayIso() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function stripMarkdownToPlain(paragraphs) {
    if (!paragraphs || !paragraphs.length) return '';
    return paragraphs.map(function(b) {
      var s = String(b || '').trim();
      if (/^\|.*\|$/.test(s.split(/\r?\n/)[0] || '')) {
        return s.split(/\r?\n/).filter(function(ln) { return !isTableSep(ln); }).join(' ').replace(/\|/g, ' ');
      }
      return s;
    }).join(' ')
      .replace(/\[(IMAGE|SLIDESHOW|GAP|INDENT|BULLET|ALIGN)[^\]]*\]/gi, '')
      .replace(/\[\/?(?:sup|sub|font(?:=[^\]]+)?|size(?:=[^\]]+)?|color(?:=[^\]]+)?)\]/gi, '')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
      .replace(/(^|\s)[-*•]\s+/g, ' ')
      .replace(/\*\*|\*|__/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getExcerpt(paragraphs) {
    if (!paragraphs || !paragraphs.length) return '';
    var text = paragraphs.map(function(b) {
      var s = String(b || '').trim();
      if (/^\|.*\|$/.test(s.split(/\r?\n/)[0] || '')) return '';
      return s;
    }).join(' ')
      .replace(/\[(IMAGE|SLIDESHOW|GAP|INDENT|BULLET|ALIGN)[^\]]*\]/gi, '')
      .replace(/\[\/?(?:sup|sub|font(?:=[^\]]+)?|size(?:=[^\]]+)?|color(?:=[^\]]+)?)\]/gi, '')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
      .replace(/(^|\s)[-*•]\s+/g, ' ')
      .replace(/\*\*|\*|__/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return text.length > 200 ? text.substring(0, 200).trim() + '...' : text;
  }

  function getThumbStyleAttr(item, feedThumbWidth) {
    var raw = (item && item.thumb_width != null && item.thumb_width !== '') ? item.thumb_width : feedThumbWidth;
    if (raw == null || raw === '') return '';
    var w = parseInt(raw, 10);
    if (isNaN(w) || w <= 0 || w === 150) return '';
    w = Math.max(60, Math.min(480, w));
    var h = Math.max(45, Math.round(w * 112 / 150));
    return ' style="--ovn-thumb-w:' + w + 'px;--ovn-thumb-h:' + h + 'px;"';
  }

  function getItemTitle(cfg, item) {
    if (cfg.kind === 'events') return item._evTitle || item.date_label || item.label || 'Community Event';
    if (cfg.kind === 'galleries') return item.title || 'Photo Gallery';
    return cfg.isObituary ? (item.name || '') : (item.title || '');
  }

  function isGallerySectionItem(p) {
    return Boolean(p && p.type === 'section');
  }

  function countGalleryPhotos(photos) {
    if (!Array.isArray(photos)) return 0;
    var n = 0;
    for (var i = 0; i < photos.length; i++) {
      if (photos[i] && !isGallerySectionItem(photos[i]) && photos[i].url) n++;
    }
    return n;
  }

  function getGalleryCover(item) {
    if (!item) return '';
    if (item.cover && String(item.cover).trim()) return String(item.cover).trim();
    if (Array.isArray(item.photos)) {
      for (var i = 0; i < item.photos.length; i++) {
        var p = item.photos[i];
        if (p && !isGallerySectionItem(p) && p.url) return String(p.url).trim();
      }
    }
    return '';
  }

  function buildGalleryBodyHtml(item, title, galleryOut, uidPrefix) {
    var rawEntries = Array.isArray(item.photos) ? item.photos : [];
    var descHtml = item.description
      ? '<p class="ovn-gal-desc">' + linkify(item.description, false) + '</p>'
      : '';

    // Group entries into sections: [{ title: string|null, anchorId: string, photos: [...] }]
    var groups = [];
    var curGroup = { title: null, anchorId: '', photos: [] };
    var secIdx = 0;

    rawEntries.forEach(function(entry) {
      if (!entry || typeof entry !== 'object') return;
      if (isGallerySectionItem(entry)) {
        var st = String(entry.title || '').trim();
        if (st) {
          if (curGroup.title !== null || curGroup.photos.length > 0) groups.push(curGroup);
          secIdx++;
          curGroup = { title: st, anchorId: (uidPrefix || 'gsec') + '-' + secIdx, photos: [] };
        }
        return;
      }
      if (entry.url && String(entry.url).trim()) {
        curGroup.photos.push(entry);
      }
    });
    if (curGroup.title !== null || curGroup.photos.length > 0) groups.push(curGroup);

    var totalReal = groups.reduce(function(s, g) { return s + g.photos.length; }, 0);
    if (!totalReal) {
      return descHtml + '<div class="ovn-status">No photos in this gallery yet.</div>';
    }

    var namedGroups = groups.filter(function(g) { return g.title && g.photos.length > 0; });
    var jumpHtml = '';
    if (namedGroups.length >= 2) {
      jumpHtml =
        '<div class="ovn-gal-jump-bar">' +
          '<span class="ovn-gal-jump-lbl">Jump to:</span>' +
          namedGroups.map(function(g) {
            return '<button type="button" class="ovn-gal-jump-pill" data-jump-target="' + escapeHtml(g.anchorId) + '">' +
              escapeHtml(g.title) + ' (' + g.photos.length + ')' +
            '</button>';
          }).join('') +
        '</div>';
    }

    var bodyParts = [];
    groups.forEach(function(g, gi) {
      if (!g.photos.length) return;
      if (g.title) {
        bodyParts.push(
          '<div class="ovn-gal-sec-heading" id="' + escapeHtml(g.anchorId) + '">' +
            '<span class="ovn-gal-sec-title">' + escapeHtml(g.title) + '</span>' +
            '<span class="ovn-gal-sec-right">' +
              '<span class="ovn-gal-sec-count">' + g.photos.length + (g.photos.length === 1 ? ' photo' : ' photos') + '</span>' +
              (gi > 0 ? '<button type="button" class="ovn-gal-sec-top" data-jump-top="1">&uarr; Top</button>' : '') +
            '</span>' +
          '</div>'
        );
      }
      var tilesHtml = g.photos.map(function(ph) {
        var pIdx = galleryOut.length;
        var capStr = ph.caption || '';
        var credStr = ph.credit || '';
        if (g.title && !credStr) {
          credStr = g.title;
        }
        galleryOut.push({ url: ph.url, caption: capStr, credit: credStr });
        var hasMeta = Boolean((capStr && capStr.trim()) || (ph.credit && ph.credit.trim()));
        return '<figure class="ovn-gal-tile" data-lb-idx="' + pIdx + '">' +
                 '<div class="ovn-gal-tile-imgwrap">' +
                   '<img src="' + escapeHtml(ph.url) + '" alt="' + escapeHtml(capStr || g.title || title) + '" loading="lazy" />' +
                 '</div>' +
                 (hasMeta
                   ? '<figcaption class="ovn-gal-tile-cap">' +
                       (capStr ? escapeHtml(capStr) : '') +
                       (ph.credit ? '<span class="ovn-gal-tile-credit">' + escapeHtml(ph.credit) + '</span>' : '') +
                     '</figcaption>'
                   : '') +
               '</figure>';
      }).join('');
      bodyParts.push('<div class="ovn-gal-photo-grid">' + tilesHtml + '</div>');
    });

    return descHtml + jumpHtml + bodyParts.join('');
  }

  function wireGalleryJumpButtons(rootEl, scrollContainer) {
    rootEl.querySelectorAll('.ovn-gal-jump-pill[data-jump-target]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var tid = this.getAttribute('data-jump-target');
        var target = rootEl.querySelector('#' + tid);
        if (!target) return;
        if (scrollContainer && scrollContainer !== window) {
          var topOff = target.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top + scrollContainer.scrollTop - 16;
          scrollContainer.scrollTo({ top: Math.max(0, topOff), behavior: 'smooth' });
        } else {
          var y = target.getBoundingClientRect().top + window.pageYOffset - EVENTS_SCROLL_OFFSET;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
      });
    });
    rootEl.querySelectorAll('.ovn-gal-sec-top[data-jump-top]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (scrollContainer && scrollContainer !== window) {
          scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          var y = rootEl.getBoundingClientRect().top + window.pageYOffset - EVENTS_SCROLL_OFFSET;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
      });
    });
  }

  function formatItemMeta(cfg, item) {
    var parts = [];
    if (cfg.kind === 'events') {
      if (item._evSubLabel) parts.push(item._evSubLabel);
      if (item.date_label) parts.push(item.date_label);
      else if (item.label) parts.push(item.label);
      return parts.join(' \u2022 ');
    }
    if (cfg.kind === 'galleries') {
      if (item.category) parts.push(item.category);
      if (item.date) parts.push(item.date);
      var pCount = countGalleryPhotos(item.photos);
      parts.push(pCount + (pCount === 1 ? ' photo' : ' photos'));
      return parts.join(' \u2022 ');
    }
    if (cfg.isObituary) {
      if (item.location) parts.push(item.location);
      if (item.date) parts.push('Published ' + item.date);
    } else {
      if (item.author) parts.push(item.location ? item.author + ' (' + item.location + ')' : item.author);
      else if (item.location) parts.push(item.location);
      if (item.date) parts.push(item.date);
      if (cfg.flipbook && item.flipbook_pages && item.flipbook_pages.length) {
        parts.push(item.flipbook_pages.length + ' pages');
      }
    }
    return parts.join(' \u2022 ');
  }

  function hasAnyKnownPrefix(hash) {
    for (var i = 0; i < ALL_PREFIXES.length; i++) {
      if (hash.indexOf(ALL_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  /* ---------- Shared Reader, Lightbox, Slideshow, Flipbook & Share Controller ---------- */
  function createReaderController(container) {
    var currentGallery = [];
    var slideshowCounter = 0;
    var activeFlipbookCleanup = null;

    function openLightbox(gallery, startIndex) {
      var existing = container.querySelector('.ovn-lightbox');
      if (existing) existing.remove();
      if (!gallery || !gallery.length) return;

      var idx = startIndex || 0;
      var lb = document.createElement('div');
      lb.className = 'ovn-lightbox';
      lb.innerHTML =
        (gallery.length > 1 ? '<div class="ovn-lb-counter"></div>' : '') +
        '<button type="button" class="ovn-lb-close" aria-label="Close">&times;</button>' +
        (gallery.length > 1 ? '<button type="button" class="ovn-lb-nav ovn-lb-prev" aria-label="Previous">&#10094;</button>' : '') +
        '<img class="ovn-lb-img" src="" alt="" />' +
        '<div class="ovn-lb-cap"></div>' +
        '<div class="ovn-lb-credit"></div>' +
        (gallery.length > 1 ? '<button type="button" class="ovn-lb-nav ovn-lb-next" aria-label="Next">&#10095;</button>' : '');

      container.appendChild(lb);
      var imgEl = lb.querySelector('.ovn-lb-img');
      var capEl = lb.querySelector('.ovn-lb-cap');
      var credEl = lb.querySelector('.ovn-lb-credit');
      var cntEl = lb.querySelector('.ovn-lb-counter');

      function show(i) {
        idx = (i + gallery.length) % gallery.length;
        var g = gallery[idx] || {};
        imgEl.src = g.url || '';
        imgEl.alt = g.caption || '';
        capEl.textContent = g.caption || '';
        capEl.style.display = g.caption ? 'block' : 'none';
        credEl.textContent = g.credit || '';
        credEl.style.display = g.credit ? 'block' : 'none';
        if (cntEl) cntEl.textContent = (idx + 1) + ' / ' + gallery.length;
      }
      show(idx);

      var touchStartX = null;
      lb.addEventListener('touchstart', function(e) {
        if (e.touches && e.touches.length === 1) touchStartX = e.touches[0].clientX;
      }, { passive: true });
      lb.addEventListener('touchend', function(e) {
        if (touchStartX === null || gallery.length <= 1 || !e.changedTouches || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(dx) > 45) show(dx < 0 ? idx + 1 : idx - 1);
      }, { passive: true });

      function close() { lb.remove(); document.removeEventListener('keydown', onKey); }
      function onKey(e) {
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft' && gallery.length > 1) show(idx - 1);
        if (e.key === 'ArrowRight' && gallery.length > 1) show(idx + 1);
      }

      lb.querySelector('.ovn-lb-close').addEventListener('click', close);
      lb.addEventListener('click', function(e) { if (e.target === lb) close(); });
      if (gallery.length > 1) {
        var prevBtn = lb.querySelector('.ovn-lb-prev');
        var nextBtn = lb.querySelector('.ovn-lb-next');
        if (prevBtn) {
          prevBtn.addEventListener('click', function(e) { e.preventDefault(); e.stopPropagation(); show(idx - 1); });
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', function(e) { e.preventDefault(); e.stopPropagation(); show(idx + 1); });
        }
      }
      document.addEventListener('keydown', onKey);
    }

    function renderBody(paragraphs, slideshowsOut) {
      var html = '';
      var lw = createListWriter();
      var tableBuf = [];
      var pendingListMods = {};
      function closeList() { html += lw.closeAll(); }
      function flushTable() { if (tableBuf.length) { html += renderTable(tableBuf, false); tableBuf = []; } }

      (paragraphs || []).forEach(function(block) {
        pendingListMods = {};
        var lines = String(block).split(/\r?\n/);
        lines.forEach(function(line) {
          var trimmed = line.trim();
          if (!trimmed) { flushTable(); return; }

          if (trimmed.charAt(0) === '|' && trimmed.charAt(trimmed.length - 1) === '|' && trimmed.indexOf('|', 1) !== -1) {
            closeList();
            pendingListMods = {};
            tableBuf.push(trimmed);
            return;
          }
          flushTable();

          var imgMatch = trimmed.match(/^\[IMAGE:\s*(left|center|right)((?:\s+(?:\d+%|cap-(?:left|center|right|justify)))*)\s*\|\s*([^|\]]+)(?:\|\s*([^\]]*))?\]$/i);
          if (imgMatch) {
            closeList();
            pendingListMods = {};
            var align = imgMatch[1].toLowerCase();
            var imgMods = imgMatch[2] || '';
            var scaleM = imgMods.match(/(\d+)%/);
            var capAlM = imgMods.match(/cap-(left|center|right|justify)/i);
            var scale = scaleM ? parseInt(scaleM[1], 10) : 100;
            var capAlign = capAlM ? capAlM[1].toLowerCase() : 'center';
            var url = imgMatch[3].trim();
            var cap = (imgMatch[4] || '').trim();
            var gIdx = currentGallery.length;
            currentGallery.push({ url: url, caption: cap });
            var sizeStyle = '';
            if (scale && scale !== 100) {
              if (align === 'center') {
                sizeStyle = ' style="max-width:' + Math.round(760 * scale / 100) + 'px;"';
              } else {
                var px = Math.round(320 * scale / 100);
                var pct = Math.min(100, Math.round(45 * scale / 100));
                sizeStyle = ' style="width:' + px + 'px;max-width:' + pct + '%;"';
              }
            }
            html += '<figure class="ovn-inline-fig ovn-align-' + align + '"' + sizeStyle + '>' +
                      '<img src="' + escapeHtml(url) + '" alt="' + escapeHtml(cap) + '" data-lb-idx="' + gIdx + '" loading="lazy" />' +
                      (cap ? '<figcaption class="ovn-caption ovn-cap-' + capAlign + '">' + escapeHtml(cap) + '</figcaption>' : '') +
                    '</figure>';
            return;
          }

          var ssMatch = trimmed.match(/^\[SLIDESHOW((?:\s+(?:left|center|right|\d+%|cap-(?:left|center|right|justify)))*)?:\s*([^\]]+)\]$/i);
          if (ssMatch) {
            closeList();
            pendingListMods = {};
            var ssMods = ssMatch[1] || '';
            var ssScaleM = ssMods.match(/(\d+)%/);
            var ssCapM = ssMods.match(/cap-(left|center|right|justify)/i);
            var ssAlignM = ssMods.replace(/cap-(?:left|center|right|justify)/gi, '').match(/\b(left|center|right)\b/i);
            var ssScale = ssScaleM ? parseInt(ssScaleM[1], 10) : 100;
            var ssCapAlign = ssCapM ? ssCapM[1].toLowerCase() : 'left';
            var ssAlign = ssAlignM ? ssAlignM[1].toLowerCase() : 'center';
            var slides = ssMatch[2].split('||').map(function(part) {
              var pieces = part.split('::');
              return { url: (pieces[0] || '').trim(), caption: (pieces[1] || '').trim() };
            }).filter(function(s) { return s.url; });

            if (slides.length) {
              var ssKey = 'ss-' + (++slideshowCounter);
              slideshowsOut.push({ key: ssKey, slides: slides });
              var ssBoxStyle = '';
              var ssImgStyle = '';
              if (ssScale && ssScale !== 100) {
                if (ssAlign === 'center') {
                  ssBoxStyle = ' style="max-width:' + Math.round(760 * ssScale / 100) + 'px;"';
                  ssImgStyle = ' style="max-height:' + Math.round(480 * ssScale / 100) + 'px;"';
                } else {
                  var ssPx = Math.round(320 * ssScale / 100);
                  var ssPct = Math.min(100, Math.round(45 * ssScale / 100));
                  ssBoxStyle = ' style="width:' + ssPx + 'px;max-width:' + ssPct + '%;"';
                  ssImgStyle = ' style="max-height:' + Math.round(280 * ssScale / 100) + 'px;"';
                }
              }
              html += '<div class="ovn-slideshow ovn-align-' + ssAlign + '" data-ss-key="' + ssKey + '"' + ssBoxStyle + '>' +
                        '<div class="ovn-slide-stage">' +
                          '<button type="button" class="ovn-slide-nav ovn-slide-prev" aria-label="Previous">&#10094;</button>' +
                          '<img class="ovn-slide-img"' + ssImgStyle + ' src="' + escapeHtml(slides[0].url) + '" alt="' + escapeHtml(slides[0].caption) + '" />' +
                          '<button type="button" class="ovn-slide-nav ovn-slide-next" aria-label="Next">&#10095;</button>' +
                        '</div>' +
                        '<div class="ovn-slide-bar">' +
                          '<span class="ovn-slide-cap ovn-cap-' + ssCapAlign + '">' + escapeHtml(slides[0].caption) + '</span>' +
                          '<span class="ovn-slide-count">1 / ' + slides.length + '</span>' +
                        '</div>' +
                      '</div>';
            }
            return;
          }

          var depth = Math.min(8, Math.floor(countLeadingSpaces(line) / 2) + 1);
          var pm = peelLineModifiers(trimmed);

          if (!pm.text && (pm.bullet || pm.indent > 0)) {
            pendingListMods[depth] = { bullet: pm.bullet, indent: pm.indent };
            return;
          }

          var pend = pendingListMods[depth] || {};
          delete pendingListMods[depth];
          var useBullet = pm.bullet || pend.bullet || null;
          var useIndent = pm.indent || pend.indent || 0;
          var tx = pm.text;

          if (/^[-*•]\s+/.test(tx)) {
            html += lw.addItem('ul', depth, linkify(tx.replace(/^[-*•]\s+/, ''), false), useBullet, useIndent);
          } else if (isOrderedLineAtDepth(tx, depth)) {
            html += lw.addItem('ol', depth, linkify(stripOrderedMarker(tx), false), null, useIndent);
          } else {
            closeList();
            var pCls = [];
            if (useIndent > 0) pCls.push('ovn-indent-' + useIndent);
            if (pm.align && pm.align !== 'left') pCls.push('ovn-p-' + pm.align);
            var pAttrs = '';
            if (pCls.length) pAttrs += ' class="' + pCls.join(' ') + '"';
            if (pm.gap !== null) pAttrs += ' style="--ovn-p-gap:' + pm.gap + 'px;"';
            html += '<p' + pAttrs + '>' + linkify(tx, false) + '</p>';
          }
        });
        flushTable();
      });
      closeList();
      flushTable();
      return html;
    }

    function initSlideshows(overlayEl, slideshows) {
      slideshows.forEach(function(ss) {
        var el = overlayEl.querySelector('.ovn-slideshow[data-ss-key="' + ss.key + '"]');
        if (!el) return;
        var cur = 0;
        var imgEl = el.querySelector('.ovn-slide-img');
        var capEl = el.querySelector('.ovn-slide-cap');
        var countEl = el.querySelector('.ovn-slide-count');

        function update(n) {
          cur = (n + ss.slides.length) % ss.slides.length;
          imgEl.src = ss.slides[cur].url;
          imgEl.alt = ss.slides[cur].caption || '';
          capEl.textContent = ss.slides[cur].caption || '';
          countEl.textContent = (cur + 1) + ' / ' + ss.slides.length;
        }

        el.querySelector('.ovn-slide-prev').addEventListener('click', function() { update(cur - 1); });
        el.querySelector('.ovn-slide-next').addEventListener('click', function() { update(cur + 1); });
        imgEl.addEventListener('click', function() { openLightbox(ss.slides, cur); });
      });
    }

    function launchMailtoFallback(cfg, to, from, msg, articleTitle) {
      var subject = (cfg.emailSubjectPrefix || '') + articleTitle + ' — The Ogden Valley News';
      var intro = cfg.emailIntro || 'shared an item with you from The Ogden Valley News:';
      var bodyLines = [from + ' ' + intro, '', articleTitle, window.location.href];
      if (msg) bodyLines.push('', 'Message from ' + from + ':', msg);
      window.location.href = 'mailto:' + encodeURIComponent(to) +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(bodyLines.join('\n'));
    }

    function openShareModal(cfg, articleTitle) {
      var existing = container.querySelector('.ovn-modal-backdrop');
      if (existing) existing.remove();

      var backdrop = document.createElement('div');
      backdrop.className = 'ovn-modal-backdrop';
      backdrop.innerHTML =
        '<div class="ovn-modal-box" role="dialog" aria-modal="true">' +
          '<div class="ovn-modal-header">' +
            '<h3 class="ovn-modal-title">Share via Email</h3>' +
            '<button type="button" class="ovn-modal-close" aria-label="Close">&times;</button>' +
          '</div>' +
          '<form class="ovn-share-form">' +
            '<div class="ovn-form-group"><label class="ovn-form-label">Recipient Email Address *</label><input type="email" class="ovn-form-control ovn-share-to" required /></div>' +
            '<div class="ovn-form-group"><label class="ovn-form-label">Your Name *</label><input type="text" class="ovn-form-control ovn-share-from" required /></div>' +
            '<div class="ovn-form-group"><label class="ovn-form-label">Personal Message (optional)</label><textarea class="ovn-form-control ovn-share-msg" rows="3"></textarea></div>' +
            '<div class="ovn-share-status"></div>' +
            '<div class="ovn-modal-footer">' +
              '<button type="button" class="ovn-btn-copy">Copy Link</button>' +
              '<button type="submit" class="ovn-btn-send">Send Email</button>' +
            '</div>' +
          '</form>' +
        '</div>';
      container.appendChild(backdrop);

      function closeModal() { backdrop.remove(); }
      backdrop.querySelector('.ovn-modal-close').addEventListener('click', closeModal);
      backdrop.addEventListener('click', function(e) { if (e.target === backdrop) closeModal(); });

      backdrop.querySelector('.ovn-btn-copy').addEventListener('click', function() {
        var btn = this;
        function done() { btn.textContent = 'Copied!'; setTimeout(function() { btn.textContent = 'Copy Link'; }, 2000); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(window.location.href).then(done).catch(done);
        } else { done(); }
      });

      backdrop.querySelector('.ovn-share-form').addEventListener('submit', function(e) {
        e.preventDefault();
        var to = backdrop.querySelector('.ovn-share-to').value.trim();
        var from = backdrop.querySelector('.ovn-share-from').value.trim();
        var msg = backdrop.querySelector('.ovn-share-msg').value.trim();
        var sendBtn = backdrop.querySelector('.ovn-btn-send');
        var statusEl = backdrop.querySelector('.ovn-share-status');
        sendBtn.disabled = true;
        sendBtn.textContent = 'Sending...';
        fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: EMAILJS_SERVICE_ID,
            template_id: EMAILJS_TEMPLATE_ID,
            user_id: EMAILJS_PUBLIC_KEY,
            template_params: {
              to_email: to,
              from_name: from,
              article_title: articleTitle,
              article_url: window.location.href,
              message: msg ? 'Message from ' + from + ':\n' + msg : ''
            }
          })
        })
        .then(function(res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          statusEl.style.color = '#2e7d32';
          statusEl.textContent = 'Email sent successfully!';
          setTimeout(closeModal, 1400);
        })
        .catch(function() {
          statusEl.style.color = '#555';
          statusEl.textContent = 'Opening your email app...';
          setTimeout(function() { launchMailtoFallback(cfg, to, from, msg, articleTitle); closeModal(); }, 700);
        });
      });

      backdrop.querySelector('.ovn-share-to').focus();
    }

    function close() {
      if (activeFlipbookCleanup) {
        activeFlipbookCleanup();
        activeFlipbookCleanup = null;
      }
      var lb = container.querySelector('.ovn-lightbox');
      if (lb) lb.remove();
      var modal = container.querySelector('.ovn-modal-backdrop');
      if (modal) modal.remove();
      var overlay = container.querySelector('.ovn-reader-overlay, .ovn-fb-lightbox');
      if (overlay) {
        overlay.remove();
        document.body.style.overflow = '';
      }
    }

    function openFlipbook(cfg, item, onClose) {
      close();
      var pages = item.flipbook_pages || [];
      if (!pages.length) return;

      var curIdx = 0;
      var baseScale = 1, userZoom = 1, panX = 0, panY = 0;
      var isDragging = false, startX = 0, startY = 0, initialPanX = 0, initialPanY = 0;

      var overlay = document.createElement('div');
      overlay.className = 'ovn-fb-lightbox';
      overlay.innerHTML =
        '<div class="ovn-fb-topbar">' +
          '<div class="ovn-fb-title">' + escapeHtml(item.title || 'Historical Flipbook') + '</div>' +
          '<div class="ovn-fb-top-actions">' +
            '<button type="button" class="ovn-share-btn ovn-fb-share">Share</button>' +
            '<button type="button" class="ovn-fb-close" aria-label="Close">&times;</button>' +
          '</div>' +
        '</div>' +
        '<div class="ovn-fb-stage">' +
          '<div class="ovn-fb-scaler"><div class="ovn-fb-book"></div></div>' +
          '<button type="button" class="ovn-fb-arrow ovn-fb-prev" aria-label="Previous">&#10094;</button>' +
          '<button type="button" class="ovn-fb-arrow ovn-fb-next" aria-label="Next">&#10095;</button>' +
          '<div class="ovn-fb-toolbar">' +
            '<button type="button" class="ovn-fb-tbtn ovn-fb-zout">&#8722;</button>' +
            '<button type="button" class="ovn-fb-tbtn ovn-fb-reset">Reset</button>' +
            '<button type="button" class="ovn-fb-tbtn ovn-fb-zin">&#43;</button>' +
            '<div class="ovn-fb-pagebox">' +
              '<input type="number" class="ovn-fb-pageinput" value="1" min="1" max="' + pages.length + '" />' +
              '<span style="white-space:nowrap;">/ ' + pages.length + '</span>' +
            '</div>' +
          '</div>' +
        '</div>';

      container.appendChild(overlay);
      document.body.style.overflow = 'hidden';

      var bookEl = overlay.querySelector('.ovn-fb-book');
      var stageEl = overlay.querySelector('.ovn-fb-stage');
      var scalerEl = overlay.querySelector('.ovn-fb-scaler');
      var toolbarEl = overlay.querySelector('.ovn-fb-toolbar');
      var pageInput = overlay.querySelector('.ovn-fb-pageinput');

      pages.forEach(function(url, i) {
        var p = document.createElement('div');
        p.className = 'ovn-fb-page' + (i === 0 ? ' active' : '');
        p.style.backgroundImage = 'url("' + url.replace(/"/g, '\\"') + '")';
        bookEl.appendChild(p);
      });

      function updateTransform() {
        scalerEl.style.transform = 'translate(' + panX + 'px, ' + panY + 'px) scale(' + (baseScale * userZoom) + ')';
      }
      function resizeBook() {
        if (!stageEl) return;
        var padding = 100;
        var scaleX = (stageEl.offsetWidth - padding) / 528;
        var scaleY = (stageEl.offsetHeight - padding) / 686;
        baseScale = Math.max(0.2, Math.min(scaleX, scaleY));
        updateTransform();
      }
      function updateDisplay() {
        bookEl.querySelectorAll('.ovn-fb-page').forEach(function(el, i) { el.classList.toggle('active', i === curIdx); });
        pageInput.value = curIdx + 1;
      }
      function goNext(e) { if (e) e.stopPropagation(); if (curIdx < pages.length - 1) { curIdx++; updateDisplay(); } }
      function goPrev(e) { if (e) e.stopPropagation(); if (curIdx > 0) { curIdx--; updateDisplay(); } }

      function handleClose() {
        if (onClose) onClose();
        close();
      }

      overlay.querySelector('.ovn-fb-prev').addEventListener('click', goPrev);
      overlay.querySelector('.ovn-fb-next').addEventListener('click', goNext);
      overlay.querySelector('.ovn-fb-zin').addEventListener('click', function() { userZoom += 0.2; updateTransform(); });
      overlay.querySelector('.ovn-fb-zout').addEventListener('click', function() { if (userZoom > 0.4) { userZoom -= 0.2; updateTransform(); } });
      overlay.querySelector('.ovn-fb-reset').addEventListener('click', function() { userZoom = 1; panX = 0; panY = 0; updateTransform(); });

      toolbarEl.addEventListener('click', function(e) { e.stopPropagation(); });
      pageInput.addEventListener('change', function() {
        var val = parseInt(this.value, 10) || 1;
        curIdx = Math.max(0, Math.min(pages.length - 1, val - 1));
        updateDisplay();
        this.blur();
      });
      pageInput.addEventListener('focus', function() { toolbarEl.classList.add('keyboard-up'); });
      pageInput.addEventListener('blur', function() { toolbarEl.classList.remove('keyboard-up'); });

      overlay.querySelector('.ovn-fb-share').addEventListener('click', function() {
        openShareModal(cfg, item.title || 'Historical Flipbook');
      });
      overlay.querySelector('.ovn-fb-close').addEventListener('click', handleClose);

      function onMouseDown(e) {
        if (e.target.closest('.ovn-fb-toolbar') || e.target.closest('.ovn-fb-arrow') || e.target.closest('.ovn-fb-topbar')) return;
        isDragging = true;
        startX = e.clientX; startY = e.clientY;
        initialPanX = panX; initialPanY = panY;
      }
      function onMouseMove(e) {
        if (!isDragging) return;
        panX = initialPanX + (e.clientX - startX);
        panY = initialPanY + (e.clientY - startY);
        updateTransform();
      }
      function onMouseUp() { isDragging = false; }

      function onTouchStart(e) {
        if (e.touches.length !== 1 || e.target.closest('.ovn-fb-toolbar') || e.target.closest('.ovn-fb-arrow') || e.target.closest('.ovn-fb-topbar')) return;
        isDragging = true;
        startX = e.touches[0].clientX; startY = e.touches[0].clientY;
        initialPanX = panX; initialPanY = panY;
      }
      function onTouchMove(e) {
        if (!isDragging || e.touches.length !== 1) return;
        panX = initialPanX + (e.touches[0].clientX - startX);
        panY = initialPanY + (e.touches[0].clientY - startY);
        updateTransform();
      }
      function onTouchEnd() { isDragging = false; }

      function onKeyDown(e) {
        if (container.querySelector('.ovn-modal-backdrop')) return;
        if (document.activeElement === pageInput) return;
        if (e.key === 'Escape') handleClose();
        else if (e.key === 'ArrowRight') goNext();
        else if (e.key === 'ArrowLeft') goPrev();
      }

      stageEl.addEventListener('mousedown', onMouseDown);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      stageEl.addEventListener('touchstart', onTouchStart, { passive: true });
      stageEl.addEventListener('touchmove', onTouchMove, { passive: true });
      stageEl.addEventListener('touchend', onTouchEnd);
      window.addEventListener('resize', resizeBook);
      document.addEventListener('keydown', onKeyDown);

      activeFlipbookCleanup = function() {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('resize', resizeBook);
        document.removeEventListener('keydown', onKeyDown);
      };

      setTimeout(resizeBook, 40);
    }

    function openItem(cfg, item, opts) {
      opts = opts || {};
      var title = getItemTitle(cfg, item);
      if (window.ovnTrackArticle && opts.trackSource && cfg.kind !== 'events') {
        window.ovnTrackArticle(opts.trackSource, item.id, title);
      }

      if (cfg.flipbook && item.flipbook_pages && item.flipbook_pages.length) {
        openFlipbook(cfg, item, opts.onClose);
        return;
      }

      close();
      currentGallery = [];

      var portraitHtml = '';
      var showPortrait = (typeof item.portrait === 'boolean') ? item.portrait : Boolean(cfg.portrait);
      if (showPortrait && item.image) {
        var pIdx = currentGallery.length;
        currentGallery.push({ url: item.image, caption: item.caption || '' });
        var pCapAl = /^(left|center|right|justify)$/i.test(item.caption_align || '') ? item.caption_align.toLowerCase() : 'center';
        portraitHtml = '<figure class="ovn-portrait-wrap">' +
            '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.caption || title) + '" data-lb-idx="' + pIdx + '" />' +
            (item.caption ? '<figcaption class="ovn-caption ovn-cap-' + pCapAl + '">' + escapeHtml(item.caption) + '</figcaption>' : '') +
          '</figure>';
      }

      var lifespanHtml = (cfg.isObituary && item.lifespan)
        ? '<div class="ovn-article-lifespan">' + escapeHtml(item.lifespan) + '</div>'
        : '';

      var slideshows = [];
      var bodyHtml;
      var extraBottomHtml = '';
      if (cfg.kind === 'events') {
        bodyHtml = '<div class="ovn-event-item" style="border-bottom:none;">' + renderEventText(item.text || '') + '</div>';
        extraBottomHtml = '<a class="ovn-event-link-btn" href="/events.html">View Full Calendar of Events &rarr;</a>';
      } else if (cfg.kind === 'galleries') {
        bodyHtml = buildGalleryBodyHtml(item, title, currentGallery, 'ovn-gsec');
      } else {
        bodyHtml = renderBody(item.paragraphs, slideshows);
      }

      var bodyStyleAttr = '';
      if (item.paragraph_spacing != null && item.paragraph_spacing !== '' && !isNaN(Number(item.paragraph_spacing))) {
        var pGapPx = Math.max(0, Math.min(120, Math.round(Number(item.paragraph_spacing))));
        bodyStyleAttr = ' style="--ovn-p-gap:' + pGapPx + 'px;"';
      }

      var signoffHtml = (cfg.signoff && item.author)
        ? '<div class="ovn-signoff">\u2014 ' + escapeHtml(item.author) + (item.location ? ', ' + escapeHtml(item.location) : '') + '</div>'
        : '';
      var footerText = (item.footer || '').trim();
      var footerHtml = footerText
        ? '<div class="ovn-footer">' + footerText.split(/\r?\n/).map(function(line) { return linkify(line, false); }).join('<br>') + '</div>'
        : '';

      var backLabel = opts.backLabel || cfg.backArchive || 'Back';
      var badgeHtml = opts.sectionBadge ? '<div style="margin-bottom:6px;"><span class="ovn-gs-sec-badge">' + escapeHtml(opts.sectionBadge) + '</span></div>' : '';

      var overlay = document.createElement('div');
      overlay.className = 'ovn-reader-overlay';
      overlay.innerHTML =
        '<div class="ovn-reader-inner">' +
          '<div class="ovn-article-actions">' +
            '<button type="button" class="ovn-back">&larr; ' + escapeHtml(backLabel) + '</button>' +
            '<button type="button" class="ovn-share-btn">Share</button>' +
          '</div>' +
          '<article class="ovn-clearfix">' +
            badgeHtml +
            '<h1 class="ovn-article-title">' + escapeHtml(title) + '</h1>' +
            lifespanHtml +
            '<div class="ovn-article-meta">' + escapeHtml(formatItemMeta(cfg, item)) + '</div>' +
            portraitHtml +
            '<div class="ovn-body"' + bodyStyleAttr + '>' + bodyHtml + '</div>' +
            signoffHtml +
            footerHtml +
            extraBottomHtml +
          '</article>' +
        '</div>';

      container.appendChild(overlay);
      document.body.style.overflow = 'hidden';
      overlay.scrollTop = 0;

      overlay.querySelectorAll('img[data-lb-idx], .ovn-gal-tile[data-lb-idx]').forEach(function(el) {
        el.addEventListener('click', function() {
          openLightbox(currentGallery, parseInt(this.getAttribute('data-lb-idx'), 10));
        });
      });
      wireGalleryJumpButtons(overlay, overlay);

      initSlideshows(overlay, slideshows);

      overlay.querySelector('.ovn-back').addEventListener('click', function() {
        if (opts.onClose) opts.onClose();
        close();
      });

      overlay.querySelector('.ovn-share-btn').addEventListener('click', function() {
        openShareModal(cfg, title || cfg.nounSingular || 'Article');
      });
    }

    return {
      openItem: openItem,
      close: close
    };
  }

  /* ---------- Events Feed Mount ---------- */
  function mountEvents(container, cfg, mode, maxItems, hasSearch) {
    var isHome = (mode === 'home');
    container.classList.add('ovn-kind-events');
    container.classList.add(isHome ? 'ovn-mode-home' : 'ovn-mode-archive');
    container.innerHTML = '<div class="ovn-status">' + escapeHtml(isHome ? cfg.loadingHome : cfg.loadingArchive) + '</div>';

    var feedFile = cfg.file;
    var staticEvents = [];
    var flexEvents = [];
    var currentQuery = '';

    function scrollToEl(el) {
      if (!el) return;
      var y = el.getBoundingClientRect().top + window.pageYOffset - EVENTS_SCROLL_OFFSET;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }

    function renderArchiveResults() {
      var resultsEl = container.querySelector('.ovn-events-results');
      var countEl = container.querySelector('.ovn-search-count');
      var clearBtn = container.querySelector('.ovn-search-clear');
      if (!resultsEl) return;

      var q = currentQuery.trim().toLowerCase();
      if (clearBtn) clearBtn.style.display = q ? 'inline-block' : 'none';

      var todayIso = getTodayIso();
      var activeFlex = flexEvents
        .filter(function(item) {
          var ed = (item.end_date || '').trim();
          return !ed || ed >= todayIso;
        })
        .sort(function(a, b) {
          return (a.end_date || '9999-99-99').localeCompare(b.end_date || '9999-99-99');
        })
        .filter(function(item) {
          if (!q) return true;
          return ((item.date_label || '') + ' ' + stripMarkdownToPlain([item.text || ''])).toLowerCase().indexOf(q) !== -1;
        });

      var filteredStatic = staticEvents.filter(function(item) {
        if (!q) return true;
        return ((item.label || '') + ' ' + stripMarkdownToPlain([item.text || ''])).toLowerCase().indexOf(q) !== -1;
      });

      var totalMatches = activeFlex.length + filteredStatic.length;
      if (countEl) countEl.textContent = q ? 'Showing ' + totalMatches + ' matching event(s)' : '';

      if (q && totalMatches === 0) {
        resultsEl.innerHTML = '<div class="ovn-status">No events match "' + escapeHtml(currentQuery.trim()) + '".</div>';
        return;
      }

      var html = '';
      html += '<div class="ovn-section-bar">' +
                '<h2 class="ovn-section-heading">Upcoming Events</h2>' +
                '<button type="button" class="ovn-nav-btn ovn-jump-standing">Standing Events &darr;</button>' +
              '</div>';
      if (!activeFlex.length) {
        html += '<div class="ovn-empty-sec">No upcoming dated events listed at this time.</div>';
      } else {
        activeFlex.forEach(function(item) {
          var lbl = item.date_label ? '<span class="ovn-event-label">' + escapeHtml(item.date_label) + ':</span> ' : '';
          html += '<div class="ovn-event-item">' + lbl + renderEventText(item.text || '') + '</div>';
        });
      }

      html += '<div class="ovn-section-bar ovn-standing-anchor">' +
                '<h2 class="ovn-section-heading">Standing Community Events</h2>' +
                '<button type="button" class="ovn-nav-btn ovn-jump-top">&uarr; Top</button>' +
              '</div>';
      if (!filteredStatic.length) {
        html += '<div class="ovn-empty-sec">No standing events listed.</div>';
      } else {
        filteredStatic.forEach(function(item) {
          var lbl = item.label ? '<span class="ovn-event-label">' + escapeHtml(item.label) + ':</span> ' : '';
          html += '<div class="ovn-event-item">' + lbl + renderEventText(item.text || '') + '</div>';
        });
      }

      resultsEl.innerHTML = html;

      var jumpBtn = resultsEl.querySelector('.ovn-jump-standing');
      var standingEl = resultsEl.querySelector('.ovn-standing-anchor');
      if (jumpBtn && standingEl) {
        jumpBtn.addEventListener('click', function() { scrollToEl(standingEl); });
      }
      var topBtn = resultsEl.querySelector('.ovn-jump-top');
      if (topBtn) {
        topBtn.addEventListener('click', function() { scrollToEl(container); });
      }
    }

    fetchJsonWithRetry(feedFile, 3, 450)
      .then(function(data) {
        staticEvents = Array.isArray(data && data.static) ? data.static : [];
        flexEvents = Array.isArray(data && data.flex) ? data.flex : [];

        if (isHome) {
          var todayIso = getTodayIso();
          var upcoming = flexEvents
            .filter(function(item) {
              var ed = (item.end_date || '').trim();
              return !ed || ed >= todayIso;
            })
            .sort(function(a, b) {
              return (a.end_date || '9999-99-99').localeCompare(b.end_date || '9999-99-99');
            })
            .slice(0, maxItems);

          if (!upcoming.length) {
            container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.emptyHome) + '</div>';
            return;
          }
          var html = '';
          upcoming.forEach(function(item) {
            var lbl = item.date_label ? '<span class="ovn-event-label">' + escapeHtml(item.date_label) + ':</span> ' : '';
            html += '<div class="ovn-event-item">' + lbl + renderEventText(item.text || '') + '</div>';
          });
          container.innerHTML = html;
        } else {
          var searchHtml = hasSearch
            ? ('<div class="ovn-search-wrap">' +
                 '<div class="ovn-search-row">' +
                   '<input type="search" class="ovn-search-input" placeholder="' + escapeHtml(cfg.searchPlaceholder) + '" aria-label="Search events" />' +
                   '<button type="button" class="ovn-search-clear">Clear</button>' +
                 '</div>' +
                 '<div class="ovn-search-count"></div>' +
               '</div>')
            : '';
          container.innerHTML = searchHtml + '<div class="ovn-events-results"></div>';

          if (hasSearch) {
            var input = container.querySelector('.ovn-search-input');
            var clearBtn = container.querySelector('.ovn-search-clear');
            input.addEventListener('input', function() { currentQuery = this.value; renderArchiveResults(); });
            clearBtn.addEventListener('click', function() { currentQuery = ''; input.value = ''; renderArchiveResults(); input.focus(); });
          }
          renderArchiveResults();
        }
      })
      .catch(function() {
        container.innerHTML = '<div class="ovn-status">' + escapeHtml(isHome ? cfg.errorHome : cfg.errorArchive) + '</div>';
      });
  }

  /* ---------- Unified Photo Galleries Hub Mount ---------- */
  function mountGalleries(container, sectionKey, cfg, mode, maxItems, hasSearch, singleGalleryId) {
    var isHome = (mode === 'home');
    var hashPrefix = cfg.hashPrefix || 'gallery:';
    var feedFile = cfg.file;

    container.classList.add('ovn-sec-' + sectionKey);
    container.classList.add('ovn-kind-galleries');
    container.classList.add(isHome ? 'ovn-mode-home' : 'ovn-mode-archive');
    container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.loading) + '</div>';

    var reader = createReaderController(container);
    var galleriesData = [];
    var currentQuery = '';
    var activeCategory = 'All';
    var hubRendered = false;

    function matchesQuery(gal, q) {
      if (!q) return true;
      var photoText = (gal.photos || []).map(function(p) {
        return ((p && p.title) || '') + ' ' + ((p && p.caption) || '') + ' ' + ((p && p.credit) || '');
      }).join(' ');
      var hay = [gal.title || '', gal.category || '', gal.date || '', gal.description || '', photoText].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    }

    function buildGalleryCardHtml(gal) {
      var coverUrl = getGalleryCover(gal);
      var count = countGalleryPhotos(gal.photos);
      var coverHtml = coverUrl
        ? '<img src="' + escapeHtml(coverUrl) + '" alt="' + escapeHtml(gal.title || 'Photo Gallery') + '" loading="lazy" />'
        : '<div class="ovn-gal-cover-empty">No photos yet</div>';
      var catBadge = gal.category
        ? '<span class="ovn-gal-cat-badge">' + escapeHtml(gal.category) + '</span>'
        : '';
      var descTxt = (gal.description || '').trim();
      if (descTxt.length > 130) descTxt = descTxt.slice(0, 130).trim() + '...';

      return '<div class="ovn-gal-card" data-id="' + escapeHtml(gal.id) + '">' +
               '<div class="ovn-gal-cover-wrap">' +
                 coverHtml +
                 catBadge +
                 '<span class="ovn-gal-count-badge">' + count + (count === 1 ? ' photo' : ' photos') + '</span>' +
               '</div>' +
               '<div class="ovn-gal-card-body">' +
                 '<h2 class="ovn-gal-card-title">' + escapeHtml(gal.title || 'Untitled Gallery') + '</h2>' +
                 (gal.date ? '<div class="ovn-gal-card-meta">' + escapeHtml(gal.date) + '</div>' : '') +
                 (descTxt ? '<p class="ovn-gal-card-desc">' + escapeHtml(descTxt) + '</p>' : '') +
               '</div>' +
             '</div>';
    }

    function renderHubCards() {
      var resultsEl = container.querySelector('.ovn-gal-results');
      var pillsEl = container.querySelector('.ovn-gal-pills-slot');
      var countEl = container.querySelector('.ovn-search-count');
      var clearBtn = container.querySelector('.ovn-search-clear');
      if (!resultsEl) return;

      var q = hasSearch ? currentQuery.trim().toLowerCase() : '';
      if (clearBtn) clearBtn.style.display = q ? 'inline-block' : 'none';

      var queryMatched = q ? galleriesData.filter(function(g) { return matchesQuery(g, q); }) : galleriesData;

      // Category pills (only in archive/hub mode when 2+ categories exist)
      if (pillsEl) {
        if (!isHome) {
          var catCounts = {};
          var catOrder = [];
          queryMatched.forEach(function(g) {
            var c = (g.category || 'Community').trim();
            if (!catCounts[c]) catOrder.push(c);
            catCounts[c] = (catCounts[c] || 0) + 1;
          });
          if (catOrder.length > 1) {
            if (activeCategory !== 'All' && !catCounts[activeCategory]) activeCategory = 'All';
            pillsEl.innerHTML =
              '<div class="ovn-gal-pills">' +
                '<button type="button" class="ovn-gal-pill' + (activeCategory === 'All' ? ' active' : '') + '" data-cat="All">All (' + queryMatched.length + ')</button>' +
                catOrder.map(function(c) {
                  return '<button type="button" class="ovn-gal-pill' + (activeCategory === c ? ' active' : '') + '" data-cat="' + escapeHtml(c) + '">' + escapeHtml(c) + ' (' + catCounts[c] + ')</button>';
                }).join('') +
              '</div>';
            pillsEl.querySelectorAll('.ovn-gal-pill').forEach(function(btn) {
              btn.addEventListener('click', function() {
                activeCategory = this.getAttribute('data-cat');
                renderHubCards();
              });
            });
          } else {
            pillsEl.innerHTML = '';
            activeCategory = 'All';
          }
        } else {
          pillsEl.innerHTML = '';
        }
      }

      var filtered = activeCategory === 'All'
        ? queryMatched
        : queryMatched.filter(function(g) { return ((g.category || 'Community').trim() === activeCategory); });

      if (isHome) filtered = filtered.slice(0, maxItems);

      if (countEl) countEl.textContent = q ? 'Showing ' + filtered.length + ' matching gallery(s)' : '';
      if (!filtered.length) {
        resultsEl.innerHTML = '<div class="ovn-status">' + (q ? ('No photo galleries match "' + escapeHtml(currentQuery.trim()) + '".') : escapeHtml(cfg.empty)) + '</div>';
        return;
      }

      resultsEl.innerHTML = '<div class="ovn-gal-hub-grid">' + filtered.map(buildGalleryCardHtml).join('') + '</div>';
      resultsEl.querySelectorAll('.ovn-gal-card').forEach(function(card) {
        card.addEventListener('click', function() {
          window.location.hash = encodeURIComponent(hashPrefix + this.getAttribute('data-id'));
        });
      });
    }

    function renderHub() {
      if (hubRendered) return;
      if (!galleriesData.length) {
        container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.empty) + '</div>';
        return;
      }
      var searchBoxHtml = (!isHome && hasSearch)
        ? ('<div class="ovn-search-wrap">' +
             '<div class="ovn-search-row">' +
               '<input type="search" class="ovn-search-input" placeholder="' + escapeHtml(cfg.searchPlaceholder) + '" aria-label="Search photo galleries" />' +
               '<button type="button" class="ovn-search-clear">Clear</button>' +
             '</div>' +
             '<div class="ovn-search-count"></div>' +
           '</div>')
        : '';
      container.innerHTML = searchBoxHtml + '<div class="ovn-gal-pills-slot"></div><div class="ovn-gal-results"></div>';
      hubRendered = true;
      if (!isHome && hasSearch) {
        var input = container.querySelector('.ovn-search-input');
        var clearBtn = container.querySelector('.ovn-search-clear');
        input.value = currentQuery;
        input.addEventListener('input', function() { currentQuery = this.value; renderHubCards(); });
        clearBtn.addEventListener('click', function() { currentQuery = ''; input.value = ''; renderHubCards(); input.focus(); });
      }
      renderHubCards();
    }

    function renderSingleEmbedded(galId) {
      var gal = galleriesData.find(function(x) { return x.id === galId; });
      if (!gal) {
        container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.empty) + '</div>';
        return;
      }
      var galleryItems = [];
      container.innerHTML = buildGalleryBodyHtml(gal, gal.title || 'Photo Gallery', galleryItems, 'ovn-egsec');
      wireGalleryJumpButtons(container, window);
      container.querySelectorAll('.ovn-gal-tile[data-lb-idx]').forEach(function(tile) {
        tile.addEventListener('click', function() {
          var idx = parseInt(this.getAttribute('data-lb-idx'), 10);
          var existing = container.querySelector('.ovn-lightbox');
          if (existing) existing.remove();
          // Reuse reader lightbox by opening a lightweight overlay
          var lb = document.createElement('div');
          lb.className = 'ovn-lightbox';
          lb.innerHTML =
            (galleryItems.length > 1 ? '<div class="ovn-lb-counter"></div>' : '') +
            '<button type="button" class="ovn-lb-close" aria-label="Close">&times;</button>' +
            (galleryItems.length > 1 ? '<button type="button" class="ovn-lb-nav ovn-lb-prev" aria-label="Previous">&#10094;</button>' : '') +
            '<img class="ovn-lb-img" src="" alt="" />' +
            '<div class="ovn-lb-cap"></div><div class="ovn-lb-credit"></div>' +
            (galleryItems.length > 1 ? '<button type="button" class="ovn-lb-nav ovn-lb-next" aria-label="Next">&#10095;</button>' : '');
          container.appendChild(lb);
          var imgEl = lb.querySelector('.ovn-lb-img'), capEl = lb.querySelector('.ovn-lb-cap'), credEl = lb.querySelector('.ovn-lb-credit'), cntEl = lb.querySelector('.ovn-lb-counter');
          function show(n) {
            idx = (n + galleryItems.length) % galleryItems.length;
            var g = galleryItems[idx] || {};
            imgEl.src = g.url || ''; capEl.textContent = g.caption || ''; capEl.style.display = g.caption ? 'block' : 'none';
            credEl.textContent = g.credit || ''; credEl.style.display = g.credit ? 'block' : 'none';
            if (cntEl) cntEl.textContent = (idx + 1) + ' / ' + galleryItems.length;
          }
          show(idx);
          function closeLb() { lb.remove(); document.removeEventListener('keydown', onK); }
          function onK(e) { if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowLeft' && galleryItems.length > 1) show(idx - 1); if (e.key === 'ArrowRight' && galleryItems.length > 1) show(idx + 1); }
          lb.querySelector('.ovn-lb-close').addEventListener('click', closeLb);
          lb.addEventListener('click', function(e) { if (e.target === lb) closeLb(); });
          if (galleryItems.length > 1) {
            lb.querySelector('.ovn-lb-prev').addEventListener('click', function() { show(idx - 1); });
            lb.querySelector('.ovn-lb-next').addEventListener('click', function() { show(idx + 1); });
          }
          document.addEventListener('keydown', onK);
        });
      });
    }

    function openGallery(id) {
      renderHub();
      var item = galleriesData.find(function(x) { return x.id === id; });
      if (!item) { reader.close(); return; }
      reader.openItem(cfg, item, {
        trackSource: isHome ? cfg.trackHome : cfg.trackArchive,
        backLabel: isHome ? 'Back' : cfg.backArchive,
        sectionBadge: item.category ? (item.category + ' Gallery') : '',
        onClose: function() {
          history.pushState('', document.title, window.location.pathname + window.location.search);
        }
      });
    }

    function handleRoute() {
      if (singleGalleryId) {
        renderSingleEmbedded(singleGalleryId);
        return;
      }
      var hash = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
      if (hash && hash.indexOf(hashPrefix) === 0) {
        openGallery(hash.slice(hashPrefix.length));
      } else if (!isHome && hash && !hasAnyKnownPrefix(hash)) {
        openGallery(hash);
      } else {
        reader.close();
        renderHub();
      }
    }

    window.addEventListener('hashchange', handleRoute);

    fetchJsonWithRetry(feedFile, 3, 450)
      .then(function(data) { galleriesData = Array.isArray(data) ? data : []; handleRoute(); })
      .catch(function() { container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.error) + '</div>'; });
  }

  /* ---------- Standard / Obituary / History Feed Mount ---------- */
  function mountFeed(container, sectionKey, cfg, mode, maxItems, pageSize, hasSearch, feedThumbWidth) {
    var isHome = (mode === 'home');
    var usePagination = (!isHome) || hasSearch;
    var hashPrefix = isHome ? (cfg.hashPrefix || '') : '';
    var feedFile = cfg.file;

    container.classList.add('ovn-sec-' + sectionKey);
    container.classList.add(isHome ? 'ovn-mode-home' : 'ovn-mode-archive');
    container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.loading) + '</div>';

    var reader = createReaderController(container);
    var itemsData = [];
    var currentQuery = '';
    var visibleCount = pageSize;
    var listRendered = false;

    function matchesQuery(item, q) {
      if (!q) return true;
      var bodyPlain = stripMarkdownToPlain(item.paragraphs || []);
      var fields = cfg.isObituary
        ? [item.name || '', item.lifespan || '', item.location || '', item.date || '', bodyPlain]
        : [item.title || '', item.author || '', item.location || '', item.date || '', bodyPlain];
      return fields.join(' ').toLowerCase().indexOf(q) !== -1;
    }

    function buildCardHtml(item) {
      var title = getItemTitle(cfg, item);
      var thumbStyle = getThumbStyleAttr(item, feedThumbWidth);
      var thumbHtml = item.image ? '<img class="ovn-thumb"' + thumbStyle + ' src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(title) + '" loading="lazy" />' : '';
      var fbBadge = (cfg.flipbook && item.flipbook_pages && item.flipbook_pages.length) ? '<span class="ovn-fb-badge">Flipbook</span>' : '';
      var lifespanHtml = (cfg.isObituary && item.lifespan) ? '<div class="ovn-lifespan">' + escapeHtml(item.lifespan) + '</div>' : '';
      var excerptText = getExcerpt(item.paragraphs);

      return '<div class="ovn-card" data-id="' + escapeHtml(item.id) + '">' +
               thumbHtml +
               '<div class="ovn-summary">' +
                 '<h2 class="ovn-title">' + escapeHtml(title) + fbBadge + '</h2>' +
                 lifespanHtml +
                 '<div class="ovn-meta">' + escapeHtml(formatItemMeta(cfg, item)) + '</div>' +
                 (excerptText ? '<p class="ovn-excerpt">' + escapeHtml(excerptText) + '</p>' : '') +
               '</div>' +
             '</div>';
    }

    function renderCards() {
      var listEl = usePagination ? container.querySelector('.ovn-results') : container;
      if (!listEl) return;

      if (usePagination) {
        var countEl = container.querySelector('.ovn-search-count');
        var clearBtn = container.querySelector('.ovn-search-clear');
        var q = hasSearch ? currentQuery.trim().toLowerCase() : '';
        if (clearBtn) clearBtn.style.display = q ? 'inline-block' : 'none';

        var filtered = q ? itemsData.filter(function(item) { return matchesQuery(item, q); }) : itemsData;
        var visible = filtered.slice(0, visibleCount);
        var remaining = filtered.length - visible.length;

        if (countEl) countEl.textContent = q ? 'Showing ' + visible.length + ' of ' + filtered.length + ' matching ' + cfg.nounPlural : '';
        if (!filtered.length) {
          listEl.innerHTML = '<div class="ovn-status">No ' + escapeHtml(cfg.nounPlural) + ' match "' + escapeHtml(currentQuery.trim()) + '".</div>';
          return;
        }

        var html = visible.map(buildCardHtml).join('');
        if (remaining > 0) {
          html += '<div class="ovn-load-more-wrap"><button type="button" class="ovn-load-more-btn">Load More (' + remaining + ' remaining)</button></div>';
        }
        listEl.innerHTML = html;

        var loadMoreBtn = listEl.querySelector('.ovn-load-more-btn');
        if (loadMoreBtn) {
          loadMoreBtn.addEventListener('click', function() { visibleCount += pageSize; renderCards(); });
        }
      } else {
        var homeSlice = itemsData.slice(0, maxItems);
        listEl.innerHTML = homeSlice.map(buildCardHtml).join('');
      }

      bindThumbFits(listEl);

      listEl.querySelectorAll('.ovn-card').forEach(function(card) {
        card.addEventListener('click', function() {
          window.location.hash = encodeURIComponent(hashPrefix + this.getAttribute('data-id'));
        });
      });
    }

    function renderList() {
      if (listRendered) return;
      if (!itemsData.length) {
        container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.empty) + '</div>';
        return;
      }

      if (usePagination) {
        var searchBoxHtml = hasSearch
          ? ('<div class="ovn-search-wrap">' +
               '<div class="ovn-search-row">' +
                 '<input type="search" class="ovn-search-input" placeholder="' + escapeHtml(cfg.searchPlaceholder) + '" aria-label="Search ' + escapeHtml(cfg.nounPlural) + '" />' +
                 '<button type="button" class="ovn-search-clear">Clear</button>' +
               '</div>' +
               '<div class="ovn-search-count"></div>' +
             '</div>')
          : '';
        container.innerHTML = searchBoxHtml + '<div class="ovn-results"></div>';

        listRendered = true;
        if (hasSearch) {
          var input = container.querySelector('.ovn-search-input');
          var clearBtn = container.querySelector('.ovn-search-clear');
          input.value = currentQuery;
          input.addEventListener('input', function() { currentQuery = this.value; visibleCount = pageSize; renderCards(); });
          clearBtn.addEventListener('click', function() { currentQuery = ''; visibleCount = pageSize; input.value = ''; renderCards(); input.focus(); });
        }
        renderCards();
      } else {
        listRendered = true;
        renderCards();
      }
    }

    function renderItem(id) {
      renderList();
      var item = itemsData.find(function(x) { return x.id === id; });
      if (!item) { reader.close(); return; }

      reader.openItem(cfg, item, {
        trackSource: isHome ? cfg.trackHome : cfg.trackArchive,
        backLabel: isHome ? 'Back' : cfg.backArchive,
        onClose: function() {
          history.pushState('', document.title, window.location.pathname + window.location.search);
        }
      });
    }

    function handleRoute() {
      var hash = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
      if (isHome) {
        if (hashPrefix && hash.indexOf(hashPrefix) === 0) {
          renderItem(hash.slice(hashPrefix.length));
        } else {
          reader.close();
          renderList();
        }
      } else {
        if (hash && !hasAnyKnownPrefix(hash)) {
          renderItem(hash);
        } else {
          reader.close();
          renderList();
        }
      }
    }

    window.addEventListener('hashchange', handleRoute);

    fetchJsonWithRetry(feedFile, 3, 450)
      .then(function(data) { itemsData = Array.isArray(data) ? data : []; handleRoute(); })
      .catch(function() { container.innerHTML = '<div class="ovn-status">' + escapeHtml(cfg.error) + '</div>'; });
  }

  /* ---------- Unified Site-Wide Search (/apps/search) ---------- */
  function getUrlQueryParam(name) {
    try {
      if (typeof URLSearchParams !== 'undefined') {
        return (new URLSearchParams(window.location.search).get(name) || '').trim();
      }
    } catch (e) {}
    var m = window.location.search.match(new RegExp('[?&]' + escapeRegex(name) + '=([^&]*)', 'i'));
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')).trim() : '';
  }

  function parseSearchTerms(query) {
    var terms = [];
    var re = /"([^"]+)"|(\S+)/g;
    var m;
    while ((m = re.exec(query)) !== null) {
      var t = (m[1] || m[2] || '').trim().toLowerCase();
      if (t) terms.push(t);
    }
    return terms;
  }

  function highlightTermsHtml(rawText, terms) {
    var esc = escapeHtml(rawText || '');
    if (!terms || !terms.length) return esc;
    var sorted = terms.slice().sort(function(a, b) { return b.length - a.length; });
    var pat = sorted.map(function(t) { return escapeRegex(escapeHtml(t)); }).join('|');
    if (!pat) return esc;
    return esc.replace(new RegExp('(' + pat + ')', 'gi'), '<mark class="ovn-hl">$1</mark>');
  }

  function buildContextSnippet(plainText, terms) {
    var text = String(plainText || '').trim();
    if (!text) return '';
    var low = text.toLowerCase();
    var firstPos = -1;
    for (var i = 0; i < terms.length; i++) {
      var p = low.indexOf(terms[i]);
      if (p !== -1 && (firstPos === -1 || p < firstPos)) firstPos = p;
    }
    var maxLen = 210;
    if (text.length <= maxLen) return text;
    if (firstPos <= 60) return text.slice(0, maxLen).trim() + '...';
    var start = Math.max(0, firstPos - 65);
    var spaceIdx = text.indexOf(' ', start);
    if (spaceIdx !== -1 && spaceIdx < firstPos) start = spaceIdx + 1;
    var end = Math.min(text.length, start + maxLen);
    return (start > 0 ? '...' : '') + text.slice(start, end).trim() + (end < text.length ? '...' : '');
  }

  function fetchAllSectionData() {
    var now = Date.now();
    if (memSearchCache && (now - memSearchCache.ts) < SEARCH_CACHE_TTL_MS) {
      return Promise.resolve(memSearchCache.data);
    }
    try {
      var cachedRaw = sessionStorage.getItem(SEARCH_CACHE_KEY);
      if (cachedRaw) {
        var parsed = JSON.parse(cachedRaw);
        if (parsed && parsed.ts && (now - parsed.ts) < SEARCH_CACHE_TTL_MS && parsed.data) {
          memSearchCache = parsed;
          return Promise.resolve(parsed.data);
        }
      }
    } catch (e) {}

    var keys = Object.keys(SECTIONS);
    var map = {};
    var nextIdx = 0;
    var concurrency = 4;

    function worker() {
      if (nextIdx >= keys.length) return Promise.resolve();
      var secKey = keys[nextIdx++];
      var cfg = SECTIONS[secKey];
      return fetchJsonWithRetry(cfg.file, 2, 400)
        .then(function(data) {
          if (data != null) map[secKey] = data;
        })
        .catch(function() {})
        .then(worker);
    }

    var pool = [];
    for (var w = 0; w < Math.min(concurrency, keys.length); w++) {
      pool.push(worker());
    }

    return Promise.all(pool).then(function() {
      memSearchCache = { ts: Date.now(), data: map };
      try {
        sessionStorage.setItem(SEARCH_CACHE_KEY, JSON.stringify(memSearchCache));
      } catch (e) {}
      return map;
    });
  }

  function searchAllSections(allData, rawQuery) {
    var qNorm = rawQuery.trim().toLowerCase();
    var terms = parseSearchTerms(rawQuery);
    if (!terms.length) return [];

    var matches = [];
    var todayIso = getTodayIso();

    Object.keys(SECTIONS).forEach(function(secKey) {
      var cfg = SECTIONS[secKey];
      var raw = allData[secKey];
      if (!raw) return;

      if (cfg.kind === 'events') {
        var flex = Array.isArray(raw.flex) ? raw.flex : [];
        var stat = Array.isArray(raw.static) ? raw.static : [];
        var activeFlex = flex.filter(function(ev) {
          var ed = (ev.end_date || '').trim();
          return !ed || ed >= todayIso;
        });

        function evalEvent(ev, subLabel, idPrefix, idx) {
          var label = (ev.date_label || ev.label || '').trim();
          var bodyPlain = stripMarkdownToPlain([ev.text || '']);
          var titleText = label || (bodyPlain.slice(0, 75) + (bodyPlain.length > 75 ? '...' : '')) || subLabel;
          var haystack = (titleText + ' ' + bodyPlain + ' ' + subLabel + ' ' + cfg.displayName).toLowerCase();
          for (var i = 0; i < terms.length; i++) {
            if (haystack.indexOf(terms[i]) === -1) return;
          }
          var score = 0;
          var tLow = titleText.toLowerCase();
          var bLow = bodyPlain.toLowerCase();
          if (tLow.indexOf(qNorm) !== -1) score += 90;
          if (bLow.indexOf(qNorm) !== -1) score += 25;
          terms.forEach(function(t) {
            if (tLow.indexOf(t) !== -1) score += 12;
            if (bLow.indexOf(t) !== -1) score += 5;
          });
          score -= idx * 0.01;
          var itemObj = {
            id: idPrefix + '-' + idx,
            date_label: ev.date_label || '',
            label: ev.label || '',
            text: ev.text || '',
            _evTitle: titleText,
            _evSubLabel: subLabel
          };
          matches.push({
            secKey: secKey,
            cfg: cfg,
            group: cfg.group,
            badge: subLabel,
            item: itemObj,
            title: titleText,
            meta: formatItemMeta(cfg, itemObj),
            snippet: buildContextSnippet(bodyPlain, terms),
            score: score
          });
        }

        activeFlex.forEach(function(ev, i) { evalEvent(ev, 'Upcoming Event', 'flex', i); });
        stat.forEach(function(ev, i) { evalEvent(ev, 'Standing Event', 'static', i); });
        return;
      }

      if (cfg.kind === 'galleries') {
        if (!Array.isArray(raw)) return;
        raw.forEach(function(item, idx) {
          if (!item || typeof item !== 'object') return;
          var title = getItemTitle(cfg, item);
          var photos = Array.isArray(item.photos) ? item.photos : [];
          var photoTexts = photos.map(function(p) {
            return ((p && p.title) || '') + ' ' + ((p && p.caption) || '') + ' ' + ((p && p.credit) || '');
          }).join(' ');
          var descPlain = String(item.description || '');
          var haystack = (title + ' ' + (item.category || '') + ' ' + (item.date || '') + ' ' + descPlain + ' ' + photoTexts + ' ' + cfg.displayName).toLowerCase();
          for (var i = 0; i < terms.length; i++) {
            if (haystack.indexOf(terms[i]) === -1) return;
          }
          var tLow = title.toLowerCase();
          var bLow = (descPlain + ' ' + photoTexts).toLowerCase();
          var score = 0;
          if (tLow.indexOf(qNorm) !== -1) score += 100;
          if (terms.every(function(t) { return tLow.indexOf(t) !== -1; })) score += 50;
          if (bLow.indexOf(qNorm) !== -1) score += 25;
          terms.forEach(function(t) {
            if (tLow.indexOf(t) !== -1) score += 15;
            if (bLow.indexOf(t) !== -1) score += 5;
          });
          score -= idx * 0.01;
          var itemWithThumb = Object.assign({}, item, { image: getGalleryCover(item) });
          matches.push({
            secKey: secKey,
            cfg: cfg,
            group: cfg.group,
            badge: item.category ? ('Gallery: ' + item.category) : cfg.displayName,
            item: itemWithThumb,
            title: title,
            meta: formatItemMeta(cfg, item),
            snippet: buildContextSnippet(descPlain || photoTexts, terms),
            score: score
          });
        });
        return;
      }

      if (!Array.isArray(raw)) return;
      raw.forEach(function(item, idx) {
        if (!item || typeof item !== 'object') return;
        var title = getItemTitle(cfg, item);
        var metaFields = cfg.isObituary
          ? [item.lifespan || '', item.location || '', item.date || '']
          : [item.author || '', item.location || '', item.date || ''];
        var bodyPlain = stripMarkdownToPlain(item.paragraphs || []);
        var captionPlain = String(item.caption || '');
        var haystack = (title + ' ' + metaFields.join(' ') + ' ' + captionPlain + ' ' + bodyPlain + ' ' + cfg.displayName).toLowerCase();

        for (var i = 0; i < terms.length; i++) {
          if (haystack.indexOf(terms[i]) === -1) return;
        }

        var tLow = title.toLowerCase();
        var mLow = metaFields.join(' ').toLowerCase();
        var bLow = bodyPlain.toLowerCase();
        var score = 0;
        if (tLow.indexOf(qNorm) !== -1) score += 100;
        var allInTitle = terms.every(function(t) { return tLow.indexOf(t) !== -1; });
        if (allInTitle) score += 50;
        if (bLow.indexOf(qNorm) !== -1) score += 25;
        terms.forEach(function(t) {
          if (tLow.indexOf(t) !== -1) score += 15;
          if (mLow.indexOf(t) !== -1) score += 10;
          if (bLow.indexOf(t) !== -1) score += 5;
        });
        score -= idx * 0.01;

        matches.push({
          secKey: secKey,
          cfg: cfg,
          group: cfg.group,
          badge: cfg.displayName,
          item: item,
          title: title,
          meta: formatItemMeta(cfg, item),
          snippet: buildContextSnippet(bodyPlain, terms),
          score: score
        });
      });
    });

    matches.sort(function(a, b) { return b.score - a.score; });
    return matches;
  }

  function enhanceWeeblyNativeArea(weeblyTarget, ovnMatchCount) {
    if (!weeblyTarget || weeblyTarget.getAttribute('data-ovn-weebly-styled') === '1') return;
    weeblyTarget.setAttribute('data-ovn-weebly-styled', '1');

    var hasNativeItems = Boolean(
      weeblyTarget.querySelector('#wsite-search-list li, .wsite-search-product-result, #wsite-search-list a, .wsite-search-result')
    );

    if (hasNativeItems) {
      var hdr = document.createElement('h2');
      hdr.className = 'ovn-weebly-pages-hdr';
      hdr.textContent = 'Other Website Pages';
      weeblyTarget.parentNode.insertBefore(hdr, weeblyTarget);
    } else if (ovnMatchCount > 0) {
      var txt = (weeblyTarget.textContent || '').trim();
      if (!txt || /no results|0 results|nothing found|did not match|couldn.?t find/i.test(txt)) {
        weeblyTarget.style.display = 'none';
        var note = document.createElement('div');
        note.className = 'ovn-weebly-empty-note';
        note.textContent = 'No additional static website pages matched this search.';
        weeblyTarget.parentNode.insertBefore(note, weeblyTarget);
      }
    }
  }

  function isElVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    var cur = el;
    while (cur && cur.nodeType === 1) {
      if (window.getComputedStyle) {
        var cs = window.getComputedStyle(cur);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      }
      cur = cur.parentElement;
    }
    if (el.getBoundingClientRect) {
      var r = el.getBoundingClientRect();
      return (r.width > 0 || r.height > 0);
    }
    return true;
  }

  function findFirstVisible(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var list = document.querySelectorAll(selectors[i]);
      for (var j = 0; j < list.length; j++) {
        if (isElVisible(list[j])) return list[j];
      }
    }
    return null;
  }

  function findWeeblySearchMount() {
    var explicit = findFirstVisible(['.ovn-global-search-mount']);
    if (explicit) return { mode: 'replace', el: explicit, nativeEl: null };

    // Use [id="..."] instead of #id so responsive Weebly themes with duplicate
    // desktop/mobile {content} blocks find the VISIBLE copy instead of a hidden first copy.
    var nativeEl = findFirstVisible([
      '[id="wsite-search-results"]',
      '[id="wsite-search-list"]',
      '.wsite-search-results',
      '[id="wsite-search-product-results"]'
    ]);
    if (nativeEl && nativeEl.parentNode) {
      return { mode: 'before', el: nativeEl, nativeEl: nativeEl };
    }

    var hdr = findFirstVisible([
      '[id="wsite-search-header"]',
      '.wsite-search-header',
      '[id="wsite-search-form-container"]'
    ]);
    if (hdr && hdr.parentNode) {
      return { mode: 'after', el: hdr, nativeEl: null };
    }

    var searchContent = findFirstVisible([
      '[id="wsite-search-content"]',
      '[id="wsite-content"]',
      '[id="main-wrap"]',
      '[id="content"]',
      '.wsite-section-content',
      '.main-wrap',
      '.content-wrap',
      '.container',
      'main'
    ]);
    if (searchContent) {
      return { mode: 'prepend', el: searchContent, nativeEl: null };
    }

    // Final fallback if page layout hasn't finished computing dimensions yet
    var fallbackNative = document.querySelector('[id="wsite-search-results"], [id="wsite-search-list"], .wsite-search-results');
    if (fallbackNative && fallbackNative.parentNode) {
      return { mode: 'before', el: fallbackNative, nativeEl: fallbackNative };
    }
    if (document.body) {
      return { mode: 'prepend', el: document.body, nativeEl: null };
    }
    return null;
  }

  function attachSearchContainer(mountInfo, container) {
    if (!mountInfo || !mountInfo.el) return;
    if (mountInfo.mode === 'replace') {
      mountInfo.el.innerHTML = '';
      mountInfo.el.appendChild(container);
    } else if (mountInfo.mode === 'before' && mountInfo.el.parentNode) {
      mountInfo.el.parentNode.insertBefore(container, mountInfo.el);
    } else if (mountInfo.mode === 'after' && mountInfo.el.parentNode) {
      mountInfo.el.parentNode.insertBefore(container, mountInfo.el.nextSibling);
    } else {
      mountInfo.el.insertBefore(container, mountInfo.el.firstChild);
    }
  }

  function initGlobalSearch() {
    var path = window.location.pathname || '';
    var isSearchPath = /\/apps\/search\b/i.test(path);
    var explicitMount = document.querySelector('.ovn-global-search-mount');
    if (!isSearchPath && !explicitMount) return;
    if (document.documentElement.getAttribute('data-ovn-global-search-mounted') === '1') return;

    var query = getUrlQueryParam('q') || getUrlQueryParam('query');
    if (!query) {
      var qInputs = document.querySelectorAll('[id="wsite-search-query"], input[name="q"], .wsite-search-input');
      for (var qi = 0; qi < qInputs.length; qi++) {
        if (qInputs[qi].value && qInputs[qi].value.trim()) {
          query = qInputs[qi].value.trim();
          break;
        }
      }
    }
    if (!query) return;

    var mountInfo = findWeeblySearchMount();
    if (!mountInfo) return;

    document.documentElement.setAttribute('data-ovn-global-search-mounted', '1');

    var container = document.createElement('div');
    container.id = 'ovn-global-search-box';
    container.className = 'ovn-feed ovn-global-search';
    container.innerHTML =
      '<div class="ovn-gs-head">' +
        '<h2 class="ovn-gs-title">Articles, Opinion, History, Obituaries &amp; Events</h2>' +
        '<span class="ovn-gs-count">Searching...</span>' +
      '</div>' +
      '<div class="ovn-status">Searching The Ogden Valley News archive for "' + escapeHtml(query) + '"...</div>';

    attachSearchContainer(mountInfo, container);

    // Guard against Weebly's async search script or responsive desktop/mobile wrapper switches
    var reattachAttempts = 0;
    function ensureMounted() {
      if (!document.body.contains(container) || !isElVisible(container)) {
        var freshMount = findWeeblySearchMount();
        if (freshMount && freshMount.el !== container && (!mountInfo || freshMount.el !== mountInfo.el || !document.body.contains(container))) {
          mountInfo = freshMount;
          attachSearchContainer(mountInfo, container);
        }
      }
      if (mountInfo && (!mountInfo.nativeEl || !isElVisible(mountInfo.nativeEl))) {
        var lateNative = findFirstVisible([
          '[id="wsite-search-results"]',
          '[id="wsite-search-list"]',
          '.wsite-search-results'
        ]);
        if (lateNative) {
          mountInfo.nativeEl = lateNative;
          if (typeof allMatches !== 'undefined' && container.getAttribute('data-ovn-done') === '1') {
            enhanceWeeblyNativeArea(lateNative, allMatches.length);
          }
        }
      }
    }
    window.addEventListener('resize', ensureMounted);
    var mountTimer = setInterval(function() {
      ensureMounted();
      reattachAttempts++;
      if (reattachAttempts >= 15) clearInterval(mountTimer);
    }, 350);

    var reader = createReaderController(container);
    var terms = parseSearchTerms(query);
    var allMatches = [];
    var activeGroup = 'All';
    var visibleCount = GLOBAL_SEARCH_PAGE_SIZE;
    var matchLookup = {};

    function renderResults() {
      var filtered = activeGroup === 'All'
        ? allMatches
        : allMatches.filter(function(m) { return m.group === activeGroup; });

      var countText = allMatches.length === 0
        ? '0 matches'
        : (allMatches.length + (allMatches.length === 1 ? ' match' : ' matches') + ' for "' + query + '"');

      // Group counts for filter pills
      var groupOrder = ['Articles', 'Business', 'City', 'County', 'State', 'Nation', 'Opinion', 'History', 'Obituaries', 'Events', 'Galleries'];
      var groupCounts = {};
      allMatches.forEach(function(m) {
        groupCounts[m.group] = (groupCounts[m.group] || 0) + 1;
      });
      var presentGroups = groupOrder.filter(function(g) { return groupCounts[g] > 0; });

      var pillsHtml = '';
      if (presentGroups.length > 1) {
        pillsHtml = '<div class="ovn-gs-pills">' +
          '<button type="button" class="ovn-gs-pill' + (activeGroup === 'All' ? ' active' : '') + '" data-group="All">All (' + allMatches.length + ')</button>' +
          presentGroups.map(function(g) {
            return '<button type="button" class="ovn-gs-pill' + (activeGroup === g ? ' active' : '') + '" data-group="' + escapeHtml(g) + '">' + escapeHtml(g) + ' (' + groupCounts[g] + ')</button>';
          }).join('') +
        '</div>';
      }

      var bodyHtml = '';
      if (!filtered.length) {
        bodyHtml = '<div class="ovn-status">No articles, obituaries, history entries, or events matched "' + escapeHtml(query) + '".</div>';
      } else {
        var visible = filtered.slice(0, visibleCount);
        var remaining = filtered.length - visible.length;
        bodyHtml = visible.map(function(m) {
          var key = m.secKey + ':' + m.item.id;
          var gsThumbStyle = getThumbStyleAttr(m.item, null);
          var thumbHtml = m.item.image
            ? '<img class="ovn-thumb"' + gsThumbStyle + ' src="' + escapeHtml(m.item.image) + '" alt="' + escapeHtml(m.title) + '" loading="lazy" />'
            : '';
          var fbBadge = (m.cfg.flipbook && m.item.flipbook_pages && m.item.flipbook_pages.length)
            ? '<span class="ovn-fb-badge">Flipbook</span>'
            : '';
          var lifespanHtml = (m.cfg.isObituary && m.item.lifespan)
            ? '<div class="ovn-lifespan">' + highlightTermsHtml(m.item.lifespan, terms) + '</div>'
            : '';

          return '<div class="ovn-card" data-gs-key="' + escapeHtml(key) + '">' +
                   thumbHtml +
                   '<div class="ovn-summary">' +
                     '<span class="ovn-gs-sec-badge">' + escapeHtml(m.badge) + '</span>' +
                     '<h2 class="ovn-title">' + highlightTermsHtml(m.title, terms) + fbBadge + '</h2>' +
                     lifespanHtml +
                     '<div class="ovn-meta">' + highlightTermsHtml(m.meta, terms) + '</div>' +
                     (m.snippet ? '<p class="ovn-excerpt">' + highlightTermsHtml(m.snippet, terms) + '</p>' : '') +
                   '</div>' +
                 '</div>';
        }).join('');

        if (remaining > 0) {
          bodyHtml += '<div class="ovn-load-more-wrap"><button type="button" class="ovn-load-more-btn">Load More (' + remaining + ' remaining)</button></div>';
        }
      }

      container.innerHTML =
        '<div class="ovn-gs-head">' +
          '<h2 class="ovn-gs-title">Articles, Opinion, History, Obituaries &amp; Events</h2>' +
          '<span class="ovn-gs-count">' + escapeHtml(countText) + '</span>' +
        '</div>' +
        pillsHtml +
        '<div class="ovn-results">' + bodyHtml + '</div>';

      bindThumbFits(container);

      container.querySelectorAll('.ovn-gs-pill').forEach(function(btn) {
        btn.addEventListener('click', function() {
          activeGroup = this.getAttribute('data-group');
          visibleCount = GLOBAL_SEARCH_PAGE_SIZE;
          renderResults();
        });
      });

      var loadMoreBtn = container.querySelector('.ovn-load-more-btn');
      if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', function() {
          visibleCount += GLOBAL_SEARCH_PAGE_SIZE;
          renderResults();
        });
      }

      container.querySelectorAll('.ovn-card[data-gs-key]').forEach(function(card) {
        card.addEventListener('click', function() {
          var key = this.getAttribute('data-gs-key');
          window.location.hash = encodeURIComponent(GLOBAL_HASH_PREFIX + key);
        });
      });
    }

    function openByHash() {
      var hash = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
      if (hash.indexOf(GLOBAL_HASH_PREFIX) === 0) {
        var key = hash.slice(GLOBAL_HASH_PREFIX.length);
        var match = matchLookup[key];
        if (match) {
          reader.openItem(match.cfg, match.item, {
            trackSource: 'Site Search',
            backLabel: 'Back to Search Results',
            sectionBadge: match.badge,
            onClose: function() {
              history.pushState('', document.title, window.location.pathname + window.location.search);
            }
          });
          return;
        }
      }
      reader.close();
    }

    window.addEventListener('hashchange', openByHash);

    fetchAllSectionData().then(function(allData) {
      allMatches = searchAllSections(allData, query);
      matchLookup = {};
      allMatches.forEach(function(m) {
        matchLookup[m.secKey + ':' + m.item.id] = m;
      });
      container.setAttribute('data-ovn-done', '1');
      renderResults();
      ensureMounted();
      openByHash();
      if (mountInfo && mountInfo.nativeEl) {
        enhanceWeeblyNativeArea(mountInfo.nativeEl, allMatches.length);
      }
    }).catch(function() {
      container.innerHTML =
        '<div class="ovn-gs-head"><h2 class="ovn-gs-title">Articles, Opinion, History, Obituaries &amp; Events</h2></div>' +
        '<div class="ovn-status">Unable to load archive search results right now.</div>';
    });
  }

  /* ---------- Bootstrapper ---------- */
  function initFeedElement(el) {
    if (!el || el.getAttribute('data-ovn-mounted') === '1') return;
    var sectionKey = (el.getAttribute('data-section') || '').trim().toLowerCase();
    var cfg = SECTIONS[sectionKey];
    if (!cfg) return;
    el.setAttribute('data-ovn-mounted', '1');

    var mode = (el.getAttribute('data-mode') || 'archive').trim().toLowerCase();
    var maxAttr = parseInt(el.getAttribute('data-max'), 10);
    var legacyMax = cfg.legacyMaxVar && window[cfg.legacyMaxVar] ? parseInt(window[cfg.legacyMaxVar], 10) : 0;
    var maxItems = (!isNaN(maxAttr) && maxAttr > 0) ? maxAttr : (legacyMax || cfg.defaultHomeMax || 3);

    // Per-page search bar is OFF by default everywhere; opt in explicitly via data-search="true"
    var searchAttr = el.getAttribute('data-search');
    var hasSearch = (searchAttr === 'true');

    if (cfg.kind === 'events') {
      mountEvents(el, cfg, mode, maxItems, hasSearch);
      return;
    }

    if (cfg.kind === 'galleries') {
      var singleGal = (el.getAttribute('data-gallery') || '').trim();
      mountGalleries(el, sectionKey, cfg, mode, maxItems, hasSearch, singleGal);
      return;
    }

    var pageSizeAttr = parseInt(el.getAttribute('data-page-size'), 10);
    var pageSize = (!isNaN(pageSizeAttr) && pageSizeAttr > 0)
      ? pageSizeAttr
      : ((mode === 'home' && !isNaN(maxAttr) && maxAttr > 0) ? maxAttr : DEFAULT_PAGE_SIZE);

    var thumbWAttr = parseInt(el.getAttribute('data-thumb-width'), 10);
    var feedThumbWidth = (!isNaN(thumbWAttr) && thumbWAttr > 0) ? thumbWAttr : null;

    mountFeed(el, sectionKey, cfg, mode, maxItems, pageSize, hasSearch, feedThumbWidth);
  }

  function initAll() {
    document.querySelectorAll('.ovn-feed[data-section]').forEach(initFeedElement);
    initGlobalSearch();
  }

  window.OVNEngine = {
    init: initAll,
    sections: SECTIONS
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
