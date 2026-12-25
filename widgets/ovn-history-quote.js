/*
 * OVN On This Day in History & Quote of the Day
 * Copyright (c) 2026 S R Communications, Corp. / The Ogden Valley News.
 * All rights reserved. Unauthorized copying or redistribution is prohibited.
 */
(function () {
  function injectStylesheet(id, href) {
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }

  function initHistoryQuote() {
    const container = document.getElementById("ovn-history-quote-container");
    if (!container) return;

    injectStylesheet(
      "ovn-history-quote-fonts",
      "https://fonts.googleapis.com/css2?family=Merriweather:wght@700;900&display=swap"
    );

    if (!document.getElementById("ovn-history-quote-styles")) {
      const style = document.createElement("style");
      style.id = "ovn-history-quote-styles";
      style.textContent = `
        @keyframes ovnFeedFade {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        #ovn-history-quote-container {
          max-width: 1100px;
          margin: 0 auto 24px auto;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #222;
          line-height: 1.55;
        }
        #ovn-history-quote-container * { box-sizing: border-box; }

        #ovn-history-quote-container .ovn-hq-grid {
          display: grid;
          grid-template-columns: 1.5fr 1fr;
          gap: 18px;
          align-items: stretch;
        }

        /* Section Cards (Matches Weather, Traffic, Ski & Economy) */
        #ovn-history-quote-container .ovn-hq-section {
          background: #f4f7f9;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.05);
          border-left: 5px solid #28a745;
          padding: 18px 20px 14px 20px;
          color: #1f2933;
          display: flex;
          flex-direction: column;
        }
        #ovn-history-quote-container .ovn-hq-section--green { border-left-color: #28a745; }
        #ovn-history-quote-container .ovn-hq-section--blue  { border-left-color: #3b5fc0; }

        #ovn-history-quote-container .ovn-hq-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 12px;
        }
        #ovn-history-quote-container .ovn-hq-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 20px;
          font-weight: 700;
          color: #111827;
          margin: 0 0 2px 0;
          line-height: 1.25;
        }
        #ovn-history-quote-container .ovn-hq-sub {
          font-size: 13.5px;
          color: #4b5563;
          margin: 0;
        }
        #ovn-history-quote-container .ovn-hq-date-pill {
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 4px 10px;
          white-space: nowrap;
        }

        /* Inner White Content Cards */
        #ovn-history-quote-container .ovn-hq-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 16px;
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        #ovn-history-quote-container .ovn-hq-card--quote {
          justify-content: center;
          padding: 20px 22px;
        }

        /* History Categories */
        #ovn-history-quote-container .ovn-hq-cat-block {
          margin-bottom: 14px;
        }
        #ovn-history-quote-container .ovn-hq-cat-block:last-child {
          margin-bottom: 0;
        }
        #ovn-history-quote-container .ovn-hq-cat-title {
          font-family: inherit;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.45px;
          color: #475569;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 5px;
          margin: 0 0 8px 0;
        }
        #ovn-history-quote-container .ovn-hq-list {
          list-style: none !important;
          padding: 0 !important;
          margin: 0 !important;
          background: transparent !important;
        }
        #ovn-history-quote-container .ovn-hq-item {
          padding: 6px 0;
          border-bottom: 1px dashed #e2e8f0;
          font-size: 13.5px;
          line-height: 1.45;
          color: #1f2937;
          animation: ovnFeedFade 0.5s ease-out forwards;
        }
        #ovn-history-quote-container .ovn-hq-item:first-child { padding-top: 0; }
        #ovn-history-quote-container .ovn-hq-item:last-child  { border-bottom: none; padding-bottom: 0; }
        #ovn-history-quote-container .ovn-hq-year {
          font-weight: 700;
          color: #111827;
        }
        #ovn-history-quote-container .ovn-hq-empty {
          font-size: 13px;
          color: #64748b;
          font-style: italic;
          padding: 2px 0;
          animation: ovnFeedFade 0.5s ease-out forwards;
        }

        /* Quote Styling (Overrides Weebly blockquote rules) */
        #ovn-history-quote-container .ovn-hq-quote-mark {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 36px;
          line-height: 0.8;
          color: #3b5fc0;
          margin-bottom: 10px;
          user-select: none;
        }
        #ovn-history-quote-container .ovn-hq-quote {
          font-family: 'Merriweather', Georgia, serif !important;
          font-size: 16px !important;
          font-style: italic !important;
          color: #111827 !important;
          line-height: 1.65 !important;
          border: none !important;
          padding: 0 !important;
          margin: 0 0 14px 0 !important;
          background: transparent !important;
          animation: ovnFeedFade 0.5s ease-out forwards;
        }
        #ovn-history-quote-container .ovn-hq-author {
          font-size: 13.5px;
          font-weight: 700;
          color: #475569;
          padding-top: 10px;
          border-top: 1px solid #e2e8f0;
          animation: ovnFeedFade 0.5s ease-out forwards;
        }

        /* Citations (Matches Weather, Traffic, Ski & Economy) */
        #ovn-history-quote-container .ovn-hq-citation {
          font-size: 11px;
          color: #666;
          text-align: right;
          margin-top: 10px;
        }
        #ovn-history-quote-container .ovn-hq-citation a {
          color: #5b72dc;
          text-decoration: none;
          font-weight: 600;
        }
        #ovn-history-quote-container .ovn-hq-citation a:hover {
          text-decoration: underline;
        }

        @media (max-width: 780px) {
          #ovn-history-quote-container .ovn-hq-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 540px) {
          #ovn-history-quote-container .ovn-hq-section {
            padding: 16px 14px 12px 14px;
          }
        }
      `;
      document.head.appendChild(style);
    }

    // Inject Widget HTML
    container.innerHTML = `
      <div class="ovn-hq-grid">
        <!-- History Section (Green Border) -->
        <section id="history-feed" class="ovn-hq-section ovn-hq-section--green">
          <div class="ovn-hq-head">
            <div>
              <h2 class="ovn-hq-title">On This Day in History</h2>
              <p class="ovn-hq-sub">Utah, United States &amp; World Milestones</p>
            </div>
            <div id="ovn-hq-date-pill" class="ovn-hq-date-pill"></div>
          </div>

          <div class="ovn-hq-card">
            <div class="ovn-hq-cat-block">
              <h4 class="ovn-hq-cat-title">Utah</h4>
              <ul id="history-utah" class="ovn-hq-list">
                <li class="ovn-hq-empty">Loading Utah history...</li>
              </ul>
            </div>

            <div class="ovn-hq-cat-block">
              <h4 class="ovn-hq-cat-title">United States</h4>
              <ul id="history-usa" class="ovn-hq-list">
                <li class="ovn-hq-empty">Loading U.S. history...</li>
              </ul>
            </div>

            <div class="ovn-hq-cat-block">
              <h4 class="ovn-hq-cat-title">World</h4>
              <ul id="history-world" class="ovn-hq-list">
                <li class="ovn-hq-empty">Loading world history...</li>
              </ul>
            </div>
          </div>

          <div class="ovn-hq-citation">
            Source: <a href="https://www.ogdenvalleynews.com" target="_blank" rel="noopener noreferrer">OVN Utah Archive</a> &middot; <a href="https://en.wikipedia.org/wiki/Wikipedia:Selected_anniversaries" target="_blank" rel="noopener noreferrer">Wikipedia On This Day</a>
          </div>
        </section>

        <!-- Quote Section (Blue Border) -->
        <section id="quote-feed" class="ovn-hq-section ovn-hq-section--blue">
          <div class="ovn-hq-head">
            <div>
              <h2 class="ovn-hq-title">Quote of the Day</h2>
              <p class="ovn-hq-sub">Daily Perspective &amp; Inspiration</p>
            </div>
          </div>

          <div class="ovn-hq-card ovn-hq-card--quote">
            <div class="ovn-hq-quote-mark" aria-hidden="true">&ldquo;</div>
            <blockquote id="daily-quote" class="ovn-hq-quote">Loading inspiration...</blockquote>
            <div id="quote-author" class="ovn-hq-author"></div>
          </div>

          <div class="ovn-hq-citation">
            Refreshes daily at midnight &middot; <a href="https://www.ogdenvalleynews.com" target="_blank" rel="noopener noreferrer">The Ogden Valley News</a>
          </div>
        </section>
      </div>
    `;

    function renderEvents(eventsArray, containerId) {
      const target = document.getElementById(containerId);
      if (!target) return;

      target.innerHTML = "";

      if (!eventsArray || !Array.isArray(eventsArray) || eventsArray.length === 0) {
        target.innerHTML = '<li class="ovn-hq-empty">No major events recorded on this date.</li>';
        return;
      }

      const topEvents = eventsArray.slice(0, 3);
      topEvents.forEach((event) => {
        const listItem = document.createElement("li");
        listItem.className = "ovn-hq-item";
        listItem.innerHTML = `<span class="ovn-hq-year">${event.year}:</span> ${event.text}`;
        target.appendChild(listItem);
      });
    }

    function loadFeeds() {
      const now = new Date();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const day = String(now.getDate()).padStart(2, "0");
      const todayKey = `${month}-${day}`;

      const datePill = document.getElementById("ovn-hq-date-pill");
      if (datePill) {
        datePill.textContent = now.toLocaleDateString("en-US", { month: "long", day: "numeric" });
      }

      // --- 1. ISOLATED UTAH FETCH (GitHub ovn-content with retry + Pages failover) ---
      try {
        const UTAH_RAW_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-today-in-history.json";
        const UTAH_PAGES_URL = "https://ogdenvalleynews.github.io/ovn-content/ovn-today-in-history.json";
        const UTAH_BUCKET_MS = 15 * 60 * 1000;
        const bucket = Math.floor(Date.now() / UTAH_BUCKET_MS);
        const unpaddedKey = `${now.getMonth() + 1}-${now.getDate()}`;

        const fetchUtahWithRetry = async (retries = 3, delayMs = 450) => {
          for (let attempt = 0; attempt <= retries; attempt++) {
            const baseUrl = attempt % 2 === 1 ? UTAH_PAGES_URL : UTAH_RAW_URL;
            try {
              const res = await fetch(`${baseUrl}?v=${bucket}`);
              if (res.ok) return await res.json();
              const retryable = res.status === 503 || res.status === 429 || res.status >= 500;
              if (retryable && attempt < retries) {
                const jitter = Math.floor(Math.random() * 150);
                await new Promise((r) => setTimeout(r, delayMs * (attempt + 1) + jitter));
                continue;
              }
              throw new Error(`HTTP ${res.status}`);
            } catch (err) {
              if (attempt === retries) throw err;
              const jitter = Math.floor(Math.random() * 150);
              await new Promise((r) => setTimeout(r, delayMs * (attempt + 1) + jitter));
            }
          }
        };

        fetchUtahWithRetry()
          .then((data) => {
            const utahEvents = (data && (data[todayKey] || data[unpaddedKey])) || [];
            renderEvents(utahEvents, "history-utah");
          })
          .catch(() => {
            renderEvents([], "history-utah");
          });
      } catch {
        renderEvents([], "history-utah");
      }

      // --- 2. ISOLATED WIKIPEDIA FETCH ---
      try {
        const historyApiUrl = `https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${month}/${day}`;
        fetch(historyApiUrl)
          .then((res) => res.json())
          .then((data) => {
            if (!data || !data.events) throw new Error("No events");
            const allEvents = data.events.reverse();

            const usaEvents = [];
            const worldEvents = [];
            const usaKeywords = [
              "united states", "u.s.", "american", "washington", "new york",
              "california", "texas", "president", "congress", "supreme court"
            ];

            allEvents.forEach((event) => {
              const textLower = event.text.toLowerCase();
              if (usaKeywords.some((kw) => textLower.includes(kw))) {
                usaEvents.push(event);
              } else {
                worldEvents.push(event);
              }
            });

            renderEvents(usaEvents, "history-usa");
            renderEvents(worldEvents, "history-world");
          })
          .catch(() => {
            const worldEl = document.getElementById("history-world");
            const usaEl = document.getElementById("history-usa");
            if (worldEl) worldEl.innerHTML = '<li class="ovn-hq-empty" style="color:#b91c1c;">Failed to load historical events.</li>';
            if (usaEl) usaEl.innerHTML = "";
          });
      } catch {}

      // --- 3. ISOLATED QUOTE FETCH ---
      try {
        const quoteApiUrl = "https://dummyjson.com/quotes/random";
        fetch(quoteApiUrl)
          .then((response) => {
            if (!response.ok) throw new Error("Network error");
            return response.json();
          })
          .then((data) => {
            const quoteEl = document.getElementById("daily-quote");
            const authorEl = document.getElementById("quote-author");
            if (!quoteEl || !authorEl) return;

            quoteEl.textContent = data.quote;
            authorEl.textContent = `— ${data.author}`;
          })
          .catch(() => {
            const quoteEl = document.getElementById("daily-quote");
            const authorEl = document.getElementById("quote-author");
            if (quoteEl && authorEl) {
              quoteEl.textContent = "The only limit to our realization of tomorrow will be our doubts of today.";
              authorEl.textContent = "— Franklin D. Roosevelt";
            }
          });
      } catch {}
    }

    function scheduleMidnightRefresh() {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      const msUntilMidnight = nextMidnight.getTime() - now.getTime();

      setTimeout(() => {
        loadFeeds();
        scheduleMidnightRefresh();
      }, msUntilMidnight);
    }

    loadFeeds();
    scheduleMidnightRefresh();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHistoryQuote);
  } else {
    initHistoryQuote();
  }
})();
