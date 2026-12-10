// アプリとページの受け渡し（最小限）
const { contextBridge, ipcRenderer } = require('electron');
const ytm = {
  ytmList: () => ipcRenderer.invoke('ytm:list'),
  ytmOpen: (url) => ipcRenderer.invoke('ytm:open', String(url || '')),
  ytmFav: (id) => ipcRenderer.invoke('ytm:fav', String(id)),
  ytmRemove: (id) => ipcRenderer.invoke('ytm:remove', String(id)),
  ytMeta: (url) => ipcRenderer.invoke('ytm:meta', String(url || '')),
  onYtmChange: (cb) => { const f = () => { try { cb(); } catch (e) {} }; ipcRenderer.on('ytm:changed', f); return () => ipcRenderer.removeListener('ytm:changed', f); }
};
let origin = '';
try { origin = window.origin || location.origin || ''; } catch (e) {}
if (location.protocol === 'file:') {
  // アプリ内の画面（はじめの設定・自動保存プレイリスト）
  contextBridge.exposeInMainWorld('atelier', {
    get: () => ipcRenderer.invoke('atelier:get'),
    setUrl: (u) => ipcRenderer.invoke('atelier:setUrl', u),
    ...ytm,
    ytmClear: () => ipcRenderer.invoke('ytm:clear'),
    ytmAdd: (url) => ipcRenderer.invoke('ytm:add', String(url || ''))
  });
} else if (/^https:\/\/([a-z0-9-]+\.)*(claude\.ai|claudeusercontent\.com)$/.test(origin) || origin === 'https://micakunin.github.io') {
  // ツールのページ：曲の一覧を読む・開く・お気に入り・削除だけ
  contextBridge.exposeInMainWorld('atelierApp', { version: 2, ...ytm });
}
