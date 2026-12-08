import React from 'react';
import { createRoot } from 'react-dom/client';
import { firebaseStorage } from './firebaseStorage.js';
import { requireLogin } from './authGate.js';
import ShampooCheckApp from './ShampooCheck.jsx';

window.storage = firebaseStorage;

const root = createRoot(document.getElementById('shampoo-root'));
// 店舗アカウントでログインしてから開く
requireLogin(() => root.render(<ShampooCheckApp />));
