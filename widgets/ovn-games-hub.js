/*
 * OVN Daily Brain Teasers — Combined Games Hub
 * Includes: Word Guess, Word Search, Word Scramble, Daily Sudoku, and Word Finder Tool
 * Copyright (c) 2026 S R Communications, Corp. / The Ogden Valley News.
 * All rights reserved. Unauthorized copying or redistribution is prohibited.
 */
(function () {
  function initGamesHub() {
    const root = document.getElementById("ovn-games-hub");
    if (!root) return;

    // Prevent duplicate style injection
    if (!document.getElementById("ovn-games-hub-styles")) {
      const style = document.createElement("style");
      style.id = "ovn-games-hub-styles";
      style.textContent = `
        /* ===== HUB & NAVIGATION ===== */
        #ovn-games-hub {
          max-width: 1100px;
          margin: 0 auto;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          padding: 20px 15px;
          box-sizing: border-box;
        }
        #ovn-games-hub * { box-sizing: border-box; }
        .ovn-hub-header { text-align: center; margin-bottom: 40px; }
        .ovn-hub-header h2 {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 32px;
          color: #111;
          margin: 0 0 10px 0;
        }
        .ovn-hub-header p { color: #666; font-size: 16px; margin: 0; }
        .ovn-hub-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 25px;
        }
        .ovn-game-tile {
          display: flex;
          flex-direction: column;
          align-items: center;
          background: #fff;
          border: 1px solid #e0e0e0;
          border-radius: 10px;
          padding: 30px 20px;
          text-decoration: none;
          color: inherit;
          cursor: pointer;
          font-family: inherit;
          text-align: center;
          box-shadow: 0 4px 10px rgba(0,0,0,0.03);
          transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
        }
        .ovn-game-tile:hover {
          transform: translateY(-5px);
          box-shadow: 0 12px 20px rgba(0,0,0,0.08);
          border-color: #5b72dc;
        }
        .ovn-tile-graphic {
          background: #f4f7f9;
          width: 120px;
          height: 120px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 20px;
          transition: background 0.3s;
        }
        .ovn-game-tile:hover .ovn-tile-graphic { background: #e6f0ff; }
        .ovn-game-tile h3 {
          font-family: 'Merriweather', Georgia, serif;
          font-size: 20px;
          color: #111;
          margin: 0 0 10px 0;
        }
        .ovn-game-tile p { font-size: 14px; color: #555; text-align: center; margin: 0; line-height: 1.5; }

        .ovn-game-back-bar {
          display: flex;
          justify-content: center;
          margin-bottom: 18px;
        }
        .ovn-game-back-btn {
          background: #111;
          color: #fff;
          border: none;
          border-radius: 6px;
          padding: 9px 18px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: background 0.15s ease;
        }
        .ovn-game-back-btn:hover { background: #333; }
        .ovn-game-panel[hidden] { display: none !important; }

        /* ===== SHARED BUTTONS ===== */
        #ovn-games-hub .ovn-btn {
          background: #5b72dc;
          color: #fff;
          border: 2px solid #5b72dc;
          padding: 10px 18px;
          font-size: 14px;
          font-weight: 600;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.2s;
        }
        #ovn-games-hub .ovn-btn:hover:not(:disabled) { background: #4d63c5; }
        #ovn-games-hub .ovn-btn:disabled { background: #a0aec0; border-color: #a0aec0; cursor: not-allowed; }
        #ovn-games-hub .ovn-btn.outline { background: transparent; color: #5b72dc; }
        #ovn-games-hub .ovn-btn.outline:hover { background: #e6f0ff; }

        /* ===== 1. DAILY WORD GUESS ===== */
        #ovn-word-wrapper {
          max-width: 375px;
          margin: 0 auto;
          text-align: center;
          background: #f4f7f9;
          padding: 20px 12px;
          border-radius: 8px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          user-select: none;
        }
        .ovn-word-header h2 { font-family: 'Merriweather', Georgia, serif; font-size: 20px; color: #111; margin: 0 0 5px 0; }
        #ovn-word-date { color: #5b72dc; font-weight: 600; font-size: 11px; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 1px; }
        .ovn-word-instructions {
          background: #eef2f6; color: #444; font-size: 11px; padding: 10px 12px;
          border-radius: 6px; margin: 0 auto 15px auto; max-width: 340px;
          border: 1px solid #dce4ec; text-align: left;
        }
        .ovn-word-instructions p { margin: 0 0 8px 0; line-height: 1.4; }
        .ovn-color-legend { list-style: none; padding: 0; margin: 0; }
        .ovn-color-legend li { display: flex; align-items: center; margin-bottom: 5px; font-size: 10px; }
        .legend-color {
          display: inline-flex; align-items: center; justify-content: center;
          width: 18px; height: 18px; color: #fff; font-weight: bold;
          border-radius: 3px; margin-right: 6px; font-size: 10px; flex-shrink: 0;
        }
        .legend-color.correct { background: #6aaa64; }
        .legend-color.present { background: #c9b458; }
        .legend-color.absent { background: #787c7e; }
        #ovn-word-board { display: flex; flex-direction: column; gap: 5px; align-items: center; margin: 0 auto 15px auto; }
        .ovn-word-row { display: flex; gap: 5px; }
        .ovn-word-tile {
          width: 44px; height: 44px; border: 2px solid #d3d6da;
          display: flex; align-items: center; justify-content: center;
          font-size: 18px; font-weight: bold; color: #111; background: #fff;
          text-transform: uppercase; border-radius: 4px;
          transition: transform 0.3s ease, border-color 0.2s ease;
          position: relative; cursor: pointer;
        }
        .ovn-word-tile.filled { border-color: #878a8c; transform: scale(1.05); }
        .ovn-word-tile.selected { border-color: #5b72dc; box-shadow: 0 0 4px rgba(91, 114, 220, 0.4); }
        .ovn-word-tile.selected:empty::after {
          content: ''; position: absolute; width: 2px; height: 22px;
          background-color: #333; animation: ovnBlink 1s step-end infinite;
        }
        @keyframes ovnBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
        .ovn-word-tile.correct { background: #6aaa64 !important; color: #fff !important; border-color: #6aaa64 !important; }
        .ovn-word-tile.present { background: #c9b458 !important; color: #fff !important; border-color: #c9b458 !important; }
        .ovn-word-tile.absent { background: #787c7e !important; color: #fff !important; border-color: #787c7e !important; }
        #ovn-word-message {
          margin: 0 auto 12px auto; font-size: 11px; font-weight: 600; color: #333;
          min-height: 18px; background: #fff; max-width: 240px; padding: 4px;
          border-radius: 4px; box-shadow: inset 0 1px 2px rgba(0,0,0,0.05);
        }
        #ovn-word-keyboard { max-width: 340px; margin: 0 auto; }
        .ovn-kb-row { display: flex; justify-content: center; margin-bottom: 5px; touch-action: manipulation; }
        .ovn-kb-spacer { flex: 0.5; }
        .ovn-key {
          font-family: inherit; background: #d3d6da; color: #111; font-weight: bold;
          font-size: 10px; border: none; padding: 0; height: 36px; flex: 1;
          margin: 0 2px; border-radius: 4px; cursor: pointer;
          display: flex; align-items: center; justify-content: center; transition: background 0.2s;
        }
        .ovn-key.wide { flex: 1.5; font-size: 9px; }
        .ovn-key:hover { background: #b8b8b8; }
        .ovn-key.correct { background: #6aaa64 !important; color: #fff !important; }
        .ovn-key.present { background: #c9b458 !important; color: #fff !important; }
        .ovn-key.absent { background: #787c7e !important; color: #fff !important; }

        /* ===== 2. DAILY WORD SEARCH ===== */
        #ovn-ws-wrapper {
          max-width: 800px; margin: 0 auto; text-align: center; background: #f4f7f9;
          padding: 25px 20px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);
          user-select: none;
        }
        .ovn-ws-header h2 { font-family: 'Merriweather', Georgia, serif; font-size: 26px; color: #111; margin: 0 0 5px 0; }
        #ovn-ws-date { color: #5b72dc; font-weight: 600; font-size: 14px; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 1px; }
        .ovn-ws-instructions {
          background: #eef2f6; color: #444; font-size: 14px; padding: 10px 15px;
          border-radius: 6px; margin: 0 auto 25px auto; max-width: 500px; border: 1px solid #dce4ec;
        }
        .ovn-ws-instructions strong { color: #111; }
        .ovn-ws-layout { display: flex; gap: 25px; justify-content: center; align-items: flex-start; flex-wrap: wrap; }
        #ovn-ws-grid {
          display: grid; grid-template-columns: repeat(15, 1fr); gap: 2px;
          width: 100%; max-width: 480px; background: #fff; padding: 10px;
          border-radius: 6px; border: 2px solid #ccc; box-shadow: inset 0 1px 3px rgba(0,0,0,0.05);
        }
        .ovn-ws-cell {
          aspect-ratio: 1; width: 100%; display: flex; align-items: center; justify-content: center;
          font-size: 15px; font-weight: bold; color: #222; background: #f8f9fa;
          border-radius: 3px; cursor: pointer; transition: background 0.15s, color 0.15s;
          min-width: 0; min-height: 0; overflow: hidden; line-height: 1;
        }
        .ovn-ws-cell:hover { background: #e2e8f0; }
        .ovn-ws-cell.selected { background: #cbd5e1 !important; color: #111 !important; }
        .ovn-ws-cell.found { background: #6aaa64 !important; color: #fff !important; }
        .ovn-ws-sidebar {
          background: #fff; padding: 15px; border-radius: 6px; border: 1px solid #e0e0e0;
          min-width: 180px; text-align: left; flex: 1; max-width: 250px;
        }
        .ovn-ws-sidebar h3 {
          font-size: 13px; font-weight: 700; text-transform: uppercase; color: #555;
          margin: 0 0 10px 0; border-bottom: 1px solid #eaeaea; padding-bottom: 5px; text-align: center;
        }
        #ovn-ws-words { display: grid; grid-template-columns: 1fr; gap: 6px; }
        .ovn-ws-word-item { font-size: 14px; font-weight: 600; color: #333; padding: 2px 6px; border-radius: 3px; transition: all 0.2s; }
        .ovn-ws-word-item.found { text-decoration: line-through; color: #888; background: #eef2f6; }
        #ovn-ws-message { margin: 20px 0 15px 0; font-size: 14px; font-weight: 600; color: #444; min-height: 20px; }
        .ovn-ws-controls { display: flex; justify-content: center; gap: 10px; }
        @media (max-width: 600px) {
          #ovn-ws-wrapper { padding: 20px 8px; }
          #ovn-ws-words { grid-template-columns: 1fr 1fr; }
          .ovn-ws-sidebar { max-width: 100%; }
          .ovn-ws-cell { font-size: 10px; border-radius: 2px; }
          #ovn-ws-grid { gap: 1px; padding: 4px; border-width: 1px; }
        }

        /* ===== 3. DAILY WORD SCRAMBLE ===== */
        #ovn-scramble-wrapper {
          max-width: 500px; margin: 0 auto; text-align: center; background: #f4f7f9;
          padding: 25px 20px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);
        }
        .ovn-scramble-header h2 { font-family: 'Merriweather', Georgia, serif; font-size: 26px; color: #111; margin: 0 0 5px 0; }
        #ovn-scramble-date { color: #5b72dc; font-weight: 600; font-size: 14px; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 1px; }
        .ovn-scramble-instructions { color: #555; font-size: 14px; margin: 0 auto 25px auto; }
        #ovn-scramble-board { display: flex; flex-direction: column; gap: 15px; margin-bottom: 20px; }
        .ovn-scramble-row {
          display: flex; align-items: center; justify-content: space-between;
          background: #fff; padding: 15px; border-radius: 6px; border: 1px solid #e0e0e0; gap: 15px;
        }
        .ovn-jumbled-word { font-size: 20px; font-weight: 700; color: #222; letter-spacing: 3px; text-transform: uppercase; flex: 1; text-align: left; }
        .ovn-scramble-input {
          flex: 1; padding: 10px; font-size: 16px; font-weight: 600; text-align: center;
          text-transform: uppercase; border: 2px solid #ccc; border-radius: 4px; outline: none; transition: all 0.2s;
        }
        .ovn-scramble-input:focus { border-color: #5b72dc; }
        .ovn-scramble-input.correct { background: #e6ffed; border-color: #28a745; color: #155724; }
        .ovn-scramble-input.incorrect { background: #ffe6e6; border-color: #dc3545; color: #721c24; }
        #ovn-scramble-message { margin: 15px 0; font-size: 14px; font-weight: 600; color: #444; min-height: 20px; }
        .ovn-scramble-controls { display: flex; justify-content: center; gap: 10px; }
        @media (max-width: 480px) {
          .ovn-scramble-row { flex-direction: column; gap: 10px; text-align: center; }
          .ovn-jumbled-word { text-align: center; font-size: 22px; }
          .ovn-scramble-input { width: 100%; }
        }

        /* ===== 4. DAILY SUDOKU ===== */
        #ovn-sudoku-wrapper {
          max-width: 500px; margin: 0 auto; text-align: center; background: #f4f7f9;
          padding: 25px 20px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);
        }
        .ovn-sudoku-header h2 { font-family: 'Merriweather', Georgia, serif; font-size: 26px; color: #111; margin: 0 0 5px 0; }
        #ovn-sudoku-date { color: #5b72dc; font-weight: 600; font-size: 14px; margin: 0 0 20px 0; text-transform: uppercase; letter-spacing: 1px; }
        #ovn-sudoku-board {
          display: grid; grid-template-columns: repeat(9, 1fr); width: 100%; max-width: 420px;
          margin: 0 auto; border: 3px solid #111; background: #fff;
        }
        .ovn-sudoku-cell {
          aspect-ratio: 1; width: 100%; text-align: center; font-size: 22px;
          font-family: -apple-system, sans-serif; outline: none; margin: 0; padding: 0; color: #111;
          border-radius: 0; border-top: none; border-left: none;
          border-right: 1px solid #ccc; border-bottom: 1px solid #ccc;
          -moz-appearance: textfield;
        }
        .ovn-sudoku-cell::-webkit-outer-spin-button,
        .ovn-sudoku-cell::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .border-thick-r { border-right: 2px solid #111 !important; }
        .border-thick-b { border-bottom: 2px solid #111 !important; }
        .border-none-r { border-right: none !important; }
        .border-none-b { border-bottom: none !important; }
        .cell-given { background: #e9ecef; font-weight: 700; color: #222; }
        .cell-input { background: #fff; color: #5b72dc; font-weight: 600; cursor: pointer; transition: background 0.2s; }
        .cell-input:focus { background: #e6f0ff; }
        .cell-error { background: #ffe6e6 !important; color: #b22222 !important; }
        .ovn-sudoku-controls { margin-top: 25px; display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
        #ovn-sudoku-message { margin-top: 15px; font-size: 13px; color: #555; min-height: 20px; }
        @media (max-width: 480px) { .ovn-sudoku-cell { font-size: 18px; } }

        /* ===== 5. WORD FINDER TOOL ===== */
        #ovn-finder-wrapper {
          max-width: 550px; margin: 0 auto; text-align: center; background: #f4f7f9;
          padding: 25px 20px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);
        }
        .ovn-finder-header h2 { font-family: 'Merriweather', Georgia, serif; font-size: 26px; color: #111; margin: 0 0 5px 0; }
        .ovn-finder-header p { color: #555; font-size: 13px; margin: 0 0 20px 0; }
        .ovn-finder-input-area { display: flex; gap: 10px; margin-bottom: 20px; }
        #ovn-finder-query {
          flex: 1; padding: 12px 15px; font-size: 18px; font-weight: 600;
          border: 2px solid #ccc; border-radius: 4px; outline: none;
          text-transform: lowercase; transition: border-color 0.2s;
        }
        #ovn-finder-query:focus { border-color: #5b72dc; background: #fff; }
        #ovn-finder-results {
          background: #fff; border: 1px solid #e0e0e0; border-radius: 6px;
          padding: 15px; min-height: 180px; max-height: 400px; overflow-y: auto; text-align: left;
        }
        .ovn-finder-placeholder { color: #777; font-style: italic; text-align: center; margin-top: 60px; }
        .ovn-results-group { margin-bottom: 12px; }
        .ovn-results-group-title {
          font-size: 12px; font-weight: 700; text-transform: uppercase; color: #5b72dc;
          border-bottom: 1px solid #eaeaea; padding-bottom: 3px; margin-bottom: 6px;
        }
        .ovn-results-list { display: flex; flex-wrap: wrap; gap: 6px; }
        .ovn-word-pill {
          background: #f4f7f9; border: 1px solid #d0d0d0; padding: 3px 8px;
          font-size: 14px; font-weight: 600; border-radius: 4px; color: #222;
        }
      `;
      document.head.appendChild(style);
    }

    // Inject Hub + All 5 Game Panels
    root.innerHTML = `
      <!-- HUB FRONT SCREEN -->
      <div id="ovn-hub-home">
        <div class="ovn-hub-header">
          <h2>Daily Brain Teasers</h2>
          <p>Select a game below. All puzzles update automatically every night at midnight.</p>
        </div>

        <div class="ovn-hub-grid">
          <button type="button" class="ovn-game-tile" data-game="word-guess">
            <div class="ovn-tile-graphic">
              <svg width="80" height="80" viewBox="0 0 100 100">
                <rect x="10" y="30" width="22" height="22" rx="4" fill="#6aaa64"/>
                <rect x="39" y="30" width="22" height="22" rx="4" fill="#c9b458"/>
                <rect x="68" y="30" width="22" height="22" rx="4" fill="#787c7e"/>
                <text x="21" y="46" font-family="sans-serif" font-weight="bold" font-size="14" text-anchor="middle" fill="#fff">W</text>
                <text x="50" y="46" font-family="sans-serif" font-weight="bold" font-size="14" text-anchor="middle" fill="#fff">O</text>
                <text x="79" y="46" font-family="sans-serif" font-weight="bold" font-size="14" text-anchor="middle" fill="#fff">R</text>
              </svg>
            </div>
            <h3>Word Guess</h3>
            <p>Guess the hidden 5-letter word in six tries using color clues.</p>
          </button>

          <button type="button" class="ovn-game-tile" data-game="word-search">
            <div class="ovn-tile-graphic">
              <svg width="80" height="80" viewBox="0 0 100 100">
                <rect x="15" y="40" width="70" height="20" rx="10" fill="#cbd5e1" opacity="0.8"/>
                <text x="20" y="25" font-family="monospace" font-weight="bold" font-size="14" fill="#222">N</text>
                <text x="45" y="25" font-family="monospace" font-weight="bold" font-size="14" fill="#222">E</text>
                <text x="70" y="25" font-family="monospace" font-weight="bold" font-size="14" fill="#222">W</text>
                <text x="20" y="55" font-family="monospace" font-weight="bold" font-size="14" fill="#111">O</text>
                <text x="45" y="55" font-family="monospace" font-weight="bold" font-size="14" fill="#111">V</text>
                <text x="70" y="55" font-family="monospace" font-weight="bold" font-size="14" fill="#111">N</text>
                <text x="20" y="85" font-family="monospace" font-weight="bold" font-size="14" fill="#222">S</text>
                <text x="45" y="85" font-family="monospace" font-weight="bold" font-size="14" fill="#222">U</text>
                <text x="70" y="85" font-family="monospace" font-weight="bold" font-size="14" fill="#222">N</text>
              </svg>
            </div>
            <h3>Word Search</h3>
            <p>Find the 10 hidden words in our rotating daily themed grid.</p>
          </button>

          <button type="button" class="ovn-game-tile" data-game="word-scramble">
            <div class="ovn-tile-graphic">
              <svg width="80" height="80" viewBox="0 0 100 100">
                <rect x="15" y="15" width="20" height="20" rx="3" fill="#f4f7f9" stroke="#ccc" stroke-width="2" transform="rotate(-15 25 25)"/>
                <text x="25" y="30" font-family="sans-serif" font-weight="bold" font-size="14" text-anchor="middle" fill="#5b72dc" transform="rotate(-15 25 25)">T</text>
                <rect x="45" y="20" width="20" height="20" rx="3" fill="#f4f7f9" stroke="#ccc" stroke-width="2" transform="rotate(10 55 30)"/>
                <text x="55" y="35" font-family="sans-serif" font-weight="bold" font-size="14" text-anchor="middle" fill="#5b72dc" transform="rotate(10 55 30)">A</text>
                <rect x="70" y="10" width="20" height="20" rx="3" fill="#f4f7f9" stroke="#ccc" stroke-width="2" transform="rotate(-5 80 20)"/>
                <text x="80" y="25" font-family="sans-serif" font-weight="bold" font-size="14" text-anchor="middle" fill="#5b72dc" transform="rotate(-5 80 20)">E</text>
                <path d="M 50 55 L 50 75 M 40 65 L 50 75 L 60 65" fill="none" stroke="#888" stroke-width="2"/>
                <line x1="20" y1="85" x2="80" y2="85" stroke="#222" stroke-width="3"/>
              </svg>
            </div>
            <h3>Word Scramble</h3>
            <p>Untangle the jumbled letters to reveal today's hidden words.</p>
          </button>

          <button type="button" class="ovn-game-tile" data-game="sudoku">
            <div class="ovn-tile-graphic">
              <svg width="80" height="80" viewBox="0 0 100 100">
                <rect x="10" y="10" width="80" height="80" fill="none" stroke="#222" stroke-width="4"/>
                <line x1="36.6" y1="10" x2="36.6" y2="90" stroke="#222" stroke-width="2"/>
                <line x1="63.3" y1="10" x2="63.3" y2="90" stroke="#222" stroke-width="2"/>
                <line x1="10" y1="36.6" x2="90" y2="36.6" stroke="#222" stroke-width="2"/>
                <line x1="10" y1="63.3" x2="90" y2="63.3" stroke="#222" stroke-width="2"/>
                <text x="23" y="30" font-family="sans-serif" font-weight="bold" font-size="16" text-anchor="middle" fill="#5b72dc">5</text>
                <text x="76" y="57" font-family="sans-serif" font-weight="bold" font-size="16" text-anchor="middle" fill="#222">9</text>
                <text x="23" y="83" font-family="sans-serif" font-weight="bold" font-size="16" text-anchor="middle" fill="#222">1</text>
              </svg>
            </div>
            <h3>Daily Sudoku</h3>
            <p>The classic logic and numbers puzzle. Fill the grid 1 through 9.</p>
          </button>

          <button type="button" class="ovn-game-tile" data-game="word-finder">
            <div class="ovn-tile-graphic">
              <svg width="80" height="80" viewBox="0 0 100 100">
                <circle cx="45" cy="45" r="20" fill="none" stroke="#5b72dc" stroke-width="6"/>
                <line x1="59" y1="59" x2="75" y2="75" stroke="#5b72dc" stroke-width="6" stroke-linecap="round"/>
                <text x="35" y="35" font-family="sans-serif" font-weight="bold" font-size="12" fill="#777">a</text>
                <text x="55" y="50" font-family="sans-serif" font-weight="bold" font-size="14" fill="#222">e</text>
                <text x="25" y="65" font-family="sans-serif" font-weight="bold" font-size="16" fill="#444">r</text>
              </svg>
            </div>
            <h3>Word Finder Tool</h3>
            <p>Stuck on an anagram? Enter your letters to find matching words.</p>
          </button>
        </div>
      </div>

      <!-- ACTIVE GAME VIEWPORT -->
      <div id="ovn-game-stage" hidden>
        <div class="ovn-game-back-bar">
          <button type="button" class="ovn-game-back-btn" id="ovn-game-back-btn">&larr; Back to All Games</button>
        </div>

        <!-- PANEL 1: WORD GUESS -->
        <div id="ovn-panel-word-guess" class="ovn-game-panel" hidden>
          <div id="ovn-word-wrapper">
            <div class="ovn-word-header">
              <h2>The Daily Word Guess</h2>
              <p id="ovn-word-date"></p>
            </div>
            <div class="ovn-word-instructions">
              <p><strong>How to play:</strong> Guess the 5-letter word in 6 tries. <strong>Press ENTER when you are ready to submit your guess.</strong> After each guess, the tile colors will change to show how close you are:</p>
              <ul class="ovn-color-legend">
                <li><span class="legend-color correct">W</span> Right letter, right spot.</li>
                <li><span class="legend-color present">O</span> Right letter, wrong spot.</li>
                <li><span class="legend-color absent">R</span> Letter is not in the word.</li>
              </ul>
            </div>
            <div id="ovn-word-board"></div>
            <div id="ovn-word-message">Ready? Start typing!</div>
            <div id="ovn-word-keyboard">
              <div class="ovn-kb-row">
                <button type="button" class="ovn-key" data-key="Q">Q</button>
                <button type="button" class="ovn-key" data-key="W">W</button>
                <button type="button" class="ovn-key" data-key="E">E</button>
                <button type="button" class="ovn-key" data-key="R">R</button>
                <button type="button" class="ovn-key" data-key="T">T</button>
                <button type="button" class="ovn-key" data-key="Y">Y</button>
                <button type="button" class="ovn-key" data-key="U">U</button>
                <button type="button" class="ovn-key" data-key="I">I</button>
                <button type="button" class="ovn-key" data-key="O">O</button>
                <button type="button" class="ovn-key" data-key="P">P</button>
              </div>
              <div class="ovn-kb-row">
                <div class="ovn-kb-spacer"></div>
                <button type="button" class="ovn-key" data-key="A">A</button>
                <button type="button" class="ovn-key" data-key="S">S</button>
                <button type="button" class="ovn-key" data-key="D">D</button>
                <button type="button" class="ovn-key" data-key="F">F</button>
                <button type="button" class="ovn-key" data-key="G">G</button>
                <button type="button" class="ovn-key" data-key="H">H</button>
                <button type="button" class="ovn-key" data-key="J">J</button>
                <button type="button" class="ovn-key" data-key="K">K</button>
                <button type="button" class="ovn-key" data-key="L">L</button>
                <div class="ovn-kb-spacer"></div>
              </div>
              <div class="ovn-kb-row">
                <button type="button" class="ovn-key wide" data-key="ENTER">ENTER</button>
                <button type="button" class="ovn-key" data-key="Z">Z</button>
                <button type="button" class="ovn-key" data-key="X">X</button>
                <button type="button" class="ovn-key" data-key="C">C</button>
                <button type="button" class="ovn-key" data-key="V">V</button>
                <button type="button" class="ovn-key" data-key="B">B</button>
                <button type="button" class="ovn-key" data-key="N">N</button>
                <button type="button" class="ovn-key" data-key="M">M</button>
                <button type="button" class="ovn-key wide" data-key="BACK">&#9003;</button>
              </div>
            </div>
          </div>
        </div>

        <!-- PANEL 2: WORD SEARCH -->
        <div id="ovn-panel-word-search" class="ovn-game-panel" hidden>
          <div id="ovn-ws-wrapper">
            <div class="ovn-ws-header">
              <h2>The Daily Word Search</h2>
              <p id="ovn-ws-date"></p>
              <p class="ovn-ws-instructions"><strong>How to play:</strong> Click and drag your mouse (or swipe your finger on a touch screen) across the letters to highlight and select the hidden words.</p>
            </div>
            <div class="ovn-ws-layout">
              <div id="ovn-ws-grid"></div>
              <div class="ovn-ws-sidebar">
                <h3>Find These Words</h3>
                <div id="ovn-ws-words"></div>
              </div>
            </div>
            <div id="ovn-ws-message">Ready? Start searching!</div>
            <div class="ovn-ws-controls">
              <button type="button" class="ovn-btn outline" id="ovn-ws-reset">Reset</button>
              <button type="button" class="ovn-btn outline" id="ovn-ws-reveal">Reveal All</button>
            </div>
          </div>
        </div>

        <!-- PANEL 3: WORD SCRAMBLE -->
        <div id="ovn-panel-word-scramble" class="ovn-game-panel" hidden>
          <div id="ovn-scramble-wrapper">
            <div class="ovn-scramble-header">
              <h2>The Daily Word Scramble</h2>
              <p id="ovn-scramble-date"></p>
              <p class="ovn-scramble-instructions">Unscramble the letters to reveal today's 5 hidden words.</p>
            </div>
            <div id="ovn-scramble-board"></div>
            <div id="ovn-scramble-message">Type your answers in the boxes above.</div>
            <div class="ovn-scramble-controls">
              <button type="button" class="ovn-btn" id="ovn-scramble-check">Check Answers</button>
              <button type="button" class="ovn-btn outline" id="ovn-scramble-reveal">Reveal All</button>
            </div>
          </div>
        </div>

        <!-- PANEL 4: DAILY SUDOKU -->
        <div id="ovn-panel-sudoku" class="ovn-game-panel" hidden>
          <div id="ovn-sudoku-wrapper">
            <div class="ovn-sudoku-header">
              <h2>The Daily Sudoku</h2>
              <p id="ovn-sudoku-date"></p>
            </div>
            <div id="ovn-sudoku-board"></div>
            <div class="ovn-sudoku-controls">
              <button type="button" class="ovn-btn" id="ovn-sudoku-check">Check Puzzle</button>
              <button type="button" class="ovn-btn outline" id="ovn-sudoku-clear">Clear</button>
              <button type="button" class="ovn-btn outline" id="ovn-sudoku-reveal">Give Up</button>
            </div>
            <div id="ovn-sudoku-message">Fill the grid so every row, column, and 3x3 box contains the digits 1-9.</div>
          </div>
        </div>

        <!-- PANEL 5: WORD FINDER TOOL -->
        <div id="ovn-panel-word-finder" class="ovn-game-panel" hidden>
          <div id="ovn-finder-wrapper">
            <div class="ovn-finder-header">
              <h2>OVN Word Finder</h2>
              <p>Type your letters below to find valid words. Use '?' for blank/wildcard tiles.</p>
            </div>
            <div class="ovn-finder-input-area">
              <input type="text" id="ovn-finder-query" placeholder="Enter letters (e.g. rsaet)" autocomplete="off" maxlength="15" />
              <button type="button" id="ovn-find-btn" class="ovn-btn" disabled>Loading...</button>
            </div>
            <div id="ovn-finder-results">
              <div class="ovn-finder-placeholder">Downloading full dictionary...</div>
            </div>
          </div>
        </div>
      </div>
    `;

    // ===== ROUTING & VIEW SWITCHING =====
    const hubHome = document.getElementById("ovn-hub-home");
    const gameStage = document.getElementById("ovn-game-stage");
    const backBtn = document.getElementById("ovn-game-back-btn");
    const VALID_GAMES = ["word-guess", "word-search", "word-scramble", "sudoku", "word-finder"];
    let activeGame = null;
    const initialized = {};

    const today = new Date();
    const dateStr = today.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });
    const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));

    function openGame(gameId, updateHash) {
      if (VALID_GAMES.indexOf(gameId) === -1) {
        showHub(updateHash);
        return;
      }
      activeGame = gameId;
      hubHome.hidden = true;
      gameStage.hidden = false;

      VALID_GAMES.forEach((id) => {
        const panel = document.getElementById("ovn-panel-" + id);
        if (panel) panel.hidden = id !== gameId;
      });

      if (!initialized[gameId]) {
        initialized[gameId] = true;
        if (gameId === "word-guess") setupWordGuess();
        else if (gameId === "word-search") setupWordSearch();
        else if (gameId === "word-scramble") setupWordScramble();
        else if (gameId === "sudoku") setupSudoku();
        else if (gameId === "word-finder") setupWordFinder();
      }

      if (updateHash && window.location.hash !== "#" + gameId) {
        history.pushState(null, "", "#" + gameId);
      }
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function showHub(updateHash) {
      activeGame = null;
      gameStage.hidden = true;
      hubHome.hidden = false;
      VALID_GAMES.forEach((id) => {
        const panel = document.getElementById("ovn-panel-" + id);
        if (panel) panel.hidden = true;
      });
      if (updateHash && window.location.hash) {
        history.pushState(null, "", window.location.pathname + window.location.search);
      }
    }

    root.querySelectorAll(".ovn-game-tile").forEach((tile) => {
      tile.addEventListener("click", () => openGame(tile.dataset.game, true));
    });

    backBtn.addEventListener("click", () => showHub(true));

    window.addEventListener("hashchange", () => {
      const hashGame = window.location.hash.replace(/^#/, "");
      if (VALID_GAMES.indexOf(hashGame) !== -1) openGame(hashGame, false);
      else showHub(false);
    });

    // =========================================================================
    // 1. DAILY WORD GUESS
    // =========================================================================
    function setupWordGuess() {
      document.getElementById("ovn-word-date").innerText = dateStr;

      const words = [
        "APPLE", "BEACH", "CHAIR", "DANCE", "EARTH", "FRESH", "GRAPE", "HOUSE", "IMAGE", "JUICE",
        "KNIFE", "LEMON", "MUSIC", "NIGHT", "OCEAN", "PAPER", "QUEEN", "RIVER", "SMILE", "TRAIN",
        "VOICE", "WATER", "YOUTH", "ZEBRA", "BREAD", "CLOCK", "DRIVE", "PLANT", "SMILE", "TIGER",
        "BRICK", "CLOUD", "FLAME", "GREEN", "HEART", "LIGHT", "MONEY", "PAPER", "RADIO", "STONE",
        "TABLE", "WINDY", "WORLD", "TRAIL", "SPACE", "PEACE", "MAGIC", "LAUGH", "HORSE", "FIELD",
        "FIELD", "STORM", "POWER", "PLANT", "PAINT", "NORTH", "SOUTH", "EASTY", "WESTS", "PILOT"
      ];

      const wordIndex = (today.getFullYear() * 365 + dayOfYear) % words.length;
      const SECRET_WORD = words[wordIndex];

      let currentRowLetters = ["", "", "", "", ""];
      let activeCol = 0;
      let guesses = [];
      let isGameOver = false;

      const board = document.getElementById("ovn-word-board");
      for (let r = 0; r < 6; r++) {
        const row = document.createElement("div");
        row.className = "ovn-word-row";
        row.id = `ovn-row-${r}`;
        for (let c = 0; c < 5; c++) {
          const tile = document.createElement("div");
          tile.className = "ovn-word-tile";
          tile.id = `ovn-tile-${r}-${c}`;
          row.appendChild(tile);
        }
        board.appendChild(row);
      }

      board.addEventListener("click", (e) => {
        if (isGameOver) return;
        const tile = e.target.closest(".ovn-word-tile");
        if (!tile) return;
        const parts = tile.id.split("-");
        const r = parseInt(parts[2], 10);
        const c = parseInt(parts[3], 10);
        if (r === guesses.length) {
          activeCol = c;
          updateBoard();
        }
      });

      function updateBoard() {
        const activeRow = guesses.length;
        if (activeRow > 5) return;
        for (let c = 0; c < 5; c++) {
          const tile = document.getElementById(`ovn-tile-${activeRow}-${c}`);
          if (!tile) continue;
          const letter = currentRowLetters[c];
          tile.innerText = letter;
          tile.classList.toggle("filled", letter !== "");
          tile.classList.toggle("selected", c === activeCol && !isGameOver);
        }
      }

      function showMessage(msg) {
        document.getElementById("ovn-word-message").innerText = msg;
      }

      function clearMessage() {
        if (!isGameOver) showMessage("Ready? Start typing!");
      }

      function submitGuess(guess) {
        const activeRow = guesses.length;
        const secretChars = SECRET_WORD.split("");
        const guessChars = guess.split("");
        const statuses = Array(5).fill("absent");

        for (let i = 0; i < 5; i++) {
          if (guessChars[i] === secretChars[i]) {
            statuses[i] = "correct";
            secretChars[i] = null;
            guessChars[i] = null;
          }
        }
        for (let i = 0; i < 5; i++) {
          if (guessChars[i] !== null) {
            const secretIdx = secretChars.indexOf(guessChars[i]);
            if (secretIdx !== -1) {
              statuses[i] = "present";
              secretChars[secretIdx] = null;
            }
          }
        }

        for (let i = 0; i < 5; i++) {
          const tile = document.getElementById(`ovn-tile-${activeRow}-${i}`);
          tile.classList.remove("selected");
          tile.classList.add(statuses[i]);
          const keyBtn = document.querySelector(`#ovn-word-keyboard .ovn-key[data-key="${guess[i]}"]`);
          if (keyBtn) {
            if (statuses[i] === "correct") keyBtn.className = "ovn-key correct";
            else if (statuses[i] === "present" && !keyBtn.classList.contains("correct")) keyBtn.className = "ovn-key present";
            else if (statuses[i] === "absent" && !keyBtn.classList.contains("correct") && !keyBtn.classList.contains("present")) keyBtn.className = "ovn-key absent";
          }
        }

        guesses.push(guess);
        if (guess === SECRET_WORD) {
          showMessage("Genius! You solved today's word.");
          isGameOver = true;
          return;
        }
        if (guesses.length === 6) {
          showMessage(`Game Over! The word was: ${SECRET_WORD}`);
          isGameOver = true;
          return;
        }
        currentRowLetters = ["", "", "", "", ""];
        activeCol = 0;
        updateBoard();
      }

      function handleKey(key) {
        if (isGameOver) return;
        if (key === "ENTER") {
          const guess = currentRowLetters.join("");
          if (guess.length < 5 || currentRowLetters.includes("")) {
            showMessage("Not enough letters");
            return;
          }
          submitGuess(guess);
        } else if (key === "BACK") {
          if (currentRowLetters[activeCol] !== "") currentRowLetters[activeCol] = "";
          else if (activeCol > 0) {
            activeCol--;
            currentRowLetters[activeCol] = "";
          }
          updateBoard();
          clearMessage();
        } else if (/^[A-Z]$/.test(key)) {
          currentRowLetters[activeCol] = key;
          if (activeCol < 4) activeCol++;
          updateBoard();
          clearMessage();
        }
      }

      document.querySelectorAll("#ovn-word-keyboard .ovn-key").forEach((btn) => {
        btn.addEventListener("click", () => handleKey(btn.getAttribute("data-key")));
      });

      document.addEventListener("keydown", (e) => {
        if (activeGame !== "word-guess") return;
        if (e.key === "Enter") handleKey("ENTER");
        else if (e.key === "Backspace") handleKey("BACK");
        else {
          const key = e.key.toUpperCase();
          if (/^[A-Z]$/.test(key)) handleKey(key);
        }
      });

      updateBoard();
    }

    // =========================================================================
    // 2. DAILY WORD SEARCH
    // =========================================================================
    function setupWordSearch() {
      document.getElementById("ovn-ws-date").innerText = dateStr;

      const wordThemes = [
        ["VALLEY", "LIBERTY", "RIVER", "ALPINE", "SUMMER", "MOUNTAIN", "TRAIL", "CABIN", "HIKING", "FOREST"],
        ["WEATHER", "RADAR", "STORM", "CLOUDS", "WIND", "RAIN", "SNOW", "CLIMATE", "FORECAST", "BAROMETER"],
        ["NEWS", "PAPER", "EDITOR", "LOCAL", "STORY", "ARTICLE", "HEADLINE", "PRESS", "MEDIA", "JOURNAL"],
        ["HORSES", "PASTURE", "ALFALFA", "RANCH", "FIELD", "TRACTOR", "HARVEST", "BARN", "SADDLE", "FARMING"],
        ["COMMUNITY", "OGDEN", "UTAH", "CANYON", "SKIING", "RESORT", "LAKE", "RESERVOIR", "WILDLIFE", "SCENIC"]
      ];

      const themeIndex = (today.getFullYear() * 365 + dayOfYear) % wordThemes.length;
      const wordsToFind = wordThemes[themeIndex];

      function seededRandom(s) {
        return function () {
          s = (s * 9301 + 49297) % 233280;
          return s / 233280;
        };
      }

      const rng = seededRandom(today.getFullYear() * 1000 + dayOfYear);
      const GRID_SIZE = 15;
      const grid = Array(GRID_SIZE).fill().map(() => Array(GRID_SIZE).fill(""));
      const placedWords = [];
      let foundWordsCount = 0;

      const directions = [
        { r: 0, c: 1 },
        { r: 1, c: 0 },
        { r: 1, c: 1 }
      ];

      const sortedWords = [...wordsToFind].sort((a, b) => b.length - a.length);
      for (const word of sortedWords) {
        let placed = false;
        let attempts = 0;
        while (!placed && attempts < 1000) {
          attempts++;
          const dir = directions[Math.floor(rng() * directions.length)];
          const row = Math.floor(rng() * GRID_SIZE);
          const col = Math.floor(rng() * GRID_SIZE);
          const endRow = row + dir.r * (word.length - 1);
          const endCol = col + dir.c * (word.length - 1);

          if (endRow >= 0 && endRow < GRID_SIZE && endCol >= 0 && endCol < GRID_SIZE) {
            let canPlace = true;
            for (let i = 0; i < word.length; i++) {
              const r = row + dir.r * i;
              const c = col + dir.c * i;
              if (grid[r][c] !== "" && grid[r][c] !== word[i]) {
                canPlace = false;
                break;
              }
            }
            if (canPlace) {
              const coords = [];
              for (let i = 0; i < word.length; i++) {
                const r = row + dir.r * i;
                const c = col + dir.c * i;
                grid[r][c] = word[i];
                coords.push({ r, c });
              }
              placedWords.push({ word, coords });
              placed = true;
            }
          }
        }
      }

      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (grid[r][c] === "") grid[r][c] = alphabet[Math.floor(rng() * alphabet.length)];
        }
      }

      const gridDiv = document.getElementById("ovn-ws-grid");
      const wordsDiv = document.getElementById("ovn-ws-words");

      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const cell = document.createElement("div");
          cell.className = "ovn-ws-cell";
          cell.innerText = grid[r][c];
          cell.dataset.r = r;
          cell.dataset.c = c;
          gridDiv.appendChild(cell);
        }
      }

      wordsToFind.forEach((word) => {
        const item = document.createElement("div");
        item.className = "ovn-ws-word-item";
        item.id = `ovn-word-${word}`;
        item.innerText = word;
        wordsDiv.appendChild(item);
      });

      let isMouseDown = false;
      let selectedCells = [];
      let startCell = null;

      function getCellFromElement(el) {
        if (!el || !el.classList.contains("ovn-ws-cell")) return null;
        return { r: parseInt(el.dataset.r, 10), c: parseInt(el.dataset.c, 10) };
      }

      function highlightSelection() {
        gridDiv.querySelectorAll(".ovn-ws-cell").forEach((cell) => {
          if (!cell.classList.contains("found")) cell.classList.remove("selected");
        });
        selectedCells.forEach((coord) => {
          const cell = gridDiv.querySelector(`.ovn-ws-cell[data-r='${coord.r}'][data-c='${coord.c}']`);
          if (cell && !cell.classList.contains("found")) cell.classList.add("selected");
        });
      }

      function clearSelection() {
        selectedCells = [];
        gridDiv.querySelectorAll(".ovn-ws-cell").forEach((cell) => {
          if (!cell.classList.contains("found")) cell.classList.remove("selected");
        });
      }

      function calculateLineSelection(currentCell) {
        if (!startCell) return;
        const dr = currentCell.r - startCell.r;
        const dc = currentCell.c - startCell.c;
        const absDr = Math.abs(dr);
        const absDc = Math.abs(dc);
        let dirR = 0, dirC = 0, steps = 0;

        if (absDr > absDc * 2) { dirR = Math.sign(dr); steps = absDr; }
        else if (absDc > absDr * 2) { dirC = Math.sign(dc); steps = absDc; }
        else { dirR = Math.sign(dr); dirC = Math.sign(dc); steps = Math.max(absDr, absDc); }

        selectedCells = [];
        for (let i = 0; i <= steps; i++) {
          const r = startCell.r + dirR * i;
          const c = startCell.c + dirC * i;
          if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) selectedCells.push({ r, c });
        }
        highlightSelection();
      }

      function checkSelectedWord() {
        if (selectedCells.length === 0) return;
        const formedWord = selectedCells.map((coord) => grid[coord.r][coord.c]).join("");
        const reversedWord = formedWord.split("").reverse().join("");
        const matched = placedWords.find((p) => p.word === formedWord || p.word === reversedWord);

        if (matched) {
          const wordItem = document.getElementById(`ovn-word-${matched.word}`);
          if (wordItem && !wordItem.classList.contains("found")) {
            wordItem.classList.add("found");
            matched.coords.forEach((coord) => {
              const cell = gridDiv.querySelector(`.ovn-ws-cell[data-r='${coord.r}'][data-c='${coord.c}']`);
              if (cell) {
                cell.classList.remove("selected");
                cell.classList.add("found");
              }
            });
            foundWordsCount++;
            if (foundWordsCount === wordsToFind.length) {
              document.getElementById("ovn-ws-message").innerHTML = "<strong style='color:#28a745'>Amazing! You found all the hidden words!</strong>";
            } else {
              document.getElementById("ovn-ws-message").innerText = `Great job! You found '${matched.word}'.`;
            }
          }
        }
      }

      gridDiv.addEventListener("mousedown", (e) => {
        const cellData = getCellFromElement(e.target);
        if (!cellData) return;
        isMouseDown = true;
        startCell = cellData;
        selectedCells = [cellData];
        highlightSelection();
      });

      gridDiv.addEventListener("mouseover", (e) => {
        if (!isMouseDown) return;
        const cellData = getCellFromElement(e.target);
        if (!cellData) return;
        calculateLineSelection(cellData);
      });

      window.addEventListener("mouseup", () => {
        if (!isMouseDown) return;
        isMouseDown = false;
        checkSelectedWord();
        clearSelection();
        startCell = null;
      });

      gridDiv.addEventListener("touchstart", (e) => {
        const touch = e.touches[0];
        const cellData = getCellFromElement(document.elementFromPoint(touch.clientX, touch.clientY));
        if (!cellData) return;
        isMouseDown = true;
        startCell = cellData;
        selectedCells = [cellData];
        highlightSelection();
        e.preventDefault();
      }, { passive: false });

      gridDiv.addEventListener("touchmove", (e) => {
        if (!isMouseDown) return;
        const touch = e.touches[0];
        const cellData = getCellFromElement(document.elementFromPoint(touch.clientX, touch.clientY));
        if (!cellData) return;
        calculateLineSelection(cellData);
        e.preventDefault();
      }, { passive: false });

      window.addEventListener("touchend", () => {
        if (!isMouseDown) return;
        isMouseDown = false;
        checkSelectedWord();
        clearSelection();
        startCell = null;
      });

      document.getElementById("ovn-ws-reset").addEventListener("click", () => {
        foundWordsCount = 0;
        document.getElementById("ovn-ws-message").innerText = "Ready? Start searching!";
        wordsToFind.forEach((word) => {
          const el = document.getElementById(`ovn-word-${word}`);
          if (el) el.classList.remove("found");
        });
        gridDiv.querySelectorAll(".ovn-ws-cell").forEach((cell) => cell.classList.remove("found", "selected"));
      });

      document.getElementById("ovn-ws-reveal").addEventListener("click", () => {
        placedWords.forEach((matched) => {
          const wordItem = document.getElementById(`ovn-word-${matched.word}`);
          if (wordItem) wordItem.classList.add("found");
          matched.coords.forEach((coord) => {
            const cell = gridDiv.querySelector(`.ovn-ws-cell[data-r='${coord.r}'][data-c='${coord.c}']`);
            if (cell) cell.classList.add("found");
          });
        });
        document.getElementById("ovn-ws-message").innerText = "All words revealed. Check back tomorrow for a new puzzle!";
      });
    }

    // =========================================================================
    // 3. DAILY WORD SCRAMBLE
    // =========================================================================
    function setupWordScramble() {
      document.getElementById("ovn-scramble-date").innerText = dateStr;

      let seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
      function random() {
        const x = Math.sin(seed++) * 10000;
        return x - Math.floor(x);
      }

      const dictionary = [
        "FARMER", "TRACTOR", "HARVEST", "WEATHER", "CANYON", "SUMMER", "ALPINE", "VALLEY",
        "NEWSPAPER", "EDITOR", "ARTICLE", "STORY", "LIBERTY", "OGDEN", "RIVER", "MOUNTAIN",
        "FOREST", "HIKING", "WILDLIFE", "PASTURE", "ALFALFA", "SADDLE", "GARDEN", "TOMATO",
        "WINTER", "SNOWFALL", "SKIING", "RESORT", "CATTLE", "HORSES", "BARN", "CABIN",
        "SUNSET", "CLOUDS", "STORM", "RAINBOW", "SPRING", "BLOSSOM", "MEADOW", "CREEK",
        "JOURNAL", "PRINTING", "PRESS", "LOCAL", "COMMUNITY", "FAMILY", "FRIENDS", "SCHOOL",
        "LIBRARY", "HISTORY", "MUSEUM", "TRAIL", "CAMPING", "FISHING", "LAKE", "RESERVOIR"
      ];

      const todaysWords = [];
      const tempDict = [...dictionary];
      for (let i = 0; i < 5; i++) {
        const idx = Math.floor(random() * tempDict.length);
        todaysWords.push(tempDict[idx]);
        tempDict.splice(idx, 1);
      }

      function scrambleWord(word) {
        const arr = word.split("");
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        const scrambled = arr.join("");
        if (scrambled === word && word.length > 1) return scrambleWord(word);
        return scrambled;
      }

      function checkScramble() {
        const inputs = document.querySelectorAll("#ovn-scramble-board .ovn-scramble-input");
        let allCorrect = true;
        let emptyCount = 0;

        inputs.forEach((input) => {
          const guess = input.value.trim().toUpperCase();
          const answer = input.dataset.answer;
          if (guess === "") {
            emptyCount++;
            input.classList.remove("correct", "incorrect");
          } else if (guess === answer) {
            input.classList.add("correct");
            input.classList.remove("incorrect");
            input.readOnly = true;
          } else {
            input.classList.add("incorrect");
            input.classList.remove("correct");
            allCorrect = false;
          }
        });

        const msgEl = document.getElementById("ovn-scramble-message");
        if (emptyCount === 5) msgEl.innerText = "Type your guesses in the boxes above.";
        else if (emptyCount > 0) msgEl.innerHTML = "<span style='color:#dc3545'>Keep going! Some boxes are still empty.</span>";
        else if (!allCorrect) msgEl.innerHTML = "<span style='color:#dc3545'>Not quite! Check the boxes highlighted in red.</span>";
        else msgEl.innerHTML = "<strong style='color:#28a745'>Perfect! You unscrambled all the words.</strong>";
      }

      const board = document.getElementById("ovn-scramble-board");
      todaysWords.forEach((word, index) => {
        const row = document.createElement("div");
        row.className = "ovn-scramble-row";

        const label = document.createElement("div");
        label.className = "ovn-jumbled-word";
        label.innerText = scrambleWord(word);

        const input = document.createElement("input");
        input.type = "text";
        input.className = "ovn-scramble-input";
        input.placeholder = "Answer";
        input.dataset.answer = word;
        input.id = `scramble-input-${index}`;

        input.addEventListener("input", function () {
          this.classList.remove("incorrect", "correct");
        });
        input.addEventListener("keypress", (e) => {
          if (e.key === "Enter") checkScramble();
        });

        row.appendChild(label);
        row.appendChild(input);
        board.appendChild(row);
      });

      document.getElementById("ovn-scramble-check").addEventListener("click", checkScramble);
      document.getElementById("ovn-scramble-reveal").addEventListener("click", () => {
        document.querySelectorAll("#ovn-scramble-board .ovn-scramble-input").forEach((input) => {
          input.value = input.dataset.answer;
          input.classList.add("correct");
          input.classList.remove("incorrect");
          input.readOnly = true;
        });
        document.getElementById("ovn-scramble-message").innerText = "All answers revealed. Come back tomorrow for a new puzzle!";
      });
    }

    // =========================================================================
    // 4. DAILY SUDOKU
    // =========================================================================
    function setupSudoku() {
      document.getElementById("ovn-sudoku-date").innerText = dateStr;

      let seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
      function random() {
        const x = Math.sin(seed++) * 10000;
        return x - Math.floor(x);
      }
      function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
      }

      const board = Array(9).fill().map(() => Array(9).fill(0));
      function isValid(grid, row, col, num) {
        for (let i = 0; i < 9; i++) {
          if (grid[row][i] === num || grid[i][col] === num) return false;
        }
        const startRow = Math.floor(row / 3) * 3;
        const startCol = Math.floor(col / 3) * 3;
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            if (grid[startRow + i][startCol + j] === num) return false;
          }
        }
        return true;
      }

      function fillBoard(grid) {
        for (let row = 0; row < 9; row++) {
          for (let col = 0; col < 9; col++) {
            if (grid[row][col] === 0) {
              const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
              shuffle(nums);
              for (const num of nums) {
                if (isValid(grid, row, col, num)) {
                  grid[row][col] = num;
                  if (fillBoard(grid)) return true;
                  grid[row][col] = 0;
                }
              }
              return false;
            }
          }
        }
        return true;
      }

      fillBoard(board);

      const puzzle = board.map((row) => [...row]);
      let cellsToRemove = 45;
      while (cellsToRemove > 0) {
        const r = Math.floor(random() * 9);
        const c = Math.floor(random() * 9);
        if (puzzle[r][c] !== 0) {
          puzzle[r][c] = 0;
          cellsToRemove--;
        }
      }

      const boardDiv = document.getElementById("ovn-sudoku-board");
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const val = puzzle[r][c];
          const input = document.createElement("input");
          input.type = "text";
          input.inputMode = "numeric";
          input.pattern = "[1-9]*";
          input.className = "ovn-sudoku-cell";
          if (c === 2 || c === 5) input.classList.add("border-thick-r");
          else if (c === 8) input.classList.add("border-none-r");
          if (r === 2 || r === 5) input.classList.add("border-thick-b");
          else if (r === 8) input.classList.add("border-none-b");
          input.dataset.r = r;
          input.dataset.c = c;

          if (val !== 0) {
            input.value = val;
            input.readOnly = true;
            input.classList.add("cell-given");
          } else {
            input.classList.add("cell-input");
            input.addEventListener("input", function () {
              this.value = this.value.replace(/[^1-9]/g, "");
              if (this.value.length > 1) this.value = this.value.slice(-1);
              this.classList.remove("cell-error");
            });
          }
          boardDiv.appendChild(input);
        }
      }

      document.getElementById("ovn-sudoku-check").addEventListener("click", () => {
        const inputs = boardDiv.querySelectorAll(".ovn-sudoku-cell");
        const currentGrid = Array(9).fill().map(() => Array(9).fill(0));
        let isFull = true;

        inputs.forEach((input) => {
          const r = parseInt(input.dataset.r, 10);
          const c = parseInt(input.dataset.c, 10);
          const val = parseInt(input.value, 10);
          if (isNaN(val) || val === 0) isFull = false;
          else currentGrid[r][c] = val;
        });

        const msgEl = document.getElementById("ovn-sudoku-message");
        if (!isFull) {
          msgEl.innerHTML = "<span style='color:#b22222'>The grid is not completely filled yet.</span>";
          return;
        }

        let hasError = false;
        inputs.forEach((input) => {
          if (input.classList.contains("cell-given")) return;
          const r = parseInt(input.dataset.r, 10);
          const c = parseInt(input.dataset.c, 10);
          const val = parseInt(input.value, 10);
          currentGrid[r][c] = 0;
          if (!isValid(currentGrid, r, c, val)) {
            input.classList.add("cell-error");
            hasError = true;
          } else {
            input.classList.remove("cell-error");
          }
          currentGrid[r][c] = val;
        });

        if (hasError) {
          msgEl.innerHTML = "<span style='color:#b22222'>Some numbers are incorrect (highlighted red). Keep trying!</span>";
        } else {
          msgEl.innerHTML = "<strong style='color:#28a745'>Perfect! You solved today's puzzle.</strong>";
          inputs.forEach((input) => { input.readOnly = true; });
        }
      });

      document.getElementById("ovn-sudoku-clear").addEventListener("click", () => {
        boardDiv.querySelectorAll(".cell-input").forEach((input) => {
          input.value = "";
          input.classList.remove("cell-error");
          input.readOnly = false;
        });
        document.getElementById("ovn-sudoku-message").innerHTML = "Fill the grid so every row, column, and 3x3 box contains the digits 1-9.";
      });

      document.getElementById("ovn-sudoku-reveal").addEventListener("click", () => {
        boardDiv.querySelectorAll(".cell-input").forEach((input) => {
          input.value = board[input.dataset.r][input.dataset.c];
          input.classList.remove("cell-error");
          input.readOnly = true;
        });
        document.getElementById("ovn-sudoku-message").innerHTML = "Solution revealed. Check back tomorrow for a new puzzle!";
      });
    }

    // =========================================================================
    // 5. WORD FINDER TOOL (LAZY-LOADS DICTIONARY ON FIRST OPEN)
    // =========================================================================
    function setupWordFinder() {
      let dictionary = [];
      const findBtn = document.getElementById("ovn-find-btn");
      const resultsDiv = document.getElementById("ovn-finder-results");
      const inputField = document.getElementById("ovn-finder-query");

      const DICT_URLS = [
        "https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt",
        "https://cdn.jsdelivr.net/gh/dolph/dictionary@master/enable1.txt"
      ];

      async function fetchDictionaryWithRetry(retries = 3, delayMs = 450) {
        for (let attempt = 0; attempt <= retries; attempt++) {
          const url = DICT_URLS[attempt % DICT_URLS.length];
          try {
            const response = await fetch(url);
            if (!response.ok) {
              const retryable = response.status === 503 || response.status === 429 || response.status >= 500;
              if (retryable && attempt < retries) {
                const jitter = Math.floor(Math.random() * 150);
                await new Promise((r) => setTimeout(r, delayMs * (attempt + 1) + jitter));
                continue;
              }
              throw new Error(`HTTP ${response.status}`);
            }
            const text = await response.text();
            if (!text || text.trim().startsWith("<")) {
              throw new Error("Invalid dictionary payload");
            }
            return text;
          } catch (err) {
            if (attempt === retries) throw err;
            const jitter = Math.floor(Math.random() * 150);
            await new Promise((r) => setTimeout(r, delayMs * (attempt + 1) + jitter));
          }
        }
      }

      fetchDictionaryWithRetry()
        .then((text) => {
          dictionary = text.split(/\r?\n/).map((w) => w.trim()).filter((w) => w.length > 1);
          findBtn.innerText = "Find Words";
          findBtn.disabled = false;
          resultsDiv.innerHTML = '<div class="ovn-finder-placeholder">Ready! Enter letters above to search the full dictionary.</div>';
        })
        .catch(() => {
          resultsDiv.innerHTML = '<div class="ovn-finder-placeholder" style="color: red;">Failed to load dictionary. Please refresh the page.</div>';
        });

      function findWords() {
        const inputVal = inputField.value.toLowerCase().replace(/[^a-z?]/g, "");
        if (!inputVal) {
          resultsDiv.innerHTML = '<div class="ovn-finder-placeholder">Please enter valid letters to search.</div>';
          return;
        }

        const counts = {};
        let wilds = 0;
        for (const ch of inputVal) {
          if (ch === "?") wilds++;
          else counts[ch] = (counts[ch] || 0) + 1;
        }

        let matchedWords = [];
        for (const word of dictionary) {
          if (word.length > inputVal.length) continue;
          const wordCounts = {};
          for (const ch of word) wordCounts[ch] = (wordCounts[ch] || 0) + 1;

          let neededWilds = 0;
          for (const ch in wordCounts) {
            const available = counts[ch] || 0;
            if (wordCounts[ch] > available) neededWilds += wordCounts[ch] - available;
          }
          if (neededWilds <= wilds) matchedWords.push(word);
        }

        matchedWords = [...new Set(matchedWords)];
        if (matchedWords.length === 0) {
          resultsDiv.innerHTML = '<div class="ovn-finder-placeholder">No matching words found. Try different letters!</div>';
          return;
        }

        matchedWords.sort((a, b) => b.length - a.length || a.localeCompare(b));
        const grouped = {};
        for (const word of matchedWords) {
          const len = word.length;
          if (!grouped[len]) grouped[len] = [];
          grouped[len].push(word);
        }

        let html = "";
        for (const len of Object.keys(grouped).sort((a, b) => b - a)) {
          html += `<div class="ovn-results-group">
            <div class="ovn-results-group-title">${len} Letters (${grouped[len].length})</div>
            <div class="ovn-results-list">`;
          for (const w of grouped[len]) html += `<span class="ovn-word-pill">${w}</span>`;
          html += `</div></div>`;
        }
        resultsDiv.innerHTML = html;
      }

      findBtn.addEventListener("click", findWords);
      inputField.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && !findBtn.disabled) findWords();
      });
    }

    // Open a specific game directly if the URL already has a hash (e.g. #sudoku)
    const initialHash = window.location.hash.replace(/^#/, "");
    if (VALID_GAMES.indexOf(initialHash) !== -1) {
      openGame(initialHash, false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGamesHub);
  } else {
    initGamesHub();
  }
})();
