// 公式 YouTube Music を別窓で開き、聴いた曲の「曲名とリンク」だけを自動で記録する
// 曲そのもの（音声・動画）は保存しない
const { BrowserWindow, ipcMain, shell, app, screen, net } = require('electron');
const path = require('path');
const fs = require('fs');

const FILE = () => path.join(app.getPath('userData'), 'ytm-history.json');
const OPT = () => path.join(app.getPath('userData'), 'ytm-window.json');
const MAX = 500;
let list = [];
let opt = { onTop: true, bounds: { width: 420, height: 640 } };
try { list = JSON.parse(fs.readFileSync(FILE(), 'utf8')); if (!Array.isArray(list)) list = []; } catch (e) { list = []; }
try { opt = Object.assign(opt, JSON.parse(fs.readFileSync(OPT(), 'utf8'))); } catch (e) {}
const saveList = () => { try { fs.writeFileSync(FILE(), JSON.stringify(list, null, 1)); } catch (e) {} };
const saveOpt = () => { try { fs.writeFileSync(OPT(), JSON.stringify(opt)); } catch (e) {} };

let ytWin = null, listWin = null, timer = null, lastId = '';
const subs = new Set(); // ツール側・一覧窓に変化を知らせる先
const notify = () => { for (const wc of subs) { if (wc.isDestroyed()) { subs.delete(wc); continue; } try { wc.send('ytm:changed'); } catch (e) {} } };

// YouTube の動画IDだけを取り出し、公式URLに組み直す（それ以外のURLは受け付けない）
const idOf = (u) => { try { const x = new URL(u); if (!/(^|\.)youtube\.com$/.test(x.hostname) && x.hostname !== 'youtu.be') return ''; const v = x.hostname === 'youtu.be' ? x.pathname.slice(1) : x.searchParams.get('v'); return /^[A-Za-z0-9_-]{6,20}$/.test(v || '') ? v : ''; } catch (e) { return ''; } };
const musicUrl = (id) => 'https://music.youtube.com/watch?v=' + id;

function record(id, title, artist) {
  if (!id) return;
  const now = Date.now();
  const i = list.findIndex((x) => x.id === id);
  if (i >= 0) { const x = list.splice(i, 1)[0]; x.at = now; x.count = (x.count || 1) + 1; if (title) x.title = title; if (artist) x.artist = artist; list.unshift(x); }
  else { list.unshift({ id, title: title || '（曲名を取得中）', artist: artist || '', url: musicUrl(id), at: now, count: 1, fav: false }); }
  // お気に入りは残し、それ以外を古い順に削る
  while (list.length > MAX) { const j = list.map((x) => x.fav).lastIndexOf(false); if (j < 0) break; list.splice(j, 1); }
  saveList(); notify();
}

// 窓の中の「今流れている曲」を数秒ごとに確認する（ブラウザ標準の再生情報を読むだけ）
const PROBE = `(() => { const m = navigator.mediaSession && navigator.mediaSession.metadata; return { href: location.href, playing: navigator.mediaSession ? navigator.mediaSession.playbackState === 'playing' : false, title: m ? m.title : '', artist: m ? m.artist : '', doc: document.title }; })()`;
async function probe() {
  if (!ytWin || ytWin.isDestroyed()) return;
  try {
    const r = await ytWin.webContents.executeJavaScript(PROBE, true);
    const id = idOf(r.href);
    if (!id || !r.playing) return;
    const title = (r.title || r.doc.replace(/\s*-\s*YouTube Music\s*$/, '')).trim();
    if (id !== lastId) { lastId = id; record(id, title, r.artist); }
    else { const x = list[0]; if (x && x.id === id && title && x.title !== title) { x.title = title; x.artist = r.artist || x.artist; saveList(); notify(); } }
  } catch (e) {}
}

function applyTop() { if (!ytWin || ytWin.isDestroyed()) return; ytWin.setAlwaysOnTop(!!opt.onTop, process.platform === 'darwin' ? 'floating' : 'screen-saver'); if (process.platform === 'darwin') ytWin.setVisibleOnAllWorkspaces(!!opt.onTop, { visibleOnFullScreen: true }); ytWin.setTitle((opt.onTop ? '📌 ' : '') + 'YouTube Music'); }

function open(url) {
  const target = url && idOf(url) ? musicUrl(idOf(url)) : 'https://music.youtube.com/';
  if (ytWin && !ytWin.isDestroyed()) { if (url) ytWin.loadURL(target); ytWin.show(); ytWin.focus(); return; }
  const wa = screen.getPrimaryDisplay().workArea;
  ytWin = new BrowserWindow({
    ...opt.bounds, x: opt.bounds.x ?? wa.x + wa.width - (opt.bounds.width || 420) - 24, y: opt.bounds.y ?? wa.y + 24,
    minWidth: 300, minHeight: 200, title: 'YouTube Music', backgroundColor: '#030303',
    webPreferences: { partition: 'persist:ytm', contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  ytWin.on('close', () => { opt.bounds = ytWin.getBounds(); saveOpt(); });
  ytWin.on('closed', () => { ytWin = null; clearInterval(timer); timer = null; });
  // YouTube・Google のログイン以外のリンクは普段のブラウザで開く
  const ok = (u) => /^https:\/\/([a-z0-9-]+\.)*(youtube\.com|google\.com|googleusercontent\.com|gstatic\.com|youtu\.be)\//.test(u);
  ytWin.webContents.setWindowOpenHandler(({ url: u }) => { if (ok(u)) return { action: 'allow' }; shell.openExternal(u); return { action: 'deny' }; });
  ytWin.webContents.on('will-navigate', (e, u) => { if (!ok(u)) { e.preventDefault(); shell.openExternal(u); } });
  ytWin.loadURL(target);
  applyTop();
  timer = setInterval(probe, 3000);
}
const toggleTop = () => { opt.onTop = !opt.onTop; saveOpt(); applyTop(); };

function openList() {
  if (listWin && !listWin.isDestroyed()) { listWin.show(); listWin.focus(); return; }
  listWin = new BrowserWindow({ width: 420, height: 600, minWidth: 300, minHeight: 300, title: '自動保存プレイリスト', backgroundColor: '#F3F1EC', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  listWin.loadFile(path.join(__dirname, 'history.html'));
  listWin.on('closed', () => { listWin = null; });
}


// 動画の情報（曲名・チャンネル名・サムネイル）を YouTube 公式の埋め込み情報から取得し、パソコンに覚えておく
const META = () => path.join(app.getPath('userData'), 'ytm-meta.json');
let meta = {}; try { meta = JSON.parse(fs.readFileSync(META(), 'utf8')) || {}; } catch (e) { meta = {}; }
let metaT = null; const saveMeta = () => { clearTimeout(metaT); metaT = setTimeout(() => { const ks = Object.keys(meta); if (ks.length > 400) ks.sort((a, b) => (meta[a].at || 0) - (meta[b].at || 0)).slice(0, ks.length - 400).forEach((k) => delete meta[k]); try { fs.writeFileSync(META(), JSON.stringify(meta)); } catch (e) {} }, 800); };
const pending = new Map();
async function getMeta(id) {
  if (meta[id] && meta[id].thumb) return meta[id];
  if (pending.has(id)) return pending.get(id);
  const job = (async () => {
    const out = Object.assign({ title: '', author: '', thumb: '' }, meta[id] || {});
    try { const r = await net.fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id)); if (r.ok) { const j = await r.json(); out.title = String(j.title || '').slice(0, 200); out.author = String(j.author_name || '').slice(0, 100); } } catch (e) {}
    try { const r = await net.fetch('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'); if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); if (b.length < 300000) out.thumb = 'data:image/jpeg;base64,' + b.toString('base64'); } } catch (e) {}
    out.at = Date.now(); meta[id] = out; saveMeta(); pending.delete(id);
    // 自動保存の曲名が未取得なら埋める
    const x = list.find((y) => y.id === id); if (x && out.title && /取得中/.test(x.title)) { x.title = out.title; x.artist = x.artist || out.author; saveList(); notify(); }
    return out;
  })();
  pending.set(id, job); return job;
}
ipcMain.handle('ytm:meta', async (_e, u) => { const id = idOf(String(u || '')); if (!id) return null; const m = await getMeta(id); return { id, url: 'https://www.youtube.com/watch?v=' + id, music: musicUrl(id), title: m.title, author: m.author, thumb: m.thumb }; });
ipcMain.handle('ytm:add', async (_e, u) => { const id = idOf(String(u || '')); if (!id) return false; const m = await getMeta(id); record(id, m.title || '', m.author || ''); return true; });
// 受け渡し：一覧を読む・その曲を開く・お気に入り・削除（これ以外はできない）
const view = () => list.map(({ id, title, artist, url, at, count, fav }) => ({ id, title, artist, url, at, count, fav }));
ipcMain.handle('ytm:list', (e) => { subs.add(e.sender); return view(); });
ipcMain.handle('ytm:open', (_e, u) => { if (!idOf(String(u || '')) && u) return false; open(u || ''); return true; });
ipcMain.handle('ytm:fav', (_e, id) => { const x = list.find((y) => y.id === id); if (!x) return false; x.fav = !x.fav; saveList(); notify(); return true; });
ipcMain.handle('ytm:remove', (_e, id) => { const n = list.length; list = list.filter((y) => y.id !== id); if (list.length !== n) { saveList(); notify(); } return true; });
ipcMain.handle('ytm:clear', () => { list = list.filter((y) => y.fav); saveList(); notify(); return true; });

module.exports = { open, openList, toggleTop, isTop: () => !!opt.onTop, _record: record, _list: () => list };
