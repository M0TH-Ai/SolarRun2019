/* SOLAR RUN 2019 — 16-bit pixel art in a bright 1990s cyberpunk style. All art is drawn in code. */
(function () {
  'use strict';
  const W = 320, VIEW_H = 180, HUD_Y = 180;
  const Art = { W, VIEW_H, HUD_Y };

  // ---------------- utilities ----------------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mod(n, m) { return ((n % m) + m) % m; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mk(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    return [cv, c];
  }
  function rect(c, x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function disc(c, cx, cy, r, col) {
    c.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      c.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1);
    }
  }
  function lineRects(c, x0, y0, x1, y1, steps, col, size) {
    size = size || 1;
    c.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      c.fillRect(Math.round(x0 + (x1 - x0) * t - size / 2), Math.round(y0 + (y1 - y0) * t - size / 2), size, size);
    }
  }
  function poly(c, x1, y1, x2, y2, x3, y3, x4, y4, col) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4); c.closePath(); c.fill();
  }

  // ---------------- 5x7 pixel font ----------------
  const G = {};
  function def(ch, rows) { G[ch] = rows.split('/'); }
  def('A', '01110/10001/10001/11111/10001/10001/10001');
  def('B', '11110/10001/10001/11110/10001/10001/11110');
  def('C', '01111/10000/10000/10000/10000/10000/01111');
  def('D', '11110/10001/10001/10001/10001/10001/11110');
  def('E', '11111/10000/10000/11110/10000/10000/11111');
  def('F', '11111/10000/10000/11110/10000/10000/10000');
  def('G', '01111/10000/10000/10111/10001/10001/01111');
  def('H', '10001/10001/10001/11111/10001/10001/10001');
  def('I', '11111/00100/00100/00100/00100/00100/11111');
  def('J', '00111/00010/00010/00010/00010/10010/01100');
  def('K', '10001/10010/10100/11000/10100/10010/10001');
  def('L', '10000/10000/10000/10000/10000/10000/11111');
  def('M', '10001/11011/10101/10101/10001/10001/10001');
  def('N', '10001/11001/10101/10011/10001/10001/10001');
  def('O', '01110/10001/10001/10001/10001/10001/01110');
  def('P', '11110/10001/10001/11110/10000/10000/10000');
  def('Q', '01110/10001/10001/10001/10101/10010/01101');
  def('R', '11110/10001/10001/11110/10100/10010/10001');
  def('S', '01111/10000/10000/01110/00001/00001/11110');
  def('T', '11111/00100/00100/00100/00100/00100/00100');
  def('U', '10001/10001/10001/10001/10001/10001/01110');
  def('V', '10001/10001/10001/10001/10001/01010/00100');
  def('W', '10001/10001/10001/10101/10101/11011/10001');
  def('X', '10001/10001/01010/00100/01010/10001/10001');
  def('Y', '10001/10001/01010/00100/00100/00100/00100');
  def('Z', '11111/00001/00010/00100/01000/10000/11111');
  def('0', '01110/10001/10011/10101/11001/10001/01110');
  def('1', '00100/01100/00100/00100/00100/00100/01110');
  def('2', '01110/10001/00001/00010/00100/01000/11111');
  def('3', '11110/00001/00001/01110/00001/00001/11110');
  def('4', '00010/00110/01010/10010/11111/00010/00010');
  def('5', '11111/10000/11110/00001/00001/10001/01110');
  def('6', '00110/01000/10000/11110/10001/10001/01110');
  def('7', '11111/00001/00010/00100/01000/01000/01000');
  def('8', '01110/10001/10001/01110/10001/10001/01110');
  def('9', '01110/10001/10001/01111/00001/00010/01100');
  def('.', '00000/00000/00000/00000/00000/00110/00110');
  def(',', '00000/00000/00000/00000/00000/00110/00100');
  def(':', '00000/00110/00110/00000/00110/00110/00000');
  def('-', '00000/00000/00000/11111/00000/00000/00000');
  def('+', '00000/00100/00100/11111/00100/00100/00000');
  def('!', '00100/00100/00100/00100/00100/00000/00100');
  def('?', '01110/10001/00001/00010/00100/00000/00100');
  def('/', '00001/00010/00010/00100/01000/01000/10000');
  def('"', '01010/01010/01010/00000/00000/00000/00000');
  def("'", '00100/00100/00100/00000/00000/00000/00000');
  def('>', '01000/00100/00010/00001/00010/00100/01000');
  def('<', '00010/00100/01000/10000/01000/00100/00010');
  def('*', '00000/00100/10101/01110/10101/00100/00000');
  def('=', '00000/00000/11111/00000/11111/00000/00000');
  def('(', '00010/00100/01000/01000/01000/00100/00010');
  def(')', '01000/00100/00010/00010/00010/00100/01000');
  def('%', '11001/11010/00010/00100/01000/01011/10011');

  function textWidth(text, scale) { return (String(text).length * 6 - 1) * (scale || 1); }

  function drawRun(c, text, ox, oy, scale, color, alpha) {
    c.fillStyle = color;
    if (alpha != null) c.globalAlpha = alpha;
    let cx = ox;
    for (let i = 0; i < text.length; i++) {
      const rows = G[text[i]];
      if (rows) {
        for (let r = 0; r < 7; r++) {
          const row = rows[r];
          let start = -1;
          for (let col = 0; col <= 5; col++) {
            const on = col < 5 && row[col] === '1';
            if (on && start < 0) start = col;
            if (!on && start >= 0) { c.fillRect(cx + start * scale, oy + r * scale, (col - start) * scale, scale); start = -1; }
          }
        }
      }
      cx += 6 * scale;
    }
    if (alpha != null) c.globalAlpha = 1;
  }

  function drawText(c, text, x, y, scale, color, align, opts) {
    opts = opts || {};
    text = String(text).toUpperCase();
    scale = scale || 1;
    const total = textWidth(text, scale);
    const ox = align === 'center' ? Math.round(x - total / 2) : align === 'right' ? Math.round(x - total) : Math.round(x);
    const oy = Math.round(y);
    if (opts.shadow) drawRun(c, text, ox + (opts.shadowX == null ? scale : opts.shadowX), oy + (opts.shadowY == null ? scale : opts.shadowY), scale, opts.shadow, 1);
    drawRun(c, text, ox, oy, scale, color, 1);
    return total;
  }

  // Pick the largest sign font that fits a word inside a panel: 2x or 1x of
  // the 5x7 font, then 2x or 1x of the 3x5 micro font. cy is the vertical
  // centre of the text line and maxH the tallest font the panel allows.
  // Sign text never runs off its sign panel. Returns the width used.
  function fitText(c, text, x, cy, maxW, color, align, opts) {
    text = String(text).toUpperCase();
    opts = opts || {};
    const maxH = opts.maxH == null ? 14 : opts.maxH;
    const cands = [
      ['big', 2, 14], ['big', 1, 7], ['micro', 2, 10], ['micro', 1, 5]
    ];
    for (let i = 0; i < cands.length; i++) {
      const kind = cands[i][0], sc = cands[i][1], h = cands[i][2];
      if (h > maxH) continue;
      const w = kind === 'big' ? textWidth(text, sc) : microWidth(text, sc);
      if (w > maxW) continue;
      const y = Math.round(cy - h / 2);
      if (kind === 'big') return drawText(c, text, x, y, sc, color, align, opts);
      return microText(c, text, x, y, sc, color, align, opts.shadow);
    }
    return 0;
  }

  function drawBigText(c, text, x, y, scale, rows, align, extrude, extrudeColor) {
    text = String(text).toUpperCase();
    scale = scale || 4;
    const total = textWidth(text, scale);
    const ox = align === 'center' ? Math.round(x - total / 2) : align === 'right' ? Math.round(x - total) : Math.round(x);
    const oy = Math.round(y);
    if (extrude) {
      for (let d = extrude; d >= 1; d--) {
        const off = Math.round(d * scale * 0.42);
        drawRun(c, text, ox + off, oy + off, scale, extrudeColor || '#12202c', 1);
      }
    }
    for (let a = 0; a < 8; a++) {
      const dx = [1, -1, 0, 0, 1, 1, -1, -1][a] * Math.max(1, Math.round(scale * 0.25));
      const dy = [0, 0, 1, -1, 1, -1, 1, -1][a] * Math.max(1, Math.round(scale * 0.25));
      drawRun(c, text, ox + dx, oy + dy, scale, '#0d161f', 1);
    }
    let cx = ox;
    for (let i = 0; i < text.length; i++) {
      const rowsG = G[text[i]];
      if (rowsG) {
        for (let r = 0; r < 7; r++) {
          c.fillStyle = rows[Math.min(rows.length - 1, r)];
          const row = rowsG[r];
          let start = -1;
          for (let col = 0; col <= 5; col++) {
            const on = col < 5 && row[col] === '1';
            if (on && start < 0) start = col;
            if (!on && start >= 0) { c.fillRect(cx + start * scale, oy + r * scale, (col - start) * scale, scale - (r < 6 ? 1 : 0)); start = -1; }
          }
        }
      }
      cx += 6 * scale;
    }
    return total;
  }

  Art.drawText = drawText;
  Art.fitText = fitText;
  Art.drawBigText = drawBigText;
  Art.textWidth = textWidth;
  Art.microText = microText;
  Art.microWidth = microWidth;

  // ---------------- sprite factory ----------------
  const SPR = {};
  function sprite(key, w, h, draw) {
    const [cv, c] = mk(w, h);
    draw(c);
    SPR[key] = { canvas: cv, w: w, h: h };
  }
  function putSprite(key, canvas) {
    SPR[key] = { canvas: canvas, w: canvas.width, h: canvas.height };
  }

  // Fork gantry: a 220 x 88 bridge over the split, with one concrete post on
  // each verge and one green panel over EACH corridor the split serves (a
  // narrow panel over a single-lane exit, a wide one over two lanes). panels
  // is a list of { x0, x1, dir, name } in sprite pixels, built in game.js from
  // the fork corridor lanes. The panel bottom at py 54 leaves 34 px clear:
  // the same height over the road as the train-free overpasses and the guide
  // bridges. Names use the 14 px font when the panel is wide enough.
  // The road spans px 24..196 of the sprite: the posts
  // stand on the verge, 0.8 m off the edge line. Panel bottoms (py 54) hang
  // 51 px above the road: about 4.3 m on a 4-lane road and 5.3 m on a 5-lane
  // road. That keeps the bridge low like the guide gantries so the panels stay
  // on the windscreen, just above the horizon, while the car drives under them
  // (see drawBridgeFrame). Each panel carries the arrow and the name of its
  // own corridor.
  function makeForkGantry(key, names, style, panels) {
    if (SPR[key]) return SPR[key];
    const GW = 220, GH = 88;
    sprite(key, GW, GH, c => {
      // concrete posts on the verge, outside the road edges
      for (const px of [2, 206]) {
        rect(c, px, 8, 12, GH - 16, '#b3ac99'); rect(c, px + 1, 8, 3, GH - 16, '#e4dece'); rect(c, px + 9, 8, 3, GH - 16, '#8a8474');
        rect(c, px - 2, GH - 8, 16, 8, '#9a9484'); rect(c, px - 2, GH - 8, 16, 2, '#d6cfbc');
      }
      // overpass deck: cross road with rails and lane dashes
      rect(c, 0, 2, GW, 16, '#3b444c');
      rect(c, 0, 2, GW, 2, '#dfe6e8');
      rect(c, 0, 15, GW, 2, '#1a2026');
      rect(c, 0, 17, GW, 2, '#9c9582');
      rect(c, 0, 5, GW, 1, '#5b6670'); rect(c, 0, 12, GW, 1, '#5b6670');
      for (let x = 6; x < GW; x += 14) rect(c, x, 8, 7, 1, '#f2ead2');
      for (let x = 2; x < GW; x += 10) rect(c, x, 0, 2, 2, '#eef3f4');
      // interchange type plate on the deck
      rect(c, 70, 0, 80, 9, '#1a2026'); rect(c, 71, 1, 78, 7, '#f2c14e'); rect(c, 71, 1, 78, 1, '#fff0c0');
      drawText(c, style === 'clover' ? 'CLOVERLEAF' : 'DDI EXCHANGE', 110, 2, 1, '#1a2630', 'center');
      // green guide panel over each corridor
      const col = '#ffd36a';
      for (const p of panels || []) {
        const w = p.x1 - p.x0, cx = Math.round((p.x0 + p.x1) / 2);
        rect(c, p.x0, 22, w, 32, '#10161c');
        rect(c, p.x0 + 1, 23, w - 2, 30, '#1f654a');
        rect(c, p.x0 + 1, 23, w - 2, 2, '#3f8c6c'); rect(c, p.x0 + 1, 49, w - 2, 2, '#164438');
        rect(c, p.x0 + 3, 25, w - 6, 26, '#f2ead2'); rect(c, p.x0 + 4, 26, w - 8, 24, '#1f654a');
        const ay = 26;
        if (p.dir === 'left') {
          for (let i = 0; i < 5; i++) rect(c, cx - 11 + i, ay + 4 - i, 1, i * 2 + 1, col);
          rect(c, cx - 6, ay + 3, 7, 3, col);
        } else if (p.dir === 'right') {
          for (let i = 0; i < 5; i++) rect(c, cx + 11 - i, ay + 4 - i, 1, i * 2 + 1, col);
          rect(c, cx - 1, ay + 3, 7, 3, col);
        } else {
          for (let r = 0; r < 5; r++) rect(c, cx - r, ay + r, r * 2 + 1, 1, col);
          rect(c, cx - 1, ay + 3, 3, 4, col);
        }
        fitText(c, p.name, cx, 43, w - 10, '#fff6dc', 'center', { maxH: 14 });
      }
      rect(c, 0, 26, 3, 3, '#ffd27a'); rect(c, GW - 3, 26, 3, 3, '#ffd27a');
    });
    return SPR[key];
  }
  Art.forkGantry = function (key, names, style, panels) { return makeForkGantry(key, names, style, panels); };

  // Advance fork gantry: a tall 220 x 100 guide bridge shown when the fork
  // prompt opens, well ahead of the split. It repeats the corridor names and
  // adds a yellow LEFT / RIGHT / AHEAD band so the driver can pick a side
  // before the gore nose. panels use the same x0 / x1 layout as forkGantry.
  function makeForkAdvanceGantry(key, names, style, panels) {
    if (SPR[key]) return SPR[key];
    const GW = 220, GH = 100;
    const ink = '#1a2630';
    const chev = (c, x, y, dir, sz) => {
      for (let i = 0; i < sz; i++) {
        const px = dir === 'left' ? x + i : x + 2 * sz - 2 - i;
        rect(c, px, y - i - 1, 2, 2, ink);
        rect(c, px, y + i, 2, 2, ink);
      }
      if (dir === 'left') rect(c, x + sz - 1, y - 1, sz + 2, 2, ink);
      else rect(c, x, y - 1, sz + 1, 2, ink);
    };
    sprite(key, GW, GH, c => {
      for (const px of [2, 206]) {
        rect(c, px, 8, 12, GH - 16, '#b3ac99'); rect(c, px + 1, 8, 3, GH - 16, '#e4dece'); rect(c, px + 9, 8, 3, GH - 16, '#8a8474');
        rect(c, px - 2, GH - 8, 16, 8, '#9a9484'); rect(c, px - 2, GH - 8, 16, 2, '#d6cfbc');
      }
      // steel top beam carrying a yellow FORK AHEAD plate
      rect(c, 0, 4, GW, 16, '#2b3641'); rect(c, 0, 4, GW, 2, '#93a0a8'); rect(c, 0, 18, GW, 2, '#121920');
      for (let x = 6; x < GW; x += 14) rect(c, x, 9, 8, 2, '#4f5d68');
      rect(c, 58, 2, 104, 18, '#10161c'); rect(c, 59, 3, 102, 16, '#f2c14e'); rect(c, 59, 3, 102, 2, '#ffe8a0'); rect(c, 59, 17, 102, 2, '#c9942c');
      microText(c, 'FORK AHEAD', 110, 7, 2, ink, 'center');
      rect(c, 4, 11, 3, 3, '#ffd27a'); rect(c, GW - 7, 11, 3, 3, '#ffd27a');
      for (const p of panels || []) {
        const w = p.x1 - p.x0, cx = Math.round((p.x0 + p.x1) / 2);
        rect(c, p.x0, 22, w, 44, '#10161c');
        rect(c, p.x0 + 1, 23, w - 2, 42, '#1f654a');
        rect(c, p.x0 + 1, 23, w - 2, 2, '#3f8c6c'); rect(c, p.x0 + 1, 63, w - 2, 2, '#164438');
        // yellow direction band: LEFT, RIGHT or AHEAD
        rect(c, p.x0 + 4, 25, w - 8, 13, '#f2c14e'); rect(c, p.x0 + 4, 25, w - 8, 1, '#ffe8a0'); rect(c, p.x0 + 4, 36, w - 8, 2, '#c9942c');
        const word = p.dir === 'left' ? 'LEFT' : p.dir === 'right' ? 'RIGHT' : 'AHEAD';
        const w2 = microWidth(word, 2), w1 = microWidth(word, 1);
        const big = (w - 12) >= w2 + 17;
        const sc = big ? 2 : 1, tw = big ? w2 : w1;
        const wy = 25 + Math.round((13 - 5 * sc) / 2);
        if (big && (p.dir === 'left' || p.dir === 'right')) {
          const sz = 4, aw = sz * 2;
          if (p.dir === 'left') {
            const ax = p.x0 + 6;
            chev(c, ax, 31, 'left', sz);
            microText(c, word, Math.round((ax + aw + 4 + p.x1 - 5) / 2), wy, sc, ink, 'center');
          } else {
            const ax = p.x1 - 6 - aw;
            chev(c, ax, 31, 'right', sz);
            microText(c, word, Math.round((p.x0 + 5 + ax - 4) / 2), wy, sc, ink, 'center');
          }
        } else {
          microText(c, word, cx, wy, sc, ink, 'center');
        }
        fitText(c, p.name, cx, 50, w - 8, '#fff6dc', 'center', { shadow: '#0f3a2b', shadowX: 1, shadowY: 1, maxH: 14 });
      }
    });
    return SPR[key];
  }
  Art.forkAdvanceGantry = function (key, names, style, panels) { return makeForkAdvanceGantry(key, names, style, panels); };

  // Route pick post in the guide-sign style of the game: a green panel with a
  // pale rim, a yellow bent arrow and the route name, on a steel post.
  // dir -1 = turns left, +1 = turns right, 0 = straight ahead.
  function makeForkPostSign(key, dir, name) {
    if (SPR[key]) return SPR[key];
    sprite(key, 72, 104, c => {
      const ink = '#f8f6ec', sh = '#124032', acc = '#ffd36a', cx = 36;
      // steel post, cap and foot: the board hangs high enough that cars pass
      // under it when the post stands on the median barrier.
      rect(c, cx - 3, 48, 6, 54, '#48555f'); rect(c, cx - 3, 48, 2, 54, '#8e9aa2'); rect(c, cx + 1, 48, 2, 54, '#34414b');
      rect(c, cx - 4, 46, 8, 3, '#6f7c85');
      rect(c, cx - 9, 98, 18, 5, '#39444d'); rect(c, cx - 9, 98, 18, 1, '#8e99a2');
      // green guide panel: dark outline, pale border, green face
      rect(c, 0, 0, 72, 50, '#10161c');
      rect(c, 1, 1, 70, 48, '#f2ead2');
      rect(c, 3, 3, 66, 44, '#1f5a46');
      rect(c, 3, 3, 66, 2, '#3f8c6c'); rect(c, 3, 45, 66, 2, '#164438');
      rect(c, 3, 3, 1, 44, '#3f8c6c'); rect(c, 68, 3, 1, 44, '#164438');
      rect(c, 5, 5, 2, 2, '#f8f6ec'); rect(c, 65, 5, 2, 2, '#f8f6ec');
      // bent arrow: upright shaft, top bar, arrowhead
      if (dir < 0) {
        rect(c, cx - 5, 10, 5, 16, acc);
        rect(c, cx - 15, 10, 15, 5, acc);
        for (let i = 0; i < 7; i++) rect(c, cx - 19 + i, 12 - i, 1, i * 2 + 1, acc);
      } else if (dir > 0) {
        rect(c, cx - 1, 10, 5, 16, acc);
        rect(c, cx, 10, 15, 5, acc);
        for (let i = 0; i < 7; i++) rect(c, cx + 19 - i, 12 - i, 1, i * 2 + 1, acc);
      } else {
        rect(c, cx - 3, 10, 6, 16, acc);
        for (let i = 0; i < 7; i++) rect(c, cx - i, 4 + i, i * 2 + 1, 1, acc);
      }
      // route name along the bottom of the panel
      fitText(c, name, cx, 37, 60, ink, 'center', { shadow: sh, shadowX: 1, shadowY: 1, maxH: 9 });
    });
    return SPR[key];
  }
  Art.forkPostSign = function (key, dir, name) { return makeForkPostSign(key, dir, name); };

  // ---------------- exit and on-ramp guide signs ----------------
  // Bold exit arrow: a horizontal shaft that bends up-right (dir > 0) or
  // up-left (dir < 0) into an arrowhead, like the exit arrows on US freeway
  // guide signs. Drawn in an 18 px square at (x, y), scaled by s.
  function exitArrow(c, x, y, dir, col, s) {
    s = s || 1;
    const R = (px, py, pw, ph) => {
      const rx = dir > 0 ? x + px * s : x + (18 - px - pw) * s;
      rect(c, rx, y + py * s, Math.max(1, pw * s), Math.max(1, ph * s), col);
    };
    R(0, 12, 10, 3);                                       // horizontal shaft
    for (let k = 0; k < 6; k++) R(8 + k, 12 - k, 3, 3);     // 45 degree bend
    R(9, 1, 9, 3);                                         // arrowhead: top barb
    R(15, 1, 3, 11);                                       // arrowhead: side barb
  }
  // Left-pointing merge arrow for the on-ramp sign: the ramp joins the road.
  function mergeArrow(c, x, y, col) {
    rect(c, x + 4, y + 4, 10, 3, col);
    for (let k = 0; k < 4; k++) { rect(c, x + 1 + k, y + 1 + k, 2, 2, col); rect(c, x + 1 + k, y + 9 - k, 2, 2, col); }
    rect(c, x + 1, y + 4, 3, 3, col);
  }
  // Destination name on a green guide sign: 14 px big text when it fits, then
  // 10 px micro text, then 7 px big text, then 5 px micro text. cy is the
  // vertical centre of the line. The micro font reads better than the 7 px
  // big font at speed, so it comes first once the 14 px line is too wide.
  function exitNameText(c, name, cx, cy, maxW, col, shadow) {
    name = String(name).toUpperCase();
    if (textWidth(name, 2) <= maxW) return drawText(c, name, cx, cy - 7, 2, col, 'center', { shadow: shadow, shadowX: 2, shadowY: 2 });
    if (microWidth(name, 2) <= maxW) return microText(c, name, cx, cy - 5, 2, col, 'center', shadow);
    if (textWidth(name, 1) <= maxW) return drawText(c, name, cx, cy - 3, 1, col, 'center', { shadow: shadow, shadowX: 1, shadowY: 1 });
    return microText(c, name, cx, cy - 2, 1, col, 'center', shadow);
  }
  // Green guide panel with a pale border and a dark outline, 82 x 48 px, with
  // two posts below it on the 84 x 64 sprite.
  function exitSignPanel(c) {
    rect(c, 1, 2, 82, 48, '#10161c');
    rect(c, 2, 3, 80, 46, '#f2ead2');
    rect(c, 3, 4, 78, 44, '#1f5a46');
    rect(c, 3, 4, 78, 2, '#3f8c6c'); rect(c, 3, 46, 78, 2, '#164438');
    rect(c, 3, 4, 1, 44, '#3f8c6c'); rect(c, 80, 4, 1, 44, '#164438');
    rect(c, 5, 6, 2, 2, '#f8f6ec'); rect(c, 77, 6, 2, 2, '#f8f6ec');
  }
  function exitSignPosts(c) {
    rect(c, 14, 50, 6, 14, '#48555f'); rect(c, 64, 50, 6, 14, '#48555f');
    rect(c, 14, 50, 6, 1, '#8e9aa2'); rect(c, 64, 50, 6, 1, '#8e9aa2');
    rect(c, 12, 51, 10, 2, '#6f7c85'); rect(c, 62, 51, 10, 2, '#6f7c85');
    lineRects(c, 20, 60, 64, 54, 10, '#34414b', 1);
  }
  // Roadside advance sign for a named exit, 84 x 64 px: EXIT n on top, the
  // destination name in the middle, 1/2 MILE and an exit arrow at the bottom.
  // Left-side ramps use the same sign, so it is never mirrored.
  function drawExitSign(c, o) {
    const ink = '#f8f6ec', acc = '#ffd36a', sh = '#124032';
    exitSignPosts(c);
    exitSignPanel(c);
    const top = 'EXIT ' + o.n;
    if (microWidth(top, 2) <= 72) microText(c, top, 42, 7, 2, ink, 'center', sh);
    else microText(c, top, 42, 9, 1, ink, 'center', sh);
    rect(c, 16, 18, 52, 1, acc);
    exitNameText(c, o.name, 42, 29, 74, ink, sh);
    const dist = o.dist || '1/2 MILE';
    if (textWidth(dist, 1) <= 52) drawText(c, dist, 7, 37, 1, acc, 'left', { shadow: sh, shadowX: 1, shadowY: 1 });
    else microText(c, dist, 7, 39, 1, acc, 'left', sh);
    exitArrow(c, 64, 35, 1, acc, 0.6);
  }
  // Roadside advance sign for an entrance ramp, 84 x 64 px: ON RAMP on top,
  // MERGE in the middle, AHEAD and a left-pointing merge arrow at the bottom.
  function drawOnRampSign(c) {
    const ink = '#f8f6ec', acc = '#ffd36a', sh = '#124032';
    exitSignPosts(c);
    exitSignPanel(c);
    microText(c, 'ON RAMP', 42, 7, 2, ink, 'center', sh);
    rect(c, 16, 18, 52, 1, acc);
    exitNameText(c, 'MERGE', 42, 29, 74, ink, sh);
    drawText(c, 'AHEAD', 7, 37, 1, acc, 'left', { shadow: sh, shadowX: 1, shadowY: 1 });
    mergeArrow(c, 64, 36, acc);
  }
  // Overhead exit direction gantry: the 150 x 83 sign bridge frame carrying a
  // green panel with the exit name and a bold exit arrow, plus an EXIT n tab
  // on the truss above the panel. The panel sits over all lanes on one-way
  // roads and over our lanes on two-way roads (the oncoming side shows the
  // steel back, as on the guide gantries). The panel bottom at py 60 leaves
  // 23 px clear, the same height as every other sign bridge.
  function drawExitGantry(c, o) {
    const two = !!o.twoWay, dir = o.side < 0 ? -1 : 1;
    const ink = '#f8f6ec', sh = '#124032';
    drawBridgeFrame(c);
    if (two) { drawBridgePillar(c, 59, 8, GANTRY_H - 6); drawSignBack(c, 16, 22, 46, 38); }
    const px0 = two ? 63 : 16, pw = two ? 71 : 118, py0 = 22, ph = 38;
    rect(c, px0, py0, pw, ph, '#0e1a14');
    rect(c, px0 + 1, py0 + 1, pw - 2, ph - 2, '#f2f0e4');
    rect(c, px0 + 3, py0 + 3, pw - 6, ph - 6, '#1f5f46');
    rect(c, px0 + 3, py0 + 3, pw - 6, 2, '#3f8c6c'); rect(c, px0 + 3, py0 + ph - 5, pw - 6, 2, '#164438');
    const aw = two ? 14 : 18, s = aw / 18;
    const ax = dir > 0 ? px0 + pw - aw - 4 : px0 + 4;
    exitArrow(c, ax, py0 + 10, dir, ink, s);
    const nl = dir > 0 ? px0 + (two ? 4 : 5) : px0 + 3 + aw + 4;
    const nr = dir > 0 ? px0 + pw - aw - (two ? 6 : 8) : px0 + pw - 5;
    exitNameText(c, o.name, Math.round((nl + nr) / 2), py0 + 19, nr - nl, ink, sh);
    // EXIT n tab on the truss, above the panel.
    const tw = 62, tx = px0 + pw - tw - 2;
    rect(c, tx, py0 - 13, tw, 15, '#0e1a14'); rect(c, tx + 1, py0 - 12, tw - 2, 13, '#f2f0e4'); rect(c, tx + 2, py0 - 11, tw - 4, 11, '#1f5f46');
    rect(c, tx + 2, py0 - 11, tw - 4, 1, '#3f8c6c'); rect(c, tx + 2, py0 - 2, tw - 4, 1, '#164438');
    microText(c, 'EXIT ' + o.n, tx + tw / 2, py0 - 9, 2, ink, 'center', sh);
  }

  // Yellow keep-left / keep-right arrow board on a striped post, set on the gore nose.
  function makeGoreSign(dir) {
    const [cv, c] = mk(20, 30);
    rect(c, 9, 16, 3, 14, '#22282e');
    for (let y = 18; y < 30; y += 4) rect(c, 9, y, 3, 2, '#f2c14e');
    rect(c, 1, 1, 18, 18, '#10161c'); rect(c, 2, 2, 16, 16, '#f2c14e'); rect(c, 2, 2, 16, 2, '#fff0c0'); rect(c, 2, 16, 16, 2, '#c9942c');
    if (dir < 0) {
      for (let x = 4; x <= 9; x++) { const h = Math.round((x - 4) * 1.1); rect(c, x, 10 - h, 1, h * 2 + 1, '#1a2630'); }
      rect(c, 9, 8, 8, 5, '#1a2630');
    } else {
      for (let x = 15; x >= 10; x--) { const h = Math.round((15 - x) * 1.1); rect(c, x, 10 - h, 1, h * 2 + 1, '#1a2630'); }
      rect(c, 3, 8, 8, 5, '#1a2630');
    }
    return cv;
  }
  function wheels(c, xs, y, w, h) {
    for (let i = 0; i < xs.length; i++) {
      rect(c, xs[i], y, w, h, '#0a0f14');
      rect(c, xs[i] + 2, y + 2, w - 4, h - 4, '#3e4a55');
      rect(c, xs[i] + 2, y + 2, w - 4, 1, '#8b98a2');
    }
  }

  // ---------------- player cars: original flat, wide 90s coupe (see reference) ----------------
  // One wide-body coupe design on a 64x36 canvas: rounded rear fenders, a
  // full-width tail light band, a white plate in the middle, a low deck lip and
  // two exhaust tips. Four stock colours and eight paints. Driving views: rear
  // plus TRUE rear three-quarter views for a left or right turn at 5 lean
  // levels (from a slight lean to a deep rear-quarter) and 2 tire positions,
  // like the rolling rear view of a 16-bit Lotus racer. Crash spin: rear,
  // quarter, side, front, other side.
  const CAR_W = 72, CAR_H = 40, CAR_CX = 36;
  const HERO_PALS = [
    { // CORAL SPYDER - red-orange convertible, stock paint
      id: 'spyder', short: 'C-SPYDER', name: 'CORAL SPYDER', desc: 'CLASSIC OPEN TOP CONVERTIBLE', num: '88', paintName: 'CORAL', swatch: ['#9b341f', '#f4f0e2', '#3a4550'],
      edge: '#2c0909', deep: '#3e0f0c', dk: '#55150f', lo: '#701d14', mid: '#8a2818',
      silver: '#a03520', hi: '#b55132', white: '#c28666',
      ink: '#180808', ink2: '#2a0e0c', ink3: '#120606',
      red: '#d2321f', redHi: '#f6603e', redLo: '#7a1814', amber: '#ffb24a', amberHi: '#ffe0a0',
      glass: '#070808', glassMid: '#2b2d2f', glassHi: '#b6b8b8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#0a0f14', tread: '#1a232c', rim: '#55616c', rimHi: '#a8b4bc', rimLo: '#2a343e',
      steel: '#b8c2c6', steelMid: '#77848e', steelLo: '#46525c', bore: '#10181f'
    },
    { // SILVER WEDGE - silver hardtop coupe, stock paint
      id: 'wedge', short: 'C-WEDGE', name: 'SILVER WEDGE', desc: 'CLASSIC HARDTOP COUPE', num: '19', paintName: 'SILVER', swatch: ['#98a1a8', '#c8301f', '#3a4550'],
      edge: '#152029', deep: '#212b34', dk: '#303a43', lo: '#434e57', mid: '#67717a',
      silver: '#818a90', hi: '#a4aaac', white: '#b5b9b9',
      ink: '#0d141c', ink2: '#16202a', ink3: '#0a1016',
      red: '#d2321f', redHi: '#f6603e', redLo: '#7e1c18', amber: '#ffc46a', amberHi: '#ffe9b0',
      glass: '#070808', glassMid: '#2b2d2f', glassHi: '#b6b8b8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#0a0f14', tread: '#1a232c', rim: '#55616c', rimHi: '#a8b4bc', rimLo: '#2a343e',
      steel: '#b8c2c6', steelMid: '#77848e', steelLo: '#46525c', bore: '#10181f'
    },
    { // TEAL TARGA - teal T-top, stock paint
      id: 'targa', short: 'C-TARGA', name: 'TEAL TARGA', desc: 'CLASSIC T-TOP AND ANTENNA', num: '07', paintName: 'TEAL', swatch: ['#2f7979', '#f4f0e2', '#3a4550'],
      edge: '#0b1a1e', deep: '#12242b', dk: '#19353d', lo: '#204c54', mid: '#28646a',
      silver: '#307a7a', hi: '#529e96', white: '#98b9b5',
      ink: '#08141a', ink2: '#0e2026', ink3: '#061014',
      red: '#e8482e', redHi: '#ff7a58', redLo: '#841c18', amber: '#ffc46a', amberHi: '#fff2cc',
      glass: '#070808', glassMid: '#2b2d2f', glassHi: '#b6b8b8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#0a0f14', tread: '#1a232c', rim: '#55616c', rimHi: '#a8b4bc', rimLo: '#2a343e',
      steel: '#b8c2c6', steelMid: '#77848e', steelLo: '#46525c', bore: '#10181f'
    },
    { // MIDNIGHT LOUVER - dark navy T-top with louvered rear glass, stock paint
      id: 'louver', short: 'C-LOUVER', name: 'MIDNIGHT LOUVER', desc: 'CLASSIC T-TOP WITH LOUVERS', num: '99', paintName: 'MIDNIGHT', swatch: ['#334254', '#f4f0e2', '#3a4550'],
      edge: '#080b11', deep: '#0e141d', dk: '#151e2b', lo: '#1e2b3a', mid: '#2b3849',
      silver: '#344355', hi: '#556678', white: '#95a1aa',
      ink: '#060a10', ink2: '#0c141e', ink3: '#04080e',
      red: '#e24a3a', redHi: '#ff7a5a', redLo: '#7a1c1a', amber: '#ffc46a', amberHi: '#fff0c8',
      glass: '#070808', glassMid: '#2b2d2f', glassHi: '#b6b8b8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#070b10', tread: '#141c24', rim: '#4a5764', rimHi: '#96a4b0', rimLo: '#232d38',
      steel: '#a4b0ba', steelMid: '#6a7884', steelLo: '#3e4a56', bore: '#0c141c'
    },
    { // NVINTAGE OPEN - burgundy open-top, stock paint (NVintage family)
      fam: 1, id: 'nvopen', short: 'N-OPEN', name: 'NVINTAGE OPEN', desc: 'NVINTAGE OPEN TOP', num: '01', paintName: 'BURGUNDY', swatch: ['#5a171c', '#f4f0e2', '#3a4550'],
      edge: '#160608', deep: '#240a0d', dk: '#360f14', lo: '#48141a', mid: '#5c1a21', silver: '#722028', hi: '#8e2f38', white: '#c26b74',
      ink: '#05070a', ink2: '#10141a', ink3: '#020304',
      red: '#d92433', redHi: '#ff4954', redLo: '#7c1220', amber: '#ffc23c', amberHi: '#ffe49a', amberLo: '#bf7318',
      glass: '#050607', glassMid: '#26292c', glassHi: '#c2c6c8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#080b10', tread: '#161d26', rim: '#5c6873', rimHi: '#b4c0c8', rimLo: '#2a343e',
      steel: '#c2c9cc', steelMid: '#7c878f', steelLo: '#48525c', bore: '#10181f'
    },
    { // NVINTAGE COUPE - pearl silver hardtop, stock paint (NVintage family)
      fam: 1, id: 'nvcoupe', short: 'N-COUPE', name: 'NVINTAGE COUPE', desc: 'NVINTAGE HARDTOP', num: '02', paintName: 'PEARL', swatch: ['#b3b8bc', '#f4f0e2', '#3a4550'],
      edge: '#262b31', deep: '#394048', dk: '#4e555d', lo: '#646d76', mid: '#7e878f', silver: '#99a2a9', hi: '#bcc3c7', white: '#eef2f3',
      ink: '#05070a', ink2: '#10141a', ink3: '#020304',
      red: '#d92433', redHi: '#ff4954', redLo: '#7c1220', amber: '#ffc23c', amberHi: '#ffe49a', amberLo: '#bf7318',
      glass: '#050607', glassMid: '#26292c', glassHi: '#c2c6c8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#080b10', tread: '#161d26', rim: '#5c6873', rimHi: '#b4c0c8', rimLo: '#2a343e',
      steel: '#c2c9cc', steelMid: '#7c878f', steelLo: '#48525c', bore: '#10181f'
    },
    { // NVINTAGE T-TOP - graphite T-top, stock paint (NVintage family)
      fam: 1, id: 'nvttop', short: 'N-TTOP', name: 'NVINTAGE T-TOP', desc: 'NVINTAGE T-TOP', num: '03', paintName: 'GRAPHITE', swatch: ['#2a2e35', '#f4f0e2', '#3a4550'],
      edge: '#0a0c10', deep: '#11141a', dk: '#1a1e25', lo: '#242a32', mid: '#303741', silver: '#3f4752', hi: '#56616d', white: '#8b98a3',
      ink: '#05070a', ink2: '#10141a', ink3: '#020304',
      red: '#d92433', redHi: '#ff4954', redLo: '#7c1220', amber: '#ffc23c', amberHi: '#ffe49a', amberLo: '#bf7318',
      glass: '#050607', glassMid: '#26292c', glassHi: '#c2c6c8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#080b10', tread: '#161d26', rim: '#5c6873', rimHi: '#b4c0c8', rimLo: '#2a343e',
      steel: '#c2c9cc', steelMid: '#7c878f', steelLo: '#48525c', bore: '#10181f'
    },
    { // NVINTAGE LOUVER - obsidian T-top with louvers, stock paint (NVintage family)
      fam: 1, id: 'nvlouver', short: 'N-LOUVER', name: 'NVINTAGE LOUVER', desc: 'NVINTAGE T-TOP LOUVERS', num: '04', paintName: 'OBSIDIAN', swatch: ['#121418', '#f4f0e2', '#3a4550'],
      edge: '#040507', deep: '#080a0e', dk: '#0e1116', lo: '#161b22', mid: '#1f252e', silver: '#2b333d', hi: '#414d5a', white: '#78868f',
      ink: '#05070a', ink2: '#10141a', ink3: '#020304',
      red: '#d92433', redHi: '#ff4954', redLo: '#7c1220', amber: '#ffc23c', amberHi: '#ffe49a', amberLo: '#bf7318',
      glass: '#050607', glassMid: '#26292c', glassHi: '#c2c6c8',
      plate: '#f4f0e2', plateLo: '#c8c2b0',
      tire: '#080b10', tread: '#161d26', rim: '#5c6873', rimHi: '#b4c0c8', rimLo: '#2a343e',
      steel: '#c2c9cc', steelMid: '#7c878f', steelLo: '#48525c', bore: '#10181f'
    }
  ];
  // Two families of four cars: Classic (fam 0, the reference-style wide-body
  // with the current tail band) and NVintage (fam 1, the lightbar family).
  // Each family has one car per roofline class: convertible, hardtop, T-top
  // and T-top with louvers (car index modulo 4 picks the class).
  const CAR_CLASSES = ['conv', 'hard', 'ttop', 'louver'];
  const HERO_STYLES = [{}, {}, {}, {}, {}, {}, {}, {}];
  for (const P of HERO_PALS) { P.amberLo = P.amberLo || '#b25a1a'; }

  // Extra paints. Paint 0 is each car's own stock colour; these repaint the body only.
  const PAINTS = [
    { id: 'stock', name: 'STOCK' },
    { id: 'crimson', name: 'CRIMSON', swatch: '#982925', set: { edge: '#21090b', deep: '#380f11', dk: '#4f1517', lo: '#671e1d', mid: '#812923', silver: '#983123', hi: '#b24c35', white: '#c2846a' } },
    { id: 'sunburst', name: 'SUNBURST', swatch: '#b08622', set: { edge: '#2c1d06', deep: '#442e09', dk: '#5e400c', lo: '#775211', mid: '#926917', silver: '#aa8020', hi: '#bc9b3e', white: '#c2b680' } },
    { id: 'azure', name: 'AZURE', swatch: '#245b98', set: { edge: '#09172c', deep: '#0f2444', dk: '#15325e', lo: '#1b4378', mid: '#215289', silver: '#245b98', hi: '#447eb0', white: '#8faac2' } },
    { id: 'emerald', name: 'EMERALD', swatch: '#247546', set: { edge: '#081d12', deep: '#0c2e1d', dk: '#114029', lo: '#175435', mid: '#1d6341', silver: '#247546', hi: '#439560', white: '#8cb898' } },
    { id: 'violet', name: 'VIOLET', swatch: '#603a92', set: { edge: '#150c26', deep: '#21143b', dk: '#2f1d4f', lo: '#3e2866', mid: '#4e347d', silver: '#603a92', hi: '#7e60aa', white: '#a798c2' } },
    { id: 'pearl', name: 'PEARL', swatch: '#b3b0a7', set: { edge: '#2c3137', deep: '#41474f', dk: '#586067', lo: '#707a80', mid: '#8c9398', silver: '#a3a7a7', hi: '#b9bbb6', white: '#c2c2c2' } },
    { id: 'onyx', name: 'ONYX', swatch: '#1d2228', set: { edge: '#060609', deep: '#0b0f15', dk: '#11171e', lo: '#182029', mid: '#202934', silver: '#2b3540', hi: '#3e4c5d', white: '#697786' } }
  ];

  function carKey(ci, pi) { return 'car' + ci + (pi ? 'p' + pi : ''); }
  function paintPalette(ci, pi) {
    const base = HERO_PALS[ci];
    if (!pi) return base;
    const P = Object.assign({}, base), set = PAINTS[pi].set;
    for (const k in set) P[k] = set[k];
    return P;
  }

  function ell(c, cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) {
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.0001))));
      c.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1);
    }
  }

  function heroMirror(src) {
    const [cv, c] = mk(src.width, src.height);
    c.translate(src.width, 0); c.scale(-1, 1); c.drawImage(src, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return cv;
  }

  function heroTire(c, x, y, w, h, tire, P) {
    rect(c, x + 1, y, w - 2, h, P.tire);
    rect(c, x, y + 1, w, h - 2, P.tire);
    rect(c, x + 1, y + 1, w - 2, h - 2, P.tread);
    rect(c, x + 2, y + 3, w - 4, h - 6, P.rim);
    rect(c, x + 2, y + 3, w - 4, 1, P.rimHi);
    rect(c, x + 2, y + h - 4, w - 4, 1, P.rimLo);
    if (tire) {
      rect(c, x + 1, y + 3, 1, 2, P.rimHi); rect(c, x + w - 2, y + 6, 1, 2, P.rimHi);
      rect(c, x + 3, y + 5, 2, 2, P.rimLo);
    } else {
      rect(c, x + 1, y + 6, 1, 2, P.rimHi); rect(c, x + w - 2, y + 3, 1, 2, P.rimHi);
      rect(c, x + 3, y + 7, 2, 2, P.rimLo);
    }
  }

  function heroBodyRows(c, rows, P) {
    for (let i = 0; i < rows.length; i++) {
      const y = rows[i][0], w = rows[i][1], col = P[rows[i][2]];
      const x0 = CAR_CX - Math.floor(w / 2);
      rect(c, x0, y, w, 1, col);
      rect(c, x0, y, 1, 1, P.edge);
      rect(c, x0 + w - 1, y, 1, 1, P.edge);
    }
  }

  // ---- hero cars: two families, four roofline classes each ---------------------
  // Classic (fam 0) brings back the tall-cabin straight rear view from V3.32 in
  // the current format: a narrow greenhouse (rows 5..13) on a wide lower body
  // (rows 14..39). The cabin is a body-colour roll hoop over an open cockpit
  // (conv), an ink-framed glass canopy (hard), a roof with two tinted T-top
  // panels either side of the centre spine over a tall rear glass (ttop), or
  // the same with grey-black louver slats (louver). The lower body keeps the
  // current tail band (amber turn signals outboard, red lamp clusters, wide
  // grey plate, body-colour corner caps), dithered bumper with one white strip
  // and valance with a wide black vent.
  // NVintage (fam 1) is the lightbar family: the same 72x40 footprint and the
  // same four classes, drawn after the attached silhouette. Its straight view
  // has a smooth low roof (roll hoop / glass canopy / T-top roof panels over a
  // wide rear glass), a ducktail spoiler lip, a full-width black lightbar
  // panel with amber corner blocks and a red light bar, a smooth body-colour
  // bumper with a crease line and corner vents, and a diffuser with a bright
  // strip over a black base.
  // Both families use the same glass: black tint at a slight alpha, so the
  // road, sky and seats show through the pane; only the seats, mirror, pillars
  // and frames are solid. The seats are grey fabric bucket seats: a headrest
  // with a dark pass-through slot over grey bolsters and a red-orange insert.
  // Shade steps use checkerboard dither. The turn frames are the V3.32 solid
  // 3D body views: only THREE 3/4 frames per side, the greenhouse stays near
  // the car's centreline, the lower body swings out and narrows, and the car
  // never shrinks. Right-turn frames are the left frames mirrored.
  const CAR_TOP = 5, CAR_BOT = 39;
  // cabin silhouette, rows 5..13: a tall greenhouse narrower than the haunches.
  // LEFT = left column of each row (right = 71 - left).
  const CAB_LEFT = [19, 18, 17, 16, 14, 13, 12, 11, 10];
  // silhouette rows (y, width, palette key) for the cabin rows 5..13, one set
  // per family: 0 = Classic (row 13 in the cabin base tone), 1 = NVintage
  const TOP_ROWS = [
    [[5, 34, 'hi'], [6, 36, 'hi'], [7, 38, 'hi'], [8, 40, 'hi'], [9, 44, 'hi'], [10, 46, 'hi'], [11, 48, 'hi'], [12, 50, 'hi'], [13, 52, 'mid']],
    [[5, 34, 'hi'], [6, 36, 'hi'], [7, 38, 'hi'], [8, 40, 'hi'], [9, 44, 'hi'], [10, 46, 'hi'], [11, 48, 'hi'], [12, 50, 'hi'], [13, 52, 'hi']]
  ];
  // lower body silhouette, rows 14..39 (shared): ridge row 14, band row 15,
  // deck rows 16..17, seam row 18, ink line row 19, tail band rows 20..24,
  // bumper rows 25..32, valance rows 33..37, rounded black base rows 38..39
  const BODY_ROWS = [
    [14, 62, 'hi'], [15, 66, 'dk'], [16, 70, 'hi'], [17, 72, 'hi'], [18, 72, 'dk'], [19, 72, 'ink'],
    [20, 72, 'ink'], [21, 72, 'ink'], [22, 72, 'ink'], [23, 72, 'ink'], [24, 72, 'ink'],
    [25, 72, 'hi'], [26, 72, 'silver'], [27, 72, 'hi'], [28, 72, 'silver'], [29, 72, 'mid'], [30, 72, 'lo'],
    [31, 72, 'lo'], [32, 72, 'dk'], [33, 72, 'dk'], [34, 72, 'dk'], [35, 72, 'dk'], [36, 72, 'dk'],
    [37, 70, 'dk'], [38, 64, 'edge'], [39, 56, 'edge']
  ];
  // body silhouette left edge at rows 14..19 (hoop crown, cowl, deck, seams)
  const DECK_LEFT = [5, 3, 1, 0, 0, 0];
  // glass: a black tint at a slight alpha so the stage shows through the pane:
  // faint interior dim at GLASS_DIM under the black tint at GLASS_TINT (about
  // 44% opaque together); glints sit on top at GLASS_HI_A / GLASS_MID_A.
  const GLASS_DIM = 0.22, GLASS_TINT = 0.28, GLASS_HI_A = 0.72, GLASS_MID_A = 0.5;

  // Clear one row of a glass pane to see-through, then lay the black tint on it.
  // The road and sky behind the sprite stay visible through the glass.
  function glassRow(c, y, ga, gb, P) {
    const w = gb - ga + 1;
    c.clearRect(ga, y, w, 1);
    c.globalAlpha = GLASS_DIM; rect(c, ga, y, w, 1, P.ink3);
    c.globalAlpha = GLASS_TINT; rect(c, ga, y, w, 1, P.glass);
    c.globalAlpha = 1;
  }

  // Checkerboard dither row: mixes two shade colours pixel by pixel to bridge
  // a light step in the body shading (16-bit style gradient).
  function ditherRow(c, x, y, w, colA, colB, phase) {
    for (let i = 0; i < w; i++) rect(c, x + i, y, 1, 1, (((i + y + (phase || 0)) & 1) === 0) ? colA : colB);
  }

  // Wide body-colour C-pillars either side of one glass row: lit outer edge,
  // body-colour face and a darker inner line along the ink window frame.
  function cPillar(c, y, ga, gb, P) {
    const rL = CAB_LEFT[y - 5], rR = 71 - rL;
    for (let x = rL + 1; x <= ga - 3; x++) {
      let col;
      if (x === ga - 3) col = y <= 10 ? P.silver : P.mid;
      else if (x === rL + 1) col = y <= 10 ? P.white : P.hi;
      else col = y <= 10 ? P.hi : (y === 11 ? P.silver : P.mid);
      rect(c, x, y, 1, 1, col);
    }
    for (let x = rR - 1; x >= gb + 3; x--) {
      let col;
      if (x === gb + 3) col = y <= 10 ? P.silver : P.mid;
      else if (x === rR - 1) col = y <= 10 ? P.white : P.hi;
      else col = y <= 10 ? P.hi : (y === 11 ? P.silver : P.mid);
      rect(c, x, y, 1, 1, col);
    }
  }

  // Alloy wheel: dark tyre, bright rim lip, five spokes that turn with the
  // tire frame, and a small hub.
  function carWheel(c, cx, cy, r, spin, P) {
    ell(c, cx, cy, r, r, P.tire);
    const rr = Math.max(2, r - 2);
    ell(c, cx, cy, rr, rr, P.rim);
    if (rr >= 3) {
      ell(c, cx, cy, rr - 1, rr - 1, P.ink3);
      const q = Math.max(1, rr - 2);
      rect(c, cx - Math.floor(q / 2), cy - rr, q + 1, 1, P.rimHi);
      rect(c, cx - rr, cy - Math.floor(q / 2), 1, q + 1, P.rimHi);
      rect(c, cx - Math.floor(q / 2) + 1, cy + rr, q + 1, 1, P.rimLo);
      rect(c, cx + rr, cy - Math.floor(q / 2) + 1, 1, q, P.rimLo);
      const a0 = spin ? 0.30 : -0.30;
      for (let i = 0; i < 5; i++) {
        const a = a0 + i * Math.PI * 0.4;
        for (let t = 1; t <= rr - 1; t++) rect(c, Math.round(cx + Math.cos(a) * t), Math.round(cy + Math.sin(a) * t), 1, 1, P.rimHi);
      }
    } else ell(c, cx, cy, 1, 1, P.rimLo);
    rect(c, cx - 1, cy - 1, 2, 2, P.rimLo); rect(c, cx - 1, cy - 1, 1, 1, P.rimHi);
    if (spin) rect(c, cx - r + 1, cy + 1, 1, 2, P.rimHi);
    else rect(c, cx - r + 1, cy - 3, 1, 2, P.rimHi);
  }

  // Bucket seat seen from behind, like the seats in the roadster photo: a grey
  // fabric headrest with a dark pass-through slot, then the wider seat back
  // with grey side bolsters around a red-orange centre insert. `kind` picks
  // the row: 'T' headrest top cap, 'H' headrest with the dark slot, 'B' seat
  // back (bright red-orange insert), 'D' seat back base (shaded insert).
  function seatRow(c, y, a, b, P, behindGlass, kind) {
    const w = b - a + 1;
    const fab = behindGlass ? P.steelLo : P.steelMid;      // grey fabric
    const fabHi = behindGlass ? P.steelMid : P.steel;      // lit fabric
    const fabLo = behindGlass ? P.tread : P.steelLo;       // shaded fabric
    rect(c, a, y, w, 1, behindGlass ? P.ink2 : P.ink);     // 1px dark outline
    if (w <= 2) return;
    if (kind === 'T') {                                    // rounded headrest top cap
      rect(c, a + 1, y, w - 2, 1, fab);
      rect(c, a + 2, y, Math.max(1, w - 4), 1, fabHi);
    } else if (kind === 'H') {                             // headrest face with the pass-through slot
      rect(c, a + 1, y, w - 2, 1, fab);
      const sw = w >= 10 ? 4 : (w >= 6 ? 3 : 2);
      const sx = Math.round((a + b + 1 - sw) / 2);
      rect(c, sx, y, sw, 1, P.ink2);
      if (sw >= 4) rect(c, sx + 1, y, sw - 2, 1, P.ink3);
      rect(c, sx, y, 1, 1, P.ink); rect(c, sx + sw - 1, y, 1, 1, P.ink);
    } else {                                               // seat back: grey bolsters, red-orange insert
      const n = w - 2, L = a + 1;
      let bl = Math.floor(n * 0.24); if (n >= 7 && bl < 2) bl = 2; else if (bl < 1 && n >= 5) bl = 1;
      if (n - 2 * bl < 3) bl = Math.max(0, Math.floor((n - 3) / 2));
      const iw = Math.max(1, n - 2 * bl), br = n - iw - bl, ix = L + bl;
      if (bl > 0) { rect(c, L, y, bl, 1, fab); rect(c, L, y, 1, 1, fabHi); rect(c, L + bl - 1, y, 1, 1, fabLo); }
      if (br > 0) { rect(c, ix + iw, y, br, 1, fab); rect(c, ix + iw, y, 1, 1, fabLo); rect(c, ix + iw + br - 1, y, 1, 1, fabHi); }
      if (kind === 'D') { rect(c, ix, y, iw, 1, P.redLo); rect(c, ix + 1, y, Math.max(1, iw - 2), 1, P.red); }
      else { rect(c, ix, y, iw, 1, P.red); rect(c, ix + 1, y, Math.max(1, iw - 2), 1, P.redHi); }
    }
  }

  // Convertible cabin (Classic): open cockpit. A body-colour roll hoop (rows
  // 5..7) with a bright crown and lit face over an ink seal, then a wide black
  // cockpit opening (rows 9..13) with lit sail panels either side, two grey
  // fabric bucket seats with the dark headrest slot and a red-orange insert,
  // and a grey centre bulkhead bar between them.
  function cabConv(c, P) {
    rect(c, 19, 5, 34, 1, P.hi); rect(c, 23, 5, 26, 1, P.white);
    rect(c, 18, 6, 36, 1, P.hi); rect(c, 21, 6, 30, 1, P.white);
    rect(c, 18, 6, 1, 1, P.edge); rect(c, 53, 6, 1, 1, P.edge);
    rect(c, 17, 7, 38, 1, P.hi); rect(c, 20, 7, 32, 1, P.white);
    rect(c, 17, 7, 3, 1, P.silver); rect(c, 52, 7, 3, 1, P.silver);
    rect(c, 17, 7, 1, 1, P.edge); rect(c, 54, 7, 1, 1, P.edge);
    rect(c, 16, 8, 40, 1, P.ink);                              // ink seal under the hoop
    // cockpit opening: black trapezoid, widening toward the deck
    const OP = [[9, 20, 51], [10, 19, 52], [11, 18, 53], [12, 17, 54], [13, 16, 55]];
    for (let i = 0; i < OP.length; i++) {
      const y = OP[i][0], a = OP[i][1], b = OP[i][2], r = 71 - CAB_LEFT[y - 5];
      rect(c, a, y, b - a + 1, 1, P.ink);
      for (let x = CAB_LEFT[y - 5] + 1; x < a; x++) {
        const d = a - x;
        rect(c, x, y, 1, 1, d === 1 ? P.white : (d === 2 ? P.hi : (y <= 10 ? P.hi : P.silver)));
      }
      for (let x = r - 1; x > b; x--) {
        const d = x - b;
        rect(c, x, y, 1, 1, d === 1 ? P.white : (d === 2 ? P.hi : (y <= 10 ? P.hi : P.silver)));
      }
    }
    // bright glints on the sail shoulders
    rect(c, 15, 9, 2, 1, P.white); rect(c, 55, 9, 2, 1, P.white);
    rect(c, 13, 11, 2, 1, P.white); rect(c, 57, 11, 2, 1, P.white);
    // two bucket seats in the open cockpit: grey headrest with the dark
    // pass-through slot, grey seat back with a red-orange insert
    const SL = [[9, 25, 30, 'T'], [10, 23, 32, 'H'], [11, 22, 32, 'B'], [12, 22, 32, 'B'], [13, 22, 32, 'D']];
    for (let i = 0; i < SL.length; i++) {
      const s = SL[i];
      seatRow(c, s[0], s[1], s[2], P, false, s[3]);
      seatRow(c, s[0], 71 - s[2], 71 - s[1], P, false, s[3]);
    }
    // grey centre bulkhead bar between the seats
    rect(c, 33, 11, 6, 2, P.ink);
    rect(c, 34, 11, 4, 2, P.steelLo);
    rect(c, 35, 11, 2, 1, P.steelMid); rect(c, 34, 12, 1, 1, P.steelMid);
  }

  // Hardtop cabin (Classic): a tall glass canopy (rows 6..11) framed by wide
  // body-colour C-pillars and a black window outline, with the black tint over
  // see-through panes, two grey bucket seats with the headrest slot and
  // red-orange insert, the rear-view mirror, soft sky glints and the black
  // canopy base band (rows 12..13).
  function cabHard(c, P) {
    rect(c, 19, 5, 34, 1, P.ink);                              // roof top outline
    const GL = [[6, 23, 48], [7, 23, 48], [8, 22, 49], [9, 21, 50], [10, 19, 52], [11, 18, 53]];
    for (let i = 0; i < GL.length; i++) {
      const y = GL[i][0], ga = GL[i][1], gb = GL[i][2];
      cPillar(c, y, ga, gb, P);
      rect(c, ga - 2, y, 2, 1, P.ink); rect(c, gb + 1, y, 2, 1, P.ink);    // ink window frame
      glassRow(c, y, ga, gb, P);
      rect(c, ga - 1, y, 1, 1, P.ink3); rect(c, gb + 1, y, 1, 1, P.ink3);
    }
    // two bucket seats and the rear-view mirror behind the glass
    const SL = [[8, 25, 31, 'T'], [9, 25, 31, 'H'], [10, 23, 32, 'B'], [11, 23, 32, 'D']];
    for (let i = 0; i < SL.length; i++) {
      const s = SL[i];
      seatRow(c, s[0], s[1], s[2], P, true, s[3]);
      seatRow(c, s[0], 71 - s[2], 71 - s[1], P, true, s[3]);
    }
    // sky reflections with dithered edges (partial alpha keeps the view clear)
    c.globalAlpha = GLASS_MID_A;
    rect(c, 24, 6, 4, 1, P.glassMid); rect(c, 40, 6, 5, 1, P.glassMid); rect(c, 24, 7, 3, 1, P.glassMid); rect(c, 45, 8, 4, 1, P.glassMid);
    c.globalAlpha = GLASS_HI_A;
    rect(c, 26, 6, 4, 1, P.glassHi); ditherRow(c, 30, 6, 4, P.glassHi, P.glassMid, 0); rect(c, 46, 6, 2, 1, P.glassHi);
    rect(c, 23, 7, 4, 1, P.glassHi); ditherRow(c, 27, 7, 2, P.glassHi, P.glassMid, 1);
    c.globalAlpha = 1;
    // rear-view mirror at the top centre of the glass
    rect(c, 35, 6, 2, 1, P.ink);
    rect(c, 34, 7, 4, 1, P.ink); rect(c, 35, 7, 2, 1, P.ink2);
    rect(c, 32, 8, 8, 1, P.ink); rect(c, 33, 8, 6, 1, P.ink2); rect(c, 33, 8, 5, 1, P.glassMid); rect(c, 34, 8, 2, 1, P.glassHi);
    rect(c, 33, 9, 6, 1, P.ink);
    // black canopy base band (rows 12..13)
    rect(c, 11, 12, 50, 1, P.ink);
    rect(c, 10, 13, 52, 1, P.ink); rect(c, 13, 13, 46, 1, P.ink2);
  }

  // T-top cabin (Classic): body-colour roof with two tinted T-top panels
  // either side of the centre spine, a bright trailing edge, an ink roof seal,
  // a tall see-through rear glass (rows 9..12) with body-colour C-pillars, the
  // grey-and-red bucket seats behind it and (with `louvers`) grey-black slats
  // over the top two glass rows.
  function cabTtop(c, P, louvers) {
    rect(c, 21, 5, 30, 1, P.hi); rect(c, 23, 5, 26, 1, P.white);
    // roof plane row 6: rails, tinted T-top panels, centre spine
    rect(c, 18, 6, 36, 1, P.hi);
    rect(c, 20, 6, 2, 1, P.white); rect(c, 50, 6, 2, 1, P.white);
    for (const [a, b] of [[22, 33], [38, 49]]) {
      rect(c, a, 6, b - a + 1, 1, P.ink);
      glassRow(c, 6, a + 1, b - 1, P);
      c.globalAlpha = 0.26; rect(c, a + 1, 6, b - a - 1, 1, P.glass); c.globalAlpha = 1;   // roof glass a little darker
      c.globalAlpha = GLASS_HI_A; rect(c, a + 2, 6, 3, 1, P.glassHi); ditherRow(c, a + 5, 6, 3, P.glassHi, P.glassMid, 0); c.globalAlpha = 1;
    }
    rect(c, 34, 6, 4, 1, P.hi); rect(c, 35, 6, 2, 1, P.white);
    // roof trailing edge row 7: bright body-colour bar with silver ends
    rect(c, 17, 7, 38, 1, P.hi); rect(c, 21, 7, 30, 1, P.white);
    rect(c, 17, 7, 3, 1, P.silver); rect(c, 52, 7, 3, 1, P.silver);
    // ink roof seal row 8
    rect(c, 16, 8, 40, 1, P.ink);
    // rear glass rows 9..12 between wide body-colour C-pillars, ink frame,
    // see-through pane
    const GL = [[9, 23, 48], [10, 21, 50], [11, 20, 51], [12, 19, 52]];
    for (let i = 0; i < GL.length; i++) {
      const y = GL[i][0], ga = GL[i][1], gb = GL[i][2];
      cPillar(c, y, ga, gb, P);
      rect(c, ga - 2, y, 2, 1, P.ink); rect(c, gb + 1, y, 2, 1, P.ink);
      glassRow(c, y, ga, gb, P);
    }
    // bucket seats behind the glass: grey headrests with the dark pass-through
    // slot, grey seat back with a red-orange insert. With louvers the slats sit
    // on the top two glass rows, so the headrests and the red inserts show below.
    const SL = louvers ? [[11, 24, 33, 'H'], [12, 23, 33, 'B']]
                       : [[9, 26, 31, 'T'], [10, 25, 32, 'H'], [11, 23, 32, 'B'], [12, 23, 32, 'D']];
    for (let i = 0; i < SL.length; i++) {
      const s = SL[i];
      seatRow(c, s[0], s[1], s[2], P, true, s[3]);
      seatRow(c, s[0], 71 - s[2], 71 - s[1], P, true, s[3]);
    }
    // sky reflections: glints with a dithered edge (partial alpha)
    if (!louvers) {
      c.globalAlpha = GLASS_MID_A;
      rect(c, 24, 9, 3, 1, P.glassMid); rect(c, 45, 9, 3, 1, P.glassMid);
      rect(c, 22, 10, 4, 1, P.glassMid); rect(c, 46, 10, 4, 1, P.glassMid);
      rect(c, 21, 11, 3, 1, P.glassMid); rect(c, 48, 11, 3, 1, P.glassMid);
      rect(c, 20, 12, 3, 1, P.glassMid); rect(c, 49, 12, 3, 1, P.glassMid);
      c.globalAlpha = GLASS_HI_A;
      rect(c, 34, 9, 4, 1, P.glassHi); ditherRow(c, 38, 9, 1, P.glassHi, P.glassMid, 0);
      rect(c, 34, 10, 3, 1, P.glassHi); ditherRow(c, 37, 10, 1, P.glassHi, P.glassMid, 1);
      rect(c, 34, 11, 3, 1, P.glassHi); rect(c, 34, 12, 3, 1, P.glassHi);
      c.globalAlpha = 1;
    }
    // louver slats over the top two glass rows: grey-black slats with a steel
    // glint and an ink shadow line; the tinted glass and seats peek out below
    if (louvers) {
      rect(c, 21, 9, 30, 1, P.ink); rect(c, 22, 9, 28, 1, P.tread);
      rect(c, 24, 9, 24, 1, P.steelLo); rect(c, 28, 9, 6, 1, P.steelMid); rect(c, 43, 9, 6, 1, P.ink2);
      rect(c, 19, 10, 34, 1, P.ink); rect(c, 20, 10, 32, 1, P.tread);
      rect(c, 22, 10, 28, 1, P.steelLo); rect(c, 26, 10, 6, 1, P.steelMid); rect(c, 44, 10, 6, 1, P.ink2);
      rect(c, 21, 11, 2, 1, P.ink2); rect(c, 49, 11, 2, 1, P.ink2);
    }
    // black base band row 13
    rect(c, 10, 13, 52, 1, P.ink); rect(c, 13, 13, 46, 1, P.ink2);
  }

  // ---- NVintage cabins (rows 5..13): the same footprint, smooth modern shapes ----
  // Open-top NVintage: low body-colour roll hoop (rows 5..7), ink seal under
  // it, a wide black cockpit with lit sails and two grey-and-red bucket seats.
  function nvConv(c, P) {
    rect(c, 19, 5, 34, 1, P.hi); rect(c, 23, 5, 26, 1, P.white);
    rect(c, 18, 6, 36, 1, P.hi); rect(c, 22, 6, 28, 1, P.white);
    rect(c, 18, 6, 1, 1, P.edge); rect(c, 53, 6, 1, 1, P.edge);
    rect(c, 17, 7, 38, 1, P.hi); rect(c, 21, 7, 30, 1, P.white);
    rect(c, 17, 7, 2, 1, P.silver); rect(c, 53, 7, 2, 1, P.silver);
    rect(c, 17, 7, 1, 1, P.edge); rect(c, 54, 7, 1, 1, P.edge);
    rect(c, 16, 8, 40, 1, P.ink);
    const OP = [[9, 21, 50], [10, 20, 51], [11, 19, 52], [12, 18, 53], [13, 17, 54]];
    for (let i = 0; i < OP.length; i++) {
      const y = OP[i][0], a = OP[i][1], b = OP[i][2], r = 71 - CAB_LEFT[y - 5];
      rect(c, a, y, b - a + 1, 1, P.ink);
      for (let x = CAB_LEFT[y - 5] + 1; x < a; x++) { const d = a - x; rect(c, x, y, 1, 1, d === 1 ? P.white : (d === 2 ? P.hi : (y <= 11 ? P.hi : P.silver))); }
      for (let x = r - 1; x > b; x--) { const d = x - b; rect(c, x, y, 1, 1, d === 1 ? P.white : (d === 2 ? P.hi : (y <= 11 ? P.hi : P.silver))); }
    }
    rect(c, 15, 9, 2, 1, P.white); rect(c, 55, 9, 2, 1, P.white);
    rect(c, 13, 11, 2, 1, P.white); rect(c, 57, 11, 2, 1, P.white);
    const SL = [[9, 26, 31, 'T'], [10, 23, 32, 'H'], [11, 22, 32, 'B'], [12, 22, 32, 'B'], [13, 22, 32, 'D']];
    for (let i = 0; i < SL.length; i++) {
      const s = SL[i];
      seatRow(c, s[0], s[1], s[2], P, false, s[3]);
      seatRow(c, s[0], 71 - s[2], 71 - s[1], P, false, s[3]);
    }
    rect(c, 33, 11, 6, 2, P.ink); rect(c, 34, 11, 4, 2, P.steelLo);
    rect(c, 35, 11, 2, 1, P.steelMid); rect(c, 34, 12, 1, 1, P.steelMid);
  }

  // Hardtop NVintage: body-colour roof crown (row 5) over an ink seal (row 6),
  // then a tall see-through glass canopy (rows 7..12) framed by wide
  // body-colour C-pillars and an ink window frame, with two bucket seats, the
  // mirror and soft sky glints, over a dark cowl seal on body-colour
  // shoulders (row 13).
  function nvHard(c, P) {
    rect(c, 19, 5, 34, 1, P.hi); rect(c, 24, 5, 24, 1, P.white);
    rect(c, 18, 6, 36, 1, P.ink); rect(c, 20, 6, 32, 1, P.ink2);
    const GL = [[7, 23, 48], [8, 22, 49], [9, 21, 50], [10, 19, 52], [11, 19, 52], [12, 18, 53]];
    for (let i = 0; i < GL.length; i++) {
      const y = GL[i][0], ga = GL[i][1], gb = GL[i][2];
      cPillar(c, y, ga, gb, P);
      rect(c, ga - 2, y, 2, 1, P.ink); rect(c, gb + 1, y, 2, 1, P.ink);
      glassRow(c, y, ga, gb, P);
    }
    const SL = [[8, 25, 31, 'T'], [9, 25, 31, 'H'], [10, 23, 32, 'B'], [11, 23, 32, 'B'], [12, 23, 32, 'D']];
    for (let i = 0; i < SL.length; i++) {
      const s = SL[i];
      seatRow(c, s[0], s[1], s[2], P, true, s[3]);
      seatRow(c, s[0], 71 - s[2], 71 - s[1], P, true, s[3]);
    }
    c.globalAlpha = GLASS_MID_A;
    rect(c, 24, 7, 3, 1, P.glassMid); rect(c, 45, 7, 3, 1, P.glassMid);
    rect(c, 23, 8, 3, 1, P.glassMid); rect(c, 46, 8, 3, 1, P.glassMid);
    rect(c, 22, 9, 3, 1, P.glassMid); rect(c, 47, 9, 3, 1, P.glassMid);
    rect(c, 20, 10, 3, 1, P.glassMid); rect(c, 49, 10, 3, 1, P.glassMid);
    rect(c, 20, 11, 3, 1, P.glassMid); rect(c, 49, 11, 3, 1, P.glassMid);
    rect(c, 19, 12, 3, 1, P.glassMid); rect(c, 50, 12, 3, 1, P.glassMid);
    c.globalAlpha = GLASS_HI_A;
    rect(c, 26, 7, 4, 1, P.glassHi); ditherRow(c, 30, 7, 2, P.glassHi, P.glassMid, 0);
    rect(c, 33, 8, 4, 1, P.glassHi); ditherRow(c, 37, 8, 1, P.glassHi, P.glassMid, 0);
    rect(c, 33, 9, 4, 1, P.glassHi); ditherRow(c, 37, 9, 1, P.glassHi, P.glassMid, 1);
    rect(c, 34, 10, 3, 1, P.glassHi); rect(c, 34, 11, 3, 1, P.glassHi); rect(c, 34, 12, 3, 1, P.glassHi);
    c.globalAlpha = 1;
    // rear-view mirror at the top centre of the glass
    rect(c, 33, 7, 6, 1, P.ink); rect(c, 34, 7, 4, 1, P.ink2); rect(c, 34, 7, 3, 1, P.glassMid); rect(c, 34, 7, 1, 1, P.glassHi);
    rect(c, 34, 8, 4, 1, P.ink); rect(c, 35, 8, 2, 1, P.ink2);
    // dark cowl seal on body-colour shoulders row 13
    rect(c, 13, 13, 46, 1, P.ink); rect(c, 15, 13, 42, 1, P.ink2);
  }

  // T-top NVintage (from the attached silhouette): low roof crown (row 5), a
  // roof plane with two tinted T-top panels either side of the centre spine
  // (row 6), an ink roof seal (row 7), then a see-through rear glass (rows
  // 8..12) framed by wide body-colour C-pillars, the two bucket seats behind
  // it, soft sky glints and a dark cowl seal on body-colour shoulders.
  function nvTtop(c, P, louvers) {
    rect(c, 19, 5, 34, 1, P.hi); rect(c, 24, 5, 24, 1, P.white);
    rect(c, 18, 6, 36, 1, P.hi);
    rect(c, 20, 6, 2, 1, P.white); rect(c, 50, 6, 2, 1, P.white);
    for (const [a, b] of [[22, 33], [38, 49]]) {
      rect(c, a, 6, b - a + 1, 1, P.ink);
      glassRow(c, 6, a + 1, b - 1, P);
      c.globalAlpha = 0.26; rect(c, a + 1, 6, b - a - 1, 1, P.glass); c.globalAlpha = 1;
      c.globalAlpha = GLASS_HI_A; rect(c, a + 2, 6, 3, 1, P.glassHi); ditherRow(c, a + 5, 6, 3, P.glassHi, P.glassMid, 0); c.globalAlpha = 1;
    }
    rect(c, 34, 6, 4, 1, P.hi); rect(c, 35, 6, 2, 1, P.white);
    // ink roof trailing seal row 7
    rect(c, 17, 7, 38, 1, P.ink); rect(c, 19, 7, 34, 1, P.ink2);
    // rear glass rows 8..12 between wide body-colour C-pillars, ink frame,
    // see-through pane
    const GL = [[8, 22, 49], [9, 21, 50], [10, 21, 50], [11, 20, 51], [12, 19, 52]];
    for (let i = 0; i < GL.length; i++) {
      const y = GL[i][0], ga = GL[i][1], gb = GL[i][2];
      cPillar(c, y, ga, gb, P);
      rect(c, ga - 2, y, 2, 1, P.ink); rect(c, gb + 1, y, 2, 1, P.ink);
      glassRow(c, y, ga, gb, P);
    }
    const SL = louvers ? [[10, 24, 33, 'H'], [11, 23, 32, 'B'], [12, 23, 32, 'D']]
                       : [[8, 26, 31, 'T'], [9, 25, 32, 'H'], [10, 23, 32, 'B'], [11, 23, 32, 'B'], [12, 23, 32, 'D']];
    for (let i = 0; i < SL.length; i++) {
      const s = SL[i];
      seatRow(c, s[0], s[1], s[2], P, true, s[3]);
      seatRow(c, s[0], 71 - s[2], 71 - s[1], P, true, s[3]);
    }
    if (!louvers) {
      c.globalAlpha = GLASS_MID_A;
      rect(c, 23, 8, 3, 1, P.glassMid); rect(c, 44, 8, 4, 1, P.glassMid);
      rect(c, 22, 9, 3, 1, P.glassMid); rect(c, 46, 9, 3, 1, P.glassMid);
      rect(c, 22, 10, 3, 1, P.glassMid); rect(c, 46, 10, 3, 1, P.glassMid);
      rect(c, 21, 11, 3, 1, P.glassMid); rect(c, 47, 11, 4, 1, P.glassMid);
      rect(c, 20, 12, 3, 1, P.glassMid); rect(c, 49, 12, 3, 1, P.glassMid);
      c.globalAlpha = GLASS_HI_A;
      rect(c, 33, 8, 4, 1, P.glassHi); ditherRow(c, 37, 8, 2, P.glassHi, P.glassMid, 0);
      rect(c, 33, 9, 4, 1, P.glassHi); ditherRow(c, 37, 9, 2, P.glassHi, P.glassMid, 1);
      rect(c, 34, 10, 3, 1, P.glassHi); rect(c, 34, 11, 3, 1, P.glassHi); rect(c, 34, 12, 3, 1, P.glassHi);
      c.globalAlpha = 1;
    }
    if (louvers) {
      rect(c, 20, 8, 32, 1, P.ink); rect(c, 21, 8, 30, 1, P.tread);
      rect(c, 23, 8, 26, 1, P.steelLo); rect(c, 27, 8, 6, 1, P.steelMid); rect(c, 43, 8, 6, 1, P.ink2);
      rect(c, 19, 9, 34, 1, P.ink); rect(c, 20, 9, 32, 1, P.tread);
      rect(c, 22, 9, 28, 1, P.steelLo); rect(c, 25, 9, 6, 1, P.steelMid); rect(c, 43, 9, 6, 1, P.ink2);
      rect(c, 22, 10, 2, 1, P.ink2); rect(c, 49, 10, 2, 1, P.ink2);
    }
    // dark cowl seal on body-colour shoulders row 13
    rect(c, 13, 13, 46, 1, P.ink); rect(c, 15, 13, 42, 1, P.ink2);
  }

  function nvCab(c, P, cls) {
    if (cls === 'hard') nvHard(c, P);
    else if (cls === 'ttop') nvTtop(c, P, false);
    else if (cls === 'louver') nvTtop(c, P, true);
    else nvConv(c, P);
  }

  // NVintage lower body (rows 14..39): ducktail spoiler lip over a dark
  // shadow, body-colour deck edge, a full-width black lightbar panel with
  // amber corner blocks and a red light bar, a smooth body-colour bumper with
  // a crease line and dark corner vents, a diffuser with a bright strip and a
  // black base. Mirrors sit on the shoulder corners (skipped in turn frames).
  function nvRear(c, P, skipMirror) {
    const seg = (x, y, w, h, col) => { rect(c, x, y, w, h, col); rect(c, CAR_W - x - w, y, w, h, col); };
    // ducktail spoiler lip (rows 14..15) and its shadow (row 16)
    rect(c, 5, 14, 62, 1, P.hi); rect(c, 5, 14, 1, 1, P.edge); rect(c, 66, 14, 1, 1, P.edge);
    rect(c, 13, 14, 46, 1, P.white); ditherRow(c, 9, 14, 4, P.white, P.hi, 0); ditherRow(c, 59, 14, 4, P.hi, P.white, 1);
    rect(c, 3, 15, 66, 1, P.silver); rect(c, 3, 15, 1, 1, P.edge); rect(c, 68, 15, 1, 1, P.edge);
    rect(c, 5, 15, 62, 1, P.hi); ditherRow(c, 8, 15, 56, P.hi, P.silver, 1);
    seg(4, 15, 2, 1, P.silver); seg(4, 15, 1, 1, P.white);
    ditherRow(c, 10, 15, 6, P.hi, P.white, 0); ditherRow(c, 56, 15, 6, P.white, P.hi, 1);
    rect(c, 1, 16, 70, 1, P.dk); rect(c, 1, 16, 1, 1, P.edge); rect(c, 70, 16, 1, 1, P.edge);
    ditherRow(c, 3, 16, 66, P.dk, P.ink, 1); rect(c, 12, 16, 48, 1, P.ink);
    // deck edge (row 17): body colour under the spoiler with a centre seam
    rect(c, 0, 17, 72, 1, P.hi); rect(c, 0, 17, 1, 1, P.edge); rect(c, 71, 17, 1, 1, P.edge);
    ditherRow(c, 2, 17, 68, P.hi, P.silver, 0); rect(c, 26, 17, 20, 1, P.silver);
    rect(c, 35, 17, 2, 1, P.dk);
    seg(2, 17, 3, 1, P.white);
    // mirrors: two dark pods with bright caps on the shoulder corners
    if (!skipMirror) {
      seg(2, 13, 8, 1, P.hi); seg(3, 13, 6, 1, P.white);
      seg(1, 14, 8, 1, P.ink2); seg(1, 14, 1, 1, P.edge); seg(8, 14, 1, 1, P.edge); seg(2, 14, 1, 1, P.glassMid);
      seg(1, 15, 7, 1, P.ink3); seg(1, 15, 1, 1, P.ink2);
    }
    // full-width black lightbar panel (rows 18..24)
    rect(c, 0, 18, 72, 7, P.ink); rect(c, 0, 18, 1, 7, P.edge); rect(c, 71, 18, 1, 7, P.edge);
    seg(0, 18, 4, 1, P.silver); seg(1, 18, 2, 1, P.hi);
    seg(0, 19, 4, 1, P.hi); seg(1, 19, 2, 1, P.white);
    seg(0, 20, 4, 1, P.silver); seg(0, 21, 4, 1, P.mid); seg(0, 22, 4, 1, P.lo); seg(0, 23, 4, 1, P.dk);
    seg(0, 18, 1, 6, P.edge);
    // amber corner blocks (rows 20..23) outboard of the red bar
    seg(5, 20, 3, 1, P.amber); seg(6, 20, 1, 1, P.amberHi);
    seg(4, 21, 5, 1, P.amber); seg(5, 21, 2, 1, P.amberHi);
    seg(4, 22, 5, 1, P.amber); seg(5, 22, 2, 1, P.amberHi); seg(8, 22, 1, 1, P.amberLo);
    seg(5, 23, 3, 1, P.amberLo); seg(6, 23, 1, 1, P.amber);
    // red light bar (x=10..61, rows 20..23): crimson bar with a bright sweep
    // left of centre and a centre highlight, darker toward the right end
    rect(c, 10, 20, 52, 1, P.red); rect(c, 12, 20, 16, 1, P.redHi); rect(c, 40, 20, 9, 1, P.redHi);
    rect(c, 10, 21, 52, 1, P.red); rect(c, 11, 21, 14, 1, P.redHi); rect(c, 34, 21, 7, 1, P.redHi); rect(c, 54, 21, 6, 1, P.redLo);
    rect(c, 10, 22, 52, 1, P.red); rect(c, 11, 22, 10, 1, P.redHi); rect(c, 30, 22, 6, 1, P.red); rect(c, 56, 22, 4, 1, P.redLo);
    rect(c, 10, 23, 52, 1, P.redLo); rect(c, 11, 23, 18, 1, P.red); ditherRow(c, 30, 23, 14, P.red, P.redLo, 0); rect(c, 46, 23, 10, 1, P.red);
    rect(c, 9, 20, 1, 4, P.ink); rect(c, 62, 20, 1, 4, P.ink);       // ink gaps either side of the bar
    rect(c, 35, 20, 1, 4, P.redLo);                                 // centre seam
    rect(c, 0, 24, 72, 1, P.ink); seg(1, 24, 2, 1, P.dk);
    // smooth body-colour bumper (rows 25..32) with a crease line (row 29)
    rect(c, 0, 25, 72, 1, P.hi); rect(c, 0, 25, 1, 1, P.edge); rect(c, 71, 25, 1, 1, P.edge);
    ditherRow(c, 2, 25, 68, P.hi, P.white, 0); rect(c, 9, 25, 18, 1, P.white); rect(c, 45, 25, 18, 1, P.white);
    rect(c, 0, 26, 72, 1, P.silver); rect(c, 0, 26, 1, 1, P.edge); rect(c, 71, 26, 1, 1, P.edge);
    ditherRow(c, 2, 26, 68, P.silver, P.hi, 1); rect(c, 28, 26, 16, 1, P.hi);
    rect(c, 0, 27, 72, 1, P.silver); rect(c, 0, 27, 1, 1, P.edge); rect(c, 71, 27, 1, 1, P.edge);
    seg(2, 27, 3, 1, P.hi);
    rect(c, 0, 28, 72, 1, P.mid); rect(c, 0, 28, 1, 1, P.edge); rect(c, 71, 28, 1, 1, P.edge);
    ditherRow(c, 2, 28, 68, P.mid, P.silver, 1);
    rect(c, 0, 29, 72, 1, P.mid); rect(c, 0, 29, 1, 1, P.edge); rect(c, 71, 29, 1, 1, P.edge);
    ditherRow(c, 2, 29, 68, P.mid, P.lo, 1); rect(c, 8, 29, 56, 1, P.dk);
    rect(c, 0, 30, 72, 1, P.lo); rect(c, 0, 30, 1, 1, P.edge); rect(c, 71, 30, 1, 1, P.edge);
    ditherRow(c, 2, 30, 68, P.lo, P.mid, 0);
    rect(c, 0, 31, 72, 1, P.lo); rect(c, 0, 31, 1, 1, P.edge); rect(c, 71, 31, 1, 1, P.edge);
    ditherRow(c, 2, 31, 68, P.lo, P.dk, 1);
    rect(c, 0, 32, 72, 1, P.dk); rect(c, 0, 32, 1, 1, P.edge); rect(c, 71, 32, 1, 1, P.edge);
    ditherRow(c, 2, 32, 68, P.dk, P.deep, 1);
    // centre seam and dark vents in the bumper corners
    rect(c, 35, 26, 2, 1, P.mid); rect(c, 35, 27, 2, 1, P.dk); rect(c, 35, 28, 2, 1, P.lo); rect(c, 35, 30, 2, 1, P.dk); rect(c, 35, 31, 2, 1, P.ink);
    for (let y = 28; y <= 32; y++) { rect(c, 1, y, 4, 1, P.ink); rect(c, 67, y, 4, 1, P.ink); }
    rect(c, 2, 29, 2, 3, P.ink2); rect(c, 68, 29, 2, 3, P.ink2);
    rect(c, 0, 28, 1, 5, P.edge); rect(c, 71, 28, 1, 5, P.edge);
    // diffuser (rows 33..37): dark shadow, bright diffuser strip, dark lip
    rect(c, 0, 33, 72, 1, P.dk); rect(c, 0, 33, 1, 1, P.edge); rect(c, 71, 33, 1, 1, P.edge);
    rect(c, 8, 33, 56, 1, P.ink); ditherRow(c, 5, 33, 3, P.dk, P.ink, 0); ditherRow(c, 64, 33, 3, P.ink, P.dk, 1);
    rect(c, 0, 34, 72, 1, P.dk); rect(c, 0, 34, 1, 1, P.edge); rect(c, 71, 34, 1, 1, P.edge);
    rect(c, 6, 34, 60, 1, P.steelLo); rect(c, 8, 34, 56, 1, P.steelMid); rect(c, 12, 34, 48, 1, P.steel);
    rect(c, 15, 34, 18, 1, P.white); ditherRow(c, 33, 34, 5, P.white, P.steel, 0); rect(c, 50, 34, 10, 1, P.steelMid); rect(c, 60, 34, 4, 1, P.steelLo);
    rect(c, 0, 35, 72, 1, P.ink); rect(c, 0, 35, 1, 1, P.edge); rect(c, 71, 35, 1, 1, P.edge);
    ditherRow(c, 6, 35, 60, P.ink, P.edge, 1); rect(c, 14, 35, 44, 1, P.ink2);
    rect(c, 0, 36, 72, 1, P.ink); rect(c, 0, 36, 1, 1, P.edge); rect(c, 71, 36, 1, 1, P.edge);
    ditherRow(c, 4, 36, 64, P.dk, P.ink, 0); rect(c, 18, 36, 36, 1, P.ink2);
    rect(c, 1, 37, 70, 1, P.dk); rect(c, 1, 37, 1, 1, P.edge); rect(c, 70, 37, 1, 1, P.edge);
    ditherRow(c, 4, 37, 64, P.dk, P.deep, 0); rect(c, 10, 37, 52, 1, P.ink); rect(c, 14, 37, 44, 1, P.ink2);
    rect(c, 4, 38, 64, 1, P.ink); rect(c, 4, 38, 1, 1, P.edge); rect(c, 67, 38, 1, 1, P.edge);
    ditherRow(c, 8, 38, 56, P.ink, P.ink2, 1);
    rect(c, 8, 39, 56, 1, P.ink); rect(c, 8, 39, 1, 1, P.edge); rect(c, 63, 39, 1, 1, P.edge);
  }

  // Straight rear body of one car class. Both families share the low wide-body
  // wedge, the wheels, the mirrors and the row layout. Family 0 (Classic)
  // draws the tall cabin (rows 5..13) over the reference-style lower body:
  // bright hoop / cowl ridge (row 14), dark cowl band with a wide slot (row
  // 15), body-colour deck lid (rows 16..17), deck seam (row 18), black
  // tail-band line (row 19), full-width black tail band (rows 20..24) with
  // amber turn signals, red lamp clusters, a wide grey plate and body-colour
  // corner caps, body-colour bumper with one long white highlight strip (rows
  // 25..32), shadow band (row 33) and a valance with a wide black vent, steel
  // exhaust tips and a rounded black base (rows 34..39). Family 1 (NVintage)
  // draws its own cabin and the nvRear lower body instead (ducktail spoiler,
  // lightbar tail, smooth bumper, diffuser). Rear tyres tuck into the bottom
  // corners.
  function carRear(c, P, skipLeft, skipMirror, cls, spin) {
    cls = cls || 'conv';
    if (!skipLeft) carWheel(c, 7, 33, 7, !!spin, P);
    carWheel(c, 64, 33, 7, false, P);

    // whip antenna on the roof centre (T-top and T-top louver classes)
    if (cls === 'ttop' || cls === 'louver') {
      rect(c, 35, 1, 2, 1, P.glassHi);
      rect(c, 35, 2, 2, 2, P.ink3);
      rect(c, 34, 4, 4, 1, P.ink2);
    }

    // stepped wide-body silhouette with a 1px dark outline: the narrow cabin
    // rows 5..13 (family roof silhouette) then the wide lower body rows 14..39
    const top = TOP_ROWS[P.fam | 0] || TOP_ROWS[0];
    for (let i = 0; i < top.length; i++) {
      const y = top[i][0], w = top[i][1], col = P[top[i][2]];
      const x0 = CAR_CX - Math.floor(w / 2);
      rect(c, x0, y, w, 1, col);
      rect(c, x0, y, 1, 1, P.edge); rect(c, x0 + w - 1, y, 1, 1, P.edge);
    }
    for (let i = 0; i < BODY_ROWS.length; i++) {
      const y = BODY_ROWS[i][0], w = BODY_ROWS[i][1], col = P[BODY_ROWS[i][2]];
      const x0 = CAR_CX - Math.floor(w / 2);
      rect(c, x0, y, w, 1, col);
      rect(c, x0, y, 1, 1, P.edge); rect(c, x0 + w - 1, y, 1, 1, P.edge);
    }

    // class cabin (rows 5..13) and the family's lower body
    if ((P.fam | 0) === 1) {
      nvCab(c, P, cls);
      nvRear(c, P, skipMirror);
      return;
    }
    if (cls === 'hard') cabHard(c, P);
    else if (cls === 'ttop') cabTtop(c, P, false);
    else if (cls === 'louver') cabTtop(c, P, true);
    else cabConv(c, P);

    const seg = (x, y, w, h, col) => { rect(c, x, y, w, h, col); rect(c, CAR_W - x - w, y, w, h, col); };

    // hoop crown / cowl ridge (row 14): bright body-colour ridge with ink end
    // caps and dithered ends on the bright crown
    rect(c, 5, 14, 62, 1, P.hi);
    rect(c, 5, 14, 1, 1, P.edge); rect(c, 66, 14, 1, 1, P.edge);
    seg(6, 14, 3, 1, P.ink);
    rect(c, 14, 14, 44, 1, P.white);
    ditherRow(c, 10, 14, 4, P.hi, P.white, 0); ditherRow(c, 58, 14, 4, P.white, P.hi, 1);

    // cowl dark band (row 15): body ends, a wide black slot and dithered break
    rect(c, 3, 15, 66, 1, P.dk);
    rect(c, 3, 15, 1, 1, P.edge); rect(c, 68, 15, 1, 1, P.edge);
    seg(4, 15, 4, 1, P.hi); seg(5, 15, 2, 1, P.white);
    rect(c, 8, 15, 56, 1, P.ink);
    ditherRow(c, 9, 15, 6, P.ink, P.dk, 0); ditherRow(c, 57, 15, 6, P.dk, P.ink, 1);

    // rear-view mirrors: two black pods with bright top caps on short stalks at
    // the shoulder corners, visible on both sides just outside the hoop
    if (!skipMirror) {
      seg(2, 13, 8, 1, P.hi); seg(3, 13, 6, 1, P.white);        // bright top cap
      seg(1, 14, 8, 1, P.ink2);                                 // dark housing
      seg(1, 14, 1, 1, P.edge); seg(8, 14, 1, 1, P.edge);       // housing ends
      seg(2, 14, 1, 1, P.glassMid);                             // glass gleam
      seg(1, 15, 7, 1, P.ink3); seg(1, 15, 1, 1, P.ink2);       // underside, no gap under the housing
    }

    // rear deck lid (rows 16..17): bright lip, two lid seams, centre lock and
    // checkerboard dither toward the seam
    rect(c, 1, 16, 70, 1, P.hi); rect(c, 1, 16, 1, 1, P.edge); rect(c, 70, 16, 1, 1, P.edge);
    seg(2, 16, 3, 1, P.silver); seg(5, 16, 2, 1, P.hi);
    rect(c, 8, 16, 18, 1, P.white); rect(c, 46, 16, 18, 1, P.white);
    ditherRow(c, 26, 16, 3, P.white, P.hi, 0); ditherRow(c, 43, 16, 3, P.hi, P.white, 1);
    rect(c, 12, 16, 1, 1, P.ink2); rect(c, 59, 16, 1, 1, P.ink2);
    rect(c, 34, 16, 4, 1, P.ink); rect(c, 35, 16, 2, 1, P.steel); rect(c, 35, 16, 1, 1, P.steelLo);
    rect(c, 0, 17, 72, 1, P.silver); rect(c, 0, 17, 1, 1, P.edge); rect(c, 71, 17, 1, 1, P.edge);
    ditherRow(c, 6, 17, 60, P.hi, P.silver, 1);
    seg(2, 17, 3, 1, P.hi); seg(5, 17, 2, 1, P.white);
    rect(c, 12, 17, 1, 1, P.ink); rect(c, 59, 17, 1, 1, P.ink);
    rect(c, 34, 17, 4, 1, P.dk); rect(c, 35, 17, 2, 1, P.ink);

    // deck seam (row 18) and the black tail-band top line (row 19)
    rect(c, 0, 18, 72, 1, P.dk); rect(c, 0, 18, 1, 1, P.edge); rect(c, 71, 18, 1, 1, P.edge);
    seg(1, 18, 5, 1, P.hi); seg(2, 18, 3, 1, P.white);
    ditherRow(c, 6, 18, 2, P.hi, P.dk, 0); ditherRow(c, 64, 18, 2, P.dk, P.hi, 1);
    rect(c, 8, 18, 56, 1, P.ink);
    rect(c, 0, 19, 72, 1, P.ink);

    // full-width black tail-light band (rows 20..23) plus the dark seam row 24:
    // body-colour corner caps, amber turn-signal blocks outboard (x=5..7 and
    // 64..66), red multi-block lamp clusters either side of a wide grey centre
    // plate (x=22..49) with ink dividers
    rect(c, 0, 20, 72, 4, P.ink);
    seg(0, 20, 4, 1, P.hi); seg(1, 20, 2, 1, P.white);
    seg(0, 21, 4, 1, P.silver); seg(1, 21, 2, 1, P.hi);
    seg(0, 22, 4, 1, P.mid); seg(1, 22, 2, 1, P.silver);
    seg(0, 23, 4, 1, P.dk); seg(1, 23, 2, 1, P.lo);
    seg(0, 20, 1, 4, P.edge);
    seg(5, 20, 3, 1, P.amber); seg(6, 20, 1, 1, P.amberHi);
    seg(5, 21, 3, 1, P.amber); seg(5, 21, 2, 1, P.amberHi);
    seg(5, 22, 3, 1, P.amber); seg(6, 22, 2, 1, P.amberHi);
    seg(5, 23, 3, 1, P.amberLo); seg(6, 23, 1, 1, P.amber);
    seg(9, 20, 11, 1, P.red); seg(10, 20, 3, 1, P.redHi); seg(14, 20, 2, 1, P.redLo); seg(16, 20, 3, 1, P.redHi); seg(19, 20, 1, 1, P.redLo);
    seg(9, 21, 11, 1, P.red); seg(10, 21, 2, 1, P.redHi); seg(13, 21, 4, 1, P.red); seg(17, 21, 2, 1, P.redHi); seg(9, 21, 1, 1, P.redLo); seg(19, 21, 1, 1, P.redLo);
    seg(9, 22, 11, 1, P.redLo); seg(10, 22, 5, 1, P.red); seg(16, 22, 3, 1, P.red); seg(19, 22, 1, 1, P.redLo);
    seg(9, 23, 11, 1, P.redLo); ditherRow(c, 10, 23, 9, P.red, P.redLo, 0); ditherRow(c, 53, 23, 9, P.red, P.redLo, 0);
    rect(c, 20, 20, 2, 4, P.ink); rect(c, 50, 20, 2, 4, P.ink);
    // grey centre plate: bright top, flat face, dithered lower lip, ink shadow
    rect(c, 22, 20, 28, 1, P.steel); rect(c, 28, 20, 6, 1, P.white);
    rect(c, 22, 21, 28, 1, P.steelMid); rect(c, 23, 21, 6, 1, P.steel);
    rect(c, 22, 22, 28, 1, P.steelLo); ditherRow(c, 24, 22, 24, P.steelMid, P.steelLo, 0);
    rect(c, 22, 23, 28, 1, P.ink);
    rect(c, 0, 24, 72, 1, P.ink); seg(1, 24, 2, 1, P.dk);

    // body-colour bumper (rows 25..32): lit top edge, one long white highlight
    // strip, then shade steps bridged with checkerboard dither down to the dark
    // lower shadow
    rect(c, 0, 25, 72, 1, P.hi); rect(c, 0, 25, 1, 1, P.edge); rect(c, 71, 25, 1, 1, P.edge);
    seg(1, 25, 4, 1, P.silver); seg(6, 25, 2, 1, P.white);
    ditherRow(c, 8, 25, 56, P.hi, P.white, 0);
    rect(c, 0, 26, 72, 1, P.silver); rect(c, 0, 26, 1, 1, P.edge); rect(c, 71, 26, 1, 1, P.edge);
    ditherRow(c, 2, 26, 68, P.hi, P.silver, 1);
    rect(c, 9, 26, 54, 1, P.white);
    rect(c, 0, 27, 72, 1, P.hi); rect(c, 0, 27, 1, 1, P.edge); rect(c, 71, 27, 1, 1, P.edge);
    ditherRow(c, 2, 27, 68, P.hi, P.white, 0);
    ditherRow(c, 12, 27, 48, P.white, P.hi, 1);
    rect(c, 0, 28, 72, 1, P.silver); rect(c, 0, 28, 1, 1, P.edge); rect(c, 71, 28, 1, 1, P.edge);
    ditherRow(c, 2, 28, 68, P.silver, P.hi, 1);
    seg(10, 28, 4, 1, P.white);
    rect(c, 0, 29, 72, 1, P.mid); rect(c, 0, 29, 1, 1, P.edge); rect(c, 71, 29, 1, 1, P.edge);
    ditherRow(c, 2, 29, 68, P.mid, P.silver, 1);
    seg(7, 29, 4, 1, P.silver);
    rect(c, 0, 30, 72, 1, P.lo); rect(c, 0, 30, 1, 1, P.edge); rect(c, 71, 30, 1, 1, P.edge);
    ditherRow(c, 2, 30, 68, P.lo, P.mid, 1);
    seg(7, 30, 4, 1, P.mid);
    rect(c, 0, 31, 72, 1, P.dk); rect(c, 0, 31, 1, 1, P.edge); rect(c, 71, 31, 1, 1, P.edge);
    ditherRow(c, 2, 31, 68, P.dk, P.lo, 0);
    seg(6, 31, 5, 1, P.lo);
    rect(c, 0, 32, 72, 1, P.dk); rect(c, 0, 32, 1, 1, P.edge); rect(c, 71, 32, 1, 1, P.edge);
    ditherRow(c, 4, 32, 64, P.dk, P.deep, 1);

    // lower valance (rows 33..37): body-colour side tips with glints around a
    // wide black vent, steel exhaust tips and a dim lip, then the rounded black
    // base on rows 38..39
    rect(c, 0, 33, 72, 1, P.dk); rect(c, 0, 33, 1, 1, P.edge); rect(c, 71, 33, 1, 1, P.edge);
    ditherRow(c, 2, 33, 68, P.dk, P.lo, 0);
    seg(3, 33, 6, 1, P.hi); seg(5, 33, 2, 1, P.white);
    rect(c, 12, 33, 48, 1, P.ink); ditherRow(c, 9, 33, 3, P.dk, P.ink, 0); ditherRow(c, 60, 33, 3, P.ink, P.dk, 1);
    rect(c, 0, 34, 72, 1, P.ink); rect(c, 0, 34, 1, 1, P.edge); rect(c, 71, 34, 1, 1, P.edge);
    seg(2, 34, 7, 1, P.dk); seg(4, 34, 4, 1, P.lo); seg(5, 34, 2, 1, P.hi);
    rect(c, 12, 34, 48, 1, P.ink2); ditherRow(c, 10, 34, 2, P.ink2, P.ink, 1); ditherRow(c, 60, 34, 2, P.ink, P.ink2, 0);
    rect(c, 0, 35, 72, 1, P.ink); rect(c, 0, 35, 1, 1, P.edge); rect(c, 71, 35, 1, 1, P.edge);
    seg(2, 35, 6, 1, P.dk); seg(3, 35, 4, 1, P.lo); seg(4, 35, 2, 1, P.hi);
    rect(c, 14, 35, 44, 1, P.ink2);
    rect(c, 0, 36, 72, 1, P.ink); rect(c, 0, 36, 1, 1, P.edge); rect(c, 71, 36, 1, 1, P.edge);
    seg(2, 36, 5, 1, P.dk); seg(3, 36, 3, 1, P.lo); seg(4, 36, 2, 1, P.hi);
    rect(c, 17, 36, 38, 1, P.ink2);
    seg(22, 36, 4, 1, P.steelLo); seg(23, 36, 2, 1, P.steelMid);
    rect(c, 1, 37, 70, 1, P.dk); rect(c, 1, 37, 1, 1, P.edge); rect(c, 70, 37, 1, 1, P.edge);
    ditherRow(c, 4, 37, 64, P.dk, P.deep, 0);
    rect(c, 10, 37, 52, 1, P.ink); rect(c, 14, 37, 44, 1, P.ink2);
    rect(c, 4, 38, 64, 1, P.ink); rect(c, 4, 38, 1, 1, P.edge); rect(c, 67, 38, 1, 1, P.edge);
    ditherRow(c, 8, 38, 56, P.ink, P.ink2, 1);
    rect(c, 8, 39, 56, 1, P.ink); rect(c, 8, 39, 1, 1, P.edge); rect(c, 63, 39, 1, 1, P.edge);
  }
  function rearSprite(spin, P, skipLeft, skipMirror, cls) {
    const [cv, c] = mk(CAR_W, CAR_H);
    carRear(c, P, skipLeft, skipMirror, cls, spin);
    return cv;
  }

  // ---- turn frames (3/4 views) ----------------------------------------------
  // Drawn as a solid 3D body, the way the reference sheets draw turn frames.
  // The car never shrinks and never skews. When it turns, the greenhouse
  // (roof, glass, seats, antenna, T-panels, louvers) stays close to the car's
  // own centreline and only shifts a little; the lower tail (deck, lamps,
  // bumper, valance) swings further out to the side and narrows. The near
  // side fills the space between them so nothing inside the outline is open:
  //  - the C-pillar sail sweeps from the roof's near edge down to the fender
  //    shoulder, with a small side pillar frame;
  //  - the shoulder / sail base wedge (rows 13..15) is lit body colour;
  //  - the flank carries full detail: rounded front fender with light glints,
  //    dark front-wheel arch bar with the grey wheel face inside, dark side
  //    intake mouth, amber side marker, fuel flap, round front tyre shadow,
  //    and the door mirror pod with a solid base down to the fender top.
  // The sprite gets a little wider on the deep frames. Right-turn frames are
  // the left frames mirrored. The open-top convertible (conv) turn frames
  // also fuse the yellow convertible's near A-pillar and windscreen header
  // with the green roadster's C-pillar (roll-hoop leg): the side glass
  // between them is see-through with a slight alpha tint, so the level and
  // the cockpit show through.
  const TURN_W = 86;
  const TURN_DEF = [{ fl: 9, rw: 67 }, { fl: 15, rw: 64 }, { fl: 22, rw: 60 }];
  function turnAx(lean) { const d = TURN_DEF[lean - 1] || TURN_DEF[0]; return d.fl + d.rw / 2; }
  function curve(pts) {
    return function (x) {
      if (x <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) {
        if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
      }
      return pts[pts.length - 1][1];
    };
  }
  // Frame context proxy: maps reference-space rects to integer canvas rects
  // (x -> x0 + x*kx, y -> yRef + y*ky), keeping every rect at least 1 px wide
  // and 1 px tall, and forwards fillStyle, clearRect and globalAlpha.
  // Optional row window [c0, c1): rects are clamped to it, so one rear view can
  // be drawn in two parts (cabin and lower body) with different transforms.
  function frameCtx(c, x0, kx, yRef, ky, c0, c1) {
    const mx = (x) => x0 + Math.round(x * kx), my = (y) => yRef + Math.round(y * ky);
    const win = (p, q) => {
      if (c0 == null) return [p, q];
      p = Math.max(p, c0); q = Math.min(q, c1);
      return q > p ? [p, q] : null;
    };
    return {
      set fillStyle(v) { c.fillStyle = v; }, get fillStyle() { return c.fillStyle; },
      set globalAlpha(v) { c.globalAlpha = v; }, get globalAlpha() { return c.globalAlpha; },
      fillRect(x, y, w, h) { const a = mx(x), b = mx(x + w), r = win(my(y), my(y + h)); if (r) c.fillRect(a, r[0], Math.max(1, b - a), r[1] - r[0]); },
      clearRect(x, y, w, h) { const a = mx(x), b = mx(x + w), r = win(my(y), my(y + h)); if (r) c.clearRect(a, r[0], Math.max(1, b - a), r[1] - r[0]); },
      save() { c.save(); }, restore() { c.restore(); }
    };
  }
  function turnSprite(lean, spin, P, cls) {
    cls = cls || 'conv';
    const [cv, c] = mk(TURN_W, CAR_H);
    const def = TURN_DEF[lean - 1] || TURN_DEF[0];
    const rw = def.rw, fl = def.fl, kx = rw / CAR_W;
    const RL = fl, N = 0, xJoin = RL - 1;                // tail corner, flank front
    // flank body profile: rounded front fender top (rows 16..20) and a sill
    // that rises toward the front wheel arch (bottom row 39 at the tail corner)
    const topY = curve([[N, 20.4], [N + 1, 18.8], [N + 2, 17.6], [N + 3, 17.0], [N + 4, 16.6], [xJoin, 16.2]]);
    const botY = curve([[N, 31.6], [N + 1, 33.4], [N + 2, 34.6], [N + 3, 35.6], [N + fl * 0.26, 37.0], [N + fl * 0.42, 38.4], [N + fl * 0.60, 39.0], [xJoin, 39.0]]);

    // 1. flank body: shade bands bridged with checkerboard dither, a white
    // highlight along the fender top and an ink outline on the top row
    for (let x = N; x <= xJoin; x++) {
      const yb = Math.round(topY(x)), ybot = Math.round(botY(x));
      for (let y = yb; y <= ybot; y++) {
        const t = (y - yb) / Math.max(1, ybot - yb);
        let col;
        if (y === yb) col = P.edge;
        else if (y === yb + 1) col = P.white;
        else if (t < 0.15) col = P.hi;
        else if (t < 0.23) col = (((x + y) & 1) ? P.hi : P.silver);
        else if (t < 0.42) col = P.silver;
        else if (t < 0.50) col = (((x + y) & 1) ? P.silver : P.mid);
        else if (t < 0.66) col = P.mid;
        else if (t < 0.74) col = (((x + y) & 1) ? P.mid : P.lo);
        else if (t < 0.86) col = P.lo;
        else if (t < 0.94) col = P.dk;
        else col = P.edge;
        rect(c, x, y, 1, 1, col);
      }
    }
    // lit front face of the fender: the leftmost column takes the light
    {
      const yb = Math.round(topY(N)), ybot = Math.round(botY(N));
      for (let y = yb; y <= ybot; y++) rect(c, N, y, 1, 1, y === yb ? P.edge : (y <= yb + 2 ? P.white : (y < ybot - 1 ? P.hi : P.edge)));
      const y1 = Math.round(topY(N + 1));
      rect(c, N + 1, y1 + 1, 1, 2, P.white); rect(c, N + 1, y1 + 3, 1, 2, P.hi);
    }

    // 2. front wheel gap: a dark arch bar with the grey wheel face inside it,
    // a pale lip right of the bar and white glints along the bright strip
    const bw = fl >= 20 ? 3 : (fl >= 13 ? 2 : 1), bx = fl >= 20 ? 2 : 1;
    {
      const by0 = Math.round(topY(bx + bw)) + 3, by1 = Math.round(botY(bx + bw)) + 1;
      for (let y = by0; y <= Math.min(CAR_H - 1, by1); y++) {
        rect(c, bx, y, bw, 1, P.ink);
        if (bw >= 3) rect(c, bx + 1, y, 1, 1, P.ink2);
      }
      const gx = bx + (bw >> 1), gy0 = by0 + 1, gy1 = gy0 + Math.max(4, Math.round((by1 - by0) * 0.62));
      if (bw >= 2) {
        rect(c, gx, gy0, 1, gy1 - gy0 + 1, P.steelLo);
        rect(c, gx, gy0, 1, 2, P.steelMid);
        rect(c, gx, gy0 + 3, 1, 1, P.steel);
        rect(c, gx, gy0 + 5, 1, 2, P.steelLo);
      }
      const sx = bx + bw;
      for (let y = by0; y <= gy1 + 2 && y < CAR_H; y++) rect(c, sx, y, 1, 1, y <= by0 + 1 ? P.white : P.hi);
      rect(c, sx + 1, by0 + 1, 1, 2, P.white); rect(c, sx + 2, by0 + 3, 1, 1, P.white);
      rect(c, sx + 1, by0 + 6, 1, 2, P.white); rect(c, sx + 2, by0 + 9, 1, 1, P.white);
    }

    // 3. dark side intake mouth on the flank with a bright lip over it, a
    // swept lower edge, a vane glint and a pale trailing edge
    if (fl >= 13) {
      const vw = fl >= 20 ? 5 : 4, vx = Math.round(RL - fl * 0.50), vy0 = Math.round(topY(vx)) + 8, vh = fl >= 20 ? 6 : 5;
      rect(c, vx - 1, vy0 - 1, vw + 2, 1, P.hi); rect(c, vx, vy0 - 1, Math.max(1, vw - 2), 1, P.white);
      for (let q = 0; q < vh; q++) {
        const drop = q <= 2 ? 0 : q - 2, w = vw - drop;
        if (w < 1) break;
        rect(c, vx + drop, vy0 + q, w, 1, (q === 0 || q === vh - 1) ? P.ink : P.ink2);
      }
      rect(c, vx + 1, vy0 + 2, Math.max(1, vw - 2), 1, P.dk); rect(c, vx + vw - 3, vy0 + 3, 1, 1, P.lo);
      rect(c, vx + vw + 1, vy0, 1, vh - 2, P.hi);
    }

    // 4. amber side marker on the fender shoulder and the fuel flap on the
    // rear quarter
    {
      const mx = Math.max(bx + bw + 3, Math.round(RL * 0.52)), my = Math.round(topY(mx)) + 2;
      rect(c, mx, my, 2, 2, P.amber); rect(c, mx, my, 1, 1, P.amberHi); rect(c, mx + 1, my + 1, 1, 1, P.amberLo);
      rect(c, mx, my + 2, 2, 1, P.lo);
    }
    {
      const cx = RL - 4, cy = Math.round(topY(cx)) + 4;
      if (cx > bx + bw + 4) {
        rect(c, cx, cy, 3, 1, P.dk); rect(c, cx, cy + 1, 3, 1, P.lo); rect(c, cx, cy + 2, 3, 1, P.dk);
        rect(c, cx + 2, cy, 1, 3, P.hi);
      }
    }

    // 5. front tyre and shadow blob under the arch: round, so the bottom-left
    // corner stays open; it merges with the dark arch bar above it
    {
      const wx = N + Math.max(1.4, fl * 0.17), wy = 37.2;
      const rx = Math.max(2.0, fl * 0.15), ry = 3.6;
      ell(c, wx, wy, rx + 0.8, ry + 0.8, P.edge);
      ell(c, wx, wy, rx, ry, P.tire);
      ell(c, wx - 0.5, wy + 0.4, Math.max(1, rx - 1.4), Math.max(1, ry - 1.5), P.ink);
      rect(c, Math.round(wx) + 1, 34, 2, 1, P.tread);
    }

    // 6. door mirror pod on a solid dark base that goes down to the fender
    // top, so no see-through gap shows under the mirror
    {
      const mx = 2, mw = fl >= 20 ? 8 : (fl >= 13 ? 7 : 6), my = 13;
      rect(c, mx + 1, my, mw - 2, 1, P.hi); rect(c, mx + 2, my, 3, 1, P.white);
      rect(c, mx, my + 1, mw, 1, P.ink2); rect(c, mx, my + 1, 1, 1, P.edge); rect(c, mx + mw - 1, my + 1, 1, 1, P.edge);
      rect(c, mx + 1, my + 1, 1, 1, P.glassMid);
      rect(c, mx, my + 2, mw - 1, 1, P.ink3); rect(c, mx + mw - 2, my + 2, 2, 1, P.ink2);
      for (let x = mx; x <= mx + mw - 2; x++) {
        const yt = Math.round(topY(x));
        for (let y = my + 3; y < yt; y++) rect(c, x, y, 1, 1, P.ink2);
      }
    }

    // 7. the car seen as a solid 3D body. The greenhouse (roof, glass, seats)
    // sits near the car's own centreline and only shifts a little, while the
    // lower tail swings further out to the right and narrows; the near side
    // between them is body, not air:
    //  - the haunch fill (rows 14..19) and the C-pillar sail (rows 5..15)
    //    sweep from the roof's near edge down-left to the fender shoulder,
    //    so the sail lands on the flank top behind the mirror pod;
    //  - the near A-pillar is the bright diagonal frame 1..4 px wide;
    //  - the wedge below it (rows 14..17) is the lit shoulder / sail base.
    for (let y = 14; y <= 19; y++) {
      const xe = RL + Math.round(DECK_LEFT[y - 14] * kx) - 1;
      const xs = (y >= 14 && y <= 16) ? RL - 1 : RL;
      for (let x = xs; x <= xe; x++) {
        let col;
        if (y === 14) col = x >= xe - 1 ? P.white : P.hi;
        else if (y === 15) col = ((x + y) & 1) ? P.hi : P.white;
        else if (y === 16) col = x >= xe - 1 ? P.white : P.hi;
        else if (y === 17) col = ((x + y) & 1) ? P.hi : P.silver;
        else if (y === 18) col = P.silver;
        else col = ((x + y) & 1) ? P.silver : P.hi;
        rect(c, x, y, 1, 1, col);
      }
    }
    const x0c = Math.round(RL * 0.36), kxc = 1 - (1 - kx) * 0.36;   // cabin shift / width
    const pce = (y) => x0c + Math.round(CAB_LEFT[y - 5] * kxc) - 1;  // last col left of the cabin edge
    const foot = 2 + (fl >= 20 ? 8 : (fl >= 13 ? 7 : 6));          // right behind the mirror pod
    const top5 = pce(5) + 1;
    const sailC = curve([[5, top5], [9, Math.round(top5 * 0.55 + foot * 0.45)], [15, foot]]);
    const sailL = (y) => Math.round(sailC(y));
    {
      for (let y = 5; y <= 15; y++) {
        const sl = sailL(y);
        const sr = y <= 13 ? pce(y) : (RL + Math.round(DECK_LEFT[y - 14] * kx) - 1);
        for (let x = sl; x <= sr; x++) {
          const d = x - sl;
          let col;
          if (d === 0) col = P.edge;
          else if (d === 1) col = P.white;
          else if (y <= 11) col = ((x + y) & 1) ? P.hi : P.white;
          else if (y === 12) col = ((x + y) & 1) ? P.hi : P.silver;
          else if (y === 13) col = (d <= 4 && ((x + y) & 1)) ? P.white : P.hi;
          else if (y === 14) col = ((x + y) & 1) ? P.hi : P.silver;
          else col = ((x + y) & 1) ? P.silver : P.mid;
          rect(c, x, y, 1, 1, col);
        }
      }
      // shoulder behind the door mirror pod: fill rows 13..16 from the pod to
      // the sail foot so the near corner is solid body, never a gap
      const mw = fl >= 20 ? 8 : (fl >= 13 ? 7 : 6);
      for (let y = 13; y <= 16; y++) {
        const xe = sailL(y) - 1, xs = 2 + mw - 1 + (y === 14 ? 1 : 0);
        for (let x = xs; x <= xe; x++) {
          let col;
          if (y === 13) col = ((x + y) & 1) ? P.hi : P.white;
          else if (y === 14) col = x >= xe ? P.white : P.hi;
          else if (y === 15) col = ((x + y) & 1) ? P.hi : P.silver;
          else col = P.silver;
          rect(c, x, y, 1, 1, col);
        }
      }
    }

    // 8. rear view in two parts: the lower body (rows 14..39: hoop crown,
    // cowl, deck, tail band, bumper, valance, rear wheels) takes the full turn
    // shift and width; the greenhouse and black header band (rows 0..13: roof,
    // glass, seats, antenna, T-panels, louvers) take the small shift so they
    // stay close to the car's centre.
    carRear(frameCtx(c, RL, kx, 0, 1, 14, 40), P, false, true, cls, spin);
    carRear(frameCtx(c, x0c, kxc, 0, 1, 0, 14), P, false, true, cls, spin);

    // 9. open-top roadster (conv) only: fuse the windscreen with the C-pillar.
    // The yellow convertible's near A-pillar and header bar are drawn as a
    // dark diagonal frame that lands on the shoulder right beside the door
    // mirror; the green roadster's roll-hoop leg is the C-pillar band above.
    // Between them sits the side glass: it is cleared to see-through and
    // tinted with a slight alpha only, so the level shows through it, with a
    // small sky glint and the steering wheel rim seen behind the pane.
    if (cls === 'conv') {
      const aTop = top5 - 12, aFoot = foot;
      const aOut = (y) => Math.round(aTop + (aFoot - aTop) * (y - 6) / 8);
      const pane = (y) => { const gl = aOut(y) + 2, gr = sailL(y) - 1; return gr >= gl ? [gl, gr] : null; };
      for (let y = 8; y <= 14; y++) {
        const p = pane(y); if (!p) continue;
        const w = p[1] - p[0] + 1;
        c.clearRect(p[0], y, w, 1);
        c.globalAlpha = GLASS_DIM; rect(c, p[0], y, w, 1, P.ink3);
        c.globalAlpha = GLASS_TINT; rect(c, p[0], y, w, 1, P.glass);
        c.globalAlpha = 1;
      }
      for (let y = 9; y <= 11; y++) {                     // steering wheel rim behind the glass
        const p = pane(y); if (!p || p[1] - p[0] < 3) continue;
        rect(c, p[1] - 1, y, 1, 1, P.ink2);
      }
      { const p = pane(8); if (p) { c.globalAlpha = GLASS_HI_A; rect(c, p[1] - 1, 8, 2, 1, P.glassHi); if (p[1] - p[0] >= 4) { c.globalAlpha = GLASS_MID_A; rect(c, p[0], 8, 1, 1, P.glassMid); } c.globalAlpha = 1; } }
      {
        // windscreen header bar (rows 6..7) from the A-pillar corner to the hoop leg
        const h6 = sailL(6) - 1, h7 = sailL(7) - 1, a6 = aOut(6), a7 = aOut(7);
        rect(c, a6, 6, h6 - a6 + 1, 1, P.edge);
        rect(c, a7, 7, h7 - a7 + 1, 1, P.ink2);
        if (h7 - a7 >= 5) rect(c, a7 + 3, 7, h7 - a7 - 5, 1, P.ink3);
        rect(c, a6 + 1, 6, 2, 1, P.white);                // corner glint
      }
      for (let y = 7; y <= 14; y++) {                     // near A-pillar: dark edge, lit inner edge
        const x = aOut(y);
        rect(c, x, y, 1, 1, P.edge);
        rect(c, x + 1, y, 1, 1, y <= 9 ? P.white : (y <= 12 ? P.hi : P.silver));
      }
    }
    return cv;
  }

  // Small traffic coupe in the same shape as the hero car (rounded rear, dark
  // hatch, tail band with a centre plate, tyres at the bottom corners).
  function drawCoupe(c, p, front) {
    for (const tx of [1, 36]) {
      rect(c, tx, 19, 7, 7, '#0a0f14'); rect(c, tx + 1, 20, 5, 5, '#1a232c');
      rect(c, tx + 2, 21, 1, 3, '#0a0f14'); rect(c, tx + 4, 21, 1, 3, '#0a0f14');
      rect(c, tx + 1, 25, 5, 1, '#0a0f14');
    }
    const rows = [[0, 8, 'light'], [1, 12, 'light'], [2, 16, 'light'], [3, 20, 'body'], [4, 24, 'body'], [5, 26, 'body'], [6, 28, 'body'], [7, 30, 'body'], [8, 32, 'body'], [9, 34, 'body'], [10, 36, 'body'], [11, 38, 'body'], [12, 40, 'body'], [13, 42, 'body'], [14, 44, 'body'], [15, 44, 'body'], [16, 44, 'body'], [17, 44, 'body'], [18, 44, 'body'], [19, 44, 'body'], [20, 42, 'shade'], [21, 40, 'shade'], [22, 36, 'dark'], [23, 30, 'dark']];
    for (let i = 0; i < rows.length; i++) {
      const y = rows[i][0], w = rows[i][1], x = 22 - Math.floor(w / 2);
      rect(c, x, y, w, 1, p[rows[i][2]]);
      rect(c, x, y, 1, 1, p.dark); rect(c, x + w - 1, y, 1, 1, p.dark);
    }
    // roof shine
    rect(c, 19, 0, 6, 1, '#ffffff'); rect(c, 18, 1, 8, 1, '#ffffff'); rect(c, 16, 2, 10, 1, p.light);
    // hatch glass
    rect(c, 15, 4, 14, 1, '#16202b');
    rect(c, 13, 5, 18, 1, '#16202b'); rect(c, 14, 5, 16, 1, p.glass);
    rect(c, 12, 6, 20, 1, '#16202b'); rect(c, 13, 6, 18, 1, p.glass);
    rect(c, 11, 7, 22, 1, '#16202b'); rect(c, 12, 7, 20, 1, p.glass);
    rect(c, 11, 8, 22, 1, '#16202b'); rect(c, 12, 8, 20, 1, p.glass);
    rect(c, 13, 9, 18, 1, '#16202b'); rect(c, 14, 9, 16, 1, p.glass);
    rect(c, 15, 10, 14, 1, '#16202b');
    rect(c, 16, 6, 10, 1, p.reflect); rect(c, 22, 7, 4, 1, p.reflect);
    if (!front) {
      // tail band, lamps and centre plate
      rect(c, 1, 12, 42, 5, '#18222c'); rect(c, 0, 12, 1, 5, p.dark); rect(c, 43, 12, 1, 5, p.dark);
      rect(c, 1, 12, 42, 1, '#111a24');
      rect(c, 3, 13, 11, 3, p.lamp); rect(c, 30, 13, 11, 3, p.lamp);
      rect(c, 4, 13, 5, 1, '#ff8a5c'); rect(c, 35, 13, 5, 1, '#ff8a5c');
      rect(c, 5, 15, 7, 1, '#8a1c18'); rect(c, 32, 15, 7, 1, '#8a1c18');
      rect(c, 15, 12, 14, 6, '#111a24'); rect(c, 16, 13, 12, 4, '#f2ead8'); rect(c, 16, 13, 12, 1, '#ffffff'); rect(c, 16, 16, 12, 1, '#c8c2b0');
      rect(c, 2, 17, 40, 1, p.light); rect(c, 4, 18, 36, 1, p.light); rect(c, 4, 19, 36, 1, p.body); rect(c, 8, 20, 28, 1, p.shade);
      rect(c, 13, 21, 18, 1, p.dark); rect(c, 13, 21, 2, 2, '#46525c'); rect(c, 29, 21, 2, 2, '#46525c');
    } else {
      // hood, lamps, grille and bumper
      rect(c, 8, 11, 28, 1, p.light);
      rect(c, 2, 12, 40, 5, '#18222c'); rect(c, 1, 12, 1, 5, p.dark); rect(c, 42, 12, 1, 5, p.dark);
      rect(c, 4, 13, 11, 3, '#f2e6b4'); rect(c, 5, 13, 7, 1, '#ffffff'); rect(c, 4, 15, 11, 1, '#f0a04a');
      rect(c, 29, 13, 11, 3, '#f2e6b4'); rect(c, 30, 13, 7, 1, '#ffffff'); rect(c, 29, 15, 11, 1, '#f0a04a');
      rect(c, 17, 13, 10, 3, '#111a24'); rect(c, 18, 14, 8, 1, '#3a4a56');
      rect(c, 2, 17, 40, 1, p.light); rect(c, 15, 17, 14, 4, '#111a24'); rect(c, 16, 18, 12, 2, '#f2ead8');
      rect(c, 4, 18, 36, 1, p.body); rect(c, 8, 20, 28, 1, p.shade); rect(c, 5, 19, 6, 2, '#111a24'); rect(c, 33, 19, 6, 2, '#111a24');
    }
  }

  function drawSedan(c, p, front, o) {
    o = o || {};
    const oy = o.oy || 0;
    const r = (x, y, w, h, col) => rect(c, x, y + oy, w, h, col);
    for (const wx of [1, 35]) { r(wx, 22, 8, 8, '#0a0f14'); r(wx + 2, 24, 4, 4, '#3e4a55'); r(wx + 2, 24, 4, 1, '#8b98a2'); }
    const rows = [[2, 18], [3, 24], [4, 28], [5, 32], [6, 34], [7, 36], [8, 38], [9, 38], [10, 38], [11, 38], [12, 38], [13, 38], [14, 38], [15, 38], [16, 38], [17, 38], [18, 38], [19, 38], [20, 38], [21, 38], [22, 36], [23, 34], [24, 30]];
    for (let i = 0; i < rows.length; i++) {
      const y = rows[i][0], w = rows[i][1], x = 22 - Math.floor((w - 1) / 2);
      let col = p.body; if (y <= 5) col = p.light; else if (y >= 19) col = p.shade; else if (y === 13) col = p.light;
      r(x, y, w, 1, col); r(x, y, 1, 1, '#16202b'); r(x + w - 1, y, 1, 1, '#16202b');
    }
    if (o.taxi) {
      rect(c, 13, 6, 2, 4, '#2a3440'); rect(c, 29, 6, 2, 4, '#2a3440');
      rect(c, 9, 0, 26, 7, '#202a34'); rect(c, 10, 1, 24, 5, '#f0c24a'); drawText(c, 'TAXI', 22, 0, 1, '#1c2630', 'center');
    }
    if (!front) {
      r(13, 6, 18, 1, p.glass); r(11, 7, 22, 4, p.glass); r(14, 7, 2, 3, p.reflect); r(22, 8, 4, 1, p.reflect);
      if (o.taxi) for (let i = 0; i < 10; i++) r(4 + i * 4, 14, 2, 2, i % 2 ? '#1c2630' : '#f4ecd4');
      r(4, 16, 10, 3, p.lamp); r(30, 16, 10, 3, p.lamp); r(5, 16, 4, 1, '#ffe0a0'); r(35, 16, 4, 1, '#ffe0a0');
      r(17, 16, 10, 3, '#121b25'); r(18, 17, 8, 2, p.light);
      r(4, 20, 36, 2, '#1a242e'); r(7, 20, 8, 1, '#8f9ba4'); r(29, 20, 8, 1, '#8f9ba4');
    } else {
      r(13, 6, 18, 1, p.glass); r(11, 7, 22, 4, p.glass); r(11, 11, 22, 1, p.dark); r(14, 7, 2, 4, p.reflect); r(24, 8, 4, 1, p.reflect);
      r(4, 15, 8, 3, '#f2e6b4'); r(32, 15, 8, 3, '#f2e6b4'); r(5, 15, 3, 1, '#fffbe8'); r(33, 15, 3, 1, '#fffbe8');
      r(16, 15, 12, 4, '#1a242e'); for (let gx = 18; gx < 27; gx += 3) r(gx, 15, 1, 4, '#8f9ba4'); r(21, 18, 2, 3, p.dark);
      r(4, 20, 36, 2, '#1a242e'); r(8, 20, 6, 1, '#8f9ba4'); r(30, 20, 6, 1, '#8f9ba4');
    }
  }

  function drawSport(c, p, front) {
    wheels(c, [0, 36], 20, 8, 8);
    const rows = [[5, 20], [6, 24], [7, 28], [8, 32], [9, 36], [10, 40], [11, 40], [12, 40], [13, 40], [14, 40], [15, 40], [16, 40], [17, 40], [18, 38], [19, 36], [20, 32]];
    for (let i = 0; i < rows.length; i++) {
      const y = rows[i][0], w = rows[i][1], x = 22 - Math.floor((w - 1) / 2);
      let col = p.body; if (y <= 7) col = p.light; else if (y >= 16) col = p.shade;
      rect(c, x, y, w, 1, col); rect(c, x, y, 1, 1, '#131c26'); rect(c, x + w - 1, y, 1, 1, '#131c26');
    }
    if (!front) {
      rect(c, 4, 2, 36, 2, p.dark); rect(c, 5, 2, 34, 1, p.light); rect(c, 4, 2, 2, 8, p.dark); rect(c, 38, 2, 2, 8, p.dark);
      rect(c, 8, 4, 28, 1, p.accent);
      rect(c, 14, 7, 16, 1, p.glass); rect(c, 12, 8, 20, 3, p.glass); rect(c, 15, 8, 2, 3, p.reflect); rect(c, 22, 9, 4, 1, p.reflect);
      rect(c, 5, 15, 34, 2, p.lamp); rect(c, 6, 15, 5, 1, '#ffe0a0'); rect(c, 33, 15, 5, 1, '#ffe0a0'); rect(c, 18, 15, 8, 2, '#121a24');
      rect(c, 13, 17, 18, 2, '#121a24'); for (let x = 15; x < 30; x += 4) rect(c, x, 17, 1, 2, p.accent);
    } else {
      rect(c, 14, 5, 16, 1, p.light); rect(c, 10, 6, 24, 1, p.dark); rect(c, 14, 9, 3, 1, p.accent); rect(c, 28, 9, 3, 1, p.accent);
      rect(c, 14, 8, 16, 1, p.glass); rect(c, 12, 9, 20, 2, p.glass); rect(c, 15, 9, 2, 2, p.reflect);
      rect(c, 4, 14, 8, 2, '#f2e6b4'); rect(c, 32, 14, 8, 2, '#f2e6b4'); rect(c, 5, 14, 3, 1, '#fffbe8'); rect(c, 36, 14, 3, 1, '#fffbe8');
      rect(c, 16, 15, 12, 4, '#17212b'); rect(c, 18, 16, 8, 1, '#586672'); rect(c, 18, 18, 8, 1, '#3b4954');
      rect(c, 22, 13, 2, 2, p.accent);
    }
    rect(c, 5, 20, 34, 2, '#161f29'); rect(c, 10, 22, 24, 1, '#0b121a');
  }

  function drawVan(c, p, front) {
    wheels(c, [1, 36], 23, 9, 9);
    rect(c, 2, 4, 42, 24, '#16202a'); rect(c, 3, 5, 40, 21, p.body); rect(c, 3, 5, 40, 2, p.light);
    rect(c, 3, 17, 40, 3, p.stripe); rect(c, 3, 24, 40, 2, p.shade);
    rect(c, 8, 1, 30, 2, p.dark); rect(c, 10, 2, 2, 3, p.dark); rect(c, 34, 2, 2, 3, p.dark);
    if (!front) {
      rect(c, 7, 8, 13, 7, p.glass); rect(c, 26, 8, 13, 7, p.glass);
      rect(c, 9, 8, 2, 7, p.reflect); rect(c, 28, 8, 2, 7, p.reflect); rect(c, 21, 8, 2, 8, p.dark); rect(c, 19, 8, 2, 8, p.body);
      rect(c, 4, 19, 5, 4, p.lamp); rect(c, 37, 19, 5, 4, p.lamp); rect(c, 5, 19, 2, 1, '#ffe0a0'); rect(c, 38, 19, 2, 1, '#ffe0a0');
      rect(c, 18, 20, 10, 3, '#121b25'); rect(c, 20, 21, 6, 1, '#e8e0c8'); rect(c, 4, 26, 38, 2, '#18222c');
    } else {
      rect(c, 6, 7, 34, 8, p.glass); rect(c, 22, 7, 2, 8, p.dark); rect(c, 9, 7, 2, 8, p.reflect); rect(c, 29, 7, 2, 8, p.reflect);
      disc(c, 10, 19, 3, '#f2e6b4'); disc(c, 36, 19, 3, '#f2e6b4'); rect(c, 9, 18, 2, 1, '#fffbe8'); rect(c, 35, 18, 2, 1, '#fffbe8');
      lineRects(c, 18, 16, 22, 21, 5, p.light, 1); lineRects(c, 26, 16, 22, 21, 5, p.light, 1); rect(c, 21, 17, 2, 6, p.light);
      rect(c, 15, 22, 16, 2, p.dark); rect(c, 4, 26, 38, 2, '#18222c');
    }
  }

  function drawPickup(c, p, front) {
    wheels(c, [1, 34], 22, 9, 9);
    rect(c, 11, 3, 22, 8, '#16202a'); rect(c, 12, 4, 20, 6, p.light); rect(c, 14, 3, 16, 2, p.body);
    rect(c, 9, 7, 26, 7, p.body); rect(c, 9, 7, 1, 7, '#16202a'); rect(c, 35, 7, 1, 7, '#16202a');
    rect(c, 3, 10, 38, 15, '#16202a'); rect(c, 4, 11, 36, 12, p.body); rect(c, 4, 11, 36, 2, p.light); rect(c, 4, 21, 36, 2, p.shade);
    if (!front) {
      rect(c, 14, 7, 16, 4, p.glass); rect(c, 16, 7, 2, 4, p.reflect); rect(c, 23, 8, 4, 1, p.reflect);
      rect(c, 7, 14, 30, 1, p.shade); rect(c, 9, 19, 26, 1, p.shade);
      drawText(c, '19', 22, 14, 1, p.ink || '#17222c', 'center');
      rect(c, 4, 16, 4, 4, p.lamp); rect(c, 36, 16, 4, 4, p.lamp); rect(c, 4, 16, 2, 1, '#ffe0a0'); rect(c, 38, 16, 2, 1, '#ffe0a0');
      rect(c, 4, 23, 36, 2, '#2a3642'); rect(c, 8, 23, 6, 1, '#8f9ba4'); rect(c, 30, 23, 6, 1, '#8f9ba4'); rect(c, 20, 23, 4, 1, '#e8e0c8');
    } else {
      rect(c, 14, 6, 16, 5, p.glass); rect(c, 14, 10, 16, 1, p.dark); rect(c, 16, 6, 2, 4, p.reflect);
      rect(c, 12, 11, 20, 1, p.light); rect(c, 16, 13, 12, 2, p.accent);
      rect(c, 4, 16, 8, 4, '#f2e6b4'); rect(c, 32, 16, 8, 4, '#f2e6b4'); rect(c, 5, 16, 3, 1, '#fffbe8'); rect(c, 33, 16, 3, 1, '#fffbe8');
      rect(c, 14, 16, 16, 5, '#1a242e'); for (let gx = 16; gx < 29; gx += 4) rect(c, gx, 17, 2, 3, '#8f9ba4');
      rect(c, 4, 23, 36, 2, '#2a3642'); rect(c, 8, 23, 6, 1, '#8f9ba4'); rect(c, 30, 23, 6, 1, '#8f9ba4'); rect(c, 19, 23, 6, 1, '#e8e0c8');
    }
  }

  function drawBus(c, p, front) {
    wheels(c, [2, 38], 29, 8, 9);
    rect(c, 3, 2, 42, 30, '#16202a'); rect(c, 4, 3, 40, 28, p.body); rect(c, 4, 4, 40, 2, p.light);
    rect(c, 5, 15, 38, 14, p.lower); rect(c, 5, 15, 38, 1, p.stripe); rect(c, 5, 27, 38, 3, p.dark);
    rect(c, 8, 0, 32, 3, p.shade); rect(c, 10, 0, 28, 1, p.light);
    if (!front) {
      rect(c, 8, 6, 32, 8, '#18242e'); rect(c, 9, 7, 30, 6, p.glass); rect(c, 11, 7, 2, 6, p.reflect); rect(c, 31, 7, 2, 6, p.reflect); rect(c, 23, 7, 2, 6, p.dark);
      drawText(c, '19', 24, 6, 1, p.stripe, 'center');
      for (let y = 18; y < 26; y += 3) rect(c, 9, y, 30, 1, p.shade);
      rect(c, 5, 20, 5, 5, p.lamp); rect(c, 38, 20, 5, 5, p.lamp); rect(c, 6, 20, 2, 2, '#ffe0a0'); rect(c, 39, 20, 2, 2, '#ffe0a0');
      rect(c, 19, 27, 10, 2, '#e8e0c8'); rect(c, 4, 30, 40, 2, '#26323c');
    } else {
      rect(c, 7, 2, 34, 7, '#101a24'); rect(c, 8, 3, 32, 5, '#1c2a36');
      drawText(c, 'CITY', 24, 2, 1, p.stripe, 'center'); rect(c, 10, 4, 1, 1, '#f0c050'); rect(c, 37, 4, 1, 1, '#f0c050');
      rect(c, 5, 10, 38, 11, '#18242e'); rect(c, 6, 11, 36, 9, p.glass); rect(c, 24, 11, 2, 9, p.dark);
      rect(c, 9, 11, 2, 9, p.reflect); rect(c, 33, 11, 2, 9, p.reflect); rect(c, 16, 12, 3, 2, p.reflect); rect(c, 29, 12, 3, 2, p.reflect);
      lineRects(c, 14, 19, 17, 12, 6, p.reflect, 1); lineRects(c, 31, 19, 34, 12, 6, p.reflect, 1);
      disc(c, 10, 24, 3, '#f2e6b4'); disc(c, 38, 24, 3, '#f2e6b4'); rect(c, 9, 23, 2, 1, '#fffbe8'); rect(c, 37, 23, 2, 1, '#fffbe8');
      rect(c, 19, 22, 10, 5, '#1a242e'); for (let gy = 23; gy < 27; gy += 2) rect(c, 20, gy, 8, 1, '#8f9ba4');
      rect(c, 5, 29, 38, 3, '#2a3642'); rect(c, 8, 29, 8, 1, '#8f9ba4'); rect(c, 32, 29, 8, 1, '#8f9ba4');
    }
  }

  function drawTruck(c, p, front) {
    if (!front) wheels(c, [3, 14, 39, 46], 31, 7, 9);
    else { wheels(c, [4, 42], 31, 10, 9); }
    if (!front) {
      rect(c, 3, 2, 50, 28, '#101a24'); rect(c, 5, 4, 46, 24, p.body); rect(c, 5, 4, 46, 2, p.light);
      for (let y = 8; y < 24; y += 3) rect(c, 7, y, 42, 1, p.shade);
      rect(c, 8, 24, 40, 2, p.stripe);
      drawText(c, p.title, 28, 9, 1, p.ink, 'center'); drawText(c, p.sub, 28, 17, 1, p.ink, 'center');
      rect(c, 5, 26, 5, 4, p.lamp); rect(c, 46, 26, 5, 4, p.lamp); rect(c, 6, 26, 2, 1, '#ffe0a0'); rect(c, 47, 26, 2, 1, '#ffe0a0');
      rect(c, 8, 30, 40, 2, '#1a242e'); for (let x = 10; x < 46; x += 6) rect(c, x, 30, 3, 2, p.stripe);
    } else {
      rect(c, 4, 2, 48, 18, '#101a24'); rect(c, 6, 4, 44, 14, p.body); rect(c, 6, 4, 44, 2, p.light);
      rect(c, 6, 14, 44, 18, '#101a24'); rect(c, 8, 15, 40, 16, p.cab);
      rect(c, 9, 16, 38, 8, p.glass); rect(c, 27, 16, 2, 8, p.dark); rect(c, 12, 16, 2, 8, p.reflect);
      lineRects(c, 16, 23, 20, 17, 6, p.reflect, 1);
      rect(c, 11, 25, 12, 4, '#f2e6b4'); rect(c, 33, 25, 12, 4, '#f2e6b4'); rect(c, 12, 25, 4, 1, '#fffbe8'); rect(c, 34, 25, 4, 1, '#fffbe8');
      rect(c, 23, 25, 10, 5, '#1a242e'); for (let gy = 26; gy < 30; gy += 2) rect(c, 24, gy, 8, 1, '#8f9ba4');
      rect(c, 5, 31, 46, 3, '#2a3640'); rect(c, 7, 31, 8, 1, '#96a2aa'); rect(c, 41, 31, 8, 1, '#96a2aa');
      rect(c, 2, 15, 4, 8, p.dark); rect(c, 50, 15, 4, 8, p.dark);
    }
  }

  function drawPolice(c, p, front, frame) {
    wheels(c, [0, 37], 25, 9, 9);
    const rows = [[6, 18], [7, 24], [8, 28], [9, 32], [10, 36], [11, 40], [12, 42], [13, 42], [14, 42], [15, 42], [16, 42], [17, 42], [18, 42], [19, 42], [20, 42], [21, 42], [22, 42], [23, 42], [24, 40], [25, 37], [26, 32]];
    for (let i = 0; i < rows.length; i++) {
      const y = rows[i][0], w = rows[i][1], x = 23 - Math.floor((w - 1) / 2);
      let col = p.body; if (y <= 8) col = p.light; else if (y >= 21) col = p.shade; else if (y === 13) col = p.light;
      rect(c, x, y, w, 1, col); rect(c, x, y, 1, 1, '#0d1722'); rect(c, x + w - 1, y, 1, 1, '#0d1722');
    }
    // flashing light bar: alternating red and blue blocks, no glow
    rect(c, 11, 5, 26, 2, '#111b25');
    rect(c, 13, 2, 9, 3, frame === 0 ? '#e05a42' : '#7a2c26'); rect(c, 14, 2, 4, 1, frame === 0 ? '#ffb07a' : '#a34a3e');
    rect(c, 25, 2, 9, 3, frame === 0 ? '#2f5674' : '#70a8d2'); rect(c, 26, 2, 4, 1, frame === 0 ? '#4a7a9a' : '#c8e2f2');
    rect(c, 22, 3, 3, 2, '#16222c');
    if (!front) {
      rect(c, 12, 9, 22, 4, p.glass); rect(c, 14, 9, 2, 4, p.reflect); rect(c, 23, 9, 1, 4, p.dark);
      rect(c, 4, 14, 38, 8, '#e8e0c8'); drawText(c, 'POLICE', 23, 14, 1, '#1c2c40', 'center');
      rect(c, 3, 20, 5, 4, p.lamp); rect(c, 38, 20, 5, 4, p.lamp); rect(c, 4, 20, 2, 1, '#ffe0a0'); rect(c, 39, 20, 2, 1, '#ffe0a0');
      rect(c, 3, 24, 40, 3, '#2a3642'); rect(c, 6, 24, 8, 1, '#7e8b95'); rect(c, 32, 24, 8, 1, '#7e8b95'); rect(c, 19, 24, 8, 2, '#e8e0c8');
    } else {
      rect(c, 11, 9, 24, 6, p.glass); rect(c, 13, 9, 2, 6, p.reflect); rect(c, 23, 9, 1, 6, p.dark); rect(c, 27, 9, 4, 2, p.reflect);
      rect(c, 4, 15, 38, 7, '#e8e0c8'); drawText(c, 'POLICE', 23, 15, 1, '#1c2c40', 'center');
      rect(c, 1, 17, 5, 4, '#f2e6b4'); rect(c, 40, 17, 5, 4, '#f2e6b4'); rect(c, 2, 17, 2, 1, '#fffbe8'); rect(c, 41, 17, 2, 1, '#fffbe8');
      rect(c, 3, 24, 40, 3, '#2a3642'); rect(c, 16, 22, 14, 4, '#141e28'); for (let gy = 23; gy < 25; gy += 2) rect(c, 17, gy, 12, 1, '#8f9ba4');
      rect(c, 20, 20, 2, 10, '#1a242e'); rect(c, 26, 20, 2, 10, '#1a242e'); rect(c, 18, 25, 10, 2, '#1a242e');
    }
  }

  // ---------------- roadside pieces ----------------
  function drawLamp(c, body, lit, lit2, dark) {
    rect(c, 1, 46, 10, 4, '#56636d'); rect(c, 2, 46, 8, 1, '#8b979d');
    rect(c, 5, 8, 2, 38, body); rect(c, 4, 8, 1, 38, '#aab4b8');
    rect(c, 5, 6, 7, 2, body); rect(c, 9, 3, 4, 4, dark); rect(c, 9, 5, 4, 2, lit); rect(c, 10, 5, 2, 1, lit2);
    rect(c, 3, 16, 3, 2, '#4a5862'); rect(c, 2, 34, 8, 1, '#3d4a55');
  }

  function drawPylon(c, p) {
    rect(c, 2, 55, 16, 5, p.base); rect(c, 3, 55, 14, 1, p.hi);
    if (p.style === 'lattice') {
      rect(c, 8, 18, 4, 37, p.mast); rect(c, 9, 18, 1, 37, p.hi);
      for (let y = 24; y < 52; y += 9) { rect(c, 4, y, 12, 2, p.mast); rect(c, 5, y, 10, 1, p.hi); }
      rect(c, 4, 10, 12, 8, p.dark); rect(c, 6, 12, 8, 4, p.band); rect(c, 9, 13, 2, 2, p.hi);
      rect(c, 9, 5, 2, 5, p.mast); rect(c, 9, 4, 2, 2, p.lamp);
    } else if (p.style === 'stack') {
      rect(c, 5, 20, 10, 35, p.mast); rect(c, 6, 20, 2, 35, p.hi); rect(c, 13, 20, 2, 35, p.dark);
      for (let y = 24; y < 48; y += 9) rect(c, 5, y, 10, 2, p.band);
      rect(c, 4, 16, 12, 4, p.dark); rect(c, 4, 16, 12, 1, p.hi);
      rect(c, 8, 8, 4, 8, p.mast); rect(c, 9, 6, 2, 3, p.lamp);
    } else {
      rect(c, 6, 22, 8, 33, p.mast); rect(c, 7, 22, 2, 33, p.hi); rect(c, 4, 28, 12, 2, p.band); rect(c, 4, 40, 12, 2, p.band);
      rect(c, 5, 14, 10, 8, p.dark); rect(c, 7, 16, 6, 4, p.band); rect(c, 9, 16, 2, 4, p.hi);
      rect(c, 9, 8, 2, 6, p.mast); rect(c, 6, 10, 8, 1, p.mast); rect(c, 9, 6, 2, 2, p.lamp); rect(c, 5, 10, 1, 1, p.lamp); rect(c, 14, 10, 1, 1, p.lamp);
    }
  }

  function drawTree(c, d, m, l, ta, tb) {
    for (let i = 0; i < 21; i++) { const x = 17 + Math.round(Math.sin(i * 0.13) * 1.5); rect(c, x, 51 - i, 3, 1, i % 4 === 0 ? ta : tb); if (i % 5 === 0) rect(c, x - 1, 51 - i, 1, 1, ta); }
    disc(c, 18, 24, 13, d); disc(c, 10, 29, 8, d); disc(c, 26, 29, 8, d);
    disc(c, 16, 21, 11, m); disc(c, 9, 27, 6, m); disc(c, 25, 27, 6, m);
    disc(c, 14, 17, 7, m); disc(c, 11, 15, 4, l); disc(c, 7, 23, 3, l); disc(c, 22, 20, 3, m);
    rect(c, 16, 12, 4, 2, l); rect(c, 8, 20, 3, 2, l); rect(c, 24, 24, 3, 2, l); rect(c, 20, 28, 2, 2, d); rect(c, 13, 31, 2, 1, d);
  }

  function drawPalm(c, d, m, l, ta, tb) {
    for (let i = 0; i < 41; i++) {
      const t = i / 40, x = 15 + t * 8 + Math.sin(t * 2.2) * 2, y = 61 - i;
      rect(c, x, y, 3, 1, i % 4 === 0 ? ta : tb); if (i % 6 === 0) rect(c, x - 1, y, 1, 1, ta);
    }
    const tx = 24, ty = 21;
    const leaves = [[-18, -8, -7, -13], [-14, -12, -2, -17], [-5, -13, 3, -18], [8, -12, 12, -14], [16, -6, 17, -10], [15, 1, 12, 5], [-16, 1, -13, 5], [-9, 9, -6, 13]];
    for (let i = 0; i < leaves.length; i++) {
      const q = leaves[i], col = i % 3 === 0 ? l : i % 3 === 1 ? m : d;
      for (let s = 0; s <= 14; s++) {
        const t = s / 14, x = tx + q[0] * t + q[2] * t * t, y = ty + q[1] * t + q[3] * t * t + 9 * t * t;
        rect(c, x - 1, y, 3, 1, col); if (i % 3 === 1 && s % 3 === 0 && s > 3) rect(c, x, y - 1, 2, 1, col);
      }
    }
    rect(c, tx - 3, ty - 3, 7, 5, d); rect(c, tx - 1, ty - 1, 3, 2, m);
    rect(c, tx - 4, ty + 2, 2, 2, ta); rect(c, tx + 2, ty + 2, 2, 2, tb);
  }

  function drawRock(c, a, b, c3) {
    const layers = [[33, 23, 2], [31, 20, 2], [29, 17, 3], [27, 15, 3], [24, 13, 4], [22, 11, 5], [19, 9, 4], [15, 7, 4], [11, 5, 5], [7, 3, 5], [4, 2, 5]];
    for (let i = 0; i < layers.length; i++) { const y = layers[i][0], w = layers[i][1], h = layers[i][2]; rect(c, 34 - w - Math.floor((34 - w) / 2) + 2, y, w, h, a); }
    rect(c, 12, 7, 8, 2, b); rect(c, 7, 12, 6, 2, b); rect(c, 17, 13, 4, 2, c3); rect(c, 21, 19, 9, 2, c3); rect(c, 5, 22, 7, 2, b);
  }

  function drawBillboard(c, o) {
    rect(c, 11, 44, 5, 14, '#48555f'); rect(c, 48, 44, 5, 14, '#48555f');
    rect(c, 9, 45, 9, 2, '#6f7c85'); rect(c, 46, 45, 9, 2, '#6f7c85');
    lineRects(c, 17, 55, 47, 47, 12, '#34414b', 1);
    rect(c, 1, 2, 62, 44, '#1b2630'); rect(c, 2, 3, 60, 42, o.bg1); rect(c, 2, 24, 60, 21, o.bg2);
    // flat-print motifs: a small badge tucked into the bottom-right corner,
    // right of the underline and below the second text line, so no motif can
    // cover a letter of either line.
    c.save();
    c.beginPath(); c.rect(45, 35, 17, 9); c.clip();
    if (o.motif === 'sun') {
      disc(c, 54, 44, 8, o.accent);
      rect(c, 45, 39, 17, 1, o.bg2); rect(c, 45, 42, 17, 1, o.bg2);
    } else if (o.motif === 'road') {
      poly(c, 47, 44, 61, 44, 56, 36, 52, 36, o.accent);
      for (let y = 36; y < 44; y += 3) rect(c, 54, y, 1, 2, o.bg2);
    } else if (o.motif === 'stripes') {
      for (let i = 0; i < 4; i++) poly(c, 42 + i * 6, 44, 46 + i * 6, 44, 60 + i * 6, 30, 56 + i * 6, 30, o.accent);
    } else if (o.motif === 'arrow') {
      rect(c, 45, 38, 7, 4, o.accent);
      for (let i = 0; i < 8; i++) rect(c, 51, 36 + i, i < 4 ? 2 * i + 2 : 16 - 2 * i, 1, o.accent);
    } else if (o.motif === 'checker') {
      for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 4; xx++) rect(c, 46 + xx * 4, 36 + yy * 4, 4, 4, (xx + yy) % 2 ? o.accent : o.ink);
    }
    c.restore();
    rect(c, 2, 3, 60, 1, o.accent); rect(c, 2, 44, 60, 1, o.accent);
    rect(c, 2, 3, 1, 42, o.accent); rect(c, 61, 3, 1, 42, o.accent);
    // Both lines are sized to fit the 58 px panel, so no word can fall off.
    fitText(c, o.line1, 32, 15, 58, o.ink, 'center', { shadow: '#14202a', shadowX: 2, shadowY: 2, maxH: 14 });
    fitText(c, o.line2, 32, 31, 58, o.accent, 'center', { shadow: '#14202a', maxH: 7 });
    rect(c, 20, 38, 24, 1, o.accent);
    rect(c, 4, 5, 2, 2, '#f4ecd4'); rect(c, 58, 5, 2, 2, '#f4ecd4');
  }

  // Checkpoint / finish arch banner: 120 x 65 px. The posts stand on the
  // verge (road edges at px 14 and 106 at the 3.24 world width) and the banner
  // bottom at py 47 leaves 18 px clear: the same height over the road as the
  // train-free overpasses and the sign bridges (see drawBridgeFrame), so the
  // banner stays low on the horizon and the label can be read on the approach.
  function drawArch(c, o) {
    rect(c, 10, 10, 100, 4, '#26333e'); rect(c, 10, 10, 100, 1, '#7d8b94');
    for (let x = 14; x < 108; x += 10) rect(c, x, 11, 1, 2, '#18232c');
    for (const px of [2, 109]) {
      rect(c, px, 38, 9, 22, '#384651'); rect(c, px + 1, 38, 2, 22, '#7f8d96'); rect(c, px + 7, 38, 2, 22, '#23303a');
      for (let y = 46; y < 54; y += 10) { rect(c, px, y, 9, 2, '#2a3742'); rect(c, px + 1, y, 1, 1, '#aab4b8'); }
      rect(c, px - 1, 59, 11, 6, '#4d5a64'); rect(c, px - 1, 59, 11, 1, '#89959c');
    }
    rect(c, 12, 12, 96, 35, '#e8e0c8'); rect(c, 13, 13, 94, 33, o.bg);
    rect(c, 13, 13, 94, 1, o.hi || o.bg);
    rect(c, 15, 15, 1, 1, o.edge); rect(c, 104, 15, 1, 1, o.edge); rect(c, 15, 43, 1, 1, o.edge); rect(c, 104, 43, 1, 1, o.edge);
    if (o.style === 'goal') for (let x = 15; x < 106; x += 4) { rect(c, x, 13, 2, 2, ((x >> 2) & 1) ? '#18232c' : '#f4ecd4'); rect(c, x, 44, 2, 2, ((x >> 2) & 1) ? '#f4ecd4' : '#18232c'); }
    fitText(c, o.label, 60, 24, 86, o.ink, 'center', { shadow: o.shadow || '#0d1922', shadowX: 2, shadowY: 2, maxH: 14 });
    fitText(c, o.sub, 60, 37, 86, o.subCol || o.edge, 'center', { maxH: 7 });
    rect(c, 16, 10, 3, 2, o.lamp || '#f0b24a'); rect(c, 101, 10, 3, 2, o.lamp || '#f0b24a');
  }

  // ---------------- 3x5 micro font for shields, exit tabs and sign notes ----------------
  const MICRO = {};
  function mdef(ch, rows) { MICRO[ch] = rows.split('/'); }
  mdef('A', '010/101/111/101/101'); mdef('B', '110/101/110/101/110'); mdef('C', '011/100/100/100/011');
  mdef('D', '110/101/101/101/110'); mdef('E', '111/100/110/100/111'); mdef('F', '111/100/110/100/100');
  mdef('G', '011/100/101/101/011'); mdef('H', '101/101/111/101/101'); mdef('I', '111/010/010/010/111');
  mdef('J', '001/001/001/101/010'); mdef('K', '101/101/110/101/101'); mdef('L', '100/100/100/100/111');
  mdef('M', '101/111/111/101/101'); mdef('N', '110/101/101/101/101'); mdef('O', '010/101/101/101/010');
  mdef('P', '110/101/110/100/100'); mdef('Q', '010/101/101/111/011'); mdef('R', '110/101/110/101/101');
  mdef('S', '011/100/010/001/110'); mdef('T', '111/010/010/010/010'); mdef('U', '101/101/101/101/111');
  mdef('V', '101/101/101/101/010'); mdef('W', '101/101/111/111/101'); mdef('X', '101/101/010/101/101');
  mdef('Y', '101/101/010/010/010'); mdef('Z', '111/001/010/100/111');
  mdef('0', '111/101/101/101/111'); mdef('1', '010/110/010/010/111'); mdef('2', '110/001/010/100/111');
  mdef('3', '110/001/010/001/110'); mdef('4', '101/101/111/001/001'); mdef('5', '111/100/110/001/110');
  mdef('6', '011/100/111/101/111'); mdef('7', '111/001/010/010/010'); mdef('8', '111/101/111/101/111');
  mdef('9', '111/101/111/001/110'); mdef('-', '000/000/111/000/000'); mdef('/', '001/001/010/100/100');
  mdef('.', '000/000/000/000/010');
  function microWidth(text, scale) { return (String(text).length * 4 - 1) * (scale || 1); }
  function microRun(c, text, ox, oy, scale, color) {
    c.fillStyle = color;
    let cx = ox;
    for (let i = 0; i < text.length; i++) {
      const rows = MICRO[text[i]];
      if (rows) {
        for (let r = 0; r < 5; r++) {
          const row = rows[r];
          let start = -1;
          for (let col = 0; col <= 3; col++) {
            const on = col < 3 && row[col] === '1';
            if (on && start < 0) start = col;
            if (!on && start >= 0) { c.fillRect(cx + start * scale, oy + r * scale, (col - start) * scale, scale); start = -1; }
          }
        }
      }
      cx += 4 * scale;
    }
  }
  function microText(c, text, x, y, scale, color, align, shadow) {
    text = String(text).toUpperCase();
    scale = scale || 1;
    const total = microWidth(text, scale);
    const ox = align === 'center' ? Math.round(x - total / 2) : align === 'right' ? Math.round(x - total) : Math.round(x);
    const oy = Math.round(y);
    if (shadow) microRun(c, text, ox + 1, oy + 1, scale, shadow);
    microRun(c, text, ox, oy, scale, color);
    return total;
  }

  // Classic black and white US Highway shield, as on highway guide signs:
  // rounded top shoulders, a waist, a lower bulge and a taper to the bottom
  // point. A small US line sits over the route number.
  function usShieldShape(c, cx, top, w, h, col) {
    c.fillStyle = col;
    const hw = w / 2;
    for (let y = 0; y < h; y++) {
      const t = y / Math.max(1, h - 1);
      let k;
      if (t < 0.10) k = 0.60 + 0.40 * Math.sin((t / 0.10) * Math.PI / 2);
      else if (t < 0.28) k = 1;
      else if (t < 0.44) k = 1 - 0.20 * Math.sin(((t - 0.28) / 0.16) * Math.PI);
      else if (t < 0.60) k = 0.80 + 0.15 * Math.sin(((t - 0.44) / 0.16) * Math.PI / 2);
      else k = 0.95 * Math.pow(1 - (t - 0.60) / 0.40, 0.72);
      const x0 = Math.round(cx - hw * k), x1 = Math.round(cx + hw * k);
      if (x1 > x0) c.fillRect(x0, top + y, x1 - x0, 1);
    }
  }
  function drawHighwayShield(c, cx, top, w, h, num) {
    usShieldShape(c, cx, top, w, h, '#141a1f');
    usShieldShape(c, cx, top + 1, w - 2.4, h - 2, '#f6f3e8');
    microText(c, 'US', cx, top + Math.round(h * 0.15), 1, '#141a1f', 'center');
    const s = 2;
    microText(c, String(num), cx, top + Math.round(h * 0.37), s, '#141a1f', 'center');
  }

  // Variable speed limit gantry: digital limit panels bolted across a dark
  // steel lattice truss over the freeway, styled like the overhead
  // speed-limit signs on motorways: black square housings, a red LED ring
  // and white numerals, the truss running behind the panels. A two-way
  // bridge shows the LED panels over our lanes only; the oncoming lanes see
  // the steel backs of the panels that face the other way.
  function vslRing(c, cx, cy, r, th, col, hiCol) {
    const ri = r - th;
    const inRing = (dx, dy) => { const d2 = dx * dx + dy * dy; return d2 <= r * r && d2 > ri * ri; };
    c.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      let start = null;
      for (let dx = -r; dx <= r + 1; dx++) {
        const on = dx <= r && inRing(dx, dy);
        if (on && start === null) start = dx;
        if (!on && start !== null) { c.fillRect(cx + start, cy + dy, dx - start, 1); start = null; }
      }
    }
    if (hiCol) {
      c.fillStyle = hiCol;
      for (let dy = -r; dy < 0; dy++) for (let dx = -r; dx < 0; dx++) {
        if (dx + dy < -Math.round(r * 0.95) && inRing(dx, dy)) c.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }
  // LED numerals for the speed limit panels: 3x5 digits at double size with a
  // tight 1 px gap so three digits sit inside the red ring.
  function vslNumber(c, txt, cx, y, col) {
    const s = 2, adv = 7, gw = 6;
    const total = txt.length * adv - (adv - gw);
    let x = Math.round(cx - total / 2);
    c.fillStyle = col;
    for (let i = 0; i < txt.length; i++) {
      const rows = MICRO[txt[i]];
      if (rows) for (let r = 0; r < 5; r++) {
        const row = rows[r];
        let start = -1;
        for (let k = 0; k <= 3; k++) {
          const on = k < 3 && row[k] === '1';
          if (on && start < 0) start = k;
          if (!on && start >= 0) { c.fillRect(x + start * s, y + r * s, (k - start) * s, s); start = -1; }
        }
      }
      x += adv;
    }
  }
  // One variable speed limit panel: a rounded black housing with a dark
  // bezel and a deep black face, a red ring with a bright upper-left arc and
  // white LED numerals. 26 x 26 on 4-lane roads (a 3 px gap shows the truss
  // between panels), 22 x 22 on the 5-lane two-way bridge where our three
  // lanes are 23.6 px wide each. The small panel uses a 1 px ring so the two
  // digits still sit inside its circle.
  function drawVslPanel(c, x, y, limit, small) {
    const s = small ? 22 : 26, r = small ? 10 : 12, th = small ? 1 : 2;
    rect(c, x + 1, y, s - 2, s, '#161b21'); rect(c, x, y + 1, s, s - 2, '#161b21');
    rect(c, x + 2, y + 1, s - 4, 1, '#3a4550');
    rect(c, x + 1, y + 2, 1, s - 4, '#2c3640');
    rect(c, x + 2, y + s - 2, s - 4, 1, '#0a0d10');
    rect(c, x + s - 2, y + 2, 1, s - 4, '#0a0d10');
    rect(c, x + 2, y + 2, s - 4, s - 4, '#05070a');
    vslRing(c, x + s / 2, y + s / 2, r, th, '#d43c30', '#ff8668');
    vslNumber(c, String(limit), x + s / 2, y + (small ? 6 : 8), '#fff8ea');
  }
  // Back of an aluminium sign panel: plain grey metal with stiffener ribs,
  // bolt heads, a centre seam and clamps to the truss. No text.
  function drawSignBack(c, x, y, w, h) {
    rect(c, x, y, w, h, '#39444d');
    rect(c, x + 1, y + 1, w - 2, h - 2, '#9ba7ad');
    rect(c, x + 1, y + 1, w - 2, 1, '#c9d2d7');
    rect(c, x + 1, y + 1, 1, h - 2, '#bcc6cc');
    rect(c, x + 1, y + h - 2, w - 2, 1, '#6e7b84');
    rect(c, x + w - 2, y + 1, 1, h - 2, '#7c8992');
    for (let ry = y + 9; ry < y + h - 5; ry += 10) {
      rect(c, x + 3, ry, w - 6, 1, '#74818a');
      rect(c, x + 3, ry + 1, w - 6, 1, '#b5bfc4');
      rect(c, x + 4, ry - 1, 1, 1, '#4d5a64'); rect(c, x + w - 5, ry - 1, 1, 1, '#4d5a64');
    }
    rect(c, x + (w >> 1), y + 3, 1, h - 6, '#7c8992');
    for (const bx of [x + 7, x + w - 12]) {
      rect(c, bx, y - 4, 5, 6, '#4d5a64');
      rect(c, bx, y - 4, 5, 1, '#8e99a2');
      rect(c, bx + 1, y - 2, 1, 1, '#c2ccd2'); rect(c, bx + 3, y - 2, 1, 1, '#c2ccd2');
    }
  }
  // Overhead sign bridge frame: 150 x 83 px. At the world width of a full
  // road gantry (3.24 * ROAD_KEEP half-road shares) the road spans px 16..134,
  // so the posts (px 3..11 and 139..147) stand on the verge, 5 px (about
  // 0.6 m) off the edge line. The panel bottom at py 60 leaves 23 px clear:
  // the same height over the road as the overpasses (the train bridge deck
  // sat 36 px up on a 360 px wide sprite, the same ratio). The lower frame
  // keeps the panels in the top of the view, their words readable, until the
  // car is under them. The posts and legs grow or shrink with GANTRY_H.
  const GANTRY_W = 150, GANTRY_H = 83;
  function drawBridgeFrame(c) {
    const H = GANTRY_H;
    for (const px of [3, 139]) {
      rect(c, px, 8, 8, H - 14, '#56626c'); rect(c, px, 8, 2, H - 14, '#c2ccd2'); rect(c, px + 5, 8, 3, H - 14, '#78848e');
      for (let y = 18; y < H - 12; y += 14) rect(c, px, y, 8, 2, '#39444d');
      rect(c, px - 3, H - 8, 14, 6, '#39444d'); rect(c, px - 3, H - 8, 14, 1, '#aab4bc'); rect(c, px - 3, H - 3, 14, 1, '#1a242c');
      rect(c, px - 2, H - 7, 2, 3, '#78848e'); rect(c, px + 8, H - 7, 2, 3, '#78848e');
    }
    // top and bottom chords with a lattice of X-braces between them
    rect(c, 0, 6, GANTRY_W, 4, '#8e99a2'); rect(c, 0, 6, GANTRY_W, 1, '#d2dade'); rect(c, 0, 9, GANTRY_W, 1, '#39444d');
    rect(c, 0, 18, GANTRY_W, 4, '#8e99a2'); rect(c, 0, 18, GANTRY_W, 1, '#d2dade'); rect(c, 0, 21, GANTRY_W, 1, '#39444d');
    c.fillStyle = '#5d6973';
    for (let x = 10; x < 138; x += 12) {
      c.fillRect(x, 10, 1, 8);
      for (let k = 0; k < 8; k++) { c.fillRect(x + 1 + k, 10 + k, 2, 1); c.fillRect(x + 11 - k, 10 + k, 2, 1); }
    }
  }
  // Steel column that carries a two-way bridge down to the raised median
  // barrier. It stands at the road centre on the barrier, so the bridge rests
  // on three supports: two roadside posts and this centre pillar.
  function drawBridgePillar(c, x, top, base) {
    rect(c, x, top, 8, base - top, '#56626c');
    rect(c, x, top, 2, base - top, '#c2ccd2'); rect(c, x + 5, top, 3, base - top, '#78848e');
    for (let y = top + 10; y < base - 5; y += 14) rect(c, x, y, 8, 2, '#39444d');
    rect(c, x - 3, base - 4, 14, 5, '#39444d');
    rect(c, x - 3, base - 4, 14, 1, '#aab4bc');
    rect(c, x - 2, base - 3, 2, 1, '#8e99a2'); rect(c, x + 4, base - 3, 2, 1, '#8e99a2');
  }
  // Short steel clamps that bolt a panel to the truss chord behind it.
  function vslPanelClamp(c, x, y, s) {
    const h = Math.max(2, y - 26);
    for (const cx of [x + 5, x + s - 8]) {
      rect(c, cx, 27, 3, h, '#39444d');
      rect(c, cx, 27, 1, h, '#8e99a2');
    }
  }
  // Steel frame of the speed-limit gantry: two posts that rise a little over
  // the truss, and a slim two-chord lattice truss with X-braces. The truss
  // sits lower than the sign-bridge frame so the panels bolt across it.
  function drawVslFrame(c) {
    const H = GANTRY_H;
    for (const px of [3, 139]) {
      rect(c, px + 1, 15, 6, 5, '#56626c'); rect(c, px + 1, 15, 6, 1, '#aab4bc');
      rect(c, px, 20, 8, H - 26, '#56626c'); rect(c, px, 20, 2, H - 26, '#c2ccd2'); rect(c, px + 5, 20, 3, H - 26, '#78848e');
      for (let y = 32; y < H - 12; y += 14) rect(c, px, y, 8, 2, '#39444d');
      rect(c, px - 3, H - 8, 14, 6, '#39444d'); rect(c, px - 3, H - 8, 14, 1, '#aab4bc'); rect(c, px - 3, H - 3, 14, 1, '#1a242c');
      rect(c, px - 2, H - 7, 2, 3, '#78848e'); rect(c, px + 8, H - 7, 2, 3, '#78848e');
    }
    for (const y of [26, 42]) {
      rect(c, 0, y, GANTRY_W, 4, '#8e99a2'); rect(c, 0, y, GANTRY_W, 1, '#d2dade'); rect(c, 0, y + 3, GANTRY_W, 1, '#39444d');
    }
    c.fillStyle = '#5d6973';
    for (let x = 5; x < 138; x += 12) c.fillRect(x, 30, 1, 12);
    for (let x = 5; x < 138; x += 12) {
      for (let k = 0; k < 12; k++) { c.fillRect(x + 1 + k, 30 + k, 2, 1); c.fillRect(x + 11 - k, 30 + k, 2, 1); }
    }
  }
  function drawVslGantry(c, twoWay) {
    drawVslFrame(c);
    if (twoWay) {
      // centre pillar on the median barrier; a sign back over the oncoming
      // lanes (px 16..59) and one LED speed panel over the centre of each of
      // our three lanes: the median sits at px 63 and our lanes span px
      // 63..134 on a 5-lane road, so the lane centres are px 75, 98.6 and
      // 122.2 and the 22 px panels sit at px 64, 88 and 111.
      drawBridgePillar(c, 59, 26, GANTRY_H - 6);
      drawSignBack(c, 16, 34, 43, 22);
      for (const q of [[64, 65], [88, 55], [112, 45]]) { vslPanelClamp(c, q[0], 36, 22); drawVslPanel(c, q[0], 36, q[1], true); }
    } else {
      // one digital limit panel over the centre of each lane, with a gap
      // between panels so the lattice truss shows through
      const limits = [70, 65, 60, 55], xs = [18, 47, 77, 106];
      for (let i = 0; i < 4; i++) { vslPanelClamp(c, xs[i], 30, 26); drawVslPanel(c, xs[i], 30, limits[i], false); }
    }
  }
  // Lane arrow for the guide panels: 9 px tall, pointing up or right.
  function gantryArrow(c, x, y, dir, col) {
    if (dir === 'up') {
      for (let r = 0; r < 5; r++) rect(c, x + 4 - r, y + r, r * 2 + 1, 1, col);
      rect(c, x + 3, y + 5, 3, 4, col);
    } else {
      rect(c, x, y + 3, 7, 3, col);
      for (let r = 0; r < 4; r++) rect(c, x + 7 + r, y + 1 + r, 1, 7 - r * 2, col);
    }
  }

  // Overhead guide-sign bridge: steel posts, a lattice truss and, on two-way
  // stages, a centre pillar on the median barrier. The guide sign (white
  // border, black and white US Highway shield, bold place name, lane arrow
  // and distance, exit tab on top) or the yellow warning panel (2-WAY, no
  // shield) is 118 x 38 px over all lanes, or 71 x 38 px over our three lanes
  // on two-way roads. The panel hangs from the low truss (drawBridgeFrame):
  // its bottom sits at py 60, 36 px clear of the road (4.4 m on a 4-lane
  // road), so the whole sign stays in the top of the view and its words stay
  // readable until the car is nearly under it. On two-way stages (twoWay) the
  // panel covers our lanes only; the oncoming side shows the clamps and the
  // steel back of the sign that faces the other way.
  function drawGuideGantry(c, o) {
    const two = !!o.twoWay;
    const bg = o.warn ? '#f2c14e' : '#1f5f46', bgHi = o.warn ? '#ffe08a' : '#3f8c6c', bgLo = o.warn ? '#c9942c' : '#164438';
    const ink = o.warn ? '#1a242c' : '#f8f6ec', shadow = o.warn ? null : '#124032';
    drawBridgeFrame(c);
    if (two) drawBridgePillar(c, 59, 8, GANTRY_H - 6);
    // Panel: 118 x 38 over all lanes (4-lane and one-direction 5-lane roads),
    // or 71 x 38 over our three lanes on two-way roads; the oncoming two lanes
    // see the steel back of the panel. The panel bottom sits at py 60.
    const px0 = two ? 63 : 16, pw = two ? 71 : 118, py0 = 22, ph = 38;
    if (two) drawSignBack(c, 16, py0, 46, ph);
    rect(c, px0, py0, pw, ph, '#0e1a14');
    rect(c, px0 + 1, py0 + 1, pw - 2, ph - 2, '#f2f0e4');
    rect(c, px0 + 3, py0 + 3, pw - 6, ph - 6, bg);
    rect(c, px0 + 3, py0 + 3, pw - 6, 2, bgHi); rect(c, px0 + 3, py0 + ph - 5, pw - 6, 2, bgLo);
    const shield = o.shield && !o.warn;
    const shX = px0 + (two ? 14 : 15);
    if (shield) drawHighwayShield(c, shX, py0 + 3, 22, 22, o.shield);
    // Title area: the free space beside the shield inside the green panel.
    // Every word is fitted to that space, so no legend can leave the sign.
    const panelL = px0 + 5, panelR = px0 + pw - 5;
    const tL = shield ? shX + 13 : panelL;
    const cx = Math.round((tL + panelR) / 2), maxTW = panelR - tL;
    // Big titles use the 14 px (2x) font when the panel is wide enough
    // (single-line, no shield beside it): SUNSET, PARADOX, STORM, 2-WAY ...
    // White words on green at 14 px read clearly from the far end of the
    // approach. Everything else uses the 7 px font, fitted to the space left.
    const bigOk = o.big && !(two && shield);
    fitText(c, o.title, cx, py0 + 10, maxTW, ink, 'center', shadow ? { shadow: shadow, shadowX: 1, shadowY: 1, maxH: bigOk ? 14 : 7 } : { maxH: bigOk ? 14 : 7 });
    if (o.arrow || o.note) {
      const aw = o.arrow ? 11 : 0, gap = (o.arrow && o.note) ? 4 : 0, nw = o.note ? microWidth(o.note, 1) : 0;
      const total = aw + gap + nw;
      const x0 = Math.round(clamp(cx - total / 2, tL, Math.max(tL, panelR - total)));
      if (o.arrow) gantryArrow(c, x0, py0 + 22, o.arrow, ink);
      if (o.note) microText(c, o.note, x0 + aw + gap, py0 + 25, 1, ink, 'left', shadow);
    }
    if (o.tab) {
      // Exit tab attached to the top of the panel (over the truss behind it).
      const tx = px0 + pw - 46;
      rect(c, tx, py0 - 11, 44, 12, '#0e1a14'); rect(c, tx + 1, py0 - 10, 42, 10, '#f2f0e4'); rect(c, tx + 2, py0 - 9, 40, 8, bg);
      rect(c, tx + 2, py0 - 9, 40, 1, bgHi); rect(c, tx + 2, py0 - 2, 40, 1, bgLo);
      microText(c, o.tab, tx + 22, py0 - 6, 1, ink, 'center');
    }
  }
  // Guide gantries for every stage, sized to fit the 150x96 sign bridge. The
  // twoWay entries (CORAL BAY 19, SKYWAY 19) show the sign back over the
  // oncoming lanes; their W twins are the full-width signs for the same
  // stages once the oncoming lanes end. Every guide sign carries the shield.
  const GUIDE_GANTRIES = [
    { key: 'gantryTokyo', twoWay: true, title: 'CORAL', note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryTokyoW', title: 'CORAL', big: true, note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryI19', title: 'INTERSTATE', note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryI19T', twoWay: true, title: 'ROUTE 19', note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryTwoWay', twoWay: true, title: '2-WAY', big: true, note: 'KEEP RIGHT', arrow: 'right', warn: true },
    { key: 'gantryCoast', title: 'SUNSET', big: true, note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryRoute19', title: 'ROUTE 19', note: 'NEXT RIGHT', arrow: 'right', tab: 'EXIT 19', shield: '19' },
    { key: 'gantrySkyway', twoWay: true, title: 'SKYWAY', note: 'NEXT EXIT', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantrySkywayW', title: 'SKYWAY', big: true, note: 'NEXT EXIT', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantrySkywayB', twoWay: true, title: 'NIGHT', note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantrySkywayBW', title: 'NIGHT', big: true, note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryParadox', title: 'PARADOX', big: true, note: 'NEXT EXIT', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryParadoxB', title: 'TIME GATE', note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryMesa', title: 'RED MESA', note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryMesaB', title: 'MESA', big: true, note: 'NEXT EXIT', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryHarbor', title: 'HARBOR', big: true, note: 'NEXT EXIT', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryHarborB', title: 'DUSK', big: true, note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryRidge', title: 'GOLD', big: true, note: 'NEXT EXIT', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryRidgeB', title: 'SUMMIT', note: 'NEXT RIGHT', arrow: 'right', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryStorm', title: 'STORM', big: true, note: '1 MILE', arrow: 'up', tab: 'EXIT 19', shield: '19' },
    { key: 'gantryStormB', title: 'HARBOR', big: true, note: 'NEXT EXIT', arrow: 'up', tab: 'EXIT 19', shield: '19' }
  ];

  function drawArrow(c, dir) {
    rect(c, 13, 23, 3, 12, '#55636d'); rect(c, 13, 23, 1, 12, '#98a4a8'); rect(c, 11, 34, 7, 2, '#3a4650');
    rect(c, 5, 2, 18, 23, '#1b2630'); rect(c, 7, 4, 14, 19, '#e8b63e'); rect(c, 7, 4, 14, 1, '#ffe08a'); rect(c, 7, 22, 14, 1, '#a57422');
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 5; i++) {
        const x = dir < 0 ? 9 + k * 6 + i : 18 - k * 6 - i;
        rect(c, x, 8 + i, 2, 2, '#1c2630'); rect(c, x, 16 - i, 2, 2, '#1c2630');
      }
    }
  }

  // ---------------- build sprites ----------------
  function buildSprites() {
    // Player cars: 4 car classes (convertible, hardtop, T-top, T-top louver),
    // each with its own sprite sheet: one straight rear view plus 3/4 turn
    // frames at 3 leans per side (never a full side view), 2 tire frames each.
    // Extra paints are built on first use.
    function buildCar(ci, pi) {
      const P = paintPalette(ci, pi), S = HERO_STYLES[ci], pre = carKey(ci, pi);
      const cls = CAR_CLASSES[ci % CAR_CLASSES.length] || 'conv';
      const put = (suffix, cv, ax) => { putSprite(pre + suffix, cv); SPR[pre + suffix].ax = ax; };
      // Every driving frame of a car uses that car's own class sheet (conv,
      // hard, ttop or louver): the straight rear view and only THREE 3/4 turn
      // frames per side (leans 1..3), each with both tire frames.
      put('', rearSprite(0, P, false, false, cls), CAR_W / 2);
      for (let d = -1; d <= 1; d++) {
        const code = d < 0 ? 'L' : d > 0 ? 'R' : 'C';
        for (let lean = 0; lean <= 3; lean++) {
          for (let tire = 0; tire < 2; tire++) {
            let cv, ax = CAR_W / 2;
            if (lean === 0) cv = rearSprite(tire, P, false, false, cls);
            else {
              const left = turnSprite(lean, tire, P, cls), axL = turnAx(lean);
              if (d < 0) { cv = left; ax = axL; }
              else { cv = heroMirror(left); ax = TURN_W - axL; }
            }
            put('_' + code + lean + '_' + tire, cv, ax);
          }
        }
      }
    }
    Art.CAR_W = CAR_W; Art.CAR_H = CAR_H; Art.CAR_TURN_W = TURN_W;
    Art.ensurePaint = function (ci, pi) {
      ci = ((ci % HERO_PALS.length) + HERO_PALS.length) % HERO_PALS.length;
      pi = ((pi % PAINTS.length) + PAINTS.length) % PAINTS.length;
      if (!SPR[carKey(ci, pi)]) buildCar(ci, pi);
      return carKey(ci, pi);
    };
    Art.carSprite = function (ci, pi, suffix) {
      const pre = Art.ensurePaint(ci, pi);
      return SPR[pre + (suffix || '')] || SPR[carKey(ci, 0) + (suffix || '')] || SPR.player;
    };
    Art.PAINTS = PAINTS.map(p => ({ id: p.id, name: p.name, swatch: p.swatch || null }));
    HERO_PALS.forEach((P, ci) => buildCar(ci, 0));
    Art.CARS = HERO_PALS.map((P, i) => ({
      index: i, id: P.id, family: P.fam | 0, short: P.short, name: P.name, desc: P.desc, num: P.num, swatch: P.swatch.slice(),
      paints: PAINTS.map((pt, k) => ({ name: k === 0 ? P.paintName : pt.name, swatch: k === 0 ? P.swatch[0] : pt.swatch }))
    }));

    // NVintage sequential turn signal: the red light bar acts as a sweeping
    // three-block amber arrow. Blocks light from the centre seam outward
    // (inner -> outer) on the side the car turns to, then blink off.
    // Ref-space left half of the bar: blocks at x 27..33 (inner, by the seam),
    // 19..25 and 11..17 (outer), rows 20..23. Right-turn frames are the left
    // frames mirrored, so a right signal mirrors the mapped left-half blocks.
    const NV_BLOCKS_L = [[27, 7], [19, 7], [11, 7]];
    function nvBarMap(refX, lean) {
      if (lean <= 0) return refX;
      const def = TURN_DEF[lean - 1], kx = def.rw / CAR_W;
      return def.fl + Math.round(refX * kx);
    }
    Art.drawNvSignal = function (c, ox, oy, sc, lean, dir, t) {
      const cyc = 0.96, p = (((t % cyc) + cyc) % cyc) / cyc;
      if (p >= 0.76) return;                       // short dark gap between sweeps
      const step = Math.min(2, Math.floor((p / 0.76) * 3));
      const px = Math.max(1, Math.round(sc));
      const Wm = lean > 0 ? TURN_W : CAR_W;
      for (let k = 0; k <= step; k++) {
        const bx = NV_BLOCKS_L[k][0], bw = NV_BLOCKS_L[k][1];
        let xa = nvBarMap(bx, lean), xb = nvBarMap(bx + bw, lean);
        if (dir > 0) { xa = Wm - xa; xb = Wm - xb; }
        if (xa > xb) { const tmp = xa; xa = xb; xb = tmp; }
        const X = Math.round(ox + xa * sc), Y = Math.round(oy + 20 * sc);
        const Wd = Math.max(2, Math.round((xb - xa) * sc)), Hd = Math.max(2, Math.round(4 * sc));
        const lead = k === step;
        // soft amber halo around the lit block
        c.fillStyle = lead ? 'rgba(255,190,80,0.36)' : 'rgba(255,150,50,0.18)';
        c.fillRect(X - 1, Y - 1, Wd + 2, Hd + 2);
        // amber block with a bright top glint and a darker lower shade
        c.fillStyle = lead ? '#ffcf5e' : '#ff9a2e';
        c.fillRect(X, Y, Wd, Hd);
        c.fillStyle = lead ? '#fff3c2' : '#ffc65a';
        c.fillRect(X, Y, Wd, px);
        c.fillStyle = lead ? '#e2741c' : '#c25a14';
        c.fillRect(X, Y + Hd - px, Wd, px);
      }
    };
    SPR.player = SPR.car0;

    const coupes = [
      { body: '#2f6fa8', light: '#8ec4de', shade: '#1d456e', dark: '#152f4a', glass: '#182a3c', reflect: '#9cc6d8', lamp: '#d84a3a' },
      { body: '#d07a35', light: '#f6b96a', shade: '#8f4a21', dark: '#4d2a1a', glass: '#2a2f3c', reflect: '#f0d39a', lamp: '#e04a3a' },
      { body: '#d6cfb8', light: '#f6f0da', shade: '#938b77', dark: '#4e4a40', glass: '#1c2d3c', reflect: '#a8c8d4', lamp: '#e04a3a' },
      { body: '#4b8a5a', light: '#a2d098', shade: '#2c5a3d', dark: '#1a3628', glass: '#142e35', reflect: '#9ac8bc', lamp: '#e8903a' }
    ];
    coupes.forEach((p, i) => {
      sprite('coupe' + i, 44, 26, c => drawCoupe(c, p, false));
      sprite('coupe' + i + 'f', 44, 26, c => drawCoupe(c, p, true));
    });

    const sedans = [
      { body: '#8e3d3f', light: '#c97670', shade: '#5c2429', dark: '#32151b', glass: '#1b2c3c', reflect: '#d0a8a0', lamp: '#e8603e' },
      { body: '#526579', light: '#94a6b6', shade: '#324354', dark: '#1a2734', glass: '#152535', reflect: '#a4c4d4', lamp: '#e04a3a' },
      { body: '#b5996a', light: '#e2cba0', shade: '#7f6846', dark: '#443625', glass: '#1c2d3a', reflect: '#c8d4d0', lamp: '#e04a3a' }
    ];
    sedans.forEach((p, i) => {
      sprite('sedan' + i, 44, 30, c => drawSedan(c, p, false));
      sprite('sedan' + i + 'f', 44, 30, c => drawSedan(c, p, true));
    });
    const taxiPal = { body: '#e0b23c', light: '#f6dc80', shade: '#9c7422', dark: '#5c4318', glass: '#1f2c3a', reflect: '#f2dc9a', lamp: '#e04a3a' };
    sprite('taxi', 44, 36, c => drawSedan(c, taxiPal, false, { oy: 6, taxi: true }));
    sprite('taxif', 44, 36, c => drawSedan(c, taxiPal, true, { oy: 6, taxi: true }));

    const sports = [
      { body: '#d9d5c8', light: '#f8f4e6', shade: '#9d988c', dark: '#343a42', glass: '#182a3a', reflect: '#a8ccd8', lamp: '#d8483a', accent: '#c94a36' },
      { body: '#414b55', light: '#7a8792', shade: '#242e38', dark: '#141c24', glass: '#132433', reflect: '#7aa4bc', lamp: '#e0603e', accent: '#e2b24a' }
    ];
    sports.forEach((p, i) => {
      sprite('sport' + i, 44, 28, c => drawSport(c, p, false));
      sprite('sport' + i + 'f', 44, 28, c => drawSport(c, p, true));
    });

    const vans = [
      { body: '#3f7f86', light: '#8fc0b8', shade: '#25545c', dark: '#16363e', stripe: '#e8dcb8', glass: '#172a38', reflect: '#9ec6cc', lamp: '#d84a3a' },
      { body: '#b3603e', light: '#e0a276', shade: '#793c2a', dark: '#3f241c', stripe: '#efe3c4', glass: '#212c3a', reflect: '#f0d0a0', lamp: '#e04a3a' }
    ];
    vans.forEach((p, i) => {
      sprite('van' + i, 46, 32, c => drawVan(c, p, false));
      sprite('van' + i + 'f', 46, 32, c => drawVan(c, p, true));
    });

    const pickups = [
      { body: '#4d7d52', light: '#96bc8a', shade: '#2d5238', dark: '#1a3526', accent: '#e8dcb8', ink: '#efe6c8', glass: '#172a35', reflect: '#a8ccc4', lamp: '#e04a3a' },
      { body: '#b25a3a', light: '#e0966c', shade: '#793a26', dark: '#40221a', accent: '#f0e2c2', ink: '#f4ecd4', glass: '#1f2c3a', reflect: '#f0d0a0', lamp: '#e8a03a' }
    ];
    pickups.forEach((p, i) => {
      sprite('pickup' + i, 44, 30, c => drawPickup(c, p, false));
      sprite('pickup' + i + 'f', 44, 30, c => drawPickup(c, p, true));
    });

    const buses = [
      { body: '#e2d8ba', light: '#f8f2dc', lower: '#2f7f86', shade: '#225c64', dark: '#132b33', stripe: '#e8b24a', glass: '#182c3c', reflect: '#9fc6d0', lamp: '#d84a3a' },
      { body: '#e6c06a', light: '#f8e2a4', lower: '#a84c34', shade: '#7f3628', dark: '#3f1e18', stripe: '#f4ecd4', glass: '#1e2c3a', reflect: '#e8d2a8', lamp: '#e04a3a' }
    ];
    buses.forEach((p, i) => {
      sprite('bus' + i, 48, 38, c => drawBus(c, p, false));
      sprite('bus' + i + 'f', 48, 38, c => drawBus(c, p, true));
    });

    const trucks = [
      { body: '#d7d2c2', light: '#f4f0e2', shade: '#9a9588', stripe: '#c9583c', cab: '#3f6f8a', dark: '#1a242e', lamp: '#d84a3a', ink: '#26323c', title: 'FREIGHT', sub: 'EXPRESS' },
      { body: '#a84636', light: '#d67a62', shade: '#742c24', stripe: '#efe3c4', cab: '#e0d8c0', dark: '#2a1a18', lamp: '#e8a03a', ink: '#f4ecd8', title: 'CARGO', sub: '19' }
    ];
    trucks.forEach((p, i) => {
      sprite('truck' + i, 56, 40, c => drawTruck(c, p, false));
      sprite('truck' + i + 'f', 56, 40, c => drawTruck(c, p, true));
    });

    const policePal = { body: '#243a56', light: '#46628a', shade: '#16263d', dark: '#0d1726', glass: '#12202e', reflect: '#7aa4bc', lamp: '#e04a3a' };
    for (let f = 0; f < 2; f++) {
      sprite('police' + f, 46, 34, c => drawPolice(c, policePal, false, f));
      sprite('police' + f + 'f', 46, 34, c => drawPolice(c, policePal, true, f));
    }

    // roadside pieces
    sprite('lampCool', 12, 50, c => drawLamp(c, '#6c7b85', '#f4edcf', '#ffffff', '#202b35'));
    sprite('lampSodium', 12, 50, c => drawLamp(c, '#7d8588', '#ffd27a', '#fff0c2', '#242c32'));
    sprite('lampWarm', 12, 50, c => drawLamp(c, '#7d8588', '#ffc86a', '#fff0c2', '#2e2622'));
    // Mirrored lamps for the right shoulder: the arm reaches over the road
    // from the left shoulder, so a lamp on the right shoulder uses this copy.
    for (const lk of ['lampCool', 'lampSodium', 'lampWarm']) {
      const s0 = SPR[lk], m = mk(s0.w, s0.h);
      m[1].translate(s0.w, 0); m[1].scale(-1, 1); m[1].drawImage(s0.canvas, 0, 0);
      putSprite(lk + 'R', m[0]);
    }
    sprite('pylonSteel', 20, 60, c => drawPylon(c, { style: 'lattice', base: '#58656e', hi: '#a8b2b6', mast: '#40505c', dark: '#1e2b36', band: '#c9583c', lamp: '#e85840' }));
    sprite('pylonConcrete', 20, 60, c => drawPylon(c, { style: 'stack', base: '#6b7578', hi: '#bcc0ba', mast: '#8a918c', dark: '#303b42', band: '#b34a36', lamp: '#f0c050' }));
    sprite('pylonStriped', 20, 60, c => drawPylon(c, { style: 'tower', base: '#5c6972', hi: '#aeb8ba', mast: '#6f7d86', dark: '#1f2c36', band: '#d9c9a5', lamp: '#e85840' }));
    // Suspension bridge pylon: two concrete columns tied by crossbeams, with stay
    // cables and red aircraft beacons. It stands either side of a bridge deck.
    sprite('bridgeTower', 44, 104, c => {
      poly(c, 8, 14, 11, 14, 2, 98, 0, 98, '#46545f');
      poly(c, 33, 14, 36, 14, 42, 98, 44, 98, '#46545f');
      poly(c, 12, 14, 14, 14, 7, 98, 5, 98, '#2f3a44');
      poly(c, 30, 14, 32, 14, 37, 98, 39, 98, '#2f3a44');
      rect(c, 2, 98, 40, 6, '#39424c'); rect(c, 2, 98, 40, 1, '#7d8a94');
      for (const x of [9, 27]) {
        rect(c, x - 1, 8, 12, 91, '#1c242c');
        rect(c, x, 9, 10, 89, '#5a6873'); rect(c, x, 9, 3, 89, '#a9b5bb'); rect(c, x + 7, 9, 3, 89, '#3a4650');
        for (let y = 16; y < 96; y += 14) rect(c, x, y, 10, 2, '#46535d');
        rect(c, x + 2, 2, 6, 9, '#b34a36'); rect(c, x + 3, 3, 4, 2, '#ffd8a0'); rect(c, x + 3, 7, 4, 2, '#5a1c18');
      }
      rect(c, 5, 20, 34, 5, '#6c7a85'); rect(c, 5, 20, 34, 1, '#c2ccd0'); rect(c, 5, 24, 34, 1, '#2c3741');
      rect(c, 5, 50, 34, 4, '#55636d'); rect(c, 5, 50, 34, 1, '#a9b5bb');
    });

    // Bridge gateway: two suspension towers joined by a sagging main cable and
    // a green SKY BRIDGE sign. The middle stays clear, so the bridge deck and
    // its climb show through the gateway on the approach.
    sprite('bridgePortal', 220, 120, c => {
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? 10 : 184;
        poly(c, x0 + 4, 4, x0 + 22, 4, x0 + 26, 120, x0, 120, '#6b7784');
        poly(c, x0 + 4, 4, x0 + 9, 4, x0 + 6, 120, x0, 120, '#a9b5bd');
        poly(c, x0 + 19, 4, x0 + 22, 4, x0 + 26, 120, x0 + 21, 120, '#3d4853');
        for (let y = 42; y < 112; y += 24) { poly(c, x0 + 4, y, x0 + 22, y + 12, x0 + 22, y + 15, x0 + 4, y + 3, '#3d4853'); }
        rect(c, x0, 34, 26, 4, '#4a5661'); rect(c, x0, 34, 26, 1, '#c2ccd2');
        rect(c, x0 + 1, 78, 24, 4, '#4a5661'); rect(c, x0 + 1, 78, 24, 1, '#c2ccd2');
        rect(c, x0 + 7, 0, 12, 8, '#1c242c'); rect(c, x0 + 9, 1, 8, 6, '#b34a36'); rect(c, x0 + 10, 2, 6, 2, '#ffd8a0');
        rect(c, x0 - 2, 112, 30, 8, '#39424c'); rect(c, x0 - 2, 112, 30, 2, '#7d8a94');
      }
      const cableY = x => { const t = Math.abs(x - 110) / 86; return 10 + Math.round(30 * t * t); };
      for (let x = 26; x <= 194; x++) {
        const y = cableY(x) + 6;
        rect(c, x, y, 1, 2, '#c9d3d8'); rect(c, x, y + 2, 1, 1, '#4e5b67');
      }
      for (const x of [46, 68, 90, 130, 152, 174]) {
        const y0 = cableY(x) + 8;
        rect(c, x, y0, 1, 64 - y0, '#7f8d98');
      }
      rect(c, 34, 62, 152, 5, '#55636d'); rect(c, 34, 62, 152, 1, '#b7c2c8'); rect(c, 34, 66, 152, 1, '#28333d');
      rect(c, 56, 24, 108, 38, '#10161c'); rect(c, 57, 25, 106, 36, '#f2f0e4'); rect(c, 59, 27, 102, 32, '#1f654a');
      rect(c, 59, 27, 102, 2, '#3f8c6c'); rect(c, 59, 57, 102, 2, '#164438');
      microText(c, 'SKY BRIDGE', 110, 32, 2, '#fff6dc', 'center', '#124032');
      rect(c, 69, 45, 82, 1, '#3f8c6c');
      microText(c, 'BRIDGE AHEAD', 110, 48, 1, '#ffe08a', 'center');
    });

    // Tunnel portal: a rock face with a concrete arch ring. The entry portal
    // has a dark inset mouth with receding lights so it reads as a tunnel from
    // far up the road; the exit portal has a punched-out mouth, so daylight and
    // the open road behind show through it. The sign plate and amber lamps sit
    // above the arch.
    const drawTunnelFacade = (c, clearMouth, label) => {
      const rock = '#343b4a', rockHi = '#56627a';
      poly(c, 0, 112, 0, 64, 14, 44, 34, 48, 48, 24, 72, 10, 98, 14, 112, 4, 146, 4, 162, 16, 188, 12, 214, 34, 228, 44, 240, 64, 240, 112, rock);
      poly(c, 0, 64, 14, 44, 34, 48, 48, 24, 72, 10, 98, 14, 94, 22, 72, 19, 51, 33, 37, 55, 15, 55, 3, 74, rockHi);
      poly(c, 240, 64, 228, 44, 214, 34, 188, 12, 162, 16, 146, 4, 150, 12, 178, 22, 200, 36, 222, 52, 236, 76, rockHi);
      poly(c, 0, 112, 0, 82, 24, 70, 42, 78, 56, 96, 58, 112, '#262d3a');
      poly(c, 240, 112, 240, 82, 216, 70, 198, 78, 184, 96, 182, 112, '#262d3a');
      for (const q of [[14, 44, 20, 5], [48, 24, 24, 5], [72, 10, 26, 4], [112, 4, 36, 4], [162, 16, 24, 4], [214, 34, 18, 5]]) rect(c, q[0], q[1], q[2], q[3], rockHi);
      // rock cracks and strata
      for (const l of [[20, 76, 34, 92], [210, 70, 198, 90], [224, 62, 214, 78], [6, 90, 20, 104], [178, 28, 190, 40], [58, 34, 66, 44]]) rect(c, l[0], l[1], 2, Math.max(2, l[3] - l[1]), '#232a36');
      // concrete retaining wall
      rect(c, 26, 46, 188, 66, '#4a5262'); rect(c, 26, 46, 188, 3, '#7a8495'); rect(c, 26, 106, 188, 6, '#333b49');
      const archHalf = y => {
        if (y >= 84) return 74;
        if (y < 52) return 0;
        const t = (84 - y) / 32;
        return 74 * Math.sqrt(Math.max(0, 1 - t * t));
      };
      // arched concrete ring around the mouth
      for (let y = 44; y < 112; y++) {
        const inner = archHalf(y);
        const outer = y < 52 ? 16 : Math.min(84, inner + 10);
        rect(c, 120 - outer, y, outer * 2, 1, ((y >> 2) & 1) ? '#928c7c' : '#a39c8a');
        rect(c, 120 - outer, y, 1, 1, '#d6cfbc'); rect(c, 120 + outer - 1, y, 1, 1, '#6e685c');
      }
      if (clearMouth) {
        // exit portal: punch the arched mouth so the open road shows through
        c.save(); c.globalCompositeOperation = 'destination-out';
        for (let y = 52; y < 112; y++) {
          const half = Math.floor(archHalf(y));
          if (half > 0) c.fillRect(120 - half, y, half * 2 + 1, 1);
        }
        c.restore();
        // dark inner lip
        for (let y = 52; y < 112; y++) {
          const half = Math.floor(archHalf(y));
          if (half < 1) continue;
          rect(c, 120 - half - 2, y, 2, 1, '#1c222c'); rect(c, 120 + half + 1, y, 2, 1, '#1c222c');
        }
      } else {
        // entry portal: a dark inset mouth with a simple receding tube and lights
        for (let y = 52; y < 112; y++) {
          const half = Math.floor(archHalf(y));
          if (half <= 0) continue;
          rect(c, 120 - half, y, half * 2 + 1, 1, y < 68 ? '#05080e' : y < 88 ? '#0a101a' : '#0f1724');
        }
        poly(c, 62, 112, 178, 112, 131, 92, 109, 92, '#232d3e');
        poly(c, 50, 80, 62, 112, 109, 92, 104, 84, '#162030');
        poly(c, 190, 80, 178, 112, 131, 92, 136, 84, '#162030');
        poly(c, 74, 70, 166, 70, 133, 86, 107, 86, '#0a1019');
        poly(c, 96, 74, 104, 74, 116, 84, 111, 84, '#8fdcff');
        poly(c, 136, 74, 144, 74, 129, 84, 124, 84, '#8fdcff');
        rect(c, 117, 87, 6, 2, '#dff6ff');
        rect(c, 114, 96, 2, 4, '#a9b6c6'); rect(c, 119, 102, 3, 5, '#a9b6c6');
        rect(c, 125, 96, 2, 4, '#78889c'); rect(c, 121, 102, 2, 5, '#78889c');
        // dark inner lip
        for (let y = 52; y < 112; y++) {
          const half = Math.floor(archHalf(y));
          if (half < 1) continue;
          rect(c, 120 - half - 2, y, 2, 1, '#1c222c'); rect(c, 120 + half + 1, y, 2, 1, '#1c222c');
        }
      }
      // hazard chevrons on the abutments
      for (const sd of [-1, 1]) {
        for (let y = 74; y < 110; y += 8) {
          const col = (((y - 74) / 8) & 1) ? '#1c222c' : '#f2c14e';
          rect(c, sd < 0 ? 32 : 200, y, 8, 8, col);
        }
      }
      // sign plate and amber beacon lamps
      rect(c, 64, 12, 112, 28, '#10161c'); rect(c, 65, 13, 110, 26, '#1f654a'); rect(c, 65, 13, 110, 2, '#3f8c6c'); rect(c, 65, 37, 110, 2, '#164438');
      fitText(c, label, 120, 27, 102, '#fff6dc', 'center', { shadow: '#124032', shadowX: 1, shadowY: 1, maxH: 14 });
      rect(c, 30, 53, 5, 5, '#ffd27a'); rect(c, 205, 53, 5, 5, '#ffd27a');
      rect(c, 31, 54, 3, 2, '#fff4c8'); rect(c, 206, 54, 3, 2, '#fff4c8');
    };
    sprite('tunnelPortal', 240, 112, c => drawTunnelFacade(c, false, 'TUNNEL'));
    sprite('tunnelPortalExit', 240, 112, c => drawTunnelFacade(c, true, 'EXIT'));

    // Tunnel clearance sign bridge, in the game's steel guide-gantry style:
    // a green TUNNEL panel with a yellow clearance plate under the truss.
    // 150 x 83 px, the road spans px 16..134, so it fits the road like the
    // other sign bridges.
    sprite('tunnelGantry', 150, 83, c => {
      drawBridgeFrame(c);
      rect(c, 26, 22, 98, 38, '#10161c'); rect(c, 27, 23, 96, 36, '#f2ead2'); rect(c, 29, 25, 92, 32, '#1f654a');
      rect(c, 29, 25, 92, 2, '#3f8c6c'); rect(c, 29, 55, 92, 2, '#164438');
      rect(c, 31, 27, 2, 2, '#f8f6ec'); rect(c, 117, 27, 2, 2, '#f8f6ec');
      drawText(c, 'TUNNEL', 75, 25, 2, '#f8f6ec', 'center', { shadow: '#124032', shadowX: 1, shadowY: 1 });
      rect(c, 36, 41, 78, 14, '#10161c'); rect(c, 37, 42, 76, 12, '#f2c14e'); rect(c, 37, 42, 76, 1, '#ffe8a0'); rect(c, 37, 52, 76, 2, '#c9942c');
      microText(c, 'CLEARANCE 4.2 M', 75, 46, 1, '#1a2630', 'center');
    });

    // Bridge approach kit: red and white striped abutment blocks with amber
    // beacons at the deck ends.
    sprite('bridgeAbutment', 24, 36, c => {
      rect(c, 6, 0, 12, 9, '#20262c'); rect(c, 7, 1, 10, 7, '#b34a36'); rect(c, 8, 2, 8, 4, '#ffb24a'); rect(c, 10, 3, 4, 2, '#fff4c8');
      rect(c, 1, 8, 22, 28, '#141a20');
      for (let k = 0; k < 5; k++) rect(c, 2 + k * 4, 9, 4, 18, k % 2 === 0 ? '#e9e4d6' : '#c8482e');
      rect(c, 0, 27, 24, 9, '#2a3038');
      for (let k = 0; k < 6; k++) rect(c, k * 4, 28, 2, 6, k % 2 === 0 ? '#f2c14e' : '#2a3038');
    });

    sprite('tree', 36, 52, c => drawTree(c, '#1f4a32', '#2f6a42', '#5a9552', '#5a4630', '#3e3022'));
    sprite('treeLight', 36, 52, c => drawTree(c, '#3f6a3a', '#5c8a48', '#93b560', '#6a5238', '#4a3826'));
    sprite('treeDark', 36, 52, c => drawTree(c, '#173a33', '#235244', '#3f7560', '#4a3e32', '#322a22'));
    sprite('palm', 38, 62, c => drawPalm(c, '#1f5a3e', '#2f7a4c', '#6aa356', '#8a6a44', '#5e472e'));
    sprite('palmWarm', 38, 62, c => drawPalm(c, '#35543c', '#567a46', '#9ab468', '#7a5c3c', '#523c28'));
    sprite('rockSand', 34, 26, c => drawRock(c, '#c58a5a', '#e2b47e', '#96623f'));
    // Roadside billboards: plain highway notices, sized to fit their panels.
    const bb = [
      { key: 'billTOKYO', line1: 'CORAL BAY', line2: 'NEXT EXIT', bg1: '#1e4f78', bg2: '#173a58', ink: '#f4ecd4', accent: '#f0b24a', motif: 'road' },
      { key: 'billINTERSTATE', line1: 'FREEWAY', line2: '19 NORTH', bg1: '#1d5a4c', bg2: '#164438', ink: '#f4ecd4', accent: '#ffd27a', motif: 'arrow' },
      { key: 'billFwyS', line1: 'FREEWAY', line2: '19 SOUTH', bg1: '#1f4e7a', bg2: '#163a5c', ink: '#f4ecd4', accent: '#ffd27a', motif: 'road' },
      { key: 'billFwyE', line1: 'FREEWAY', line2: '19 EAST', bg1: '#8a4a22', bg2: '#6a3618', ink: '#fff2d4', accent: '#ffd36a', motif: 'arrow' },
      { key: 'billFwyW', line1: 'FREEWAY', line2: '19 WEST', bg1: '#5a3a72', bg2: '#402a58', ink: '#f6ecd8', accent: '#ffcf6a', motif: 'sun' },
      { key: 'billFwyExit', line1: 'FREEWAY', line2: 'EXIT 19', bg1: '#1d5a4c', bg2: '#164438', ink: '#f4ecd4', accent: '#ffd27a', motif: 'stripes' },
      { key: 'billFwyNext', line1: 'FREEWAY', line2: 'NEXT EXIT', bg1: '#2a5a7e', bg2: '#1c405c', ink: '#f4fbff', accent: '#ffd27a', motif: 'arrow' },
      { key: 'billSERVICE', line1: 'REST AREA', line2: '2 MILES', bg1: '#b34a32', bg2: '#8e3628', ink: '#fff2d4', accent: '#ffd36a', motif: 'stripes' },
      { key: 'billLIMIT', line1: 'SPEED 65', line2: 'STATE LAW', bg1: '#c9a23c', bg2: '#a37a28', ink: '#17222e', accent: '#f8f0d8', motif: 'road' },
      { key: 'billCOAST', line1: 'SUNSET', line2: 'COAST HWY', bg1: '#2b7788', bg2: '#1f5a6e', ink: '#fff2d4', accent: '#ffc86a', motif: 'sun' },
      { key: 'billROUTE19', line1: 'ROUTE 19', line2: 'BAY SHORE', bg1: '#e0c27a', bg2: '#c5a35c', ink: '#253340', accent: '#b34a32', motif: 'stripes' },
      { key: 'billSUNSET', line1: 'PACIFIC', line2: 'HWY 19', bg1: '#c96a3c', bg2: '#9c4c32', ink: '#fff2d4', accent: '#f6d488', motif: 'sun' },
      { key: 'billSKYWAY', line1: 'SKYWAY 19', line2: 'NEXT EXIT', bg1: '#203a58', bg2: '#162a42', ink: '#f2ead2', accent: '#e8b84a', motif: 'road' },
      { key: 'billPARADOX', line1: 'PARADOX', line2: 'NEXT EXIT', bg1: '#3a2a5e', bg2: '#281c48', ink: '#fff2d0', accent: '#ffb347', motif: 'sun' },
      { key: 'billTIME', line1: 'TIME GATE', line2: '1 MILE', bg1: '#2a4a6a', bg2: '#1c3450', ink: '#fff4d8', accent: '#ffd36a', motif: 'arrow' },
      { key: 'billGOAL', line1: 'FINISH', line2: '1/4 MILE', bg1: '#2a6a4e', bg2: '#1e4e3c', ink: '#f6f0d8', accent: '#ffd36a', motif: 'checker' },
      { key: 'billBRIDGE', line1: 'BRIDGE', line2: 'AHEAD', bg1: '#2a5a7a', bg2: '#1c405a', ink: '#f4fbff', accent: '#ffd36a', motif: 'arrow' },
      { key: 'billTUNNEL', line1: 'TUNNEL', line2: 'AHEAD', bg1: '#7a3a2c', bg2: '#582820', ink: '#fff0d8', accent: '#ffcf6a', motif: 'stripes' }
    ];
    bb.forEach(b => sprite(b.key, 64, 58, c => drawBillboard(c, b)));

    const arches = [
      { key: 'archGoal', label: 'FINISH', sub: 'SOLAR RUN 2019', bg: '#18242e', hi: '#24323e', edge: '#f2ead2', ink: '#fff6dc', subCol: '#ffd27a', style: 'goal' },
      { key: 'archCheckpoint', label: 'CHECKPT', sub: 'TIME EXTEND', bg: '#123a5a', hi: '#1c507a', edge: '#f2ead2', ink: '#fff6dc', subCol: '#9fe08a', lamp: '#7ee08a' },
      { key: 'archTunnel', label: 'TUNNEL', sub: 'SECRET ROAD', bg: '#232734', hi: '#343a4c', edge: '#e8e2d2', ink: '#fff4dc', subCol: '#ffcf6a', lamp: '#ffb84a' },
    ];
    arches.forEach(a => sprite(a.key, 120, 65, c => drawArch(c, a)));
    // Overhead guide-sign bridges over the freeway (one or two per stage).
    GUIDE_GANTRIES.forEach(g => sprite(g.key, GANTRY_W, GANTRY_H, c => drawGuideGantry(c, g)));
    // Digital variable speed limit bridges for the freeway stages.
    sprite('gantryVsl', GANTRY_W, GANTRY_H, c => drawVslGantry(c, false));
    sprite('gantryVslT', GANTRY_W, GANTRY_H, c => drawVslGantry(c, true));
    sprite('arrowL', 28, 40, c => drawArrow(c, -1));
    sprite('arrowR', 28, 40, c => drawArrow(c, 1));

    // Merge sign board. The cloverleaf and DDI ramps are painted as ground
    // slip roads by drawSegment, not sprites.
    sprite('billMERGE', 64, 58, c => drawBillboard(c, { key: 'billMERGE', line1: 'MERGE', line2: 'FREEWAY', bg1: '#1f654a', bg2: '#164438', ink: '#f4ecd4', accent: '#ffd27a', motif: 'arrow' }));
    putSprite('goreSignL', makeGoreSign(-1)); putSprite('goreSignR', makeGoreSign(1));

    // Median lamp posts and signs for two-way stages.
    sprite('medPole', 44, 96, c => {
      rect(c, 15, 86, 14, 4, '#a8a290'); rect(c, 17, 82, 10, 5, '#c2bba8'); rect(c, 17, 82, 2, 5, '#e0d8c2');
      for (let i = 0; i < 10; i++) {
        const yy = 26 - Math.round(i * 1.2);
        rect(c, 20 - i * 2, yy, 2, 2, '#8e97a0'); rect(c, 24 + i * 2, yy, 2, 2, '#8e97a0');
        rect(c, 20 - i * 2, yy, 1, 1, '#d8dfe4'); rect(c, 24 + i * 2, yy, 1, 1, '#d8dfe4');
      }
      rect(c, 20, 24, 4, 60, '#8e97a0'); rect(c, 20, 24, 1, 60, '#d8dfe4'); rect(c, 23, 24, 1, 60, '#5f6972');
      rect(c, 0, 12, 11, 4, '#5f6972'); rect(c, 1, 13, 9, 2, '#ffe9a8'); rect(c, 2, 15, 7, 2, '#ffd27a');
      rect(c, 33, 12, 11, 4, '#5f6972'); rect(c, 34, 13, 9, 2, '#ffe9a8'); rect(c, 35, 15, 7, 2, '#ffd27a');
      rect(c, 21, 12, 2, 13, '#8e97a0'); rect(c, 21, 12, 1, 13, '#d8dfe4');
    });
    sprite('medSignKeep', 44, 46, c => {
      rect(c, 12, 24, 3, 22, '#7f8a94'); rect(c, 29, 24, 3, 22, '#7f8a94');
      rect(c, 2, 3, 40, 24, '#10161c'); rect(c, 3, 4, 38, 22, '#f2c14e'); rect(c, 3, 4, 38, 1, '#fff0c0');
      rect(c, 5, 6, 34, 18, '#f4f0e2');
      drawText(c, 'KEEP', 22, 9, 1, '#16202a', 'center');
      drawText(c, 'RIGHT', 22, 16, 1, '#16202a', 'center');
    });
    sprite('medSignTwo', 52, 48, c => {
      rect(c, 14, 26, 3, 22, '#7f8a94'); rect(c, 35, 26, 3, 22, '#7f8a94');
      rect(c, 2, 3, 48, 26, '#10161c'); rect(c, 3, 4, 46, 24, '#f2c14e'); rect(c, 3, 4, 46, 1, '#fff0c0');
      drawText(c, '2-WAY', 26, 7, 1, '#16202a', 'center');
      drawText(c, 'TRAFFIC', 26, 16, 1, '#16202a', 'center');
    });
    // Route marker on the median: a black and white US Highway shield on two posts.
    sprite('medSignRoute', 44, 54, c => {
      rect(c, 11, 40, 3, 14, '#7f8a94'); rect(c, 30, 40, 3, 14, '#7f8a94');
      rect(c, 11, 40, 1, 14, '#aab4bc'); rect(c, 30, 40, 1, 14, '#aab4bc');
      rect(c, 8, 50, 9, 4, '#5c6670'); rect(c, 27, 50, 9, 4, '#5c6670');
      drawHighwayShield(c, 22, 0, 40, 44, '19');
    });

    // Road hazard sprites: traffic cone and a lane-closed board.
    sprite('cone', 8, 12, c => {
      rect(c, 3, 0, 2, 3, '#ff8a3a'); rect(c, 2, 3, 4, 3, '#f4f0e2'); rect(c, 1, 6, 6, 3, '#ff7a2e');
      rect(c, 0, 9, 8, 3, '#2a2f36'); rect(c, 1, 9, 6, 1, '#5a646e'); rect(c, 3, 1, 1, 2, '#ffd0a0');
    });
    sprite('signClosed', 60, 34, c => {
      rect(c, 4, 20, 3, 14, '#7f8a94'); rect(c, 53, 20, 3, 14, '#7f8a94');
      rect(c, 0, 0, 60, 24, '#10161c'); rect(c, 1, 1, 58, 22, '#f2c14e'); rect(c, 1, 1, 58, 1, '#fff0c0');
      rect(c, 4, 4, 18, 16, '#f8f2e2'); rect(c, 38, 4, 18, 16, '#f8f2e2');
      rect(c, 6, 6, 14, 12, '#f8f2e2');
      drawText(c, 'LANE', 30, 5, 1, '#16202a', 'center');
      drawText(c, 'CLOSED', 30, 12, 1, '#a8321e', 'center');
      rect(c, 8, 9, 2, 6, '#ff7a2e'); rect(c, 50, 9, 2, 6, '#ff7a2e');
      rect(c, 7, 15, 4, 2, '#2a2f36'); rect(c, 49, 15, 4, 2, '#2a2f36');
    });
    // Log ramp: two cut logs laid across a flooded dip, with a warning stripe.
    sprite('logRamp', 72, 20, c => {
      for (let k = 0; k < 2; k++) {
        const y = k === 0 ? 3 : 10;
        rect(c, 4, y, 64, 7, k === 0 ? '#8a5a30' : '#77492a'); rect(c, 4, y, 64, 2, k === 0 ? '#b07a44' : '#9a643a'); rect(c, 4, y + 5, 64, 2, '#4e2f1a');
        rect(c, 0, y, 6, 7, '#d2a064'); rect(c, 1, y + 1, 4, 5, '#a8763e'); rect(c, 2, y + 2, 2, 3, '#7a4f2a');
        rect(c, 66, y, 6, 7, '#d2a064'); rect(c, 67, y + 1, 4, 5, '#a8763e'); rect(c, 68, y + 2, 2, 3, '#7a4f2a');
        for (let x = 12; x < 62; x += 12) rect(c, x, y + 3, 5, 1, k === 0 ? '#6a4424' : '#5c3820');
      }
      rect(c, 22, 0, 28, 3, '#f0e4c4'); for (let x = 24; x < 50; x += 8) rect(c, x, 0, 4, 3, '#c9462e');
    });
    // Green time pickup: a little hourglass-clock icon worth +3 SEC.
    sprite('pickTime', 14, 18, c => {
      rect(c, 2, 1, 10, 12, '#0e2a20'); rect(c, 3, 2, 8, 10, '#2fbf6a'); rect(c, 3, 2, 8, 1, '#8ff0b0'); rect(c, 10, 3, 1, 8, '#1c8a4c');
      rect(c, 6, 4, 2, 4, '#0e2a20'); rect(c, 6, 7, 4, 2, '#0e2a20');
      rect(c, 6, 0, 2, 2, '#0e2a20'); rect(c, 0, 13, 14, 2, '#0e2a20'); rect(c, 1, 13, 12, 1, '#6fe89a');
    });
    // Turbo canister pickup: a blue nitrous bottle with gold chevrons.
    sprite('pickTurbo', 14, 18, c => {
      rect(c, 2, 1, 10, 12, '#101c38'); rect(c, 3, 2, 8, 10, '#3a7ae0'); rect(c, 3, 2, 2, 10, '#7fb4ff'); rect(c, 10, 3, 1, 8, '#2554a8');
      rect(c, 5, 0, 4, 2, '#c8d8f0');
      for (let k = 0; k < 2; k++) { rect(c, 7, 4 + k * 3, 2, 1, '#fff2a0'); rect(c, 6, 5 + k * 3, 2, 1, '#ffd24a'); rect(c, 5, 6 + k * 3, 2, 1, '#ffe07a'); }
      rect(c, 0, 13, 14, 2, '#101c38'); rect(c, 1, 13, 12, 1, '#ffd24a');
    });

    // ---------------- time travel cards and gates ----------------
    // A time card is a tall arcade card that floats over a lane, lit by a beam
    // from the road. PAST (amber), FUTURE (teal / red) and NOW (gold) each have
    // their own icon and colours, so the choice reads from far away.
    sprite('timeGlow', 56, 16, c => {
      for (let dy = -6; dy <= 6; dy++) for (let dx = -26; dx <= 26; dx++) {
        const d = (dx * dx) / 676 + (dy * dy) / 49;
        if (d > 0.66 && d <= 1) rect(c, 28 + dx, 8 + dy, 1, 1, ((dx + dy) & 1) ? '#fff2c0' : '#ffc85a');
      }
      for (let dx = -8; dx <= 8; dx += 4) rect(c, 28 + dx, 8, 2, 1, '#fffbe8');
    });
    sprite('timeBeam', 12, 84, c => {
      for (let y = 0; y < 84; y++) {
        const t = y / 83, a = t < 0.5 ? 0.30 + t * 1.1 : 0.88 - (t - 0.5) * 0.3;
        c.fillStyle = 'rgba(255,236,170,' + a.toFixed(2) + ')'; c.fillRect(4, y, 4, 1);
      }
      c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(5, 4, 2, 78);
      for (let y = 8; y < 78; y += 10) rect(c, 3, y, 6, 1, 'rgba(255,250,220,0.95)');
      rect(c, 1, 80, 10, 2, '#fff0c0'); rect(c, 3, 82, 6, 2, '#ffd36a');
    });
    function drawTimeCard(c, kind) {
      const P = kind === 'past' ? { fr: '#ffb46a', hi: '#fff0c8', mid: '#b8602a', bg: '#3a1c10', ink: '#ffe9c0', a: '#ffb46a', b: '#b8602a' }
        : kind === 'present' ? { fr: '#ffd36a', hi: '#fffbe0', mid: '#b88a2a', bg: '#2e2610', ink: '#fff6d8', a: '#ffd36a', b: '#8a6a1e' }
        : { fr: '#7fe8d8', hi: '#f0fffc', mid: '#2a8a9a', bg: '#10202a', ink: '#e8fffa', a: '#7fe8d8', b: '#ff6a6a' };
      rect(c, 0, 0, 32, 48, 'rgba(4,8,14,0.72)');
      rect(c, 1, 1, 30, 46, P.mid); rect(c, 2, 2, 28, 44, P.fr); rect(c, 3, 3, 26, 42, P.bg);
      rect(c, 3, 3, 26, 1, P.hi); rect(c, 3, 3, 1, 42, P.hi); rect(c, 28, 4, 1, 41, P.mid); rect(c, 4, 44, 25, 1, P.mid);
      rect(c, 2, 2, 2, 2, P.hi); rect(c, 28, 2, 2, 2, P.hi); rect(c, 2, 44, 2, 2, P.hi); rect(c, 28, 44, 2, 2, P.hi);
      const label = kind === 'past' ? 'PAST' : kind === 'present' ? 'NOW' : 'FUTURE';
      rect(c, 4, 4, 24, 7, P.mid); microText(c, label, 16, 5, 1, P.hi, 'center');
      if (kind === 'past') {
        // hourglass: two glass bulbs with falling sand
        rect(c, 9, 14, 14, 2, P.fr); rect(c, 9, 31, 14, 2, P.fr);
        for (let k = 0; k < 8; k++) { const w = 12 - k * 1.5 | 0; rect(c, 16 - (w >> 1), 16 + k, w, 1, k < 3 ? P.hi : P.fr); }
        for (let k = 0; k < 7; k++) { const w = 3 + k * 1.5 | 0; rect(c, 16 - (w >> 1), 24 + k, w, 1, P.hi); }
        rect(c, 15, 23, 2, 3, P.hi); rect(c, 13, 30, 6, 1, P.hi);
      } else if (kind === 'present') {
        // sun over the home era
        disc(c, 16, 22, 6, P.hi); disc(c, 16, 22, 3, P.fr);
        for (let a = 0; a < 8; a++) { const t = a * Math.PI / 4; rect(c, Math.round(16 + Math.cos(t) * 9) - 1, Math.round(22 + Math.sin(t) * 9) - 1, 2, 2, P.fr); }
        rect(c, 8, 32, 16, 1, P.hi);
      } else {
        // lightning bolt: the future forks to GOOD (teal) or BAD (red)
        rect(c, 17, 13, 6, 2, P.hi); rect(c, 15, 15, 6, 2, P.hi); rect(c, 13, 17, 6, 2, P.hi);
        rect(c, 17, 21, 8, 4, P.fr); rect(c, 13, 19, 4, 4, P.fr);
        rect(c, 13, 25, 6, 2, P.hi); rect(c, 11, 27, 6, 2, P.hi); rect(c, 9, 29, 6, 2, P.hi);
        rect(c, 5, 33, 11, 2, P.a); rect(c, 17, 33, 10, 2, P.b);
      }
      // bottom era lamps: PAST, NOW, FUTURE
      rect(c, 5, 39, 6, 3, kind === 'past' ? P.hi : '#5a3a28');
      rect(c, 13, 39, 6, 3, kind === 'present' ? P.hi : '#5a4a20');
      rect(c, 21, 39, 6, 3, kind === 'future' ? P.hi : '#1e4a52');
    }
    sprite('timeCardPast', 32, 48, c => drawTimeCard(c, 'past'));
    sprite('timeCardFuture', 32, 48, c => drawTimeCard(c, 'future'));
    sprite('timeCardNow', 32, 48, c => drawTimeCard(c, 'present'));
    // Overhead cantilever sign for the time-toll median lane: 180 x 100 px,
    // ONE steel post on the left verge on a concrete barrier foot, a lattice
    // arm and a 62 x 44 panel centred over the median lane only (px 101..163,
    // centre 132). The post sits at the road edge (px 8) and 0.14 world units
    // (about 0.9 m) outside the edge line. The panel bottom at py 72 leaves
    // 28 px above the road: the same height over the road as the overpasses
    // and the guide bridges, so the panel hangs low in the windscreen. The
    // panel is about one lane wide, so it addresses the toll lane and no
    // other lane. The caller sets the world width from the post and panel
    // pixel positions (see initTimeGates); the sprite centre is 90 px from
    // the left edge.
    sprite('signHovCant', 180, 100, c => {
      // post, stiffener bands and concrete barrier foot
      rect(c, 3, 12, 10, 76, '#3c4a55'); rect(c, 4, 12, 2, 76, '#96a4b0'); rect(c, 11, 12, 2, 76, '#25323c');
      for (let y = 36; y < 84; y += 20) rect(c, 3, y, 10, 2, '#2c3a44');
      rect(c, 1, 90, 16, 10, '#b3ac99'); rect(c, 1, 90, 16, 2, '#e4dece'); rect(c, 12, 92, 5, 8, '#8a8474');
      rect(c, 7, 4, 4, 8, '#4a5862');
      // HOV diamond plaque on the post
      rect(c, 6, 62, 4, 1, '#ffd34a'); rect(c, 5, 63, 6, 7, '#ffd34a'); rect(c, 6, 70, 4, 1, '#ffd34a'); rect(c, 7, 65, 2, 4, '#2a2410');
      // lattice arm out over the median lane and two hangers to the panel
      rect(c, 8, 12, 166, 4, '#6f7c85'); rect(c, 8, 12, 166, 1, '#c8d2d8'); rect(c, 8, 15, 166, 1, '#26333e');
      rect(c, 8, 22, 166, 4, '#6f7c85'); rect(c, 8, 22, 166, 1, '#c8d2d8'); rect(c, 8, 25, 166, 1, '#26333e');
      for (let x = 20; x < 170; x += 14) {
        rect(c, x, 16, 1, 6, '#56636d');
        for (let k = 0; k < 5; k++) { rect(c, x + 1 + k, 16 + k, 2, 1, '#56636d'); rect(c, x + 11 - k, 16 + k, 2, 1, '#56636d'); }
      }
      rect(c, 108, 26, 3, 4, '#3c4a55'); rect(c, 153, 26, 3, 4, '#3c4a55');
      // panel over the median lane (px 101..163, centre 132)
      rect(c, 101, 28, 62, 44, '#12102e'); rect(c, 102, 29, 60, 42, '#2c2a6e');
      rect(c, 102, 29, 60, 1, '#5a58b8'); rect(c, 102, 70, 60, 1, '#1c1a4a'); rect(c, 102, 29, 1, 42, '#4a48a0'); rect(c, 161, 29, 1, 42, '#1c1a4a');
      microText(c, 'TIME TOLL', 132, 33, 1, '#7fe8d8', 'center');
      microText(c, 'HOV 2+', 132, 41, 2, '#fff4d8', 'center', '#12102e');
      // lane-use arrow pointing down at the toll lane, with a LANE label
      rect(c, 128, 53, 8, 2, '#ffe08a'); rect(c, 129, 55, 6, 2, '#ffe08a'); rect(c, 130, 57, 4, 3, '#ffe08a');
      microText(c, 'LANE', 132, 63, 1, '#ffe08a', 'center');
    });
    // Mile marker on the barrier beside a time-toll lane: a small green plate
    // on a short post, numbered from where it stands on the stage.
    function drawMileMarker(c, num) {
      rect(c, 8, 15, 3, 13, '#3a4650'); rect(c, 9, 15, 1, 13, '#8a98a4'); rect(c, 6, 26, 7, 2, '#2a343c');
      rect(c, 0, 0, 18, 16, '#f2f0e2'); rect(c, 1, 1, 16, 14, '#1f6a3c'); rect(c, 1, 1, 16, 1, '#3a9a62'); rect(c, 1, 14, 16, 1, '#134a28');
      microText(c, 'MILE', 9, 3, 1, '#f4ffe8', 'center');
      microText(c, num, 9, 9, 1, '#fffbe8', 'center', '#0c3a1e');
    }
    for (let n = 1; n <= 99; n++) sprite('mile' + n, 18, 28, c => drawMileMarker(c, String(n)));
    // Green guide signs for the fictional edge ramps. On-ramps share one
    // advance sign. Exits take a named roadside advance sign (xsign) and a
    // named overhead direction gantry (xgate) per stage and exit number,
    // built on demand by Art.exitSigns when the ramps are rolled.
    sprite('signOnRamp', 84, 64, c => drawOnRampSign(c));
    Art.exitSigns = function (stageIdx, list) {
      for (const e of list || []) {
        const k1 = 'xsign' + stageIdx + '_' + e.n;
        if (!SPR[k1]) sprite(k1, 84, 64, c => drawExitSign(c, e));
        const k2 = 'xgate' + stageIdx + '_' + e.n;
        if (!SPR[k2]) sprite(k2, GANTRY_W, GANTRY_H, c => drawExitGantry(c, e));
      }
    };
    sprite('signLaneOpen', 64, 58, c => drawBillboard(c, { key: 'signLaneOpen', line1: 'EXTRA LANE', line2: 'AHEAD - PASS', bg1: '#1f5a46', bg2: '#154034', ink: '#f0fff6', accent: '#9fe8a0', motif: 'road' }));
    sprite('signLaneEnd', 64, 58, c => drawBillboard(c, { key: 'signLaneEnd', line1: 'LANE ENDS', line2: 'MERGE BACK', bg1: '#6a4a16', bg2: '#4a340f', ink: '#fff8e0', accent: '#ffd36a', motif: 'stripes' }));
    sprite('signXing', 64, 58, c => drawBillboard(c, { key: 'signXing', line1: 'SIGNAL', line2: 'CROSS STREET', bg1: '#5a1c22', bg2: '#3e1218', ink: '#fff2ec', accent: '#ffb46a', motif: 'checker' }));
    // Time-toll reader gantry: the same 150 x 96 bridge frame as the guide
    // gantries, with posts on both verges (the road spans px 16..134), reader
    // units on the truss, and a lit board centred over the median lane (px 75).
    // The board is 50 x 36 px and its bottom sits at py 60: 36 px clear, the
    // same as the guide panels. A short header and a bold label of at least
    // 7 px keep both lines readable on the approach: "TIME TOLL / TO PAST",
    // "TIME TOLL / PRESENT", "FUTURE / GOOD", "FUTURE / BAD".
    function drawTollGantry(c, o) {
      drawBridgeFrame(c);
      // transponder reader units on the truss, either side of the board
      for (const px of [38, 112]) {
        rect(c, px - 4, 21, 8, 5, '#26333e'); rect(c, px - 3, 22, 6, 1, o.glow); rect(c, px - 1, 20, 2, 7, '#4a5862');
      }
      const bx = 50, bw = 50, by = 24, bh = 36;
      rect(c, bx + 8, 22, 2, 2, '#3c4a55'); rect(c, bx + bw - 10, 22, 2, 2, '#3c4a55');
      rect(c, bx, by, bw, bh, o.dark); rect(c, bx + 1, by + 1, bw - 2, bh - 2, o.body);
      rect(c, bx + 1, by + 1, bw - 2, 1, o.hi); rect(c, bx + 1, by + bh - 4, bw - 2, 2, o.dark);
      rect(c, bx + 1, by + 1, 1, bh - 2, o.hi); rect(c, bx + bw - 2, by + 1, 1, bh - 2, o.dark);
      // HOV diamonds flank the header: a 5 px diamond at each top corner,
      // clear of the centred header text.
      for (const dx of [bx + 5, bx + bw - 5]) { rect(c, dx - 1, by + 3, 3, 1, o.ring); rect(c, dx - 2, by + 4, 5, 3, o.ring); rect(c, dx - 1, by + 7, 3, 1, o.ring); rect(c, dx, by + 4, 1, 3, o.dark); }
      microText(c, o.top, 75, by + 4, 1, o.ring, 'center');
      fitText(c, o.label, 75, by + 17, bw - 6, o.ink, 'center', { shadow: o.dark, shadowX: 1, shadowY: 1, maxH: 10 });
      // lit reader lamp bar at the foot of the board
      rect(c, bx + 9, by + 26, bw - 18, 4, o.dark); rect(c, bx + 10, by + 27, bw - 20, 2, o.ring);
      for (let k = 0; k < 6; k++) rect(c, bx + 12 + k * 5, by + 27, 2, 2, o.glow);
    }
    const TG_PAL = [
      ['gatePast', { body: '#8a4e24', hi: '#ffd6a8', dark: '#2e160c', ring: '#ffb46a', glow: '#ffe6b8', ink: '#fff6e2', top: 'TIME TOLL', label: 'TO PAST' }],
      ['gateNow', { body: '#8a6c1c', hi: '#fff0b0', dark: '#2e2408', ring: '#ffd36a', glow: '#fff6d0', ink: '#fffbe8', top: 'TIME TOLL', label: 'PRESENT' }],
      ['gateGood', { body: '#1e7a84', hi: '#c8fff4', dark: '#08222a', ring: '#7fe8d8', glow: '#e0fff8', ink: '#f4fffc', top: 'FUTURE', label: 'GOOD' }],
      ['gateBad', { body: '#8a2828', hi: '#ffc4ac', dark: '#2a0a0c', ring: '#ff6a6a', glow: '#ffd0c0', ink: '#fff0e8', top: 'FUTURE', label: 'BAD' }]
    ];
    TG_PAL.forEach(q => sprite(q[0], GANTRY_W, GANTRY_H, c => drawTollGantry(c, q[1])));

    // Cross-street traffic signal: pole and three-lamp head, one lamp lit.
    function drawSignal(c, lit) {
      rect(c, 6, 26, 4, 12, '#2a3038'); rect(c, 7, 26, 1, 12, '#6a7682');
      rect(c, 4, 36, 8, 2, '#1a2026'); rect(c, 5, 35, 6, 1, '#4a545e');
      rect(c, 1, 0, 14, 28, '#10161c'); rect(c, 2, 1, 12, 26, '#242c34'); rect(c, 2, 1, 12, 1, '#56626e');
      rect(c, 1, 0, 1, 28, '#3a444e'); rect(c, 14, 0, 1, 28, '#0c1014');
      const lamp = (cy, col, on) => {
        disc(c, 8, cy, 4, on ? col : '#141a20');
        if (on) { disc(c, 8, cy, 2, '#fffbe8'); rect(c, 4, cy - 6, 8, 1, '#161c22'); }
      };
      lamp(6, '#ff4a3a', lit === 'red');
      lamp(13, '#ffc23a', lit === 'amber');
      lamp(20, '#4cf07a', lit === 'green');
    }
    sprite('xingRed', 16, 38, c => drawSignal(c, 'red'));
    sprite('xingAmber', 16, 38, c => drawSignal(c, 'amber'));
    sprite('xingGreen', 16, 38, c => drawSignal(c, 'green'));

    // Side-view cars for cross-street traffic (they pass across the road).
    function drawXCar(c, flip, van, pal) {
      const W0 = van ? 56 : 44;
      const px = (x, y, w, h, col) => rect(c, flip ? W0 - x - w : x, y, w, h, col);
      if (van) {
        px(6, 4, 40, 15, pal[1]); px(8, 5, 36, 3, pal[2]); px(40, 6, 9, 13, pal[1]); px(41, 8, 5, 7, '#bfe0ee'); px(12, 7, 22, 6, pal[2]);
        px(14, 8, 8, 4, '#a8d4e8'); px(24, 8, 8, 4, '#a8d4e8'); px(6, 16, 43, 3, pal[0]); px(46, 12, 2, 3, '#fff2b0'); px(2, 11, 4, 1, pal[0]); px(4, 12, 2, 2, '#ff5a44');
        disc(c, 16, 21, 4, '#12161c'); disc(c, 16, 21, 2, '#8a949c'); disc(c, 42, 21, 4, '#12161c'); disc(c, 42, 21, 2, '#8a949c');
      } else {
        px(4, 7, 34, 8, pal[1]); px(6, 8, 30, 2, pal[2]); px(12, 3, 18, 6, pal[1]); px(13, 4, 16, 2, pal[2]); px(14, 6, 6, 2, '#a8d4e8'); px(22, 6, 6, 2, '#a8d4e8');
        px(4, 13, 36, 2, pal[0]); px(36, 9, 3, 3, '#fff2b0'); px(2, 9, 3, 2, '#ff5a44');
        disc(c, 12, 16, 3, '#12161c'); disc(c, 12, 16, 1, '#8a949c'); disc(c, 32, 16, 3, '#12161c'); disc(c, 32, 16, 1, '#8a949c');
      }
    }
    const XC_PALS = [['#7a1c22', '#d83a3a', '#ff8a6a'], ['#123a6a', '#2a6ac0', '#7ab4f0'], ['#2a2e36', '#8a94a2', '#d8e0e8'], ['#6a4a10', '#e0b02a', '#fff0a0']];
    XC_PALS.forEach((pal, i) => {
      sprite('xcarR' + i, 44, 20, c => drawXCar(c, false, false, pal));
      sprite('xcarL' + i, 44, 20, c => drawXCar(c, true, false, pal));
      sprite('xvanR' + i, 56, 26, c => drawXCar(c, false, true, pal));
      sprite('xvanL' + i, 56, 26, c => drawXCar(c, true, true, pal));
    });
  }

  // ---------------- overpasses ----------------
  // Spans that cross over the highway. The canvas bottom is road level and the
  // girder sits 36-46 px up on the 360 px wide sprite, so a clear gap stays
  // open for the cars below. The rail bridge with the train was removed; the
  // highway, arch and pipe spans stay, and fictional edge ramps replace it.
  function buildOverpasses() {
    const OW = 360, OH = 104;
    sprite('overHighway', OW, OH, c => {
      for (const px of [34, 312]) {
        rect(c, px, 56, 14, 48, '#b4ad9a'); rect(c, px, 56, 3, 48, '#e4dece'); rect(c, px + 10, 56, 4, 48, '#8a8474');
        rect(c, px - 3, 97, 20, 7, '#9a9484'); rect(c, px - 3, 97, 20, 2, '#c9c2ae');
        rect(c, px + 3, 99, 8, 1, '#f2c14e'); rect(c, px + 4, 101, 6, 1, '#22282e');
      }
      // box girder deck
      rect(c, 8, 44, 344, 14, '#8f8978'); rect(c, 8, 44, 344, 3, '#c9c2ae'); rect(c, 8, 55, 344, 3, '#6f6a5c');
      for (let x = 24; x < 336; x += 16) rect(c, x, 40, 2, 16, '#7a6f5c');
      rect(c, 8, 40, 344, 4, '#d8d2c0'); rect(c, 8, 40, 344, 1, '#fbf6e6');
      // deck surface, barriers and small traffic
      rect(c, 12, 36, 336, 4, '#4a4e57'); rect(c, 12, 36, 336, 1, '#7a8692');
      for (let x = 20; x < 344; x += 14) rect(c, x, 30, 2, 6, '#7a8692');
      rect(c, 12, 29, 336, 2, '#aab4be');
      const cars = [[44, 0], [96, 1], [150, 2], [214, 1], [286, 0]];
      const cols = ['#d84a3a', '#3a7ad0', '#e8c03a', '#e8ecf0', '#3aa870'];
      for (const q of cars) { rect(c, q[0], 22, 14, 6, cols[q[1]]); rect(c, q[0] + 3, 19, 8, 4, cols[q[1]]); rect(c, q[0] + 4, 20, 6, 2, '#bfe0ee'); rect(c, q[0] + 1, 27, 3, 2, '#12161c'); rect(c, q[0] + 10, 27, 3, 2, '#12161c'); }
      for (const px of [72, 268]) { rect(c, px, 6, 2, 23, '#4a545e'); rect(c, px - 6, 4, 14, 3, '#6a7682'); rect(c, px - 6, 6, 6, 2, '#fff2a0'); }
      rect(c, 152, 6, 56, 17, '#0f3a22'); rect(c, 152, 6, 56, 1, '#9fe0b0'); rect(c, 152, 22, 56, 1, '#9fe0b0'); rect(c, 153, 7, 1, 15, '#9fe0b0'); rect(c, 206, 7, 1, 15, '#9fe0b0');
      microText(c, 'EXIT 19', 180, 9, 1, '#f0fff4', 'center'); microText(c, 'NORTH', 180, 16, 1, '#9fe0b0', 'center');
    });
    sprite('overArch', OW, OH, c => {
      for (const px of [34, 312]) {
        rect(c, px, 62, 14, 42, '#a8a394'); rect(c, px, 62, 3, 42, '#d8d2c0'); rect(c, px + 10, 62, 4, 42, '#7e7a6c');
        rect(c, px - 3, 98, 20, 6, '#8e897a');
      }
      // deck slab
      rect(c, 8, 58, 344, 9, '#6c7783'); rect(c, 8, 58, 344, 2, '#9aa6b2'); rect(c, 8, 64, 344, 3, '#4a545e');
      rect(c, 12, 52, 336, 6, '#b8c2c8'); rect(c, 12, 52, 336, 1, '#e4ecee');
      for (let x = 20; x < 344; x += 14) rect(c, x, 47, 2, 6, '#7a8692');
      rect(c, 12, 46, 336, 2, '#aab4be');
      // tied steel arch: two ribs with hangers
      for (const off of [0, 6]) {
        for (let x = 20; x <= 340; x += 2) {
          const t = (x - 20) / 320, y = Math.round(50 - Math.sin(t * Math.PI) * 40) - off;
          rect(c, x, y - 1, 2, 3, off === 0 ? '#3f7f88' : '#1f4a52');
          if (off === 0 && (x % 8) < 2) rect(c, x, y - 2, 2, 1, '#9fe0e0');
        }
      }
      for (let x = 44; x < 320; x += 24) {
        const t = (x - 20) / 320, y = Math.round(50 - Math.sin(t * Math.PI) * 40);
        rect(c, x, y, 1, Math.max(1, 52 - y), '#1f4a52');
      }
      for (const px of [14, 338]) { rect(c, px, 42, 8, 12, '#4a545e'); rect(c, px, 42, 8, 2, '#8a96a2'); }
    });
    sprite('overPipe', OW, OH, c => {
      for (const px of [28, 314]) { rect(c, px, 58, 16, 40, '#9a9586'); rect(c, px, 58, 4, 40, '#d0cab8'); rect(c, px + 12, 58, 4, 40, '#757062'); rect(c, px - 4, 97, 24, 7, '#8a8577'); }
      rect(c, 20, 54, 32, 8, '#b4ae9c'); rect(c, 20, 54, 32, 2, '#e0dac8'); rect(c, 308, 54, 32, 8, '#b4ae9c'); rect(c, 308, 54, 32, 2, '#e0dac8');
      const pipe = (y, r, col, hi, dk, x0, x1) => {
        rect(c, x0, y, x1 - x0, r * 2, col); rect(c, x0, y + 1, x1 - x0, 2, hi); rect(c, x0, y + r * 2 - 2, x1 - x0, 2, dk);
        for (let x = x0 + 18; x < x1; x += 36) { rect(c, x, y, 4, r * 2, dk); rect(c, x + 1, y + 1, 1, r * 2 - 2, hi); }
      };
      pipe(46, 6, '#c89a3a', '#ffe29a', '#7a5a18', 30, 330);
      pipe(30, 4, '#8a9aa8', '#d6e2ec', '#4a5a68', 46, 330);
      pipe(38, 3, '#b0583c', '#f0a07e', '#6a2c18', 30, 62);
      // riser and elbow at the right end
      rect(c, 328, 30, 14, 74, '#c89a3a'); rect(c, 330, 30, 3, 74, '#ffe29a'); rect(c, 338, 30, 4, 74, '#7a5a18');
      rect(c, 314, 24, 28, 10, '#8a9aa8'); rect(c, 314, 25, 28, 2, '#d6e2ec');
      for (let y = 46; y < 100; y += 18) rect(c, 327, y, 16, 3, '#7a5a18');
      for (let x = 140; x < 200; x += 12) rect(c, x, 46, 6, 12, (x / 12 | 0) % 2 ? '#f2c14e' : '#22282e');
      disc(c, 92, 52, 5, '#8a2828'); disc(c, 92, 52, 2, '#e8d8c8');
      rect(c, 30, 12, 300, 2, '#7a8692');
      for (let x = 34; x < 330; x += 22) rect(c, x, 12, 2, 8, '#7a8692');
    });
  }
  buildOverpasses();

  // ---------------- backdrops ----------------
  function makeSkyBands(c, bands, horizon) {
    let prev = null, y = 0;
    for (const [col, end] of bands) {
      c.fillStyle = col; c.fillRect(0, y, W, end - y);
      if (prev && y - 6 >= 0) {
        for (let yy = y - 5; yy < y; yy++) {
          c.fillStyle = (yy - (y - 5)) % 2 === 0 ? col : prev;
          for (let x = yy % 2; x < W; x += 2) c.fillRect(x, yy, 1, 1);
        }
      }
      prev = col; y = end;
    }
    if (horizon) { c.fillStyle = prev; c.fillRect(0, y, W, Math.max(0, horizon - y)); }
  }

  function stars(c, seed, count, maxY, colors) {
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * maxY), col = colors[Math.floor(r() * colors.length)];
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
      if (r() > 0.9) { c.fillRect(x - 1, y, 1, 1); c.fillRect(x + 1, y, 1, 1); c.fillRect(x, y - 1, 1, 1); c.fillRect(x, y + 1, 1, 1); }
    }
  }

  function cloud(c, x, y, w, hi, mid, shade) {
    rect(c, x + 2, y + 7, w - 4, 4, mid); rect(c, x + 8, y + 4, Math.round(w * 0.55), 4, mid);
    rect(c, x + 12, y + 1, Math.round(w * 0.3), 4, mid); rect(c, x + 6, y + 5, Math.round(w * 0.45), 2, hi);
    rect(c, x + 13, y + 2, Math.max(4, Math.round(w * 0.18)), 2, hi); rect(c, x + 4, y + 8, Math.round(w * 0.6), 2, hi);
    rect(c, x + 3, y + 11, w - 8, 2, shade); rect(c, x + 10, y + 13, Math.round(w * 0.5), 1, shade);
  }

  function sunDisc(c, cx, cy, r, colors, horizon) {
    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy; if (y < 0 || y >= horizon) continue;
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      const idx = Math.min(colors.length - 1, Math.floor(((dy + r) / (2 * r)) * colors.length));
      rect(c, cx - hw, y, hw * 2 + 1, 1, colors[idx]);
    }
  }

  // Retro "scan sun": the disc sliced by horizontal scan gaps in its lower half.
  function sunCut(c, cx, cy, r, colors, horizon) {
    const n = colors.length;
    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy; if (y < 0 || y >= horizon) continue;
      if (dy > 2 && (dy % 5) >= 3) continue;
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      const idx = Math.min(n - 1, Math.floor(((dy + r) / (2 * r)) * n));
      rect(c, cx - hw, y, hw * 2 + 1, 1, colors[idx]);
    }
  }

  // Soft dithered rays fanning up from the sun across the sky (scan-ray look).
  function sunRays(c, cx, cy, r0, r1, horizon, col, count) {
    const n = count || 7;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI + (k + 0.5) * Math.PI / n + (k % 2 ? 0.06 : -0.04);
      const len = r1 * (k % 2 ? 0.74 : 1);
      for (let d = r0; d <= len; d++) {
        const x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
        if (y < 0 || y >= horizon || x < -6 || x > W + 6) continue;
        const hw = 0.5 + (d - r0) * 0.05;
        for (let w = -Math.floor(hw); w <= Math.floor(hw); w++) {
          if (((x + w + y) & 1) === 0) rect(c, x + w, y, 1, 1, col);
        }
      }
    }
  }

  // Tiled block skyline with dense 16-bit window grids.
  function slabPano(w, horizon, seed, o) {
    const [cv, c] = mk(w, 180);
    const r = rng(seed);
    const list = [];
    const step = w / o.count;
    for (let i = 0; i < o.count; i++) {
      const bw = o.minW + Math.floor(r() * (o.maxW - o.minW + 1));
      let bh = o.minH + Math.round(r() * r() * (o.maxH - o.minH));
      if (r() > 0.8) bh = Math.round(o.maxH * (0.86 + r() * 0.22));
      const x = Math.round(i * step + r() * step * 0.25);
      list.push({
        x: x, bw: bw, bh: bh, seed: Math.floor(r() * 1e9),
        col: Math.floor(r() * o.baseCols.length), tier: r() < (o.tierChance == null ? 0.5 : o.tierChance),
        spire: r() < (o.spireChance == null ? 0.3 : o.spireChance), style: Math.floor(r() * 3)
      });
    }
    function one(b, ox) {
      const x = b.x + ox, top = horizon - b.bh, wd = b.bw;
      if (x > w + 8 || x + wd < -8) return;
      const rr = rng(b.seed);
      const base = o.baseCols[b.col], edge = o.edgeCols[b.col % o.edgeCols.length];
      let dropMax = 0;
      if (o.ruin) {
        // Bad future: a broken crown of stumps and slabs, with gaps and an
        // exposed floor line in the wound.
        const nC = 3 + Math.floor(rr() * 3), cw = Math.max(3, Math.ceil(wd / nC));
        for (let k = 0; k < nC; k++) {
          const drop = Math.floor(rr() * rr() * Math.min(30, 6 + b.bh * 0.5) / 4) * 4;
          const cx0 = x + k * cw, cwid = Math.min(cw - (rr() > 0.6 ? 2 : 0), wd - k * cw);
          if (cwid < 2) continue;
          if (drop > dropMax) dropMax = drop;
          rect(c, cx0, top + drop, cwid, b.bh + 12 - drop, base);
          rect(c, cx0, top + drop, cwid, 1, edge); rect(c, cx0, top + drop, 1, b.bh + 12 - drop, edge);
          if (cwid > 8) rect(c, cx0 + cwid - 3, top + drop + 3, 3, b.bh + 9 - drop, 'rgba(4,8,14,0.28)');
          if (rr() > 0.55) rect(c, cx0 + 1, top + drop, 3, 2, edge);
        }
        rect(c, x + 2, top + dropMax + 1, wd - 4, 1, '#120e16');
        rect(c, x + 3, top + dropMax + 4, Math.max(2, wd - 8), 1, 'rgba(0,0,0,0.35)');
      } else {
        rect(c, x, top, wd, b.bh + 12, base);
        rect(c, x, top, wd, 1, edge); rect(c, x, top, 1, b.bh + 12, edge);
        if (b.bh > 20 && wd > 12) rect(c, x + wd - 3, top + 2, 3, b.bh + 10, 'rgba(4,10,18,0.24)');
        let tw = 0;
        if (b.tier) {
          tw = Math.max(5, Math.floor(wd * 0.56)); const th = 3 + Math.floor(rr() * 9), tx = x + Math.floor((wd - tw) / 2);
          rect(c, tx, top - th, tw, th, base); rect(c, tx, top - th, tw, 1, edge); rect(c, tx, top - th, 1, th, edge);
        }
        if (b.spire) {
          const sx = x + Math.floor(wd / 2), sh = 8 + Math.floor(rr() * 12), sy = top - (b.tier ? 6 : 0) - sh;
          rect(c, sx, sy, 1, sh + (b.tier ? 6 : 0), base);
          if (o.beacon) { rect(c, sx, sy - 1, 1, 1, o.beacon); if (rr() > 0.5) rect(c, sx - 1, sy - 2, 3, 1, o.beacon); }
        }
        // rooftop clutter
        if (wd > 14 && rr() > 0.35) { rect(c, x + 3, top - 2, 4, 2, base); rect(c, x + 3, top - 2, 4, 1, edge); }
        if (o.roofLights && wd > 12 && rr() > 0.5) { rect(c, x + 2, top + 2, 1, 1, o.roofLights); rect(c, x + wd - 5, top + 2, 1, 1, o.roofLights); }
      }
      // windows
      if (o.windows === false) return;
      const ww = o.winW || 2, wh = o.winH || 2, gx = ww + (o.gapX == null ? 2 : o.gapX), gy = wh + (o.gapY == null ? 2 : o.gapY);
      const startX = x + 3, endX = x + wd - 3, startY = top + (o.ruin ? dropMax + 8 : 5), endY = horizon - 2;
      if (endX - startX < 2) return;
      if (b.style === 1) {
        // horizontal ribbons
        for (let yy = startY; yy < endY; yy += gy + 1) {
          for (let xx = startX; xx < endX; xx += gx) {
            const lit = rr() < (o.winChance || 0.3);
            rect(c, xx, yy, Math.min(gx - 1, endX - xx), wh, lit ? o.winCols[Math.floor(rr() * o.winCols.length)] : o.darkWinCols[Math.floor(rr() * o.darkWinCols.length)]);
          }
        }
      } else {
        for (let yy = startY; yy < endY; yy += gy) {
          for (let xx = startX; xx < endX; xx += gx) {
            const lit = rr() < (o.winChance || 0.3);
            const col = lit ? o.winCols[Math.floor(rr() * o.winCols.length)] : o.darkWinCols[Math.floor(rr() * o.darkWinCols.length)];
            rect(c, xx, yy, Math.min(ww, endX - xx), wh, col);
            if (b.style === 2 && lit && rr() > 0.7) rect(c, xx, yy, 1, 1, o.winCols[0]);
          }
        }
      }
    }
    for (const b of list) { one(b, -w); one(b, 0); one(b, w); }
    return cv;
  }

  function treeLine(c, w, y, seed, cols) {
    const r = rng(seed);
    for (let x = -6; x < w + 6; x += 7 + Math.floor(r() * 5)) {
      const rad = 4 + Math.floor(r() * 4), cx = x, col = cols[Math.floor(r() * cols.length)];
      for (const ox of [-w, 0, w]) { disc(c, cx + ox, y, rad, col); rect(c, cx + ox - 2, y - rad - 1, 4, 2, cols[cols.length - 1]); }
    }
  }

  function ridge(c, yBase, seed, amp, col, hi) {
    const r = rng(seed); const ph = r() * 6;
    for (let x = 0; x < W; x++) {
      const u = (x / W) * Math.PI * 2;
      const h = amp * (0.55 + 0.3 * Math.sin(u * 2 + ph) + 0.12 * Math.sin(u * 5 + ph * 2) + 0.06 * Math.sin(u * 11 + 1.3));
      rect(c, x, yBase - h, 1, h + 6, col);
      rect(c, x, yBase - h, 1, 1, hi);
    }
  }

  function buildTokyo(noSun) {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#3f7fae', 12], ['#5290bb', 26], ['#6da6c8', 42], ['#8bbbd2', 56], ['#b0d2da', 69], ['#d4dfd2', 81], ['#ecdfc0', 92]], 97);
    c.fillStyle = '#6f9a58'; c.fillRect(0, 94, W, 86);
    if (!noSun) {
      sunRays(c, 48, 33, 15, 72, 94, '#dff0f0', 7);
      sunCut(c, 48, 33, 14, ['#fffbe6', '#fff3c4', '#ffe7a6', '#ffd98c'], 92);
    }
    cloud(c, 92, 30, 74, '#ffffff', '#ecf2ee', '#b8ccd2');
    cloud(c, 188, 16, 62, '#fffdf2', '#e4eeec', '#adc4ce');
    cloud(c, 258, 40, 54, '#fffdf2', '#e6efec', '#b2c8d0');
    cloud(c, 12, 58, 46, '#fffdf2', '#dbe8e8', '#a8c0cc');
    cloud(c, 154, 62, 42, '#fffdf2', '#dbe8e8', '#a8c0cc');
    ridge(c, 96, 4242, 13, '#86a8ae', '#a8c4be');
    for (let i = 0; i < 18; i++) { const x = (i * 53 + 17) % W; rect(c, x, 88 + (i % 3), 12 + (i % 5) * 4, 1, '#b4ccc8'); }

    const far = slabPano(640, 97, 4242, {
      count: 24, minW: 13, maxW: 32, minH: 24, maxH: 84, gapChance: 0.1,
      baseCols: ['#b8a884', '#a59272', '#c7b58d', '#8f9a9c', '#7d8c94', '#b0a07c', '#95836a', '#cbb994'],
      edgeCols: ['#dccda8', '#c8b791', '#b4c0c0', '#a4b0b0', '#e2d4b2'],
      winCols: ['#f2e2b0', '#f6edcf', '#e6c87a', '#8ca8b2'], darkWinCols: ['#5a6f7c', '#4b5f6e', '#40525f', '#657884'],
      winChance: 0.18, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.3, tierChance: 0.6, beacon: '#d84a3a'
    });
    const near = slabPano(640, 100, 7788, {
      count: 19, minW: 18, maxW: 40, minH: 12, maxH: 38,
      baseCols: ['#5d6f78', '#6f7f84', '#847f70', '#51626d', '#7d8c8a'],
      edgeCols: ['#92a0a0', '#a8ae9f', '#73868c', '#b4b6a4'],
      winCols: ['#f0d890', '#e8c070', '#9ab8bc', '#f4e8bc'], darkWinCols: ['#3a4c58', '#33454f', '#445660'],
      winChance: 0.28, winW: 4, winH: 2, gapX: 2, gapY: 2, spireChance: 0.35, tierChance: 0.4, beacon: '#d84a3a'
    });
    const nc = near.getContext('2d');
    treeLine(nc, 640, 95, 5511, ['#1f5238', '#2c6a44', '#3c7f4a']);
    const fc = far.getContext('2d');
    // tree-like megastructure, a nod to 1990s future-city art
    for (const ox of [-640, 0, 640]) {
      const tx = 118 + ox, base = 97;
      rect(fc, tx - 1, 34, 3, base - 34, '#6d7f88'); rect(fc, tx - 1, 34, 1, base - 34, '#9fadaf');
      for (let k = 0; k < 4; k++) { const yy = 42 + k * 11, ww = 9 + k * 5; rect(fc, tx - ww, yy, ww * 2 + 1, 2, '#788a92'); rect(fc, tx - ww, yy, ww * 2 + 1, 1, '#a6b4b2'); rect(fc, tx - ww + 2, yy + 2, 2, 2, '#f0d890'); rect(fc, tx + ww - 3, yy + 2, 2, 2, '#f0d890'); }
      rect(fc, tx - 2, 30, 5, 5, '#566b78'); rect(fc, tx, 27, 1, 3, '#d84a3a');
    }
    return { sky: sky, far: far, near: near };
  }

  function buildCoast() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#3c6e98', 12], ['#5a8eb2', 24], ['#8bb4c4', 36], ['#c4ccc0', 47], ['#ecd09a', 58], ['#f3ae6c', 70], ['#ea8250', 82]], 85);
    // sea
    c.fillStyle = '#2a7a92'; c.fillRect(0, 84, W, 96);
    for (let y = 88; y < 180; y += 4) { rect(c, 0, y, W, 1, y % 8 === 0 ? '#237088' : '#318ea0'); }
    sunRays(c, 228, 55, 24, 124, 84, '#ffe2b0', 9);
    sunCut(c, 228, 55, 23, ['#fff8dc', '#ffe9ae', '#ffd07e', '#f5a660'], 85);
    // horizon glare and reflection
    rect(c, 0, 83, W, 1, '#ffd898'); rect(c, 0, 84, W, 1, '#f3b678');
    const rr = rng(877);
    for (let y = 86; y < 156; y += 3) {
      const t = (y - 86) / 70, wd = 6 + Math.floor(t * 30), off = Math.floor((rr() - 0.5) * 12 * (0.3 + t));
      rect(c, 228 - wd / 2 + off, y, wd, 1, t < 0.5 ? '#f8d88e' : '#f0b070');
      rect(c, 228 - wd / 4 + off, y, Math.max(2, wd / 2), 1, '#fff0c2');
    }
    for (let i = 0; i < 70; i++) { const x = Math.floor(rr() * W), y = 88 + Math.floor(rr() * 80); rect(c, x, y, 2 + Math.floor(rr() * 5), 1, rr() > 0.5 ? '#9cd0cc' : '#3c98a8'); }
    cloud(c, 8, 14, 80, '#f8e6c4', '#e6c09a', '#a98694');
    cloud(c, 104, 27, 54, '#fae8c8', '#eab890', '#a98694');
    cloud(c, 270, 22, 50, '#f6dcb4', '#e0ac8a', '#9c7e92');
    cloud(c, 170, 46, 46, '#f8d8ac', '#e8ac86', '#9f7c8a');
    cloud(c, 44, 62, 36, '#f8d4a4', '#e6a47e', '#9a7684');
    // birds
    for (const b of [[130, 22], [140, 17], [252, 38], [264, 33], [86, 34]]) { rect(c, b[0] - 2, b[1], 2, 1, '#314650'); rect(c, b[0], b[1] - 1, 1, 1, '#314650'); rect(c, b[0] + 1, b[1], 2, 1, '#314650'); }

    const far = mk(640, 180), fc = far[1];
    // distant headlands and a cable-stayed bridge
    for (let x = 0; x < 640; x++) {
      const u = (x / 640) * Math.PI * 2;
      const h1 = 6 + 6 * Math.sin(u * 2 + 0.7) + 4 * Math.sin(u * 5 + 1.1) + 2 * Math.sin(u * 11);
      if (h1 > 0) {
        for (const ox of [-640, 0, 640]) {
          rect(fc, x + ox, 88 - h1, 1, h1 + 10, '#5c7e8a'); rect(fc, x + ox, 88 - h1, 1, 1, '#86a4a6');
          if (h1 > 9) rect(fc, x + ox, 88 - h1 + 2, 1, 2, '#7d988e');
        }
      }
    }
    // bridge silhouette in far pano
    for (const ox of [-640, 0, 640]) {
      const bx = 286 + ox;
      rect(fc, bx - 40, 80, 92, 1, '#425c68'); rect(fc, bx - 40, 81, 92, 1, '#557480');
      for (const px of [bx - 18, bx + 14]) {
        rect(fc, px - 1, 68, 3, 14, '#405864'); rect(fc, px + 1, 68, 1, 14, '#5f7c86'); rect(fc, px - 1, 66, 3, 2, '#405864');
        for (let i = 0; i < 4; i++) { lineRects(fc, px + 1, 70, px + 1 - 16 + i * 4, 80, 8, '#54707c', 1); lineRects(fc, px + 1, 70, px + 18 - i * 4, 80, 8, '#54707c', 1); }
      }
      for (let lx = bx - 36; lx < bx + 50; lx += 9) rect(fc, lx, 79, 1, 1, '#ffe0a0');
    }

    const near = mk(640, 180), nc = near[1];
    const rn = rng(9917);
    // coast bluffs and low buildings
    for (let x = 0; x < 640; x++) {
      const u = (x / 640) * Math.PI * 2;
      const h = 5 + 3 * Math.sin(u * 3 + 0.4) + 2 * Math.sin(u * 7 + 1.9) + 1.5 * Math.sin(u * 17);
      const top = Math.round(95 - h);
      for (const ox of [-640, 0, 640]) {
        rect(nc, x + ox, top, 1, 14, '#34564e'); rect(nc, x + ox, top, 1, 2, '#557a5a'); rect(nc, x + ox, 101, 1, 5, '#c2a068');
      }
    }
    // small coastal town and palms on the bluffs
    const houses = [[30, 14, 22, 10, '#e6dcc0', '#b34a32'], [78, 12, 16, 12, '#d4d2c0', '#2f6a70'], [148, 16, 28, 11, '#ead8b4', '#b3552f'], [226, 10, 18, 12, '#d8d4c2', '#3f7f86'], [318, 15, 24, 10, '#e6dcc0', '#b34a32'], [386, 12, 18, 13, '#dcd0b2', '#2f6a70'], [462, 14, 26, 10, '#ead8b4', '#b3552f'], [548, 11, 20, 12, '#d8d4c2', '#3f7f86']];
    for (const h of houses) {
      for (const ox of [-640, 0, 640]) {
        const [hx, top, hw, hh, col, roof] = h; const x = hx + ox, y = top + 44;
        rect(nc, x, y, hw, hh, col); rect(nc, x + 1, y - 2, hw - 2, 2, roof); rect(nc, x + 3, y - 3, hw - 10, 1, roof);
        for (let wy = y + 2; wy < y + hh - 1; wy += 4) for (let wx = x + 3; wx < x + hw - 3; wx += 5) rect(nc, wx, wy, 2, 2, (wx + wy) % 3 === 0 ? '#f0d080' : '#34505c');
      }
    }
    for (let i = 0; i < 16; i++) {
      const x = Math.floor(rn() * 640), base = 92 - Math.floor(rn() * 4);
      for (const ox of [-640, 0, 640]) {
        rect(nc, x + ox, base - 12, 1, 12, '#4a3c2a'); rect(nc, x + ox - 3, base - 13, 7, 2, '#2c6444'); rect(nc, x + ox - 5, base - 11, 3, 1, '#3f7a4e'); rect(nc, x + ox + 3, base - 11, 3, 1, '#3f7a4e'); rect(nc, x + ox - 1, base - 15, 3, 2, '#3f7a4e');
      }
    }
    return { sky: sky, far: far[0], near: near[0] };
  }

  function buildSkyway() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#07101f', 12], ['#0b192e', 25], ['#11253e', 38], ['#183350', 51], ['#22445e', 64], ['#2f5668', 76], ['#3e6472', 87], ['#52727a', 99]], 102);
    stars(c, 2019, 100, 72, ['#f4ecd4', '#e8dcc0', '#cfd9df', '#f6e8b0']);
    // two faint searchlight beams sweeping up from the city
    for (const b of [[124, -1], [198, 1]]) {
      for (let d = 8; d < 80; d++) {
        const x = Math.round(b[0] + b[1] * d * 0.52), y = 99 - d, hw = 0.6 + d * 0.06;
        for (let w = -Math.floor(hw); w <= Math.floor(hw); w++) if (((x + w + y) & 1) === 0) rect(c, x + w, y, 1, 1, '#35596e');
      }
    }
    for (const s of [[38, 14], [156, 10], [292, 20], [112, 44], [206, 56], [20, 62]]) { rect(c, s[0] - 2, s[1], 5, 1, '#f8f0d8'); rect(c, s[0], s[1] - 2, 1, 5, '#f8f0d8'); rect(c, s[0] - 1, s[1] - 1, 3, 3, '#fffbe8'); }
    // pale planet with a thin ring
    const px = 252, py = 37, pr = 19;
    for (let k = 0; k <= 36; k++) { const t = k / 36, a = t * Math.PI * 2; const rx = Math.cos(a) * 36, ry = Math.sin(a) * 8; if (Math.sin(a) > -0.15) { rect(c, px + rx, py + 5 + ry, 1, 1, '#c8c2a4'); rect(c, px + rx, py + 6 + ry, 1, 1, '#8e9698'); } }
    const pcols = ['#f2ead0', '#e2dcc6', '#cbd0c8', '#aebcc2', '#8ea6b6', '#708c9e', '#557188'];
    for (let dy = -pr; dy <= pr; dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, pr * pr - dy * dy))), col = pcols[Math.min(pcols.length - 1, Math.floor(((dy + pr) / (2 * pr)) * pcols.length))];
      rect(c, px - hw, py + dy, hw * 2 + 1, 1, col);
      if (dy > 1) rect(c, px + Math.floor(hw * 0.25), py + dy, Math.ceil(hw * 0.75), 1, 'rgba(8,20,36,0.42)');
      if (dy % 4 === 0 && dy > -10 && dy < 8) rect(c, px - hw + 4, py + dy, Math.max(2, hw), 1, 'rgba(255,246,216,0.25)');
    }
    for (let k = 0; k <= 30; k++) { const t = k / 30, a = t * Math.PI; const rx = Math.cos(a) * 36, ry = Math.sin(a) * 8; rect(c, px + rx, py + 5 + ry, 2, 1, '#e6dcb8'); rect(c, px + rx, py + 6 + ry, 1, 1, '#8e9698'); }
    disc(c, 52, 28, 6, '#d8d4bc'); disc(c, 54, 29, 5, '#9aa6ac'); rect(c, 48, 25, 3, 1, '#f4f0dc');
    cloud(c, 16, 72, 70, '#426378', '#304e64', '#203b50');
    cloud(c, 126, 78, 58, '#3e5e72', '#2c4a60', '#1c354a');
    cloud(c, 234, 70, 72, '#426378', '#2e4c62', '#1c354a');

    const far = slabPano(640, 99, 2019, {
      count: 30, minW: 12, maxW: 28, minH: 22, maxH: 86,
      baseCols: ['#0d1a2e', '#122238', '#172a40', '#1a2c3c', '#0f2136', '#14283c'],
      edgeCols: ['#2a4660', '#36566e', '#233e56', '#3a5a6a', '#2e5064'],
      winCols: ['#f2d88a', '#e8c268', '#f6e8b8', '#f0d070', '#8fd0b0', '#5ca4ac', '#f0a85a'],
      darkWinCols: ['#0a1524', '#0e1e30', '#132638'],
      winChance: 0.62, winW: 2, winH: 1, gapX: 1, gapY: 2, spireChance: 0.55, tierChance: 0.5, beacon: '#e85840', roofLights: '#ffd27a'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // dome hall
      const dx = 76 + ox, dy = 99;
      disc(fc, dx, dy, 24, '#1b3148'); rect(fc, dx - 25, dy, 51, 12, '#1b3148'); rect(fc, dx - 25, dy, 51, 1, '#3c5e72');
      for (let a = -3; a <= 3; a++) { rect(fc, dx + a * 6 - 1, dy - 1, 3, 10, '#12263a'); for (let yy = dy - 18 + Math.abs(a) * 4; yy < dy + 8; yy += 4) rect(fc, dx + a * 6, yy, 2, 1, (yy + a) % 3 === 0 ? '#f4e6b8' : '#e8c268'); }
      rect(fc, dx, dy - 26, 2, 4, '#36566e'); rect(fc, dx, dy - 28, 2, 2, '#e85840');
      // tree-like megastructure
      const tx = 414 + ox, base = 99;
      rect(fc, tx - 2, 26, 5, base - 26, '#213a52'); rect(fc, tx - 2, 26, 1, base - 26, '#3c5e72');
      for (let k = 0; k < 5; k++) { const yy = 34 + k * 12, ww = 10 + k * 6; rect(fc, tx - ww, yy, ww * 2 + 1, 3, '#27445e'); rect(fc, tx - ww, yy, ww * 2 + 1, 1, '#5a7e92'); for (let lx = tx - ww + 2; lx < tx + ww; lx += 4) rect(fc, lx, yy + 3, 2, 2, (lx % 5 === 0) ? '#f4e6b8' : '#e8c268'); }
      rect(fc, tx - 3, 22, 7, 5, '#3c5e72'); rect(fc, tx, 18, 1, 4, '#e85840');
    }

    const near = slabPano(640, 104, 9001, {
      count: 18, minW: 18, maxW: 42, minH: 10, maxH: 32,
      baseCols: ['#0a1626', '#0f1f32', '#13263a', '#0c1c2e'],
      edgeCols: ['#203a52', '#2c4a62', '#1b3448'],
      winCols: ['#f0d27a', '#e2b85c', '#f4e8bc', '#7fc0b0', '#4f98a4'],
      darkWinCols: ['#081220', '#0c1c2c'],
      winChance: 0.5, winW: 3, winH: 2, gapX: 2, gapY: 3, spireChance: 0.3, tierChance: 0.3, beacon: '#e85840', roofLights: '#ffd27a'
    });
    const nc = near.getContext('2d');
    // harbor water and a lit suspension bridge on the near layer
    rect(nc, 0, 100, 640, 14, '#123048');
    for (const ox of [-640, 0, 640]) {
      const bx = 30 + ox;
      rect(nc, 0 + ox, 92, 640, 2, '#152a3e'); rect(nc, 0 + ox, 92, 640, 1, '#33546a');
      for (const px of [bx + 28, bx + 238, bx + 448]) {
        rect(nc, px - 2, 78, 5, 22, '#152a3e'); rect(nc, px - 2, 78, 1, 22, '#3e6078'); rect(nc, px - 3, 76, 7, 3, '#152a3e'); rect(nc, px - 1, 79, 2, 2, '#f4e8bc');
        for (let i = 0; i < 7; i++) { const t = (i + 1) / 8; const tx = px - 2 - Math.round(t * 96), ty = 92 - Math.round(Math.sin(Math.PI * (1 - t)) * 12 + (1 - t) * 2); if (tx > px - 100) rect(nc, tx, ty, 1, 1, '#496c80'); }
        for (let i = 0; i < 7; i++) { const t = (i + 1) / 8; const tx = px + 3 + Math.round(t * 104), ty = 92 - Math.round(Math.sin(Math.PI * (1 - t)) * 12 + (1 - t) * 2); if (tx < px + 110) rect(nc, tx, ty, 1, 1, '#496c80'); }
      }
      for (let lx = 6 + ox; lx < 640 + ox; lx += 14) { rect(nc, lx, 91, 2, 1, '#ffd27a'); rect(nc, lx, 94, 5 + (lx % 7), 1, '#1c4662'); }
    }
    return { sky: sky, far: far, near: near };
  }

  // NEON DISTRICT: rainy night downtown — deep indigo sky under low violet rain
  // clouds, a dense skyline hung with magenta, cyan and amber neon signs, an
  // elevated rail line, and wet fronts / shop glow along the street.
  function buildNeon() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#060818', 10], ['#0c0e28', 22], ['#151238', 34], ['#211848', 46], ['#321e54', 58], ['#44245c', 70], ['#5a2c60', 82], ['#6e3a64', 94]], 100);
    stars(c, 606, 24, 40, ['#c8b8e0', '#9a8cc8']);
    rect(c, 0, 0, W, 1, '#060818');   // row 0 is stretched down the top 18 rows, so keep it plain
    cloud(c, 10, 26, 86, '#4a2a5e', '#33204e', '#1c1438');
    cloud(c, 118, 14, 74, '#54305e', '#38224e', '#1e163a');
    cloud(c, 220, 30, 82, '#4a2a5e', '#301e4c', '#1a1236');
    cloud(c, 60, 58, 60, '#6a3464', '#44265a', '#241842');
    cloud(c, 180, 62, 64, '#683262', '#42245a', '#221640');
    cloud(c, 268, 54, 50, '#5e2e5e', '#3c2256', '#20143e');
    for (let i = 0; i < 6; i++) rect(c, 0, 88 + i, W, 1, i % 2 ? '#7a3a66' : '#5e2f60');   // city glow haze

    const far = slabPano(640, 99, 6601, {
      count: 28, minW: 12, maxW: 30, minH: 26, maxH: 84,
      baseCols: ['#121234', '#17163c', '#1c1a44', '#141438', '#201c4a'],
      edgeCols: ['#3c3270', '#4a3a80', '#6a3a84', '#8a3a88', '#3a5a84'],
      winCols: ['#ff6aa8', '#ff8ac0', '#5fe4f0', '#7ab8ff', '#ffe07a', '#ffa85c', '#c88cff'],
      darkWinCols: ['#0c0e2a', '#111236', '#15163e'],
      winChance: 0.55, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.45, tierChance: 0.5, beacon: '#ff5a8a', roofLights: '#5fe4f0'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // vertical neon signs stacked down the tower faces, each with a glow halo
      for (const [sx, sy, sh, col, hi] of [[132, 30, 34, '#ff5fa8', '#ffc0dc'], [170, 44, 22, '#5fe4f0', '#d0fbff'], [252, 24, 40, '#ffd86a', '#fff4c0'], [336, 38, 26, '#ff5fa8', '#ffc0dc'], [392, 30, 30, '#c88cff', '#efe0ff'], [478, 46, 24, '#5fe4f0', '#d0fbff'], [556, 28, 36, '#ff8a5c', '#ffe0c8'], [604, 50, 20, '#ff5fa8', '#ffc0dc']]) {
        const x = sx + ox, y = sy;
        rect(fc, x - 2, y - 2, 8, sh + 4, '#241a4a'); rect(fc, x - 2, y - 2, 8, 1, '#5a3a7a'); rect(fc, x - 2, y - 2, 1, sh + 4, '#4a3070');
        rect(fc, x, y, 4, sh, col); rect(fc, x + 3, y, 1, sh, hi); rect(fc, x, y, 4, 1, hi);
        for (let yy = y + 4; yy < y + sh - 2; yy += 6) rect(fc, x + 1, yy, 2, 2, '#1a1238');
        for (let k = 1; k <= 3; k++) rect(fc, x - 2 - k, y + k, 8 + k * 2, 1, col);
      }
      // broadcast tower with pink warning lights
      const tx = 300 + ox;
      rect(fc, tx, 16, 2, 83, '#18163a'); rect(fc, tx, 16, 1, 83, '#3a3268');
      for (const [yy, ww] of [[24, 9], [38, 12], [54, 8]]) { rect(fc, tx - ww, yy, ww * 2 + 3, 2, '#201c48'); rect(fc, tx - ww, yy, ww * 2 + 3, 1, '#52448c'); rect(fc, tx - 1, yy - 2, 3, 2, '#ff5fa8'); }
      rect(fc, tx, 12, 2, 4, '#3a3268'); rect(fc, tx, 10, 2, 2, '#5fe4f0');
      // elevated rail line running across the skyline
      rect(fc, 0 + ox, 74, 640, 2, '#2a2254'); rect(fc, 0 + ox, 74, 640, 1, '#5a4a94');
      for (let px = 14 + ox; px < 640 + ox; px += 46) rect(fc, px, 76, 3, 23, '#221c4a');
      for (let lx = 6 + ox; lx < 640 + ox; lx += 22) rect(fc, lx, 72, 4, 2, '#ffe6a8');
    }

    const near = slabPano(640, 104, 7711, {
      count: 18, minW: 18, maxW: 44, minH: 10, maxH: 34,
      baseCols: ['#0d0e2a', '#111232', '#15163c', '#0b0c26'],
      edgeCols: ['#2c2660', '#3a2e70', '#ff5fa8', '#5fe4f0'],
      winCols: ['#ff6aa8', '#ffd86a', '#5fe4f0', '#ffe6b0', '#ff8a5c'],
      darkWinCols: ['#080a1e', '#0c0e28'],
      winChance: 0.48, winW: 3, winH: 2, gapX: 2, gapY: 3, spireChance: 0.25, tierChance: 0.3, beacon: '#ff5fa8', roofLights: '#5fe4f0'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // glowing shop fronts at street level
      for (let sx = 12 + ox; sx < 640 + ox; sx += 64) {
        rect(nc, sx, 92, 30, 12, '#181a40'); rect(nc, sx, 92, 30, 1, '#4a3a88');
        rect(nc, sx + 3, 96, 24, 7, ((sx / 64) | 0) % 2 ? '#ff5fa8' : '#5fe4f0');
        rect(nc, sx + 3, 96, 24, 1, '#ffffff'); rect(nc, sx + 3, 102, 24, 1, '#1a1238');
        for (let k = 0; k < 3; k++) rect(nc, sx + 7 + k * 8, 98, 4, 3, '#1a1238');
      }
      // street lamps with warm heads
      for (let lx = 20 + ox; lx < 640 + ox; lx += 52) {
        rect(nc, lx, 88, 2, 16, '#221e4c'); rect(nc, lx - 3, 86, 8, 2, '#302a62'); rect(nc, lx - 1, 87, 4, 1, '#ffe6b0');
      }
      // wet pavement reflecting the sign colours back up
      for (let rx = 0 + ox; rx < 640 + ox; rx += 9) {
        const cols = ['#ff5fa8', '#5fe4f0', '#ffd86a', '#c88cff'];
        rect(nc, rx, 104, 3, 10, cols[((rx - ox) / 9 | 0) % 4]);
      }
    }
    for (let y = 100; y < 112; y += 2) rect(c, 0, y, W, 1, y % 4 === 0 ? '#4a2858' : '#2e1c4a');
    return { sky: sky, far: far, near: near };
  }

  // ---------------- skyline views ----------------
  // Every stage has three skyline sets (views 0, 1, 2). The stage moves through
  // them section by section: the start, each fork branch and the finish road
  // each hold one skyline. See planRoute in game.js and Art.drawBackdrop.
  // A time-travel era can add its own stage set here without touching the game.
  function hills(c, baseY, seed, amp, col, hi) {
    const r = rng(seed), p1 = r() * 6, p2 = r() * 6, p3 = r() * 6;
    for (let x = 0; x < 640; x++) {
      const u = (x / 640) * Math.PI * 2;
      const h = Math.max(1, Math.round(amp * (0.55 + 0.28 * Math.sin(u * 2 + p1) + 0.12 * Math.sin(u * 5 + p2) + 0.05 * Math.sin(u * 11 + p3))));
      rect(c, x, baseY - h, 1, h + 10, col);
      rect(c, x, baseY - h, 1, 1, hi);
    }
  }

  // CORAL BAY 19 left: the bay docks. Fuel tanks, quay cranes, wharf sheds, and
  // stacked containers and lamp posts on the near wharf.
  function tokyoBay() {
    const far = slabPano(640, 98, 3101, {
      count: 20, minW: 16, maxW: 46, minH: 8, maxH: 30,
      baseCols: ['#7f96a4', '#8ea3ad', '#6e8898', '#9aa9ae', '#778d9c'],
      edgeCols: ['#b8c8cc', '#c8d4d4', '#a2b8c0'],
      winCols: ['#e8eef0', '#c8d8e0', '#f0e4b8'], darkWinCols: ['#55697a', '#465868', '#5e7280'],
      winChance: 0.2, winW: 3, winH: 2, gapX: 2, gapY: 2, spireChance: 0.1, tierChance: 0.25
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const [tx, tr, th] of [[70, 11, 14], [96, 11, 12], [420, 13, 16], [450, 9, 11]]) {
        rect(fc, tx + ox - tr, 98 - th, tr * 2, th + 6, '#c8d2d4'); rect(fc, tx + ox - tr, 98 - th, tr * 2, 2, '#eef2f2'); rect(fc, tx + ox + 4, 98 - th + 2, tr - 4, th - 2, '#8ea2ac');
        rect(fc, tx + ox - tr + 3, 98 - th + 3, 2, th - 5, '#e8eef0');
      }
      for (const [cx, ch] of [[150, 44], [286, 52], [540, 46]]) {
        const top = 98 - ch;
        rect(fc, cx + ox - 12, 76, 3, 22, '#48627a'); rect(fc, cx + ox + 10, 76, 3, 22, '#48627a');
        rect(fc, cx + ox - 13, 74, 27, 3, '#5a7890'); rect(fc, cx + ox - 13, 74, 27, 1, '#a8c0d0');
        rect(fc, cx + ox - 2, top, 4, ch - 24, '#5a7890'); rect(fc, cx + ox - 2, top, 1, ch - 24, '#b0c8d4');
        lineRects(fc, cx + ox + 2, top + 2, cx + ox + 62, top - 8, 30, '#5a7890', 2);
        lineRects(fc, cx + ox + 2, top + 1, cx + ox + 62, top - 9, 30, '#a8c0d0', 1);
        rect(fc, cx + ox + 40, top + 4, 10, 2, '#48627a'); rect(fc, cx + ox + 52, top + 2, 2, 2, '#e85840');
        rect(fc, cx + ox - 6, top + 2, 3, 3, '#e8c060');
      }
      for (const [sx, sw, sc] of [[196, 52, '#6e8494'], [332, 44, '#7a8e9c'], [566, 50, '#647c8e']]) {
        const x = sx + ox; rect(fc, x, 90, sw, 9, sc); rect(fc, x, 90, sw, 1, '#c2d2d8'); rect(fc, x + 4, 92, sw - 8, 1, '#90a6b2');
        for (let wx = x + 5; wx < x + sw - 4; wx += 9) rect(fc, wx, 94, 4, 3, '#d8e2e6');
      }
    }
    const near = slabPano(640, 103, 3202, {
      count: 15, minW: 20, maxW: 50, minH: 6, maxH: 18,
      baseCols: ['#4e6878', '#5a7484', '#44606f', '#62798a'],
      edgeCols: ['#8ea6b2', '#a2b6bc', '#7a94a2'],
      winCols: ['#f0e0a8', '#d8e4e6', '#8fb8c0'], darkWinCols: ['#2f4756', '#283e4c', '#36505e'],
      winChance: 0.3, winW: 3, winH: 2, gapX: 2, gapY: 2, spireChance: 0.1, tierChance: 0.2
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      const cols = ['#c9583c', '#3f7f96', '#d8a23c', '#4f8a6a', '#c8ccd0'];
      for (let i = 0; i < 14; i++) {
        const bx = 24 + i * 44 + ((i * 7) % 13) + ox, top = i % 3;
        for (let k = 0; k <= top; k++) { rect(nc, bx, 98 - k * 5, 22, 6, cols[(i + k) % cols.length]); rect(nc, bx, 98 - k * 5, 22, 1, 'rgba(255,255,255,0.3)'); for (let q = 3; q < 20; q += 4) rect(nc, bx + q, 99 - k * 5, 1, 4, 'rgba(0,0,0,0.22)'); }
      }
      for (let lx = 16 + ox; lx < 640 + ox; lx += 64) { rect(nc, lx, 88, 2, 16, '#2f4756'); rect(nc, lx - 2, 86, 6, 2, '#3e5a6a'); rect(nc, lx - 1, 87, 4, 1, '#ffe9a8'); }
    }
    return { far: far, near: near };
  }

  // CORAL BAY 19 right: green hills with a hillside town, a cable line and a red-
  // and-white tower on the tall hill.
  function tokyoHills() {
    const [far, fc] = mk(640, 180);
    hills(fc, 98, 7101, 34, '#6d9a86', '#a2c4a8');
    hills(fc, 99, 7202, 22, '#588a74', '#8cb89a');
    const r = rng(7313);
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(r() * 640), y = 74 + Math.floor(r() * 20);
      rect(fc, x, y, 7, 4, '#d8c8a8'); rect(fc, x - 1, y - 2, 9, 2, r() > 0.5 ? '#b3543a' : '#3e6e78'); rect(fc, x + 2, y + 1, 2, 2, '#f0e0a0');
    }
    for (const ox of [-640, 0, 640]) {
      const tx = 236 + ox, base = 64;
      for (let k = 0; k < 5; k++) { const hw = 2 + k; rect(fc, tx - hw, base - 10 - k * 8, hw * 2 + 1, 8, k % 2 ? '#f0f0ea' : '#d0452f'); }
      rect(fc, tx - 5, base - 12, 11, 3, '#d0452f'); rect(fc, tx - 5, base - 12, 11, 1, '#f0705a');
      rect(fc, tx, base - 60, 1, 12, '#c8c8c0'); rect(fc, tx, base - 62, 1, 2, '#e85840');
      lineRects(fc, 64 + ox, 92, 420 + ox, 56, 40, '#3e5a5c', 1);
      for (const px of [120, 300, 472]) { rect(fc, px + ox, 62, 2, 14, '#3e5a5c'); rect(fc, px + ox - 3, 62, 8, 2, '#3e5a5c'); }
    }
    const [near, nc] = mk(640, 180);
    treeLine(nc, 640, 98, 7414, ['#1f5238', '#2c6a44', '#3c7f4a']);
    hills(nc, 106, 7515, 10, '#2e5a48', '#4c7e5a');
    const rn = rng(7616);
    for (let i = 0; i < 16; i++) {
      const x = Math.floor(rn() * 640), y = 90 + Math.floor(rn() * 6);
      for (const ox of [-640, 0, 640]) {
        const xx = x + ox; if (xx < -30 || xx > 660) continue;
        rect(nc, xx, y, 12, 8, '#e2d4b4'); rect(nc, xx - 1, y - 3, 14, 3, '#b3543a'); rect(nc, xx + 4, y + 2, 3, 3, '#ffe0a0'); rect(nc, xx + 8, y + 4, 2, 2, '#5a4630');
      }
    }
    for (let lx = 30; lx < 640; lx += 110) { rect(nc, lx, 84, 2, 16, '#2c4450'); rect(nc, lx - 2, 82, 6, 2, '#3e5a6a'); rect(nc, lx - 1, 83, 4, 1, '#ffe9a8'); }
    return { far: far, near: near };
  }

  // SUNSET COAST left: the open bay. Low islands, a lighthouse, sail boats, a
  // dune bank with palms and beach huts.
  function coastBay() {
    const [far, fc] = mk(640, 180);
    for (let x = 0; x < 640; x++) {
      const u = (x / 640) * Math.PI * 2;
      const h = 5 + 5 * Math.sin(u * 2 + 2.2) + 3 * Math.sin(u * 5 + 0.4) + 1.5 * Math.sin(u * 9 + 1);
      for (const ox of [-640, 0, 640]) { rect(fc, x + ox, 88 - h, 1, h + 10, '#56788a'); rect(fc, x + ox, 88 - h, 1, 1, '#8aa8ae'); }
    }
    for (const ox of [-640, 0, 640]) {
      for (const [ix, iw, ih] of [[120, 34, 9], [250, 20, 6], [520, 42, 11]]) {
        const x = ix + ox; rect(fc, x, 94 - ih, iw, ih + 4, '#42586a'); rect(fc, x + 3, 94 - ih, iw - 8, 1, '#7c98a4'); rect(fc, x - 3, 97, iw + 6, 1, '#d8e8e8'); rect(fc, x - 6, 99, iw + 12, 1, '#b8d2d8');
      }
      const lx = 128 + ox; rect(fc, lx - 2, 66, 5, 19, '#f0ece0'); rect(fc, lx - 2, 70, 5, 3, '#c8402e'); rect(fc, lx - 3, 63, 7, 3, '#2a3e4e'); rect(fc, lx - 1, 64, 3, 2, '#ffe9a8');
      for (const [bx, by, bs] of [[70, 84, 1], [386, 86, 0.8], [584, 82, 1.1]]) {
        const x = bx + ox;
        rect(fc, x, by, Math.round(14 * bs), 3, '#3a4e5e'); rect(fc, x + 2, by - 2, Math.round(10 * bs), 2, '#5a6e7e');
        rect(fc, x + 6, by - Math.round(16 * bs), 1, Math.round(14 * bs), '#3a4e5e');
        for (let k = 0; k < 3; k++) rect(fc, x + 7, by - Math.round((15 - k * 5) * bs), Math.round((5 + k * 3) * bs), Math.round(4 * bs), k === 1 ? '#fff2dc' : '#e8dcc4');
      }
    }
    const [near, nc] = mk(640, 180);
    hills(nc, 104, 7807, 7, '#8a7a4e', '#c2a874');
    const rn = rng(7908);
    for (let i = 0; i < 20; i++) {
      const x = Math.floor(rn() * 640), base = 92 + Math.floor(rn() * 4);
      for (const ox of [-640, 0, 640]) {
        rect(nc, x + ox, base - 14, 1, 14, '#4a3c2a'); rect(nc, x + ox - 4, base - 15, 9, 2, '#2c6444'); rect(nc, x + ox - 6, base - 13, 3, 1, '#3f7a4e'); rect(nc, x + ox + 4, base - 13, 3, 1, '#3f7a4e');
      }
    }
    for (const ox of [-640, 0, 640]) {
      for (const [hx, hc] of [[56, '#e6d8b8'], [204, '#d6a878'], [350, '#e6d8b8'], [498, '#c98a6a']]) {
        const x = hx + ox; rect(nc, x, 93, 22, 9, hc); rect(nc, x - 2, 90, 26, 3, '#b3543a'); rect(nc, x + 4, 95, 4, 4, '#4a5c66'); rect(nc, x + 13, 95, 4, 4, '#4a5c66'); rect(nc, x, 93, 22, 1, '#fff0d8');
      }
    }
    return { far: far, near: near };
  }

  // SUNSET COAST right: tall rust cliffs, an arched viaduct, pine tops and a
  // grand hotel on the green headland.
  function coastCliffs() {
    const [far, fc] = mk(640, 180);
    for (const [cx, cw, ch] of [[30, 170, 40], [250, 130, 54], [430, 190, 36]]) {
      for (let x = 0; x < cw; x++) {
        const edge = Math.min(x, cw - 1 - x) / 26, prof = Math.min(1, edge);
        const h = Math.round(ch * (0.82 + 0.18 * Math.sin(x * 0.05 + cx)) * prof);
        for (const ox of [-640, 0, 640]) {
          const xx = cx + x + ox, top = 98 - h;
          rect(fc, xx, top, 1, h + 8, '#8a5a48'); rect(fc, xx, top, 1, 2, '#d09a6a');
          if ((x + cx) % 9 < 2) rect(fc, xx, top + 4, 1, h - 2, '#6e4640');
          if ((x * 7 + cx) % 23 === 0) rect(fc, xx, top + 8, 1, 2, '#b8805e');
        }
      }
    }
    for (const ox of [-640, 0, 640]) {
      for (const [px, ph] of [[60, 10], [84, 13], [108, 9], [132, 12], [276, 11], [300, 14], [462, 10], [498, 13], [540, 9]]) {
        const x = px + ox, base = 70; for (let k = 0; k < ph; k++) { const wd = Math.max(1, Math.round((k + 1) * 0.36)); rect(fc, x - wd + 1, base - ph + k, wd * 2 - 1, 1, k % 3 === 0 ? '#3f7a52' : '#245a3e'); }
      }
      for (let ax = 20 + ox; ax < 620 + ox; ax += 46) { rect(fc, ax, 82, 5, 16, '#7a5a50'); rect(fc, ax, 82, 1, 16, '#b88a6c'); rect(fc, ax + 5, 76, 41, 6, '#93655a'); rect(fc, ax + 5, 76, 41, 1, '#d0a27e'); rect(fc, ax + 13, 82, 25, 3, '#5a3e42'); }
    }
    const [near, nc] = mk(640, 180);
    for (let x = 0; x < 640; x++) {
      const u = (x / 640) * Math.PI * 2;
      const h = 16 + 9 * Math.sin(u * 2 + 1.3) + 5 * Math.sin(u * 4 + 0.2) + 2 * Math.sin(u * 9);
      for (const ox of [-640, 0, 640]) { rect(nc, x + ox, 100 - h, 1, h + 12, '#3e5a48'); rect(nc, x + ox, 100 - h, 1, 3, '#6e8e60'); if (x % 9 === 0) rect(nc, x + ox, 100 - h + 4, 1, 3, '#2f4a3e'); }
    }
    treeLine(nc, 640, 95, 8220, ['#1f4a34', '#2a6040', '#3a7a4c']);
    for (const ox of [-640, 0, 640]) {
      const hx = 248 + ox, hy = 70;
      rect(nc, hx, hy, 88, 28, '#e2d4bc'); rect(nc, hx, hy, 88, 2, '#fff4dc'); rect(nc, hx + 70, hy + 2, 18, 26, '#c8b69c');
      rect(nc, hx - 4, hy - 4, 96, 4, '#b3543a'); rect(nc, hx - 4, hy - 4, 96, 1, '#e07a5a');
      rect(nc, hx + 24, hy - 14, 40, 10, '#d8c8ae'); rect(nc, hx + 24, hy - 14, 40, 2, '#fff4dc'); rect(nc, hx - 2, hy - 8, 48, 4, '#b3543a'); rect(nc, hx + 38, hy - 8, 48, 4, '#b3543a');
      rect(nc, hx + 42, hy - 24, 4, 10, '#b8a68c'); rect(nc, hx + 42, hy - 26, 4, 2, '#b3543a');
      for (let wy = hy + 5; wy < hy + 24; wy += 7) for (let wx = hx + 6; wx < hx + 82; wx += 8) rect(nc, wx, wy, 4, 4, (wx + wy) % 3 === 0 ? '#ffd27a' : '#4a5c68');
      rect(nc, hx - 6, 98, 100, 4, '#8a7a5c');
    }
    return { far: far, near: near };
  }

  // SKYWAY 19 left: the night harbor. Quay cranes, a moored freighter and
  // rows of quay lights, with a dark water band and reflections up close.
  function skywayHarbor() {
    const far = slabPano(640, 99, 4301, {
      count: 18, minW: 16, maxW: 44, minH: 8, maxH: 34,
      baseCols: ['#0b1828', '#0f2032', '#13263a', '#0d1c2e'],
      edgeCols: ['#284460', '#34546e', '#203c56'],
      winCols: ['#f2d88a', '#e8c268', '#f4e8b8', '#7fc8c0'], darkWinCols: ['#081422', '#0c1c2e', '#10243a'],
      winChance: 0.42, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.25, tierChance: 0.3, beacon: '#e85840', roofLights: '#ffd27a'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const [cx, ch] of [[84, 40], [232, 48], [404, 42], [566, 50]]) {
        const x = cx + ox, top = 99 - ch;
        rect(fc, x - 10, 78, 3, 21, '#1c344c'); rect(fc, x + 10, 78, 3, 21, '#1c344c'); rect(fc, x - 11, 76, 25, 3, '#284864'); rect(fc, x - 11, 76, 25, 1, '#5a809a');
        rect(fc, x - 2, top, 3, ch - 22, '#284864'); rect(fc, x - 2, top, 1, ch - 22, '#5a809a');
        lineRects(fc, x + 1, top + 2, x + 56, top - 8, 26, '#284864', 2); lineRects(fc, x + 1, top + 1, x + 56, top - 9, 26, '#4e7690', 1);
        rect(fc, x + 52, top - 11, 2, 2, '#ff6a4a'); rect(fc, x - 6, top + 2, 2, 2, '#ffe0a0');
        rect(fc, x + 30, top + 2, 8, 2, '#1c344c'); lineRects(fc, x + 34, top + 4, x + 34, top + 18, 6, '#3c607a', 1); rect(fc, x + 30, top + 18, 9, 5, '#2a485e');
      }
      const sx = 300 + ox;
      rect(fc, sx, 92, 190, 9, '#12263a'); rect(fc, sx, 92, 190, 1, '#3e6480'); rect(fc, sx + 8, 100, 174, 2, '#0a1828');
      rect(fc, sx + 132, 82, 40, 10, '#1a3248'); rect(fc, sx + 132, 82, 40, 1, '#4a7088'); rect(fc, sx + 142, 72, 12, 10, '#1a3248'); rect(fc, sx + 142, 72, 12, 1, '#4a7088'); rect(fc, sx + 147, 64, 2, 8, '#34566e');
      for (let wx = sx + 136; wx < sx + 168; wx += 6) rect(fc, wx, 86, 3, 2, '#ffd27a');
      for (const [dx, dc] of [[20, '#7a3a4a'], [64, '#365a7a'], [108, '#6a6a3a']]) { rect(fc, sx + dx, 84, 36, 5, dc); rect(fc, sx + dx, 84, 36, 1, '#a8c0ce'); }
      rect(fc, sx + 147, 61, 2, 2, '#ffe6b0'); rect(fc, sx + 4, 90, 2, 2, '#ff6a4a');
      for (let lx = 14 + ox; lx < 640 + ox; lx += 38) { rect(fc, lx, 94, 2, 5, '#34566e'); rect(fc, lx - 1, 92, 4, 2, '#ffe0a0'); }
    }
    const near = slabPano(640, 104, 4402, {
      count: 14, minW: 22, maxW: 54, minH: 5, maxH: 16,
      baseCols: ['#081422', '#0b1b2c', '#0e2034', '#071220'],
      edgeCols: ['#1e3850', '#2a4860', '#18324a'],
      winCols: ['#f0d27a', '#e2b85c', '#f4e8bc', '#7fc0b0'], darkWinCols: ['#06101c', '#0a1828'],
      winChance: 0.4, winW: 3, winH: 2, gapX: 2, gapY: 3, spireChance: 0.15, tierChance: 0.2, roofLights: '#ffd27a'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      rect(nc, 0 + ox, 100, 640, 14, '#0d2238');
      for (let y = 102; y < 112; y += 3) rect(nc, 0 + ox, y, 640, 1, y % 6 === 0 ? '#0a1a2e' : '#14304a');
      for (let rx = 10 + ox; rx < 640 + ox; rx += 22) rect(nc, rx, 102 + (((rx - ox) / 22 | 0) % 3) * 3, 5 + (rx % 7), 1, '#ffd27a');
    }
    return { far: far, near: near };
  }

  // SKYWAY 19 right: the power station. Cooling towers, tall stacks with red
  // beacons, a pylon row, and a pipe rack with sodium lamps up close.
  function skywayReactor() {
    const far = slabPano(640, 99, 4503, {
      count: 16, minW: 18, maxW: 46, minH: 18, maxH: 62,
      baseCols: ['#101e34', '#16263e', '#1b2c42', '#12203a'],
      edgeCols: ['#34546e', '#42647e', '#2a4862'],
      winCols: ['#f2d88a', '#e8c268', '#8fd0b0', '#5ca4ac', '#f0a85a'], darkWinCols: ['#0a1524', '#0e1e30', '#132638'],
      winChance: 0.5, winW: 2, winH: 1, gapX: 2, gapY: 2, spireChance: 0.4, tierChance: 0.4, beacon: '#e85840', roofLights: '#ffd27a'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const [tx, tw, th] of [[70, 44, 44], [130, 36, 36], [388, 50, 48]]) {
        const x = tx + ox, top = 99 - th;
        for (let k = 0; k < th; k++) { const wd = Math.round(tw * (0.72 + 0.28 * Math.sin((k / th) * Math.PI))); rect(fc, x + (tw - wd) / 2, top + k, wd, 1, k % 9 === 0 ? '#2a4660' : '#16293f'); rect(fc, x + (tw - wd) / 2, top + k, Math.max(1, Math.round(wd * 0.2)), 1, '#2a4660'); }
        rect(fc, x + 2, top - 1, tw - 4, 2, '#5c8098'); for (let k = 0; k < 4; k++) rect(fc, x + 6 + k * 3, top - 2 - k, tw - 12 - k * 6, 1, '#3a5c76');
        for (let wy = top + 8; wy < 96; wy += 7) rect(fc, x + tw / 2 - 2, wy, 4, 1, '#ffd27a');
      }
      for (const [sx, sh] of [[240, 60], [300, 50], [520, 64]]) {
        const x = sx + ox, top = 99 - sh;
        rect(fc, x, top, 6, sh, '#1c3248'); rect(fc, x, top, 2, sh, '#3c607a'); rect(fc, x - 2, top + 8, 10, 2, '#34546e'); rect(fc, x - 2, top + 22, 10, 2, '#34546e');
        rect(fc, x + 2, top - 2, 2, 2, '#ff6a4a'); rect(fc, x + 2, top - 5, 1, 3, '#ff6a4a');
      }
      for (const px of [480, 590]) { lineRects(fc, px + ox, 99, px + ox - 3, 50, 16, '#28465e', 2); lineRects(fc, px + ox + 2, 99, px + ox + 5, 50, 16, '#28465e', 2); rect(fc, px + ox - 9, 54, 26, 2, '#28465e'); rect(fc, px + ox - 6, 44, 20, 2, '#28465e'); rect(fc, px + ox, 42, 1, 8, '#5a8098'); }
    }
    const near = slabPano(640, 104, 4604, {
      count: 17, minW: 20, maxW: 46, minH: 8, maxH: 26,
      baseCols: ['#081422', '#0c1a2c', '#102034', '#07111e'],
      edgeCols: ['#1e3850', '#2a4860', '#ff8a4a'],
      winCols: ['#ffd27a', '#f4e8bc', '#8fd0b0', '#ff9a5c'], darkWinCols: ['#081422', '#0c1a2c'],
      winChance: 0.46, winW: 3, winH: 2, gapX: 2, gapY: 3, spireChance: 0.2, tierChance: 0.25, roofLights: '#ffd27a'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      rect(nc, 0 + ox, 90, 640, 3, '#1c344a'); rect(nc, 0 + ox, 90, 640, 1, '#3e627c');
      for (let px = 12 + ox; px < 640 + ox; px += 40) { rect(nc, px, 93, 3, 12, '#132840'); rect(nc, px, 93, 1, 12, '#2e5068'); }
      for (let lx = 30 + ox; lx < 640 + ox; lx += 60) { rect(nc, lx, 84, 2, 8, '#1c344a'); rect(nc, lx - 2, 82, 6, 2, '#2c4c64'); rect(nc, lx - 1, 83, 4, 1, '#ffcf7a'); }
    }
    return { far: far, near: near };
  }

  // NEON TEMPEST left: old town. Tiled temple roofs, a five-tier pagoda, low
  // paper-window houses, lantern strings and warm arcade fronts.
  function neonOldTown() {
    const far = slabPano(640, 99, 4705, {
      count: 22, minW: 14, maxW: 34, minH: 10, maxH: 34,
      baseCols: ['#1a1234', '#22163c', '#2a1a42', '#1e1438'],
      edgeCols: ['#5a3a7a', '#7a3a84', '#8a4a6a'],
      winCols: ['#ffb85c', '#ffd86a', '#ff8a6a', '#ffe6b0'], darkWinCols: ['#120e2a', '#181236'],
      winChance: 0.38, winW: 2, winH: 2, gapX: 3, gapY: 3, spireChance: 0.1, tierChance: 0.2, roofLights: '#ff9a5c'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      const px = 206 + ox;
      for (let k = 0; k < 5; k++) {
        const y = 84 - k * 12, hw = 26 - k * 4;
        rect(fc, px - hw, y - 5, hw * 2, 4, '#3a2450'); rect(fc, px - hw - 4, y - 5, 8, 2, '#5a3a72'); rect(fc, px + hw - 4, y - 5, 8, 2, '#5a3a72');
        rect(fc, px - hw + 6, y - 1, hw * 2 - 12, 8, k % 2 ? '#2a1a44' : '#33205a');
        for (let wx = px - hw + 10; wx < px + hw - 8; wx += 7) rect(fc, wx, y + 2, 3, 3, '#ffcf7a');
        rect(fc, px - hw + 2, y - 6, hw * 2 - 4, 1, '#ff8a6a');
      }
      rect(fc, px - 1, 18, 2, 16, '#5a3a72'); rect(fc, px - 1, 16, 2, 2, '#ffd86a');
      for (let i = 0; i < 7; i++) {
        const x = 20 + i * 26 + ox, y = 88 + (i % 2) * 3, w = 22, hh = 99 - y;
        rect(fc, x, y, w, hh, '#2a1a44'); rect(fc, x - 2, y - 5, w + 4, 5, '#3a2450'); rect(fc, x - 2, y - 5, w + 4, 1, '#c85a6a');
        for (let wx = x + 3; wx < x + w - 3; wx += 6) rect(fc, wx, y + 3, 4, 4, '#ffcf7a');
      }
      for (let sx = 0; sx < 640; sx += 64) {
        lineRects(fc, sx + ox, 66, sx + 60 + ox, 68, 14, '#5a3a72', 1);
        for (let k = 0; k < 5; k++) { const lx = sx + 8 + k * 11 + ox; rect(fc, lx, 67 + (k % 2), 3, 4, k % 2 ? '#ff6a5a' : '#ffb85c'); rect(fc, lx, 70 + (k % 2), 3, 1, '#ffe6b0'); }
      }
    }
    const near = slabPano(640, 104, 4806, {
      count: 16, minW: 18, maxW: 40, minH: 6, maxH: 18,
      baseCols: ['#0e0d26', '#13122e', '#171636', '#0b0a22'],
      edgeCols: ['#3a2a60', '#ffb85c', '#7a3a68'],
      winCols: ['#ffb85c', '#ffd86a', '#ff8a5c', '#ffe6b0'], darkWinCols: ['#080818', '#0c0c24'],
      winChance: 0.44, winW: 3, winH: 2, gapX: 3, gapY: 3, spireChance: 0.15, tierChance: 0.2, roofLights: '#ff9a5c'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (let sx = 10 + ox; sx < 640 + ox; sx += 58) {
        rect(nc, sx, 92, 34, 12, '#1e1638'); rect(nc, sx, 92, 34, 1, '#5a3a72'); rect(nc, sx, 92, 34, 3, '#3a2450');
        rect(nc, sx + 2, 93, 30, 3, '#b3543a'); for (let k = 0; k < 4; k++) rect(nc, sx + 4 + k * 7, 96, 5, 7, '#ffcf7a');
        rect(nc, sx + 14, 96, 6, 7, '#2a1a44'); rect(nc, sx - 4, 88, 4, 5, '#ff6a5a'); rect(nc, sx - 4, 92, 4, 1, '#ffe6b0'); rect(nc, sx + 36, 88, 4, 5, '#ff6a5a'); rect(nc, sx + 36, 92, 4, 1, '#ffe6b0');
      }
      for (let lx = 26 + ox; lx < 640 + ox; lx += 58) { rect(nc, lx, 86, 2, 18, '#2a1e4c'); rect(nc, lx - 3, 84, 8, 2, '#3c2a62'); rect(nc, lx - 1, 85, 4, 1, '#ffe0a0'); }
    }
    return { far: far, near: near };
  }

  // NEON TEMPEST right: the power grid. A station with twin chimneys, boiler
  // house, glowing coil tower, a pylon row with sagging cables, and a
  // transformer yard up close.
  function neonGrid() {
    const far = slabPano(640, 99, 4907, {
      count: 16, minW: 18, maxW: 44, minH: 16, maxH: 54,
      baseCols: ['#101236', '#151640', '#1a1a48', '#12143a'],
      edgeCols: ['#3a4a90', '#5fe4f0', '#6a3a94', '#4a5ab0'],
      winCols: ['#5fe4f0', '#7ab8ff', '#c88cff', '#ffe07a'], darkWinCols: ['#0a0c28', '#0e1032'],
      winChance: 0.4, winW: 2, winH: 2, gapX: 3, gapY: 2, spireChance: 0.35, tierChance: 0.35, beacon: '#ff5a8a', roofLights: '#5fe4f0'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const [cx, ch] of [[86, 58], [122, 50], [408, 62]]) {
        const x = cx + ox, top = 99 - ch;
        rect(fc, x, top, 9, ch, '#1a1c48'); rect(fc, x, top, 3, ch, '#3a3e84'); rect(fc, x - 1, top + 10, 11, 3, '#5fe4f0'); rect(fc, x - 1, top + 30, 11, 3, '#ff5fa8'); rect(fc, x + 2, top - 2, 5, 2, '#ff5a8a');
      }
      rect(fc, 60 + ox, 84, 110, 15, '#1c1e50'); rect(fc, 60 + ox, 84, 110, 1, '#4a4e9c');
      for (let wx = 66 + ox; wx < 164 + ox; wx += 8) rect(fc, wx, 88, 5, 6, ((wx - ox) / 8 | 0) % 2 ? '#5fe4f0' : '#ffe07a');
      const tx = 270 + ox;
      rect(fc, tx - 3, 34, 8, 65, '#1c1e50'); rect(fc, tx - 3, 34, 2, 65, '#4a4e9c');
      for (let k = 0; k < 6; k++) { const yy = 40 + k * 9, ww = 9 + (k % 2) * 4; rect(fc, tx - ww, yy, ww * 2 + 2, 2, '#5fe4f0'); rect(fc, tx - ww, yy, ww * 2 + 2, 1, '#d0fbff'); }
      rect(fc, tx - 1, 20, 4, 14, '#4a4e9c'); disc(fc, tx + 1, 18, 4, '#9fe4ff'); disc(fc, tx, 17, 2, '#ffffff');
      for (const px of [190, 340, 500, 572]) { lineRects(fc, px + ox, 99, px + ox - 4, 58, 16, '#2a3080', 2); lineRects(fc, px + ox + 3, 99, px + ox + 7, 58, 16, '#2a3080', 2); rect(fc, px + ox - 12, 62, 32, 2, '#2a3080'); rect(fc, px + ox - 8, 50, 24, 2, '#2a3080'); rect(fc, px + ox, 46, 2, 12, '#7ab8ff'); }
      lineRects(fc, 194 + ox, 62, 344 + ox, 62, 12, '#3a4a90', 1); lineRects(fc, 344 + ox, 62, 504 + ox, 62, 12, '#3a4a90', 1);
    }
    const near = slabPano(640, 104, 5008, {
      count: 15, minW: 20, maxW: 46, minH: 8, maxH: 26,
      baseCols: ['#0b0d28', '#0f1130', '#13153a', '#090b24'],
      edgeCols: ['#2c2e6a', '#5fe4f0', '#ff5fa8'],
      winCols: ['#5fe4f0', '#7ab8ff', '#ff5fa8', '#ffe07a'], darkWinCols: ['#080a1e', '#0c0e28'],
      winChance: 0.42, winW: 3, winH: 2, gapX: 2, gapY: 3, spireChance: 0.25, tierChance: 0.25, roofLights: '#5fe4f0', beacon: '#ff5a8a'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (let sx = 16 + ox; sx < 640 + ox; sx += 72) {
        rect(nc, sx, 92, 42, 12, '#1c1e50'); rect(nc, sx, 92, 42, 1, '#4a4e9c');
        for (let k = 0; k < 5; k++) rect(nc, sx + 4 + k * 8, 95, 4, 7, '#12143a');
        rect(nc, sx + 34, 86, 3, 6, '#3a3e84'); rect(nc, sx + 34, 84, 3, 2, '#ff5a8a'); rect(nc, sx + 8, 86, 3, 6, '#3a3e84'); rect(nc, sx + 8, 84, 3, 2, '#5fe4f0');
        rect(nc, sx + 42, 96, 2, 8, '#2c2e6a');
      }
      for (let lx = 56 + ox; lx < 640 + ox; lx += 72) { rect(nc, lx, 86, 2, 18, '#22245a'); rect(nc, lx - 3, 84, 8, 2, '#34367a'); rect(nc, lx - 1, 85, 4, 1, '#d0fbff'); }
    }
    return { far: far, near: near };
  }

  // PARADOX CITY: the finale at the edge of time. A huge golden clock ring
  // stands half-set on the horizon under an indigo and rose sky, two small
  // moons and stars hang over a city of clock towers, ring gates and glass
  // spires, and warm windows glow on every street.
  function buildParadox() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#080b26', 12], ['#101238', 26], ['#1c1848', 40], ['#2e2056', 54], ['#482a60', 66], ['#6e3664', 78], ['#a24c62', 88], ['#d8765a', 96]], 100);
    stars(c, 1919, 70, 52, ['#f4ecd4', '#cfd9ef', '#ffe6b0', '#a8c4ff']);
    rect(c, 0, 0, W, 1, '#080b26');
    // two small moons
    disc(c, 52, 28, 7, '#f2e6c4'); disc(c, 56, 31, 6, '#3a2460'); rect(c, 48, 24, 3, 1, '#fff8e0');
    disc(c, 262, 44, 5, '#e6c8a0'); disc(c, 266, 42, 5, '#3a2460');
    // the great clock ring on the horizon
    const cx = 160, cy = 88, R = 44, ri = 33;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= R * R && d2 > ri * ri) rect(c, cx + dx, cy + dy, 1, 1, Math.abs(dx) < 3 ? '#fff0b8' : (dy < 0 ? '#ffe08a' : '#e8a84e'));
    }
    for (let k = 0; k < 64; k++) {
      const a = k / 64 * Math.PI * 2;
      for (const rr of [R + 2, R + 4]) if (((k + rr) & 1) === 0 && cy + Math.sin(a) * rr < 97) rect(c, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1, '#ffcf7a');
    }
    // hour ticks, hands and light pouring through the ring
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      const r0 = ri - 1, r1 = ri - (k % 3 === 0 ? 7 : 4);
      lineRects(c, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, 8, '#ffe6a0', 1);
    }
    lineRects(c, cx, cy, cx + 2, cy - 24, 24, '#fff4cc', 2);
    lineRects(c, cx, cy, cx + 20, cy + 8, 20, '#ffd88a', 2);
    disc(c, cx, cy, 3, '#fffbe8');
    for (let y = cy + 2; y < 100; y++) { const t = (y - cy) / 12; const hw = Math.round(ri * (0.9 - t * 0.45)); if (((y + cx) & 1) === 0) rect(c, cx - hw, y, hw * 2, 1, '#ffd98e'); }
    cloud(c, 8, 58, 70, '#8a4a72', '#5c3466', '#34204e');
    cloud(c, 210, 62, 76, '#84466e', '#563064', '#301e4a');
    cloud(c, 110, 70, 56, '#9a5474', '#683a66', '#3a244e');
    for (let i = 0; i < 5; i++) rect(c, 0, 92 + i, W, 1, i % 2 ? '#d8805e' : '#a85666');
    c.fillStyle = '#3a2c58'; c.fillRect(0, 96, W, 84);

    const far = slabPano(640, 99, 6601, {
      count: 26, minW: 12, maxW: 30, minH: 20, maxH: 80,
      baseCols: ['#241c48', '#2c2252', '#33265a', '#201a44', '#3a2a5e'],
      edgeCols: ['#6a4a88', '#8a5a94', '#c88a5e', '#5a4a9a', '#e0a85e'],
      winCols: ['#ffd36a', '#ffe6a0', '#ffb347', '#8fd8f0', '#ff9a6a', '#c8a0ff'],
      darkWinCols: ['#161232', '#1c163a', '#221a42'],
      winChance: 0.5, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.5, tierChance: 0.55, beacon: '#ffd36a', roofLights: '#8fd8f0'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // clock towers
      for (const [tx, th, r] of [[96, 56, 10], [236, 70, 12], [414, 48, 9], [560, 66, 11]]) {
        const x = tx + ox, top = 99 - th;
        rect(fc, x - 6, top, 12, th, '#2e2458'); rect(fc, x - 6, top, 2, th, '#5a4a8c'); rect(fc, x + 4, top, 2, th, '#1c1640');
        rect(fc, x - 8, top, 16, 3, '#6a4a88');
        rect(fc, x - 10, top + 8, 20, 20, '#241c48'); rect(fc, x - 10, top + 8, 20, 1, '#8a5a94'); rect(fc, x - 10, top + 27, 20, 1, '#8a5a94');
        disc(fc, x, top + 18, r, '#fff0c0'); disc(fc, x, top + 18, r - 2, '#ffe6a0'); disc(fc, x, top + 18, r - 3, '#2e2458');
        lineRects(fc, x, top + 18, x, top + 18 - (r - 3), 8, '#ffe6a0', 1); lineRects(fc, x, top + 18, x + Math.round((r - 3) * 0.7), top + 21, 8, '#ffe6a0', 1);
        rect(fc, x - 1, top - 10, 2, 10, '#6a4a88'); rect(fc, x - 1, top - 12, 2, 2, '#ffd36a');
      }
      // ring gates and glass spires between the towers
      for (const [gx, gy, gr] of [[168, 60, 12], [318, 52, 10], [478, 64, 13], [600, 56, 9]]) {
        const x = gx + ox;
        rect(fc, x - 1, gy + gr, 2, 99 - gy - gr, '#2a2254'); rect(fc, x - 1, gy + gr, 1, 99 - gy - gr, '#5a4a8c');
        for (let k = 0; k <= 36; k++) { const a = k / 36 * Math.PI * 2; rect(fc, Math.round(x + Math.cos(a) * gr), Math.round(gy + Math.sin(a) * gr), 1, 1, k % 3 === 0 ? '#fff0c0' : '#ffb347'); }
        rect(fc, x - 1, gy - 1, 2, 2, '#8fd8f0');
      }
      for (const [sx, sh] of [[136, 44], [286, 54], [376, 40], [520, 50]]) {
        const x = sx + ox, top = 99 - sh;
        for (let k = 0; k < sh; k++) { const wd = Math.max(1, Math.round((sh - k) / sh * 5)); rect(fc, x - wd, top + k, wd * 2, 1, k % 5 === 0 ? '#8fd8f0' : '#3a2e6a'); }
        rect(fc, x - 1, top - 6, 2, 6, '#c8a0ff'); rect(fc, x - 1, top - 7, 2, 2, '#8fd8f0');
      }
    }

    const near = slabPano(640, 104, 7711, {
      count: 17, minW: 18, maxW: 42, minH: 8, maxH: 28,
      baseCols: ['#1c183e', '#221c48', '#282050', '#171436'],
      edgeCols: ['#4a3a80', '#ffb347', '#8fd8f0', '#6a4a88'],
      winCols: ['#ffd36a', '#ffe6a0', '#8fd8f0', '#ff9a6a', '#c8a0ff'],
      darkWinCols: ['#100e2c', '#151236'],
      winChance: 0.46, winW: 3, winH: 2, gapX: 2, gapY: 3, spireChance: 0.3, tierChance: 0.3, beacon: '#ffd36a', roofLights: '#8fd8f0'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // warm shop fronts and clock posts at street level
      for (let sx = 12 + ox; sx < 640 + ox; sx += 64) {
        rect(nc, sx, 92, 30, 12, '#2a2254'); rect(nc, sx, 92, 30, 1, '#6a4a88');
        rect(nc, sx + 3, 96, 24, 7, ((sx / 64) | 0) % 2 ? '#ffb347' : '#8fd8f0');
        rect(nc, sx + 3, 96, 24, 1, '#fff6dc'); rect(nc, sx + 3, 102, 24, 1, '#1c1640');
        for (let k = 0; k < 3; k++) rect(nc, sx + 7 + k * 8, 98, 4, 3, '#1c1640');
      }
      for (let lx = 20 + ox; lx < 640 + ox; lx += 52) {
        rect(nc, lx, 88, 2, 16, '#2a2458'); rect(nc, lx - 3, 84, 8, 4, '#4a3a80'); disc(nc, lx, 86, 3, '#ffe6b0'); disc(nc, lx, 86, 1, '#fffbe8');
      }
      for (let rx = 0 + ox; rx < 640 + ox; rx += 9) {
        const cols = ['#ffb347', '#8fd8f0', '#ffe6a0', '#c8a0ff'];
        rect(nc, rx, 104, 3, 10, cols[((rx - ox) / 9 | 0) % 4]);
      }
    }
    return { sky: sky, far: far, near: near };
  }

  // PARADOX CITY left: the clockworks district. Bronze gear halls, exposed
  // gears, a pendulum tower and arched aqueduct bridges with brass pipes.
  function paradoxClockworks() {
    const far = slabPano(640, 98, 3101, {
      count: 20, minW: 16, maxW: 44, minH: 12, maxH: 42,
      baseCols: ['#3a2c54', '#46345c', '#54406a', '#34284e', '#604a6e'],
      edgeCols: ['#a8805c', '#c89a64', '#8a6a8c', '#e0b070'],
      winCols: ['#ffd36a', '#ffe6a0', '#ffb347', '#f4c46a'], darkWinCols: ['#241c44', '#2c224c', '#1e183c'],
      winChance: 0.34, winW: 3, winH: 2, gapX: 2, gapY: 2, spireChance: 0.1, tierChance: 0.25, roofLights: '#ffd36a'
    });
    const fc = far.getContext('2d');
    const gear = (g, gx, gy, r, teeth, col, hi) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= r * r && d2 > (r - 4) * (r - 4)) rect(g, gx + dx, gy + dy, 1, 1, dx + dy < -r * 0.4 ? hi : col); }
      for (let k = 0; k < teeth; k++) {
        const a = k / teeth * Math.PI * 2;
        rect(g, Math.round(gx + Math.cos(a) * (r + 1)) - 1, Math.round(gy + Math.sin(a) * (r + 1)) - 1, 3, 3, k % 2 ? col : hi);
        rect(g, Math.round(gx + Math.cos(a) * (r - 3)), Math.round(gy + Math.sin(a) * (r - 3)), 1, 1, '#241c44');
      }
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; lineRects(g, gx, gy, gx + Math.cos(a) * (r - 3), gy + Math.sin(a) * (r - 3), r, col, 2); }
      disc(g, gx, gy, 3, '#ffe6a0'); disc(g, gx, gy, 1, '#3a2c54');
    };
    for (const ox of [-640, 0, 640]) {
      // bronze gear halls and a pendulum tower
      rect(fc, 60 + ox, 62, 120, 38, '#46345c'); rect(fc, 60 + ox, 62, 120, 2, '#c89a64'); rect(fc, 60 + ox, 60, 130, 3, '#604a6e');
      for (let k = 0; k < 6; k++) rect(fc, 68 + k * 20 + ox, 68, 8, 28, '#2c224c');
      gear(fc, 96 + ox, 76, 18, 12, '#c89a64', '#ffe0a0');
      gear(fc, 132 + ox, 84, 12, 10, '#a8805c', '#e8c080');
      gear(fc, 154 + ox, 70, 9, 8, '#c89a64', '#ffe0a0');
      const tx = 236 + ox, top = 30;
      rect(fc, tx - 8, top, 16, 70, '#3a2c54'); rect(fc, tx - 8, top, 2, 70, '#8a6a8c'); rect(fc, tx + 5, top, 3, 70, '#241c44');
      rect(fc, tx - 11, top, 22, 4, '#c89a64'); rect(fc, tx - 6, top - 8, 12, 8, '#54406a'); rect(fc, tx - 6, top - 10, 12, 2, '#e0b070'); rect(fc, tx - 1, top - 20, 2, 10, '#c89a64'); rect(fc, tx - 1, top - 22, 2, 2, '#ffd36a');
      disc(fc, tx, top + 18, 9, '#fff0c0'); disc(fc, tx, top + 18, 6, '#2c224c'); lineRects(fc, tx, top + 18, tx, top + 11, 8, '#ffe6a0', 1); lineRects(fc, tx, top + 18, tx + 4, top + 21, 8, '#ffe6a0', 1);
      lineRects(fc, tx, top + 40, tx + 10, top + 58, 16, '#c89a64', 1); disc(fc, tx + 12, top + 62, 6, '#e0b070'); disc(fc, tx + 12, top + 62, 3, '#a8805c');
      // the big clock face tower
      const bx = 420 + ox;
      rect(fc, bx - 14, 26, 28, 74, '#46345c'); rect(fc, bx - 14, 26, 3, 74, '#8a6a8c'); rect(fc, bx + 10, 26, 4, 74, '#241c44');
      rect(fc, bx - 17, 24, 34, 5, '#c89a64'); rect(fc, bx - 8, 14, 16, 10, '#54406a'); rect(fc, bx - 8, 13, 16, 2, '#e0b070'); rect(fc, bx - 1, 2, 2, 12, '#c89a64');
      disc(fc, bx, 40, 14, '#ffe6a0'); disc(fc, bx, 40, 12, '#fff6d8');
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; rect(fc, Math.round(bx + Math.cos(a) * 10), Math.round(40 + Math.sin(a) * 10), 1, 1, '#3a2c54'); }
      lineRects(fc, bx, 40, bx, 31, 10, '#3a2c54', 1); lineRects(fc, bx, 40, bx + 7, 44, 10, '#3a2c54', 1); disc(fc, bx, 40, 1, '#b34a32');
      // aqueduct arches with brass pipes
      for (let ax = 500 + ox; ax < 640 + ox; ax += 34) { rect(fc, ax, 74, 6, 26, '#54406a'); rect(fc, ax, 74, 2, 26, '#a8805c'); rect(fc, ax + 6, 68, 28, 7, '#604a6e'); rect(fc, ax + 6, 68, 28, 1, '#e0b070'); rect(fc, ax + 12, 75, 16, 4, '#241c44'); }
      rect(fc, 500 + ox, 66, 140, 3, '#c89a64');
    }
    const near = slabPano(640, 103, 3202, {
      count: 14, minW: 22, maxW: 48, minH: 6, maxH: 18,
      baseCols: ['#33284e', '#3c2e56', '#2c2448', '#453460'],
      edgeCols: ['#8a6a8c', '#c89a64', '#e0b070'],
      winCols: ['#ffd36a', '#ffe6a0', '#ffb347'], darkWinCols: ['#1e183c', '#241c44'],
      winChance: 0.36, winW: 3, winH: 2, gapX: 3, gapY: 3, spireChance: 0.1, tierChance: 0.2, roofLights: '#ffd36a'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // brass pipes and low workshop fronts
      rect(nc, 0 + ox, 96, 640, 4, '#8a6a8c'); rect(nc, 0 + ox, 96, 640, 1, '#e0b070');
      for (let px = 14 + ox; px < 640 + ox; px += 46) { rect(nc, px, 94, 5, 12, '#a8805c'); rect(nc, px, 94, 2, 12, '#e8c080'); }
      for (let sx = 32 + ox; sx < 640 + ox; sx += 92) {
        rect(nc, sx, 86, 44, 12, '#3c2e56'); rect(nc, sx - 2, 83, 48, 3, '#c89a64'); rect(nc, sx - 2, 83, 48, 1, '#ffe0a0');
        for (let k = 0; k < 4; k++) rect(nc, sx + 5 + k * 9, 90, 5, 6, (k % 2) ? '#ffd36a' : '#2c224c');
        gear(nc, sx + 22, 81, 6, 8, '#c89a64', '#ffe6a0');
      }
    }
    return { far: far, near: near };
  }

  // PARADOX CITY right: the star gate. Ringed observatory domes, tall signal
  // spires with halo rings, floating gate portals and a lit maglev viaduct.
  function paradoxStarGate() {
    const far = slabPano(640, 99, 4301, {
      count: 16, minW: 18, maxW: 44, minH: 16, maxH: 56,
      baseCols: ['#2a2254', '#32265c', '#3a2a62', '#241e4c'],
      edgeCols: ['#6a5aa8', '#8fd8f0', '#ffb347', '#c8a0ff'],
      winCols: ['#8fd8f0', '#c8a0ff', '#ffe6a0', '#ffd36a'], darkWinCols: ['#161232', '#1c163a'],
      winChance: 0.42, winW: 2, winH: 2, gapX: 3, gapY: 3, spireChance: 0.5, tierChance: 0.35, beacon: '#8fd8f0', roofLights: '#c8a0ff'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // observatory domes with slit lights
      for (const [dx, dr] of [[92, 20], [300, 26], [506, 18]]) {
        const x = dx + ox, base = 99;
        for (let dy = -dr; dy <= 0; dy++) { const hw = Math.floor(Math.sqrt(Math.max(0, dr * dr - dy * dy))); rect(fc, x - hw, base - 10 + dy, hw * 2, 1, dy < -dr * 0.5 ? '#6a5aa8' : '#3a2a62'); }
        rect(fc, x - 2, base - 10 - dr - 6, 4, 14, '#241e4c'); rect(fc, x - 2, base - 10 - dr - 8, 4, 3, '#8fd8f0');
        rect(fc, x - dr, base - 10, dr * 2, 16, '#32265c'); rect(fc, x - dr, base - 10, dr * 2, 1, '#6a5aa8');
        for (let k = 0; k < 5; k++) rect(fc, Math.round(x - dr + 5 + k * ((dr * 2 - 10) / 4)), base - 5, 4, 4, k % 2 ? '#ffe6a0' : '#241e4c');
      }
      // halo ring spires
      for (const [sx, sh] of [[170, 64], [228, 48], [404, 58], [590, 50]]) {
        const x = sx + ox, top = 99 - sh;
        for (let k = 0; k < sh; k++) { const wd = Math.max(1, Math.round((sh - k) / sh * 4)); rect(fc, x - wd, top + k, wd * 2, 1, k % 6 === 0 ? '#8fd8f0' : '#32265c'); }
        rect(fc, x - 6, top + 10, 13, 2, '#ffb347'); rect(fc, x - 9, top + 22, 19, 2, '#c8a0ff'); rect(fc, x - 1, top - 8, 2, 9, '#c8a0ff'); rect(fc, x - 1, top - 9, 2, 2, '#8fd8f0');
      }
      // floating gate portals
      for (const [gx, gy, gr] of [[54, 50, 10], [262, 40, 12], [470, 46, 11], [612, 42, 8]]) {
        const x = gx + ox;
        for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2; rect(fc, Math.round(x + Math.cos(a) * gr), Math.round(gy + Math.sin(a) * gr), 1, 1, k % 2 ? '#8fd8f0' : '#d0fbff'); }
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; rect(fc, Math.round(x + Math.cos(a) * (gr + 4)), Math.round(gy + Math.sin(a) * (gr + 4)), 2, 2, '#ffb347'); }
        rect(fc, x - gr + 3, gy - 1, gr * 2 - 6, 1, '#c8a0ff'); rect(fc, x - gr + 5, gy + 2, gr * 2 - 10, 1, '#8fd8f0');
      }
    }
    const near = slabPano(640, 104, 4402, {
      count: 15, minW: 20, maxW: 46, minH: 6, maxH: 20,
      baseCols: ['#1e1a44', '#24204c', '#2a2454', '#1a163e'],
      edgeCols: ['#4a3e8a', '#8fd8f0', '#ffb347'],
      winCols: ['#8fd8f0', '#ffe6a0', '#ffd36a', '#c8a0ff'], darkWinCols: ['#100e2c', '#151236'],
      winChance: 0.4, winW: 3, winH: 2, gapX: 2, gapY: 3, spireChance: 0.2, tierChance: 0.25, roofLights: '#8fd8f0'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // maglev viaduct with an express train
      rect(nc, 0 + ox, 88, 640, 3, '#3a3270'); rect(nc, 0 + ox, 88, 640, 1, '#8a7acc');
      for (let px = 12 + ox; px < 640 + ox; px += 48) { rect(nc, px, 91, 4, 14, '#2a2458'); rect(nc, px, 91, 1, 14, '#5a4e9c'); }
      for (const [cx0, cw] of [[90, 150], [430, 110]]) {
        const x = cx0 + ox;
        rect(nc, x, 81, cw, 7, '#e8e4f4'); rect(nc, x, 81, cw, 2, '#ffffff'); rect(nc, x + 6, 85, cw - 20, 2, '#8fd8f0');
        for (let k = 0; k < Math.floor(cw / 14); k++) rect(nc, x + 6 + k * 14, 83, 7, 3, '#2a2458');
        rect(nc, x + cw - 12, 82, 8, 4, '#8fd8f0'); rect(nc, x - 2, 82, 3, 4, '#ffb347');
      }
      // gate pylons on the ground
      for (let gx = 28 + ox; gx < 640 + ox; gx += 76) {
        rect(nc, gx, 94, 3, 12, '#3a3270'); rect(nc, gx - 3, 90, 9, 4, '#4a3e8a');
        for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2; rect(nc, Math.round(gx + Math.cos(a) * 6), Math.round(86 + Math.sin(a) * 3), 1, 1, k % 2 ? '#8fd8f0' : '#ffb347'); }
      }
    }
    return { far: far, near: near };
  }

  // ---------------- time travel eras ----------------
  // Each stage has four worlds: the PRESENT (its own art) plus PAST, GOOD
  // FUTURE and BAD FUTURE. Each era has its own sky and three skylines, so a
  // time jump swaps the whole view, not just the light. Stages are grouped by
  // the land they stand on: city, coast, desert and hills.
  const ERA_FAMILY = {
    tokyo: 'city', skyway: 'city', paradox: 'city',
    coast: 'coast', harbor: 'coast', stormcoast: 'coast',
    mesa: 'desert', ridge: 'hills'
  };
  function haloRings(c, cx, cy, r, col, n) {
    for (let k = 1; k <= (n || 2); k++) {
      const rr = r + k * 5;
      for (let a = 0; a < 96; a++) {
        const t = a / 96 * Math.PI * 2;
        if ((a + k) % 2 === 0) rect(c, Math.round(cx + Math.cos(t) * rr), Math.round(cy + Math.sin(t) * rr), 1, 1, col);
      }
    }
  }
  function rainbow(c, cx, cy, r) {
    const cols = ['#ff8a7a', '#ffc86a', '#ffe98a', '#8fe0a0', '#7ab8ff', '#a88aff'];
    for (let k = 0; k < cols.length; k++) {
      const rr = r - k * 2;
      for (let a = 0; a <= 70; a++) {
        const t = Math.PI + (a / 70) * Math.PI * 0.72;
        rect(c, Math.round(cx + Math.cos(t) * rr), Math.round(cy + Math.sin(t) * rr), k === 1 || k === 2 ? 2 : 1, 1, cols[k]);
      }
    }
  }
  function smokePlume(c, x, y, h, col, col2) {
    for (let i = 0; i < h; i++) {
      const t = i / h, wd = Math.round(3 + t * 16), off = Math.round(Math.sin(i * 0.22 + x) * (2 + t * 9));
      rect(c, x + off - (wd >> 1), y - i, wd, 1, i % 3 === 0 ? col2 : col);
    }
  }
  function flame(c, x, y, h) {
    for (let i = 0; i < h; i++) {
      const wd = Math.max(1, Math.round((h - i) * 0.6 + Math.sin(i * 1.7 + x) * 0.8));
      rect(c, x - (wd >> 1), y - i, wd, 1, i < h * 0.3 ? '#fff0a0' : i < h * 0.65 ? '#ffb347' : '#ff6a3a');
    }
  }
  function deadTree(c, x, base, h, col) {
    rect(c, x, base - h, 2, h, col);
    lineRects(c, x + 1, base - Math.round(h * 0.55), x - Math.round(h * 0.34), base - Math.round(h * 0.82), 8, col, 1);
    lineRects(c, x + 1, base - Math.round(h * 0.68), x + Math.round(h * 0.38), base - Math.round(h * 0.94), 8, col, 1);
  }
  function oldArcade(c, x0, x1, y, col, hi) {
    rect(c, x0, y, x1 - x0, 4, col); rect(c, x0, y, x1 - x0, 1, hi);
    for (let x = x0; x < x1; x += 18) { rect(c, x, y + 4, 5, 34, col); rect(c, x, y + 4, 1, 34, hi); }
  }
  function windmill(c, x, base, h, col, hi) {
    for (let k = 0; k < h; k++) { const wd = Math.max(3, Math.round(9 * (1 - k / h * 0.55))); rect(c, x - (wd >> 1), base - h + k, wd, 1, k < 2 ? hi : col); }
    const hy = base - h + 3;
    for (const q of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) lineRects(c, x, hy, x + q[0] * 9, hy + q[1] * 9, 10, hi, 2);
    rect(c, x - 1, hy - 1, 3, 3, hi);
  }
  function gable(c, x, y, w, h, wall, roof, win) {
    rect(c, x, y, w, h, wall); rect(c, x, y, w, 1, '#fff0d0');
    rect(c, x - 1, y - 2, w + 2, 2, roof); rect(c, x + 1, y - 4, w - 2, 2, roof);
    for (let wx = x + 3; wx < x + w - 3; wx += 6) rect(c, wx, y + 3, 3, 4, win);
  }
  function sailShip(c, x, y, s, col, hi, sail) {
    const bw = Math.round(36 * s);
    rect(c, x, y, bw, Math.round(6 * s), col); rect(c, x, y, bw, 1, hi); rect(c, x - 3, y - 2, bw + 6, 2, col);
    for (const mx of [10, 20, 29]) {
      const mh = Math.round((mx === 20 ? 28 : 20) * s), sx = x + Math.round(mx * s);
      rect(c, sx, y - mh, 1, mh, col);
      for (let k = 0; k < 3; k++) rect(c, sx + 1, y - mh + Math.round(2 + k * mh * 0.26), Math.round((mx === 20 ? 10 : 7) * s), Math.round(mh * 0.2), sail);
    }
    rect(c, x + Math.round(20 * s), y - Math.round(33 * s), 2, 2, '#ffd88a');
  }
  function stepTemple(c, x, base, w, col, hi, shade) {
    let ww = w, y = base;
    for (let k = 0; k < 5; k++) {
      const hh = Math.max(4, Math.round(w * 0.16));
      rect(c, x - (ww >> 1), y - hh, ww, hh, k % 2 ? col : shade); rect(c, x - (ww >> 1), y - hh, ww, 1, hi);
      for (let sx = x - (ww >> 1) + 4; sx < x + (ww >> 1) - 3; sx += 7) rect(c, sx, y - hh + 2, 2, 2, '#3a2a2c');
      y -= hh; ww = Math.max(8, Math.round(ww * 0.8));
    }
    rect(c, x - 4, y - 7, 8, 7, hi); rect(c, x - 2, y - 5, 4, 5, shade);
  }
  function giantTree(c, x, base, h, col, hi, trunk) {
    rect(c, x - 2, base - Math.round(h * 0.55), 5, Math.round(h * 0.55), trunk); rect(c, x - 2, base - Math.round(h * 0.55), 1, Math.round(h * 0.55), hi);
    const r = Math.round(h * 0.3), ty = base - Math.round(h * 0.72);
    disc(c, x, ty, r, col); disc(c, x - Math.round(r * 0.6), base - Math.round(h * 0.62), Math.round(r * 0.7), col); disc(c, x + Math.round(r * 0.6), base - Math.round(h * 0.62), Math.round(r * 0.7), col);
    disc(c, x - Math.round(r * 0.25), ty - Math.round(r * 0.25), Math.round(r * 0.62), hi); disc(c, x + Math.round(r * 0.4), ty + Math.round(r * 0.1), Math.round(r * 0.4), hi);
  }
  function derrick(c, x, base, h, col, hi) {
    for (let k = 0; k < h; k++) { const hw = Math.round(2 + (1 - k / h) * 7); rect(c, x - hw, base - k, 2, 1, col); rect(c, x + hw - 2, base - k, 2, 1, col); if (k % 6 === 0) rect(c, x - hw, base - k, hw * 2, 1, hi); }
    lineRects(c, x - 9, base - 4, x + 9, base - h + 4, 14, col, 1); lineRects(c, x + 9, base - 4, x - 9, base - h + 4, 14, col, 1);
    rect(c, x - 1, base - h - 4, 2, 6, col);
  }
  function wreckShip(c, x, y, s, col, hi, rust) {
    const bw = Math.round(48 * s), bh = Math.round(9 * s);
    rect(c, x, y, bw, bh, col); rect(c, x - 4, y - 2, bw + 8, 2, hi);
    rect(c, x + Math.round(8 * s), y - Math.round(12 * s), Math.round(16 * s), Math.round(12 * s), col); rect(c, x + Math.round(8 * s), y - Math.round(12 * s), Math.round(16 * s), 2, hi);
    for (let k = 0; k < 4; k++) rect(c, x + Math.round((12 + k * 4) * s), y - Math.round(9 * s), Math.round(2 * s), Math.round(3 * s), k % 2 ? '#ffb056' : '#141018');
    rect(c, x + Math.round(10 * s), y - Math.round(22 * s), Math.round(2 * s) + 1, Math.round(10 * s), col); rect(c, x + Math.round(22 * s), y - Math.round(20 * s), Math.round(2 * s) + 1, Math.round(8 * s), col);
    for (let k = 0; k < 6; k++) rect(c, x + Math.round((4 + k * 7) * s), y + Math.round((1 + (k % 3) * 2) * s), 4, 2, rust);
  }

  // PAST sky: a golden age. Warm rose and amber bands, a huge banded sun low
  // over the land and long quiet clouds.
  function eraPastSky(fam) {
    const [sky, c] = mk(W, 180);
    if (fam === 'coast') {
      makeSkyBands(c, [['#2f4a78', 14], ['#48648e', 28], ['#7a86a0', 42], ['#b89c90', 56], ['#e6bc7c', 70], ['#f8d488', 82], ['#ffe6a8', 92]], 88);
      sunRays(c, 96, 58, 24, 120, 88, '#fff0c0', 8); sunCut(c, 96, 58, 22, ['#fffbe6', '#fff2bc', '#ffe08a', '#ffc468'], 90);
      c.fillStyle = '#2a7a80'; c.fillRect(0, 86, W, 94);
      for (let y = 90; y < 180; y += 4) rect(c, 0, y, W, 1, y % 8 === 0 ? '#237076' : '#36909a');
      const rr = rng(3101);
      for (let y = 88; y < 156; y += 3) { const t = (y - 88) / 68, wd = 6 + t * 26, off = Math.floor((rr() - 0.5) * 10); rect(c, 96 - wd / 2 + off, y, wd, 1, t < 0.5 ? '#ffe0a0' : '#f4b070'); }
      cloud(c, 20, 20, 80, '#ffe8c8', '#e6b890', '#a87c88'); cloud(c, 200, 28, 64, '#ffe4c0', '#e0b088', '#a47884'); cloud(c, 130, 50, 44, '#ffdcb0', '#d8a480', '#9a7080');
    } else if (fam === 'desert') {
      makeSkyBands(c, [['#5a3a66', 12], ['#8a4a62', 26], ['#c0604e', 42], ['#e8884c', 58], ['#f8b25c', 74], ['#ffd684', 88]], 96);
      sunCut(c, 226, 60, 26, ['#fffce0', '#fff0b0', '#ffd67a', '#ffb258'], 96);
      cloud(c, 24, 26, 76, '#ffd2a0', '#e2866a', '#8a4a6c'); cloud(c, 140, 42, 56, '#ffca96', '#d87c68', '#82466a');
      c.fillStyle = '#b86a44'; c.fillRect(0, 96, W, 84);
    } else if (fam === 'hills') {
      makeSkyBands(c, [['#33507e', 14], ['#4e6e98', 30], ['#7e96b0', 46], ['#b8b8a8', 60], ['#e8cc8c', 74], ['#f8dc94', 88], ['#ffeab0', 96]], 94);
      sunRays(c, 78, 56, 18, 108, 94, '#fff0c4', 8); sunCut(c, 78, 56, 20, ['#fffce8', '#fff2bc', '#ffe08a', '#ffc468'], 96);
      cloud(c, 150, 20, 84, '#fff6e0', '#ecd4b8', '#b09a9c'); cloud(c, 40, 40, 56, '#fff4dc', '#e4ccb0', '#a89298');
      c.fillStyle = '#a8863e'; c.fillRect(0, 96, W, 84);
    } else {
      makeSkyBands(c, [['#3e2c5e', 14], ['#64406a', 28], ['#95526a', 42], ['#c06a60', 56], ['#e48a56', 70], ['#f6ae60', 82], ['#ffd084', 92]], 97);
      sunRays(c, 64, 44, 18, 96, 95, '#ffe2b0', 8); sunCut(c, 64, 44, 20, ['#fffce6', '#fff2bc', '#ffe08a', '#ffb660'], 96);
      cloud(c, 96, 22, 80, '#ffd4a8', '#e08c74', '#86486a'); cloud(c, 210, 36, 62, '#ffcc9c', '#d87e6c', '#7e4466'); cloud(c, 14, 58, 48, '#ffc694', '#cc7666', '#7a4064');
      for (const b of [[130, 26], [142, 20], [252, 44], [264, 38], [180, 60]]) { rect(c, b[0] - 2, b[1], 2, 1, '#4a3048'); rect(c, b[0], b[1] - 1, 1, 1, '#4a3048'); rect(c, b[0] + 1, b[1], 2, 1, '#4a3048'); }
      c.fillStyle = '#7a6a4e'; c.fillRect(0, 96, W, 84);
    }
    return sky;
  }
  // GOOD FUTURE sky: a clean bright utopia. Azure to mint bands, a white sun
  // with halo rings, bright clouds and (on the wilder lands) a rainbow.
  function eraGoodSky(fam) {
    const [sky, c] = mk(W, 180);
    if (fam === 'coast') {
      makeSkyBands(c, [['#1f6ec0', 14], ['#2e88d0', 28], ['#4aa4de', 42], ['#74c0e8', 56], ['#a2dcee', 70], ['#c8eeec', 82], ['#e8f8e4', 92]], 88);
      haloRings(c, 250, 34, 15, '#fff2b0', 2); sunCut(c, 250, 34, 14, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 88);
      cloud(c, 26, 20, 82, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(c, 150, 36, 60, '#ffffff', '#e6f4fa', '#aed6e8'); cloud(c, 270, 54, 50, '#ffffff', '#dcf0f8', '#a4cee4');
      c.fillStyle = '#2aa8bc'; c.fillRect(0, 86, W, 94);
      for (let y = 90; y < 180; y += 4) rect(c, 0, y, W, 1, y % 8 === 0 ? '#2398ae' : '#40bccc');
      for (let i = 0; i < 60; i++) { const x = (i * 53 + 11) % W, y = 90 + ((i * 37) % 80); rect(c, x, y, 2 + (i % 3), 1, '#d0f4f4'); }
      rainbow(c, 60, 86, 60);
    } else if (fam === 'desert') {
      makeSkyBands(c, [['#1f78c0', 14], ['#2e90d0', 28], ['#4aa8dc', 44], ['#74c2e4', 58], ['#a2daea', 72], ['#c8ece2', 84], ['#e4f6d8', 94]], 94);
      haloRings(c, 244, 36, 14, '#fff2b0', 2); sunCut(c, 244, 36, 13, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 94);
      cloud(c, 30, 22, 78, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(c, 140, 40, 56, '#ffffff', '#e6f4fa', '#aed6e8');
      c.fillStyle = '#d8b46a'; c.fillRect(0, 94, W, 86);
    } else if (fam === 'hills') {
      makeSkyBands(c, [['#1c6ab8', 14], ['#2e84cc', 30], ['#54a2da', 46], ['#86c2e6', 62], ['#b4dcee', 76], ['#d6f0ec', 88], ['#eefae2', 96]], 94);
      haloRings(c, 76, 40, 15, '#fff2b0', 2); sunCut(c, 76, 40, 14, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 96);
      cloud(c, 120, 22, 86, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(c, 224, 38, 62, '#ffffff', '#e6f4fa', '#aed6e8'); cloud(c, 16, 52, 48, '#ffffff', '#dcf0f8', '#a4cee4');
      c.fillStyle = '#62b060'; c.fillRect(0, 96, W, 84);
      rainbow(c, 240, 94, 74);
    } else {
      makeSkyBands(c, [['#1e6abe', 14], ['#2e88d2', 30], ['#50a6de', 46], ['#80c6ea', 62], ['#aedeef', 76], ['#d0f0ee', 88], ['#ecfaec', 97]], 97);
      haloRings(c, 252, 30, 14, '#fff2b0', 2); sunCut(c, 252, 30, 13, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 95);
      cloud(c, 30, 24, 84, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(c, 136, 42, 62, '#ffffff', '#e6f4fa', '#aed6e8'); cloud(c, 230, 58, 56, '#ffffff', '#dcf0f8', '#a4cee4'); cloud(c, 8, 62, 44, '#ffffff', '#d8eef8', '#a0cce4');
      for (const b of [[120, 34], [132, 28], [200, 52], [212, 46], [270, 30]]) { rect(c, b[0] - 2, b[1], 2, 1, '#ffffff'); rect(c, b[0], b[1] - 1, 1, 1, '#ffffff'); rect(c, b[0] + 1, b[1], 2, 1, '#ffffff'); }
      c.fillStyle = '#5eb068'; c.fillRect(0, 96, W, 84);
      rainbow(c, 44, 96, 58);
    }
    return sky;
  }
  // BAD FUTURE sky: a burnt industrial haze. Charcoal to rust bands, an eclipsed
  // sun with a glowing rim, heavy smoke clouds and smog over the land.
  function eraBadSky(fam) {
    const [sky, c] = mk(W, 180);
    const eclipse = (cx, cy, r) => {
      for (let dy = -r - 4; dy <= r + 4; dy++) for (let dx = -r - 4; dx <= r + 4; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 <= (r + 3) * (r + 3) && d2 > r * r) rect(c, cx + dx, cy + dy, 1, 1, d2 > (r + 2) * (r + 2) ? '#ff9a4a' : '#ffd070');
      }
      disc(c, cx, cy, r, '#1a1016');
    };
    if (fam === 'coast') {
      makeSkyBands(c, [['#1c1418', 12], ['#2c1c20', 26], ['#44241f', 40], ['#5e2e20', 54], ['#7c3c26', 68], ['#9a4c2a', 80], ['#b65e30', 90]], 88);
      eclipse(104, 52, 16);
      cloud(c, 20, 30, 84, '#6a3a2c', '#46241e', '#261418'); cloud(c, 190, 22, 74, '#62362a', '#40201c', '#221216'); cloud(c, 120, 56, 54, '#74402e', '#4c2820', '#28161a');
      c.fillStyle = '#3c4a42'; c.fillRect(0, 86, W, 94);
      for (let y = 90; y < 180; y += 4) rect(c, 0, y, W, 1, y % 8 === 0 ? '#313c36' : '#48584c');
      for (let i = 0; i < 26; i++) { const x = (i * 67 + 13) % W, y = 90 + ((i * 41) % 70), wd = 6 + (i % 5) * 5; rect(c, x, y, wd, 1, i % 3 === 0 ? '#8a6a4a' : '#28302c'); }
    } else if (fam === 'desert') {
      makeSkyBands(c, [['#221418', 12], ['#3a1e1c', 26], ['#5a2a1e', 40], ['#7e3a22', 54], ['#a04c28', 68], ['#c0602e', 82], ['#d87c3c', 92]], 95);
      eclipse(230, 58, 18);
      cloud(c, 24, 26, 76, '#7a402c', '#52281e', '#2c1618'); cloud(c, 140, 42, 56, '#6e3a2a', '#4a241c', '#281418');
      c.fillStyle = '#6a4030'; c.fillRect(0, 95, W, 85);
      for (let i = 0; i < 22; i++) { const x = (i * 59 + 7) % W, y = 100 + ((i * 43) % 70); rect(c, x, y, 6 + (i % 4) * 4, 1, i % 2 ? '#4a2c24' : '#84523a'); }
    } else if (fam === 'hills') {
      makeSkyBands(c, [['#181418', 12], ['#28201e', 28], ['#3e2c24', 44], ['#58382a', 60], ['#744630', 76], ['#8e5636', 88], ['#a86840', 96]], 94);
      eclipse(90, 44, 15);
      cloud(c, 130, 20, 86, '#5a3c2e', '#3c261e', '#221416'); cloud(c, 200, 48, 62, '#64402e', '#44281e', '#261618');
      c.fillStyle = '#4e4030'; c.fillRect(0, 96, W, 84);
    } else {
      makeSkyBands(c, [['#161218', 12], ['#241a1e', 26], ['#38221e', 40], ['#522c20', 54], ['#6e3a24', 68], ['#8a4828', 80], ['#a65a30', 90]], 97);
      eclipse(88, 42, 17);
      cloud(c, 100, 24, 84, '#5e382c', '#3e241e', '#221418'); cloud(c, 212, 40, 64, '#683c2c', '#44261e', '#241418'); cloud(c, 10, 60, 50, '#58342a', '#3a221c', '#201216');
      for (let sx = 20; sx < W; sx += 58) smokePlume(c, sx, 100, 34 + (sx % 3) * 12, '#3a2a2a', '#4c3630');
      c.fillStyle = '#3a3030'; c.fillRect(0, 96, W, 84);
    }
    return sky;
  }

  // PAST skylines: the old world. Low gabled towns, stone arcades, windmills,
  // cathedrals, sailing ships, step temples, stone circles and giant trees.
  function eraPastView(fam, v) {
    const seed = 2100 + v * 317 + (fam === 'city' ? 11 : fam === 'coast' ? 23 : fam === 'desert' ? 37 : 53);
    if (fam === 'desert') {
      const far = slabPano(640, 98, seed, {
        count: 14, minW: 18, maxW: 40, minH: 10, maxH: 30,
        baseCols: ['#b06a4c', '#a25c44', '#bc7650', '#96543e'], edgeCols: ['#f0b47a', '#e8a066', '#ffc88a'],
        winCols: ['#ffe0a0', '#ffd27a'], darkWinCols: ['#6a3a30', '#5a302a'],
        winChance: 0.16, winW: 2, winH: 2, gapX: 4, gapY: 4, spireChance: 0.05, tierChance: 0.15
      });
      const fc = far.getContext('2d');
      for (const ox of [-640, 0, 640]) {
        if (v === 0) {
          stepTemple(fc, 170 + ox, 98, 110, '#d09a62', '#ffd08a', '#a86a44');
          stepTemple(fc, 470 + ox, 98, 70, '#c88e5a', '#f8c482', '#9c6040');
          for (let x = 300 + ox; x < 420 + ox; x += 16) { rect(fc, x, 68, 5, 30, '#c89a6a'); rect(fc, x, 66, 7, 3, '#f4c888'); rect(fc, x, 68, 2, 30, '#ecc088'); }
          rect(fc, 296 + ox, 62, 128, 4, '#b8805a'); rect(fc, 296 + ox, 62, 128, 1, '#f4c888');
        } else if (v === 1) {
          for (const q of [[60, 90, 22], [200, 120, 34], [390, 100, 26], [540, 80, 20]]) {
            const x = q[0] + ox, pw = q[1], ph = q[2];
            rect(fc, x, 98 - ph, pw, ph, '#b8704a'); rect(fc, x, 98 - ph, pw, 2, '#f0b47a');
            for (let k = 0; k < 5; k++) rect(fc, Math.round(x + 6 + k * ((pw - 16) / 4)), 98 - ph + 6 + (k % 2) * 6, 8, 8, '#5a3228');
            for (let k = 0; k < 4; k++) rect(fc, Math.round(x + 10 + k * ((pw - 20) / 3)), 98 - ph + 8, 2, 2, '#ffe0a0');
          }
          for (const tx of [340, 520]) { const x = tx + ox; rect(fc, x, 46, 12, 52, '#a25c44'); rect(fc, x, 46, 2, 52, '#f0b47a'); rect(fc, x - 3, 42, 18, 5, '#d09a62'); rect(fc, x - 1, 36, 14, 6, '#c88e5a'); rect(fc, x + 3, 50, 5, 6, '#4a2a26'); rect(fc, x + 3, 50, 5, 1, '#ffe0a0'); }
        } else {
          cragFn(fc, 40 + ox, 98, 120, 30, '#a8604a', '#e8a46c', '#84423a');
          cragFn(fc, 480 + ox, 98, 130, 34, '#a25a46', '#e69e68', '#7e3e38');
          oldArcade(fc, 150 + ox, 490 + ox, 66, '#c08a60', '#f0c088');
          rect(fc, 150 + ox, 64, 340, 2, '#e0aa70');
        }
      }
      const near = slabPano(640, 104, seed + 5, {
        count: 13, minW: 22, maxW: 46, minH: 5, maxH: 14,
        baseCols: ['#a8684a', '#9a5c42', '#b47250', '#8e5440'], edgeCols: ['#e0a470', '#f0b880'],
        winCols: ['#ffe0a0', '#ffd27a'], darkWinCols: ['#5a342c'],
        winChance: 0.3, winW: 3, winH: 2, gapX: 3, gapY: 3, spireChance: 0.1, tierChance: 0.2
      });
      const nc = near.getContext('2d');
      for (const ox of [-640, 0, 640]) {
        for (let i = 0; i < 9; i++) {
          const x = 24 + i * 70 + ((i * 13) % 17) + ox, base = 98 + (i % 2);
          cactus(nc, x, base, 12 + (i % 3) * 4, '#4e7a4c', '#7aa062');
          if (i % 3 === 0) { rect(nc, x + 16, base - 10, 18, 10, '#c89468'); rect(nc, x + 14, base - 13, 22, 3, '#8a4e3a'); rect(nc, x + 21, base - 8, 4, 8, '#4a2e28'); }
        }
      }
      return { far: far, near: near };
    }
    if (fam === 'hills') {
      const far = mk(640, 180), fc = far[1];
      hills(fc, 98, seed, 30, '#6a7a8a', '#a8b0a8');
      hills(fc, 99, seed + 7, 22, '#8a8458', '#c8b07a');
      for (let i = 0; i < 14; i++) { const x = 12 + i * 46 + ((i * 19) % 23); giantTree(fc, x, 99, 40 + (i % 4) * 9, '#3a5a44', '#5a7a54', '#4a3626'); }
      for (const ox of [-640, 0, 640]) {
        if (v === 0) { for (let k = 0; k < 9; k++) { const x = 250 + ox + k * 13; rect(fc, x, 78 - (k % 2) * 3, 7, 20, '#8a8a82'); rect(fc, x, 78 - (k % 2) * 3, 2, 20, '#b8b8aa'); rect(fc, x - 1, 76 - (k % 2) * 3, 9, 2, '#c8c8b8'); } }
        else if (v === 1) { rect(fc, 230 + ox, 76, 120, 22, '#7a5a3c'); rect(fc, 230 + ox, 72, 120, 5, '#a8804e'); rect(fc, 230 + ox, 72, 120, 1, '#d8b070'); for (let k = 0; k < 6; k++) rect(fc, 240 + k * 18 + ox, 80, 4, 18, '#4a3424'); rect(fc, 244 + ox, 68, 92, 4, '#c89a5c'); }
        else { for (let k = 0; k < 5; k++) cactus(fc, 160 + k * 60 + ox, 99, 16 + (k % 2) * 6, '#3a5a44', '#5a7a54'); rect(fc, 300 + ox, 70, 90, 28, '#8a684a'); rect(fc, 300 + ox, 66, 90, 5, '#b08a5c'); rect(fc, 330 + ox, 80, 12, 18, '#3a281e'); rect(fc, 350 + ox, 80, 12, 18, '#3a281e'); }
      }
      const near = mk(640, 180), nc = near[1];
      hills(nc, 106, seed + 13, 14, '#6e7a46', '#c0a860');
      treeLine(nc, 640, 99, seed + 17, ['#1e4434', '#2a5a40', '#3a7448']);
      for (let i = 0; i < 9; i++) { const x = 26 + i * 72 + ((i * 11) % 17), base = 100 + (i % 3); giantTree(nc, x, base, 34 + (i % 3) * 8, '#24503a', '#427a4e', '#4a3626'); }
      for (const ox of [-640, 0, 640]) {
        const x = 310 + ox;
        if (v === 1) { rect(nc, x, 88, 32, 12, '#8a6a4c'); rect(nc, x - 3, 83, 38, 5, '#5a3e2a'); rect(nc, x - 3, 83, 38, 1, '#9a7448'); rect(nc, x + 7, 91, 5, 6, '#3a2c22'); rect(nc, x + 20, 91, 5, 6, '#3a2c22'); rect(nc, x + 26, 76, 10, 10, '#6a5a44'); disc(nc, x + 31, 81, 4, '#a8804e'); }
        else { for (let k = 0; k < 6; k++) { const wx = 200 + k * 30 + ox; rect(nc, wx, 86 - (k % 2) * 2, 8, 16, '#8a8478'); rect(nc, wx, 86 - (k % 2) * 2, 2, 16, '#b8b0a0'); } rect(nc, 196 + ox, 84, 180, 2, '#b8b0a0'); }
      }
      return { far: far[0], near: near[0] };
    }
    if (fam === 'coast') {
      const far = mk(640, 180), fc = far[1];
      for (let x = 0; x < 640; x++) {
        const u = (x / 640) * Math.PI * 2, h = 5 + 5 * Math.sin(u * 2 + 1.4) + 3 * Math.sin(u * 5 + 0.8) + 1.5 * Math.sin(u * 9);
        for (const ox of [-640, 0, 640]) { rect(fc, x + ox, 92 - h, 1, h + 10, '#5a5a6a'); rect(fc, x + ox, 92 - h, 1, 1, '#9a8a88'); }
      }
      for (const ox of [-640, 0, 640]) {
        for (const q of [[80, 16, 20], [110, 10, 12], [300, 20, 26], [540, 14, 16]]) {
          const x = q[0] + ox, sw = q[1], sh = q[2];
          for (let k = 0; k < sh; k++) { const wd = Math.round(sw * (0.55 + 0.45 * Math.sin((k / sh) * Math.PI))); rect(fc, x - (wd >> 1), 97 - k, wd, 1, k > sh - 4 ? '#c89a64' : '#6e5a5a'); rect(fc, x - (wd >> 1), 97 - k, Math.max(1, wd >> 2), 1, '#9a8276'); }
          rect(fc, x - 4, 96, sw + 6, 2, '#d8d0c0'); rect(fc, x - 8, 99, sw + 14, 1, '#b8c0bc');
        }
        if (v === 0) { sailShip(fc, 180 + ox, 93, 1.15, '#4a3c3a', '#8a6a4e', '#f2e2c0'); sailShip(fc, 420 + ox, 95, 0.8, '#4a3c3a', '#8a6a4e', '#ead4b0'); }
        else if (v === 1) {
          const lx = 150 + ox; rect(fc, lx - 6, 56, 12, 40, '#c8bca8'); rect(fc, lx - 6, 56, 3, 40, '#efe6d0'); rect(fc, lx - 8, 52, 16, 4, '#7a6a5a'); rect(fc, lx - 4, 46, 8, 6, '#ffe0a0'); rect(fc, lx - 5, 44, 10, 2, '#7a6a5a'); rect(fc, lx - 1, 40, 2, 4, '#7a6a5a');
          sailShip(fc, 360 + ox, 94, 1.0, '#4a3c3a', '#8a6a4e', '#f2e2c0');
        } else { sailShip(fc, 90 + ox, 94, 0.9, '#4a3c3a', '#8a6a4e', '#f2e2c0'); sailShip(fc, 330 + ox, 92, 1.2, '#4a3c3a', '#8a6a4e', '#efe0bc'); sailShip(fc, 520 + ox, 96, 0.7, '#4a3c3a', '#8a6a4e', '#ead4b0'); }
      }
      const near = mk(640, 180), nc = near[1];
      hills(nc, 104, seed + 3, 7, '#8a7a52', '#c8ae78');
      const rn = rng(seed + 9);
      for (let i = 0; i < 16; i++) {
        const x = Math.floor(rn() * 640), base = 93 + Math.floor(rn() * 4);
        for (const ox of [-640, 0, 640]) {
          rect(nc, x + ox, base - 16, 2, 16, '#5a4630');
          for (let k = 0; k < 6; k++) { const a = Math.PI + k / 5 * Math.PI; lineRects(nc, x + 1 + ox, base - 16, x + 1 + Math.cos(a) * 12 + ox, base - 16 + Math.sin(a) * 7, 8, '#3a6444', 1); }
        }
      }
      for (const ox of [-640, 0, 640]) {
        for (let i = 0; i < 5; i++) { const x = 24 + i * 124 + ((i * 29) % 31) + ox; rect(nc, x, 86, 28, 14, '#d0b48c'); rect(nc, x - 2, 82, 32, 4, '#9a5a3e'); rect(nc, x - 2, 82, 32, 1, '#d08860'); rect(nc, x + 5, 91, 5, 7, '#4a4a52'); rect(nc, x + 17, 91, 5, 7, '#4a4a52'); rect(nc, x + 2, 97, 24, 2, '#8a7458'); }
        if (v !== 1) { for (let px = 60 + ox; px < 240 + ox; px += 22) rect(nc, px, 96, 3, 10, '#4a3a2a'); rect(nc, 60 + ox, 94, 180, 2, '#7a5c3c'); rect(nc, 60 + ox, 94, 180, 1, '#b08a5a'); }
      }
      return { far: far[0], near: near[0] };
    }
    // city (old world)
    const far = slabPano(640, 98, seed, {
      count: 24, minW: 14, maxW: 32, minH: 12, maxH: 44,
      baseCols: ['#8a6f58', '#9a7a5c', '#7c6454', '#a4866a', '#6f5b50', '#b09070'],
      edgeCols: ['#d8b88c', '#c8a67c', '#b8946c', '#e8c89c'],
      winCols: ['#ffd88a', '#ffe6a8', '#f4b860'], darkWinCols: ['#4a3a34', '#3c2e2c', '#54423a'],
      winChance: 0.22, winW: 2, winH: 3, gapX: 3, gapY: 2, spireChance: 0.12, tierChance: 0.2, roofLights: '#ffd88a'
    });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      if (v === 0) {
        oldArcade(fc, 40 + ox, 360 + ox, 62, '#b89470', '#e4c08c');
        oldArcade(fc, 400 + ox, 640 + ox, 70, '#a88868', '#d8b684');
        windmill(fc, 120 + ox, 98, 44, '#c8b498', '#8a6a52');
        windmill(fc, 470 + ox, 98, 52, '#c0ac90', '#8a6a52');
      } else if (v === 1) {
        const x = 240 + ox;
        rect(fc, x, 62, 90, 36, '#b89a78'); rect(fc, x, 62, 90, 2, '#e8c898'); rect(fc, x + 14, 70, 62, 28, '#a88a6c');
        rect(fc, x + 6, 40, 16, 58, '#c8aa84'); rect(fc, x + 68, 40, 16, 58, '#c8aa84'); rect(fc, x + 6, 40, 4, 58, '#ecd0a0'); rect(fc, x + 68, 40, 4, 58, '#ecd0a0');
        for (let k = 0; k < 4; k++) { rect(fc, x + 10, 40 - k * 4 - 4, 8, 4, '#8a6a52'); rect(fc, x + 72, 40 - k * 4 - 4, 8, 4, '#8a6a52'); }
        rect(fc, x + 13, 12, 2, 16, '#8a6a52'); rect(fc, x + 75, 12, 2, 16, '#8a6a52');
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI; rect(fc, Math.round(x + 45 + Math.cos(a) * 20), Math.round(58 - Math.abs(Math.sin(a)) * 20), 1, 1, '#e8c898'); }
        rect(fc, x + 42, 28, 6, 12, '#a8805a'); rect(fc, x + 44, 22, 2, 7, '#e8c898');
        disc(fc, x + 45, 72, 8, '#ffe0a0'); disc(fc, x + 45, 72, 6, '#3a2c2c'); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; lineRects(fc, x + 45, 72, x + 45 + Math.cos(a) * 6, 72 + Math.sin(a) * 6, 6, '#ffe0a0', 1); }
        rect(fc, x + 38, 86, 14, 12, '#2c2222'); for (let wx = x + 10; wx < x + 30; wx += 8) rect(fc, wx, 84, 4, 8, '#4a362c'); for (let wx = x + 58; wx < x + 80; wx += 8) rect(fc, wx, 84, 4, 8, '#4a362c');
        for (let i = 0; i < 7; i++) { const hx = 20 + i * 30 + ((i * 7) % 9) + ox; gable(fc, hx, 86 + (i % 2) * 2, 20, 12, i % 2 ? '#c8a880' : '#b89674', '#8a4e3a', '#ffd88a'); }
      } else {
        oldArcade(fc, 20 + ox, 300 + ox, 68, '#a88868', '#d8b684');
        const tx = 420 + ox;
        rect(fc, tx - 14, 44, 28, 54, '#b89878'); rect(fc, tx - 14, 44, 4, 54, '#e8c898'); rect(fc, tx + 10, 44, 4, 54, '#7a604c');
        for (let k = 0; k < 4; k++) rect(fc, tx - 14 + k * 8, 39, 5, 5, '#c8aa84');
        for (let wy = 52; wy < 90; wy += 11) rect(fc, tx - 3, wy, 5, 6, '#3a2c2c');
        rect(fc, tx - 1, 28, 2, 11, '#7a604c'); rect(fc, tx - 4, 30, 8, 2, '#7a604c');
        rect(fc, 40 + ox, 80, 300, 18, '#9a8064'); rect(fc, 40 + ox, 80, 300, 2, '#d8b684');
        sailShip(fc, 120 + ox, 76, 0.7, '#5a4436', '#9a7a56', '#f0e0c0');
      }
    }
    const near = slabPano(640, 103, seed + 5, {
      count: 15, minW: 20, maxW: 42, minH: 6, maxH: 17,
      baseCols: ['#6a5544', '#7a6250', '#5c4a3e', '#8a7058'], edgeCols: ['#c89a64', '#a87850', '#e0b070'],
      winCols: ['#ffd88a', '#ffc86a'], darkWinCols: ['#3a2c28', '#463430'],
      winChance: 0.3, winW: 3, winH: 2, gapX: 3, gapY: 3, spireChance: 0.1, tierChance: 0.2, roofLights: '#ffd88a'
    });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (let i = 0; i < 8; i++) { const x = 22 + i * 78 + ((i * 17) % 23); gable(nc, x + ox, 88 + (i % 2) * 2, 34, 14, i % 3 === 0 ? '#c0a480' : i % 3 === 1 ? '#b08e6e' : '#c8ac88', i % 2 ? '#8a4e3a' : '#7a4434', '#ffe0a0'); }
      for (let lx = 30 + ox; lx < 640 + ox; lx += 64) { rect(nc, lx, 84, 2, 18, '#3a3028'); rect(nc, lx - 2, 82, 6, 3, '#4a3c2e'); rect(nc, lx - 1, 83, 4, 2, '#ffe0a0'); }
    }
    return { far: far, near: near };
  }
  // Local name for the rock mesa helper defined below (hoisted in the IIFE).
  function cragFn(c, x, base, w, h, col, hi, shade) { crag(c, x, base, w, h, col, hi, shade); }

  // GOOD FUTURE skylines: pearl-white towers with cyan glass, rooftop gardens,
  // floating rings and sky bridges over green parks and clean water.
  function eraGoodView(fam, v) {
    const seed = 5100 + v * 331 + (fam === 'city' ? 13 : fam === 'coast' ? 29 : fam === 'desert' ? 41 : 59);
    if (fam === 'city') {
      const far = slabPano(640, 99, seed, {
        count: 22, minW: 12, maxW: 28, minH: 24, maxH: 78,
        baseCols: ['#e4f2f8', '#d2e8f2', '#f2fafc', '#c2e0ee', '#dceef2', '#ffffff'],
        edgeCols: ['#ffffff', '#a8dcea', '#8cd0e4', '#ffffff'],
        winCols: ['#4ad8ec', '#8ceaf8', '#ffffff', '#ffe89a', '#5fe0b0'], darkWinCols: ['#8cc4d8', '#7ab8d0', '#6aacc8'],
        winChance: 0.55, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.5, tierChance: 0.5, roofLights: '#5fe0b0'
      });
      const fc = far.getContext('2d');
      for (const ox of [-640, 0, 640]) {
        for (const q of [[84, 66], [214, 82], [344, 60], [470, 76], [580, 54]]) {
          const x = q[0] + ox, top = 99 - q[1];
          for (let k = 0; k < q[1]; k++) { const wd = Math.max(1, Math.round((1 - k / q[1]) * 7 + 1)); rect(fc, x - wd, top + k, wd * 2, 1, k % 6 === 0 ? '#4ad8ec' : (k % 2 ? '#eaf6fb' : '#cfe8f2')); rect(fc, x - wd, top + k, 1, 1, '#ffffff'); }
          rect(fc, x - 1, top - 10, 2, 11, '#ffffff'); rect(fc, x - 1, top - 11, 2, 2, '#5fe0f0');
          for (let ty = top + 14; ty < 94; ty += 12) rect(fc, x - 5, ty, 11, 2, '#6fcf8a');
        }
        // floating sky rings with hanging gardens
        for (const q of [[150, 44, 12], [290, 34, 10], [410, 48, 13], [530, 38, 9]]) {
          const x = q[0] + ox, gy = q[1], gr = q[2];
          rect(fc, x - 3, gy + 2, 6, 5, '#ffffff'); rect(fc, x - 2, gy + 1, 4, 1, '#bfeaf4'); rect(fc, x - 4, gy - 1, 9, 2, '#5fd0e8');
          rect(fc, x - 2, gy + 7, 4, 2, '#6fcf8a');
          for (let k = 0; k <= 36; k++) { const a = k / 36 * Math.PI * 2; rect(fc, Math.round(x + Math.cos(a) * (gr + 4)), Math.round(gy + Math.sin(a) * 3), 1, 1, k % 3 === 0 ? '#ffffff' : '#7fe0f0'); }
        }
        // sky bridge at the upper storeys
        rect(fc, 60 + ox, 62, 190, 2, '#eaf6fb'); rect(fc, 60 + ox, 62, 190, 1, '#ffffff'); for (let k = 0; k < 9; k++) rect(fc, 76 + k * 20 + ox, 64, 2, 6, '#a8dce8');
      }
      const near = slabPano(640, 104, seed + 5, {
        count: 15, minW: 22, maxW: 46, minH: 6, maxH: 18,
        baseCols: ['#f2fafc', '#e2f2f8', '#d2eaf4', '#ffffff'], edgeCols: ['#8cd8ea', '#5fd0e8', '#b8eaf2'],
        winCols: ['#4ad8ec', '#8ceaf8', '#ffe89a'], darkWinCols: ['#8cc4d8', '#7ab8d0'],
        winChance: 0.5, winW: 3, winH: 2, gapX: 3, gapY: 3, spireChance: 0.2, tierChance: 0.2, roofLights: '#5fe0b0'
      });
      const nc = near.getContext('2d');
      for (const ox of [-640, 0, 640]) {
        for (let i = 0; i < 20; i++) {
          const tx = 8 + i * 32 + ox, gy = 88 + (i % 3);
          rect(nc, tx, gy, 20, 16, i % 2 ? '#5cc878' : '#4ab86a'); rect(nc, tx, gy, 20, 2, '#8fe0a0');
          rect(nc, tx + 8, gy - 12, 3, 12, '#a8784c'); disc(nc, tx + 10, gy - 14, 7, '#3fae62'); disc(nc, tx + 12, gy - 16, 4, '#6fd088');
        }
      }
      return { far: far, near: near };
    }
    if (fam === 'coast') {
      const far = mk(640, 180), fc = far[1];
      for (const ox of [-640, 0, 640]) {
        for (let x = 0; x < 640; x++) {
          const u = (x / 640) * Math.PI * 2, h = 10 + 8 * Math.sin(u * 2 + 0.6) + 4 * Math.sin(u * 5 + 1.2);
          const hh = Math.max(2, Math.round(h)); rect(fc, x + ox, 98 - hh, 1, hh + 8, '#4eb870'); rect(fc, x + ox, 98 - hh, 1, 2, '#8fe0a0');
        }
        for (const q of [[110, 40], [136, 28], [420, 64], [452, 46], [560, 50]]) {
          const x = q[0] + ox, th = q[1], top = 82 - th;
          rect(fc, x - 6, top, 12, th, '#f2fafc'); rect(fc, x - 6, top, 2, th, '#ffffff'); rect(fc, x + 4, top, 2, th, '#b8e0ee');
          for (let wy = top + 6; wy < top + th - 4; wy += 8) rect(fc, x - 2, wy, 4, 4, '#4ad8ec');
          rect(fc, x - 1, top - 12, 2, 12, '#ffffff'); rect(fc, x - 3, top - 2, 7, 3, '#6fd090');
        }
        if (v === 0) { const hx = 260 + ox; rect(fc, hx, 93, 42, 3, '#ffffff'); rect(fc, hx + 8, 88, 20, 5, '#e8f6fb'); rect(fc, hx + 10, 90, 14, 1, '#4ad8ec'); rect(fc, hx + 2, 96, 10, 1, '#d8eef6'); lineRects(fc, hx, 95, hx - 12, 99, 8, '#ffffff', 2); }
        else if (v === 1) {
          for (let ax = 40 + ox; ax < 620 + ox; ax += 60) { const hh = 14 + Math.round(Math.sin(((ax - ox - 40) / 580) * Math.PI) * 14); rect(fc, ax, 82 - hh, 3, hh + 12, '#ffffff'); }
          rect(fc, 40 + ox, 72, 580, 2, '#eaf6fb'); rect(fc, 40 + ox, 72, 580, 1, '#ffffff');
        } else {
          const wx = 320 + ox; rect(fc, wx, 62, 14, 30, '#bfeaf6'); rect(fc, wx + 2, 64, 3, 28, '#ffffff'); rect(fc, wx + 8, 66, 2, 26, '#e8f8fc'); rect(fc, wx - 8, 58, 30, 6, '#5cc878'); rect(fc, wx - 14, 90, 44, 10, '#3aa8c0'); rect(fc, wx - 10, 90, 36, 2, '#d0f4f4');
        }
      }
      const near = mk(640, 180), nc = near[1];
      hills(nc, 105, seed + 3, 8, '#4eb470', '#8fe0a0');
      for (const ox of [-640, 0, 640]) {
        for (let i = 0; i < 14; i++) { const x = 20 + i * 46 + ((i * 21) % 19); rect(nc, x + ox, 98, 14, 8, '#f4fbfd'); rect(nc, x - 1 + ox, 96, 16, 2, '#ffffff'); rect(nc, x + 2 + ox, 100, 10, 1, '#4ad8ec'); }
        for (let i = 0; i < 16; i++) { const x = 14 + i * 41 + ((i * 13) % 17), base = 96 + (i % 3); rect(nc, x + ox, base - 14, 2, 14, '#a8784c'); disc(nc, x + 1 + ox, base - 16, 7, '#3fae62'); disc(nc, x + 3 + ox, base - 18, 4, '#6fd088'); }
      }
      return { far: far[0], near: near[0] };
    }
    if (fam === 'desert') {
      const far = slabPano(640, 98, seed, {
        count: 14, minW: 16, maxW: 36, minH: 10, maxH: 36,
        baseCols: ['#f2f8ec', '#e6f2e0', '#fbfdf2', '#d8eedc'], edgeCols: ['#ffffff', '#ffd36a', '#9ce0b0'],
        winCols: ['#4ad8ec', '#ffd36a', '#ffe89a'], darkWinCols: ['#a8c8b8'],
        winChance: 0.4, winW: 2, winH: 3, gapX: 3, gapY: 3, spireChance: 0.4, tierChance: 0.3, roofLights: '#5fe0b0'
      });
      const fc = far.getContext('2d');
      for (const ox of [-640, 0, 640]) {
        for (const q of [[120, 34, 20], [300, 46, 26], [500, 30, 18]]) {
          const x = q[0] + ox, dw = q[1], dh = q[2], base = 98, dr = dw >> 1;
          rect(fc, x, base - dh, dw, dh, '#f6fbf2'); rect(fc, x, base - dh, 2, dh, '#ffffff'); rect(fc, x + dw - 3, base - dh, 3, dh, '#cfe4d4');
          for (let yy = 0; yy <= dr; yy++) { const hw = Math.round(Math.sqrt(Math.max(0, dr * dr - yy * yy))); rect(fc, x + dr - hw, base - dh - yy, hw * 2, 1, yy > dr * 0.6 ? '#ffffff' : '#e4f2e6'); }
          rect(fc, x + dr - 1, base - dh - dr - 6, 2, 7, '#ffd36a');
          for (let wx = x + 6; wx < x + dw - 6; wx += 9) rect(fc, wx, base - dh + 6, 4, 7, (wx / 9 | 0) % 2 ? '#4ad8ec' : '#ffd36a');
        }
        for (const q of [[210, 52], [430, 60], [590, 44]]) {
          const x = q[0] + ox, top = 98 - q[1];
          for (let k = 0; k < q[1]; k++) { const wd = Math.max(1, Math.round((1 - k / q[1]) * 5 + 1)); rect(fc, x - wd, top + k, wd * 2, 1, k % 5 === 0 ? '#4ad8ec' : '#f4fbfd'); }
          rect(fc, x - 4, top + 16, 9, 2, '#6fd090'); rect(fc, x - 3, top + 30, 7, 2, '#6fd090');
        }
      }
      const near = mk(640, 180), nc = near[1];
      hills(nc, 105, seed + 3, 8, '#d8b46a', '#f2d490');
      for (const ox of [-640, 0, 640]) {
        for (let i = 0; i < 14; i++) { const x = 16 + i * 46 + ((i * 17) % 19), base = 98 + (i % 2); rect(nc, x + ox, base - 16, 2, 16, '#a8784c'); disc(nc, x + 1 + ox, base - 18, 7, '#3fae62'); disc(nc, x + 3 + ox, base - 20, 4, '#6fd088'); }
        rect(nc, 180 + ox, 98, 280, 8, '#3ab8cc'); for (let k = 0; k < 10; k++) rect(nc, 190 + k * 26 + ox, 100 + (k % 2) * 2, 10, 1, '#e0f8f8');
        for (const q of [[230, 22], [360, 18]]) { const bx = q[0] + ox, bw = q[1]; rect(nc, bx, 95, bw, 3, '#ffffff'); rect(nc, bx + 4, 92, bw - 10, 3, '#eaf6fb'); rect(nc, bx + 6, 93, bw - 14, 1, '#4ad8ec'); }
      }
      return { far: far, near: near };
    }
    // hills: bright alpine valley with domes, wind turbines and a lake
    const far = mk(640, 180), fc = far[1];
    hills(fc, 98, seed, 34, '#8cc8dc', '#e8f6fb');
    hills(fc, 99, seed + 7, 26, '#6fc890', '#b4ecc0');
    hills(fc, 100, seed + 13, 18, '#8fd890', '#e0f6c8');
    for (const ox of [-640, 0, 640]) {
      for (const q of [[120, 14], [340, 18], [540, 12]]) {
        const x = q[0] + ox, dr = q[1], base = 88 - (q[0] === 340 ? 8 : 0);
        rect(fc, x - dr, base - 4, dr * 2, 8, '#f4fbfd'); rect(fc, x - dr, base - 4, dr * 2, 1, '#ffffff');
        for (let dy = -dr; dy <= 0; dy++) { const hw = Math.floor(Math.sqrt(Math.max(0, dr * dr - dy * dy))); rect(fc, x - hw, base - 4 + dy, hw * 2, 1, dy < -dr * 0.5 ? '#ffffff' : '#e2f2f6'); }
        rect(fc, x - 2, base - 6 - dr - 5, 4, 6, '#bfe8f2'); rect(fc, x - 4, base - 6, 8, 4, '#4ad8ec');
      }
      for (const q of [[230, 44], [450, 38]]) {
        const x = q[0] + ox, top = 62 - q[1];
        rect(fc, x - 1, top, 2, q[1], '#ffffff');
        for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 3; lineRects(fc, x, top, x + Math.cos(a) * 11, top + Math.sin(a) * 11, 10, '#e8f6fb', 1); }
        rect(fc, x - 1, top - 1, 3, 3, '#5fd0e8');
      }
      if (v === 0) rainbow(fc, 300 + ox, 92, 58);
    }
    const near = mk(640, 180), nc = near[1];
    hills(nc, 106, seed + 17, 16, '#4eb470', '#8fe0a0');
    treeLine(nc, 640, 100, seed + 19, ['#1f6e4a', '#2e8a58', '#48a868']);
    for (const ox of [-640, 0, 640]) {
      for (const q of [[180, '#f4fbfd'], [430, '#eaf6fb']]) {
        const x = q[0] + ox; rect(nc, x, 88, 30, 12, q[1]); rect(nc, x, 88, 30, 1, '#ffffff'); rect(nc, x - 2, 85, 34, 3, '#6fd090'); rect(nc, x + 5, 92, 6, 4, '#4ad8ec'); rect(nc, x + 18, 92, 6, 4, '#4ad8ec');
      }
      if (v === 1) { rect(nc, 40 + ox, 100, 560, 6, '#4ab8d8'); for (let k = 0; k < 20; k++) rect(nc, 50 + k * 27 + ox, 102 + (k % 2) * 2, 9, 1, '#d0f4f8'); }
    }
    return { far: far[0], near: near[0] };
  }

  // BAD FUTURE skylines: a ruined, polluted world. Broken towers with snapped
  // crowns, leaning spires, smoking stacks, fires, wrecks and dead trees.
  function badBlockPano(w, horizon, seed, extra) {
    return slabPano(w, horizon, seed, Object.assign({
      count: 22, minW: 14, maxW: 36, minH: 18, maxH: 66,
      baseCols: ['#2e262c', '#3a2e30', '#463634', '#241e26', '#50403a', '#3a2a2e'],
      edgeCols: ['#6e5244', '#8a6248', '#5a4644', '#a06a48'],
      winCols: ['#ff8a4a', '#ffb056', '#ffd86a', '#ff6a3a'], darkWinCols: ['#141018', '#1c161e', '#241c22'],
      winChance: 0.14, winW: 2, winH: 2, gapX: 3, gapY: 3, ruin: true
    }, extra || {}));
  }
  function badStacks(fc, list, ox) {
    for (const q of list) {
      const x = q[0] + ox, top = 99 - q[1];
      rect(fc, x, top, 7, q[1], '#3a2c2c'); rect(fc, x, top, 2, q[1], '#6e5244'); rect(fc, x - 1, top + 8, 9, 2, '#564038');
      rect(fc, x + 2, top - 2, 3, 2, '#120c10');
      smokePlume(fc, x + 3, top - 2, 26, '#2a1e20', '#3c2c2a');
      flame(fc, x + 3, top - 1, 5);
    }
  }
  function badSpire(fc, x, sh, lean) {
    const top = 99 - sh;
    for (let k = 0; k < sh; k++) {
      const wd = Math.max(1, Math.round((1 - k / sh) * 5 + 1)), off = Math.round(lean * (k / sh) * 8);
      rect(fc, x - wd + off, top + k, wd * 2, 1, k % 7 === 0 ? '#6e5244' : '#32282e');
    }
    lineRects(fc, x + lean * 8, top, x + lean * 14, top + 8, 8, '#32282e', 1);
    flame(fc, x, 96, 6);
  }
  function eraBadView(fam, v) {
    const seed = 7100 + v * 347 + (fam === 'city' ? 17 : fam === 'coast' ? 31 : fam === 'desert' ? 43 : 61);
    if (fam === 'coast') {
      const far = mk(640, 180), fc = far[1];
      for (const ox of [-640, 0, 640]) {
        for (const q of [[160, 22, 40], [410, 18, 34]]) cragFn(fc, q[0] + ox, 98, q[1] * 3, q[2], '#3e3234', '#6a5244', '#2a2226');
        badStacks(fc, [[250, 38], [282, 30]], ox);
        wreckShip(fc, 60 + ox, 90, 1.0, '#3a3030', '#6e5244', '#a8643a');
        if (v === 0) wreckShip(fc, 380 + ox, 92, 0.8, '#332c2e', '#5e4840', '#96583a');
        else if (v === 1) derrick(fc, 200 + ox, 98, 36, '#2e262a', '#6e5244');
        else { derrick(fc, 500 + ox, 98, 40, '#2e262a', '#6e5244'); flame(fc, 500 + ox, 62, 8); smokePlume(fc, 500 + ox, 56, 22, '#2a1e20', '#3c2c2a'); }
      }
      const near = mk(640, 180), nc = near[1];
      hills(nc, 105, seed + 3, 8, '#4a3c34', '#6e5a46');
      for (const ox of [-640, 0, 640]) {
        rect(nc, 0 + ox, 102, 640, 12, '#2e3a34');
        for (let k = 0; k < 22; k++) rect(nc, 8 + k * 29 + ox, 104 + (k % 3) * 2, 8 + (k % 4) * 3, 1, k % 3 === 0 ? '#7a5a3a' : '#232c28');
        for (let i = 0; i < 10; i++) { const x = 24 + i * 64 + ((i * 13) % 17), base = 98 + (i % 2); deadTree(nc, x + ox, base, 16 + (i % 3) * 4, '#2e2626'); }
        rect(nc, 180 + ox, 86, 34, 14, '#3a3030'); rect(nc, 178 + ox, 82, 38, 4, '#5a463c'); rect(nc, 196 + ox, 76, 3, 8, '#5a463c'); flame(nc, 196 + ox, 80, 7);
      }
      return { far: far[0], near: near[0] };
    }
    if (fam === 'desert') {
      const far = mk(640, 180), fc = far[1];
      for (const ox of [-640, 0, 640]) {
        for (const q of [[40, 34, 40], [500, 38, 46]]) cragFn(fc, q[0] + ox, 98, q[1] * 3, q[2], '#4a3030', '#7a5240', '#322024');
        oldArcade(fc, 170 + ox, 470 + ox, 64, '#463438', '#6e5244');
        for (let k = 0; k < 30; k += 10) rect(fc, 170 + k + ox, 64, 5, 2, '#241c20');
        derrick(fc, 260 + ox, 98, 44, '#2e262a', '#6e5244');
        if (v === 0) { flame(fc, 260 + ox, 54, 9); smokePlume(fc, 260 + ox, 48, 26, '#2a1e20', '#3c2c2a'); }
        else if (v === 1) badStacks(fc, [[400, 40], [430, 32]], ox);
        else { derrick(fc, 420 + ox, 98, 36, '#2e262a', '#6e5244'); flame(fc, 420 + ox, 62, 8); smokePlume(fc, 420 + ox, 56, 24, '#2a1e20', '#3c2c2a'); }
        rect(fc, 560 + ox, 82, 44, 16, '#3a2c2c'); rect(fc, 558 + ox, 78, 48, 4, '#5a463c'); rect(fc, 580 + ox, 88, 6, 4, '#ff8a4a');
      }
      const near = mk(640, 180), nc = near[1];
      hills(nc, 105, seed + 3, 8, '#5a3e30', '#7e5a40');
      for (const ox of [-640, 0, 640]) {
        for (let i = 0; i < 10; i++) { const x = 20 + i * 64 + ((i * 11) % 17), base = 98 + (i % 2); deadTree(nc, x + ox, base, 14 + (i % 3) * 4, '#2e2222'); if (i % 2 === 0) { rect(nc, x + 2 + ox, base - 2, 4, 3, '#ff8a4a'); flame(nc, x + 4 + ox, base - 12, 5); } }
        for (let k = 0; k < 14; k++) rect(nc, (k * 47 + 11) % 640 + ox, 104 + (k % 3) * 3, 14 + (k % 4) * 6, 1, k % 2 ? '#3e2c26' : '#8a5a3a');
      }
      return { far: far[0], near: near[0] };
    }
    if (fam === 'hills') {
      const far = mk(640, 180), fc = far[1];
      hills(fc, 98, seed, 28, '#5a4a44', '#8a7260');
      hills(fc, 99, seed + 7, 20, '#4a3c34', '#6e5a48');
      for (let i = 0; i < 22; i++) { const x = 14 + i * 30 + ((i * 19) % 23); deadTree(fc, x, 99, 22 + (i % 4) * 6, '#2e2626'); }
      for (const ox of [-640, 0, 640]) {
        badStacks(fc, [[240, 38], [272, 30]], ox);
        if (v === 0) { rect(fc, 380 + ox, 82, 60, 16, '#3a2c2c'); rect(fc, 378 + ox, 78, 64, 4, '#5a463c'); flame(fc, 410 + ox, 86, 8); smokePlume(fc, 410 + ox, 80, 24, '#2a1e20', '#3c2c2a'); }
        else if (v === 1) derrick(fc, 440 + ox, 98, 44, '#2e262a', '#6e5244');
        else badSpire(fc, 440 + ox, 40, 1);
      }
      const near = mk(640, 180), nc = near[1];
      hills(nc, 106, seed + 11, 14, '#4e3e32', '#74604a');
      for (const ox of [-640, 0, 640]) {
        for (let i = 0; i < 12; i++) { const x = 18 + i * 54 + ((i * 17) % 19), base = 100 + (i % 3); deadTree(nc, x + ox, base, 26 + (i % 3) * 8, '#2a2222'); }
        rect(nc, 300 + ox, 88, 32, 12, '#3a2c2c'); rect(nc, 298 + ox, 84, 36, 4, '#5a463c'); rect(nc, 312 + ox, 92, 8, 6, '#ff8a4a'); flame(nc, 316 + ox, 94, 6);
      }
      return { far: far[0], near: near[0] };
    }
    // city
    const far = badBlockPano(640, 99, seed, { count: 24, minW: 14, maxW: 34, minH: 20, maxH: 70 });
    const fc = far.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const q of [[90, 56, 1], [250, 68, -1], [410, 50, 1], [560, 62, -1]]) badSpire(fc, q[0] + ox, q[1], q[2]);
      if (v === 0) badStacks(fc, [[150, 40], [180, 32], [500, 46]], ox);
      else if (v === 1) {
        for (let px = 60 + ox; px < 420 + ox; px += 44) { const hh = 26 - (((px - ox - 60) / 44 | 0) % 3) * 4; rect(fc, px, 99 - hh, 6, hh, '#3a3034'); rect(fc, px, 99 - hh, 2, hh, '#6e5244'); }
        lineRects(fc, 56 + ox, 68, 250 + ox, 78, 30, '#3a3034', 5); lineRects(fc, 250 + ox, 78, 300 + ox, 98, 16, '#2e262c', 5); lineRects(fc, 300 + ox, 98, 440 + ox, 82, 24, '#3a3034', 5);
        badStacks(fc, [[480, 44], [520, 38]], ox);
      } else badStacks(fc, [[120, 38], [300, 48], [540, 40]], ox);
    }
    const near = badBlockPano(640, 104, seed + 5, { count: 15, minW: 20, maxW: 44, minH: 6, maxH: 17 });
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (let i = 0; i < 12; i++) {
        const bx = 10 + i * 52 + ox;
        rect(nc, bx, 94, 38, 12, '#2e262c'); rect(nc, bx, 94, 38, 1, '#5a4644');
        for (let k = 0; k < 4; k++) rect(nc, bx + 4 + k * 9, 97, 5, 4, k % 2 ? '#ff8a4a' : '#141018');
        if (i % 3 === 0) flame(nc, bx + 20, 94, 7);
      }
    }
    return { far: far, near: near };
  }

  // ---------------- bespoke time-travel worlds ----------------
  // Every stage has its own design for each era, and three views per stage, so
  // a time jump lands in a world made for that stage and segment: PAST is the
  // stage's own old alternate world, GOOD FUTURE its bright one and BAD FUTURE
  // its ruined one. The helpers below are shared; the worlds are not.
  function skyPane(bands, horizon) { const p = mk(W, 180); makeSkyBands(p[1], bands, horizon); return p; }
  function viewPair() { const f = mk(640, 180), n = mk(640, 180); return { f: f[0], fc: f[1], n: n[0], nc: n[1] }; }
  function arcGate(c, cx, base, r, col, hi, lit) {
    for (let a = 0; a <= 180; a += 2) {
      const t = a / 180 * Math.PI, x = Math.round(cx + Math.cos(t) * r), y = Math.round(base - Math.sin(t) * r);
      rect(c, x - 1, y - 1, 3, 3, col); rect(c, x, y, 2, 2, hi || col);
      if (lit && a % 24 === 0) rect(c, x, y, 2, 2, lit);
    }
  }
  function turbine(c, x, base, h, col, hi, blade) {
    rect(c, x, base - h, 2, h, col); rect(c, x, base - h, 1, h, hi); rect(c, x - 2, base - 2, 6, 2, col);
    const hy = base - h, bc = blade || '#ffffff';
    lineRects(c, x, hy, x + Math.round(h * 0.34), hy - Math.round(h * 0.28), 12, bc, 1);
    lineRects(c, x, hy, x - Math.round(h * 0.36), hy - Math.round(h * 0.24), 12, bc, 1);
    lineRects(c, x, hy, x + 1, hy + Math.round(h * 0.4), 12, bc, 1);
    rect(c, x - 1, hy - 1, 3, 3, hi);
  }
  function dome(c, cx, base, r, col, hi, glass, lit) {
    for (let dx = -r; dx <= r; dx++) {
      const hh = Math.round(Math.sqrt(Math.max(0, r * r - dx * dx)) * 0.82);
      if (hh < 1) continue;
      rect(c, cx + dx, base - hh, 1, hh, dx % 5 === 0 ? hi : col);
      if (glass && (dx + r) % 6 < 2) rect(c, cx + dx, base - hh + 2, 1, Math.max(1, hh - 3), glass);
    }
    rect(c, cx - r - 2, base - 2, r * 2 + 5, 3, hi);
    if (lit) for (let k = -r + 3; k < r - 2; k += 6) rect(c, cx + k, base - 5, 3, 2, lit);
  }
  function monorail(c, y, col, hi, car) {
    for (const q of [-640, 0, 640]) {
      rect(c, q, y, 640, 2, col); rect(c, q, y, 640, 1, hi);
      for (let x = 20; x < 640; x += 64) { rect(c, q + x, y + 2, 3, 14, col); rect(c, q + x, y + 2, 1, 14, hi); rect(c, q + x - 3, y + 14, 9, 2, col); }
      for (const cx of [90, 380]) {
        rect(c, q + cx, y - 5, 54, 5, col); rect(c, q + cx, y - 5, 54, 1, hi);
        for (let k = 0; k < 4; k++) rect(c, q + cx + 5 + k * 12, y - 4, 8, 2, car || '#8fe8f8');
      }
    }
  }
  function spireCrystal(c, x, base, h, col, hi, glow) {
    for (let k = 0; k < h; k++) {
      const wd = Math.max(1, Math.round((1 - k / h) * 5 + 1));
      rect(c, x - wd, base - h + k, wd * 2 + 1, 1, k % 9 === 0 ? glow : (k % 2 ? col : hi));
    }
    rect(c, x - 1, base - h - 8, 2, 9, col); rect(c, x - 1, base - h - 9, 2, 2, glow);
  }
  function beacon(c, x, base, h, col, hi, lamp) {
    for (let k = 0; k < h; k++) { const wd = Math.round(8 - (k / h) * 4); rect(c, x - (wd >> 1), base - k, wd, 1, k % 6 === 0 ? hi : col); }
    rect(c, x - 4, base - h - 5, 8, 5, col); rect(c, x - 3, base - h - 4, 6, 3, lamp || '#fff2b0');
    rect(c, x - 5, base - h - 7, 10, 2, hi); rect(c, x, base - h - 14, 1, 7, hi); rect(c, x + 1, base - h - 14, 5, 3, lamp || '#ffd27a');
  }
  function clockTower(c, x, base, h, col, hi, face, roof, dark) {
    rect(c, x - 7, base - h, 15, h, col); rect(c, x - 7, base - h, 2, h, hi); rect(c, x + 5, base - h, 2, h, dark || col);
    rect(c, x - 8, base - h - 3, 17, 4, hi); rect(c, x - 5, base - h - 11, 11, 8, roof || col); rect(c, x - 1, base - h - 18, 3, 7, roof || col);
    disc(c, x, base - h + 10, 5, dark || '#2a2030'); disc(c, x, base - h + 10, 4, face || '#ffe9a8');
    rect(c, x, base - h + 6, 1, 5, dark || '#2a2030'); rect(c, x, base - h + 10, 4, 1, dark || '#2a2030');
    for (let wy = base - h + 20; wy < base - 4; wy += 12) rect(c, x - 2, wy, 4, 6, dark || '#2a2030');
  }
  function solarTower(c, x, base, h, col, hi, glow) {
    rect(c, x - 1, base - h, 3, h, col); rect(c, x - 1, base - h, 1, h, hi);
    rect(c, x - 4, base - h - 6, 9, 6, glow); rect(c, x - 2, base - h - 4, 5, 3, '#ffffff');
    for (let k = -3; k <= 3; k++) if (k !== 0) lineRects(c, x + (k < 0 ? -15 : 15), base - 6 - Math.abs(k) * 2, x + k * 3, base - 2, 6, k % 2 ? col : hi, 1);
  }
  function waterspout(c, x, top, base, col, hi) {
    for (let y = top; y <= base; y++) {
      const t = (y - top) / Math.max(1, base - top), wd = Math.round(2 + t * 16);
      rect(c, x - (wd >> 1) + Math.round(Math.sin(y * 0.5 + x) * (1 + t * 2)), y, wd, 1, t > 0.6 ? hi : col);
    }
    rect(c, x - 14, top + 2, 28, 4, col); rect(c, x - 20, base - 4, 40, 4, hi);
  }
  function crystalCluster(c, x, base, h, col, hi) {
    for (const q of [[-4, 0.6], [0, 1], [5, 0.72]]) {
      const hh = Math.round(h * q[1]);
      for (let k = 0; k < hh; k++) { const wd = Math.max(1, Math.round((1 - k / hh) * 3 + 1)); rect(c, x + q[0] - (wd >> 1), base - k, wd, 1, k % 4 === 0 ? hi : col); }
    }
  }

  function steamTrain(c, x, base, col, hi, lit) {
    for (let k = 0; k < 5; k++) {
      const kx = x + k * 46, cc = k === 0 ? col : hi;
      rect(c, kx, base - 16, 42, 12, cc); rect(c, kx, base - 16, 42, 2, '#ffffff'); rect(c, kx, base - 6, 42, 2, '#22202c');
      for (let wx = kx + 5; wx < kx + 36; wx += 10) rect(c, wx, base - 12, 6, 5, lit);
      rect(c, kx + 6, base - 4, 10, 4, '#22202c'); rect(c, kx + 28, base - 4, 10, 4, '#22202c');
      if (k === 0) { rect(c, kx + 4, base - 24, 12, 8, cc); rect(c, kx + 30, base - 28, 6, 12, cc); rect(c, kx + 28, base - 30, 10, 3, '#ffffff'); }
    }
    smokePlume(c, x + 33, base - 30, 26 + (x % 7), '#5a4a5c', '#8a7a8a');
  }
  function snowPeak(c, x, base, w, h, col, hi, snow) {
    for (let i = 0; i < w; i++) {
      const t = 1 - Math.abs(i - w / 2) / (w / 2), hh = Math.round(h * (0.25 + 0.75 * Math.pow(t, 1.3))), xx = x + i;
      rect(c, xx, base - hh, 1, hh, i < w / 2 ? hi : col);
      if (t > 0.55) rect(c, xx, base - hh, 1, Math.max(2, Math.round(hh * 0.28)), snow);
      else if (i % 9 === 0) rect(c, xx, base - hh + 3, 1, hh - 3, col);
    }
  }
  function pines(c, x0, x1, base, seed, h, col, hi, step) {
    const r = rng(seed);
    for (let x = x0; x < x1; x += step || 22) {
      const hh = Math.round(h * (0.7 + r() * 0.6)), bx = x + Math.round(r() * 8);
      rect(c, bx, base - Math.round(hh * 0.3), 2, Math.max(2, Math.round(hh * 0.3)), '#2e2228');
      for (let k = 0; k < 4; k++) { const wd = Math.max(2, Math.round(hh * 0.5 * (1 - k * 0.2))); rect(c, bx - (wd >> 1) + 1, base - Math.round(hh * 0.3) - Math.round(k * hh * 0.2) - 2, wd, Math.max(1, Math.round(hh * 0.22)), k % 2 ? col : hi); }
    }
  }

  const ERA_WORLDS = {
    // CORAL BAY 19. Present: sunny interstate by the bay.
    tokyo: {
      // PAST: a golden-age bay town. Sailing ships, gabled wharves, a stone
      // beacon, a market street with arcades and windmill, watchtower hills.
      past: () => {
        const [sky, sc] = skyPane([['#2e3f7a', 14], ['#4a5490', 28], ['#7a5f96', 42], ['#b06f88', 56], ['#dc8a76', 70], ['#f4ad7a', 82], ['#ffd28c', 93]], 96);
        sunRays(sc, 82, 52, 18, 100, 94, '#ffe2b0', 8); sunCut(sc, 82, 52, 19, ['#fffbe6', '#fff0bc', '#ffd888', '#ffb860'], 95);
        cloud(sc, 140, 22, 80, '#ffd8b0', '#e08c7c', '#86486c'); cloud(sc, 250, 40, 62, '#ffd0a4', '#d87e70', '#7c4466'); cloud(sc, 18, 62, 48, '#ffc898', '#cc7468', '#743e60');
        sc.fillStyle = '#2a7a84'; sc.fillRect(0, 95, W, 85);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#237078' : '#36909a');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 1101, 20, '#5a7a7a', '#9ab2a2');
          for (const q of [[70, 1.0], [200, 0.78], [440, 1.08], [560, 0.72]]) sailShip(A.fc, q[0] + ox, 93, q[1], '#5a4030', '#c89a6a', '#f2e2c0');
          beacon(A.fc, 300 + ox, 99, 40, '#c8b08a', '#f0dcb4', '#fff2b0');
          gable(A.fc, 350 + ox, 85, 28, 15, '#d8c09a', '#9a4634', '#5a3a24'); gable(A.fc, 410 + ox, 87, 24, 13, '#cbb28c', '#7a3a30', '#5a3a24');
          for (let x = 12 + ox; x < 640 + ox; x += 60) { rect(A.nc, x, 95, 42, 7, '#8a6a44'); rect(A.nc, x, 95, 42, 1, '#c89a66'); for (let k = 0; k < 4; k++) rect(A.nc, x + 6 + k * 10, 97, 2, 5, '#5a4030'); }
          for (let x = 34 + ox; x < 640 + ox; x += 96) { rect(A.nc, x, 84, 2, 12, '#4a3424'); rect(A.nc, x - 2, 82, 6, 3, '#5a4630'); rect(A.nc, x - 1, 83, 4, 1, '#ffe6a8'); }
          hills(B.fc, 99, 1111, 16, '#6a7a80', '#a8b0a4');
          oldArcade(B.fc, 40 + ox, 280 + ox, 78, '#b07a52', '#e8b884'); oldArcade(B.fc, 350 + ox, 600 + ox, 80, '#a86e4a', '#e0ac78');
          for (let k = 0; k < 5; k++) { gable(B.fc, 60 + k * 42 + ox, 82, 26, 17, k % 2 ? '#dcc49e' : '#cfb690', k % 2 ? '#964434' : '#7a3a30', '#5a3a24'); rect(B.fc, 66 + k * 42 + ox, 62, 10, 12, k === 2 ? '#b8503a' : '#8a7a62'); }
          windmill(B.fc, 520 + ox, 99, 40, '#c8b08a', '#f0dcb4');
          for (let x = 18 + ox; x < 640 + ox; x += 76) { rect(B.nc, x, 94, 30, 8, '#b08a5c'); rect(B.nc, x, 92, 34, 2, '#d8b480'); rect(B.nc, x + 4, 96, 22, 2, x % 3 ? '#7a3a30' : '#3f7a72'); }
          hills(C.fc, 99, 1121, 32, '#6a8a7c', '#a8c2a4'); hills(C.fc, 99, 1131, 20, '#567a6e', '#8eb098');
          beacon(C.fc, 250 + ox, 72, 34, '#c0a882', '#eed6ae', '#fff2b0');
          oldArcade(C.fc, 60 + ox, 210 + ox, 86, '#b48a60', '#e6c08c');
          for (let k = 0; k < 5; k++) giantTree(C.fc, 340 + k * 38 + ox, 99, 34 + (k % 2) * 8, '#2e5a44', '#4c7a56', '#4a3626');
          for (let x = 20 + ox; x < 640 + ox; x += 110) gable(C.nc, x, 90, 18, 9, '#d8c09a', '#8a4234', '#ffe0a0');
        }
        treeLine(B.nc, 640, 92, 1203, ['#2e5a48', '#3f7454', '#5a9060']); treeLine(C.nc, 640, 99, 1141, ['#1e4434', '#2a5a40', '#3a7448', '#4a8254']);
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: a crystal bay. White domes and spires on the water, arc
      // gates, solar sails, garden arcology towers and a mag-lev over the bay.
      good: () => {
        const [sky, sc] = skyPane([['#1f6ec0', 14], ['#2e88d0', 28], ['#4aa4de', 42], ['#74c0e8', 56], ['#a2dcee', 70], ['#c8eeec', 82], ['#e8f8e4', 92]], 94);
        haloRings(sc, 250, 34, 15, '#fff2b0', 2); sunCut(sc, 250, 34, 14, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 94);
        cloud(sc, 26, 20, 82, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(sc, 160, 40, 60, '#ffffff', '#e6f4fa', '#aed6e8');
        sc.fillStyle = '#2aa8bc'; sc.fillRect(0, 94, W, 86);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#2398ae' : '#40bccc');
        for (let i = 0; i < 70; i++) rect(sc, (i * 53 + 11) % W, 98 + ((i * 37) % 76), 2 + (i % 3), 1, '#d0f4f4');
        rainbow(sc, 60, 94, 58);
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          for (const q of [[60, 26, 40], [110, 18, 26], [430, 30, 48], [486, 20, 30]]) dome(A.fc, q[0] + ox, 96, q[1], '#eaf6fb', '#ffffff', '#4ad8ec', '#5fe0b0');
          for (const q of [[230, 52], [300, 36], [560, 44]]) spireCrystal(A.fc, q[0] + ox, 96, q[1], '#dff2f8', '#ffffff', '#4ad8ec');
          arcGate(A.fc, 190 + ox, 96, 26, '#bfeaf4', '#ffffff', '#ffe89a');
          for (const q of [[140, 0.9], [350, 0.78], [600, 0.86]]) { const x = q[0] + ox, s = q[1]; rect(A.fc, x, 88, Math.round(20 * s), 3, '#f2fafc'); rect(A.fc, x + 2, 86, Math.round(14 * s), 2, '#cfeaf4'); rect(A.fc, x + 8, 86 - Math.round(16 * s), 1, Math.round(16 * s), '#ffffff'); for (let k = 0; k < 3; k++) rect(A.fc, x + 9, 86 - Math.round((15 - k * 5) * s), Math.round(7 * s), Math.round(4 * s), k === 1 ? '#8fe8f8' : '#ffffff'); }
          for (let i = 0; i < 9; i++) { const x = 20 + i * 70 + ((i * 13) % 17) + ox; rect(A.nc, x, 96, 26, 4, '#f2fafc'); rect(A.nc, x, 96, 26, 1, '#ffffff'); rect(A.nc, x + 4, 98, 18, 1, '#4ad8ec'); crystalCluster(A.nc, x + 13, 96, 10 + (i % 3) * 4, '#9fe0ee', '#ffffff'); }
        }
        const fp = slabPano(640, 98, 5210, { count: 20, minW: 14, maxW: 30, minH: 26, maxH: 80, baseCols: ['#e4f2f8', '#d2e8f2', '#f2fafc', '#c2e0ee', '#ffffff'], edgeCols: ['#ffffff', '#a8dcea', '#8cd0e4'], winCols: ['#4ad8ec', '#8ceaf8', '#ffe89a', '#5fe0b0'], darkWinCols: ['#8cc4d8', '#7ab8d0'], winChance: 0.55, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.5, tierChance: 0.5, roofLights: '#5fe0b0' });
        B.fc.drawImage(fp, 0, 0);
        for (const ox of [-640, 0, 640]) {
          for (let k = 0; k < 6; k++) spireCrystal(B.fc, 70 + k * 96 + ox, 98, 30 + (k % 3) * 12, '#e8f6fb', '#ffffff', '#4ad8ec');
          rect(B.fc, 40 + ox, 60, 250, 2, '#eaf6fb'); rect(B.fc, 40 + ox, 60, 250, 1, '#ffffff'); for (let k = 0; k < 9; k++) rect(B.fc, 60 + k * 28 + ox, 62, 2, 6, '#a8dce8');
          dome(B.fc, 400 + ox, 98, 24, '#eaf6fb', '#ffffff', '#4ad8ec', '#5fe0b0'); dome(B.fc, 470 + ox, 98, 16, '#dff2f8', '#ffffff', '#4ad8ec', '#5fe0b0');
          for (let i = 0; i < 14; i++) { const x = 14 + i * 46 + ((i * 19) % 17) + ox, gy = 92 + (i % 3); rect(B.nc, x, gy, 22, 12, i % 2 ? '#5cc878' : '#4ab86a'); rect(B.nc, x, gy, 22, 2, '#8fe0a0'); disc(B.nc, x + 11, gy - 9, 6, '#3fae62'); disc(B.nc, x + 13, gy - 11, 3, '#6fd088'); }
        }
        hills(C.fc, 100, 5222, 34, '#6fc890', '#b4ecd0'); hills(C.fc, 101, 5232, 22, '#4eb870', '#8fe0a0');
        monorail(C.nc, 88, '#dff2f8', '#ffffff', '#8fe8f8');
        for (const ox of [-640, 0, 640]) {
          for (const q of [[80, 44], [180, 36], [300, 50], [420, 38], [540, 46], [620, 34]]) turbine(C.fc, q[0] + ox, 98, q[1], '#f2fafc', '#ffffff', '#ffffff');
          dome(C.fc, 240 + ox, 98, 22, '#eaf6fb', '#ffffff', '#4ad8ec', '#5fe0b0'); dome(C.fc, 480 + ox, 98, 18, '#dff2f8', '#ffffff', '#4ad8ec', '#5fe0b0');
          arcGate(C.fc, 360 + ox, 98, 30, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let i = 0; i < 12; i++) { const x = 18 + i * 52 + ((i * 13) % 17) + ox; rect(C.nc, x, 96, 24, 4, '#f2fafc'); rect(C.nc, x, 96, 24, 1, '#ffffff'); rect(C.nc, x + 4, 98, 16, 1, '#4ad8ec'); }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the bay drowned in rust. Wrecked docks and cranes under a
      // burning eclipse, a collapsed city strip, and a slag ridge of oil fires.
      bad: () => {
        const [sky, sc] = skyPane([['#1a1318', 12], ['#2a1a1e', 26], ['#3e221e', 40], ['#562b20', 54], ['#703824', 68], ['#8a4628', 80], ['#a65a30', 90]], 94);
        for (let dy = -19; dy <= 19; dy++) for (let dx = -19; dx <= 19; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 23 * 23 && d2 > 18 * 18) rect(sc, 92 + dx, 44 + dy, 1, 1, d2 > 21 * 21 ? '#c85a30' : '#ffd070'); }
        disc(sc, 92, 44, 18, '#160e12');
        cloud(sc, 100, 20, 90, '#5c342a', '#3a201c', '#1e1014'); cloud(sc, 220, 36, 70, '#643a2c', '#40241e', '#201216'); cloud(sc, 12, 56, 54, '#58322a', '#38201c', '#1c1014');
        for (let sx = 20; sx < W; sx += 62) smokePlume(sc, sx, 96, 28 + (sx % 3) * 10, '#2e2022', '#402c2a');
        sc.fillStyle = '#36403c'; sc.fillRect(0, 93, W, 87);
        for (let y = 96; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#2c3632' : '#42504a');
        for (let i = 0; i < 30; i++) { const x = (i * 67 + 13) % W, y = 96 + ((i * 41) % 70), wd = 6 + (i % 5) * 5; rect(sc, x, y, wd, 1, i % 3 === 0 ? '#7a5c40' : '#242c28'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        const fp = badBlockPano(640, 99, 7201, { count: 18, minW: 14, maxW: 36, minH: 16, maxH: 54 }); A.fc.drawImage(fp, 0, 0);
        for (const ox of [-640, 0, 640]) {
          wreckShip(A.fc, 70 + ox, 88, 1.15, '#3a3030', '#6e5244', '#a8643a'); wreckShip(A.fc, 420 + ox, 90, 0.9, '#332c2e', '#5e4840', '#96583a');
          badSpire(A.fc, 300 + ox, 44, 1); badSpire(A.fc, 540 + ox, 36, -1);
          for (let k = 0; k < 2; k++) { const x = 200 + k * 90 + ox; lineRects(A.fc, x, 96, x + 30, 46, 16, '#3a2c2c', 3); lineRects(A.fc, x + 30, 46, x + 62, 60, 12, '#2e2224', 2); rect(A.fc, x + 58, 60, 8, 6, '#5a4038'); flame(A.fc, x + 30, 52, 6); }
          for (let x = 24 + ox; x < 640 + ox; x += 94) deadTree(A.nc, x, 96, 22 + (x % 3) * 6, '#2a2224');
          for (let x = 60 + ox; x < 640 + ox; x += 120) { rect(A.nc, x, 92, 26, 8, '#3a2e2c'); rect(A.nc, x, 92, 26, 1, '#5c463c'); rect(A.nc, x + 8, 94, 10, 2, '#ff8a4a'); flame(A.nc, x + 14, 92, 6); }
        }
        const fp1 = badBlockPano(640, 99, 7211, { count: 24, minW: 14, maxW: 34, minH: 20, maxH: 68 }); B.fc.drawImage(fp1, 0, 0);
        for (const ox of [-640, 0, 640]) {
          badStacks(B.fc, [[120, 40], [300, 48], [500, 38]], ox);
          for (let px = 60 + ox; px < 420 + ox; px += 44) { const hh = 26 - (((px - ox - 60) / 44 | 0) % 3) * 4; rect(B.fc, px, 99 - hh, 6, hh, '#3a3034'); rect(B.fc, px, 99 - hh, 2, hh, '#6e5244'); }
          lineRects(B.fc, 56 + ox, 68, 250 + ox, 78, 30, '#3a3034', 5); lineRects(B.fc, 250 + ox, 78, 300 + ox, 98, 16, '#2e262c', 5); lineRects(B.fc, 300 + ox, 98, 440 + ox, 82, 24, '#3a3034', 5);
          for (let i = 0; i < 12; i++) { const bx = 10 + i * 52 + ox; rect(B.nc, bx, 94, 38, 12, '#2e262c'); rect(B.nc, bx, 94, 38, 1, '#5a4644'); for (let k = 0; k < 4; k++) rect(B.nc, bx + 4 + k * 9, 97, 5, 4, k % 2 ? '#ff8a4a' : '#141018'); if (i % 3 === 0) flame(B.nc, bx + 20, 94, 7); }
        }
        hills(C.fc, 99, 7222, 30, '#4e3e36', '#7a604a'); hills(C.fc, 99, 7232, 20, '#3c302c', '#645044');
        for (const ox of [-640, 0, 640]) {
          derrick(C.fc, 140 + ox, 99, 44, '#2e262a', '#6e5244'); flame(C.fc, 140 + ox, 55, 8); smokePlume(C.fc, 140 + ox, 50, 24, '#2a1e20', '#3c2c2a');
          derrick(C.fc, 450 + ox, 99, 38, '#2e262a', '#6e5244'); flame(C.fc, 450 + ox, 61, 7); smokePlume(C.fc, 450 + ox, 56, 22, '#2a1e20', '#3c2c2a');
          for (let i = 0; i < 12; i++) deadTree(C.nc, 20 + i * 54 + ((i * 17) % 19) + ox, 98 + (i % 3), 22 + (i % 3) * 8, '#2a2222');
          rect(C.nc, 270 + ox, 92, 32, 8, '#3a2c2c'); rect(C.nc, 270 + ox, 92, 32, 1, '#5a463c'); rect(C.nc, 284 + ox, 90, 6, 4, '#ff8a4a');
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    },
    // SUNSET COAST. Present: sunset highway along the ocean.
    coast: {
      // PAST: Spanish mission coast. Galleons in the bay, a stone mission and
      // beacon on the headland, vineyards, a windmill and cliff forts.
      past: () => {
        const [sky, sc] = skyPane([['#34406e', 14], ['#585084', 28], ['#8a5e8a', 42], ['#c0747e', 56], ['#e89272', 70], ['#f8b478', 84], ['#ffe0a0', 95]], 94);
        sunRays(sc, 232, 56, 20, 112, 92, '#ffe6b4', 9); sunCut(sc, 232, 56, 21, ['#fffbe6', '#fff0bc', '#ffd888', '#ffb860'], 94);
        cloud(sc, 30, 24, 78, '#ffd8ae', '#e08c7a', '#86486a'); cloud(sc, 130, 40, 60, '#ffd0a2', '#d87e6e', '#7c4464');
        sc.fillStyle = '#2a7a84'; sc.fillRect(0, 93, W, 87);
        for (let y = 96; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#237078' : '#36909a');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 3101, 14, '#6a6a7c', '#a8a0a0');
          for (const q of [[60, 1.0], [190, 0.8], [430, 1.1], [560, 0.7]]) sailShip(A.fc, q[0] + ox, 92, q[1], '#5a3c30', '#c89a6a', '#f6e6c4');
          beacon(A.fc, 300 + ox, 99, 42, '#d0b890', '#f4e0ba', '#ffe9a8'); beacon(A.fc, 360 + ox, 99, 26, '#c8b088', '#eed8b0', '#ffe9a8');
          gable(A.fc, 390 + ox, 86, 34, 13, '#e2cca6', '#a64c36', '#5a3a24'); gable(A.fc, 470 + ox, 88, 26, 11, '#d6bd96', '#8a4234', '#5a3a24');
          for (let x = 14 + ox; x < 640 + ox; x += 64) { rect(A.nc, x, 95, 46, 7, '#c2a06a'); rect(A.nc, x, 95, 46, 1, '#ecd2a0'); for (let k = 0; k < 5; k++) rect(A.nc, x + 5 + k * 9, 97, 2, 5, '#8a6a44'); }
          hills(B.fc, 99, 3111, 26, '#7a8a74', '#bcc8a0'); hills(B.fc, 99, 3121, 16, '#5e7a62', '#96b48c');
          for (let k = 0; k < 4; k++) { gable(B.fc, 90 + k * 58 + ox, 84, 34, 15, '#e6d2ac', '#a8503a', '#5a3a24'); rect(B.fc, 96 + k * 58 + ox, 90, 6, 4, '#5a3a24'); rect(B.fc, 112 + k * 58 + ox, 90, 6, 4, '#5a3a24'); }
          windmill(B.fc, 420 + ox, 99, 44, '#d2ba94', '#f6e2bc');
          for (let x = 30 + ox; x < 640 + ox; x += 58) { rect(B.nc, x, 94, 2, 10, '#5a4630'); disc(B.nc, x + 1, 92, 5, '#3f6e4a'); for (let k = 0; k < 3; k++) rect(B.nc, x + 2 + k * 3, 96 + k * 2, 18 - k * 4, 1, '#8a9a54'); }
          cragFn(C.fc, 80 + ox, 99, 150, 40, '#8a6e6a', '#d0a08a', '#5c4a4e'); cragFn(C.fc, 470 + ox, 99, 140, 34, '#82666a', '#c8968a', '#56464c');
          beacon(C.fc, 320 + ox, 74, 40, '#d0b890', '#f4e0ba', '#ffe9a8'); oldArcade(C.fc, 150 + ox, 300 + ox, 78, '#c09a6a', '#ecc694');
          for (let x = 24 + ox; x < 640 + ox; x += 120) { rect(C.nc, x, 94, 26, 8, '#e2d0ac'); rect(C.nc, x - 2, 91, 30, 3, '#a64c36'); rect(C.nc, x + 8, 96, 4, 4, '#5a3a24'); }
        }
        treeLine(B.nc, 640, 95, 3125, ['#3a6a4a', '#4c7a52', '#5e8c5c']); treeLine(C.nc, 640, 98, 3131, ['#3a5e44', '#4c7252', '#608a5e']);
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: the solar coast. Wind farms on green cliffs, white domes
      // and arc gates on a clean turquoise sea, solar sails and a mag-lev.
      good: () => {
        const [sky, sc] = skyPane([['#1c72c4', 14], ['#2c8ed4', 28], ['#4eacea', 42], ['#7cc8ea', 56], ['#a8e0ee', 70], ['#c8f0e6', 82], ['#e8f8dc', 93]], 93);
        haloRings(sc, 64, 34, 15, '#fff2b0', 2); sunCut(sc, 64, 34, 14, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 93);
        cloud(sc, 140, 20, 84, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(sc, 250, 40, 62, '#ffffff', '#e6f4fa', '#aed6e8');
        sc.fillStyle = '#2cb4c4'; sc.fillRect(0, 93, W, 87);
        for (let y = 96; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#24a2b4' : '#44c4d2');
        rainbow(sc, 250, 93, 62);
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 3201, 12, '#5cc27e', '#a8ecb4');
          for (const q of [[70, 0.95], [230, 0.75], [430, 1.05], [560, 0.7]]) { const x = q[0] + ox, s = q[1]; rect(A.fc, x, 88, Math.round(22 * s), 3, '#f6fcfe'); rect(A.fc, x + 2, 86, Math.round(16 * s), 2, '#d4eef6'); rect(A.fc, x + 9, 86 - Math.round(18 * s), 1, Math.round(18 * s), '#ffffff'); for (let k = 0; k < 3; k++) rect(A.fc, x + 10, 86 - Math.round((17 - k * 5) * s), Math.round(8 * s), Math.round(4 * s), k === 1 ? '#8fe8f8' : '#ffffff'); }
          dome(A.fc, 300 + ox, 96, 26, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); dome(A.fc, 350 + ox, 96, 16, '#e2f4fa', '#ffffff', '#4ad8ec', '#5fe0b0');
          arcGate(A.fc, 190 + ox, 96, 24, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let i = 0; i < 13; i++) { const x = 16 + i * 50 + ((i * 13) % 19) + ox; rect(A.nc, x, 95, 26, 4, '#f6fcfe'); rect(A.nc, x, 95, 26, 1, '#ffffff'); rect(A.nc, x + 5, 97, 16, 1, '#4ad8ec'); crystalCluster(A.nc, x + 13, 95, 8 + (i % 3) * 3, '#a4e6f0', '#ffffff'); }
          hills(B.fc, 99, 3211, 30, '#6ec88c', '#b6ecc4'); hills(B.fc, 99, 3221, 18, '#4eb870', '#8fe0a0');
          for (const q of [[60, 50], [140, 40], [230, 56], [330, 42], [420, 52], [520, 38], [610, 48]]) turbine(B.fc, q[0] + ox, 98, q[1], '#f4fbfd', '#ffffff', '#ffffff');
          for (let i = 0; i < 10; i++) { const x = 22 + i * 62 + ((i * 17) % 21) + ox; rect(B.nc, x, 96, 30, 4, '#f6fcfe'); rect(B.nc, x, 96, 30, 1, '#ffffff'); crystalCluster(B.nc, x + 6, 96, 8 + (i % 2) * 4, '#a4e6f0', '#ffffff'); }
          cragFn(C.fc, 70 + ox, 99, 160, 40, '#5cc27e', '#a8ecb4', '#3e9a64'); cragFn(C.fc, 470 + ox, 99, 150, 34, '#58bc7a', '#a0e8b0', '#3a9660');
          dome(C.fc, 150 + ox, 74, 22, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); dome(C.fc, 545 + ox, 78, 19, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0');
          for (const q of [[210, 38], [300, 46], [360, 36], [600, 34]]) turbine(C.fc, q[0] + ox, 98, q[1], '#f4fbfd', '#ffffff', '#ffffff');
          arcGate(C.fc, 330 + ox, 98, 28, '#bfeaf4', '#ffffff', '#ffe89a');
        }
        monorail(C.nc, 88, '#dff2f8', '#ffffff', '#8fe8f8');
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the black-tide coast. Beached tanker wrecks, burning stacks,
      // dead palms, oil derricks on the cliffs and a burnt orange sky.
      bad: () => {
        const [sky, sc] = skyPane([['#1e1418', 12], ['#321c1e', 26], ['#4e2620', 40], ['#6e3422', 54], ['#8e4426', 68], ['#ac562a', 80], ['#c66a34', 90]], 94);
        for (let dy = -18; dy <= 18; dy++) for (let dx = -18; dx <= 18; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 22 * 22 && d2 > 17 * 17) rect(sc, 240 + dx, 50 + dy, 1, 1, d2 > 20 * 20 ? '#c85a30' : '#ffd070'); }
        disc(sc, 240, 50, 17, '#140c10');
        cloud(sc, 30, 26, 84, '#5e362a', '#3a201c', '#1e1014'); cloud(sc, 150, 44, 64, '#683c2c', '#42241e', '#201216');
        sc.fillStyle = '#3c4a42'; sc.fillRect(0, 93, W, 87);
        for (let y = 96; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#313c36' : '#48584c');
        for (let i = 0; i < 26; i++) { const x = (i * 67 + 13) % W, y = 96 + ((i * 41) % 70), wd = 6 + (i % 5) * 5; rect(sc, x, y, wd, 1, i % 3 === 0 ? '#8a6a4a' : '#28302c'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          wreckShip(A.fc, 60 + ox, 90, 1.3, '#3a3030', '#6e5244', '#a8643a'); wreckShip(A.fc, 400 + ox, 92, 1.0, '#332c2e', '#5e4840', '#96583a');
          badStacks(A.fc, [[240, 38], [274, 30]], ox);
          for (let i = 0; i < 10; i++) { const x = 24 + i * 64 + ((i * 13) % 17) + ox; deadTree(A.nc, x, 98 + (i % 2), 18 + (i % 3) * 5, '#2e2626'); }
          for (let x = 50 + ox; x < 640 + ox; x += 150) { rect(A.nc, x, 92, 30, 8, '#3a2e2c'); rect(A.nc, x, 92, 30, 1, '#5a463c'); flame(A.nc, x + 14, 92, 7); }
          cragFn(B.fc, 80 + ox, 99, 160, 44, '#4a3a36', '#7a5a48', '#32242a'); cragFn(B.fc, 470 + ox, 99, 150, 38, '#443432', '#725444', '#2e2228');
          derrick(B.fc, 160 + ox, 72, 34, '#2e262a', '#6e5244'); flame(B.fc, 160 + ox, 38, 7); smokePlume(B.fc, 160 + ox, 34, 20, '#2a1e20', '#3c2c2a');
          derrick(B.fc, 540 + ox, 74, 30, '#2e262a', '#6e5244'); flame(B.fc, 540 + ox, 44, 6); smokePlume(B.fc, 540 + ox, 40, 18, '#2a1e20', '#3c2c2a');
          for (let i = 0; i < 9; i++) { const x = 30 + i * 70 + ((i * 19) % 23) + ox; deadTree(B.nc, x, 98 + (i % 2), 20 + (i % 3) * 6, '#2a2222'); }
          hills(C.fc, 99, 3322, 28, '#5a4034', '#8a644c'); hills(C.fc, 99, 3332, 18, '#46322c', '#70503e');
          derrick(C.fc, 180 + ox, 99, 42, '#2e262a', '#6e5244'); flame(C.fc, 180 + ox, 57, 8); smokePlume(C.fc, 180 + ox, 52, 24, '#2a1e20', '#3c2c2a');
          derrick(C.fc, 480 + ox, 99, 34, '#2e262a', '#6e5244'); flame(C.fc, 480 + ox, 65, 7); smokePlume(C.fc, 480 + ox, 60, 20, '#2a1e20', '#3c2c2a');
          for (let i = 0; i < 12; i++) { const x = 20 + i * 54 + ((i * 17) % 19) + ox; cactus(C.nc, x, 98 + (i % 2), 12 + (i % 3) * 4, '#4a4638', '#6e6650'); }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    },
    // SKYWAY 19. Present: night interstate above the harbor and reactor.
    skyway: {
      // PAST: the old harbor at dusk. Stone bridge towers, brick warehouses,
      // gas lamps, brickworks chimneys and an observatory on the hill.
      past: () => {
        const [sky, sc] = skyPane([['#1a1c40', 14], ['#2a2a58', 28], ['#443a68', 42], ['#664a6c', 56], ['#8e5e62', 70], ['#b87a56', 82], ['#e6a660', 92]], 95);
        stars(sc, 9021, 70, 40, ['#fff2c8', '#cfe0ff', '#ffffff']);
        sunCut(sc, 214, 66, 20, ['#fff6d0', '#ffe2a0', '#ffc070', '#ee9450'], 95);
        cloud(sc, 40, 30, 84, '#c08a78', '#8a5c66', '#4a3658'); cloud(sc, 160, 50, 62, '#b87e70', '#7e5462', '#423056');
        sc.fillStyle = '#1c2a44'; sc.fillRect(0, 95, W, 85);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#17233a' : '#243654');
        for (let i = 0; i < 26; i++) rect(sc, (i * 61 + 7) % W, 98 + ((i * 43) % 68), 10 + (i % 4) * 6, 1, i % 2 ? '#3a4a66' : '#ffcf7a');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 9101, 14, '#3a3a5e', '#6a5a7a');
          for (let x = 20 + ox; x < 620 + ox; x += 100) { rect(A.fc, x, 78, 14, 22, '#5a5068'); rect(A.fc, x, 78, 3, 22, '#8a7c90'); rect(A.fc, x - 2, 74, 18, 5, '#6e6078'); rect(A.fc, x + 5, 84, 4, 6, '#ffd88a'); }
          rect(A.fc, 20 + ox, 88, 600, 4, '#4a4258'); rect(A.fc, 20 + ox, 88, 600, 1, '#8a7c90');
          for (let x = 30 + ox; x < 620 + ox; x += 50) rect(A.fc, x, 80, 3, 10, '#5a5068');
          for (let k = 0; k < 5; k++) { const x = 60 + k * 90 + ox; rect(A.fc, x, 80, 52, 20, k % 2 ? '#6a3e34' : '#5a3430'); rect(A.fc, x, 80, 52, 2, '#8a5644'); rect(A.fc, x + 6, 74, 10, 6, '#6a3e34'); for (let wy = 84; wy < 96; wy += 6) for (let wx = x + 6; wx < x + 46; wx += 10) rect(A.fc, wx, wy, 5, 3, (wx + wy) % 4 < 2 ? '#ffd88a' : '#2e1e24'); }
          for (let x = 26 + ox; x < 640 + ox; x += 72) { rect(A.nc, x, 84, 2, 14, '#2e2c40'); rect(A.nc, x - 2, 82, 6, 3, '#3e3a52'); rect(A.nc, x - 1, 83, 4, 1, '#ffe6a8'); }
          hills(B.fc, 99, 9111, 18, '#343458', '#62527a');
          for (let k = 0; k < 4; k++) { const x = 50 + k * 150 + ox; rect(B.fc, x, 84, 96, 16, '#5e3a32'); rect(B.fc, x, 84, 96, 2, '#86523e'); for (let wx = x + 8; wx < x + 88; wx += 14) rect(B.fc, wx, 89, 7, 5, (wx / 14 | 0) % 2 ? '#ffd27a' : '#2e1e24'); rect(B.fc, x + 40, 56, 10, 28, '#6a4438'); rect(B.fc, x + 40, 56, 3, 28, '#8e5c48'); smokePlume(B.fc, x + 45, 54, 26, '#4a3a4c', '#66526a'); }
          for (let i = 0; i < 7; i++) { const x = 30 + i * 94 + ((i * 17) % 23) + ox; rect(B.nc, x, 90, 34, 8, '#3a3040'); rect(B.nc, x, 90, 34, 1, '#6a5a70'); rect(B.nc, x + 8, 92, 8, 3, '#ffd27a'); }
          hills(C.fc, 99, 9121, 34, '#3e4260', '#6e6a8c'); hills(C.fc, 99, 9131, 20, '#2e3450', '#565478');
          dome(C.fc, 250 + ox, 76, 22, '#8a7c90', '#c8b8c0', '#2a2c48', '#ffd88a'); rect(C.fc, 238 + ox, 76, 24, 8, '#6a6078'); rect(C.fc, 264 + ox, 62, 3, 24, '#c8b8c0');
          for (let k = 0; k < 5; k++) giantTree(C.fc, 70 + k * 40 + ox, 99, 30 + (k % 2) * 8, '#26384a', '#3e566a', '#3a2c2c');
          for (let k = 0; k < 4; k++) gable(C.fc, 360 + k * 52 + ox, 88, 32, 12, '#cbb2a0', '#7a3a40', '#ffd88a');
          for (let x = 30 + ox; x < 640 + ox; x += 84) { rect(C.nc, x, 86, 2, 12, '#2e2c40'); rect(C.nc, x - 2, 84, 6, 3, '#3e3a52'); rect(C.nc, x - 1, 85, 4, 1, '#ffe6a8'); }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: an aurora megacity. Crystal spires on dark water, arc
      // gates, sky bridges between white towers, mag-lev and an orbital ring.
      good: () => {
        const [sky, sc] = skyPane([['#06122e', 14], ['#0c2246', 28], ['#12365e', 42], ['#1a4e76', 56], ['#23708c', 70], ['#3a94a0', 82], ['#6cc0b4', 92]], 95);
        stars(sc, 5210, 90, 56, ['#ffffff', '#bfe8ff', '#ffe9a8']);
        for (let b = 0; b < 4; b++) for (let x = 0; x < W; x++) { const y = 18 + b * 10 + Math.round(Math.sin(x * 0.03 + b * 1.3) * 7 + Math.sin(x * 0.012 + b) * 5); if (x % 2 === b % 2) rect(sc, x, y, 1, 2, ['#5fe8c8', '#7f9cff', '#8fe0a0', '#b48cff'][b]); if (x % 5 === 0) rect(sc, x, y - 1, 1, 1, '#c8fff0'); }
        haloRings(sc, 250, 34, 12, '#9fe8ff', 2); sunCut(sc, 250, 34, 11, ['#ffffff', '#e8fbff', '#bfeeff', '#8fdcf4'], 95);
        sc.fillStyle = '#0e2244'; sc.fillRect(0, 95, W, 85);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#0a1a38' : '#16305a');
        for (let i = 0; i < 40; i++) rect(sc, (i * 53 + 11) % W, 98 + ((i * 37) % 72), 8 + (i % 4) * 5, 1, i % 3 === 0 ? '#7fe8d8' : '#3a7a9a');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          for (const q of [[70, 56], [130, 40], [410, 64], [470, 46], [570, 50]]) spireCrystal(A.fc, q[0] + ox, 96, q[1], '#bfe8f4', '#ffffff', '#5fe8f8');
          arcGate(A.fc, 280 + ox, 96, 34, '#8fdcf0', '#ffffff', '#ffe89a');
          for (const q of [[190, 44], [360, 38]]) spireCrystal(A.fc, q[0] + ox, 96, q[1], '#a8e0f0', '#e8fbff', '#8fe8a0');
          for (let i = 0; i < 8; i++) { const x = 24 + i * 80 + ((i * 13) % 19) + ox; rect(A.nc, x, 94, 30, 4, '#1e4664'); rect(A.nc, x, 94, 30, 1, '#8fe8f8'); crystalCluster(A.nc, x + 15, 94, 10 + (i % 3) * 4, '#8fe0f0', '#ffffff'); }
          const fp = slabPano(640, 98, 9212, { count: 22, minW: 12, maxW: 28, minH: 28, maxH: 84, baseCols: ['#dff2f8', '#c2e4f0', '#f2fafc', '#a8d4e8', '#e8f6fa', '#9fd0e4'], edgeCols: ['#8fe0f0', '#6fd0e8', '#5fe8c8'], winCols: ['#5fe8f8', '#9ff4ff', '#ffffff', '#ffe89a', '#7fe8b0'], darkWinCols: ['#3a7a9a', '#2e6a8a'], winChance: 0.6, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.55, tierChance: 0.5, roofLights: '#7fe8b0', beacon: '#ff6a6a' });
          B.fc.drawImage(fp, 0, 0);
          rect(B.fc, 40 + ox, 56, 240, 2, '#eaf6fb'); rect(B.fc, 40 + ox, 56, 240, 1, '#ffffff'); for (let k = 0; k < 8; k++) rect(B.fc, 60 + k * 30 + ox, 58, 2, 8, '#8fe0f0');
          dome(B.fc, 420 + ox, 98, 22, '#eaf6fb', '#ffffff', '#5fe8f8', '#7fe8b0');
          for (let i = 0; i < 12; i++) { const x = 16 + i * 54 + ((i * 17) % 19) + ox; rect(B.nc, x, 95, 26, 4, '#1e4664'); rect(B.nc, x, 95, 26, 1, '#8fe8f8'); }
          hills(C.fc, 99, 9222, 30, '#1c6a78', '#4ec4c0'); hills(C.fc, 99, 9232, 20, '#124e62', '#2e9aa4');
          for (let k = 0; k < 7; k++) spireCrystal(C.fc, 60 + k * 88 + ox, 92 - (k % 3) * 8, 28 + (k % 3) * 10, '#bfe8f4', '#ffffff', '#5fe8f8');
          for (let a = 0; a < 360; a += 3) { const t = a * Math.PI / 180; rect(C.fc, Math.round(330 + ox + Math.cos(t) * 130), Math.round(40 + Math.sin(t) * 24), 2, 2, a % 15 === 0 ? '#ffe89a' : '#8fe8f8'); }
        }
        monorail(C.nc, 88, '#cfeaf6', '#ffffff', '#8fe8f8');
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the blackout city. A broken skyline under a red eclipse,
      // a snapped sky bridge, a fallen overpass and a burning reactor dome.
      bad: () => {
        const [sky, sc] = skyPane([['#0c0a16', 14], ['#181226', 28], ['#281a36', 42], ['#3e2238', 56], ['#5a2a34', 70], ['#7a3430', 82], ['#9a442e', 92]], 95);
        for (let dy = -18; dy <= 18; dy++) for (let dx = -18; dx <= 18; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 23 * 23 && d2 > 17 * 17) rect(sc, 100 + dx, 46 + dy, 1, 1, d2 > 21 * 21 ? '#c84a3a' : '#ffb060'); }
        disc(sc, 100, 46, 17, '#0c0810');
        cloud(sc, 120, 24, 90, '#44283c', '#2c1a2c', '#160e1c'); cloud(sc, 240, 40, 68, '#4e2c3a', '#301c2c', '#180e1c');
        for (let sx = 30; sx < W; sx += 66) smokePlume(sc, sx, 97, 24 + (sx % 3) * 8, '#241a24', '#34242c');
        sc.fillStyle = '#141426'; sc.fillRect(0, 95, W, 85);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#0e0e1e' : '#1e1e34');
        for (let i = 0; i < 34; i++) rect(sc, (i * 61 + 7) % W, 98 + ((i * 41) % 72), 8 + (i % 4) * 5, 1, i % 3 === 0 ? '#c8462e' : '#2a2a44');
        const A = viewPair(), B = viewPair(), C = viewPair();
        const fp = badBlockPano(640, 99, 9301, { count: 22, minW: 14, maxW: 34, minH: 22, maxH: 70 }); A.fc.drawImage(fp, 0, 0);
        for (const ox of [-640, 0, 640]) {
          for (const q of [[90, 56, 1], [300, 66, -1], [520, 52, 1]]) badSpire(A.fc, q[0] + ox, q[1], q[2]);
          for (let x = 40 + ox; x < 620 + ox; x += 80) { rect(A.fc, x, 82, 56, 3, '#2e2630'); rect(A.fc, x + 10, 85, 4, 11, '#241e26'); rect(A.fc, x + 40, 85, 4, 11, '#241e26'); if ((x / 80 | 0) % 3 === 1) { rect(A.fc, x + 24, 82, 8, 6, '#3a2e34'); flame(A.fc, x + 28, 82, 6); } }
          for (let i = 0; i < 12; i++) { const bx = 10 + i * 52 + ox; rect(A.nc, bx, 94, 38, 12, '#2a2430'); rect(A.nc, bx, 94, 38, 1, '#4e4048'); for (let k = 0; k < 4; k++) rect(A.nc, bx + 4 + k * 9, 97, 5, 4, k % 2 ? '#ff7a4a' : '#12101a'); if (i % 3 === 0) flame(A.nc, bx + 20, 94, 7); }
          const fp1 = badBlockPano(640, 99, 9311, { count: 20, minW: 16, maxW: 38, minH: 20, maxH: 64 }); B.fc.drawImage(fp1, 0, 0);
          for (let px = 60 + ox; px < 420 + ox; px += 44) { const hh = 26 - (((px - ox - 60) / 44 | 0) % 3) * 4; rect(B.fc, px, 99 - hh, 6, hh, '#2e2a36'); rect(B.fc, px, 99 - hh, 2, hh, '#5a4a54'); }
          lineRects(B.fc, 56 + ox, 68, 250 + ox, 78, 30, '#2e2a36', 5); lineRects(B.fc, 250 + ox, 78, 300 + ox, 98, 16, '#241e2a', 5); lineRects(B.fc, 300 + ox, 98, 440 + ox, 82, 24, '#2e2a36', 5);
          badStacks(B.fc, [[480, 44], [520, 38]], ox);
          for (let i = 0; i < 9; i++) { const x = 24 + i * 70 + ((i * 13) % 21) + ox; rect(B.nc, x, 94, 34, 10, '#241e2a'); rect(B.nc, x, 94, 34, 1, '#483a44'); deadTree(B.nc, x + 12, 94, 16 + (i % 3) * 5, '#1e1a22'); rect(B.nc, x + 4, 97, 6, 3, '#ff7a4a'); }
          hills(C.fc, 99, 9322, 28, '#2e2438', '#5a3c48'); hills(C.fc, 99, 9332, 18, '#221c2c', '#46303c');
          dome(C.fc, 220 + ox, 78, 26, '#3a2e3a', '#6a4a52', '#1a1420', '#ff8a4a'); rect(C.fc, 194 + ox, 94, 54, 8, '#2e242e'); flame(C.fc, 220 + ox, 72, 10); smokePlume(C.fc, 220 + ox, 64, 30, '#241a22', '#38262c');
          badStacks(C.fc, [[430, 42], [464, 34]], ox);
          for (let i = 0; i < 12; i++) deadTree(C.nc, 20 + i * 54 + ((i * 17) % 19) + ox, 98 + (i % 3), 20 + (i % 3) * 8, '#1e1a24');
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    },
    // PARADOX CITY. Present: purple clockwork capital with the star gate.
    paradox: {
      // PAST: a clockwork renaissance town. Stone clock towers over a market
      // square, arcades, villas, a windmill, aqueduct and a hilltop abbey.
      past: () => {
        const [sky, sc] = skyPane([['#3a2c66', 14], ['#64407a', 28], ['#9a547c', 42], ['#c86c74', 56], ['#e88a6c', 70], ['#f6ac78', 82], ['#ffd09a', 93]], 96);
        sunRays(sc, 160, 50, 20, 108, 95, '#ffe6bc', 9); sunCut(sc, 160, 50, 20, ['#fffce8', '#fff2c0', '#ffd890', '#ffb468'], 95);
        cloud(sc, 40, 24, 78, '#ffd8b2', '#e08c7c', '#86486c'); cloud(sc, 230, 30, 70, '#ffd2a8', '#d88072', '#7c4466'); cloud(sc, 140, 58, 50, '#ffca9c', '#cc7468', '#743e60');
        sc.fillStyle = '#6a5a5a'; sc.fillRect(0, 95, W, 85);
        for (let i = 0; i < 90; i++) { const x = (i * 47 + 9) % W, y = 100 + ((i * 29) % 74); rect(sc, x, y, 8 + (i % 4) * 4, 1, i % 2 ? '#5c4e50' : '#7a6a66'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          clockTower(A.fc, 140 + ox, 99, 74, '#c8a07a', '#ffe0b4', '#fff2c8', '#8a4a3e', '#3a2a2c');
          clockTower(A.fc, 180 + ox, 99, 40, '#b8906e', '#f0d0a4', '#fff2c8', '#7a4038', '#3a2a2c');
          for (let k = 0; k < 4; k++) gable(A.fc, 232 + k * 58 + ox, 84, 44, 15, '#d8b892', '#96463a', '#5a3a28');
          for (let k = 0; k < 3; k++) gable(A.fc, 20 + k * 36 + ox, 88, 28, 11, '#cbb08a', '#7a3a34', '#5a3a28');
          for (let x = 24 + ox; x < 640 + ox; x += 70) { rect(A.nc, x, 96, 38, 3, '#7a6a62'); rect(A.nc, x, 96, 38, 1, '#a8968a'); rect(A.nc, x + 4, 93, 2, 3, '#4a3a3a'); rect(A.nc, x + 30, 93, 2, 3, '#4a3a3a'); }
          oldArcade(B.fc, 40 + ox, 300 + ox, 78, '#c09a76', '#ecc8a0'); oldArcade(B.fc, 360 + ox, 610 + ox, 80, '#b48e6c', '#e2bc94');
          for (let k = 0; k < 3; k++) { gable(B.fc, 80 + k * 70 + ox, 84, 40, 15, '#e0c49c', '#9a4838', '#5a3828'); windmill(B.fc, 470 + k * 20 + ox, 99, 38 - k * 4, '#c8a882', '#f2d8b0'); }
          hills(C.fc, 99, 4121, 34, '#8a7478', '#c8a8a0'); hills(C.fc, 99, 4131, 22, '#6e5c66', '#a88c8c');
          clockTower(C.fc, 250 + ox, 70, 44, '#c8a07a', '#ffe0b4', '#fff2c8', '#8a4a3e', '#3a2a2c');
          for (let k = 0; k < 7; k++) giantTree(C.fc, 64 + k * 64 + ox, 98, 30 + (k % 3) * 8, '#34543e', '#52744e', '#463224');
          for (let x = 30 + ox; x < 640 + ox; x += 120) { gable(C.nc, x, 90, 24, 10, '#d8bc96', '#8a4438', '#ffe6b0'); rect(C.nc, x + 6, 95, 4, 4, '#5a3a28'); }
        }
        treeLine(A.nc, 640, 98, 4141, ['#3a5a48', '#4c7254', '#608a60']); treeLine(B.nc, 640, 98, 4142, ['#3a5a48', '#4c7254', '#608a60']);
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: the luminous time capital. A giant golden ring gate, white
      // gold crystal spires, sky bridges, domes and a floating sanctuary.
      good: () => {
        const [sky, sc] = skyPane([['#0c2a5a', 14], ['#12467e', 28], ['#1c6a9c', 42], ['#3a9ab4', 56], ['#6cc8c0', 70], ['#a8e6c4', 82], ['#f0f2c0', 92]], 94);
        haloRings(sc, 240, 36, 16, '#ffe9a0', 3); sunCut(sc, 240, 36, 15, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 94);
        for (let b = 0; b < 3; b++) for (let x = 0; x < W; x++) { const y = 12 + b * 9 + Math.round(Math.sin(x * 0.028 + b * 1.4) * 6); if (x % 2 === b % 2) rect(sc, x, y, 1, 2, ['#ffe9a0', '#8fe8d8', '#9fd0ff'][b]); }
        cloud(sc, 40, 22, 80, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(sc, 150, 46, 58, '#ffffff', '#e6f4fa', '#aed6e8');
        rainbow(sc, 60, 94, 56);
        sc.fillStyle = '#2a8a9a'; sc.fillRect(0, 94, W, 86);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#237888' : '#3aa4b0');
        for (let i = 0; i < 60; i++) rect(sc, (i * 53 + 11) % W, 98 + ((i * 37) % 74), 2 + (i % 3), 1, '#e0f8e8');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          arcGate(A.fc, 300 + ox, 98, 64, '#ffe9a0', '#fffbe0', '#8fe8d8'); arcGate(A.fc, 300 + ox, 98, 46, '#bfeaf4', '#ffffff', '#ffe89a');
          for (const q of [[80, 58], [140, 40], [470, 62], [540, 44], [600, 36]]) spireCrystal(A.fc, q[0] + ox, 98, q[1], '#ffe9b8', '#ffffff', '#8fe8d8');
          for (let i = 0; i < 9; i++) { const x = 22 + i * 70 + ((i * 13) % 17) + ox; rect(A.nc, x, 96, 28, 4, '#f2fafc'); rect(A.nc, x, 96, 28, 1, '#ffffff'); crystalCluster(A.nc, x + 14, 96, 10 + (i % 3) * 4, '#ffe9b0', '#ffffff'); }
          const fp = slabPano(640, 98, 4212, { count: 20, minW: 14, maxW: 30, minH: 28, maxH: 82, baseCols: ['#fff4d8', '#f2e2bc', '#fffaf0', '#e8d8b8', '#f6ecd0'], edgeCols: ['#ffe9a0', '#8fe8d8', '#ffe08a'], winCols: ['#8fe8f8', '#5fe0d0', '#ffe89a', '#ffffff'], darkWinCols: ['#c8b890', '#b8a880'], winChance: 0.55, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.6, tierChance: 0.5, roofLights: '#ffe89a', beacon: '#8fe8d8' });
          B.fc.drawImage(fp, 0, 0);
          rect(B.fc, 40 + ox, 56, 240, 2, '#fff6dc'); rect(B.fc, 40 + ox, 56, 240, 1, '#ffffff'); for (let k = 0; k < 8; k++) rect(B.fc, 60 + k * 30 + ox, 58, 2, 8, '#ffe9a0');
          dome(B.fc, 430 + ox, 98, 24, '#fff4d8', '#ffffff', '#8fe8d8', '#ffe89a');
          for (let i = 0; i < 12; i++) { const x = 16 + i * 54 + ((i * 17) % 19) + ox; rect(B.nc, x, 96, 26, 4, '#f6ecd0'); rect(B.nc, x, 96, 26, 1, '#ffffff'); rect(B.nc, x + 5, 98, 16, 1, '#8fe8d8'); }
          hills(C.fc, 100, 4222, 30, '#5cc8b8', '#b0f0d8'); hills(C.fc, 101, 4232, 20, '#3aa8a0', '#7fe0d0');
          dome(C.fc, 240 + ox, 98, 28, '#fff4d8', '#ffffff', '#8fe8d8', '#ffe89a'); spireCrystal(C.fc, 240 + ox, 68, 32, '#ffe9b8', '#ffffff', '#8fe8d8');
          for (const q of [[80, 50], [150, 38], [430, 54], [520, 40], [600, 46]]) spireCrystal(C.fc, q[0] + ox, 98, q[1], '#ffe9b8', '#f6ecd0', '#8fe8d8');
          for (let a = 0; a < 360; a += 4) { const t = a * Math.PI / 180; rect(C.fc, Math.round(330 + ox + Math.cos(t) * 150), Math.round(34 + Math.sin(t) * 20), 2, 2, a % 20 === 0 ? '#ffe89a' : '#8fe8d8'); }
          for (let i = 0; i < 12; i++) { const x = 18 + i * 52 + ((i * 13) % 17) + ox; rect(C.nc, x, 96, 24, 4, '#f6ecd0'); rect(C.nc, x, 96, 24, 1, '#ffffff'); crystalCluster(C.nc, x + 12, 96, 8 + (i % 3) * 3, '#ffe9b0', '#ffffff'); }
        }
        monorail(C.nc, 88, '#fff4d8', '#ffffff', '#8fe8d8');
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the broken timeline. Cracked clock towers, a giant crashed
      // ring gate, tumbling debris and a burning time core under a red eclipse.
      bad: () => {
        const [sky, sc] = skyPane([['#140c1c', 14], ['#24122a', 28], ['#3a1a34', 42], ['#56243a', 56], ['#76303a', 70], ['#963c36', 82], ['#b84c30', 92]], 95);
        for (let dy = -20; dy <= 20; dy++) for (let dx = -20; dx <= 20; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 25 * 25 && d2 > 19 * 19) rect(sc, 230 + dx, 46 + dy, 1, 1, d2 > 23 * 23 ? '#9a2a3a' : '#ff7a5a'); }
        disc(sc, 230, 46, 19, '#100810');
        bolt(sc, 70, 10, 44, '#ffd0a0', 2); bolt(sc, 286, 20, 30, '#ff9a7a', 1);
        cloud(sc, 40, 26, 90, '#4a2838', '#2e1a2c', '#160e1c'); cloud(sc, 200, 36, 72, '#542c3a', '#341c2e', '#180e1e');
        for (let sx = 30; sx < W; sx += 60) smokePlume(sc, sx, 98, 28 + (sx % 3) * 10, '#241824', '#36242e');
        sc.fillStyle = '#241c2c'; sc.fillRect(0, 95, W, 85);
        for (let i = 0; i < 70; i++) { const x = (i * 43 + 7) % W, y = 100 + ((i * 31) % 74); rect(sc, x, y, 6 + (i % 4) * 4, 1, i % 2 ? '#1c1624' : '#32283a'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        const fp = badBlockPano(640, 99, 4401, { count: 20, minW: 14, maxW: 34, minH: 22, maxH: 66 }); A.fc.drawImage(fp, 0, 0);
        for (const ox of [-640, 0, 640]) {
          clockTower(A.fc, 120 + ox, 99, 66, '#4a3a48', '#7a5a5e', '#ff9a6a', '#3a2434', '#1a1220');
          clockTower(A.fc, 470 + ox, 99, 54, '#463644', '#74545a', '#ff8a5a', '#362032', '#1a1220');
          badSpire(A.fc, 250 + ox, 58, -1); badSpire(A.fc, 300 + ox, 46, 1); badSpire(A.fc, 580 + ox, 52, -1);
          for (let i = 0; i < 16; i++) rect(A.fc, (i * 41 + 13) % 640 + ox, 30 + (i * 23) % 50, 3, 2, i % 3 === 0 ? '#ff8a5a' : '#3a2c38');
          for (let i = 0; i < 12; i++) { const bx = 10 + i * 52 + ox; rect(A.nc, bx, 94, 38, 12, '#241c2a'); rect(A.nc, bx, 94, 38, 1, '#463644'); for (let k = 0; k < 4; k++) rect(A.nc, bx + 4 + k * 9, 97, 5, 4, k % 2 ? '#ff7a4a' : '#12101a'); if (i % 3 === 0) flame(A.nc, bx + 20, 94, 7); }
          hills(B.fc, 99, 4412, 26, '#34283a', '#5c4050');
          arcGate(B.fc, 300 + ox, 99, 52, '#5a4a5c', '#8a6a6c', '#ff8a5a'); for (let k = 0; k < 26; k++) rect(B.fc, 250 + k * 4 + ox, 44 + (k % 4) * 3, 3, 2, '#2a2030');
          badStacks(B.fc, [[120, 42], [500, 38]], ox);
          for (let i = 0; i < 10; i++) { const x = 22 + i * 64 + ((i * 13) % 19) + ox; deadTree(B.nc, x, 98 + (i % 2), 18 + (i % 3) * 6, '#1e1822'); if (i % 2 === 0) { rect(B.nc, x + 2, 96, 4, 3, '#ff7a4a'); flame(B.nc, x + 4, 90, 5); } }
          hills(C.fc, 99, 4422, 30, '#2e2434', '#563a48'); hills(C.fc, 99, 4432, 18, '#221a2a', '#42303e');
          for (let dy = -20; dy <= 20; dy++) for (let dx = -20; dx <= 20; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 20 * 20) rect(C.fc, 240 + ox + dx, 84 + dy, 1, 1, d2 > 15 * 15 ? '#ff8a4a' : d2 > 9 * 9 ? '#ffc060' : '#fff0b0'); }
          smokePlume(C.fc, 240 + ox, 64, 30, '#281c26', '#3c2830'); smokePlume(C.fc, 300 + ox, 76, 26, '#241822', '#36242c');
          for (let i = 0; i < 12; i++) deadTree(C.nc, 20 + i * 54 + ((i * 17) % 19) + ox, 98 + (i % 3), 20 + (i % 3) * 8, '#1e1a24');
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    },
    // RED MESA 19. Present: red-rock desert at golden hour.
    mesa: {
      // PAST: the ancient mesa. Big step temples, carved canyon walls, adobe
      // houses, rock pillars and rows of tall cacti under a hot sky.
      past: () => {
        const [sky, sc] = skyPane([['#5a2a4a', 14], ['#8a3e52', 28], ['#b8544e', 42], ['#d86e4a', 56], ['#ee8a4a', 70], ['#f8a85a', 82], ['#ffd088', 93]], 96);
        haloRings(sc, 250, 40, 22, '#ffe0a0', 2); sunRays(sc, 250, 40, 16, 110, 95, '#ffe2b0', 10); sunCut(sc, 250, 40, 20, ['#fffbe6', '#fff0bc', '#ffd888', '#ffb860'], 95);
        cloud(sc, 30, 26, 80, '#ffcc9a', '#d87a6a', '#7a3e5a'); cloud(sc, 150, 44, 60, '#ffc490', '#cc6e64', '#6e3854');
        sc.fillStyle = '#a05a40'; sc.fillRect(0, 95, W, 85);
        for (let i = 0; i < 80; i++) { const x = (i * 47 + 9) % W, y = 100 + ((i * 29) % 74); rect(sc, x, y, 8 + (i % 4) * 5, 1, i % 2 ? '#8e4c38' : '#b86e4c'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 5101, 22, '#8a4a4a', '#c8806a');
          cragFn(A.fc, 330 + ox, 99, 120, 30, '#a45e4a', '#e09a6e', '#6a3a38'); cragFn(A.fc, 230 + ox, 99, 90, 18, '#96564a', '#d08e6e', '#663a3a');
          stepTemple(A.fc, 110 + ox, 99, 62, '#c88a5e', '#f4c48a', '#6e3e36'); stepTemple(A.fc, 470 + ox, 99, 38, '#b87c54', '#e6b47e', '#6e3e36');
          for (let i = 0; i < 11; i++) cactus(A.nc, 16 + i * 60 + ((i * 13) % 19) + ox, 99, 22 + (i % 3) * 10, '#3e6a4a', '#6a9a62');
          for (let i = 0; i < 6; i++) { rect(A.nc, 30 + i * 105 + ox, 92, 10, 8, '#b07a52'); rect(A.nc, 30 + i * 105 + ox, 92, 10, 1, '#d8a470'); rect(A.nc, 34 + i * 105 + ox, 88, 2, 5, '#6e3e36'); }
          hills(B.fc, 99, 5111, 26, '#96524a', '#d48a6e'); hills(B.fc, 99, 5121, 14, '#7c4444', '#b87060');
          stepTemple(B.fc, 50 + ox, 99, 40, '#c88a5e', '#f4c48a', '#6e3e36'); stepTemple(B.fc, 250 + ox, 99, 66, '#d0946a', '#f8cc94', '#6e3e36'); stepTemple(B.fc, 540 + ox, 99, 44, '#bc8058', '#eab882', '#6e3e36');
          oldArcade(B.fc, 330 + ox, 470 + ox, 84, '#b47a52', '#e6b884');
          for (let i = 0; i < 12; i++) { const x = 14 + i * 54 + ((i * 17) % 17) + ox; rect(B.nc, x, 94, 30, 6, '#c08a5e'); rect(B.nc, x, 94, 30, 1, '#e8b884'); rect(B.nc, x + 4, 96, 22, 2, '#8a4a3e'); cactus(B.nc, x + 14, 94, 16 + (i % 3) * 6, '#3e6a4a', '#6a9a62'); }
          hills(C.fc, 99, 5131, 30, '#84484a', '#c67a66'); hills(C.fc, 99, 5141, 16, '#6e3a3e', '#aa665a');
          cragFn(C.fc, 40 + ox, 99, 190, 74, '#a45e4a', '#e09a6e', '#6a3a38'); cragFn(C.fc, 440 + ox, 99, 190, 66, '#9a5646', '#d69268', '#643638');
          stepTemple(C.fc, 330 + ox, 99, 56, '#d0946a', '#f8cc94', '#6e3e36');
          for (let i = 0; i < 8; i++) cactus(C.nc, 20 + i * 82 + ((i * 13) % 23) + ox, 99, 26 + (i % 3) * 10, '#34584a', '#5e8a62');
          for (let i = 0; i < 5; i++) { rect(C.nc, 50 + i * 130 + ox, 90, 12, 10, '#b07a52'); rect(C.nc, 50 + i * 130 + ox, 90, 12, 1, '#d8a470'); rect(C.nc, 55 + i * 130 + ox, 86, 2, 5, '#6e3e36'); }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: the solar mesa. Rows of solar towers on green terraced
      // ridges, glass domes, arc gates, crystal farms and groves of trees.
      good: () => {
        const [sky, sc] = skyPane([['#123e8e', 14], ['#1e5cae', 28], ['#3484cc', 42], ['#58aade', 56], ['#86cae8', 70], ['#b6e4ea', 82], ['#e6f6dc', 92]], 95);
        haloRings(sc, 70, 36, 16, '#fff2b0', 3); sunCut(sc, 70, 36, 15, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 95);
        cloud(sc, 170, 22, 84, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(sc, 280, 44, 60, '#ffffff', '#e6f4fa', '#aed6e8'); cloud(sc, 40, 58, 48, '#ffffff', '#e0f0f8', '#a4cfe6');
        sc.fillStyle = '#5eb87e'; sc.fillRect(0, 95, W, 85);
        for (let i = 0; i < 80; i++) { const x = (i * 47 + 9) % W, y = 100 + ((i * 29) % 74); rect(sc, x, y, 10 + (i % 4) * 5, 1, i % 2 ? '#4ea86e' : '#74cc90'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 5201, 16, '#5cc27e', '#a8ecb4');
          cragFn(A.fc, 80 + ox, 99, 150, 32, '#58b478', '#98e0a8', '#3e9462'); cragFn(A.fc, 420 + ox, 99, 170, 40, '#50aa74', '#90dc9e', '#3a8c5e');
          for (const q of [[130, 150, 54, 74], [190, 150, 54, 64], [480, 170, 50, 80], [560, 170, 50, 68]]) solarTower(A.fc, q[0] + ox, q[1], q[2], '#dff2f8', '#ffffff', '#ffe89a');
          dome(A.fc, 330 + ox, 99, 26, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); dome(A.fc, 372 + ox, 99, 16, '#e2f4fa', '#ffffff', '#4ad8ec', '#5fe0b0');
          arcGate(A.fc, 280 + ox, 99, 24, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let i = 0; i < 12; i++) { const x = 16 + i * 54 + ((i * 13) % 19) + ox; rect(A.nc, x, 96, 26, 4, '#f2fafc'); rect(A.nc, x, 96, 26, 1, '#ffffff'); crystalCluster(A.nc, x + 13, 96, 8 + (i % 3) * 3, '#9fe0ee', '#ffffff'); }
          hills(B.fc, 99, 5211, 30, '#6ec88c', '#b6ecc4'); hills(B.fc, 99, 5221, 18, '#4eb870', '#8fe0a0');
          for (let k = 0; k < 5; k++) dome(B.fc, 80 + k * 44 + ox, 98, 18, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0');
          solarTower(B.fc, 320 + ox, 98, 72, '#dff2f8', '#ffffff', '#ffe89a'); solarTower(B.fc, 390 + ox, 98, 52, '#dff2f8', '#ffffff', '#ffe89a'); solarTower(B.fc, 545 + ox, 98, 64, '#dff2f8', '#ffffff', '#ffe89a');
          for (let i = 0; i < 12; i++) { const x = 14 + i * 54 + ((i * 17) % 17) + ox; rect(B.nc, x, 95, 28, 4, '#f2fafc'); rect(B.nc, x, 95, 28, 1, '#ffffff'); rect(B.nc, x + 5, 97, 18, 1, '#4ad8ec'); }
          cragFn(C.fc, 50 + ox, 99, 170, 52, '#54ae76', '#94dea6', '#3a9060'); cragFn(C.fc, 430 + ox, 99, 180, 46, '#4ea870', '#8edaa0', '#368a5c');
          solarTower(C.fc, 120 + ox, 62, 42, '#dff2f8', '#ffffff', '#ffe89a'); solarTower(C.fc, 190 + ox, 58, 34, '#dff2f8', '#ffffff', '#ffe89a');
          dome(C.fc, 300 + ox, 98, 24, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); arcGate(C.fc, 300 + ox, 98, 32, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let k = 0; k < 5; k++) giantTree(C.nc, 40 + k * 110 + ox, 98, 26 + (k % 2) * 6, '#2e7a4e', '#54a862', '#4a3626');
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the cracked mesa. Dark gouged rock, a burning step temple,
      // oil derricks and smoke, broken blocks, glowing lava cracks, dead trees.
      bad: () => {
        const [sky, sc] = skyPane([['#1c1016', 12], ['#30161c', 26], ['#4c1e20', 40], ['#6e2a22', 54], ['#903a24', 68], ['#b24c28', 80], ['#d0622e', 90]], 95);
        for (let dy = -18; dy <= 18; dy++) for (let dx = -18; dx <= 18; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 23 * 23 && d2 > 17 * 17) rect(sc, 140 + dx, 44 + dy, 1, 1, d2 > 21 * 21 ? '#c84a2a' : '#ff9a50'); }
        disc(sc, 140, 44, 17, '#120a0e');
        cloud(sc, 40, 24, 86, '#54282a', '#341a1e', '#180c10'); cloud(sc, 180, 40, 66, '#5e2e2c', '#3a1e20', '#1a0e12');
        for (let sx = 30; sx < W; sx += 58) smokePlume(sc, sx, 97, 30 + (sx % 3) * 10, '#26161a', '#3a2222');
        sc.fillStyle = '#3c2228'; sc.fillRect(0, 95, W, 85);
        for (let i = 0; i < 80; i++) { const x = (i * 47 + 9) % W, y = 100 + ((i * 29) % 74); rect(sc, x, y, 8 + (i % 4) * 5, 1, i % 3 === 0 ? '#ff7a3a' : (i % 2 ? '#2c181e' : '#4c2c30')); }
        for (let i = 0; i < 5; i++) { const y = 104 + i * 16; let x = 0; while (x < W) { const len = 20 + ((x * 7 + i * 31) % 60); rect(sc, x, y + Math.round(Math.sin(x * 0.05 + i) * 3), len, 1, i % 2 ? '#ff8a3a' : '#ffbe5a'); x += len + 10 + (i * 7) % 20; } }
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 5301, 20, '#4a2628', '#7a4436');
          cragFn(A.fc, 60 + ox, 99, 170, 50, '#4a2a2c', '#7e4a3a', '#301a20'); cragFn(A.fc, 420 + ox, 99, 180, 58, '#44262a', '#764234', '#2c181e');
          stepTemple(A.fc, 320 + ox, 99, 50, '#5a3a36', '#8a5a48', '#221418'); stepTemple(A.fc, 360 + ox, 99, 30, '#523430', '#805242', '#221418');
          for (let i = 0; i < 10; i++) { const x = 14 + i * 62 + ((i * 13) % 19) + ox; deadTree(A.nc, x, 99, 18 + (i % 3) * 6, '#221418'); if (i % 3 === 0) flame(A.nc, x + 2, 99 - 18 - (i % 3) * 6 + 8, 6); }
          const fp = badBlockPano(640, 99, 5311, { count: 16, minW: 14, maxW: 34, minH: 18, maxH: 46 }); B.fc.drawImage(fp, 0, 0);
          derrick(B.fc, 110 + ox, 99, 46, '#2c1c20', '#6e4634'); flame(B.fc, 110 + ox, 53, 8); smokePlume(B.fc, 110 + ox, 48, 26, '#28161a', '#3c2222');
          derrick(B.fc, 430 + ox, 99, 38, '#2c1c20', '#6e4634'); flame(B.fc, 430 + ox, 61, 7); smokePlume(B.fc, 430 + ox, 56, 22, '#28161a', '#3c2222');
          for (let i = 0; i < 9; i++) { const x = 20 + i * 68 + ((i * 17) % 21) + ox; rect(B.nc, x, 94, 34, 9, '#2c1a20'); rect(B.nc, x, 94, 34, 1, '#5a3a34'); rect(B.nc, x + 6, 96, 8, 4, i % 2 ? '#ff7a3a' : '#140c10'); if (i % 2 === 0) flame(B.nc, x + 20, 94, 7); }
          hills(C.fc, 99, 5322, 30, '#44262a', '#74402f'); hills(C.fc, 99, 5332, 18, '#341c20', '#5c3028');
          cragFn(C.fc, 40 + ox, 99, 190, 62, '#4a2a2c', '#7e4a3a', '#301a20'); cragFn(C.fc, 440 + ox, 99, 190, 56, '#44262a', '#764234', '#2c181e');
          derrick(C.fc, 120 + ox, 74, 40, '#2c1c20', '#6e4634'); flame(C.fc, 120 + ox, 34, 8); smokePlume(C.fc, 120 + ox, 28, 24, '#28161a', '#3c2222');
          derrick(C.fc, 540 + ox, 78, 36, '#2c1c20', '#6e4634'); flame(C.fc, 540 + ox, 42, 7); smokePlume(C.fc, 540 + ox, 36, 22, '#28161a', '#3c2222');
          for (let i = 0; i < 12; i++) { const x = 18 + i * 54 + ((i * 17) % 19) + ox; if (i % 2) cactus(C.nc, x, 99, 14 + (i % 3) * 5, '#3a2c2c', '#5a403a'); else { deadTree(C.nc, x, 99, 18 + (i % 3) * 6, '#221418'); flame(C.nc, x + 2, 82, 6); } }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    },
    // NEON HARBOR 19. Present: neon-lit port city by the docks.
    harbor: {
      // PAST: the old port at dawn. A stone lighthouse, galleons in the bay,
      // brick warehouses, arcades, a windmill, gas lamps and wooden docks.
      past: () => {
        const [sky, sc] = skyPane([['#2a2a5e', 14], ['#44386e', 28], ['#6e4678', 42], ['#9a5874', 56], ['#c66e68', 70], ['#e88a60', 82], ['#ffb478', 93]], 94);
        stars(sc, 6601, 60, 34, ['#fff2c8', '#ffffff', '#cfe0ff']);
        sunRays(sc, 180, 60, 16, 104, 92, '#ffe0b0', 9); sunCut(sc, 180, 60, 18, ['#fffbe6', '#fff0bc', '#ffd888', '#ffb860'], 94);
        cloud(sc, 30, 26, 80, '#ffd0a8', '#d87e72', '#7c4466'); cloud(sc, 230, 42, 62, '#ffc89c', '#cc7468', '#743e60');
        sc.fillStyle = '#2a5a7a'; sc.fillRect(0, 94, W, 86);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#224c6c' : '#346c8c');
        for (let i = 0; i < 24; i++) rect(sc, (i * 61 + 7) % W, 98 + ((i * 43) % 68), 10 + (i % 4) * 6, 1, i % 2 ? '#3e7896' : '#ffcf8a');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 6101, 14, '#3e3e66', '#6e607e');
          beacon(A.fc, 90 + ox, 97, 44, '#d6c2a0', '#fff0cc', '#fff2b0');
          for (const q of [[160, 0.95], [290, 0.8], [430, 1.05], [560, 0.72]]) sailShip(A.fc, q[0] + ox, 90, q[1], '#5a3c30', '#c89a6a', '#f6e6c4');
          gable(A.fc, 350 + ox, 84, 36, 14, '#d8c09a', '#96463a', '#ffd88a'); gable(A.fc, 410 + ox, 86, 28, 12, '#cbb28c', '#7a3a34', '#ffd88a');
          for (let x = 24 + ox; x < 640 + ox; x += 64) { rect(A.nc, x, 95, 46, 7, '#8a6a44'); rect(A.nc, x, 95, 46, 1, '#c89a66'); rect(A.nc, x + 4, 93, 2, 2, '#5a4030'); rect(A.nc, x + 40, 93, 2, 2, '#5a4030'); }
          for (let x = 40 + ox; x < 640 + ox; x += 96) { rect(A.nc, x, 84, 2, 12, '#3a2c30'); rect(A.nc, x - 2, 82, 6, 3, '#4a3a40'); rect(A.nc, x - 1, 83, 4, 1, '#ffe6a8'); }
          oldArcade(B.fc, 40 + ox, 280 + ox, 76, '#a86e4a', '#e0ac78'); oldArcade(B.fc, 350 + ox, 600 + ox, 78, '#9e6646', '#d8a270');
          for (let k = 0; k < 5; k++) { gable(B.fc, 70 + k * 44 + ox, 82, 34, 14, k % 2 ? '#dcc49e' : '#cfb690', k % 2 ? '#964434' : '#7a3a30', '#ffd27a'); rect(B.fc, 80 + k * 44 + ox, 74, 12, 8, k === 2 ? '#b8503a' : '#8a7a62'); }
          windmill(B.fc, 520 + ox, 99, 42, '#c8b08a', '#f0dcb4');
          for (let x = 20 + ox; x < 640 + ox; x += 80) { rect(B.nc, x, 96, 34, 4, '#a07a50'); rect(B.nc, x, 96, 34, 1, '#d8b480'); rect(B.nc, x + 5, 90, 22, 6, '#8a5c3c'); rect(B.nc, x + 5, 90, 22, 1, '#bc8c5c'); rect(B.nc, x + 4, 92, 24, 1, '#4a3428'); }
          hills(C.fc, 99, 6121, 30, '#4e5674', '#8e8c9c'); hills(C.fc, 99, 6131, 18, '#3c4460', '#6e6e84');
          beacon(C.fc, 110 + ox, 74, 42, '#d6c2a0', '#fff0cc', '#fff2b0');
          for (let k = 0; k < 6; k++) giantTree(C.fc, 220 + k * 44 + ox, 98, 32 + (k % 2) * 8, '#2e4e4a', '#4c7262', '#463224');
          for (const q of [[450, 0.9], [570, 0.7]]) sailShip(C.fc, q[0] + ox, 92, q[1], '#50362c', '#c08e60', '#f0dcb8');
          for (let x = 30 + ox; x < 640 + ox; x += 100) { rect(C.nc, x, 94, 12, 10, '#7a5636'); rect(C.nc, x, 94, 12, 1, '#b08052'); rect(C.nc, x + 10, 96, 8, 8, '#8a6440'); rect(C.nc, x + 10, 96, 8, 1, '#bc8c5c'); }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: the tidal future. Sea turbines and glass domes in clean
      // blue water, a white port skyline with cranes, arc gates and a mag-lev.
      good: () => {
        const [sky, sc] = skyPane([['#0c4e9a', 14], ['#1268b2', 28], ['#2086c8', 42], ['#40a4de', 56], ['#6ec4e8', 70], ['#a2deee', 82], ['#d8f4e0', 93]], 93);
        haloRings(sc, 250, 34, 15, '#fff2b0', 2); sunCut(sc, 250, 34, 14, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 93);
        cloud(sc, 30, 22, 82, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(sc, 160, 44, 60, '#ffffff', '#e6f4fa', '#aed6e8');
        rainbow(sc, 60, 93, 56);
        sc.fillStyle = '#1e94b4'; sc.fillRect(0, 93, W, 87);
        for (let y = 96; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#1882a2' : '#2aa4c2');
        for (let i = 0; i < 60; i++) rect(sc, (i * 53 + 11) % W, 96 + ((i * 37) % 76), 2 + (i % 3), 1, '#c8f4f4');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 6201, 12, '#5cc27e', '#a8ecb4');
          for (const q of [[70, 56], [130, 42], [420, 64], [480, 46], [570, 50]]) turbine(A.fc, q[0] + ox, 96, q[1], '#f4fbfd', '#ffffff', '#ffffff');
          for (const q of [[240, 26], [300, 18]]) dome(A.fc, q[0] + ox, 95, q[1], '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0');
          arcGate(A.fc, 360 + ox, 95, 26, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let i = 0; i < 12; i++) { const x = 16 + i * 54 + ((i * 13) % 19) + ox; rect(A.nc, x, 95, 28, 4, '#f2fafc'); rect(A.nc, x, 95, 28, 1, '#ffffff'); rect(A.nc, x + 5, 97, 18, 1, '#4ad8ec'); }
          const fp = slabPano(640, 97, 6212, { count: 20, minW: 14, maxW: 30, minH: 26, maxH: 80, baseCols: ['#e4f2f8', '#d2e8f2', '#f2fafc', '#c2e0ee', '#ffffff'], edgeCols: ['#a8dcea', '#8cd0e4', '#5fe0b0'], winCols: ['#4ad8ec', '#8ceaf8', '#ffe89a', '#5fe0b0'], darkWinCols: ['#8cc4d8', '#7ab8d0'], winChance: 0.55, winW: 2, winH: 2, gapX: 2, gapY: 2, spireChance: 0.45, tierChance: 0.5, roofLights: '#5fe0b0' });
          B.fc.drawImage(fp, 0, 0);
          for (let k = 0; k < 2; k++) { const x = 80 + k * 250 + ox; lineRects(B.fc, x, 70, x + 44, 34, 14, '#eaf6fb', 3); lineRects(B.fc, x + 44, 34, x + 90, 46, 12, '#d2e8f2', 2); rect(B.fc, x + 84, 46, 10, 6, '#4ad8ec'); }
          for (let i = 0; i < 12; i++) { const x = 20 + i * 54 + ((i * 17) % 19) + ox; rect(B.nc, x, 96, 30, 4, '#f2fafc'); rect(B.nc, x, 96, 30, 1, '#ffffff'); crystalCluster(B.nc, x + 6, 96, 8 + (i % 3) * 3, '#a4e6f0', '#ffffff'); }
          hills(C.fc, 99, 6222, 30, '#6ec88c', '#b6ecc4'); hills(C.fc, 99, 6232, 20, '#4eb870', '#8fe0a0');
          dome(C.fc, 140 + ox, 98, 26, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); dome(C.fc, 500 + ox, 98, 22, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0');
          for (const q of [[250, 48], [320, 38], [390, 52]]) turbine(C.fc, q[0] + ox, 98, q[1], '#f4fbfd', '#ffffff', '#ffffff');
          for (let i = 0; i < 12; i++) { const x = 18 + i * 52 + ((i * 13) % 17) + ox; rect(C.nc, x, 96, 24, 4, '#f2fafc'); rect(C.nc, x, 96, 24, 1, '#ffffff'); rect(C.nc, x + 4, 98, 16, 1, '#4ad8ec'); }
        }
        monorail(C.nc, 86, '#dff2f8', '#ffffff', '#8fe8f8');
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the flooded rust port. Wrecked ships, sunken containers,
      // snapped gantry cranes, burning stacks, dead trees on a dead sea.
      bad: () => {
        const [sky, sc] = skyPane([['#160e18', 12], ['#28141e', 26], ['#421c22', 40], ['#602624', 54], ['#803426', 68], ['#a24428', 80], ['#c0582c', 90]], 94);
        for (let dy = -18; dy <= 18; dy++) for (let dx = -18; dx <= 18; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 23 * 23 && d2 > 17 * 17) rect(sc, 240 + dx, 48 + dy, 1, 1, d2 > 21 * 21 ? '#c84a2a' : '#ff9a50'); }
        disc(sc, 240, 48, 17, '#120a0e');
        cloud(sc, 30, 24, 86, '#54282a', '#341a1e', '#180c10'); cloud(sc, 170, 40, 66, '#5e2e2c', '#3a1e20', '#1a0e12');
        for (let sx = 30; sx < W; sx += 58) smokePlume(sc, sx, 97, 28 + (sx % 3) * 10, '#26161a', '#3a2222');
        sc.fillStyle = '#2e3a3a'; sc.fillRect(0, 94, W, 86);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#263032' : '#3a4848');
        for (let i = 0; i < 30; i++) rect(sc, (i * 61 + 7) % W, 98 + ((i * 43) % 70), 10 + (i % 4) * 6, 1, i % 3 === 0 ? '#c8462e' : '#202828');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          wreckShip(A.fc, 50 + ox, 90, 1.25, '#3a3030', '#6e5244', '#a8643a'); wreckShip(A.fc, 360 + ox, 92, 0.95, '#332c2e', '#5e4840', '#96583a');
          badStacks(A.fc, [[250, 42], [286, 34]], ox);
          for (let i = 0; i < 6; i++) { const x = 60 + i * 86 + ox; rect(A.fc, x, 76, 40, 14, ['#3e5048', '#5a3a34', '#3a3e52', '#4e4a34'][i % 4]); rect(A.fc, x, 76, 40, 1, '#7a6a5a'); for (let k = 0; k < 5; k++) rect(A.fc, x + 4 + k * 7, 79, 4, 8, '#241c22'); }
          for (let x = 24 + ox; x < 640 + ox; x += 76) { const ci = (x / 76 | 0) % 4; rect(A.nc, x, 88, 32, 14, ['#2e3e38', '#4a2e2c', '#2e3244', '#3e3a2a'][ci]); rect(A.nc, x, 88, 32, 1, '#5e5448'); rect(A.nc, x + 6, 92, 20, 2, ci % 2 ? '#ff7a3a' : '#141018'); if (ci === 0) flame(A.nc, x + 16, 88, 7); }
          lineRects(B.fc, 40 + ox, 62, 150 + ox, 30, 16, '#3a2c2c', 3); lineRects(B.fc, 150 + ox, 30, 280 + ox, 42, 14, '#2e2224', 2); rect(B.fc, 270 + ox, 42, 14, 8, '#5a4038'); flame(B.fc, 277 + ox, 42, 6);
          badStacks(B.fc, [[480, 40], [516, 32]], ox);
          for (let px = 330 + ox; px < 420 + ox; px += 22) { const hh = 20 - (((px - ox - 330) / 22 | 0) % 3) * 4; rect(B.fc, px, 99 - hh, 4, hh, '#2e262c'); rect(B.fc, px, 99 - hh, 1, hh, '#6e5244'); }
          for (let i = 0; i < 9; i++) { const x = 18 + i * 70 + ((i * 13) % 21) + ox; deadTree(B.nc, x, 98 + (i % 2), 18 + (i % 3) * 6, '#221a20'); if (i % 3 === 0) { rect(B.nc, x + 8, 94, 20, 8, '#3a2a2c'); flame(B.nc, x + 18, 94, 6); } }
          hills(C.fc, 99, 6322, 28, '#40282c', '#703e34'); hills(C.fc, 99, 6332, 18, '#321e24', '#582e2c');
          badStacks(C.fc, [[140, 46], [176, 38], [500, 42]], ox);
          lineRects(C.fc, 280 + ox, 70, 390 + ox, 38, 16, '#3a2c2c', 3); lineRects(C.fc, 390 + ox, 38, 520 + ox, 50, 14, '#2e2224', 2); rect(C.fc, 510 + ox, 50, 14, 8, '#5a4038'); flame(C.fc, 517 + ox, 50, 7);
          for (let i = 0; i < 12; i++) deadTree(C.nc, 20 + i * 54 + ((i * 17) % 19) + ox, 98 + (i % 3), 20 + (i % 3) * 8, '#1e1a24');
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    },
    // RIDGE PASS 19. Present: mountain pass with railway viaducts and chalets.
    ridge: {
      // PAST: the railway pass. A steam train on a stone viaduct, a tunnel
      // portal, alpine chalets, pines and snowy peaks under a dawn sky.
      past: () => {
        const [sky, sc] = skyPane([['#2a3060', 14], ['#484e82', 28], ['#7a5e8a', 42], ['#b06e80', 56], ['#dc8672', 70], ['#f6a878', 82], ['#ffd294', 93]], 96);
        sunRays(sc, 200, 48, 18, 110, 95, '#ffe2b4', 9); sunCut(sc, 200, 48, 19, ['#fffbe6', '#fff0bc', '#ffd888', '#ffb860'], 95);
        cloud(sc, 30, 24, 82, '#ffd2a6', '#d87e70', '#7a4466'); cloud(sc, 240, 40, 64, '#ffca9c', '#cc7468', '#743e60');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          snowPeak(A.fc, 20 + ox, 99, 170, 48, '#6a6a92', '#9a98b8', '#eef0f8'); snowPeak(A.fc, 420 + ox, 99, 190, 54, '#62628a', '#9290b0', '#eef0f8');
          for (let x = 10 + ox; x < 640 + ox; x += 60) { rect(A.fc, x, 78, 14, 22, '#8a7c90'); rect(A.fc, x, 78, 3, 22, '#c8b8c0'); rect(A.fc, x - 2, 74, 18, 5, '#6e6078'); }
          rect(A.fc, 10 + ox, 78, 600, 4, '#6a5c78'); rect(A.fc, 10 + ox, 78, 600, 1, '#c8b8c0');
          for (let x = 40 + ox; x < 620 + ox; x += 50) { rect(A.fc, x, 82, 4, 14, '#5a5068'); rect(A.fc, x, 82, 1, 14, '#8a7c90'); }
          steamTrain(A.fc, 60 + ox, 78, '#3a3a4e', '#6e4038', '#ffd88a');
          for (let x = 20 + ox; x < 640 + ox; x += 50) { rect(A.nc, x, 92, 2, 8, '#3a3444'); rect(A.nc, x - 3, 90, 8, 2, '#4a4454'); }
          pines(B.fc, 20 + ox, 640 + ox, 99, 7111, 30, '#2e4a4e', '#42686a', 28);
          cragFn(B.fc, 210 + ox, 99, 180, 52, '#7a6a80', '#b8a4b0', '#4e4658'); rect(B.fc, 272 + ox, 70, 56, 38, '#1e1a28'); arcGate(B.fc, 300 + ox, 99, 26, '#6a5c78', '#b8a4b0', null);
          gable(B.fc, 60 + ox, 82, 40, 16, '#d8bc98', '#8a4a3e', '#ffd88a'); gable(B.fc, 460 + ox, 84, 32, 14, '#ccb08c', '#7a4038', '#ffd88a'); gable(B.fc, 510 + ox, 86, 26, 12, '#d8bc98', '#8a4a3e', '#ffd88a');
          for (let k = 0; k < 16; k++) pines(B.nc, 14 + k * 40 + ox, 15 + k * 40 + ox, 99, 7120 + k, 18 + (k % 3) * 5, '#1e3e44', '#2e5a5c', 4);
          snowPeak(C.fc, 20 + ox, 99, 200, 60, '#5e6088', '#908eb0', '#f2f2fa'); snowPeak(C.fc, 420 + ox, 99, 200, 56, '#585a82', '#8a88aa', '#f2f2fa');
          for (let k = 0; k < 4; k++) { gable(C.fc, 180 + k * 80 + ox, 86, 44, 16, '#e0c49c', '#8a4438', '#ffd88a'); windmill(C.fc, 198 + k * 80 + ox, 88, 26, '#c8a882', '#f2d8b0'); }
          pines(C.nc, 20 + ox, 640 + ox, 99, 7131, 26, '#1a343c', '#2a5058', 20);
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: the alpine solar resort. Bright snow peaks, rows of solar
      // towers, glass domes, arc gates, crystal farms, green slopes, mag-lev.
      good: () => {
        const [sky, sc] = skyPane([['#10428e', 14], ['#1c62b2', 28], ['#348ad0', 42], ['#5cb2e2', 56], ['#8cd0ec', 70], ['#bae8ec', 82], ['#e6f8dc', 93]], 95);
        haloRings(sc, 250, 34, 15, '#fff2b0', 2); sunCut(sc, 250, 34, 14, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 95);
        cloud(sc, 30, 22, 84, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(sc, 150, 44, 62, '#ffffff', '#e6f4fa', '#aed6e8');
        rainbow(sc, 60, 95, 58);
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          snowPeak(A.fc, 20 + ox, 99, 150, 46, '#9ad8f0', '#c8f0fa', '#ffffff'); snowPeak(A.fc, 260 + ox, 99, 190, 58, '#8ad0ec', '#bceaf8', '#ffffff'); snowPeak(A.fc, 520 + ox, 99, 140, 42, '#94d4ee', '#c4eef8', '#ffffff');
          for (const q of [[135, 62], [190, 52], [395, 70], [450, 56]]) solarTower(A.fc, q[0] + ox, 99, q[1], '#dff2f8', '#ffffff', '#ffe89a');
          dome(A.fc, 250 + ox, 99, 22, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); arcGate(A.fc, 250 + ox, 99, 30, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let i = 0; i < 13; i++) { const x = 14 + i * 50 + ((i * 13) % 19) + ox; rect(A.nc, x, 96, 28, 4, '#f2fafc'); rect(A.nc, x, 96, 28, 1, '#ffffff'); crystalCluster(A.nc, x + 14, 96, 8 + (i % 3) * 4, '#a4e6f0', '#ffffff'); }
          hills(B.fc, 99, 7211, 34, '#6ec88c', '#b6ecc4'); hills(B.fc, 99, 7221, 20, '#4eb870', '#8fe0a0');
          for (let k = 0; k < 5; k++) dome(B.fc, 70 + k * 46 + ox, 98, 18, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0');
          solarTower(B.fc, 330 + ox, 98, 70, '#dff2f8', '#ffffff', '#ffe89a'); solarTower(B.fc, 400 + ox, 98, 52, '#dff2f8', '#ffffff', '#ffe89a'); solarTower(B.fc, 520 + ox, 98, 62, '#dff2f8', '#ffffff', '#ffe89a');
          for (let k = 0; k < 12; k++) { const x = 16 + k * 52 + ((k * 17) % 17) + ox; rect(B.nc, x, 95, 28, 4, '#f2fafc'); rect(B.nc, x, 95, 28, 1, '#ffffff'); rect(B.nc, x + 5, 97, 18, 1, '#4ad8ec'); }
          snowPeak(C.fc, 20 + ox, 99, 170, 52, '#a2dcf2', '#d4f4fc', '#ffffff'); snowPeak(C.fc, 400 + ox, 99, 180, 56, '#96d6f0', '#c8f0fa', '#ffffff');
          for (const q of [[95, 78], [160, 56], [480, 82], [550, 60], [610, 46]]) solarTower(C.fc, q[0] + ox, 99, q[1], '#dff2f8', '#ffffff', '#ffe89a');
          dome(C.fc, 300 + ox, 98, 26, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); arcGate(C.fc, 300 + ox, 98, 34, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let k = 0; k < 6; k++) giantTree(C.nc, 36 + k * 100 + ox, 98, 26 + (k % 2) * 6, '#2e7a4e', '#54a862', '#4a3626');
        }
        monorail(C.nc, 86, '#dff2f8', '#ffffff', '#8fe8f8');
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the volcanic pass. Burning peaks, a collapsed viaduct, oil
      // stacks, snapped overpasses, dead pines under a red eclipse.
      bad: () => {
        const [sky, sc] = skyPane([['#160e18', 12], ['#2a141e', 26], ['#461c22', 40], ['#642624', 54], ['#843426', 68], ['#a64428', 80], ['#c45a2c', 90]], 95);
        for (let dy = -18; dy <= 18; dy++) for (let dx = -18; dx <= 18; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 23 * 23 && d2 > 17 * 17) rect(sc, 220 + dx, 44 + dy, 1, 1, d2 > 21 * 21 ? '#c84a2a' : '#ff9a50'); }
        disc(sc, 220, 44, 17, '#120a0e');
        cloud(sc, 40, 24, 86, '#54282a', '#341a1e', '#180c10'); cloud(sc, 190, 40, 66, '#5e2e2c', '#3a1e20', '#1a0e12');
        for (let sx = 30; sx < W; sx += 62) smokePlume(sc, sx, 97, 30 + (sx % 3) * 10, '#26161a', '#3a2222');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          snowPeak(A.fc, 80 + ox, 99, 170, 64, '#4a2c34', '#70444a', '#6a3a34'); snowPeak(A.fc, 420 + ox, 99, 190, 72, '#442830', '#6a3e46', '#643634');
          flame(A.fc, 166 + ox, 52, 10); smokePlume(A.fc, 166 + ox, 46, 34, '#2c1a1c', '#44282a'); flame(A.fc, 516 + ox, 48, 10); smokePlume(A.fc, 516 + ox, 42, 34, '#2c1a1c', '#44282a');
          for (let k = 0; k < 6; k++) { const x = 10 + k * 60 + ox; rect(A.fc, x, 78, 14, 22, '#3a2c34'); rect(A.fc, x, 78, 3, 22, '#5c4650'); if (k === 2 || k === 3) { rect(A.fc, x - 4, 84, 22, 16, '#1c141c'); flame(A.fc, x + 6, 88, 6); } }
          rect(A.fc, 10 + ox, 78, 600, 4, '#30242c'); rect(A.fc, 10 + ox, 78, 600, 1, '#5c4650'); rect(A.fc, 250 + ox, 68, 90, 14, '#2e2228'); rect(A.fc, 250 + ox, 68, 90, 1, '#5a4038'); flame(A.fc, 290 + ox, 68, 8);
          for (let x = 30 + ox; x < 640 + ox; x += 70) deadTree(A.nc, x, 98, 16 + (x % 3) * 5, '#221a20');
          hills(B.fc, 99, 7311, 34, '#3e2630', '#6a3c40');
          badStacks(B.fc, [[110, 46], [144, 38], [470, 42], [504, 34]], ox);
          for (let px = 60 + ox; px < 420 + ox; px += 44) { const hh = 26 - (((px - ox - 60) / 44 | 0) % 3) * 4; rect(B.fc, px, 99 - hh, 6, hh, '#2e2630'); rect(B.fc, px, 99 - hh, 2, hh, '#5a4a54'); }
          lineRects(B.fc, 56 + ox, 68, 250 + ox, 78, 30, '#2e2630', 5); lineRects(B.fc, 250 + ox, 78, 300 + ox, 98, 16, '#241c28', 5); lineRects(B.fc, 300 + ox, 98, 440 + ox, 82, 24, '#2e2630', 5);
          for (let i = 0; i < 10; i++) deadTree(B.nc, 20 + i * 64 + ((i * 17) % 19) + ox, 98 + (i % 2), 18 + (i % 3) * 7, '#1e1a22');
          for (let x = 70 + ox; x < 640 + ox; x += 170) { rect(B.nc, x, 94, 30, 8, '#2e2228'); rect(B.nc, x, 94, 30, 1, '#523a38'); flame(B.nc, x + 15, 94, 8); }
          snowPeak(C.fc, 40 + ox, 99, 190, 76, '#422a32', '#6c4048', '#7a4034'); snowPeak(C.fc, 420 + ox, 99, 200, 68, '#3c262e', '#643a44', '#6e3a32');
          flame(C.fc, 135 + ox, 38, 11); smokePlume(C.fc, 135 + ox, 32, 36, '#2c1a1c', '#44282a'); flame(C.fc, 520 + ox, 44, 10); smokePlume(C.fc, 520 + ox, 38, 32, '#2c1a1c', '#44282a');
          for (let i = 0; i < 12; i++) deadTree(C.nc, 20 + i * 54 + ((i * 17) % 19) + ox, 98 + (i % 3), 18 + (i % 3) * 7, '#1e1a24');
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    },
    // STORM COAST 19. Present: storm-lashed coast road under black clouds.
    stormcoast: {
      // PAST: the old fishing coast at daybreak. A stone beacon on the crags,
      // galleons on a rough sea, arcaded wharves, a windmill, fishing huts.
      past: () => {
        const [sky, sc] = skyPane([['#243052', 14], ['#3c4468', 28], ['#665078', 42], ['#965c78', 56], ['#c27070', 70], ['#e88e62', 82], ['#ffbe84', 93]], 94);
        sunRays(sc, 150, 58, 16, 104, 92, '#ffe0b0', 8); sunCut(sc, 150, 58, 18, ['#fffbe6', '#fff0bc', '#ffd888', '#ffb860'], 94);
        cloud(sc, 20, 26, 96, '#b0888c', '#76546c', '#3c3050'); cloud(sc, 210, 40, 76, '#a88088', '#6e4e68', '#362c4c');
        sc.fillStyle = '#2a5a76'; sc.fillRect(0, 94, W, 86);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#224c68' : '#35708a');
        for (let i = 0; i < 36; i++) { const x = (i * 59 + 5) % W, y = 100 + ((i * 37) % 66); rect(sc, x, y + Math.round(Math.sin(x * 0.1) * 2), 16 + (i % 4) * 6, 1, i % 2 ? '#4a88a0' : '#ffe2b0'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          cragFn(A.fc, 30 + ox, 99, 160, 34, '#6a5a6c', '#a08c98', '#42384c'); cragFn(A.fc, 450 + ox, 99, 160, 28, '#62546a', '#988694', '#3c3448');
          beacon(A.fc, 110 + ox, 72, 42, '#d6c2a0', '#fff0cc', '#fff2b0');
          for (const q of [[180, 1.05], [300, 0.8], [360, 0.95], [560, 0.7]]) sailShip(A.fc, q[0] + ox, 92, q[1], '#4e3a34', '#bc9066', '#f2e0bc');
          gable(A.fc, 470 + ox, 84, 30, 12, '#d8c09a', '#96463a', '#ffd88a'); gable(A.fc, 520 + ox, 86, 26, 11, '#cbb28c', '#7a3a34', '#ffd88a');
          for (let x = 20 + ox; x < 640 + ox; x += 70) { rect(A.nc, x, 94, 40, 8, '#7a5c3c'); rect(A.nc, x, 94, 40, 1, '#b88c5c'); rect(A.nc, x + 6, 92, 3, 3, '#4e3a30'); rect(A.nc, x + 30, 92, 3, 3, '#4e3a30'); }
          for (let x = 40 + ox; x < 640 + ox; x += 110) { rect(A.nc, x, 96, 14, 6, '#8a6440'); rect(A.nc, x, 96, 14, 1, '#c0905c'); }
          oldArcade(B.fc, 30 + ox, 250 + ox, 78, '#a06a48', '#d8a470'); oldArcade(B.fc, 380 + ox, 610 + ox, 76, '#aa724e', '#e0ac78');
          for (let k = 0; k < 4; k++) { gable(B.fc, 70 + k * 42 + ox, 82, 32, 14, k % 2 ? '#dcc49e' : '#cfb690', k % 2 ? '#964434' : '#7a3a30', '#ffd27a'); rect(B.fc, 80 + k * 42 + ox, 74, 10, 8, k === 1 ? '#b8503a' : '#8a7a62'); }
          windmill(B.fc, 330 + ox, 99, 46, '#c8b08a', '#f0dcb4');
          for (let x = 20 + ox; x < 640 + ox; x += 80) { rect(B.nc, x, 96, 30, 4, '#9a7650'); rect(B.nc, x, 96, 30, 1, '#d0ac7c'); rect(B.nc, x + 4, 90, 20, 6, '#86583a'); rect(B.nc, x + 4, 90, 20, 1, '#b88858'); }
          cragFn(C.fc, 40 + ox, 99, 190, 46, '#62566c', '#9a8a9c', '#3e364c'); cragFn(C.fc, 400 + ox, 99, 190, 40, '#5a5068', '#928294', '#383046');
          beacon(C.fc, 140 + ox, 64, 44, '#d6c2a0', '#fff0cc', '#fff2b0');
          for (let k = 0; k < 5; k++) giantTree(C.fc, 240 + k * 40 + ox, 98, 30 + (k % 2) * 8, '#2e4a4a', '#4c6e62', '#463224');
          for (const q of [[450, 0.85], [560, 0.65]]) sailShip(C.fc, q[0] + ox, 92, q[1], '#4a3530', '#b88a60', '#eedcba');
          for (let x = 24 + ox; x < 640 + ox; x += 96) { rect(C.nc, x, 94, 12, 10, '#75533a'); rect(C.nc, x, 94, 12, 1, '#a87a50'); rect(C.nc, x + 10, 96, 8, 8, '#855f3e'); rect(C.nc, x + 10, 96, 8, 1, '#b88858'); }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // GOOD FUTURE: the tide and wind future. Sea turbines and floating glass
      // domes on a calm sea, white wind farms on green cliffs, arc gates,
      // crystal farms, a rainbow and a mag-lev over the bay.
      good: () => {
        const [sky, sc] = skyPane([['#0a3e86', 14], ['#1460b0', 28], ['#2288cc', 42], ['#44a8e0', 56], ['#74c8ea', 70], ['#a6e0ee', 82], ['#daf6de', 93]], 93);
        haloRings(sc, 250, 34, 15, '#fff2b0', 2); sunCut(sc, 250, 34, 14, ['#fffdf0', '#fff6c8', '#ffe89a', '#ffd47a'], 93);
        cloud(sc, 30, 22, 84, '#ffffff', '#e2f2fa', '#a8d2e8'); cloud(sc, 160, 44, 62, '#ffffff', '#e6f4fa', '#aed6e8');
        rainbow(sc, 120, 93, 62);
        sc.fillStyle = '#1e94b8'; sc.fillRect(0, 93, W, 87);
        for (let y = 96; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#1884a8' : '#2aa6c6');
        for (let i = 0; i < 60; i++) rect(sc, (i * 53 + 11) % W, 96 + ((i * 37) % 76), 2 + (i % 3), 1, '#c8f4f4');
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 8101, 16, '#5cc27e', '#a8ecb4');
          for (const q of [[70, 56], [130, 42], [420, 64], [480, 46], [570, 50]]) turbine(A.fc, q[0] + ox, 95, q[1], '#f4fbfd', '#ffffff', '#ffffff');
          for (const q of [[230, 28], [290, 20]]) dome(A.fc, q[0] + ox, 94, q[1], '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0');
          arcGate(A.fc, 360 + ox, 94, 28, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let i = 0; i < 12; i++) { const x = 16 + i * 54 + ((i * 13) % 19) + ox; rect(A.nc, x, 95, 28, 4, '#f2fafc'); rect(A.nc, x, 95, 28, 1, '#ffffff'); crystalCluster(A.nc, x + 14, 95, 8 + (i % 3) * 3, '#a4e6f0', '#ffffff'); }
          cragFn(B.fc, 60 + ox, 99, 170, 44, '#5cc27e', '#a4eab4', '#3e9a64'); cragFn(B.fc, 420 + ox, 99, 190, 50, '#56b87c', '#9ce6ae', '#3a9460');
          for (const q of [[100, 68, 56], [180, 68, 46], [480, 70, 60], [560, 68, 48]]) turbine(B.fc, q[0] + ox, q[1], q[2], '#f4fbfd', '#ffffff', '#ffffff');
          dome(B.fc, 300 + ox, 98, 26, '#eef8fc', '#ffffff', '#4ad8ec', '#5fe0b0'); arcGate(B.fc, 300 + ox, 98, 34, '#bfeaf4', '#ffffff', '#ffe89a');
          for (let i = 0; i < 12; i++) { const x = 18 + i * 52 + ((i * 17) % 17) + ox; rect(B.nc, x, 95, 28, 4, '#f2fafc'); rect(B.nc, x, 95, 28, 1, '#ffffff'); rect(B.nc, x + 5, 97, 18, 1, '#4ad8ec'); }
          cragFn(C.fc, 40 + ox, 99, 190, 58, '#54ae76', '#94dea6', '#3a9060'); cragFn(C.fc, 430 + ox, 99, 190, 52, '#4ea870', '#8edaa0', '#368a5c');
          for (const q of [[100, 58, 48], [160, 54, 40], [500, 62, 52], [570, 56, 42]]) turbine(C.fc, q[0] + ox, q[1], q[2], '#f4fbfd', '#ffffff', '#ffffff');
          for (const q of [[260, 58], [340, 70], [410, 52]]) turbine(C.fc, q[0] + ox, 98, q[1], '#f4fbfd', '#ffffff', '#ffffff');
          for (let i = 0; i < 12; i++) { const x = 16 + i * 52 + ((i * 13) % 17) + ox; rect(C.nc, x, 95, 26, 4, '#f2fafc'); rect(C.nc, x, 95, 26, 1, '#ffffff'); crystalCluster(C.nc, x + 13, 95, 8 + (i % 3) * 3, '#a4e6f0', '#ffffff'); }
        }
        monorail(C.nc, 86, '#dff2f8', '#ffffff', '#8fe8f8');
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      },
      // BAD FUTURE: the black storm. Waterspouts on a dead sea, wrecked ships,
      // lightning-struck beacons, burning derricks, dead trees under a red sky.
      bad: () => {
        const [sky, sc] = skyPane([['#120c1a', 14], ['#22122a', 28], ['#3a1a32', 42], ['#56243a', 56], ['#74303c', 70], ['#923c38', 82], ['#b24c30', 93]], 94);
        for (let dy = -18; dy <= 18; dy++) for (let dx = -18; dx <= 18; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= 24 * 24 && d2 > 18 * 18) rect(sc, 180 + dx, 44 + dy, 1, 1, d2 > 22 * 22 ? '#c84a3a' : '#ffb060'); }
        disc(sc, 180, 44, 18, '#0e0812');
        bolt(sc, 60, 16, 44, '#ffe0b0', 2); bolt(sc, 330, 10, 40, '#ffd0a0', 2); bolt(sc, 480, 30, 32, '#ffb890', 1); bolt(sc, 580, 14, 38, '#ffe0b0', 1);
        cloud(sc, 10, 22, 110, '#4a2838', '#2c1a2e', '#160e1e'); cloud(sc, 260, 34, 96, '#4e2c38', '#301c2e', '#180e1e'); cloud(sc, 420, 22, 100, '#48283a', '#2a1a2e', '#140e1c');
        for (let sx = 20; sx < W; sx += 56) smokePlume(sc, sx, 97, 26 + (sx % 3) * 10, '#22161e', '#32202a');
        sc.fillStyle = '#26303a'; sc.fillRect(0, 94, W, 86);
        for (let y = 98; y < 180; y += 4) rect(sc, 0, y, W, 1, y % 8 === 0 ? '#1e2830' : '#32404a');
        for (let i = 0; i < 36; i++) { const x = (i * 59 + 5) % W, y = 100 + ((i * 37) % 66); rect(sc, x, y + Math.round(Math.sin(x * 0.1) * 2), 14 + (i % 4) * 6, 1, i % 3 === 0 ? '#d8563a' : '#4a5a66'); }
        const A = viewPair(), B = viewPair(), C = viewPair();
        for (const ox of [-640, 0, 640]) {
          hills(A.fc, 99, 8301, 16, '#3a2838', '#5e3c48');
          waterspout(A.fc, 120 + ox, 26, 94, '#4a4058', '#6e6480'); waterspout(A.fc, 330 + ox, 34, 94, '#443c54', '#665e7a'); waterspout(A.fc, 540 + ox, 30, 94, '#4a4058', '#6e6480');
          wreckShip(A.fc, 190 + ox, 90, 1.0, '#322c34', '#5e4c4c', '#9a603a'); wreckShip(A.fc, 420 + ox, 92, 0.8, '#2e2a32', '#564646', '#8e5836');
          badStacks(A.fc, [[250, 36]], ox);
          for (let x = 14 + ox; x < 640 + ox; x += 70) { rect(A.nc, x, 92, 34, 10, '#22222e'); rect(A.nc, x, 92, 34, 1, '#4a4a5c'); rect(A.nc, x + 8, 95, 18, 2, '#d8563a'); }
          cragFn(B.fc, 50 + ox, 99, 170, 48, '#3e2c3a', '#644250', '#281c2a'); cragFn(B.fc, 430 + ox, 99, 180, 44, '#382836', '#5e3e4c', '#241a28');
          beacon(B.fc, 130 + ox, 64, 44, '#3a323e', '#66565e', '#ff8a4a'); beacon(B.fc, 520 + ox, 68, 38, '#3a323e', '#66565e', '#ff7a3a');
          derrick(B.fc, 300 + ox, 98, 42, '#2a1e26', '#5e4238'); flame(B.fc, 300 + ox, 56, 8); smokePlume(B.fc, 300 + ox, 50, 26, '#241620', '#36222a');
          for (let i = 0; i < 9; i++) { const x = 22 + i * 70 + ((i * 13) % 21) + ox; deadTree(B.nc, x, 98 + (i % 2), 18 + (i % 3) * 6, '#1e1822'); if (i % 3 === 0) { rect(B.nc, x + 8, 94, 18, 6, '#2e222c'); flame(B.nc, x + 17, 94, 6); } }
          hills(C.fc, 99, 8322, 28, '#342636', '#56384a');
          waterspout(C.fc, 130 + ox, 22, 95, '#4a4058', '#746a88'); waterspout(C.fc, 420 + ox, 30, 95, '#443c54', '#6a6280'); waterspout(C.fc, 560 + ox, 26, 95, '#4a4058', '#746a88');
          for (let i = 0; i < 12; i++) deadTree(C.nc, 20 + i * 54 + ((i * 17) % 19) + ox, 98 + (i % 3), 18 + (i % 3) * 7, '#1c1822');
          for (let x = 60 + ox; x < 640 + ox; x += 160) { rect(C.nc, x, 94, 28, 8, '#2a202c'); rect(C.nc, x, 94, 28, 1, '#4e3a42'); flame(C.nc, x + 14, 94, 7); }
        }
        return { sky: sky, views: [{ far: A.f, near: A.n }, { far: B.f, near: B.n }, { far: C.f, near: C.n }] };
      }
    }
  };

  // ---------------- bonus stage worlds ----------------
  // Colour-wash a skyline layer while keeping its transparent pixels, used by
  // the dusk harbor (warm wash over the night docks) and storm coast.
  function gradeArt(src, wash, wash2) {
    const [cv, c] = mk(src.width, src.height);
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    if (wash) { c.fillStyle = wash; c.fillRect(0, 0, cv.width, cv.height); }
    if (wash2) { c.fillStyle = wash2; c.fillRect(0, 0, cv.width, cv.height); }
    c.globalCompositeOperation = 'source-over';
    return cv;
  }
  // Jagged 1-2 px lightning bolt.
  function bolt(c, x, y, len, col, w) {
    let px = x, py = y;
    const n = Math.max(3, Math.round(len / 6));
    for (let i = 0; i < n; i++) {
      const nx = px + ((i % 2) ? -1 : 1) * (2 + (i % 3)), ny = py + Math.round(len / n);
      lineRects(c, px, py, nx, ny, 6, col, w || 1);
      px = nx; py = ny;
    }
  }
  // Flat-topped desert mesa / butte with sloped shoulders, strata and lit rim.
  function crag(c, x, base, w, h, col, hi, shade) {
    for (let i = 0; i < w; i++) {
      const u = i / Math.max(1, w - 1), sh = Math.min(1, Math.min(u, 1 - u) * 6);
      const hh = Math.round(h * (0.42 + 0.58 * sh));
      rect(c, x + i, base - hh, 1, hh + 8, col);
      rect(c, x + i, base - hh, 1, 1, hi);
      if ((i + x) % 11 < 2) rect(c, x + i, base - hh + 4, 1, hh - 2, shade);
      if ((i + x) % 17 === 0) rect(c, x + i, base - hh + 3, 1, 2, hi);
    }
  }
  function cactus(c, x, base, h, col, hi) {
    rect(c, x, base - h, 2, h, col); rect(c, x, base - h, 1, h, hi);
    rect(c, x - 3, base - Math.round(h * 0.6), 3, 2, col); rect(c, x - 3, base - Math.round(h * 0.6), 1, Math.round(h * 0.28), col);
    rect(c, x + 2, base - Math.round(h * 0.45), 3, 2, col); rect(c, x + 4, base - Math.round(h * 0.45), 1, Math.round(h * 0.22), col);
  }

  // RED MESA: high desert at golden hour. Rust and ochre mesas, cacti, a rock
  // arch, a mine headframe and adobe towns under a warm banded sunset sky.
  function buildMesa() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#34306a', 10], ['#523e78', 22], ['#864a74', 36], ['#be5860', 50], ['#e6764a', 64], ['#f6984c', 77], ['#ffba62', 88], ['#ffdc96', 96]], 95);
    sunRays(c, 236, 55, 20, 116, 93, '#ffe2a8', 9);
    sunCut(c, 236, 55, 22, ['#fffbe0', '#fff0b0', '#ffd87a', '#ffb65c'], 95);
    cloud(c, 34, 22, 78, '#ffd0a0', '#e8866a', '#8a4c6e');
    cloud(c, 128, 34, 60, '#ffd8a8', '#e88e70', '#8a4c6e');
    cloud(c, 270, 18, 58, '#ffd0a0', '#dc7e68', '#82486c');
    cloud(c, 18, 64, 50, '#ffc48c', '#e07a62', '#7c4468');
    c.fillStyle = '#c97a46'; c.fillRect(0, 95, W, 86);
    for (let y = 98; y < 180; y += 6) rect(c, 0, y, W, 2, y % 12 === 0 ? '#b86a3e' : '#d68a52');
    const [far, fc] = mk(640, 180), r = rng(8101);
    for (let i = 0; i < 9; i++) {
      const x = Math.round(r() * 640), w = 46 + Math.round(r() * 84), h = 18 + Math.round(r() * 34);
      const col = i % 3 === 0 ? '#a2463a' : i % 3 === 1 ? '#b2523e' : '#964236', hi = i % 2 ? '#e88a58' : '#f29c62';
      for (const ox of [-640, 0, 640]) crag(fc, x + ox, 100, w, h, col, hi, '#7e332e');
    }
    for (let i = 0; i < 26; i++) {
      const x = Math.round(r() * 640), y = 94 + Math.round(r() * 5);
      for (const ox of [-640, 0, 640]) { rect(fc, x + ox, y, 8, 5, '#e2c496'); rect(fc, x + ox - 1, y - 2, 10, 2, '#a8483a'); rect(fc, x + ox + 2, y + 1, 2, 2, '#ffe2a0'); }
    }
    const [near, nc] = mk(640, 180);
    hills(nc, 106, 8203, 8, '#b0623e', '#dd8a5a');
    for (let i = 0; i < 12; i++) {
      const x = 18 + i * 56 + ((i * 13) % 19), base = 98 + (i % 3) * 2;
      for (const ox of [-640, 0, 640]) {
        if (i % 4 === 0) { rect(nc, x + ox, base - 18, 16, 14, '#d8b88a'); rect(nc, x + ox - 2, base - 21, 20, 4, '#a8483a'); rect(nc, x + ox + 3, base - 14, 4, 5, '#5a3a34'); rect(nc, x + ox + 9, base - 14, 3, 5, '#5a3a34'); rect(nc, x + ox, base - 18, 16, 1, '#f2d8a8'); }
        else { cactus(nc, x + ox, base, 12 + (i % 5) * 2, '#3f6a44', '#6f9658'); rect(nc, x + ox + 14, base - 4, 10, 5, '#a85a3c'); rect(nc, x + ox + 14, base - 4, 10, 1, '#dd8a5a'); }
      }
    }
    return { sky: sky, far: far, near: near };
  }
  // RED MESA left: a canyon cut with rock walls, a natural arch and a mine.
  function mesaCanyon() {
    const [far, fc] = mk(640, 180);
    for (const ox of [-640, 0, 640]) {
      crag(fc, 8 + ox, 99, 128, 62, '#a64a3a', '#ee985e', '#823830');
      crag(fc, 112 + ox, 99, 80, 46, '#b85642', '#f4a668', '#8c3e32');
      crag(fc, 448 + ox, 99, 88, 52, '#aa4c3c', '#ec945c', '#843a32');
      crag(fc, 520 + ox, 99, 124, 68, '#9c4438', '#e88a58', '#7c342e');
      crag(fc, 252 + ox, 70, 138, 18, '#b85642', '#f4a668', '#8a3c32');
      rect(fc, 262 + ox, 76, 22, 26, '#a64a3a'); rect(fc, 262 + ox, 76, 2, 26, '#ee985e');
      rect(fc, 360 + ox, 76, 22, 26, '#a64a3a'); rect(fc, 360 + ox, 76, 2, 26, '#ee985e');
      // distant buttes through the canyon gap
      crag(fc, 300 + ox, 99, 22, 14, '#8c4658', '#c47a86', '#6e3a52');
      crag(fc, 332 + ox, 99, 18, 10, '#8c4658', '#c47a86', '#6e3a52');
    }
    const [near, nc] = mk(640, 180);
    hills(nc, 108, 8301, 6, '#c07044', '#e69a62');
    for (const ox of [-640, 0, 640]) {
      // wooden mine headframe
      const mx = 84 + ox;
      rect(nc, mx, 76, 3, 26, '#5a4030'); rect(nc, mx + 34, 76, 3, 26, '#5a4030'); rect(nc, mx - 2, 74, 41, 4, '#8a6440'); rect(nc, mx - 2, 74, 41, 1, '#d0a064');
      lineRects(nc, mx + 4, 78, mx + 34, 102, 16, '#8a6440', 1); lineRects(nc, mx + 34, 78, mx + 4, 102, 16, '#8a6440', 1);
      disc(nc, mx + 19, 74, 6, '#c89658'); disc(nc, mx + 19, 74, 3, '#4a3326'); rect(nc, mx + 18, 54, 2, 14, '#5a4030'); rect(nc, mx + 18, 54, 12, 3, '#a8483a');
      rect(nc, mx - 10, 91, 26, 11, '#7a5a40'); rect(nc, mx - 14, 88, 34, 5, '#604530');
      for (let k = 0; k < 4; k++) rect(nc, 182 + k * 118 + ox, 90, 26, 3, '#6a4a34');
      for (let k = 0; k < 5; k++) { cactus(nc, 168 + k * 96 + ox, 100 + (k % 2), 12 + (k % 3) * 3, '#3f6a44', '#6f9658'); }
    }
    return { far: far, near: near };
  }
  // RED MESA right: a giant sandstone arch, open desert and a lonely gas stop.
  function mesaArch() {
    const [far, fc] = mk(640, 180);
    for (const ox of [-640, 0, 640]) {
      crag(fc, 30 + ox, 99, 118, 30, '#8a4860', '#c47a86', '#6e3a52');
      crag(fc, 210 + ox, 99, 86, 22, '#8a4860', '#c47a86', '#6e3a52');
      crag(fc, 440 + ox, 99, 150, 36, '#8a4860', '#c47a86', '#6e3a52');
    }
    const [near, nc] = mk(640, 180);
    hills(nc, 107, 8401, 7, '#b4623e', '#de8c5c');
    for (const ox of [-640, 0, 640]) {
      // huge sandstone arch
      const ax = 300 + ox;
      crag(nc, ax, 62, 104, 14, '#c26a44', '#f4a668', '#96493a');
      crag(nc, ax + 6, 99, 22, 38, '#b85c40', '#ee985e', '#8a3f36');
      crag(nc, ax + 76, 99, 22, 38, '#b85c40', '#ee985e', '#8a3f36');
      rect(nc, ax + 14, 74, 76, 10, 'rgba(0,0,0,0)');
      // gas stop with a tall sign
      const gx = 74 + ox;
      rect(nc, gx, 86, 44, 16, '#d8c4a0'); rect(nc, gx - 4, 81, 52, 6, '#a8483a'); rect(nc, gx - 4, 81, 52, 1, '#e88862');
      rect(nc, gx + 6, 92, 10, 8, '#40505c'); rect(nc, gx + 26, 92, 10, 8, '#40505c'); rect(nc, gx + 4, 96, 38, 2, '#f2ead2');
      rect(nc, gx + 46, 62, 4, 40, '#5a4636'); rect(nc, gx + 38, 50, 20, 14, '#1b2630'); rect(nc, gx + 40, 52, 16, 10, '#ffb44e'); rect(nc, gx + 43, 55, 10, 4, '#7a2e18');
      for (let k = 0; k < 4; k++) cactus(nc, 178 + k * 104 + ox, 100 + (k % 2), 13 + (k % 3) * 3, '#3f6a44', '#6f9658');
    }
    return { far: far, near: near };
  }

  // DUSK HARBOR: the night docks graded warm under a violet and amber sunset.
  function buildHarbor() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#101838', 11], ['#1c1f48', 23], ['#352658', 35], ['#5c2c5c', 47], ['#8e3c5a', 58], ['#c45850', 69], ['#ec8250', 79], ['#ffb66a', 88], ['#ffd48c', 95]], 92);
    stars(c, 5150, 24, 34, ['#f0e0c8', '#c8c0e0']);
    sunCut(c, 92, 66, 20, ['#fff6d4', '#ffe6a2', '#ffc870', '#ff9c56'], 93);
    cloud(c, 28, 24, 86, '#e8a0a0', '#a85a7a', '#4a2c5a');
    cloud(c, 148, 14, 70, '#d89098', '#8e4c74', '#3e2856');
    cloud(c, 236, 32, 78, '#c88898', '#844870', '#382452');
    cloud(c, 132, 58, 56, '#f0a880', '#b8686c', '#5a345c');
    cloud(c, 262, 62, 46, '#e09882', '#a65a6c', '#52305a');
    c.fillStyle = '#23365e'; c.fillRect(0, 92, W, 88);
    for (let y = 94; y < 180; y += 4) rect(c, 0, y, W, 1, y % 8 === 0 ? '#1b2c52' : '#2c4470');
    const rr = rng(5511);
    for (let y = 94; y < 158; y += 3) {
      const t = (y - 94) / 64, wd = 5 + Math.floor(t * 24), off = Math.floor((rr() - 0.5) * 10 * (0.3 + t));
      rect(c, 92 - wd / 2 + off, y, wd, 1, t < 0.5 ? '#ffd088' : '#f09c68');
      rect(c, 92 - wd / 4 + off, y, Math.max(2, wd / 2), 1, '#fff0c0');
    }
    for (let i = 0; i < 46; i++) { const x = Math.floor(rr() * W), y = 96 + Math.floor(rr() * 70); rect(c, x, y, 2 + Math.floor(rr() * 4), 1, rr() > 0.5 ? '#ffcf8a' : '#3c5880'); }
    const base = buildSkyway();
    const far = gradeArt(base.far, 'rgba(255,126,72,0.24)', 'rgba(96,48,110,0.20)');
    const near = gradeArt(base.near, 'rgba(255,126,72,0.18)', 'rgba(70,44,112,0.18)');
    return { sky: sky, far: far, near: near };
  }
  function harborQuay() {
    const v = skywayHarbor();
    return { far: gradeArt(v.far, 'rgba(255,126,72,0.22)', 'rgba(96,48,110,0.16)'), near: gradeArt(v.near, 'rgba(255,126,72,0.16)', 'rgba(70,44,112,0.14)') };
  }
  function harborDocks() {
    const v = skywayReactor();
    return { far: gradeArt(v.far, 'rgba(255,126,72,0.22)', 'rgba(96,48,110,0.16)'), near: gradeArt(v.near, 'rgba(255,126,72,0.16)', 'rgba(70,44,112,0.14)') };
  }

  // GOLD RIDGE: rolling mountain ridges and pine forest in late golden light.
  function buildRidge() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#234a88', 11], ['#3c6ca8', 24], ['#5e90be', 38], ['#8eb4ca', 52], ['#c8c69c', 64], ['#efc47c', 76], ['#ffd47a', 86], ['#ffe4a0', 95]], 93);
    sunRays(c, 76, 56, 18, 112, 92, '#fff0c0', 8);
    sunCut(c, 76, 56, 21, ['#fffce8', '#fff2bc', '#ffe08a', '#ffc468'], 94);
    cloud(c, 134, 18, 86, '#ffffff', '#e6eef0', '#a8bccc');
    cloud(c, 244, 34, 62, '#fff9ec', '#ecdcc4', '#b0a8a8');
    cloud(c, 20, 30, 56, '#fff9ec', '#e4d4bc', '#a8a0a8');
    ridge(c, 94, 9131, 15, '#74889a', '#aec0b8');
    c.fillStyle = '#b08e44'; c.fillRect(0, 94, W, 86);
    for (let y = 98; y < 180; y += 7) rect(c, 0, y, W, 2, y % 14 === 0 ? '#9c7a38' : '#c29c4c');
    const [far, fc] = mk(640, 180);
    hills(fc, 98, 9101, 38, '#60769a', '#9cb2bc');
    hills(fc, 99, 9202, 30, '#768478', '#c4b98a');
    hills(fc, 100, 9303, 22, '#8a884e', '#dcbe70');
    for (let i = 0; i < 12; i++) { const x = 22 + i * 54 + ((i * 17) % 23); for (const ox of [-640, 0, 640]) { rect(fc, x + ox, 62 + (i % 4) * 3, 12, 2, '#eef2f0'); rect(fc, x + ox + 3, 60 + (i % 4) * 3, 6, 2, '#ffffff'); } }
    const [near, nc] = mk(640, 180);
    hills(nc, 106, 9404, 16, '#7c7a40', '#d4ae5e');
    treeLine(nc, 640, 100, 9505, ['#1e4a3a', '#2c6046', '#3e7650']);
    for (let i = 0; i < 18; i++) {
      const x = 14 + i * 35 + ((i * 11) % 15), base = 100 + (i % 3);
      for (const ox of [-640, 0, 640]) { rect(nc, x + ox, base - 10, 2, 10, '#3a2c22'); rect(nc, x + ox - 2, base - 8, 6, 2, '#4e8048'); rect(nc, x + ox - 4, base - 5, 10, 2, '#3f703e'); rect(nc, x + ox - 1, base - 12, 4, 2, '#5e9452'); }
    }
    for (const ox of [-640, 0, 640]) {
      const x = 300 + ox;
      rect(nc, x, 88, 34, 12, '#d8c8a4'); rect(nc, x - 3, 84, 40, 5, '#a5442e'); rect(nc, x - 3, 84, 40, 1, '#dc7a5a');
      rect(nc, x + 6, 91, 6, 5, '#4a5a64'); rect(nc, x + 20, 91, 6, 5, '#4a5a64'); rect(nc, x + 15, 72, 2, 12, '#5a4634'); rect(nc, x + 17, 72, 9, 5, '#ffd45c');
    }
    return { sky: sky, far: far, near: near };
  }
  // GOLD RIDGE left: a mirror lake in a pine valley, a cabin and a balloon.
  function ridgeValley() {
    const [far, fc] = mk(640, 180);
    hills(fc, 98, 9601, 30, '#6a7e96', '#a8b8b4');
    hills(fc, 99, 9702, 20, '#7e8866', '#cfbe8a');
    rect(fc, 0, 96, 640, 12, '#4a86a2');
    for (let y = 97; y < 106; y += 2) rect(fc, 0, y, 640, 1, y % 4 === 0 ? '#3a7490' : '#66a0b4');
    for (let i = 0; i < 18; i++) { const x = (i * 41 + 9) % 620; rect(fc, x, 98 + (i % 3) * 2, 10 + (i % 4) * 3, 1, '#ffe2a0'); }
    const [near, nc] = mk(640, 180);
    hills(nc, 108, 9803, 12, '#6f703a', '#c8ab5e');
    treeLine(nc, 640, 102, 9904, ['#1e4a3a', '#2c6046', '#4a8054']);
    for (const ox of [-640, 0, 640]) {
      const x = 210 + ox;
      rect(nc, x, 90, 26, 11, '#c8a074'); rect(nc, x - 3, 86, 32, 5, '#8a4a34'); rect(nc, x + 5, 94, 4, 4, '#4a5a64'); rect(nc, x + 16, 94, 4, 4, '#4a5a64');
      rect(nc, x + 21, 76, 3, 14, '#5a4634'); rect(nc, x + 12, 78, 2, 10, '#5a4634');
      const bx = 460 + ox, by = 60;
      disc(fc, bx, by, 8, '#fff0b0'); rect(fc, bx - 7, by - 4, 14, 3, '#e8604c'); rect(fc, bx - 5, by + 2, 10, 3, '#3a8aa0'); rect(fc, bx - 1, by + 8, 3, 3, '#5a4634'); rect(fc, bx - 2, by + 11, 5, 3, '#8a5a3a');
    }
    return { far: far, near: near };
  }
  // GOLD RIDGE right: the high ridge with a gold mine, radio mast and lamps.
  function ridgeSummit() {
    const [far, fc] = mk(640, 180);
    hills(fc, 98, 10101, 34, '#687a92', '#a8b8b0');
    for (const ox of [-640, 0, 640]) {
      const x = 110 + ox;
      rect(fc, x, 66, 3, 32, '#5a4636'); rect(fc, x + 26, 66, 3, 32, '#5a4636'); rect(fc, x + 2, 64, 25, 4, '#7a5a3a'); rect(fc, x + 2, 64, 25, 1, '#c89858');
      lineRects(fc, x + 3, 68, x + 25, 94, 14, '#8a6a44', 1); lineRects(fc, x + 25, 68, x + 3, 94, 14, '#8a6a44', 1);
      disc(fc, x + 14, 64, 4, '#c89858'); disc(fc, x + 14, 64, 2, '#5a4636'); rect(fc, x + 14, 54, 2, 7, '#5a4636');
      const tx = 452 + ox;
      rect(fc, tx, 44, 2, 54, '#8a3c32'); for (let k = 0; k < 4; k++) rect(fc, tx - 5 - k, 52 + k * 9, 12 + k * 2, 1, '#c8584a'); rect(fc, tx, 41, 2, 3, '#ffe08a');
    }
    const [near, nc] = mk(640, 180);
    for (let x = 0; x < 640; x++) {
      const u = (x / 640) * Math.PI * 2, h = 18 + 9 * Math.sin(u + 1.1) + 4 * Math.sin(u * 3 + 0.4);
      for (const ox of [-640, 0, 640]) { rect(nc, x + ox, 102 - h, 1, h + 14, '#7a6a3a'); rect(nc, x + ox, 102 - h, 1, 2, '#e0bc6a'); if (x % 13 === 0) rect(nc, x + ox, 102 - h + 6, 1, 3, '#c89a4c'); }
    }
    treeLine(nc, 640, 98, 10202, ['#1e4a3a', '#2c6046', '#427a50']);
    for (let lx = 24; lx < 640; lx += 96) { rect(nc, lx, 84, 2, 18, '#4a3c2c'); rect(nc, lx - 2, 82, 6, 2, '#5c4a34'); rect(nc, lx - 1, 83, 4, 1, '#ffe4a0'); }
    return { far: far, near: near };
  }

  // STORM COAST: dark thunder clouds, lightning, a rough bay and rain haze.
  function buildStormCoast() {
    const [sky, c] = mk(W, 180);
    makeSkyBands(c, [['#0b1322', 12], ['#13203a', 26], ['#1b2d48', 40], ['#243a56', 54], ['#304a66', 68], ['#3f5c76', 80], ['#527086', 90], ['#688694', 97]], 94);
    cloud(c, 4, 14, 116, '#4a627a', '#31465c', '#182840');
    cloud(c, 112, 6, 98, '#56708a', '#364c62', '#1a2a42');
    cloud(c, 214, 20, 108, '#48607a', '#2e445a', '#16263e');
    cloud(c, 60, 46, 84, '#3e566e', '#283e54', '#122038');
    cloud(c, 178, 52, 96, '#425a72', '#2a4056', '#14223a');
    cloud(c, 268, 62, 60, '#3a526a', '#243a50', '#0e1c34');
    rect(c, 92, 34, 34, 2, '#7a98a8'); rect(c, 100, 32, 18, 2, '#a8c4cc'); rect(c, 106, 36, 8, 1, '#d8eadc');
    bolt(c, 118, 38, 46, '#eaf6ff', 2); bolt(c, 132, 48, 24, '#9fd0f0', 1);
    bolt(c, 246, 56, 30, '#cfe8ff', 1); bolt(c, 20, 44, 22, '#7fb0d0', 1);
    const r = rng(6061);
    for (let i = 0; i < 90; i++) { const x = Math.floor(r() * W), y = 50 + Math.floor(r() * 42); rect(c, x, y, 1, 3 + (i % 2), 'rgba(170,204,228,0.28)'); }
    c.fillStyle = '#203c5a'; c.fillRect(0, 94, W, 86);
    for (let y = 96; y < 180; y += 4) rect(c, 0, y, W, 1, y % 8 === 0 ? '#193450' : '#294866');
    const base = buildCoast();
    const far = gradeArt(base.far, 'rgba(10,24,48,0.52)', 'rgba(20,36,64,0.26)');
    const near = gradeArt(base.near, 'rgba(10,24,48,0.48)', 'rgba(24,40,66,0.22)');
    const nc = near.getContext('2d');
    for (const ox of [-640, 0, 640]) for (let x = 24 + ox; x < 640 + ox; x += 58) { rect(nc, x, 92, 3, 2, '#ffd27a'); rect(nc, x + 22, 86, 2, 2, '#ffb05c'); }
    return { sky: sky, far: far, near: near };
  }
  function stormBay() {
    const v = coastBay();
    return { far: gradeArt(v.far, 'rgba(10,24,48,0.55)', 'rgba(24,42,70,0.25)'), near: gradeArt(v.near, 'rgba(10,24,48,0.5)', 'rgba(26,44,72,0.2)') };
  }
  function stormCliffs() {
    const v = coastCliffs();
    return { far: gradeArt(v.far, 'rgba(10,24,48,0.55)', 'rgba(24,42,70,0.25)'), near: gradeArt(v.near, 'rgba(10,24,48,0.5)', 'rgba(26,44,72,0.2)') };
  }

  // ---------------- sky blimps ----------------
  // SKYWAY 19 and PARADOX CITY fly advertising blimps in the sky. Each era has
  // its own colours and each blimp has a sign line that fits its panel.
  const BLIMP_TEXT = {
    skyway: ['SKYWAY 19', 'NIGHT RUN', '19 NORTH'],
    paradox: ['PARADOX CITY', 'TIME GATE', 'SOLAR RUN']
  };
  Art.BLIMP_STAGES = { skyway: 1, paradox: 1 };
  const BLIMP_PAL = {
    present: { body: '#e8e4d8', hi: '#ffffff', shade: '#b8b4a8', dark: '#8a867c', fin: '#c8402e', panel: '#16202c', ink: '#ffd36a', gond: '#5c6874' },
    past: { body: '#f0e0b8', hi: '#fff4d8', shade: '#c8a878', dark: '#9a7c54', fin: '#9a4a32', panel: '#3a2a1e', ink: '#ffe0a0', gond: '#6a5440' },
    good: { body: '#efd3a4', hi: '#fff1d2', shade: '#c08c58', dark: '#8a5c30', fin: '#e0653c', panel: '#3a2312', ink: '#ffd36a', gond: '#7a5430' },
    bad: { body: '#4a3a38', hi: '#6e5244', shade: '#2e2628', dark: '#1c1618', fin: '#6e4a3a', panel: '#141018', ink: '#ff8a4a', gond: '#2a2224' }
  };
  const blimpCache = {};
  function blimpSprite(era, label) {
    const k = era + '|' + label;
    if (blimpCache[k]) return blimpCache[k];
    const P = BLIMP_PAL[era] || BLIMP_PAL.present;
    const [cv, c] = mk(96, 34);
    const cx = 46, cy = 14, rx = 34, ry = 10;
    for (let dy = -ry; dy <= ry; dy++) {
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      rect(c, cx - hw, cy + dy, hw * 2, 1, dy < -ry * 0.45 ? P.hi : dy > ry * 0.45 ? P.shade : P.body);
    }
    rect(c, cx - 22, cy - ry + 1, 36, 1, P.hi);
    for (const r0 of [-18, -6, 8, 20]) rect(c, cx + r0, cy - ry + 1, 1, ry * 2 - 1, P.shade);
    poly(c, cx + rx - 3, cy - 1, 93, cy - 10, 93, cy - 1, cx + rx + 2, cy + 2, P.fin);
    poly(c, cx + rx - 3, cy + 2, 93, cy + 9, 93, cy + 2, cx + rx + 2, cy, P.fin);
    rect(c, cx - rx - 2, cy - 2, 4, 4, P.dark);
    // sign panel with a LED line that always fits
    rect(c, cx - 25, cy - 6, 50, 11, P.dark); rect(c, cx - 24, cy - 5, 48, 9, P.panel);
    microText(c, label, cx, cy - 3, 1, P.ink, 'center');
    rect(c, cx - 24, cy + 4, 48, 1, P.ink);
    // gondola with lit windows and a prop
    rect(c, cx - 10, cy + ry + 1, 22, 7, P.dark); rect(c, cx - 9, cy + ry + 2, 20, 5, P.gond);
    for (let k = 0; k < 5; k++) rect(c, cx - 7 + k * 4, cy + ry + 3, 2, 2, P.ink);
    rect(c, cx - 12, cy + ry + 1, 1, 3, P.dark); rect(c, cx + 12, cy + ry + 1, 1, 3, P.dark);
    rect(c, cx - 15, cy + ry + 4, 4, 2, P.fin); rect(c, cx - 17, cy + ry + 3, 1, 4, P.dark);
    rect(c, cx + 2, cy + ry + 8, 4, 2, P.dark);
    rect(c, cx - 1, cy - ry - 2, 2, 2, '#ffd86a');
    blimpCache[k] = cv;
    return cv;
  }
  Art.drawBlimps = function (c, key, era, offset, dy, time) {
    const labels = BLIMP_TEXT[key];
    if (!labels) return;
    const k = BLIMP_PAL[era] ? era : 'present';
    const t = time || 0;
    const list = [
      { x0: 34, y: 26, sc: 0.95, label: labels[0] },
      { x0: 236, y: 46, sc: 0.64, label: labels[1] },
      { x0: 130, y: 58, sc: 0.48, label: labels[2] }
    ];
    for (let i = 0; i < list.length; i++) {
      const b = list[i], cv = blimpSprite(k, b.label);
      const span = W + 150;
      const wx = ((b.x0 - offset * 0.06 - t * (2.2 + i * 1.3) + 150) % span + span) % span - 75;
      const bob = Math.round(Math.sin(t * 0.8 + i * 2.1) * 1.5);
      const w = Math.round(96 * b.sc), h = Math.round(34 * b.sc);
      c.drawImage(cv, Math.round(wx), Math.round(b.y - h / 2 + bob + (dy || 0)), w, h);
    }
  };

  // ---------------- 2.5D parallax city skylines (present day) ----------------
  // Every present-day view has three 640x180 layers that tile left to right:
  //   far  - hazy distant skyline, slow scroll (0.20)
  //   mid  - main volumetric city towers and landmarks (0.42)
  //   near - low-rise street fronts, trees and street lamps (0.72)
  // Buildings are 2.5D block sprites: lit front facade, darker right side
  // face and a lighter roof, so the skyline reads as solid blocks with depth.
  // Colour does much of the depth work: far layers wash toward the sky haze,
  // near layers keep full contrast.
  const vHexCache = new Map();
  function vRgb(h) {
    let v = vHexCache.get(h);
    if (!v) { v = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; vHexCache.set(h, v); }
    return v;
  }
  function vHex(r, g, b) {
    r = Math.max(0, Math.min(255, Math.round(r))); g = Math.max(0, Math.min(255, Math.round(g))); b = Math.max(0, Math.min(255, Math.round(b)));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function vMix(a, b, t) {
    const A = vRgb(a), B = vRgb(b);
    return vHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function vShade(h, f) {
    const A = vRgb(h);
    if (f >= 1) { const k = f - 1; return vHex(A[0] + (255 - A[0]) * k, A[1] + (255 - A[1]) * k, A[2] + (255 - A[2]) * k); }
    return vHex(A[0] * f, A[1] * f, A[2] * f);
  }
  function vEllipse(c, cx, cy, rx, ry, col) {
    for (let dy = -ry; dy <= ry; dy++) {
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      rect(c, cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }
  // Per-layer palette. hazeAmt washes every colour toward haze (depth fog).
  function vPal(o) {
    const hz = o.haze || '#a8c8dc', amt = o.hazeAmt || 0;
    const H = col => (amt > 0 ? vMix(col, hz, amt) : col);
    const P = {
      amt: amt, haze: hz, H: H,
      cols: o.cols.map(H),
      lit: (o.lit || ['#ffe6a8', '#ffd27a']).map(c => H(vMix(c, hz, amt * 0.55))),
      dark: (o.dark || ['#38505e', '#2f4552', '#435a68']).map(H),
      litHi: H(o.litHi || '#fff7dc'),
      roofTint: H(o.roof || o.cols[0]),
      trim: H(o.trim || '#d8ccb4'),
      green: (o.green || ['#2e6a48', '#3f7e52', '#245a3c']).map(H),
      trunk: H(o.trunk || '#4a3a2a'),
      lamp: H(o.lamp || '#ffe4a8'),
      metal: H(o.metal || '#5f6a76'),
      white: H(o.white || '#eef2ee'),
      red: H(o.red || '#b8483a'),
      neon: (o.neon || ['#e8604c', '#2f9aa8', '#f0c84a']).map(H),
      beacon: H(o.beacon || '#ff5a3a')
    };
    return P;
  }
  // Window grid for the front facade of a building block.
  function vWindows(c, x, top, bw, bh, P, r, o) {
    const ww = o.winW || 2, wh = o.winH || 2;
    const gx = ww + (o.gapX == null ? 2 : o.gapX), gy = wh + (o.gapY == null ? 2 : o.gapY);
    const mx = o.winM == null ? 2 : o.winM, mt = o.winTop == null ? 3 : o.winTop, mb = o.winBot == null ? 2 : o.winBot;
    const x0 = x + mx, x1 = x + bw - mx, y0 = top + mt, y1 = top + bh - mb;
    if (x1 - x0 < ww || y1 - y0 < wh) return;
    const n = Math.max(1, Math.floor((x1 - x0 - ww) / gx) + 1);
    const stepX = n > 1 ? (x1 - x0 - ww) / (n - 1) : 0;
    const ch = o.winChance == null ? 0.28 : o.winChance;
    for (let yy = y0; yy + wh <= y1; yy += gy) {
      for (let k = 0; k < n; k++) {
        const xx = Math.round(x0 + k * stepX);
        if (r() < ch) {
          rect(c, xx, yy, ww, wh, P.lit[Math.floor(r() * P.lit.length)]);
          if (wh >= 2 && r() < 0.35) rect(c, xx, yy, ww, 1, P.litHi);
        } else {
          rect(c, xx, yy, ww, wh, P.dark[Math.floor(r() * P.dark.length)]);
          if (wh >= 2 && r() < 0.22) rect(c, xx, yy, ww, 1, vShade(P.dark[0], 0.55));
        }
      }
    }
  }
  // Rooftop clutter on the roof plane (roof front edge at y=top, back at top-dy).
  function vRoofStuff(c, x, top, bw, d, dy, P, r, o) {
    if (bw < 6) return;
    const midX = x + Math.round(bw * 0.5 + d * 0.35), midY = top - Math.max(1, Math.round(dy * 0.5));
    if (r() < (o.tankChance == null ? 0.3 : o.tankChance) && bw >= 10) {
      const tx = x + Math.round(bw * 0.2 + d * 0.25), ty = top - Math.max(1, Math.round(dy * 0.35));
      rect(c, tx, ty - 5, 5, 5, P.metal); rect(c, tx, ty - 5, 1, 5, vShade(P.metal, 1.5));
      rect(c, tx - 1, ty - 7, 7, 2, vShade(P.metal, 0.7)); rect(c, tx, ty - 1, 5, 1, vShade(P.metal, 0.5));
    }
    if (bw >= 8 && r() < 0.5) {
      const ax = x + Math.round(bw * 0.55 + d * 0.3), ay = top - Math.max(1, Math.round(dy * 0.4));
      rect(c, ax, ay - 3, 4, 3, vShade(P.metal, 0.8)); rect(c, ax, ay - 3, 4, 1, vShade(P.metal, 1.35));
    }
    if (r() < (o.mastChance == null ? 0.5 : o.mastChance)) {
      const mh = 5 + Math.floor(r() * (o.mastH || 9));
      rect(c, midX, midY - mh, 1, mh, P.metal);
      rect(c, midX, midY - mh - 1, 1, 1, P.beacon);
    }
    if (o.roofLights && bw >= 9 && r() < 0.45) { rect(c, x + 2 + Math.round(d * 0.2), top - 1, 1, 1, P.lamp); rect(c, x + bw - 2 + Math.round(d * 0.75), top - dy, 1, 1, P.lamp); }
    if (o.roofGarden && bw >= 12 && r() < 0.35) {
      const gx = x + Math.round(bw * 0.25 + d * 0.2);
      disc(c, gx + 2, top - 2, 2, P.green[0]); disc(c, gx + 6, top - 2, 2, P.green[1 % P.green.length]); rect(c, gx + 1, top - 1, 7, 1, P.green[0]);
    }
  }
  // One 2.5D building block: front facade, darker right side face, lighter roof.
  function vBuilding(c, x, base, bw, bh, P, r, o) {
    o = o || {};
    const d = clamp(Math.round(bw * (o.depthK == null ? 0.2 : o.depthK)), 2, o.maxDepth || 9);
    const dy = Math.max(1, Math.round(d * 0.55));
    const src = P.cols[Math.floor(r() * P.cols.length)];
    const front = src, side = vShade(src, 0.7), sideDk = vShade(src, 0.52), hi = vShade(src, 1.32);
    const roof = vMix(vShade(src, 1.14), P.roofTint, 0.3), roofHi = vShade(roof, 1.32), roofDk = vShade(roof, 0.72);
    let tier = null;
    if (bw >= 11 && bh >= 20 && r() < (o.tierChance == null ? 0.4 : o.tierChance)) {
      const th = Math.max(4, Math.min(bh - 6, Math.round(bh * (0.1 + r() * 0.18))));
      tier = { h: th, w: Math.max(5, Math.round(bw * (0.5 + r() * 0.24))) };
      tier.dx = Math.round((bw - tier.w) / 2);
    }
    const bodyH = bh - (tier ? tier.h : 0);
    const top = base - bodyH, fullTop = base - bh;
    // right side face
    poly(c, x + bw, top, x + bw + d, top - dy, x + bw + d, base - dy, x + bw, base, side);
    rect(c, x + bw + d - 1, top - dy + 1, 1, Math.max(1, bodyH - 1), sideDk);
    if (bodyH > 14 && bw >= 10) {
      const sw = Math.max(1, d - 2);
      for (let yy = top + 5; yy < base - 5; yy += 5) rect(c, x + bw + 1, yy - Math.round(dy * (yy - top) / Math.max(1, bodyH)), sw, 1, vShade(src, 0.46));
    }
    // front facade
    rect(c, x, top, bw, bodyH, front);
    rect(c, x, top, 1, bodyH, hi);
    rect(c, x + bw - 1, top, 1, bodyH, side);
    rect(c, x, top, bw, 1, hi);
    rect(c, x, base - 1, bw, 1, sideDk);
    if (o.trim && bw >= 9) for (let yy = top + 8; yy < base - 6; yy += 10) rect(c, x + 1, yy, bw - 2, 1, P.trim);
    vWindows(c, x, top, bw, bodyH, P, r, o);
    // shop front along the pavement
    if (o.shop && bodyH >= 11) {
      const sh = Math.min(7, Math.max(4, Math.round(bodyH * 0.22)));
      rect(c, x + 1, base - sh, bw - 2, sh, vShade(src, 0.58));
      rect(c, x + 1, base - sh, bw - 2, 1, P.trim);
      for (let sx = x + 2; sx + 3 < x + bw - 1; sx += 5) rect(c, sx, base - sh + 2, 3, sh - 3, r() < 0.7 ? P.lit[Math.floor(r() * P.lit.length)] : P.dark[0]);
      if (r() < 0.55) { const ac = P.neon[Math.floor(r() * P.neon.length)]; for (let sx = x + 1; sx < x + bw - 2; sx += 3) rect(c, sx, base - sh + 1, 2, 1, ac); }
    }
    // roof plane
    poly(c, x, top, x + bw, top, x + bw + d, top - dy, x + d, top - dy, roof);
    rect(c, x + d, top - dy, bw, 1, roofHi);
    rect(c, x + 1, top - 1, bw - 1, 1, roofDk);
    if (tier) {
      const tx = x + tier.dx, tw = tier.w, th = tier.h, tTop = fullTop, tBase = top - Math.round(dy * 0.2);
      const td = Math.max(1, d - 2), tdy = Math.max(1, dy - 1);
      poly(c, tx + tw, tTop, tx + tw + td, tTop - tdy, tx + tw + td, tBase - tdy, tx + tw, tBase, side);
      rect(c, tx, tTop, tw, tBase - tTop, front);
      rect(c, tx, tTop, 1, tBase - tTop, hi); rect(c, tx + tw - 1, tTop, 1, tBase - tTop, side); rect(c, tx, tTop, tw, 1, hi);
      poly(c, tx, tTop, tx + tw, tTop, tx + tw + td, tTop - tdy, tx + td, tTop - tdy, roof);
      rect(c, tx + td, tTop - tdy, tw, 1, roofHi);
      vWindows(c, tx, tTop, tw, Math.max(2, tBase - tTop), P, r, { winW: 1, winH: 1, gapX: 1, gapY: 2, winM: 2, winTop: 2, winBot: 1, winChance: o.winChance });
      if (r() < (o.spireChance == null ? 0.5 : o.spireChance)) {
        const sh2 = 6 + Math.floor(r() * (o.spireH || 14)), sx = tx + Math.round(tw * (0.35 + r() * 0.3));
        rect(c, sx, tTop - tdy - sh2, 1, sh2, P.metal);
        if (r() < 0.5) rect(c, sx - 1, tTop - tdy - Math.round(sh2 * 0.55), 3, 1, P.metal);
        rect(c, sx, tTop - tdy - sh2 - 1, 1, 1, P.beacon);
      } else vRoofStuff(c, tx, tTop - Math.round(tdy * 0.2), tw, td, tdy, P, r, o);
    } else if (r() < (o.pyramidChance || 0) && bw >= 12) {
      const ph = Math.min(14, Math.max(6, Math.round(bw * 0.55)));
      for (let k = 0; k < ph; k++) {
        const ww = Math.max(1, Math.round(bw * (1 - k / ph))), xx = x + Math.round((bw - ww) / 2) + Math.round(d * (k / ph));
        rect(c, xx, top - dy - k, ww, 1, k === 0 ? roofDk : vMix(front, roof, 0.4 + (k % 2) * 0.15));
        rect(c, xx + ww - 1, top - dy - k, 1, 1, side);
      }
      rect(c, x + Math.round(bw / 2) + d - 1, top - dy - ph - 5, 1, 5, P.metal);
    } else if (r() < (o.spireChance == null ? 0.4 : o.spireChance)) {
      const sh2 = 6 + Math.floor(r() * (o.spireH || 14)), sx = x + Math.round(bw * (0.35 + r() * 0.3)) + Math.round(d * 0.5);
      rect(c, sx, top - dy - sh2, 1, sh2, P.metal);
      if (r() < 0.5) rect(c, sx - 1, top - dy - Math.round(sh2 * 0.6), 3, 1, P.metal);
      rect(c, sx, top - dy - sh2 - 1, 1, 1, P.beacon);
    } else vRoofStuff(c, x, top, bw, d, dy, P, r, o);
  }
  // Opaque base band under a layer.
  function vBand(c, base, b) {
    if (b.style === 'hills') { hills(c, base, b.seed || 1, b.amp || 12, b.col, b.hi || b.col); return; }
    const h = b.h || 14;
    if (b.style === 'range') {
      for (let x = 0; x < 640; x++) {
        const u = x / 640 * Math.PI * 2, hh = Math.round((b.amp || 8) * (0.5 + 0.3 * Math.sin(u * 3 + (b.seed || 0)) + 0.18 * Math.sin(u * 7 + 1.3)));
        if (hh > 0) rect(c, x, base - hh, 1, hh + h, b.col);
        if (hh > 1) rect(c, x, base - hh, 1, 1, b.hi || b.col);
      }
      return;
    }
    rect(c, 0, base, 640, h, b.col);
    if (!b.col2) return;
    if (b.style === 'water') {
      for (let y = base + 2; y < base + h; y += 3) for (let x = (y % 2 ? 0 : 9); x < 640; x += 23) rect(c, x + ((y * 3) % 17), y, 5 + (x % 7), 1, b.col2);
    } else {
      for (let y = base + 1; y < base + h; y += 2) for (let x = (y % 4 ? 0 : 5); x < 640; x += 11) rect(c, x + (y % 3), y, 4, 1, b.col2);
    }
  }
  // A full 640px row of volumetric buildings, evenly slotted so it tiles.
  function vRow(seed, base, o) {
    const [cv, c] = mk(640, 180), r = rng(seed), P = o.P;
    if (o.band) vBand(c, base, o.band);
    const count = o.count || 14, step = 640 / count;
    for (let i = 0; i < count; i++) {
      const bw = Math.min(o.maxW, Math.round((o.minW || 10) + r() * ((o.maxW || 24) - (o.minW || 10))));
      let bh = Math.round((o.minH || 10) + Math.pow(r(), o.hPow == null ? 1.3 : o.hPow) * ((o.maxH || 40) - (o.minH || 10)));
      const sd = clamp(Math.round(bw * (o.depthK == null ? 0.2 : o.depthK)), 2, o.maxDepth || 9);
      const jy = o.jy ? Math.floor(r() * (o.jy + 1)) : 0;
      if (o.heights && o.heights[i] != null) bh = o.heights[i];
      const gapK = r();
      if ((o.skip && o.skip(i)) || bh <= 0) continue;
      const room = Math.max(0, step - bw - sd - 3);
      const x0 = Math.round(i * step + 2 + gapK * room * (o.jitter == null ? 0.8 : o.jitter));
      for (const ox of [-640, 0, 640]) vBuilding(c, x0 + ox, base + jy, bw, bh, P, rng(seed * 31 + i * 977 + 13 + (o.sub || 0)), o);
    }
    return cv;
  }

  // ---- nature and street furniture for the near layers ----
  function vPalm(c, x, base, h, P) {
    const lean = (h % 2 ? 1 : -1) * Math.round(h * 0.12);
    lineRects(c, x, base, x + lean, base - h, 8, P.trunk, 2);
    lineRects(c, x, base, x + lean, base - h, 8, vShade(P.trunk, 1.35), 1);
    const tx = x + lean, ty = base - h;
    for (const q of [[-7, 1], [7, 1], [-5, -1], [5, -1], [0, -3], [-9, 0], [9, 0]]) {
      lineRects(c, tx, ty, tx + q[0], ty + q[1], 6, P.green[0], 2);
      lineRects(c, tx, ty - 1, tx + q[0], ty + q[1] - 1, 6, P.green[1 % P.green.length], 1);
    }
    rect(c, tx - 1, ty, 3, 2, P.green[2 % P.green.length]);
  }
  function vPine(c, x, base, h, P) {
    rect(c, x, base - Math.round(h * 0.3), 2, Math.round(h * 0.3), P.trunk);
    const top = base - h;
    for (let k = 0; k < 3; k++) {
      const y0 = top + Math.round(h * 0.14 * k), y1 = top + Math.round(h * (0.44 + k * 0.2));
      for (let y = y0; y < y1; y++) {
        const ww = Math.max(1, Math.round((y - y0 + 1) / Math.max(1, y1 - y0) * (3 + k * 2.2)));
        rect(c, x - ww + 1, y, ww * 2, 1, k % 2 ? P.green[0] : P.green[1 % P.green.length]);
        rect(c, x - ww + 1, y, 1, 1, P.green[2 % P.green.length]);
      }
    }
  }
  function vCypress(c, x, base, h, P) {
    rect(c, x, base - 3, 2, 3, P.trunk);
    for (let y = 0; y < h - 2; y++) {
      const t = y / Math.max(1, h - 3), ww = Math.max(1, Math.round(Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) * (h * 0.15)));
      rect(c, x - ww + 1, base - h + y, ww * 2, 1, t < 0.5 ? P.green[1 % P.green.length] : P.green[0]);
      if (ww > 1) rect(c, x - ww + 1, base - h + y, 1, 1, P.green[2 % P.green.length]);
    }
  }
  function vRoundTree(c, x, base, r, P) {
    rect(c, x, base - Math.max(3, r), 2, Math.max(3, r), P.trunk);
    disc(c, x + 1, base - r - 2, r, P.green[0]);
    disc(c, x - Math.round(r * 0.5), base - r, Math.round(r * 0.7), P.green[1 % P.green.length]);
    disc(c, x + Math.round(r * 0.4), base - r - 3, Math.round(r * 0.55), P.green[2 % P.green.length]);
  }
  function vLamp(c, x, base, h, P, dbl) {
    rect(c, x, base - h, 1, h, P.metal);
    if (dbl) { rect(c, x - 4, base - h, 9, 1, P.metal); rect(c, x - 5, base - h + 1, 2, 1, P.lamp); rect(c, x + 4, base - h + 1, 2, 1, P.lamp); }
    else { rect(c, x + 1, base - h, 4, 1, P.metal); rect(c, x + 4, base - h + 1, 2, 1, P.lamp); }
  }
  function vCactus(c, x, base, h, P) {
    rect(c, x, base - h, 2, h, P.green[0]); rect(c, x, base - h, 1, h, P.green[1 % P.green.length]);
    rect(c, x - 3, base - Math.round(h * 0.6), 3, 2, P.green[0]); rect(c, x - 3, base - Math.round(h * 0.6), 1, Math.round(h * 0.3), P.green[0]);
    rect(c, x + 2, base - Math.round(h * 0.45), 3, 2, P.green[0]); rect(c, x + 4, base - Math.round(h * 0.45), 1, Math.round(h * 0.24), P.green[0]);
  }
  // ---- hero landmarks ----
  function vNeedle(c, x, base, h, P) {
    const topY = base - h;
    for (let y = 0; y < 16; y++) { const ww = 3 + Math.round(y / 16 * 5); rect(c, x - ww, base - 16 + y, ww, 1, P.metal); rect(c, x, base - 16 + y, ww + 1, 1, vShade(P.metal, 0.75)); rect(c, x - ww, base - 16 + y, 1, 1, vShade(P.metal, 1.4)); }
    const cy = topY + 16, shaftB = base - 14;
    for (let y = cy; y < shaftB; y++) { const t = (y - cy) / Math.max(1, shaftB - cy), ww = 3 + Math.round(t * 2); rect(c, x - 1, y, ww, 1, P.metal); rect(c, x - 1, y, 1, 1, vShade(P.metal, 1.45)); }
    vEllipse(c, x, cy + 3, 13, 3, vShade(P.metal, 0.7));
    vEllipse(c, x, cy, 12, 3, vShade(P.metal, 1.15));
    vEllipse(c, x, cy - 1, 9, 2, vShade(P.metal, 1.5));
    rect(c, x - 11, cy + 1, 23, 1, P.lit[0]);
    for (let k = -8; k <= 8; k += 4) rect(c, x + k, cy - 1, 2, 1, P.dark[0]);
    rect(c, x - 3, cy - 5, 7, 2, vShade(P.metal, 1.25));
    for (let y = cy - 5; y > topY; y--) { const ww = 1 + Math.round((y - topY) / 12); rect(c, x - (ww >> 1), y - 1, ww, 1, y % 5 === 0 ? P.lit[0] : P.metal); }
    rect(c, x, topY - 3, 1, 4, P.metal); rect(c, x, topY - 4, 1, 1, P.beacon);
  }
  function vClockTower(c, x, base, h, P, o) {
    o = o || {};
    const bw = o.w || 16, top = base - h, body = o.col || P.cols[0], side = vShade(body, 0.7), hi = vShade(body, 1.3), d = 4, dy = 2;
    poly(c, x + bw / 2, top, x + bw / 2 + d, top - dy, x + bw / 2 + d, base - dy, x + bw / 2, base, side);
    rect(c, x - bw / 2, top, bw, h, body); rect(c, x - bw / 2, top, 1, h, hi); rect(c, x + bw / 2 - 1, top, 1, h, side);
    poly(c, x - bw / 2, top, x + bw / 2, top, x + bw / 2 + d, top - dy, x - bw / 2 + d, top - dy, vShade(body, 1.15));
    rect(c, x - bw / 2 - 1, top + 2, bw + 2, 1, P.trim);
    rect(c, x - bw / 2 - 1, top + 21, bw + 2, 1, P.trim);
    disc(c, x, top + 13, 5, P.trim); disc(c, x, top + 13, 4, P.litHi);
    rect(c, x, top + 10, 1, 4, P.dark[0]); rect(c, x + 1, top + 13, 3, 1, P.dark[0]);
    for (const k of [-1, 1]) rect(c, x + k * 3 - 1, top + 23, 3, 5, P.dark[0]);
    const ry = top - 10;
    for (let y = ry; y < top; y++) { const t = (top - y) / 10, ww = Math.max(1, Math.round(bw * 0.62 * (1 - t * 0.8))); rect(c, x - (ww >> 1), y, ww, 1, y < ry + 3 ? hi : body); }
    rect(c, x - 1, ry - 6, 2, 7, P.metal); rect(c, x - 2, ry - 3, 4, 1, P.metal);
    for (let wy = top + 27; wy < base - 4; wy += 7) for (const k of [-1, 1]) rect(c, x + k * 4 - 1, wy, 2, 4, P.dark[0]);
  }
  function vDomeBldg(c, x, base, w, h, r, P, o) {
    o = o || {};
    const body = o.col || P.cols[0], side = vShade(body, 0.72), hi = vShade(body, 1.3), d = 5, dy = 3, cx = x + 2;
    poly(c, x + w / 2, base - h, x + w / 2 + d, base - h - dy, x + w / 2 + d, base - dy, x + w / 2, base, side);
    rect(c, x - w / 2, base - h, w, h, body); rect(c, x - w / 2, base - h, 1, h, hi); rect(c, x + w / 2 - 1, base - h, 1, h, side);
    rect(c, x - w / 2 - 1, base - h, w + 2, 2, P.trim);
    const dc = o.dome || vShade(body, 1.22);
    for (let y = 0; y <= r; y++) {
      const t = y / r, hw = Math.round(r * Math.sqrt(Math.max(0, 1 - t * t)));
      rect(c, cx - hw, base - h - r + y, hw * 2, 1, dc);
      if (hw > 2) { rect(c, cx - hw, base - h - r + y, Math.max(1, Math.round(hw * 0.55)), 1, t < 0.45 ? vShade(dc, 1.3) : dc); rect(c, cx + Math.round(hw * 0.42), base - h - r + y, Math.max(1, Math.round(hw * 0.6)), 1, vShade(dc, 0.72)); }
    }
    rect(c, cx, base - h - r - 5, 2, 6, P.trim); rect(c, cx - 2, base - h - r - 3, 6, 1, P.trim);
    for (let wx = x - w / 2 + 3; wx < x + w / 2 - 3; wx += 5) rect(c, wx, base - h + 4, 2, Math.min(6, h - 6), P.lit[Math.floor((wx + 3) % P.lit.length)]);
  }
  function vPyramidTower(c, x, base, w, h, P) {
    const col = P.cols[0], d = 6;
    rect(c, x - w / 2 - 9, base - Math.round(h * 0.32), 9, Math.round(h * 0.32), vShade(col, 0.88));
    rect(c, x - w / 2 - 9, base - Math.round(h * 0.32), 9, 1, vShade(col, 1.3));
    rect(c, x + w / 2 + d, base - Math.round(h * 0.32), 9, Math.round(h * 0.32), vShade(col, 0.66));
    for (let y = 0; y < h; y++) {
      const t = y / h, ww = Math.max(2, Math.round(w * (0.14 + 0.86 * t))), top = base - h + y, half = ww >> 1;
      rect(c, x - half, top, ww, 1, col);
      rect(c, x - half, top, 1, 1, vShade(col, 1.3));
      const rw = Math.round(d * (0.2 + 0.8 * t));
      poly(c, x + half, top, x + half + rw, top - Math.max(1, Math.round(rw * 0.5)), x + half + rw, top - Math.max(1, Math.round(rw * 0.5)) + 1, x + half, top + 1, vShade(col, 0.68));
      if (y > 8 && y % 4 === 0) rect(c, x - half + 2, top, Math.max(1, ww - 4), 1, P.dark[(y / 4 | 0) % P.dark.length]);
      if (y % 10 === 0) rect(c, x - half + 1, top, Math.max(1, ww - 2), 1, vShade(col, 1.2));
    }
    rect(c, x, base - h - 11, 1, 11, P.metal); rect(c, x, base - h - 12, 1, 1, P.beacon);
    for (let wy = base - Math.round(h * 0.28); wy < base - 6; wy += 6) for (let wx = x - w / 2 - 6; wx < x - w / 2; wx += 4) rect(c, wx, wy, 2, 3, P.dark[0]);
  }
  function vSuspBridge(c, x, waterY, o) {
    const span = o.span || 110, lane = waterY - (o.clear || 7), tH = o.towerH || 34, col = o.col, hi = o.hi || vShade(col, 1.4), cable = o.cable || o.hi || col;
    rect(c, x, lane, span, 2, col); rect(c, x, lane, span, 1, hi);
    for (let px = x + 14; px < x + span; px += 22) rect(c, px, lane + 2, 2, Math.max(2, waterY - lane), vShade(col, 0.7));
    for (const tx of [x, x + span]) {
      rect(c, tx - 2, lane - tH, 5, tH + 2, col); rect(c, tx - 2, lane - tH, 1, tH + 2, hi); rect(c, tx + 1, lane - tH, 2, tH + 2, vShade(col, 0.72));
      rect(c, tx - 3, lane - tH - 2, 7, 3, col); rect(c, tx - 3, lane - tH - 2, 7, 1, hi);
      rect(c, tx - 1, lane - tH + 7, 3, 1, o.light || '#ffe0a0'); rect(c, tx, lane - tH - 3, 1, 1, o.beacon || '#ff5a3a');
    }
    for (let k = 0; k <= 44; k++) {
      const t = k / 44, px = x + Math.round(span * t), sag = Math.sin(Math.PI * t), cy = lane - tH + Math.round((tH - 5) * sag);
      rect(c, px, cy, 1, 1, cable);
      if (k % 4 === 0) rect(c, px, cy + 1, 1, Math.max(1, lane - cy), vShade(cable, 0.84));
    }
    for (const q of [[x, -1], [x + span, 1]]) for (let k = 1; k <= 14; k++) rect(c, q[0] + q[1] * k * 2, lane - tH + Math.round(k * k * 0.13), 1, 1, cable);
    for (let lx = x + 6; lx < x + span; lx += 12) rect(c, lx, lane - 1, 1, 1, o.light || '#ffe0a0');
  }
  function vArchBridge(c, x, waterY, span, o) {
    const deck = waterY - (o.clear || 9), col = o.col, hi = o.hi || vShade(col, 1.35), dk = vShade(col, 0.7), top = deck + 1, spring = waterY + 1;
    rect(c, x, deck, span, 2, col); rect(c, x, deck, span, 1, hi);
    for (let px = x + 4; px < x + span; px += 8) rect(c, px, deck - 2, 1, 2, hi);
    for (let k = 0; k <= 64; k++) {
      const t = k / 64, px = x + Math.round(span * t), archY = Math.round(spring - (spring - top) * Math.pow(Math.sin(Math.PI * t), 0.7));
      rect(c, px, archY, 1, 3, col); rect(c, px, archY, 1, 1, hi);
      if (t < 0.3 || t > 0.7) rect(c, px, top, 1, Math.max(0, archY - top), vShade(col, 0.85));
      if (k % 10 === 0 && t > 0.12 && t < 0.88) rect(c, px, top, 2, Math.max(0, archY - top), vShade(col, 0.86));
    }
  }
  function vCrane(c, x, base, h, P, o) {
    o = o || {};
    const col = o.col || P.metal, hi = vShade(col, 1.4), dk = vShade(col, 0.72), gate = Math.round(h * 0.55), apexY = base - h;
    rect(c, x, base - gate, 3, gate, col); rect(c, x + 12, base - gate, 3, gate, dk);
    rect(c, x - 2, base - gate - 3, 21, 3, col); rect(c, x - 2, base - gate - 3, 21, 1, hi);
    rect(c, x + 6, apexY + 4, 3, gate - 4, col); rect(c, x + 6, apexY + 4, 1, gate - 4, hi);
    const boom = o.boom || 34;
    lineRects(c, x + 7, apexY + 6, x + boom, apexY - 2, 22, col, 2); lineRects(c, x + 7, apexY + 5, x + boom, apexY - 3, 22, hi, 1);
    lineRects(c, x + 7, apexY + 4, x - 6, apexY + 8, 12, dk, 1);
    const bx = x + boom - 8;
    rect(c, bx, apexY, 1, 10, dk); rect(c, bx - 5, apexY + 10, 11, 4, o.box || '#3f7f96'); rect(c, bx - 5, apexY + 10, 11, 1, vShade(o.box || '#3f7f96', 1.35));
    rect(c, x + 7, apexY - 4, 1, 5, col); rect(c, x + 7, apexY - 5, 1, 1, P.beacon);
    rect(c, x - 4, base - 5, 10, 5, o.box2 || '#c9583c'); rect(c, x - 4, base - 5, 10, 1, vShade(o.box2 || '#c9583c', 1.3));
  }
  function vShip(c, x, waterY, s, P, o) {
    o = o || {};
    const L = Math.round((o.len || 84) * s), H = Math.round((o.h || 9) * s), hull = o.hull || P.white, band = o.band || P.red, side = vShade(hull, 0.76), y0 = waterY - H;
    poly(c, x, y0, x + L, y0, x + L - Math.round(5 * s), waterY, x, waterY, hull);
    poly(c, x + L, y0, x + L + Math.round(5 * s), y0 + 2, x + L + Math.round(2 * s), waterY, x + L - Math.round(5 * s), waterY, side);
    rect(c, x, waterY - Math.max(2, Math.round(H * 0.3)), L - 2, Math.max(1, Math.round(H * 0.22)), band);
    rect(c, x, y0, L - 2, 1, vShade(hull, 1.4));
    const decks = o.decks == null ? 2 : o.decks, dk = o.deck || vShade(hull, 1.1), dkd = vShade(dk, 0.78);
    let ty = y0;
    for (let k = 0; k < decks; k++) {
      const dw = Math.round(L * (0.56 - k * 0.14)), dh = Math.max(3, Math.round(4 * s)), dx = x + Math.round(L * (0.18 + k * 0.07));
      ty -= dh;
      rect(c, dx, ty, dw, dh, dk); rect(c, dx, ty, dw, 1, vShade(dk, 1.35)); rect(c, dx + dw - 1, ty, 1, dh, dkd);
      for (let wx = dx + 3; wx < dx + dw - 3; wx += 4) rect(c, wx, ty + 2, 2, 1, P.lit[(wx / 4 | 0) % P.lit.length]);
    }
    if (o.funnel !== false) { const fx = x + Math.round(L * 0.34), fh = Math.max(4, Math.round(7 * s)), fw = Math.max(3, Math.round(4 * s)); rect(c, fx, ty - fh, fw, fh, o.funCol || band); rect(c, fx, ty - fh, fw, 2, '#20262e'); }
    rect(c, x + Math.round(L * 0.26), ty - 9, 1, 9, P.metal); rect(c, x + Math.round(L * 0.26), ty - 10, 1, 1, P.lamp);
  }
  function vLighthouse(c, x, base, h, P) {
    for (let y = 0; y < h; y++) {
      const t = y / h, ww = 4 + Math.round(t * 4), col = (y > h * 0.42 && y < h * 0.58) || (y > h * 0.74 && y < h * 0.86) ? P.red : P.white;
      rect(c, x - (ww >> 1), base - h + y, ww, 1, col); rect(c, x - (ww >> 1), base - h + y, 1, 1, vShade(col, 1.32)); rect(c, x + (ww >> 1) - 1, base - h + y, 1, 1, vShade(col, 0.74));
    }
    rect(c, x - 4, base - h - 2, 9, 2, '#2a3440'); rect(c, x - 3, base - h - 5, 7, 3, P.lit[0]); rect(c, x - 3, base - h - 5, 7, 1, P.litHi); rect(c, x - 4, base - h - 7, 9, 2, '#2a3440'); rect(c, x, base - h - 10, 1, 3, '#2a3440');
    rect(c, x - 12, base - 6, 24, 6, P.white); rect(c, x - 14, base - 8, 28, 2, P.red);
  }
  function vMesa(c, x, base, w, h, P, o) {
    o = o || {};
    const cols = P.cols, n = cols.length, hi = o.hi || vShade(cols[0], 1.34), sh = o.plateau == null ? 0.56 : o.plateau, skirt = o.skirt == null ? 0.4 : o.skirt;
    for (let i = 0; i < w; i++) {
      const u = i / Math.max(1, w - 1), d = Math.min(u, 1 - u) * 2, t = Math.min(1, d / sh), sm = t * t * (3 - 2 * t);
      const hh = Math.max(2, Math.round(h * (skirt + (1 - skirt) * sm))), y0 = base - hh;
      const ci = Math.max(0, Math.min(n - 1, Math.floor((1 - hh / h) * n))), col = cols[ci];
      rect(c, x + i, y0, 1, hh, col);
      for (let k = 0; k < 4; k++) { const yy = y0 + Math.round(h * (0.1 + k * 0.2)); if (yy < base) rect(c, x + i, yy, 1, k % 2 ? 1 : 2, cols[(k + 1 + ci) % n]); }
      if (i % 9 === 3) rect(c, x + i, y0 + 3, 1, Math.max(2, hh - 5), vShade(col, 0.72));
      if (i % 13 === 7) rect(c, x + i, y0 + Math.min(Math.max(1, hh - 5), 8), 1, 3, hi);
      rect(c, x + i, y0, 1, 1, u < 0.58 ? hi : vShade(col, 1.12));
      if (u > 0.56) rect(c, x + i, y0, 1, hh, 'rgba(50,16,12,0.26)');
      if (u > 0.8) rect(c, x + i, y0, 1, hh, 'rgba(36,10,8,0.26)');
    }
  }
  function vRockArch(c, x, base, w, h, P) {
    const cols = P.cols, hi = vShade(cols[0], 1.34);
    for (let i = 0; i < w; i++) {
      const t = i / w, outer = Math.min(i, w - 1 - i) / (w * 0.24);
      let topH, botH;
      if (t < 0.24 || t > 0.76) { topH = Math.round(h * Math.min(1, outer * 1.6 + 0.4)); botH = 0; }
      else { const arch = Math.sin(Math.PI * (t - 0.24) / 0.52); topH = Math.round(h * (0.66 + 0.2 * (1 - arch))); botH = Math.round(h * 0.3 * (1 - arch)); }
      const y0 = base - topH, y1 = base - botH;
      rect(c, x + i, y0, 1, Math.max(1, y1 - y0), cols[0]);
      rect(c, x + i, y0, 1, 1, hi); rect(c, x + i, y0 + 3, 1, 2, cols[1 % cols.length]);
      if (i > w * 0.6) rect(c, x + i, y0, 1, Math.max(1, y1 - y0), 'rgba(50,16,12,0.22)');
    }
  }
  function vRail(c, base, P, o) {
    o = o || {};
    const y = base - (o.h || 10), col = o.col || P.metal;
    for (const ox of [-640, 0, 640]) {
      rect(c, 0 + ox, y, 640, 2, col); rect(c, 0 + ox, y, 640, 1, vShade(col, 1.45));
      for (let px = 14 + ox; px < 640 + ox; px += 46) { rect(c, px, y + 2, 3, base - y + 6, vShade(col, 0.72)); rect(c, px, y + 2, 1, base - y + 6, col); }
      for (let lx = 6 + ox; lx < 640 + ox; lx += 22) rect(c, lx, y - 2, 4, 2, P.lamp);
      if (o.train) {
        const tx = (o.tx || 90) + ox, tl = o.len || 90, tc = o.trainCol || P.white;
        rect(c, tx, y - 6, tl, 6, tc); rect(c, tx, y - 6, tl, 1, vShade(tc, 1.3)); rect(c, tx, y - 1, tl, 1, vShade(tc, 0.7));
        for (let k = 0; k < Math.floor(tl / 16); k++) rect(c, tx + 6 + k * 16, y - 5, 7, 3, P.dark[0]);
        rect(c, tx + tl - 9, y - 5, 6, 4, P.lit[0]); rect(c, tx - 2, y - 4, 2, 3, P.lit[1 % P.lit.length]);
      }
    }
  }
  function vWaterTower(c, x, base, h, P) {
    rect(c, x - 4, base - h + 6, 1, h - 6, P.metal); rect(c, x + 4, base - h + 6, 1, h - 6, P.metal); rect(c, x - 4, base - Math.round(h * 0.45), 9, 1, P.metal);
    rect(c, x - 6, base - h, 13, 8, P.cols[0]); rect(c, x - 6, base - h, 1, 8, vShade(P.cols[0], 1.35)); rect(c, x + 5, base - h, 2, 8, vShade(P.cols[0], 0.7));
    for (let k = 0; k < 4; k++) rect(c, x - 3 + k * 3, base - h + 2, 1, 5, P.metal);
    for (let k = 0; k < 3; k++) rect(c, x - 5 + k * 2, base - h - 1 - k, 11 - k * 4, 1, P.trim);
  }
  function vSteeple(c, x, base, h, P) {
    const col = P.white, side = vShade(col, 0.76), hi = vShade(col, 1.2);
    rect(c, x - 11, base - Math.round(h * 0.4), 22, Math.round(h * 0.4), col); rect(c, x - 11, base - Math.round(h * 0.4), 1, Math.round(h * 0.4), hi); rect(c, x + 9, base - Math.round(h * 0.4), 2, Math.round(h * 0.4), side);
    for (let k = 0; k < 3; k++) rect(c, x - 8 + k * 6, base - Math.round(h * 0.3), 2, 5, P.dark[0]);
    poly(c, x - 12, base - Math.round(h * 0.4), x + 11, base - Math.round(h * 0.4), x + 14, base - Math.round(h * 0.44), x - 9, base - Math.round(h * 0.44), vShade(col, 0.7));
    const tw = 8, tb = base - Math.round(h * 0.4);
    rect(c, x - tw / 2, base - h + 12, tw, Math.round(h * 0.4) - 12, col); rect(c, x - tw / 2, base - h + 12, 1, Math.round(h * 0.4) - 12, hi); rect(c, x + tw / 2 - 1, base - h + 12, 1, Math.round(h * 0.4) - 12, side);
    rect(c, x - 2, base - h + 15, 4, 6, P.dark[0]);
    for (let y = 0; y < 12; y++) { const ww = Math.max(1, Math.round(5 * (1 - y / 12))); rect(c, x - ww, base - h + 12 - 12 + y, ww * 2, 1, y < 3 ? P.trim : col); }
    rect(c, x, base - h - 6, 1, 7, P.metal); rect(c, x - 2, base - h - 3, 5, 1, P.metal);
  }

  // Stepped pastel art-deco tower (x is the centre). tiers = [width, height] from the base up.
  function vDecoTower(c, x, base, P, o) {
    o = o || {};
    const col = o.col || P.cols[0], side = vShade(col, 0.72), hi = vShade(col, 1.32), acc = o.acc || P.red, d = 6, dy = 3;
    const tiers = o.tiers || [[26, 46], [18, 18], [10, 14]];
    let y = base;
    for (let k = 0; k < tiers.length; k++) {
      const bw = tiers[k][0], bh = tiers[k][1], x0 = x - bw / 2, top = y - bh, dd = k === 0 ? d : 3, ddy = k === 0 ? dy : 2;
      poly(c, x0 + bw, top, x0 + bw + dd, top - ddy, x0 + bw + dd, y - ddy, x0 + bw, y, side);
      rect(c, x0, top, bw, bh, col); rect(c, x0, top, 1, bh, hi); rect(c, x0 + bw - 1, top, 1, bh, side); rect(c, x0, top, bw, Math.min(2, bh), hi);
      poly(c, x0, top, x0 + bw, top, x0 + bw + dd, top - ddy, x0 + dd, top - ddy, vMix(vShade(col, 1.15), P.roofTint, 0.4));
      if (k === 0) {
        vWindows(c, x0, top, bw, bh, P, rng((o.seed || 7) + k), { winW: 2, winH: 3, gapX: 2, gapY: 2, winChance: o.winChance == null ? 0.24 : o.winChance, winM: 3, winTop: 4, winBot: 2 });
        for (let yy = top + 5; yy < y - 4; yy += 5) rect(c, x0 + bw + 1, yy - Math.round(dy * (yy - top) / bh), 2, 2, vShade(col, 0.5));
        rect(c, x0, y - 8, bw, 1, acc); rect(c, x0, y - 9, bw, 1, hi);
      } else {
        rect(c, x0 + 3, top + 3, Math.max(2, bw - 6), Math.min(8, bh - 4), P.dark[0]); rect(c, x0 + 3, top + 3, Math.max(2, bw - 6), 1, P.lit[0]);
      }
      rect(c, x0, top, bw, 1, acc);
      y = top;
    }
    rect(c, x - 1, y - 4, 2, 6, col); rect(c, x - 1, y - 4, 1, 6, hi);
    rect(c, x, y - 13, 1, 9, P.metal); rect(c, x, y - 14, 1, 1, P.beacon);
  }

  // CORAL BAY 19 (present): bright bay city, pastel art-deco downtown, green hills.
  function vTokyoViews() {
    const farP = vPal({ haze: '#b6d4de', hazeAmt: 0.58, cols: ['#7f9dac', '#8ea9b4', '#97b0b0', '#758f9e', '#a4b6b2'], lit: ['#f2e8c4', '#e8d4a0', '#d8e4e6'], dark: ['#6f8c9c', '#7a96a2', '#658292'], roof: '#a9c0c0', trim: '#c8d8d6', green: ['#5f8a76', '#6f9a84', '#558070'], metal: '#6a8898', white: '#dfe9e6', red: '#b86a5c' });
    const midP = vPal({ haze: '#c2dde4', hazeAmt: 0.14, cols: ['#e8d8b4', '#dcc49c', '#c9d8d2', '#e6c8a8', '#f0e4c8', '#b9cfd4', '#d8bca0', '#9fb9c2'], lit: ['#ffe6a0', '#ffd27a', '#fff2c8'], dark: ['#4e6a78', '#5c7884', '#43606e', '#6a8490'], roof: '#f2ead4', trim: '#fff2d8', green: ['#2f7a52', '#3f8f5e', '#266848'], metal: '#66788a', white: '#f6f2e6', red: '#c8503e' });
    const nearP = vPal({ haze: '#c2dde4', hazeAmt: 0.04, cols: ['#3f6a78', '#4a7884', '#56828a', '#3a6470', '#5f8a8a', '#c8b898', '#d8c8a8', '#3a6068'], lit: ['#ffe2a0', '#ffd27a', '#fff0c0'], dark: ['#274754', '#2f5360', '#1f3c48'], roof: '#7a9094', trim: '#e8dcc0', green: ['#1f6444', '#2c7a50', '#3c8a58', '#185438'], trunk: '#5a4630', lamp: '#ffe8b0', metal: '#4a5c66', neon: ['#e8604c', '#2f9aa8', '#f0c84a'], white: '#e8e2d0', red: '#b84a38' });
    const shipP = { lit: midP.lit, metal: '#5a6a78', red: '#2f8fa8', dark: midP.dark, white: '#f2efe6', H: midP.H, amt: 0.1 };
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };

    // 0 LEFT: the bay, a low causeway, port cranes and a cruise ship.
    const lf = vRow(4101, 97, { P: farP, count: 26, minW: 8, maxW: 18, minH: 8, maxH: 36, hPow: 1.5, band: { style: 'hills', col: '#86a8ae', hi: '#a8c4be', amp: 13, seed: 4242 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.1, tierChance: 0.25, spireChance: 0.22, mastChance: 0.2, tankChance: 0, depthK: 0.24, maxDepth: 4 });
    const lm = vRow(4102, 100, { P: midP, count: 12, minW: 12, maxW: 22, minH: 8, maxH: 22, heights: [10, 16, 14, 20, 0, 0, 0, 0, 18, 12, 22, 14], skip: i => (i >= 4 && i <= 7), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.2, tierChance: 0.2, spireChance: 0.1, mastChance: 0.15, tankChance: 0.15, depthK: 0.2, maxDepth: 5, band: { style: 'water', col: '#3f86a6', col2: '#6aa8bc', h: 16 }, jy: 1 });
    const lmc = lm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vSuspBridge(lmc, 8 + ox, 105, { span: 200, clear: 7, towerH: 11, col: '#cfc8b4', hi: '#f4eedc', cable: '#eee6d0', light: '#ffe0a0' });
      vCrane(lmc, 224 + ox, 101, 46, { metal: '#3f7f96', beacon: '#ff5a3a', lit: midP.lit }, { boom: 32, box: '#e8c03a', box2: '#c9583c' });
      vCrane(lmc, 278 + ox, 101, 40, { metal: '#3f7f96', beacon: '#ff5a3a', lit: midP.lit }, { boom: 28, box: '#3aa870', box2: '#3f7f96' });
      vCrane(lmc, 332 + ox, 101, 48, { metal: '#3f7f96', beacon: '#ff5a3a', lit: midP.lit }, { boom: 30, box: '#c9583c', box2: '#e8c03a' });
      vShip(lmc, 386 + ox, 104, 1.0, shipP, { len: 84, h: 10, decks: 3, band: '#2f8fa8', funCol: '#e8604c', deck: '#f6f2e6' });
      for (let q = 0; q < 5; q++) { const bx = 510 + q * 22 + ox; rect(lmc, bx, 95, 18, 6, ['#c9583c', '#3f7f96', '#e8c03a', '#3aa870', '#d8d2c0'][q]); rect(lmc, bx, 95, 18, 1, '#f2e2b8'); }
    }
    const ln = vRow(4103, 102, { P: nearP, count: 12, minW: 14, maxW: 26, minH: 7, maxH: 16, heights: [10, 9, 0, 0, 12, 8, 0, 0, 11, 9, 14, 8], skip: i => (i === 2 || i === 3 || i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.28, shop: true, tierChance: 0.1, spireChance: 0.05, mastChance: 0.25, tankChance: 0.2, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#3a6470', col2: '#4a7884', h: 16 } });
    const lnc = ln.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const px of [96, 214, 336, 470]) vPalm(lnc, px + ox, 102, 24 + (px % 7), nearP);
      for (const lx of [40, 170, 290, 410, 540, 620]) vLamp(lnc, lx + ox, 102, 16, nearP, false);
    }

    // 1 CENTRE: pastel art-deco downtown.
    const cf = vRow(4201, 97, { P: farP, count: 24, minW: 9, maxW: 18, minH: 20, maxH: 64, hPow: 1.2, band: { style: 'hills', col: '#86a8ae', hi: '#a8c4be', amp: 10, seed: 4301 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.12, tierChance: 0.5, spireChance: 0.35, mastChance: 0.3, tankChance: 0, depthK: 0.22, maxDepth: 4 });
    const cm = vRow(4202, 99, { P: midP, count: 13, minW: 15, maxW: 26, minH: 22, maxH: 62, hPow: 1.1, heights: [40, 30, 54, 34, 0, 44, 50, 32, 58, 40, 52, 28, 46], skip: i => i === 4, winW: 2, winH: 3, gapX: 2, gapY: 2, winChance: 0.22, tierChance: 0.62, spireChance: 0.45, spireH: 15, trim: true, mastChance: 0.4, tankChance: 0.2, depthK: 0.24, maxDepth: 7, band: { style: 'solid', col: '#4f7a66', col2: '#5f8a72', h: 14 } });
    const cmc = cm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vDecoTower(cmc, 222 + ox, 101, midP, { col: '#f0e4c4', acc: '#2f9aa8', seed: 11, tiers: [[28, 44], [20, 18], [11, 15]], winChance: 0.24 });
      vDecoTower(cmc, 470 + ox, 100, midP, { col: '#f2d8b4', acc: '#e8604c', seed: 23, tiers: [[22, 34], [15, 14], [8, 12]], winChance: 0.22 });
    }
    const cn = vRow(4203, 102, { P: nearP, count: 12, minW: 15, maxW: 28, minH: 8, maxH: 18, heights: [12, 15, 10, 17, 13, 9, 16, 11, 18, 10, 14, 12], winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.3, shop: true, tierChance: 0.25, spireChance: 0.1, mastChance: 0.25, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#3f6f5a', col2: '#4f8066', h: 14 } });
    const cnc = cn.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const px of [30, 80, 140, 205, 262, 318, 380, 438, 500, 560, 615]) vPalm(cnc, px + ox, 102, 22 + (px % 9), nearP);
      for (const lx of [56, 176, 292, 408, 528, 596]) vLamp(cnc, lx + ox, 102, 15, nearP, false);
    }

    // 2 RIGHT: green hills, a hillside town and the red-and-white tower.
    const hf = vRow(4301, 97, { P: farP, count: 22, minW: 8, maxW: 16, minH: 8, maxH: 22, skip: i => (i % 5 === 1 || i % 5 === 2), winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.12, tierChance: 0.15, spireChance: 0.12, mastChance: 0.1, tankChance: 0.1, depthK: 0.24, maxDepth: 4, band: { style: 'hills', col: '#7fa890', hi: '#a4c8aa', amp: 16, seed: 4342 } });
    const hm = mk(640, 180), hmc = hm[1];
    hills(hmc, 101, 4333, 27, '#5f9a74', '#8cc29a');
    hills(hmc, 102, 4344, 17, '#4d8864', '#7ab488');
    for (let i = 0; i < 15; i++) {
      const hx = 16 + i * 42 + ((i * 13) % 17), hb = 88 + ((i * 7) % 10);
      for (const ox of [-640, 0, 640]) vBuilding(hmc, hx + ox, hb, 12 + (i % 3) * 3, 8 + (i % 4) * 2, midP, rng(4400 + i), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.2, depthK: 0.22, maxDepth: 4, tankChance: 0.1, mastChance: 0.1, spireChance: 0, tierChance: 0 });
    }
    const toweP = { white: '#f2e6cc', red: '#c85a44', lit: midP.lit, litHi: '#fff2c8' };
    for (const ox of [-640, 0, 640]) vLighthouse(hmc, 248 + ox, 87, 28, toweP);
    const [hn, hnc] = mk(640, 180);
    hills(hnc, 104, 4355, 14, '#3f7a58', '#6aa67e');
    for (let i = 0; i < 11; i++) {
      const hx = 14 + i * 58 + ((i * 19) % 23), hb = 100 + (i % 3) * 2;
      for (const ox of [-640, 0, 640]) {
        if (i % 3 === 0) { vRoundTree(hnc, hx + 44 + ox, hb - 2, 7 + (i % 3), nearP); vBuilding(hnc, hx + ox, hb, 22, 9 + (i % 2) * 3, nearP, rng(4500 + i), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.3, depthK: 0.2, maxDepth: 5, tankChance: 0.1, mastChance: 0.1, spireChance: 0, tierChance: 0 }); }
        else if (i % 3 === 1) vPalm(hnc, hx + 8 + ox, hb, 22 + (i % 4) * 3, nearP);
        else vRoundTree(hnc, hx + 12 + ox, hb, 6 + (i % 3), nearP);
      }
    }
    for (const ox of [-640, 0, 640]) for (const lx of [100, 250, 402, 548]) vLamp(hnc, lx + ox, 103, 14, nearP, false);

    return [
      { far: lf, mid: lm, near: ln, sp: sp },
      { far: cf, mid: cm, near: cn, sp: sp },
      { far: hf, mid: hm[0], near: hn, sp: sp }
    ];
  }

  // Pitched gable roof over a block (top = front top edge of the block).
  function vGable(c, x, top, bw, d, dy, roof, hi, side) {
    const h = Math.max(3, Math.round(bw * 0.28));
    for (let k = 0; k < h; k++) { const ww = Math.max(1, Math.round(bw * (1 - k / h))); rect(c, x + Math.round((bw - ww) / 2), top - k - 1, ww, 1, k === h - 1 ? hi : roof); }
    poly(c, x + bw, top, x + bw + d, top - dy, x + Math.round(bw / 2) + d, top - dy - h, x + Math.round(bw / 2), top - h, side);
  }

  // SUNSET COAST (present): warm sunset beaches, bluffs, cypress groves, an arched bridge.
  function vCoastViews() {
    const farP = vPal({ haze: '#f4c690', hazeAmt: 0.5, cols: ['#b88a74', '#a87c6e', '#c69a7a', '#9a7a70', '#c07a5c'], lit: ['#ffe0a0', '#ffd27a', '#f8e6c0'], dark: ['#6a5860', '#74606a', '#5c4e58'], roof: '#d8a67c', trim: '#f0d4a8', green: ['#6a7a5a', '#7a8a60', '#5a6a52'], metal: '#6a6470', white: '#f0e0c8', red: '#b8503a' });
    const midP = vPal({ haze: '#f4c690', hazeAmt: 0.12, cols: ['#e6d4b0', '#d8c29c', '#c8b48e', '#e8dcc0', '#b8a47e', '#d4b890', '#9a7a62'], lit: ['#ffe0a0', '#ffd27a', '#fff0c8'], dark: ['#5e4e50', '#6a5a5c', '#4a3e46'], roof: '#b8684c', trim: '#f2dcb0', green: ['#2f5a3e', '#3e6f4c', '#264a36'], metal: '#5a5058', white: '#f2e6d0', red: '#b84a34' });
    const rockP = vPal({ haze: '#f4c690', hazeAmt: 0.18, cols: ['#b0705c', '#9a5c50', '#c48468', '#8a544c'], lit: ['#ffe0a0', '#ffd27a'], dark: ['#5e3a3a', '#6a4440'], roof: '#d09a78', trim: '#f2d8b0', green: ['#2f5a3e', '#3e6f4c', '#264a36'], metal: '#5a5058', white: '#f2e6d0', red: '#b84a34' });
    const nearP = vPal({ haze: '#f4c690', hazeAmt: 0.03, cols: ['#8a6248', '#7a5642', '#9a7050', '#6a4c3e', '#c8a880', '#5e6a54'], lit: ['#ffe2a0', '#ffcf7a', '#fff0c0'], dark: ['#3a3038', '#443840', '#30282e'], roof: '#8a4a3a', trim: '#f0d8ac', green: ['#1f4a34', '#2a6040', '#3a7a4c', '#183c2e'], trunk: '#4a3426', lamp: '#ffe0a0', metal: '#4a3e42', neon: ['#e8704c', '#f0c04a', '#3f8f8a'], white: '#efe6d0', red: '#b8503a' });
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };

    // 0 LEFT: open bay, rocky islet with a lighthouse, sail boats and a far bridge.
    const lf = mk(640, 180), lfc = lf[1];
    hills(lfc, 96, 5101, 10, farP.H('#8a8a98'), farP.H('#b8b0a8'));
    hills(lfc, 97, 5111, 6, farP.H('#9a8078'), farP.H('#d0b090'));
    for (const ox of [-640, 0, 640]) vSuspBridge(lfc, 250 + ox, 97, { span: 150, clear: 4, towerH: 18, col: '#9a8490', hi: '#c8b0a8', cable: '#b09ca0', light: '#ffe6b0' });
    const lm = mk(640, 180), lmc = lm[1];
    vBand(lmc, 99, { style: 'water', col: '#2f7f95', col2: '#4a9cb0', h: 18 });
    for (const ox of [-640, 0, 640]) {
      // rocky islet + lighthouse
      for (let i = 0; i < 64; i++) { const hh = Math.round(6 * Math.sin(Math.PI * i / 63)); rect(lmc, 88 + i + ox, 99 - hh, 1, hh + 2, i < 24 ? '#7a5a54' : '#5a4448'); if (i % 9 === 0) rect(lmc, 88 + i + ox, 99 - hh, 1, 1, '#b88a70'); }
      vLighthouse(lmc, 120 + ox, 95, 25, { white: '#f2e2c8', red: '#b8503a', lit: midP.lit, litHi: '#fff2c8' });
      // sail boats
      sailShip(lmc, 248 + ox, 101, 0.72, '#4a3a44', '#9a7660', '#f4e4c4');
      sailShip(lmc, 470 + ox, 102, 0.9, '#4a3a44', '#9a7660', '#f2dcb8');
      // low village on the far shore
      vBuilding(lmc, 386 + ox, 99, 18, 9, midP, rng(5120), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.3, depthK: 0.2, maxDepth: 4, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
      vBuilding(lmc, 410 + ox, 99, 14, 12, midP, rng(5121), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.3, depthK: 0.2, maxDepth: 4, tankChance: 0, mastChance: 0.2, spireChance: 0.4, tierChance: 0 });
      vBuilding(lmc, 544 + ox, 99, 22, 10, midP, rng(5122), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.3, depthK: 0.2, maxDepth: 4, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
    }
    const ln = mk(640, 180), lnc = ln[1];
    hills(lnc, 104, 5203, 7, '#5c6a40', '#98985c');
    vBand(lnc, 102, { style: 'solid', col: '#c2a068', col2: '#a8874e', h: 12 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [34, 48, 168, 182, 318, 332, 470, 484, 600]) { vCypress(lnc, px + ox, 102 - (px % 3), 22 + (px % 11), nearP); if (px % 34 === 0) vCypress(lnc, px + 7 + ox, 102, 17 + (px % 5), nearP); }
      vBuilding(lnc, 232 + ox, 102, 28, 11, nearP, rng(5301), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.4, depthK: 0.22, maxDepth: 5, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
      vBuilding(lnc, 380 + ox, 102, 20, 9, nearP, rng(5302), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.4, depthK: 0.22, maxDepth: 5, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
      for (const lx of [110, 290, 430, 560]) vLamp(lnc, lx + ox, 102, 14, nearP, false);
    }

    // 1 CENTRE: a bluff inn and a seaside village of gabled houses.
    const cf = mk(640, 180), cfc = cf[1];
    hills(cfc, 96, 5401, 14, farP.H('#8a8a98'), farP.H('#b8b0a8'));
    hills(cfc, 97, 5411, 8, farP.H('#9a8078'), farP.H('#d0b090'));
    for (let i = 0; i < 12; i++) { const x = 20 + i * 54 + ((i * 13) % 19), y = 90 + ((i * 5) % 5); for (const ox of [-640, 0, 640]) { rect(cfc, x + ox, y, 10, 5, farP.cols[i % 5]); rect(cfc, x + ox - 1, y - 2, 12, 2, farP.H('#a85a48')); } }
    const cm = mk(640, 180), cmc = cm[1];
    hills(cmc, 100, 5422, 9, '#5a7a54', '#8aa06a');
    for (const ox of [-640, 0, 640]) {
      // grand inn: lobby block, room wing, tower with gable
      vBuilding(cmc, 214 + ox, 100, 44, 15, midP, rng(5501), { winW: 2, winH: 3, gapX: 2, gapY: 2, winChance: 0.45, depthK: 0.22, maxDepth: 6, tankChance: 0, mastChance: 0, spireChance: 0, tierChance: 0 });
      vGable(cmc, 214 + ox, 85, 44, 5, 3, midP.H('#a84c38'), midP.H('#d07a5c'), midP.H('#7a3a30'));
      vBuilding(cmc, 192 + ox, 100, 20, 26, midP, rng(5502), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.4, depthK: 0.22, maxDepth: 6, tankChance: 0, mastChance: 0, spireChance: 0, tierChance: 0, trim: true });
      vGable(cmc, 192 + ox, 74, 20, 4, 2, midP.H('#a84c38'), midP.H('#d07a5c'), midP.H('#7a3a30'));
      rect(cmc, 199 + ox, 66, 5, 6, midP.H('#8a4a3a')); rect(cmc, 201 + ox, 62, 1, 5, midP.metal);
      // village houses along the bluff
      for (const [hx, hw, hh] of [[286, 22, 11], [318, 16, 9], [346, 24, 13], [382, 18, 10], [420, 26, 12], [470, 20, 14], [506, 22, 10], [552, 18, 12], [590, 24, 11]]) {
        vBuilding(cmc, hx + ox, 100, hw, hh, midP, rng(5510 + hx), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.4, depthK: 0.22, maxDepth: 5, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
        vGable(cmc, hx + ox, 100 - hh, hw, 4, 2, midP.H(hx % 2 ? '#a84c38' : '#3f6f78'), midP.H('#d89a70'), midP.H('#70382e'));
      }
      vCypress(cmc, 166 + ox, 100, 30, midP);
    }
    const cn = mk(640, 180), cnc = cn[1];
    hills(cnc, 104, 5433, 8, '#4a6444', '#8a9a5c');
    vBand(cnc, 102, { style: 'solid', col: '#b8945c', col2: '#a07c48', h: 12 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [26, 40, 96, 110, 178, 250, 264, 330, 398, 412, 476, 540, 554, 612]) vCypress(cnc, px + ox, 102, 20 + (px % 13), nearP);
      vBuilding(cnc, 300 + ox, 102, 26, 12, nearP, rng(5601), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, depthK: 0.22, maxDepth: 5, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
      vGable(cnc, 300 + ox, 90, 26, 4, 2, nearP.H('#8a4030'), nearP.H('#c07050'), nearP.H('#5e2c24'));
      for (const lx of [70, 210, 370, 510, 596]) vLamp(cnc, lx + ox, 102, 14, nearP, false);
    }

    // 2 RIGHT: rust cliffs with an arched bridge across a cove.
    const rf = mk(640, 180), rfc = rf[1];
    vBand(rfc, 97, { style: 'hills', col: farP.H('#9a7a84'), hi: farP.H('#c8a8a0'), amp: 18, seed: 5720 });
    for (const ox of [-640, 0, 640]) {
      vMesa(rfc, 30 + ox, 97, 130, 46, { cols: [farP.H('#b07a70'), farP.H('#9a6a68'), farP.H('#c08a76')] }, { hi: farP.H('#e8b89a') });
      vMesa(rfc, 430 + ox, 97, 170, 54, { cols: [farP.H('#b07a70'), farP.H('#9a6a68'), farP.H('#c08a76')] }, { hi: farP.H('#e8b89a') });
    }
    const rm = mk(640, 180), rmc = rm[1];
    vBand(rmc, 100, { style: 'water', col: '#2f7f95', col2: '#4a9cb0', h: 16 });
    const rockM = { cols: ['#b8705a', '#9c5c50', '#c8866a', '#e8aa80', '#8c544c'] };
    for (const ox of [-640, 0, 640]) {
      vMesa(rmc, 8 + ox, 100, 112, 42, rockM, { hi: '#eeaa80' });
      vMesa(rmc, 478 + ox, 100, 152, 50, rockM, { hi: '#eeaa80' });
      for (const px of [24, 48, 74, 98, 494, 522, 550, 578, 604]) vPine(rmc, px + ox, px < 200 ? 62 + (px % 5) : 54 + (px % 7), 18 + (px % 7), midP);
      vArchBridge(rmc, 122 + ox, 101, 354, { clear: 23, col: '#c8b090', hi: '#f2dcb8' });
    }
    const rn = mk(640, 180), rnc = rn[1];
    hills(rnc, 106, 5733, 8, '#3e5a44', '#6e8a5c');
    vBand(rnc, 103, { style: 'solid', col: '#4a6446', col2: '#3c5440', h: 14 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [22, 36, 86, 150, 164, 240, 304, 372, 386, 452, 516, 530, 590, 606]) vCypress(rnc, px + ox, 102, 20 + (px % 15), nearP);
      for (const px of [58, 200, 280, 420, 560]) vRoundTree(rnc, px + ox, 102, 6 + (px % 3), nearP);
      for (const lx of [118, 344, 484, 620]) vLamp(rnc, lx + ox, 102, 14, nearP, false);
    }
    return [
      { far: lf[0], mid: lm[0], near: ln[0], sp: sp },
      { far: cf[0], mid: cm[0], near: cn[0], sp: sp },
      { far: rf[0], mid: rm[0], near: rn[0], sp: sp }
    ];
  }

  // SKYWAY 19 (present): night harbor, saucer tower downtown, power station and rail.
  function vSkywayViews() {
    const farP = vPal({ haze: '#1c3850', hazeAmt: 0.42, cols: ['#16304a', '#1a3650', '#1f3c54', '#142c44', '#244258'], lit: ['#f2d88a', '#e8c268', '#8fd0b0', '#f0a85a', '#f6e8b8'], dark: ['#0e2438', '#122a40'], roof: '#2a4a64', trim: '#3a5c76', green: ['#123040', '#1a3c4a'], metal: '#3a5c74', white: '#9ab8c8', red: '#c85a44', beacon: '#ff6a4a', lamp: '#ffd27a' });
    const midP = vPal({ haze: '#24425c', hazeAmt: 0.1, cols: ['#1c3a56', '#22425e', '#18344c', '#2a4a62', '#203c50', '#163046', '#26465c'], lit: ['#f2d88a', '#e8c268', '#f6e8b8', '#f0d070', '#8fd0b0', '#5ca4ac', '#f0a85a'], dark: ['#0e2236', '#12283c', '#0b1c2e'], roof: '#34566e', trim: '#4a6e86', green: ['#123a3a', '#1a4a44'], metal: '#3f627a', white: '#a8c6d2', red: '#c85a44', beacon: '#ff6a4a', lamp: '#ffd27a' });
    const nearP = vPal({ haze: '#24425c', hazeAmt: 0.02, cols: ['#0d2034', '#122840', '#163048', '#0a1a2c', '#1a3448', '#1e3a4a'], lit: ['#f0d27a', '#e2b85c', '#f4e8bc', '#7fc0b0', '#ff9a5c'], dark: ['#071422', '#0a1a2a', '#0c2032'], roof: '#26445c', trim: '#3a5c74', green: ['#0e2e34', '#164040', '#0a242c'], trunk: '#2a2a2e', lamp: '#ffd27a', metal: '#35566c', neon: ['#ff6a8a', '#5fd8e0', '#ffd27a'], white: '#b8d0da', red: '#d05a44', beacon: '#ff6a4a' });
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };
    const cool = (c, x, base, w, h, col, hi, P) => {
      for (let k = 0; k < h; k++) { const t = k / h, wd = Math.round(w * (0.62 + 0.38 * Math.abs(t - 0.35))); rect(c, x + ((w - wd) >> 1), base - h + k, wd, 1, k % 9 === 0 ? P.trim : col); rect(c, x + ((w - wd) >> 1), base - h + k, Math.max(1, Math.round(wd * 0.22)), 1, hi); }
      rect(c, x + 2, base - h, w - 4, 2, P.trim); rect(c, x + Math.round(w * 0.6), base - h + 2, Math.max(1, Math.round(w * 0.3)), 1, 'rgba(6,14,26,0.5)');
      for (let k = 0; k < 4; k++) rect(c, x + 4 + k * 3, base - h - 1 - k, w - 8 - k * 6, 1, P.trim);
    };

    // 0 LEFT: harbor water, ferries, cranes and a big snow-capped mountain.
    const lf = vRow(6101, 98, { P: farP, count: 24, minW: 9, maxW: 18, minH: 12, maxH: 44, hPow: 1.5, band: { style: 'solid', col: '#14304a', col2: '#1c3a54', h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.4, tierChance: 0.4, spireChance: 0.3, mastChance: 0.3, tankChance: 0, depthK: 0.24, maxDepth: 4 });
    const lfc = lf.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (let i = 0; i < 164; i++) {
        const u = i / 164, h = Math.round(48 * Math.pow(Math.sin(Math.PI * u), 1.3) * (0.86 + 0.14 * Math.sin(i * 0.21))), x = 26 + i + ox, y0 = 99 - h;
        if (h < 1) continue;
        rect(lfc, x, y0, 1, h + 6, i < 68 ? '#35566e' : '#2c4a64');
        if (h > 32) rect(lfc, x, y0, 1, Math.min(11, h - 29), i < 82 ? '#cfe0e8' : '#9dbdce');
        if (i % 13 === 0) rect(lfc, x, y0, 1, Math.min(10, h * 0.5), 'rgba(12,28,46,0.35)');
      }
    }
    const lm = vRow(6102, 100, { P: midP, count: 12, minW: 12, maxW: 24, minH: 8, maxH: 24, heights: [14, 18, 0, 0, 0, 12, 16, 0, 0, 0, 14, 18], skip: i => (i >= 2 && i <= 4) || (i >= 7 && i <= 9), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.45, tierChance: 0.2, spireChance: 0.15, mastChance: 0.2, tankChance: 0.15, depthK: 0.2, maxDepth: 5, band: { style: 'water', col: '#123048', col2: '#2a5874', h: 16 }, jy: 1 });
    const lmc = lm.getContext('2d');
    const ferryP = { lit: midP.lit, metal: '#3f627a', white: '#d8e2e2', red: '#2f8a94', dark: midP.dark, H: midP.H, amt: 0.1 };
    for (const ox of [-640, 0, 640]) {
      vCrane(lmc, 116 + ox, 101, 44, { metal: '#4f7f9c', beacon: '#ff6a4a', lit: midP.lit }, { boom: 30, box: '#e8c03a', box2: '#c85a44' });
      vCrane(lmc, 176 + ox, 101, 38, { metal: '#4f7f9c', beacon: '#ff6a4a', lit: midP.lit }, { boom: 28, box: '#3aa870', box2: '#3f7f96' });
      vCrane(lmc, 236 + ox, 101, 46, { metal: '#4f7f9c', beacon: '#ff6a4a', lit: midP.lit }, { boom: 32, box: '#c85a44', box2: '#e8c03a' });
      // ferry / freighter on the harbor
      vShip(lmc, 286 + ox, 104, 1.0, ferryP, { len: 78, h: 9, decks: 2, band: '#2f8a94', funCol: '#f0c84a', deck: '#d8e2e2' });
      vSuspBridge(lmc, 384 + ox, 105, { span: 142, clear: 8, towerH: 13, col: '#3a5c74', hi: '#6f94aa', cable: '#5a8098', light: '#ffd27a' });
      for (let q = 0; q < 5; q++) { const bx = 536 + q * 20 + ox; rect(lmc, bx, 96, 16, 5, ['#c85a44', '#3f7f96', '#e8c03a', '#3aa870', '#d8d2c0'][q]); rect(lmc, bx, 96, 16, 1, '#a8c6d2'); }
    }
    const ln = vRow(6103, 102, { P: nearP, count: 12, minW: 14, maxW: 28, minH: 7, maxH: 16, heights: [10, 9, 0, 0, 12, 8, 0, 0, 11, 9, 14, 8], skip: i => (i === 2 || i === 3 || i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, shop: true, tierChance: 0.1, spireChance: 0.05, mastChance: 0.3, tankChance: 0.2, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#0c2236', col2: '#143048', h: 16 } });
    const lnc = ln.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const lx of [30, 86, 150, 204, 260, 322, 380, 440, 500, 560, 614]) vLamp(lnc, lx + ox, 102, 15, nearP, false);
      for (const px of [112, 236, 402]) { rect(lnc, px + ox, 96, 6, 6, '#26445c'); rect(lnc, px + ox, 96, 6, 1, '#5a8098'); rect(lnc, px + ox, 96, 1, 6, '#3f627a'); }
    }

    // 1 CENTRE: the night downtown with the saucer tower and a domed hall.
    const cf = vRow(6201, 99, { P: farP, count: 26, minW: 8, maxW: 18, minH: 22, maxH: 78, hPow: 1.25, band: { style: 'solid', col: '#122c44', col2: '#1a3650', h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.45, tierChance: 0.5, spireChance: 0.4, mastChance: 0.35, tankChance: 0, depthK: 0.22, maxDepth: 4, roofLights: true });
    const cm = vRow(6202, 100, { P: midP, count: 13, minW: 15, maxW: 26, minH: 26, maxH: 64, hPow: 1.1, heights: [44, 34, 56, 38, 0, 46, 52, 36, 60, 42, 54, 30, 46], skip: i => i === 4, winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.5, tierChance: 0.55, spireChance: 0.45, spireH: 16, trim: true, mastChance: 0.45, tankChance: 0.25, depthK: 0.24, maxDepth: 7, band: { style: 'solid', col: '#10283e', col2: '#183650', h: 14 }, roofLights: true });
    const cmc = cm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vNeedle(cmc, 222 + ox, 100, 82, { metal: '#5f88a4', lit: midP.lit, litHi: midP.litHi, dark: midP.dark, beacon: '#ff6a4a' });
      vDomeBldg(cmc, 468 + ox, 100, 34, 16, 13, midP, { col: '#20405c', dome: '#3a6c80' });
    }
    const cn = vRow(6203, 102, { P: nearP, count: 12, minW: 15, maxW: 28, minH: 8, maxH: 18, heights: [12, 15, 10, 17, 13, 9, 16, 11, 18, 10, 14, 12], winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.5, shop: true, tierChance: 0.25, spireChance: 0.1, mastChance: 0.3, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#0c2236', col2: '#143048', h: 14 }, roofLights: true });
    const cnc = cn.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const lx of [26, 84, 150, 212, 282, 340, 404, 466, 528, 592, 632]) vLamp(cnc, lx + ox, 102, 15, nearP, false);
      for (const px of [62, 174, 250, 372, 496, 566]) vRoundTree(cnc, px + ox, 102, 5 + (px % 3), nearP);
    }

    // 2 RIGHT: the power station, quay cranes and an elevated rail with a train.
    const rf = vRow(6301, 97, { P: farP, count: 22, minW: 9, maxW: 20, minH: 10, maxH: 34, hPow: 1.5, band: { style: 'solid', col: '#14304a', col2: '#1c3a54', h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.35, tierChance: 0.25, spireChance: 0.25, mastChance: 0.3, tankChance: 0, depthK: 0.24, maxDepth: 4 });
    const rfc = rf.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      cool(rfc, 70 + ox, 97, 34, 34, '#1a3850', '#2a4e66', farP);
      cool(rfc, 112 + ox, 97, 28, 28, '#1a3850', '#2a4e66', farP);
      cool(rfc, 520 + ox, 97, 36, 38, '#1a3850', '#2a4e66', farP);
      for (const [sx, sh] of [[170, 52], [196, 42], [560, 56], [596, 44]]) { rect(rfc, sx + ox, 97 - sh, 5, sh, '#1e3c54'); rect(rfc, sx + ox, 97 - sh, 1, sh, '#3f627a'); rect(rfc, sx + ox - 1, 97 - sh + 10, 7, 2, '#2c5068'); rect(rfc, sx + ox + 2, 97 - sh - 3, 1, 3, '#ff6a4a'); }
    }
    const rm = mk(640, 180), rmc = rm[1];
    vBand(rmc, 100, { style: 'water', col: '#123048', col2: '#2a5874', h: 16 });
    for (const ox of [-640, 0, 640]) {
      cool(rmc, 52 + ox, 100, 40, 36, '#23465e', '#3a647e', midP);
      cool(rmc, 104 + ox, 100, 32, 30, '#23465e', '#3a647e', midP);
      for (const [bx, bh, bw] of [[164, 12, 46], [222, 10, 34], [270, 14, 52]]) vBuilding(rmc, bx + ox, 100, bw, bh, midP, rng(6320 + bx), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.5, depthK: 0.22, maxDepth: 6, tankChance: 0.2, mastChance: 0.3, spireChance: 0.1, tierChance: 0.2, trim: true });
      vCrane(rmc, 372 + ox, 101, 48, { metal: '#2f5670', beacon: '#ff6a4a', lit: midP.lit }, { boom: 34, box: '#e8c03a', box2: '#c85a44' });
      vCrane(rmc, 452 + ox, 101, 42, { metal: '#2f5670', beacon: '#ff6a4a', lit: midP.lit }, { boom: 30, box: '#3aa870', box2: '#3f7f96' });
      for (const [sx, sh] of [[540, 54], [574, 44], [606, 58]]) { rect(rmc, sx + ox, 100 - sh, 6, sh, '#23465e'); rect(rmc, sx + ox, 100 - sh, 1, sh, '#4a748e'); rect(rmc, sx + ox - 1, 100 - sh + 12, 8, 2, '#34566e'); rect(rmc, sx + ox + 2, 100 - sh - 3, 2, 3, '#ff6a4a'); }
    }
    const rn = mk(640, 180), rnc = rn[1];
    vBand(rnc, 102, { style: 'solid', col: '#0c2236', col2: '#143048', h: 16 });
    for (let i = 0; i < 9; i++) { const hx = 14 + i * 72 + ((i * 23) % 21), hh = 8 + (i % 3) * 3; vBuilding(rnc, hx, 102, 34, hh, nearP, rng(6350 + i), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, shop: true, depthK: 0.2, maxDepth: 5, tankChance: 0.1, mastChance: 0.2, spireChance: 0, tierChance: 0.1 }); }
    vRail(rnc, 102, nearP, { h: 11, col: '#1d3e58', train: true, tx: 120, len: 104, trainCol: '#c8d8e0', trainBand: '#5fd8e0' });
    for (const ox of [-640, 0, 640]) { for (const lx of [44, 288, 420, 560]) vLamp(rnc, lx + ox, 102, 17, nearP, false); }
    return [
      { far: lf, mid: lm, near: ln, sp: sp },
      { far: cf, mid: cm, near: cn, sp: sp },
      { far: rf, mid: rm[0], near: rn[0], sp: sp }
    ];
  }

  // PARADOX CITY (present): gold and purple clock towers, domes and floating gate rings.
  function vParadoxViews() {
    const farP = vPal({ haze: '#6a4a78', hazeAmt: 0.42, cols: ['#3a2e60', '#443468', '#4e3a70', '#34285a', '#5a4478'], lit: ['#ffd36a', '#ffe6a0', '#8fd8f0', '#ff9a6a', '#c8a0ff'], dark: ['#211a46', '#281e50'], roof: '#6a5a9a', trim: '#8a6aa0', metal: '#7a6a9c', white: '#d8ccf0', red: '#c85a5a', beacon: '#ffd36a', lamp: '#ffe6a0', green: ['#2a4a5a', '#345a66'] });
    const midP = vPal({ haze: '#6a4a78', hazeAmt: 0.12, cols: ['#46345f', '#523d6b', '#5e4674', '#3c2e56', '#6a4e7a', '#4a3866', '#77587e'], lit: ['#ffd36a', '#ffe6a0', '#ffb347', '#8fd8f0', '#ff9a6a', '#c8a0ff'], dark: ['#1e183e', '#251d48', '#2c234f'], roof: '#8a6a9c', trim: '#c89a64', metal: '#8a74a8', white: '#e8dcf4', red: '#c85a44', beacon: '#ffd36a', lamp: '#ffe6a0', green: ['#2f5a5e', '#3a6a66'] });
    const nearP = vPal({ haze: '#6a4a78', hazeAmt: 0.02, cols: ['#2a224c', '#332a58', '#3c3064', '#241e44', '#45366c', '#4c3c70'], lit: ['#ffd36a', '#ffe6a0', '#8fd8f0', '#ff9a6a'], dark: ['#120e2c', '#181336', '#1e1840'], roof: '#4a3c74', trim: '#c89a64', metal: '#6a5a8c', white: '#d8ccf0', red: '#c85a44', beacon: '#ffd36a', lamp: '#ffe6a0', green: ['#1e4444', '#2a5652'], neon: ['#ffb347', '#8fd8f0', '#ff6a8a', '#c8a0ff'] });
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };
    const gear = (c, gx, gy, r, col, hi) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d2 = dx * dx + dy * dy; if (d2 <= r * r && d2 > (r - Math.max(2, r * 0.34)) * (r - Math.max(2, r * 0.34))) rect(c, gx + dx, gy + dy, 1, 1, dx + dy < -r * 0.4 ? hi : col); }
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; rect(c, Math.round(gx + Math.cos(a) * (r + 1)) - 1, Math.round(gy + Math.sin(a) * (r + 1)) - 1, 3, 3, k % 2 ? col : hi); }
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; lineRects(c, gx, gy, gx + Math.cos(a) * (r - 3), gy + Math.sin(a) * (r - 3), r, col, 2); }
      disc(c, gx, gy, 2, hi); disc(c, gx, gy, 1, '#241c44');
    };
    const ringGate = (c, x, y, r, col, hi) => {
      for (let k = 0; k <= 44; k++) { const a = k / 44 * Math.PI * 2; rect(c, Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 1, k % 2 ? col : hi); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; rect(c, Math.round(x + Math.cos(a) * (r + 4)) - 1, Math.round(y + Math.sin(a) * (r + 4)) - 1, 2, 2, '#ffb347'); }
      rect(c, x - r + 4, y - 1, r * 2 - 8, 1, hi); rect(c, x - r + 7, y + 2, r * 2 - 14, 1, col);
    };

    // 0 LEFT: the clockworks district: gear halls, pendulums and an aqueduct.
    const lf = vRow(7101, 99, { P: farP, count: 24, minW: 9, maxW: 18, minH: 16, maxH: 52, hPow: 1.3, band: { style: 'solid', col: '#3a2c5a', col2: '#463468', h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.3, tierChance: 0.4, spireChance: 0.35, mastChance: 0.3, tankChance: 0, depthK: 0.24, maxDepth: 4, roofLights: true });
    const lm = vRow(7102, 100, { P: midP, count: 12, minW: 14, maxW: 24, minH: 10, maxH: 30, heights: [18, 14, 0, 0, 20, 16, 0, 0, 0, 18, 14, 22], skip: i => (i >= 2 && i <= 3) || (i >= 6 && i <= 8), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.4, tierChance: 0.25, spireChance: 0.2, mastChance: 0.2, tankChance: 0.15, depthK: 0.22, maxDepth: 6, trim: true, band: { style: 'solid', col: '#352b52', col2: '#443662', h: 14 } });
    const lmc = lm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // bronze gear hall
      vBuilding(lmc, 124 + ox, 100, 92, 24, midP, rng(7110), { winW: 2, winH: 3, gapX: 3, gapY: 4, winChance: 0.35, depthK: 0.12, maxDepth: 5, tankChance: 0, mastChance: 0, spireChance: 0, tierChance: 0, trim: true });
      rect(lmc, 120 + ox, 74, 100, 3, midP.trim); rect(lmc, 120 + ox, 74, 100, 1, midP.litHi);
      gear(lmc, 148 + ox, 88, 13, '#c89a64', '#ffe0a0'); gear(lmc, 180 + ox, 94, 9, '#a8805c', '#e8c080'); gear(lmc, 198 + ox, 82, 7, '#c89a64', '#ffe0a0');
      // pendulum clock tower
      vClockTower(lmc, 276 + ox, 100, 58, midP, { col: '#5a4472', w: 16 });
      lineRects(lmc, 286 + ox, 82, 296 + ox, 96, 12, '#c89a64', 1); disc(lmc, 297 + ox, 97, 4, '#ffe0a0'); disc(lmc, 297 + ox, 97, 2, '#a8805c');
      // big clock face hall + aqueduct arches
      vBuilding(lmc, 360 + ox, 100, 56, 20, midP, rng(7111), { winW: 2, winH: 3, gapX: 3, gapY: 3, winChance: 0.35, depthK: 0.14, maxDepth: 5, tankChance: 0, mastChance: 0, spireChance: 0, tierChance: 0 });
      disc(lmc, 388 + ox, 86, 8, midP.trim); disc(lmc, 388 + ox, 86, 6, '#fff2c8'); rect(lmc, 388 + ox, 81, 1, 6, '#3a2c54'); rect(lmc, 389 + ox, 86, 4, 1, '#3a2c54');
      for (let ax = 456 + ox; ax < 630 + ox; ax += 34) { rect(lmc, ax, 82, 6, 18, '#5a4672'); rect(lmc, ax, 82, 2, 18, '#a88ac0'); rect(lmc, ax + 6, 78, 28, 5, '#6a5282'); rect(lmc, ax + 6, 78, 28, 1, midP.trim); rect(lmc, ax + 12, 84, 16, 3, '#241c44'); }
      rect(lmc, 452 + ox, 76, 178, 2, '#c89a64');
    }
    const ln = vRow(7103, 102, { P: nearP, count: 12, minW: 15, maxW: 28, minH: 8, maxH: 16, heights: [11, 14, 9, 13, 15, 10, 12, 14, 9, 13, 11, 12], winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.42, shop: true, tierChance: 0.2, spireChance: 0.1, mastChance: 0.2, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#2c244c', col2: '#3a2e5c', h: 14 } });
    const lnc = ln.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      // brass pipe along the pavement
      rect(lnc, 0 + ox, 98, 640, 3, '#8a6a8c'); rect(lnc, 0 + ox, 98, 640, 1, '#e0b070');
      for (let px = 16 + ox; px < 640 + ox; px += 44) { rect(lnc, px, 96, 4, 8, '#a8805c'); rect(lnc, px, 96, 1, 8, '#e8c080'); }
      for (const lx of [40, 110, 170, 238, 300, 368, 430, 496, 560, 622]) vLamp(lnc, lx + ox, 102, 15, nearP, false);
      gear(lnc, 86 + ox, 92, 5, '#c89a64', '#ffe0a0'); gear(lnc, 414 + ox, 92, 5, '#c89a64', '#ffe0a0');
    }

    // 1 CENTRE: downtown clock towers, glass spires and the floating ring.
    const cf = vRow(7201, 100, { P: farP, count: 26, minW: 8, maxW: 18, minH: 22, maxH: 76, hPow: 1.25, band: { style: 'solid', col: '#3a2c5a', col2: '#463468', h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.4, tierChance: 0.5, spireChance: 0.4, mastChance: 0.3, tankChance: 0, depthK: 0.22, maxDepth: 4, roofLights: true });
    const cfc = cf.getContext('2d');
    for (const ox of [-640, 0, 640]) { ringGate(cfc, 118 + ox, 46, 12, '#e8a84e', '#ffe6a0'); ringGate(cfc, 402 + ox, 38, 10, '#c8a0ff', '#8fd8f0'); }
    const cm = vRow(7202, 100, { P: midP, count: 13, minW: 15, maxW: 26, minH: 24, maxH: 60, hPow: 1.1, heights: [40, 32, 52, 34, 0, 42, 50, 36, 56, 40, 48, 30, 44], skip: i => i === 4, winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.42, tierChance: 0.55, spireChance: 0.45, spireH: 16, trim: true, mastChance: 0.4, tankChance: 0.2, depthK: 0.24, maxDepth: 7, band: { style: 'solid', col: '#352b52', col2: '#443662', h: 14 }, roofLights: true });
    const cmc = cm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vClockTower(cmc, 222 + ox, 100, 78, midP, { col: '#5e4674', w: 18 });
      vPyramidTower(cmc, 468 + ox, 100, 26, 56, { cols: ['#3f6c80', '#4a7c8c'], dark: ['#1e3a4a', '#244454', '#162e3c'], metal: '#8a74a8', beacon: '#8fd8f0' });
    }
    const cn = vRow(7203, 102, { P: nearP, count: 12, minW: 15, maxW: 28, minH: 8, maxH: 18, heights: [12, 15, 10, 17, 13, 9, 16, 11, 18, 10, 14, 12], winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, shop: true, tierChance: 0.25, spireChance: 0.1, mastChance: 0.25, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#2c244c', col2: '#3a2e5c', h: 14 }, roofLights: true });
    const cnc = cn.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const lx of [30, 92, 152, 216, 278, 342, 404, 468, 532, 596, 632]) vLamp(cnc, lx + ox, 102, 15, nearP, false);
      for (const px of [64, 190, 310, 438, 560]) { rect(cnc, px + ox, 86, 2, 16, nearP.metal); disc(cnc, px + 1 + ox, 85, 4, nearP.trim); disc(cnc, px + 1 + ox, 85, 2, nearP.litHi); rect(cnc, px + 1 + ox, 83, 1, 3, nearP.dark[0]); }
    }

    // 2 RIGHT: the star gate: observatory domes, halo spires, maglev and portals.
    const rf = vRow(7301, 99, { P: farP, count: 20, minW: 9, maxW: 18, minH: 12, maxH: 40, hPow: 1.4, skip: i => (i % 4 === 1), band: { style: 'solid', col: '#3a2c5a', col2: '#463468', h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.35, tierChance: 0.3, spireChance: 0.3, mastChance: 0.3, tankChance: 0, depthK: 0.24, maxDepth: 4 });
    const rfc = rf.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const [dx, dr] of [[90, 15], [300, 19], [520, 14]]) { for (let dy = -dr; dy <= 0; dy++) { const hw = Math.floor(Math.sqrt(Math.max(0, dr * dr - dy * dy))); rect(rfc, dx + ox - hw, 99 - 8 + dy, hw * 2, 1, dy < -dr * 0.5 ? '#6a5a9c' : '#4a3a70'); } rect(rfc, dx + ox - 1, 99 - 8 - dr - 6, 3, 8, '#3a2e60'); rect(rfc, dx + ox - 1, 99 - 8 - dr - 8, 3, 2, '#8fd8f0'); }
      for (const [sx, sh] of [[170, 46], [228, 36], [404, 44], [592, 38]]) { for (let k = 0; k < sh; k++) { const wd = Math.max(1, Math.round((sh - k) / sh * 3)); rect(rfc, sx + ox - wd, 99 - sh + k, wd * 2, 1, k % 6 === 0 ? '#8fd8f0' : '#4a3a70'); } rect(rfc, sx + ox - 4, 99 - sh + 8, 9, 1, '#ffb347'); rect(rfc, sx + ox - 1, 99 - sh - 4, 2, 5, '#c8a0ff'); }
      ringGate(rfc, 56 + ox, 42, 9, '#e8a84e', '#ffe6a0'); ringGate(rfc, 262 + ox, 34, 8, '#c8a0ff', '#8fd8f0'); ringGate(rfc, 466 + ox, 40, 9, '#e8a84e', '#8fd8f0');
    }
    const rm = vRow(7302, 100, { P: midP, count: 12, minW: 14, maxW: 26, minH: 8, maxH: 24, heights: [14, 18, 0, 0, 16, 12, 0, 0, 18, 14, 10, 16], skip: i => (i === 2 || i === 3 || i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.4, tierChance: 0.25, spireChance: 0.15, mastChance: 0.2, tankChance: 0.15, depthK: 0.22, maxDepth: 6, band: { style: 'solid', col: '#352b52', col2: '#443662', h: 14 } });
    const rmc = rm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vDomeBldg(rmc, 116 + ox, 100, 34, 16, 13, midP, { col: '#4a3a70', dome: '#6a7aa8' });
      vDomeBldg(rmc, 236 + ox, 100, 42, 18, 15, midP, { col: '#4a3a70', dome: '#7a8ab4' });
      for (const [sx, sh] of [[384, 54], [428, 40], [468, 48]]) { for (let k = 0; k < sh; k++) { const wd = Math.max(1, Math.round((sh - k) / sh * 4)); rect(rmc, sx + ox - wd, 100 - sh + k, wd * 2, 1, k % 7 === 0 ? '#8fd8f0' : '#4a3a70'); } rect(rmc, sx + ox - 5, 100 - sh + 9, 11, 2, '#ffb347'); rect(rmc, sx + ox - 8, 100 - sh + 20, 17, 2, '#c8a0ff'); rect(rmc, sx + ox, 100 - sh - 6, 1, 7, '#c8a0ff'); }
      ringGate(rmc, 548 + ox, 62, 11, '#e8a84e', '#ffe6a0');
      vDomeBldg(rmc, 604 + ox, 100, 26, 14, 10, midP, { col: '#4a3a70', dome: '#6a7aa8' });
    }
    const rn = mk(640, 180), rnc = rn[1];
    vBand(rnc, 102, { style: 'solid', col: '#2c244c', col2: '#3a2e5c', h: 16 });
    for (let i = 0; i < 10; i++) { const hx = 10 + i * 64 + ((i * 23) % 19), hh = 7 + (i % 3) * 3; vBuilding(rnc, hx, 102, 28, hh, nearP, rng(7350 + i), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.42, shop: true, depthK: 0.2, maxDepth: 5, tankChance: 0.1, mastChance: 0.2, spireChance: 0, tierChance: 0.1 }); }
    vRail(rnc, 102, nearP, { h: 12, col: '#3a3270', train: true, tx: 230, len: 128, trainCol: '#e8e4f4', trainBand: '#8fd8f0' });
    for (const ox of [-640, 0, 640]) { for (const lx of [34, 150, 398, 520, 610]) vLamp(rnc, lx + ox, 102, 16, nearP, false); for (const gx of [96, 464]) { rect(rnc, gx + ox - 1, 94, 3, 8, '#4a3e8a'); rect(rnc, gx + ox - 3, 92, 7, 2, '#6a58a8'); rect(rnc, gx + ox, 91, 1, 1, nearP.lamp); } }
    return [
      { far: lf, mid: lm, near: ln, sp: sp },
      { far: cf, mid: cm, near: cn, sp: sp },
      { far: rf, mid: rm, near: rn[0], sp: sp }
    ];
  }

  // RED MESA (present): red rock mesas, small adobe towns, cacti and a gas stop.
  function vMesaViews() {
    const farP = vPal({ haze: '#f2a86e', hazeAmt: 0.46, cols: ['#c76a4e', '#b65e48', '#d67a54', '#a85442', '#e08a5c'], lit: ['#ffe0a0', '#ffd27a', '#ffe6b0'], dark: ['#7a443e', '#854c42', '#6c3a38'], roof: '#e09a6a', trim: '#f4c08c', metal: '#7a5a52', white: '#f0d4ac', red: '#a8483a', green: ['#5a7a58', '#688a60', '#4c6a4e'], beacon: '#ffd36a', lamp: '#ffe0a0' });
    const midP = vPal({ haze: '#f2a86e', hazeAmt: 0.12, cols: ['#d8b488', '#c89a74', '#e0c298', '#b87a5a', '#cc8a62', '#e8d0a8', '#a86850', '#d4a47c'], lit: ['#ffe0a0', '#ffd27a', '#fff0c8'], dark: ['#5a3a34', '#664440', '#4a302e'], roof: '#c87a54', trim: '#f4d0a0', metal: '#7a5a4a', white: '#f2e2c2', red: '#a8483a', green: ['#4e7a52', '#5c8a5a', '#3f6a48'], beacon: '#ffd36a', lamp: '#ffe0a0' });
    const nearP = vPal({ haze: '#f2a86e', hazeAmt: 0.03, cols: ['#8a5a44', '#9a6a50', '#7a4e3e', '#b0805c', '#a86a4c', '#c89468'], lit: ['#ffe0a0', '#ffd27a', '#fff0c0'], dark: ['#3a2626', '#463030', '#30201f'], roof: '#8a4e3c', trim: '#e8bc8c', metal: '#5a4038', white: '#f0dcb8', red: '#a8483a', green: ['#3f6a48', '#4e7c52', '#325a40'], trunk: '#5a4030', lamp: '#ffe0a0', neon: ['#e8604c', '#f0c04a', '#3f9aa0'] });
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };
    const rockFar = { cols: [farP.H('#b05a48'), farP.H('#9c4e44'), farP.H('#c46a50'), farP.H('#e0a070'), farP.H('#8c4648')] };
    const rockMid = { cols: ['#bc5e48', '#a44e42', '#d07256', '#e8b080', '#8e4640'] };

    // 0 LEFT: canyon mesas, a wooden mine headframe and a few adobe houses.
    const lfRow = vRow(7401, 98, { P: farP, count: 20, minW: 9, maxW: 18, minH: 8, maxH: 20, skip: i => (i % 4 !== 0), winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.15, tierChance: 0.15, spireChance: 0.1, mastChance: 0.1, tankChance: 0.05, depthK: 0.22, maxDepth: 4, band: { style: 'solid', col: '#a85e46', col2: '#b86c50', h: 14 } });
    const lfc = lfRow.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vMesa(lfc, 40 + ox, 98, 160, 54, rockFar, { hi: farP.H('#f2b07c') });
      vMesa(lfc, 260 + ox, 98, 96, 34, rockFar, { hi: farP.H('#f2b07c') });
      vMesa(lfc, 430 + ox, 98, 170, 60, rockFar, { hi: farP.H('#f2b07c') });
    }
    const lmC = mk(640, 180), lmc = lmC[1];
    for (const ox of [-640, 0, 640]) {
      vMesa(lmc, 14 + ox, 100, 132, 42, rockMid, { hi: '#f0a470' });
      vMesa(lmc, 520 + ox, 100, 130, 50, rockMid, { hi: '#f0a470' });
      vMesa(lmc, 466 + ox, 100, 56, 30, rockMid, { hi: '#f0a470', plateau: 0.4 });
    }
    lmc.drawImage(vRow(7402, 100, { P: midP, count: 12, minW: 15, maxW: 26, minH: 8, maxH: 15, heights: [10, 13, 9, 12, 11, 14, 0, 0, 10, 12, 9, 11], skip: i => (i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.28, tierChance: 0.15, spireChance: 0.05, mastChance: 0.15, tankChance: 0.2, depthK: 0.2, maxDepth: 6, jitter: 0.5 }), 0, 0);
    for (const ox of [-640, 0, 640]) {
      // mine headframe over the gap
      const mx = 360 + ox;
      rect(lmc, mx, 78, 3, 22, '#6a4a34'); rect(lmc, mx + 32, 78, 3, 22, '#6a4a34'); rect(lmc, mx - 2, 76, 41, 3, '#8a6440'); rect(lmc, mx - 2, 76, 41, 1, '#d0a064');
      lineRects(lmc, mx + 4, 80, mx + 32, 100, 14, '#8a6440', 1); lineRects(lmc, mx + 32, 80, mx + 4, 100, 14, '#8a6440', 1);
      disc(lmc, mx + 18, 76, 6, '#c89658'); disc(lmc, mx + 18, 76, 3, '#4a3326'); rect(lmc, mx + 17, 58, 2, 13, '#5a4030'); rect(lmc, mx + 17, 58, 11, 3, '#a8483a');
      rect(lmc, mx - 10, 90, 24, 10, '#8a6448'); rect(lmc, mx - 14, 88, 32, 4, '#664a38');
    }
    const ln = mk(640, 180), lnc = ln[1];
    vBand(lnc, 104, { style: 'solid', col: '#b8684a', col2: '#cf8258', h: 14 });
    hills(lnc, 102, 7423, 6, '#a85a42', '#d88e62');
    for (const ox of [-640, 0, 640]) {
      for (const px of [30, 86, 146, 214, 286, 350, 420, 492, 556, 612]) vCactus(lnc, px + ox, 102, 11 + (px % 7), nearP);
      for (let fx = 60 + ox; fx < 620 + ox; fx += 16) { rect(lnc, fx, 94, 2, 8, nearP.trunk); rect(lnc, fx + 2, 96, 14, 1, nearP.trunk); }
      for (const lx of [12, 194, 398, 580]) vLamp(lnc, lx + ox, 102, 14, nearP, false);
      vBuilding(lnc, 250 + ox, 102, 26, 9, nearP, rng(7431), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.3, depthK: 0.2, maxDepth: 5, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
      vBuilding(lnc, 444 + ox, 102, 30, 8, nearP, rng(7432), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.3, depthK: 0.2, maxDepth: 5, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
    }

    // 1 CENTRE: the desert town: adobe rows, a water tower and the motel sign.
    const cfRow = vRow(7501, 96, { P: farP, count: 20, minW: 9, maxW: 18, minH: 8, maxH: 20, skip: i => (i % 5 !== 0 && i % 5 !== 1), winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.15, tierChance: 0.15, spireChance: 0.1, mastChance: 0.1, tankChance: 0.05, depthK: 0.22, maxDepth: 4, band: { style: 'solid', col: '#a85e46', col2: '#b86c50', h: 14 } });
    const cfc = cfRow.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vMesa(cfc, 84 + ox, 96, 150, 46, rockFar, { hi: farP.H('#f2b07c') });
      vMesa(cfc, 420 + ox, 96, 180, 58, rockFar, { hi: farP.H('#f2b07c') });
    }
    const cmC = mk(640, 180), cmc = cmC[1];
    for (const ox of [-640, 0, 640]) { vMesa(cmc, 448 + ox, 100, 180, 44, rockMid, { hi: '#f0a470' }); vMesa(cmc, 0 + ox, 100, 70, 30, rockMid, { hi: '#f0a470', plateau: 0.4 }); }
    cmc.drawImage(vRow(7502, 100, { P: midP, count: 12, minW: 16, maxW: 28, minH: 9, maxH: 16, heights: [11, 14, 10, 13, 15, 11, 0, 0, 12, 14, 10, 12], skip: i => (i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.3, tierChance: 0.15, spireChance: 0.05, mastChance: 0.15, tankChance: 0.2, depthK: 0.2, maxDepth: 6, jitter: 0.5 }), 0, 0);
    for (const ox of [-640, 0, 640]) {
      // stepped adobe false fronts on the main street
      rect(cmc, 30 + ox, 86, 22, 3, '#e0c298'); rect(cmc, 38 + ox, 83, 8, 4, '#e0c298'); rect(cmc, 38 + ox, 83, 8, 1, '#f6e0b8');
      rect(cmc, 182 + ox, 84, 26, 3, '#e8d0a8'); rect(cmc, 190 + ox, 81, 10, 4, '#e8d0a8'); rect(cmc, 190 + ox, 81, 10, 1, '#fff0c8');
      // water tower
      vWaterTower(cmc, 142 + ox, 100, 27, midP);
      // motel sign
      rect(cmc, 330 + ox, 72, 3, 28, midP.metal); rect(cmc, 318 + ox, 62, 28, 12, '#1b2630'); rect(cmc, 320 + ox, 64, 24, 8, '#f2a63c'); microText(cmc, 'MOTEL', 332 + ox, 66, 1, '#3a2018', 'center'); rect(cmc, 332 + ox, 60, 1, 3, midP.lit[0]);
      // garage canopy
      rect(cmc, 404 + ox, 86, 46, 3, midP.trim); rect(cmc, 404 + ox, 86, 46, 1, midP.litHi); rect(cmc, 404 + ox, 89, 46, 1, midP.red);
      rect(cmc, 409 + ox, 89, 2, 11, midP.metal); rect(cmc, 443 + ox, 89, 2, 11, midP.metal);
      rect(cmc, 420 + ox, 94, 6, 6, '#b0503e'); rect(cmc, 434 + ox, 94, 6, 6, '#3f7f96');
    }
    const cn = mk(640, 180), cnc = cn[1];
    vBand(cnc, 104, { style: 'solid', col: '#b8684a', col2: '#cf8258', h: 14 });
    hills(cnc, 102, 7523, 5, '#a85a42', '#d88e62');
    for (const ox of [-640, 0, 640]) {
      for (const px of [26, 92, 158, 228, 300, 366, 436, 500, 566, 624]) vCactus(cnc, px + ox, 102, 10 + (px % 8), nearP);
      for (let fx = 44 + ox; fx < 620 + ox; fx += 18) { rect(cnc, fx, 95, 2, 7, nearP.trunk); rect(cnc, fx + 2, 97, 16, 1, nearP.trunk); }
      vBuilding(cnc, 250 + ox, 102, 30, 9, nearP, rng(7531), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.35, depthK: 0.2, maxDepth: 5, tankChance: 0.1, mastChance: 0.1, spireChance: 0, tierChance: 0 });
      for (const lx of [116, 330, 476, 596]) vLamp(cnc, lx + ox, 102, 14, nearP, false);
    }

    // 2 RIGHT: the great rock arch, a gas stop and open desert.
    const rfRow = vRow(7601, 96, { P: farP, count: 20, minW: 9, maxW: 18, minH: 8, maxH: 18, skip: i => (i % 5 !== 0), winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.15, tierChance: 0.15, spireChance: 0.1, mastChance: 0.1, tankChance: 0.05, depthK: 0.22, maxDepth: 4, band: { style: 'solid', col: '#a85e46', col2: '#b86c50', h: 14 } });
    const rfc = rfRow.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vMesa(rfc, 20 + ox, 96, 130, 38, rockFar, { hi: farP.H('#f2b07c') });
      vMesa(rfc, 240 + ox, 96, 80, 28, rockFar, { hi: farP.H('#f2b07c') });
      vMesa(rfc, 470 + ox, 96, 150, 48, rockFar, { hi: farP.H('#f2b07c') });
    }
    const rmC = mk(640, 180), rmc = rmC[1];
    for (const ox of [-640, 0, 640]) {
      vMesa(rmc, 12 + ox, 100, 100, 36, rockMid, { hi: '#f0a470' });
      vMesa(rmc, 530 + ox, 100, 100, 42, rockMid, { hi: '#f0a470' });
      vRockArch(rmc, 214 + ox, 100, 188, 54, { cols: ['#be6049', '#a64e42', '#d27658', '#e8b080', '#8e4640'] });
    }
    rmc.drawImage(vRow(7602, 100, { P: midP, count: 12, minW: 15, maxW: 26, minH: 8, maxH: 14, heights: [10, 12, 0, 0, 9, 11, 0, 0, 10, 12, 9, 11], skip: i => (i === 2 || i === 3 || i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.28, tierChance: 0.15, spireChance: 0.05, mastChance: 0.15, tankChance: 0.2, depthK: 0.2, maxDepth: 6, jitter: 0.5 }), 0, 0);
    for (const ox of [-640, 0, 640]) {
      // gas stop: canopy, pumps and tall sign
      const gx = 84 + ox;
      rect(rmc, gx, 86, 56, 3, midP.trim); rect(rmc, gx, 86, 56, 1, midP.litHi); rect(rmc, gx, 89, 56, 1, midP.red);
      rect(rmc, gx + 5, 89, 2, 11, midP.metal); rect(rmc, gx + 49, 89, 2, 11, midP.metal);
      rect(rmc, gx + 12, 94, 6, 6, '#c8a070'); rect(rmc, gx + 36, 94, 6, 6, '#c8a070');
      rect(rmc, gx + 64, 62, 4, 38, midP.metal); rect(rmc, gx + 56, 50, 20, 14, '#1b2630'); rect(rmc, gx + 58, 52, 16, 10, '#ffb44e'); rect(rmc, gx + 61, 55, 10, 4, '#7a2e18');
      rect(rmc, gx + 66, 48, 1, 3, midP.lit[0]);
    }
    const rn = mk(640, 180), rnc = rn[1];
    vBand(rnc, 104, { style: 'solid', col: '#b8684a', col2: '#cf8258', h: 14 });
    hills(rnc, 102, 7623, 6, '#a85a42', '#d88e62');
    for (const ox of [-640, 0, 640]) {
      for (const px of [22, 84, 150, 222, 296, 358, 428, 494, 560, 620]) vCactus(rnc, px + ox, 102, 11 + (px % 8), nearP);
      for (let fx = 60 + ox; fx < 620 + ox; fx += 16) { rect(rnc, fx, 94, 2, 8, nearP.trunk); rect(rnc, fx + 2, 96, 14, 1, nearP.trunk); }
      for (const lx of [14, 190, 384, 566]) vLamp(rnc, lx + ox, 102, 14, nearP, false);
    }
    return [
      { far: lfRow, mid: lmC[0], near: ln[0], sp: sp },
      { far: cfRow, mid: cmC[0], near: cn[0], sp: sp },
      { far: rfRow, mid: rmC[0], near: rn[0], sp: sp }
    ];
  }

  // DUSK HARBOR (present): suspension bridge, pyramid tower, hillside houses and wharves.
  function vHarborViews() {
    const farP = vPal({ haze: '#d07a70', hazeAmt: 0.44, cols: ['#4a3e6c', '#564678', '#3e3660', '#625084', '#4c4472'], lit: ['#ffd088', '#ffe2a8', '#ffb66a', '#8fd8f0'], dark: ['#2a2248', '#322a52'], roof: '#7a5a8c', trim: '#a8708a', metal: '#6a5a88', white: '#f0d0c0', red: '#c85a4a', beacon: '#ffd36a', lamp: '#ffd088', green: ['#3a4464', '#465074'] });
    const midP = vPal({ haze: '#d07a70', hazeAmt: 0.1, cols: ['#5a4e7e', '#665a8a', '#4e4674', '#72628e', '#584e80', '#6c5a84', '#7c6c96'], lit: ['#ffd088', '#ffe2a8', '#ffb66a', '#ff9a5c', '#8fd8f0'], dark: ['#2c264e', '#342e56', '#241e44'], roof: '#a07a98', trim: '#e0a880', metal: '#7a6a98', white: '#f4e0cc', red: '#cf5a48', beacon: '#ffd36a', lamp: '#ffd088', green: ['#3a4e5e', '#445a66'] });
    const nearP = vPal({ haze: '#d07a70', hazeAmt: 0.02, cols: ['#2e2c52', '#38345e', '#423c6a', '#282448', '#4a4070', '#524676'], lit: ['#ffd088', '#ffe2a8', '#ffb66a', '#8fe0e8'], dark: ['#161432', '#1c1a3a', '#222044'], roof: '#5a4c80', trim: '#e0a880', metal: '#5c5484', white: '#f0d8c8', red: '#c85a48', beacon: '#ffd36a', lamp: '#ffd088', green: ['#1e3e4a', '#2a4e58', '#16323e'], neon: ['#ff9a5c', '#8fe0e8', '#ffd36a', '#ff6a8a'] });
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };
    const ferryP = { lit: midP.lit, metal: '#5a5a90', white: '#f0dccc', red: '#cf5a48', dark: midP.dark, H: midP.H, amt: 0.1 };

    // 0 LEFT: the bay, the great suspension bridge and the pyramid tower beyond it.
    const lf = vRow(8101, 92, { P: farP, count: 24, minW: 9, maxW: 18, minH: 12, maxH: 46, hPow: 1.4, band: { style: 'hills', col: '#6a5a84', hi: '#a07a98', amp: 14, seed: 8101 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.4, tierChance: 0.4, spireChance: 0.3, mastChance: 0.25, tankChance: 0, depthK: 0.22, maxDepth: 4, roofLights: true });
    const lm = vRow(8102, 96, { P: midP, count: 12, minW: 14, maxW: 24, minH: 8, maxH: 22, heights: [12, 16, 0, 0, 0, 14, 12, 0, 0, 0, 14, 16], skip: i => (i >= 2 && i <= 4) || (i >= 7 && i <= 9), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.45, tierChance: 0.2, spireChance: 0.15, mastChance: 0.2, tankChance: 0.15, depthK: 0.2, maxDepth: 5, band: { style: 'water', col: '#24406a', col2: '#3a5a84', h: 16 } });
    const lmc = lm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vPyramidTower(lmc, 318 + ox, 96, 22, 46, { cols: ['#c88a78'], dark: ['#5a3a52', '#66445a', '#4c3048'], metal: '#7a6a98', beacon: '#ffd36a' });
      vSuspBridge(lmc, 110 + ox, 100, { span: 300, clear: 8, towerH: 32, col: '#cf6248', hi: '#ff9a6c', cable: '#e8a888', light: '#ffe2a0', beacon: '#ffd36a' });
      // hill houses stacked on the far shore
      for (let q = 0; q < 9; q++) { const hx = 430 + (q % 5) * 30 + (q > 4 ? 14 : 0) + ox, hy = 92 - (q > 4 ? 8 : 0) - (q % 3) * 2; vBuilding(lmc, hx, hy, 16, 8 + (q % 2) * 2, midP, rng(8120 + q), { winW: 1, winH: 1, gapX: 2, gapY: 2, winChance: 0.5, depthK: 0.2, maxDepth: 4, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 }); }
      vShip(lmc, 172 + ox, 100, 0.9, ferryP, { len: 62, h: 8, decks: 2, band: '#cf5a48', funCol: '#f0dccc', deck: '#f0dccc' });
    }
    const ln = vRow(8103, 100, { P: nearP, count: 12, minW: 14, maxW: 26, minH: 7, maxH: 15, heights: [10, 9, 0, 0, 12, 8, 0, 0, 11, 9, 13, 8], skip: i => (i === 2 || i === 3 || i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, shop: true, tierChance: 0.1, spireChance: 0.05, mastChance: 0.25, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#22264a', col2: '#2e3058', h: 16 } });
    const lnc = ln.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const lx of [30, 88, 144, 200, 256, 318, 374, 434, 492, 552, 612]) vLamp(lnc, lx + ox, 100, 15, nearP, false);
      for (const px of [112, 236, 402, 522]) { rect(lnc, px + ox, 95, 3, 5, nearP.metal); rect(lnc, px + ox, 95, 3, 1, vShade(nearP.metal, 1.5)); }
    }

    // 1 CENTRE: dusk downtown with the pyramid tower and a domed hall.
    const cf = vRow(8201, 92, { P: farP, count: 26, minW: 8, maxW: 18, minH: 20, maxH: 66, hPow: 1.25, band: { style: 'hills', col: '#6a5a84', hi: '#a07a98', amp: 10, seed: 8201 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.42, tierChance: 0.5, spireChance: 0.4, mastChance: 0.3, tankChance: 0, depthK: 0.22, maxDepth: 4, roofLights: true });
    const cm = vRow(8202, 96, { P: midP, count: 13, minW: 15, maxW: 24, minH: 22, maxH: 58, hPow: 1.1, heights: [38, 30, 50, 34, 0, 42, 48, 32, 54, 38, 46, 28, 42], skip: i => i === 4, winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.45, tierChance: 0.55, spireChance: 0.4, spireH: 14, trim: true, mastChance: 0.4, tankChance: 0.2, depthK: 0.24, maxDepth: 7, band: { style: 'solid', col: '#3a345e', col2: '#484070', h: 14 }, roofLights: true });
    const cmc = cm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vPyramidTower(cmc, 222 + ox, 96, 32, 66, { cols: ['#c07a68'], dark: ['#4e344e', '#5a3e58', '#422a44'], metal: '#8a7a9c', beacon: '#ffd36a' });
      vDomeBldg(cmc, 468 + ox, 96, 34, 16, 12, midP, { col: '#584a7a', dome: '#8a7a9c' });
    }
    const cn = vRow(8203, 100, { P: nearP, count: 12, minW: 15, maxW: 28, minH: 8, maxH: 17, heights: [12, 15, 10, 16, 13, 9, 16, 11, 17, 10, 14, 12], winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, shop: true, tierChance: 0.25, spireChance: 0.1, mastChance: 0.25, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#22264a', col2: '#2e3058', h: 14 }, roofLights: true });
    const cnc = cn.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const lx of [28, 88, 150, 214, 278, 342, 404, 468, 532, 596, 630]) vLamp(cnc, lx + ox, 100, 15, nearP, false);
      for (const px of [60, 184, 310, 438, 562]) vRoundTree(cnc, px + ox, 100, 5 + (px % 3), nearP);
    }

    // 2 RIGHT: the wharf: hill houses, sheds, cranes, piers and boats.
    const rf = vRow(8301, 93, { P: farP, count: 22, minW: 9, maxW: 20, minH: 12, maxH: 34, hPow: 1.4, band: { style: 'hills', col: '#6a5a84', hi: '#a07a98', amp: 16, seed: 8301 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.38, tierChance: 0.3, spireChance: 0.25, mastChance: 0.25, tankChance: 0, depthK: 0.24, maxDepth: 4 });
    const rm = mk(640, 180), rmc = rm[1];
    hills(rmc, 96, 8321, 16, '#4e4674', '#7a6a98');
    for (let q = 0; q < 16; q++) { const hx = 12 + (q % 8) * 76 + (q > 7 ? 30 : 0), hy = 92 - (q > 7 ? 9 : 0) - ((q * 7) % 5); vBuilding(rmc, hx, hy, 18, 9 + (q % 3) * 2, midP, rng(8320 + q), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.5, depthK: 0.2, maxDepth: 5, tankChance: 0.1, mastChance: 0.1, spireChance: 0, tierChance: 0 }); }
    vBand(rmc, 98, { style: 'water', col: '#24406a', col2: '#3a5a84', h: 16 });
    for (const ox of [-640, 0, 640]) {
      for (const [bx, bw, bh] of [[20, 54, 12], [86, 40, 10], [140, 60, 14], [214, 44, 11]]) vBuilding(rmc, bx + ox, 99, bw, bh, midP, rng(8340 + bx), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.5, depthK: 0.18, maxDepth: 6, tankChance: 0.2, mastChance: 0.25, spireChance: 0, tierChance: 0.15, trim: true });
      vCrane(rmc, 292 + ox, 100, 44, { metal: '#6a6a98', beacon: '#ffd36a', lit: midP.lit }, { boom: 32, box: '#cf5a48', box2: '#e8b060' });
      vCrane(rmc, 364 + ox, 100, 38, { metal: '#6a6a98', beacon: '#ffd36a', lit: midP.lit }, { boom: 28, box: '#3a8a94', box2: '#c87a58' });
      vShip(rmc, 430 + ox, 102, 0.85, ferryP, { len: 64, h: 8, decks: 2, band: '#cf5a48', funCol: '#f0dccc', deck: '#f0dccc' });
      for (let px = 520 + ox; px < 630 + ox; px += 26) { rect(rmc, px, 96, 3, 8, '#4e4674'); rect(rmc, px, 96, 3, 1, '#8a7a9c'); }
    }
    const rn = mk(640, 180), rnc = rn[1];
    vBand(rnc, 100, { style: 'water', col: '#1e3a62', col2: '#3a5a84', h: 18 });
    for (const ox of [-640, 0, 640]) {
      // timber pier with lamps and crates
      rect(rnc, 16 + ox, 97, 250, 3, '#7a6248'); rect(rnc, 16 + ox, 97, 250, 1, '#c8a070');
      for (let px = 22 + ox; px < 266 + ox; px += 26) { rect(rnc, px, 100, 3, 8, '#4a3a2c'); rect(rnc, px, 100, 1, 8, '#7a6248'); }
      for (const lx of [40, 96, 152, 208, 256]) vLamp(rnc, lx + ox, 97, 13, nearP, false);
      for (const [cx, cw, cc] of [[64, 10, '#cf5a48'], [118, 8, '#3a8a94'], [176, 12, '#e8b060']]) { rect(rnc, cx + ox, 91, cw, 6, cc); rect(rnc, cx + ox, 91, cw, 1, vShade(cc, 1.35)); }
      rect(rnc, 300 + ox, 97, 330, 3, '#7a6248'); rect(rnc, 300 + ox, 97, 330, 1, '#c8a070');
      for (let px = 306 + ox; px < 630 + ox; px += 28) { rect(rnc, px, 100, 3, 8, '#4a3a2c'); rect(rnc, px, 100, 1, 8, '#7a6248'); }
      for (const lx of [322, 380, 438, 496, 554, 612]) vLamp(rnc, lx + ox, 97, 13, nearP, false);
      vShip(rnc, 330 + ox, 104, 0.8, { lit: nearP.lit, metal: nearP.metal, white: '#d8c8c0', red: '#c85a48', dark: nearP.dark, H: nearP.H, amt: 0 }, { len: 58, h: 8, decks: 2, band: '#c85a48', funCol: '#f0dccc', deck: '#d8c8c0' });
    }
    return [
      { far: lf, mid: lm, near: ln, sp: sp },
      { far: cf, mid: cm, near: cn, sp: sp },
      { far: rf, mid: rm[0], near: rn[0], sp: sp }
    ];
  }

  // GOLD RIDGE (present): golden hills, pine forest, a historic gold town and a mine.
  function vRidgeViews() {
    const farP = vPal({ haze: '#f2cc80', hazeAmt: 0.46, cols: ['#b8966a', '#c8a478', '#a88662', '#d0ac7c', '#9a7c5e'], lit: ['#ffe8b0', '#ffd88a', '#fff2c8'], dark: ['#6a5648', '#74604e', '#5e4c42'], roof: '#d8b078', trim: '#f4d8a0', metal: '#6e5e56', white: '#f6e8c8', red: '#b8503a', green: ['#5a6a50', '#687a58', '#4e5e4a'], beacon: '#ffe08a', lamp: '#ffe4a0' });
    const midP = vPal({ haze: '#f2cc80', hazeAmt: 0.1, cols: ['#d8b888', '#c8a878', '#e0c498', '#b88a68', '#c89a6a', '#ecd4a8', '#a87a5a', '#d0a878'], lit: ['#ffe8b0', '#ffd88a', '#fff2c8'], dark: ['#5a4638', '#66503e', '#4c3c32'], roof: '#a85a40', trim: '#f4dca8', metal: '#6e5a48', white: '#f6e8cc', red: '#b8503a', green: ['#3f5e3e', '#4c6e48', '#345236'], beacon: '#ffe08a', lamp: '#ffe4a0' });
    const nearP = vPal({ haze: '#f2cc80', hazeAmt: 0.02, cols: ['#6a5a44', '#7a684c', '#5c4c3c', '#b8905c', '#a88054', '#4e6244'], lit: ['#ffe8b0', '#ffd88a', '#fff2c8'], dark: ['#33291f', '#3e3226', '#2a221b'], roof: '#8a4a36', trim: '#f0d098', metal: '#5a4a38', white: '#f4e6c8', red: '#b8503a', green: ['#244a36', '#2f5c40', '#3c7048', '#1c3c2c'], trunk: '#4a3626', lamp: '#ffe4a0', neon: ['#e8a03c', '#3f8f8a', '#c8503a'] });
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };
    const balloon = (c, bx, by, r, cols) => {
      for (let dy = -r; dy <= r; dy++) { const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy * dy) / (r * r)))); for (let k = 0; k < 3; k++) { const x0 = -hw + Math.round(2 * hw * k / 3), x1 = -hw + Math.round(2 * hw * (k + 1) / 3); rect(c, bx + x0, by + dy, x1 - x0, 1, cols[(k + (dy < -r * 0.25 ? 1 : 0)) % cols.length]); } }
      rect(c, bx - 2, by + r + 3, 5, 3, '#6a4a30'); rect(c, bx - 2, by + r + 3, 5, 1, '#a87a4a'); rect(c, bx - 1, by + r, 1, 3, '#3a2c22'); rect(c, bx + 1, by + r, 1, 3, '#3a2c22');
    };
    const headframe = (c, mx, base, col, hi) => {
      rect(c, mx, base - 22, 3, 22, col); rect(c, mx + 30, base - 22, 3, 22, col); rect(c, mx - 2, base - 24, 38, 3, col); rect(c, mx - 2, base - 24, 38, 1, hi);
      lineRects(c, mx + 4, base - 20, mx + 30, base, 14, col, 1); lineRects(c, mx + 30, base - 20, mx + 4, base, 14, col, 1);
      disc(c, mx + 17, base - 24, 6, hi); disc(c, mx + 17, base - 24, 3, '#4a3326'); rect(c, mx + 16, base - 42, 2, 13, col); rect(c, mx + 16, base - 42, 11, 3, '#a8483a');
    };

    // 0 LEFT: a mirror lake in a pine valley, a hot-air balloon and a timber lodge.
    const lf = mk(640, 180), lfc = lf[1];
    hills(lfc, 94, 9101, 26, farP.H('#8a94a0'), farP.H('#c0c0b4'));
    hills(lfc, 96, 9111, 18, farP.H('#a89a78'), farP.H('#dcc48c'));
    for (const ox of [-640, 0, 640]) for (const px of [30, 64, 110, 156, 260, 300, 350, 420, 470, 520, 580, 616]) vPine(lfc, px + ox, 95 + (px % 4), 16 + (px % 9), farP);
    const lm = mk(640, 180), lmc = lm[1];
    hills(lmc, 98, 9122, 22, '#7a8a6a', '#c8c08a');
    vBand(lmc, 98, { style: 'water', col: '#4a86a2', col2: '#7ab0c0', h: 16 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [12, 36, 72, 404, 438, 474, 512, 556, 606]) vPine(lmc, px + ox, 98 + (px % 3), 18 + (px % 11), midP);
      balloon(lmc, 286 + ox, 34, 11, ['#f2e2b0', '#d85a44', '#f2c050']);
      // timber lodge on the shore
      vBuilding(lmc, 200 + ox, 98, 64, 14, midP, rng(9130), { winW: 2, winH: 3, gapX: 2, gapY: 2, winChance: 0.45, depthK: 0.2, maxDepth: 6, tankChance: 0, mastChance: 0, spireChance: 0, tierChance: 0, trim: true });
      vGable(lmc, 200 + ox, 84, 64, 5, 3, midP.H('#8a4a34'), midP.H('#c07a52'), midP.H('#5e3026'));
      vBuilding(lmc, 206 + ox, 98, 18, 24, midP, rng(9131), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.4, depthK: 0.2, maxDepth: 4, tankChance: 0, mastChance: 0, spireChance: 0, tierChance: 0 });
      vGable(lmc, 206 + ox, 74, 18, 4, 2, midP.H('#8a4a34'), midP.H('#c07a52'), midP.H('#5e3026'));
    }
    const ln = mk(640, 180), lnc = ln[1];
    hills(lnc, 104, 9140, 12, '#6f703a', '#c8ab5e');
    vBand(lnc, 102, { style: 'solid', col: '#8a7a44', col2: '#a89454', h: 14 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [20, 42, 96, 136, 176, 300, 336, 426, 470, 512, 590, 616]) vPine(lnc, px + ox, 102, 18 + (px % 11), nearP);
      for (const px of [64, 152, 268, 396, 548]) vRoundTree(lnc, px + ox, 102, 5 + (px % 3), nearP);
      vBuilding(lnc, 206 + ox, 102, 30, 12, nearP, rng(9150), { winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, depthK: 0.2, maxDepth: 5, tankChance: 0, mastChance: 0.1, spireChance: 0, tierChance: 0 });
      for (const lx of [116, 360, 500, 604]) vLamp(lnc, lx + ox, 102, 14, nearP, false);
    }

    // 1 CENTRE: the gold town: storefronts, a church steeple and a water tower.
    const cf = mk(640, 180), cfc = cf[1];
    hills(cfc, 94, 9201, 30, farP.H('#8a94a0'), farP.H('#c0c0b4'));
    hills(cfc, 96, 9211, 20, farP.H('#a89a78'), farP.H('#dcc48c'));
    for (const ox of [-640, 0, 640]) for (const px of [40, 74, 122, 300, 340, 392, 450, 500, 548, 600]) vPine(cfc, px + ox, 96 + (px % 4), 16 + (px % 9), farP);
    const cm = mk(640, 180), cmc = cm[1];
    hills(cmc, 100, 9222, 12, '#8a8450', '#d4bc74');
    for (const ox of [-640, 0, 640]) {
      for (const px of [16, 70, 128, 190, 420, 500, 560, 620]) vPine(cmc, px + ox, 100, 20 + (px % 11), midP);
    }
    cmc.drawImage(vRow(9202, 100, { P: midP, count: 13, minW: 15, maxW: 28, minH: 9, maxH: 22, hPow: 1.2, heights: [12, 16, 11, 18, 13, 0, 0, 0, 15, 12, 17, 11, 14], skip: i => (i === 5 || i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.34, tierChance: 0.3, spireChance: 0.15, mastChance: 0.2, tankChance: 0.15, depthK: 0.22, maxDepth: 6, jitter: 0.5 }), 0, 0);
    for (const ox of [-640, 0, 640]) {
      vSteeple(cmc, 350 + ox, 100, 58, midP);
      vWaterTower(cmc, 458 + ox, 100, 28, midP);
      // saloon-style storefront board on the main street
      rect(cmc, 96 + ox, 83, 30, 4, '#5a3e2c'); rect(cmc, 96 + ox, 83, 30, 1, '#e0b878'); microText(cmc, 'GOLD', 111 + ox, 62, 1, '#3a2018', 'center');
    }
    const cn = mk(640, 180), cnc = cn[1];
    hills(cnc, 104, 9240, 10, '#6f703a', '#c8ab5e');
    vBand(cnc, 102, { style: 'solid', col: '#8a7a44', col2: '#a89454', h: 14 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [22, 56, 118, 170, 232, 288, 420, 476, 530, 590, 616]) vPine(cnc, px + ox, 102, 17 + (px % 12), nearP);
      for (let fx = 60 + ox; fx < 620 + ox; fx += 18) { rect(cnc, fx, 95, 2, 7, nearP.trunk); rect(cnc, fx + 2, 97, 16, 1, nearP.trunk); }
      for (const lx of [40, 196, 368, 504, 600]) vLamp(cnc, lx + ox, 102, 14, nearP, false);
    }

    // 2 RIGHT: the high ridge with a gold mine, a radio mast and pines.
    const rf = mk(640, 180), rfc = rf[1];
    hills(rfc, 94, 9301, 28, farP.H('#8a94a0'), farP.H('#c0c0b4'));
    hills(rfc, 96, 9311, 18, farP.H('#a89a78'), farP.H('#dcc48c'));
    for (const ox of [-640, 0, 640]) headframe(rfc, 118 + ox, 96, farP.H('#7a6048'), farP.H('#c89a64'));
    const rm = mk(640, 180), rmc = rm[1];
    hills(rmc, 100, 9322, 18, '#8a8450', '#d4bc74');
    for (const ox of [-640, 0, 640]) {
      for (const px of [24, 60, 250, 296, 340, 386, 580, 616]) vPine(rmc, px + ox, 100, 18 + (px % 11), midP);
      headframe(rmc, 118 + ox, 98, '#6a4a34', '#c89658');
      rect(rmc, 156 + ox, 88, 42, 12, '#8a6448'); rect(rmc, 156 + ox, 84, 46, 4, '#6a4a34'); rect(rmc, 156 + ox, 84, 46, 1, '#c89a64'); rect(rmc, 162 + ox, 92, 10, 8, '#4a3326'); rect(rmc, 180 + ox, 92, 10, 8, '#4a3326');
      // radio mast
      const tx = 478 + ox;
      rect(rmc, tx, 56, 2, 44, '#a8483a'); for (let k = 0; k < 4; k++) rect(rmc, tx - 4 - k, 62 + k * 9, 10 + k * 2, 1, '#c8584a'); rect(rmc, tx, 53, 2, 3, '#ffe08a');
      vBuilding(rmc, 530 + ox, 100, 36, 11, midP, rng(9330), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.36, depthK: 0.2, maxDepth: 5, tankChance: 0.1, mastChance: 0.1, spireChance: 0, tierChance: 0.1 });
    }
    const rn = mk(640, 180), rnc = rn[1];
    hills(rnc, 104, 9340, 15, '#6f6a38', '#d8b464');
    vBand(rnc, 102, { style: 'solid', col: '#837442', col2: '#a08c50', h: 14 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [18, 52, 102, 148, 204, 256, 310, 364, 432, 486, 540, 596, 622]) vPine(rnc, px + ox, 102, 17 + (px % 13), nearP);
      for (const lx of [78, 284, 408, 566]) vLamp(rnc, lx + ox, 102, 14, nearP, false);
    }
    return [
      { far: lf[0], mid: lm[0], near: ln[0], sp: sp },
      { far: cf[0], mid: cm[0], near: cn[0], sp: sp },
      { far: rf[0], mid: rm[0], near: rn[0], sp: sp }
    ];
  }

  // STORM COAST (present): storm-dark bay, causeway, distant skyline, cranes and cliffs.
  function vStormCoastViews() {
    const farP = vPal({ haze: '#3a5e78', hazeAmt: 0.42, cols: ['#24445c', '#2c4e66', '#1e3c54', '#345872', '#284a62'], lit: ['#ffe0a0', '#ffd27a', '#9fe0e0', '#ffb66a'], dark: ['#122a40', '#18324a'], roof: '#446a80', trim: '#5a8096', metal: '#3e6278', white: '#b8d0dc', red: '#c05a48', beacon: '#ff6a4a', lamp: '#ffe0a0', green: ['#1e4244', '#28504e', '#16383a'] });
    const midP = vPal({ haze: '#2e5068', hazeAmt: 0.1, cols: ['#2e5268', '#365c72', '#26485e', '#3e667a', '#2a4c62', '#446e80', '#224258'], lit: ['#ffe0a0', '#ffd27a', '#9fe8e8', '#ffb66a', '#d8f0e8'], dark: ['#142c40', '#1a3448', '#102638'], roof: '#5a8498', trim: '#7aa0b0', metal: '#4a7288', white: '#cfe0e6', red: '#c8604c', beacon: '#ff6a4a', lamp: '#ffe0a0', green: ['#22504e', '#2e5e58', '#1a4444'] });
    const nearP = vPal({ haze: '#2e5068', hazeAmt: 0.02, cols: ['#163448', '#1c3e52', '#122e42', '#22485a', '#1a3a4c', '#28505e'], lit: ['#ffe0a0', '#ffd27a', '#9fe8e8', '#ffb66a'], dark: ['#081a28', '#0c2232', '#0a1e2c'], roof: '#36607a', trim: '#5a8698', metal: '#3a6076', white: '#cfe0e6', red: '#c8604c', beacon: '#ff6a4a', lamp: '#ffe0a0', green: ['#12383a', '#1c4846', '#0e2c32'], trunk: '#3a3a34', neon: ['#ff8a5a', '#8fe8e8', '#ffd27a'] });
    const sp = { far: 0.2, mid: 0.42, near: 0.72 };
    const rockFar = { cols: [farP.H('#3a5a72'), farP.H('#32506a'), farP.H('#446880'), farP.H('#6e98ae'), farP.H('#2c4860')] };
    const rockMid = { cols: ['#3a5e74', '#32526a', '#446e84', '#6e98ae', '#2c4a60'] };
    const shipP = { lit: midP.lit, metal: '#4a6a80', white: '#c8d8dc', red: '#c8604c', dark: midP.dark, H: midP.H, amt: 0.1 };

    // 0 LEFT: the rough bay, a long causeway, a freighter and the far skyline.
    const lf = vRow(9401, 95, { P: farP, count: 24, minW: 9, maxW: 18, minH: 12, maxH: 44, hPow: 1.5, band: { style: 'range', col: '#2c4e66', col2: '#3a6078', hi: '#5a8298', amp: 13, seed: 9401, h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.4, tierChance: 0.35, spireChance: 0.3, mastChance: 0.25, tankChance: 0, depthK: 0.22, maxDepth: 4, roofLights: true });
    const lm = vRow(9402, 98, { P: midP, count: 12, minW: 14, maxW: 22, minH: 8, maxH: 22, heights: [14, 18, 12, 16, 0, 0, 0, 0, 14, 18, 12, 16], skip: i => (i >= 4 && i <= 7), winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.42, tierChance: 0.2, spireChance: 0.15, mastChance: 0.2, tankChance: 0.15, depthK: 0.2, maxDepth: 5, band: { style: 'water', col: '#203c5a', col2: '#3a607c', h: 16 }, jy: 1 });
    const lmc = lm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vSuspBridge(lmc, 210 + ox, 103, { span: 220, clear: 7, towerH: 12, col: '#4a7088', hi: '#86aabc', cable: '#6e94a8', light: '#ffe0a0', beacon: '#ff6a4a' });
      vShip(lmc, 452 + ox, 102, 1.0, shipP, { len: 88, h: 10, decks: 2, band: '#c8604c', funCol: '#ffd27a', deck: '#c8d8dc' });
      for (let q = 0; q < 4; q++) { const bx = 560 + q * 19 + ox; rect(lmc, bx, 94, 15, 5, ['#c8604c', '#4a86a0', '#e8c03a', '#3aa870'][q]); rect(lmc, bx, 94, 15, 1, '#9fc4d0'); }
    }
    const ln = vRow(9403, 102, { P: nearP, count: 12, minW: 14, maxW: 26, minH: 7, maxH: 15, heights: [10, 9, 0, 0, 12, 8, 0, 0, 11, 9, 13, 8], skip: i => (i === 2 || i === 3 || i === 6 || i === 7), winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.42, shop: true, tierChance: 0.1, spireChance: 0.05, mastChance: 0.25, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#143048', col2: '#1e4058', h: 16 } });
    const lnc = ln.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const px of [92, 150, 212, 268, 330, 392, 458, 520, 584]) vPalm(lnc, px + ox, 102, 21 + (px % 8), nearP);
      for (const lx of [30, 118, 186, 246, 300, 362, 424, 490, 552, 614]) vLamp(lnc, lx + ox, 102, 15, nearP, false);
      // whitecaps on the bay edge
      for (let wx = 8 + ox; wx < 640 + ox; wx += 37) rect(lnc, wx, 99, 9 + (wx % 7), 1, '#5a86a0');
    }

    // 1 CENTRE: the storm city: cool dark towers with warm windows and neon fronts.
    const cf = vRow(9501, 95, { P: farP, count: 26, minW: 8, maxW: 18, minH: 22, maxH: 72, hPow: 1.25, band: { style: 'solid', col: '#24445c', col2: '#2e5068', h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.45, tierChance: 0.5, spireChance: 0.4, mastChance: 0.3, tankChance: 0, depthK: 0.22, maxDepth: 4, roofLights: true });
    const cm = vRow(9502, 98, { P: midP, count: 13, minW: 15, maxW: 25, minH: 22, maxH: 58, hPow: 1.1, heights: [36, 28, 50, 32, 0, 40, 46, 30, 54, 36, 44, 28, 40], skip: i => i === 4, winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.47, tierChance: 0.55, spireChance: 0.4, spireH: 14, trim: true, mastChance: 0.4, tankChance: 0.2, depthK: 0.24, maxDepth: 7, band: { style: 'solid', col: '#1c3a52', col2: '#264660', h: 14 }, roofLights: true });
    const cmc = cm.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vPyramidTower(cmc, 222 + ox, 98, 28, 60, { cols: ['#2f6c84'], dark: ['#102a3e', '#16344a', '#0c2234'], metal: '#7aa0b0', beacon: '#ff6a4a' });
      vDecoTower(cmc, 470 + ox, 98, midP, { col: '#3a647a', acc: '#9fe8e8', seed: 31, tiers: [[22, 34], [15, 14], [8, 12]], winChance: 0.45 });
    }
    const cn = vRow(9503, 102, { P: nearP, count: 12, minW: 15, maxW: 28, minH: 8, maxH: 17, heights: [12, 15, 10, 16, 13, 9, 16, 11, 17, 10, 14, 12], winW: 2, winH: 2, gapX: 2, gapY: 3, winChance: 0.45, shop: true, tierChance: 0.25, spireChance: 0.1, mastChance: 0.25, tankChance: 0.15, depthK: 0.2, maxDepth: 6, band: { style: 'solid', col: '#143048', col2: '#1e4058', h: 14 }, roofLights: true });
    const cnc = cn.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      for (const lx of [28, 88, 150, 214, 278, 342, 404, 468, 532, 596, 630]) vLamp(cnc, lx + ox, 102, 15, nearP, false);
      for (const px of [58, 120, 186, 250, 316, 380, 444, 508, 572, 618]) vPalm(cnc, px + ox, 102, 19 + (px % 9), nearP);
    }

    // 2 RIGHT: storm cliffs, a lighthouse, cranes and stacks.
    const rfRow = vRow(9601, 95, { P: farP, count: 22, minW: 9, maxW: 18, minH: 10, maxH: 32, hPow: 1.5, band: { style: 'range', col: '#2c4e66', col2: '#3a6078', hi: '#5a8298', amp: 12, seed: 9601, h: 14 }, winW: 1, winH: 1, gapX: 1, gapY: 2, winChance: 0.3, tierChance: 0.25, spireChance: 0.2, mastChance: 0.25, tankChance: 0, depthK: 0.24, maxDepth: 4 });
    const rfc = rfRow.getContext('2d');
    for (const ox of [-640, 0, 640]) {
      vMesa(rfc, 30 + ox, 96, 170, 52, rockFar, { hi: farP.H('#7aa2b8') });
      vMesa(rfc, 380 + ox, 96, 210, 60, rockFar, { hi: farP.H('#7aa2b8') });
    }
    const rm = mk(640, 180), rmc = rm[1];
    vBand(rmc, 100, { style: 'water', col: '#203c5a', col2: '#3a607c', h: 16 });
    for (const ox of [-640, 0, 640]) {
      vMesa(rmc, 18 + ox, 100, 150, 42, rockMid, { hi: '#9ac0d0' });
      vMesa(rmc, 480 + ox, 100, 150, 50, rockMid, { hi: '#9ac0d0' });
      vLighthouse(rmc, 100 + ox, 68, 26, { white: '#d8e0e0', red: '#c8604c', lit: midP.lit, litHi: '#fff2c8' });
      for (const px of [36, 62, 128, 146, 500, 528, 556, 584, 610]) vPine(rmc, px + ox, px < 200 ? 63 + (px % 5) : 55 + (px % 7), 17 + (px % 7), midP);
      for (const [bx, bw, bh] of [[186, 44, 12], [238, 34, 10], [280, 48, 14]]) vBuilding(rmc, bx + ox, 100, bw, bh, midP, rng(9620 + bx), { winW: 2, winH: 2, gapX: 2, gapY: 2, winChance: 0.42, depthK: 0.2, maxDepth: 6, tankChance: 0.2, mastChance: 0.25, spireChance: 0.1, tierChance: 0.15, trim: true });
      vCrane(rmc, 352 + ox, 100, 44, { metal: '#6a94a8', beacon: '#ff6a4a', lit: midP.lit }, { boom: 30, box: '#c8604c', box2: '#e8c03a' });
      vCrane(rmc, 420 + ox, 100, 38, { metal: '#6a94a8', beacon: '#ff6a4a', lit: midP.lit }, { boom: 28, box: '#3aa870', box2: '#4a86a0' });
      for (const [sx, sh] of [[166, 48], [196, 38]]) { rect(rmc, sx + ox, 100 - sh, 6, sh, '#2f5670'); rect(rmc, sx + ox, 100 - sh, 1, sh, '#5a869c'); rect(rmc, sx + ox - 1, 100 - sh + 10, 8, 2, '#3e6a80'); rect(rmc, sx + ox + 2, 100 - sh - 3, 2, 3, '#ff6a4a'); }
    }
    const rn = mk(640, 180), rnc = rn[1];
    hills(rnc, 104, 9633, 10, '#1e3e46', '#3e6068');
    vBand(rnc, 102, { style: 'solid', col: '#16323e', col2: '#22444e', h: 14 });
    for (const ox of [-640, 0, 640]) {
      for (const px of [22, 54, 104, 168, 214, 286, 330, 402, 452, 520, 566, 614]) vPine(rnc, px + ox, 102, 17 + (px % 11), nearP);
      for (const px of [82, 252, 372, 486, 594]) vPalm(rnc, px + ox, 102, 20 + (px % 7), nearP);
      for (const lx of [130, 306, 428, 546]) vLamp(rnc, lx + ox, 102, 14, nearP, false);
    }
    return [
      { far: lf, mid: lm, near: ln, sp: sp },
      { far: cf, mid: cm, near: cn, sp: sp },
      { far: rfRow, mid: rm[0], near: rn[0], sp: sp }
    ];
  }

  // Stage look by key: sky plus three skyline views [LEFT, CENTRE, RIGHT].
  const BUILD = {
    tokyo: () => ({ sky: buildTokyo().sky, views: vTokyoViews() }),
    coast: () => ({ sky: buildCoast().sky, views: vCoastViews() }),
    skyway: () => ({ sky: buildSkyway().sky, views: vSkywayViews() }),
    paradox: () => ({ sky: buildParadox().sky, views: vParadoxViews() }),
    mesa: () => ({ sky: buildMesa().sky, views: vMesaViews() }),
    harbor: () => ({ sky: buildHarbor().sky, views: vHarborViews() }),
    ridge: () => ({ sky: buildRidge().sky, views: vRidgeViews() }),
    stormcoast: () => ({ sky: buildStormCoast().sky, views: vStormCoastViews() })
  };
  // ---- skyline views for forks, mirrors and the Good Future grade ----
  function copyViewLayers(v, mirror, wash) {
    const out = { sp: v.sp || null };
    for (const key of ['far', 'mid', 'near']) {
      const src = v[key];
      if (!src) continue;
      const [lc, g] = mk(src.width, src.height);
      if (mirror) { g.translate(src.width, 0); g.scale(-1, 1); }
      g.drawImage(src, 0, 0);
      if (wash) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        const gr = g.createLinearGradient(0, 0, 0, src.height);
        gr.addColorStop(0, wash[0]); gr.addColorStop(1, wash[1]);
        g.fillStyle = gr; g.fillRect(0, 0, src.width, src.height);
      }
      out[key] = lc;
    }
    return out;
  }
  // Fork branch skyline variants. Views 0..2 are the stage's left, centre and
  // right skylines. Views 3..8 are lazily built variants of those: the same
  // city at a different hour or mirrored, so each fork exit fades into its own
  // skyline (planRoute in game.js tags branch segments with view ids 3..8).
  const VAR_WASH = [null, ['rgba(255,150,74,0.22)', 'rgba(255,196,120,0.10)'], ['rgba(52,84,150,0.28)', 'rgba(150,96,120,0.12)']];
  function variantView(assets, view) {
    const views = assets.views || [assets];
    const k = (view - 3) % 6, bi = Math.min(k % 3, views.length - 1), base = views[bi];
    if (!base || base.getContext) return base;
    if (!assets._vars) assets._vars = new Map();
    if (assets._vars.has(k)) return assets._vars.get(k);
    const out = copyViewLayers(base, k >= 3, VAR_WASH[k % 3]);
    assets._vars.set(k, out);
    return out;
  }
  // Resolve a skyline view id for a backdrop: 0..2 base sets, 3..8 variants.
  function viewAt(assets, view) {
    const views = assets.views || [assets];
    const v = Math.max(0, view | 0);
    if (v < 3) return views[Math.min(v, views.length - 1)];
    return variantView(assets, v);
  }
  Art.viewAt = viewAt;
  // Copper-bronze grade for Good Future: the cool teal-glass solarpunk is
  // regraded to a warm copper and bronze fever dream. Shadows go deep umber,
  // mids to copper, highlights to gilded cream; a third of the original colour
  // stays so greens read olive-gold and reds stay red. Not pastel, not sugar.
  function gradeCopper(cv) {
    if (!cv || !cv.getContext) return cv;
    const g = cv.getContext('2d'), im = g.getImageData(0, 0, cv.width, cv.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3]; if (!a) continue;
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      const lum = 0.3 * r + 0.59 * gg + 0.11 * b;
      const cr = lum < 128 ? lum * 1.16 + 16 : lum * 0.96 + 48;
      const cg = lum < 128 ? lum * 0.84 + 8 : lum * 0.84 + 18;
      const cb = lum < 128 ? lum * 0.56 + 4 : lum * 0.60 - 8;
      const keep = 0.36, kc = 1 - keep;
      d[i] = Math.min(255, cr * kc + r * keep);
      d[i + 1] = Math.min(255, cg * kc + gg * keep);
      d[i + 2] = Math.min(255, Math.max(0, cb * kc + b * keep));
    }
    g.putImageData(im, 0, 0);
    return cv;
  }
  function copperify(w) {
    if (!w) return w;
    if (w.sky && w.sky.getContext) gradeCopper(w.sky);
    for (const v of (w.views || [])) {
      if (!v) continue;
      if (v.getContext) { gradeCopper(v); continue; }
      for (const key of ['far', 'mid', 'near']) if (v[key]) gradeCopper(v[key]);
    }
    return w;
  }
  const stageAssets = {};
  // Present world of a stage (cached per stage key).
  Art.buildStageAssets = function (key) {
    if (!stageAssets[key]) stageAssets[key] = BUILD[key]();
    return stageAssets[key];
  };
  // Any world of a stage: era is 'present', 'past', 'good' or 'bad'.
  // Built once and cached, so a time jump during a race is instant.
  Art.buildEraAssets = function (key, era) {
    const e = era || 'present';
    const k = key + ':' + e;
    if (stageAssets[k]) return stageAssets[k];
    let w;
    if (e === 'past' || e === 'good' || e === 'bad') {
      const custom = ERA_WORLDS[key] && ERA_WORLDS[key][e];
      if (custom) w = custom();
      else {
        const fam = ERA_FAMILY[key] || 'city';
        const sky = e === 'past' ? eraPastSky(fam) : e === 'good' ? eraGoodSky(fam) : eraBadSky(fam);
        const views = [0, 1, 2].map(v => e === 'past' ? eraPastView(fam, v) : e === 'good' ? eraGoodView(fam, v) : eraBadView(fam, v));
        w = { sky: sky, views: views };
      }
    } else w = BUILD[key]();
    // Good Future is the copper-bronze future: regrade the whole world.
    if (e === 'good') copperify(w);
    stageAssets[k] = w;
    return w;
  };

  // The sky, skyline and scenery sit lower so the horizon lands where the road
  // horizon is: 2 px down from the painted 90 px line, giving 92 px of the
  // 180 px view (about 51%) like the high, top-down Lotus viewpoint. The extra
  // road rows ahead give the oncoming lanes a wider field of view.
  const HORIZON_DROP = 2;
  Art.HORIZON_DROP = HORIZON_DROP;
  // Backdrop with camera motion: hy pitches the horizon over hills and roll
  // tilts it into a bend. view (0..2) picks the skyline set for the current
  // stage section; from + t cross-fade to it from the previous set (t 0..1).
  let mixA = null, mixB = null;
  Art.drawBackdrop = function (c, assets, offset, hy, roll, view, from, t, time, blimp) {
    const sky = assets.sky;
    const dy = hy || 0, rz = roll || 0;
    const vi = Math.max(0, view | 0);
    const fi = from == null ? vi : Math.max(0, from | 0);
    const k = t == null ? 1 : Math.max(0, Math.min(1, t));
    const mix = fi === vi ? 0 : k;
    // view ids 3..8 resolve to the fork-branch skyline variants (see viewAt).
    const main = viewAt(assets, fi), alt = viewAt(assets, vi);
    function tile(g, img, speed, y, over) {
      const pw = img.width;
      let x = -mod(offset * speed, pw) - over;
      while (x < W + over) { g.drawImage(img, Math.round(x), y); x += pw; }
    }
    function drawSet(g, v, y, over) {
      const sp = v.sp || null, legacy = !v.mid;
      if (v.far) tile(g, v.far, sp ? sp.far : (legacy ? 0.3 : 0.2), y, over);
      if (v.mid) tile(g, v.mid, sp ? sp.mid : 0.42, y, over);
      if (v.near) tile(g, v.near, sp ? sp.near : (legacy ? 0.62 : 0.72), y, over);
    }
    // Cross-fade between the centre and the side skyline. Both sets are drawn
    // into scratch layers and blended pixel by pixel, so the taller centre
    // towers never show through the open sky of the side skyline.
    function blended() {
      if (!mixA) { mixA = mk(W + 44, 180); mixB = mk(W + 44, 180); }
      const ga = mixA[1], gb = mixB[1];
      ga.clearRect(0, 0, W + 44, 180);
      gb.clearRect(0, 0, W + 44, 180);
      gb.globalAlpha = 1; gb.globalCompositeOperation = 'source-over';
      for (const [g, v] of [[ga, main], [gb, alt]]) { g.save(); g.translate(22, 0); drawSet(g, v, HORIZON_DROP, 0); g.restore(); }
      ga.globalCompositeOperation = 'destination-out';
      ga.fillStyle = 'rgba(0,0,0,' + mix.toFixed(3) + ')';
      ga.fillRect(0, 0, W + 44, 180);
      ga.globalCompositeOperation = 'source-over';
      ga.globalAlpha = mix;
      ga.drawImage(mixB[0], 0, 0);
      ga.globalAlpha = 1;
      return mixA[0];
    }
    if (Math.abs(rz) < 0.0006) {
      // A pitch shift down the screen leaves a gap above the sky: fill it with
      // the sky's top colour.
      if (dy > 0.4) c.drawImage(sky, 0, 0, sky.width, 1, 0, 0, W, dy + 1);
      c.drawImage(sky, 0, 0, sky.width, 1, 0, dy, W, HORIZON_DROP);
      c.drawImage(sky, 0, HORIZON_DROP, sky.width, sky.height - HORIZON_DROP, 0, HORIZON_DROP + dy, W, sky.height - HORIZON_DROP);
      if (mix <= 0) drawSet(c, main, HORIZON_DROP + dy, 0);
      else if (mix >= 1) drawSet(c, alt, HORIZON_DROP + dy, 0);
      else c.drawImage(blended(), -22, dy);
      if (blimp) Art.drawBlimps(c, blimp.key, blimp.era, offset, dy, time);
      return;
    }
    // Rolled view: cover the frame with the top sky colour so the tilted
    // corners never show a gap, then draw the sky and parallax over a margin.
    c.drawImage(sky, 0, 0, sky.width, 1, 0, 0, W, 180);
    c.save();
    c.translate(W / 2, 100);
    c.rotate(rz);
    c.translate(-W / 2, -100 + dy);
    c.drawImage(sky, 0, 0, sky.width, 1, 0, -22, W, HORIZON_DROP + 22);
    c.drawImage(sky, 0, HORIZON_DROP, sky.width, sky.height - HORIZON_DROP, 0, HORIZON_DROP, W, sky.height - HORIZON_DROP);
    if (mix <= 0) drawSet(c, main, HORIZON_DROP, 22);
    else if (mix >= 1) drawSet(c, alt, HORIZON_DROP, 22);
    else c.drawImage(blended(), -22, 0);
    if (blimp) Art.drawBlimps(c, blimp.key, blimp.era, offset, 0, time);
    c.restore();
  };

  // ---------------- boot intro art ----------------
  // High-contrast monochrome pieces in the spirit of the reference shots: a
  // white wedge supercar on wet night tarmac, the NVintage red wordmark and
  // its ink eagle. Everything is drawn here in code and cached once.
  let introEagleCv = null, introCarCv = null;
  // Ink eagle for the NVintage card: head and hooked beak to the left, one wing
  // raised up to the right with serrated feathers, the tail fanned down-right.
  // Drawn as a filled silhouette in a 60x48 box.
  Art.introEagle = function () {
    if (introEagleCv) return introEagleCv;
    const [cv, c] = mk(60, 48);
    const ink = '#0b0b0e';
    const shape = pts => {
      c.fillStyle = ink; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.closePath(); c.fill();
    };
    // raised wing: arm and four long feathers with gaps between them
    shape([[28, 32], [36, 19], [42, 12], [50, 19], [46, 31], [40, 36]]);
    shape([[39, 17], [51, 2], [55, 3], [46, 19]]);
    shape([[43, 21], [57, 8], [59, 11], [47, 25]]);
    shape([[45, 26], [59, 19], [59, 23], [47, 30]]);
    shape([[45, 31], [59, 33], [58, 37], [45, 36]]);
    // body, tail fan and talons
    shape([[22, 27], [34, 22], [42, 28], [44, 36], [40, 42], [30, 44], [22, 42], [16, 36], [16, 30]]);
    shape([[37, 39], [51, 39], [58, 43], [45, 44]]);
    shape([[36, 42], [50, 44], [55, 48], [41, 46]]);
    shape([[33, 43], [43, 46], [45, 48], [34, 46]]);
    shape([[23, 42], [19, 47], [20, 48], [25, 44]]);
    shape([[28, 43], [31, 48], [29, 48], [26, 44]]);
    // head with a hooked beak, pointing left
    shape([[20, 29], [12, 26], [8, 27], [1, 31], [7, 32], [2, 34], [9, 34], [12, 38], [19, 37], [22, 32]]);
    introEagleCv = cv;
    return cv;
  };
  const NV_ROWS = ['#ff6a54', '#f4402f', '#e02c24', '#cc2020', '#b4181c', '#9a1218', '#7e0c14'];
  // Slanted red NVintage wordmark with an underline bar. Returns its width.
  Art.drawNvintage = function (c, x, y, scale) {
    const txt = 'NVINTAGE';
    const w = textWidth(txt, scale), h = 7 * scale;
    c.save();
    c.transform(1, 0, -0.2, 1, 0.2 * (y + h), 0);
    drawRun(c, txt, x + 2, y + 2, scale, '#2a0608', 1);
    let cx = x;
    for (let i = 0; i < txt.length; i++) {
      const rows = G[txt[i]];
      if (rows) {
        for (let r = 0; r < 7; r++) {
          c.fillStyle = NV_ROWS[r];
          const row = rows[r];
          let st = -1;
          for (let col = 0; col <= 5; col++) {
            const on = col < 5 && row[col] === '1';
            if (on && st < 0) st = col;
            if (!on && st >= 0) { c.fillRect(cx + st * scale, y + r * scale, (col - st) * scale, scale - (r < 6 ? 1 : 0)); st = -1; }
          }
        }
      }
      cx += 6 * scale;
    }
    c.fillStyle = '#c8201f';
    c.fillRect(x + 3, y + h + scale + 1, w - 6, Math.max(2, Math.round(scale * 0.65)));
    c.fillStyle = '#ff7a60';
    c.fillRect(x + 3, y + h + scale + 1, w - 6, 1);
    c.restore();
    return w;
  };
  // White wedge supercar, three-quarter front view, on wet black tarmac.
  // 160x78 canvas: drawn at 2x it fills the 320x156 intro shot.
  Art.introCar = function () {
    if (introCarCv) return introCarCv;
    const [cv, c] = mk(160, 78);
    c.save();
    c.translate(6, 0);
    const INK = '#070709', WHT = '#f7f7f2';
    const shape = (pts, col) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.closePath(); c.fill();
    };
    const seg = (x1, y1, x2, y2, col, w) => {
      c.strokeStyle = col; c.lineWidth = w || 1; c.beginPath();
      c.moveTo(x1 + 0.5, y1 + 0.5); c.lineTo(x2 + 0.5, y2 + 0.5); c.stroke();
    };
    // wet tarmac: horizontal streaks of light and the white smear of the body
    const streaks = [
      [-10, 70, 170, 1, '#8a8a86'], [-10, 71, 170, 1, '#1c1c20'],
      [8, 72, 44, 1, '#3e3e43'], [74, 72, 58, 1, '#2a2a2e'],
      [2, 74, 30, 1, '#5c5c62'], [46, 74, 44, 1, '#27272b'], [100, 74, 46, 1, '#4a4a50'],
      [18, 76, 62, 1, '#78787e'], [96, 76, 44, 1, '#606066'], [-10, 77, 170, 1, '#303035']
    ];
    for (const s of streaks) rect(c, s[0], s[1], s[2], s[3], s[4]);
    rect(c, 4, 70, 142, 1, 'rgba(215,215,210,0.55)');
    rect(c, 126, 71, 22, 4, 'rgba(230,230,224,0.30)');
    rect(c, 30, 71, 28, 5, 'rgba(200,200,196,0.20)');
    rect(c, 72, 71, 16, 3, 'rgba(180,180,176,0.14)');
    rect(c, 8, 71, 12, 3, 'rgba(190,190,186,0.18)');
    // low white wedge body: short tail at the left, long nose at the right
    shape([[2, 49], [10, 45], [24, 42], [42, 27], [46, 24], [84, 24], [92, 28], [106, 46], [124, 50], [138, 53], [146, 58], [147, 64], [142, 67], [110, 69], [56, 70], [10, 68], [2, 63]], WHT);
    // lower body shade and rear deck shading
    shape([[8, 64], [56, 67], [110, 66], [146, 63], [142, 67], [110, 69], [56, 70], [10, 68]], '#c7c7c0');
    shape([[2, 49], [10, 45], [24, 42], [30, 40], [26, 45], [6, 51]], '#deded7');
    // big side air scoop behind the door, door seam and tiny handle
    shape([[22, 47], [30, 45], [33, 59], [24, 61]], INK);
    seg(31, 46, 34, 59, '#8a8a84', 1);
    seg(36, 46, 39, 68, '#9c9c96', 1);
    rect(c, 29, 54, 4, 1, '#6a6a6e');
    // glasshouse: windshield and side window in ink with grey glints
    shape([[56, 27], [82, 27], [100, 46], [47, 46]], INK);
    shape([[62, 27], [67, 27], [56, 46], [51, 46]], '#3c3c42');
    shape([[77, 27], [80, 27], [70, 46], [67, 46]], '#4a4a51');
    shape([[42, 29], [53, 27], [47, 46], [33, 44]], INK);
    shape([[44, 30], [47, 28], [41, 45], [38, 45]], '#3f3f45');
    // driver silhouette behind the glass
    shape([[68, 46], [70, 39], [73, 35], [77, 35], [80, 39], [82, 46]], '#25252b');
    seg(48, 25, 82, 25, '#ffffff', 1);
    // hood shading and crease, thin headlight bar, black bumper mouth, splitter
    shape([[106, 46], [138, 53], [136, 55], [104, 48]], '#deded7');
    seg(108, 48, 134, 53, '#9a9a94', 1);
    rect(c, 122, 54, 24, 6, INK); rect(c, 124, 56, 20, 3, '#ffffff'); rect(c, 143, 57, 2, 1, '#bcd8ff');
    shape([[114, 61], [144, 59], [143, 65], [138, 67], [112, 67]], '#121215');
    rect(c, 120, 63, 20, 1, '#e2e2dc'); rect(c, 130, 61, 10, 1, '#e2e2dc');
    shape([[104, 68], [147, 65], [144, 68], [103, 69]], '#1a1a1e'); seg(106, 67, 146, 64, '#f2f2ec', 1);
    seg(56, 69, 108, 68, '#2a2a2e', 1);
    // wheels: ink wells, bright rims, grey spokes
    disc(c, 13, 57, 9.5, INK); disc(c, 13, 58, 7.5, '#0c0c0f'); disc(c, 13, 58, 4.8, '#c2c2bc'); disc(c, 13, 58, 3.2, '#202024'); disc(c, 13, 58, 1.2, '#9a9aa0');
    rect(c, 9, 54, 3, 1, '#ffffff');
    disc(c, 46, 57.5, 12.5, INK); disc(c, 46, 60, 10.5, '#0b0b0e'); disc(c, 46, 60, 8, '#cacac4'); disc(c, 46, 60, 6.2, '#18181c');
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k / 5) * Math.PI * 2 + 0.18;
      seg(46, 60, 46 + Math.cos(a) * 7.8, 60 + Math.sin(a) * 7.8, '#d2d2cc', 2);
    }
    disc(c, 46, 60, 2, '#70707a');
    rect(c, 39, 53, 4, 2, '#ffffff'); rect(c, 50, 65, 3, 1, '#9a9aa0');
    c.restore();
    introCarCv = cv;
    return cv;
  };

  buildSprites();
  Art.SPR = SPR;
  window.Art = Art;
})();
