/*
 * OVN Live Traffic, Canyon Conditions & UDOT AADT Hub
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

  function ensureLeaflet(callback) {
    if (typeof window.L !== "undefined") {
      callback();
      return;
    }
    const existing = document.getElementById("ovn-leaflet-js");
    if (existing) {
      existing.addEventListener("load", callback, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "ovn-leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = callback;
    document.head.appendChild(script);
  }

  function initTrafficHub() {
    const container = document.getElementById("ovn-traffic-hub");
    if (!container) return;

    // Load Merriweather & Leaflet CSS if not already present
    injectStylesheet(
      "ovn-traffic-fonts",
      "https://fonts.googleapis.com/css2?family=Merriweather:wght@700;900&display=swap"
    );
    injectStylesheet(
      "ovn-leaflet-css",
      "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    );

    // Prevent duplicate style injection
    if (!document.getElementById("ovn-traffic-hub-styles")) {
      const style = document.createElement("style");
      style.id = "ovn-traffic-hub-styles";
      style.textContent = `
        /* Container Styling (Matches Weather Suite) */
        #ovn-traffic-hub {
          max-width: 1100px;
          margin: 0 auto 24px auto;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #222;
          line-height: 1.55;
        }
        #ovn-traffic-hub * { box-sizing: border-box; }

        /* Top-Level Navigation Tabs (Matches Weather Suite) */
        #ovn-traffic-hub .ovn-t-nav {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 10px;
          background: #f4f7f9;
          padding: 12px 14px;
          border-radius: 6px;
          border: 1px solid #dde3ea;
          margin-bottom: 20px;
        }
        #ovn-traffic-hub .ovn-t-tab-btn {
          width: 100%;
          padding: 11px 12px;
          font-size: 14px;
          font-weight: 700;
          font-family: inherit;
          text-align: center;
          background: #ffffff;
          color: #1f2937;
          border: 1px solid #cbd5e1;
          border-radius: 5px;
          cursor: pointer;
          line-height: 1.25;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }
        #ovn-traffic-hub .ovn-t-tab-btn:hover {
          background: #eef2f6;
          border-color: #94a3b8;
        }
        #ovn-traffic-hub .ovn-t-tab-btn.active {
          background: #111111;
          color: #ffffff;
          border-color: #111111;
        }

        #ovn-traffic-hub .ovn-t-panel { display: none; }
        #ovn-traffic-hub .ovn-t-panel.active { display: block; }

        /* Shared Section Cards (Matches Weather & Environment Suite) */
        #ovn-traffic-hub .ovn-t-section {
          background: #f4f7f9;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.05);
          border-left: 5px solid #28a745;
          padding: 18px 20px 14px 20px;
          margin-bottom: 22px;
          color: #1f2933;
        }
        #ovn-traffic-hub .ovn-t-section:last-child { margin-bottom: 0; }
        #ovn-traffic-hub .ovn-t-section--green  { border-left-color: #28a745; }
        #ovn-traffic-hub .ovn-t-section--blue   { border-left-color: #3b5fc0; }
        #ovn-traffic-hub .ovn-t-section--purple { border-left-color: #6d3ea8; }
        #ovn-traffic-hub .ovn-t-section--slate  { border-left-color: #243b53; }

        #ovn-traffic-hub .ovn-t-sec-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 12px;
        }
        #ovn-traffic-hub .ovn-t-sec-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 20px;
          font-weight: 700;
          color: #111827;
          margin: 0 0 2px 0;
          line-height: 1.25;
        }
        #ovn-traffic-hub .ovn-t-sec-sub {
          font-size: 13.5px;
          color: #4b5563;
          margin: 0 0 14px 0;
        }
        #ovn-traffic-hub .ovn-t-sec-head .ovn-t-sec-sub {
          margin-bottom: 0;
        }
        #ovn-traffic-hub .ovn-t-updated-pill {
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 4px 10px;
          white-space: nowrap;
        }

        /* Live Status Banner (Matches Weather/Env Live Banner) */
        #ovn-traffic-hub .ovn-t-alert {
          display: flex;
          align-items: center;
          gap: 9px;
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          color: #064e3b;
          border-radius: 5px;
          padding: 8px 12px;
          margin-bottom: 12px;
          font-size: 12.5px;
          font-weight: 600;
          line-height: 1.35;
        }
        #ovn-traffic-hub .ovn-t-alert-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #16a34a;
          flex-shrink: 0;
          box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.2);
        }
        #ovn-traffic-hub .ovn-t-alert.warn {
          background: #fffbeb;
          border-color: #fcd34d;
          color: #78350f;
        }
        #ovn-traffic-hub .ovn-t-alert.warn .ovn-t-alert-dot {
          background: #d97706;
          box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.2);
        }
        #ovn-traffic-hub .ovn-t-alert.danger {
          background: #fef2f2;
          border-color: #fecaca;
          color: #991b1b;
        }
        #ovn-traffic-hub .ovn-t-alert.danger .ovn-t-alert-dot {
          background: #dc2626;
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.2);
        }

        /* Map */
        #ovn-traffic-hub .ovn-t-map {
          width: 100%;
          height: 480px;
          border: 1px solid #cbd5e1;
          border-radius: 5px;
          background: #e5e7eb;
          z-index: 1;
          margin-bottom: 12px;
        }

        /* Map Toolbar Grid */
        #ovn-traffic-hub .ovn-t-btn-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 8px;
          margin-bottom: 12px;
        }
        #ovn-traffic-hub .ovn-t-btn {
          padding: 8px 8px;
          min-height: 36px;
          border-radius: 4px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          color: #1f2937;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          line-height: 1.2;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }
        #ovn-traffic-hub .ovn-t-btn:hover { background: #e9ecef; }
        #ovn-traffic-hub .ovn-t-btn.reset-btn { background: #111111; color: #ffffff; border-color: #111111; }
        #ovn-traffic-hub .ovn-t-btn.reset-btn:hover { background: #262626; }
        #ovn-traffic-hub #ovn-t-toggle-flow { border: 2px solid #16a34a; }
        #ovn-traffic-hub #ovn-t-toggle-flow.on { background: #16a34a; color: #ffffff; }
        #ovn-traffic-hub #ovn-t-toggle-events { border: 2px solid #dc2626; }
        #ovn-traffic-hub #ovn-t-toggle-events.on { background: #dc2626; color: #ffffff; }
        #ovn-traffic-hub #ovn-t-toggle-cams { border: 2px solid #111111; }
        #ovn-traffic-hub #ovn-t-toggle-cams.on { background: #111111; color: #ffffff; }
        #ovn-traffic-hub #ovn-t-toggle-rwis { border: 2px solid #0284c7; }
        #ovn-traffic-hub #ovn-t-toggle-rwis.on { background: #0284c7; color: #ffffff; }
        #ovn-traffic-hub #ovn-t-toggle-plows { border: 2px solid #ea580c; }
        #ovn-traffic-hub #ovn-t-toggle-plows.on { background: #ea580c; color: #ffffff; }

        /* Legend */
        #ovn-traffic-hub .ovn-t-legend {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px 14px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          padding: 8px 12px;
          font-size: 12px;
          font-weight: 600;
          color: #334155;
        }
        #ovn-traffic-hub .ovn-t-swatch {
          display: inline-block;
          width: 16px;
          height: 4px;
          border-radius: 2px;
          vertical-align: middle;
          margin-right: 5px;
        }

        /* Corridor Speed Cards */
        #ovn-traffic-hub .ovn-t-corridors {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }
        #ovn-traffic-hub .ovn-t-corr-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-left: 4px solid #16a34a;
          border-radius: 5px;
          padding: 12px 12px;
          cursor: pointer;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
          transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        #ovn-traffic-hub .ovn-t-corr-card:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 10px rgba(15, 23, 42, 0.08);
        }
        #ovn-traffic-hub .ovn-t-corr-name {
          font-size: 12px;
          font-weight: 700;
          color: #334155;
          margin-bottom: 4px;
          line-height: 1.25;
        }
        #ovn-traffic-hub .ovn-t-corr-speed {
          font-size: 20px;
          font-weight: 700;
          color: #111827;
          line-height: 1.2;
        }
        #ovn-traffic-hub .ovn-t-corr-meta {
          font-size: 11px;
          color: #64748b;
          margin-top: 3px;
        }

        /* Incidents List */
        #ovn-traffic-hub .ovn-t-events-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        #ovn-traffic-hub .ovn-t-event-item {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-left: 4px solid #d97706;
          border-radius: 5px;
          padding: 10px 14px;
          font-size: 13.5px;
          color: #1f2937;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        }
        #ovn-traffic-hub .ovn-t-event-item.closure { border-left-color: #dc2626; }
        #ovn-traffic-hub .ovn-t-event-head {
          font-weight: 700;
          color: #111827;
          margin-bottom: 2px;
        }

        /* Map Pins */
        #ovn-traffic-hub .ovn-pin {
          display: flex;
          align-items: center;
          justify-content: center;
          filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45));
          cursor: pointer;
        }

        /* =========================================================
           TAB 2: TRAFFIC TRENDS (UDOT AADT) — MATCHES ENV PANELS
           ========================================================= */
        #ovn-traffic-hub .ovn-aadt-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }
        #ovn-traffic-hub .ovn-aadt-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 10px;
          text-align: center;
        }
        #ovn-traffic-hub .ovn-aadt-card-label {
          font-size: 10.5px;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin-bottom: 6px;
        }
        #ovn-traffic-hub .ovn-aadt-card-value {
          font-size: 21px;
          font-weight: 700;
          color: #111827;
          margin-bottom: 4px;
          line-height: 1.2;
        }
        #ovn-traffic-hub .ovn-aadt-card-value.val-up   { color: #1d4ed8; }
        #ovn-traffic-hub .ovn-aadt-card-value.val-down { color: #b91c1c; }
        #ovn-traffic-hub .ovn-aadt-card-value.val-flat { color: #111827; }

        #ovn-traffic-hub .ovn-aadt-card-delta {
          font-size: 11.5px;
          font-weight: 600;
          margin-bottom: 3px;
        }
        #ovn-traffic-hub .ovn-aadt-card-delta.delta-up   { color: #1d4ed8; }
        #ovn-traffic-hub .ovn-aadt-card-delta.delta-down { color: #b91c1c; }
        #ovn-traffic-hub .ovn-aadt-card-delta.delta-flat { color: #4b5563; }

        #ovn-traffic-hub .ovn-aadt-card-note {
          font-size: 10.5px;
          color: #6b7280;
          line-height: 1.35;
        }

        #ovn-traffic-hub .ovn-aadt-charts-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 14px;
        }
        #ovn-traffic-hub .ovn-aadt-chart-box {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 16px 12px 16px;
        }
        #ovn-traffic-hub .ovn-aadt-chart-box.full-width {
          grid-column: 1 / -1;
        }
        #ovn-traffic-hub .ovn-aadt-chart-title {
          font-size: 11.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: #475569;
          margin: 0 0 10px 0;
        }
        #ovn-traffic-hub .ovn-aadt-chart-wrap {
          position: relative;
          height: 195px;
          width: 100%;
        }

        #ovn-traffic-hub .ovn-aadt-body {
          display: grid;
          grid-template-columns: 1.65fr 1.1fr;
          gap: 20px;
          align-items: start;
        }
        #ovn-traffic-hub .ovn-aadt-headline {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 18px;
          font-weight: 700;
          line-height: 1.3;
          margin: 0 0 10px 0;
          color: #111827;
        }
        #ovn-traffic-hub .ovn-aadt-prose p {
          margin: 0 0 12px 0;
          font-size: 14px;
          color: #1f2937;
        }
        #ovn-traffic-hub .ovn-aadt-prose p:last-child { margin-bottom: 0; }

        #ovn-traffic-hub .ovn-aadt-sidebar {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 16px;
        }
        #ovn-traffic-hub .ovn-aadt-sidebar-title {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: #475569;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 7px;
          margin: 0 0 8px 0;
        }
        #ovn-traffic-hub .ovn-aadt-stat-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 6px 0;
          border-bottom: 1px dashed #e2e8f0;
          font-size: 13px;
          color: #374151;
        }
        #ovn-traffic-hub .ovn-aadt-stat-row:last-child { border-bottom: none; }
        #ovn-traffic-hub .ovn-aadt-stat-val {
          font-weight: 700;
          color: #111827;
          text-align: right;
        }

        /* Citations (Matches Weather Suite) */
        #ovn-traffic-hub .ovn-t-citation {
          font-size: 11px;
          color: #666;
          text-align: right;
          margin-top: 10px;
        }
        #ovn-traffic-hub .ovn-t-citation a {
          color: #5b72dc;
          text-decoration: none;
          font-weight: 600;
        }
        #ovn-traffic-hub .ovn-t-citation a:hover {
          text-decoration: underline;
        }

        /* Lightbox */
        #ovn-traffic-hub .ovn-t-lb {
          display: none;
          position: fixed;
          inset: 0;
          z-index: 99999;
          background: rgba(0, 0, 0, 0.85);
          align-items: center;
          justify-content: center;
          padding: 20px;
        }
        #ovn-traffic-hub .ovn-t-lb.open { display: flex; }
        #ovn-traffic-hub .ovn-t-lb-inner {
          background: #ffffff;
          border-radius: 6px;
          max-width: 820px;
          width: 100%;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
        }
        #ovn-traffic-hub .ovn-t-lb.card-mode .ovn-t-lb-inner { max-width: 460px; }
        #ovn-traffic-hub .ovn-t-lb-stage { background: #000000; text-align: center; }
        #ovn-traffic-hub .ovn-t-lb.card-mode .ovn-t-lb-stage { background: #f4f7f9; padding: 16px; text-align: left; }
        #ovn-traffic-hub .ovn-t-lb-stage img { width: 100%; max-height: 70vh; object-fit: contain; display: block; margin: 0 auto; }
        #ovn-traffic-hub .ovn-t-lb-bar {
          padding: 12px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          background: #ffffff;
          border-top: 1px solid #e2e8f0;
        }
        #ovn-traffic-hub .ovn-t-close {
          background: #111111;
          color: #ffffff;
          border: none;
          padding: 6px 14px;
          border-radius: 4px;
          cursor: pointer;
          font-weight: 700;
          font-family: inherit;
        }

        @media (max-width: 900px) {
          #ovn-traffic-hub .ovn-t-btn-grid { grid-template-columns: repeat(3, 1fr); }
          #ovn-traffic-hub .ovn-t-corridors,
          #ovn-traffic-hub .ovn-aadt-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 720px) {
          #ovn-traffic-hub .ovn-aadt-charts-grid,
          #ovn-traffic-hub .ovn-aadt-body { grid-template-columns: 1fr; }
        }
        @media (max-width: 540px) {
          #ovn-traffic-hub .ovn-t-nav { grid-template-columns: 1fr; }
          #ovn-traffic-hub .ovn-t-map { height: 360px; }
          #ovn-traffic-hub .ovn-t-btn-grid { grid-template-columns: repeat(2, 1fr); }
          #ovn-traffic-hub .ovn-t-corridors,
          #ovn-traffic-hub .ovn-aadt-grid { grid-template-columns: 1fr; }
        }
      `;
      document.head.appendChild(style);
    }

    // Inject Widget HTML
    container.innerHTML = `
      <nav class="ovn-t-nav" aria-label="Traffic Hub Views">
        <button type="button" class="ovn-t-tab-btn active" data-t-tab="live">Live Traffic &amp; Cams</button>
        <button type="button" class="ovn-t-tab-btn" data-t-tab="trends">Traffic Trends (UDOT AADT)</button>
      </nav>

      <!-- TAB 1: LIVE TRAFFIC & CAMS -->
      <div class="ovn-t-panel active" data-t-panel="live">
        <div class="ovn-t-section ovn-t-section--green">
          <div class="ovn-t-sec-head">
            <div>
              <h2 class="ovn-t-sec-title">Ogden Valley Live Traffic &amp; Canyon Cams</h2>
              <p class="ovn-t-sec-sub">Live Corridor Speeds &bull; UDOT Incidents, Cameras, Road Weather &amp; Snowplows</p>
            </div>
            <div class="ovn-t-updated-pill" id="ovn-t-updated">Updating...</div>
          </div>

          <div id="ovn-t-alert" class="ovn-t-alert">
            <span class="ovn-t-alert-dot" aria-hidden="true"></span>
            <span id="ovn-t-alert-text">Loading live Ogden Valley traffic &amp; canyon conditions...</span>
          </div>

          <div id="ovn-t-map" class="ovn-t-map"></div>

          <div class="ovn-t-btn-grid">
            <button type="button" class="ovn-t-btn reset-btn" id="ovn-t-reset">Reset View</button>
            <button type="button" class="ovn-t-btn on" id="ovn-t-toggle-flow">Hide Traffic Flow</button>
            <button type="button" class="ovn-t-btn on" id="ovn-t-toggle-events">Hide Incidents</button>
            <button type="button" class="ovn-t-btn on" id="ovn-t-toggle-cams">Hide Cameras</button>
            <button type="button" class="ovn-t-btn" id="ovn-t-toggle-rwis">Show RWIS</button>
            <button type="button" class="ovn-t-btn" id="ovn-t-toggle-plows">No Active Plows</button>
          </div>

          <div class="ovn-t-legend">
            <span><strong>Traffic Flow:</strong></span>
            <span><span class="ovn-t-swatch" style="background:#16a34a;"></span>Normal (&ge;80%)</span>
            <span><span class="ovn-t-swatch" style="background:#eab308;"></span>Moderate (55–79%)</span>
            <span><span class="ovn-t-swatch" style="background:#ea580c;"></span>Slow (35–54%)</span>
            <span><span class="ovn-t-swatch" style="background:#dc2626;"></span>Congested / Closed</span>
          </div>

          <div class="ovn-t-citation">
            Source: <a href="https://udottraffic.utah.gov/" target="_blank" rel="noopener noreferrer">UDOT Traffic</a> &middot; <a href="https://www.openstreetmap.org/" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>
          </div>
        </div>

        <div class="ovn-t-section ovn-t-section--blue">
          <h3 class="ovn-t-sec-title">Live Corridor Speeds</h3>
          <p class="ovn-t-sec-sub">Click any corridor to zoom on the map</p>
          <div id="ovn-t-corridors" class="ovn-t-corridors">
            <div style="grid-column:1/-1;font-size:13px;color:#64748b;background:#fff;padding:12px;border-radius:5px;text-align:center;">Loading live corridor speeds...</div>
          </div>
          <div class="ovn-t-citation">
            Source: <a href="https://www.tomtom.com/traffic-index/" target="_blank" rel="noopener noreferrer">TomTom Traffic Flow</a>
          </div>
        </div>

        <div class="ovn-t-section ovn-t-section--purple">
          <h3 class="ovn-t-sec-title">Active UDOT Incidents &amp; Closures</h3>
          <p class="ovn-t-sec-sub">Ogden Valley, Ogden Canyon, Weber Canyon &amp; I-15 approaches</p>
          <div id="ovn-t-events" class="ovn-t-events-list">
            <div style="font-size:13px;color:#64748b;background:#fff;padding:12px;border-radius:5px;text-align:center;">Checking UDOT incident reports...</div>
          </div>
          <div class="ovn-t-citation">
            Source: <a href="https://udottraffic.utah.gov/" target="_blank" rel="noopener noreferrer">UDOT Traffic</a>
          </div>
        </div>
      </div>

      <!-- TAB 2: TRAFFIC TRENDS (UDOT AADT) -->
      <div class="ovn-t-panel" data-t-panel="trends" id="ovn-t-trends-body">
        <div class="ovn-t-section ovn-t-section--green">
          <p style="margin:0;font-size:14px;color:#64748b;background:#fff;padding:14px;border-radius:5px;text-align:center;">Loading UDOT Annual Average Daily Traffic (AADT) trends...</p>
        </div>
      </div>

      <!-- Lightbox -->
      <div id="ovn-t-lb" class="ovn-t-lb" role="dialog" aria-modal="true">
        <div class="ovn-t-lb-inner">
          <div id="ovn-t-lb-stage" class="ovn-t-lb-stage"></div>
          <div class="ovn-t-lb-bar">
            <strong id="ovn-t-lb-title" style="font-size:14px;"></strong>
            <button type="button" class="ovn-t-close" id="ovn-t-lb-close">Close</button>
          </div>
        </div>
      </div>
    `;

    const RAW_PREFIX = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/";
    const PAGES_PREFIX = "https://ogdenvalleynews.github.io/ovn-content/";
    const DATA_URL = RAW_PREFIX + "ovn-ski-data.json";
    const TRAFFIC_AADT_URL = RAW_PREFIX + "ovn-traffic-aadt.json";
    const LIVE_BUCKET_MS = 2 * 60 * 1000;
    const TRENDS_BUCKET_MS = 15 * 60 * 1000;

    async function fetchJsonWithRetry(url, bucketMs, retries = 3, delayMs = 450) {
      const bucket = Math.floor(Date.now() / bucketMs);
      const fallbackUrl = url.startsWith(RAW_PREFIX)
        ? PAGES_PREFIX + url.slice(RAW_PREFIX.length)
        : null;

      for (let attempt = 0; attempt <= retries; attempt++) {
        const useFallback = Boolean(fallbackUrl && attempt % 2 === 1);
        const target = `${useFallback ? fallbackUrl : url}?t=${bucket}`;
        try {
          const resp = await fetch(target);
          if (resp.ok) return await resp.json();
          const retryable = resp.status === 503 || resp.status === 429 || resp.status >= 500;
          if (retryable && attempt < retries) {
            const jitter = Math.floor(Math.random() * 150);
            await new Promise((r) => setTimeout(r, delayMs * (attempt + 1) + jitter));
            continue;
          }
          throw new Error("HTTP " + resp.status);
        } catch (err) {
          if (attempt === retries) throw err;
          const jitter = Math.floor(Math.random() * 150);
          await new Promise((r) => setTimeout(r, delayMs * (attempt + 1) + jitter));
        }
      }
    }
    const DEFAULT_CENTER = [41.289146, -111.787485];
    const DEFAULT_ZOOM = 11.5;
    const $ = (id) => document.getElementById(id);

    let activeTab = "live";
    let map = null;
    let flowLayer = null, eventLayer = null, camLayer = null, rwisLayer = null, plowLayer = null;
    let showFlow = true, showEvents = true, showCams = true, showRwis = false, showPlows = true;
    let liveData = null;

    // ---------------------------------------------------------
    // TAB 2: UDOT AADT TRENDS & LAZY CHART.JS LOADER
    // ---------------------------------------------------------
    const DEFAULT_TRAFFIC_SOURCES = [
      {
        label: "Utah Department of Transportation (UDOT Traffic Statistics)",
        url: "https://connect.udot.utah.gov/business/traffic-data/traffic-statistics/"
      }
    ];
    const trendArrows = { up: "▲", down: "▼" };
    let trendsSection = null;
    let chartLibPromise = null;
    const renderedAadtCharts = {};

    function loadChartJs() {
      if (typeof window.Chart !== "undefined") return Promise.resolve();
      if (chartLibPromise) return chartLibPromise;
      chartLibPromise = new Promise((resolve) => {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js";
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.head.appendChild(s);
      });
      return chartLibPromise;
    }

    function getTrendCharts(sec) {
      return [sec.chart, sec.chart2, sec.chart3, sec.chart4].filter(
        (c) => c && c.series && c.series.length
      );
    }

    function formatAadtVal(val, fmt) {
      const num = Number(val);
      if (fmt === "vpd") return `${Math.round(num).toLocaleString()} / day`;
      return Math.round(num).toLocaleString();
    }

    function renderAadtSources(sources) {
      if (!sources || !sources.length) return "";
      const links = sources.map((s) =>
        s.url
          ? `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label}</a>`
          : `<span>${s.label}</span>`
      ).join(" &middot; ");
      return `<div class="ovn-t-citation">Source: ${links}</div>`;
    }

    function drawAadtChart(canvasId, chartObj) {
      if (renderedAadtCharts[canvasId] || !chartObj || !chartObj.series || !chartObj.series.length) return;
      const ctx = $(canvasId);
      if (!ctx || typeof window.Chart === "undefined") return;

      renderedAadtCharts[canvasId] = new window.Chart(ctx, {
        type: "line",
        data: {
          labels: chartObj.series.map((pt) => String(pt.date)),
          datasets: [{
            data: chartObj.series.map((pt) => pt.value),
            borderColor: chartObj.color || "#3b5fc0",
            backgroundColor: (chartObj.color || "#3b5fc0") + "18",
            borderWidth: 2,
            pointRadius: 2.5,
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
                label: (item) => formatAadtVal(item.parsed.y, chartObj.format)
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
                callback: (v) => formatAadtVal(v, chartObj.format)
              }
            }
          }
        }
      });
    }

    function drawAllAadtCharts() {
      if (!trendsSection) return;
      const charts = getTrendCharts(trendsSection);
      if (!charts.length) return;
      loadChartJs().then(() => {
        charts.forEach((ch, idx) => {
          drawAadtChart(`ovn-aadt-chart-${idx + 1}`, ch);
        });
      });
    }

    function renderTrendsTab(sec, updatedStr) {
      const target = $("ovn-t-trends-body");
      if (!target) return;

      if (!sec) {
        target.innerHTML = `
          <div class="ovn-t-section ovn-t-section--green">
            <h2 class="ovn-t-sec-title">Canyon &amp; Pass Traffic Volumes (UDOT AADT)</h2>
            <p style="margin:8px 0 0 0;font-size:14px;color:#525252;">Historical UDOT traffic volume data is temporarily unavailable. Please check back shortly.</p>
          </div>
        `;
        return;
      }

      trendsSection = sec;
      const tabSources = (sec.sources && sec.sources.length) ? sec.sources : DEFAULT_TRAFFIC_SOURCES;
      const subText = updatedStr
        ? `UDOT Corridor Volumes (SR-39, 167, Divide, 158, 226 & Monte Cristo) — Updated ${updatedStr}`
        : "UDOT Corridor Volumes (SR-39, 167, Divide, 158, 226 & Monte Cristo)";

      const cardsHtml = (sec.cards || []).map((c) => {
        const trend = c.trend || "flat";
        const arrowPrefix = trendArrows[trend] ? `${trendArrows[trend]} ` : "";
        return `
          <div class="ovn-aadt-card">
            <div class="ovn-aadt-card-label">${c.label}</div>
            <div class="ovn-aadt-card-value val-${trend}">${c.value}</div>
            <div class="ovn-aadt-card-delta delta-${trend}">${arrowPrefix}${c.delta}</div>
            <div class="ovn-aadt-card-note">${c.note}</div>
          </div>
        `;
      }).join("");

      const charts = getTrendCharts(sec);
      const chartsHtml = charts.length ? `
        <div class="ovn-t-section ovn-t-section--blue">
          <h3 class="ovn-t-sec-title">10-Year Corridor Volume Trends</h3>
          <p class="ovn-t-sec-sub">Annual Average Daily Traffic (Vehicles Per Day)</p>
          <div class="ovn-aadt-charts-grid">
            ${charts.map((ch, i) => {
              const isFullWidth = charts.length % 2 === 1 && i === charts.length - 1;
              const chSource = (ch.source && ch.source.label) ? [ch.source] : tabSources;
              return `
                <div class="ovn-aadt-chart-box ${isFullWidth ? "full-width" : ""}">
                  <h4 class="ovn-aadt-chart-title">${ch.title}</h4>
                  <div class="ovn-aadt-chart-wrap"><canvas id="ovn-aadt-chart-${i + 1}"></canvas></div>
                  ${renderAadtSources(chSource)}
                </div>
              `;
            }).join("")}
          </div>
        </div>
      ` : "";

      const proseHtml = (sec.paragraphs || []).map((p) => `<p>${p}</p>`).join("");
      const highlightsHtml = (sec.highlights || []).map((h) => `
        <div class="ovn-aadt-stat-row">
          <span>${h.label}</span>
          <span class="ovn-aadt-stat-val">${h.value}</span>
        </div>
      `).join("");

      const takeawayText = (sec.takeaway || "").trim();
      const takeawayHtml = takeawayText ? `
        <div class="ovn-t-section ovn-t-section--slate">
          <h3 class="ovn-t-sec-title">What It Means Locally</h3>
          <p class="ovn-t-sec-sub">Canyon &amp; Pass Traffic &bull; Ogden Valley News Takeaway</p>
          <div class="ovn-aadt-prose">
            ${takeawayText.split(/\n\s*\n/).map((p) => `<p>${p.trim()}</p>`).join("")}
          </div>
          <div class="ovn-t-citation">Compiled by <a href="https://www.ogdenvalleynews.com" target="_blank" rel="noopener noreferrer">The Ogden Valley News</a></div>
        </div>
      ` : "";

      target.innerHTML = `
        <div class="ovn-t-section ovn-t-section--green">
          <h2 class="ovn-t-sec-title">Canyon &amp; Pass Traffic Volumes</h2>
          <p class="ovn-t-sec-sub">${subText}</p>
          <div class="ovn-aadt-grid">${cardsHtml}</div>
          ${renderAadtSources(tabSources)}
        </div>

        ${chartsHtml}

        <div class="ovn-t-section ovn-t-section--purple">
          <h3 class="ovn-t-sec-title">Corridor Traffic Update</h3>
          <p class="ovn-t-sec-sub">Ogden Valley Gateways &amp; Resort Corridors</p>
          <div class="ovn-aadt-body">
            <div class="ovn-aadt-prose">
              <h4 class="ovn-aadt-headline">${sec.headline || ""}</h4>
              ${proseHtml}
            </div>
            <aside class="ovn-aadt-sidebar">
              <div class="ovn-aadt-sidebar-title">Category Breakdown</div>
              ${highlightsHtml}
            </aside>
          </div>
          ${renderAadtSources(tabSources)}
        </div>

        ${takeawayHtml}
      `;

      if (activeTab === "trends") {
        drawAllAadtCharts();
      }
    }

    function loadTrendsData() {
      fetchJsonWithRetry(TRAFFIC_AADT_URL, TRENDS_BUCKET_MS)
        .then((data) => {
          renderTrendsTab(data && data.tab ? data.tab : null, data && data.updated ? data.updated : "");
        })
        .catch(() => {
          renderTrendsTab(null, "");
        });
    }

    function activateTrafficTab(tabKey) {
      activeTab = tabKey;
      container.querySelectorAll(".ovn-t-tab-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tTab === tabKey);
      });
      container.querySelectorAll(".ovn-t-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.dataset.tPanel === tabKey);
      });

      if (tabKey === "live") {
        setTimeout(() => {
          if (map) map.invalidateSize();
        }, 50);
      } else if (tabKey === "trends") {
        drawAllAadtCharts();
      }
    }

    container.querySelectorAll(".ovn-t-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => activateTrafficTab(btn.dataset.tTab));
    });

    // Honor URL ?tab= or #hash deep links (#trends, #aadt, #history)
    const rawTarget = (
      new URLSearchParams(window.location.search).get("tab") ||
      window.location.hash.replace(/^#/, "")
    ).toLowerCase().replace(/-/g, "_");
    if (rawTarget === "trends" || rawTarget === "aadt" || rawTarget === "history" || rawTarget === "volumes") {
      activateTrafficTab("trends");
    }

    // ---------------------------------------------------------
    // TAB 1: LIVE LEAFLET MAP, TOMTOM FLOW & UDOT FEED
    // ---------------------------------------------------------
    function flowColor(seg) {
      if (seg.road_closure) return "#dc2626";
      const cur = Number(seg.current_speed), free = Number(seg.free_flow_speed);
      if (!free || isNaN(cur) || isNaN(free)) return "#16a34a";
      const ratio = cur / free;
      if (ratio >= 0.8) return "#16a34a";
      if (ratio >= 0.55) return "#eab308";
      if (ratio >= 0.35) return "#ea580c";
      return "#dc2626";
    }

    function flowStatusText(seg) {
      if (seg.road_closure) return "Road Closed";
      const cur = Number(seg.current_speed), free = Number(seg.free_flow_speed);
      if (!free || isNaN(cur) || isNaN(free)) return "Normal";
      const ratio = cur / free;
      if (ratio >= 0.8) return "Normal Flow";
      if (ratio >= 0.55) return "Moderate Slowdown";
      if (ratio >= 0.35) return "Slow Traffic";
      return "Heavy Congestion";
    }

    function openLightboxImg(src, title) {
      const lb = $("ovn-t-lb"), stage = $("ovn-t-lb-stage");
      lb.classList.remove("card-mode");
      $("ovn-t-lb-title").textContent = title;
      stage.innerHTML = `<img src="${String(src).replace(/^http:\/\//i, "https://")}" alt="${title}" referrerpolicy="no-referrer">`;
      lb.classList.add("open");
    }

    function openLightboxCard(html, title) {
      const lb = $("ovn-t-lb"), stage = $("ovn-t-lb-stage");
      lb.classList.add("card-mode");
      $("ovn-t-lb-title").textContent = title;
      stage.innerHTML = html;
      lb.classList.add("open");
    }

    function closeLightbox() {
      $("ovn-t-lb").classList.remove("open", "card-mode");
      $("ovn-t-lb-stage").innerHTML = "";
    }

    $("ovn-t-lb-close").addEventListener("click", closeLightbox);
    $("ovn-t-lb").addEventListener("click", (e) => { if (e.target.id === "ovn-t-lb") closeLightbox(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });

    function initMap() {
      if (map || typeof window.L === "undefined") return;
      map = window.L.map("ovn-t-map", { scrollWheelZoom: false }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
      }).addTo(map);
      flowLayer = window.L.layerGroup().addTo(map);
      eventLayer = window.L.layerGroup().addTo(map);
      camLayer = window.L.layerGroup().addTo(map);
      rwisLayer = window.L.layerGroup();
      plowLayer = window.L.layerGroup().addTo(map);
    }

    $("ovn-t-reset").addEventListener("click", () => { if (map) map.setView(DEFAULT_CENTER, DEFAULT_ZOOM); });

    $("ovn-t-toggle-flow").addEventListener("click", () => {
      showFlow = !showFlow;
      const b = $("ovn-t-toggle-flow");
      b.textContent = showFlow ? "Hide Traffic Flow" : "Show Traffic Flow";
      b.classList.toggle("on", showFlow);
      if (map && flowLayer) showFlow ? flowLayer.addTo(map) : map.removeLayer(flowLayer);
    });

    $("ovn-t-toggle-events").addEventListener("click", () => {
      showEvents = !showEvents;
      const b = $("ovn-t-toggle-events");
      b.textContent = showEvents ? "Hide Incidents" : "Show Incidents";
      b.classList.toggle("on", showEvents);
      if (map && eventLayer) showEvents ? eventLayer.addTo(map) : map.removeLayer(eventLayer);
    });

    $("ovn-t-toggle-cams").addEventListener("click", () => {
      showCams = !showCams;
      const b = $("ovn-t-toggle-cams");
      b.textContent = showCams ? "Hide Cameras" : "Show Cameras";
      b.classList.toggle("on", showCams);
      if (map && camLayer) showCams ? camLayer.addTo(map) : map.removeLayer(camLayer);
    });

    $("ovn-t-toggle-rwis").addEventListener("click", () => {
      showRwis = !showRwis;
      const b = $("ovn-t-toggle-rwis");
      b.textContent = showRwis ? "Hide RWIS" : "Show RWIS";
      b.classList.toggle("on", showRwis);
      if (map && rwisLayer) showRwis ? rwisLayer.addTo(map) : map.removeLayer(rwisLayer);
    });

    $("ovn-t-toggle-plows").addEventListener("click", () => {
      const count = ((liveData && liveData.udot && liveData.udot.plows) || []).length;
      if (!count) return;
      showPlows = !showPlows;
      const b = $("ovn-t-toggle-plows");
      b.textContent = `${showPlows ? "Hide" : "Show"} Plows (${count})`;
      b.classList.toggle("on", showPlows);
      if (map && plowLayer) showPlows ? plowLayer.addTo(map) : map.removeLayer(plowLayer);
    });

    function renderTraffic() {
      if (!liveData) return;
      initMap();
      if (!map) return;

      flowLayer.clearLayers();
      eventLayer.clearLayers();
      camLayer.clearLayers();
      rwisLayer.clearLayers();
      plowLayer.clearLayers();

      const udot = liveData.udot || {};
      const flow = liveData.traffic_flow || [];
      const events = udot.events || [];
      const alerts = udot.alerts || [];
      const cams = udot.cameras || [];
      const rwis = udot.rwis || [];
      const plows = udot.plows || [];

      // Status Banner
      const alertBox = $("ovn-t-alert"), alertTxt = $("ovn-t-alert-text");
      alertBox.className = "ovn-t-alert";
      const closures = events.filter((e) => e.is_full_closure);
      if (closures.length) {
        alertBox.classList.add("danger");
        alertTxt.textContent = `ROAD CLOSURE (${closures[0].roadway || "Corridor"}): ${closures[0].description || closures[0].type}`;
      } else if (alerts.length) {
        alertBox.classList.add("warn");
        alertTxt.textContent = `UDOT ALERT: ${alerts[0].message}`;
      } else if (events.length) {
        alertBox.classList.add("warn");
        alertTxt.textContent = `${events.length} active UDOT traffic incident${events.length > 1 ? "s" : ""} reported in the Ogden Valley area.`;
      } else {
        alertTxt.textContent = "No active closures or major UDOT incidents reported on Ogden Valley corridors.";
      }

      // Plow button
      const plowBtn = $("ovn-t-toggle-plows");
      if (!plows.length) {
        plowBtn.textContent = "No Active Plows";
        plowBtn.classList.remove("on");
      } else {
        plowBtn.textContent = `${showPlows ? "Hide" : "Show"} Plows (${plows.length})`;
        plowBtn.classList.toggle("on", showPlows);
      }

      // 1. TomTom Traffic Flow Polylines & Corridor Cards
      const corrEl = $("ovn-t-corridors");
      if (!flow.length) {
        corrEl.innerHTML = '<div style="grid-column:1/-1;font-size:13px;color:#525252;background:#fff;border:1px solid #e2e8f0;border-radius:5px;padding:12px;">Live corridor speeds will appear after the next GitHub Action run with TOMTOM_API_KEY configured.</div>';
      } else {
        corrEl.innerHTML = flow.map((seg, idx) => {
          const color = flowColor(seg);
          const speedStr = seg.road_closure ? "CLOSED" : (seg.current_speed != null ? `${Math.round(seg.current_speed)} mph` : "--");
          const freeStr = seg.free_flow_speed != null ? `Normal: ${Math.round(seg.free_flow_speed)} mph` : "";
          return `<div class="ovn-t-corr-card" style="border-left-color:${color};" data-corr-idx="${idx}">
            <div class="ovn-t-corr-name">${seg.name}</div>
            <div class="ovn-t-corr-speed" style="color:${color};">${speedStr}</div>
            <div class="ovn-t-corr-meta">${flowStatusText(seg)}${freeStr ? " &bull; " + freeStr : ""}</div>
          </div>`;
        }).join("");

        flow.forEach((seg) => {
          if (!seg.coordinates || seg.coordinates.length < 2) return;
          const color = flowColor(seg);
          const tip = `<strong>${seg.name}</strong><br>${flowStatusText(seg)} — ${seg.current_speed != null ? Math.round(seg.current_speed) + " mph" : "--"} (Normal ${seg.free_flow_speed != null ? Math.round(seg.free_flow_speed) + " mph" : "--"})`;
          window.L.polyline(seg.coordinates, { color, weight: 7, opacity: 0.9, lineCap: "round", lineJoin: "round" })
            .addTo(flowLayer)
            .bindTooltip(tip, { sticky: true });
        });

        corrEl.querySelectorAll(".ovn-t-corr-card").forEach((card) => {
          card.addEventListener("click", () => {
            const seg = flow[Number(card.dataset.corrIdx)];
            if (seg && seg.coordinates && seg.coordinates.length && map) {
              map.fitBounds(window.L.latLngBounds(seg.coordinates), { padding: [50, 50], maxZoom: 13 });
              const mapEl = $("ovn-t-map");
              if (mapEl) mapEl.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          });
        });
      }

      // 2. UDOT Traffic Events (Pins & List)
      const evEl = $("ovn-t-events");
      if (!events.length) {
        evEl.innerHTML = '<div style="font-size:13px;color:#525252;background:#fff;border:1px solid #e2e8f0;border-radius:5px;padding:12px;">No active UDOT incidents or closures reported right now.</div>';
      } else {
        evEl.innerHTML = events.map((ev) => `
          <div class="ovn-t-event-item ${ev.is_full_closure ? "closure" : ""}">
            <div class="ovn-t-event-head">${ev.is_full_closure ? "CLOSURE: " : ""}${ev.roadway || "Highway"} ${ev.direction ? "(" + ev.direction + ")" : ""} &mdash; ${ev.type}${ev.subtype ? " / " + ev.subtype : ""}</div>
            <div>${ev.description || "Details unavailable."}</div>
          </div>
        `).join("");

        events.forEach((ev) => {
          if (ev.lat == null || ev.lon == null) return;
          const bg = ev.is_full_closure ? "#dc2626" : "#d97706";
          const icon = window.L.divIcon({
            className: "",
            html: `<div class="ovn-pin"><svg viewBox="0 0 28 28" width="28" height="28"><polygon points="14,2 26,24 2,24" fill="${bg}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><text x="14" y="21" text-anchor="middle" fill="#ffffff" font-size="14" font-weight="900">!</text></svg></div>`,
            iconSize: [28, 28], iconAnchor: [14, 14]
          });
          const marker = window.L.marker([ev.lat, ev.lon], { icon }).addTo(eventLayer);
          marker.bindTooltip(`${ev.roadway || "Incident"}: ${ev.type}`, { direction: "top" });
          marker.on("click", () => openLightboxCard(
            `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:6px;padding:14px;">
              <div style="font-weight:700;font-size:15px;margin-bottom:6px;color:${bg};">${ev.is_full_closure ? "ROAD CLOSURE" : ev.type}</div>
              <div style="font-size:14px;margin-bottom:6px;"><strong>${ev.roadway || ""} ${ev.direction || ""}</strong></div>
              <div style="font-size:13px;color:#333;">${ev.description || "No additional details."}</div>
            </div>`,
            `${ev.roadway || "UDOT"} Traffic Incident`
          ));
        });
      }

      // 3. UDOT Cameras
      cams.forEach((c) => {
        if (c.lat == null || c.lon == null || !c.url) return;
        const icon = window.L.divIcon({
          className: "",
          html: `<div class="ovn-pin"><svg viewBox="0 0 28 22" width="26" height="20"><path d="M4 5h4l2-3h8l2 3h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="#0a0a0a" stroke="#ffffff" stroke-width="1.8"/><circle cx="14" cy="12" r="3.5" fill="#ffffff"/></svg></div>`,
          iconSize: [26, 20], iconAnchor: [13, 10]
        });
        const marker = window.L.marker([Number(c.lat), Number(c.lon)], { icon }).addTo(camLayer);
        marker.bindTooltip(c.name || "UDOT Camera", { direction: "top" });
        marker.on("click", () => openLightboxImg(c.url + (c.url.includes("?") ? "&" : "?") + "t=" + Date.now(), c.name || "UDOT Camera"));
      });

      // 4. UDOT RWIS Stations
      rwis.forEach((w) => {
        if (w.lat == null || w.lon == null) return;
        const cold = w.surface_temp != null && Number(w.surface_temp) <= 32;
        const color = cold ? "#0284c7" : "#16a34a";
        const icon = window.L.divIcon({
          className: "",
          html: `<div class="ovn-pin"><svg viewBox="0 0 24 32" width="22" height="30"><path d="M9 4a3 3 0 0 1 6 0v11.5a7.5 7.5 0 1 1-6 0V4z" fill="${color}" stroke="#ffffff" stroke-width="2"/></svg></div>`,
          iconSize: [22, 30], iconAnchor: [11, 28]
        });
        const marker = window.L.marker([Number(w.lat), Number(w.lon)], { icon }).addTo(rwisLayer);
        marker.bindTooltip(`${w.station || "RWIS"} — Air ${w.air_temp ?? "--"}°F • Road ${w.surface_temp ?? "--"}°F`, { direction: "top" });
        marker.on("click", () => openLightboxCard(
          `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:6px;padding:14px;font-size:14px;">
            <div style="font-weight:700;margin-bottom:8px;">${w.station || "RWIS Station"}</div>
            <div>Air Temp: <strong>${w.air_temp ?? "--"}°F</strong></div>
            <div>Road Temp: <strong>${w.surface_temp ?? "--"}°F</strong></div>
            <div>Surface: <strong>${w.surface_status || "--"}</strong></div>
            <div>Wind: <strong>${w.wind_speed != null ? w.wind_speed + " mph" : "--"}</strong></div>
          </div>`,
          w.station || "Road Weather Station"
        ));
      });

      // 5. UDOT Snowplows
      plows.forEach((p) => {
        if (p.lat == null || p.lon == null) return;
        const icon = window.L.divIcon({
          className: "",
          html: `<div class="ovn-pin"><svg viewBox="0 0 32 32" width="34" height="34"><path d="M4 20h15v-6h-4l-3-4H4v10zm16-3l6 3v3h-6v-6z" fill="#ea580c" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8.5" cy="22" r="2.2" fill="#111111" stroke="#ffffff" stroke-width="1"/><circle cx="15.5" cy="22" r="2.2" fill="#111111" stroke="#ffffff" stroke-width="1"/></svg></div>`,
          iconSize: [34, 34], iconAnchor: [17, 17]
        });
        window.L.marker([Number(p.lat), Number(p.lon)], { icon })
          .addTo(plowLayer)
          .bindTooltip(`UDOT Snowplow: ${p.name || "Active Plow"}`, { direction: "top" });
      });

      if (activeTab === "live") {
        setTimeout(() => { if (map) map.invalidateSize(); }, 50);
      }
    }

    async function loadData() {
      try {
        liveData = await fetchJsonWithRetry(DATA_URL, LIVE_BUCKET_MS);
        if (liveData.updated_utc) {
          $("ovn-t-updated").textContent = "Updated " + new Date(liveData.updated_utc).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        }
        renderTraffic();
      } catch {
        if (liveData) return;
        $("ovn-t-updated").textContent = "Feed unavailable";
        $("ovn-t-alert").className = "ovn-t-alert warn";
        $("ovn-t-alert-text").textContent = "Unable to load live traffic data right now.";
      }
    }

    loadTrendsData();

    ensureLeaflet(() => {
      loadData();
      setInterval(() => { if (!document.hidden) loadData(); }, 5 * 60 * 1000);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTrafficHub);
  } else {
    initTrafficHub();
  }
})();
