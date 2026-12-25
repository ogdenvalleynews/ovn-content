/*
 * OVN Print Archives Grid & Web Viewer
 * Copyright (c) 2026 S R Communications, Corp. / The Ogden Valley News.
 * All rights reserved. Unauthorized copying or redistribution is prohibited.
 */
(function () {
  // Expose globally so inline onerror="ovnCoverFallback(this)" continues to work
  window.ovnCoverFallback = function (imgEl) {
    if (!imgEl || imgEl.dataset.fallbackApplied === "true") return;
    imgEl.dataset.fallbackApplied = "true";
    imgEl.onerror = null;

    var wrapper = imgEl.parentElement;
    var card = imgEl.closest ? imgEl.closest(".ovn-issue-card") : (wrapper ? wrapper.parentElement : null);

    if (card) {
      card.classList.add("ovn-card-disabled");
      var link = card.querySelector(".ovn-card-link");
      if (link) {
        link.removeAttribute("href");
        link.style.setProperty("pointer-events", "none", "important");
        link.style.setProperty("cursor", "not-allowed", "important");
      }
    }

    if (wrapper) {
      wrapper.innerHTML =
        '<div class="ovn-cover-fallback">' +
          '<svg class="ovn-fallback-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">' +
            '<path stroke-linecap="round" stroke-linejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 12h6m-6-4h2" />' +
          '</svg>' +
          '<div class="ovn-fallback-title">The Ogden Valley News</div>' +
          '<div class="ovn-fallback-msg">Issue Preview Unavailable</div>' +
        '</div>';
    }
  };

  function initPrintArchives() {
    var container = document.getElementById("ovn-archive-wrapper");
    if (!container) return;

    // Prevent duplicate style injection
    if (!document.getElementById("ovn-print-archives-styles")) {
      var style = document.createElement("style");
      style.id = "ovn-print-archives-styles";
      style.textContent = `
        .ovn-archive-wrapper {
          width: 100%;
          box-sizing: border-box;
        }

        .ovn-year-bar {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 12px 16px;
          margin-bottom: 10px;
          background: #000000;
          color: #ffffff;
          border: 1px solid #000000;
          border-radius: 4px;
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.18);
          box-sizing: border-box;
        }

        .ovn-year-bar.ovn-is-fixed {
          position: fixed !important;
          top: 0;
          z-index: 90;
          margin-bottom: 0;
          border-radius: 0 0 4px 4px;
        }

        .ovn-year-controls {
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
        }

        .ovn-year-label {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 15px;
          font-weight: bold;
          color: #ffffff;
          margin: 0;
          white-space: nowrap;
        }

        .ovn-year-select {
          font-family: 'Source Sans Pro', sans-serif;
          font-size: 15px;
          font-weight: 600;
          color: #ffffff;
          background: #1a1a1a;
          border: 1px solid #555555;
          border-radius: 4px;
          padding: 7px 12px;
          min-width: 96px;
          cursor: pointer;
          box-sizing: border-box;
        }

        .ovn-month-select {
          min-width: 135px;
        }

        .ovn-year-select option {
          background: #1a1a1a;
          color: #ffffff;
        }

        .ovn-year-btn {
          font-family: 'Source Sans Pro', sans-serif;
          font-size: 15px;
          font-weight: 600;
          line-height: 1;
          color: #000000;
          background: #ffffff;
          border: 1px solid #ffffff;
          border-radius: 4px;
          padding: 8px 12px;
          cursor: pointer;
          flex-shrink: 0;
          transition: opacity 0.15s ease, background 0.15s ease;
        }

        .ovn-year-btn:hover:not(:disabled) {
          background: #e0e0e0;
          border-color: #e0e0e0;
        }

        .ovn-year-btn:disabled {
          opacity: 0.3;
          cursor: not-allowed;
        }

        .ovn-archive-grid {
          display: grid !important;
          grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)) !important;
          gap: 30px;
          padding: 20px 0;
          width: 100%;
          box-sizing: border-box;
        }

        .ovn-loading-msg {
          grid-column: 1 / -1;
          text-align: center;
          padding: 40px 20px;
          font-family: 'Source Sans Pro', sans-serif;
          font-size: 16px;
          color: #666666;
        }

        .ovn-issue-card {
          background: #ffffff;
          border: 1px solid #e0e0e0;
          border-radius: 4px;
          padding: 15px;
          text-align: center;
          box-shadow: 0 4px 6px rgba(0,0,0,0.05);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-sizing: border-box;
        }

        .ovn-issue-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 8px 15px rgba(0,0,0,0.1);
        }

        .ovn-issue-card.ovn-card-disabled,
        .ovn-issue-card.ovn-card-disabled:hover {
          transform: none !important;
          box-shadow: 0 4px 6px rgba(0,0,0,0.05) !important;
          opacity: 0.7;
          cursor: not-allowed;
        }

        .ovn-card-link {
          text-decoration: none !important;
          color: inherit !important;
          display: flex;
          flex-direction: column;
          height: 100%;
          cursor: pointer;
        }

        .ovn-cover-wrapper {
          width: 100%;
          background: #f4f4f4;
          margin-bottom: 12px;
          border: 1px solid #cccccc;
          box-sizing: border-box;
          min-height: 220px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .ovn-cover-img {
          width: 100%;
          height: auto;
          display: block;
        }

        .ovn-cover-fallback {
          padding: 25px 12px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: #555555;
          text-align: center;
        }

        .ovn-fallback-icon {
          width: 44px;
          height: 44px;
          color: #777777;
          margin-bottom: 10px;
        }

        .ovn-fallback-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 13px;
          font-weight: bold;
          color: #222222;
          margin-bottom: 6px;
          line-height: 1.3;
        }

        .ovn-fallback-msg {
          font-family: 'Source Sans Pro', sans-serif;
          font-size: 12px;
          color: #777777;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .ovn-issue-title {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 18px;
          color: #000000;
          margin: 0;
          line-height: 1.2;
        }

        @media (max-width: 600px) {
          .ovn-year-bar {
            padding: 10px 8px;
          }
          .ovn-year-controls {
            gap: 6px;
          }
          .ovn-year-label {
            display: none;
          }
          .ovn-year-btn {
            padding: 8px 10px;
            font-size: 14px;
          }
          .ovn-year-select {
            font-size: 14px;
            padding: 7px 6px;
            min-width: 0;
          }
          .ovn-month-select {
            flex: 1 1 auto;
            max-width: 145px;
          }
        }
      `;
      document.head.appendChild(style);
    }

    // Inject Widget HTML
    container.innerHTML = `
      <div class="ovn-year-bar" id="ovn-year-bar" style="display:none;">
        <div class="ovn-year-controls">
          <button type="button" class="ovn-year-btn" id="ovn-prev-year-btn" aria-label="Older Year" title="Older Year">&#9664;</button>
          <label for="ovn-year-select" class="ovn-year-label">Year:</label>
          <select id="ovn-year-select" class="ovn-year-select" aria-label="Select Archive Year"></select>
          <label for="ovn-month-select" class="ovn-year-label">Month:</label>
          <select id="ovn-month-select" class="ovn-year-select ovn-month-select" aria-label="Filter by Month">
            <option value="">All Months</option>
          </select>
          <button type="button" class="ovn-year-btn" id="ovn-next-year-btn" aria-label="Newer Year" title="Newer Year">&#9654;</button>
        </div>
      </div>

      <div class="ovn-archive-grid" id="ovn-archive-grid">
        <div class="ovn-loading-msg">Loading Print Archives...</div>
      </div>
    `;

    var archiveData = [];
    var availableYears = [];
    var selectedYear = "";
    var selectedMonth = "";
    var currentVisibleIssues = [];

    var monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];

    var GITHUB_JSON_URL = "https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/ovn-archives.json";
    var PAGES_JSON_URL = "https://ogdenvalleynews.github.io/ovn-content/ovn-archives.json";
    var WEEBLY_JSON_URL = "/files/theme/ovn-archives.json";
    var ARCHIVE_BUCKET_MS = 15 * 60 * 1000;

    function getThumbnailUrl(url, size) {
      if (!url) return "";
      if (size === "w600") {
        return "https://wsrv.nl/?url=" + encodeURIComponent(url) + "&w=400&q=75&output=webp";
      }
      return url;
    }

    function extractDateKey(issueId) {
      var match = String(issueId || "").match(/(\d{4}-\d{2}-\d{2})/);
      return match ? match[1] : String(issueId || "");
    }

    function extractYear(issueId) {
      var match = String(issueId || "").match(/(\d{4})/);
      return match ? match[1] : null;
    }

    function extractMonth(issueId) {
      var match = String(issueId || "").match(/\d{4}-(\d{2})-\d{2}/);
      return match ? match[1] : null;
    }

    function formatIssueTitle(issueId) {
      var match = issueId.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (!match) return { html: issueId, text: issueId };
      var year = match[1];
      var monthIndex = parseInt(match[2], 10) - 1;
      var day = parseInt(match[3], 10);
      var month = monthNames[monthIndex] || match[2];
      return {
        html: day + " " + month + "<br>" + year,
        text: day + " " + month + " " + year
      };
    }

    function buildIssueHref(issueId) {
      if (issueId.indexOf("archive-") === 0) {
        return "/" + issueId + ".html";
      }
      return "/archive-" + issueId + ".html";
    }

    function getQueryParam(name) {
      try {
        var params = new URLSearchParams(window.location.search);
        return params.get(name) || "";
      } catch (e) {
        return "";
      }
    }

    function populateMonthFilter() {
      var monthSelect = document.getElementById("ovn-month-select");
      if (!monthSelect) return;

      var monthSet = {};
      archiveData.forEach(function (issue) {
        if (extractYear(issue.issueId) === selectedYear) {
          var m = extractMonth(issue.issueId);
          if (m) monthSet[m] = true;
        }
      });

      var sortedMonths = Object.keys(monthSet).sort();
      var optsHtml = '<option value="">All Months</option>';
      sortedMonths.forEach(function (m) {
        var idx = parseInt(m, 10) - 1;
        var label = monthNames[idx] || m;
        optsHtml += '<option value="' + m + '">' + label + "</option>";
      });

      monthSelect.innerHTML = optsHtml;
      monthSelect.value = (selectedMonth && monthSet[selectedMonth]) ? selectedMonth : "";
      selectedMonth = monthSelect.value;
    }

    function initYearSelector() {
      var yearSet = {};
      archiveData.forEach(function (issue) {
        var y = extractYear(issue.issueId);
        if (y) yearSet[y] = true;
      });

      availableYears = Object.keys(yearSet).sort(function (a, b) {
        return b.localeCompare(a);
      });

      if (availableYears.length === 0) {
        buildArchiveGrid();
        return;
      }

      var urlYear = getQueryParam("year");
      var urlMonth = getQueryParam("month");
      selectedYear = (urlYear && availableYears.indexOf(urlYear) !== -1)
        ? urlYear
        : availableYears[0];
      selectedMonth = urlMonth ? String(urlMonth).padStart(2, "0") : "";

      var bar = document.getElementById("ovn-year-bar");
      var selectEl = document.getElementById("ovn-year-select");
      var monthSelect = document.getElementById("ovn-month-select");
      var prevBtn = document.getElementById("ovn-prev-year-btn");
      var nextBtn = document.getElementById("ovn-next-year-btn");

      if (selectEl) {
        var optsHtml = "";
        availableYears.forEach(function (y) {
          optsHtml += '<option value="' + y + '">' + y + "</option>";
        });
        selectEl.innerHTML = optsHtml;
        selectEl.value = selectedYear;

        selectEl.onchange = function () {
          setSelectedYear(selectEl.value);
        };
      }

      if (monthSelect) {
        monthSelect.onchange = function () {
          selectedMonth = monthSelect.value;
          buildArchiveGrid();
        };
      }

      if (prevBtn) {
        prevBtn.onclick = function () {
          var idx = availableYears.indexOf(selectedYear);
          if (idx !== -1 && idx < availableYears.length - 1) {
            setSelectedYear(availableYears[idx + 1]);
          }
        };
      }

      if (nextBtn) {
        nextBtn.onclick = function () {
          var idx = availableYears.indexOf(selectedYear);
          if (idx > 0) {
            setSelectedYear(availableYears[idx - 1]);
          }
        };
      }

      if (bar) {
        bar.style.display = "flex";
      }

      populateMonthFilter();
      updateYearControls();
      buildArchiveGrid();
    }

    function setSelectedYear(year) {
      if (!year || year === selectedYear) return;
      selectedYear = year;
      selectedMonth = "";
      populateMonthFilter();
      updateYearControls();
      buildArchiveGrid();
    }

    function updateYearControls() {
      var selectEl = document.getElementById("ovn-year-select");
      var prevBtn = document.getElementById("ovn-prev-year-btn");
      var nextBtn = document.getElementById("ovn-next-year-btn");

      if (selectEl) selectEl.value = selectedYear;

      var idx = availableYears.indexOf(selectedYear);
      if (prevBtn) prevBtn.disabled = (idx === -1 || idx >= availableYears.length - 1);
      if (nextBtn) nextBtn.disabled = (idx <= 0);
    }

    function buildArchiveGrid() {
      var grid = document.getElementById("ovn-archive-grid");
      if (!grid) return;

      currentVisibleIssues = archiveData
        .filter(function (issue) {
          var matchesYear = !selectedYear || extractYear(issue.issueId) === selectedYear;
          var matchesMonth = !selectedMonth || extractMonth(issue.issueId) === selectedMonth;
          return matchesYear && matchesMonth;
        })
        .sort(function (a, b) {
          return extractDateKey(a.issueId).localeCompare(extractDateKey(b.issueId));
        });

      if (currentVisibleIssues.length === 0) {
        grid.innerHTML = '<div class="ovn-loading-msg">No archive issues found for this selection.</div>';
        return;
      }

      var html = "";
      currentVisibleIssues.forEach(function (issue) {
        var title = formatIssueTitle(issue.issueId);
        var href = buildIssueHref(issue.issueId);
        var coverUrl = (issue.pageLinks && issue.pageLinks.length > 0)
          ? getThumbnailUrl(issue.pageLinks[0], "w600")
          : "";

        html +=
          '<div class="ovn-issue-card">' +
            '<a href="' + href + '" class="ovn-card-link" data-issue-id="' + issue.issueId + '">' +
              '<div class="ovn-cover-wrapper">' +
                '<img src="' + coverUrl + '" alt="' + title.text + ' Cover" class="ovn-cover-img" loading="lazy" onerror="ovnCoverFallback(this)">' +
              '</div>' +
              '<h3 class="ovn-issue-title">' + title.html + "</h3>" +
            "</a>" +
          "</div>";
      });

      grid.innerHTML = html;

      setTimeout(function () {
        var imgs = grid.querySelectorAll(".ovn-cover-img");
        for (var i = 0; i < imgs.length; i++) {
          if (imgs[i].complete && imgs[i].naturalWidth < 10) {
            window.ovnCoverFallback(imgs[i]);
          }
        }
      }, 1500);
    }

    function loadArchiveJson() {
      var bucket = Math.floor(Date.now() / ARCHIVE_BUCKET_MS);
      var cacheBust = "?v=" + bucket;
      var maxRetries = 3;
      var baseDelay = 450;

      function attemptGitHub(n) {
        var baseUrl = (n % 2 === 1) ? PAGES_JSON_URL : GITHUB_JSON_URL;
        return fetch(baseUrl + cacheBust)
          .then(function (res) {
            if (res.ok) return res.json();
            var retryable = res.status === 503 || res.status === 429 || res.status >= 500;
            if (retryable && n < maxRetries) {
              var wait = baseDelay * (n + 1) + Math.floor(Math.random() * 150);
              return new Promise(function (resolve) { setTimeout(resolve, wait); }).then(function () {
                return attemptGitHub(n + 1);
              });
            }
            throw new Error("GitHub HTTP " + res.status);
          })
          .catch(function (err) {
            if (n < maxRetries) {
              var wait = baseDelay * (n + 1) + Math.floor(Math.random() * 150);
              return new Promise(function (resolve) { setTimeout(resolve, wait); }).then(function () {
                return attemptGitHub(n + 1);
              });
            }
            throw err;
          });
      }

      return attemptGitHub(0).catch(function () {
        return fetch(WEEBLY_JSON_URL + cacheBust).then(function (res) {
          if (!res.ok) throw new Error("Weebly HTTP " + res.status);
          return res.json();
        });
      });
    }

    loadArchiveJson()
      .then(function (data) {
        if (Array.isArray(data)) {
          archiveData = data.filter(function (item) { return item && item.issueId; });
          initYearSelector();
        }
      })
      .catch(function (err) {
        console.error("Error loading ovn-archives.json:", err);
        var grid = document.getElementById("ovn-archive-grid");
        if (grid) {
          grid.innerHTML = '<div class="ovn-loading-msg">Unable to load print archives right now. Please refresh the page.</div>';
        }
      });

    // Intercept clicks ONLY on desktop/mobile web browsers (let Android & iOS apps handle clicks natively)
    document.addEventListener("click", function (e) {
      var isNativeApp = !!(window.OVN || (window.webkit && window.webkit.messageHandlers));
      if (isNativeApp) return;

      var link = e.target.closest(".ovn-card-link");
      if (!link || !link.getAttribute("href")) return;

      var clickedId = link.getAttribute("data-issue-id");
      var matchedIndex = currentVisibleIssues.findIndex(function (issue) {
        return issue.issueId === clickedId;
      });

      if (matchedIndex !== -1) {
        e.preventDefault();
        e.stopPropagation();
        openWebArchiveViewer(currentVisibleIssues, matchedIndex);
      }
    });

    function openWebArchiveViewer(issueList, startIssueIndex) {
      var currentIssueIdx = startIssueIndex;
      var currentPageIdx = 0;

      var existing = document.getElementById("ovn-web-archive-modal");
      if (existing) existing.remove();

      if (!document.getElementById("ovn-web-viewer-styles")) {
        var vStyle = document.createElement("style");
        vStyle.id = "ovn-web-viewer-styles";
        vStyle.textContent = `
          #ovn-web-archive-modal {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100%;
            background: #f4f4f4;
            z-index: 2147483647;
            display: flex;
            flex-direction: column;
            font-family: 'Source Sans Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          }
          .ovn-wv-topbar {
            width: 100%;
            height: 48px;
            background: #000000;
            color: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            flex-shrink: 0;
            user-select: none;
            padding: 0 12px;
            box-sizing: border-box;
          }
          .ovn-wv-icon-btn {
            background: transparent;
            border: none;
            color: #ffffff;
            width: 36px;
            height: 36px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            border-radius: 4px;
            padding: 0;
            transition: background 0.15s ease, opacity 0.15s ease;
          }
          .ovn-wv-icon-btn:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.16);
          }
          .ovn-wv-icon-btn:disabled {
            opacity: 0.28;
            cursor: default;
          }
          .ovn-wv-icon-btn svg {
            width: 22px;
            height: 22px;
            display: block;
            fill: currentColor;
          }
          .ovn-wv-issue-label {
            font-size: 16px;
            font-weight: 700;
            color: #ffffff;
            padding: 0 8px;
            white-space: nowrap;
            letter-spacing: 0.2px;
          }
          .ovn-wv-stage {
            flex: 1;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: auto;
            background: #f4f4f4;
            padding: 12px 16px 48px;
            box-sizing: border-box;
          }
          .ovn-wv-stage.ovn-wv-zoomed {
            align-items: flex-start;
          }
          .ovn-wv-page-row {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 14px;
            max-width: 100%;
          }
          .ovn-wv-stage.ovn-wv-zoomed .ovn-wv-page-row {
            align-items: flex-start;
          }
          .ovn-wv-page-btn {
            background: rgba(0, 0, 0, 0.82);
            color: #ffffff;
            border: none;
            width: 44px;
            height: 56px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            border-radius: 6px;
            flex-shrink: 0;
            transition: background 0.15s ease, transform 0.15s ease;
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.22);
          }
          .ovn-wv-stage.ovn-wv-zoomed .ovn-wv-page-btn {
            position: sticky;
            top: 45vh;
          }
          .ovn-wv-page-btn:hover {
            background: #000000;
          }
          .ovn-wv-page-btn svg {
            width: 24px;
            height: 24px;
            fill: none;
            stroke: currentColor;
            stroke-width: 2.5;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
          .ovn-wv-page-img {
            max-width: calc(100vw - 148px);
            max-height: calc(100vh - 108px);
            width: auto;
            height: auto;
            object-fit: contain;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
            background: #ffffff;
            cursor: zoom-in;
            display: block;
          }
          .ovn-wv-stage.ovn-wv-zoomed .ovn-wv-page-img {
            max-height: none;
            max-width: 1400px;
            cursor: zoom-out;
          }
          .ovn-wv-page-fallback {
            width: min(520px, calc(100vw - 148px));
            min-height: 360px;
            background: #ffffff;
            border: 1px solid #d4d4d4;
            border-radius: 6px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.14);
            display: none;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            padding: 36px 24px;
            box-sizing: border-box;
            color: #444444;
          }
          .ovn-wv-page-fallback svg {
            width: 56px;
            height: 56px;
            color: #777777;
            margin-bottom: 14px;
          }
          .ovn-wv-page-fallback-title {
            font-family: 'Merriweather', Georgia, serif;
            font-size: 18px;
            font-weight: 700;
            color: #111111;
            margin-bottom: 8px;
          }
          .ovn-wv-page-fallback-msg {
            font-size: 14px;
            color: #666666;
            text-transform: uppercase;
            letter-spacing: 0.6px;
          }
          .ovn-wv-indicator {
            position: fixed;
            bottom: 12px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0, 0, 0, 0.78);
            color: #ffffff;
            padding: 5px 14px;
            border-radius: 20px;
            font-size: 13px;
            font-weight: 600;
            pointer-events: none;
            z-index: 12;
          }
          @media (max-width: 640px) {
            .ovn-wv-topbar { gap: 4px; }
            .ovn-wv-issue-label { font-size: 14px; padding: 0 4px; }
            .ovn-wv-page-row { gap: 6px; }
            .ovn-wv-page-btn { width: 34px; height: 46px; }
            .ovn-wv-page-img { max-width: calc(100vw - 92px); }
          }
        `;
        document.head.appendChild(vStyle);
      }

      var modal = document.createElement("div");
      modal.id = "ovn-web-archive-modal";

      var topBar = document.createElement("div");
      topBar.className = "ovn-wv-topbar";

      function closeModal() {
        document.removeEventListener("keydown", onKeyDown);
        modal.remove();
      }

      function onKeyDown(ev) {
        if (ev.key === "Escape") {
          closeModal();
        } else if (ev.key === "ArrowLeft" && currentPageIdx > 0) {
          currentPageIdx--;
          render();
        } else if (ev.key === "ArrowRight") {
          var pages = issueList[currentIssueIdx].pageLinks || [];
          if (currentPageIdx < pages.length - 1) {
            currentPageIdx++;
            render();
          }
        }
      }
      document.addEventListener("keydown", onKeyDown);

      function makeBarBtn(svgHtml, title, onClick) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ovn-wv-icon-btn";
        btn.innerHTML = svgHtml;
        btn.title = title;
        btn.setAttribute("aria-label", title);
        btn.onclick = onClick;
        return btn;
      }

      var homeSvg = '<svg viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>';
      var firstSvg = '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>';
      var prevIssueSvg = '<svg viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"/></svg>';
      var nextIssueSvg = '<svg viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>';
      var lastSvg = '<svg viewBox="0 0 24 24"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>';

      var closeBtn = makeBarBtn(homeSvg, "Back to Archives", closeModal);
      var firstIssueBtn = makeBarBtn(firstSvg, "First Issue", function () {
        if (currentIssueIdx > 0) { currentIssueIdx = 0; currentPageIdx = 0; render(); }
      });
      var prevIssueBtn = makeBarBtn(prevIssueSvg, "Previous Issue", function () {
        if (currentIssueIdx > 0) { currentIssueIdx--; currentPageIdx = 0; render(); }
      });

      var issueLabel = document.createElement("span");
      issueLabel.className = "ovn-wv-issue-label";

      var nextIssueBtn = makeBarBtn(nextIssueSvg, "Next Issue", function () {
        if (currentIssueIdx < issueList.length - 1) { currentIssueIdx++; currentPageIdx = 0; render(); }
      });
      var lastIssueBtn = makeBarBtn(lastSvg, "Last Issue", function () {
        if (currentIssueIdx < issueList.length - 1) { currentIssueIdx = issueList.length - 1; currentPageIdx = 0; render(); }
      });

      topBar.appendChild(closeBtn);
      topBar.appendChild(firstIssueBtn);
      topBar.appendChild(prevIssueBtn);
      topBar.appendChild(issueLabel);
      topBar.appendChild(nextIssueBtn);
      topBar.appendChild(lastIssueBtn);

      var stage = document.createElement("div");
      stage.className = "ovn-wv-stage";

      var pageRow = document.createElement("div");
      pageRow.className = "ovn-wv-page-row";

      var prevPageBtn = document.createElement("button");
      prevPageBtn.type = "button";
      prevPageBtn.className = "ovn-wv-page-btn";
      prevPageBtn.title = "Previous Page";
      prevPageBtn.setAttribute("aria-label", "Previous Page");
      prevPageBtn.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>';
      prevPageBtn.onclick = function () {
        if (currentPageIdx > 0) { currentPageIdx--; render(); }
      };

      var nextPageBtn = document.createElement("button");
      nextPageBtn.type = "button";
      nextPageBtn.className = "ovn-wv-page-btn";
      nextPageBtn.title = "Next Page";
      nextPageBtn.setAttribute("aria-label", "Next Page");
      nextPageBtn.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>';
      nextPageBtn.onclick = function () {
        var pages = issueList[currentIssueIdx].pageLinks || [];
        if (currentPageIdx < pages.length - 1) { currentPageIdx++; render(); }
      };

      var pageImg = document.createElement("img");
      pageImg.className = "ovn-wv-page-img";
      var isZoomed = false;
      pageImg.onclick = function () {
        isZoomed = !isZoomed;
        stage.classList.toggle("ovn-wv-zoomed", isZoomed);
      };

      var pageFallback = document.createElement("div");
      pageFallback.className = "ovn-wv-page-fallback";
      pageFallback.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">' +
          '<path stroke-linecap="round" stroke-linejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 12h6m-6-4h2" />' +
        '</svg>' +
        '<div class="ovn-wv-page-fallback-title">The Ogden Valley News</div>' +
        '<div class="ovn-wv-page-fallback-msg">Page Not Yet Available</div>';

      pageImg.onerror = function () {
        pageImg.style.display = "none";
        pageFallback.style.display = "flex";
      };
      pageImg.onload = function () {
        pageFallback.style.display = "none";
        pageImg.style.display = "block";
      };

      var pageIndicator = document.createElement("div");
      pageIndicator.className = "ovn-wv-indicator";

      function render() {
        var issue = issueList[currentIssueIdx];
        var pages = issue ? (issue.pageLinks || []) : [];
        var title = formatIssueTitle(issue.issueId);
        isZoomed = false;
        stage.classList.remove("ovn-wv-zoomed");

        issueLabel.innerText = title.text;
        pageFallback.style.display = "none";
        pageImg.style.display = "block";
        if (pages[currentPageIdx]) {
          pageImg.src = getThumbnailUrl(pages[currentPageIdx], "s2048");
        } else {
          pageImg.style.display = "none";
          pageFallback.style.display = "flex";
        }
        pageIndicator.innerText = "Page " + (currentPageIdx + 1) + " of " + pages.length;

        firstIssueBtn.disabled = !(currentIssueIdx > 0);
        prevIssueBtn.disabled = !(currentIssueIdx > 0);
        nextIssueBtn.disabled = !(currentIssueIdx < issueList.length - 1);
        lastIssueBtn.disabled = !(currentIssueIdx < issueList.length - 1);

        prevPageBtn.style.visibility = currentPageIdx > 0 ? "visible" : "hidden";
        nextPageBtn.style.visibility = currentPageIdx < pages.length - 1 ? "visible" : "hidden";
      }

      pageRow.appendChild(prevPageBtn);
      pageRow.appendChild(pageImg);
      pageRow.appendChild(pageFallback);
      pageRow.appendChild(nextPageBtn);

      stage.appendChild(pageRow);
      stage.appendChild(pageIndicator);

      modal.appendChild(topBar);
      modal.appendChild(stage);
      document.body.appendChild(modal);

      render();
    }

    // Sticky bar for Weebly (docks cleanly below a fixed #header and adapts to mobile/app)
    (function initStickyYearBar() {
      var wrapper = document.getElementById("ovn-archive-wrapper");
      var bar = document.getElementById("ovn-year-bar");
      if (!wrapper || !bar) return;

      var spacer = document.createElement("div");
      spacer.id = "ovn-year-bar-spacer";
      spacer.style.height = "0px";
      bar.parentNode.insertBefore(spacer, bar.nextSibling);

      function getHeaderOffset() {
        var header = document.getElementById("header") || document.querySelector("header");
        if (!header) return 0;
        var style = window.getComputedStyle(header);
        if (style.display === "none" || style.visibility === "hidden") return 0;
        if (style.position === "fixed" || style.position === "sticky") {
          var rect = header.getBoundingClientRect();
          return rect.bottom > 0 ? Math.round(rect.bottom) : 0;
        }
        return 0;
      }

      function updateSticky() {
        if (bar.style.display === "none") return;
        var topOffset = getHeaderOffset();
        var wrapperRect = wrapper.getBoundingClientRect();
        var barHeight = bar.offsetHeight;

        if (wrapperRect.top <= topOffset && wrapperRect.bottom > barHeight + topOffset) {
          if (!bar.classList.contains("ovn-is-fixed")) {
            spacer.style.height = (barHeight + 10) + "px";
            bar.classList.add("ovn-is-fixed");
          }
          bar.style.top = topOffset + "px";
          bar.style.left = wrapperRect.left + "px";
          bar.style.width = wrapperRect.width + "px";
        } else {
          if (bar.classList.contains("ovn-is-fixed")) {
            bar.classList.remove("ovn-is-fixed");
            spacer.style.height = "0px";
            bar.style.top = "";
            bar.style.left = "";
            bar.style.width = "";
          }
        }
      }

      window.addEventListener("scroll", updateSticky, { passive: true });
      window.addEventListener("resize", updateSticky);
    })();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPrintArchives);
  } else {
    initPrintArchives();
  }
})();
