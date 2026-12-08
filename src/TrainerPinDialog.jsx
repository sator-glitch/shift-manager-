import React, { useState } from 'react';

// Step 5 の判定を入れる前に、トレーナー本人が名前と4桁の番号で名乗る。
// 名乗った人の名前と時刻が、判定と履歴に残る。アシスタントは番号を持たないので入力できない。
// 番号はそのまま保存せず、名前と混ぜた値だけを trainers[].judgePin に持つ。

export function hashJudgePin(trainerId, pin) {
  const s = 'nora-judge|' + trainerId + '|' + pin;
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  let g = 52711; for (let i = s.length - 1; i >= 0; i--) g = ((g << 5) + g + s.charCodeAt(i)) >>> 0;
  return h.toString(36) + '-' + g.toString(36);
}

export default function TrainerPinDialog({ trainers, masterPassword, onSetPin, onOk, onCancel }) {
  const [tid, setTid] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [msg, setMsg] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [masterInput, setMasterInput] = useState('');

  const t = trainers.find(x => x.id === tid) || null;
  const first = t && !t.judgePin;

  function go() {
    if (!t) { setMsg('名前を選んでください'); return; }
    if (!/^\d{4}$/.test(pin)) { setMsg('番号は4桁の数字です'); return; }
    if (first) {
      if (pin !== pin2) { setMsg('2回入れた番号が違います'); return; }
      onSetPin(t.id, hashJudgePin(t.id, pin));
    } else if (t.judgePin !== hashJudgePin(t.id, pin)) {
      setMsg('番号が違います'); return;
    }
    onOk({ id: t.id, name: t.name, since: Date.now() });
  }

  function reset() {
    if (!masterPassword || masterInput !== masterPassword) { setMsg('総管理者パスワードが違います'); return; }
    onSetPin(t.id, null);
    setResetMode(false); setMasterInput(''); setPin(''); setPin2('');
    setMsg(t.name + 'さんの番号を消しました。新しい番号を決めてください。');
  }

  const lbl = { display: 'block', fontSize: '11px', fontWeight: 600, color: '#8A8378', marginBottom: '4px' };
  const inp = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', border: '1px solid #E2DCCC', borderRadius: '9px', fontSize: '16px', marginBottom: '10px' };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(31,28,24,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
      onClick={e => { if (e.target === e.currentTarget) onCancel(); }}>
      <div style={{ width: '100%', maxWidth: '340px', background: '#FFFFFF', borderRadius: '14px', padding: '20px' }}>
        <div style={{ fontSize: '15px', fontWeight: 800, marginBottom: '4px' }}>判定を入れるトレーナー</div>
        <div style={{ fontSize: '11.5px', color: '#8A8378', marginBottom: '14px', lineHeight: 1.6 }}>
          判定はトレーナーだけが入れられます。名前と4桁の番号を入れてください。入れた判定には名前と時刻が残ります。
        </div>
        <label style={lbl}>名前</label>
        <select value={tid} onChange={e => { setTid(e.target.value); setPin(''); setPin2(''); setMsg(''); setResetMode(false); }}
          style={{ ...inp, background: '#FFFFFF' }}>
          <option value="">選んでください</option>
          {trainers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        {t && !resetMode && (<>
          {first && <div style={{ fontSize: '11px', color: '#2B4A3A', marginBottom: '8px' }}>はじめてなので、自分で4桁の番号を決めてください。次から同じ番号で入ります。</div>}
          <label style={lbl}>番号（4桁）</label>
          <input type="password" inputMode="numeric" maxLength={4} value={pin} autoFocus
            onChange={e => { setPin(e.target.value.replace(/\D/g, '')); setMsg(''); }}
            onKeyDown={e => { if (e.key === 'Enter' && !first) go(); }} style={inp} />
          {first && (<>
            <label style={lbl}>番号をもう一度</label>
            <input type="password" inputMode="numeric" maxLength={4} value={pin2}
              onChange={e => { setPin2(e.target.value.replace(/\D/g, '')); setMsg(''); }}
              onKeyDown={e => { if (e.key === 'Enter') go(); }} style={inp} />
          </>)}
        </>)}
        {t && resetMode && (<>
          <label style={lbl}>総管理者パスワード</label>
          <input type="password" value={masterInput} autoFocus onChange={e => { setMasterInput(e.target.value); setMsg(''); }}
            onKeyDown={e => { if (e.key === 'Enter') reset(); }} style={inp} />
        </>)}
        <div style={{ minHeight: '16px', fontSize: '11.5px', fontWeight: 600, color: '#B4452F', marginBottom: '8px' }}>{msg}</div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={resetMode ? reset : go}
            style={{ flex: 1, padding: '10px', border: 'none', borderRadius: '9px', background: '#2B2823', color: '#FAF8F4', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
            {resetMode ? '番号を消す' : '入る'}
          </button>
          <button onClick={onCancel}
            style={{ padding: '10px 14px', border: '1px solid #E2DCCC', borderRadius: '9px', background: '#FFFFFF', color: '#8A8378', fontSize: '13px', cursor: 'pointer' }}>やめる</button>
        </div>
        {t && t.judgePin && !resetMode && (
          <button onClick={() => { setResetMode(true); setMsg(''); }}
            style={{ marginTop: '10px', background: 'none', border: 'none', color: '#8A8378', fontSize: '11px', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>
            番号を忘れたとき（総管理者が消す）
          </button>
        )}
      </div>
    </div>
  );
}
