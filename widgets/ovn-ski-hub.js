/*
 * OVN Ski Ogden Valley Live Dashboard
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

  function initSkiHub() {
    const container = document.getElementById("ovn-ski-hub");
    if (!container) return;

    // Load Merriweather & Leaflet CSS if not already present
    injectStylesheet(
      "ovn-ski-fonts",
      "https://fonts.googleapis.com/css2?family=Merriweather:wght@700;900&display=swap"
    );
    injectStylesheet(
      "ovn-leaflet-css",
      "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    );

    // Prevent duplicate style injection
    if (!document.getElementById("ovn-ski-hub-styles")) {
      const style = document.createElement("style");
      style.id = "ovn-ski-hub-styles";
      style.textContent = `
        /* Container Styling (Matches Weather & Traffic Suites) */
        #ovn-ski-hub {
          --ovn-black: #111111;
          --ovn-charcoal: #334155;
          --ovn-ink: #1f2937;
          --ovn-muted: #52606d;
          --ovn-bg: #f4f7f9;
          --ovn-card: #ffffff;
          --ovn-border: #e2e8f0;
          --ovn-surface: #f8fafc;
          --ovn-green: #15803d;
          --ovn-green-bg: #ecfdf5;
          --ovn-amber: #b45309;
          --ovn-amber-bg: #fffbeb;
          --ovn-red: #b91c1c;
          --ovn-red-bg: #fef2f2;
          max-width: 1100px;
          margin: 0 auto 24px auto;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #222;
          line-height: 1.55;
        }
        #ovn-ski-hub * { box-sizing: border-box; }
        #ovn-ski-hub h1, #ovn-ski-hub h2, #ovn-ski-hub h3 {
          font-family: 'Merriweather', Georgia, serif;
          margin: 0;
          color: #111827;
        }

        /* Top-Level Navigation Tabs (Matches Weather & Traffic Suites) */
        #ovn-ski-hub .ovn-tabs {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          background: #f4f7f9;
          padding: 12px 14px;
          border-radius: 6px;
          border: 1px solid #dde3ea;
          margin-bottom: 20px;
        }
        #ovn-ski-hub .ovn-tab {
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
        #ovn-ski-hub .ovn-tab:hover {
          background: #eef2f6;
          border-color: #94a3b8;
        }
        #ovn-ski-hub .ovn-tab.active {
          background: #111111;
          color: #ffffff;
          border-color: #111111;
        }

        /* Panels */
        #ovn-ski-hub .ovn-panel { display: none; }
        #ovn-ski-hub .ovn-panel.active { display: block; }

        /* Shared Section Cards (Matches Weather & Traffic Suites) */
        #ovn-ski-hub .ovn-ski-section {
          background: #f4f7f9;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.05);
          border-left: 5px solid #28a745;
          padding: 18px 20px 14px 20px;
          margin-bottom: 22px;
          color: #1f2933;
        }
        #ovn-ski-hub .ovn-ski-section--green  { border-left-color: #28a745; }
        #ovn-ski-hub .ovn-ski-section--blue   { border-left-color: #3b5fc0; }
        #ovn-ski-hub .ovn-ski-section--purple { border-left-color: #6d3ea8; }
        #ovn-ski-hub .ovn-ski-section--slate  { border-left-color: #243b53; }

        #ovn-ski-hub .ovn-sec-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 12px;
        }
        #ovn-ski-hub .ovn-sec-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 20px;
          font-weight: 700;
          color: #111827;
          margin: 0 0 2px 0;
          line-height: 1.25;
        }
        #ovn-ski-hub .ovn-sec-sub {
          font-size: 13.5px;
          color: #4b5563;
          margin: 0 0 14px 0;
        }
        #ovn-ski-hub .ovn-sec-head .ovn-sec-sub {
          margin-bottom: 0;
        }
        #ovn-ski-hub .ovn-updated-pill {
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 4px 10px;
          white-space: nowrap;
        }

        /* Live Status Banner (Matches Weather & Traffic Live Banner) */
        #ovn-ski-hub .ovn-alert {
          display: flex;
          align-items: center;
          gap: 9px;
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          color: #064e3b;
          border-radius: 5px;
          padding: 8px 12px;
          margin-bottom: 14px;
          font-size: 12.5px;
          font-weight: 600;
          line-height: 1.35;
        }
        #ovn-ski-hub .ovn-alert-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #16a34a;
          flex-shrink: 0;
          box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.2);
        }
        #ovn-ski-hub .ovn-alert.warn {
          background: #fffbeb;
          border-color: #fcd34d;
          color: #78350f;
        }
        #ovn-ski-hub .ovn-alert.warn .ovn-alert-dot {
          background: #d97706;
          box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.2);
        }
        #ovn-ski-hub .ovn-alert.danger {
          background: #fef2f2;
          border-color: #fecaca;
          color: #991b1b;
        }
        #ovn-ski-hub .ovn-alert.danger .ovn-alert-dot {
          background: #dc2626;
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.2);
        }

        /* Grids & Cards */
        #ovn-ski-hub .ovn-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: stretch; }
        #ovn-ski-hub .ovn-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; align-items: stretch; }
        #ovn-ski-hub .ovn-card {
          display: flex;
          flex-direction: column;
          height: 100%;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          padding: 16px 18px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
        }

        /* Resort Cards */
        #ovn-ski-hub .ovn-resort-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 10px; }
        #ovn-ski-hub .ovn-resort-title-wrap { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
        #ovn-ski-hub .ovn-resort-head h3 { font-size: 17px; line-height: 1.25; }
        #ovn-ski-hub .ovn-resort-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        #ovn-ski-hub .ovn-resort-status { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
        #ovn-ski-hub .ovn-resort-status.open { background: #ecfdf5; color: #15803d; border: 1px solid #a7f3d0; }
        #ovn-ski-hub .ovn-resort-status.closed { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
        #ovn-ski-hub .ovn-resort-status.upcoming { background: #fffbeb; color: #b45309; border: 1px solid #fcd34d; }
        #ovn-ski-hub .ovn-resort-tag { font-size: 11.5px; font-weight: 600; padding: 2px 9px; border-radius: 999px; background: #f8fafc; color: #334155; border: 1px solid #e2e8f0; white-space: nowrap; }
        #ovn-ski-hub .ovn-resort-logo { max-width: calc(120px * var(--logo-scale, 1)); max-height: calc(68px * var(--logo-scale, 1)); width: auto; height: auto; object-fit: contain; flex-shrink: 0; }
        #ovn-ski-hub .ovn-logo-link { display: inline-flex; align-items: center; flex-shrink: 0; text-decoration: none; transition: opacity 0.15s; }
        #ovn-ski-hub .ovn-logo-link:hover { opacity: 0.8; }

        #ovn-ski-hub .ovn-snow-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 10px 0; text-align: center; }
        #ovn-ski-hub .ovn-snow-stat { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 6px 4px; }
        #ovn-ski-hub .ovn-snow-val { font-size: 16px; font-weight: 700; color: #111827; line-height: 1.2; }
        #ovn-ski-hub .ovn-snow-lbl { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.4px; color: #64748b; margin-top: 2px; }
        #ovn-ski-hub .ovn-wx-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 10px 12px; margin: 8px 0 12px 0; font-size: 13.5px; }
        #ovn-ski-hub .ovn-wx-temp { font-size: 19px; font-weight: 700; color: #111827; }
        #ovn-ski-hub .ovn-pws-link { font-size: 12px; font-weight: 600; color: #5b72dc; text-decoration: none; white-space: nowrap; }
        #ovn-ski-hub .ovn-pws-link:hover { text-decoration: underline; }

        #ovn-ski-hub .ovn-fc-drawer { margin: 0 0 12px 0; border: 1px solid #e2e8f0; border-radius: 5px; background: #f8fafc; overflow: hidden; }
        #ovn-ski-hub .ovn-fc-drawer summary { list-style: none; cursor: pointer; padding: 8px 12px; font-size: 13px; font-weight: 700; color: #1f2937; display: flex; justify-content: space-between; align-items: center; user-select: none; }
        #ovn-ski-hub .ovn-fc-drawer summary::-webkit-details-marker { display: none; }
        #ovn-ski-hub .ovn-fc-drawer summary::after { content: "▾"; font-size: 14px; transition: transform 0.2s ease; }
        #ovn-ski-hub .ovn-fc-drawer[open] summary::after { transform: rotate(180deg); }
        #ovn-ski-hub .ovn-fc-drawer[open] summary { border-bottom: 1px solid #e2e8f0; }
        #ovn-ski-hub .ovn-fc-list { background: #ffffff; padding: 4px 12px 10px 12px; max-height: 280px; overflow-y: auto; overscroll-behavior: contain; }
        #ovn-ski-hub .ovn-fc-item { padding: 9px 0; border-bottom: 1px solid #e2e8f0; }
        #ovn-ski-hub .ovn-fc-item:last-child { border-bottom: none; padding-bottom: 2px; }
        #ovn-ski-hub .ovn-fc-item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13px; font-weight: 700; color: #111827; }
        #ovn-ski-hub .ovn-fc-temp { color: #334155; white-space: nowrap; }
        #ovn-ski-hub .ovn-fc-short { font-size: 12px; font-weight: 600; color: #475569; margin-top: 2px; }
        #ovn-ski-hub .ovn-fc-detail { font-size: 12px; color: #52606d; margin-top: 4px; line-height: 1.45; }

        /* Action Buttons */
        #ovn-ski-hub .ovn-links { display: flex; flex-wrap: nowrap; justify-content: center; gap: 6px; margin-top: auto; padding-top: 10px; width: 100%; }
        #ovn-ski-hub .ovn-link-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 7px 10px;
          border-radius: 4px;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          text-decoration: none;
          background: #111111;
          color: #ffffff;
          border: 1px solid #111111;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }
        #ovn-ski-hub .ovn-links .ovn-link-btn { flex: 1 1 0; min-width: 0; padding: 6px 4px; }
        #ovn-ski-hub #ovn-resort-grid .ovn-links { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
        #ovn-ski-hub #ovn-resort-grid .ovn-links .ovn-link-btn { padding: 7px 6px; font-size: 12px; }
        #ovn-ski-hub .ovn-link-btn:hover { background: #333333; border-color: #333333; }
        #ovn-ski-hub .ovn-link-btn.secondary { background: #ffffff; color: #1f2937; border: 1px solid #cbd5e1; }
        #ovn-ski-hub .ovn-link-btn.secondary:hover { background: #eef2f6; border-color: #94a3b8; }

        /* UTA Transit Buttons & Disclaimer */
        #ovn-ski-hub .ovn-bus-btns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
        #ovn-ski-hub .ovn-bus-btns .ovn-link-btn { padding: 8px 6px; font-size: 12px; width: 100%; white-space: normal; line-height: 1.25; }
        #ovn-ski-hub .ovn-bus-btns .ovn-link-btn.secondary { grid-column: 1 / -1; }
        #ovn-ski-hub .ovn-bus-disclaimer { margin: 10px 0 0 0; font-size: 12px; color: #52606d; }
        #ovn-ski-hub .ovn-bus-disclaimer a,
        #ovn-ski-hub .ovn-bus-list a { color: #5b72dc; font-weight: 600; text-decoration: none; }
        #ovn-ski-hub .ovn-bus-disclaimer a:hover,
        #ovn-ski-hub .ovn-bus-list a:hover { text-decoration: underline; }

        /* Directory */
        #ovn-ski-hub .ovn-dir-cat {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-weight: 700;
          color: #475569;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 7px;
          margin-bottom: 10px;
        }
        #ovn-ski-hub .ovn-biz-list { list-style: none; margin: 0; padding: 0; }
        #ovn-ski-hub .ovn-biz-item { padding: 10px 0; border-bottom: 1px dashed #e2e8f0; }
        #ovn-ski-hub .ovn-biz-item:first-child { padding-top: 0; }
        #ovn-ski-hub .ovn-biz-item:last-child { border-bottom: none; padding-bottom: 0; }
        #ovn-ski-hub .ovn-biz-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
        #ovn-ski-hub .ovn-biz-title-wrap { display: flex; align-items: center; gap: 10px; min-width: 0; }
        #ovn-ski-hub .ovn-biz-logo-link { display: inline-flex; align-items: center; flex-shrink: 0; text-decoration: none; }
        #ovn-ski-hub .ovn-biz-logo { max-width: 110px; max-height: 48px; width: auto; height: auto; object-fit: contain; display: block; border-radius: 4px; }
        #ovn-ski-hub .ovn-biz-name { font-size: 15px; font-weight: 700; color: #111827; text-decoration: none; }
        #ovn-ski-hub .ovn-biz-name:hover { text-decoration: underline; }
        #ovn-ski-hub .ovn-biz-desc { font-size: 13px; color: #52606d; margin: 6px 0 0 0; }
        #ovn-ski-hub .ovn-biz-meta { margin-top: 6px; font-size: 12px; color: #1f2937; display: flex; flex-direction: column; gap: 2px; }
        #ovn-ski-hub .ovn-biz-meta strong { color: #64748b; font-weight: 600; }
        #ovn-ski-hub .ovn-biz-meta a { color: #5b72dc; text-decoration: none; font-weight: 600; word-break: break-word; }
        #ovn-ski-hub .ovn-biz-meta a:hover { text-decoration: underline; }
        #ovn-ski-hub .ovn-sponsor-cta {
          margin-top: 14px;
          background: #ffffff;
          border: 1px dashed #94a3b8;
          border-radius: 5px;
          padding: 14px 18px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 14px;
          flex-wrap: wrap;
        }
        #ovn-ski-hub .ovn-sponsor-cta p { margin: 0; font-size: 13.5px; color: #1f2937; }

        /* VMS Card (used inside Lightbox) */
        #ovn-ski-hub .ovn-vms { background: #111111; border: 3px solid #404040; border-radius: 8px; padding: 14px 16px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; color: #fbbf24; text-shadow: 0 0 8px rgba(251, 191, 36, 0.45); }
        #ovn-ski-hub .ovn-vms-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
        #ovn-ski-hub .ovn-vms-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 4px; background: #d97706; color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 12px; font-weight: 700; text-shadow: none; flex-shrink: 0; }
        #ovn-ski-hub .ovn-vms-loc { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #d4d4d4; text-shadow: none; line-height: 1.25; }
        #ovn-ski-hub .ovn-vms-msg { font-size: 14px; font-weight: 700; line-height: 1.4; }

        /* RWIS & Plow Cards (used inside Lightbox) */
        #ovn-ski-hub .ovn-rwis-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px 16px; }
        #ovn-ski-hub .ovn-rwis-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 14px; font-weight: 700; color: #111827; line-height: 1.25; }
        #ovn-ski-hub .ovn-rwis-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 24px; padding: 0 6px; border-radius: 999px; background: #64748b; color: #ffffff; font-size: 12px; font-weight: 700; flex-shrink: 0; }
        #ovn-ski-hub .ovn-rwis-stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
        #ovn-ski-hub .ovn-rwis-stat { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 8px 10px; }
        #ovn-ski-hub .ovn-rwis-val { font-size: 15px; font-weight: 700; color: #111827; line-height: 1.25; }
        #ovn-ski-hub .ovn-rwis-lbl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; color: #64748b; margin-top: 2px; }

        /* Map, 3-Step Resort/Route Selector & Toolbar */
        #ovn-ski-hub .ovn-resort-picker { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-bottom: 12px; }
        #ovn-ski-hub .ovn-resort-picker .ovn-filter-btn { justify-content: center; text-align: center; padding: 9px 8px; font-size: 13.5px; font-weight: 700; }
        #ovn-ski-hub .ovn-route-groups { display: block; margin-bottom: 12px; }
        #ovn-ski-hub .ovn-route-group { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 5px; padding: 12px 14px; }
        #ovn-ski-hub .ovn-route-group-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 8px; }
        #ovn-ski-hub .ovn-route-group-btns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
        #ovn-ski-hub .ovn-route-group-btns .ovn-filter-btn { justify-content: center; text-align: center; width: 100%; padding: 8px 6px; }
        #ovn-ski-hub .ovn-filter-btn {
          padding: 6px 11px;
          border-radius: 4px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          color: #1f2937;
          cursor: pointer;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }
        #ovn-ski-hub .ovn-filter-btn:hover { background: #e9ecef; }
        #ovn-ski-hub .ovn-filter-btn.active, #ovn-ski-hub .ovn-filter-btn.cam-on { background: #111111; color: #ffffff; border-color: #111111; }
        #ovn-ski-hub .ovn-filter-btn.cam-on:hover { background: #262626; }
        #ovn-ski-hub .ovn-filter-btn.rwis-on { background: #0284c7; color: #ffffff; border-color: #0284c7; }
        #ovn-ski-hub .ovn-filter-btn.rwis-on:hover { background: #0369a1; }
        #ovn-ski-hub .ovn-filter-btn.vms-on { background: #d97706; color: #ffffff; border-color: #d97706; }
        #ovn-ski-hub .ovn-filter-btn.vms-on:hover { background: #b45309; }
        #ovn-ski-hub .ovn-filter-btn.plow-on { background: #ea580c; color: #ffffff; border-color: #ea580c; }
        #ovn-ski-hub .ovn-filter-btn.plow-on:hover { background: #c2410c; }

        #ovn-ski-hub .ovn-map-legend {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px 14px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          padding: 8px 12px;
          margin-bottom: 12px;
          font-size: 12px;
          font-weight: 600;
          color: #334155;
        }
        #ovn-ski-hub .ovn-legend-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
        #ovn-ski-hub .ovn-road-key { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-top: 6px; border-top: 1px solid #e2e8f0; width: 100%; }
        #ovn-ski-hub .ovn-road-swatch { display: inline-block; width: 16px; height: 4px; border-radius: 2px; }
        #ovn-ski-hub .ovn-map-toolbar { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }

        /* Desktop: 6 columns x 1 row */
        #ovn-ski-hub .ovn-map-btn-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; width: 100%; }

        /* Colored borders when pins are hidden (inactive state) */
        #ovn-ski-hub #ovn-toggle-cams { border: 2px solid #111111; }
        #ovn-ski-hub #ovn-toggle-rwis { border: 2px solid #0284c7; }
        #ovn-ski-hub #ovn-toggle-vms { border: 2px solid #d97706; }
        #ovn-ski-hub #ovn-toggle-plows { border: 2px solid #ea580c; }

        #ovn-ski-hub .ovn-map-btn-grid button,
        #ovn-ski-hub .ovn-map-btn-grid .ovn-map-updated {
          width: 100%;
          min-height: 36px;
          padding: 6px 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          line-height: 1.2;
        }

        #ovn-ski-hub .ovn-map-updated {
          font-size: 12px;
          font-weight: 600;
          color: #475569;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          white-space: nowrap;
        }

        /* Turn-by-Turn Directions Drawer */
        #ovn-ski-hub .ovn-dir-drawer { margin: 0; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 5px; overflow: hidden; }
        #ovn-ski-hub .ovn-dir-drawer summary { list-style: none; cursor: pointer; padding: 10px 14px; font-size: 13px; font-weight: 700; color: #111827; background: #f8fafc; display: flex; justify-content: space-between; align-items: center; user-select: none; }
        #ovn-ski-hub .ovn-dir-drawer summary::-webkit-details-marker { display: none; }
        #ovn-ski-hub .ovn-dir-drawer summary::after { content: "▾"; font-size: 14px; transition: transform 0.2s ease; }
        #ovn-ski-hub .ovn-dir-drawer[open] summary::after { transform: rotate(180deg); }
        #ovn-ski-hub .ovn-dir-drawer[open] summary { border-bottom: 1px solid #e2e8f0; }
        #ovn-ski-hub .ovn-dir-steps { margin: 0; padding: 12px 18px 12px 32px; font-size: 13.5px; color: #1f2937; line-height: 1.5; }
        #ovn-ski-hub .ovn-dir-steps li { margin-bottom: 6px; }
        #ovn-ski-hub .ovn-dir-steps li:last-child { margin-bottom: 0; }
        #ovn-ski-hub .ovn-dir-actions { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 16px 14px 16px; }
        #ovn-ski-hub .ovn-dir-actions .ovn-link-btn { padding: 7px 14px; font-size: 12px; }

        #ovn-ski-hub .ovn-plow-btn {
          background: #111111;
          color: #ffffff;
          border: 1px solid #111111;
          padding: 7px 13px;
          border-radius: 4px;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          transition: background 0.15s;
        }
        #ovn-ski-hub .ovn-plow-btn:hover { background: #333333; }
        #ovn-ski-hub .ovn-route-map { width: 100%; height: 420px; border: 1px solid #cbd5e1; border-radius: 5px; margin-bottom: 10px; z-index: 1; background: #e5e7eb; }
        #ovn-ski-hub .ovn-cam-pin { width: 34px; height: 28px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45)); cursor: pointer; }
        #ovn-ski-hub .ovn-dest-pin { width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45)); }
        #ovn-ski-hub .ovn-rwis-pin { width: 32px; height: 42px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.4)); cursor: pointer; }
        #ovn-ski-hub .ovn-vms-pin { width: 36px; height: 28px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45)); cursor: pointer; }
        #ovn-ski-hub .ovn-plow-pin { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45)); cursor: pointer; }

        /* Citations (Matches Weather & Traffic Suites) */
        #ovn-ski-hub .ovn-citation {
          font-size: 11px;
          color: #666;
          text-align: right;
          margin-top: 10px;
        }
        #ovn-ski-hub .ovn-citation a {
          color: #5b72dc;
          text-decoration: none;
          font-weight: 600;
        }
        #ovn-ski-hub .ovn-citation a:hover {
          text-decoration: underline;
        }

        /* Lightbox */
        #ovn-ski-hub .ovn-lightbox { display: none; position: fixed; inset: 0; z-index: 99999; background: rgba(0, 0, 0, 0.85); align-items: center; justify-content: center; padding: 20px; }
        #ovn-ski-hub .ovn-lightbox.open { display: flex; }
        #ovn-ski-hub .ovn-lightbox-inner { background: #ffffff; border-radius: 6px; max-width: 960px; width: 100%; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3); }
        #ovn-ski-hub .ovn-lb-stage { position: relative; min-height: 220px; background: #000000; text-align: center; overflow: hidden; }
        #ovn-ski-hub .ovn-lb-stage img { width: 100%; height: auto; min-height: 180px; max-height: 70vh; object-fit: contain; display: block; margin: 0 auto; transform: translateZ(0); }
        #ovn-ski-hub .ovn-lb-content { display: none; padding: 16px; background: #f4f7f9; text-align: left; }
        #ovn-ski-hub .ovn-lb-content.show { display: block; }
        #ovn-ski-hub .ovn-lb-content .ovn-rwis-card,
        #ovn-ski-hub .ovn-lb-content .ovn-vms,
        #ovn-ski-hub .ovn-lb-content .ovn-plow-card { max-width: 460px; margin: 0 auto; }
        #ovn-ski-hub .ovn-lightbox.card-mode .ovn-lightbox-inner { max-width: 480px; }
        #ovn-ski-hub .ovn-lightbox.card-mode .ovn-lb-stage { min-height: 0; background: #f4f7f9; }
        #ovn-ski-hub .ovn-lb-content .ovn-plow-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px 16px; }
        #ovn-ski-hub .ovn-lb-content .ovn-plow-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 14px; font-weight: 700; color: #111827; }
        #ovn-ski-hub .ovn-lb-content .ovn-plow-badge { display: inline-flex; align-items: center; justify-content: center; padding: 2px 8px; border-radius: 999px; background: #ea580c; color: #ffffff; font-size: 11px; font-weight: 700; text-transform: uppercase; }
        #ovn-ski-hub .ovn-lb-spinner { display: none; position: absolute; top: 50%; left: 50%; margin: -19px 0 0 -19px; z-index: 2; width: 38px; height: 38px; border: 4px solid rgba(255, 255, 255, 0.25); border-top-color: #ffffff; border-radius: 50%; animation: ovn-spin 0.8s linear infinite; }
        #ovn-ski-hub .ovn-lb-stage.loading .ovn-lb-spinner { display: block; }
        @keyframes ovn-spin { to { transform: rotate(360deg); } }
        #ovn-ski-hub .ovn-lightbox-bar { padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; background: #ffffff; border-top: 1px solid #e2e8f0; flex-shrink: 0; }
        #ovn-ski-hub .ovn-lb-pages { display: none; align-items: center; gap: 6px; flex-wrap: wrap; }
        #ovn-ski-hub .ovn-lb-pages.show { display: flex; }
        #ovn-ski-hub .ovn-lb-disclaimer { display: none; padding: 9px 16px; background: #fffbeb; color: #78350f; font-size: 12px; font-weight: 600; border-top: 1px solid #fcd34d; flex-shrink: 0; line-height: 1.4; }
        #ovn-ski-hub .ovn-lb-disclaimer.show { display: block; }
        #ovn-ski-hub .ovn-lb-disclaimer a { color: #78350f; font-weight: 700; text-decoration: underline; }
        #ovn-ski-hub .ovn-close-btn { background: #111111; color: #fff; border: none; padding: 6px 14px; border-radius: 4px; cursor: pointer; font-weight: 600; font-family: inherit; }
        #ovn-ski-hub .ovn-lightbox.fullsize { padding: 0; }
        #ovn-ski-hub .ovn-lightbox.fullsize .ovn-lightbox-inner { max-width: 100vw; width: 100vw; height: 100vh; border-radius: 0; }
        #ovn-ski-hub .ovn-lightbox.fullsize .ovn-lb-stage { flex: 1; display: block; overflow: auto; text-align: center; }
        #ovn-ski-hub .ovn-lightbox.fullsize .ovn-lb-stage img { width: auto; max-width: none; max-height: none; display: inline-block; }

        /* Resort Webcams Modal */
        #ovn-ski-hub .ovn-lightbox.cams-mode .ovn-lightbox-inner { max-width: 1040px; width: 100%; max-height: 92vh; }
        #ovn-ski-hub .ovn-lightbox.cams-mode .ovn-lb-stage { flex: 1; min-height: 0; background: #f4f7f9; overflow-y: auto; text-align: left; }
        #ovn-ski-hub .ovn-lightbox.cams-mode .ovn-lb-content { padding: 14px; }
        #ovn-ski-hub .ovn-cams-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        #ovn-ski-hub .ovn-cams-grid.single-cam { grid-template-columns: minmax(0, 1fr); max-width: 780px; margin: 0 auto; }
        #ovn-ski-hub .ovn-cam-tile { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05); }
        #ovn-ski-hub .ovn-cam-tile-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 11px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 700; color: #111827; }
        #ovn-ski-hub .ovn-cam-tile-head a { font-size: 12px; font-weight: 600; color: #5b72dc; text-decoration: none; white-space: nowrap; }
        #ovn-ski-hub .ovn-cam-tile-head a:hover { text-decoration: underline; }
        #ovn-ski-hub .ovn-cam-live-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #dc2626; margin-right: 6px; vertical-align: middle; box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.22); }
        #ovn-ski-hub .ovn-cam-media { position: relative; width: 100%; aspect-ratio: 16 / 9; background: #0f172a; overflow: hidden; }
        #ovn-ski-hub .ovn-cam-media img,
        #ovn-ski-hub .ovn-cam-media video,
        #ovn-ski-hub .ovn-cam-media iframe { position: absolute; inset: 0; width: 100%; height: 100%; min-height: 0; max-height: none; border: 0; object-fit: cover; display: block; }
        #ovn-ski-hub .ovn-cam-play-btn { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; padding: 0; background: rgba(15, 23, 42, 0.32); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.15s ease; }
        #ovn-ski-hub .ovn-cam-play-btn:hover { background: rgba(15, 23, 42, 0.48); }
        #ovn-ski-hub .ovn-cam-play-pill { background: rgba(17, 17, 17, 0.88); color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.35); border-radius: 999px; padding: 8px 16px; font-family: inherit; font-size: 13px; font-weight: 700; letter-spacing: 0.2px; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35); }
        #ovn-ski-hub .ovn-cam-fallback { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 16px; text-align: center; color: #e2e8f0; font-size: 13px; }

        /* App Banner (Slate Section Card matching Weather/Traffic/Economy) */
        #ovn-ski-hub .ovn-app-banner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
        }
        #ovn-ski-hub .ovn-app-copy { font-size: 13.5px; color: #4b5563; line-height: 1.45; }
        #ovn-ski-hub .ovn-app-copy strong { display: block; font-family: 'Merriweather', Georgia, serif; font-size: 16px; color: #111827; margin-bottom: 2px; }
        #ovn-ski-hub .ovn-app-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        #ovn-ski-hub .ovn-badge-link { display: inline-flex; align-items: center; text-decoration: none; transition: opacity 0.15s, transform 0.15s; }
        #ovn-ski-hub .ovn-badge-link:hover { opacity: 0.88; transform: translateY(-1px); }
        #ovn-ski-hub .ovn-badge-apple { height: 40px; width: auto; display: block; }
        #ovn-ski-hub .ovn-badge-google { height: 58px; width: auto; display: block; margin: -9px -6px; }

        @media (max-width: 900px) {
          #ovn-ski-hub .ovn-grid-2, #ovn-ski-hub .ovn-grid-3 { grid-template-columns: minmax(0, 1fr); }
          #ovn-ski-hub .ovn-card, #ovn-ski-hub .ovn-resort-title-wrap { min-width: 0; max-width: 100%; }
          #ovn-ski-hub .ovn-map-btn-grid { grid-template-columns: repeat(3, 1fr); gap: 8px; }
        }
        @media (max-width: 640px) {
          #ovn-ski-hub #ovn-lb-full { display: none; }
          #ovn-ski-hub .ovn-ski-section { padding: 16px 14px 12px 14px; }
          #ovn-ski-hub .ovn-card { padding: 14px; }
          #ovn-ski-hub .ovn-route-map { height: 320px; }
          #ovn-ski-hub .ovn-map-btn-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; }
          #ovn-ski-hub .ovn-map-btn-grid button,
          #ovn-ski-hub .ovn-map-btn-grid .ovn-map-updated { min-height: 40px; }
          #ovn-ski-hub .ovn-resort-head { gap: 8px; }
          #ovn-ski-hub .ovn-resort-logo { max-width: calc(84px * var(--logo-scale, 1)); max-height: calc(52px * var(--logo-scale, 1)); }
          #ovn-ski-hub .ovn-resort-tag { white-space: normal; line-height: 1.3; }
          #ovn-ski-hub .ovn-links, #ovn-ski-hub #ovn-resort-grid .ovn-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
          #ovn-ski-hub .ovn-links .ovn-link-btn { padding: 8px 6px; font-size: 12px; }
          #ovn-ski-hub .ovn-bus-btns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          #ovn-ski-hub .ovn-resort-picker { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          #ovn-ski-hub .ovn-route-group-btns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          #ovn-ski-hub .ovn-cams-grid { grid-template-columns: minmax(0, 1fr); }
          #ovn-ski-hub .ovn-lightbox.cams-mode { padding: 10px; }
        }
        @media (max-width: 540px) {
          #ovn-ski-hub .ovn-tabs { grid-template-columns: 1fr; }
        }
      `;
      document.head.appendChild(style);
    }

    // Inject Widget HTML
    container.innerHTML = `
      <nav class="ovn-tabs" role="tablist" aria-label="Ski Ogden Valley Sections">
        <button type="button" class="ovn-tab active" data-tab="overview" role="tab">Destinations</button>
        <button type="button" class="ovn-tab" data-tab="roads" role="tab">Getting There</button>
        <button type="button" class="ovn-tab" data-tab="guide" role="tab">Valley Guide</button>
      </nav>

      <!-- TAB 1: DESTINATIONS -->
      <div id="ovn-panel-overview" class="ovn-panel active">
        <div class="ovn-ski-section ovn-ski-section--blue">
          <div class="ovn-sec-head">
            <div>
              <h2 class="ovn-sec-title">Ogden Valley Ski Resorts</h2>
              <p class="ovn-sec-sub">Official snow reports, live weather, 7-day forecasts &amp; direct resort links</p>
            </div>
            <div class="ovn-updated-pill" id="ovn-updated">Updating...</div>
          </div>

          <div id="ovn-alert-banner" class="ovn-alert">
            <span class="ovn-alert-dot" aria-hidden="true"></span>
            <span id="ovn-alert-text">Loading live Ogden Valley road &amp; weather status...</span>
          </div>

          <div id="ovn-resort-grid" class="ovn-grid-2"></div>
          <div class="ovn-citation">
            Source: Official Resort Reports &middot; <a href="https://www.weather.gov/slc/" target="_blank" rel="noopener noreferrer">National Weather Service (NOAA)</a> &middot; <a href="https://udottraffic.utah.gov/" target="_blank" rel="noopener noreferrer">UDOT Traffic</a>
          </div>
        </div>
      </div>

      <!-- TAB 2: GETTING THERE -->
      <div id="ovn-panel-roads" class="ovn-panel">
        <div class="ovn-ski-section ovn-ski-section--green">
          <h2 class="ovn-sec-title">Interactive Route Camera, Weather &amp; Sign Map</h2>
          <p class="ovn-sec-sub">Choose a destination, then select a route to view UDOT cameras, road conditions, RWIS stations, VMS signs &amp; active plows</p>

          <div id="ovn-resort-picker" class="ovn-resort-picker"></div>
          <div id="ovn-route-tabs" class="ovn-route-groups" style="display:none;"></div>

          <div id="ovn-route-details" style="display:none;">
            <div id="ovn-route-map" class="ovn-route-map"></div>

            <div class="ovn-map-legend" aria-label="Map legend">
              <span class="ovn-legend-item"><svg viewBox="0 0 34 28" width="20" height="16"><path d="M5 7h5l2-3h10l2 3h5a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z" fill="#0a0a0a"/></svg>UDOT Camera</span>
              <span class="ovn-legend-item"><svg viewBox="0 0 32 42" width="14" height="18"><path d="M12 5a4 4 0 0 1 8 0v15.4a10.5 10.5 0 1 1-8 0V5z" fill="#0284c7"/><circle cx="16" cy="30" r="7" fill="#0369a1"/></svg>RWIS Road &le;32&deg;F</span>
              <span class="ovn-legend-item"><svg viewBox="0 0 32 42" width="14" height="18"><path d="M12 5a4 4 0 0 1 8 0v15.4a10.5 10.5 0 1 1-8 0V5z" fill="#16a34a"/><circle cx="16" cy="30" r="7" fill="#15803d"/></svg>RWIS Road &gt;32&deg;F</span>
              <span class="ovn-legend-item"><svg viewBox="0 0 36 28" width="20" height="16"><rect x="2" y="2" width="32" height="18" rx="3" fill="#111111" stroke="#d97706" stroke-width="3"/><rect x="15" y="20" width="6" height="6" fill="#d97706"/></svg>VMS Sign</span>
              <span class="ovn-legend-item"><svg viewBox="0 0 32 32" width="26" height="26"><path d="M4 20h15v-6h-4l-3-4H4v10zm16-3l6 3v3h-6v-6z" fill="#ea580c" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8.5" cy="22" r="2.2" fill="#111111" stroke="#ffffff" stroke-width="1"/><circle cx="15.5" cy="22" r="2.2" fill="#111111" stroke="#ffffff" stroke-width="1"/></svg>UDOT Snowplow</span>
              <span class="ovn-legend-item"><svg viewBox="0 0 24 24" width="16" height="16" fill="#e01e1e"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>Resort</span>
              <div class="ovn-road-key">
                <span>Road:</span>
                <span class="ovn-legend-item"><span class="ovn-road-swatch" style="background:#16a34a;"></span>Clear</span>
                <span class="ovn-legend-item"><span class="ovn-road-swatch" style="background:#0284c7;"></span>Wet</span>
                <span class="ovn-legend-item"><span class="ovn-road-swatch" style="background:#d97706;"></span>Snow / Slush</span>
                <span class="ovn-legend-item"><span class="ovn-road-swatch" style="background:#dc2626;"></span>Ice / Closed</span>
                <span class="ovn-legend-item"><span class="ovn-road-swatch" style="background:#64748b;"></span>Local / Unmonitored</span>
              </div>
            </div>

            <div class="ovn-map-toolbar">
              <div class="ovn-map-btn-grid">
                <button type="button" class="ovn-plow-btn" id="ovn-reset-zoom">Reset Zoom</button>
                <button type="button" class="ovn-filter-btn cam-on" id="ovn-toggle-cams">Hide Camera Pins</button>
                <button type="button" class="ovn-filter-btn" id="ovn-toggle-rwis">Show RWIS Pins</button>
                <button type="button" class="ovn-filter-btn" id="ovn-toggle-vms">Show VMS Pins</button>
                <button type="button" class="ovn-filter-btn" id="ovn-toggle-plows">No Active Plows</button>
                <span class="ovn-map-updated" id="ovn-map-updated">UDOT: Updating...</span>
              </div>
            </div>

            <details class="ovn-dir-drawer" id="ovn-dir-drawer" open>
              <summary id="ovn-dir-summary">Turn-by-Turn Directions</summary>
              <ol class="ovn-dir-steps" id="ovn-dir-steps"></ol>
              <div class="ovn-dir-actions" id="ovn-dir-actions"></div>
            </details>
          </div>

          <div class="ovn-citation">
            Source: <a href="https://udottraffic.utah.gov/" target="_blank" rel="noopener noreferrer">UDOT Traffic</a> &middot; <a href="https://www.openstreetmap.org/" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>
          </div>
        </div>

        <div class="ovn-ski-section ovn-ski-section--blue">
          <h2 class="ovn-sec-title">UTA Ski Bus &amp; Valley Transit</h2>
          <p class="ovn-sec-sub">Skip canyon traffic on powder days with direct transit to Snowbasin and Powder Mountain</p>
          <div class="ovn-card">
            <ul class="ovn-bus-list" style="margin:0 0 10px 0; padding-left:20px; font-size:14px;">
              <li><strong>Route 675:</strong> Ogden Station &amp; Ogden Canyon Park-and-Ride to <strong>Snowbasin</strong> — <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/675-Snowbasin-Ski-Service">Official 675 Schedule &nearr;</a></li>
              <li><strong>Route 677:</strong> Layton FrontRunner, South Weber &amp; Mountain Green to <strong>Snowbasin</strong> — <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/677-Layton-Snowbasin-Ski-Service">Official 677 Schedule &nearr;</a></li>
              <li><strong>Route 674:</strong> Ogden Station, Ogden Canyon &amp; Eden to <strong>Powder Mountain</strong> — <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/674-Powder-Mountain">Official 674 Schedule &nearr;</a></li>
            </ul>
            <div class="ovn-bus-btns">
              <button type="button" class="ovn-link-btn ovn-bus-btn" data-bus="674-675" data-page="0">674 &amp; 675 Route Map</button>
              <button type="button" class="ovn-link-btn ovn-bus-btn" data-bus="674-675" data-page="1">674 &amp; 675 Schedule</button>
              <button type="button" class="ovn-link-btn ovn-bus-btn" data-bus="677" data-page="0">677 Route Map</button>
              <button type="button" class="ovn-link-btn ovn-bus-btn" data-bus="677" data-page="1">677 Schedule</button>
              <a class="ovn-link-btn secondary" target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Info/Ski-Service">All UTA Ski Service &amp; Live Tracking &nearr;</a>
            </div>
            <p class="ovn-bus-disclaimer"><strong>Disclaimer:</strong> Bus route maps and schedules displayed here are for reference only. Always verify current schedules, seasonal operating dates, and routing directly with <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Info/Ski-Service">UTA Ski Service &nearr;</a>.</p>
          </div>
          <div class="ovn-citation">
            Source: <a href="https://www.rideuta.com/Rider-Info/Ski-Service" target="_blank" rel="noopener noreferrer">Utah Transit Authority (UTA)</a>
          </div>
        </div>
      </div>

      <!-- TAB 3: VALLEY GUIDE -->
      <div id="ovn-panel-guide" class="ovn-panel">
        <div class="ovn-ski-section ovn-ski-section--green">
          <h2 class="ovn-sec-title">Ogden Valley Essentials</h2>
          <p class="ovn-sec-sub">Local rentals, coffee &amp; apr&egrave;s-ski in Eden, Huntsville &amp; Liberty</p>
          <div id="ovn-sponsors-grid" class="ovn-grid-3"></div>
          <div class="ovn-sponsor-cta">
            <p><strong>Own a local shop, cafe, or restaurant in Ogden Valley?</strong> Feature your business in this winter guide seen by daily skiers and valley residents.</p>
            <a class="ovn-link-btn" href="mailto:contact@ogdenvalleynews.com?subject=Ski%20Ogden%20Valley%20Sponsorship">Inquire About Sponsorship</a>
          </div>
          <div class="ovn-citation">
            Compiled by <a href="https://www.ogdenvalleynews.com" target="_blank" rel="noopener noreferrer">The Ogden Valley News</a>
          </div>
        </div>
      </div>

      <!-- App Banner (Slate Section Card) -->
      <div class="ovn-ski-section ovn-ski-section--slate" style="margin-bottom:0;">
        <div class="ovn-app-banner">
          <div class="ovn-app-copy">
            <strong>Take The Ogden Valley News With You</strong>
            Local news, canyon alerts, and winter valley updates on your phone.
          </div>
          <div class="ovn-app-actions">
            <a class="ovn-badge-link" target="_blank" rel="noopener" href="https://apps.apple.com/us/app/the-ogden-valley-news/id6830200125"><img class="ovn-badge-apple" src="https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg" alt="Download on the App Store"></a>
            <a class="ovn-badge-link" target="_blank" rel="noopener" href="https://play.google.com/store/apps/details?id=com.ogdenvalleynews.ovn"><img class="ovn-badge-google" src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" alt="Get it on Google Play"></a>
          </div>
        </div>
      </div>

      <!-- Lightbox -->
      <div id="ovn-lightbox" class="ovn-lightbox" role="dialog" aria-modal="true">
        <div class="ovn-lightbox-inner">
          <div class="ovn-lb-stage" id="ovn-lb-stage">
            <div class="ovn-lb-spinner" aria-label="Loading..."></div>
            <img id="ovn-lb-img" alt="Preview">
            <div id="ovn-lb-content" class="ovn-lb-content"></div>
          </div>
          <div class="ovn-lb-disclaimer" id="ovn-lb-disclaimer"></div>
          <div class="ovn-lightbox-bar">
            <strong id="ovn-lb-title" style="font-size:14px;"></strong>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <div class="ovn-lb-pages" id="ovn-lb-pages"></div>
              <button type="button" id="ovn-lb-full" class="ovn-link-btn" style="padding:6px 12px;font-size:13px;">View Full Size</button>
              <button type="button" class="ovn-close-btn" id="ovn-lb-close">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const DATA_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-ski-data.json";
    const ROUTES_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-ski-routes.json";
    const DIRECTIONS_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-directions.json";
    const SPONSORS_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-ski-sponsors.json";
    const OVERRIDES_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-ski-overrides.json";
    const WEBCAMS_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-ski-webcams.json";
    const MAPS_BASE = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/images/ski/maps/";

    const UTA_BUS_SCHEDULES = {
      "674-675": {
        pages: [
          { label: "Route Map", title: "UTA Routes 674 & 675 — Route Map", src: MAPS_BASE + "uta-674-675-schedule-2026-p1.png" },
          { label: "Schedule", title: "UTA Routes 674 & 675 — Schedule", src: MAPS_BASE + "uta-674-675-schedule-2026-p2.png" }
        ],
        disclaimerHtml: 'For reference only. Please verify current schedules and routing directly with UTA: <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/674-Powder-Mountain">Route 674 &nearr;</a> &bull; <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/675-Snowbasin-Ski-Service">Route 675 &nearr;</a> &bull; <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Info/Ski-Service">UTA Ski Service &nearr;</a>'
      },
      "677": {
        pages: [
          { label: "Route Map", title: "UTA Route 677 — Route Map", src: MAPS_BASE + "uta-677-schedule-2026-p1.png" },
          { label: "Schedule", title: "UTA Route 677 — Schedule", src: MAPS_BASE + "uta-677-schedule-2026-p2.png" }
        ],
        disclaimerHtml: 'For reference only. Please verify current schedules and routing directly with UTA: <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/677-Layton-Snowbasin-Ski-Service">Route 677 &nearr;</a> &bull; <a target="_blank" rel="noopener" href="https://www.rideuta.com/Rider-Info/Ski-Service">UTA Ski Service &nearr;</a>'
      }
    };

    const VMS_ECHO = [{ roadway: "I-80", mp: "170.44" }];
    const VMS_I15 = [{ roadway: "I-15", mp: "348.23" }, { roadway: "I-15", mp: "340.76" }];

    const CAMERA_ROUTES = [
      // --- SNOWBASIN ---
      {
        id: "sb-12th", resort: "Snowbasin", label: "I-15 to 12th St EB",
        cams: ["178202", "179479", "178954", "178920", "178027", "179250"], requiredVms: VMS_I15,
        destination: { name: "Snowbasin Resort (Earl's A)", lat: 41.217615, lon: -111.857022 }
      },
      {
        id: "sb-i15-i84", resort: "Snowbasin", label: "I-15 NB to I-84 EB",
        cams: ["179778", "177560", "180009", "178367", "179622", "178027", "179250"],
        destination: { name: "Snowbasin Resort (Earl's A)", lat: 41.217615, lon: -111.857022 }
      },
      {
        id: "sb-i84-wb", resort: "Snowbasin", label: "I-80 WB to I-84 WB",
        cams: ["177630", "178584", "178027", "179250"], requiredVms: VMS_ECHO,
        destination: { name: "Snowbasin Resort (Earl's A)", lat: 41.217615, lon: -111.857022 }
      },
      // --- POWDER MOUNTAIN ---
      {
        id: "pm-12th", resort: "Powder Mountain", label: "I-15 to 12th St EB",
        cams: ["178202", "179479", "178954", "179759", "179677"], requiredVms: VMS_I15,
        destination: { name: "Powder Mountain", lat: 41.379724, lon: -111.781630 }
      },
      {
        id: "pm-i15-i84", resort: "Powder Mountain", label: "I-15 NB to I-84 EB",
        cams: ["179778", "177560", "180009", "178367", "179622", "178027", "178920", "179759", "179677"],
        destination: { name: "Powder Mountain", lat: 41.379724, lon: -111.781630 }
      },
      {
        id: "pm-2700n", resort: "Powder Mountain", label: "I-15 to 2700 N",
        cams: ["177583", "179879", "179625", "178351", "179759", "179677"], requiredVms: VMS_I15,
        destination: { name: "Powder Mountain", lat: 41.379724, lon: -111.781630 }
      },
      {
        id: "pm-i84-wb", resort: "Powder Mountain", label: "I-80 WB to I-84 WB",
        cams: ["177630", "178584", "178027", "178920", "179759", "179677"], requiredVms: VMS_ECHO,
        destination: { name: "Powder Mountain", lat: 41.379724, lon: -111.781630 }
      },
      // --- NORDIC VALLEY ---
      {
        id: "nv-12th", resort: "Nordic Valley", label: "I-15 to 12th St EB",
        cams: ["178202", "179479", "178954"], requiredVms: VMS_I15,
        destination: { name: "Nordic Valley", lat: 41.309528, lon: -111.863870 }
      },
      {
        id: "nv-i15-i84", resort: "Nordic Valley", label: "I-15 NB to I-84 EB",
        cams: ["179778", "177560", "180009", "178367", "179622", "178027", "178920"],
        destination: { name: "Nordic Valley", lat: 41.309528, lon: -111.863870 }
      },
      {
        id: "nv-2700n", resort: "Nordic Valley", label: "I-15 to 2700 N",
        cams: ["177583", "179879", "179625", "178351"], requiredVms: VMS_I15,
        destination: { name: "Nordic Valley", lat: 41.309528, lon: -111.863870 }
      },
      {
        id: "nv-i84-wb", resort: "Nordic Valley", label: "I-80 WB to I-84 WB",
        cams: ["177630", "178584", "178027", "178920"], requiredVms: VMS_ECHO,
        destination: { name: "Nordic Valley", lat: 41.309528, lon: -111.863870 }
      },
      // --- OGDEN NORDIC ---
      {
        id: "on-12th", resort: "Ogden Nordic", label: "I-15 to 12th St EB",
        cams: ["178202", "179479", "178954"], requiredVms: VMS_I15,
        destination: { name: "Ogden Nordic", lat: 41.371207, lon: -111.901715 }
      },
      {
        id: "on-i15-i84", resort: "Ogden Nordic", label: "I-15 NB to I-84 EB",
        cams: ["179778", "177560", "180009", "178367", "179622", "178027", "178920"],
        destination: { name: "Ogden Nordic", lat: 41.371207, lon: -111.901715 }
      },
      {
        id: "on-2700n", resort: "Ogden Nordic", label: "I-15 to 2700 N",
        cams: ["177583", "179879", "179625", "178351"], requiredVms: VMS_I15,
        destination: { name: "Ogden Nordic", lat: 41.371207, lon: -111.901715 }
      },
      {
        id: "on-i84-wb", resort: "Ogden Nordic", label: "I-80 WB to I-84 WB",
        cams: ["177630", "178584", "178027", "178920"], requiredVms: VMS_ECHO,
        destination: { name: "Ogden Nordic", lat: 41.371207, lon: -111.901715 }
      }
    ];

    const RESORT_META = [
      {
        key: "snowbasin", name: "Snowbasin Resort", tag: "3,000 Acres • 3,000' Vert",
        logo: "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/images/ski/logos/snowbasin.png", logoScale: 1.3,
        home: "https://www.snowbasin.com/",
        tickets: "https://www.snowbasin.com/tickets-passes/lift-tickets/",
        report: "https://www.snowbasin.com/the-mountain/mountain-report/",
        cams: "https://www.snowbasin.com/the-mountain/web-cams/",
        trailMap: MAPS_BASE + "snowbasin.png",
        lat: 41.217615, lon: -111.857022
      },
      {
        key: "powder_mountain", name: "Powder Mountain", tag: "5,000+ Acres • Night Skiing",
        logo: "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/images/ski/logos/powder-mountain.png", logoScale: 1.0,
        home: "https://powdermountain.com/",
        tickets: "https://powdermountain.com/lift-tickets",
        report: "https://powdermountain.com/conditions",
        cams: "https://www.powdermountain.com/conditions#webcams",
        trailMap: MAPS_BASE + "powder-mountain.png",
        lat: 41.379724, lon: -111.781630
      },
      {
        key: "nordic_valley", name: "Nordic Valley", tag: "Family & Night Skiing",
        logo: "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/images/ski/logos/nordic-valley.png", logoScale: 0.8,
        home: "https://www.nordicvalley.ski/",
        tickets: "https://www.skiutah.com/go/contact/service/1072138972/buytickets?_ct=Member+Page",
        report: "https://www.nordicvalley.ski/nordic-valley-weather-conditions-webcams/",
        cams: "https://www.nordicvalley.ski/nordic-valley-weather-conditions-webcams/",
        trailMap: MAPS_BASE + "nordic-valley.png",
        lat: 41.309528, lon: -111.863870
      }
    ];

    const NORDIC_META = [
      {
        key: "ogden_nordic", fallbackWx: "nordic_valley", pwsId: "KUTLIBER14",
        pwsUrl: "https://www.wunderground.com/dashboard/pws/KUTLIBER14",
        name: "Ogden Nordic", tag: "Cross-Country - Snowshoeing - Fat Biking",
        logo: "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/images/ski/logos/ogden-nordic.png", logoScale: 1.1,
        home: "https://www.ogdennordic.com/",
        tickets: "https://www.ogdennordic.com/passes",
        report: "https://www.ogdennordic.com/",
        cams: "https://www.ogdennordic.com/webcams",
        reportLabel: "Trail Report", camsLabel: "Webcams", ticketsLabel: "Trail Passes",
        trailMap: MAPS_BASE + "ogden-nordic.png",
        lat: 41.371207, lon: -111.901715
      }
    ];

    let liveData = null, overridesData = null, webcamsData = {}, prebakedRoutes = {}, directionsData = {}, directionsLoaded = false, routeMap = null;
    let activeCamsObserver = null;
    const activeHlsInstances = new Map();
    let hlsScriptPromise = null;
    let routeLayer = null, conditionLayer = null, camLayer = null, rwisLayer = null, vmsLayer = null, plowLayer = null;
    let showCamPins = true, showRwisPins = false, showVmsPins = false, showPlowPins = true;
    let activeResort = "Snowbasin", activeRouteId = "sb-12th", activeReqVmsCoords = [];
    const $ = (id) => document.getElementById(id);

    function activateSkiTab(tabKey) {
      document.querySelectorAll("#ovn-ski-hub .ovn-tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === tabKey);
      });
      document.querySelectorAll("#ovn-ski-hub .ovn-panel").forEach((p) => {
        p.classList.toggle("active", p.id === "ovn-panel-" + tabKey);
      });
      if (tabKey === "roads") {
        renderRouteMap();
        if (routeMap && activeRouteId) {
          setTimeout(() => { routeMap.invalidateSize(); fitActiveRouteBounds(); }, 150);
        }
      }
    }

    document.querySelectorAll("#ovn-ski-hub .ovn-tab").forEach((btn) => {
      btn.addEventListener("click", () => activateSkiTab(btn.dataset.tab));
    });

    // Honor URL ?tab= or #hash deep links (#roads, #getting-there, #guide, #valley-guide)
    const rawTarget = (
      new URLSearchParams(window.location.search).get("tab") ||
      window.location.hash.replace(/^#/, "")
    ).toLowerCase().replace(/-/g, "_");
    if (rawTarget === "roads" || rawTarget === "getting_there" || rawTarget === "directions" || rawTarget === "routes") {
      activateSkiTab("roads");
    } else if (rawTarget === "guide" || rawTarget === "valley_guide" || rawTarget === "essentials") {
      activateSkiTab("guide");
    }

    $("ovn-reset-zoom").addEventListener("click", () => { fitActiveRouteBounds(); });

    $("ovn-toggle-cams").addEventListener("click", () => {
      showCamPins = !showCamPins;
      const btn = $("ovn-toggle-cams");
      btn.textContent = showCamPins ? "Hide Camera Pins" : "Show Camera Pins";
      btn.classList.toggle("cam-on", showCamPins);
      if (routeMap && camLayer) showCamPins ? camLayer.addTo(routeMap) : routeMap.removeLayer(camLayer);
    });

    $("ovn-toggle-rwis").addEventListener("click", () => {
      showRwisPins = !showRwisPins;
      const btn = $("ovn-toggle-rwis");
      btn.textContent = showRwisPins ? "Hide RWIS Pins" : "Show RWIS Pins";
      btn.classList.toggle("rwis-on", showRwisPins);
      if (routeMap && rwisLayer) showRwisPins ? rwisLayer.addTo(routeMap) : routeMap.removeLayer(rwisLayer);
    });

    $("ovn-toggle-vms").addEventListener("click", () => {
      showVmsPins = !showVmsPins;
      const btn = $("ovn-toggle-vms");
      btn.textContent = showVmsPins ? "Hide VMS Pins" : "Show VMS Pins";
      btn.classList.toggle("vms-on", showVmsPins);
      if (routeMap && vmsLayer) {
        showVmsPins ? vmsLayer.addTo(routeMap) : routeMap.removeLayer(vmsLayer);
        fitActiveRouteBounds();
      }
    });

    $("ovn-toggle-plows").addEventListener("click", () => {
      const plowCount = ((liveData && liveData.udot && liveData.udot.plows) || []).length;
      if (plowCount === 0) return;
      showPlowPins = !showPlowPins;
      const btn = $("ovn-toggle-plows");
      btn.textContent = `${showPlowPins ? "Hide" : "Show"} Plows (${plowCount})`;
      btn.classList.toggle("plow-on", showPlowPins);
      if (routeMap && plowLayer) showPlowPins ? plowLayer.addTo(routeMap) : routeMap.removeLayer(plowLayer);
    });

    function cleanupCamsModal() {
      if (activeCamsObserver) {
        activeCamsObserver.disconnect();
        activeCamsObserver = null;
      }
      activeHlsInstances.forEach((hls) => {
        try { hls.destroy(); } catch (_) {}
      });
      activeHlsInstances.clear();
    }

    function ensureHlsJs() {
      if (window.Hls) return Promise.resolve(window.Hls);
      if (!hlsScriptPromise) {
        hlsScriptPromise = new Promise((resolve) => {
          const s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js";
          s.async = true;
          s.onload = () => resolve(window.Hls || null);
          s.onerror = () => resolve(null);
          document.head.appendChild(s);
        });
      }
      return hlsScriptPromise;
    }

    function closeLightbox() {
      cleanupCamsModal();
      $("ovn-lightbox").classList.remove("open", "fullsize", "card-mode", "cams-mode");
      $("ovn-lb-stage").classList.remove("loading");
      const img = $("ovn-lb-img");
      img.onload = null;
      img.onerror = null;
      img.removeAttribute("src");
      img.style.display = "block";
      const content = $("ovn-lb-content");
      if (content) { content.innerHTML = ""; content.classList.remove("show"); }
      $("ovn-lb-full").style.display = "";
      $("ovn-lb-full").textContent = "View Full Size";
      $("ovn-lb-pages").classList.remove("show");
      $("ovn-lb-pages").innerHTML = "";
      $("ovn-lb-disclaimer").classList.remove("show");
      $("ovn-lb-disclaimer").innerHTML = "";
    }

    function openLightbox(src, title, opts) {
      cleanupCamsModal();
      const stage = $("ovn-lb-stage"), img = $("ovn-lb-img");
      const pagesEl = $("ovn-lb-pages"), discEl = $("ovn-lb-disclaimer");
      const options = opts || {};
      const safeSrc = String(src || "").replace(/^http:\/\//i, "https://");

      img.style.display = "block";
      if ($("ovn-lb-content")) { $("ovn-lb-content").innerHTML = ""; $("ovn-lb-content").classList.remove("show"); }
      $("ovn-lb-full").style.display = "";
      $("ovn-lb-title").textContent = title;
      $("ovn-lightbox").classList.remove("fullsize", "card-mode", "cams-mode");
      $("ovn-lb-full").textContent = "View Full Size";

      if (options.disclaimerHtml) {
        discEl.innerHTML = options.disclaimerHtml;
        discEl.classList.add("show");
      } else {
        discEl.innerHTML = "";
        discEl.classList.remove("show");
      }

      if (Array.isArray(options.pages) && options.pages.length > 1) {
        const activeIdx = options.pageIndex || 0;
        pagesEl.innerHTML = options.pages.map((pg, idx) =>
          `<button type="button" class="ovn-link-btn ${idx === activeIdx ? "" : "secondary"}" style="padding:6px 10px;font-size:12px;" data-pg="${idx}">${pg.label}</button>`
        ).join("");
        pagesEl.classList.add("show");
        pagesEl.querySelectorAll("button[data-pg]").forEach((b) => {
          b.addEventListener("click", () => {
            const nextIdx = Number(b.dataset.pg);
            const nextPg = options.pages[nextIdx];
            openLightbox(nextPg.src, nextPg.title, { pages: options.pages, pageIndex: nextIdx, disclaimerHtml: options.disclaimerHtml });
          });
        });
      } else {
        pagesEl.innerHTML = "";
        pagesEl.classList.remove("show");
      }

      stage.classList.add("loading");
      $("ovn-lightbox").classList.add("open");

      img.decoding = "sync";
      img.referrerPolicy = "no-referrer";
      img.removeAttribute("src");

      const finishPaint = () => {
        stage.classList.remove("loading");
        img.style.opacity = "0.99";
        requestAnimationFrame(() => { img.style.opacity = "1"; });
      };

      img.onload = finishPaint;
      img.onerror = () => {
        stage.classList.remove("loading");
        $("ovn-lb-title").textContent = title + " (Unable to load image)";
      };

      requestAnimationFrame(() => {
        img.src = safeSrc;
        if (img.complete && img.naturalWidth > 0) finishPaint();
      });
    }

    function openLightboxHtml(html, title) {
      cleanupCamsModal();
      const stage = $("ovn-lb-stage"), img = $("ovn-lb-img"), content = $("ovn-lb-content");
      stage.classList.remove("loading");
      img.onload = null;
      img.onerror = null;
      img.removeAttribute("src");
      img.style.display = "none";
      content.innerHTML = html;
      content.classList.add("show");
      $("ovn-lb-title").textContent = title;
      $("ovn-lb-full").style.display = "none";
      $("ovn-lb-pages").classList.remove("show");
      $("ovn-lb-pages").innerHTML = "";
      $("ovn-lb-disclaimer").classList.remove("show");
      $("ovn-lb-disclaimer").innerHTML = "";
      $("ovn-lightbox").classList.remove("fullsize", "cams-mode");
      $("ovn-lightbox").classList.add("open", "card-mode");
    }

    function openResortCamsModal(m) {
      cleanupCamsModal();
      const list = (webcamsData && Array.isArray(webcamsData[m.key]))
        ? webcamsData[m.key].filter((c) => c && c.url && !String(c.url).startsWith("PASTE_"))
        : [];

      if (!list.length) {
        window.open(m.cams, "_blank", "noopener");
        return;
      }

      const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const bust = Date.now();
      const gridClass = list.length === 1 ? "ovn-cams-grid single-cam" : "ovn-cams-grid";

      const gridHtml = `<div class="${gridClass}">${list.map((cam, idx) => {
        const safeUrl = String(cam.url).replace(/^http:\/\//i, "https://");
        const label = esc(cam.name || "Mountain Cam");
        const isClickToPlayIframe = cam.type === "iframe" && Boolean(cam.poster);
        if (cam.type === "hls" || cam.type === "mp4" || isClickToPlayIframe) {
          const posterBase = cam.poster ? String(cam.poster).replace(/^http:\/\//i, "https://") : "";
          const posterUrl = posterBase ? posterBase + (posterBase.includes("?") ? "&" : "?") + "t=" + bust : "";
          const isMp4 = cam.type === "mp4";
          const pillLabel = isMp4 ? "&#9654; 24-Hr Timelapse" : "&#9654; Watch Live";
          const headLink = isClickToPlayIframe
            ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener">Open &nearr;</a>`
            : (posterUrl ? `<a href="${esc(posterUrl)}" target="_blank" rel="noopener">Snapshot &nearr;</a>` : "");
          return `<div class="ovn-cam-tile" data-video-idx="${idx}" data-video-type="${cam.type}" data-video-url="${esc(safeUrl)}" data-poster="${esc(posterUrl)}" data-pill="${esc(pillLabel)}">
            <div class="ovn-cam-tile-head"><span><span class="ovn-cam-live-dot" style="display:none;"></span>${label}</span>${headLink}</div>
            <div class="ovn-cam-media">
              ${posterUrl ? `<img src="${esc(posterUrl)}" alt="${label}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : ""}
              <button type="button" class="ovn-cam-play-btn" aria-label="Play video for ${label}">
                <span class="ovn-cam-play-pill">${pillLabel}</span>
              </button>
            </div>
          </div>`;
        }
        if (cam.type === "iframe") {
          return `<div class="ovn-cam-tile">
            <div class="ovn-cam-tile-head"><span>${label}</span><a href="${esc(safeUrl)}" target="_blank" rel="noopener">Open &nearr;</a></div>
            <div class="ovn-cam-media"><iframe src="${esc(safeUrl)}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
          </div>`;
        }
        if (cam.type === "link") {
          return `<div class="ovn-cam-tile">
            <div class="ovn-cam-tile-head"><span>${label}</span></div>
            <div class="ovn-cam-media"><div class="ovn-cam-fallback"><span>Live stream hosted on resort site</span><a class="ovn-link-btn" href="${esc(safeUrl)}" target="_blank" rel="noopener">Watch Live &nearr;</a></div></div>
          </div>`;
        }
        const imgUrl = cam.cacheBust === false
          ? safeUrl
          : safeUrl + (safeUrl.includes("?") ? "&" : "?") + "t=" + bust;
        return `<div class="ovn-cam-tile">
          <div class="ovn-cam-tile-head"><span>${label}</span><a href="${esc(imgUrl)}" target="_blank" rel="noopener">Full Size &nearr;</a></div>
          <div class="ovn-cam-media"><img src="${esc(imgUrl)}" alt="${label}" loading="lazy" referrerpolicy="no-referrer"></div>
        </div>`;
      }).join("")}</div>`;

      const stage = $("ovn-lb-stage"), img = $("ovn-lb-img"), content = $("ovn-lb-content");
      const pagesEl = $("ovn-lb-pages"), discEl = $("ovn-lb-disclaimer");
      stage.classList.remove("loading");
      img.onload = null; img.onerror = null; img.removeAttribute("src"); img.style.display = "none";
      content.innerHTML = gridHtml;
      content.classList.add("show");
      $("ovn-lb-title").textContent = `${m.name} — Resort Webcams`;
      $("ovn-lb-full").style.display = "none";

      pagesEl.innerHTML = `<button type="button" class="ovn-link-btn secondary" id="ovn-cams-refresh" style="padding:6px 10px;font-size:12px;">Refresh Cams</button><a class="ovn-link-btn" href="${esc(m.cams)}" target="_blank" rel="noopener" style="padding:6px 10px;font-size:12px;">Official Cams Page &nearr;</a>`;
      pagesEl.classList.add("show");
      const refBtn = $("ovn-cams-refresh");
      if (refBtn) refBtn.addEventListener("click", () => openResortCamsModal(m));

      discEl.innerHTML = "";
      discEl.classList.remove("show");
      $("ovn-lightbox").classList.remove("fullsize", "card-mode");
      $("ovn-lightbox").classList.add("open", "cams-mode");

      let activeVideoTile = null;

      const restoreSnapshot = (tile, labelText) => {
        const hls = activeHlsInstances.get(tile);
        if (hls) {
          try { hls.destroy(); } catch (_) {}
          activeHlsInstances.delete(tile);
        }
        if (activeVideoTile === tile) activeVideoTile = null;
        const dot = tile.querySelector(".ovn-cam-live-dot");
        if (dot) dot.style.display = "none";
        const media = tile.querySelector(".ovn-cam-media");
        const poster = tile.dataset.poster;
        if (!media) return;
        const defaultPill = tile.dataset.pill || "&#9654; Watch Live";
        media.innerHTML = `${poster ? `<img src="${esc(poster)}" alt="Mountain Cam" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : ""}
          <button type="button" class="ovn-cam-play-btn" aria-label="Play video">
            <span class="ovn-cam-play-pill">${labelText || defaultPill}</span>
          </button>`;
        const btn = media.querySelector(".ovn-cam-play-btn");
        if (btn) btn.addEventListener("click", () => startTile(tile));
      };

      const stopAllOtherTiles = (currentTile) => {
        if (activeVideoTile && activeVideoTile !== currentTile) {
          restoreSnapshot(activeVideoTile);
        }
        [...activeHlsInstances.keys()].forEach((otherTile) => {
          if (otherTile !== currentTile) restoreSnapshot(otherTile);
        });
      };

      const startTile = async (tile) => {
        if (activeHlsInstances.has(tile) || activeVideoTile === tile) return;
        stopAllOtherTiles(tile);

        const type = tile.dataset.videoType;
        const url = tile.dataset.videoUrl;
        const poster = tile.dataset.poster;
        const media = tile.querySelector(".ovn-cam-media");
        if (!media || !url) return;

        const dot = tile.querySelector(".ovn-cam-live-dot");

        if (type === "iframe") {
          activeVideoTile = tile;
          media.innerHTML = `<iframe src="${esc(url)}" allow="autoplay; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
          if (dot) dot.style.display = "inline-block";
          return;
        }

        const pill = media.querySelector(".ovn-cam-play-pill");
        if (pill) pill.textContent = type === "mp4" ? "Loading Timelapse..." : "Loading Live...";

        const video = document.createElement("video");
        video.muted = true;
        video.autoplay = true;
        video.playsInline = true;
        video.controls = true;
        if (type === "mp4") video.loop = true;
        if (poster) video.poster = poster;

        const markLive = () => { if (dot && type === "hls") dot.style.display = "inline-block"; };
        const markFail = () => restoreSnapshot(tile, type === "mp4" ? "Timelapse Unavailable — Retry" : "Stream Offline — Retry");

        if (type === "mp4" || video.canPlayType("application/vnd.apple.mpegurl")) {
          activeVideoTile = tile;
          media.innerHTML = "";
          media.appendChild(video);
          video.src = type === "mp4" ? url + (url.includes("?") ? "&" : "?") + "t=" + Date.now() : url;
          video.addEventListener("playing", markLive, { once: true });
          video.addEventListener("error", markFail, { once: true });
          video.play().catch(() => {});
          return;
        }

        const Hls = await ensureHlsJs();
        if (!Hls || !Hls.isSupported() || !$("ovn-lightbox").classList.contains("open")) {
          restoreSnapshot(tile);
          return;
        }
        if (activeHlsInstances.has(tile)) return;

        activeVideoTile = tile;
        media.innerHTML = "";
        media.appendChild(video);
        const hls = new Hls({
          lowLatencyMode: false,
          liveSyncDurationCount: 3,
          maxBufferLength: 15,
          manifestLoadingMaxRetry: 3,
          fragLoadingMaxRetry: 4
        });
        activeHlsInstances.set(tile, hls);

        let recoverCount = 0;
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => { video.play().catch(() => {}); });
        video.addEventListener("playing", markLive, { once: true });

        hls.on(Hls.Events.ERROR, (_, data) => {
          if (!data || !data.fatal) return;
          if (recoverCount < 2) {
            recoverCount++;
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              setTimeout(() => { if (activeHlsInstances.get(tile) === hls) hls.startLoad(); }, 1000);
              return;
            }
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
              return;
            }
          }
          markFail();
        });
      };

      content.querySelectorAll(".ovn-cam-tile[data-video-url]").forEach((tile) => {
        const btn = tile.querySelector(".ovn-cam-play-btn");
        if (btn) btn.addEventListener("click", () => startTile(tile));
      });
    }

    document.querySelectorAll("#ovn-ski-hub .ovn-bus-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cfg = UTA_BUS_SCHEDULES[btn.dataset.bus];
        if (!cfg) return;
        const idx = Number(btn.dataset.page) || 0;
        const pg = cfg.pages[idx];
        openLightbox(pg.src, pg.title, { pages: cfg.pages, pageIndex: idx, disclaimerHtml: cfg.disclaimerHtml });
      });
    });

    $("ovn-lb-close").addEventListener("click", closeLightbox);
    $("ovn-lightbox").addEventListener("click", (e) => { if (e.target.id === "ovn-lightbox") closeLightbox(); });
    $("ovn-lb-full").addEventListener("click", () => {
      const isFull = $("ovn-lightbox").classList.toggle("fullsize");
      $("ovn-lb-full").textContent = isFull ? "Fit to Screen" : "View Full Size";
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("ovn-lightbox").classList.contains("open")) closeLightbox(); });

    function formatTime(iso) {
      if (!iso) return "Unknown";
      try { return "Updated " + new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
      catch { return "Updated recently"; }
    }

    function renderAlert() {
      const banner = $("ovn-alert-banner"), text = $("ovn-alert-text");
      const alerts = (liveData.nws && liveData.nws.alerts) || [];
      const roads = (liveData.udot && liveData.udot.roads) || [];
      const restricted = roads.filter((r) => r.restriction && r.restriction.toLowerCase() !== "none");
      banner.className = "ovn-alert";
      if (alerts.length > 0) { banner.classList.add("danger"); text.textContent = "NWS ALERT: " + (alerts[0].headline || alerts[0].event); }
      else if (restricted.length > 0) { banner.classList.add("warn"); text.textContent = "UDOT RESTRICTION (" + restricted[0].roadway + "): " + restricted[0].restriction; }
      else { text.textContent = "All Ogden Valley ski corridors reporting normal winter travel conditions."; }
    }

    function isOverrideActive(entry) {
      if (!entry || typeof entry !== "object" || !entry.enabled) return false;
      if (entry.expires_utc) {
        const expMs = Date.parse(entry.expires_utc);
        if (!Number.isNaN(expMs) && Date.now() > expMs) return false;
      }
      return true;
    }

    function getMergedResortReports() {
      const base = (liveData && liveData.snow_reports) || {};
      const ov = (overridesData && overridesData.snow_reports) || {};
      const out = {};
      const keys = new Set([...Object.keys(base), ...Object.keys(ov)]);
      keys.forEach((k) => {
        const b = Object.assign({}, base[k] || {});
        const o = ov[k];
        if (isOverrideActive(o)) {
          ["status", "projected_opening", "snow_24h", "base_depth", "season_total", "lifts_open", "runs_open"].forEach((fld) => {
            if (o[fld] != null && String(o[fld]).trim() !== "") b[fld] = o[fld];
          });
        }
        out[k] = b;
      });
      return out;
    }

    function getMergedResortWeather() {
      const base = (liveData && liveData.resort_weather) || {};
      const ov = (overridesData && overridesData.resort_weather) || {};
      const out = {};
      const keys = new Set([...Object.keys(base), ...Object.keys(ov)]);
      keys.forEach((k) => {
        const b = Object.assign({}, base[k] || {});
        const o = ov[k];
        if (isOverrideActive(o)) {
          ["temp_f", "condition", "wind"].forEach((fld) => {
            if (o[fld] != null && String(o[fld]).trim() !== "") b[fld] = o[fld];
          });
        }
        out[k] = b;
      });
      return out;
    }

    function renderResortGroup(containerId, metaList) {
      const el = $(containerId);
      const nwsResorts = (liveData.nws && liveData.nws.resorts) || {};
      const resortWxData = getMergedResortWeather(), pwsData = liveData.pws || {}, reports = getMergedResortReports();
      const fmtIn = (v) => (v != null ? v + '"' : "--");

      el.innerHTML = metaList.map((m) => {
        const wx = nwsResorts[m.key] || (m.fallbackWx ? nwsResorts[m.fallbackWx] : null);
        const rwx = resortWxData[m.key], pws = m.pwsId ? pwsData[m.pwsId] : null;
        const cur = wx && wx.current_period, upcoming = (wx && Array.isArray(wx.upcoming)) ? wx.upcoming : [];
        const sr = reports[m.key] || {};
        const openCount = sr.lifts_open ? parseInt(String(sr.lifts_open).split("/")[0].trim(), 10) : NaN;
        const isOpen = sr.status === "Open" || (!isNaN(openCount) && openCount > 0);
        let statusBadge = isOpen ? '<span class="ovn-resort-status open">Open</span>'
          : sr.projected_opening ? `<span class="ovn-resort-status upcoming">Opens ${sr.projected_opening.replace(/,\s*\d{4}$/, "")}</span>`
          : '<span class="ovn-resort-status closed">Closed</span>';

        const snowHtml = `<div class="ovn-snow-strip">
          <div class="ovn-snow-stat"><div class="ovn-snow-val">${fmtIn(sr.snow_24h)}</div><div class="ovn-snow-lbl">24-Hr</div></div>
          <div class="ovn-snow-stat"><div class="ovn-snow-val">${fmtIn(sr.base_depth)}</div><div class="ovn-snow-lbl">Base</div></div>
          <div class="ovn-snow-stat"><div class="ovn-snow-val">${fmtIn(sr.season_total)}</div><div class="ovn-snow-lbl">Season</div></div>
          <div class="ovn-snow-stat"><div class="ovn-snow-val">${sr.lifts_open || "--"}</div><div class="ovn-snow-lbl">${m.key === "ogden_nordic" ? "Trails Open" : "Lifts Open"}</div></div>
        </div>`;

        const pwsInlineHtml = m.pwsUrl ? `<a class="ovn-pws-link" href="${m.pwsUrl}" target="_blank" rel="noopener">Live Weather Station (${m.pwsId}) &nearr;</a>` : "";
        let tempHtml = "";
        if (rwx && rwx.temp_f != null) {
          const condText = rwx.condition || (cur && cur.shortForecast) || "";
          tempHtml = `<div class="ovn-wx-temp">${Math.round(rwx.temp_f)}°F <span style="font-size:14px;font-weight:600;color:#475569;">${condText ? " &bull; " + condText : ""}</span></div>
            <div style="font-size:12.5px;color:#52606d;margin-top:3px;">${rwx.wind ? "Wind " + rwx.wind : "Reported by resort"} &bull; Resort Report</div>`;
        } else if (pws && pws.temp_f != null) {
          const condText = (cur && cur.shortForecast) ? cur.shortForecast : "Live Station";
          const windStr = pws.wind_mph != null ? `Wind ${Math.round(pws.wind_mph)} mph${pws.wind_gust_mph ? " (G " + Math.round(pws.wind_gust_mph) + ")" : ""}` : "";
          const humStr = pws.humidity != null ? `Humidity ${pws.humidity}%` : "";
          const metaLine = [windStr, humStr, pwsInlineHtml].filter(Boolean).join(" &bull; ");
          tempHtml = `<div class="ovn-wx-temp">${Math.round(pws.temp_f)}°F <span style="font-size:14px;font-weight:600;color:#475569;">&bull; ${condText}</span></div>${metaLine ? `<div style="font-size:12.5px;color:#52606d;margin-top:3px;">${metaLine}</div>` : ""}`;
        } else if (cur) {
          const nwsMeta = [`${cur.name}: Wind ${cur.windSpeed} ${cur.windDirection || ""}`.trim(), pwsInlineHtml].filter(Boolean).join(" &bull; ");
          tempHtml = `<div class="ovn-wx-temp">${cur.temperature}°${cur.temperatureUnit} <span style="font-size:14px;font-weight:600;color:#475569;">&bull; ${cur.shortForecast}</span></div><div style="font-size:12.5px;color:#52606d;margin-top:3px;">${nwsMeta}</div>`;
        } else {
          tempHtml = `<div style="font-size:12.5px;color:#52606d;">Forecast loading...${pwsInlineHtml ? " &bull; " + pwsInlineHtml : ""}</div>`;
        }

        const drawerHtml = upcoming.length ? `<details class="ovn-fc-drawer"><summary>Upcoming Forecast (7-day)</summary><div class="ovn-fc-list">${upcoming.map((p) => `<div class="ovn-fc-item"><div class="ovn-fc-item-head"><span>${p.name}</span><span class="ovn-fc-temp">${p.temp}°${p.unit} &bull; ${p.wind}</span></div><div class="ovn-fc-short">${p.short}</div><div class="ovn-fc-detail">${p.detail}</div></div>`).join("")}</div></details>` : "";

        return `<div class="ovn-card">
          <div class="ovn-resort-head">
            <div class="ovn-resort-title-wrap">
              <h3>${m.name}</h3>
              <div class="ovn-resort-badges">${statusBadge}<span class="ovn-resort-tag">${m.tag}</span></div>
            </div>
            ${m.logo ? `<a class="ovn-logo-link" href="${m.home}" target="_blank" rel="noopener" aria-label="Visit ${m.name} website"><img class="ovn-resort-logo" style="--logo-scale:${m.logoScale || 1};" src="${m.logo}" alt="${m.name} logo" loading="lazy" onerror="this.parentElement.style.display='none'"></a>` : ""}
          </div>
          ${snowHtml}
          <div class="ovn-wx-box">${tempHtml}</div>
          ${drawerHtml}
          <div class="ovn-links">
            <a class="ovn-link-btn" target="_blank" rel="noopener" href="${m.report}">${m.reportLabel || "Snow Report"}</a>
            <button type="button" class="ovn-link-btn ovn-cams-btn" data-key="${m.key}">${m.camsLabel || "Resort Cams"}</button>
            <button type="button" class="ovn-link-btn ovn-map-btn" data-src="${m.trailMap}" data-title="${m.name} Trail Map">Trail Map</button>
            <a class="ovn-link-btn" target="_blank" rel="noopener" href="${m.tickets}">${m.ticketsLabel || "Lift Tickets"}</a>
            <a class="ovn-link-btn" target="_blank" rel="noopener" href="${m.home}">Website</a>
            <button type="button" class="ovn-link-btn ovn-dir-jump-btn" data-resort="${m.name.replace(' Resort', '')}">Directions</button>
          </div>
        </div>`;
      }).join("");

      el.querySelectorAll(".ovn-map-btn").forEach((btn) => {
        btn.addEventListener("click", () => openLightbox(btn.dataset.src, btn.dataset.title));
      });
      el.querySelectorAll(".ovn-cams-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const meta = metaList.find((item) => item.key === btn.dataset.key);
          if (meta) openResortCamsModal(meta);
        });
      });
      el.querySelectorAll(".ovn-dir-jump-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetResort = btn.dataset.resort;
          activateSkiTab("roads");
          const resortBtn = document.querySelector(`#ovn-resort-picker button[data-resort="${targetResort}"]`);
          if (resortBtn) resortBtn.click();
          const hub = $("ovn-ski-hub");
          if (hub) hub.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    }

    function renderResorts() { renderResortGroup("ovn-resort-grid", [...RESORT_META, ...NORDIC_META]); }

    function getCamerasById() {
      const byId = {};
      ((liveData && liveData.udot && liveData.udot.cameras) || []).forEach((c) => { if (c.cctv_id) byId[String(c.cctv_id)] = c; });
      return byId;
    }

    function distMiles(lat1, lon1, lat2, lon2) {
      const R = 3958.8, toRad = (d) => (d * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(a));
    }

    function getRoutePathPoints(prebaked, geoCams, dest) {
      const pathPts = [];
      if (prebaked && prebaked.cam_geometry && Array.isArray(prebaked.cam_geometry.coordinates)) {
        prebaked.cam_geometry.coordinates.forEach((pt) => pathPts.push([pt[1], pt[0]]));
      } else { geoCams.forEach((c) => pathPts.push([Number(c.lat), Number(c.lon)])); }
      if (prebaked && prebaked.dest_geometry && Array.isArray(prebaked.dest_geometry.coordinates)) {
        prebaked.dest_geometry.coordinates.forEach((pt) => pathPts.push([pt[1], pt[0]]));
      } else if (dest) { pathPts.push([dest.lat, dest.lon]); }
      return pathPts;
    }

    function filterItemsAlongRoute(items, pathPts, maxMiles) {
      if (!items.length || !pathPts.length) return [];
      const matched = [];
      items.forEach((item) => {
        if (item.lat == null || item.lon == null) return;
        const lat = Number(item.lat), lon = Number(item.lon);
        let bestDist = Infinity, bestIdx = -1;
        for (let i = 0; i < pathPts.length; i++) {
          const d = distMiles(lat, lon, pathPts[i][0], pathPts[i][1]);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        if (bestDist <= maxMiles) matched.push({ item, routeIdx: bestIdx });
      });
      matched.sort((a, b) => a.routeIdx - b.routeIdx);
      return matched.map((m) => m.item);
    }

    function decodeGooglePolyline(encoded) {
      if (!encoded || typeof encoded !== "string") return [];
      const pts = [];
      let index = 0, lat = 0, lng = 0;
      while (index < encoded.length) {
        let b, shift = 0, result = 0;
        do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20 && index < encoded.length);
        lat += (result & 1) ? ~(result >> 1) : (result >> 1);
        shift = 0; result = 0;
        do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20 && index < encoded.length);
        lng += (result & 1) ? ~(result >> 1) : (result >> 1);
        pts.push([lat / 1e5, lng / 1e5]);
      }
      return pts;
    }

    function getRoadConditionColor(cond) {
      const c = (cond || "").toLowerCase();
      if (c.includes("closed") || c.includes("ice") || c.includes("icy") || c.includes("heavy snow")) return "#dc2626";
      if (c.includes("snow") || c.includes("slush") || c.includes("drift")) return "#d97706";
      if (c.includes("wet")) return "#0284c7";
      return "#16a34a";
    }

    function isPointNearRoute(lat, lon, pathPts, maxMiles) {
      for (let i = 0; i < pathPts.length; i++) {
        if (distMiles(lat, lon, pathPts[i][0], pathPts[i][1]) <= maxMiles) return true;
      }
      return false;
    }

    function renderRoadConditionOverlays(roadsList, pathPts) {
      if (!conditionLayer || !roadsList.length || !pathPts.length) return;
      roadsList.forEach((r) => {
        if (!r.polyline) return;
        const decoded = decodeGooglePolyline(r.polyline);
        if (decoded.length < 2) return;

        const subSegments = [];
        let currentChunk = [];
        for (let i = 0; i < decoded.length; i++) {
          const pt = decoded[i];
          if (isPointNearRoute(pt[0], pt[1], pathPts, 0.18)) {
            currentChunk.push(pt);
          } else {
            if (currentChunk.length >= 2) subSegments.push(currentChunk);
            currentChunk = [];
          }
        }
        if (currentChunk.length >= 2) subSegments.push(currentChunk);

        if (!subSegments.length) return;
        const color = getRoadConditionColor(r.condition);
        const label = `${r.roadway || "Highway"}: ${r.condition || "Clear"}${r.restriction && r.restriction.toLowerCase() !== "none" ? " (" + r.restriction + ")" : ""}`;

        subSegments.forEach((seg) => {
          window.L.polyline(seg, { color, weight: 6, opacity: 0.95, lineCap: "round", lineJoin: "round" })
            .addTo(conditionLayer)
            .bindTooltip(label, { sticky: true });
        });
      });
    }

    function getRwisColor(w) {
      if (w && w.surface_temp != null && !isNaN(Number(w.surface_temp))) {
        return Number(w.surface_temp) <= 32
          ? { main: "#0284c7", bulb: "#0369a1", stem: "#e0f2fe" }
          : { main: "#16a34a", bulb: "#15803d", stem: "#dcfce7" };
      }
      return { main: "#64748b", bulb: "#475569", stem: "#f1f5f9" };
    }

    function fitActiveRouteBounds() {
      if (!routeMap || !routeLayer) return;
      const bounds = routeLayer.getBounds();
      if (showVmsPins && activeReqVmsCoords.length) activeReqVmsCoords.forEach((pt) => bounds.extend(pt));
      if (bounds && bounds.isValid()) routeMap.fitBounds(bounds, { padding: [32, 32], maxZoom: 13 });
      else routeMap.setView([41.27, -111.88], 11);
    }

    function buildCameraPinHtml(num) {
      return `<div class="ovn-cam-pin"><svg viewBox="0 0 34 28" width="34" height="28" xmlns="http://www.w3.org/2000/svg"><path d="M5 7h5l2-3h10l2 3h5a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z" fill="#0a0a0a" stroke="#ffffff" stroke-width="2"/><text x="17" y="20.5" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="700">${num}</text></svg></div>`;
    }

    function buildThermometerPinHtml(num, w) {
      const c = getRwisColor(w);
      return `<div class="ovn-rwis-pin"><svg viewBox="0 0 32 42" width="32" height="42" xmlns="http://www.w3.org/2000/svg"><path d="M12 5a4 4 0 0 1 8 0v15.4a10.5 10.5 0 1 1-8 0V5z" fill="${c.main}" stroke="#ffffff" stroke-width="2.2"/><rect x="14.5" y="7" width="3" height="12" rx="1.5" fill="${c.stem}"/><circle cx="16" cy="30" r="8" fill="${c.bulb}"/><text x="16" y="34" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="11" font-weight="700">${num}</text></svg></div>`;
    }

    function buildVmsPinHtml(num) {
      return `<div class="ovn-vms-pin"><svg viewBox="0 0 36 28" width="36" height="28" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="32" height="19" rx="3" fill="#111111" stroke="#d97706" stroke-width="2.5"/><rect x="15" y="21" width="6" height="5" fill="#d97706"/><text x="18" y="15.5" text-anchor="middle" fill="#fbbf24" font-family="ui-monospace, monospace" font-size="12" font-weight="700">${num}</text></svg></div>`;
    }

    function buildPlowPinHtml(bearing) {
      const hasBearing = bearing != null && !isNaN(Number(bearing));
      const deg = hasBearing ? ((Number(bearing) % 360) + 360) % 360 : null;
      const flipX = deg != null && deg > 180 && deg < 360;
      const pointerSvg = deg != null ? `<g transform="rotate(${deg} 16 16)"><polygon points="16,0 12.5,6 19.5,6" fill="#ea580c" stroke="#ffffff" stroke-width="1.2"/></g>` : "";
      const truckTransform = flipX ? `transform="translate(32, 0) scale(-1, 1)"` : "";
      return `<div class="ovn-plow-pin"><svg viewBox="0 0 32 32" width="44" height="44" xmlns="http://www.w3.org/2000/svg">${pointerSvg}<g ${truckTransform}><path d="M4 20h15v-6h-4l-3-4H4v10zm16-3l6 3v3h-6v-6z" fill="#ea580c" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8.5" cy="22" r="2.2" fill="#111111" stroke="#ffffff" stroke-width="1"/><circle cx="15.5" cy="22" r="2.2" fill="#111111" stroke="#ffffff" stroke-width="1"/></g></svg></div>`;
    }

    function renderRouteMap() {
      if (!liveData) return;
      const byId = getCamerasById();
      const roadsList = (liveData.udot && liveData.udot.roads) || [];
      const rwisList = (liveData.udot && liveData.udot.rwis) || [];
      const signsList = (liveData.udot && liveData.udot.signs) || [];
      const plowsList = (liveData.udot && liveData.udot.plows) || [];

      const plowBtn = $("ovn-toggle-plows");
      if (plowBtn) {
        if (plowsList.length === 0) { plowBtn.textContent = "No Active Plows"; plowBtn.classList.remove("plow-on"); }
        else { plowBtn.textContent = `${showPlowPins ? "Hide" : "Show"} Plows (${plowsList.length})`; plowBtn.classList.toggle("plow-on", showPlowPins); }
      }

      const pickerEl = $("ovn-resort-picker");
      const tabsEl = $("ovn-route-tabs");
      const detailsEl = $("ovn-route-details");

      if (!pickerEl.dataset.ready) {
        const resorts = [...new Set(CAMERA_ROUTES.map((r) => r.resort))];
        pickerEl.innerHTML = resorts.map((resortName) =>
          `<button type="button" class="ovn-filter-btn" data-resort="${resortName}">${resortName}</button>`
        ).join("");

        function selectResort(resortName, preferredRouteId, skipRender) {
          activeResort = resortName;
          pickerEl.querySelectorAll("button[data-resort]").forEach((b) => {
            b.classList.toggle("active", b.dataset.resort === activeResort);
          });

          const resortRoutes = CAMERA_ROUTES.filter((r) => r.resort === activeResort);
          const defaultRoute =
            (preferredRouteId && resortRoutes.find((r) => r.id === preferredRouteId)) ||
            resortRoutes.find((r) => r.id.endsWith("-12th")) ||
            resortRoutes[0];
          activeRouteId = defaultRoute ? defaultRoute.id : null;

          tabsEl.innerHTML = `<div class="ovn-route-group"><div class="ovn-route-group-title">${activeResort} — Select a Route</div><div class="ovn-route-group-btns">${resortRoutes.map((r) =>
            `<button type="button" class="ovn-filter-btn${r.id === activeRouteId ? " active" : ""}" data-route="${r.id}">${r.label}</button>`
          ).join("")}</div></div>`;
          tabsEl.style.display = "block";
          detailsEl.style.display = "block";

          tabsEl.querySelectorAll("button[data-route]").forEach((rBtn) => {
            rBtn.addEventListener("click", () => {
              activeRouteId = rBtn.dataset.route;
              tabsEl.querySelectorAll("button[data-route]").forEach((b) => b.classList.remove("active"));
              rBtn.classList.add("active");
              detailsEl.style.display = "block";
              renderRouteMap();
              if (routeMap) setTimeout(() => { routeMap.invalidateSize(); fitActiveRouteBounds(); }, 100);
            });
          });

          if (!skipRender) {
            renderRouteMap();
            if (routeMap) setTimeout(() => { routeMap.invalidateSize(); fitActiveRouteBounds(); }, 100);
          }
        }

        pickerEl.querySelectorAll("button[data-resort]").forEach((btn) => {
          btn.addEventListener("click", () => selectResort(btn.dataset.resort));
        });

        pickerEl.dataset.ready = "1";
        selectResort(activeResort || "Snowbasin", activeRouteId || "sb-12th", true);
      }

      if (!activeRouteId) return;
      detailsEl.style.display = "block";

      const route = CAMERA_ROUTES.find((r) => r.id === activeRouteId);
      if (!route) return;

      const prebaked = prebakedRoutes[route.id] || null;
      const orderedCams = route.cams.map((id) => byId[id]).filter((c) => c && c.url);
      const geoCams = orderedCams.filter((c) => c.lat && c.lon);
      const dest = (prebaked && prebaked.destination) || route.destination;

      const dirSummary = $("ovn-dir-summary"), dirSteps = $("ovn-dir-steps"), dirActions = $("ovn-dir-actions");
      if (dirSummary && dirSteps) {
        dirSummary.textContent = `Turn-by-Turn Directions: ${route.resort} (${route.label})`;
        const dirMap = (directionsData && directionsData.directions) || directionsData || {};
        const steps = dirMap[route.id] || [];
        if (steps.length) {
          dirSteps.innerHTML = steps.map((step) => `<li>${step}</li>`).join("");
        } else {
          dirSteps.innerHTML = `<li>${directionsLoaded ? "Directions are currently unavailable for this route." : "Loading turn-by-turn directions..."}</li>`;
        }
      }
      if (dirActions && dest) {
        dirActions.innerHTML = `<a class="ovn-link-btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lon}">Open in Google Maps &nearr;</a><a class="ovn-link-btn secondary" target="_blank" rel="noopener" href="https://maps.apple.com/?daddr=${dest.lat},${dest.lon}">Open in Apple Maps &nearr;</a>`;
      }

      const pathPts = getRoutePathPoints(prebaked, geoCams, dest);
      const routeRwis = filterItemsAlongRoute(rwisList, pathPts, 2.5);
      const hasGeoSigns = signsList.some((s) => s.lat != null && s.lon != null);
      const nearbyVms = hasGeoSigns ? filterItemsAlongRoute(signsList, pathPts, 2.5) : [];

      const matchedReqVms = (route.requiredVms || []).map((rule) => signsList.find((s) => {
        const txt = `${s.name || ""} ${s.roadway || ""}`.toUpperCase();
        return txt.includes(rule.roadway.toUpperCase()) && txt.includes(rule.mp);
      })).filter(Boolean);

      activeReqVmsCoords = matchedReqVms.filter((s) => s.lat != null && s.lon != null).map((s) => [Number(s.lat), Number(s.lon)]);

      const seenVms = new Set(), routeVms = [];
      [...matchedReqVms, ...nearbyVms].forEach((s) => {
        const key = (s.name || "").trim().toUpperCase();
        if (!seenVms.has(key)) { seenVms.add(key); routeVms.push(s); }
      });

      const isRoadsVisible = $("ovn-panel-roads").classList.contains("active");
      if (typeof window.L !== "undefined" && isRoadsVisible) {
        if (!routeMap) {
          routeMap = window.L.map("ovn-route-map", { scrollWheelZoom: false });
          window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors" }).addTo(routeMap);
          routeLayer = window.L.featureGroup().addTo(routeMap);
          conditionLayer = window.L.layerGroup().addTo(routeMap);
          camLayer = window.L.layerGroup(); rwisLayer = window.L.layerGroup(); vmsLayer = window.L.layerGroup(); plowLayer = window.L.layerGroup();
          if (showCamPins) camLayer.addTo(routeMap);
          if (showRwisPins) rwisLayer.addTo(routeMap);
          if (showVmsPins) vmsLayer.addTo(routeMap);
          if (showPlowPins) plowLayer.addTo(routeMap);
        }

        routeLayer.clearLayers(); conditionLayer.clearLayers(); camLayer.clearLayers(); rwisLayer.clearLayers(); vmsLayer.clearLayers(); plowLayer.clearLayers();
        const baseRouteStyle = { color: "#64748b", weight: 4, opacity: 0.75 };

        if (prebaked && prebaked.cam_geometry) window.L.geoJSON(prebaked.cam_geometry, { style: baseRouteStyle }).addTo(routeLayer);
        else if (geoCams.length > 1) window.L.polyline(geoCams.map((c) => [Number(c.lat), Number(c.lon)]), baseRouteStyle).addTo(routeLayer);

        if (dest) {
          const lastCam = geoCams.length ? geoCams[geoCams.length - 1] : null;
          if (prebaked && prebaked.dest_geometry) window.L.geoJSON(prebaked.dest_geometry, { style: baseRouteStyle }).addTo(routeLayer);
          else if (lastCam) window.L.polyline([[Number(lastCam.lat), Number(lastCam.lon)], [dest.lat, dest.lon]], baseRouteStyle).addTo(routeLayer);

          const destIcon = window.L.divIcon({ className: "", html: `<div class="ovn-dest-pin"><svg viewBox="0 0 24 24" width="28" height="28" fill="#e01e1e" stroke="#ffffff" stroke-width="1.8"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg></div>`, iconSize: [30, 30], iconAnchor: [15, 28] });
          window.L.marker([dest.lat, dest.lon], { icon: destIcon }).addTo(routeLayer).bindTooltip(dest.name, { direction: "top", offset: [0, -24] });
        }

        renderRoadConditionOverlays(roadsList, pathPts);

        geoCams.forEach((c, idx) => {
          const icon = window.L.divIcon({ className: "", html: buildCameraPinHtml(idx + 1), iconSize: [34, 28], iconAnchor: [17, 14] });
          const marker = window.L.marker([Number(c.lat), Number(c.lon)], { icon }).addTo(camLayer);
          marker.bindTooltip(`${idx + 1}. ${c.name}`, { direction: "top", offset: [0, -14] });
          marker.on("click", () => openLightbox(c.url + (c.url.includes("?") ? "&" : "?") + "t=" + Date.now(), `${idx + 1}. ${c.name}`));
        });

        routeRwis.forEach((w, idx) => {
          const num = idx + 1, c = getRwisColor(w);
          const rwisIcon = window.L.divIcon({ className: "", html: buildThermometerPinHtml(num, w), iconSize: [32, 42], iconAnchor: [16, 38] });
          const air = w.air_temp != null ? `${w.air_temp}°F` : "--";
          const surf = w.surface_temp != null ? `${w.surface_temp}°F` : "--";
          const status = w.surface_status || "--";
          const wind = w.wind_speed != null ? `${w.wind_speed} mph${w.wind_gust ? " (G " + w.wind_gust + ")" : ""}` : "--";
          const tip = `RWIS #${num}: ${w.station || "Station"} — Air ${air} • Road ${surf}`;
          const marker = window.L.marker([Number(w.lat), Number(w.lon)], { icon: rwisIcon }).addTo(rwisLayer);
          marker.bindTooltip(tip, { direction: "top", offset: [0, -34] });
          marker.on("click", () => {
            const cardHtml = `<div class="ovn-rwis-card">
              <div class="ovn-rwis-head"><span class="ovn-rwis-badge" style="background:${c.main};">${num}</span><span>${w.station || "RWIS Station"}</span></div>
              <div class="ovn-rwis-stats">
                <div class="ovn-rwis-stat"><div class="ovn-rwis-val">${air}</div><div class="ovn-rwis-lbl">Air Temp</div></div>
                <div class="ovn-rwis-stat"><div class="ovn-rwis-val">${surf}</div><div class="ovn-rwis-lbl">Road Temp</div></div>
                <div class="ovn-rwis-stat"><div class="ovn-rwis-val">${status}</div><div class="ovn-rwis-lbl">Surface</div></div>
                <div class="ovn-rwis-stat"><div class="ovn-rwis-val">${wind}</div><div class="ovn-rwis-lbl">Wind / Gust</div></div>
              </div>
            </div>`;
            openLightboxHtml(cardHtml, `RWIS #${num} — ${w.station || "Road Weather Station"}`);
          });
        });

        routeVms.forEach((s, idx) => {
          if (s.lat == null || s.lon == null) return;
          const num = idx + 1;
          const vmsIcon = window.L.divIcon({ className: "", html: buildVmsPinHtml(num), iconSize: [36, 28], iconAnchor: [18, 26] });
          const msgPreview = (s.messages || []).join(" / ");
          const marker = window.L.marker([Number(s.lat), Number(s.lon)], { icon: vmsIcon }).addTo(vmsLayer);
          marker.bindTooltip(`VMS #${num}: ${s.name || "UDOT Sign"}${msgPreview ? " — " + msgPreview : ""}`, { direction: "top", offset: [0, -24] });
          marker.on("click", () => {
            const signHtml = `<div class="ovn-vms">
              <div class="ovn-vms-head"><span class="ovn-vms-badge">${num}</span><div class="ovn-vms-loc">${s.roadway ? s.roadway + " • " : ""}${s.name || "UDOT Sign"}</div></div>
              <div class="ovn-vms-msg">${(s.messages || []).join("<br>")}</div>
            </div>`;
            openLightboxHtml(signHtml, `VMS #${num} — ${s.name || "Overhead Highway Sign"}`);
          });
        });

        plowsList.forEach((p) => {
          if (p.lat == null || p.lon == null) return;
          const plowIcon = window.L.divIcon({ className: "", html: buildPlowPinHtml(p.bearing), iconSize: [44, 44], iconAnchor: [22, 22] });
          const hasBearing = p.bearing != null && !isNaN(Number(p.bearing));
          const deg = hasBearing ? Math.round(((Number(p.bearing) % 360) + 360) % 360) : null;
          const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
          const compass = deg != null ? dirs[Math.round(deg / 45) % 8] : null;
          const headingVal = deg != null ? `${deg}° (${compass})` : "Unknown";
          const updatedVal = p.last_updated ? formatTime(p.last_updated).replace(/^Updated\s*/i, "") : "Recent";
          const plowName = p.name || "UDOT Snowplow";
          const tip = `UDOT Snowplow: ${plowName}${deg != null ? ` (${headingVal})` : ""}`;

          const marker = window.L.marker([Number(p.lat), Number(p.lon)], { icon: plowIcon }).addTo(plowLayer);
          marker.bindTooltip(tip, { direction: "top", offset: [0, -22] });
          marker.on("click", () => {
            const plowHtml = `<div class="ovn-plow-card">
              <div class="ovn-plow-head"><span class="ovn-plow-badge">Active Plow</span><span>${plowName}</span></div>
              <div class="ovn-rwis-stats">
                <div class="ovn-rwis-stat"><div class="ovn-rwis-val">${headingVal}</div><div class="ovn-rwis-lbl">Heading</div></div>
                <div class="ovn-rwis-stat"><div class="ovn-rwis-val">${updatedVal}</div><div class="ovn-rwis-lbl">Last Report</div></div>
              </div>
            </div>`;
            openLightboxHtml(plowHtml, `UDOT Snowplow — ${plowName}`);
          });
        });

        fitActiveRouteBounds();
      }
    }

    function renderSponsors(data) {
      const el = $("ovn-sponsors-grid"), cats = (data && Array.isArray(data.categories)) ? data.categories : [];
      if (!cats.length) { el.innerHTML = '<div class="ovn-card" style="grid-column:1/-1;font-size:14px;color:#52606d;">Sponsor directory updating...</div>'; return; }
      el.innerHTML = cats.map((cat) => {
        const validItems = (cat.items || []).filter((item) => item && item.name && item.name.trim() !== "");
        const listHtml = validItems.length ? validItems.map((item) => {
          const nameHtml = item.url ? `<a class="ovn-biz-name" href="${item.url}" target="_blank" rel="noopener">${item.name}</a>` : `<span class="ovn-biz-name">${item.name}</span>`;
          let logoHtml = "";
          if (item.logo) {
            const imgTag = `<img class="ovn-biz-logo" src="${item.logo}" alt="${(item.name || "Sponsor").replace(/"/g, "&quot;")} logo" loading="lazy" onerror="this.closest('.ovn-biz-logo-link, .ovn-biz-logo').style.display='none'">`;
            logoHtml = item.url ? `<a class="ovn-biz-logo-link" href="${item.url}" target="_blank" rel="noopener" aria-label="Visit ${item.name}">${imgTag}</a>` : imgTag;
          }
          const metaLines = [];
          if (item.address) metaLines.push(`<div><strong>Address:</strong> ${item.address}</div>`);
          if (item.phone) metaLines.push(`<div><strong>Phone:</strong> <a href="tel:${item.phone.replace(/[^\d+]/g, "")}">${item.phone}</a></div>`);
          if (item.email && item.email.trim() !== "") metaLines.push(`<div><strong>Email:</strong> <a href="mailto:${item.email.trim()}">${item.email.trim()}</a></div>`);
          if (item.url) metaLines.push(`<div><strong>Website:</strong> <a href="${item.url}" target="_blank" rel="noopener">${item.url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a></div>`);
          return `<li class="ovn-biz-item"><div class="ovn-biz-head"><div class="ovn-biz-title-wrap">${logoHtml}${nameHtml}</div></div>${item.description ? `<p class="ovn-biz-desc">${item.description}</p>` : ""}${metaLines.length ? `<div class="ovn-biz-meta">${metaLines.join("")}</div>` : ""}</li>`;
        }).join("") : '<li class="ovn-biz-item" style="font-size:13px;color:#52606d;">Listings coming soon.</li>';
        return `<div class="ovn-card"><div class="ovn-dir-cat">${cat.title}</div><ul class="ovn-biz-list">${listHtml}</ul></div>`;
      }).join("");
    }

    const RAW_PREFIX = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/";
    const PAGES_PREFIX = "https://ogdenvalleynews.github.io/ovn-content/";
    const LIVE_BUCKET_MS = 2 * 60 * 1000;
    const STATIC_BUCKET_MS = 15 * 60 * 1000;
    let routesLoadedOk = false, directionsLoadedOk = false, sponsorsLoadedOk = false, webcamsLoadedOk = false, dashboardLoadedOk = false;

    function getCacheBucket(windowMs) {
      return Math.floor(Date.now() / windowMs);
    }

    async function fetchJsonWithRetry(url, bucketMs, retries = 3, delayMs = 450) {
      const bucket = getCacheBucket(bucketMs);
      const fallbackUrl = url.startsWith(RAW_PREFIX)
        ? PAGES_PREFIX + url.slice(RAW_PREFIX.length)
        : null;

      for (let attempt = 0; attempt <= retries; attempt++) {
        const useFallback = Boolean(fallbackUrl && attempt % 2 === 1);
        const target = (useFallback ? fallbackUrl : url) + "?t=" + bucket;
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

    async function loadRoutes() {
      try {
        const data = await fetchJsonWithRetry(ROUTES_URL, STATIC_BUCKET_MS);
        prebakedRoutes = (data || {}).routes || {};
        routesLoadedOk = true;
        if (liveData) renderRouteMap();
      } catch (err) { console.warn("Pre-baked routes unavailable, using straight-line fallback:", err); }
    }

    async function loadDirections() {
      try {
        directionsData = (await fetchJsonWithRetry(DIRECTIONS_URL, STATIC_BUCKET_MS)) || {};
        directionsLoadedOk = true;
      } catch (err) {
        console.warn("Step-by-step directions unavailable:", err);
        if (!directionsLoadedOk) directionsData = {};
      } finally {
        directionsLoaded = true;
        if (liveData) renderRouteMap();
      }
    }

    async function loadOverrides() {
      try {
        overridesData = (await fetchJsonWithRetry(OVERRIDES_URL, LIVE_BUCKET_MS)) || null;
        if (liveData) renderResorts();
      } catch (_) {
        // Keep any previously loaded overrides if a background refresh fails
      }
    }

    async function loadSponsors() {
      try {
        renderSponsors(await fetchJsonWithRetry(SPONSORS_URL, STATIC_BUCKET_MS));
        sponsorsLoadedOk = true;
      } catch {
        if (!sponsorsLoadedOk) {
          $("ovn-sponsors-grid").innerHTML = '<div class="ovn-card" style="grid-column:1/-1;font-size:14px;color:#52606d;">Unable to load Ogden Valley Essentials right now.</div>';
        }
      }
    }

    async function loadWebcams() {
      try {
        webcamsData = (await fetchJsonWithRetry(WEBCAMS_URL, STATIC_BUCKET_MS)) || {};
        webcamsLoadedOk = true;
      } catch (err) {
        console.warn("Resort webcams config unavailable:", err);
      }
    }

    async function loadDashboard() {
      if (!dashboardLoadedOk) {
        $("ovn-updated").textContent = "Refreshing...";
        if ($("ovn-map-updated")) $("ovn-map-updated").textContent = "UDOT: Refreshing...";
      }
      try {
        liveData = await fetchJsonWithRetry(DATA_URL, LIVE_BUCKET_MS);
        dashboardLoadedOk = true;
        const timeStr = formatTime(liveData.updated_utc);
        $("ovn-updated").textContent = timeStr;
        if ($("ovn-map-updated")) $("ovn-map-updated").textContent = "UDOT: " + timeStr.replace(/^Updated\s*/i, "");
        renderAlert(); renderResorts(); renderRouteMap();
      } catch {
        if (dashboardLoadedOk) return;
        $("ovn-updated").textContent = "Feed unavailable";
        if ($("ovn-map-updated")) $("ovn-map-updated").textContent = "UDOT: Unavailable";
        $("ovn-alert-banner").className = "ovn-alert warn";
        $("ovn-alert-text").textContent = "Live feed is temporarily unavailable — please refresh in a moment.";
        liveData = { udot: {}, nws: {}, snotel: {}, snow_reports: {}, resort_weather: {}, pws: {} };
        renderResorts();
      }
    }

    const AUTO_REFRESH_MS = 5 * 60 * 1000;
    const MIN_RETURN_REFRESH_MS = 2 * 60 * 1000;
    let lastRefreshAt = 0;

    function refreshAllFeeds(force) {
      if (document.hidden && !force) return;
      lastRefreshAt = Date.now();
      loadDashboard();
      loadOverrides();
      if (!routesLoadedOk) setTimeout(loadRoutes, 120);
      if (!directionsLoadedOk) setTimeout(loadDirections, 240);
      if (!sponsorsLoadedOk) setTimeout(loadSponsors, 360);
      if (!webcamsLoadedOk) setTimeout(loadWebcams, 480);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && (Date.now() - lastRefreshAt) >= MIN_RETURN_REFRESH_MS) {
        refreshAllFeeds(true);
      }
    });

    ensureLeaflet(() => {
      if (liveData) renderRouteMap();
    });

    refreshAllFeeds(true);
    setInterval(() => refreshAllFeeds(false), AUTO_REFRESH_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSkiHub);
  } else {
    initSkiHub();
  }
})();