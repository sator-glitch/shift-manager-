import React from 'react';
import { createRoot } from 'react-dom/client';
import { firebaseStorage } from './firebaseStorage.js';
import { requireLogin } from './authGate.js';
import ShiftManager from './ShiftManager.jsx';

// アプリ内のコードは window.storage.get/set/delete/list を呼んでいるので、
// ここでFirebase版のストレージをグローバルにセットしておく
window.storage = firebaseStorage;

const root = createRoot(document.getElementById('root'));
// 店舗アカウントでログインしてから開く
requireLogin(() => root.render(<ShiftManager />));
