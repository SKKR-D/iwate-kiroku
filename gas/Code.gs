/**
 * 記録集システム GAS
 * 規約：ES5（var / function のみ）
 * 本人確認は「強化指定事業システム」の端末の登録を使う（読むだけで、書き込まない）
 *
 * 初回：設定シートに「連絡システムのシートID」を入れる → setup を実行 → ウェブアプリとしてデプロイ（実行：自分／アクセス：全員）
 * 選手の名簿は GitHub に置かない（選手シートに直接入れる）
 */
var TZ = 'Asia/Tokyo';

var SHEETS = {
  '設定': ['項目', '値', '説明'],
  '行事': ['行事ID', '用紙番号', '行事名', '作文の題', '期日', '開始日', '終了日', '会場', '対象', '連絡システムの大会ID', '並び順'],
  '選手': ['選手ID', '性別', '番号', '氏名', '呼び名', '学年', '所属', 'チーム', 'ナンバー', '更新日時', '更新者'],
  '作文': ['作文ID', '行事ID', '選手ID', '本文ファイルID', '題名ファイルID', '氏名欄ファイルID', '縮小版ファイルID', '入れ方', '注意', '状態', '登録日時', '登録者'],
  '結果': ['結果ID', '行事ID', '性別', '種類', '見出し', 'スコア', 'データ', '並び順', '状態', '更新日時', '更新者'],
  '写真選び': ['行事ID', '扉', '様子', '更新日時', '更新者'],
  '冊子': ['項目', 'データ', '更新日時', '更新者'],
  'ログ': ['日時', '利用者', '処理', '対象', '内容']
};
var DEFAULT_SETTINGS = [
  ['連絡システムのシートID', '', '強化指定事業システムのスプレッドシートのID（本人確認と写真の一覧に使う）'],
  ['スコアシステムのシートID', '', '選抜用スコアシステムの「スコアデータ」のID（結果の取り込みに使う。空なら取り込みの画面を出さない）'],
  ['保存フォルダID', '', '作文の画像を保存するDriveフォルダ（setupで作る）'],
  ['年度', 'R08', '用紙の二次元コードの年度と照らし合わせる']
];
var DEFAULT_EVENTS = [
  ['K02', '02', '四県対抗', '四県対抗を振り返って', '１月16日（土）・17日（日）', '2027/01/16', '2027/01/17', '三重県 伊勢市・鈴鹿市', '全員', '', '1'],
  ['K03', '03', '北東北三県選抜練習試合', '北東北三県選抜練習試合を振り返って', '１月24日（日）', '2027/01/24', '2027/01/24', '青森県 青森市', 'Ａ', '', '2'],
  ['K04', '04', '北海道遠征', '北海道遠征を振り返って', '１月30日（土）・31日（日）', '2027/01/30', '2027/01/31', '北海道 厚真町', 'Ａ', '', '3'],
  ['K06', '06', '東北六県対抗', '東北六県対抗を振り返って', '２月27日（土）・28日（日）', '2027/02/27', '2027/02/28', '青森県 青森市・黒石市', 'Ａ', '', '4'],
  ['K09', '09', '都道府県対抗', '都道府県対抗と77日間を振り返って', '３月26日（金）～28日（日）', '2027/03/26', '2027/03/28', '三重県 伊勢市', 'Ａ', '', '5']
];

/* ================= 初期設定 ================= */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), name, i;
  ss.setSpreadsheetTimeZone(TZ);
  for (name in SHEETS) {
    if (ss.getSheetByName(name)) continue;
    var head = SHEETS[name], sh = ss.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  for (i = 0; i < DEFAULT_SETTINGS.length; i++) if (!findBy('設定', '項目', DEFAULT_SETTINGS[i][0])) appendRow('設定', rowObj_('設定', DEFAULT_SETTINGS[i]));
  if (!readTable('行事').length) for (i = 0; i < DEFAULT_EVENTS.length; i++) appendRow('行事', rowObj_('行事', DEFAULT_EVENTS[i]));
  if (!setting('保存フォルダID')) {
    var parent = DriveApp.getFileById(ss.getId()).getParents().next();
    setSetting('保存フォルダID', folderIn_(parent, '記録集_ファイル').getId());
  }
  Logger.log('setup 完了');
}
// 連絡システムの「大会」と行事を、開始日で結び付ける（写真の一覧に使う）
function linkEvents() {
  var evs = readTable('行事'), sys = sysTable_('大会'), n = 0;
  for (var i = 0; i < evs.length; i++) for (var j = 0; j < sys.length; j++) {
    if (sys[j]['開始日'] <= evs[i]['開始日'] && evs[i]['終了日'] <= sys[j]['終了日']) { updateRow('行事', evs[i]._row, { '連絡システムの大会ID': sys[j]['大会ID'] }); n++; break; }
  }
  Logger.log(n + '件を結び付けました');
  return n;
}
// 点検：つながりを確かめて件数だけをログに出す（エディタから実行）
function check() {
  var u = { id: '', name: '点検', admin: false }, b = boot(u), i, st = sysTable_('スタッフ'), dv = sysTable_('端末'), n = 0, m = 0;
  for (i = 0; i < st.length; i++) if (st[i]['状態'] !== '停止') n++;
  for (i = 0; i < dv.length; i++) if (dv[i]['種別'] === 'スタッフ' && dv[i]['状態'] === '有効') m++;
  Logger.log('選手 ' + b.players.length + '人、行事 ' + b.events.length + '件、作文 ' + b.essays.length + '枚、結果 ' + b.results.length + '件');
  Logger.log('連絡システム：使えるスタッフ ' + n + '人、登録済みの端末 ' + m + '台');
  for (i = 0; i < b.events.length; i++) {
    var e = b.events[i], ev = findBy('行事', '行事ID', e.id), sys = sysTable_('大会'), hit = '（なし）';
    for (var j = 0; j < sys.length; j++) if (sys[j]['大会ID'] === ev['連絡システムの大会ID']) hit = sys[j]['大会名'];
    Logger.log(e.name + ' → ' + hit + '：写真 ' + listPhotos(u, { ev: e.id }).photos.length + '枚、スコア ' + listScores(u, { ev: e.id }).matches.length + '試合');
  }
  var f = DriveApp.getFolderById(setting('保存フォルダID')).createFile(Utilities.newBlob([1, 2, 3], 'image/jpeg', '点検.jpg')), ok = b64_(f.getId()) === 'AQID';
  f.setTrashed(true);
  Logger.log('保存先への書き込みと読み出し：' + (ok ? 'できました' : 'できません'));
  try { auth('x'); Logger.log('本人確認：異常'); } catch (err) { Logger.log('知らない端末：断りました'); }
}
function rowObj_(name, vals) { var o = {}; for (var i = 0; i < vals.length; i++) o[SHEETS[name][i]] = vals[i]; return o; }

/* ================= 入口 ================= */
function doGet() { return out({ ok: true, data: { app: '記録集' } }); }
function doPost(e) {
  var res;
  try {
    var req = JSON.parse(e.postData.contents);
    res = { ok: true, data: route(req) || {} };
  } catch (err) {
    var msg = (err && err.message) ? err.message : String(err), no = 'K' + Utilities.formatDate(new Date(), TZ, 'MMddHHmmss');
    if (!err || !err.userFacing) {
      try { log_('システム', 'エラー', no, msg); } catch (e2) { /* ログも書けないとき */ }
      msg = 'うまく処理できませんでした。少し待ってからもう一度お試しください。続くときは坂倉にお知らせください。（' + no + '）';
    }
    res = { ok: false, error: { message: msg, code: no } };
  }
  return out(res);
}
function out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function fail(msg) { var e = new Error(msg); e.userFacing = true; throw e; }

var READS = { boot: boot, essayThumbs: essayThumbs, essayImage: essayImage, listScores: listScores, listPhotos: listPhotos, photoThumbs: photoThumbs, getPhoto: getPhoto, bookData: bookData, getTsushin: getTsushin, getInsert: getInsert };
var WRITES = { saveEssay: saveEssay, moveEssay: moveEssay, deleteEssay: deleteEssay, saveTeams: saveTeams, saveResult: saveResult, deleteResult: deleteResult, savePhotoPick: savePhotoPick, saveBook: saveBook, saveAbsent: saveAbsent, saveInsert: saveInsert, deleteInsert: deleteInsert };
function route(req) {
  var act = String(req.action || ''), d = req.data || {}, u = auth(req.key);
  if (READS.hasOwnProperty(act)) return READS[act](u, d);
  if (!WRITES.hasOwnProperty(act)) fail('この操作はまだ使えません。画面を開き直してください。');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) fail('ほかの先生が保存しています。少し待ってからもう一度押してください。');
  try { _tables = {}; return WRITES[act](u, d); } finally { lock.releaseLock(); }
}

/* ================= 本人確認（連絡システムの登録を読む） ================= */
var _sysTables = {}, _books = {};
function sysTable_(name) { return extTable_('連絡システムのシートID', name); }
// ほかのシステムのシートを読む（読むだけ）
function extTable_(book, name) {
  var key = book + '|' + name;
  if (_sysTables[key]) return _sysTables[key];
  if (!_books[book]) _books[book] = SpreadsheetApp.openById(setting(book));
  var sh = _books[book].getSheetByName(name), rows = [];
  if (sh && sh.getLastRow() >= 2) {
    var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
    for (var r = 1; r < v.length; r++) { var o = {}; for (var c = 0; c < v[0].length; c++) if (v[0][c]) o[v[0][c]] = String(v[r][c]); rows.push(o); }
  }
  return (_sysTables[key] = rows);
}
function sha256(s) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8), hex = '';
  for (var i = 0; i < raw.length; i++) { var b = raw[i] < 0 ? raw[i] + 256 : raw[i]; hex += (b < 16 ? '0' : '') + b.toString(16); }
  return hex;
}
function auth(key) {
  if (!key) fail('この端末はまだ登録されていません。「ICGRスタッフ」で登録してから開いてください。');
  var h = sha256(key), devs = sysTable_('端末'), dev = null, st = null, i;
  for (i = 0; i < devs.length; i++) if (devs[i]['端末キー'] === h) { dev = devs[i]; break; }
  if (!dev || dev['状態'] !== '有効') fail('この端末の登録が解除されています。「ICGRスタッフ」で、もう一度登録してください。');
  if (dev['種別'] !== 'スタッフ') fail('このページはスタッフだけが使えます。');
  var rows = sysTable_('スタッフ');
  for (i = 0; i < rows.length; i++) if (rows[i]['スタッフID'] === dev['持ち主ID']) { st = rows[i]; break; }
  if (!st || st['状態'] === '停止') fail('このスタッフは利用が止められています。管理者にお知らせください。');
  return { id: st['スタッフID'], name: st['氏名'], admin: st['権限'] === '管理者' };
}

/* ================= まとめて読む ================= */
function boot(u) {
  var evs = readTable('行事'), pl = readTable('選手'), es = readTable('作文'), rs = readTable('結果'), pk = readTable('写真選び'), i, o = { yose: [], me: { name: u.name, admin: u.admin }, today: nowStr().slice(0, 10), year: setting('年度'), events: [], players: [], essays: [], results: [], picks: {}, absent: bookItem_('欠席').data || {} };
  for (i = 0; i < evs.length; i++) o.events.push({ id: evs[i]['行事ID'], no: evs[i]['用紙番号'], name: evs[i]['行事名'], title: evs[i]['作文の題'], days: evs[i]['期日'], start: evs[i]['開始日'], end: evs[i]['終了日'], place: evs[i]['会場'], target: evs[i]['対象'], order: +evs[i]['並び順'], linked: !!evs[i]['連絡システムの大会ID'] });
  o.events.sort(function (a, b) { return a.order - b.order; });
  for (i = 0; i < pl.length; i++) o.players.push({ id: pl[i]['選手ID'], sex: pl[i]['性別'], no: +pl[i]['番号'], name: pl[i]['氏名'], call: pl[i]['呼び名'], grade: pl[i]['学年'], team: pl[i]['所属'], ab: pl[i]['チーム'], num: +pl[i]['ナンバー'] || 0 });
  for (i = 0; i < es.length; i++) if (es[i]['状態'] !== '削除') o.essays.push(essayOut_(es[i]));
  for (i = 0; i < rs.length; i++) if (rs[i]['状態'] !== '削除') o.results.push(resultOut_(rs[i]));
  var ys = bookItem_('寄せ書き').data || {}; for (var y in ys) if (ys[y] && y.indexOf('AD')) o.yose.push(y);
  for (i = 0; i < pk.length; i++) o.picks[pk[i]['行事ID']] = { cover: list_(pk[i]['扉']), scene: list_(pk[i]['様子']) };
  return o;
}
function essayOut_(r) { return { id: r['作文ID'], ev: r['行事ID'], pl: r['選手ID'], via: r['入れ方'], warn: r['注意'], at: r['登録日時'], by: r['登録者'] }; }
function resultOut_(r) { var d = {}; try { d = JSON.parse(r['データ'] || '{}'); } catch (e) { d = {}; } return { id: r['結果ID'], ev: r['行事ID'], sex: r['性別'], kind: r['種類'], order: +r['並び順'] || 0, data: d, rev: r['更新日時'], by: r['更新者'] }; }
function list_(s) { var a = String(s || '').split('|'), o = []; for (var i = 0; i < a.length; i++) if (a[i]) o.push(a[i]); return o; }

/* ================= 作文 ================= */
function saveEssay(u, d) {
  var ev = findBy('行事', '行事ID', d.ev), pl = findBy('選手', '選手ID', d.pl), i;
  if (!ev) fail('行事が見つかりません。画面を開き直してください。');
  if (!pl) fail('選手を選んでください。');
  if (!d.body || !d.title || !d.head || !d.thumb) fail('画像が空でした。もう一度入れてください。');
  var rows = readTable('作文'), old = null;
  for (i = 0; i < rows.length; i++) if (rows[i]['行事ID'] === d.ev && rows[i]['選手ID'] === d.pl && rows[i]['状態'] !== '削除') old = rows[i];
  if (old && !d.replace) fail(pl['氏名'] + 'さんの作文は、もう入っています。入れ替えるときは「入れ替える」を選んでください。');
  var folder = folderIn_(DriveApp.getFolderById(setting('保存フォルダID')), ev['用紙番号'] + '_' + ev['行事名']);
  var id = newId('S'), base = pl['選手ID'] + '_' + pl['氏名'].replace(/\s/g, '') + '_' + id.slice(-6), f = {};
  var part = { body: '作文', title: '題名', head: '氏名欄', thumb: '小' };
  for (var k in part) f[k] = folder.createFile(Utilities.newBlob(Utilities.base64Decode(d[k]), 'image/jpeg', base + '_' + part[k] + '.jpg')).getId();
  appendRow('作文', { '作文ID': id, '行事ID': d.ev, '選手ID': d.pl, '本文ファイルID': f.body, '題名ファイルID': f.title, '氏名欄ファイルID': f.head, '縮小版ファイルID': f.thumb,
    '入れ方': d.via || '', '注意': d.warn || '', '状態': '有効', '登録日時': nowStr(), '登録者': u.name });
  if (old) { updateRow('作文', old._row, { '状態': '削除' }); trashEssay_(old); }
  log_(u.name, old ? '作文の入れ替え' : '作文を入れた', id, ev['行事名'] + ' ' + pl['氏名']);
  return { essay: essayOut_(findBy('作文', '作文ID', id)), replaced: old ? old['作文ID'] : '' };
}
function trashEssay_(r) {
  var c = ['本文ファイルID', '題名ファイルID', '氏名欄ファイルID', '縮小版ファイルID'];
  for (var i = 0; i < c.length; i++) try { if (r[c[i]]) DriveApp.getFileById(r[c[i]]).setTrashed(true); } catch (e) { /* なくてよい */ }
}
// 選手の取り違えを直す。移す先にも作文があるときは、２人を入れ替える
function moveEssay(u, d) {
  var r = liveEssay_(d.id), pl = findBy('選手', '選手ID', d.pl), rows = readTable('作文'), other = null, i;
  if (!pl) fail('選手を選んでください。');
  for (i = 0; i < rows.length; i++) if (rows[i]['作文ID'] !== d.id && rows[i]['行事ID'] === r['行事ID'] && rows[i]['選手ID'] === d.pl && rows[i]['状態'] !== '削除') other = rows[i];
  var from = r['選手ID'];
  updateRow('作文', r._row, { '選手ID': d.pl });
  if (other) updateRow('作文', other._row, { '選手ID': from });
  log_(u.name, '作文の選手を直した', d.id, from + '→' + d.pl + (other ? '（入れ替え）' : ''));
  return { swapped: !!other };
}
function deleteEssay(u, d) {
  var r = liveEssay_(d.id);
  updateRow('作文', r._row, { '状態': '削除' });
  trashEssay_(r);
  log_(u.name, '作文の削除', d.id, r['行事ID'] + ' ' + r['選手ID']);
  return { deleted: true };
}
function liveEssay_(id) { var r = findBy('作文', '作文ID', id); if (!r || r['状態'] === '削除') fail('この作文は見つかりません。ほかの先生が消したか、入れ替えた可能性があります。画面を開き直してください。'); return r; }
function essayThumbs(u, d) {
  var ids = [].concat(d.ids || []).slice(0, 24), want = {}, o = {}, i, rows = readTable('作文');
  for (i = 0; i < ids.length; i++) want[ids[i]] = true;
  for (i = 0; i < rows.length; i++) if (want[rows[i]['作文ID']] && rows[i]['状態'] !== '削除') o[rows[i]['作文ID']] = b64_(rows[i]['縮小版ファイルID']);
  return { thumbs: o };
}
function essayImage(u, d) { var r = liveEssay_(d.id); return { body: b64_(r['本文ファイルID']), title: b64_(r['題名ファイルID']), head: b64_(r['氏名欄ファイルID']) }; }
function b64_(id) { try { return Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()); } catch (e) { return ''; } }

/* ================= 選手のＡ・Ｂ ================= */
function saveTeams(u, d) {
  var t = d.teams || {}, nums = d.nums || {}, n = 0, seen = {}, pl = readTable('選手'), i;
  for (i = 0; i < pl.length; i++) { // 同じナンバーが２人にならないか、直したあとの形で確かめる
    var v = nums[pl[i]['選手ID']] === undefined ? (+pl[i]['ナンバー'] || 0) : +nums[pl[i]['選手ID']];
    if (!(v >= 0 && v <= 12 && v === Math.floor(v))) fail('ナンバーは１〜12で選んでください。');
    if (v && seen[pl[i]['性別'] + v]) fail(pl[i]['性別'] + 'のナンバー' + v + 'が、' + seen[pl[i]['性別'] + v] + 'さんと' + pl[i]['氏名'] + 'さんの２人に付いています。');
    if (v) seen[pl[i]['性別'] + v] = pl[i]['氏名'];
  }
  for (i = 0; i < pl.length; i++) {
    var w = nums[pl[i]['選手ID']];
    if (w !== undefined && String(+w || '') !== pl[i]['ナンバー']) { updateRow('選手', pl[i]._row, { 'ナンバー': +w || '', '更新日時': nowStr(), '更新者': u.name }); n++; }
  }
  for (var id in t) {
    if (t[id] !== 'Ａ' && t[id] !== 'Ｂ' && t[id] !== '') fail('チームはＡかＢで選んでください。');
    var r = findBy('選手', '選手ID', id);
    if (r && r['チーム'] !== t[id]) { updateRow('選手', r._row, { 'チーム': t[id], '更新日時': nowStr(), '更新者': u.name }); n++; }
  }
  if (n) log_(u.name, 'Ａ・Ｂの変更', '', n + '人');
  return { changed: n };
}

/* ================= 試合結果 ================= */
var KINDS = { '団体': 1, '個人': 1, '成績': 1 };
function saveResult(u, d) {
  if (!findBy('行事', '行事ID', d.ev)) fail('行事が見つかりません。画面を開き直してください。');
  if (d.sex !== '男子' && d.sex !== '女子') fail('男子か女子を選んでください。');
  if (!KINDS.hasOwnProperty(d.kind)) fail('結果の種類が正しくありません。');
  var json = JSON.stringify(d.data || {});
  if (json.length > 40000) fail('１件の結果が長すぎます。分けて入れてください。');
  var f = { '行事ID': d.ev, '性別': d.sex, '種類': d.kind, '見出し': String(d.label || ''), 'スコア': String(d.score || ''), 'データ': json, '更新日時': stamp_(), '更新者': u.name };
  if (d.id) {
    var r = findBy('結果', '結果ID', d.id);
    if (!r || r['状態'] === '削除') fail('この結果は、ほかの先生が消しています。画面を開き直してください。');
    if (d.rev && r['更新日時'] !== d.rev) fail('この結果は、' + r['更新者'] + '先生が先に直しています。画面を開き直して、もう一度入れてください。');
    updateRow('結果', r._row, f);
  } else {
    var rows = readTable('結果'), max = 0;
    for (var i = 0; i < rows.length; i++) max = Math.max(max, +rows[i]['並び順'] || 0);
    d.id = newId('R'); f['結果ID'] = d.id; f['並び順'] = String(max + 1); f['状態'] = '有効';
    appendRow('結果', f);
  }
  return { result: resultOut_(findBy('結果', '結果ID', d.id)) };
}
function deleteResult(u, d) {
  var r = findBy('結果', '結果ID', d.id);
  if (r && r['状態'] !== '削除') { updateRow('結果', r._row, { '状態': '削除', '更新日時': stamp_(), '更新者': u.name }); log_(u.name, '結果の削除', d.id, r['見出し']); }
  return { deleted: true };
}
// スコアシステムの試合を、どの行事の分かで分ける。
//  大会の期間が行事の期間に収まる → その行事。練習試合として登録された、行事に入らない大会 → 練習試合の記録（冊子で勝敗だけ載せる）。
//  大会が分からない試合・期間がずれた公式戦 → 試合の日付で決める。入力中の試合と、選抜どうし（チーム内）の試合は数えない。
function scoreMatches_() {
  var B = 'スコアシステムのシートID', evs = readTable('行事'), ts = extTable_(B, '大会'), ms = extTable_(B, '試合'), sp = extTable_(B, '選手'), by = {}, tour = {}, o = [], i, j;
  var day = function (s) { return String(s || '').replace(/-/g, '/'); };
  for (i = 0; i < sp.length; i++) by[sp[i]['選手ID']] = sp[i];
  for (i = 0; i < ts.length; i++) {
    var a = day(ts[i]['開始日']), t = { id: ts[i]['大会ID'], name: ts[i]['大会名'], start: a, end: day(ts[i]['終了日']) || a, place: ts[i]['会場'] || '', ev: '', prac: false };
    for (j = 0; j < evs.length; j++) if (a && evs[j]['開始日'] <= t.start && t.end <= evs[j]['終了日']) t.ev = evs[j]['行事ID'];
    t.prac = !!a && !t.ev && ts[i]['種別'] === '練習試合'; tour[t.id] = t;
  }
  for (i = 0; i < ms.length; i++) {
    var m = ms[i], date = day(m['日付']), c = /^(\d+)\s*[-－]\s*(\d+)$/.exec(m['ゲームカウント']), op = by[m['相A_選手ID']];
    if (m['状態'] === '入力中' || !c || (op && op['区分'] === '選抜')) continue;
    var x = { m: m, date: date, a: +c[1], b: +c[2], stop: m['結果'] !== '勝' && m['結果'] !== '敗', tour: tour[m['大会ID']] || null, ev: '' };
    if (x.tour && (x.tour.ev || x.tour.prac)) x.ev = x.tour.ev;
    else for (j = 0; j < evs.length; j++) if (evs[j]['開始日'] <= date && date <= evs[j]['終了日']) x.ev = evs[j]['行事ID'];
    o.push(x);
  }
  return { list: o, by: by, tours: tour };
}
// 練習試合の記録：大会ごと・男女ごとに、相手チーム別の勝敗を数える（個人名は返さない）
function practice_() {
  if (!setting('スコアシステムのシートID')) return [];
  var s = scoreMatches_(), by = {}, o = [], i, j;
  for (i = 0; i < s.list.length; i++) {
    var x = s.list[i], t = x.tour, sex = x.m['性別'];
    if (!t || !t.prac || (sex !== '男子' && sex !== '女子')) continue;
    if (!by[t.id]) { by[t.id] = { id: t.id, name: t.name, start: t.start, end: t.end, place: t.place, rec: { '男子': [], '女子': [] } }; o.push(by[t.id]); }
    var p = s.by[x.m['相A_選手ID']], q = s.by[x.m['相B_選手ID']], club = (p && p['所属']) || (q && q['所属']) || '', l = by[t.id].rec[sex], r = null;
    for (j = 0; j < l.length; j++) if (l[j].club === club) r = l[j];
    if (!r) { r = { club: club, w: 0, l: 0, s: 0 }; l.push(r); }
    if (x.stop) r.s++; else if (x.m['結果'] === '勝') r.w++; else r.l++;
  }
  o.sort(function (a, b) { return a.start < b.start ? -1 : (a.start > b.start ? 1 : 0); });
  return o;
}
// 行事に入れる試合の候補
function listScores(u, d) {
  var ev = findBy('行事', '行事ID', d.ev), o = [], i, k;
  if (!ev) fail('行事が見つかりません。画面を開き直してください。');
  if (!setting('スコアシステムのシートID')) return { off: true, matches: [] };
  var all = scoreMatches_(), ms = all.list, by = all.by, mine = readTable('選手'), name = {}, other = { '男子': 0, '女子': 0 };
  var flat = function (s) { return String(s || '').replace(/[\s　]/g, ''); };
  for (i = 0; i < mine.length; i++) name[mine[i]['性別'] + flat(mine[i]['氏名'])] = mine[i]['選手ID'];
  for (i = 0; i < ms.length; i++) {
    var y = ms[i], m = y.m;
    if (y.ev !== ev['行事ID']) { if (ev['開始日'] <= y.date && y.date <= ev['終了日'] && other.hasOwnProperty(m['性別'])) other[m['性別']]++; continue; }
    var x = { id: m['試合ID'], date: y.date, tour: y.tour ? y.tour.name : '', round: m['回戦'], sex: m['性別'], a: y.a, b: y.b, goal: Math.ceil((+m['試合形式'] || 5) / 2), p: [], lost: [], op: '', club: '', stop: y.stop, at: m['作成日時'] };
    var ours = ['自A', '自B'], opps = ['相A', '相B'], ns = [];
    for (k = 0; k < 2; k++) {
      var s = by[m[ours[k] + '_選手ID']], t = by[m[opps[k] + '_選手ID']];
      if (s) { var id = name[m['性別'] + flat(s['氏名'])]; if (id) x.p.push(id); else x.lost.push(s['氏名']); }
      if (t) { ns.push(t['氏名']); if (!x.club) x.club = t['所属']; }
    }
    x.op = ns.join('・');
    o.push(x);
  }
  o.sort(function (a, b) { return a.at < b.at ? -1 : (a.at > b.at ? 1 : 0); });
  return { off: false, matches: o, other: other };
}
/* ================= 冊子 ================= */
// 冊子シート：項目ごとに１行。データはJSON
var BOOK_ITEMS = { '表紙': 1, '選手団': 1, '日程': 1, '行事': 1, '結び': 1, '協賛': 1, '歴代男子': 1, '歴代女子': 1 };
function bookItem_(k) { var r = findBy('冊子', '項目', k), d = null; if (r) try { d = JSON.parse(r['データ'] || 'null'); } catch (e) { d = null; } return { data: d, rev: r ? r['更新日時'] : '', by: r ? r['更新者'] : '' }; }
function putBook_(u, k, d) {
  var json = JSON.stringify(d); if (json.length > 48000) fail('文字が多すぎて保存できません。');
  var f = { '項目': k, 'データ': json, '更新日時': stamp_(), '更新者': u.name }, r = findBy('冊子', '項目', k);
  if (r) updateRow('冊子', r._row, f); else appendRow('冊子', f);
  return bookItem_(k);
}
function bookData(u) {
  var o = { items: {}, inserts: [], tsushin: tsushin_() }, k, ins = bookItem_('寄せ書き').data || {};
  for (k in BOOK_ITEMS) o.items[k] = bookItem_(k);
  for (k in ins) if (ins[k]) o.inserts.push(k);
  try { o.practice = practice_(); } catch (e) { o.practice = []; o.practiceErr = true; } // スコアシステムが読めなくても、冊子は開けるようにする
  return o;
}
function saveBook(u, d) {
  if (!BOOK_ITEMS.hasOwnProperty(d.item)) fail('この項目は保存できません。');
  var now = bookItem_(d.item);
  if (now.rev !== (d.rev || '')) fail('この項目は、' + (now.by || 'ほかの人') + 'さんが先に直しています。画面を開き直して、もう一度入れてください。');
  log_(u.name, '冊子の文字を直した', d.item, '');
  return putBook_(u, d.item, d.data);
}
function saveAbsent(u, d) {
  if (!findBy('行事', '行事ID', d.ev) || !findBy('選手', '選手ID', d.pl)) fail('行事か選手が見つかりません。画面を開き直してください。');
  var a = bookItem_('欠席').data || {}, l = a[d.ev] || [], o = [], i;
  for (i = 0; i < l.length; i++) if (l[i] !== d.pl) o.push(l[i]);
  if (d.on) o.push(d.pl);
  a[d.ev] = o; putBook_(u, '欠席', a);
  return { absent: a };
}
// 連絡システムの選抜通信（読むだけ）
function tsushin_() {
  var rows = sysTable_('資料'), o = [], i, m;
  for (i = 0; i < rows.length; i++) if (rows[i]['分類'] === '通信' && rows[i]['ファイルID'] && rows[i]['状態'] === '公開') { m = /(\d+)\D*$/.exec(rows[i]['題名']); o.push({ id: rows[i]['資料ID'], title: rows[i]['題名'], no: m ? +m[1] : 0 }); }
  return o.sort(function (a, b) { return a.no - b.no || (a.title < b.title ? -1 : 1); });
}
function getTsushin(u, d) {
  var rows = sysTable_('資料');
  for (var i = 0; i < rows.length; i++) if (rows[i]['資料ID'] === d.id && rows[i]['分類'] === '通信') { var b = b64_(rows[i]['ファイルID']); if (b) return { base64: b }; }
  fail('この通信のPDFを開けませんでした。連絡システムの資料を確かめてください。');
}
// 差し込む画像：寄せ書き（行事と男女ごとに１枚）と、協賛のロゴ・広告
var YOSE_ONLY = { K05: 'スマイルプロジェクト', K08: '３月20日の練習会' }; // 作文はなく、寄せ書きだけの行事
function saveInsert(u, d) {
  var ad = d.ad ? String(d.ad) : '', ev = ad ? null : (YOSE_ONLY.hasOwnProperty(d.ev) ? { '行事名': YOSE_ONLY[d.ev] } : findBy('行事', '行事ID', d.ev));
  if (ad ? !/^\d{5,20}$/.test(ad) : (!ev || (d.sex !== '男子' && d.sex !== '女子'))) fail('入れる場所が正しくありません。画面を開き直してください。');
  if (!d.image) fail('画像が空でした。もう一度入れてください。');
  var a = bookItem_('寄せ書き').data || {}, k = ad ? 'AD' + ad : d.ev + d.sex, folder = folderIn_(DriveApp.getFolderById(setting('保存フォルダID')), ad ? '協賛' : '寄せ書き');
  var name = (ad ? String(d.name || '協賛').replace(/[\\\/:*?"<>|]/g, '') : ev['行事名'] + '_' + d.sex) + '_' + newId('Y').slice(-6) + '.jpg';
  var id = folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.image), 'image/jpeg', name)).getId();
  if (a[k]) try { DriveApp.getFileById(a[k]).setTrashed(true); } catch (e) { /* なくてよい */ }
  a[k] = id; putBook_(u, '寄せ書き', a);
  return { key: k };
}
function deleteInsert(u, d) {
  var a = bookItem_('寄せ書き').data || {};
  if (a[d.key]) { try { DriveApp.getFileById(a[d.key]).setTrashed(true); } catch (e) { /* なくてよい */ } delete a[d.key]; putBook_(u, '寄せ書き', a); }
  return { deleted: true };
}
function getInsert(u, d) { var a = bookItem_('寄せ書き').data || {}, b = a.hasOwnProperty(d.key) ? b64_(a[d.key]) : ''; if (!b) fail('寄せ書きが見つかりません。'); return { base64: b }; }
// 初めの中身を入れる：シートと同じフォルダの「冊子の固定データ.json」を読み、まだない項目だけ入れる（エディタから実行）
function importBook() {
  setup();
  var it = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId()).getParents().next().getFilesByName('冊子の固定データ.json');
  if (!it.hasNext()) throw new Error('「冊子の固定データ.json」がありません。');
  var o = JSON.parse(it.next().getBlob().getDataAsString('UTF-8')), k, n = [];
  for (k in o) if (BOOK_ITEMS.hasOwnProperty(k) && !findBy('冊子', '項目', k)) { putBook_({ name: '初めの設定' }, k, o[k]); n.push(k); }
  Logger.log('入れた項目：' + (n.join('、') || 'なし（すべて入っています）'));
}
// 協賛企業を初めに入れる：「協賛の初期データ.json」（会社名・ロゴ・表紙の文）を読む。会社がもう入っているときは何もしない（エディタから実行）
function importSponsors() {
  var it = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId()).getParents().next().getFilesByName('協賛の初期データ.json'), u = { name: '初めの設定' }, i;
  if (!it.hasNext()) throw new Error('「協賛の初期データ.json」がありません。');
  var o = JSON.parse(it.next().getBlob().getDataAsString('UTF-8')), s = bookItem_('協賛').data || { title: '協賛企業のご紹介', lead: '', rows: [] }, c = bookItem_('表紙').data || {}, t = new Date().getTime();
  if (!c.cs) { c.cs = o.cs; putBook_(u, '表紙', c); Logger.log('表紙と裏表紙の文を入れました'); }
  if ((s.rows || []).length) { Logger.log('会社はもう入っています'); return; }
  s.rows = [];
  for (i = 0; i < o.rows.length; i++) { saveInsert(u, { ad: String(t + i), name: o.rows[i].name, image: o.rows[i].image }); s.rows.push([o.rows[i].name, o.rows[i].type, '', '', String(t + i)]); }
  putBook_(u, '協賛', s); Logger.log('入れた会社：' + s.rows.length + '社');
}
function stamp_() { return nowStr() + '.' + String(new Date().getTime() % 1000); }

/* ================= 写真（連絡システムの記録写真を使う） ================= */
function sysPhotos_(evId) {
  var ev = findBy('行事', '行事ID', evId);
  if (!ev) fail('行事が見つかりません。画面を開き直してください。');
  var rows = sysTable_('写真'), o = [];
  for (var i = 0; i < rows.length; i++) if (ev['連絡システムの大会ID'] && rows[i]['大会ID'] === ev['連絡システムの大会ID'] && rows[i]['表示'] !== '削除') o.push(rows[i]);
  return o;
}
function listPhotos(u, d) {
  var rows = sysPhotos_(d.ev), o = [];
  for (var i = 0; i < rows.length; i++) o.push({ id: rows[i]['写真ID'], day: rows[i]['撮影日'], at: rows[i]['撮影日時'] || rows[i]['登録日時'] });
  o.sort(function (a, b) { return a.at < b.at ? -1 : (a.at > b.at ? 1 : 0); });
  return { photos: o };
}
function photoThumbs(u, d) {
  var ids = [].concat(d.ids || []).slice(0, 24), want = {}, o = {}, i, rows = sysTable_('写真');
  for (i = 0; i < ids.length; i++) want[ids[i]] = true;
  for (i = 0; i < rows.length; i++) if (want[rows[i]['写真ID']] && rows[i]['表示'] !== '削除') o[rows[i]['写真ID']] = b64_(rows[i]['縮小版ファイルID'] || rows[i]['ファイルID']);
  return { thumbs: o };
}
function getPhoto(u, d) {
  var rows = sysTable_('写真');
  for (var i = 0; i < rows.length; i++) if (rows[i]['写真ID'] === d.id && rows[i]['表示'] !== '削除') return { base64: b64_(rows[i]['表示用ファイルID'] || rows[i]['ファイルID']) };
  fail('この写真は見られません。連絡システムで削除された可能性があります。');
}
function savePhotoPick(u, d) {
  var rows = sysPhotos_(d.ev), ok = {}, i, k, clean = { cover: [], scene: [] };
  for (i = 0; i < rows.length; i++) ok[rows[i]['写真ID']] = true;
  for (k in clean) for (i = 0; i < (d[k] || []).length; i++) if (ok[d[k][i]]) clean[k].push(d[k][i]);
  var f = { '行事ID': d.ev, '扉': clean.cover.slice(0, 4).join('|'), '様子': clean.scene.slice(0, 6).join('|'), '更新日時': nowStr(), '更新者': u.name }, r = findBy('写真選び', '行事ID', d.ev);
  if (r) updateRow('写真選び', r._row, f); else appendRow('写真選び', f);
  return { pick: { cover: list_(f['扉']), scene: list_(f['様子']) } };
}

/* ================= 共通 ================= */
var _settings = null;
function setting(k) {
  if (!_settings) { _settings = {}; var rows = readTable('設定'); for (var i = 0; i < rows.length; i++) _settings[rows[i]['項目']] = rows[i]['値']; }
  return _settings[k] === undefined ? '' : _settings[k];
}
function setSetting(k, v) { var r = findBy('設定', '項目', k); if (r) updateRow('設定', r._row, { '値': v }); else appendRow('設定', { '項目': k, '値': v, '説明': '' }); _settings = null; }
function log_(who, action, target, detail) { appendRow('ログ', { '日時': nowStr(), '利用者': who, '処理': action, '対象': target || '', '内容': detail || '' }); }
function nowStr() { return Utilities.formatDate(new Date(), TZ, 'yyyy/MM/dd HH:mm:ss'); }
function newId(prefix) { return prefix + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + String(Math.floor(Math.random() * 900) + 100); }
function folderIn_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function findBy(sheet, col, val) { if (!val) return null; var rows = readTable(sheet); for (var i = 0; i < rows.length; i++) if (rows[i][col] === val) return rows[i]; return null; }

var _tables = {};
function getSheet(name) { var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); if (!sh) throw new Error('シート「' + name + '」がありません。setup を実行してください。'); return sh; }
function readTable(name) {
  if (_tables[name]) return _tables[name].rows;
  var sh = getSheet(name), head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0], last = sh.getLastRow(), rows = [];
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, head.length).getDisplayValues();
    for (var r = 0; r < v.length; r++) { var o = { _row: r + 2 }, empty = true; for (var c = 0; c < head.length; c++) { o[head[c]] = String(v[r][c]); if (o[head[c]] !== '') empty = false; } if (!empty) rows.push(o); }
  }
  _tables[name] = { rows: rows, head: head };
  return rows;
}
function appendRow(name, obj) {
  var sh = getSheet(name); readTable(name);
  var head = _tables[name].head, row = [];
  for (var c = 0; c < head.length; c++) row.push(obj[head[c]] === undefined || obj[head[c]] === null ? '' : String(obj[head[c]]));
  var rng = sh.getRange(sh.getLastRow() + 1, 1, 1, head.length); rng.setNumberFormat('@'); rng.setValues([row]);
  delete _tables[name];
}
function updateRow(name, rowNum, fields) {
  var sh = getSheet(name); readTable(name);
  var t = _tables[name];
  for (var k in fields) { var c = t.head.indexOf(k); if (c < 0) continue; var cell = sh.getRange(rowNum, c + 1); cell.setNumberFormat('@'); cell.setValue(String(fields[k])); }
  for (var i = 0; i < t.rows.length; i++) if (t.rows[i]._row === rowNum) for (var f in fields) t.rows[i][f] = String(fields[f]);
}
