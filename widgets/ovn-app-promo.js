/*
 * OVN Mobile App Promo Banner
 * Copyright (c) 2026 S R Communications, Corp. / The Ogden Valley News.
 * All rights reserved. Unauthorized copying or redistribution is prohibited.
 */
(function () {
  function initAppPromo() {
    var containers = document.querySelectorAll(".ovn-app-promo");
    if (!containers.length) return;

    // Prevent duplicate style injection
    if (!document.getElementById("ovn-app-promo-styles")) {
      var style = document.createElement("style");
      style.id = "ovn-app-promo-styles";
      style.textContent = `
        .ovn-app-promo {
          max-width: 560px;
          margin: 10px auto;
          padding: 10px 20px;
          background-color: #3ea2fc;
          border: 1px solid #d1d5db;
          border-radius: 10px;
          text-align: center;
          font-family: inherit;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
        }

        .ovn-app-promo h3 {
          margin: 0 0 10px 0;
          font-size: 1.0rem;
          font-weight: 700;
          color: #111827;
        }

        .ovn-app-promo p {
          margin: 0 auto 18px auto;
          max-width: 480px;
          font-size: 0.98rem;
          line-height: 1.5;
          color: #374151;
        }

        .ovn-app-badges {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: center;
          gap: 14px;
        }

        .ovn-app-badges a {
          display: inline-flex;
          align-items: center;
          text-decoration: none;
          transition: opacity 0.2s ease, transform 0.2s ease;
        }

        .ovn-app-badges a:hover {
          opacity: 0.85;
          transform: translateY(-1px);
        }

        /* Apple's SVG has no outer padding; Google's PNG has built-in padding */
        .ovn-badge-apple img {
          height: 44px;
          width: auto;
          display: block;
        }

        .ovn-badge-google img {
          height: 64px;
          width: auto;
          display: block;
          margin: -10px 0;
        }
      `;
      document.head.appendChild(style);
    }

    var promoHtml = `
      <h3>Get the Free Ogden Valley News App</h3>
      <p>
        <strong>The Ogden Valley News</strong> is now available on mobile for iPhone and Android.
        Access all the features from our website right from your phone—including local weather,
        Ogden Valley traffic, and the latest community coverage.
      </p>

      <div class="ovn-app-badges">
        <a class="ovn-badge-apple"
           href="https://apps.apple.com/us/app/the-ogden-valley-news/id6830200125"
           target="_blank"
           rel="noopener noreferrer"
           aria-label="Download The Ogden Valley News on the App Store">
          <img src="https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg"
               alt="Download on the App Store">
        </a>

        <a class="ovn-badge-google"
           href="https://play.google.com/store/apps/details?id=com.ogdenvalleynews.ovn"
           target="_blank"
           rel="noopener noreferrer"
           aria-label="Get The Ogden Valley News on Google Play">
          <img src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png"
               alt="Get it on Google Play">
        </a>
      </div>
    `;

    containers.forEach(function (container) {
      if (container.dataset.ovnInit === "1") return;
      container.dataset.ovnInit = "1";
      container.innerHTML = promoHtml;
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAppPromo);
  } else {
    initAppPromo();
  }
})();
