import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { app } from './firebaseApp.js';
import { LOGIN_ACCOUNTS } from './loginAccounts.js';

// 店舗アカウントでログインしてから、アプリを始める。
// 一度ログインすれば、そのブラウザではログアウトするまで入ったままになる。
// React のページも Refa（素のJS）も同じ画面を使えるよう、DOMで直接作る。
export const auth = getAuth(app);

export function logout() {
  return signOut(auth).then(() => location.reload());
}

export function requireLogin(start) {
  let started = false;
  let box = null;
  onAuthStateChanged(auth, user => {
    if (user) {
      if (box) { box.remove(); box = null; }
      if (!started) { started = true; start(user); }
      return;
    }
    // 起動後にログインが切れた（ログアウトした等）ときは、開き直してログイン画面へ
    if (started) { location.reload(); return; }
    if (!box) box = showLogin();
  });
}

function showLogin() {
  const box = document.createElement('div');
  box.setAttribute('style', [
    'position:fixed', 'inset:0', 'z-index:9999', 'display:flex', 'align-items:center', 'justify-content:center',
    'padding:16px', 'background:#FAF8F4', 'font-family:"Zen Kaku Gothic New",system-ui,sans-serif', 'color:#1F1C18',
  ].join(';'));
  box.innerHTML = `
    <form style="width:100%;max-width:340px;background:#fff;border:1px solid #EEE9DE;border-radius:14px;padding:24px">
      <div style="font-size:17px;font-weight:800;margin-bottom:4px">ログイン</div>
      <div style="font-size:12px;color:#8A8378;margin-bottom:18px">店舗を選んで、その店舗のパスワードを入れてください。一度入れば、このブラウザでは次から入力は要りません。</div>
      ${LOGIN_ACCOUNTS.length ? `
      <label style="display:block;font-size:12px;font-weight:600;color:#8A8378;margin-bottom:4px">店舗</label>
      <select name="email" required
        style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #E2DCCC;border-radius:10px;font-size:16px;margin-bottom:12px;background:#fff">
        <option value="">選んでください</option>
        ${LOGIN_ACCOUNTS.map(a => `<option value="${a.email}">${a.label}</option>`).join('')}
      </select>` : `
      <label style="display:block;font-size:12px;font-weight:600;color:#8A8378;margin-bottom:4px">メールアドレス</label>
      <input name="email" type="email" autocomplete="username" required
        style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #E2DCCC;border-radius:10px;font-size:16px;margin-bottom:12px">`}
      <label style="display:block;font-size:12px;font-weight:600;color:#8A8378;margin-bottom:4px">パスワード</label>
      <input name="pw" type="password" autocomplete="current-password" required
        style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #E2DCCC;border-radius:10px;font-size:16px;margin-bottom:8px">
      <div data-msg style="min-height:18px;font-size:12px;font-weight:600;color:#B4452F;margin-bottom:8px"></div>
      <button type="submit"
        style="width:100%;padding:12px;border:none;border-radius:10px;background:#2B2823;color:#FAF8F4;font-size:14px;font-weight:700;cursor:pointer">ログイン</button>
    </form>`;
  document.body.appendChild(box);
  const form = box.querySelector('form');
  const msg = box.querySelector('[data-msg]');
  const btn = box.querySelector('button');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    msg.textContent = '';
    btn.disabled = true; btn.textContent = '確認中…';
    try {
      await signInWithEmailAndPassword(auth, form.email.value.trim(), form.pw.value);
    } catch (err) {
      const code = (err && err.code) || '';
      msg.textContent =
        code === 'auth/too-many-requests' ? '続けて間違えたため、しばらく入れません。時間をおいてください。' :
        code === 'auth/network-request-failed' ? '通信できませんでした。電波を確認してください。' :
        'パスワードが違います。';
      btn.disabled = false; btn.textContent = 'ログイン';
    }
  });
  setTimeout(() => form.email.focus(), 0);
  return box;
}
