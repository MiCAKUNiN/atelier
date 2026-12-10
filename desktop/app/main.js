// アトリエ デスクトップ：ツールのページを開き、最前面に固定できる小さなアプリ
const { app, BrowserWindow, Menu, ipcMain, shell, globalShortcut, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const ytm = require('./ytm');

const CONF = () => path.join(app.getPath('userData'), 'settings.json');
const DEFAULT_URL = 'https://micakunin.github.io/atelier/';
const defaults = { url: DEFAULT_URL, onTop: false, opacity: 1, fit: true, bounds: { width: 1280, height: 820 } };
let cfg = { ...defaults };
try { cfg = { ...defaults, ...JSON.parse(fs.readFileSync(CONF(), 'utf8')) }; } catch (e) {}
const save = () => { try { fs.mkdirSync(path.dirname(CONF()), { recursive: true }); fs.writeFileSync(CONF(), JSON.stringify(cfg, null, 2)); } catch (e) {} };

let win;
const isMac = process.platform === 'darwin';
// アプリ内で開いてよい場所（ログインに必要なページを含む）
const INSIDE = [/^https:\/\/micakunin\.github\.io\/atelier\//, /^https:\/\/([a-z0-9-]+\.)*claude\.ai\//, /^https:\/\/([a-z0-9-]+\.)*claudeusercontent\.com\//, /^https:\/\/([a-z0-9-]+\.)*anthropic\.com\//, /^https:\/\/accounts\.google\.com\//, /^https:\/\/appleid\.apple\.com\//];
const inside = (u) => INSIDE.some((r) => r.test(u)) || u.startsWith('file://');

function applyTop() {
  if (!win) return;
  if (cfg.onTop) {
    win.setAlwaysOnTop(true, isMac ? 'floating' : 'screen-saver');
    if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } else {
    win.setAlwaysOnTop(false);
    if (isMac) win.setVisibleOnAllWorkspaces(false);
  }
  win.setTitle((cfg.onTop ? '📌 ' : '') + 'アトリエ');
  buildMenu();
}
const toggleTop = () => { cfg.onTop = !cfg.onTop; save(); applyTop(); };
const setOpacity = (v) => { cfg.opacity = v; save(); if (win) win.setOpacity(v); buildMenu(); };
const sizes = [['小（通話画面くらい）', 480, 320], ['中', 900, 580], ['大', 1280, 820]];
const setSize = (w, h) => { if (!win) return; const wa = screen.getDisplayMatching(win.getBounds()).workArea; win.setBounds({ width: Math.min(w, wa.width), height: Math.min(h, wa.height) }, true); };
// 窓に合わせて縮小：窓を小さくしても、レイアウトを崩さず全体を縮めて表示する（ブラウザの拡大縮小と同じ）
const BASE_W = 1180, BASE_H = 760;
const fitZoom = () => {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize();
  // 幅 700 未満はツール側の「小さい窓用の表示」に任せる（縮小しない）
  const z = !cfg.fit || w < 700 ? 1 : Math.max(0.6, Math.min(1, w / BASE_W, h / BASE_H));
  win.webContents.setZoomFactor(z);
};
const toggleFit = () => { cfg.fit = !cfg.fit; save(); fitZoom(); buildMenu(); };
const openSetup = () => win && win.loadFile(path.join(__dirname, 'setup.html'));
const openTool = () => { if (!win) return; if (cfg.url) win.loadURL(cfg.url); else openSetup(); };

function buildMenu() {
  const top = { label: cfg.onTop ? '最前面の固定を外す' : '最前面に固定する', accelerator: 'CmdOrCtrl+Shift+T', click: toggleTop };
  const view = [
    top,
    { type: 'separator' },
    { label: '透明度', submenu: [1, 0.9, 0.8, 0.7, 0.6].map((v) => ({ label: Math.round(v * 100) + '%', type: 'radio', checked: Math.abs(cfg.opacity - v) < 0.01, click: () => setOpacity(v) })) },
    { label: '窓に合わせて縮小', type: 'checkbox', checked: !!cfg.fit, click: toggleFit },
    { label: 'ウィンドウの大きさ（すぐ変える）', submenu: sizes.map(([l, w, h]) => ({ label: l, click: () => setSize(w, h) })) },
    { type: 'separator' },
    { label: 'ツールを開き直す', accelerator: 'CmdOrCtrl+R', click: openTool },
    { label: 'ツールのURLを設定…', click: openSetup },
    { type: 'separator' },
    { type: 'separator' },
    { role: 'togglefullscreen', label: 'フルスクリーン' }
  ];
  const tpl = [
    ...(isMac ? [{ label: 'アトリエ', submenu: [{ role: 'about', label: 'アトリエについて' }, { type: 'separator' }, { role: 'hide', label: '隠す' }, { role: 'hideOthers', label: 'ほかを隠す' }, { type: 'separator' }, { role: 'quit', label: '終了' }] }] : []),
    { label: 'YouTube Music', submenu: [
      { label: 'YouTube Music を開く', accelerator: 'CmdOrCtrl+Shift+M', click: () => ytm.open() },
      { label: 'YouTube Music を最前面に固定', type: 'checkbox', checked: ytm.isTop(), click: () => { ytm.toggleTop(); buildMenu(); } },
      { type: 'separator' },
      { label: '自動保存プレイリスト', accelerator: 'CmdOrCtrl+Shift+L', click: () => ytm.openList() }
    ] },
    { label: '編集', submenu: [{ role: 'undo', label: '取り消す' }, { role: 'redo', label: 'やり直す' }, { type: 'separator' }, { role: 'cut', label: '切り取り' }, { role: 'copy', label: 'コピー' }, { role: 'paste', label: '貼り付け' }, { role: 'selectAll', label: 'すべて選択' }] },
    { label: '表示', submenu: view },
    ...(isMac ? [{ role: 'windowMenu', label: 'ウィンドウ' }] : [{ label: 'ファイル', submenu: [{ role: 'quit', label: '終了' }] }])
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

function createWindow() {
  win = new BrowserWindow({
    ...cfg.bounds, minWidth: 240, minHeight: 180, resizable: true, title: 'アトリエ', backgroundColor: '#F3F1EC',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, nodeIntegrationInSubFrames: true }
  });
  win.setOpacity(cfg.opacity || 1);
  win.on('close', () => { cfg.bounds = win.getBounds(); save(); });
  win.on('resize', fitZoom);
  win.webContents.on('did-finish-load', fitZoom);
  win.webContents.on('zoom-changed', () => {});
  // ログイン用のポップアップはアプリ内で開き、それ以外のリンクは普段のブラウザで開く
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (inside(url)) return { action: 'allow', overrideBrowserWindowOptions: { parent: win, width: 520, height: 720, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    shell.openExternal(url); return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!inside(url)) { e.preventDefault(); shell.openExternal(url); } });
  applyTop();
  openTool();
}

ipcMain.handle('atelier:get', () => ({ url: cfg.url }));
ipcMain.handle('atelier:setUrl', (_e, url) => {
  url = String(url || '').trim();
  if (!url) url = DEFAULT_URL;
  if (!/^https:\/\/(claude\.ai\/|micakunin\.github\.io\/atelier\/)/.test(url)) return { ok: false, msg: 'ツールのURL（GitHub Pages 版か claude.ai のURL）を入れてください' };
  cfg.url = url; save(); openTool(); return { ok: true };
});

app.whenReady().then(() => {
  createWindow();
  // ほかのアプリを使っている間もショートカットで固定を切り替えられる
  globalShortcut.register('CmdOrCtrl+Shift+T', toggleTop);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => { if (!isMac) app.quit(); });
