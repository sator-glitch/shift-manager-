import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronLeft, Plus, Trash2, Lock, BarChart2, Users, Calendar, X, GripVertical, Store, Copy } from 'lucide-react';
import { brandColor, needsBorder } from './storeColors.js';

// 店舗の色（看板の色）。白い色のときは点に枠線を付ける
const storeCol = name => brandColor(name) || '#D8D2C6';
const dotStyle = name => ({ width:'10px', height:'10px', borderRadius:'50%', display:'inline-block',
  background: storeCol(name), border: needsBorder(storeCol(name)) ? '1px solid #D8D2C6' : 'none', boxSizing:'border-box' });

// ===========================================================================
// モデル代管理
//
// アシスタントが営業後にやったモデルを、本人が記録する。
//   ・1モデル＝1件。同じ人が2回来たら2件（延べ回数）
//   ・メニューは複数選べる。材料費はメニューごとに決まっていて自動で合算
//   ・メニューと材料費は【店舗ごと】に別の表を持つ
//   ・本人は自分のページだけ。いつでも直せる
//   ・管理者は閲覧と集計だけ。毎月のランキングは「やった人数」順
//       総管理者 … 全店のデータ。店舗の追加やパスワードの設定もできる
//       店舗管理者 … 自分の店舗だけ
//
// 最初のページは店舗選択。その中にその店舗のスタッフが並ぶ。
// 本人は名前＋自分で決めた4桁のパスワード。番号は平文では持たない。
// ===========================================================================

const STORES_KEY   = 'model_stores_v1';     // [{name, pw, sameAs}] sameAs=メンバーを借りる店舗
const MENUS_KEY    = 'model_menus_v1';      // { 店舗名: [{id,name,cost}] }
const MEMBERS_KEY  = 'model_members_v1';    // [{id,name,cohort,store,pin}]
const RECORDS_KEY  = 'model_records_v1';    // { recId: {...} }
const MASTER_PW_KEY = 'model_master_pw_v1';
const CURRICULUM_KEY = 'curriculum_v2';
const LOCAL_ME = 'model_app_me';

const TARGET_COHORTS = ['2024年入社', '2025年入社', '2026年入社'];
const DEFAULT_STORES = ['本店', 'Journey', 'SHIBUYA', 'GINZA', 'GINZA U', 'KICHIJOJI', 'KAMAKURA'];
// GINZA U は GINZA と同じメンバーを使う（メニューと集計は別）
const DEFAULT_SAME_AS = { 'GINZA U': 'GINZA' };

// その店舗のスタッフを返す。sameAs があれば借りてくる
function poolOf(stores, name) {
  const s = (stores || []).find(x => x.name === name);
  return (s && s.sameAs) ? s.sameAs : name;
}
const NO_STORE = '（店舗なし）';
const DEFAULT_PW = '1111';   // 店舗パスワード・総管理パスワードの初期値

const C = {
  bg:'#F7F4EE', card:'#FFFFFF', line:'#E5DCC8', text:'#1F1C18', mute:'#9C9486',
  ok:'#2A9D8F', okBg:'#EAF1ED', ng:'#E63946', ngBg:'#FBEAEC', soft:'#EFEAE0', gold:'#C9A227',
};

function uid() { return Math.random().toString(36).slice(2, 10); }
function pad2(n) { return String(n).padStart(2, '0'); }
function today() { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate()); }
function thisMonth() { return today().slice(0, 7); }
function fmtDate(ds) { if (!ds) return '―'; const [y,m,d] = ds.split('-'); return `${y}/${m}/${d}`; }
function fmtMonth(ym) { if (!ym) return '―'; const [y,m] = ym.split('-'); return `${y}年${Number(m)}月`; }
function yen(n) { return '¥' + Number(n || 0).toLocaleString('ja-JP'); }

// パスワードはそのまま持たない。名前と混ぜた値だけ保存する
function hashPin(name, pin) {
  const s = 'nora-model|' + name + '|' + pin;
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  let g = 52711; for (let i = s.length - 1; i >= 0; i--) g = ((g << 5) + g + s.charCodeAt(i)) >>> 0;
  return h.toString(36) + '-' + g.toString(36);
}
function monthsOf(records) {
  const set = new Set(Object.values(records || {}).map(r => (r.date || '').slice(0, 7)).filter(Boolean));
  set.add(thisMonth());
  return [...set].sort().reverse();
}
// ─── 年度（期）… 10月はじまり、翌年9月しめ ──────────────────────
function fyOf(ds) { if (!ds) return null; const [y, m] = ds.split('-').map(Number); if (!y || !m) return null; return m >= 10 ? y : y - 1; }
function fyLabel(y) { return `${y}年10月〜${y + 1}年9月`; }
function fyMonths(y) { return Array.from({ length: 12 }, (_, i) => { const n = 10 + i; return n <= 12 ? `${y}-${pad2(n)}` : `${y + 1}-${pad2(n - 12)}`; }); }
function fysOf(records) {
  const years = Object.values(records || {}).map(r => fyOf(r.date || '')).filter(v => v != null);
  const now = fyOf(today());
  const from = years.length > 0 ? Math.min(...years, now) : now;
  const out = [];
  for (let y = now; y >= from; y--) out.push(y);
  return out;
}
// from から to までの月をぜんぶ並べる（記録がない月も入れる）
function monthRange(from, to) {
  const out = [];
  let [y, m] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  let guard = 0;
  while ((y < ty || (y === ty && m <= tm)) && guard++ < 600) {
    out.push(`${y}-${pad2(m)}`);
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

const selStyle = { padding:'10px 12px', borderRadius:'9px', border:`1px solid ${C.line}`, fontSize:'13px', background:'#FFF', color:C.text, fontFamily:'inherit' };

export default function ModelApp() {
  const [stores, setStores]   = useState([]);
  const [menus, setMenus]     = useState({});
  const [members, setMembers] = useState([]);
  const [records, setRecords] = useState({});
  const [masterPw, setMasterPw] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [err, setErr]         = useState('');
  const [meId, setMeId]       = useState(() => { try { return localStorage.getItem(LOCAL_ME) || ''; } catch (e) { return ''; } });
  const [workStore, setWorkStore] = useState(() => { try { return localStorage.getItem(LOCAL_ME + '_store') || ''; } catch (e) { return ''; } });
  const [view, setView]       = useState({ name:'stores' });   // stores | staff | me | admin

  useEffect(() => { (async () => {
    try { const r = await window.storage.get(RECORDS_KEY); setRecords(JSON.parse(r.value) || {}); } catch (e) {}
    let mpw = null;
    try { const r = await window.storage.get(MASTER_PW_KEY); mpw = r.value; } catch (e) {}
    if (!mpw) { mpw = DEFAULT_PW; try { await window.storage.set(MASTER_PW_KEY, mpw); } catch (e) {} }
    setMasterPw(mpw);

    let mn = null;
    try { const r = await window.storage.get(MENUS_KEY); mn = JSON.parse(r.value); } catch (e) {}
    if (Array.isArray(mn)) mn = {};          // 旧形式（全店共通の配列）は作り直す
    setMenus(mn && typeof mn === 'object' ? mn : {});

    let ms = null;
    try { const r = await window.storage.get(MEMBERS_KEY); ms = JSON.parse(r.value); } catch (e) {}
    if (!Array.isArray(ms) || ms.length === 0) {
      ms = await seedMembers();
      if (ms) { try { await window.storage.set(MEMBERS_KEY, JSON.stringify(ms)); } catch (e) {} }
    }
    ms = ms || [];
    setMembers(ms);

    let st = null;
    try { const r = await window.storage.get(STORES_KEY); st = JSON.parse(r.value); } catch (e) {}
    if (Array.isArray(st)) { let fixed = false; st = st.map(x => { if (!x.pw) { fixed = true; return { ...x, pw: DEFAULT_PW }; } return x; });
      if (fixed) { try { await window.storage.set(STORES_KEY, JSON.stringify(st)); } catch (e) {} } }
    if (!Array.isArray(st) || st.length === 0) {
      const used = [...new Set(ms.map(m => m.store).filter(Boolean))];
      const names = [...new Set([...DEFAULT_STORES, ...used])];
      st = names.map(n => ({ name: n, pw: DEFAULT_PW, sameAs: DEFAULT_SAME_AS[n] || '' }));
      try { await window.storage.set(STORES_KEY, JSON.stringify(st)); } catch (e) {}
    }
    setStores(st);
    setLoading(false);
  })(); }, []);

  async function seedMembers() {
    try {
      const r = await window.storage.get(CURRICULUM_KEY);
      const cur = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      return (cur.staff || [])
        .filter(s => !s.retired && TARGET_COHORTS.indexOf(s.cohort) >= 0)
        .map(s => ({ id: s.id, name: s.name, cohort: s.cohort, store: s.store || '', pin: null }));
    } catch (e) { setErr('カリキュラムから名簿を取り込めませんでした'); return null; }
  }

  const saveRecord = useCallback(async (rec) => {
    setSaving(true);
    try {
      let remote = {};
      try { const r = await window.storage.get(RECORDS_KEY); remote = JSON.parse(r.value) || {}; } catch (e) {}
      const next = { ...remote, [rec.id]: rec };
      await window.storage.set(RECORDS_KEY, JSON.stringify(next));
      setRecords(next);
    } catch (e) { setErr('保存できませんでした。通信を確かめてもう一度お試しください'); }
    setSaving(false);
  }, []);

  const removeRecord = useCallback(async (id) => {
    setSaving(true);
    try {
      let remote = {};
      try { const r = await window.storage.get(RECORDS_KEY); remote = JSON.parse(r.value) || {}; } catch (e) {}
      const next = { ...remote }; delete next[id];
      await window.storage.set(RECORDS_KEY, JSON.stringify(next));
      setRecords(next);
    } catch (e) { setErr('削除できませんでした'); }
    setSaving(false);
  }, []);

  const saveMembers = useCallback(async (next) => {
    setSaving(true);
    try { await window.storage.set(MEMBERS_KEY, JSON.stringify(next)); setMembers(next); }
    catch (e) { setErr('名簿を保存できませんでした'); }
    setSaving(false);
  }, []);

  // メニューは店舗ごと。その店舗の分だけを読み直して差し替えるので、他店の編集を消さない
  const saveMenusFor = useCallback(async (store, list) => {
    setSaving(true);
    try {
      let remote = {};
      try { const r = await window.storage.get(MENUS_KEY); const v = JSON.parse(r.value); if (v && !Array.isArray(v)) remote = v; } catch (e) {}
      const next = { ...remote, [store]: list };
      await window.storage.set(MENUS_KEY, JSON.stringify(next));
      setMenus(next);
    } catch (e) { setErr('メニューを保存できませんでした'); }
    setSaving(false);
  }, []);

  // 店舗の保存。自分が触っていないパスワードは、相手が変えた最新をそのまま残す
  // （総管理が画面を開いている間に店舗側がパスワードを変えても、戻してしまわないように）
  const saveStores = useCallback(async (next, base) => {
    setSaving(true);
    let merged = next;
    try {
      let remote = null;
      try { const r = await window.storage.get(STORES_KEY); remote = JSON.parse(r.value); } catch (e) {}
      if (Array.isArray(remote) && Array.isArray(base)) {
        merged = next.map(s => {
          const b = base.find(x => x.name === s.name);
          const r2 = remote.find(x => x.name === s.name);
          if (b && r2 && (b.pw || '') === (s.pw || '')) return { ...s, pw: r2.pw };
          return s;
        });
      }
      await window.storage.set(STORES_KEY, JSON.stringify(merged));
      setStores(merged);
    }
    catch (e) { setErr('店舗を保存できませんでした'); }
    setSaving(false);
    return merged;
  }, []);

  const me = members.find(m => m.id === meId) || null;
  function signIn(id, store) {
    setMeId(id); setWorkStore(store || '');
    try { localStorage.setItem(LOCAL_ME, id); localStorage.setItem(LOCAL_ME + '_store', store || ''); } catch (e) {}
    setView({ name:'me' });
  }
  function signOut() {
    setMeId(''); setWorkStore('');
    try { localStorage.removeItem(LOCAL_ME); localStorage.removeItem(LOCAL_ME + '_store'); } catch (e) {}
    setView({ name:'stores' });
  }

  if (loading) return <Shell><div style={{ padding:'40px', textAlign:'center', color:C.mute }}>読み込み中…</div></Shell>;

  return (
    <Shell>
      {err && (
        <div style={{ marginBottom:'14px', padding:'10px 14px', borderRadius:'10px', background:C.ngBg, color:C.ng, fontSize:'12px' }}>
          {err} <button onClick={() => setErr('')} style={{ marginLeft:'8px', background:'none', border:'none', color:C.ng, cursor:'pointer', textDecoration:'underline' }}>閉じる</button>
        </div>
      )}

      {view.name === 'stores' && (
        <StorePickView stores={stores} members={members} me={me} records={records}
          onPick={s => setView({ name:'staff', store:s })}
          workStore={workStore}
          onMe={() => signIn(me.id, workStore || me.store)}
          onAdmin={() => setView({ name:'masterGate' })} />
      )}

      {view.name === 'staff' && (
        <StaffPickView store={view.store} stores={stores} members={members}
          onSignIn={signIn} onSaveMembers={saveMembers} onBack={() => setView({ name:'stores' })}
          onStoreAdmin={() => setView({ name:'storeAdminGate', store: view.store })} />
      )}

      {view.name === 'me' && me && (
        <MeView me={me} workStore={workStore || me.store || ''} menus={menus[workStore || me.store] || []} records={records} saving={saving}
          onSave={saveRecord} onRemove={removeRecord}
          onBack={() => setView({ name:'stores' })} onSignOut={signOut} />
      )}

      {view.name === 'storeAdminGate' && (
        <PwGate title={`${view.store}の店舗管理`} note="この店舗の集計・メニュー・名簿を見ます"
          expected={(stores.find(s => s.name === view.store) || {}).pw || DEFAULT_PW}
          onOk={() => setView({ name:'storeAdmin', store: view.store })}
          onBack={() => setView({ name:'staff', store: view.store })} />
      )}

      {view.name === 'storeAdmin' && (
        <StoreAdminPage store={view.store} stores={stores} members={members} menus={menus} records={records}
          saving={saving} onSaveMenusFor={saveMenusFor} onSaveMembers={saveMembers} onSaveStores={saveStores}
          onBack={() => setView({ name:'staff', store: view.store })} />
      )}

      {view.name === 'masterGate' && (
        <PwGate title="総管理" note="全店の集計とランキング、パスワードの設定"
          expected={masterPw || DEFAULT_PW}
          onOk={() => setView({ name:'master' })}
          onBack={() => setView({ name:'stores' })} />
      )}

      {view.name === 'master' && (
        <MasterPage stores={stores} members={members} menus={menus} records={records} saving={saving}
          masterPw={masterPw}
          onSaveMembers={saveMembers} onSaveStores={saveStores}
          onSaveMasterPw={async (master) => {
            try { await window.storage.set(MASTER_PW_KEY, master); setMasterPw(master); return true; }
            catch (e) { setErr('パスワードを保存できませんでした'); return false; }
          }}
          onSeed={async () => { const ms = await seedMembers(); if (!ms) return { added: 0 };
            const have = new Set(members.map(m => m.id));
            const add = ms.filter(m => !have.has(m.id));
            if (add.length) await saveMembers([...members, ...add]);
            return { added: add.length, names: add.map(a => a.name) }; }}
          onBack={() => setView({ name:'stores' })} />
      )}
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div style={{ minHeight:'100vh', background:C.bg, padding:'20px 14px 60px' }}>
      <div style={{ maxWidth:'860px', margin:'0 auto' }}>{children}</div>
    </div>
  );
}

function Stat({ label, value, big }) {
  return (
    <div style={{ flex:'1 1 120px', padding:'12px 14px', borderRadius:'12px', background:C.card, border:`1px solid ${C.line}` }}>
      <div style={{ fontSize:'10px', color:C.mute, fontWeight:600 }}>{label}</div>
      <div style={{ fontSize: big ? '22px' : '17px', fontWeight:700, color:C.text, marginTop:'3px' }}>{value}</div>
    </div>
  );
}

// ─── トップページの途中ランキング（月2回更新）────────────────────
//   1〜9日   … 準備中（まだ出さない）
//   10〜19日 … その月の10日までの順位
//   20日〜末 … その月の20日までの順位
//   最終結果は全体ミーティングで発表するので、ここには出さない
function publicCutoff(d) {
  const day = d.getDate();
  if (day < 10) return 0;
  return day < 20 ? 10 : 20;
}

function PublicRanking({ members, records }) {
  const now = new Date();
  const ym = thisMonth();
  const cut = publicCutoff(now);
  const monthLabel = `${now.getMonth() + 1}月`;

  const box = { background:C.card, border:`1px solid ${C.line}`, borderRadius:'14px', overflow:'hidden', marginBottom:'16px' };
  const head = { padding:'12px 16px', background:C.soft, display:'flex', alignItems:'center', gap:'8px', flexWrap:'wrap' };

  if (cut === 0) {
    return (
      <div style={box}>
        <div style={head}>
          <BarChart2 size={14} color={C.mute} />
          <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>{monthLabel}のランキング</span>
        </div>
        <div style={{ padding:'28px 16px', textAlign:'center' }}>
          <div style={{ fontSize:'17px', fontWeight:700, color:C.mute, letterSpacing:'0.08em' }}>Coming Soon</div>
          <div style={{ fontSize:'12px', color:C.mute, marginTop:'8px', lineHeight:1.8 }}>
            {monthLabel}10日の0時に、10日までの順位が出ます
          </div>
        </div>
      </div>
    );
  }

  const limit = ym + '-' + pad2(cut);
  const by = {};
  Object.values(records || {}).forEach(r => {
    const d = r.date || '';
    if (d >= ym + '-01' && d <= limit) by[r.memberId] = (by[r.memberId] || 0) + 1;
  });
  const all = (members || []).map(m => ({ ...m, n: by[m.id] || 0 }))
    .filter(r => r.n > 0)
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ja'));
  // 5位に同じ人数が並ぶときは全員出す
  const fifth = all.length >= 5 ? all[4].n : 0;
  const top = all.filter((r, i) => i < 5 || r.n === fifth);
  // 同じ人数は同じ順位
  let rank = 0, prev = null;
  const rows = top.map((r, i) => { if (r.n !== prev) { rank = i + 1; prev = r.n; } return { ...r, rank }; });

  return (
    <div style={box}>
      <div style={head}>
        <BarChart2 size={14} color={C.mute} />
        <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>{monthLabel}{cut}日までのランキング</span>
        <span style={{ fontSize:'11px', color:C.mute, fontWeight:500 }}>全店・やった人数順・上位5名</span>
      </div>

      {rows.length === 0 ? (
        <div style={{ padding:'26px 16px', textAlign:'center', fontSize:'12px', color:C.mute }}>
          {monthLabel}{cut}日までの記録はまだありません
        </div>
      ) : (
        <div>
          {rows.map(r => (
            <div key={r.id} style={{ display:'flex', alignItems:'center', gap:'12px', padding:'11px 16px', borderTop:'1px solid #F7F4EE' }}>
              <span style={{ width:'26px', fontSize:'15px', fontWeight:700, color: r.rank <= 3 ? C.gold : C.mute }}>{r.rank}</span>
              <span style={{ flex:1, minWidth:0, fontSize:'14px', fontWeight:700, color:C.text }}>{r.name}</span>
              <span style={{ fontSize:'11px', color:C.mute, display:'inline-flex', alignItems:'center', gap:'5px' }}>
                {r.store && <span style={dotStyle(r.store)} />}{r.store || '―'}</span>
              <span style={{ fontSize:'14px', fontWeight:700, color:C.text, width:'54px', textAlign:'right' }}>{r.n}人</span>
            </div>
          ))}
        </div>
      )}

      <div style={{ padding:'10px 16px', borderTop:`1px solid ${C.line}`, fontSize:'11px', color:C.mute, lineHeight:1.8 }}>
        {cut === 10
          ? `次は${monthLabel}20日の0時に、20日までの順位に変わります`
          : '今月はここまでの公開です。最終結果は全体ミーティングで発表します'}
      </div>
    </div>
  );
}

// ─── 最初のページ：店舗を選ぶ ───────────────────────────────────
function StorePickView({ stores, members, me, records, workStore, onPick, onMe, onAdmin }) {
  const countOf = s => members.filter(m => (m.store || '') === poolOf(stores, s)).length;
  const noStore = members.filter(m => !m.store);
  return (
    <>
      <h1 style={{ fontSize:'21px', fontWeight:700, margin:'0 0 4px', color:C.text, letterSpacing:'0.02em' }}>モデル代管理</h1>
      <div style={{ fontSize:'13px', color:C.mute, marginBottom:'22px' }}>店舗を選んでください</div>

      {me && (
        <button onClick={onMe}
          style={{ width:'100%', textAlign:'left', padding:'16px 18px', borderRadius:'14px', border:'none', background:C.text, color:'#FFF', cursor:'pointer', marginBottom:'16px' }}>
          <div style={{ fontSize:'11px', opacity:0.75, marginBottom:'3px' }}>前回のつづき</div>
          <div style={{ fontSize:'16px', fontWeight:700 }}>{me.name} さんのページを開く</div>
          {workStore && <div style={{ fontSize:'11px', opacity:0.75, marginTop:'3px' }}>{workStore}</div>}
        </button>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))', gap:'10px', marginBottom:'16px' }}>
        {stores.map(s => (
          <button key={s.name} onClick={() => onPick(s.name)}
            style={{ textAlign:'left', padding:0, borderRadius:'14px', border:`1px solid ${C.line}`, background:C.card, cursor:'pointer', display:'flex', overflow:'hidden' }}>
            <span style={{ width:'10px', background: storeCol(s.name), flexShrink:0 }} />
            <span style={{ padding:'16px 18px', flex:1 }}>
              <span style={{ display:'flex', alignItems:'center', gap:'6px', fontSize:'15px', fontWeight:700, color:C.text }}>
                <Store size={14} color={C.mute} /> {s.name}
              </span>
              <span style={{ display:'block', fontSize:'11px', color:C.mute, marginTop:'5px' }}>
                {countOf(s.name)}名{s.sameAs && <span style={{ marginLeft:'6px' }}>{s.sameAs}と同じ</span>}
              </span>
            </span>
          </button>
        ))}
        {noStore.length > 0 && (
          <button onClick={() => onPick('')}
            style={{ textAlign:'left', padding:'16px 18px', borderRadius:'14px', border:`1px dashed ${C.line}`, background:'transparent', cursor:'pointer' }}>
            <div style={{ fontSize:'15px', fontWeight:700, color:C.mute }}>{NO_STORE}</div>
            <div style={{ fontSize:'11px', color:C.mute, marginTop:'5px' }}>{noStore.length}名</div>
          </button>
        )}
      </div>

      <PublicRanking members={members} records={records} />

      <button onClick={onAdmin}
        style={{ display:'flex', alignItems:'center', gap:'6px', padding:'10px 16px', borderRadius:'10px', border:`1px solid ${C.line}`, background:C.card, color:C.mute, fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
        <Lock size={13} /> 総管理（全店の集計・ランキング・パスワード設定）
      </button>
    </>
  );
}

// ─── スタッフを選ぶ → パスワード ────────────────────────────────
function StaffPickView({ store, stores, members, onSignIn, onSaveMembers, onBack, onStoreAdmin }) {
  const [picked, setPicked] = useState(null);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [msg, setMsg] = useState('');

  const pool = poolOf(stores, store);
  const list = members.filter(m => (m.store || '') === pool);
  const cohorts = [...new Set(list.map(m => m.cohort))].sort();
  const target = picked ? members.find(m => m.id === picked) : null;
  const isNew = target && !target.pin;

  function reset() { setPicked(null); setPin(''); setPin2(''); setMsg(''); }

  async function go() {
    if (!target) return;
    if (!/^\d{4}$/.test(pin)) { setMsg('パスワードは4桁の数字です'); return; }
    if (isNew) {
      if (pin !== pin2) { setMsg('2回入れたパスワードが違います'); return; }
      await onSaveMembers(members.map(m => m.id === target.id ? { ...m, pin: hashPin(m.name, pin) } : m));
      onSignIn(target.id, store);
    } else {
      if (target.pin !== hashPin(target.name, pin)) { setMsg('パスワードが違います'); return; }
      onSignIn(target.id, store);
    }
  }

  const inp = { width:'100%', padding:'12px 14px', borderRadius:'10px', border:`1px solid ${C.line}`,
    fontSize:'16px', boxSizing:'border-box', textAlign:'center', letterSpacing:'0.3em', fontFamily:'inherit' };
  const lbl = { display:'block', fontSize:'12px', fontWeight:700, color:C.text, textAlign:'left', marginBottom:'5px' };

  return (
    <>
      <button onClick={picked ? reset : onBack}
        style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, background:'none', border:'none', padding:0, cursor:'pointer', marginBottom:'4px' }}>
        <ChevronLeft size={12} /> {picked ? '名前を選び直す' : '店舗を選び直す'}
      </button>
      <h1 style={{ fontSize:'20px', fontWeight:700, margin:'0 0 18px', color:C.text }}>{store || NO_STORE}</h1>

      {!picked ? (
        list.length === 0 ? (
          <div style={{ padding:'40px 20px', textAlign:'center', color:C.mute, background:C.card, borderRadius:'12px', border:`1px solid ${C.line}` }}>
            この店舗にはまだスタッフが登録されていません。
          </div>
        ) : cohorts.map(c => (
          <div key={c} style={{ marginBottom:'14px' }}>
            <div style={{ fontSize:'11px', color:C.mute, fontWeight:700, marginBottom:'6px' }}>{c}</div>
            <div style={{ display:'flex', flexWrap:'wrap', gap:'6px' }}>
              {list.filter(m => m.cohort === c).map(m => (
                <button key={m.id} onClick={() => { reset(); setPicked(m.id); }}
                  style={{ padding:'10px 15px', borderRadius:'10px', border:`1px solid ${C.line}`,
                    background:C.card, color:C.text, fontSize:'13px', cursor:'pointer', fontWeight: m.pin ? 600 : 500 }}>
                  {m.name}
                  {!m.pin && <span style={{ fontSize:'10px', color:C.mute, marginLeft:'5px' }}>未登録</span>}
                </button>
              ))}
            </div>
          </div>
        )).concat([
          <button key="__admin__" onClick={onStoreAdmin}
            style={{ display:'flex', alignItems:'center', gap:'6px', marginTop:'16px', padding:'10px 16px', borderRadius:'10px', border:`1px solid ${C.line}`, background:C.card, color:C.mute, fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
            <Lock size={13} /> {store}の店舗管理
          </button>
        ])
      ) : (
        <div style={{ maxWidth:'340px', margin:'0 auto' }}>
          <div style={{ fontSize:'17px', fontWeight:700, color:C.text, marginBottom:'4px', textAlign:'center' }}>{target.name} さん</div>
          <div style={{ fontSize:'12px', color:C.mute, marginBottom:'18px', lineHeight:1.8, textAlign:'center' }}>
            {isNew
              ? <>はじめてなので、<b style={{ color:C.text }}>自分で4桁のパスワード</b>を決めてください。<br />次から同じ番号で入ります。</>
              : <>パスワードを入れてください。</>}
          </div>

          <div style={{ marginBottom:'12px' }}>
            <label style={lbl}>パスワード<span style={{ fontWeight:500, color:C.mute, marginLeft:'6px' }}>4桁の数字</span></label>
            <input type="password" inputMode="numeric" maxLength={4} value={pin} autoFocus
              onChange={e => { setPin(toHalfDigits(e.target.value).slice(0, 4)); setMsg(''); }}
              onKeyDown={e => e.key === 'Enter' && !isNew && go()} style={inp} />
          </div>

          {isNew && (
            <div style={{ marginBottom:'12px' }}>
              <label style={lbl}>パスワード再入力</label>
              <input type="password" inputMode="numeric" maxLength={4} value={pin2}
                onChange={e => { setPin2(toHalfDigits(e.target.value).slice(0, 4)); setMsg(''); }}
                onKeyDown={e => e.key === 'Enter' && go()} style={inp} />
            </div>
          )}

          {msg && <div style={{ fontSize:'12px', color:C.ng, marginBottom:'8px', textAlign:'center' }}>{msg}</div>}
          <button onClick={go}
            style={{ width:'100%', padding:'13px', borderRadius:'10px', border:'none', background:C.text, color:'#FFF', fontSize:'14px', fontWeight:700, cursor:'pointer' }}>
            {isNew ? '登録して始める' : '開く'}
          </button>
          {!isNew && (
            <div style={{ fontSize:'11px', color:C.mute, marginTop:'14px', lineHeight:1.7, textAlign:'center' }}>
              忘れたときは管理者に言ってください。いったん解除すれば、もう一度決め直せます。
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ─── 本人のページ ───────────────────────────────────────────────
function MeView({ me, workStore, menus, records, saving, onSave, onRemove, onBack, onSignOut }) {
  const [ym, setYm] = useState(thisMonth());
  const [editing, setEditing] = useState(null);

  // その人の記録ぜんぶ（店舗では絞らない。「記録する店舗」は新しく足すときだけ使う）
  const mine = useMemo(() => Object.values(records)
    .filter(r => r.memberId === me.id)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')), [records, me.id]);
  const list = mine.filter(r => (r.date || '').startsWith(ym));
  const cost = list.reduce((n, r) => n + (r.cost || 0), 0);
  const menuById = Object.fromEntries((menus || []).map(m => [m.id, m]));

  // 今までの合計
  const totalCount = mine.length;
  const totalCost = mine.reduce((n, r) => n + (r.cost || 0), 0);
  const firstDate = totalCount > 0 ? mine[mine.length - 1].date : '';
  const storesUsed = [...new Set(mine.map(r => r.store || '').filter(Boolean))];

  // 月ごとの合計（新しい月が上）
  const byMonth = useMemo(() => {
    const map = {};
    mine.forEach(r => {
      const k = (r.date || '').slice(0, 7); if (!k) return;
      const e = map[k] || (map[k] = { n:0, cost:0 }); e.n += 1; e.cost += (r.cost || 0);
    });
    const now = thisMonth();
    const fyStart = `${fyOf(today())}-10`;                 // 今の年度の始まり
    const keys = Object.keys(map).concat([fyStart, now]).sort();
    return monthRange(keys[0], now).reverse()
      .map(k => ({ ym:k, n:(map[k] || {}).n || 0, cost:(map[k] || {}).cost || 0 }));
  }, [mine]);

  // 年度ごとの合計（10月はじまり・9月しめ）。記録がない年度も0として出す
  const byFy = useMemo(() => {
    const map = {};
    mine.forEach(r => {
      const y = fyOf(r.date || ''); if (y == null) return;
      const e = map[y] || (map[y] = { n:0, cost:0 }); e.n += 1; e.cost += (r.cost || 0);
    });
    const now = fyOf(today());
    const from = Math.min(now, ...Object.keys(map).map(Number));
    const out = [];
    for (let y = now; y >= from; y--) out.push({ y, n:(map[y] || {}).n || 0, cost:(map[y] || {}).cost || 0 });
    return out;
  }, [mine]);

  const months = byMonth.map(m => m.ym);

  function startNew() {
    setEditing({ id: uid(), memberId: me.id, store: workStore || me.store || '', date: today(), menuIds: [], cost: 0, createdAt: new Date().toISOString() });
  }

  return (
    <>
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:'10px', flexWrap:'wrap', marginBottom:'16px' }}>
        <div>
          <button onClick={onBack} style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, background:'none', border:'none', padding:0, cursor:'pointer', marginBottom:'4px' }}>
            <ChevronLeft size={12} /> 店舗選択に戻る
          </button>
          <h1 style={{ fontSize:'20px', fontWeight:700, margin:0, color:C.text }}>{me.name} さん</h1>
          <div style={{ fontSize:'12px', color:C.mute, marginTop:'2px' }}>
            {saving ? '保存中…' : <>記録する店舗：<b style={{ color:C.text }}>{workStore || NO_STORE}</b>
              <button onClick={onBack} style={{ marginLeft:'8px', background:'none', border:'none', color:C.mute, fontSize:'11px', cursor:'pointer', textDecoration:'underline', padding:0 }}>変える</button></>}
          </div>
        </div>
        {!editing && (
          <button onClick={startNew}
            style={{ display:'flex', alignItems:'center', gap:'6px', padding:'11px 18px', borderRadius:'10px', border:'none', background:C.text, color:'#FFF', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>
            <Plus size={15} /> モデルを記録する
          </button>
        )}
      </div>

      {editing ? (
        <RecordForm rec={editing} menus={menus} saving={saving}
          onDelete={editing.updatedAt ? async () => {
            if (!confirm(`${fmtDate(editing.date)}の記録を消します。よろしいですか。`)) return;
            await onRemove(editing.id); setEditing(null);
          } : null}
          onCancel={() => setEditing(null)}
          onSave={async r => { await onSave(r); setEditing(null); setYm((r.date || '').slice(0, 7)); }} />
      ) : (<>
        <div style={{ background:C.text, color:'#FFF', borderRadius:'13px', padding:'15px 18px', marginBottom:'16px',
          display:'flex', gap:'26px', flexWrap:'wrap', alignItems:'flex-end' }}>
          <div>
            <div style={{ fontSize:'11px', fontWeight:700, opacity:0.65, marginBottom:'3px' }}>今までにやった人数</div>
            <div style={{ fontSize:'26px', fontWeight:700, lineHeight:1 }}>{totalCount}<span style={{ fontSize:'14px', marginLeft:'2px' }}>人</span></div>
          </div>
          <div>
            <div style={{ fontSize:'11px', fontWeight:700, opacity:0.65, marginBottom:'3px' }}>今までの材料費</div>
            <div style={{ fontSize:'26px', fontWeight:700, lineHeight:1 }}>{yen(totalCost)}</div>
          </div>
          <div style={{ marginLeft:'auto', fontSize:'11px', opacity:0.65, lineHeight:1.7, textAlign:'right' }}>
            {firstDate ? fmtDate(firstDate) + ' から' : 'まだ記録がありません'}
            {storesUsed.length > 1 && <><br />{storesUsed.join('・')}の合計</>}
          </div>
        </div>

        {(
          <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden', marginBottom:'14px' }}>
            <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
              月ごと<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>押すとその月の中身が下に出ます</span>
            </div>
            {byMonth.map(m => (
              <button key={m.ym} onClick={() => setYm(m.ym)}
                style={{ width:'100%', boxSizing:'border-box', display:'flex', alignItems:'center', gap:'12px', padding:'11px 14px',
                  borderTop:'1px solid #F7F4EE', borderLeft:'none', borderRight:'none', borderBottom:'none',
                  background: m.ym === ym ? C.soft : '#FFF', cursor:'pointer', fontFamily:'inherit', textAlign:'left' }}>
                <span style={{ fontSize:'13px', fontWeight:700, color:C.text, flex:'0 0 118px' }}>{fmtMonth(m.ym)}</span>
                <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>{m.n}人</span>
                <span style={{ flex:1 }} />
                <span style={{ fontSize:'13px', color:C.mute }}>{yen(m.cost)}</span>
              </button>
            ))}
          </div>
        )}

        {(
          <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden', marginBottom:'16px' }}>
            <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
              年度ごと<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>10月はじまり・9月しめ</span>
            </div>
            {byFy.map(f => (
              <div key={f.y} style={{ display:'flex', alignItems:'center', gap:'12px', padding:'11px 14px', borderTop:'1px solid #F7F4EE' }}>
                <span style={{ fontSize:'13px', fontWeight:700, color:C.text, flex:'0 0 170px' }}>{fyLabel(f.y)}</span>
                <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>{f.n}人</span>
                <span style={{ flex:1 }} />
                <span style={{ fontSize:'13px', color:C.mute }}>{yen(f.cost)}</span>
              </div>
            ))}
          </div>
        )}

        <select value={ym} onChange={e => setYm(e.target.value)} style={{ ...selStyle, marginBottom:'12px' }}>
          {months.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
        </select>

        <div style={{ display:'flex', gap:'8px', marginBottom:'14px' }}>
          <Stat label={fmtMonth(ym) + 'のやった人数'} value={list.length + '人'} big />
          <Stat label={fmtMonth(ym) + 'の材料費'} value={yen(cost)} />
        </div>

        {list.length === 0 ? (
          <div style={{ padding:'44px 20px', textAlign:'center', color:C.mute, background:C.card, borderRadius:'12px', border:`1px solid ${C.line}` }}>
            <Calendar size={24} style={{ opacity:0.4, marginBottom:'8px' }} />
            <div style={{ fontSize:'13px' }}>{fmtMonth(ym)}の記録はまだありません</div>
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
            {list.map(r => (
              <div key={r.id} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'11px', padding:'12px 14px', display:'flex', alignItems:'center', gap:'12px' }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:'13px', fontWeight:700, color:C.text, display:'flex', alignItems:'center', gap:'8px', flexWrap:'wrap' }}>
                    {fmtDate(r.date)}
                    {r.store && (
                      <span style={{ fontSize:'11px', fontWeight:600, color:C.mute, display:'inline-flex', alignItems:'center', gap:'4px' }}>
                        <span style={dotStyle(r.store)} />{r.store}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize:'12px', color:C.mute, marginTop:'4px', lineHeight:1.6 }}>
                    {(r.menuIds || []).length === 0 ? 'メニューなし'
                      : (r.menuIds || []).map(id => (menuById[id] || {}).name || '（消されたメニュー）').join('／')}
                  </div>
                </div>
                <div style={{ fontSize:'13px', fontWeight:700, color:C.text, whiteSpace:'nowrap' }}>{yen(r.cost)}</div>
                <button onClick={() => setEditing(r)}
                  style={{ flexShrink:0, padding:'7px 12px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
                  直す
                </button>
              </div>
            ))}
          </div>
        )}

        <button onClick={onSignOut}
          style={{ marginTop:'26px', background:'none', border:'none', color:C.mute, fontSize:'11px', cursor:'pointer', textDecoration:'underline' }}>
          この端末から自分の情報を消す
        </button>
      </>)}
    </>
  );
}

function RecordForm({ rec, menus, saving, onCancel, onSave, onDelete }) {
  const [date, setDate] = useState(rec.date || today());
  // メニューは1件ずつプルダウンで選ぶ。2つ目以降は「メニューを追加」で増やす
  const [picked, setPicked] = useState(() => {
    const ids = (rec.menuIds || []).filter(Boolean);
    return ids.length > 0 ? ids : [''];
  });
  const chosen = picked.filter(Boolean);
  const costOf = id => (((menus || []).find(m => m.id === id) || {}).cost || 0);
  const cost = chosen.reduce((n, id) => n + costOf(id), 0);

  function setAt(i, id) { setPicked(p => p.map((x, k) => k === i ? id : x)); }
  function removeAt(i) { setPicked(p => (p.length <= 1 ? [''] : p.filter((x, k) => k !== i))); }
  function addSlot() { setPicked(p => [...p, '']); }

  return (
    <>
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginBottom:'12px' }}>
        <label style={{ display:'block', fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'6px' }}>やった日</label>
        <input type="date" value={date} max={today()} onChange={e => setDate(e.target.value)}
          style={{ ...selStyle, width:'100%', boxSizing:'border-box' }} />
      </div>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginBottom:'12px' }}>
        <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'2px' }}>メニュー</div>
        <div style={{ fontSize:'11px', color:C.mute, marginBottom:'10px' }}>
          やったメニューを選んでください。2つ以上やったときは「メニューを追加」で増やせます。材料費は自動で足されます。
        </div>
        {(menus || []).length === 0 ? (
          <div style={{ fontSize:'12px', color:C.ng, lineHeight:1.7 }}>
            この店舗のメニューがまだ登録されていません。管理者に登録してもらってください。
          </div>
        ) : (
          <>
            {picked.map((id, i) => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:'7px', marginBottom:'8px' }}>
                <select value={id} onChange={e => setAt(i, e.target.value)}
                  style={{ ...selStyle, flex:'1 1 auto', minWidth:0 }}>
                  <option value="">選んでください</option>
                  {(menus || []).map(m => (
                    <option key={m.id} value={m.id}>{m.name}（{yen(m.cost)}）</option>
                  ))}
                </select>
                {picked.length > 1 && (
                  <button onClick={() => removeAt(i)} title="この行を消す"
                    style={{ flexShrink:0, width:'34px', height:'34px', borderRadius:'9px', border:`1px solid ${C.line}`,
                      background:'#FFF', color:C.ng, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <X size={14} />
                  </button>
                )}
              </div>
            ))}
            <button onClick={addSlot} disabled={picked.some(x => !x)}
              style={{ display:'flex', alignItems:'center', gap:'5px', padding:'9px 14px', borderRadius:'9px',
                border:`1px dashed ${C.line}`, background:'#FFF', color: picked.some(x => !x) ? C.mute : C.text,
                fontSize:'12px', fontWeight:600, cursor: picked.some(x => !x) ? 'default' : 'pointer',
                opacity: picked.some(x => !x) ? 0.5 : 1 }}>
              <Plus size={13} /> メニューを追加
            </button>
          </>
        )}
      </div>

      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 16px', borderRadius:'11px', background:C.soft, marginBottom:'14px' }}>
        <span style={{ fontSize:'12px', color:C.mute, fontWeight:600 }}>材料費</span>
        <span style={{ fontSize:'18px', fontWeight:700, color:C.text }}>{yen(cost)}</span>
      </div>

      <div style={{ display:'flex', gap:'8px', flexWrap:'wrap' }}>
        <button onClick={onCancel}
          style={{ padding:'12px 20px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.mute, fontSize:'13px', fontWeight:600, cursor:'pointer' }}>
          やめる
        </button>
        {onDelete && (
          <button onClick={onDelete}
            style={{ padding:'12px 16px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.ng, fontSize:'13px', fontWeight:600, cursor:'pointer', display:'flex', alignItems:'center', gap:'5px' }}>
            <Trash2 size={14} /> 消す
          </button>
        )}
        <button onClick={() => onSave({ ...rec, date, menuIds: chosen, cost, updatedAt: new Date().toISOString() })}
          disabled={saving || chosen.length === 0}
          style={{ flex:1, minWidth:'120px', padding:'12px 20px', borderRadius:'10px', border:'none',
            background: chosen.length === 0 ? '#D8D2C6' : C.text, color:'#FFF', fontSize:'13px', fontWeight:700,
            cursor: chosen.length === 0 ? 'default' : 'pointer' }}>
          {saving ? '保存中…' : '保存する'}
        </button>
      </div>
    </>
  );
}

// ─── パスワードの入口 ───────────────────────────────────────────
function PwGate({ title, note, expected, onOk, onBack }) {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  function go() { if (pw.trim() === expected) onOk(); else setMsg('パスワードが違います'); }
  return (
    <div style={{ maxWidth:'340px', margin:'36px auto', textAlign:'center' }}>
      <Lock size={22} color={C.mute} style={{ marginBottom:'10px' }} />
      <div style={{ fontSize:'15px', fontWeight:700, color:C.text, marginBottom:'6px' }}>{title}</div>
      {note && <div style={{ fontSize:'11px', color:C.mute, marginBottom:'16px', lineHeight:1.7 }}>{note}</div>}
      <input type="password" value={pw} autoFocus onChange={e => { setPw(e.target.value); setMsg(''); }}
        onKeyDown={e => e.key === 'Enter' && go()}
        style={{ width:'100%', padding:'12px 14px', borderRadius:'10px', border:`1px solid ${msg ? C.ng : C.line}`, fontSize:'14px', boxSizing:'border-box', textAlign:'center' }} />
      {msg && <div style={{ fontSize:'12px', color:C.ng, marginTop:'8px' }}>{msg}</div>}
      <button onClick={go}
        style={{ width:'100%', marginTop:'12px', padding:'12px', borderRadius:'10px', border:'none', background:C.text, color:'#FFF', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>開く</button>
      <button onClick={onBack} style={{ marginTop:'10px', background:'none', border:'none', color:C.mute, fontSize:'12px', cursor:'pointer', textDecoration:'underline' }}>戻る</button>
    </div>
  );
}

// 月の集計をまとめて出す
function summarize(records, members, ym, store) {
  return summarizeIn(records, members, d => (d || '').startsWith(ym), store);
}
// 期間（月でも年度でも）の集計。match は日付の文字列を受けて true/false を返す
function summarizeIn(records, members, match, store) {
  const inMonth = Object.values(records).filter(r =>
    match(r.date || '') && (!store || (r.store || '') === store));
  const by = {};
  inMonth.forEach(r => { const x = by[r.memberId] || (by[r.memberId] = { n:0, cost:0 }); x.n += 1; x.cost += (r.cost || 0); });
  const rows = members.map(m => ({ ...m, ...(by[m.id] || { n:0, cost:0 }) }))
    .sort((a, b) => b.n - a.n || b.cost - a.cost || a.name.localeCompare(b.name, 'ja'));
  return { inMonth, rows, done: rows.filter(r => r.n > 0), cost: inMonth.reduce((n, r) => n + (r.cost || 0), 0) };
}

function RankTable({ rows, showStore }) {
  const th = { padding:'8px 10px', fontSize:'11px', fontWeight:700, color:C.mute, textAlign:'left', whiteSpace:'nowrap' };
  const td = { padding:'8px 10px', fontSize:'12px', color:C.text, whiteSpace:'nowrap' };
  return (
    <div style={{ overflowX:'auto' }}>
      <table style={{ width:'100%', borderCollapse:'collapse' }}>
        <thead><tr style={{ background:'#FBF9F5' }}>
          <th style={th}>順位</th><th style={th}>名前</th>{showStore && <th style={th}>店舗</th>}
          <th style={{ ...th, textAlign:'right' }}>人数</th><th style={{ ...th, textAlign:'right' }}>材料費</th>
        </tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={showStore ? 5 : 4} style={{ ...td, textAlign:'center', color:C.mute, padding:'30px' }}>この月の記録はまだありません</td></tr>}
          {rows.map((r, i) => (
            <tr key={r.id} style={{ borderTop:'1px solid #F2EEE5' }}>
              <td style={{ ...td, fontWeight:700, color: i < 3 ? C.gold : C.mute }}>{i + 1}</td>
              <td style={{ ...td, fontWeight:600 }}>{r.name}</td>
              {showStore && <td style={{ ...td, color:C.mute }}>{r.store || '―'}</td>}
              <td style={{ ...td, textAlign:'right', fontWeight:700 }}>{r.n}人</td>
              <td style={{ ...td, textAlign:'right', color:C.mute }}>{yen(r.cost)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function menuRowsOf(inMonth, menus) {
  const count = {};
  (inMonth || []).forEach(r => (r.menuIds || []).forEach(id => {
    const st = r.store || '';
    const mm = ((menus || {})[st] || []).find(x => x.id === id);
    const key = (mm ? mm.name : '（消されたメニュー）') + '|' + st;
    const e = count[key] || (count[key] = { name: mm ? mm.name : '（消されたメニュー）', store: st, n:0, cost:0 });
    e.n += 1; e.cost += (mm ? (mm.cost || 0) : 0);
  }));
  return Object.values(count).sort((a, b) => b.n - a.n);
}

function MenuBreakdown({ inMonth, menus, showStore }) {
  const rows = menuRowsOf(inMonth, menus);
  if (rows.length === 0) return null;
  return (
    <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginTop:'14px' }}>
      <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'10px' }}>メニュー別</div>
      {rows.map((m, i) => (
        <div key={i} style={{ display:'flex', justifyContent:'space-between', fontSize:'12px', padding:'5px 0', borderTop: i === 0 ? 'none' : '1px solid #F7F4EE' }}>
          <span>{m.name}{showStore && <span style={{ fontSize:'10px', color:C.mute, marginLeft:'6px' }}>{m.store}</span>}</span>
          <span style={{ color:C.mute }}>{m.n}件　{yen(m.cost)}</span>
        </div>
      ))}
    </div>
  );
}

// AIに読ませて資料にするための、ひと月分のテキスト
function monthReportText({ ym, all, perStore, menus, members, label }) {
  const L = [];
  L.push(`# モデル代管理 ${label || fmtMonth(ym)}（全店）`);
  L.push('');
  L.push(`のべ人数: ${all.inMonth.length}人`);
  L.push(`やった人: ${all.done.length}／${members.length}名`);
  L.push(`材料費の合計: ${yen(all.cost)}`);
  L.push('');
  L.push('## 全店ランキング（やった人数順）');
  if (all.done.length === 0) L.push('この月の記録はまだありません');
  all.done.forEach((r, i) => L.push(`${i + 1}. ${r.name}（${r.store || '店舗なし'}） ${r.n}人 ${yen(r.cost)}`));
  L.push('');
  L.push('## 各店の集計');
  L.push('店舗 / のべ人数 / やった人 / 材料費');
  perStore.forEach(s => L.push(`${s.name} / ${s.n}人 / ${s.done}／${s.staff}名 / ${yen(s.cost)}`));
  const mr = menuRowsOf(all.inMonth, menus);
  if (mr.length > 0) {
    L.push('');
    L.push('## メニュー別');
    mr.forEach(m => L.push(`${m.name}（${m.store || '店舗なし'}） ${m.n}件 ${yen(m.cost)}`));
  }
  const none = all.rows.filter(r => r.n === 0);
  if (none.length > 0) {
    L.push('');
    L.push(`## この月に記録がない人（${none.length}名）`);
    L.push(none.map(r => `${r.name}（${r.store || '店舗なし'}）`).join('、'));
  }
  L.push('');
  L.push('※ 1件 = モデル1人。同じ人が2回来たら2件。');
  L.push('※ 同じ人数の場合の順位は並び順のまま。');
  L.push('※ 材料費の合計は記録した時点の金額。メニュー別は今の金額×件数。');
  return L.join('\n');
}

function CopyButton({ text, label }) {
  const [msg, setMsg] = useState('');
  async function go() {
    const t = typeof text === 'function' ? text() : text;
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {}
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = t;
        ta.style.position = 'fixed'; ta.style.top = '-9999px';
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) {}
    }
    setMsg(ok ? 'コピーしました' : 'コピーできませんでした');
    setTimeout(() => setMsg(''), 2500);
  }
  return (
    <span style={{ display:'inline-flex', alignItems:'center', gap:'8px' }}>
      <button onClick={go}
        style={{ display:'inline-flex', alignItems:'center', gap:'6px', padding:'9px 14px', borderRadius:'9px',
          border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
        <Copy size={13} /> {label}
      </button>
      {msg && <span style={{ fontSize:'11px', color: msg === 'コピーしました' ? C.ok : C.ng }}>{msg}</span>}
    </span>
  );
}

// ─── 店舗管理ページ ─────────────────────────────────────────────
function StoreAdminPage({ store, stores, members, menus, records, saving,
  onSaveMenusFor, onSaveMembers, onSaveStores, onBack }) {
  const [tab, setTab] = useState('rank');
  const [ym, setYm] = useState(thisMonth());
  const [pw, setPw] = useState(() => (stores.find(s => s.name === store) || {}).pw || '');
  const [pwMsg, setPwMsg] = useState('');

  const pool = poolOf(stores, store);
  const staff = members.filter(m => (m.store || '') === pool);
  const { inMonth, rows, done, cost } = summarize(records, staff, ym, store);
  const months = monthsOf(records);

  return (
    <>
      <button onClick={onBack} style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, background:'none', border:'none', padding:0, cursor:'pointer', marginBottom:'4px' }}>
        <ChevronLeft size={12} /> {store}に戻る
      </button>
      <h1 style={{ fontSize:'20px', fontWeight:700, margin:'0 0 14px', color:C.text, display:'flex', alignItems:'center', gap:'10px' }}>
        <span style={{ width:'13px', height:'25px', borderRadius:'5px', background: storeCol(store), border:`1px solid ${C.line}` }} />
        {store}<span style={{ fontSize:'11px', fontWeight:700, padding:'3px 9px', borderRadius:'999px', background:C.soft, color:C.mute }}>店舗管理</span>
      </h1>

      <div style={{ display:'flex', gap:'4px', background:C.soft, borderRadius:'10px', padding:'4px', marginBottom:'16px', width:'fit-content', flexWrap:'wrap' }}>
        {[{ k:'rank', l:'集計', i:BarChart2 }, { k:'menus', l:'メニューと材料費', i:Calendar },
          { k:'members', l:'名簿', i:Users }, { k:'pw', l:'パスワード', i:Lock }].map(({ k, l, i:Icon }) => (
          <button key={k} onClick={() => setTab(k)}
            style={{ display:'flex', alignItems:'center', gap:'6px', padding:'8px 14px', borderRadius:'8px', border:'none',
              background: tab === k ? '#FFF' : 'transparent', color: tab === k ? C.text : C.mute,
              fontWeight: tab === k ? 600 : 500, fontSize:'13px', cursor:'pointer' }}>
            <Icon size={14} /> {l}
          </button>
        ))}
      </div>

      {tab === 'rank' && (<>
        <select value={ym} onChange={e => setYm(e.target.value)} style={{ ...selStyle, marginBottom:'12px' }}>
          {months.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
        </select>
        <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
          <Stat label="のべ人数" value={inMonth.length + '人'} big />
          <Stat label="やった人" value={done.length + '／' + staff.length + '名'} />
          <Stat label="材料費の合計" value={yen(cost)} />
        </div>
        <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden' }}>
          <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
            {fmtMonth(ym)}のランキング<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>やった人数順</span>
          </div>
          <RankTable rows={done} />
          {rows.filter(r => r.n === 0).length > 0 && (
            <div style={{ padding:'10px 14px', borderTop:`1px solid ${C.line}`, fontSize:'11px', color:C.mute, lineHeight:1.8 }}>
              この月に記録がない人 {rows.filter(r => r.n === 0).length}名：{rows.filter(r => r.n === 0).map(r => r.name).join('、')}
            </div>
          )}
        </div>
        <MenuBreakdown inMonth={inMonth} menus={menus} />
      </>)}

      {tab === 'menus' && (
        <MenuEditor key={store} store={store} menus={menus[store] || []} saving={saving}
          onSave={list => onSaveMenusFor(store, list)} />
      )}

      {tab === 'members' && (
        <MemberAdmin members={staff} allMembers={members} stores={stores} records={records}
          poolNote={pool !== store ? `${store} は ${pool} と同じメンバーです` : ''}
          fixedStore={pool}
          isMaster={false} saving={saving} onSave={onSaveMembers} onSeed={null} />
      )}

      {tab === 'pw' && (
        <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'16px' }}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'6px' }}>{store}の店舗パスワード</div>
          <div style={{ fontSize:'11px', color:C.mute, lineHeight:1.8, marginBottom:'12px' }}>
            この画面を開くためのパスワードです。変えたらこの店舗の管理者に伝えてください。
          </div>
          <input type="text" value={pw} onChange={e => { setPw(e.target.value); setPwMsg(''); }}
            style={{ ...selStyle, width:'100%', boxSizing:'border-box', marginBottom:'10px' }} />
          <button onClick={async () => {
              const v = pw.trim();
              if (!v) { setPwMsg('空にはできません'); return; }
              await onSaveStores(stores.map(s => s.name === store ? { ...s, pw: v } : s), stores);
              setPwMsg('保存しました');
            }}
            style={{ padding:'10px 18px', borderRadius:'8px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
            保存する
          </button>
          {pwMsg && <span style={{ fontSize:'12px', color: pwMsg === '保存しました' ? C.ok : C.ng, marginLeft:'10px' }}>{pwMsg}</span>}
        </div>
      )}
    </>
  );
}

// ─── 総管理ページ ───────────────────────────────────────────────
function MasterPage({ stores, members, menus, records, saving, masterPw,
  onSaveMembers, onSaveStores, onSaveMasterPw, onSeed, onBack }) {
  const [tab, setTab] = useState('rank');
  const [span, setSpan] = useState('month');          // month（月ごと）| year（年度ごと）
  const [ym, setYm] = useState(thisMonth());
  const [fy, setFy] = useState(fyOf(today()));
  const months = (() => {
    const ks = Object.values(records).map(r => (r.date || '').slice(0, 7)).filter(Boolean);
    const now = thisMonth();
    const start = [...ks, `${fyOf(today())}-10`, now].sort()[0];
    return monthRange(start, now).reverse();
  })();
  const fys = fysOf(records);

  const isYear = span === 'year';
  const match = isYear ? (d => fyOf(d) === fy) : (d => (d || '').startsWith(ym));
  const spanLabel = isYear ? fyLabel(fy) : fmtMonth(ym);
  const spanWord = isYear ? 'この年度' : 'この月';

  const all = summarizeIn(records, members, match, '');

  const perStore = stores.map(s => {
    const staff = members.filter(m => (m.store || '') === poolOf(stores, s.name));
    const r = summarizeIn(records, staff, match, s.name);
    return { name:s.name, staff:staff.length, n:r.inMonth.length, done:r.done.length, cost:r.cost };
  });

  // 年度のときは、その年度の月ごとの推移も出す
  const fyMonthly = isYear ? fyMonths(fy).map(m => {
    const r = summarize(records, members, m, '');
    return { ym:m, n:r.inMonth.length, done:r.done.length, cost:r.cost };
  }) : [];

  const th = { padding:'8px 10px', fontSize:'11px', fontWeight:700, color:C.mute, textAlign:'left', whiteSpace:'nowrap' };
  const td = { padding:'8px 10px', fontSize:'12px', color:C.text, whiteSpace:'nowrap' };

  return (
    <>
      <button onClick={onBack} style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, background:'none', border:'none', padding:0, cursor:'pointer', marginBottom:'4px' }}>
        <ChevronLeft size={12} /> 店舗選択に戻る
      </button>
      <h1 style={{ fontSize:'20px', fontWeight:700, margin:'0 0 14px', color:C.text }}>
        総管理<span style={{ fontSize:'11px', fontWeight:700, padding:'3px 9px', borderRadius:'999px', marginLeft:'10px', background:C.okBg, color:C.ok }}>全店</span>
      </h1>

      <div style={{ display:'flex', gap:'4px', background:C.soft, borderRadius:'10px', padding:'4px', marginBottom:'16px', width:'fit-content', flexWrap:'wrap' }}>
        {[{ k:'rank', l:'集計', i:BarChart2 }, { k:'members', l:'名簿', i:Users }, { k:'stores', l:'店舗とパスワード', i:Store }].map(({ k, l, i:Icon }) => (
          <button key={k} onClick={() => setTab(k)}
            style={{ display:'flex', alignItems:'center', gap:'6px', padding:'8px 14px', borderRadius:'8px', border:'none',
              background: tab === k ? '#FFF' : 'transparent', color: tab === k ? C.text : C.mute,
              fontWeight: tab === k ? 600 : 500, fontSize:'13px', cursor:'pointer' }}>
            <Icon size={14} /> {l}
          </button>
        ))}
      </div>

      {tab === 'rank' && (<>
        <div style={{ display:'flex', alignItems:'center', gap:'10px', flexWrap:'wrap', marginBottom:'12px' }}>
          <div style={{ display:'flex', gap:'3px', background:C.soft, borderRadius:'9px', padding:'3px' }}>
            {[{ k:'month', l:'月ごと' }, { k:'year', l:'年度ごと' }].map(o => (
              <button key={o.k} onClick={() => setSpan(o.k)}
                style={{ padding:'8px 14px', borderRadius:'7px', border:'none',
                  background: span === o.k ? '#FFF' : 'transparent', color: span === o.k ? C.text : C.mute,
                  fontWeight: span === o.k ? 700 : 500, fontSize:'12px', cursor:'pointer', fontFamily:'inherit' }}>{o.l}</button>
            ))}
          </div>
          {isYear ? (
            <select value={fy} onChange={e => setFy(Number(e.target.value))} style={selStyle}>
              {fys.map(y => <option key={y} value={y}>{fyLabel(y)}</option>)}
            </select>
          ) : (
            <select value={ym} onChange={e => setYm(e.target.value)} style={selStyle}>
              {months.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
            </select>
          )}
          <CopyButton label={isYear ? 'この年度の全ランキングをコピー' : 'この月の全ランキングをコピー'}
            text={() => monthReportText({ ym, all, perStore, menus, members, label: spanLabel })} />
        </div>
        <div style={{ fontSize:'11px', color:C.mute, marginBottom:'14px', lineHeight:1.7 }}>
          {isYear ? '年度は10月はじまり・9月しめです。' : ''}
          コピーすると、{spanWord}の全店ランキング・各店の集計・メニュー別・記録がない人がまとめてテキストになります。そのままAIに貼って資料にできます。
        </div>

        <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
          <Stat label="のべ人数" value={all.inMonth.length + '人'} big />
          <Stat label="やった人" value={all.done.length + '／' + members.length + '名'} />
          <Stat label="材料費の合計" value={yen(all.cost)} />
        </div>

        <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden', marginBottom:'14px' }}>
          <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>各店の集計</div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr style={{ background:'#FBF9F5' }}>
                <th style={th}>店舗</th><th style={{ ...th, textAlign:'right' }}>のべ人数</th>
                <th style={{ ...th, textAlign:'right' }}>やった人</th><th style={{ ...th, textAlign:'right' }}>材料費</th>
              </tr></thead>
              <tbody>
                {perStore.map(s => (
                  <tr key={s.name} style={{ borderTop:'1px solid #F2EEE5' }}>
                    <td style={{ ...td, fontWeight:600 }}>
                      <span style={{ ...dotStyle(s.name), marginRight:'7px', verticalAlign:'-1px' }} />{s.name}</td>
                    <td style={{ ...td, textAlign:'right', fontWeight:700 }}>{s.n}人</td>
                    <td style={{ ...td, textAlign:'right', color:C.mute }}>{s.done}／{s.staff}名</td>
                    <td style={{ ...td, textAlign:'right', color:C.mute }}>{yen(s.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden' }}>
          <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
            全店ランキング<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>やった人数順</span>
          </div>
          <RankTable rows={all.done} showStore />
          {all.rows.filter(r => r.n === 0).length > 0 && (
            <div style={{ padding:'10px 14px', borderTop:`1px solid ${C.line}`, fontSize:'11px', color:C.mute, lineHeight:1.8 }}>
              {spanWord}に記録がない人 {all.rows.filter(r => r.n === 0).length}名：{all.rows.filter(r => r.n === 0).map(r => r.name).join('、')}
            </div>
          )}
        </div>
        {isYear && (
          <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden', marginTop:'14px' }}>
            <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
              月ごとの推移<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>{fyLabel(fy)}</span>
            </div>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead><tr style={{ background:'#FBF9F5' }}>
                  <th style={th}>月</th><th style={{ ...th, textAlign:'right' }}>のべ人数</th>
                  <th style={{ ...th, textAlign:'right' }}>やった人</th><th style={{ ...th, textAlign:'right' }}>材料費</th>
                </tr></thead>
                <tbody>
                  {fyMonthly.map(m => (
                    <tr key={m.ym} style={{ borderTop:'1px solid #F2EEE5' }}>
                      <td style={{ ...td, fontWeight:600 }}>{fmtMonth(m.ym)}</td>
                      <td style={{ ...td, textAlign:'right', fontWeight:700 }}>{m.n}人</td>
                      <td style={{ ...td, textAlign:'right', color:C.mute }}>{m.done}名</td>
                      <td style={{ ...td, textAlign:'right', color:C.mute }}>{yen(m.cost)}</td>
                    </tr>
                  ))}
                  <tr style={{ borderTop:`2px solid ${C.line}`, background:'#FBF9F5' }}>
                    <td style={{ ...td, fontWeight:700 }}>合計</td>
                    <td style={{ ...td, textAlign:'right', fontWeight:700 }}>{all.inMonth.length}人</td>
                    <td style={{ ...td, textAlign:'right', color:C.mute }}>{all.done.length}名</td>
                    <td style={{ ...td, textAlign:'right', fontWeight:700 }}>{yen(all.cost)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        <MenuBreakdown inMonth={all.inMonth} menus={menus} showStore />
      </>)}

      {tab === 'members' && (
        <MemberAdmin members={members} allMembers={members} stores={stores} records={records}
          isMaster saving={saving} onSave={onSaveMembers} onSeed={onSeed} />
      )}

      {tab === 'stores' && (
        <StoreAdmin stores={stores} members={members} saving={saving}
          onSave={onSaveStores} onSaveMembers={onSaveMembers}
          masterPw={masterPw} onSaveMasterPw={onSaveMasterPw} />
      )}
    </>
  );
}

// ─── メニューと材料費（店舗ごと）────────────────────────────────
const toHalfDigits = v => String(v == null ? '' : v)
  .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/[^0-9]/g, '');

// 数字入力。日本語入力(IME)が全角のままでも打てるようにしている
function NumInput({ value, onChange, onEnter, placeholder, width, align }) {
  const [raw, setRaw] = useState(null);
  const shown = raw !== null ? raw : (value === '' || value === null || value === undefined ? '' : String(value));
  function commit(v) {
    setRaw(null);
    const d = toHalfDigits(v);
    const next = d === '' ? '' : Number(d);
    onChange(next);
    return next;
  }
  return (
    <input value={shown} inputMode="numeric" placeholder={placeholder}
      onFocus={e => e.target.select()}
      onChange={e => { const v = e.target.value; if (v !== toHalfDigits(v)) setRaw(v); else commit(v); }}
      onCompositionEnd={e => commit(e.target.value)}
      onBlur={e => commit(raw !== null ? raw : e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') { const n = commit(e.currentTarget.value); if (onEnter) onEnter(n); } }}
      style={{ width: width || '78px', flexShrink:0, padding:'8px 9px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px', textAlign: align || 'right' }} />
  );
}

function MenuEditor({ store, menus, onSave, saving }) {
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(menus || [])));
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(menus);

  function set(id, patch) { setDraft(d => d.map(m => m.id === id ? { ...m, ...patch } : m)); }
  function del(m) {
    if (!confirm(`「${m.name}」を消します。すでに記録に使われている分は、その記録に残った金額のままです。よろしいですか。`)) return;
    setDraft(d => d.filter(x => x.id !== m.id));
  }
  function add(costOverride) {
    const n = name.trim();
    if (!n) return;
    if (draft.some(m => m.name === n)) { alert('同じ名前のメニューがあります'); return; }
    const c = Number(toHalfDigits(costOverride === undefined ? cost : costOverride)) || 0;
    setDraft(d => [...d, { id: uid(), name: n, cost: c }]);
    setName(''); setCost('');
  }
  function dropOn(id) {
    if (!drag || drag === id) return;
    setDraft(d => { const a = [...d];
      const f = a.findIndex(m => m.id === drag); if (f < 0) return d;
      const [mv] = a.splice(f, 1);
      const t = a.findIndex(m => m.id === id);
      a.splice(t < 0 ? a.length : t, 0, mv); return a; });
  }
  const grip = { display:'flex', alignItems:'center', justifyContent:'center', width:'22px', flexShrink:0, color:'#C2BBA9', cursor:'grab' };

  return (
    <>
      <div style={{ fontSize:'12px', color:C.mute, lineHeight:1.8, marginBottom:'12px' }}>
        <b style={{ color:C.text }}>{store}</b> のメニューです。ここで登録したものが、この店舗のスタッフの記録画面に出ます。<br />
        材料費はメニューごとの固定額。並べ替えは左の <GripVertical size={12} style={{ verticalAlign:'-2px' }} /> をドラッグ。
      </div>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden', marginBottom:'14px' }}>
        <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
          {store}<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>{draft.length}件</span>
        </div>
        {draft.length === 0 && (
          <div style={{ padding:'24px 14px', textAlign:'center', fontSize:'12px', color:C.mute }}>まだ1件もありません。下から足してください。</div>
        )}
        {draft.map(m => (
          <div key={m.id}
            draggable={drag === m.id}
            onDragOver={e => { e.preventDefault(); setOver(m.id); }}
            onDragLeave={() => setOver(o => o === m.id ? null : o)}
            onDrop={e => { e.preventDefault(); dropOn(m.id); setDrag(null); setOver(null); }}
            onDragEnd={() => { setDrag(null); setOver(null); }}
            style={{ display:'flex', alignItems:'center', gap:'7px', padding:'7px 12px',
              borderTop: over === m.id ? `2px solid ${C.ok}` : '1px solid #F7F4EE',
              background: drag === m.id ? '#F3EFE6' : 'transparent' }}>
            <span style={grip} onMouseDown={() => setDrag(m.id)} onMouseUp={() => setDrag(null)} onDragStart={() => setDrag(m.id)}>
              <GripVertical size={15} />
            </span>
            <input value={m.name} onChange={e => set(m.id, { name: e.target.value })}
              style={{ flex:'1 1 100px', minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
            <div style={{ display:'flex', alignItems:'center', gap:'3px', flexShrink:0 }}>
              <span style={{ fontSize:'12px', color:C.mute }}>¥</span>
              <NumInput value={m.cost} placeholder="0" width="78px"
                onChange={v => set(m.id, { cost: v })} />
            </div>
            <button onClick={() => del(m)} title="削除"
              style={{ flexShrink:0, width:'32px', height:'32px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.ng, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <Trash2 size={13} />
            </button>
          </div>
        ))}
        <div style={{ display:'flex', alignItems:'center', gap:'7px', padding:'11px 12px', borderTop:`1px solid ${C.line}`, background:'#FBF9F5', flexWrap:'wrap' }}>
          <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} placeholder="メニュー名"
            style={{ flex:'1 1 110px', minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
          <NumInput value={cost} placeholder="材料費" width="88px"
            onChange={setCost} onEnter={v => add(v)} />
          <button onClick={() => add()}
            style={{ flexShrink:0, display:'flex', alignItems:'center', gap:'4px', padding:'8px 14px', borderRadius:'8px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
            <Plus size={13} /> 追加
          </button>
        </div>
      </div>

      <SaveBar dirty={dirty} saving={saving}
        onSave={() => onSave(draft.map(m => ({ ...m, cost: Number(m.cost) || 0 })))}
        onReset={() => setDraft(JSON.parse(JSON.stringify(menus)))} />
    </>
  );
}

// ─── 名簿 ───────────────────────────────────────────────────────
function MemberAdmin({ members, allMembers, stores, records, isMaster, saving, onSave, onSeed, poolNote, fixedStore }) {
  const [impMsg, setImpMsg] = useState('');
  const [nName, setNName] = useState('');
  const [nCohort, setNCohort] = useState('');
  const [nCohortNew, setNCohortNew] = useState('');
  const [nStore, setNStore] = useState(fixedStore || '');
  const [addMsg, setAddMsg] = useState('');
  const used = {};
  Object.values(records || {}).forEach(r => { used[r.memberId] = (used[r.memberId] || 0) + 1; });

  function resetPin(m) {
    if (!confirm(`${m.name}さんのパスワードを解除します。本人が次に開いたとき、新しいパスワードを決め直せます。`)) return;
    onSave(allMembers.map(x => x.id === m.id ? { ...x, pin: null } : x));
  }
  function setStore(m, store) { onSave(allMembers.map(x => x.id === m.id ? { ...x, store } : x)); }
  function remove(m) {
    const n = used[m.id] || 0;
    if (!confirm(n > 0 ? `${m.name}さんを名簿から外します。記録${n}件はそのまま残ります。` : `${m.name}さんを名簿から外します。`)) return;
    onSave(allMembers.filter(x => x.id !== m.id));
  }

  const cohorts = [...new Set(members.map(m => m.cohort))].sort();
  const allCohorts = [...new Set((allMembers || []).map(m => m.cohort).filter(Boolean))].sort();

  function addOne() {
    const n = nName.trim();
    if (!n) { setAddMsg('名前を入れてください'); return; }
    const dup = (allMembers || []).find(m => m.name === n);
    if (dup) { setAddMsg(`${n}さんはすでに名簿にいます（${dup.store || '店舗なし'}）`); return; }
    const cohort = (nCohort === '__new' ? nCohortNew.trim() : nCohort) || '入社年なし';
    const store = fixedStore !== undefined && fixedStore !== null && fixedStore !== '' ? fixedStore : nStore;
    onSave([...(allMembers || []), { id: uid(), name: n, cohort, store: store || '', pin: null }]);
    setNName(''); setNCohortNew('');
    setAddMsg(`${n}さんを追加しました（${cohort}${store ? '・' + store : '・店舗なし'}）`);
  }

  return (
    <>
      {isMaster && onSeed && (
        <div style={{ display:'flex', alignItems:'center', gap:'10px', flexWrap:'wrap', marginBottom:'12px' }}>
          <button onClick={async () => { const r = await onSeed(); setImpMsg(r.added > 0 ? `${r.added}名を追加しました：${r.names.join('、')}` : '新しく追加する人はいませんでした'); }}
            style={{ display:'flex', alignItems:'center', gap:'5px', padding:'9px 16px', borderRadius:'9px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
            <Plus size={13} /> カリキュラムから取り込む（2024〜2026年入社）
          </button>
          {impMsg && <span style={{ fontSize:'11px', color:C.mute }}>{impMsg}</span>}
        </div>
      )}
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'13px 14px', marginBottom:'14px' }}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'3px' }}>個別に追加</div>
          <div style={{ fontSize:'12px', color:C.ng, fontWeight:700, marginBottom:'4px', lineHeight:1.7 }}>
            名前は必ずフルネーム（姓と名）で入れてください。
          </div>
          <div style={{ fontSize:'11px', color:C.mute, marginBottom:'10px', lineHeight:1.7 }}>
            下の名前だけだと同じ名前の人と区別がつかず、集計やランキングで混ざります。
            カリキュラムにいない人もここから入れられます。パスワードは本人が初めて開いたときに決めます。
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:'7px', flexWrap:'wrap' }}>
            <input value={nName} onChange={e => { setNName(e.target.value); setAddMsg(''); }}
              onKeyDown={e => { if (e.key === 'Enter') addOne(); }} placeholder="名前（フルネーム）"
              style={{ flex:'1 1 130px', minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
            <select value={nCohort} onChange={e => { setNCohort(e.target.value); setAddMsg(''); }}
              style={{ ...selStyle, flex:'0 0 142px', padding:'8px 6px', fontSize:'12px' }}>
              <option value="">入社年なし</option>
              {allCohorts.map(c => <option key={c} value={c}>{c}</option>)}
              <option value="__new">その他（入力）</option>
            </select>
            {nCohort === '__new' && (
              <input value={nCohortNew} onChange={e => setNCohortNew(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addOne(); }} placeholder="2027年入社"
                style={{ flex:'0 0 120px', padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
            )}
            {fixedStore ? (
              <span style={{ fontSize:'12px', color:C.mute }}>{fixedStore}</span>
            ) : (
              <select value={nStore} onChange={e => setNStore(e.target.value)}
                style={{ ...selStyle, flex:'0 0 128px', padding:'8px 6px', fontSize:'12px' }}>
                <option value="">店舗なし</option>
                {stores.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            )}
            <button onClick={addOne} disabled={saving}
              style={{ flexShrink:0, display:'flex', alignItems:'center', gap:'4px', padding:'8px 14px', borderRadius:'8px', border:'none',
                background:C.text, color:'#FFF', fontSize:'12px', fontWeight:700, cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.5 : 1 }}>
              <Plus size={13} /> 追加
            </button>
          </div>
          {addMsg && <div style={{ fontSize:'11px', color: addMsg.includes('追加しました') ? C.ok : C.ng, marginTop:'8px' }}>{addMsg}</div>}
      </div>
      {!isMaster && (
        <div style={{ fontSize:'12px', color:C.mute, lineHeight:1.8, marginBottom:'12px' }}>
          この店舗のスタッフです。ほかの店舗への移動と、名簿から外すのは総管理者が行います。
        </div>
      )}
      {poolNote && (
        <div style={{ fontSize:'12px', color:C.text, lineHeight:1.7, marginBottom:'12px', padding:'10px 13px', borderRadius:'10px', background:C.soft }}>
          {poolNote}
        </div>
      )}

      {members.length === 0 && (
        <div style={{ padding:'30px', textAlign:'center', color:C.mute, background:C.card, borderRadius:'12px', border:`1px solid ${C.line}`, fontSize:'12px' }}>
          スタッフがいません。
        </div>
      )}

      {cohorts.map(c => (
        <div key={c} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden', marginBottom:'12px' }}>
          <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
            {c}<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>{members.filter(m => m.cohort === c).length}名</span>
          </div>
          {members.filter(m => m.cohort === c).map(m => (
            <div key={m.id} style={{ display:'flex', alignItems:'center', gap:'9px', padding:'9px 14px', borderTop:'1px solid #F7F4EE', flexWrap:'wrap' }}>
              <span style={{ flex:'1 1 90px', minWidth:0, fontSize:'13px', fontWeight:600 }}>{m.name}</span>
              {isMaster ? (
                <select value={m.store || ''} onChange={e => setStore(m, e.target.value)} style={{ ...selStyle, flex:'0 0 128px', padding:'7px 6px', fontSize:'12px' }}>
                  <option value="">店舗なし</option>
                  {stores.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                </select>
              ) : <span style={{ fontSize:'11px', color:C.mute }}>{m.store || '―'}</span>}
              <span style={{ fontSize:'10px', fontWeight:700, padding:'2px 8px', borderRadius:'999px',
                background: m.pin ? C.okBg : C.soft, color: m.pin ? C.ok : C.mute }}>
                {m.pin ? '登録済' : '未登録'}
              </span>
              <span style={{ fontSize:'11px', color:C.mute, width:'44px', textAlign:'right' }}>{used[m.id] || 0}件</span>
              {m.pin && (
                <button onClick={() => resetPin(m)}
                  style={{ flexShrink:0, padding:'6px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'11px', fontWeight:600, cursor:'pointer' }}>
                  パスワード解除
                </button>
              )}
              {isMaster && (
                <button onClick={() => remove(m)} title="名簿から外す"
                  style={{ flexShrink:0, width:'30px', height:'30px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.ng, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

// ─── 店舗とパスワード（総管理者のみ）────────────────────────────
function StoreAdmin({ stores, members, saving, onSave, onSaveMembers, masterPw, onSaveMasterPw }) {
  const [base, setBase] = useState(() => JSON.parse(JSON.stringify(stores || [])));
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(stores || [])));
  const [name, setName] = useState('');
  const [pw2, setPw2] = useState(masterPw || '');
  const [pwMsg, setPwMsg] = useState('');
  const dirty = JSON.stringify(draft) !== JSON.stringify(base);
  const countOf = n => members.filter(m => (m.store || '') === poolOf(draft, n)).length;

  function set(i, patch) { setDraft(d => d.map((s, k) => k === i ? { ...s, ...patch } : s)); }
  function rename(i, next) {
    const before = draft[i].name;
    set(i, { name: next });
    // 店舗名を変えたら、その店舗のスタッフも一緒に動かす
    if (before && next && before !== next) onSaveMembers(members.map(m => m.store === before ? { ...m, store: next } : m));
  }
  function del(i) {
    const s = draft[i];
    if (!s.sameAs && countOf(s.name) > 0) { alert(`${s.name}には${countOf(s.name)}名います。先に別の店舗へ移してください。`); return; }
    if (!confirm(`店舗「${s.name}」を消します。メニューの表も見えなくなります。よろしいですか。`)) return;
    setDraft(d => d.filter((_, k) => k !== i));
  }
  function add() {
    const n = name.trim();
    if (!n) return;
    if (draft.some(s => s.name === n)) { alert('同じ店舗があります'); return; }
    setDraft(d => [...d, { name: n, pw: DEFAULT_PW, sameAs: '' }]);
    setName('');
  }

  return (
    <>
      <div style={{ fontSize:'12px', color:C.mute, lineHeight:1.8, marginBottom:'12px' }}>
        店舗ごとのパスワードを入れておくと、その店舗の管理者は自分の店舗だけを見られます。空欄なら誰も入れません。<br />
        スタッフを共有している店舗は、右の欄で「◯◯と同じ」を選んでください。名簿は共有され、メニューと集計は別々になります。<br />
        店舗側でパスワードを変えられた場合も、ここには今のパスワードがそのまま出ます。
      </div>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden', marginBottom:'14px' }}>
        <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700 }}>
          店舗<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>{draft.length}件</span>
        </div>
        {draft.map((s, i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:'8px', padding:'8px 12px', borderTop:'1px solid #F7F4EE', flexWrap:'wrap' }}>
            <input value={s.name} onChange={e => rename(i, e.target.value)}
              style={{ flex:'1 1 110px', minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px', fontWeight:700 }} />
            <span style={{ fontSize:'11px', color:C.mute, width:'42px', textAlign:'right' }}>{countOf(s.name)}名</span>
            <input value={s.pw || ''} onChange={e => set(i, { pw: e.target.value })} placeholder="この店舗のパスワード"
              style={{ flex:'1 1 130px', minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'12px' }} />
            <select value={s.sameAs || ''} onChange={e => set(i, { sameAs: e.target.value })}
              title="メンバーを借りる店舗"
              style={{ ...selStyle, flex:'0 0 140px', padding:'8px 6px', fontSize:'12px' }}>
              <option value="">メンバーは自分の店舗</option>
              {draft.filter((x, k) => k !== i && !x.sameAs).map(x => <option key={x.name} value={x.name}>{x.name}と同じ</option>)}
            </select>
            <button onClick={() => del(i)} title="削除"
              style={{ flexShrink:0, width:'32px', height:'32px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.ng, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <Trash2 size={13} />
            </button>
          </div>
        ))}
        <div style={{ display:'flex', gap:'8px', padding:'11px 12px', borderTop:`1px solid ${C.line}`, background:'#FBF9F5' }}>
          <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} placeholder="新しい店舗の名前"
            style={{ flex:1, minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
          <button onClick={add}
            style={{ flexShrink:0, display:'flex', alignItems:'center', gap:'4px', padding:'8px 14px', borderRadius:'8px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
            <Plus size={13} /> 追加
          </button>
        </div>
      </div>

      <SaveBar dirty={dirty} saving={saving}
        onSave={async () => { const saved = await onSave(draft, base); if (saved) { setBase(JSON.parse(JSON.stringify(saved))); setDraft(JSON.parse(JSON.stringify(saved))); } }}
        onReset={() => setDraft(JSON.parse(JSON.stringify(base)))} />

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginTop:'16px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'6px', fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'10px' }}>
          <Lock size={13} /> 総管理のパスワード
        </div>
        <div style={{ fontSize:'11px', color:C.mute, lineHeight:1.8, marginBottom:'10px' }}>
          全店のデータを開くためのパスワードです。
        </div>
        <label style={{ display:'block', fontSize:'11px', fontWeight:600, color:C.mute, marginBottom:'10px' }}>総管理のパスワード
          <input type="text" value={pw2} onChange={e => { setPw2(e.target.value); setPwMsg(''); }}
            style={{ ...selStyle, width:'100%', marginTop:'4px', boxSizing:'border-box' }} />
        </label>
        <button onClick={async () => {
            const v = pw2.trim();
            if (!v) { setPwMsg('空にはできません'); return; }
            const okk = await onSaveMasterPw(v); setPwMsg(okk ? '保存しました' : ''); }}
          style={{ padding:'9px 18px', borderRadius:'8px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
          パスワードを保存
        </button>
        {pwMsg && <span style={{ fontSize:'12px', color: pwMsg === '保存しました' ? C.ok : C.ng, marginLeft:'10px' }}>{pwMsg}</span>}
      </div>
    </>
  );
}

function SaveBar({ dirty, saving, onSave, onReset }) {
  return (
    <div style={{ position:'sticky', bottom:'10px', display:'flex', gap:'8px', alignItems:'center' }}>
      <button onClick={onSave} disabled={!dirty || saving}
        style={{ flex:1, padding:'13px 20px', borderRadius:'10px', border:'none',
          background: dirty ? C.text : '#D8D2C6', color:'#FFF', fontSize:'13px', fontWeight:700,
          cursor: dirty ? 'pointer' : 'default' }}>
        {saving ? '保存中…' : dirty ? '変更を保存する' : '保存済み'}
      </button>
      {dirty && (
        <button onClick={onReset}
          style={{ padding:'13px 18px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.mute, fontSize:'13px', fontWeight:600, cursor:'pointer' }}>
          元に戻す
        </button>
      )}
    </div>
  );
}
