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

  // Fork gantry: 2-way (LEFT / RIGHT signs) or 3-way (LEFT / STRAIGHT / RIGHT).
  function makeForkGantry(key, names, style) {
    if (SPR[key]) return SPR[key];
    const three = names.length >= 3;
    sprite(key, 200, 70, c => {
      // pillars beside the road
      rect(c, 6, 14, 12, 50, '#b3ac99'); rect(c, 10, 14, 3, 50, '#ddd6c2'); rect(c, 6, 14, 2, 50, '#8a8474'); rect(c, 6, 58, 12, 8, '#8e8876'); rect(c, 4, 63, 16, 5, '#a69f8d');
      rect(c, 182, 14, 12, 50, '#b3ac99'); rect(c, 186, 14, 3, 50, '#ddd6c2'); rect(c, 192, 14, 2, 50, '#8a8474'); rect(c, 182, 58, 12, 8, '#8e8876'); rect(c, 180, 63, 16, 5, '#a69f8d');
      // overpass deck: cross road with rails and lane dashes
      rect(c, 0, 4, 200, 13, '#3b444c');
      rect(c, 0, 4, 200, 2, '#dfe6e8');
      rect(c, 0, 15, 200, 2, '#1a2026');
      rect(c, 0, 17, 200, 2, '#9c9582');
      rect(c, 0, 7, 200, 1, '#5b6670'); rect(c, 0, 13, 200, 1, '#5b6670');
      for (let x = 6; x < 200; x += 14) rect(c, x, 10, 7, 1, '#f2ead2');
      for (let x = 2; x < 200; x += 10) { rect(c, x, 2, 2, 3, '#eef3f4'); rect(c, x, 16, 1, 1, '#eef3f4'); }
      // interchange type plate
      rect(c, 58, 0, 84, 9, '#1a2026'); rect(c, 59, 1, 82, 7, '#f2c14e'); rect(c, 59, 1, 82, 1, '#fff0c0');
      drawText(c, style === 'clover' ? 'CLOVERLEAF' : 'DDI EXCHANGE', 100, 2, 1, '#1a2630', 'center');
      // green guide signs
      const panel = (x, w, arrow, name, big) => {
        rect(c, x, 19, w, 32, '#10161c');
        rect(c, x + 1, 20, w - 2, 30, '#1f654a');
        rect(c, x + 1, 20, w - 2, 2, '#3f8c6c'); rect(c, x + 1, 48, w - 2, 2, '#164438');
        rect(c, x + 3, 22, w - 6, 26, '#f2ead2'); rect(c, x + 4, 23, w - 8, 24, '#1f654a');
        drawText(c, arrow, x + (w >> 1), big ? 23 : 25, big ? 2 : 1, '#ffd36a', 'center');
        fitText(c, name, x + (w >> 1), 42, w - 8, '#fff6dc', 'center', { maxH: 7 });
      };
      if (three) {
        panel(2, 64, '< LEFT', names[0], false);
        panel(68, 64, 'AHEAD', names[1], false);
        panel(134, 64, 'RIGHT >', names[2], false);
      } else {
        panel(4, 94, '< LEFT', names[0], true);
        panel(102, 94, 'RIGHT >', names[1], true);
      }
      rect(c, 0, 23, 3, 3, '#ffd27a'); rect(c, 197, 23, 3, 3, '#ffd27a');
    });
    return SPR[key];
  }
  Art.forkGantry = function (key, names, style) { return makeForkGantry(key, names, style); };

  // Diagonal road band helper for ramp art.
  function band(c, x1, y1, x2, y2, w, col) {
    const n = Math.max(1, Math.abs(x2 - x1));
    c.fillStyle = col;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = Math.round(x1 + (x2 - x1) * t), y = Math.round(y1 + (y2 - y1) * t);
      c.fillRect(x, y - Math.floor(w / 2), 1, w);
    }
  }

  // Cloverleaf loop ramp: an elevated ring road on pillars with a ramp curling
  // off the main road, a green loop sign and an arrow board at the ramp mouth.
  function makeLoopRamp() {
    const [cv, c] = mk(116, 74);
    // pillars under the elevated ring
    for (const px of [30, 59, 88]) {
      rect(c, px, 40, 7, 27, '#b3ac99'); rect(c, px, 40, 2, 27, '#ddd6c2'); rect(c, px + 5, 40, 2, 27, '#8e8876');
      rect(c, px - 4, 63, 15, 5, '#a69f8d'); rect(c, px - 4, 63, 15, 1, '#d6cfbc');
    }
    // loop road ring: outer barrier, bright concrete edge, asphalt and open centre
    ell(c, 58, 37, 52, 26, '#1c222a');
    ell(c, 58, 36, 50, 24, '#e8eef0');
    ell(c, 58, 36, 46, 21, '#525a64');
    c.save(); c.globalCompositeOperation = 'destination-out';
    ell(c, 58, 39, 27, 9, '#000');
    c.restore();
    // bright top kerb along the upper arc of the ring
    for (let a = 0; a <= 40; a++) {
      const ang = Math.PI * (1.02 + 0.96 * a / 40);
      rect(c, Math.round(58 + Math.cos(ang) * 50), Math.round(36 + Math.sin(ang) * 24), 1, 1, '#ffffff');
    }
    // lane dashes around the ring
    for (let a = 0; a < 22; a++) {
      const ang = (a / 22) * Math.PI * 2;
      rect(c, Math.round(58 + Math.cos(ang) * 35), Math.round(37 + Math.sin(ang) * 14), 3, 1, '#f2ead2');
    }
    // entry ramp curling off the main road at the lower left
    band(c, 2, 60, 24, 48, 10, '#1c222a'); band(c, 2, 59, 24, 47, 8, '#e8eef0'); band(c, 2, 59, 24, 47, 6, '#525a64');
    band(c, 4, 58, 22, 49, 1, '#f2ead2');
    // green loop guide sign on a post at the right
    rect(c, 97, 46, 3, 22, '#6a747e'); rect(c, 96, 46, 1, 22, '#98a2aa');
    rect(c, 86, 34, 28, 14, '#10161c'); rect(c, 87, 35, 26, 12, '#1f654a'); rect(c, 87, 35, 26, 2, '#3f8c6c');
    rect(c, 90, 39, 12, 2, '#fff6dc'); rect(c, 90, 42, 8, 2, '#ffd36a');
    // amber chevron board at the ramp mouth
    rect(c, 8, 46, 2, 14, '#5c6670');
    rect(c, 1, 36, 14, 11, '#10161c'); rect(c, 2, 37, 12, 9, '#f2c14e'); rect(c, 2, 37, 12, 1, '#fff0c0');
    for (let k = 0; k < 4; k++) { rect(c, 4 + k, 40 - k + k, 2, 2, '#1a2630'); rect(c, 4 + k, 44 - k, 2, 2, '#1a2630'); rect(c, 4 + k, 39 + k, 2, 1, '#1a2630'); }
    rect(c, 8, 41, 4, 2, '#1a2630');
    return cv;
  }

  // Diverging diamond slip ramps: a crossroad deck over two crossing flyover
  // ramps, with pillars and amber chevron boards on the ramps.
  function makeDDIRamp() {
    const [cv, c] = mk(116, 70);
    // pillars
    for (const px of [18, 56, 92]) {
      rect(c, px, 38, 7, 27, '#b3ac99'); rect(c, px, 38, 2, 27, '#ddd6c2'); rect(c, px + 5, 38, 2, 27, '#8e8876');
      rect(c, px - 4, 61, 15, 5, '#a69f8d'); rect(c, px - 4, 61, 15, 1, '#d6cfbc');
    }
    // crossroad deck across the top with rails and lane dashes
    rect(c, 2, 4, 112, 11, '#3b444c'); rect(c, 2, 4, 112, 2, '#dfe6e8'); rect(c, 2, 13, 112, 2, '#1a2026'); rect(c, 2, 15, 112, 1, '#9c9582');
    for (let x = 8; x < 112; x += 13) rect(c, x, 9, 6, 2, '#f2ead2');
    for (let x = 4; x < 112; x += 10) rect(c, x, 2, 2, 2, '#eef3f4');
    rect(c, 38, 0, 40, 8, '#10161c'); rect(c, 39, 1, 38, 6, '#f2c14e');
    drawText(c, 'DDI', 58, 2, 1, '#1a2630', 'center');
    // far flyover ramp rising from the left to the crossroad
    band(c, 4, 42, 56, 18, 13, '#1c222a'); band(c, 4, 41, 56, 17, 11, '#e8eef0'); band(c, 4, 41, 56, 17, 8, '#525a64');
    band(c, 6, 40, 54, 18, 1, '#f2ead2');
    // near flyover ramp crossing the other way, in front of the deck
    band(c, 112, 62, 58, 20, 14, '#1c222a'); band(c, 112, 61, 58, 19, 12, '#e8eef0'); band(c, 112, 61, 58, 19, 9, '#5a626c');
    band(c, 110, 60, 60, 20, 1, '#f2ead2');
    // support legs under the near ramp
    rect(c, 78, 38, 6, 25, '#a69f8d'); rect(c, 78, 38, 2, 25, '#d2cbb8'); rect(c, 84, 38, 1, 25, '#8e8876'); rect(c, 74, 61, 13, 5, '#8e8876');
    // amber chevron boards on the ramps
    rect(c, 32, 30, 10, 8, '#10161c'); rect(c, 33, 31, 8, 6, '#f2c14e');
    rect(c, 35, 32, 1, 3, '#1a2630'); rect(c, 37, 34, 2, 2, '#1a2630'); rect(c, 39, 32, 1, 3, '#1a2630');
    rect(c, 86, 44, 10, 8, '#10161c'); rect(c, 87, 45, 8, 6, '#f2c14e');
    rect(c, 89, 46, 1, 3, '#1a2630'); rect(c, 91, 48, 2, 2, '#1a2630'); rect(c, 93, 46, 1, 3, '#1a2630');
    return cv;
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
    // flat-print motifs
    if (o.motif === 'sun') {
      disc(c, 48, 35, 8, o.accent); for (let y = 31; y < 39; y += 3) rect(c, 38, y, 20, 1, o.bg2);
    } else if (o.motif === 'road') {
      poly(c, 44, 43, 56, 43, 51, 26, 49, 26, o.accent);
      for (let y = 27; y < 42; y += 4) rect(c, 50, y, 1, 2, o.bg2);
    } else if (o.motif === 'stripes') {
      for (let i = 0; i < 5; i++) poly(c, 36 + i * 6, 43, 40 + i * 6, 43, 54 + i * 6, 26, 50 + i * 6, 26, o.accent);
    } else if (o.motif === 'arrow') {
      for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) rect(c, 42 - k * 6 + i, 34 - i - k * 5, 2, 2, o.accent), rect(c, 42 - k * 6 + i, 34 + i + k * 5, 2, 2, o.accent);
    } else if (o.motif === 'checker') {
      for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 5; xx++) rect(c, 40 + xx * 4, 27 + yy * 4, 4, 4, (xx + yy) % 2 ? o.accent : o.ink);
    }
    rect(c, 2, 3, 60, 1, o.accent); rect(c, 2, 44, 60, 1, o.accent);
    rect(c, 2, 3, 1, 42, o.accent); rect(c, 61, 3, 1, 42, o.accent);
    // Both lines are sized to fit the 58 px panel, so no word can fall off.
    fitText(c, o.line1, 32, 15, 58, o.ink, 'center', { shadow: '#14202a', shadowX: 2, shadowY: 2, maxH: 14 });
    fitText(c, o.line2, 32, 31, 58, o.accent, 'center', { shadow: '#14202a', maxH: 7 });
    rect(c, 20, 38, 24, 1, o.accent);
    rect(c, 4, 5, 2, 2, '#f4ecd4'); rect(c, 58, 5, 2, 2, '#f4ecd4');
  }

  function drawArch(c, o) {
    rect(c, 10, 2, 100, 5, '#26333e'); rect(c, 10, 2, 100, 1, '#7d8b94');
    for (let x = 14; x < 108; x += 10) rect(c, x, 3, 1, 3, '#18232c');
    for (const px of [2, 109]) {
      rect(c, px, 24, 9, 34, '#384651'); rect(c, px + 1, 24, 2, 34, '#7f8d96'); rect(c, px + 7, 24, 2, 34, '#23303a');
      rect(c, px - 1, 52, 11, 6, '#4d5a64'); rect(c, px - 1, 52, 11, 1, '#89959c');
      for (let y = 30; y < 52; y += 10) { rect(c, px, y, 9, 2, '#2a3742'); rect(c, px + 1, y, 1, 1, '#aab4b8'); }
    }
    rect(c, 12, 4, 96, 25, '#e8e0c8'); rect(c, 13, 5, 94, 23, o.bg);
    rect(c, 13, 5, 94, 1, o.hi || o.bg);
    rect(c, 15, 7, 1, 1, o.edge); rect(c, 104, 7, 1, 1, o.edge); rect(c, 15, 25, 1, 1, o.edge); rect(c, 104, 25, 1, 1, o.edge);
    if (o.style === 'goal') for (let x = 15; x < 106; x += 4) { rect(c, x, 5, 2, 2, ((x >> 2) & 1) ? '#18232c' : '#f4ecd4'); rect(c, x, 26, 2, 2, ((x >> 2) & 1) ? '#f4ecd4' : '#18232c'); }
    fitText(c, o.label, 60, 14, 86, o.ink, 'center', { shadow: o.shadow || '#0d1922', shadowX: 2, shadowY: 2, maxH: 14 });
    fitText(c, o.sub, 60, 24, 86, o.subCol || o.edge, 'center', { maxH: 7 });
    rect(c, 16, 2, 3, 2, o.lamp || '#f0b24a'); rect(c, 101, 2, 3, 2, o.lamp || '#f0b24a');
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

  // Variable speed limit gantry: digital limit panels hung on a steel truss
  // over the freeway. Each panel shows a red ring and LED numerals. A two-way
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
  function drawVslPanel(c, x, y, limit) {
    rect(c, x, y, 30, 30, '#1c232b');
    rect(c, x + 1, y + 1, 28, 28, '#090c10');
    rect(c, x + 1, y + 1, 28, 1, '#2a3440');
    rect(c, x + 2, y + 2, 1, 1, '#5c6a78'); rect(c, x + 27, y + 2, 1, 1, '#5c6a78');
    vslRing(c, x + 15, y + 15, 14, 2, '#d43c30', '#ff7c68');
    vslNumber(c, String(limit), x + 15, y + 10, '#ffedb4');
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
  // Steel posts with base plates and a lattice truss across the freeway: the
  // frame shared by every sign bridge.
  function drawBridgeFrame(c) {
    for (const px of [3, 139]) {
      rect(c, px, 8, 8, 66, '#56626c'); rect(c, px, 8, 2, 66, '#c2ccd2'); rect(c, px + 5, 8, 3, 66, '#78848e');
      for (let y = 16; y < 62; y += 14) rect(c, px, y, 8, 2, '#39444d');
      rect(c, px - 3, 68, 14, 6, '#39444d'); rect(c, px - 3, 68, 14, 1, '#aab4bc'); rect(c, px - 3, 73, 14, 1, '#1a242c');
    }
    rect(c, 0, 0, 150, 4, '#8e99a2'); rect(c, 0, 0, 150, 1, '#d2dade'); rect(c, 0, 3, 150, 1, '#39444d');
    rect(c, 0, 8, 150, 4, '#8e99a2'); rect(c, 0, 8, 150, 1, '#d2dade'); rect(c, 0, 11, 150, 1, '#39444d');
    c.fillStyle = '#5d6973';
    for (let x = 4; x < 146; x += 10) {
      c.fillRect(x, 4, 2, 4);
      const d = (((x - 4) / 10) | 0) % 2;
      c.fillRect(d ? x + 2 : x, 4, 2, 2); c.fillRect(x + 2, 5, 2, 2); c.fillRect(d ? x + 4 : x, 6, 2, 2);
    }
  }
  // Steel column that carries a two-way bridge down to the raised median
  // barrier. It stands at the road centre on the barrier, so the bridge rests
  // on three supports: two roadside posts and this centre pillar.
  function drawBridgePillar(c, x, top, base) {
    rect(c, x, top, 8, base - top + 1, '#56626c');
    rect(c, x, top, 2, base - top + 1, '#c2ccd2'); rect(c, x + 5, top, 3, base - top + 1, '#78848e');
    for (let y = top + 10; y < base - 5; y += 14) rect(c, x, y, 8, 2, '#39444d');
    rect(c, x - 3, base - 3, 14, 5, '#39444d');
    rect(c, x - 3, base - 3, 14, 1, '#aab4bc');
    rect(c, x - 2, base - 2, 2, 1, '#8e99a2'); rect(c, x + 4, base - 2, 2, 1, '#8e99a2');
  }
  function drawVslGantry(c, twoWay) {
    drawBridgeFrame(c);
    if (twoWay) {
      // centre pillar on the median barrier; one panel back over the oncoming
      // lanes, two LED panels over our lanes
      drawBridgePillar(c, 60, 4, 69);
      drawSignBack(c, 28, 7, 30, 30);
      drawVslPanel(c, 64, 7, 100);
      drawVslPanel(c, 98, 7, 80);
    } else {
      // four digital limit panels hang from the truss, one over each lane
      const limits = [120, 100, 80, 60];
      for (let i = 0; i < 4; i++) drawVslPanel(c, 12 + i * 32, 7, limits[i]);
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
  // and distance, exit tab on top) or the yellow warning panel (2-WAY
  // TRAFFIC, no shield or tab) is 126x34 px (about 3.7:1). Real overhead
  // signs clear the road by 17 ft (5.2 m) and hang from the truss; at about
  // 0.15 m per pixel this panel clears it by 33 px (about 5 m), so the posts
  // and the pillar show below it. On two-way stages (twoWay) the panel covers
  // our lanes only; the oncoming side shows the clamps and the steel back of
  // the sign that faces the other way.
  function drawGuideGantry(c, o) {
    const two = !!o.twoWay;
    const bg = o.warn ? '#f2c14e' : '#1f5f46', bgHi = o.warn ? '#ffe08a' : '#3f8c6c', bgLo = o.warn ? '#c9942c' : '#164438';
    const ink = o.warn ? '#1a242c' : '#f8f6ec', shadow = o.warn ? null : '#124032';
    drawBridgeFrame(c);
    if (two) drawBridgePillar(c, 60, 4, 69);
    // panel: 126x34 wide (about 3.7:1), or 85x34 over our lanes on two-way
    const px0 = two ? 53 : 12, pw = two ? 85 : 126;
    if (two) drawSignBack(c, 10, 7, 41, 34);
    rect(c, px0, 7, pw, 34, '#0e1a14');
    rect(c, px0 + 1, 8, pw - 2, 32, '#f2f0e4');
    rect(c, px0 + 3, 10, pw - 6, 28, bg);
    rect(c, px0 + 3, 10, pw - 6, 2, bgHi); rect(c, px0 + 3, 36, pw - 6, 2, bgLo);
    const shield = o.shield && !o.warn;
    const shX = two ? 70 : 30;
    if (shield) drawHighwayShield(c, shX, 12, 24, 24, o.shield);
    // Title area: the free space beside the shield inside the green panel.
    // Every word is fitted to that space, so no legend can leave the sign.
    const panelL = px0 + 3, panelR = px0 + pw - 3;
    const tL = shield ? shX + 15 : panelL;
    const cx = Math.round((tL + panelR) / 2), maxTW = panelR - tL;
    const bigOk = o.big && !(two && shield);
    fitText(c, o.title, cx, 19, maxTW, ink, 'center', shadow ? { shadow: shadow, shadowX: 1, shadowY: 1, maxH: bigOk ? 14 : 7 } : { maxH: bigOk ? 14 : 7 });
    if (o.arrow || o.note) {
      const aw = o.arrow ? 11 : 0, gap = (o.arrow && o.note) ? 4 : 0, nw = o.note ? microWidth(o.note, 1) : 0;
      const total = aw + gap + nw;
      const x0 = Math.round(clamp(cx - total / 2, tL, Math.max(tL, panelR - total)));
      if (o.arrow) gantryArrow(c, x0, 27, o.arrow, ink);
      if (o.note) microText(c, o.note, x0 + aw + gap, 29, 1, ink, 'left', shadow);
    }
    if (o.tab) {
      const tx = px0 + pw - 46;
      rect(c, tx, 0, 44, 15, '#0e1a14'); rect(c, tx + 1, 1, 42, 13, '#f2f0e4'); rect(c, tx + 2, 2, 40, 11, bg);
      rect(c, tx + 2, 2, 40, 1, bgHi); rect(c, tx + 2, 12, 40, 1, bgLo);
      microText(c, o.tab, tx + 22, 5, 1, ink, 'center');
    }
  }
  // Guide gantries for every stage, sized to fit the 150x74 sign bridge. The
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
    arches.forEach(a => sprite(a.key, 120, 58, c => drawArch(c, a)));
    // Overhead guide-sign bridges over the freeway (one or two per stage).
    GUIDE_GANTRIES.forEach(g => sprite(g.key, 150, 74, c => drawGuideGantry(c, g)));
    // Digital variable speed limit bridges for the freeway stages.
    sprite('gantryVsl', 150, 74, c => drawVslGantry(c, false));
    sprite('gantryVslT', 150, 74, c => drawVslGantry(c, true));
    sprite('arrowL', 28, 40, c => drawArrow(c, -1));
    sprite('arrowR', 28, 40, c => drawArrow(c, 1));

    // Interchange sprites: merge sign, cloverleaf loops and DDI slip ramps.
    sprite('billMERGE', 64, 58, c => drawBillboard(c, { key: 'billMERGE', line1: 'MERGE', line2: 'FREEWAY', bg1: '#1f654a', bg2: '#164438', ink: '#f4ecd4', accent: '#ffd27a', motif: 'arrow' }));
    const loop = makeLoopRamp();
    putSprite('loopRampR', loop); putSprite('loopRampL', heroMirror(loop));
    const ddi = makeDDIRamp();
    putSprite('ddiRampR', ddi); putSprite('ddiRampL', heroMirror(ddi));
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
  }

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
    good: { body: '#f4fbfd', hi: '#ffffff', shade: '#b8e0ee', dark: '#8cc4d8', fin: '#ffd36a', panel: '#0e3a4a', ink: '#5fe0f0', gond: '#5a8ea0' },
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

  // Stage look by key: sky plus three skyline views [LEFT, CENTRE, RIGHT].
  const BUILD = {
    tokyo: () => { const c = buildTokyo(); return { sky: c.sky, views: [tokyoBay(), { far: c.far, near: c.near }, tokyoHills()] }; },
    coast: () => { const c = buildCoast(); return { sky: c.sky, views: [coastBay(), { far: c.far, near: c.near }, coastCliffs()] }; },
    skyway: () => { const c = buildSkyway(); return { sky: c.sky, views: [skywayHarbor(), { far: c.far, near: c.near }, skywayReactor()] }; },
    paradox: () => { const c = buildParadox(); return { sky: c.sky, views: [paradoxClockworks(), { far: c.far, near: c.near }, paradoxStarGate()] }; },
    mesa: () => { const c = buildMesa(); return { sky: c.sky, views: [mesaCanyon(), { far: c.far, near: c.near }, mesaArch()] }; },
    harbor: () => { const c = buildHarbor(); return { sky: c.sky, views: [harborQuay(), { far: c.far, near: c.near }, harborDocks()] }; },
    ridge: () => { const c = buildRidge(); return { sky: c.sky, views: [ridgeValley(), { far: c.far, near: c.near }, ridgeSummit()] }; },
    stormcoast: () => { const c = buildStormCoast(); return { sky: c.sky, views: [stormBay(), { far: c.far, near: c.near }, stormCliffs()] }; }
  };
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
      const fam = ERA_FAMILY[key] || 'city';
      const sky = e === 'past' ? eraPastSky(fam) : e === 'good' ? eraGoodSky(fam) : eraBadSky(fam);
      const views = [0, 1, 2].map(v => e === 'past' ? eraPastView(fam, v) : e === 'good' ? eraGoodView(fam, v) : eraBadView(fam, v));
      w = { sky: sky, views: views };
    } else w = BUILD[key]();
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
    const views = assets.views || [assets], last = views.length - 1;
    const vi = Math.max(0, Math.min(last, view | 0));
    const fi = from == null ? vi : Math.max(0, Math.min(last, from | 0));
    const k = t == null ? 1 : Math.max(0, Math.min(1, t));
    const mix = fi === vi ? 0 : k;
    const main = views[fi], alt = views[vi];
    function tile(g, img, speed, y, over) {
      const pw = img.width;
      let x = -mod(offset * speed, pw) - over;
      while (x < W + over) { g.drawImage(img, Math.round(x), y); x += pw; }
    }
    function drawSet(g, v, y, over) {
      if (v.far) tile(g, v.far, 0.3, y, over);
      if (v.near) tile(g, v.near, 0.62, y, over);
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
