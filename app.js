/* 記録集づくり ES5
   スタッフの登録は連絡システム（ICGRスタッフ）と共通。同じ端末なら、そのまま入れる */
var KEY = 'icgr_staff_key', PORTAL = 'https://skkr-d.github.io/moeagare/staff.html';
var D = null, V = { page: 'home', ev: '', sex: '男子' }, Q = [], F = null, TH = {}, PH = null, WORK = null, DIRTY = false;
var NET_ERROR = '通信できませんでした。電波のよい所でもう一度お試しください。';

/* ================= 小さな部品 ================= */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function zen(n) { n = String(n); return n.length === 1 ? n.replace(/\d/, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0xFEE0); }) : n; }
function api(action, data) {
  var key = ''; try { key = localStorage.getItem(KEY) || ''; } catch (e) { key = ''; }
  return fetch(GAS_URL, { method: 'POST', body: JSON.stringify({ action: action, key: key, data: data || {} }) }).then(function (r) {
    if (!r.ok) throw new Error(NET_ERROR);
    return r.json();
  }, function () { throw new Error(NET_ERROR); }).then(function (j) { if (!j.ok) throw new Error(j.error.message); return j.data; });
}
var toastT = null;
function toast(m, bad) { var t = $('toast'); t.textContent = m; t.className = 'toast' + (bad ? ' error' : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, bad ? 6000 : 2500); }
function oops(e) { toast(e.message || NET_ERROR, true); }
var ACTS = [];
function modal(title, html, btns, wide) {
  ACTS = btns || []; var b = '';
  for (var i = 0; i < ACTS.length; i++) b += '<button class="btn ' + (ACTS[i].cls || 'btn-ghost') + '" id="mb' + i + '" onclick="act(' + i + ')">' + esc(ACTS[i].label) + '</button>';
  $('modalRoot').innerHTML = '<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true"><h3>' + esc(title) + '</h3>' + html + '<div class="btn-row" style="margin-top:16px">' + b + '</div></div></div>';
}
function closeModal() { $('modalRoot').innerHTML = ''; ACTS = []; }
function act(i) { if (ACTS[i].fn) ACTS[i].fn($('mb' + i)); else closeModal(); }
function hold(btn, on, label) { if (!btn) return; if (on) { btn.setAttribute('data-l', btn.textContent); btn.textContent = label || '保存中…'; btn.disabled = true; } else { btn.disabled = false; btn.textContent = btn.getAttribute('data-l'); } }

function ev(id) { for (var i = 0; i < D.events.length; i++) if (D.events[i].id === id) return D.events[i]; return null; }
// 寄せ書きを書く行事（男女１枚ずつ。選抜ノートの半分を横にして書き、写真で入れる）。05と08は作文がなく、冊子では「練習会」にまとめる
var YOSE = [{ id: 'K02', no: '02', name: '四県対抗', n: 12 }, { id: 'K03', no: '03', name: '東北北三県選抜練習試合', n: 8 }, { id: 'K04', no: '04', name: '北海道遠征', n: 8 }, { id: 'K05', no: '05', name: 'スマイルプロジェクト', n: 12, start: '2027/02/13', end: '2027/02/14' }, { id: 'K06', no: '06', name: '東北六県対抗', n: 8 }, { id: 'K08', no: '08', name: '第８回練習会', n: 12, start: '2027/03/20', end: '2027/03/20' }];
function yoseBy(k, v) { return YOSE.filter(function (y) { return y[k] === v; })[0] || null; }
function hasYose(k) { return (D.yose || []).indexOf(k) >= 0; }
function setYose(k, on) { D.yose = (D.yose || []).filter(function (x) { return x !== k; }); if (on) D.yose.push(k); if (B) B.inserts = B.inserts.filter(function (x) { return x !== k; }).concat(on ? [k] : []); if (typeof IMG !== 'undefined') delete IMG['Y' + k]; }
function yoseList() {
  return '<h2>寄せ書き</h2><p class="small muted">選抜ノートに書いた寄せ書きを、行事ごとに男子１枚、女子１枚ずつ撮影します。</p><div class="card">' + YOSE.map(function (y) { return '<div class="prog" style="cursor:default"><b style="flex:1 1 auto;min-width:0">' + esc(y.name) + '</b><span class="nb">' + ['男子', '女子'].map(function (s) { return hasYose(y.id + s) ? '<button class="chip chip-ok" style="border:0;cursor:pointer" onclick="openYose(\'' + y.id + '\',\'' + s + '\')">' + s + '　見る</button>' : '<button class="chip chip-warn" style="border:0;cursor:pointer;padding:9px 10px" onclick="takeYose(\'' + y.id + '\',\'' + s + '\')">' + s + '　撮る</button>'; }).join('　') + '</span></div>'; }).join('') + '</div>';
}
function openYose(id, s) {
  var k = id + s; modal('寄せ書き　' + yoseBy('id', id).name + '　' + s, '<div class="full" id="full"><p class="muted">読み込んでいます…</p></div>', [{ label: '削除する', cls: 'btn-danger', fn: function (b) { modal('この寄せ書きを削除しますか', '<p>冊子のページもなくなります。もう一度使うときは、撮り直します。</p>', [{ label: 'やめる' }, { label: '削除する', cls: 'btn-danger', fn: function (b2) { hold(b2, true); api('deleteInsert', { key: k }).then(function () { setYose(k, false); closeModal(); render(); toast('削除しました'); }).catch(function (e) { hold(b2, false); oops(e); }); } }]); } }, { label: '撮り直す', fn: function () { takeYose(id, s); } }, { label: '閉じる', cls: 'btn-primary' }], true);
  api('getInsert', { key: k }).then(function (r) { if ($('full')) $('full').innerHTML = '<img alt="" src="data:image/jpeg;base64,' + r.base64 + '">'; }).catch(function (e) { if ($('full')) $('full').innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
}
// 寄せ書きを撮って入れる。入れる前に、向きと写りを見てもらう
function takeYose(id, s) {
  var t = '寄せ書き　' + yoseBy('id', id).name + '　' + s, go = function (im) { closeModal(); showTaken(id, s, t, im); };
  modal(t, '<p>ノートの半分だけが写るように、真上から撮ってください。影や指が入らない、明るい所で撮ります。</p>', [{ label: '写真・PDFから選ぶ', fn: function () { pickImage(go); } }, { label: 'カメラで撮る', cls: 'btn-primary', fn: function () { pickImage(go, false, true); } }]);
}
function showTaken(id, s, t, im) {
  modal(t, '<p>文字が横に読める向きになっていますか。</p><div class="full"><img id="tk" alt="撮った寄せ書き" src="data:image/jpeg;base64,' + im + '" style="max-height:52vh;object-fit:contain"></div>', [{ label: '撮り直す', fn: function () { takeYose(id, s); } }, { label: '向きを変える', fn: function (b) { hold(b, true, '回しています…'); turn90(im).then(function (x) { im = x; $('tk').src = 'data:image/jpeg;base64,' + x; hold(b, false); }); } }, { label: 'これで入れる', cls: 'btn-primary', fn: function (b) { hold(b, true, '入れています…'); api('saveInsert', { ev: id, sex: s, image: im }).then(function (r) { setYose(r.key, true); closeModal(); keep(); toast('入れました'); }).catch(function (e) { hold(b, false); oops(e); }); } }], true);
}
function turn90(b64) {
  return new Promise(function (ok) { var i = new Image(); i.onload = function () { var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.naturalHeight; c.height = i.naturalWidth; g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(i, 0, 0); ok(jpg(c, 0.92).split(',')[1]); }; i.src = 'data:image/jpeg;base64,' + b64; });
}
function evByNo(no) { for (var i = 0; i < D.events.length; i++) if (D.events[i].no === no) return D.events[i]; return null; }
function pl(id) { for (var i = 0; i < D.players.length; i++) if (D.players[i].id === id) return D.players[i]; return null; }
function teamsSet(sex) { for (var i = 0; i < D.players.length; i++) if (D.players[i].sex === sex && D.players[i].ab) return true; return false; }
// その行事に出る選手（Ａだけの行事は、Ａが決まるまで全員を出す）
function members(e, sex) { var x = (D.absent && D.absent[e.id]) || []; return allMembers(e, sex).filter(function (p) { return x.indexOf(p.id) < 0; }); }
function allMembers(e, sex) {
  var o = D.players.filter(function (p) { return p.sex === sex && (e.target !== 'Ａ' || !teamsSet(sex) || p.ab === 'Ａ'); });
  return o.sort(function (a, b) { return a.no - b.no; });
}
function essayOf(e, p) { for (var i = 0; i < D.essays.length; i++) if (D.essays[i].ev === e && D.essays[i].pl === p) return D.essays[i]; return null; }
function resultsOf(e, sex) { return D.results.filter(function (r) { return r.ev === e && r.sex === sex; }).sort(function (a, b) { return a.order - b.order; }); }
function callName(id) { var p = pl(id); return p ? p.call : '？'; }
function pairName(a) { return (a || []).map(callName).join('・'); }

/* ================= 画面の切り替え ================= */
var NAV = [['home', '全体', 'M3 11l9-7 9 7v9H3z M9 20v-6h6v6'], ['essay', '作文', 'M6 3h8l4 4v14H6z M14 3v4h4 M9 12h6 M9 16h6'], ['result', '結果', 'M4 5h16v14H4z M12 5v14 M4 12h16'], ['photo', '写真', 'M4 7h4l2-3h4l2 3h4v12H4z M12 10a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4'], ['book', '冊子', 'M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2z M12 6v14'], ['roster', '名簿', 'M8 11a3 3 0 100-6 3 3 0 000 6z M2.5 20c0-4 2.5-6 5.5-6s5.500 2 5.500 6 M16 5h5 M16 10h5 M17 15h4']];
var TITLES = { home: '記録集づくり', essay: '作文', result: '試合結果', photo: '写真を選ぶ', roster: '選手名簿', queue: '作文を入れる', form: '試合結果を入れる', score: 'スコアから取り込む', book: '冊子', words: '冊子の文字' };
function nav(page, evId, sex) {
  if (DIRTY) { askLeave(function () { nav(page, evId, sex); }); return; }
  if (typeof clearPrint === 'function') clearPrint();
  V.page = page; if (evId) V.ev = evId; if (sex) V.sex = sex;
  if (page === 'photo') PH = null; if (page === 'words') BF = null;
  render(); window.scrollTo(0, 0);
}
function askLeave(go) { modal('保存していません', '<p>この画面で入れた内容は、まだ保存されていません。</p>', [{ label: '続けて入れる', cls: 'btn-primary' }, { label: '保存しないで離れる', cls: 'btn-danger', fn: function () { DIRTY = false; Q = []; F = null; BF = null; closeModal(); go(); } }]); }
function goBack() { if (V.page === 'home') { location.href = PORTAL; return; } nav(V.page === 'queue' ? 'essay' : (V.page === 'form' || V.page === 'score' ? 'result' : (V.page === 'words' ? (BF ? 'words' : 'book') : 'home'))); }
window.addEventListener('beforeunload', function (e) { if (DIRTY) { e.preventDefault(); e.returnValue = ''; } });
function dock(html) { $('dock').hidden = !html; $('dockIn').innerHTML = html || ''; }
function render() {
  if (!V.ev || !ev(V.ev)) V.ev = defaultEvent();
  $('title').textContent = TITLES[V.page]; $('back').hidden = false; $('back').textContent = V.page === 'home' ? 'ICGRスタッフ' : 'もどる'; $('who').textContent = D.me.name;
  var h = ''; for (var i = 0; i < NAV.length; i++) h += '<button class="' + (NAV[i][0] === V.page || (V.page === 'queue' && NAV[i][0] === 'essay') || ((V.page === 'form' || V.page === 'score') && NAV[i][0] === 'result') || (V.page === 'words' && NAV[i][0] === 'book') ? 'on' : '') + '" onclick="nav(\'' + NAV[i][0] + '\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + NAV[i][2] + '"/></svg>' + NAV[i][1] + '</button>';
  $('navIn').innerHTML = h; $('nav').hidden = false; dock('');
  ({ home: vHome, essay: vEssay, result: vResult, photo: vPhoto, roster: vRoster, queue: vQueue, form: vForm, score: vScore, book: vBook, words: vWords })[V.page]();
}
function defaultEvent() { var t = D.today, l = D.events[0].id; for (var i = 0; i < D.events.length; i++) if (D.events[i].start <= t) l = D.events[i].id; return l; }
function evTabs() { var h = '<div class="ev-pick">'; for (var i = 0; i < D.events.length; i++) h += '<button class="' + (D.events[i].id === V.ev ? 'on' : '') + '" onclick="nav(\'' + V.page + '\',\'' + D.events[i].id + '\')">' + esc(D.events[i].name) + '</button>'; return h + '</div>'; }
function sexTabs() { return '<div class="tabs">' + ['男子', '女子'].map(function (s) { return '<button class="' + (s === V.sex ? 'on' : '') + '" onclick="nav(\'' + V.page + '\',\'\',\'' + s + '\')">' + s + '</button>'; }).join('') + '</div>'; }

/* ================= 全体 ================= */
function countEssay(e, sex) { var m = members(e, sex), n = 0; for (var i = 0; i < m.length; i++) if (essayOf(e.id, m[i].id)) n++; return [n, m.length]; }
function vHome() {
  var h = '<h2>行事ごとの集まりぐあい</h2><p class="lead">行を押すと、その画面が開きます。</p><div class="evs">';
  for (var i = 0; i < D.events.length; i++) {
    var e = D.events[i], a = countEssay(e, '男子'), b = countEssay(e, '女子'), rm = resultsOf(e.id, '男子').length, rf = resultsOf(e.id, '女子').length, k = D.picks[e.id] || { cover: [], scene: [] };
    var done = a[1] + b[1] > 0 && a[0] === a[1] && b[0] === b[1];
    h += '<div class="card"><h2>' + esc(e.name) + '</h2><p class="small muted">' + esc(e.days) + '　' + esc(e.place) + (e.start > D.today ? '' : (e.end >= D.today ? '　<span class="chip chip-theme">開催中</span>' : '')) + '</p>' +
      line('essay', e.id, '作文', '<span class="nb">男子 ' + zen(a[0]) + '／' + zen(a[1]) + '人</span>　<span class="nb">女子 ' + zen(b[0]) + '／' + zen(b[1]) + '人</span>' + (done ? '　<span class="chip chip-ok">そろいました</span>' : '')) +
      line('result', e.id, '結果', rm + rf ? '男子 ' + zen(rm) + '件　女子 ' + zen(rf) + '件' : '<span class="muted">まだ入っていません</span>') +
      line('photo', e.id, '写真', k.cover.length + k.scene.length ? '扉 ' + zen(k.cover.length) + '枚　様子 ' + zen(k.scene.length) + '枚' : '<span class="muted">まだ選んでいません</span>') + '</div>';
  }
  var yc = function (s) { return zen(YOSE.filter(function (y) { return hasYose(y.id + s); }).length) + '／' + zen(YOSE.length) + '回'; };
  h += '<div class="card"><h2>寄せ書き</h2>' + line('essay', '', '寄せ書き', '<span class="nb">男子 ' + yc('男子') + '</span>　<span class="nb">女子 ' + yc('女子') + '</span>') + '</div>';
  $('main').innerHTML = h + '</div>';
}
function line(p, e, t, v) { return '<button class="prog" onclick="nav(\'' + p + '\',\'' + e + '\')"><b>' + t + '</b><span class="v">' + v + '</span><i>開く</i></button>'; }

/* ================= 作文の一覧 ================= */
function vEssay() {
  var e = ev(V.ev), m = members(e, V.sex), rest = [], h = evTabs() + sexTabs(), i, c, off = allMembers(e, V.sex).filter(function (p) { return m.indexOf(p) < 0; });
  for (i = 0; i < m.length; i++) if (!essayOf(e.id, m[i].id)) rest.push(m[i]);
  if (e.target === 'Ａ' && !teamsSet(V.sex)) h += '<p class="banner banner-theme">Ａチームが決まるまで、全員を並べています。決まったら「名簿」でＡ・Ｂを選んでください。</p>';
  h += '<div class="card"><div class="res-head"><h3>' + V.sex + '　' + zen(m.length - rest.length) + '／' + zen(m.length) + '人</h3>' + (rest.length ? '<button class="link" onclick="copyRest()">まだの選手の名前をコピー</button>' : '<span class="chip chip-ok">そろいました</span>') + '</div></div><div class="sheets">';
  var ids = [];
  for (i = 0; i < m.length; i++) {
    c = essayOf(e.id, m[i].id);
    if (!c) { h += '<button class="sheet none" onclick="askAbsent(\'' + m[i].id + '\',true)"><div class="im"><span>まだ</span></div><span class="nm">' + esc(m[i].name) + '</span></button>'; continue; }
    if (!TH[c.id]) ids.push(c.id);
    h += '<button class="sheet" onclick="openEssay(\'' + c.id + '\')"><div class="im" id="t_' + c.id + '">' + (TH[c.id] ? '<img alt="" src="' + TH[c.id] + '">' : '<span>読み込み中</span>') + '</div><span class="nm">' + esc(m[i].name) + '</span>' + (c.warn ? '<span class="chip chip-warn">' + esc(c.warn) + '</span>' : '') + '</button>';
  }
  h += '</div>'; if (off.length) h += '<h3>参加しなかった選手</h3><div class="chips">' + off.map(function (p) { return '<button class="chipbtn" onclick="askAbsent(\'' + p.id + '\',false)">' + esc(p.name) + '</button>'; }).join('') + '</div>';
  $('main').innerHTML = h + yoseList();
  dock('<button class="btn btn-primary btn-block" onclick="pick()">作文を入れる（PDF・写真）</button>');
  loadThumbs('essayThumbs', ids, function (id) { return $('t_' + id); });
}
function askAbsent(id, on) {
  var p = pl(id), e = ev(V.ev);
  modal(p.name + '　' + e.name, on ? '<p>作文はまだ入っていません。この行事に参加しなかったときは、「参加しなかった」にすると、作文の数に入れず、冊子のページも作りません。</p>' : '<p>参加した選手に戻します。</p>', [{ label: '閉じる' }, { label: on ? '参加しなかった' : '参加に戻す', cls: 'btn-primary', fn: function (b) { hold(b, true); api('saveAbsent', { ev: e.id, pl: id, on: on }).then(function (r) { D.absent = r.absent; closeModal(); keep(); }).catch(function (x) { hold(b, false); oops(x); }); } }]);
}
function loadThumbs(action, ids, box) {
  var next = function () {
    var part = ids.splice(0, 12); if (!part.length) return;
    api(action, { ids: part }).then(function (r) {
      for (var i = 0; i < part.length; i++) { var b = box(part[i]); if (r.thumbs[part[i]]) { TH[part[i]] = 'data:image/jpeg;base64,' + r.thumbs[part[i]]; if (b) b.innerHTML = '<img alt="" src="' + TH[part[i]] + '">'; } else if (b) b.innerHTML = '<span>表示できません</span>'; }
      next();
    }).catch(oops);
  };
  next();
}
function copyRest() {
  var e = ev(V.ev), t = members(e, V.sex).filter(function (p) { return !essayOf(e.id, p.id); }).map(function (p) { return p.name; }).join('、');
  var ok = function () { toast('コピーしました'); }, ng = function () { modal('まだの選手', '<p class="body-text">' + esc(t) + '</p>', [{ label: '閉じる' }]); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, ng); else ng();
}
function openEssay(id) {
  var c = D.essays.filter(function (x) { return x.id === id; })[0], p = pl(c.pl), e = ev(c.ev);
  modal(p.name + '　' + e.name, '<div class="full" id="full"><p class="muted">読み込んでいます…</p></div><p class="hint">' + esc(c.by) + '先生が入れました</p>', [
    { label: '選手を直す', fn: function () { fixPlayer(c); } }, { label: '削除する', cls: 'btn-danger', fn: function () { askDelete(c); } }, { label: '閉じる', cls: 'btn-primary' }], true);
  api('essayImage', { id: id }).then(function (r) { if ($('full')) $('full').innerHTML = [r.title, r.head, r.body].map(function (x) { return '<img alt="" src="data:image/jpeg;base64,' + x + '">'; }).join(''); }).catch(function (er) { if ($('full')) $('full').innerHTML = '<p class="err">' + esc(er.message) + '</p>'; });
}
function options(e, sel) {
  var h = '<option value="">選手を選ぶ</option>';
  ['男子', '女子'].forEach(function (s) { h += '<optgroup label="' + s + '">'; allMembers(e, s).forEach(function (p) { h += '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }); h += '</optgroup>'; });
  return h;
}
function fixPlayer(c) {
  modal('選手を直す', '<p>いまは「' + esc(pl(c.pl).name) + '」さんの作文になっています。選んだ選手の作文がもう入っているときは、２人の作文を入れ替えます。</p><select id="fp">' + options(ev(c.ev), c.pl) + '</select>', [{ label: 'やめる' }, { label: '直す', cls: 'btn-primary', fn: function (b) {
    var to = $('fp').value; if (!to || to === c.pl) { closeModal(); return; }
    hold(b, true);
    api('moveEssay', { id: c.id, pl: to }).then(function (r) { var o = essayOf(c.ev, to); if (o) o.pl = c.pl; c.pl = to; closeModal(); render(); toast(r.swapped ? '２人の作文を入れ替えました' : '直しました'); }).catch(function (e) { hold(b, false); oops(e); });
  } }]);
}
function askDelete(c) {
  modal('この作文を削除しますか', '<p>' + esc(pl(c.pl).name) + 'さんの作文を消します。もう一度使うときは、紙から入れ直します。</p>', [{ label: 'やめる' }, { label: '削除する', cls: 'btn-danger', fn: function (b) {
    hold(b, true, '削除中…');
    api('deleteEssay', { id: c.id }).then(function () { D.essays = D.essays.filter(function (x) { return x.id !== c.id; }); closeModal(); render(); toast('削除しました'); }).catch(function (e) { hold(b, false); oops(e); });
  } }]);
}

/* ================= 作文を入れる ================= */
function pick() { $('file').value = ''; $('file').click(); }
$('file').addEventListener('change', function () { if (this.files.length) addFiles([].slice.call(this.files)); });
document.addEventListener('dragover', function (e) { if (D && (V.page === 'essay' || V.page === 'queue')) e.preventDefault(); });
document.addEventListener('drop', function (e) { if (D && (V.page === 'essay' || V.page === 'queue') && e.dataTransfer.files.length) { e.preventDefault(); addFiles([].slice.call(e.dataTransfer.files)); } });
function loadScript(src) { return new Promise(function (ok, ng) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { ng(new Error(NET_ERROR)); }; document.head.appendChild(s); }); }
function pdfLib() { if (window.pdfjsLib) return Promise.resolve(); return loadScript(PDF_LIB).then(function () { pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER; }); }
function bytes(f) { return new Promise(function (ok, ng) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { ng(new Error('ファイルを開けませんでした。')); }; r.readAsArrayBuffer(f); }); }
function imageCanvas(f) {
  return new Promise(function (ok, ng) {
    var i = new Image(), rd = new FileReader();
    i.onload = function () { var k = Math.min(1, 4200 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c); };
    i.onerror = function () { ng(new Error('写真を開けませんでした。JPEGかPDFで入れてください。')); };
    rd.onload = function () { i.src = rd.result; }; rd.onerror = i.onerror; rd.readAsDataURL(f);
  });
}
function addFiles(files) {
  if (WORK) { toast('いま読み取っています。終わってから入れてください。', true); return; }
  WORK = { done: 0, total: files.length }; SKIP = 0; V.page = 'queue'; DIRTY = true; render();
  var chain = Promise.resolve();
  files.forEach(function (f) {
    chain = chain.then(function () {
      if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
        return pdfLib().then(function () { return bytes(f); }).then(function (b) { return pdfjsLib.getDocument({ data: b, isEvalSupported: false }).promise; }).then(function (pdf) {
          WORK.total += pdf.numPages - 1; var c2 = Promise.resolve();
          for (var n = 1; n <= pdf.numPages; n++) (function (n) { c2 = c2.then(function () { return pdf.getPage(n); }).then(function (pg) {
            var v = pg.getViewport({ scale: 1 }), s = 3500 / Math.max(v.width, v.height), vp = pg.getViewport({ scale: s }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
            return pg.render({ canvasContext: c.getContext('2d', { willReadFrequently: true }), viewport: vp }).promise.then(function () { return addPage(c, f.name + '　' + zen(n) + 'ページ', 'PDF'); });
          }); })(n);
          return c2;
        });
      }
      return imageCanvas(f).then(function (c) { return addPage(c, f.name, '写真'); });
    }).catch(function (e) { Q.push({ from: f.name, fail: e && e.name === 'PasswordException' ? 'PDFにパスワードがかかっています。' : (e.message && /[ぁ-ん]/.test(e.message) ? e.message : 'このファイルは開けませんでした。'), dead: true }); WORK.done++; });
  });
  chain.then(function () { WORK = null; if (!Q.length) { DIRTY = false; if (V.page === 'queue') { nav('essay'); toast('白紙のページだけでした。紙の表と裏を確かめてください。', true); } } else if (V.page === 'queue') render(); });
}
function addPage(c, from, via) {
  return new Promise(function (ok) { setTimeout(function () {
    var it = { from: from, via: via, ev: '', pl: '', saved: false };
    if (blankPage(c)) { SKIP++; if (WORK) WORK.done++; render(); setTimeout(ok, 20); return; }
    try { take(it, readSheet(c), c); } catch (e) { it.fail = 'この紙は読み取れませんでした。'; it.dead = true; }
    Q.push(it); if (WORK) WORK.done++; render(); setTimeout(ok, 20);
  }, 20); });
}
function take(it, r, c) {
  if (!r.ok) { it.fail = r.reason; it.canvas = c; it.qr = r.qr; return; }
  it.fail = ''; it.canvas = null; it.img = r; it.warn = r.warn.slice();
  if (r.yose) {
    var y = yoseBy('no', r.qr.no); if (!y) { it.fail = 'この寄せ書きの行事が分かりません。'; it.dead = true; return; }
    if (r.qr.year !== D.year) it.warn.push('別の年度の用紙です');
    it.yose = true; it.ev = y.id; it.sex = r.yose.sex; return;
  }
  var e = r.qr ? evByNo(r.qr.no) : null;
  if (r.qr && r.qr.year !== D.year) it.warn.push('別の年度の用紙です');
  if (!e) it.warn.push('行事が読めませんでした。行事を確かめてください');
  it.ev = e ? e.id : V.ev; it.by = '';
  if (r.mark && D.players.some(function (p) { return p.num; })) { // ナンバーで判別。読めないときは当てずっぽうにせず、空けておく
    it.pl = '';
    if (r.mark.state === 'none') it.warn.push('ナンバーが塗られていません');
    else if (r.mark.state === 'many') it.warn.push('ナンバーが２つ塗られています');
    else {
      D.players.forEach(function (p) { if (p.sex === r.mark.sex && p.num === r.mark.num) it.pl = p.id; });
      if (it.pl) it.by = r.mark.sex + zen(r.mark.num) + '番'; else it.warn.push(r.mark.sex + zen(r.mark.num) + '番の選手が名簿にいません');
    }
  } else it.pl = nextPlayer(it.ev, '');
}
function used(evId, except) { var o = {}; for (var i = 0; i < Q.length; i++) if (Q[i] !== except && !Q[i].fail && Q[i].ev === evId && Q[i].pl) o[Q[i].pl] = (o[Q[i].pl] || 0) + 1; return o; }
function order(evId) { var e = ev(evId), a = members(e, '男子'), b = members(e, '女子'); return V.sex === '女子' ? b.concat(a) : a.concat(b); }
// まだ作文がなく、この画面でも割り当てていない選手を、名簿順に当てる
function nextPlayer(evId, after) {
  var l = order(evId), u = used(evId), from = 0, i;
  if (after) for (i = 0; i < l.length; i++) if (l[i].id === after) from = i + 1;
  for (i = from; i < l.length; i++) if (!u[l[i].id] && !essayOf(evId, l[i].id)) return l[i].id;
  return '';
}
function vQueue() {
  var h = '', i, live = Q.filter(function (q) { return !q.saved; }), okN = 0, stop = 0, u;
  if (WORK) h += '<div class="card" role="status"><b>読み取っています　' + zen(WORK.done) + '／' + zen(WORK.total) + '枚</b><div class="bar"><i style="width:' + Math.round(WORK.done / Math.max(1, WORK.total) * 100) + '%"></i></div></div>';
  else h += '<div class="card"><h2>名前が合っているか確かめてください</h2><p class="small">名簿の順に当てはめています。紙に書かれた氏名と、下の欄の選手が違うときは選び直してください。休みの選手がいてずれたときや、女子が先の束のときは、直したあとに「ここから下を名簿順にする」を押します。</p>' + (SKIP ? '<p class="small muted" style="margin:0">白紙のページを' + zen(SKIP) + '枚とばしました。</p>' : '') + '</div>';
  var numbered = live.some(function (q) { return q.img && q.img.mark && D.players.some(function (p) { return p.num; }); });
  if (numbered) h = h.replace(/名簿の順に当てはめています。.*?押します。/, '塗りつぶされたナンバーで選手を当てはめています。紙に書かれた氏名と違うときは選び直してください。');
  for (i = 0; i < Q.length; i++) {
    var q = Q[i]; if (q.saved) continue;
    if (q.fail) { stop++; h += '<div class="q bad"><div class="q-h"><span>' + esc(q.from) + '</span><button class="link" onclick="drop(' + i + ')">この紙を外す</button></div><p><b>' + esc(q.fail) + '</b></p>' + (q.dead ? '' : '<p class="small">紙の四隅が写っているか見てください。撮り直して入れるか、四隅を手で合わせると読み取れます。</p><button class="btn btn-ghost" onclick="corners(' + i + ')">四隅を手で合わせる</button>') + '</div>'; continue; }
    if (q.yose) {
      var yd = dupYose(q); if (yd) stop++; else okN++;
      h += '<div class="q' + (yd ? ' bad' : '') + '"><div class="q-h"><span>' + esc(q.from) + '</span><button class="link" onclick="drop(' + i + ')">この紙を外す</button></div><div class="q-g"><div><img style="width:100%;max-width:220px;border:1px solid var(--line,#ccc)" alt="寄せ書き" src="' + q.img.thumb + '"></div><div><p><b>寄せ書き</b></p><p>' + esc(yoseBy('id', q.ev).name) + '　' + q.sex + '</p>' + (yd ? '<p class="err">同じ行事の寄せ書きが２枚あります。どちらかを外してください</p>' : (hasYose(q.ev + q.sex) ? '<p><span class="chip chip-warn">いま入っている寄せ書きと入れ替えます</span></p>' : '')) + q.warn.map(function (w) { return '<p><span class="chip chip-warn">' + esc(w) + '</span></p>'; }).join('') + '<button class="link" onclick="showQ(' + i + ')">全体を見る</button></div></div></div>'; continue;
    }
    u = used(q.ev, q); var dup = q.pl && u[q.pl], old = q.pl && essayOf(q.ev, q.pl), bad = !q.pl || dup;
    if (bad) stop++; else okN++;
    h += '<div class="q' + (bad ? ' bad' : '') + '"><div class="q-h"><span>' + esc(q.from) + '</span><button class="link" onclick="drop(' + i + ')">この紙を外す</button></div><div class="q-g"><div><img class="hd" alt="紙に書かれた所属と氏名" src="' + q.img.head + '"><img class="hd" alt="紙に書かれた題名" src="' + q.img.title + '"></div><div>' +
      '<select aria-label="選手" onchange="setQ(' + i + ',\'pl\',this.value)">' + options(ev(q.ev), q.pl) + '</select>' +
      '<select aria-label="行事" style="margin-top:8px;font-weight:400" onchange="setQ(' + i + ',\'ev\',this.value)">' + D.events.map(function (e) { return '<option value="' + e.id + '"' + (e.id === q.ev ? ' selected' : '') + '>' + esc(e.name) + '</option>'; }).join('') + '</select>' +
      (q.by ? '<p style="margin-top:8px"><span class="chip chip-ok">ナンバー　' + q.by + '</span></p>' : '') + (!q.pl ? '<p class="err">選手を選んでください</p>' : (dup ? '<p class="err">同じ選手が２枚あります</p>' : (old ? '<p><span class="chip chip-warn">いま入っている作文と入れ替えます</span></p>' : ''))) +
      q.warn.map(function (w) { return '<p><span class="chip chip-warn">' + esc(w) + '</span></p>'; }).join('') +
      '<button class="link" onclick="showQ(' + i + ')">全体を見る</button>' + (i < Q.length - 1 && q.pl && !numbered ? '<button class="link" onclick="reflow(' + i + ')">ここから下を名簿順にする</button>' : '') + '</div></div></div>';
  }
  if (!live.length && !WORK) h += '<div class="card center"><p>保存できました。</p><button class="btn btn-primary" onclick="nav(\'essay\')">一覧を見る</button></div>';
  $('main').innerHTML = h;
  dock(WORK || !live.length ? '' : '<div class="btn-row"><button class="btn btn-ghost" onclick="pick()">紙を足す</button><button class="btn btn-primary" id="saveAll" onclick="saveQ()"' + (okN ? '' : ' disabled') + '>' + (stop && okN ? zen(okN) + '枚だけ保存する' : zen(okN) + '枚を保存する') + '</button></div>');
}
function dupYose(q) { return Q.some(function (x) { return x !== q && x.yose && !x.fail && !x.saved && x.ev === q.ev && x.sex === q.sex; }); }
function setQ(i, k, v) { Q[i][k] = v; if (k === 'pl') Q[i].by = ''; if (k === 'ev' && !Q[i].by) { Q[i].pl = ''; Q[i].pl = nextPlayer(v, ''); } keep(); }
function drop(i) { Q.splice(i, 1); if (!Q.filter(function (q) { return !q.saved; }).length) { DIRTY = false; Q = []; nav('essay'); } else render(); }
function reflow(i) {
  var e = Q[i].ev, prev = Q[i].pl, j, top = true;
  for (j = 0; j < i; j++) if (!Q[j].fail && !Q[j].saved && Q[j].ev === e) top = false;
  if (top) V.sex = pl(prev).sex; // いちばん上を女子にしたら、女子→男子の順で当てる
  for (j = i + 1; j < Q.length; j++) if (!Q[j].fail && !Q[j].saved && Q[j].ev === e && !Q[j].by) Q[j].pl = '';
  for (j = i + 1; j < Q.length; j++) if (!Q[j].fail && !Q[j].saved && Q[j].ev === e && !Q[j].by) { Q[j].pl = nextPlayer(e, prev); if (Q[j].pl) prev = Q[j].pl; else break; }
  render(); toast('名簿順に並べ直しました');
}
function showQ(i) { var r = Q[i].img; if (r.page) { modal('読み取った寄せ書き', '<div class="full"><img alt="" src="' + r.page + '"></div>', [{ label: '閉じる', cls: 'btn-primary' }], true); return; } modal('読み取った作文', '<div class="full"><img alt="" src="' + r.title + '"><img alt="" src="' + r.head + '"><img alt="" src="' + r.body + '"></div>', [{ label: '閉じる', cls: 'btn-primary' }], true); }
var SKIP = 0, CP = null;
function corners(i) { CP = { i: i, pts: [], src: Q[i].canvas.toDataURL('image/jpeg', .7) }; drawCorners(); }
function drawCorners() {
  var n = ['左上', '右上', '右下', '左下'], k = CP.pts.length;
  modal(k < 4 ? n[k] + 'の黒い四角を押してください' : '四隅がそろいました', '<p class="hint">紙に書かれた文字が読める向きで見たときの場所です。</p><div class="corner" id="cn"><img alt="" src="' + CP.src + '">' + CP.pts.map(function (p) { return '<i style="left:' + p[0] * 100 + '%;top:' + p[1] * 100 + '%"></i>'; }).join('') + '</div>', [
    { label: 'やめる' }, { label: '１つ戻す', fn: function () { CP.pts.pop(); drawCorners(); } }, { label: 'これで読み取る', cls: 'btn-primary', fn: function (b) {
      if (CP.pts.length < 4) { toast('あと' + zen(4 - CP.pts.length) + 'か所押してください', true); return; }
      hold(b, true, '読み取り中…');
      setTimeout(function () { var q = Q[CP.i], c = q.canvas, r = readSheet(c, CP.pts.map(function (p) { return [p[0] * c.width, p[1] * c.height]; })); if (!r.ok) { hold(b, false); toast(r.reason, true); return; } take(q, r, c); closeModal(); render(); }, 30);
    } }], true);
  $('cn').onclick = function (e) { if (CP.pts.length > 3) return; var r = $('cn').getBoundingClientRect(), s = document.querySelector('.modal').scrollTop; CP.pts.push([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]); drawCorners(); document.querySelector('.modal').scrollTop = s; };
}
function saveQ() {
  var list = Q.filter(function (q) { return !q.saved && !q.fail && (q.yose ? !dupYose(q) : q.pl && !used(q.ev, q)[q.pl]); }), olds = list.filter(function (q) { return q.yose ? hasYose(q.ev + q.sex) : essayOf(q.ev, q.pl); });
  var go = function () {
    closeModal(); var n = 0, b = $('saveAll'); b.disabled = true; $('main').inert = true;
    var step = function () {
      if (n >= list.length) { $('main').inert = false; var left = Q.filter(function (q) { return !q.saved; }).length; if (!left) { DIRTY = false; Q = []; var f1 = list.filter(function (q) { return !q.yose; })[0]; if (f1) { V.ev = f1.ev; V.sex = pl(f1.pl).sex; } nav('essay'); } else render(); toast(zen(n) + '枚を保存しました'); return; }
      var q = list[n], raw = function (s) { return s.split(',')[1]; };
      var bad = function (e) { $('main').inert = false; render(); toast((n ? zen(n) + '枚は保存できました。残りは保存できていません。' : '') + e.message, true); };
      b.textContent = '保存しています　' + zen(n + 1) + '／' + zen(list.length);
      if (q.yose) { api('saveInsert', { ev: q.ev, sex: q.sex, image: raw(q.img.page) }).then(function (r) { setYose(r.key, true); q.saved = true; n++; step(); }).catch(bad); return; }
      api('saveEssay', { ev: q.ev, pl: q.pl, body: raw(q.img.body), title: raw(q.img.title), head: raw(q.img.head), thumb: raw(q.img.thumb), via: q.via, warn: q.warn.filter(function (w) { return /薄い|書かれて/.test(w); }).join('、'), replace: !!essayOf(q.ev, q.pl) }).then(function (r) {
        D.essays = D.essays.filter(function (x) { return x.id !== r.replaced; }); D.essays.push(r.essay); TH[r.essay.id] = q.img.thumb; q.saved = true; n++; step();
      }).catch(bad);
    };
    step();
  };
  if (olds.length) modal('入れ替えますか', '<p>次のものは、もう入っています。新しいものに入れ替えます。</p><p><b>' + olds.map(function (q) { return q.yose ? '寄せ書き ' + esc(yoseBy('id', q.ev).name) + ' ' + q.sex : esc(pl(q.pl).name); }).join('、') + '</b></p>', [{ label: 'やめる' }, { label: '入れ替えて保存', cls: 'btn-primary', fn: go }]); else go();
}

/* ================= 試合結果 ================= */
function sc(a, b) { return '<span class="' + (a > b ? 'maru' : 'num') + '">' + a + '</span>－<span class="' + (b > a ? 'maru' : 'num') + '">' + b + '</span>'; }
function rows(gs, pair) { return '<table class="gm">' + gs.map(function (g) { return '<tr class="' + (g.a > g.b ? 'win' : '') + '">' + (pair ? '<td>' + esc(pairName(g.p)) + '</td>' : '<td>' + esc(g.st || '') + '</td>') + '<td class="s">' + sc(g.a, g.b) + '</td><td>' + esc(g.op || '（相手の名前がまだ）') + (g.club ? '<small>' + esc(g.club) + '</small>' : '') + '</td></tr>'; }).join('') + '</table>'; }
function tally(gs) { var w = 0, l = 0; gs.forEach(function (g) { if (g.a > g.b) w++; else if (g.b > g.a) l++; }); return [w, l]; }
function vResult() {
  var rs = resultsOf(V.ev, V.sex), h = evTabs() + sexTabs() + '<div id="scBox">' + scBanner() + '</div>', T = {}, i;
  loadScores(V.ev);
  ['団体', '個人'].forEach(function (k) {
    var l = rs.filter(function (r) { return r.kind === k; });
    h += '<h2>' + k + '戦</h2>';
    if (!l.length) { h += '<p class="empty card">まだ入っていません</p>'; return; }
    if (k === '団体') l.forEach(function (r) { var t = r.data.team || '岩手', x = tally(r.data.games); T[t] = T[t] || [0, 0]; if (x[0] > x[1]) T[t][0]++; else if (x[1] > x[0]) T[t][1]++; });
    if (k === '団体') { h += '<div class="card">'; for (var t in T) { var s = rs.filter(function (r) { return r.kind === '成績' && r.data.team === t; })[0]; h += '<div class="res-head"><b>' + esc(t) + '　' + zen(T[t][0]) + '勝' + zen(T[t][1]) + '敗' + (s && s.data.rank ? '　' + esc(s.data.rank) : '') + '</b><button class="link" onclick="editRank(\'' + esc(t) + '\')">順位を入れる</button></div>'; } h += '</div>'; }
    l.forEach(function (r) {
      var x = tally(r.data.games), d = r.data;
      h += '<div class="card"><div class="res-head"><h3>' + (k === '団体' ? esc((d.stage ? d.stage + '　' : '') + d.team + ' 対 ' + d.opp) : esc(pairName(d.p))) + '</h3><span>' + (k === '団体' ? sc(x[0], x[1]) : zen(x[0]) + '勝' + zen(x[1]) + '敗' + (d.rank ? '　' + esc(d.rank) : '')) + '</span></div>' + rows(d.games, k === '団体') + '<div style="text-align:right"><button class="link" onclick="editResult(\'' + r.id + '\')">直す</button></div></div>';
    });
  });
  $('main').innerHTML = h;
  dock('<div class="btn-row"><button class="btn btn-primary" onclick="newResult(\'団体\')">団体戦を入れる</button><button class="btn btn-primary" onclick="newResult(\'個人\')">個人戦を入れる</button></div>');
}
function editRank(t) {
  var s = resultsOf(V.ev, V.sex).filter(function (r) { return r.kind === '成績' && r.data.team === t; })[0];
  modal(t + 'の順位', '<input type="text" id="rk" placeholder="例：第２位、予選リーグ３位" value="' + esc(s ? s.data.rank : '') + '">', [{ label: 'やめる' }, { label: '保存する', cls: 'btn-primary', fn: function (b) {
    hold(b, true); saveRes({ id: s && s.id, rev: s && s.rev, ev: V.ev, sex: V.sex, kind: '成績', label: t, score: $('rk').value.trim(), data: { team: t, rank: $('rk').value.trim() } }).then(function () { closeModal(); render(); toast('保存しました'); }).catch(function (e) { hold(b, false); oops(e); });
  } }]);
}
function saveRes(o) { return api('saveResult', o).then(function (r) { D.results = D.results.filter(function (x) { return x.id !== r.result.id; }); D.results.push(r.result); return r.result; }); }
function lastGoal(k) { var g = V.ev === 'K06' || (V.ev === 'K02' && k === '個人') ? 4 : 3; D.results.forEach(function (r) { if (r.ev === V.ev && r.kind === k && r.data.goal) g = r.data.goal; }); return g; }
function blankG(k) { return { p: [], a: null, b: null, op: '', club: '', st: '' }; }
// 岩手のチーム名：四県対抗は２チーム（強化指定のＡ・Ｂとは別）。前に入れた団体戦の選手から、どちらかを当てる
var TEAMS = { K02: ['岩手ブルー', '岩手レッド'] };
function guessTeam(ids) {
  if (!TEAMS[V.ev]) return '岩手';
  var c = {}, best = '', tie = false;
  resultsOf(V.ev, V.sex).forEach(function (r) { if (r.kind === '団体') r.data.games.forEach(function (g) { g.p.forEach(function (p) { if (ids.indexOf(p) >= 0) c[r.data.team] = (c[r.data.team] || 0) + 1; }); }); });
  for (var t in c) { if (!best || c[t] > c[best]) { best = t; tie = false; } else if (c[t] === c[best]) tie = true; }
  return tie ? '' : best;
}
function setTeam(t) { F.data.team = t; DIRTY = true; keep(); }
function teamField(d) {
  var l = TEAMS[V.ev]; if (!l) return '<label class="lbl" for="f_team_-1">岩手のチーム名</label>' + inp('team', -1, d.team, '例：岩手');
  return '<span class="lbl">岩手のチーム</span><div class="chips tight">' + l.concat(d.team && l.indexOf(d.team) < 0 ? [d.team] : []).map(function (t) { return '<button type="button" class="chipbtn' + (d.team === t ? ' on' : '') + '" aria-pressed="' + (d.team === t) + '" onclick="setTeam(\'' + esc(t) + '\')">' + esc(t) + '</button>'; }).join('') + '</div>';
}
function newResult(k) {
  var last = resultsOf(V.ev, V.sex).filter(function (r) { return r.kind === k; }).pop();
  F = { kind: k, goal: lastGoal(k), data: k === '団体' ? { team: guessTeam([]), opp: '', stage: last ? last.data.stage : '', games: [blankG(), blankG(), blankG()] } : { p: [], rank: '', games: [blankG()] } };
  if (k === '個人') F.data.games[0].st = '予選';
  V.page = 'form'; DIRTY = false; render(); window.scrollTo(0, 0);
}
function editResult(id) { var r = D.results.filter(function (x) { return x.id === id; })[0]; F = { id: r.id, rev: r.rev, kind: r.kind, goal: r.data.goal || 3, data: JSON.parse(JSON.stringify(r.data)) }; V.page = 'form'; DIRTY = false; render(); window.scrollTo(0, 0); }
function uniq(a) { var o = {}, r = []; a.forEach(function (x) { if (x && !o[x]) { o[x] = 1; r.push(x); } }); return r; }
function known() { var o = []; D.results.forEach(function (r) { if (r.sex === V.sex && r.data.games) r.data.games.forEach(function (g) { if (g.op) o.push({ op: g.op, club: g.club, opp: r.data.opp || '', ev: r.ev }); }); }); for (var k in SC) (SC[k].matches || []).forEach(function (m) { if (m.sex === V.sex && m.op) o.push({ op: m.op, club: m.club, opp: m.club, ev: k }); }); return o.reverse(); }
// 相手の候補：いまの対戦チーム、同じ行事、ほかの行事の順
function suggest(i) {
  var g = F.data.games[i], t = (g.op || '').trim(), seen = {}, l = known(), opp = F.data.opp || '';
  l.forEach(function (k) { if (opp && k.club === opp) k.club = ''; });
  l = l.filter(function (k) { var id = k.op + '|' + k.club; if (seen[id] || (t && k.op.indexOf(t) < 0) || (t === k.op && g.club === k.club)) return false; if (!t && opp && k.opp !== opp) return false; seen[id] = 1; return true; });
  l.sort(function (a, b) { return (b.opp === opp && opp ? 2 : 0) + (b.ev === V.ev ? 1 : 0) - (a.opp === opp && opp ? 2 : 0) - (a.ev === V.ev ? 1 : 0); });
  return l.slice(0, 6).map(function (k) { return '<button type="button" class="chipbtn" data-op="' + esc(k.op) + '" data-club="' + esc(k.club) + '" onclick="useOpp(' + i + ',this)">' + esc(k.op) + (k.club ? '（' + esc(k.club) + '）' : '') + '</button>'; }).join('');
}
function useOpp(i, b) { F.data.games[i].op = b.getAttribute('data-op'); F.data.games[i].club = b.getAttribute('data-club'); DIRTY = true; keep(); }
function keep() { var y = window.scrollY; render(); window.scrollTo(0, y); }
function ourPairs() { return uniq(D.results.filter(function (r) { return r.sex === V.sex; }).reduce(function (a, r) { return a.concat(r.kind === '個人' ? [r.data.p.join()] : (r.data.games || []).map(function (g) { return g.p.join(); })); }, []).filter(function (x) { return x.split(',').length === 2; }).reverse()).slice(0, 8); }
function pickPair(sel, fn) {
  if (sel.length === 2) return '<div class="chips tight" style="align-items:center"><b style="font-size:18px">' + esc(pairName(sel)) + '</b><button type="button" class="link" onclick="' + fn + '(\'\')">選び直す</button></div>';
  var h = '', taken = {}, m = members(ev(V.ev), V.sex);
  if (F.kind === '団体') F.data.games.forEach(function (g) { if (g.p !== sel) g.p.forEach(function (p) { taken[p] = 1; }); });
  if (!sel.length) { var ps = ourPairs().filter(function (x) { return x.split(',').every(function (p) { return !taken[p] && m.some(function (q) { return q.id === p; }); }); }); if (ps.length) h += '<p class="hint">前に組んだペア</p><div class="chips tight">' + ps.map(function (x) { return '<button type="button" class="chipbtn" onclick="' + fn + '(\'' + x + '\')">' + esc(pairName(x.split(','))) + '</button>'; }).join('') + '</div><p class="hint">または、１人ずつ選ぶ</p>'; }
  return h + '<div class="chips tight">' + m.filter(function (p) { return !taken[p.id] || sel.indexOf(p.id) >= 0; }).map(function (p) { return '<button type="button" class="chipbtn' + (sel.indexOf(p.id) >= 0 ? ' on' : '') + '" onclick="' + fn + '(\'' + p.id + '\')">' + esc(p.call) + '</button>'; }).join('') + '</div>';
}
function toggle(a, x) { if (!x) return []; if (x.indexOf(',') > 0) return x.split(','); var i = a.indexOf(x); if (i >= 0) a.splice(i, 1); else { if (a.length > 1) a.shift(); a.push(x); } return a; }
function scoreBtns(i) {
  var g = F.data.games[i], n = F.goal, l = [], k; for (k = 0; k < n; k++) l.push([n, k]); for (k = n - 1; k >= 0; k--) l.push([k, n]);
  var hit = false, h = '<div class="sc" role="group" aria-label="スコア">' + l.map(function (s) { var on = g.a === s[0] && g.b === s[1]; if (on) hit = true; return '<button type="button" class="' + (on ? 'on' + (s[0] < s[1] ? ' lose' : '') : '') + '" onclick="setScore(' + i + ',' + s[0] + ',' + s[1] + ')">' + s[0] + '－' + s[1] + '</button>'; }).join('');
  return h + '<button type="button" class="' + (g.a !== null && !hit ? 'on' : '') + '" style="font-size:15px" onclick="otherScore(' + i + ')">' + (g.a !== null && !hit ? g.a + '－' + g.b : 'ほか') + '</button></div>';
}
function setScore(i, a, b) { F.data.games[i].a = a; F.data.games[i].b = b; DIRTY = true; keep(); }
function otherScore(i) { var g = F.data.games[i], op = function (v) { var h = ''; for (var k = 0; k < 10; k++) h += '<option' + (k === (v || 0) ? ' selected' : '') + '>' + k + '</option>'; return h; }; modal('スコアを入れる', '<div class="two"><div><label class="lbl" for="oa">岩手</label><select id="oa">' + op(g.a) + '</select></div><div><label class="lbl" for="ob">相手</label><select id="ob">' + op(g.b) + '</select></div></div>', [{ label: 'やめる' }, { label: '決める', cls: 'btn-primary', fn: function () { var a = +$('oa').value, b = +$('ob').value; closeModal(); setScore(i, a, b); } }]); }
function gPick(i) { return function (x) { F.data.games[i].p = toggle(F.data.games[i].p, x); if (F.kind === '団体' && !F.data.team) F.data.team = guessTeam(F.data.games[i].p); DIRTY = true; keep(); }; }
function gp0(x) { gPick(0)(x); } function gp1(x) { gPick(1)(x); } function gp2(x) { gPick(2)(x); } function gp3(x) { gPick(3)(x); } function gp4(x) { gPick(4)(x); }
function pPick(x) { F.data.p = toggle(F.data.p, x); DIRTY = true; keep(); }
function inp(k, i, v, ph, list) { return '<input type="text" id="f_' + k + '_' + i + '" value="' + esc(v) + '" placeholder="' + esc(ph) + '"' + (list ? ' list="' + list + '"' : '') + ' oninput="typed(\'' + k + '\',' + i + ',this.value)"' + (k === 'opp' ? ' onchange="keep()"' : '') + '>'; }
function typed(k, i, v) { DIRTY = true; if (i < 0) F.data[k] = v; else { F.data.games[i][k] = v; if (k === 'op') $('sg_' + i).innerHTML = suggest(i); } }
function vForm() {
  var d = F.data, t = F.kind === '団体', e = ev(V.ev), h, i;
  var opps = uniq(D.results.map(function (r) { return r.data.opp; })), clubs = uniq(known().map(function (k) { return k.club; }));
  h = '<datalist id="dl_opp">' + opps.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist><datalist id="dl_club">' + clubs.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>';
  h += '<h2>' + esc(e.name) + '　' + V.sex + F.kind + '戦</h2><div class="card">';
  if (t) h += '<div class="two"><div>' + teamField(d) + '</div><div><label class="lbl" for="f_opp_-1">対戦相手</label>' + inp('opp', -1, d.opp, '例：青森', 'dl_opp') + '</div></div><label class="lbl" for="f_stage_-1">回戦・リーグ（書かなくてもよい）</label>' + inp('stage', -1, d.stage, '例：予選リーグ、１回戦');
  else h += '<b>岩手の選手</b>' + pickPair(d.p, 'pPick') + '<p class="hint">シングルスは１人だけ選びます。</p><label class="lbl" for="f_rank_-1">成績（書かなくてもよい）</label>' + inp('rank', -1, d.rank, '例：第３位、予選２位');
  h += '<label class="lbl">試合の長さ</label><div class="chips"><button type="button" class="chipbtn' + (F.goal === 3 ? ' on' : '') + '" onclick="F.goal=3;keep()">５ゲーム（３先取）</button><button type="button" class="chipbtn' + (F.goal === 4 ? ' on' : '') + '" onclick="F.goal=4;keep()">７ゲーム（４先取）</button></div></div>';
  for (i = 0; i < d.games.length; i++) {
    var g = d.games[i];
    h += '<div class="g"><div class="g-t"><b>' + (t ? zen(i + 1) + '番' : zen(i + 1) + '試合目') + '</b>' + (d.games.length > 1 ? '<button class="link" onclick="F.data.games.splice(' + i + ',1);DIRTY=true;keep()">外す</button>' : '') + '</div>';
    if (t) h += pickPair(g.p, 'gp' + i); else h += '<div class="chips tight">' + uniq(['予選', '決勝', '１回戦', '２回戦', '３回戦', '準々決勝', '準決勝'].concat(g.st)).map(function (s) { return '<button type="button" class="chipbtn' + (g.st === s ? ' on' : '') + '" onclick="F.data.games[' + i + '].st=F.data.games[' + i + '].st===\'' + s + '\'?\'\':\'' + s + '\';DIRTY=true;keep()">' + s + '</button>'; }).join('') + '</div>';
    h += scoreBtns(i) + '<div class="two"><div><label class="lbl" for="f_op_' + i + '">相手の選手</label>' + inp('op', i, g.op, '例：佐藤・鈴木') + '</div><div><label class="lbl" for="f_club_' + i + '">相手の所属（書かなくてもよい）</label>' + inp('club', i, g.club, '例：〇〇中', 'dl_club') + '</div></div><div class="chips tight" id="sg_' + i + '">' + suggest(i) + '</div></div>';
  }
  if (!t || d.games.length < 5) h += '<button class="btn btn-ghost btn-block" onclick="addG()">' + (t ? '対戦を足す' : '次の試合を足す') + '</button>';
  if (F.id) h += '<div class="center"><button class="link" style="color:var(--warn)" onclick="delRes()">この結果を削除する</button></div>';
  $('main').innerHTML = h;
  dock('<div class="btn-row">' + (F.id ? '' : '<button class="btn btn-ghost" onclick="saveForm(this,true)">保存して次を入れる</button>') + '<button class="btn btn-primary" onclick="saveForm(this)">保存する</button></div>');
}
function addG() { var l = F.data.games, g = blankG(); if (F.kind === '個人' && l.length) g.st = l[l.length - 1].st; l.push(g); DIRTY = true; keep(); }
function saveForm(b, more) {
  var d = F.data, t = F.kind === '団体', bad = '', k, warn = [];
  for (k in { team: 1, opp: 1, stage: 1, rank: 1 }) if (d[k] !== undefined) d[k] = d[k].trim();
  if (t && !d.team) bad = TEAMS[V.ev] ? TEAMS[V.ev].join('か') + 'を選んでください' : '岩手のチーム名を入れてください'; else if (t && !d.opp) bad = '対戦相手を入れてください'; else if (!t && !d.p.length) bad = '岩手の選手を選んでください';
  d.games.forEach(function (g, i) { g.op = g.op.trim(); g.club = g.club.trim(); var n = zen(i + 1) + (t ? '番' : '試合目'); if (bad) return; if (g.a === null) bad = n + 'のスコアを選んでください'; else if (t && !g.p.length) bad = n + 'の岩手の選手を選んでください'; else if (!g.op) warn.push(n); });
  if (bad) { toast(bad, true); return; }
  var x = tally(d.games), go = function () {
    hold(b, true); d.goal = F.goal; closeModal();
    saveRes({ id: F.id, rev: F.rev, ev: V.ev, sex: V.sex, kind: F.kind, label: t ? d.team + ' 対 ' + d.opp : pairName(d.p), score: x[0] + '-' + x[1], data: d }).then(function () { DIRTY = false; toast('保存しました'); var kd = F.kind, sc = d.games.some(function (g) { return g.src; }) && scList().some(function (m) { return !scDone(m); }); F = null; if (more) newResult(kd); else nav(sc ? 'score' : 'result'); }).catch(function (e) { hold(b, false); oops(e); });
  };
  if (warn.length) modal('相手の名前がありません', '<p>' + warn.join('、') + 'の相手の名前が空です。あとから「直す」で入れることもできます。</p>', [{ label: 'もどって入れる' }, { label: 'このまま保存', cls: 'btn-primary', fn: go }]); else go();
}
function delRes() { modal('この結果を削除しますか', '<p>消した結果は、画面からは元に戻せません。</p>', [{ label: 'やめる' }, { label: '削除する', cls: 'btn-danger', fn: function (b) { hold(b, true, '削除中…'); api('deleteResult', { id: F.id }).then(function () { D.results = D.results.filter(function (r) { return r.id !== F.id; }); DIRTY = false; closeModal(); nav('result'); toast('削除しました'); }).catch(function (e) { hold(b, false); oops(e); }); } }]); }

/* ================= スコアシステムから取り込む ================= */
function loadScores(id, force) {
  if (SC[id] && !force) return;
  SC[id] = { wait: true };
  api('listScores', { ev: id }).then(function (r) { SC[id] = r; }, function (e) { SC[id] = { err: e.message }; }).then(function () { if (V.ev !== id) return; if (V.page === 'score') render(); else if ($('scBox')) $('scBox').innerHTML = scBanner(); });
}
function flat(s) { return String(s || '').replace(/[\s　・]/g, ''); }
// もう入っている試合か（取り込んだもの、または同じ選手・相手・スコアで手で入れたもの）
function scDone(m) {
  var hit = '';
  D.results.forEach(function (r) { if (r.ev !== V.ev || r.sex !== m.sex || !r.data.games) return; r.data.games.forEach(function (g) {
    var p = r.kind === '個人' ? r.data.p : g.p;
    if (g.src === m.id) hit = 'src'; else if (!hit && !g.src && g.a === m.a && g.b === m.b && flat(g.op) === flat(m.op) && p.slice().sort().join() === m.p.slice().sort().join()) hit = 'same';
  }); });
  return hit;
}
// 団体戦の「岩手ブルー ２の③」（２つ目の対戦の３試合目）を読む。④からは練習試合扱い
function scTie(m) {
  var s = String(m.round || '').replace(/[\u2460-\u2473]/g, function (c) { return '<' + (c.charCodeAt(0) - 0x245F) + '>'; }).normalize('NFKC').replace(/\s/g, ''), x = s.match(/^(岩手ブルー|岩手レッド|岩手)(\d{1,2})の<?(\d{1,2})>?$/);
  return x ? { team: x[1], tie: +x[2], no: +x[3] } : null;
}
function scAll() { return ((SC[V.ev] || {}).matches || []).filter(function (m) { return m.sex === V.sex; }); }
function scPrac(m) { var t = scTie(m); return !!t && t.no > 3; }
function scList() { return scAll().filter(function (m) { return !scPrac(m); }); }
function scBanner() { var n = scList().filter(function (m) { return !scDone(m); }).length; return n ? '<div class="card"><div class="res-head"><b>スコアシステムの記録に、まだ取り込んでいない試合が' + zen(n) + 'つあります</b><button class="btn btn-ghost" onclick="nav(\'score\')">取り込む</button></div></div>' : ''; }
// 同じ日・同じ回戦・同じ相手で、選手が重ならない３試合は、１つの団体戦とみなす
function scGroups(l) {
  var by = {}, ks = [], o = [];
  l.forEach(function (m) { var t = scTie(m), k = t ? ['団体', m.date, t.team, t.tie].join('|') : [m.date, m.round, m.club].join('|'); if (!by[k]) { by[k] = []; ks.push(k); } by[k].push(m); });
  ks.forEach(function (k) { if (scTie(by[k][0])) { o.push(by[k].sort(function (a, b) { return scTie(a).no - scTie(b).no; })); return; } var g = by[k], seen = {}, dup = false; g.forEach(function (m) { m.p.forEach(function (p) { if (seen[p]) dup = true; seen[p] = 1; }); }); if (g.length === 3 && !dup && g[0].club) o.push(g); else g.forEach(function (m) { o.push([m]); }); });
  return o;
}
function scRow(m) { return { p: m.p, a: m.a, b: m.b, op: m.op, club: '', st: '' }; }
function vScore() {
  var s = SC[V.ev], h = evTabs() + sexTabs(), done;
  if (!s) loadScores(V.ev); s = SC[V.ev];
  if (s.wait) { $('main').innerHTML = h + '<p class="empty">スコアシステムを見ています…</p>'; return; }
  if (s.err) { $('main').innerHTML = h + '<div class="card center"><p><b>' + esc(s.err) + '</b></p><button class="btn btn-primary" onclick="loadScores(V.ev,true);render()">もう一度見る</button></div>'; return; }
  var l = scList(), rest = l.filter(function (m) { return !scDone(m); }); done = l.filter(scDone);
  h += '<p class="lead">入れ先を選ぶと、入力の画面に写ります。確かめてから保存してください。</p>';
  if (s.other && s.other[V.sex]) h += '<p class="muted small">同じ日の練習試合など' + zen(s.other[V.sex]) + '試合は、ここには出していません。練習試合は、冊子の「練習試合の記録」に勝敗の数だけが入ります。</p>';
  if (!rest.length) h += '<p class="empty card">' + (l.length ? 'すべて入っています' : 'この行事の日に記録した試合はありません') + '</p>';
  scGroups(rest).forEach(function (g) {
    var m = g[0], tie = scTie(m), ids = g.map(function (x) { return x.id; }).join(), lost = [].concat.apply([], g.map(function (x) { return x.lost; }));
    h += '<div class="card"><div class="res-head"><h3>' + esc((tie ? tie.team + '　' + zen(tie.tie) + 'つ目の対戦　' : m.round ? m.round + '　' : '') + '対 ' + (m.club || '（相手チーム名なし）')) + '</h3><span class="muted small">' + esc((m.tour ? m.tour + '　' : '') + md(m.date)) + '</span></div>' + rows(g.map(scRow), true) +
      (lost.length ? '<p class="err">名簿にいない選手がいます：' + esc(lost.join('、')) + '</p>' : '') + (g.some(function (x) { return x.stop; }) ? '<p><span class="chip chip-warn">打ち切りの試合があります</span></p>' : '') +
      '<div class="btn-row" style="margin-top:12px"><button class="btn ' + (tie || g.length > 1 ? 'btn-primary' : 'btn-ghost') + '" onclick="takeTeam(\'' + ids + '\')">団体戦に入れる</button>' + (tie ? '' : g.length > 1 ? '<button class="btn btn-ghost" onclick="splitSc(\'' + ids + '\')">１試合ずつ分ける</button>' : '<button class="btn btn-ghost" onclick="takeSolo(\'' + ids + '\')">個人戦に入れる</button>') + '</div></div>';
  });
  var prac = scAll().filter(scPrac);
  if (prac.length) h += '<details><summary>団体戦の④からの試合（練習試合扱い）　' + zen(prac.length) + '試合</summary><div>' + rows(prac.map(scRow), true) + '</div></details>';
  if (done.length) h += '<details><summary>もう入っている試合　' + zen(done.length) + '試合</summary><div>' + rows(done.map(scRow), true) + '</div></details>';
  $('main').innerHTML = h + '<div class="center"><button class="link" onclick="loadScores(V.ev,true);render()">新しい試合を見に行く</button></div>';
}
function md(s) { var m = /(\d+)\/(\d+)$/.exec(s); return m ? zen(+m[1]) + '月' + zen(+m[2]) + '日' : ''; }
function scPick(ids) { ids = ids.split(','); return scList().filter(function (m) { return ids.indexOf(m.id) >= 0; }); }
function splitSc(ids) { scPick(ids).forEach(function (m, i) { m.round = (m.round || '') + (i ? new Array(i + 1).join('\u200b') : ''); }); keep(); }
function openForm(k, goal, data, r) { F = { id: r && r.id, rev: r && r.rev, kind: k, goal: goal, data: data }; V.page = 'form'; DIRTY = true; render(); window.scrollTo(0, 0); }
function scGame(m, solo) { var g = blankG(); g.a = m.a; g.b = m.b; g.op = m.op; g.src = m.id; if (solo) { g.club = m.club; g.st = m.round.replace(/\u200b/g, ''); } else g.p = m.p.slice(); return g; }
function takeTeam(ids) {
  var l = scPick(ids), m = l[0], tie = scTie(m), gs = l.map(function (x) { return scGame(x); }), old = resultsOf(V.ev, V.sex).filter(function (r) { return r.kind === '団体' && flat(r.data.opp) === flat(m.club) && (!tie || r.data.team === tie.team) && r.data.games.length + gs.length <= 5; });
  var fresh = function () {
    var ids = gs.reduce(function (a, g) { return a.concat(g.p); }, []); closeModal();
    while (gs.length < 3) gs.push(blankG());
    openForm('団体', m.goal, { team: tie ? tie.team : guessTeam(ids), opp: m.club, stage: tie ? '' : m.round.replace(/\u200b/g, ''), games: gs });
  };
  if (!old.length) { fresh(); return; }
  modal('どの団体戦に入れますか', '<p>' + esc(m.club) + 'との団体戦が、もう入っています。</p>', old.map(function (r) { return { label: r.data.team + ' 対 ' + r.data.opp + ' に足す', cls: 'btn-ghost', fn: function () { closeModal(); var d = JSON.parse(JSON.stringify(r.data)); d.games = d.games.concat(gs); openForm('団体', r.data.goal || m.goal, d, r); } }; }).concat([{ label: '新しい団体戦にする', cls: 'btn-primary', fn: fresh }]));
}
function takeSolo(id) {
  var m = scPick(id)[0], key = m.p.slice().sort().join(), old = resultsOf(V.ev, V.sex).filter(function (r) { return r.kind === '個人' && r.data.p.slice().sort().join() === key; })[0], g = scGame(m, true);
  if (old) { var d = JSON.parse(JSON.stringify(old.data)); d.games.push(g); openForm('個人', old.data.goal || m.goal, d, old); toast('このペアの結果に１試合足しました。確かめて保存してください'); }
  else openForm('個人', m.goal, { p: m.p.slice(), rank: '', games: [g] });
}

/* ================= 写真 ================= */
var SC = {}; // 行事ごとの、スコアシステムの試合
var MAXP = { cover: 4, scene: 6 };
function vPhoto() {
  var h = evTabs(), e = ev(V.ev);
  if (!PH) {
    $('main').innerHTML = h + '<p class="empty">写真を読み込んでいます…</p>'; var id = V.ev;
    api('listPhotos', { ev: id }).then(function (r) { if (V.page !== 'photo' || V.ev !== id) return; var p = D.picks[id] || { cover: [], scene: [] }; PH = { ev: id, list: r.photos, use: 'cover', cover: p.cover.slice(), scene: p.scene.slice() }; render(); loadThumbs('photoThumbs', PH.list.map(function (x) { return x.id; }).filter(function (x) { return !TH[x]; }), function (x) { return $('p_' + x); }); }).catch(oops);
    return;
  }
  if (!PH.list.length) { $('main').innerHTML = h + '<div class="card center"><p>' + (e.linked ? 'この行事の写真は、まだICGRスタッフに入っていません。' : 'この行事は、ICGRスタッフの行事とまだ結び付いていません。') + '</p><p class="small muted">写真はICGRスタッフの「記録写真」から入れます。入れると、ここに並びます。</p></div>'; return; }
  h += '<div class="tabs"><button class="' + (PH.use === 'cover' ? 'on' : '') + '" onclick="PH.use=\'cover\';keep()">扉　' + zen(PH.cover.length) + '／４枚</button><button class="' + (PH.use === 'scene' ? 'on' : '') + '" onclick="PH.use=\'scene\';keep()">様子　' + zen(PH.scene.length) + '／６枚</button></div><p class="lead">' + (PH.use === 'cover' ? '行事のはじめのページに使う写真です。１枚目がいちばん大きくなります。' : '「大会の様子」のページに使う写真です。') + '押した順に番号が付きます。</p>';
  var day = null;
  PH.list.forEach(function (p) {
    if (p.day !== day) { if (day !== null) h += '</div>'; day = p.day; var m = /(\d+)\/(\d+)$/.exec(day || ''); h += '<h3>' + (m ? zen(+m[1]) + '月' + zen(+m[2]) + '日' : '日付が分からない写真') + '</h3><div class="ph-grid">'; }
    var c = PH.cover.indexOf(p.id), s = PH.scene.indexOf(p.id), me = PH.use === 'cover' ? c : s, ot = PH.use === 'cover' ? s : c;
    h += '<button class="' + (me >= 0 ? 'on' : '') + '" onclick="tapPhoto(\'' + p.id + '\')" aria-pressed="' + (me >= 0) + '"><span id="p_' + p.id + '">' + (TH[p.id] ? '<img alt="" src="' + TH[p.id] + '">' : '') + '</span>' + (me >= 0 ? '<span class="n">' + zen(me + 1) + '</span>' : (ot >= 0 ? '<span class="n other">' + (PH.use === 'cover' ? '様子' : '扉') + '</span>' : '')) + '</button>';
  });
  $('main').innerHTML = h + '</div>';
  dock('<div class="btn-row"><button class="btn btn-primary" onclick="savePick(this)"' + (DIRTY ? '' : ' disabled') + '>この写真に決める</button></div>');
}
function tapPhoto(id) {
  var a = PH[PH.use], b = PH[PH.use === 'cover' ? 'scene' : 'cover'], i = a.indexOf(id);
  if (i >= 0) a.splice(i, 1);
  else if (b.indexOf(id) >= 0) { toast('この写真は「' + (PH.use === 'cover' ? '様子' : '扉') + '」で選んでいます', true); return; }
  else if (a.length >= MAXP[PH.use]) { toast((PH.use === 'cover' ? '扉は４枚' : '様子は６枚') + 'までです。ほかの写真を外してから選んでください。', true); return; }
  else a.push(id);
  DIRTY = true; keep();
}
function savePick(b) { hold(b, true); api('savePhotoPick', { ev: PH.ev, cover: PH.cover, scene: PH.scene }).then(function (r) { D.picks[PH.ev] = r.pick; DIRTY = false; keep(); toast('保存しました'); }).catch(function (e) { hold(b, false); oops(e); }); }

/* ================= 名簿 ================= */
var AB = null, NM = {};
function vRoster() {
  if (!DIRTY) { AB = {}; NM = {}; }
  var h = sexTabs() + '<div class="card"><p class="small" style="margin:0">冊子の氏名と所属は、この名簿の表記をそのまま使います。四県対抗のあとでＡ・Ｂが決まったら、ここで選んで保存してください。Ａだけの行事は、Ａの選手だけが並ぶようになります。ナンバーを付けると、作文用紙に塗られたナンバーで選手を見分けます。</p><button class="link" onclick="autoNum()">Ａの選手に上から順にナンバーを付ける</button></div><div class="list">', c = { 'Ａ': 0, 'Ｂ': 0 };
  D.players.filter(function (p) { return p.sex === V.sex; }).sort(function (a, b) { return a.no - b.no; }).forEach(function (p) {
    var t = AB[p.id] === undefined ? p.ab : AB[p.id]; if (t) c[t]++;
    h += '<div class="pl"><span class="t"><b>' + esc(p.name) + '</b>　' + esc(p.grade) + '年<small>' + esc(p.team) + '</small></span><select class="nm" aria-label="' + esc(p.name) + 'のナンバー" onchange="setNum(\'' + p.id + '\',this.value)">' + numOpts(numOf(p)) + '</select><span class="ab">' + ['Ａ', 'Ｂ'].map(function (x) { return '<button class="' + (t === x ? 'on' : '') + '" aria-pressed="' + (t === x) + '" aria-label="' + esc(p.name) + 'を' + x + 'にする" onclick="setAB(\'' + p.id + '\',\'' + x + '\')">' + x + '</button>'; }).join('') + '</span></div>';
  });
  $('main').innerHTML = h + '</div><p class="muted small">Ａ ' + zen(c['Ａ']) + '人　Ｂ ' + zen(c['Ｂ']) + '人</p>';
  dock(DIRTY ? '<button class="btn btn-primary btn-block" onclick="saveAB(this)">保存する</button>' : '');
}
function setAB(id, x) { var now = AB[id] === undefined ? pl(id).ab : AB[id]; AB[id] = now === x ? '' : x; DIRTY = true; keep(); }
function numOf(p) { return NM[p.id] === undefined ? p.num : NM[p.id]; }
function numOpts(n) { var h = '<option value="0">番号なし</option>'; for (var i = 1; i <= 12; i++) h += '<option value="' + i + '"' + (i === n ? ' selected' : '') + '>' + zen(i) + '番</option>'; return h; }
function setNum(id, v) { NM[id] = +v; DIRTY = true; keep(); }
function autoNum() {
  var n = 0, l = D.players.filter(function (p) { return p.sex === V.sex; }).sort(function (a, b) { return a.no - b.no; }), isA = function (p) { return (AB[p.id] === undefined ? p.ab : AB[p.id]) === 'Ａ'; };
  if (!l.some(isA)) { toast('先にＡの選手を選んでください', true); return; }
  l.forEach(function (p) { NM[p.id] = isA(p) ? ++n : 0; }); DIRTY = true; keep();
}
function saveAB(b) { hold(b, true); api('saveTeams', { teams: AB, nums: NM }).then(function () { for (var id in AB) pl(id).ab = AB[id]; for (id in NM) pl(id).num = NM[id]; DIRTY = false; keep(); toast('保存しました'); }).catch(function (e) { hold(b, false); oops(e); }); }

/* ================= はじめ ================= */
function start() {
  api('boot').then(function (r) { D = r; render(); }).catch(function (e) {
    var reg = /登録/.test(e.message);
    $('main').innerHTML = '<div class="card center"><p><b>' + esc(e.message) + '</b></p>' + (reg ? '<a class="btn btn-primary" href="' + PORTAL + '">ICGRスタッフを開く</a>' : '<button class="btn btn-primary" onclick="location.reload()">もう一度開く</button>') + '</div>';
  });
}
start();
