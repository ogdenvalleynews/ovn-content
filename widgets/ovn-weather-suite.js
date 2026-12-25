/*
 * OVN Complete Weather & Environment Suite
 * Copyright (c) 2026 S R Communications, Corp. / The Ogden Valley News.
 * All rights reserved. Unauthorized copying or redistribution is prohibited.
 */
(function () {
  function initWeatherSuite() {
    const container = document.getElementById("ovn-full-weather-container");
    if (!container) return;

    // Prevent duplicate style injection
    if (!document.getElementById("ovn-weather-suite-styles")) {
      const style = document.createElement("style");
      style.id = "ovn-weather-suite-styles";
      style.textContent = `
        /* Container Styling */
        #ovn-full-weather-container {
          max-width: 1100px;
          margin: 0 auto;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #222;
        }
        #ovn-full-weather-container * { box-sizing: border-box; }

        /* Top-Level Suite Navigation Tabs */
        .ovn-suite-nav {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          background: #f4f7f9;
          padding: 12px 14px;
          border-radius: 6px;
          border: 1px solid #dde3ea;
          margin-bottom: 20px;
        }

        .ovn-suite-tab {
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

        .ovn-suite-tab:hover {
          background: #eef2f6;
          border-color: #94a3b8;
        }

        .ovn-suite-tab.active {
          background: #111111;
          color: #ffffff;
          border-color: #111111;
        }

        .ovn-suite-panel { display: none; }
        .ovn-suite-panel.active { display: block; }

        /* Personal Weather Station Section (Green Border) */
        .ovn-station-section {
          background: #f4f7f9;
          padding: 18px 20px;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          margin-bottom: 25px;
          border-left: 5px solid #28a745;
        }

        .ovn-station-header {
          margin-bottom: 14px;
        }

        /* Station Tabs - Equal-Width Responsive Grid */
        .ovn-station-tabs {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 8px;
          margin-top: 12px;
        }

        .ovn-station-tab {
          width: 100%;
          box-sizing: border-box;
          padding: 8px 6px;
          font-size: 13px;
          font-weight: 600;
          font-family: inherit;
          text-align: center;
          white-space: nowrap;
          background: #ffffff;
          color: #111111;
          border: 1px solid #cccccc;
          border-radius: 4px;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }

        .ovn-station-tab:hover {
          background: #e9ecef;
        }

        .ovn-station-tab.active {
          background: #111111;
          color: #ffffff;
          border-color: #111111;
        }

        /* Telemetry Data Cards Grid */
        .ovn-telemetry-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 10px;
        }

        .ovn-tele-card {
          background: #fff;
          border: 1px solid #e0e0e0;
          border-radius: 5px;
          padding: 10px 5px;
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.03);
        }

        .ovn-tele-label {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          color: #666;
          margin-bottom: 4px;
        }

        .ovn-tele-value {
          font-size: 18px;
          font-weight: 700;
          color: #111;
        }

        .ovn-telemetry-loading {
          grid-column: 1 / -1;
          text-align: center;
          padding: 15px;
          color: #666;
          font-style: italic;
          background: #fff;
          border-radius: 5px;
        }

        /* Air Quality & Forecast Section (Teal Border) */
        .ovn-aqi-section {
          background: #f4f7f9;
          padding: 18px 20px 14px 20px;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          margin-bottom: 25px;
          border-left: 5px solid #0d9488;
        }

        .ovn-aqi-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 12px;
        }

        .ovn-aqi-title {
          margin: 0 0 3px 0;
          font-family: 'Merriweather', Georgia, serif;
          font-size: 19px;
          color: #111;
        }

        .ovn-aqi-subtitle {
          margin: 0;
          font-size: 13px;
          color: #555;
        }

        .ovn-aqi-env-link {
          font-size: 12px;
          font-weight: 600;
          font-family: inherit;
          color: #0f766e;
          text-decoration: none;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 5px 10px;
          white-space: nowrap;
          cursor: pointer;
        }

        .ovn-aqi-env-link:hover {
          background: #f0fdfa;
          border-color: #0d9488;
        }

        /* Equal-width 7-tile row with centered vertical separator */
        .ovn-aqi-layout {
          display: grid;
          grid-template-columns: 4fr 1px 3fr;
          gap: 12px;
          align-items: stretch;
        }

        .ovn-aqi-col {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .ovn-aqi-divider {
          background: #cbd5e1;
          width: 1px;
          align-self: stretch;
        }

        .ovn-aqi-subhead {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: #555;
          margin: 0 0 8px 0;
        }

        .ovn-aqi-current-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
          flex: 1;
        }

        .ovn-aqi-forecast-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
          flex: 1;
        }

        .ovn-aqi-card {
          background: #fff;
          border: 1px solid #e0e0e0;
          border-radius: 5px;
          padding: 10px 6px;
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.03);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          min-width: 0;
          height: 100%;
          box-sizing: border-box;
        }

        .ovn-aqi-card-label {
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          color: #666;
          margin-bottom: 4px;
          line-height: 1.2;
        }

        .ovn-aqi-card-val {
          font-size: 17.5px;
          font-weight: 700;
          color: #111;
          line-height: 1.2;
          margin: 2px 0;
        }

        .ovn-aqi-card-badge {
          font-size: 11px;
          font-weight: 700;
          line-height: 1.2;
          margin-bottom: 3px;
        }

        .ovn-aqi-card-note {
          font-size: 10px;
          color: #666;
          line-height: 1.25;
        }

        .aqi-c-good           { color: #15803d; }
        .aqi-c-moderate       { color: #b45309; }
        .aqi-c-usg            { color: #c2410c; }
        .aqi-c-unhealthy      { color: #b91c1c; }
        .aqi-c-very-unhealthy { color: #7e22ce; }
        .aqi-c-hazardous      { color: #7f1d1d; }
        .aqi-c-flat           { color: #334155; }

        .ovn-aqi-advisory {
          margin-top: 10px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          padding: 7px 10px;
          font-size: 12px;
          color: #334155;
          line-height: 1.45;
        }

        .ovn-aqi-advisory--action {
          background: #fffbeb;
          border-color: #fcd34d;
          color: #78350f;
        }

        /* Discussion Box Styling (Blue Border) */
        .ovn-discussion-box {
          background-color: #f4f7f9;
          padding: 18px 20px 14px 20px;
          margin-bottom: 25px;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          border-left: 5px solid #5b72dc;
        }

        .ovn-discussion-box h3 {
          margin: 0 0 10px 0;
          font-family: 'Merriweather', Georgia, serif;
          font-size: 19px;
          color: #111;
        }

        #ovn-discussion-text {
          margin: 0 0 10px 0;
          font-size: 14px;
          line-height: 1.55;
          color: #333;
        }

        /* 7-Day Forecast Container (Purple Border) */
        .ovn-forecast-section {
          background-color: #f4f7f9;
          padding: 18px 20px 14px 20px;
          margin-bottom: 25px;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          border-left: 5px solid #8e44ad;
        }

        .ovn-forecast-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 22px;
          margin-top: 0;
          margin-bottom: 8px;
          text-align: center;
          border-bottom: 2px solid #eaeaea;
          padding-bottom: 8px;
        }

        .ovn-forecast-hint {
          text-align: center;
          font-size: 12px;
          color: #666;
          margin: 0 0 12px 0;
        }

        /* Horizontal Scroll Wrapper */
        .ovn-forecast-scroll-wrapper {
          width: 100%;
          overflow-x: auto;
          padding-bottom: 8px;
          margin-bottom: 15px;
        }

        /* 7-Day Grid Layout */
        .ovn-forecast-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 8px;
          min-width: 550px;
        }

        /* Slim, Narrow Day Cards */
        .ovn-day-card {
          background: #fff;
          border: 1px solid #e2e2e2;
          border-radius: 5px;
          padding: 10px 4px;
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.04);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          cursor: pointer;
          transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
        }

        .ovn-day-card:hover,
        .ovn-day-card:focus-visible {
          transform: translateY(-2px);
          box-shadow: 0 4px 8px rgba(0,0,0,0.08);
          border-color: #8e44ad;
          outline: none;
        }

        .ovn-day-name {
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          color: #222;
          line-height: 1.1;
        }

        .ovn-date-num {
          font-size: 10px;
          color: #666;
          margin-bottom: 6px;
          line-height: 1.1;
        }

        .ovn-icon {
          font-size: 24px;
          margin: 4px 0;
          line-height: 1;
        }

        .ovn-desc {
          font-size: 11px;
          font-weight: 600;
          color: #444;
          min-height: 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          line-height: 1.2;
          padding: 0 2px;
        }

        .ovn-temps {
          margin-top: 6px;
          font-size: 13px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .ovn-temps .high {
          font-weight: 700;
          color: #b22222;
        }

        .ovn-temps .low {
          font-weight: 600;
          color: #0056b3;
        }

        .ovn-precip {
          margin-top: 6px;
          font-size: 11px;
          color: #0066cc;
          font-weight: 700;
          background: #e6f2ff;
          padding: 2px 6px;
          border-radius: 8px;
          display: inline-block;
          white-space: nowrap;
        }

        .ovn-precip.zero {
          visibility: hidden;
        }

        .ovn-loading {
          grid-column: 1 / -1;
          text-align: center;
          padding: 30px;
          color: #666;
          font-style: italic;
        }

        /* 24-Hour Detailed Forecast Modal */
        .ovn-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.58);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          z-index: 99999;
          box-sizing: border-box;
        }

        .ovn-modal-backdrop[hidden] {
          display: none;
        }

        .ovn-modal-card {
          background: #ffffff;
          width: 100%;
          max-width: 560px;
          max-height: 85vh;
          overflow-y: auto;
          border-radius: 6px;
          border-top: 5px solid #8e44ad;
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
          padding: 18px 20px 14px 20px;
          box-sizing: border-box;
          text-align: left;
        }

        .ovn-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          padding-bottom: 10px;
          border-bottom: 1px solid #e5e5e5;
          margin-bottom: 14px;
        }

        .ovn-modal-title {
          margin: 0 0 3px 0;
          font-family: 'Merriweather', Georgia, serif;
          font-size: 20px;
          color: #111;
        }

        .ovn-modal-subtitle {
          font-size: 12px;
          color: #666;
        }

        .ovn-modal-close {
          background: #f0f0f0;
          border: 1px solid #ccc;
          border-radius: 4px;
          color: #222;
          font-size: 22px;
          line-height: 1;
          width: 32px;
          height: 32px;
          cursor: pointer;
          flex-shrink: 0;
        }

        .ovn-modal-close:hover {
          background: #e0e0e0;
        }

        .ovn-modal-period {
          background: #f7f9fb;
          border: 1px solid #e2e6ea;
          border-radius: 5px;
          padding: 12px 14px;
          margin-bottom: 12px;
        }

        .ovn-modal-period:last-child {
          margin-bottom: 0;
        }

        .ovn-modal-period-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 6px;
        }

        .ovn-modal-period-name {
          font-size: 15px;
          font-weight: 700;
          color: #111;
        }

        .ovn-modal-period-stats {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          font-size: 12px;
          font-weight: 600;
        }

        .ovn-modal-pill {
          background: #fff;
          border: 1px solid #dcdcdc;
          border-radius: 12px;
          padding: 2px 8px;
          color: #333;
        }

        .ovn-modal-pill.high { color: #b22222; border-color: #f0c2c2; background: #fff6f6; }
        .ovn-modal-pill.low { color: #0056b3; border-color: #c2daf0; background: #f4f9ff; }
        .ovn-modal-pill.precip { color: #0066cc; border-color: #b8dcff; background: #e6f2ff; }

        .ovn-modal-period-text {
          margin: 0;
          font-size: 14px;
          line-height: 1.5;
          color: #333;
        }

        .ovn-modal-footer {
          margin-top: 12px;
          padding-top: 8px;
          border-top: 1px solid #eee;
          font-size: 11px;
          color: #666;
          text-align: right;
        }

        .ovn-modal-footer a {
          color: #5b72dc;
          text-decoration: none;
          font-weight: 600;
        }

        .ovn-modal-footer a:hover {
          text-decoration: underline;
        }

        /* Live Radar Section Styling (Pink Border) */
        .ovn-radar-section {
          background: #f4f7f9;
          padding: 18px 20px 14px 20px;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          margin-bottom: 25px;
          border-left: 5px solid #e91e63;
        }

        .ovn-radar-subtitle {
          text-align: center;
          font-size: 13px;
          color: #555;
          margin-top: 8px;
          margin-bottom: 15px;
        }

        .ovn-radar-frame-wrapper {
          display: flex;
          justify-content: center;
          align-items: center;
          background: #111;
          border-radius: 4px;
          overflow: hidden;
          max-width: 600px;
          margin: 0 auto;
          box-shadow: inset 0 0 10px rgba(0,0,0,0.8);
        }

        .ovn-radar-img {
          width: 100%;
          height: auto;
          display: block;
          object-fit: contain;
        }

        /* Citation Styling */
        .ovn-citation {
          font-size: 11px;
          color: #666;
          text-align: right;
          margin-top: 10px;
        }

        .ovn-citation a {
          color: #5b72dc;
          text-decoration: none;
          font-weight: 600;
        }

        .ovn-citation a:hover {
          text-decoration: underline;
        }

        /* =========================================================
           ENVIRONMENT PANELS (SNOWPACK & WATER / AIR QUALITY)
           ========================================================= */
        .ovn-env-section {
          background: #f4f7f9;
          border-radius: 4px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          border-left: 5px solid #2e7d32;
          padding: 18px 20px 14px 20px;
          margin-bottom: 22px;
          color: #1f2933;
          line-height: 1.55;
        }
        .ovn-env-section--green  { border-left-color: #2e7d32; }
        .ovn-env-section--blue   { border-left-color: #3b5fc0; }
        .ovn-env-section--purple { border-left-color: #6d3ea8; }
        .ovn-env-section--slate  { border-left-color: #243b53; }

        .ovn-env-sec-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 20px;
          font-weight: 700;
          color: #111827;
          margin: 0 0 2px 0;
          line-height: 1.25;
        }
        .ovn-env-sec-sub {
          font-size: 13.5px;
          color: #4b5563;
          margin: 0 0 14px 0;
        }

        .ovn-env-live-banner {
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
        .ovn-env-live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #16a34a;
          flex-shrink: 0;
          box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.2);
        }

        .ovn-env-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
        }
        .ovn-env-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 10px;
          text-align: center;
        }
        .ovn-env-card-label {
          font-size: 10.5px;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin-bottom: 6px;
        }
        .ovn-env-card-value {
          font-size: 21px;
          font-weight: 700;
          color: #111827;
          margin-bottom: 4px;
          line-height: 1.2;
        }
        .ovn-env-card-value.val-up                 { color: #1d4ed8; }
        .ovn-env-card-value.val-down               { color: #b91c1c; }
        .ovn-env-card-value.val-flat               { color: #111827; }
        .ovn-env-card-value.val-aqi-good           { color: #15803d; }
        .ovn-env-card-value.val-aqi-moderate       { color: #b45309; }
        .ovn-env-card-value.val-aqi-usg            { color: #c2410c; }
        .ovn-env-card-value.val-aqi-unhealthy      { color: #b91c1c; }
        .ovn-env-card-value.val-aqi-very-unhealthy { color: #7e22ce; }
        .ovn-env-card-value.val-aqi-hazardous      { color: #7f1d1d; }

        .ovn-env-card-delta {
          font-size: 11.5px;
          font-weight: 600;
          margin-bottom: 3px;
        }
        .ovn-env-card-delta.delta-up                 { color: #1d4ed8; }
        .ovn-env-card-delta.delta-down               { color: #b91c1c; }
        .ovn-env-card-delta.delta-flat               { color: #4b5563; }
        .ovn-env-card-delta.delta-aqi-good           { color: #15803d; }
        .ovn-env-card-delta.delta-aqi-moderate       { color: #b45309; }
        .ovn-env-card-delta.delta-aqi-usg            { color: #c2410c; }
        .ovn-env-card-delta.delta-aqi-unhealthy      { color: #b91c1c; }
        .ovn-env-card-delta.delta-aqi-very-unhealthy { color: #7e22ce; }
        .ovn-env-card-delta.delta-aqi-hazardous      { color: #7f1d1d; }

        .ovn-env-card-note {
          font-size: 10.5px;
          color: #6b7280;
        }

        .ovn-env-charts-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 14px;
        }
        .ovn-env-chart-box {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 16px 12px 16px;
        }
        .ovn-env-chart-box.full-width {
          grid-column: 1 / -1;
        }
        .ovn-env-chart-title {
          font-size: 11.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: #475569;
          margin: 0 0 10px 0;
        }
        .ovn-env-chart-wrap {
          position: relative;
          height: 195px;
          width: 100%;
        }

        .ovn-env-body {
          display: grid;
          grid-template-columns: 1.65fr 1.1fr;
          gap: 20px;
          align-items: start;
        }
        .ovn-env-headline {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 18px;
          font-weight: 700;
          line-height: 1.3;
          margin: 0 0 10px 0;
          color: #111827;
        }
        .ovn-env-prose p {
          margin: 0 0 12px 0;
          font-size: 14px;
          color: #1f2937;
        }
        .ovn-env-prose p:last-child { margin-bottom: 0; }

        .ovn-env-sidebar {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
          padding: 14px 16px;
        }
        .ovn-env-sidebar-title {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: #475569;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 7px;
          margin: 0 0 8px 0;
        }
        .ovn-env-stat-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 6px 0;
          border-bottom: 1px dashed #e2e8f0;
          font-size: 13px;
          color: #374151;
        }
        .ovn-env-stat-row:last-child { border-bottom: none; }
        .ovn-env-stat-val {
          font-weight: 700;
          color: #111827;
          text-align: right;
        }

        /* Responsive Grids for Tablet & Mobile */
        @media (max-width: 960px) {
          .ovn-aqi-layout {
            grid-template-columns: 1fr;
          }
          .ovn-aqi-divider {
            width: 100%;
            height: 1px;
            margin: 2px 0;
          }
        }
        @media (max-width: 900px) {
          .ovn-telemetry-grid {
            grid-template-columns: repeat(3, 1fr);
          }
          .ovn-station-tabs {
            grid-template-columns: repeat(3, 1fr);
          }
          .ovn-env-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 720px) {
          .ovn-env-charts-grid,
          .ovn-env-body {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 540px) {
          .ovn-suite-nav,
          .ovn-env-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 480px) {
          .ovn-telemetry-grid,
          .ovn-aqi-current-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .ovn-aqi-forecast-grid {
            grid-template-columns: 1fr;
          }
          .ovn-station-tabs {
            grid-template-columns: repeat(2, 1fr);
            gap: 6px;
          }
          .ovn-station-tab {
            padding: 8px 6px;
            font-size: 12px;
          }
        }
      `;
      document.head.appendChild(style);
    }

    // Inject Widget HTML with 3 Top-Level Tabs
    container.innerHTML = `
      <nav class="ovn-suite-nav" aria-label="Weather & Environment Sections">
        <button type="button" class="ovn-suite-tab active" data-suite-tab="weather">Weather &amp; Radar</button>
        <button type="button" class="ovn-suite-tab" data-suite-tab="water">Snowpack &amp; Pineview</button>
        <button type="button" class="ovn-suite-tab" data-suite-tab="air_quality">Air Quality</button>
      </nav>

      <!-- TAB 1: WEATHER & RADAR -->
      <div class="ovn-suite-panel active" data-suite-panel="weather">
        <!-- CUSTOM EMBEDDED TELEMETRY PANEL (MULTI-STATION TABS) -->
        <div class="ovn-station-section">
          <div class="ovn-station-header">
            <div class="ovn-station-title-row">
              <div>
                <h3 style="margin: 0 0 4px 0; font-family: 'Merriweather', Georgia, serif; font-size: 19px; color: #111;">Current Weather Conditions</h3>
                <p id="ovn-station-subtitle" style="margin: 0; font-size: 13px; color: #555;">Eden, UT</p>
              </div>
            </div>

            <!-- Station Tabs (Alphabetical) -->
            <div class="ovn-station-tabs" id="ovn-station-tabs" role="tablist">
              <button type="button" class="ovn-station-tab active" data-station="eden" role="tab" aria-selected="true">Eden</button>
              <button type="button" class="ovn-station-tab" data-station="huntsville" role="tab" aria-selected="false">Huntsville</button>
              <button type="button" class="ovn-station-tab" data-station="liberty" role="tab" aria-selected="false">Liberty</button>
              <button type="button" class="ovn-station-tab" data-station="nordic_valley" role="tab" aria-selected="false">Nordic Valley</button>
              <button type="button" class="ovn-station-tab" data-station="north_fork" role="tab" aria-selected="false">North Fork</button>
              <button type="button" class="ovn-station-tab" data-station="ogden_canyon" role="tab" aria-selected="false">Ogden Canyon</button>
            </div>
          </div>

          <!-- Live Data Grid -->
          <div class="ovn-telemetry-grid" id="ovn-telemetry-grid">
            <div class="ovn-telemetry-loading">Connecting to KUTEDEN87 sensors...</div>
          </div>

          <!-- Station Source Citation -->
          <div class="ovn-citation" id="ovn-station-citation" style="border-top: none; padding-top: 0; margin-top: 14px;">
            Source: <a href="https://www.wunderground.com/dashboard/pws/KUTEDEN87" target="_blank" rel="noopener noreferrer">Weather Underground (Station KUTEDEN87)</a>
          </div>
        </div>

        <!-- WEBER COUNTY AIR QUALITY & FORECAST SECTION (Teal Border) -->
        <div class="ovn-aqi-section">
          <div class="ovn-aqi-header">
            <div>
              <h3 class="ovn-aqi-title">Weber County Air Quality &amp; Forecast</h3>
              <p class="ovn-aqi-subtitle" id="ovn-aqi-subtitle">Harrisville Compliance Monitor (Utah DEQ) &amp; Ogden Valley Outlook</p>
            </div>
            <button type="button" id="ovn-aqi-charts-btn" class="ovn-aqi-env-link">72-Hr Charts &rarr;</button>
          </div>

          <div class="ovn-aqi-layout">
            <div class="ovn-aqi-col">
              <div class="ovn-aqi-subhead">Current Readings</div>
              <div class="ovn-aqi-current-grid" id="ovn-aqi-current-grid">
                <div class="ovn-telemetry-loading">Loading Utah DEQ Harrisville readings...</div>
              </div>
            </div>

            <div class="ovn-aqi-divider" aria-hidden="true"></div>

            <div class="ovn-aqi-col">
              <div class="ovn-aqi-subhead">Multi-Day AQI Forecast</div>
              <div class="ovn-aqi-forecast-grid" id="ovn-aqi-forecast-grid">
                <div class="ovn-telemetry-loading">Loading AQI forecast...</div>
              </div>
            </div>
          </div>

          <div class="ovn-aqi-advisory" id="ovn-aqi-advisory" hidden></div>

          <div class="ovn-citation" id="ovn-aqi-citation">
            Source: <a href="https://air.utah.gov/currentconditions.php?id=hv" target="_blank" rel="noopener noreferrer">Utah Division of Air Quality (Harrisville)</a> &middot; <a href="https://www.airnow.gov/?zip=84310" target="_blank" rel="noopener noreferrer">EPA AirNow (ZIP 84310)</a>
          </div>
        </div>

        <!-- THE LIVE NARRATIVE FORECAST SECTION -->
        <div class="ovn-discussion-box">
          <h3>Local Weather Update</h3>
          <div id="ovn-discussion-text"><em>Fetching latest forecast narrative from the National Weather Service...</em></div>
          <div class="ovn-citation">
            Source: <a href="https://www.weather.gov/slc/" target="_blank" rel="noopener noreferrer">National Weather Service (NOAA)</a>
          </div>
        </div>

        <!-- 7-DAY FORECAST SECTION (Purple Border) -->
        <div class="ovn-forecast-section">
          <h2 class="ovn-forecast-title">7-Day Forecast for Ogden Valley</h2>
          <p class="ovn-forecast-hint">Click any day for the detailed 24-hour forecast</p>

          <!-- Single-line container wrapper -->
          <div class="ovn-forecast-scroll-wrapper">
            <div class="ovn-forecast-grid" id="ovn-forecast-grid">
              <div class="ovn-loading">Loading NOAA forecast data...</div>
            </div>
          </div>

          <!-- Forecast Source Citation -->
          <div class="ovn-citation">
            Source: <a href="https://www.weather.gov/slc/" target="_blank" rel="noopener noreferrer">National Weather Service (NOAA)</a>
          </div>
        </div>

        <!-- LIVE RADAR SECTION (Pink Border) -->
        <div class="ovn-radar-section">
          <h2 class="ovn-forecast-title" style="border-bottom: none; margin-bottom: 0;">Live Northern Utah Radar</h2>
          <p class="ovn-radar-subtitle">Direct feed from the Salt Lake City NWS Doppler Radar (KMTX)</p>
          <div class="ovn-radar-frame-wrapper">
            <img src="https://radar.weather.gov/ridge/standard/KMTX_loop.gif" alt="Live Utah Weather Radar Loop" class="ovn-radar-img" />
          </div>
          <div class="ovn-citation" style="margin-top: 12px;">
            Radar Feed: <a href="https://radar.weather.gov/station/kmtx/standard" target="_blank" rel="noopener noreferrer">NOAA / NWS Radar Center</a>
          </div>
        </div>
      </div>

      <!-- TAB 2: SNOWPACK & PINEVIEW -->
      <div class="ovn-suite-panel" data-suite-panel="water" id="ovn-panel-water">
        <div class="ovn-env-section ovn-env-section--green">
          <div class="ovn-telemetry-loading">Loading Ogden Valley snowpack, Pineview Reservoir &amp; river flow data...</div>
        </div>
      </div>

      <!-- TAB 3: AIR QUALITY -->
      <div class="ovn-suite-panel" data-suite-panel="air_quality" id="ovn-panel-air-quality">
        <div class="ovn-env-section ovn-env-section--green">
          <div class="ovn-telemetry-loading">Loading Weber County 72-hour air quality data...</div>
        </div>
      </div>

      <!-- 24-HOUR DETAILED FORECAST MODAL -->
      <div id="ovn-forecast-modal" class="ovn-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ovn-modal-title" hidden>
        <div class="ovn-modal-card">
          <div class="ovn-modal-header">
            <div>
              <h3 id="ovn-modal-title" class="ovn-modal-title"></h3>
              <div id="ovn-modal-subtitle" class="ovn-modal-subtitle">24-Hour Detailed Forecast — Ogden Valley, UT</div>
            </div>
            <button type="button" id="ovn-modal-close" class="ovn-modal-close" aria-label="Close forecast details">&times;</button>
          </div>
          <div id="ovn-modal-body" class="ovn-modal-body"></div>
          <div class="ovn-modal-footer">
            Source: <a href="https://www.weather.gov/slc/" target="_blank" rel="noopener noreferrer">National Weather Service (NOAA)</a>
          </div>
        </div>
      </div>
    `;

    // ---------------------------------------------------------
    // SHARED DATA URLS & FETCH HELPERS
    // ---------------------------------------------------------
    const RAW_PREFIX         = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/";
    const PAGES_PREFIX       = "https://ogdenvalleynews.github.io/ovn-content/";
    const OVN_SKI_DATA_URL   = RAW_PREFIX + "ovn-ski-data.json";
    const OVN_AIR_DATA_URL   = RAW_PREFIX + "ovn-air-quality.json";
    const OVN_WATER_DATA_URL = RAW_PREFIX + "ovn-water.json";
    const LIVE_BUCKET_MS     = 2 * 60 * 1000;
    const ENV_BUCKET_MS      = 5 * 60 * 1000;

    async function fetchJsonWithRetry(url, timeoutMs = 15000, bucketMs = ENV_BUCKET_MS, retries = 3, delayMs = 450) {
      const bucket = Math.floor(Date.now() / bucketMs);
      const fallbackUrl = url.startsWith(RAW_PREFIX)
        ? PAGES_PREFIX + url.slice(RAW_PREFIX.length)
        : null;

      for (let attempt = 0; attempt <= retries; attempt++) {
        const useFallback = Boolean(fallbackUrl && attempt % 2 === 1);
        const target = `${useFallback ? fallbackUrl : url}?v=${bucket}`;
        const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
        try {
          const res = await fetch(target, controller ? { signal: controller.signal } : {});
          if (timer) clearTimeout(timer);
          if (res.ok) return await res.json();
          const retryable = res.status === 503 || res.status === 429 || res.status >= 500;
          if (retryable && attempt < retries) {
            const jitter = Math.floor(Math.random() * 150);
            await new Promise(r => setTimeout(r, delayMs * (attempt + 1) + jitter));
            continue;
          }
          throw new Error(`HTTP ${res.status}`);
        } catch (err) {
          if (timer) clearTimeout(timer);
          if (attempt === retries) throw err;
          const jitter = Math.floor(Math.random() * 150);
          await new Promise(r => setTimeout(r, delayMs * (attempt + 1) + jitter));
        }
      }
    }

    // Shared promises so ovn-air-quality.json is only fetched once
    const airDataPromise   = fetchJsonWithRetry(OVN_AIR_DATA_URL, 15000, ENV_BUCKET_MS);
    const waterDataPromise = fetchJsonWithRetry(OVN_WATER_DATA_URL, 15000, ENV_BUCKET_MS);

    // ---------------------------------------------------------
    // ENVIRONMENT TAB RENDERING & LAZY CHART.JS LOADER
    // ---------------------------------------------------------
    const ENV_META = {
      water: {
        title: "Snowpack & Pineview Reservoir",
        label: "Snowpack & Pineview",
        subtitle: "SNOTEL, Pineview Reservoir & Watershed Accounting",
        chartHeading: "Historical Trends",
        sources: [
          { label: "NRCS SNOTEL (#332 & #634)", url: "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332" },
          { label: "Utah Div. of Water Resources", url: "https://water.utah.gov/reservoirlevels/" },
          { label: "Utah Div. of Water Rights", url: "https://waterrights.utah.gov/" }
        ]
      },
      air_quality: {
        title: "Weber County Air Quality",
        label: "Air Quality",
        subtitle: "Weber County US AQI, PM2.5, Ozone & NOx (Utah DEQ)",
        chartHeading: "72-Hour Pollutant Trends",
        sources: [
          { label: "Utah Division of Air Quality (Harrisville Station)", url: "https://air.utah.gov/currentconditions.php?id=hv" },
          { label: "EPA AirNow (ZIP 84310)", url: "https://www.airnow.gov/?zip=84310" }
        ]
      }
    };

    const arrows = { up: "▲", down: "▼" };
    const envTabsData = {};
    const renderedCharts = {};
    let activeSuiteTab = "weather";
    let chartLibPromise = null;

    function loadChartJs() {
      if (typeof window.Chart !== "undefined") return Promise.resolve();
      if (chartLibPromise) return chartLibPromise;
      chartLibPromise = new Promise(resolve => {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js";
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.head.appendChild(s);
      });
      return chartLibPromise;
    }

    function getCharts(sec) {
      return [sec.chart, sec.chart2, sec.chart3, sec.chart4].filter(
        c => c && c.series && c.series.length
      );
    }

    function inferChartSource(chartObj, tabKey) {
      if (chartObj && chartObj.source && chartObj.source.label) return [chartObj.source];
      const t = ((chartObj && chartObj.title) || "").toLowerCase();
      if (t.includes("ben lomond")) return [{ label: "NRCS SNOTEL (Ben Lomond Peak #332)", url: "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332" }];
      if (t.includes("monte cristo")) return [{ label: "NRCS SNOTEL (Monte Cristo #634)", url: "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=634" }];
      if (t.includes("pineview")) return [{ label: "USBR / NRCS (Pineview Reservoir 10139000)", url: "https://water.utah.gov/reservoirlevels/" }];
      if (t.includes("ogden river") || t.includes("10137500")) return [{ label: "USGS Water Data (South Fork Ogden River #10137500)", url: "https://waterdata.usgs.gov/monitoring-location/USGS-10137500/" }];
      if (t.includes("aqi") || t.includes("pm2.5") || t.includes("ozone") || t.includes("nox") || t.includes("nitrogen")) {
        return [{ label: "Utah DEQ — Harrisville Station (hv)", url: "https://air.utah.gov/currentconditions.php?id=hv" }];
      }
      return (ENV_META[tabKey] && ENV_META[tabKey].sources) || [];
    }

    function renderSourceFooter(sources) {
      if (!sources || !sources.length) return "";
      const links = sources.map(s =>
        s.url
          ? `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label}</a>`
          : `<span>${s.label}</span>`
      ).join(" &middot; ");
      return `<div class="ovn-citation">Source: ${links}</div>`;
    }

    function formatChartValue(val, fmt) {
      const num = Number(val);
      if (fmt === "in") return `${num.toFixed(1)}"`;
      if (fmt === "af") return `${Math.round(num).toLocaleString()} AF`;
      if (fmt === "cfs") return `${Math.round(num).toLocaleString()} cfs`;
      if (fmt === "aqi") return `AQI ${Math.round(num)}`;
      if (fmt === "ugm3") return `${num.toFixed(1)} µg/m³`;
      if (fmt === "ppb") return `${Math.round(num)} ppb`;
      if (fmt === "ppm") return `${num.toFixed(3)} ppm`;
      return Math.round(num).toLocaleString();
    }

    function fmtDateLabel(isoDate) {
      const s = String(isoDate);
      if (/^\d{4}$/.test(s)) return s;
      if (s.includes("T")) {
        const [datePart, timePart] = s.split("T");
        const [y, m, d] = datePart.split("-").map(Number);
        const [hh] = timePart.split(":").map(Number);
        const dt = new Date(y, m - 1, d, hh, 0);
        return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) +
          " · " + dt.toLocaleTimeString("en-US", { hour: "numeric" });
      }
      const parts = s.split("-");
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2] || 1));
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    function buildDayGroups(series) {
      const groups = [];
      series.forEach((pt, idx) => {
        const datePart = String(pt.date).split("T")[0];
        if (!groups.length || groups[groups.length - 1].datePart !== datePart) {
          const [y, m, d] = datePart.split("-").map(Number);
          const dt = new Date(y, m - 1, d);
          const dayAbbr = dt.toLocaleDateString("en-US", { weekday: "short" });
          groups.push({ datePart, dayAbbr, startIdx: idx, endIdx: idx });
        } else {
          groups[groups.length - 1].endIdx = idx;
        }
      });
      groups.forEach(g => {
        g.midIdx = Math.floor((g.startIdx + g.endIdx) / 2);
      });
      return groups;
    }

    function drawEnvChart(canvasId, chartObj) {
      if (renderedCharts[canvasId] || !chartObj || !chartObj.series || !chartObj.series.length) return;
      const ctx = document.getElementById(canvasId);
      if (!ctx || typeof window.Chart === "undefined") return;

      const isHourly = chartObj.series.some(pt => String(pt.date).includes("T"));
      const dayGroups = isHourly ? buildDayGroups(chartObj.series) : [];
      const labelGroups = dayGroups.filter(
        g => dayGroups.length <= 3 || (g.endIdx - g.startIdx + 1) >= 4
      );

      const dayBandsPlugin = {
        id: "ovnDayBands",
        beforeDatasetsDraw(chart) {
          const { ctx: c, chartArea, scales } = chart;
          const xScale = scales.x;
          if (!chartArea || !xScale || !dayGroups.length) return;

          const bandColors = [
            "rgba(59, 95, 192, 0.10)",
            "rgba(46, 125, 50, 0.09)"
          ];

          c.save();
          dayGroups.forEach((g, idx) => {
            const xLeft = idx === 0
              ? chartArea.left
              : (xScale.getPixelForValue(g.startIdx - 1) + xScale.getPixelForValue(g.startIdx)) / 2;
            const xRight = idx === dayGroups.length - 1
              ? chartArea.right
              : (xScale.getPixelForValue(g.endIdx) + xScale.getPixelForValue(g.endIdx + 1)) / 2;

            c.fillStyle = bandColors[idx % bandColors.length];
            c.fillRect(xLeft, chartArea.top, xRight - xLeft, chartArea.bottom - chartArea.top);

            if (idx > 0) {
              c.strokeStyle = "rgba(100, 116, 139, 0.28)";
              c.lineWidth = 1;
              c.beginPath();
              c.moveTo(xLeft, chartArea.top);
              c.lineTo(xLeft, chartArea.bottom);
              c.stroke();
            }
          });
          c.restore();
        }
      };

      const xScaleConfig = isHourly
        ? {
            grid: { display: false },
            afterBuildTicks: axis => {
              axis.ticks = labelGroups.map(g => ({ value: g.midIdx, dayAbbr: g.dayAbbr }));
            },
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              font: { size: 11, weight: "600" },
              color: "#334155",
              callback: (_, idx, ticks) => (ticks[idx] && ticks[idx].dayAbbr) ? ticks[idx].dayAbbr : ""
            }
          }
        : {
            grid: { display: false },
            ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6, font: { size: 11 } }
          };

      renderedCharts[canvasId] = new window.Chart(ctx, {
        type: "line",
        data: {
          labels: chartObj.series.map(pt => fmtDateLabel(pt.date)),
          datasets: [{
            data: chartObj.series.map(pt => pt.value),
            borderColor: chartObj.color || "#3b5fc0",
            backgroundColor: (chartObj.color || "#3b5fc0") + "18",
            borderWidth: isHourly ? 2.2 : 2,
            pointRadius: chartObj.series.length > 40 ? 0 : 2.5,
            pointHoverRadius: 4,
            fill: !isHourly,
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
                label: item => formatChartValue(item.parsed.y, chartObj.format)
              }
            }
          },
          scales: {
            x: xScaleConfig,
            y: {
              ticks: {
                font: { size: 11 },
                callback: v => formatChartValue(v, chartObj.format)
              }
            }
          }
        },
        plugins: isHourly ? [dayBandsPlugin] : []
      });
    }

    function drawChartsForEnvTab(tabKey) {
      const sec = envTabsData[tabKey];
      if (!sec) return;
      const charts = getCharts(sec);
      if (!charts.length) return;
      loadChartJs().then(() => {
        charts.forEach((ch, idx) => {
          drawEnvChart(`ovn-env-chart-${tabKey}-${idx + 1}`, ch);
        });
      });
    }

    function renderEnvPanel(tabKey, panelEl, sec, updatedStr) {
      const meta = ENV_META[tabKey];
      if (!panelEl || !meta) return;

      if (!sec) {
        panelEl.innerHTML = `
          <div class="ovn-env-section ovn-env-section--green">
            <h2 class="ovn-env-sec-title">${meta.title}</h2>
            <p class="ovn-env-sec-sub">${meta.subtitle}</p>
            <p style="margin:0;color:#64748b;font-size:14px;">Data is temporarily unavailable. Please check back shortly.</p>
          </div>
        `;
        return;
      }

      envTabsData[tabKey] = sec;
      const tabSources = (sec.sources && sec.sources.length) ? sec.sources : meta.sources;
      const subText = updatedStr ? `${meta.subtitle} — Updated ${updatedStr}` : meta.subtitle;

      const bannerText = sec.banner || (
        tabKey === "air_quality"
          ? `Current Readings — Live hourly observations at Utah DEQ's Harrisville Station${updatedStr ? ` (Observed ${updatedStr})` : ""}`
          : ""
      );
      const bannerHtml = bannerText
        ? `<div class="ovn-env-live-banner"><span class="ovn-env-live-dot"></span><span>${bannerText}</span></div>`
        : "";

      const cardsHtml = (sec.cards || []).map(c => {
        const trend = c.trend || "flat";
        const arrowPrefix = arrows[trend] ? `${arrows[trend]} ` : "";
        return `
          <div class="ovn-env-card">
            <div class="ovn-env-card-label">${c.label}</div>
            <div class="ovn-env-card-value val-${trend}">${c.value}</div>
            <div class="ovn-env-card-delta delta-${trend}">${arrowPrefix}${c.delta}</div>
            <div class="ovn-env-card-note">${c.note}</div>
          </div>
        `;
      }).join("");

      const charts = getCharts(sec);
      const chartsSectionHtml = charts.length ? `
        <div class="ovn-env-section ovn-env-section--blue">
          <h3 class="ovn-env-sec-title">${meta.chartHeading}</h3>
          <p class="ovn-env-sec-sub">${meta.subtitle}</p>
          <div class="ovn-env-charts-grid">
            ${charts.map((ch, i) => {
              const isFullWidth = charts.length % 2 === 1 && i === charts.length - 1;
              return `
                <div class="ovn-env-chart-box ${isFullWidth ? "full-width" : ""}">
                  <h4 class="ovn-env-chart-title">${ch.title}</h4>
                  <div class="ovn-env-chart-wrap"><canvas id="ovn-env-chart-${tabKey}-${i + 1}"></canvas></div>
                  ${renderSourceFooter(inferChartSource(ch, tabKey))}
                </div>`;
            }).join("")}
          </div>
        </div>
      ` : "";

      const proseHtml = (sec.paragraphs || []).map(p => `<p>${p}</p>`).join("");
      const highlightsHtml = (sec.highlights || []).map(h => `
        <div class="ovn-env-stat-row">
          <span>${h.label}</span>
          <span class="ovn-env-stat-val">${h.value}</span>
        </div>
      `).join("");

      const takeawayText = (sec.takeaway || "").trim();
      const takeawayHtml = takeawayText ? `
        <div class="ovn-env-section ovn-env-section--slate">
          <h3 class="ovn-env-sec-title">What It Means Locally</h3>
          <p class="ovn-env-sec-sub">${meta.label} &bull; Ogden Valley News Takeaway</p>
          <div class="ovn-env-prose">
            ${takeawayText.split(/\n\s*\n/).map(p => `<p>${p.trim()}</p>`).join("")}
          </div>
          <div class="ovn-citation">Compiled by <a href="https://www.ogdenvalleynews.com" target="_blank" rel="noopener noreferrer">The Ogden Valley News</a></div>
        </div>
      ` : "";

      panelEl.innerHTML = `
        <div class="ovn-env-section ovn-env-section--green">
          <h2 class="ovn-env-sec-title">${meta.title}</h2>
          <p class="ovn-env-sec-sub">${subText}</p>
          ${bannerHtml}
          <div class="ovn-env-grid">${cardsHtml}</div>
          ${renderSourceFooter(tabSources)}
        </div>

        ${chartsSectionHtml}

        <div class="ovn-env-section ovn-env-section--purple">
          <h3 class="ovn-env-sec-title">Environmental Update</h3>
          <p class="ovn-env-sec-sub">${meta.label} &bull; Ogden Valley, UT</p>
          <div class="ovn-env-body">
            <div class="ovn-env-prose">
              <h4 class="ovn-env-headline">${sec.headline || ""}</h4>
              ${proseHtml}
            </div>
            <aside class="ovn-env-sidebar">
              <div class="ovn-env-sidebar-title">Category Breakdown</div>
              ${highlightsHtml}
            </aside>
          </div>
          ${renderSourceFooter(tabSources)}
        </div>

        ${takeawayHtml}
      `;

      if (activeSuiteTab === tabKey) {
        drawChartsForEnvTab(tabKey);
      }
    }

    function activateSuiteTab(tabKey, scrollToTop) {
      activeSuiteTab = tabKey;
      container.querySelectorAll(".ovn-suite-tab").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.suiteTab === tabKey);
      });
      container.querySelectorAll(".ovn-suite-panel").forEach(panel => {
        panel.classList.toggle("active", panel.dataset.suitePanel === tabKey);
      });

      if (tabKey === "water" || tabKey === "air_quality") {
        drawChartsForEnvTab(tabKey);
      }

      if (scrollToTop) {
        container.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    container.querySelectorAll(".ovn-suite-tab").forEach(btn => {
      btn.addEventListener("click", () => activateSuiteTab(btn.dataset.suiteTab, false));
    });

    const aqiJumpBtn = document.getElementById("ovn-aqi-charts-btn");
    if (aqiJumpBtn) {
      aqiJumpBtn.addEventListener("click", () => activateSuiteTab("air_quality", true));
    }

    // Honor URL ?tab= or #hash deep links (#snowpack, #water, #air-quality)
    const rawTarget = (
      new URLSearchParams(window.location.search).get("tab") ||
      window.location.hash.replace(/^#/, "")
    ).toLowerCase().replace(/-/g, "_");
    if (rawTarget === "water" || rawTarget === "snowpack" || rawTarget === "pineview") {
      activateSuiteTab("water", false);
    } else if (rawTarget === "air_quality" || rawTarget === "air" || rawTarget === "aqi") {
      activateSuiteTab("air_quality", false);
    }

    // Populate Tab 2 (Snowpack & Pineview)
    waterDataPromise
      .then(waterJson => {
        renderEnvPanel(
          "water",
          document.getElementById("ovn-panel-water"),
          waterJson && waterJson.tab,
          waterJson && waterJson.updated
        );
      })
      .catch(() => {
        renderEnvPanel("water", document.getElementById("ovn-panel-water"), null, "");
      });

    // ---------------------------------------------------------
    // PART 0: MULTI-STATION TELEMETRY (OVN GITHUB JSON / PWS)
    // ---------------------------------------------------------
    const STATIONS = {
      eden: {
        name: "Eden",
        subtitle: "Eden, Ogden Valley, UT",
        stationId: "KUTEDEN87",
        sourceName: "Weather Underground (Station KUTEDEN87)",
        sourceUrl: "https://www.wunderground.com/dashboard/pws/KUTEDEN87"
      },
      huntsville: {
        name: "Huntsville",
        subtitle: "Huntsville, Ogden Valley, UT",
        stationId: "KUTHUNTS42",
        sourceName: "Weather Underground (Station KUTHUNTS42)",
        sourceUrl: "https://www.wunderground.com/dashboard/pws/KUTHUNTS42"
      },
      liberty: {
        name: "Liberty",
        subtitle: "Liberty, Ogden Valley, UT",
        stationId: "KUTLIBER12",
        sourceName: "Weather Underground (Station KUTLIBER12)",
        sourceUrl: "https://www.wunderground.com/dashboard/pws/KUTLIBER12"
      },
      nordic_valley: {
        name: "Nordic Valley",
        subtitle: "Nordic Valley, Ogden Valley, UT",
        stationId: "KUTEDEN88",
        sourceName: "Weather Underground (Station KUTEDEN88)",
        sourceUrl: "https://www.wunderground.com/dashboard/pws/KUTEDEN88"
      },
      north_fork: {
        name: "North Fork",
        subtitle: "North Fork, Ogden Valley, UT",
        stationId: "KUTEDEN21",
        sourceName: "Weather Underground (Station KUTEDEN21)",
        sourceUrl: "https://www.wunderground.com/dashboard/pws/KUTEDEN21"
      },
      ogden_canyon: {
        name: "Ogden Canyon",
        subtitle: "Ogden Canyon, UT",
        stationId: "KUTOGDEN335",
        sourceName: "Weather Underground (Station KUTOGDEN335)",
        sourceUrl: "https://www.wunderground.com/dashboard/pws/KUTOGDEN335"
      }
    };

    const stationCache = {};
    let ovnPwsPromise = null;
    let activeStationKey = "eden";

    function getWindDirection(degree) {
      if (degree === undefined || degree === null || isNaN(degree)) return "N/A";
      const sectors = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
      const index = Math.round(Number(degree) / 22.5) % 16;
      return sectors[index];
    }

    function renderTelemetryCards(metrics) {
      const teleGrid = document.getElementById("ovn-telemetry-grid");
      teleGrid.innerHTML = `
        <div class="ovn-tele-card">
          <div class="ovn-tele-label">Temperature</div>
          <div class="ovn-tele-value" style="color: #b22222;">${metrics.temp}</div>
        </div>
        <div class="ovn-tele-card">
          <div class="ovn-tele-label">Humidity</div>
          <div class="ovn-tele-value" style="color: #0056b3;">${metrics.humidity}</div>
        </div>
        <div class="ovn-tele-card">
          <div class="ovn-tele-label">Wind Speed</div>
          <div class="ovn-tele-value">${metrics.wind}</div>
        </div>
        <div class="ovn-tele-card">
          <div class="ovn-tele-label">Wind Dir</div>
          <div class="ovn-tele-value">${metrics.windDir}</div>
        </div>
        <div class="ovn-tele-card">
          <div class="ovn-tele-label">Pressure</div>
          <div class="ovn-tele-value">${metrics.pressure}</div>
        </div>
        <div class="ovn-tele-card">
          <div class="ovn-tele-label">Today's Rain</div>
          <div class="ovn-tele-value" style="color: #0066cc;">${metrics.rain}</div>
        </div>
      `;
    }

    function parseOvnPwsData(obs) {
      if (!obs) return null;
      return {
        temp: obs.temp_f != null ? Math.round(obs.temp_f) + "°F" : "N/A",
        humidity: obs.humidity != null ? Math.round(obs.humidity) + "%" : "N/A",
        wind: obs.wind_mph != null ? Math.round(obs.wind_mph) + " mph" : "N/A",
        windDir: getWindDirection(obs.winddir),
        pressure: obs.pressure_in != null ? Number(obs.pressure_in).toFixed(2) + " inHg" : "N/A",
        rain: obs.precip_total_in != null ? Number(obs.precip_total_in).toFixed(2) + " in" : "0 in"
      };
    }

    function getOvnPwsFeed() {
      if (!ovnPwsPromise) {
        ovnPwsPromise = fetchJsonWithRetry(OVN_SKI_DATA_URL, 15000, LIVE_BUCKET_MS)
          .then(json => (json && json.pws) || {})
          .catch(err => {
            ovnPwsPromise = null;
            throw err;
          });
      }
      return ovnPwsPromise;
    }

    function loadStation(stationKey) {
      const cfg = STATIONS[stationKey];
      if (!cfg) return;
      activeStationKey = stationKey;

      document.getElementById("ovn-station-subtitle").textContent = cfg.subtitle;
      document.getElementById("ovn-station-citation").innerHTML =
        `Source: <a href="${cfg.sourceUrl}" target="_blank" rel="noopener noreferrer">${cfg.sourceName}</a>`;

      const teleGrid = document.getElementById("ovn-telemetry-grid");

      if (stationCache[stationKey]) {
        renderTelemetryCards(stationCache[stationKey]);
        return;
      }

      teleGrid.innerHTML = `<div class="ovn-telemetry-loading">Connecting to ${cfg.stationId} sensors...</div>`;

      getOvnPwsFeed()
        .then(pwsMap => {
          const metrics = parseOvnPwsData(pwsMap[cfg.stationId]);
          if (!metrics) throw new Error("Station not in feed yet");
          stationCache[stationKey] = metrics;
          if (activeStationKey === stationKey) renderTelemetryCards(metrics);
        })
        .catch(() => {
          if (activeStationKey === stationKey) {
            teleGrid.innerHTML = `<div class="ovn-telemetry-loading">Unable to load ${cfg.stationId} telemetry right now.</div>`;
          }
        });
    }

    document.querySelectorAll("#ovn-station-tabs .ovn-station-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#ovn-station-tabs .ovn-station-tab").forEach(b => {
          b.classList.remove("active");
          b.setAttribute("aria-selected", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        loadStation(btn.dataset.station);
      });
    });

    // Load default station (Eden)
    loadStation("eden");

    // ---------------------------------------------------------
    // PART 0B: WEBER COUNTY CURRENT AQI, FORECAST & AIR QUALITY TAB
    // ---------------------------------------------------------
    function classifyAqi(aqi) {
      if (aqi == null || isNaN(aqi)) return { label: "Unavailable", cls: "aqi-c-flat" };
      if (aqi <= 50)  return { label: "Good", cls: "aqi-c-good" };
      if (aqi <= 100) return { label: "Moderate", cls: "aqi-c-moderate" };
      if (aqi <= 150) return { label: "Sensitive Groups", cls: "aqi-c-usg" };
      if (aqi <= 200) return { label: "Unhealthy", cls: "aqi-c-unhealthy" };
      if (aqi <= 300) return { label: "Very Unhealthy", cls: "aqi-c-very-unhealthy" };
      return { label: "Hazardous", cls: "aqi-c-hazardous" };
    }

    function mapTrendClass(trend) {
      if (!trend) return "aqi-c-flat";
      if (trend.startsWith("aqi-")) return "aqi-c-" + trend.slice(4);
      return "aqi-c-flat";
    }

    function renderAqiForecastDays(days, advisoryText, isActionDay, sourceHtml) {
      const fGrid = document.getElementById("ovn-aqi-forecast-grid");
      fGrid.innerHTML = days.slice(0, 3).map(d => {
        const meta = classifyAqi(d.aqi);
        const valText = d.aqi != null ? `AQI ${Math.round(d.aqi)}` : meta.label;
        return `
          <div class="ovn-aqi-card">
            <div class="ovn-aqi-card-label">${d.dayLabel}</div>
            <div class="ovn-aqi-card-val ${meta.cls}">${valText}</div>
            <div class="ovn-aqi-card-badge ${meta.cls}">${d.category || meta.label}</div>
            <div class="ovn-aqi-card-note">${d.note || ""}</div>
          </div>
        `;
      }).join("");

      const advEl = document.getElementById("ovn-aqi-advisory");
      advEl.classList.toggle("ovn-aqi-advisory--action", Boolean(isActionDay));
      const label = isActionDay ? "Utah DEQ Action Advisory:" : "Air Quality Outlook:";
      const bodyText = advisoryText || "No active Utah DEQ wood-burning restrictions or air quality advisories for Weber County.";
      advEl.innerHTML = `<strong>${label}</strong> ${bodyText}`;
      advEl.hidden = false;

      if (sourceHtml) {
        document.getElementById("ovn-aqi-citation").innerHTML = sourceHtml;
      }
    }

    function loadOpenMeteoAqiForecast() {
      const url =
        "https://air-quality-api.open-meteo.com/v1/air-quality" +
        "?latitude=41.31&longitude=-111.86" +
        "&hourly=us_aqi,us_aqi_pm2_5,us_aqi_ozone" +
        "&timezone=America%2FDenver&forecast_days=3";

      fetch(url)
        .then(res => {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(data => {
          const h = data && data.hourly;
          if (!h || !h.time || !h.us_aqi) throw new Error("Missing hourly AQI");

          const byDay = {};
          h.time.forEach((iso, idx) => {
            const dateKey = iso.slice(0, 10);
            const aqi = h.us_aqi[idx];
            if (aqi == null) return;
            if (!byDay[dateKey]) {
              byDay[dateKey] = { dateKey, maxAqi: -1, maxPm: -1, maxO3: -1 };
            }
            if (aqi > byDay[dateKey].maxAqi) byDay[dateKey].maxAqi = aqi;
            if (h.us_aqi_pm2_5 && h.us_aqi_pm2_5[idx] > byDay[dateKey].maxPm) {
              byDay[dateKey].maxPm = h.us_aqi_pm2_5[idx];
            }
            if (h.us_aqi_ozone && h.us_aqi_ozone[idx] > byDay[dateKey].maxO3) {
              byDay[dateKey].maxO3 = h.us_aqi_ozone[idx];
            }
          });

          const dayList = Object.values(byDay).slice(0, 3).map((d, idx) => {
            const [y, m, dayNum] = d.dateKey.split("-").map(Number);
            const dt = new Date(y, m - 1, dayNum);
            const dayLabel = idx === 0
              ? "Today"
              : (idx === 1 ? "Tomorrow" : dt.toLocaleDateString("en-US", { weekday: "short", month: "numeric", day: "numeric" }));
            const driver = d.maxPm >= d.maxO3 ? "Primary: PM2.5" : "Primary: Ozone";
            return {
              dayLabel,
              aqi: d.maxAqi,
              note: `Peak • ${driver}`
            };
          });

          if (!dayList.length) throw new Error("Empty day list");
          renderAqiForecastDays(
            dayList,
            "",
            false,
            `Source: <a href="https://air.utah.gov/currentconditions.php?id=hv" target="_blank" rel="noopener noreferrer">Utah DEQ (Harrisville)</a> &middot; <a href="https://www.airnow.gov/?zip=84310" target="_blank" rel="noopener noreferrer">EPA AirNow (ZIP 84310)</a> &middot; <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noopener noreferrer">Open-Meteo AQI Model</a>`
          );
        })
        .catch(() => {
          document.getElementById("ovn-aqi-forecast-grid").innerHTML =
            `<div class="ovn-telemetry-loading">AQI forecast temporarily unavailable.</div>`;
        });
    }

    airDataPromise
      .then(airJson => {
        const tab = airJson && airJson.tab;
        renderEnvPanel(
          "air_quality",
          document.getElementById("ovn-panel-air-quality"),
          tab,
          airJson && airJson.updated
        );

        const cards = (tab && tab.cards) || [];
        const currentGrid = document.getElementById("ovn-aqi-current-grid");
        if (!cards.length) throw new Error("No AQI cards");

        if (airJson.updated) {
          document.getElementById("ovn-aqi-subtitle").textContent =
            `Harrisville Compliance Monitor (Utah DEQ) • Observed ${airJson.updated}`;
        }

        currentGrid.innerHTML = cards.map(c => {
          const cls = mapTrendClass(c.trend);
          return `
            <div class="ovn-aqi-card">
              <div class="ovn-aqi-card-label">${c.label}</div>
              <div class="ovn-aqi-card-val ${cls}">${c.value}</div>
              <div class="ovn-aqi-card-badge ${cls}">${c.delta}</div>
              <div class="ovn-aqi-card-note">${c.note}</div>
            </div>
          `;
        }).join("");

        const fc = airJson && airJson.forecast;
        if (fc && Array.isArray(fc.days) && fc.days.length) {
          const dayList = fc.days.slice(0, 3).map((d, idx) => {
            const [y, m, dayNum] = String(d.date).split("-").map(Number);
            const dt = new Date(y, m - 1, dayNum);
            const dayLabel = idx === 0
              ? "Today"
              : (idx === 1 ? "Tomorrow" : dt.toLocaleDateString("en-US", { weekday: "short", month: "numeric", day: "numeric" }));
            return {
              dayLabel,
              aqi: d.aqi,
              category: d.category,
              note: d.primary ? `Primary: ${d.primary}` : ""
            };
          });

          let outlookText = fc.discussion || "";
          if (fc.action_day && !outlookText) {
            outlookText = "Utah DEQ Action Day / Wood-Burning Restriction is in effect for Weber County.";
          }

          renderAqiForecastDays(
            dayList,
            outlookText,
            Boolean(fc.action_day),
            `Source: <a href="https://air.utah.gov/currentconditions.php?id=hv" target="_blank" rel="noopener noreferrer">Utah DEQ (Harrisville)</a> &middot; <a href="https://www.airnow.gov/?zip=84310" target="_blank" rel="noopener noreferrer">EPA AirNow Forecast (ZIP 84310)</a>`
          );
        } else {
          loadOpenMeteoAqiForecast();
        }
      })
      .catch(() => {
        renderEnvPanel("air_quality", document.getElementById("ovn-panel-air-quality"), null, "");
        document.getElementById("ovn-aqi-current-grid").innerHTML =
          `<div class="ovn-telemetry-loading">Current Harrisville AQI readings temporarily unavailable.</div>`;
        loadOpenMeteoAqiForecast();
      });

    // ---------------------------------------------------------
    // PART 1 & 2: FETCH LIVE NOAA FORECAST (NARRATIVE + GRID + 24H MODAL)
    // ---------------------------------------------------------
    const modal = document.getElementById("ovn-forecast-modal");
    const modalTitle = document.getElementById("ovn-modal-title");
    const modalBody = document.getElementById("ovn-modal-body");
    const modalClose = document.getElementById("ovn-modal-close");

    function closeForecastModal() {
      modal.hidden = true;
      document.body.style.overflow = "";
    }

    modalClose.addEventListener("click", closeForecastModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeForecastModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) closeForecastModal();
    });

    function getEmoji(shortForecast) {
      const lower = (shortForecast || "").toLowerCase();
      if (lower.includes("snow") || lower.includes("flurries")) return "❄️";
      if (lower.includes("thunder") || lower.includes("storm")) return "⚡";
      if (lower.includes("rain") || lower.includes("showers") || lower.includes("drizzle")) return "☔";
      if (lower.includes("fog")) return "☁️";
      if (lower.includes("mostly cloudy") || lower.includes("overcast")) return "☁️";
      if (lower.includes("partly cloudy") || lower.includes("partly sunny")) return "⛅";
      return "☀️";
    }

    function openForecastModal(day) {
      const fullDate = day.dateObj.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric"
      });
      modalTitle.textContent = fullDate;

      const periodHtml = day.periods.map(p => {
        const emoji = getEmoji(p.shortForecast);
        const tempClass = p.isDaytime ? "high" : "low";
        const tempPrefix = p.isDaytime ? "High" : "Low";
        const windText = p.windSpeed ? `${p.windDirection ? p.windDirection + " " : ""}${p.windSpeed}` : "";
        const precipVal = p.probabilityOfPrecipitation?.value;

        return `
          <div class="ovn-modal-period">
            <div class="ovn-modal-period-head">
              <div class="ovn-modal-period-name">${emoji} ${p.name}</div>
              <div class="ovn-modal-period-stats">
                <span class="ovn-modal-pill ${tempClass}">${tempPrefix}: ${p.temperature}°${p.temperatureUnit || "F"}</span>
                ${windText ? `<span class="ovn-modal-pill">Wind: ${windText}</span>` : ""}
                ${precipVal > 0 ? `<span class="ovn-modal-pill precip">Precip: ${precipVal}%</span>` : ""}
              </div>
            </div>
            <p class="ovn-modal-period-text">${p.detailedForecast}</p>
          </div>
        `;
      }).join("");

      modalBody.innerHTML = periodHtml || `<p class="ovn-modal-period-text">Detailed forecast not available for this day.</p>`;
      modal.hidden = false;
      document.body.style.overflow = "hidden";
      modalClose.focus();
    }

    const lat = 41.31;
    const lon = -111.86;

    fetch(`https://api.weather.gov/points/${lat},${lon}`, {
      headers: { "Accept": "application/geo+json" }
    })
      .then(response => response.json())
      .then(data => fetch(data.properties.forecast))
      .then(response => response.json())
      .then(data => {
        const periods = data.properties.periods;

        // --- 1. Populate the Narrative Box ---
        const finalHTML = `
          <strong>${periods[0].name}:</strong> ${periods[0].detailedForecast}
          <br><br>
          <strong>${periods[1].name}:</strong> ${periods[1].detailedForecast}
        `;
        document.getElementById("ovn-discussion-text").innerHTML = finalHTML;

        // --- 2. Populate the 7-Day Grid ---
        const grid = document.getElementById("ovn-forecast-grid");
        grid.innerHTML = "";

        const daysMap = {};
        periods.forEach(p => {
          const dateStr = p.startTime.substring(0, 10);

          if (!daysMap[dateStr]) {
            daysMap[dateStr] = {
              dateObj: new Date(p.startTime),
              dayName: p.name.split(" ")[0],
              high: "--",
              low: "--",
              desc: "",
              precip: 0,
              periods: []
            };
          }
          const dayData = daysMap[dateStr];
          dayData.periods.push(p);

          if (p.isDaytime) {
            dayData.high = p.temperature;
            dayData.desc = p.shortForecast;
            dayData.precip = p.probabilityOfPrecipitation?.value || 0;
          } else {
            dayData.low = p.temperature;
            if (!dayData.desc) {
              dayData.desc = p.shortForecast;
              dayData.precip = p.probabilityOfPrecipitation?.value || 0;
              dayData.dayName = "Tonight";
            }
          }
        });

        const dailyArray = Object.values(daysMap).slice(0, 7);

        dailyArray.forEach(day => {
          const shortDayName = day.dateObj.toLocaleDateString("en-US", { weekday: "short" });
          const dateNum = day.dateObj.toLocaleDateString("en-US", { month: "numeric", day: "numeric" });

          const displayName = day.dayName === "Tonight" ? "Tonight" : shortDayName;
          const emoji = getEmoji(day.desc);
          const displayDesc = day.desc.length > 18 ? day.desc.substring(0, 16) + "..." : day.desc;

          const precipClass = day.precip > 0 ? "ovn-precip" : "ovn-precip zero";
          const precipText = day.precip > 0 ? `${day.precip}%` : `0%`;

          const card = document.createElement("div");
          card.className = "ovn-day-card";
          card.setAttribute("role", "button");
          card.setAttribute("tabindex", "0");
          card.setAttribute("title", "Click for detailed 24-hour forecast");

          card.innerHTML = `
            <div class="ovn-day-name">${displayName}</div>
            <div class="ovn-date-num">${dateNum}</div>
            <div class="ovn-icon">${emoji}</div>
            <div class="ovn-desc">${displayDesc}</div>
            <div class="ovn-temps">
              <span class="high">H: ${day.high === "--" ? "--" : day.high + "°"}</span>
              <span class="low">L: ${day.low === "--" ? "--" : day.low + "°"}</span>
            </div>
            <div class="${precipClass}">
              <svg width="10" height="13" viewBox="0 0 24 24" fill="#0066cc" xmlns="http://www.w3.org/2000/svg" style="vertical-align: middle; margin-top: -2px; margin-right: 2px;">
                <path d="M12 21.5C7.58172 21.5 4 17.9183 4 13.5C4 9.38716 9.6917 3.32768 11.2982 1.55403C11.6661 1.14725 12.3339 1.14725 12.7018 1.55403C14.3083 3.32768 20 9.38716 20 13.5C20 17.9183 16.4183 21.5 12 21.5Z"/>
              </svg>
              ${precipText}
            </div>
          `;

          card.addEventListener("click", () => openForecastModal(day));
          card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openForecastModal(day);
            }
          });

          grid.appendChild(card);
        });
      })
      .catch(() => {
        document.getElementById("ovn-discussion-text").innerHTML =
          "Local forecast summary currently unavailable. Please check back later.";
        document.getElementById("ovn-forecast-grid").innerHTML =
          "<p style='color:red;'>Unable to load weather grid at this time. Please check your connection.</p>";
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWeatherSuite);
  } else {
    initWeatherSuite();
  }
})();