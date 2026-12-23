/* 作文用紙の読み取り。用紙の座標はmm、補正後の画像は 10px/mm（約254dpi） ES5 */
var SCAN_K = 10;
var SHEET = { marks: [[10, 10], [200, 10], [200, 287], [10, 287]], qr: [[175, 12], [190, 12], [190, 27], [175, 27]],
  size: [210, 297], title: [19, 28.3, 191, 40], head: [19, 39.2, 191, 52], body: [18, 52.8, 192, 273] };
var YOSE_SHEET = { size: [257, 182], marks: [[10, 10], [247, 10], [247, 172], [10, 172]], qr: [[224, 8], [239, 8], [239, 23], [224, 23]], box: [13.9, 25.4, 243.1, 168.6] };
function toGray(cv) {
  var d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height).data, n = cv.width * cv.height, g = new Uint8Array(n);
  for (var i = 0, j = 0; i < n; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
  return { g: g, w: cv.width, h: cv.height };
}
function shrink(im, max) {
  var k = Math.min(1, max / Math.max(im.w, im.h)), w = Math.round(im.w * k), h = Math.round(im.h * k), o = new Uint8Array(w * h), x, y, X, Y;
  for (y = 0; y < h; y++) {
    var y0 = Math.floor(y / k), y1 = Math.max(y0 + 1, Math.min(im.h, Math.floor((y + 1) / k)));
    for (x = 0; x < w; x++) {
      var x0 = Math.floor(x / k), x1 = Math.max(x0 + 1, Math.min(im.w, Math.floor((x + 1) / k))), s = 0, c = 0;
      for (Y = y0; Y < y1; Y++) for (X = x0; X < x1; X++) { s += im.g[Y * im.w + X]; c++; }
      o[y * w + x] = s / c;
    }
  }
  return { g: o, w: w, h: h, k: k };
}
function readQr(im) {
  var n = im.w * im.h, a = new Uint8ClampedArray(n * 4);
  for (var i = 0; i < n; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = im.g[i]; a[i * 4 + 3] = 255; }
  var q = jsQR(a, im.w, im.h, { inversionAttempts: 'dontInvert' });
  if (!q) return null;
  var m = /^KS1;(R\d+);(\d+)(;N)?$/.exec(q.data), y = /^KS1;(R\d+);Y(\d+);([MF])(\d+)$/.exec(q.data); // Y＝寄せ書き（行事・男女・人数）
  if (!m && !y) return null;
  var l = q.location;
  return { year: (m || y)[1], no: (m || y)[2], num: !!(m && m[3]), yose: y ? { sex: y[3] === 'M' ? '男子' : '女子', n: +y[4] } : null, pts: [l.topLeftCorner, l.topRightCorner, l.bottomRightCorner, l.bottomLeftCorner].map(function (p) { return [p.x / im.k, p.y / im.k]; }) };
}
// 黒くて四角い目印の候補（場所ごとの明るさに合わせて白黒に分ける）
function findSquares(im) {
  var w = im.w, h = im.h, g = im.g, I = new Float64Array((w + 1) * (h + 1)), x, y, i, r = Math.round(Math.min(w, h) / 14);
  for (y = 0; y < h; y++) { var s = 0; for (x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
  var b = new Uint8Array(w * h);
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    var m = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    b[y * w + x] = g[y * w + x] < m * 0.68 ? 1 : 0;
  }
  var st = new Int32Array(w * h), out = [], lo = Math.min(w, h) * 0.006, hi = Math.min(w, h) * 0.045;
  for (i = 0; i < w * h; i++) {
    if (b[i] !== 1) continue;
    var top = 0, area = 0, sx = 0, sy = 0, ax = w, bx = 0, ay = h, by = 0;
    st[top++] = i; b[i] = 2;
    while (top) {
      var p = st[--top], px = p % w, py = (p - px) / w;
      area++; sx += px; sy += py;
      if (px < ax) ax = px; if (px > bx) bx = px; if (py < ay) ay = py; if (py > by) by = py;
      if (px > 0 && b[p - 1] === 1) { b[p - 1] = 2; st[top++] = p - 1; }
      if (px < w - 1 && b[p + 1] === 1) { b[p + 1] = 2; st[top++] = p + 1; }
      if (py > 0 && b[p - w] === 1) { b[p - w] = 2; st[top++] = p - w; }
      if (py < h - 1 && b[p + w] === 1) { b[p + w] = 2; st[top++] = p + w; }
    }
    var bw = bx - ax + 1, bh = by - ay + 1;
    if (bw < lo || bh < lo || bw > hi || bh > hi || bw / bh > 1.7 || bh / bw > 1.7 || area / (bw * bh) < 0.6) continue;
    out.push({ x: (sx / area + 0.5) / im.k, y: (sy / area + 0.5) / im.k, size: Math.sqrt(area) / im.k });
  }
  return out;
}
// ４組の点から射影変換（from → to）を求める
function homography(from, to) {
  var A = [], i, j, k;
  for (i = 0; i < 4; i++) {
    var x = from[i][0], y = from[i][1], X = to[i][0], Y = to[i][1];
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X]); A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
  }
  for (i = 0; i < 8; i++) {
    var p = i; for (j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    var t = A[i]; A[i] = A[p]; A[p] = t;
    if (Math.abs(A[i][i]) < 1e-9) return null;
    for (j = 0; j < 8; j++) if (j !== i) { var f = A[j][i] / A[i][i]; for (k = i; k < 9; k++) A[j][k] -= f * A[i][k]; }
  }
  var H = []; for (i = 0; i < 8; i++) H.push(A[i][8] / A[i][i]); H.push(1);
  return H;
}
function apply(H, x, y) { var d = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; }
// 二次元コードの位置から目印のありそうな場所を出し、コードの位置がいちばん合う４つの組を選ぶ
function matchMarks(sq, qr, S) {
  var qx = (S.qr[0][0] + S.qr[2][0]) / 2, qy = (S.qr[0][1] + S.qr[2][1]) / 2, c = [0, 0], i, j, cand = [], best = null, be = 1e9;
  for (i = 0; i < 4; i++) { c[0] += qr.pts[i][0] / 4; c[1] += qr.pts[i][1] / 4; }
  var ux = [(qr.pts[1][0] - qr.pts[0][0] + qr.pts[2][0] - qr.pts[3][0]) / 30, (qr.pts[1][1] - qr.pts[0][1] + qr.pts[2][1] - qr.pts[3][1]) / 30];
  var uy = [(qr.pts[3][0] - qr.pts[0][0] + qr.pts[2][0] - qr.pts[1][0]) / 30, (qr.pts[3][1] - qr.pts[0][1] + qr.pts[2][1] - qr.pts[1][1]) / 30];
  var ppm = (Math.hypot(ux[0], ux[1]) + Math.hypot(uy[0], uy[1])) / 2;
  for (i = 0; i < 4; i++) {
    var dx = S.marks[i][0] - qx, dy = S.marks[i][1] - qy, ex = c[0] + ux[0] * dx + uy[0] * dy, ey = c[1] + ux[1] * dx + uy[1] * dy, far = Math.hypot(dx, dy), l = [];
    for (j = 0; j < sq.length; j++) {
      var r = sq[j].size / (4 * ppm), dist = Math.hypot(sq[j].x - ex, sq[j].y - ey) / ppm;
      if (r > 0.45 && r < 2 && dist < 5 + far * 0.45) l.push({ s: sq[j], d: dist });
    }
    l.sort(function (p, q) { return p.d - q.d; });
    if (!l.length) return null;
    cand.push(l.slice(0, 7));
  }
  for (var a = 0; a < cand[0].length; a++) for (var b = 0; b < cand[1].length; b++) for (var e = 0; e < cand[2].length; e++) for (var f = 0; f < cand[3].length; f++) {
    var p = [cand[0][a].s, cand[1][b].s, cand[2][e].s, cand[3][f].s];
    if (p[0] === p[1] || p[0] === p[2] || p[0] === p[3] || p[1] === p[2] || p[1] === p[3] || p[2] === p[3]) continue;
    var pt = p.map(function (s) { return [s.x, s.y]; }), H = homography(S.marks, pt), er = 0;
    if (!H) continue;
    for (j = 0; j < 4; j++) { var t = apply(H, S.qr[j][0], S.qr[j][1]); er = Math.max(er, Math.hypot(t[0] - qr.pts[j][0], t[1] - qr.pts[j][1]) / ppm); }
    if (er < be) { be = er; best = pt; }
  }
  return be < 1.2 ? best : null;
}
// 二次元コードが読めないとき：四隅にいちばん近い候補を使う
function cornerMarks(sq, w, h) {
  var C = [[0, 0], [w, 0], [w, h], [0, h]], res = [];
  for (var i = 0; i < 4; i++) {
    var best = null, bd = 1e9;
    for (var j = 0; j < sq.length; j++) { var d = Math.hypot(sq[j].x - C[i][0], sq[j].y - C[i][1]); if (d < bd) { bd = d; best = sq[j]; } }
    if (!best || res.indexOf(best) >= 0) return null;
    res.push(best);
  }
  var a = res.map(function (s) { return s.size; }), mx = Math.max.apply(null, a), mn = Math.min.apply(null, a);
  if (mx / mn > 1.7) return null;
  var top = Math.hypot(res[1].x - res[0].x, res[1].y - res[0].y), side = Math.hypot(res[3].x - res[0].x, res[3].y - res[0].y), q = side / top;
  if (!((q > 1.1 && q < 1.95) || (q > 0.5 && q < 0.92))) return null;
  var p = res.map(function (s) { return [s.x, s.y]; });
  return q < 1 ? [p[1], p[2], p[3], p[0]] : p;
}
// 用紙全体をまっすぐな画像にする（pts＝左上・右上・右下・左下の目印の中心）
function warpSheet(im, pts, S) {
  var W = S.size[0] * SCAN_K, H = S.size[1] * SCAN_K, M = homography(S.marks.map(function (p) { return [p[0] * SCAN_K, p[1] * SCAN_K]; }), pts), o = new Uint8Array(W * H), g = im.g, w = im.w, h = im.h, i = 0;
  if (!M) return null;
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++, i++) {
    var d = M[6] * x + M[7] * y + 1, sx = (M[0] * x + M[1] * y + M[2]) / d, sy = (M[3] * x + M[4] * y + M[5]) / d, a = Math.floor(sx), b = Math.floor(sy);
    if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) { o[i] = 255; continue; }
    var fx = sx - a, fy = sy - b, p = b * w + a;
    o[i] = (g[p] * (1 - fx) + g[p + 1] * fx) * (1 - fy) + (g[p + w] * (1 - fx) + g[p + w + 1] * fx) * fy;
  }
  return { g: o, w: W, h: H, k: 1 };
}
function turn180(im) { var n = im.g.length, o = new Uint8Array(n); for (var i = 0; i < n; i++) o[n - 1 - i] = im.g[i]; return { g: o, w: im.w, h: im.h, k: im.k }; }
// 紙の明るさを場所ごとに調べる（影や黄ばみを消すため）
function paperLight(im) {
  var B = 30, gw = Math.ceil(im.w / B), gh = Math.ceil(im.h / B), a = new Float32Array(gw * gh), x, y, i;
  for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) {
    var hist = new Uint16Array(256), n = 0;
    for (var Y = y * B; Y < Math.min(im.h, (y + 1) * B); Y += 2) for (var X = x * B; X < Math.min(im.w, (x + 1) * B); X += 2) { hist[im.g[Y * im.w + X]]++; n++; }
    var c = 0, v = 255; for (; v > 0; v--) { c += hist[v]; if (c > n * 0.25) break; }
    a[y * gw + x] = Math.max(v, 40);
  }
  for (var t = 0; t < 2; t++) { // ならす
    var s = new Float32Array(a.length);
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) {
      var m = []; for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < gw && y + dy >= 0 && y + dy < gh) m.push(a[(y + dy) * gw + x + dx]);
      m.sort(function (p, q) { return p - q; }); s[y * gw + x] = m[Math.floor(m.length * 0.6)];
    }
    a = s;
  }
  return function (px, py) {
    var fx = Math.max(0, Math.min(gw - 1.001, px / B - 0.5)), fy = Math.max(0, Math.min(gh - 1.001, py / B - 0.5)), ix = Math.floor(fx), iy = Math.floor(fy); fx -= ix; fy -= iy;
    var p = iy * gw + ix, r = ix + 1 < gw ? 1 : 0, q = iy + 1 < gh ? gw : 0;
    return (a[p] * (1 - fx) + a[p + r] * fx) * (1 - fy) + (a[p + q] * (1 - fx) + a[p + q + r] * fx) * fy;
  };
}
// 紙に対する暗さ（0〜1）にする
function flatten(im) {
  var L = paperLight(im), o = new Float32Array(im.g.length), i = 0;
  for (var y = 0; y < im.h; y++) for (var x = 0; x < im.w; x++, i++) o[i] = Math.min(1, im.g[i] / L(x, y));
  return o;
}
// 手書きの濃さと量を、罫線を避けて調べる
function inkStats(r, w) {
  var K = SCAN_K, hist = new Uint32Array(101), n = 0, all = 0, c = 0, v;
  for (var ln = 0; ln < 26; ln++) for (var y = Math.round((82 + ln * 7.3 + 1) * K); y < (82 + (ln + 1) * 7.3 - 1) * K; y += 2) for (var x = 22 * K; x < 188 * K; x += 2) {
    all++; var t = r[y * w + x]; if (t < 0.9) { hist[Math.floor(t * 100)]++; n++; }
  }
  for (v = 0; v < 100; v++) { c += hist[v]; if (c >= n * 0.35) break; }
  return { amount: n / all, dark: n > 200 ? v / 100 : 0.5 };
}
// 寄せ書きの用紙（B5横）：12人は５×３、８人は３×３のマス。２段目の真ん中は戦績
function yoseStats(r, w, n) {
  var K = SCAN_K, c = n === 12 ? 5 : 3, cw = 228 / c, ch = 142 / 3, hd = n === 12 ? 11 : 7, p = (ch - hd) / 6, hist = new Uint32Array(101), k = 0, sum = 0, v, blank = 0;
  for (var a = 0; a < 3; a++) for (var b = 0; b < c; b++) {
    if (a === 1 && b > 0 && b < c - 1) continue;
    var all = 0, ink = 0, x0 = 14.5 + b * cw + 1.5, y0 = 26 + a * ch + hd;
    for (var ln = 0; ln < 6; ln++) for (var y = Math.round((y0 + ln * p + 1) * K); y < (y0 + (ln + 1) * p - 1) * K; y += 2) for (var x = Math.round(x0 * K); x < (x0 + cw - 3) * K; x += 2) { var t = r[y * w + x]; all++; if (t < 0.9) { hist[Math.floor(t * 100)]++; ink++; } }
    k += ink; if (ink / all < 0.004) blank++;
  }
  for (v = 0; v < 100; v++) { sum += hist[v]; if (sum >= k * 0.35) break; }
  return { dark: k > 200 ? v / 100 : 0.5, blank: blank };
}
// 塗りつぶしたナンバーを読む。だ円の中の黒さを24個で比べ、１つだけ目立つものを選ぶ
function readMarks(r, w) {
  var K = SCAN_K, l = [], s, i, x, y;
  for (s = 0; s < 2; s++) for (i = 0; i < 12; i++) {
    var cx = (113 + 5.1 * i) * K, cy = (s ? 25 : 19.2) * K, sum = 0, n = 0;
    for (y = -17; y <= 17; y++) for (x = -14; x <= 14; x++) if ((x * x) / 196 + (y * y) / 289 <= 1) { sum += 1 - r[Math.round(cy + y) * w + Math.round(cx + x)]; n++; }
    l.push({ sex: s ? '女子' : '男子', num: i + 1, v: sum / n });
  }
  var v = l.map(function (m) { return m.v; }).sort(function (a, b) { return a - b; }), base = v[11];
  l.sort(function (a, b) { return b.v - a.v; });
  var a = l[0].v - base, b = l[1].v - base;
  if (a < 0.1) return { state: 'none' };
  if (b > 0.09 && b > a * 0.5) return { state: 'many' };
  return { state: 'ok', sex: l[0].sex, num: l[0].num };
}
function cutOut(r, w, box, core) {
  var K = SCAN_K, x0 = Math.round(box[0] * K), y0 = Math.round(box[1] * K), cw = Math.round((box[2] - box[0]) * K), ch = Math.round((box[3] - box[1]) * K);
  var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  var ctx = cv.getContext('2d'), id = ctx.createImageData(cw, ch), d = id.data, j = 0, white = 0.94;
  for (var y = 0; y < ch; y++) for (var x = 0; x < cw; x++, j += 4) {
    var t = (white - r[(y0 + y) * w + x0 + x]) / (white - core); t = t <= 0 ? 0 : (t >= 1 ? 1 : Math.pow(t, 0.8));
    d[j] = d[j + 1] = d[j + 2] = 255 - 225 * t; d[j + 3] = 255;
  }
  ctx.putImageData(id, 0, 0);
  return cv;
}
function small(cv, w) { var o = document.createElement('canvas'); o.width = w; o.height = Math.round(cv.height * w / cv.width); var c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, o.width, o.height); return o; }
function jpg(cv, q) { return cv.toDataURL('image/jpeg', q); }

// 両面スキャンの裏など、何も書かれていないページか（端の影は見ない）
function blankPage(canvas) {
  var im = shrink(toGray(canvas), 700), h = new Uint32Array(256), n = 0, c = 0, v, x, y, mx = Math.round(im.w * 0.05), my = Math.round(im.h * 0.05);
  for (y = my; y < im.h - my; y++) for (x = mx; x < im.w - mx; x++) { h[im.g[y * im.w + x]]++; n++; }
  for (v = 0; v < 256; v++) { c += h[v]; if (c >= n / 2) break; }
  var dark = 0, i; for (i = 0; i < v * 0.82; i++) dark += h[i];
  return v > 120 && dark / n < 0.0015;
}
// １枚を読む。marks を渡すと、手で合わせた四隅を使う
function readSheet(canvas, marks) {
  var im = toGray(canvas), sq = null, qr = readQr(shrink(im, 1800)) || readQr(shrink(im, 1100)) || (Math.max(im.w, im.h) > 2300 ? readQr(shrink(im, 2600)) : null), pts = marks || null, S = qr && qr.yose ? YOSE_SHEET : SHEET;
  if (!pts) {
    sq = findSquares(shrink(im, 1500));
    if (qr) pts = matchMarks(sq, qr, S);
    if (!pts && !qr) pts = cornerMarks(sq, im.w, im.h);
  }
  if (!pts) return { ok: false, qr: qr, reason: '四隅の黒い目印が見つかりません' };
  var sh = warpSheet(im, pts, S);
  if (!sh) return { ok: false, qr: qr, reason: '用紙の形を読み取れません' };
  if (!qr) { // まっすぐにしてから、もう一度コードを読む
    qr = readQr(shrink(sh, 1800));
    if (!qr) { var t = turn180(sh), q2 = readQr(shrink(t, 1800)); if (q2) { sh = t; qr = q2; } }
    if (qr && qr.yose) return { ok: false, qr: null, reason: '寄せ書きの二次元コードがはっきり写っていません。撮り直してください' };
  }
  if (qr && qr.yose) {
    var f = flatten(sh), st = yoseStats(f, sh.w, qr.yose.n), wn = [];
    if (st.blank) wn.push(st.blank === (qr.yose.n) ? '何も書かれていません' : '書かれていないマスが' + String(st.blank).replace(/\d/g, function (d) { return '０１２３４５６７８９'.charAt(+d); }) + 'つあります');
    if (st.dark > 0.74) wn.push('字がかなり薄いです');
    var pg = cutOut(f, sh.w, S.box, Math.max(0.12, Math.min(0.8, st.dark)));
    return { ok: true, qr: qr, yose: qr.yose, warn: wn, page: jpg(pg, 0.82), thumb: jpg(small(pg, 420), 0.75) };
  }
  var r = flatten(sh), ink = inkStats(r, sh.w), core = Math.max(0.12, Math.min(0.8, ink.dark)), warn = [];
  if (ink.amount < 0.004) warn.push('作文が書かれていません');
  else if (ink.dark > 0.74) warn.push('字がかなり薄いです');
  var body = cutOut(r, sh.w, SHEET.body, core);
  return { ok: true, qr: qr, mark: qr && qr.num ? readMarks(r, sh.w) : null, warn: warn, ink: ink, body: jpg(body, 0.78), title: jpg(cutOut(r, sh.w, SHEET.title, core), 0.8), head: jpg(cutOut(r, sh.w, SHEET.head, core), 0.8), thumb: jpg(small(body, 420), 0.75) };
}
