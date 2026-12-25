/*
 * OVN Ogden Valley Economic Pulse Hub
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

  let chartLibPromise = null;
  function loadChartJs() {
    if (typeof window.Chart !== "undefined") return Promise.resolve();
    if (chartLibPromise) return chartLibPromise;
    chartLibPromise = new Promise((resolve) => {
      const existing = document.getElementById("ovn-chartjs-lib");
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => resolve(), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.id = "ovn-chartjs-lib";
      s.src = "https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js";
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
    return chartLibPromise;
  }

  function initEconomyHub() {
    const container = document.getElementById("ovn-econ-hub");
    if (!container) return;

    injectStylesheet(
      "ovn-econ-fonts",
      "https://fonts.googleapis.com/css2?family=Merriweather:wght@700;900&display=swap"
    );

    if (!document.getElementById("ovn-econ-hub-styles")) {
      const style = document.createElement("style");
      style.id = "ovn-econ-hub-styles";
      style.textContent = `
        #ovn-econ-hub {
          max-width: 1100px;
          margin: 0 auto 24px auto;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #222;
          line-height: 1.55;
        }
        #ovn-econ-hub * { box-sizing: border-box; }

        #ovn-econ-hub .ovn-econ-loading {
          background: #f4f7f9;
          border-radius: 4px;
          border-left: 5px solid #28a745;
          padding: 20px;
          text-align: center;
          color: #666;
          font-style: italic;
        }

        /* Top-Level Navigation Tabs (Matches Weather, Traffic & Ski) */
        #ovn-econ-hub .econ-tabs {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          background: #f4f7f9;
          padding: 12px 14px;
          border-radius: 6px;
          border: 1px solid #dde3ea;
          margin-bottom: 20px;
        }
        #ovn-econ-hub .econ-tab-btn {
          width: 100%;
          padding: 11px 10px;
          font-family: inherit;
          font-size: 13.5px;
          font-weight: 700;
          color: #1f2937;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 5px;
          cursor: pointer;
          text-align: center;
          line-height: 1.25;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }
        #ovn-econ-hub .econ-tab-btn:hover {
          background: #eef2f6;
          border-color: #94a3b8;
        }
        #ovn-econ-hub .econ-tab-btn.active {
          background: #111111;
          color: #ffffff;
          border-color: #111111;
        }

        /* Section Cards (Matches Weather, Traffic & Ski) */
        #ovn-econ-hub .econ-section {
          background: #f4f7f9;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.05);
          border-left: 5px solid #28a745;
          padding: 18px 20px 14px 20px;
          margin-bottom: 22px;
          color: #1f2933;
        }
        #ovn-econ-hub .econ-section:last-child { margin-bottom: 0; }
        #ovn-econ-hub .econ-section--green  { border-left-color: #28a745; }
        #ovn-econ-hub .econ-section--blue   { border-left-color: #3b5fc0; }
        #ovn-econ-hub .econ-section--purple { border-left-color: #6d3ea8; }
        #ovn-econ-hub .econ-section--slate  { border-left-color: #243b53; }

        #ovn-econ-hub .econ-sec-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 14px;
        }
        #ovn-econ-hub .econ-sec-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 20px;
          font-weight: 700;
          color: #111827;
          margin: 0 0 2px 0;
          line-height: 1.25;
        }
        #ovn-econ-hub .econ-sec-sub {
          font-size: 13.5px;
          color: #4b5563;
          margin: 0 0 14px 0;
        }
        #ovn-econ-hub .econ-sec-head .econ-sec-sub {
          margin-bottom: 0;
        }
        #ovn-econ-hub .econ-updated-pill {
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 4px 10px;
          white-space: nowrap;
        }

        #ovn-econ-hub .econ-panel { display: none; }
        #ovn-econ-hub .econ-panel.active { display: block; }

        #ovn-econ-hub .econ-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
        }
        #ovn-econ-hub .econ-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 10px;
          text-align: center;
        }
        #ovn-econ-hub .econ-card-label {
          font-size: 10.5px;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin-bottom: 6px;
        }
        #ovn-econ-hub .econ-card-value {
          font-size: 21px;
          font-weight: 700;
          color: #111827;
          margin-bottom: 4px;
          line-height: 1.2;
        }
        #ovn-econ-hub .econ-card-value.val-up   { color: #1d4ed8; }
        #ovn-econ-hub .econ-card-value.val-down { color: #b91c1c; }
        #ovn-econ-hub .econ-card-value.val-flat { color: #111827; }

        #ovn-econ-hub .econ-card-delta {
          font-size: 11.5px;
          font-weight: 600;
          margin-bottom: 3px;
        }
        #ovn-econ-hub .delta-up   { color: #1d4ed8; }
        #ovn-econ-hub .delta-down { color: #b91c1c; }
        #ovn-econ-hub .delta-flat { color: #4b5563; }

        #ovn-econ-hub .econ-card-note {
          font-size: 10.5px;
          color: #6b7280;
        }

        #ovn-econ-hub .econ-charts-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 14px;
        }
        #ovn-econ-hub .econ-chart-box {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 16px 12px 16px;
        }
        #ovn-econ-hub .econ-chart-box.full-width {
          grid-column: 1 / -1;
        }
        #ovn-econ-hub .econ-chart-title {
          font-size: 11.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: #475569;
          margin: 0 0 10px 0;
        }
        #ovn-econ-hub .econ-chart-wrap {
          position: relative;
          height: 195px;
          width: 100%;
        }

        #ovn-econ-hub .econ-body {
          display: grid;
          grid-template-columns: 1.65fr 1.1fr;
          gap: 20px;
          align-items: start;
        }
        #ovn-econ-hub .econ-headline {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 18px;
          font-weight: 700;
          line-height: 1.3;
          margin: 0 0 10px 0;
          color: #111827;
        }
        #ovn-econ-hub .econ-prose p {
          margin: 0 0 12px 0;
          font-size: 14px;
          color: #1f2937;
        }
        #ovn-econ-hub .econ-prose p:last-child { margin-bottom: 0; }

        #ovn-econ-hub .econ-sidebar {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 16px;
        }
        #ovn-econ-hub .econ-sidebar-title {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: #475569;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 7px;
          margin: 0 0 8px 0;
        }
        #ovn-econ-hub .econ-stat-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 6px 0;
          border-bottom: 1px dashed #e2e8f0;
          font-size: 13px;
          color: #374151;
        }
        #ovn-econ-hub .econ-stat-row:last-child { border-bottom: none; }
        #ovn-econ-hub .econ-stat-val {
          font-weight: 700;
          color: #111827;
          text-align: right;
        }

        /* Citations (Matches Weather, Traffic & Ski) */
        #ovn-econ-hub .econ-source-line {
          margin-top: 10px;
          text-align: right;
          font-size: 11px;
          color: #666;
        }
        #ovn-econ-hub .econ-source-line a {
          color: #5b72dc;
          text-decoration: none;
          font-weight: 600;
        }
        #ovn-econ-hub .econ-source-line a:hover {
          text-decoration: underline;
        }

        @media (max-width: 900px) {
          #ovn-econ-hub .econ-tabs,
          #ovn-econ-hub .econ-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 720px) {
          #ovn-econ-hub .econ-charts-grid,
          #ovn-econ-hub .econ-body { grid-template-columns: 1fr; }
        }
        @media (max-width: 540px) {
          #ovn-econ-hub .econ-tabs,
          #ovn-econ-hub .econ-grid { grid-template-columns: 1fr; }
          #ovn-econ-hub .econ-section { padding: 16px 14px 12px 14px; }
        }
      `;
      document.head.appendChild(style);
    }

    container.innerHTML = `<div class="ovn-econ-loading">Loading Ogden Valley Economic Pulse...</div>`;

    const DATA_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-economy.json";
    const PAGES_URL = "https://ogdenvalleynews.github.io/ovn-content/ovn-economy.json";
    const arrows = { up: "▲", down: "▼" };
    const cacheBust = Math.floor(Date.now() / 300000);

    async function fetchEconomyWithRetry(retries = 3, delayMs = 450) {
      for (let attempt = 0; attempt <= retries; attempt++) {
        const baseUrl = attempt % 2 === 1 ? PAGES_URL : DATA_URL;
        try {
          const res = await fetch(`${baseUrl}?v=${cacheBust}`);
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
    }

    const TAB_DEFS = [
      { key: "real_estate", label: "Real Estate & Permits", subtitle: "ZIP 84310 & Weber County Housing" },
      { key: "employment",  label: "Employment",            subtitle: "Ogden-Clearfield Metro Labor Market" },
      { key: "licensing",   label: "Licensing",             subtitle: "Ogden Valley City Business & STR Permits" },
      { key: "taxes",       label: "Sales, TRT & Property", subtitle: "Municipal Tax Distributions & Certified Rates" }
    ];

    const DEFAULT_TAB_SOURCES = {
      real_estate: [
        { label: "Realtor.com Economic Research (ZIP 84310)", url: "https://www.realtor.com/research/data/" },
        { label: "FRED / U.S. Census Bureau", url: "https://fred.stlouisfed.org/series/BPPRIV049057" }
      ],
      employment: [
        { label: "U.S. Bureau of Labor Statistics (FRED Ogden-Clearfield MSA)", url: "https://fred.stlouisfed.org/series/OGDE249UR" }
      ],
      licensing: [
        { label: "Ogden Valley City Municipal Records", url: "https://www.ogdenvalley.gov/" }
      ],
      taxes: [
        { label: "Utah State Tax Commission", url: "https://tax.utah.gov/sales/distribution" },
        { label: "Weber County Clerk/Auditor", url: "https://www.webercountyutah.gov/Clerk_Auditor/" }
      ]
    };

    function inferChartSource(chartObj, tabKey) {
      if (chartObj && chartObj.source && chartObj.source.label) return [chartObj.source];
      const t = ((chartObj && chartObj.title) || "").toLowerCase();
      if (t.includes("building permits")) return [{ label: "FRED / U.S. Census Bureau (BPPRIV049057)", url: "https://fred.stlouisfed.org/series/BPPRIV049057" }];
      if (t.includes("median list")) return [{ label: "FRED / Realtor.com (MEDLISPRI49057)", url: "https://fred.stlouisfed.org/series/MEDLISPRI49057" }];
      if (t.includes("unemployment")) return [{ label: "FRED / BLS (OGDE249UR)", url: "https://fred.stlouisfed.org/series/OGDE249UR" }];
      if (t.includes("nonfarm")) return [{ label: "FRED / BLS (OGDE249NA)", url: "https://fred.stlouisfed.org/series/OGDE249NA" }];
      return DEFAULT_TAB_SOURCES[tabKey] || [];
    }

    function renderSourceFooter(sources) {
      if (!sources || !sources.length) return "";
      const links = sources.map((s) =>
        s.url
          ? `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label}</a>`
          : `<span>${s.label}</span>`
      ).join(" &middot; ");
      return `<div class="econ-source-line">Source: ${links}</div>`;
    }

    const renderedCharts = {};

    function getCharts(sec) {
      return [sec.chart, sec.chart2, sec.chart3].filter(
        (c) => c && c.series && c.series.length
      );
    }

    function formatValue(val, fmt) {
      const num = Number(val);
      if (fmt === "currency_k") return `$${Math.round(num / 1000)}k`;
      if (fmt === "pct") return `${num.toFixed(1)}%`;
      if (fmt === "k") return `${num.toFixed(1)}k`;
      return Math.round(num).toLocaleString();
    }

    function fmtDateLabel(isoDate) {
      if (/^\d{4}$/.test(String(isoDate))) return String(isoDate);
      const parts = String(isoDate).split("-");
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2] || 1));
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    function drawChart(canvasId, chartObj) {
      if (renderedCharts[canvasId] || !chartObj || !chartObj.series || !chartObj.series.length) return;
      const ctx = document.getElementById(canvasId);
      if (!ctx || typeof window.Chart === "undefined") return;

      renderedCharts[canvasId] = new window.Chart(ctx, {
        type: "line",
        data: {
          labels: chartObj.series.map((pt) => fmtDateLabel(pt.date)),
          datasets: [{
            data: chartObj.series.map((pt) => pt.value),
            borderColor: chartObj.color || "#3b5fc0",
            backgroundColor: (chartObj.color || "#3b5fc0") + "18",
            borderWidth: 2,
            pointRadius: chartObj.series.length > 40 ? 0 : 2.5,
            pointHoverRadius: 4,
            fill: true,
            tension: 0.2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (item) => formatValue(item.parsed.y, chartObj.format)
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6, font: { size: 11 } }
            },
            y: {
              ticks: {
                font: { size: 11 },
                callback: (v) => formatValue(v, chartObj.format)
              }
            }
          }
        }
      });
    }

    function activateTab(tabKey, tabsData) {
      container.querySelectorAll(".econ-tab-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tabKey);
      });
      container.querySelectorAll(".econ-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.dataset.panel === tabKey);
      });

      const section = tabsData && tabsData[tabKey];
      if (section) {
        const charts = getCharts(section);
        if (charts.length) {
          loadChartJs().then(() => {
            charts.forEach((ch, idx) => {
              drawChart(`econ-chart-${tabKey}-${idx + 1}`, ch);
            });
          });
        }
      }
    }

    fetchEconomyWithRetry()
      .then((data) => {
        const tabsHtml = TAB_DEFS.map((t, idx) => `
          <button type="button" class="econ-tab-btn ${idx === 0 ? "active" : ""}" data-tab="${t.key}">
            ${t.label}
          </button>
        `).join("");

        const panelsHtml = TAB_DEFS.map((t, idx) => {
          const sec = data.tabs && data.tabs[t.key];
          if (!sec) return "";
          const tabSources = (sec.sources && sec.sources.length) ? sec.sources : DEFAULT_TAB_SOURCES[t.key];

          const cardsHtml = (sec.cards || []).map((c) => {
            const trend = c.trend || "flat";
            const arrowPrefix = arrows[trend] ? `${arrows[trend]} ` : "";
            return `
              <div class="econ-card">
                <div class="econ-card-label">${c.label}</div>
                <div class="econ-card-value val-${trend}">${c.value}</div>
                <div class="econ-card-delta delta-${trend}">${arrowPrefix}${c.delta}</div>
                <div class="econ-card-note">${c.note}</div>
              </div>
            `;
          }).join("");

          const charts = getCharts(sec);
          const chartsSectionHtml = charts.length ? `
            <div class="econ-section econ-section--blue">
              <h3 class="econ-sec-title">Historical Trends</h3>
              <p class="econ-sec-sub">${t.subtitle}</p>
              <div class="econ-charts-grid">
                ${charts.map((ch, i) => {
                  const isFullWidth = charts.length % 2 === 1 && i === charts.length - 1;
                  return `
                    <div class="econ-chart-box ${isFullWidth ? "full-width" : ""}">
                      <h4 class="econ-chart-title">${ch.title}</h4>
                      <div class="econ-chart-wrap"><canvas id="econ-chart-${t.key}-${i + 1}"></canvas></div>
                      ${renderSourceFooter(inferChartSource(ch, t.key))}
                    </div>`;
                }).join("")}
              </div>
            </div>
          ` : "";

          const proseHtml = (sec.paragraphs || []).map((p) => `<p>${p}</p>`).join("");
          const highlightsHtml = (sec.highlights || []).map((h) => `
            <div class="econ-stat-row">
              <span>${h.label}</span>
              <span class="econ-stat-val">${h.value}</span>
            </div>
          `).join("");

          const takeawayText = (sec.takeaway || "").trim();
          const takeawayHtml = takeawayText ? `
            <div class="econ-section econ-section--slate">
              <h3 class="econ-sec-title">What It Means Locally</h3>
              <p class="econ-sec-sub">${t.label} &bull; Ogden Valley News Takeaway</p>
              <div class="econ-prose">
                ${takeawayText.split(/\n\s*\n/).map((p) => `<p>${p.trim()}</p>`).join("")}
              </div>
              <div class="econ-source-line">Compiled by <a href="https://www.ogdenvalleynews.com" target="_blank" rel="noopener noreferrer">The Ogden Valley News</a></div>
            </div>
          ` : "";

          return `
            <div class="econ-panel ${idx === 0 ? "active" : ""}" data-panel="${t.key}">
              <div class="econ-section econ-section--green">
                <div class="econ-sec-head">
                  <div>
                    <h2 class="econ-sec-title">${t.label}</h2>
                    <p class="econ-sec-sub">${t.subtitle}</p>
                  </div>
                  <div class="econ-updated-pill">Updated ${data.updated}</div>
                </div>
                <div class="econ-grid">${cardsHtml}</div>
                ${renderSourceFooter(tabSources)}
              </div>

              ${chartsSectionHtml}

              <div class="econ-section econ-section--purple">
                <h3 class="econ-sec-title">Local Economic Update</h3>
                <p class="econ-sec-sub">${t.label} &bull; Ogden Valley City, UT</p>
                <div class="econ-body">
                  <div class="econ-prose">
                    <h4 class="econ-headline">${sec.headline || ""}</h4>
                    ${proseHtml}
                  </div>
                  <aside class="econ-sidebar">
                    <div class="econ-sidebar-title">Category Breakdown</div>
                    ${highlightsHtml}
                  </aside>
                </div>
                ${renderSourceFooter(tabSources)}
              </div>

              ${takeawayHtml}
            </div>
          `;
        }).join("");

        container.innerHTML = `
          <nav class="econ-tabs" aria-label="Economic Categories">${tabsHtml}</nav>
          ${panelsHtml}
        `;

        container.querySelectorAll(".econ-tab-btn").forEach((btn) => {
          btn.addEventListener("click", () => activateTab(btn.dataset.tab, data.tabs));
        });

        const rawTarget = (
          new URLSearchParams(window.location.search).get("tab") ||
          window.location.hash.replace(/^#/, "")
        ).toLowerCase().replace(/-/g, "_");
        const initialTab = (data.tabs && data.tabs[rawTarget]) ? rawTarget : "real_estate";
        activateTab(initialTab, data.tabs);
      })
      .catch(() => {
        container.innerHTML = `<p style="font-family:sans-serif;color:#627d98;">Economic Pulse data is temporarily unavailable. Please check back shortly.</p>`;
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initEconomyHub);
  } else {
    initEconomyHub();
  }
})();