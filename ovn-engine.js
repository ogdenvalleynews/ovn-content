/* Mobile Responsive */
@media (max-width: 767px) {
  .ovn-feed .ovn-card {
    --ovn-mobile-thumb: 105px;
    display: grid !important;
    grid-template-columns: var(--ovn-mobile-thumb) minmax(0, 1fr) !important;
    grid-template-rows: auto auto auto auto 1fr !important;
    column-gap: 12px !important;
    row-gap: 0 !important;
    align-items: start !important;
  }
  .ovn-feed .ovn-summary {
    display: contents !important;
  }
  .ovn-feed .ovn-thumb {
    grid-column: 1 !important;
    grid-row: 1 / 6 !important;
    width: var(--ovn-mobile-thumb) !important;
    height: var(--ovn-mobile-thumb) !important;
    min-width: var(--ovn-mobile-thumb) !important;
    max-width: var(--ovn-mobile-thumb) !important;
    aspect-ratio: 1 / 1 !important;
    margin: 0 !important;
  }
  .ovn-feed .ovn-gs-sec-badge {
    grid-column: 2 !important;
    grid-row: 1 !important;
    justify-self: start !important;
  }
  .ovn-feed .ovn-title {
    grid-column: 2 !important;
    grid-row: 2 !important;
  }
  .ovn-feed .ovn-lifespan {
    grid-column: 2 !important;
    grid-row: 3 !important;
  }
  .ovn-feed .ovn-meta {
    grid-column: 2 !important;
    grid-row: 4 !important;
  }
  .ovn-feed .ovn-excerpt {
    grid-column: 1 / -1 !important;
    grid-row: 6 !important;
    margin: 8px 0 0 0 !important;
  }
  .ovn-feed .ovn-card:not(:has(.ovn-thumb)) {
    display: block !important;
  }
  .ovn-feed .ovn-card:not(:has(.ovn-thumb)) .ovn-excerpt {
    margin: 4px 0 0 0 !important;
  }

  .ovn-feed .ovn-portrait-wrap { float: none; width: 100%; max-width: 260px; margin: 0 auto 12px auto; }
  .ovn-feed .ovn-inline-fig.ovn-align-left,
  .ovn-feed .ovn-inline-fig.ovn-align-right,
  .ovn-feed .ovn-slideshow.ovn-align-left,
  .ovn-feed .ovn-slideshow.ovn-align-right { float: none; width: 100% !important; max-width: 100% !important; margin: 10px 0; }
  .ovn-feed .ovn-gal-hub-grid { grid-template-columns: 1fr; gap: 14px; }
  .ovn-feed .ovn-gal-photo-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .ovn-feed .ovn-lb-nav { font-size: 22px; padding: 8px 11px; }
  .ovn-feed .ovn-lb-prev { left: 6px; }
  .ovn-feed .ovn-lb-next { right: 6px; }
}
