import { initializeApp, getApps, getApp } from 'firebase/app';

// 全ページ共通のFirebase接続。ページごとに二重に作らないよう、ここで1つだけ作る
export const firebaseConfig = {
  apiKey: "AIzaSyD7tKI0K7tiNiB5kUMJS2lr3k0bRfjUXvE",
  authDomain: "aaaa-716d7.firebaseapp.com",
  databaseURL: "https://aaaa-716d7-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "aaaa-716d7",
  storageBucket: "aaaa-716d7.firebasestorage.app",
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
