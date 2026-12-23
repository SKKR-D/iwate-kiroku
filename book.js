/* 冊子を組む ES5
   材料（名簿・作文・結果・写真・通信・文字）から、ページの並び・ページ番号・目次をそのつど作り直す */
var B = null, BP = [], ROOT = null, IMG = {}, BSEL = '', FONT_OK = false;
var FONTS = 'https://fonts.googleapis.com/css2?family=BIZ+UDGothic:wght@400;700&text=%EF%BC%90%EF%BC%91%EF%BC%92%EF%BC%93%EF%BC%94%EF%BC%95%EF%BC%96%EF%BC%97%EF%BC%98%EF%BC%99&display=block';
var FONTS2 = 'https://fonts.googleapis.com/css2?family=BIZ+UDPGothic:wght@400;700&family=BIZ+UDPMincho:wght@400;700&display=block';
var BSTYLE = typeof BOOK_CSS === 'undefined' ? 'book.css?v=1223c' : BOOK_CSS;

function loadBook(force) {
  if (B && !force) return Promise.resolve();
  if (!document.getElementById('bkfont')) { var a = document.createElement('link'), b = document.createElement('link'); a.id = 'bkfont'; a.rel = b.rel = 'stylesheet'; a.href = FONTS; b.href = FONTS2; document.head.appendChild(a); document.head.appendChild(b); }
  return api('bookData').then(function (r) { B = r; B.pages = {}; });
}
function item(k) { return (B.items[k] && B.items[k].data) || {}; }
function evBook(e) { var x = item('行事')[e.id] || {}; return { over: x.over || '', title: x.title || e.name, place: x.place || e.place, join: x.join || '', scene: x.scene === 'あり', f1: x.f1 || '', f2: x.f2 || '', f3: x.f3 || '', f4: x.f4 || '' }; }
function br(s) { return esc(s).replace(/\n/g, '<br>'); }
function zall(s) { return String(s).replace(/(^|[^0-9])([0-9])(?![0-9])/g, function (m, a, b) { return a + zen(b); }); }

/* ================= 部品 ================= */
function bsc(a, b) { return '<span class="sc' + (a > b ? ' w' : '') + '"><i' + (a > b ? ' class="c"' : '') + '>' + a + '</i><b>－</b><i' + (b > a ? ' class="c"' : '') + '>' + b + '</i></span>'; }
function bh(t, s) { return '<h2>' + t + (s ? '<small>' + s + '</small>' : '') + '</h2>'; }
function yet(t, h) { return '<div class="no-yet" style="height:' + h + 'mm">' + esc(t) + '</div>'; }
function fullName(id) { var p = pl(id); return p ? p.name.replace(/[\s　]/g, '') : '？'; }
function bookPair(a, full) {
  if (!full && a && a.length === 2) { var x = a.map(function (i) { return callName(i).split('（')[0]; }); if (x[0] === x[1]) return x.join('・'); } // 同じ姓どうしのペアは、名の頭文字を省く
  return (a || []).map(full ? fullName : callName).join('・');
}
function gLine(g) { return '<tr class="' + (g.a > g.b ? 'win' : '') + '"><td>' + bsc(g.a, g.b) + '</td><td>' + (g.op ? esc(g.op) : '（相手未入力）') + (g.club ? '<span>' + esc(g.club) + '</span>' : '') + '</td></tr>'; }
function soloCard(r, full) {
  var d = r.data, h = '', cur = null, run = [], out = '';
  var flush = function () { if (!run.length) return; var x = tally(run); out += (cur ? '<h5>' + esc(cur) + (run.length > 1 ? '　<b>' + zen(x[0]) + '勝' + zen(x[1]) + '敗</b>' : '') + '</h5>' : '') + '<table class="gm">' + run.map(gLine).join('') + '</table>'; run = []; };
  d.games.forEach(function (g) { if ((g.st || '') !== cur) { flush(); cur = g.st || ''; } run.push(g); }); flush();
  var pz = /位|優勝|ベスト/.test(d.rank || '') && !/予選|リーグ/.test(d.rank); // 入賞などは目立たせる
  h = '<div class="card"><h4>' + esc(bookPair(d.p, full)) + (d.rank ? (pz ? '<em>' + esc(d.rank) + '</em>' : '<small style="margin-left:auto">' + esc(d.rank) + '</small>') : '') + '</h4>' + out + '</div>';
  return h;
}
function teamCard(r, full) {
  var d = r.data, x = tally(d.games);
  return '<div class="mt"><h4>' + (d.stage && !/リーグ/.test(d.stage) ? esc(d.stage) + '　' : '対 ') + '<span>' + esc(d.opp) + '</span>' + bsc(x[0], x[1]) + '</h4><table class="gm t3">' + d.games.map(function (g) { return '<tr class="' + (g.a > g.b ? 'win' : '') + '"><td' + (bookPair(g.p, full).length > (full ? 10 : 7) ? ' class="ln"' : '') + '>' + esc(bookPair(g.p, full)) + '</td><td>' + bsc(g.a, g.b) + '</td><td>' + (g.op ? esc(g.op) : '（相手未入力）') + (g.club ? '<span>' + esc(g.club) + '</span>' : '') + '</td></tr>'; }).join('') + '</table></div>';
}
// 結果を「見出し＋並べる物」の組にする
function resultGroups(e, sex, both) {
  var rs = resultsOf(e.id, sex), full = e.id === 'K09', teams = {}, order = [], g = [], pre = both ? sex + '　' : '';
  rs.forEach(function (r) { if (r.kind === '団体') { if (!teams[r.data.team]) { teams[r.data.team] = []; order.push(r.data.team); } teams[r.data.team].push(r); } });
  var tl = typeof TEAMS === 'undefined' ? null : TEAMS[e.id]; if (tl) order.sort(function (a, b) { return (tl.indexOf(a) + 9) % 9 - (tl.indexOf(b) + 9) % 9; }); // ブルー、レッドの順
  var solo = rs.filter(function (r) { return r.kind === '個人'; }), S = solo.filter(function (r) { return r.data.p.length < 2; }), W = solo.filter(function (r) { return r.data.p.length > 1; });
  var team = function () { order.forEach(function (t) {
    var w = 0, l = 0, gw = 0, gl = 0, k = rs.filter(function (r) { return r.kind === '成績' && r.data.team === t; })[0];
    teams[t].forEach(function (r) { var x = tally(r.data.games); if (x[0] > x[1]) w++; else if (x[1] > x[0]) l++; gw += x[0]; gl += x[1]; });
    g.push({ bar: '<b>' + pre + (order.length > 1 || !both ? esc(t) : '団体戦') + '</b><span>' + zen(w) + '勝' + zen(l) + '敗</span><small>試合数では' + zen(gw) + '勝' + zen(gl) + '敗（勝率' + (100 * gw / Math.max(1, gw + gl)).toFixed(1) + '％）</small>' + (k && k.data.rank ? '<em>' + esc(k.data.rank) + '</em>' : ''), cls: full ? 'mts one' : 'mts', items: teams[t].map(function (r) { return teamCard(r, full); }) });
  }); };
  var one = function () { [[W, W.length && S.length ? '個人戦　ダブルス' : '個人戦'], [S, '個人戦　シングルス']].forEach(function (x) { if (x[0].length) g.push({ bar: '<b>' + pre + x[1] + '</b>', cls: 'cards', items: x[0].map(function (r) { return soloCard(r, full); }) }); }); };
  if (e.id === 'K02') { one(); team(); } else { team(); one(); }
  return g;
}

/* ================= あふれないように分ける（実際に置いて高さを測る） ================= */
var RULER = null;
function ruler(cls) {
  if (!RULER) { var h = document.createElement('div'); h.style.cssText = 'position:absolute;left:-9999px;top:0;width:210mm;visibility:hidden'; h.setAttribute('aria-hidden', 'true'); document.body.appendChild(h); var r = h.attachShadow({ mode: 'open' }); r.innerHTML = '<link rel="stylesheet" href="' + BSTYLE + '"><div id="r"></div>'; RULER = r; }
  RULER.getElementById('r').innerHTML = '<section class="page recto ' + (cls || '') + '"><div class="body" style="bottom:auto"></div></section>';
  return RULER.querySelector('.body');
}
function styleReady() { ruler(); var l = RULER.querySelector('link'); return new Promise(function (ok) { if (l.sheet) ok(); else { l.onload = ok; l.onerror = ok; } }); }
var MM = 96 / 25.4, ROOM = 259;
function flow(head, groups) {
  var pages = [], b = ruler(), sec = null, gi, i, placed;
  var fresh = function () { b.innerHTML = head(pages.length); };
  var over = function () { return b.getBoundingClientRect().height > ROOM * MM; };
  var close = function () { pages.push(b.innerHTML); fresh(); };
  fresh();
  for (gi = 0; gi < groups.length; gi++) {
    var g = groups[gi], open = function (more) { var w = document.createElement('div'); w.innerHTML = (g.bar ? '<div class="bar">' + (more ? g.bar.replace('</b>', '（つづき）</b>') : g.bar) + '</div>' : '') + '<div class="' + g.cls + '" style="margin-bottom:6mm"></div>'; b.appendChild(w); sec = w; return w.lastChild; };
    var box = open(false); placed = 0;
    for (i = 0; i < g.items.length; i++) {
      var t = document.createElement('div'); t.innerHTML = g.items[i]; var el = t.firstChild; box.appendChild(el);
      if (over() && (placed || b.children.length > 2)) { // このページに置く物がほかにあれば、次のページへ送る
        box.removeChild(el); if (!placed) b.removeChild(sec);
        close(); box = open(placed > 0); box.appendChild(el);
      }
      placed++;
    }
  }
  pages.push(b.innerHTML);
  return pages;
}
// １ページに収まらないときは、収まる大きさまで縮める
function fit(html) {
  var b = ruler(), k = 1, h, i;
  for (i = 0; i < 5; i++) { b.innerHTML = '<div style="zoom:' + k.toFixed(3) + '">' + html + '</div>'; h = b.getBoundingClientRect().height; if (h <= ROOM * MM) break; k *= Math.max(0.6, ROOM * MM / h * 0.995); }
  return k === 1 ? html : b.innerHTML;
}
function flowTable(head, th, rows) {
  var pages = [], b = ruler(), i, open = function () { b.innerHTML = head(pages.length) + '<table class="rek">' + th + '</table>'; return b.querySelector('tbody') || b.querySelector('table'); }, tb = open(), n = 0;
  for (i = 0; i < rows.length; i++) {
    tb.insertAdjacentHTML('beforeend', rows[i]); n++;
    if (b.getBoundingClientRect().height > ROOM * MM && n > 1) { tb.removeChild(tb.lastElementChild); pages.push(b.innerHTML); tb = open(); tb.insertAdjacentHTML('beforeend', rows[i]); n = 1; }
  }
  pages.push(b.innerHTML); return pages;
}

/* ================= ページの並び ================= */
function plan() {
  var P = [], T = [], todo = [], n = 0;
  var add = function (o) { n++; o.no = n; P.push(o); return o; };
  var toc = function (t, lv, from, to) { T.push({ t: t, lv: lv, a: from, b: to }); };
  var even = function (why) { if (n % 2 === 0) { add({ html: '', cls: 'blank', key: 'blank' }); todo.push({ t: zen(n) + 'ページが白いページになります', s: why + 'を見開きの左から始めるためです。写真を足すなどして埋めることもできます。' }); } };
  var tocPage = add({ cls: 'tocp', key: 'toc' });
  add({ html: fit(rosterPage()), go: "editBook('選手団')" }); toc('岩手県代表選手団', 0, n, n);
  var walk = add({ go: "editBook('日程')" }); toc((item('表紙').num || '') + (item('表紙').rest || '日間のあゆみ'), 0, n, n);
  var first = {}, pracNo = 0, sexes2 = ['男子', '女子'];
  D.events.forEach(function (e) {
    var x = evBook(e), ch = e.name.replace('選抜練習試合', ''), pk = D.picks[e.id] || { cover: [], scene: [] }, past = e.end < D.today, from, sexes = ['男子', '女子'];
    if (e.id === 'K09') { 
      var pp = pracPages(), k0 = n + 1, ex = YOSE.filter(function (y) { return y.start; }), any = pp.length || ex.some(function (y) { return hasIn(y.id); });
      if (any) toc('練習会', 2, k0, k0);
      pp.forEach(function (h, i) { add({ html: h, chip: '練習会' }); if (!i) pracNo = n; }); if (pracNo) toc('練習試合の記録', 1, pracNo, n);
      ex.forEach(function (y) { var a = n + 1; if (hasIn(y.id)) add({ cls: 'yo', chip: '練習会', html: yosePage(y.id, y.name), go: "nav('essay')" }); if (n >= a) { first['P' + y.start] = a; toc(y.name + '　寄せ書き', 1, a, n); } });
      even('都道府県対抗'); }
    add({ ch: ch, cls: 'doorp', ev: e.id, html: doorPage(e, x, pk.cover), go: "nav('photo','" + e.id + "')", gal: true }); first[e.id] = from = n;
    var scene = pk.scene.length || x.scene, start = T.length;
    if (scene && e.id === 'K09') add({ ch: ch, ev: e.id, html: scenePage(e, x, pk.scene, true), go: "nav('photo','K09')" });
    toc(e.name, 2, from, n);
    if (scene && e.id !== 'K09') { add({ ch: ch, ev: e.id, html: scenePage(e, x, pk.scene), go: "nav('photo','" + e.id + "')" }); toc('大会の様子', 1, n, n); }
    var g = sexes.map(function (s) { return resultGroups(e, s, false); }), gb = resultGroups(e, '男子', true).concat(resultGroups(e, '女子', true));
    var goR = function (s) { return "nav('result','" + e.id + "','" + s + "')"; }, joint = null;
    if (!gb.length) joint = [bh(esc(x.title.replace(/\n/g, '')) + '　結果') + yet('結果がまだ入っていません', 120)];
    else if (g[0].length && g[1].length || past) { joint = flow(function () { return bh(esc(x.title.replace(/\n/g, '')) + '　結果'); }, gb); if (joint.length > 1) joint = null; }
    if (joint) { add({ ch: ch, ev: e.id, html: joint[0], go: goR(V.sex) }); toc('男子・女子　結果', 1, n, n); }
    sexes.forEach(function (s, i) {
      if (!joint) {
        var ps = g[i].length ? flow(function () { return bh(s + '　結果', esc(x.title.replace(/\n/g, ''))); }, g[i]) : [bh(s + '　結果', esc(e.name)) + yet('結果がまだ入っていません', 120)], a = n + 1;
        ps.forEach(function (h) { add({ ch: ch, ev: e.id, html: h, go: goR(s) }); }); toc(s + '　結果', 1, a, n);
      }
      var m = members(e, s), b = n + 1, none = 0;
      m.forEach(function (p) { var c = essayOf(e.id, p.id); if (!c) none++; add({ ch: ch, cls: 'es', ev: e.id, html: essayPage(e, p, c), go: c ? "openEssay('" + c.id + "')" : goE(e.id, s) }); });
      if (m.length) toc(s + '　' + e.title, 1, b, n);
      if (none) todo.push({ t: e.name + '　' + s + 'の作文　あと' + zen(none) + '人', go: goE(e.id, s), late: past });
      var blank = 0; resultsOf(e.id, s).forEach(function (r) { (r.data.games || []).forEach(function (q) { if (!q.op) blank++; }); });
      if (!resultsOf(e.id, s).length) todo.push({ t: e.name + '　' + s + 'の結果', go: goR(s), late: past }); else if (blank) todo.push({ t: e.name + '　' + s + 'の結果で、相手の名前がない試合　' + zen(blank) + '試合', go: goR(s), late: true });
      if (e.target === 'Ａ' && !teamsSet(s) && !todo.some(function (q) { return q.k === 'ab' + s; })) todo.push({ k: 'ab' + s, t: s + 'のＡ・Ｂ', s: '決まるまでは、全員分のページを数えています。', go: "nav('roster','','" + s + "')" });
    });
    if (hasIn(e.id)) { add({ ch: ch, cls: 'yo', ev: e.id, html: yosePage(e.id, e.name), go: "nav('essay')" }); toc('寄せ書き', 1, n, n); }
    if (!pk.cover.length) todo.push({ t: e.name + '　最初のページの写真', go: "nav('photo','" + e.id + "')", late: past });
    if (scene && !pk.scene.length) todo.push({ t: e.name + '　様子の写真', go: "nav('photo','" + e.id + "')", late: past });
  });
  even('歴代結果');
  ['男子', '女子'].forEach(function (s) { var a = n + 1; recordPages(s).forEach(function (h) { add({ ch: '資料', html: h, go: "editBook('歴代" + s + "')" }); }); toc('岩手県選抜　歴代結果（' + s + '）', 3, a, n); });
  if (B.tsushin.length) {
    even('選抜通信'); var a0 = n + 1;
    B.tsushin.forEach(function (t) { for (var i = 0; i < (B.pages[t.id] || 2); i++) add({ ch: '資料', cls: 'tsu', html: '<div class="pg-ts" data-ts="' + t.id + '" data-n="' + i + '">' + yet('選抜通信　第' + zen(t.no) + '号', 230).replace('style="', 'style="width:100%;') + '</div>' }); });
    var l = B.tsushin[0].no, r = B.tsushin[B.tsushin.length - 1].no; toc('選抜通信　第' + zen(l) + '号' + (r !== l ? '～第' + zen(r) + '号' : ''), 3, a0, n);
  }
  var sp = sponsorPages(), sa = n + 1; sp.forEach(function (h) { add({ ch: '資料', html: h, go: "editBook('協賛')" }); });
  (item('協賛').rows || []).forEach(function (r) { if (r[0] && !(r[4] && B.inserts.indexOf('AD' + r[4]) >= 0)) todo.push({ t: r[0] + 'のロゴ・広告の画像', s: '協賛企業のページに入ります。', go: "editBook('協賛')" }); });
  if (sp.length) toc(item('協賛').title || '協賛企業のご紹介', 3, sa, n); else todo.push({ t: '協賛企業の紹介・広告', s: '会社を入れると、最後にページができます。', go: "editBook('協賛')" });
  if (item('結び').text) add({ cls: 'lastp', html: '<div class="last">' + esc(item('結び').text) + '</div>', go: "editBook('結び')" });
  tocPage.html = fit('<h1 class="toch">目次</h1><ol class="toc">' + T.map(function (t) { return '<li class="' + ['l0', 'l1', 'l2', 'l0'][t.lv] + '"><span>' + esc(t.t) + '</span><i></i><b>' + zen(t.a) + (t.b > t.a ? '～' + zen(t.b) : '') + '</b></li>'; }).join('') + '</ol>');
  (B.practice || []).forEach(function (t) { if (pracNo && !first['P' + t.start]) first['P' + t.start] = pracNo; });
  var late = 0; YOSE.forEach(function (y) { var no = sexes2.filter(function (s) { return B.inserts.indexOf(y.id + s) < 0; }); late += no.length; if (no.length) todo.push({ t: y.name + '　寄せ書き（' + no.join('・') + '）', s: no.length > 1 ? '入れると、１ページ増えます。' : '冊子のページの半分が空いています。', go: "nav('essay')", late: (y.end || (ev(y.id) || {}).end || '9') < D.today }); });
  var noClub = 0; (B.practice || []).forEach(function (t) { ['男子', '女子'].forEach(function (s) { t.rec[s].forEach(function (q) { if (!q.club) noClub += q.w + q.l + q.s; }); }); });
  if (noClub) todo.push({ t: '練習試合の記録で、相手のチーム名がない試合　' + zen(noClub) + '試合', s: 'スコアシステムで相手の選手の所属を入れると、ここも変わります。', late: true });
  if (B.practiceErr) todo.push({ t: '練習試合の記録を読めませんでした', s: 'スコアシステムにつながりませんでした。画面を開き直してください。', late: true });
  walk.html = fit(walkPage(first));
  if (n % 2) todo.push({ t: '全体が' + zen(n) + 'ページ（奇数）です', s: '製本では、最後に白いページが１枚入ります。' });
  BP = P; B.todo = todo; B.ch = []; B.chips = []; P.forEach(function (p) { if (p.ch && !B.ch.some(function (c) { return c.ch === p.ch; })) B.ch.push({ ch: p.ch, no: p.no }); var c = p.chip || p.ch; if (c && !B.chips.some(function (q) { return q.ch === c; })) B.chips.push({ ch: c, no: p.no }); });
  return P;
}
function hasIn(id) { return B.inserts.indexOf(id + '男子') >= 0 || B.inserts.indexOf(id + '女子') >= 0; }
// B5横の寄せ書きを、上に男子・下に女子で１ページに（B4縦をA4縦に縮めた大きさ）
function yosePage(id, nm) { return bh('寄せ書き', esc(nm)) + ['男子', '女子'].map(function (s) { return '<div class="yh"' + (B.inserts.indexOf(id + s) >= 0 ? ' data-yo="' + id + s + '">' + yet('読み込み中', 112) : '>' + yet(s + 'の寄せ書きがまだ入っていません', 112)) + '</div>'; }).join(''); }
function goE(e, s) { return "nav('essay','" + e + "','" + s + "')"; }

/* ================= それぞれのページ ================= */
function rosterPage() {
  var x = item('選手団'), tr = function (r) { return '<tr><th>' + esc(r[0]) + '</th><td class="nm">' + esc(r[1]) + '</td><td class="af">' + esc(r[2]) + '</td>' + (r.length > 3 ? '<td class="gr">' + esc(r[3]) + '</td>' : '') + '</tr>'; };
  var side = function (s, st) { var m = members({ target: 'Ａ', id: '' }, s); return '<div><h3>' + s + '</h3><table class="ros">' + (st || []).map(function (r) { return tr([r[0], r[1], r[2], '']); }).join('') + m.map(function (p, i) { return tr(['選手', p.name, p.team, p.grade + '年']).replace('<tr>', i ? '<tr>' : '<tr class="sep">'); }).join('') + '</table></div>'; };
  return bh('岩手県代表選手団', '<span style="font-size:8.5pt">' + esc(x.sub || '') + '</span>') + '<table class="ros all">' + (x.all || []).map(function (r) { return tr(r.slice(0, 3)); }).join('') + '</table><div class="two">' + side('男子', x.m) + side('女子', x.f) + '</div>' + ((x.days || []).length ? '<h3>大会日程</h3><table class="ros day">' + x.days.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>' : '');
}
function ymd(s) { var m = /^(\d{4})\/(\d+)\/(\d+)$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
function walkPage(first) {
  var W = '日月火水木金土', rows = item('日程').rows || [], mark = {}, mon = [], h, c = item('表紙'), lo = null, hi = null;
  rows.forEach(function (r) { var a = ymd(r[0]), b = ymd(r[1]) || a; if (!a) return; if (!lo || a < lo) lo = a; if (!hi || b > hi) hi = b; for (var d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) mark[d.getFullYear() + '/' + d.getMonth() + '/' + d.getDate()] = r[6] === '練習会' ? 'p' : 'e'; });
  if (lo) for (var y = lo.getFullYear(), m = lo.getMonth(); (y < hi.getFullYear() || (y === hi.getFullYear() && m <= hi.getMonth())) && mon.length < 6; m++) { if (m > 11) { m = 0; y++; } mon.push([y, m]); }
  h = bh(esc((c.num || '') + (c.rest || '日間のあゆみ')), '<span style="font-size:8.5pt">' + esc(c.term || '') + '</span>') + '<div class="cals" style="grid-template-columns:repeat(' + Math.max(3, mon.length) + ',1fr)">' + mon.map(function (x) {
    var off = (new Date(x[0], x[1], 1).getDay() + 6) % 7, last = new Date(x[0], x[1] + 1, 0).getDate(), s = '月火水木金土日'.split('').map(function (w) { return '<b>' + w + '</b>'; }).join('') + new Array(off + 1).join('<i></i>');
    for (var d = 1; d <= last; d++) { var t = new Date(x[0], x[1], d); s += '<i class="' + (mark[x[0] + '/' + x[1] + '/' + d] || '') + (t < lo || t > hi ? ' out' : '') + '">' + d + '</i>'; }
    return '<div><h3>' + zen(x[1] + 1) + '月</h3><div class="cal">' + s + '</div></div>';
  }).join('') + '</div><p class="leg"><i class="e"></i>大会・遠征　<i class="p"></i>県内の練習会</p><table class="evt"><tr><th>期日</th><th>行事</th><th>会場</th><th>対象</th><th>掲載</th></tr>';
  return h + rows.map(function (r) {
    var a = ymd(r[0]), b = ymd(r[1]), k = (r[7] && first[r[7]]) || first['P' + r[0]], md2 = function (d) { return zen(d.getMonth() + 1) + '/' + zen(d.getDate()); }, day = a ? md2(a) : esc(r[0]), w = a ? W.charAt(a.getDay()) : '';
    if (a && b && b > a) { var len = Math.round((b - a) / 86400000); day += (len > 1 ? '～' : '・') + (b.getMonth() === a.getMonth() ? zen(b.getDate()) : md2(b)); w += (len > 1 ? '～' : '') + W.charAt(b.getDay()); }
    return '<tr class="' + (r[7] && k ? 'ev' : '') + '"><td class="dt">' + day + '<small>（' + w + '）</small></td><td class="ti"><b>' + esc(r[2]) + '</b>' + (r[3] ? '<span>' + esc(r[3]) + '</span>' : '') + '</td><td class="pl">' + esc(r[4]) + '</td><td class="ta">' + esc(r[5]) + '</td><td class="pg">' + (k ? zen(k) + 'ページ' : '') + '</td></tr>';
  }).join('') + '</table>';
}
function reiwa(e) { var y = +e.start.slice(0, 4) - 2018; return '令和' + zen(y) + '年'; }
function doorPage(e, x, ids) {
  var dl = [['期日', reiwa(e) + e.days], ['会場', x.place], ['参加', x.join]].filter(function (r) { return r[1]; });
  return '<div class="door"><p>' + br(x.over) + '</p><h1>' + br(x.title) + '</h1><dl>' + dl.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + br(r[1]) + '</dd>'; }).join('') + '</dl></div>' + galBox(ids, 205, true);
}
function scenePage(e, x, ids, feat) {
  var f = feat && x.f2 ? '<div class="feat2"><h1>' + esc(x.f2) + '</h1><p>' + esc(x.f1) + '</p><h3>' + esc(x.f3) + '</h3><p class="s">' + esc(x.f4) + '</p></div>' : '';
  return bh(esc(x.title.replace(/\n/g, '')) + '　大会の様子') + f + galBox(ids, f ? 200 : 240, false);
}
function galBox(ids, h, lead) { return ids.length ? '<div class="gal" style="height:' + h + 'mm" data-gal="' + ids.join('|') + '" data-h="' + h + '" data-lead="' + (lead ? 1 : '') + '"></div>' : yet('写真がまだ選ばれていません', h * 0.8); }
function essayPage(e, p, c) {
  return '<div class="eh"><p>' + esc(e.title) + '</p><div><b>' + esc(p.name) + '</b><span' + (p.team.length > 11 ? ' class="af2"' : '') + '>' + esc(p.team) + '　' + esc(p.grade) + '年</span></div></div>' + (c ? '<div class="ess" data-es="' + c.id + '"><div class="t"></div><div class="b"></div></div>' : yet('作文がまだ入っていません', 225));
}
var SHORT = [[/^.*立/, ''], [/中学校$/, ''], [/ソフトテニス協会$/, '協会']];
function shortClub(s) { SHORT.forEach(function (r) { s = s.replace(r[0], r[1]); }); return s; }
// 今年の行：都道府県対抗の結果から作る
function thisYear(sex) {
  var no = /第\d+回/.exec(item('表紙').l1 || ''), rs = resultsOf('K09', sex), solo = rs.filter(function (r) { return r.kind === '個人'; }), st = (item('選手団')[sex === '男子' ? 'm' : 'f'] || [])[0] || ['', '', ''], used = {}, team = rs.filter(function (r) { return r.kind === '成績'; })[0];
  var clubs = function (ids) { return uniq(ids.map(function (i) { return shortClub(pl(i) ? pl(i).team : ''); })).join('・'); };
  var end = function (r) { var g = r.data.games[r.data.games.length - 1]; return r.data.rank || (g && g.b > g.a && g.st ? g.st + '敗退' : ''); };
  var li = function (k) { return solo.filter(function (r) { return k === 1 ? r.data.p.length === 1 : r.data.p.length > 1; }).map(function (r) { return pairName(r.data.p) + '（' + clubs(r.data.p) + '）' + end(r); }).join('\n'); };
  var pairs = uniq(solo.filter(function (r) { return r.data.p.length > 1; }).map(function (r) { return r.data.p.join(); }).concat([].concat.apply([], rs.filter(function (r) { return r.kind === '団体'; }).map(function (r) { return r.data.games.map(function (g) { return g.p.join(); }); }))));
  var names = []; pairs.forEach(function (s) { var a = s.split(','); if (a.length < 2 || used[a[0]] || used[a[1]]) return; used[a[0]] = used[a[1]] = 1; names.push(pairName(a) + '（' + clubs(a) + '）'); });
  return [no ? no[0] : '今年度', '令和' + (/^R0?(\d+)$/.test(D.year) ? zen(+RegExp.$1) : '') + '年度', st[1] + (st[2] ? '\n（' + shortClub(st[2]) + '）' : ''), names.join('\n'), team ? team.data.rank : '', li(2), li(1)];
}
function recordRows(sex) { var r = (item('歴代' + sex).rows || []).slice(), t = thisYear(sex); if (!r.some(function (x) { return x[0] === t[0]; })) r.push(t.concat(['auto'])); return r; }
function recordPages(sex) {
  var w = ['17mm', '17mm', '39mm', '18mm', '', '32mm'], th = '<colgroup>' + w.map(function (x) { return '<col' + (x ? ' style="width:' + x + '"' : '') + '>'; }).join('') + '</colgroup><tr><th>回</th><th>監督</th><th>代表選手</th><th>団体</th><th>ダブルス</th><th>シングルス</th></tr>';
  var rows = recordRows(sex).map(function (r) {
    var h = '<tr><th>' + esc(r[0]) + '<small>（' + esc(r[1]) + '）</small></th>', rest = r.slice(2, 7);
    if (r[7] === 'auto' && !r[3]) return h + '<td colspan="5" class="ce">都道府県対抗の結果を入れると、ここに入ります</td></tr>';
    if (/不参加/.test(rest[0])) return h + '<td colspan="5" class="ce">' + esc(rest[0]) + '</td></tr>';
    return h + '<td class="ce">' + esc(rest[0]) + '</td><td>' + esc(rest[1]) + '</td>' + (/中止/.test(rest[2]) ? '<td colspan="3" class="ce">' + esc(rest[2]) + '</td>' : '<td class="ce">' + esc(rest[2]) + '</td><td>' + esc(rest[3]) + '</td><td>' + esc(rest[4]) + '</td>') + '</tr>';
  });
  return flowTable(function () { return bh('歴代結果　' + sex, '都道府県対抗全日本中学生ソフトテニス大会'); }, th, rows);
}
function coverPage() {
  var c = item('表紙');
  return '<section class="page cover"><p class="t1">' + esc(c.l1 || '') + '<br>' + esc(c.l2 || '') + '</p><p class="t2">' + esc(c.team || '') + '</p><h1><em>' + esc(c.num || '') + '</em>' + esc(c.rest || '') + '</h1><img class="logo" alt="" src="' + (typeof BOOK_LOGO === 'undefined' ? 'logo.png' : BOOK_LOGO) + '"><div class="cph"' + (c.ph ? ' data-cover="' + c.ph.id + '"' : '') + '>' + (c.ph ? '' : yet('表紙の写真がまだ選ばれていません', 92)) + '</div><p class="t3">' + esc(c.term || '') + '</p><p class="t4"><span class="em0">' + emblemSvg() + '</span>' + esc(c.by || '') + '</p>' + (c.cs ? '<div class="cs">' + br(c.cs) + '</div>' : '') + '</section>';
}
// 中学連のマーク（県インドア大会のプログラムと同じ図形）
function emblemSvg() {
  var G = ['B.......', 'BGGG....', 'BG.BBB..', 'BG.B.GGG', '.GGG.B.G', '...BBBGG', '.....G.G'];
  var R = G.length, C = G[0].length, S = 10;
  var comp = [], n = 0, r, c, k;
  for (r = 0; r < R; r++) { comp.push([]); for (c = 0; c < C; c++) comp[r].push(-1); }
  for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
    if (G[r].charAt(c) === '.' || comp[r][c] >= 0) continue;
    var st = [[r, c]];
    comp[r][c] = n;
    while (st.length) {
      var q = st.pop();
      var ds = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (k = 0; k < 4; k++) {
        var y = q[0] + ds[k][0], x = q[1] + ds[k][1];
        if (y >= 0 && y < R && x >= 0 && x < C && comp[y][x] < 0 && G[y].charAt(x) === G[q[0]].charAt(q[1])) { comp[y][x] = n; st.push([y, x]); }
      }
    }
    n++;
  }
  var cp = function (y, x) { return y >= 0 && y < R && x >= 0 && x < C ? comp[y][x] : -1; };
  var out = '', wl = '', bl = '';
  for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
    if (G[r].charAt(c) !== '.') out += '<rect x="' + c * S + '" y="' + r * S + '" width="' + S + '" height="' + S + '" fill="' + (G[r].charAt(c) === 'B' ? '#538ED4' : '#92D050') + '"/>';
  }
  var edge = function (a, b, x1, y1, x2, y2) {
    if (a < 0 && b < 0) return;
    var l = '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
    if (a === b) wl += l; else bl += l;
  };
  for (r = 0; r <= R; r++) for (c = 0; c < C; c++) edge(cp(r - 1, c), cp(r, c), c * S, r * S, (c + 1) * S, r * S);
  for (r = 0; r < R; r++) for (c = 0; c <= C; c++) edge(cp(r, c - 1), cp(r, c), c * S, r * S, c * S, (r + 1) * S);
  return '<svg viewBox="-0.6 -0.6 ' + (C * S + 1.2) + ' ' + (R * S + 1.2) + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="岩手県中学生ソフトテニス連盟のマーク">' + out +
    '<g stroke="#fff" stroke-width="0.45">' + wl + '</g><g stroke="#000" stroke-width="1.2" stroke-linecap="square">' + bl + '</g></svg>';
}
// 裏表紙：協賛の文があるときは、画像の入ったロゴ（広告は除く）も小さく並べる
function backCover() {
  var c = item('表紙'), l = (item('協賛').rows || []).filter(function (r) { return r[0] && !/^広告/.test(r[1] || '') && r[4] && B.inserts.indexOf('AD' + r[4]) >= 0; });
  return '<section class="page backc"><div class="em1">' + emblemSvg() + '</div><p>' + esc(c.by || '岩手県中学生ソフトテニス連盟') + '</p>' + (c.cs ? '<div class="cs">' + br(c.cs) + (l.length ? '<div class="lg">' + l.map(function (r) { return '<div class="adi" data-yo="AD' + r[4] + '"></div>'; }).join('') + '</div>' : '') + '</div>' : '') + '</section>';
}
// 練習試合の記録：スコアシステムの試合から、勝敗の数だけを載せる（相手の個人名とスコアは出さない）
function pracPages() {
  var l = B.practice || []; if (!l.length) return [];
  var wl = function (x) { return zen(x.w) + '勝' + zen(x.l) + '敗' + (x.s ? '（ほかに打ち切り' + zen(x.s) + '）' : ''); };
  var sum = function (a) { return a.reduce(function (o, x) { o.w += x.w; o.l += x.l; o.s += x.s; return o; }, { w: 0, l: 0, s: 0 }); };
  return flow(function (n) { return bh('練習試合の記録' + (n ? '（つづき）' : ''), '遠征・大会のほかに行った練習試合') + (n ? '' : '<p class="splead">数字は、ペア（シングルスは選手）ごとの試合数です。</p>'); }, l.map(function (t) {
    var a = ymd(t.start), b = ymd(t.end), md2 = function (d) { return zen(d.getMonth() + 1) + '月' + zen(d.getDate()) + '日'; }, day = md2(a) + (b > a ? (b - a > 90000000 ? '～' : '・') + (b.getMonth() === a.getMonth() ? zen(b.getDate()) + '日' : md2(b)) : '');
    return { bar: '<b>' + esc(t.name) + '</b><small style="margin-left:0">' + esc(day + '　' + t.place) + '</small>', cls: 'prac', items: ['男子', '女子'].filter(function (s) { return t.rec[s].length; }).map(function (s) {
      var x = t.rec[s]; return '<div><h4>' + s + '<span>' + wl(sum(x)) + '</span></h4><table>' + x.map(function (q) { return '<tr><td>' + esc(q.club || 'チーム名なし') + '</td><td class="n">' + wl(q) + '</td></tr>'; }).join('') + '</table></div>'; }) };
  }));
}
// 協賛：広告１ページは１枚で１ページ、ほかは順に詰めて並べる
function sponsorPages() {
  var x = item('協賛'), rows = (x.rows || []).filter(function (r) { return r[0]; }), logos = [], only = [], ads = [], full = [], out = [];
  var img = function (r, h) { return r[4] && B.inserts.indexOf('AD' + r[4]) >= 0 ? '<div class="adi" style="height:' + h + 'mm" data-yo="AD' + r[4] + '"></div>' : yet(r[0] + '\n画像がまだ入っていません', h); };
  rows.forEach(function (r) {
    if (r[1] === '広告１ページ') full.push(img(r, 250));
    else if (r[1] === '広告２分の１') ads.push('<div class="ad2">' + img(r, 118) + '</div>');
    else if (r[1] === '広告４分の１') ads.push('<div>' + img(r, 118) + '</div>');
    else if (r[1] === 'ロゴだけ') only.push('<div class="spl"><div>' + img(r, 34) + '</div><p><b>' + esc(r[0]) + '</b>' + (r[3] ? '　' + esc(r[3]) : '') + '</p></div>');
    else logos.push('<div class="spo"><div>' + img(r, 34) + '</div><div><h3>' + esc(r[0]) + '</h3>' + (r[2] ? '<p>' + br(r[2]) + '</p>' : '') + (r[3] ? '<p class="u">' + esc(r[3]) + '</p>' : '') + '</div></div>');
  });
  var g = []; if (only.length) g.push({ cls: 'spls', items: only }); if (logos.length) g.push({ cls: logos.length < 4 && !only.length && !ads.length ? 'spos wide' : 'spos', items: logos }); if (ads.length) g.push({ cls: 'ads', items: ads });
  if (g.length) out = flow(function (n) { return bh(esc(x.title || '協賛企業のご紹介') + (n ? '（つづき）' : '')) + (x.lead && !n ? '<p class="splead">' + br(x.lead) + '</p>' : ''); }, g);
  return out.concat(full);
}
function pageHtml(p) {
  var i = p.ch ? B.ch.map(function (c) { return c.ch; }).indexOf(p.ch) : -1;
  return '<section class="page ' + (p.no % 2 ? 'recto' : 'verso') + ' ' + (p.cls || '') + '">' + (i >= 0 && p.cls !== 'blank' ? '<div class="tab" style="top:' + (34 + i * 38) + 'mm"><span>' + esc(p.ch) + '</span></div>' : '') + '<div class="body">' + p.html + '</div><div class="foot"><span class="no">' + zen(p.no) + '</span></div></section>';
}

/* ================= 画像を入れる ================= */
var LINE = [], BUSYN = 0;
function queued(fn) { return new Promise(function (ok, ng) { LINE.push(function () { BUSYN++; fn().then(function (r) { BUSYN--; next(); ok(r); }, function (e) { BUSYN--; next(); ng(e); }); }); next(); }); function next() { while (BUSYN < 3 && LINE.length) LINE.shift()(); } }
function blobUrl(b64) { var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: 'image/jpeg' })); }
function once(k, fn) { if (!IMG[k]) { IMG[k] = queued(fn); IMG[k].catch(function () { delete IMG[k]; }); } return IMG[k]; }
function size(u) { return new Promise(function (ok, ng) { var i = new Image(); i.onload = function () { ok({ u: u, r: i.naturalWidth / i.naturalHeight }); }; i.onerror = function () { ng(new Error('写真を開けませんでした。')); }; i.src = u; }); }
function photo(id, big) { return once((big ? 'P' : 'p') + id, function () { return (big ? api('getPhoto', { id: id }).then(function (r) { return r.base64; }) : api('photoThumbs', { ids: [id] }).then(function (r) { return r.thumbs[id]; })).then(function (b) { if (!b) throw new Error('写真がありません。'); return size(blobUrl(b)); }); }); }
// 写真を切らずに並べる：行の分け方をすべて試し、紙をいちばん広く使う形を選ぶ
function layout(ar, W, H, lead) {
  var gap = 4, n = ar.length, best = null, m, i;
  for (m = 0; m < (1 << (n - 1)); m++) {
    var rows = [[]]; for (i = 0; i < n; i++) { rows[rows.length - 1].push(i); if (i < n - 1 && (m >> i) & 1) rows.push([]); }
    var hs = rows.map(function (r) { return (W - gap * (r.length - 1)) / r.reduce(function (s, k) { return s + ar[k]; }, 0); }), sum = hs.reduce(function (a, b) { return a + b; }, 0), free = H - gap * (rows.length - 1), f = Math.min(1, free / sum);
    var hi = Math.max.apply(null, hs), lo = Math.min.apply(null, hs), area = 0; rows.forEach(function (r, q) { r.forEach(function (k) { area += hs[q] * f * hs[q] * f * ar[k]; }); });
    var pt = area / (W * H) * (f < 1 ? 0.6 + 0.4 * f : 1) * (hi / lo > 2.3 ? 0.75 : 1);
    if (lead && n > 1) { var a0 = hs[0] * hs[0] * ar[0], big = true; rows.forEach(function (r, q) { r.forEach(function (k) { if (k && hs[q] * hs[q] * ar[k] > a0 * 1.02) big = false; }); }); if (!big) pt *= 0.7; else if (rows[0].length === 1) pt *= 1.1; }
    if (!best || pt > best.pt) best = { pt: pt, rows: rows, hs: hs, f: f };
  }
  var out = [], y = 0; best.rows.forEach(function (r, q) { var h = best.hs[q] * best.f, w = r.reduce(function (s, k) { return s + ar[k] * h; }, 0) + gap * (r.length - 1), x = (W - w) / 2; r.forEach(function (k) { out[k] = { x: x, y: y, w: ar[k] * h, h: h }; x += ar[k] * h + gap; }); y += h + gap; });
  return out;
}
function tsDoc(id) { return once('T' + id, function () { return pdfLib().then(function () { return api('getTsushin', { id: id }); }).then(function (r) { var s = atob(r.base64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return pdfjsLib.getDocument({ data: a, isEvalSupported: false }).promise; }); }); }
// 通信の１ページを絵にし、まわりの余白を切りそろえる
function tsImage(id, n, big) {
  return tsDoc(id).then(function (pdf) { return once((big ? 'V' : 'v') + id + '_' + n, function () { return pdf.getPage(n + 1).then(function (pg) {
    var v = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: (big ? 2400 : 1000) / v.width }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    return pg.render({ canvasContext: c.getContext('2d', { willReadFrequently: true }), viewport: vp }).promise.then(function () {
      var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, st = big ? 4 : 2, x0 = c.width, x1 = 0, y0 = c.height, y1 = 0, x, y;
      for (y = 0; y < c.height; y += st) for (x = 0; x < c.width; x += st) { var i = (y * c.width + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 720) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (x1 <= x0 || y1 <= y0) { x0 = y0 = 0; x1 = c.width; y1 = c.height; }
      var p = Math.round(c.width * 0.006); x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width, x1 + p); y1 = Math.min(c.height, y1 + p);
      var o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0; o.getContext('2d').drawImage(c, -x0, -y0);
      return blobUrl(o.toDataURL('image/jpeg', big ? 0.88 : 0.8).split(',')[1]);
    });
  }); }); });
}
function put(box, u) { box.innerHTML = '<img alt="" src="' + u + '">'; }
function fill(el, big) {
  var jobs = [], each = function (sel, fn) { [].forEach.call(el.querySelectorAll(sel), function (x) { jobs.push(fn(x).catch(function (e) { x.innerHTML = '<div class="no-yet" style="height:40mm;width:100%">' + esc(e.message || '開けませんでした') + '</div>'; if (big) throw e; })); }); };
  each('[data-es]', function (x) { var id = x.getAttribute('data-es'); return once('E' + id, function () { return api('essayImage', { id: id }).then(function (r) { return [blobUrl(r.title), blobUrl(r.body)]; }); }).then(function (u) { put(x.querySelector('.t'), u[0]); put(x.querySelector('.b'), u[1]); }); });
  each('[data-gal]', function (x) { var ids = x.getAttribute('data-gal').split('|'); return Promise.all(ids.map(function (i) { return photo(i, big); })).then(function (p) { var l = layout(p.map(function (q) { return q.r; }), 170, +x.getAttribute('data-h'), !!x.getAttribute('data-lead')); x.innerHTML = p.map(function (q, i) { return '<img alt="" src="' + q.u + '" style="left:' + l[i].x.toFixed(2) + 'mm;top:' + l[i].y.toFixed(2) + 'mm;width:' + l[i].w.toFixed(2) + 'mm;height:' + l[i].h.toFixed(2) + 'mm">'; }).join(''); }); });
  each('[data-cover]', function (x) { return photo(x.getAttribute('data-cover'), big).then(function (p) { put(x, p.u); if (p.r < 150 / 92) { x.firstChild.style.height = '100%'; } else x.firstChild.style.width = '100%'; }); });
  each('[data-yo]', function (x) { var k = x.getAttribute('data-yo'); return once('Y' + k, function () { return api('getInsert', { key: k }).then(function (r) { return blobUrl(r.base64); }); }).then(function (u) { put(x, u); }); });
  each('[data-ts]', function (x) { return tsImage(x.getAttribute('data-ts'), +x.getAttribute('data-n'), big).then(function (u) { put(x, u); }); });
  return Promise.all(jobs);
}

/* ================= 冊子の画面 ================= */
var SEEN = null;
function vBook() {
  if (!B) { $('main').innerHTML = '<p class="empty">冊子を組んでいます…</p>'; loadBook().then(styleReady).then(function () { if (V.page === 'book') render(); }).catch(oops); return; }
  plan();
  if (!FONT_OK && document.fonts) { FONT_OK = true; Promise.all([document.fonts.load('400 12px "BIZ UDPGothic"', '岩手県'), document.fonts.load('700 12px "BIZ UDPGothic"', '岩手県')]).then(function () { if (V.page === 'book') keep(); }).catch(function () { /* 字体がなくても組める */ }); }
  var late = B.todo.filter(function (t) { return t.late; }), rest = B.todo.filter(function (t) { return !t.late; }), li = function (t) { return '<li>' + (t.go ? '<button class="link" onclick="' + t.go + '">' + esc(t.t) + '</button>' : '<b>' + esc(t.t) + '</b>') + (t.s ? '<span class="hint">' + esc(t.s) + '</span>' : '') + '</li>'; };
  var h = '<div class="card"><div class="res-head"><h2 style="margin:0">全' + zen(BP.length) + 'ページ<span class="small muted">（表紙を除く）</span></h2></div><p class="lead" style="margin:4px 0 12px">材料を入れるたびに、ページ番号と目次も作り直します。</p><div class="btn-row"><button class="btn btn-ghost" onclick="nav(\'words\')">冊子の文字を直す</button><button class="btn btn-primary" onclick="askPrint()">入稿用PDFを作る</button></div></div>';
  if (late.length) h += '<div class="card"><h2>行事が終わっていて、まだの物</h2><ul class="todo">' + late.map(li).join('') + '</ul></div>';
  if (rest.length) h += '<details><summary>これから入れる物・知らせ　' + zen(rest.length) + '件</summary><div><ul class="todo">' + rest.map(li).join('') + '</ul></div></details>';
  h += '<div class="ev-pick jump"><button onclick="jump(0)">表紙</button><button onclick="jump(1)">目次</button>' + B.chips.map(function (c) { return '<button onclick="jump(' + c.no + ')">' + esc(c.ch) + '</button>'; }).join('') + '</div><div id="bk"></div>';
  $('main').innerHTML = h;
  var host = $('bk'), W = $('main').clientWidth - parseFloat(getComputedStyle($('main')).paddingLeft) * 2, two = W >= 700, w = two ? (W - 2) / 2 : Math.min(W, 520), k = w / (210 * MM);
  ROOT = host.attachShadow({ mode: 'open' });
  var cell = function (p) { return '<div class="cell" data-no="' + (p ? p.no : 0) + '"><div class="pv" style="width:' + w + 'px;height:' + (w * 297 / 210) + 'px"></div><p>' + (p ? (p.back ? '裏表紙' : zen(p.no) + 'ページ') : '表紙') + (p && !p.go ? '' : '<button onclick="' + (p ? p.go.replace(/"/g, '&quot;') : "editBook('表紙')") + '">' + (p ? '直す' : '文字と写真を直す') + '</button>') + '</p></div>'; };
  ROOT.innerHTML = '<link rel="stylesheet" href="' + BSTYLE + '"><style>.wrap{display:grid;grid-template-columns:' + (two ? w + 'px ' + w + 'px' : w + 'px') + ';gap:14px 2px;justify-content:center}.pv .page{transform:scale(' + k + ')}.cell>p{display:flex;justify-content:space-between;align-items:center;min-height:44px;margin:0;font-size:15px;color:#4d5c55;padding:0 4px}.cell>p button{font:inherit;font-weight:700;color:#2b6b57;background:none;border:0;min-height:44px;padding:0 12px;text-decoration:underline;cursor:pointer}</style><div class="wrap">' + (two ? '<div></div>' : '') + cell(null) + (two ? '<div></div>' : '') + BP.map(cell).join('') + cell({ no: BP.length + 1, back: 1, go: "editBook('表紙')" }) + '</div>';
  if (SEEN) SEEN.disconnect();
  SEEN = new IntersectionObserver(function (es) { es.forEach(function (x) { if (!x.isIntersecting) return; SEEN.unobserve(x.target); var no = +x.target.getAttribute('data-no'), v = x.target.querySelector('.pv'); v.innerHTML = no > BP.length ? backCover() : (no ? pageHtml(BP[no - 1]) : coverPage()); fill(v, false).then(function () { recount(v); }); }); }, { rootMargin: '900px' });
  [].forEach.call(ROOT.querySelectorAll('.cell'), function (c) { SEEN.observe(c); });
  if (BSEL !== '') { var s = BSEL; BSEL = ''; jump(s); }
}
// 通信は開いてみるまで何ページか分からないので、２ページと違ったら組み直す
function recount(v) { [].forEach.call(v.querySelectorAll('[data-ts]'), function (x) { var id = x.getAttribute('data-ts'); tsDoc(id).then(function (pdf) { if ((B.pages[id] || 2) !== pdf.numPages) { B.pages[id] = pdf.numPages; if (V.page === 'book') keep(); } }).catch(function () { /* 画面に出ている */ }); }); }
function jump(no) { var c = ROOT && ROOT.querySelector('.cell[data-no="' + no + '"]'); if (c) window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 128); }

/* ================= 入稿用PDF ================= */
function askPrint() {
  var left = B.todo.filter(function (t) { return t.go; }).length;
  modal('入稿用PDFを作る', (left ? '<p class="banner">まだ入っていない物が' + zen(left) + '件あります。今のままでも、確認用のPDFは作れます。</p>' : '') +
    '<label class="lbl" for="pr">作る範囲</label><select id="pr"><option value="all">すべて（表紙＋本文＋裏表紙）</option><option value="cover">表紙と裏表紙だけ</option><option value="body">本文だけ</option>' + B.chips.map(function (c, i) { var end = i + 1 < B.chips.length ? BP.filter(function (p) { return (p.chip || p.ch) === c.ch; }).pop().no : BP.length; return '<option value="' + c.no + '-' + end + '">' + esc(c.ch) + '（' + zen(c.no) + '～' + zen(end) + 'ページ）</option>'; }).join('') + '</select>' +
    '<label class="check"><input type="checkbox" id="pn"> 塗り足しを付ける（印刷所から求められたとき。まわりに３mmずつ）</label>' +
    '<div class="card small" style="margin:8px 0 0"><b>パソコンのChromeで作ってください</b><ol style="margin:6px 0 0;padding-left:1.4em"><li>「印刷の画面へ」を押し、写真の読み込みを待つ</li><li>送信先を「PDFに保存」にする</li><li>「詳細設定」の余白を「なし」にする</li><li>「保存」を押す</li></ol></div>', [{ label: 'やめる' }, { label: '印刷の画面へ', cls: 'btn-primary', fn: startPrint }]);
}
function startPrint(btn) {
  var r = $('pr').value, nuri = $('pn').checked, m = /^(\d+)-(\d+)$/.exec(r), list = BP.filter(function (p) { return m ? p.no >= +m[1] && p.no <= +m[2] : r !== 'cover'; }), cover = r === 'all' || r === 'cover';
  hold(btn, true, '準備しています…');
  // 通信のページ数を先に確かめてから組む
  Promise.all(B.tsushin.map(function (t) { return tsDoc(t.id).then(function (pdf) { B.pages[t.id] = pdf.numPages; }); })).then(function () {
    var before = BP.length; plan(); if (BP.length !== before && m) throw new Error('ページ数が変わりました。もう一度、範囲を選んでください。');
    list = BP.filter(function (p) { return m ? p.no >= +m[1] && p.no <= +m[2] : r !== 'cover'; });
    var old = $('print'); if (old) old.parentNode.removeChild(old);
    var host = document.createElement('div'); host.id = 'print'; document.body.appendChild(host);
    var root = host.attachShadow({ mode: 'open' }); root.innerHTML = '<link rel="stylesheet" href="' + BSTYLE + '">' + (cover ? '<div class="sheet' + (nuri ? ' nuri' : '') + '">' + coverPage() + '</div>' : '') + list.map(function (p) { return '<div class="sheet' + (nuri ? ' nuri' : '') + '">' + pageHtml(p) + '</div>'; }).join('') + (cover ? '<div class="sheet' + (nuri ? ' nuri' : '') + '">' + backCover() + '</div>' : '');
    var st = $('pstyle') || document.createElement('style'); st.id = 'pstyle'; st.textContent = '@page{size:' + (nuri ? '216mm 303mm' : '210mm 297mm') + ';margin:0}'; document.head.appendChild(st);
    var sh = [].slice.call(root.querySelectorAll('.sheet')), done = 0;
    return Promise.all(sh.map(function (s) { return fill(s, true).then(function () { done++; if (btn) btn.textContent = '読み込み中　' + zen(done) + '／' + zen(sh.length); }); })).then(function () { return document.fonts ? document.fonts.ready : 0; }).then(function () { return Promise.all([].map.call(root.querySelectorAll('img'), function (i) { return i.decode ? i.decode().catch(function () { /* 印刷のときに読む */ }) : 0; })); });
  }).then(function () {
    closeModal(); if (typeof PRINT_READY === 'function') { PRINT_READY(); return; }
    var t = document.title; document.title = D.year + '_記録集_' + D.today.replace(/\//g, '').slice(4) + '版'; window.print(); document.title = t;
  }).catch(function (e) { hold(btn, false); toast('PDFの準備が止まりました。' + (e.message || ''), true); });
}
// 印刷用のページは、別の画面へ移るときに片づける（印刷の合図は端末によって早く来るため）
function clearPrint() { var p = $('print'); if (p) p.parentNode.removeChild(p); }

/* ================= 冊子の文字を直す ================= */
var EVF = [['over', '上の小さい見出し'], ['title', '大きい見出し（改行できます）', 2], ['place', '会場', 2], ['join', '参加'], ['scene', '「大会の様子」のページ', ['なし', 'あり']]];
var FORMS = {
  '表紙': { f: [['l1', '１行目'], ['l2', '２行目'], ['team', 'チーム名'], ['num', '題名の数字'], ['rest', '題名の続き'], ['term', '期間'], ['by', '発行者'], ['cs', '下に小さく入れる協賛の文（表紙と裏表紙。空なら出ません）', 2]], ph: true },
  '選手団': { f: [['sub', '右上の大会名']], r: [['all', '総監督・コーチなど', ['役', '氏名', '所属']], ['m', '男子の監督・コーチ', ['役', '氏名', '所属']], ['f', '女子の監督・コーチ', ['役', '氏名', '所属']], ['days', '大会日程', ['期日', '内容']]], note: '選手は、名簿のＡの選手が自動で入ります。' },
  '日程': { r: [['rows', '行事', ['始まる日（例：2027/01/16）', '終わる日（１日だけなら空）', '行事', '補足', '会場', '対象', '種類（練習会／大会・遠征）', '作文などの行事の番号']]], note: '「あゆみ」のページと、そのカレンダーに使います。' },
  '協賛': { f: [['title', 'ページの題'], ['lead', '題の下の文（書かなくてもよい）', 2]], r: [['rows', '会社', ['会社名', '載せ方', '紹介文', 'ウェブサイト']]], ad: true, note: '名前を出してよいと確かめた会社だけを入れてください。冊子は外部の人の目にもふれます。' },
  '結び': { f: [['text', '最後のページの言葉（空ならページを作りません）', 6]] },
  '歴代男子': { r: [['rows', '', ['回', '年度', '監督', '代表選手', '団体', 'ダブルス', 'シングルス']]], area: true, rec: '男子' }, '歴代女子': { r: [['rows', '', ['回', '年度', '監督', '代表選手', '団体', 'ダブルス', 'シングルス']]], area: true, rec: '女子' }
};
var BF = null;
function vWords() {
  if (!B) { $('main').innerHTML = '<p class="empty">読み込んでいます…</p>'; loadBook().then(function () { if (V.page === 'words') render(); }).catch(oops); return; }
  if (BF) { vWordForm(); return; }
  var L = [['表紙', '題名・期間・写真'], ['選手団', '監督・コーチ・大会日程'], ['日程', '「あゆみ」のページ'], ['行事', '行事の最初のページの見出しと会場'], ['寄せ書き', '６回分（男女１枚ずつ）。入れたときだけページができます'], ['歴代男子', '今年の分は結果から自動で入ります'], ['歴代女子', '今年の分は結果から自動で入ります'], ['協賛', '企業の紹介・広告。入れたときだけページができます'], ['結び', '入れたときだけ、最後にページができます']];
  $('main').innerHTML = '<div class="list">' + L.map(function (x) { return '<button class="row" onclick="editBook(\'' + x[0] + '\')"><span class="row-title">' + x[0].replace('協賛', '協賛企業').replace('歴代男子', '歴代結果　男子').replace('歴代女子', '歴代結果　女子').replace('日程', '日程（あゆみ）').replace('結び', '結びの言葉') + '</span><span class="row-meta">' + x[1] + '</span></button>'; }).join('') + '</div>';
}
function editBook(k) { if (DIRTY) { askLeave(function () { editBook(k); }); return; } BF = { k: k, d: JSON.parse(JSON.stringify(item(k))), open: null }; if (FORMS[k] && FORMS[k].r) FORMS[k].r.forEach(function (r) { if (!BF.d[r[0]]) BF.d[r[0]] = []; }); V.page = 'words'; render(); window.scrollTo(0, 0); }
function bset(p, v) { var o = BF.d, i; for (i = 0; i < p.length - 1; i++) { if (o[p[i]] === undefined || o[p[i]] === null) o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = v; if (!DIRTY) { DIRTY = true; $('bsave').disabled = false; } }
function binp(path, label, val, kind) {
  var id = 'b_' + path.join('_'), on = ' id="' + id + '" oninput="bset(' + esc(JSON.stringify(path)) + ',this.value)"', h = '<label class="lbl" for="' + id + '">' + esc(label) + '</label>';
  if (kind && kind.push) return h + '<select' + on.replace('oninput', 'onchange') + '>' + kind.map(function (o) { return '<option' + (o === (val || kind[0]) ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
  return h + (kind ? '<textarea rows="' + kind + '" style="min-height:0"' + on + '>' + esc(val || '') + '</textarea>' : '<input type="text" value="' + esc(val || '') + '"' + on + '>');
}
function vWordForm() {
  var k = BF.k, h = '<h2>' + esc(k) + '</h2>', F = FORMS[k];
  if (k === '寄せ書き') { h += '<p class="lead">専用の用紙は、「作文」の画面から作文と一緒に入れられます。ここでは、専用の用紙を使わなかったときの写真やPDFを入れたり、外したりできます。入れなければ、ページはできません。</p>' + YOSE.map(function (e) { return '<div class="card"><b>' + esc(e.name) + '</b>' + ['男子', '女子'].map(function (s) { var on = B.inserts.indexOf(e.id + s) >= 0; return '<div class="prog" style="cursor:default"><b>' + s + '</b><span class="v">' + (on ? '<span class="chip chip-ok">入っています</span>' : '<span class="muted">なし</span>') + '</span>' + (on ? '<button class="link" onclick="dropInsert(\'' + e.id + s + '\')">外す</button>' : '') + '<button class="link" onclick="pickInsert(\'' + e.id + '\',\'' + s + '\')">' + (on ? '入れ替える' : '写真かPDFを入れる') + '</button></div>'; }).join('') + '</div>'; }).join(''); $('main').innerHTML = h; dock(''); return; }
  if (k === '行事') h += D.events.map(function (e) { var x = evBook(e); return '<details' + (BF.open === e.id ? ' open' : '') + '><summary>' + esc(e.name) + '</summary><div>' + EVF.map(function (f) { return binp([e.id, f[0]], f[1], f[0] === 'scene' ? (x.scene ? 'あり' : 'なし') : x[f[0]], f[2]); }).join('') + (e.id === 'K09' ? '<h3>大きく載せる成績（入賞したときだけ）</h3>' + [['f1', '種目（例：男子ダブルス）'], ['f2', '成績（例：第３位）'], ['f3', '選手名'], ['f4', 'ひとこと']].map(function (f) { return binp([e.id, f[0]], f[1], x[f[0]]); }).join('') : '') + '</div></details>'; }).join('');
  if (F) {
    if (F.note) h += '<p class="lead">' + F.note + '</p>';
    if (F.f) h += '<div class="card">' + F.f.map(function (f) { return binp([f[0]], f[1], BF.d[f[0]], f[2]); }).join('') + '</div>';
    if (F.ph) { var ph = BF.d.ph; h += '<div class="card"><b>表紙の写真</b><p class="small muted">' + (ph ? '選んであります。' : 'まだ選んでいません。') + '行事を選ぶと、連絡システムの写真が並びます。</p><select id="cpe" onchange="coverList(this.value)"><option value="">行事を選ぶ</option>' + D.events.map(function (e) { return '<option value="' + e.id + '">' + esc(e.name) + '</option>'; }).join('') + '</select><div class="ph-grid" id="cpg" style="margin-top:10px"></div></div>'; }
    (F.r || []).forEach(function (r) {
      var rows = BF.d[r[0]]; if (r[1]) h += '<h3>' + r[1] + '</h3>';
      if (F.rec) { var t = thisYear(F.rec), has = rows.some(function (x) { return x[0] === t[0]; }); if (!has) h += '<div class="card"><b>' + esc(t[0]) + '（今年）</b><p class="small">都道府県対抗の結果から、自動で入ります。書き方を直したいときだけ、下のボタンで行を作ってください。作ったあとは、自動では変わりません。</p><button class="btn btn-ghost" onclick="BF.d.rows.push(thisYear(\'' + F.rec + '\'));DIRTY=true;BF.open=BF.d.rows.length-1;keep()">今年の行を作って直す</button></div>'; }
      var line = function (x, i) { var cols = '<div class="' + (r[2].length > 3 && !F.area ? 'two' : '') + '">' + r[2].map(function (c, j) { return '<div>' + binp([r[0], i, j], c, x[j], F.ad && j === 1 ? ['ロゴと紹介文', 'ロゴだけ', '広告１ページ', '広告２分の１', '広告４分の１'] : (F.ad && j === 2 ? 3 : (F.area && j > 1 ? Math.max(1, String(x[j] || '').split('\n').length) : 0))) + '</div>'; }).join('') + '</div>' + (F.ad ? '<div class="prog" style="cursor:default"><b>画像</b><span class="v">' + (x[4] && B.inserts.indexOf('AD' + x[4]) >= 0 ? '<span class="chip chip-ok">入っています</span>' : '<span class="muted">なし</span>') + '</span><button class="link" onclick="pickAd(' + i + ')">' + (x[4] ? '入れ替える' : 'ロゴ・広告を入れる') + '</button></div>' : '') + '<div class="btn-row" style="margin-top:8px"><button class="link" onclick="moveRow(\'' + r[0] + '\',' + i + ',-1)">上へ</button><button class="link" onclick="moveRow(\'' + r[0] + '\',' + i + ',1)">下へ</button><button class="link" style="color:var(--warn)" onclick="BF.d[\'' + r[0] + '\'].splice(' + i + ',1);DIRTY=true;keep()">この行を消す</button></div>'; return '<details' + (BF.open === (F.area ? i : r[0] + i) ? ' open' : '') + '><summary>' + esc(r[2].length > 5 && !F.area ? (x[0] || '') + '　' + (x[2] || '') : (x[0] || '（空）') + '　' + String(x[1] || '').slice(0, 24)) + '</summary><div>' + cols + '</div></details>'; };
      h += (F.area ? rows.map(line).reverse() : rows.map(line)).join('') + '<button class="btn btn-ghost btn-block" onclick="BF.d[\'' + r[0] + '\'].push([]);BF.open=' + (F.area ? 'BF.d.rows.length-1' : '\'' + r[0] + '\'+(BF.d[\'' + r[0] + '\'].length-1)') + ';DIRTY=true;keep()">行を足す</button>';
    });
  }
  $('main').innerHTML = h;
  dock('<button class="btn btn-primary btn-block" id="bsave" onclick="saveWords(this)"' + (DIRTY ? '' : ' disabled') + '>保存する</button>');
}
function moveRow(k, i, d) { var a = BF.d[k], j = i + d; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; BF.open = FORMS[BF.k].area ? j : k + j; DIRTY = true; keep(); }
function saveWords(b) { hold(b, true); api('saveBook', { item: BF.k, rev: (B.items[BF.k] || {}).rev || '', data: BF.d }).then(function (r) { B.items[BF.k] = r; DIRTY = false; BF = null; render(); window.scrollTo(0, 0); toast('保存しました'); }).catch(function (e) { hold(b, false); oops(e); }); }
function coverList(id) {
  var g = $('cpg'); if (!id) { g.innerHTML = ''; return; } g.innerHTML = '<p class="muted">読み込んでいます…</p>';
  api('listPhotos', { ev: id }).then(function (r) { if (!$('cpg')) return; g.innerHTML = r.photos.length ? r.photos.map(function (p) { return '<button aria-label="この写真を表紙にする" class="' + (BF.d.ph && BF.d.ph.id === p.id ? 'on' : '') + '" onclick="bset([\'ph\'],{ev:\'' + id + '\',id:\'' + p.id + '\'});markCover(this)"><span id="c_' + p.id + '">' + (TH[p.id] ? '<img alt="" src="' + TH[p.id] + '">' : '') + '</span></button>'; }).join('') : '<p class="muted">写真はまだありません。</p>'; loadThumbs('photoThumbs', r.photos.map(function (p) { return p.id; }).filter(function (i) { return !TH[i]; }), function (i) { return $('c_' + i); }); }).catch(oops);
}
function markCover(b) { [].forEach.call(b.parentNode.children, function (x) { x.className = x === b ? 'on' : ''; }); }
// ロゴのまわりの余白を切る（少しだけ残す）
function trimWhite(c) {
  var g = c.getContext('2d'), W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, x0 = W, y0 = H, x1 = -1, y1 = -1, x, y, i;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = (y * W + x) * 4; if (d[i] < 240 || d[i + 1] < 240 || d[i + 2] < 240) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return c;
  var p = Math.round((x1 - x0) * 0.01) + 2; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(W - 1, x1 + p); y1 = Math.min(H - 1, y1 + p);
  var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
}
function pickImage(fn, trim) {
  var f = document.createElement('input'); f.type = 'file'; f.accept = 'application/pdf,image/jpeg,image/png';
  f.onchange = function () {
    var x = f.files[0]; if (!x) return; toast('読み込んでいます…');
    (/pdf$/i.test(x.type) || /\.pdf$/i.test(x.name) ? pdfLib().then(function () { return bytes(x); }).then(function (b) { return pdfjsLib.getDocument({ data: b, isEvalSupported: false }).promise; }).then(function (p) { return p.getPage(1); }).then(function (pg) { var v = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 2900 / Math.max(v.width, v.height) }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () { return c; }); }) : imageCanvas(x)).then(function (c) {
      var k = Math.min(1, 2900 / Math.max(c.width, c.height)), w = document.createElement('canvas'); w.width = Math.round(c.width * k); w.height = Math.round(c.height * k); // 透明な所は白にする
      var g = w.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w.width, w.height); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w.width, w.height);
      if (trim) w = trimWhite(w);
      return fn(jpg(w, trim ? 0.95 : 0.9).split(',')[1], trim ? w.width : Math.max(c.width, c.height));
    }).catch(oops);
  };
  f.click();
}
function gotInsert(k) { delete IMG['Y' + k]; if (B.inserts.indexOf(k) < 0) B.inserts.push(k); if (k.indexOf('AD')) setYose(k, true); }
function pickInsert(e, s) { pickImage(function (im) { return api('saveInsert', { ev: e, sex: s, image: im }).then(function (r) { gotInsert(r.key); render(); toast('入れました'); }); }); }
function pickAd(i) {
  pickImage(function (im, px) {
    var row = BF.d.rows[i], no = row[4] || String(new Date().getTime());
    return api('saveInsert', { ad: no, name: row[0] || '', image: im }).then(function (r) { gotInsert(r.key); while (row.length < 4) row.push(''); row[4] = no; BF.open = 'rows' + i; DIRTY = true; keep(); var lo = px < ({ '広告１ページ': 2000, '広告２分の１': 1500, '広告４分の１': 1000 }[row[1]] || 800); toast(lo ? '入れました。画像が小さいので、印刷でぼけるおそれがあります。大きい画像があれば入れ替えてください' : '画像を入れました。下の「保存する」も押してください', lo); });
  }, !/^広告/.test(BF.d.rows[i][1] || ''));
}
function dropInsert(k) { modal('寄せ書きを外しますか', '<p>ページもなくなります。</p>', [{ label: 'やめる' }, { label: '外す', cls: 'btn-danger', fn: function (b) { hold(b, true); api('deleteInsert', { key: k }).then(function () { setYose(k, false); closeModal(); render(); }).catch(function (e) { hold(b, false); oops(e); }); } }]); }
