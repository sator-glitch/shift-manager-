import { requireLogin } from './authGate.js';

// 店舗アカウントでログインしてから在庫画面を読み込む
requireLogin(() => { import('./refa-main.js'); });
