import { getDatabase, ref, get, set, remove } from 'firebase/database';
import { getAuth } from 'firebase/auth';
import { app, firebaseConfig } from './firebaseApp.js';

const db = getDatabase(app);

// Firebaseのキーには . $ # [ ] / が使えないため、安全な文字に変換する
function encodeKey(key) {
  return key.replace(/[.$#\[\]/]/g, (c) => '_' + c.charCodeAt(0) + '_');
}

// window.storage と同じ形のインターフェースを提供する
// アプリ側のコードは window.storage.get/set/delete/list をそのまま呼べる
export const firebaseStorage = {
  async get(key) {
    const safeKey = encodeKey(key);
    const snapshot = await get(ref(db, 'data/' + safeKey));
    if (!snapshot.exists()) {
      throw new Error('not found');
    }
    return { key, value: snapshot.val() };
  },

  async set(key, value) {
    const safeKey = encodeKey(key);
    await set(ref(db, 'data/' + safeKey), value);
    return { key, value };
  },

  async delete(key) {
    const safeKey = encodeKey(key);
    await remove(ref(db, 'data/' + safeKey));
    return { key, deleted: true };
  },

  // キー名だけを1回のリクエストで取る（バックアップ用。全件の中身は落とさない）
  async listShallow(prefix) {
    // データベースに鍵をかけたあとはログインの証明（トークン）が要る
    const user = getAuth(app).currentUser;
    const token = user ? '&auth=' + encodeURIComponent(await user.getIdToken()) : '';
    const r = await fetch(firebaseConfig.databaseURL + '/data.json?shallow=true' + token);
    if (!r.ok) throw new Error('listShallow failed');
    const all = await r.json();
    const keys = Object.keys(all || {});
    return { keys: prefix ? keys.filter(k => k.startsWith(encodeKey(prefix))) : keys };
  },

  async list(prefix) {
    const snapshot = await get(ref(db, 'data'));
    if (!snapshot.exists()) return { keys: [] };
    const all = snapshot.val();
    const keys = Object.keys(all);
    return { keys: prefix ? keys.filter(k => k.startsWith(encodeKey(prefix))) : keys };
  },
};
