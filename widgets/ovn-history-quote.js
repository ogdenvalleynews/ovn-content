/*
 * OVN On This Day in History & Quote of the Day
 * Copyright (c) 2026 S R Communications, Corp. / The Ogden Valley News.
 * All rights reserved. Unauthorized copying or redistribution is prohibited.
 */
(function () {
  function initHistoryQuote() {
    const container = document.getElementById("ovn-history-quote-container");
    if (!container) return;

    // Prevent duplicate style injection
    if (!document.getElementById("ovn-history-quote-styles")) {
      const style = document.createElement("style");
      style.id = "ovn-history-quote-styles";
      style.textContent = `
        @keyframes feedFade {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .feed-content {
          animation: feedFade 0.6s ease-out forwards;
        }
        .history-category {
          margin-top: 15px;
          margin-bottom: 5px;
          font-size: 1em;
          color: #444;
          border-bottom: 1px dotted #ccc;
          padding-bottom: 3px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
      `;
      document.head.appendChild(style);
    }

    // Inject Widget HTML
    container.innerHTML = `
      <div class="feed-wrapper" style="display: flex; flex-wrap: wrap; gap: 20px; justify-content: center; max-width: 1000px; margin: 0 auto; box-sizing: border-box;">

        <!-- History Feed -->
        <div id="history-feed" class="feed-box" style="flex: 1; min-width: 300px; border: 1px solid #e5e5e5; padding: 20px; border-radius: 8px; font-family: inherit; background-color: #ffffff !important; box-shadow: 0 4px 12px rgba(0,0,0,0.05); box-sizing: border-box;">
          <h3 style="margin-top: 0; border-bottom: 2px solid #333; padding-bottom: 10px; font-size: 1.2em; color: #333; margin-bottom: 5px; text-transform: none; letter-spacing: normal;">On This Day in History</h3>

          <h4 class="history-category">Utah</h4>
          <ul id="history-utah" style="list-style-type: none; padding: 0; margin: 0; background: transparent !important;">
            <li style="color: #666; font-style: italic; font-size: 0.9em;">Loading...</li>
          </ul>

          <h4 class="history-category">United States</h4>
          <ul id="history-usa" style="list-style-type: none; padding: 0; margin: 0; background: transparent !important;">
            <li style="color: #666; font-style: italic; font-size: 0.9em;">Loading...</li>
          </ul>

          <h4 class="history-category">World</h4>
          <ul id="history-world" style="list-style-type: none; padding: 0; margin: 0; background: transparent !important;">
            <li style="color: #666; font-style: italic; font-size: 0.9em;">Loading...</li>
          </ul>
        </div>

        <!-- Quote Feed -->
        <div id="quote-feed" class="feed-box" style="flex: 1; min-width: 300px; border: 1px solid #e5e5e5; padding: 20px; border-radius: 8px; font-family: inherit; background-color: #ffffff !important; box-shadow: 0 4px 12px rgba(0,0,0,0.05); box-sizing: border-box;">
          <h3 style="margin-top: 0; border-bottom: 2px solid #333; padding-bottom: 10px; font-size: 1.2em; color: #333; margin-bottom: 15px; text-transform: none; letter-spacing: normal;">Quote of the Day</h3>
          <blockquote id="daily-quote" style="font-size: 1.1em; font-style: italic; color: #222; border: none !important; padding: 0; margin: 0 0 10px 0; line-height: 1.5; background: transparent !important; background-color: transparent !important;">
            Loading inspiration...
          </blockquote>
          <div id="quote-author" style="font-weight: bold; color: #555;"></div>
        </div>

      </div>
    `;

    function renderEvents(eventsArray, containerId) {
      const target = document.getElementById(containerId);
      if (!target) return;

      target.innerHTML = "";

      if (!eventsArray || !Array.isArray(eventsArray) || eventsArray.length === 0) {
        target.innerHTML = '<li class="feed-content" style="color: #888; font-style: italic; font-size: 0.9em; margin-bottom: 12px;">No major events recorded on this date.</li>';
        return;
      }

      const topEvents = eventsArray.slice(0, 3);

      topEvents.forEach((event) => {
        const listItem = document.createElement("li");
        listItem.style.marginBottom = "12px";
        listItem.style.lineHeight = "1.4";
        listItem.style.fontSize = "0.95em";
        listItem.innerHTML = `<strong style="color: #222;">${event.year}:</strong> ${event.text}`;
        listItem.className = "feed-content";
        target.appendChild(listItem);
      });
    }

    function loadFeeds() {
      const now = new Date();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const day = String(now.getDate()).padStart(2, "0");
      const todayKey = `${month}-${day}`;

      // --- 1. ISOLATED UTAH FETCH (GitHub ovn-content) ---
      try {
        const utahUrl = `https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-today-in-history.json?v=${Date.now()}`;
        const unpaddedKey = `${now.getMonth() + 1}-${now.getDate()}`;
        fetch(utahUrl)
          .then((res) => {
            if (!res.ok) throw new Error("JSON not found");
            return res.json();
          })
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
            if (worldEl) worldEl.innerHTML = '<li style="color: red;">Failed to load historical events.</li>';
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

            quoteEl.innerHTML = `"${data.quote}"`;
            authorEl.innerHTML = `— ${data.author}`;

            quoteEl.className = "feed-content";
            authorEl.className = "feed-content";
          })
          .catch(() => {
            const quoteEl = document.getElementById("daily-quote");
            const authorEl = document.getElementById("quote-author");
            if (quoteEl && authorEl) {
              quoteEl.innerHTML = `"The only limit to our realization of tomorrow will be our doubts of today."`;
              authorEl.innerHTML = "— Franklin D. Roosevelt";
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
