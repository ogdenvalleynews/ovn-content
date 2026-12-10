/*
 * OVN Utah Public Notices Embed
 * Copyright (c) 2026 S R Communications, Corp. / The Ogden Valley News.
 * All rights reserved. Unauthorized copying or redistribution is prohibited.
 */
(function () {
  function initPublicNotices() {
    var containers = document.querySelectorAll(".ovn-public-notices");
    if (!containers.length) return;

    containers.forEach(function (container) {
      if (container.dataset.ovnInit === "1") return;
      container.dataset.ovnInit = "1";

      var src = container.dataset.src || "https://www.utah.gov/pmn/sitemap/publicbody/9431.html";
      var cropTop = container.dataset.cropTop || "-615px";
      var cropLeft = container.dataset.cropLeft || "0px";
      var width = container.dataset.width || "1230px";
      var height = container.dataset.height || "1850px";

      container.innerHTML = `
        <div style="width: 100%; overflow: auto; border: none;">
          <iframe src="${src}"
                  title="Utah Public Notice Website"
                  scrolling="yes"
                  style="
                    overflow: auto;
                    margin-top: ${cropTop};
                    margin-left: ${cropLeft};
                    width: ${width};
                    height: ${height};
                    border: none;
                    display: block;
                  ">
          </iframe>
        </div>
      `;
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPublicNotices);
  } else {
    initPublicNotices();
  }
})();
