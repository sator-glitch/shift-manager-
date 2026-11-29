import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronLeft, Plus, Trash2, Star, Search, BarChart2, ClipboardList, Users, GripVertical, Lock, X } from 'lucide-react';
import { brandColor, needsBorder } from './storeColors.js';

// ─── Firebase キー ───────────────────────────────────────────────
const DATA_KEY       = 'shampoo_check_v1';
const CURRICULUM_KEY = 'curriculum_v2';            // スタッフ一覧を読むだけ
const MASTER_PW_KEY  = 'shift_manager_master_password_v1';   // 総管理者（すべて開く）
const SCORE_PW_KEY   = 'shampoo_score_pw_v1';                // 採点するためのパスワード
const PEOPLE_PW_KEY  = 'shampoo_people_pw_v1';               // 人員登録するためのパスワード
const STATS_PW_KEY   = 'shampoo_stats_pw_v1';                // データを見るためのパスワード
const WORKSPACES_KEY = 'shift_manager_workspaces_v1';      // 採点する人の候補（トレーナー）を集める

// 勉強会ページのトレーナー名は あだ名・名字だけ の表記がまざっているので本名に寄せる。
// 出典: プロジェクトの「勉強会_割り振り記録_名寄せ辞書」
const NAME_ALIASES = {
  'わたる':'砂川航', '航':'砂川航',
  'さやか':'大久保紗香', '大久保':'大久保紗香',
  'ことみ':'田村琴海', '田村':'田村琴海',
  'ななせ':'上田奈々世', '上田':'上田奈々世',
  'まや':'池田麻弥',
  'まな':'池崎真菜',
  '太陽':'成川太陽',
  '海秀':'長山海秀', '長山':'長山海秀',
  'くろうど':'梶原蔵人', '蔵人':'梶原蔵人',
  '永田':'永田竜士',
  '杉野':'杉野雄亮',
  '西岡':'西岡健太郎',
  '清水':'清水咲季',
  '荒木':'荒木大輔',
  '翔太':'池田翔太', 'いけしょー':'池田翔太',
  '喜友名':'喜友名夏海',
  '祝部':'祝部真子',
  '瀬戸岡':'瀬戸岡和哉',
  '諒':'佐藤諒',
  'まつり':'石原まつり',
  'ほのか':'鈴木帆乃花',
  'めい':'友保芽依',
  'ユキト':'齋藤弓希斗',
};
const NAME_EXCLUDE = ['テスト', 'テスト太郎'];
function normName(raw) {
  const n = String(raw || '').replace(/[（(].*$/, '').trim();   // 「諒（月他）」→「諒」
  return NAME_ALIASES[n] || n;
}

// ─── 公開前フラグ ───────────────────────────────────────────────
// true にすると「準備中」の画面だけを出す（確認は ?preview=1）。
// 2026-11-10 公開。
const COMING_SOON = false;

// ─── チェック項目（2024シャンプー強化チェック表）──────────────────
// s: ⭐︎項目（3点でないと不合格） / b: 0 or 3 のみ
const ITEM_SET = '2024';
const SECTIONS = [
  { key: 'a', name: '流し', items: [
    { id:'a1', t:'大きくかき流しできてるか' },
    { id:'a2', t:'力加減は適切か' },
    { id:'a3', t:'フェイスラインのガード圧は適切か' },
    { id:'a4', t:'ネープは溜められているか' },
    { id:'a5', t:'ネープからお湯が漏れていないか' },
    { id:'a6', t:'耳ための音は消えているか' },
    { id:'a7', t:'耳ためは溜まっているか' },
    { id:'a8', t:'流しは甘くないか' },
  ]},
  { key: 'b', name: 'シャンプー', items: [
    { id:'b1',  t:'泡だては単調ではないか' },
    { id:'b2',  t:'泡だて中、泡は飛んでこないか' },
    { id:'b3',  t:'泡立ちは甘くないか', s:true },
    { id:'b4',  t:'もみあげ、ネープは泡立っているか' },
    { id:'b5',  t:'フェイスラインのかきの繊細さ' },
    { id:'b6',  t:'単調なシャンプーになっていないか', s:true },
    { id:'b7',  t:'指当たりは点になっていないか' },
    { id:'b8',  t:'大きくかけているか' },
    { id:'b9',  t:'十分な幅は洗えているか' },
    { id:'b10', t:'力加減は適切か' },
    { id:'b11', t:'頭皮をしっかりかけているか' },
    { id:'b12', t:'繋がりは滑らかか' },
    { id:'b13', t:'シャンプーマッサージのリズム、強弱は適切か' },
    { id:'b14', t:'シャンプーマッサージは気持ちよかったか', s:true },
  ]},
  { key: 'c', name: 'シャンプー流し', items: [
    { id:'c1', t:'泡取り、流しなど特に顔周りは丁寧か', s:true },
    { id:'c2', t:'大きくかき流せているか' },
    { id:'c3', t:'力加減は適切か' },
    { id:'c4', t:'耳ための音は消えているか' },
    { id:'c5', t:'耳ためは溜まっているか' },
    { id:'c6', t:'ネープのお湯は溜まっているか' },
    { id:'c7', t:'ネープは流し切れているか' },
    { id:'c8', t:'耳周りは不快ではないか', s:true },
  ]},
  { key: 'd', name: 'トリートメント', items: [
    { id:'d1', t:'ツボに入っているか', s:true },
    { id:'d2', t:'指当たりは点になっていないか' },
    { id:'d3', t:'力加減は適切か' },
    { id:'d4', t:'静かにできているか' },
    { id:'d5', t:'トリートメントマッサージは気持ち良かったか' },
  ]},
  { key: 'e', name: 'タオルドライ', items: [
    { id:'e1', t:'頭皮と髪の毛の水分をしっかり取れているか' },
    { id:'e2', t:'顔に水や髪が跳ねてこなかったから' },
    { id:'e3', t:'耳周りに泡は残っていなかったか' },
  ]},
  { key: 'f', name: '全体', items: [
    { id:'f1',  t:'タイムに入っているか', time:true, b:true },
    { id:'f2',  t:'全体的に単調じゃなかったか', s:true },
    { id:'f3',  t:'鼻息はかかっていなかったか' },
    { id:'f4',  t:'全体的に流れはスムーズだったか' },
    { id:'f5',  t:'髪はつらなかったか' },
    { id:'f6',  t:'声かけのタイミングは適切だったか、言葉遣いは丁寧か' },
    { id:'f7',  t:'頭を持ち上げる時丁寧だったか、持ち上げた時不安定じゃなかったか' },
    { id:'f8',  t:'ホットタオルの温度、当て方は適切か' },
    { id:'f9',  t:'耳の後ろはヌルヌルしていないか' },
    { id:'f10', t:'耳周り、首周り、顔周りは気持ち悪くないか' },
    { id:'f11', t:'※1. 耳に水は入らなかったか', b:true },
    { id:'f12', t:'※2. 耳に水が入った事にすぐ気づけたか', s:true, auto:'f11' },
    { id:'f13', t:'※3. 顔に水や泡が飛んでいないか', b:true },
    { id:'f14', t:'※4. 顔に水や泡が飛んだ事にすぐ気づけたか', s:true, auto:'f13' },
    { id:'f15', t:'全体的に音はうるさくなかったか' },
    { id:'f16', t:'全体的に触り方は丁寧か', s:true },
    { id:'f17', t:'背中は濡れていないか' },
    { id:'f18', t:'タオルは濡れていないか' },
    { id:'f19', t:'雑さはなかったか', s:true },
    { id:'f20', t:'爪が当たって痛くなかったか', s:true },
    { id:'f21', t:'頭が揺れすぎていなかったか' },
    { id:'f22', t:'全体的に気持ち良かったか' },
  ]},
];
const ALL_ITEMS  = SECTIONS.flatMap(s => s.items.map(i => ({ ...i, section: s.name, sectionKey: s.key })));
const ITEM_BY_ID = Object.fromEntries(ALL_ITEMS.map(i => [i.id, i]));
const MAX_TOTAL  = ALL_ITEMS.length * 3;   // 180
const PASS_LINE  = 165;   // 既定値。実際の合格点は MODES で種類ごとに持つ

// ─── チェックの種類 ─────────────────────────────────────────────
// 項目表はどちらも同じ60項目。違うのは合格点と、カリキュラムに反映するかどうか。
const MODES = {
  curriculum: {
    key:'curriculum', label:'新卒カリキュラムチェック', period:'4〜6月', target:'新卒',
    pass: 150,            // 150点以上で合格
    reflect: true,        // 合格したらカリキュラムの合格マトリクスに合格日を入れる
    note:'合格するとカリキュラムの「ショートシャンプー」「ロングシャンプー」に合格日が入ります',
  },
  level: {
    key:'level', label:'技術レベルチェック', period:'11〜12月', target:'1〜3年目',
    pass: 165,            // 165点以上で合格
    reflect: false,       // カリキュラムには入れない。点数だけ貯める
    note:'カリキュラムには反映しません。点数だけ記録します',
  },
};
// カリキュラム側の項目ID（アシスタント基礎技術）
const CURRICULUM_ITEM_BY_KIND = { short:'46mogg01', long:'a133hldl' };
const CURRICULUM_ITEM_NAME    = { short:'ショートシャンプー', long:'ロングシャンプー' };
const SCORE_LABEL = { 0:'全くダメ', 1:'要練習！', 2:'まあまあok！', 3:'良い感じ！' };
const SECTION_MAX = Object.fromEntries(SECTIONS.map(s => [s.key, s.items.length * 3]));

// ─── シャンプーの種類 ───────────────────────────────────────────
const KINDS = [
  { key:'short', label:'ショート', time:'10分' },
  { key:'long',  label:'ロング',  time:'13分' },
];
function kindLabel(k) { const v = KINDS.find(x => x.key === k); return v ? v.label : '―'; }
function itemLabel(it, kind) {
  if (!it.time) return it.t;
  const v = KINDS.find(x => x.key === kind);
  return v ? `${it.t}（${v.label}${v.time}）` : `${it.t}（ショート10分／ロング13分）`;
}

// ─── 店舗 ───────────────────────────────────────────────────────
const STORES = ['本店', 'Journey', 'SHIBUYA', 'GINZA', 'GINZA U', 'KICHIJOJI'];
// 店舗の並び順にそろえる（店舗なしは最後）
function sortMembers(members, stores) {
  const rank = n => { const i = stores.indexOf(n); return i < 0 ? stores.length : i; };
  return [...members].sort((a, b) => rank(a.store) - rank(b.store));
}

// ─── 合否判定 ────────────────────────────────────────────────────
// ルール（紙のチェック表どおり）
//  ・1項目 0〜3 で評価、180点中165点以上で合格
//  ・⭐︎の所は3をもらえないと不合格
//  ・0点が1つでもあれば不合格
//  ・ただし ※1が0点で※2に点が入った場合、※3が0点で※4に点が入った場合、その0点は不合格としない
function judge(scores, passLine = PASS_LINE) {
  const reasons = [];
  let total = 0, unscored = 0;
  ALL_ITEMS.forEach(it => {
    const v = scores[it.id];
    if (v === undefined || v === null) unscored++;
    else total += v;
  });
  ALL_ITEMS.forEach(it => {
    if (scores[it.id] !== 0) return;
    if (it.id === 'f11' && scores.f12 > 0) return;  // ※1の例外
    if (it.id === 'f13' && scores.f14 > 0) return;  // ※3の例外
    reasons.push({ type:'zero', text:`0点：${it.t}` });
  });
  ALL_ITEMS.filter(i => i.s).forEach(it => {
    const v = scores[it.id];
    if (v !== undefined && v !== null && v !== 3) reasons.push({ type:'star', text:`⭐︎項目が3点でない：${it.t}（${v}点）` });
  });
  if (unscored === 0 && total < passLine) reasons.push({ type:'total', text:`合計が${passLine}点未満（${total}点）` });
  return { total, unscored, pass: unscored === 0 && reasons.length === 0, reasons };
}
function sectionTotal(scores, key) {
  return SECTIONS.find(s => s.key === key).items
    .reduce((n, i) => n + (typeof scores[i.id] === 'number' ? scores[i.id] : 0), 0);
}
function uid() { return Math.random().toString(36).slice(2, 10); }
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function fmtDate(ds) { if (!ds) return '―'; const [y,m,d] = ds.split('-'); return `${y}/${m}/${d}`; }

// ─── 色 ─────────────────────────────────────────────────────────
const C = {
  bg:'#F7F4EE', card:'#FFFFFF', line:'#E5DCC8', text:'#1F1C18', mute:'#9C9486',
  ok:'#2A9D8F', okBg:'#EAF1ED', ng:'#E63946', ngBg:'#FBEAEC', soft:'#EFEAE0', star:'#D98A00',
};
const SCORE_COLOR = { 0:'#E63946', 1:'#E8862A', 2:'#C9A227', 3:'#2A9D8F' };

// ─── 小物 ───────────────────────────────────────────────────────
function Badge({ pass }) {
  return (
    <span style={{ fontSize:'11px', fontWeight:700, padding:'3px 10px', borderRadius:'999px',
      background: pass ? C.okBg : C.ngBg, color: pass ? C.ok : C.ng, whiteSpace:'nowrap' }}>
      {pass ? '合格' : '不合格'}
    </span>
  );
}
function ScoreButtons({ item, value, locked, onPick }) {
  const opts = item.b ? [0, 3] : [0, 1, 2, 3];
  return (
    <div style={{ display:'flex', gap:'4px' }}>
      {opts.map(v => {
        const on = value === v;
        return (
          <button key={v} disabled={locked} onClick={() => onPick(on ? null : v)}
            title={SCORE_LABEL[v]}
            style={{ width:'34px', height:'34px', borderRadius:'8px', cursor: locked ? 'default' : 'pointer',
              border: on ? 'none' : `1px solid ${C.line}`,
              background: on ? SCORE_COLOR[v] : (locked ? '#F3F0E9' : '#FFFFFF'),
              color: on ? '#FFFFFF' : (locked ? '#C9C2B4' : C.mute),
              fontWeight: on ? 700 : 500, fontSize:'13px', flexShrink:0 }}>
            {v}
          </button>
        );
      })}
    </div>
  );
}

// ─── 準備中の画面 ───────────────────────────────────────────────
function ComingSoon() {
  return (
    <div style={{ minHeight:'100vh', background:C.bg, display:'flex', alignItems:'center', justifyContent:'center', padding:'24px' }}>
      <div style={{ maxWidth:'420px', width:'100%', textAlign:'center' }}>
        <div style={{ fontSize:'40px', marginBottom:'14px' }}>🧴</div>
        <h1 style={{ fontSize:'22px', fontWeight:700, color:C.text, margin:'0 0 10px', letterSpacing:'0.04em' }}>
          Coming Soon
        </h1>
        <div style={{ fontSize:'14px', fontWeight:600, color:C.text, marginBottom:'8px' }}>
          シャンプーチェック
        </div>
        <div style={{ fontSize:'13px', color:C.mute, lineHeight:1.9, marginBottom:'26px' }}>
          ただいま準備中です。<br />
          公開まで少しお待ちください。
        </div>
        <a href="/" style={{ display:'inline-flex', alignItems:'center', gap:'5px', padding:'11px 22px', borderRadius:'10px',
          border:`1px solid ${C.line}`, background:C.card, color:C.text, fontSize:'13px', fontWeight:600, textDecoration:'none' }}>
          <ChevronLeft size={14} /> シフト管理に戻る
        </a>
      </div>
    </div>
  );
}

// ─── 本体 ───────────────────────────────────────────────────────
export default function ShampooCheckApp() {
  const preview = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1';
  if (COMING_SOON && !preview) return <ComingSoon />;
  return <ShampooCheckInner />;
}

function ShampooCheckInner() {
  const [data, setData]       = useState({ version:1, results:{}, people:null });
  const [masterPw, setMasterPw] = useState('');
  const [scorePw, setScorePw]   = useState('');
  const [peoplePw, setPeoplePw] = useState('');
  const [statsPw, setStatsPw]   = useState('');
  const [unlocked, setUnlocked] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('shampoo_unlocked') || '{}'); } catch (e) { return {}; }
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [mode, setMode]       = useState(null);              // null=入口 / 'curriculum' / 'level'
  const [tab, setTab]         = useState('check');           // check | people
  const [view, setView]       = useState({ name:'list' });   // list | form | detail
  const [err, setErr]         = useState('');

  useEffect(() => { (async () => {
    let d = { version:1, results:{}, people:null };
    try {
      const r = await window.storage.get(DATA_KEY);
      const v = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      if (v && typeof v === 'object') d = { version:1, results:{}, people:null, ...v };
    } catch (e) { /* 初回は未作成 */ }
    try { const r = await window.storage.get(MASTER_PW_KEY); setMasterPw(r.value || ''); } catch (e) {}
    try { const r = await window.storage.get(SCORE_PW_KEY);  setScorePw(r.value || ''); } catch (e) {}
    try { const r = await window.storage.get(PEOPLE_PW_KEY); setPeoplePw(r.value || ''); } catch (e) {}
    try { const r = await window.storage.get(STATS_PW_KEY);  setStatsPw(r.value || ''); } catch (e) {}

    // 人員がまだ無ければ、カリキュラムと勉強会ページから初回だけ取り込む。
    // 以後はこのアプリの中で追加・編集・削除する（カリキュラムは書き換えない）。
    if (d.people && !d.people.members && d.people.subjects) {
      // 旧形式（受ける人／つける人の2本立て）を、店舗ごとの1本のリストにまとめる
      const members = [], seen = new Set();
      (d.people.subjects || []).forEach(x => { if (!seen.has(x.name)) { seen.add(x.name); members.push({ id:x.id, name:x.name, store:x.store || '' }); } });
      (d.people.scorers  || []).forEach(x => { if (!seen.has(x.name)) { seen.add(x.name); members.push({ id:x.id, name:x.name, store:'' }); } });
      d = { ...d, people: { stores: [...STORES], members: sortMembers(members, STORES) } };
      try { await window.storage.set(DATA_KEY, JSON.stringify(d)); } catch (e) {}
    }
    if (!d.people) {
      const seeded = await seedPeople();
      if (seeded) {
        d = { ...d, people: seeded };
        try { await window.storage.set(DATA_KEY, JSON.stringify(d)); } catch (e) {}
      }
    }
    setData(d);
    setLoading(false);
  })(); }, []);

  async function seedPeople() {
    const members = [], seen = new Set();
    try {
      const r = await window.storage.get(CURRICULUM_KEY);
      const v = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      (v?.staff || []).filter(x => !x.retired).forEach(x => {
        if (seen.has(x.name)) return;
        seen.add(x.name);
        members.push({ id: x.id, name: x.name, store: x.store || '' });
      });
    } catch (e) { setErr('カリキュラムからスタッフを取り込めませんでした'); return null; }
    try {
      const r = await window.storage.get(WORKSPACES_KEY);
      const list = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      const names = new Set();
      for (const w of (list || [])) {
        try {
          const dd = await window.storage.get('shift_manager_workspace_' + w.id);
          const ws = typeof dd.value === 'string' ? JSON.parse(dd.value) : dd.value;
          (ws?.trainers || []).forEach(t => {
            const n = normName(t.name);
            if (n && !NAME_EXCLUDE.includes(n)) names.add(n);
          });
        } catch (e) {}
      }
      [...names].sort().forEach(n => {
        if (seen.has(n)) return;
        seen.add(n);
        members.push({ id: uid(), name: n, store: '' });   // 店舗は後から割り振る
      });
    } catch (e) {}
    return { stores: [...STORES], members: sortMembers(members, STORES) };
  }

  // 保存は results をキー単位でマージし、他端末の入力を消さない
  const persist = useCallback(async (mutate) => {
    setSaving(true);
    try {
      let remote = { version:1, results:{}, people:null };
      try {
        const r = await window.storage.get(DATA_KEY);
        const v = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
        if (v && typeof v === 'object') remote = { version:1, results:{}, people:null, ...v };
      } catch (e) {}
      const next = mutate(remote);
      await window.storage.set(DATA_KEY, JSON.stringify(next));
      setData(next);
    } catch (e) { setErr('保存に失敗しました。通信状況を確認してもう一度お試しください'); }
    setSaving(false);
  }, []);

  const people  = useMemo(() => {
    const p = data.people || { stores: [...STORES], members: [] };
    return { stores: p.stores || [...STORES], members: p.members || [], newgrads: p.newgrads || [] };
  }, [data]);
  const results = useMemo(() => Object.values(data.results || {})
    .sort((a, b) => (b.date || '').localeCompare(a.date || '')), [data]);

  // 新卒カリキュラムチェックで合格したら、カリキュラムの合格マトリクスに合格日を入れる
  async function reflectToCurriculum(rec) {
    const itemId = CURRICULUM_ITEM_BY_KIND[rec.kind];
    if (!itemId) return { ok:false, reason:'ショートかロングかが分かりません' };
    try {
      // 書き込む直前に読み直して、他の人の編集を踏まないようにする
      const r = await window.storage.get(CURRICULUM_KEY);
      const cur = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      if (!(cur.staff || []).some(x => x.id === rec.staffId))
        return { ok:false, reason:'カリキュラムに同じ人が見つかりません（シャンプーチェックで後から追加した人は反映できません）' };
      cur.records = cur.records || {};
      cur.records[rec.staffId] = cur.records[rec.staffId] || {};
      const before = cur.records[rec.staffId][itemId];
      if (before && before !== rec.date)
        return { ok:false, reason:`カリキュラムにはすでに ${before} で合格が入っています。上書きしていません` };
      cur.records[rec.staffId][itemId] = rec.date;
      await window.storage.set(CURRICULUM_KEY, JSON.stringify(cur));
      return { ok:true, itemId, itemName: CURRICULUM_ITEM_NAME[rec.kind] };
    } catch (e) { return { ok:false, reason:'カリキュラムへの書き込みに失敗しました' }; }
  }

  async function saveResult(rec) {
    let reflected = null;
    if (MODES[rec.mode]?.reflect && rec.pass) {
      const r = await reflectToCurriculum(rec);
      reflected = r.ok ? { at: rec.date, item: r.itemName } : { failed: r.reason };
      if (!r.ok) setErr(`カリキュラムに反映できませんでした：${r.reason}`);
    }
    const saved = { ...rec, reflected };
    await persist(remote => ({ ...remote, results: { ...remote.results, [saved.id]: saved } }));
    setView({ name:'detail', id: saved.id });
  }
  async function deleteResult(id) {
    await persist(remote => { const rs = { ...remote.results }; delete rs[id]; return { ...remote, results: rs }; });
    setView({ name:'list' });
  }
  // 採点画面からその場で人を足す。カリキュラムに同名がいればそのIDを使い、
  // 新卒カリキュラムチェックの合格がちゃんと反映されるようにする
  async function addPerson(name, store, list = 'members') {
    let id = uid(), fromCurriculum = false, st = store;
    try {
      const r = await window.storage.get(CURRICULUM_KEY);
      const cur = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      const hit = (cur.staff || []).find(x => !x.retired && x.name === name);
      if (hit) { id = hit.id; fromCurriculum = true; if (!st) st = hit.store || ''; }
    } catch (e) {}
    const m = { id, name, store: st || '' };
    await persist(remote => {
      const pp = remote.people || { stores:[...STORES], members:[], newgrads:[] };
      const cur = pp[list] || [];
      if (cur.some(x => x.id === m.id || x.name === m.name)) return remote;
      return { ...remote, people: { ...pp, [list]: [...cur, m] } };
    });
    return { ...m, fromCurriculum };
  }

  // 人員登録: カリキュラムにいてここに未登録の人をまとめて取り込む
  async function importFromCurriculum() {
    try {
      const r = await window.storage.get(CURRICULUM_KEY);
      const cur = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      const have = new Set((people.members || []).map(m => m.name));
      // 共通リストにだけ入れる（新卒リストは毎年こちらで登録する）
      const add = (cur.staff || []).filter(x => !x.retired && !have.has(x.name))
        .map(x => ({ id: x.id, name: x.name, store: x.store || '' }));
      if (add.length === 0) return { added: 0 };
      await persist(remote => {
        const pp = remote.people || { stores:[...STORES], members:[] };
        const names = new Set((pp.members || []).map(m => m.name));
        return { ...remote, people: { ...pp, members: [...(pp.members || []), ...add.filter(a => !names.has(a.name))] } };
      });
      return { added: add.length, names: add.map(a => a.name) };
    } catch (e) { setErr('カリキュラムから取り込めませんでした'); return { added: 0 }; }
  }

  async function savePeople(next) {
    await persist(remote => ({ ...remote, people: next }));
  }
  async function savePasswords(score, people, stats) {
    try {
      await window.storage.set(SCORE_PW_KEY, score);
      await window.storage.set(PEOPLE_PW_KEY, people);
      await window.storage.set(STATS_PW_KEY, stats);
      setScorePw(score); setPeoplePw(people); setStatsPw(stats);
      return true;
    } catch (e) { setErr('パスワードの保存に失敗しました'); return false; }
  }
  function unlock(area) {
    const next = { ...unlocked, [area]: true };
    setUnlocked(next);
    try { sessionStorage.setItem('shampoo_unlocked', JSON.stringify(next)); } catch (e) {}
  }
  // パスワードが未設定の場所は、設定されるまで誰でも使える
  const canScore  = !scorePw  || unlocked.score  || (masterPw && unlocked.master);
  const canPeople = !peoplePw || unlocked.people || (masterPw && unlocked.master);
  const canStats  = !statsPw  || unlocked.stats  || (masterPw && unlocked.master);

  if (loading) return <Shell><div style={{ padding:'40px', textAlign:'center', color:C.mute }}>読み込み中…</div></Shell>;

  if (!mode) return (
    <Shell>
      <a href="/" style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, textDecoration:'none', marginBottom:'4px' }}>
        <ChevronLeft size={12} /> シフト管理に戻る
      </a>
      <h1 style={{ fontSize:'20px', fontWeight:700, margin:'0 0 4px', color:C.text, letterSpacing:'0.02em' }}>シャンプーチェック</h1>
      <div style={{ fontSize:'13px', color:C.mute, marginBottom:'22px' }}>どちらのチェックですか</div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))', gap:'12px', marginBottom:'16px' }}>
        {Object.values(MODES).map(m => {
          const n = results.filter(r => r.mode === m.key).length;
          return (
            <button key={m.key} onClick={() => { setMode(m.key); setTab('check'); setView({ name:'list' }); }}
              style={{ textAlign:'left', padding:'18px', borderRadius:'14px', border:`1px solid ${C.line}`, background:C.card, cursor:'pointer' }}>
              <div style={{ fontSize:'11px', color:C.mute, fontWeight:600, marginBottom:'5px' }}>{m.period}・{m.target}</div>
              <div style={{ fontSize:'16px', fontWeight:700, color:C.text, marginBottom:'8px' }}>{m.label}</div>
              <div style={{ fontSize:'11px', color:C.mute, lineHeight:1.7 }}>
                {MAX_TOTAL}点満点／{m.pass}点以上で合格<br />{m.note}
              </div>
              <div style={{ fontSize:'11px', color:C.mute, marginTop:'10px', fontWeight:600 }}>記録 {n}件</div>
            </button>
          );
        })}
      </div>

      <button onClick={() => setMode('overview')}
        style={{ width:'100%', textAlign:'left', padding:'16px 18px', borderRadius:'14px', border:`1px solid ${C.line}`, background:C.card, cursor:'pointer', marginBottom:'16px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'7px', fontSize:'15px', fontWeight:700, color:C.text, marginBottom:'4px' }}>
          <BarChart2 size={15} /> 全員の記録
        </div>
        <div style={{ fontSize:'11px', color:C.mute, lineHeight:1.7 }}>
          誰がいつ受けて、何回受けて、何点で合格したかを一覧で見られます。パスワードは要りません。
        </div>
      </button>

      <button onClick={() => setMode('stats')}
        style={{ width:'100%', textAlign:'left', padding:'16px 18px', borderRadius:'14px', border:`1px solid ${C.line}`, background:C.card, cursor:'pointer', marginBottom:'16px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'7px', fontSize:'15px', fontWeight:700, color:C.text, marginBottom:'4px' }}>
          <Lock size={14} /> データ
        </div>
        <div style={{ fontSize:'11px', color:C.mute, lineHeight:1.7 }}>
          合格までにかかった日数、平均点、合格率、弱い項目などをまとめて見ます。パスワードが必要です。
        </div>
      </button>

      <button onClick={() => { setMode('curriculum'); setTab('people'); }}
        style={{ display:'flex', alignItems:'center', gap:'6px', padding:'11px 18px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'13px', fontWeight:600, cursor:'pointer' }}>
        <Users size={14} /> 人員登録
      </button>
      <div style={{ fontSize:'11px', color:C.mute, marginTop:'8px' }}>「今年の新卒」と「スタッフ」の2つのリストをここで管理します。</div>
    </Shell>
  );

  if (mode === 'stats') return (
    <Shell>
      <button onClick={() => setMode(null)}
        style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, background:'none', border:'none', padding:0, cursor:'pointer', marginBottom:'4px' }}>
        <ChevronLeft size={12} /> チェックの選択に戻る
      </button>
      <h1 style={{ fontSize:'20px', fontWeight:700, margin:'0 0 14px', color:C.text, letterSpacing:'0.02em' }}>データ</h1>
      {canStats
        ? <StatsView people={people} results={results} />
        : <PasswordGate title="データ" note="合格までの日数や平均点などの集計です"
            expected={statsPw} master={masterPw}
            onOk={isMaster => { unlock('stats'); if (isMaster) unlock('master'); }}
            onCancel={() => setMode(null)} />}
    </Shell>
  );

  if (mode === 'overview') return (
    <Shell>
      <button onClick={() => setMode(null)}
        style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, background:'none', border:'none', padding:0, cursor:'pointer', marginBottom:'4px' }}>
        <ChevronLeft size={12} /> チェックの選択に戻る
      </button>
      <h1 style={{ fontSize:'20px', fontWeight:700, margin:'0 0 14px', color:C.text, letterSpacing:'0.02em' }}>全員の記録</h1>
      <OverviewView people={people} results={results} onOpen={(id) => {
        const r = data.results[id];
        if (r) { setMode(r.mode); setTab('check'); setView({ name:'detail', id }); }
      }} />
    </Shell>
  );

  const M = MODES[mode];

  return (
    <Shell>
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:'12px', flexWrap:'wrap', marginBottom:'14px' }}>
        <div>
          <button onClick={() => { setMode(null); setView({ name:'list' }); }}
            style={{ display:'inline-flex', alignItems:'center', gap:'4px', fontSize:'11px', color:C.mute, background:'none', border:'none', padding:0, cursor:'pointer', marginBottom:'4px' }}>
            <ChevronLeft size={12} /> チェックの選択に戻る
          </button>
          <h1 style={{ fontSize:'20px', fontWeight:700, margin:0, color:C.text, letterSpacing:'0.02em' }}>{M.label}</h1>
          <div style={{ fontSize:'12px', color:C.mute, marginTop:'2px' }}>
            {saving ? '保存中…' : `${M.period}・${M.target}／${MAX_TOTAL}点満点・${M.pass}点以上で合格`}
          </div>
        </div>
        {tab === 'check' && view.name === 'list' && (
          <button onClick={() => setView({ name:'form' })}
            style={{ display:'flex', alignItems:'center', gap:'6px', padding:'10px 18px', borderRadius:'10px',
              border:'none', background:C.text, color:'#FFF', fontWeight:600, fontSize:'13px', cursor:'pointer' }}>
            <Plus size={15} /> 新しく採点する
          </button>
        )}
      </div>

      <div style={{ display:'flex', gap:'4px', background:C.soft, borderRadius:'10px', padding:'4px', marginBottom:'16px', width:'fit-content' }}>
        {[{ key:'check', label:'採点', icon:ClipboardList }, { key:'people', label:'人員登録', icon:Users }].map(({ key, label, icon:Icon }) => (
          <button key={key} onClick={() => { setTab(key); setView({ name:'list' }); }}
            style={{ display:'flex', alignItems:'center', gap:'6px', padding:'8px 16px', borderRadius:'8px', border:'none',
              background: tab === key ? '#FFFFFF' : 'transparent', color: tab === key ? C.text : C.mute,
              fontWeight: tab === key ? 600 : 500, fontSize:'13px', cursor:'pointer',
              boxShadow: tab === key ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' }}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {err && (
        <div style={{ marginBottom:'14px', padding:'10px 14px', borderRadius:'10px', background:C.ngBg, color:C.ng, fontSize:'12px' }}>
          {err} <button onClick={() => setErr('')} style={{ marginLeft:'8px', background:'none', border:'none', color:C.ng, cursor:'pointer', textDecoration:'underline' }}>閉じる</button>
        </div>
      )}

      {tab === 'people' && (canPeople
        ? <PeopleView people={people} results={results} onSave={savePeople} saving={saving}
            scorePw={scorePw} peoplePw={peoplePw} statsPw={statsPw} onSavePasswords={savePasswords}
            onImport={importFromCurriculum} />
        : <PasswordGate title="人員登録" note="スタッフの追加・編集・削除・並べ替えができます"
            expected={peoplePw} master={masterPw}
            onOk={isMaster => { unlock('people'); if (isMaster) unlock('master'); }}
            onCancel={() => setTab('check')} />)}

      {tab === 'check' && view.name === 'list'   && <ListView results={results.filter(r => r.mode === mode)} onOpen={id => setView({ name:'detail', id })} />}
      {tab === 'check' && view.name === 'form'   && (canScore
        ? <FormView people={people} mode={M} base={view.base} onCancel={() => setView({ name:'list' })} onSave={saveResult} onAddPerson={addPerson} saving={saving} />
        : <PasswordGate title="採点" note="新しく採点する／採点を直すときに必要です"
            expected={scorePw} master={masterPw}
            onOk={isMaster => { unlock('score'); if (isMaster) unlock('master'); }}
            onCancel={() => setView({ name:'list' })} />)}
      {tab === 'check' && view.name === 'detail' && <DetailView rec={data.results[view.id]} results={results.filter(r => r.mode === mode)} mode={M} masterPw={masterPw}
                                   onBack={() => setView({ name:'list' })}
                                   onEdit={rec => setView({ name:'form', base: rec })}
                                   onDelete={deleteResult} />}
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

// ─── 一覧 ───────────────────────────────────────────────────────
function ListView({ results, onOpen }) {
  const [q, setQ]         = useState('');
  const [year, setYear]   = useState('all');
  const [store, setStore] = useState('all');
  const [kind, setKind]   = useState('all');

  const years  = useMemo(() => [...new Set(results.map(r => (r.date || '').slice(0,4)).filter(Boolean))].sort().reverse(), [results]);
  const stores = useMemo(() => [...new Set(results.map(r => r.store).filter(Boolean))], [results]);
  const shown  = results.filter(r =>
    (year  === 'all' || (r.date || '').startsWith(year)) &&
    (store === 'all' || r.store === store) &&
    (kind  === 'all' || r.kind === kind) &&
    (!q || (r.staffName || '').includes(q) || (r.scorer || '').includes(q)));

  const passN = shown.filter(r => r.pass).length;

  return (
    <>
      <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
        <div style={{ position:'relative', flex:'1 1 180px' }}>
          <Search size={14} style={{ position:'absolute', left:'10px', top:'11px', color:C.mute }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="名前で絞り込み"
            style={{ width:'100%', padding:'9px 10px 9px 30px', borderRadius:'9px', border:`1px solid ${C.line}`, fontSize:'13px', boxSizing:'border-box' }} />
        </div>
        <select value={year} onChange={e => setYear(e.target.value)} style={selStyle}>
          <option value="all">すべての年</option>
          {years.map(y => <option key={y} value={y}>{y}年</option>)}
        </select>
        <select value={store} onChange={e => setStore(e.target.value)} style={selStyle}>
          <option value="all">すべての店舗</option>
          {stores.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={kind} onChange={e => setKind(e.target.value)} style={selStyle}>
          <option value="all">ショート・ロング</option>
          {KINDS.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}
        </select>
      </div>

      <div style={{ fontSize:'12px', color:C.mute, marginBottom:'10px' }}>
        {shown.length}件{shown.length > 0 && `（合格 ${passN}件 / 不合格 ${shown.length - passN}件）`}
      </div>

      {shown.length === 0 ? (
        <div style={{ padding:'50px 20px', textAlign:'center', color:C.mute, background:C.card, borderRadius:'12px', border:`1px solid ${C.line}` }}>
          <ClipboardList size={26} style={{ opacity:0.4, marginBottom:'8px' }} />
          <div style={{ fontSize:'13px' }}>まだ採点がありません</div>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
          {shown.map(r => (
            <button key={r.id} onClick={() => onOpen(r.id)}
              style={{ display:'flex', alignItems:'center', gap:'12px', textAlign:'left', width:'100%',
                padding:'12px 14px', borderRadius:'11px', border:`1px solid ${C.line}`, background:C.card, cursor:'pointer' }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:'14px', fontWeight:600, color:C.text }}>
                  {r.staffName}
                  {r.store && <span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>{r.store}</span>}
                </div>
                <div style={{ fontSize:'11px', color:C.mute, marginTop:'3px', display:'flex', alignItems:'center', gap:'6px', flexWrap:'wrap' }}>
                  {r.kind && <span style={{ fontWeight:700, color:C.text, background:C.soft, borderRadius:'5px', padding:'1px 6px' }}>{kindLabel(r.kind)}</span>}
                  <span>{fmtDate(r.date)}{r.scorer ? ` ・ 採点 ${r.scorer}` : ''}</span>
                </div>
              </div>
              <div style={{ textAlign:'right', flexShrink:0 }}>
                <div style={{ fontSize:'15px', fontWeight:700, color: r.pass ? C.ok : C.text }}>
                  {r.total}<span style={{ fontSize:'11px', color:C.mute, fontWeight:500 }}>/{MAX_TOTAL}</span>
                </div>
                <div style={{ marginTop:'3px' }}><Badge pass={r.pass} /></div>
              </div>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
const selStyle = { padding:'9px 10px', borderRadius:'9px', border:`1px solid ${C.line}`, fontSize:'13px', background:'#FFF', color:C.text };

// ─── 採点フォーム ───────────────────────────────────────────────
function FormView({ people, mode, base, onCancel, onSave, onAddPerson, saving }) {
  const [staffId, setStaffId] = useState(base?.staffId || '');
  const [scorer, setScorer]   = useState(base?.scorer || '');
  const [scorerOther, setScorerOther] = useState('');
  const [staffOther, setStaffOther]   = useState('');
  const [kind, setKind]       = useState(base?.kind || '');
  const [subjStore, setSubjStore]     = useState('*');   // '*'=すべて / ''=店舗なし / 店舗名
  const [scorerStore, setScorerStore] = useState('*');
  const [adding, setAdding]   = useState(null);          // 'subject' | 'scorer'
  const [addName, setAddName] = useState('');
  const [addMsg, setAddMsg]   = useState('');
  const [date, setDate]       = useState(base?.date || today());
  const [memo, setMemo]       = useState(base?.memo || '');
  const [scores, setScores]   = useState(base?.scores || {});

  const members = people.members || [];
  const stores  = people.stores  || [];
  const person  = subjPoolOf().find(s => s.id === staffId);
  const res     = judge(scores, mode.pass);
  function subjPoolOf() { return mode.reflect ? (people.newgrads || []) : (people.members || []); }
  // 人員登録で並べた順のまま、選んだ店舗だけに絞る
  const byStore = (list, st) => st === '*' ? list : list.filter(m => (m.store || '') === st);
  // 新卒カリキュラムチェックの受ける側は新卒リスト、技術レベルチェックは共通リスト
  const subjPool   = mode.reflect ? (people.newgrads || []) : members;
  const subjList   = byStore(subjPool, subjStore);
  const scorerList = byStore(members, scorerStore);
  const countIn = (list, st) => (st === '*' ? list.length : list.filter(m => (m.store || '') === st).length);

  async function doAdd() {
    const name = addName.trim();
    if (!name) return;
    if (members.some(m => m.name === name)) { setAddMsg('同じ名前がすでに登録されています'); return; }
    const store = adding === 'subject'
      ? (subjStore === '*' ? '' : subjStore)
      : (scorerStore === '*' ? '' : scorerStore);
    const m = await onAddPerson(name, store, (adding === 'subject' && mode.reflect) ? 'newgrads' : 'members');
    if (adding === 'subject') { setStaffId(m.id); if (m.store) setSubjStore(m.store); }
    else { setScorer(m.name); if (m.store) setScorerStore(m.store); }
    setAdding(null); setAddName('');
    setAddMsg(m.fromCurriculum ? '' : '');
  }

  // 手入力された名前を人員登録にそのまま保存して、選択済みにする
  async function saveManual(which) {
    const raw = which === 'subject' ? staffOther : scorerOther;
    const name = raw.trim();
    if (!name) return null;
    const pool = which === 'subject' ? subjPool : members;
    const exist = pool.find(m => m.name === name);
    if (exist) {
      if (which === 'subject') { setStaffId(exist.id); setStaffOther(''); }
      else { setScorer(exist.name); setScorerOther(''); }
      return exist;
    }
    const list  = (which === 'subject' && mode.reflect) ? 'newgrads' : 'members';
    const store = which === 'subject'
      ? (subjStore === '*' ? '' : subjStore)
      : (scorerStore === '*' ? '' : scorerStore);
    const m = await onAddPerson(name, store, list);
    if (which === 'subject') { setStaffId(m.id); setStaffOther(''); }
    else { setScorer(m.name); setScorerOther(''); }
    return m;
  }

  function pick(item, v) {
    setScores(prev => {
      const next = { ...prev };
      if (v === null) delete next[item.id]; else next[item.id] = v;
      // ※1が3点（水が入らなかった）なら※2は自動で3点。0点なら手入力に戻す。
      if (item.id === 'f11') { if (v === 3) next.f12 = 3; else delete next.f12; }
      if (item.id === 'f13') { if (v === 3) next.f14 = 3; else delete next.f14; }
      return next;
    });
  }
  const scorerName = scorer === '__other__' ? scorerOther.trim() : scorer.trim();

  async function submit() {
    if (!kind) { alert('ショートかロングかを選んでください'); return; }
    // 手入力のままなら、保存する前に人員登録へ入れる
    let who = person;
    if (staffId === '__other__') {
      who = await saveManual('subject');
      if (!who) { alert('シャンプーをする人の名前を入れてください'); return; }
    }
    if (!who) { alert('シャンプーをする人を選んでください'); return; }
    let scName = scorerName;
    if (scorer === '__other__') {
      const m = await saveManual('scorer');
      if (!m) { alert('点数をつける人の名前を入れてください'); return; }
      scName = m.name;
    }
    if (!scName) { alert('点数をつける人を選んでください'); return; }
    if (res.unscored > 0) { alert(`未入力が${res.unscored}項目あります`); return; }
    onSave({
      id: base?.id || uid(), itemSet: ITEM_SET, mode: mode.key,
      staffId: who.id, staffName: who.name || '', store: who.store || '', kind,
      scorer: scName, date, memo: memo.trim(), scores,
      total: res.total, pass: res.pass,
      reasons: res.reasons.map(r => r.text),
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <>
      <div style={{ marginBottom:'12px', padding:'10px 14px', borderRadius:'10px',
        background: mode.reflect ? C.okBg : C.soft, border:`1px solid ${mode.reflect ? '#C9DDD0' : C.line}`, fontSize:'12px', color:C.text, lineHeight:1.7 }}>
        <b>{mode.label}</b>（{mode.period}・{mode.target}）／ {mode.pass}点以上で合格<br />
        <span style={{ color:C.mute }}>{mode.note}</span>
      </div>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginBottom:'14px' }}>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:'12px' }}>
          <label style={lblStyle}>
            <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>シャンプーをする人</span>
            <span style={{ display:'block', fontSize:'11px', color:C.mute, fontWeight:500, margin:'2px 0 5px' }}>
              チェックを受ける側{mode.reflect ? '（新卒リストから選びます）' : ''}
            </span>
            <div style={{ display:'flex', gap:'6px' }}>
              <select value={subjStore} onChange={e => { setSubjStore(e.target.value); setStaffId(''); }}
                style={{ ...selStyle, flex:'0 0 116px', padding:'9px 6px' }}>
                <option value="*">すべて({countIn(subjPool,'*')})</option>
                {stores.map(x => <option key={x} value={x}>{x}({countIn(subjPool,x)})</option>)}
                <option value="">店舗なし({countIn(subjPool,'')})</option>
              </select>
              <select value={staffId} onChange={e => setStaffId(e.target.value)} style={{ ...selStyle, flex:1, minWidth:0 }}>
                <option value="">{subjList.length === 0 ? '該当する人がいません' : '選んでください'}</option>
                {subjList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                <option value="__other__">その他（手入力）</option>
              </select>
              <button onClick={() => { setAdding(adding === 'subject' ? null : 'subject'); setAddName(''); setAddMsg(''); }}
                title="この店舗に人を追加"
                style={{ flexShrink:0, width:'36px', borderRadius:'9px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <Plus size={15} />
              </button>
            </div>
            {staffId === '__other__' && (
              <ManualNameBox value={staffOther} setValue={setStaffOther} onDone={() => saveManual('subject')}
                where={subjStore === '*' ? '店舗なし' : (subjStore || '店舗なし')}
                list={mode.reflect ? '今年の新卒' : 'スタッフ'} />
            )}
            {mode.reflect && subjPool.length === 0 && (
              <div style={{ marginTop:'6px', fontSize:'11px', color:C.ng, lineHeight:1.7 }}>
                今年の新卒がまだ登録されていません。人員登録の「新卒」に追加するか、右の＋でここから追加してください。
              </div>
            )}
            {adding === 'subject' && <AddPersonBox store={subjStore} name={addName} setName={setAddName} msg={addMsg} onAdd={doAdd} onCancel={() => setAdding(null)} newgrad={mode.reflect} />}
          </label>
          <label style={lblStyle}>
            <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>点数をつける人</span>
            <span style={{ display:'block', fontSize:'11px', color:C.mute, fontWeight:500, margin:'2px 0 5px' }}>シャンプーを受けて採点する側</span>
            <div style={{ display:'flex', gap:'6px' }}>
              <select value={scorerStore} onChange={e => { setScorerStore(e.target.value); setScorer(''); }}
                style={{ ...selStyle, flex:'0 0 116px', padding:'9px 6px' }}>
                <option value="*">すべて({countIn(members,'*')})</option>
                {stores.map(x => <option key={x} value={x}>{x}({countIn(members,x)})</option>)}
                <option value="">店舗なし({countIn(members,'')})</option>
              </select>
              <select value={scorer} onChange={e => setScorer(e.target.value)} style={{ ...selStyle, flex:1, minWidth:0 }}>
                <option value="">選んでください</option>
                {scorerList.map(s => <option key={'s-' + s.id} value={s.name}>{s.name}</option>)}
                <option value="__other__">その他（手入力）</option>
              </select>
              <button onClick={() => { setAdding(adding === 'scorer' ? null : 'scorer'); setAddName(''); setAddMsg(''); }}
                title="この店舗に人を追加"
                style={{ flexShrink:0, width:'36px', borderRadius:'9px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <Plus size={15} />
              </button>
            </div>
            {adding === 'scorer' && <AddPersonBox store={scorerStore} name={addName} setName={setAddName} msg={addMsg} onAdd={doAdd} onCancel={() => setAdding(null)} />}
            {scorer === '__other__' && (
              <ManualNameBox value={scorerOther} setValue={setScorerOther} onDone={() => saveManual('scorer')}
                where={scorerStore === '*' ? '店舗なし' : (scorerStore || '店舗なし')}
                list="スタッフ" />
            )}
          </label>
          <label style={lblStyle}>
            <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>実施日</span>
            <span style={{ display:'block', fontSize:'11px', color:C.mute, fontWeight:500, margin:'2px 0 5px' }}>&nbsp;</span>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              style={{ ...selStyle, width:'100%', boxSizing:'border-box' }} />
          </label>
        </div>
        <div style={{ marginTop:'14px' }}>
          <span style={{ fontSize:'13px', fontWeight:700, color:C.text }}>シャンプーの種類</span>
          <span style={{ display:'block', fontSize:'11px', color:C.mute, fontWeight:500, margin:'2px 0 7px' }}>タイムの合格ラインが変わります</span>
          <div style={{ display:'flex', gap:'8px' }}>
            {KINDS.map(k => {
              const on = kind === k.key;
              return (
                <button key={k.key} onClick={() => setKind(k.key)}
                  style={{ flex:1, padding:'12px 10px', borderRadius:'10px', cursor:'pointer',
                    border: on ? 'none' : `1px solid ${C.line}`, background: on ? C.text : '#FFFFFF',
                    color: on ? '#FFFFFF' : C.mute, fontWeight: on ? 700 : 600, fontSize:'13px' }}>
                  {k.label}<span style={{ fontSize:'11px', fontWeight:500, marginLeft:'6px', opacity:0.8 }}>{k.time}</span>
                </button>
              );
            })}
          </div>
        </div>
        {staffId && staffId !== '__other__' && scorerName && scorer !== '__other__' && kind && (
          <div style={{ marginTop:'12px', padding:'9px 12px', borderRadius:'9px', background:C.soft, fontSize:'12px', color:C.text }}>
            <b>{person?.name}</b> さんの<b>{kindLabel(kind)}</b>シャンプーを <b>{scorerName}</b> さんが採点します
          </div>
        )}
      </div>

      <div style={{ position:'sticky', top:0, zIndex:5, background:C.bg, paddingBottom:'8px', marginBottom:'6px' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px',
          padding:'11px 14px', borderRadius:'11px', background: res.unscored > 0 ? C.soft : (res.pass ? C.okBg : C.ngBg),
          border:`1px solid ${res.unscored > 0 ? C.line : (res.pass ? '#C9DDD0' : '#F2C9CE')}` }}>
          <div style={{ fontSize:'13px', fontWeight:700, color:C.text }}>
            {res.total}<span style={{ fontSize:'11px', color:C.mute, fontWeight:500 }}> / {MAX_TOTAL}点</span>
          </div>
          <div style={{ fontSize:'12px', color:C.mute }}>
            {res.unscored > 0 ? `未入力 ${res.unscored}項目` : <Badge pass={res.pass} />}
          </div>
        </div>
      </div>

      {SECTIONS.map(sec => {
        const st = sectionTotal(scores, sec.key);
        return (
          <div key={sec.key} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', marginBottom:'12px', overflow:'hidden' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', background:C.soft }}>
              <div style={{ fontSize:'13px', fontWeight:700, color:C.text }}>{sec.name}</div>
              <div style={{ fontSize:'12px', color:C.mute, fontWeight:600 }}>{st} / {SECTION_MAX[sec.key]}</div>
            </div>
            {sec.items.map((it, idx) => {
              const locked = !!(it.auto && scores[it.auto] === 3);
              return (
                <div key={it.id} style={{ display:'flex', alignItems:'center', gap:'10px', padding:'9px 14px',
                  borderTop: idx === 0 ? 'none' : `1px solid #F2EEE5`, background: locked ? '#FAF8F4' : 'transparent' }}>
                  <div style={{ flex:1, minWidth:0, fontSize:'13px', color: locked ? C.mute : C.text, lineHeight:1.45 }}>
                    {it.s && <Star size={11} fill={C.star} color={C.star} style={{ verticalAlign:'-1px', marginRight:'4px' }} />}
                    {itemLabel(it, kind)}
                    {it.b && <span style={{ fontSize:'10px', color:C.mute, marginLeft:'6px' }}>0か3</span>}
                    {locked && <span style={{ fontSize:'10px', color:C.ok, marginLeft:'6px' }}>自動で3点</span>}
                  </div>
                  <ScoreButtons item={it} value={scores[it.id]} locked={locked} onPick={v => pick(it, v)} />
                </div>
              );
            })}
          </div>
        );
      })}

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginBottom:'14px' }}>
        <label style={lblStyle}>メモ（任意）
          <textarea value={memo} onChange={e => setMemo(e.target.value)} rows={3} placeholder="次までの課題など"
            style={{ ...selStyle, width:'100%', marginTop:'4px', boxSizing:'border-box', resize:'vertical', fontFamily:'inherit' }} />
        </label>
      </div>

      {res.unscored === 0 && res.reasons.length > 0 && (
        <div style={{ background:C.ngBg, border:'1px solid #F2C9CE', borderRadius:'12px', padding:'12px 14px', marginBottom:'14px' }}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.ng, marginBottom:'6px' }}>不合格の理由</div>
          {res.reasons.map((r, i) => <div key={i} style={{ fontSize:'12px', color:C.ng, lineHeight:1.7 }}>・{r.text}</div>)}
        </div>
      )}

      <div style={{ display:'flex', gap:'8px' }}>
        <button onClick={onCancel} style={{ padding:'12px 20px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.mute, fontSize:'13px', fontWeight:600, cursor:'pointer' }}>やめる</button>
        <button onClick={submit} disabled={saving}
          style={{ flex:1, padding:'12px 20px', borderRadius:'10px', border:'none', background:C.text, color:'#FFF', fontSize:'13px', fontWeight:700, cursor:'pointer', opacity: saving ? 0.6 : 1 }}>
          {saving ? '保存中…' : '保存する'}
        </button>
      </div>
    </>
  );
}
const lblStyle = { display:'block', fontSize:'11px', fontWeight:600, color:C.mute };

// ─── 詳細 ───────────────────────────────────────────────────────
function DetailView({ rec, results, mode, masterPw, onBack, onEdit, onDelete }) {
  const [pwInput, setPwInput] = useState('');
  const [asking, setAsking]   = useState(false);
  if (!rec) return <div style={{ color:C.mute }}>この採点は見つかりませんでした。<button onClick={onBack} style={linkBtn}>一覧へ</button></div>;

  // 比較はショート同士・ロング同士で行う
  const history = results.filter(r => r.staffId === rec.staffId && r.kind === rec.kind)
    .sort((a,b) => (a.date||'').localeCompare(b.date||''));
  const prev    = history.filter(r => (r.date||'') < (rec.date||'')).slice(-1)[0];

  function tryDelete() {
    if (masterPw && pwInput !== masterPw) { alert('パスワードが違います'); return; }
    if (!confirm(`${rec.staffName}さんの${fmtDate(rec.date)}の採点を削除します。元に戻せません。`)) return;
    onDelete(rec.id);
  }

  return (
    <>
      <button onClick={onBack} style={{ ...linkBtn, marginBottom:'12px', display:'inline-flex', alignItems:'center', gap:'4px' }}>
        <ChevronLeft size={12} /> 一覧に戻る
      </button>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'16px', marginBottom:'14px' }}>
        <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:'12px', flexWrap:'wrap' }}>
          <div>
            <div style={{ fontSize:'17px', fontWeight:700, color:C.text }}>{rec.staffName}</div>
            <div style={{ fontSize:'12px', color:C.mute, marginTop:'3px' }}>
              {rec.kind ? `${kindLabel(rec.kind)} ・ ` : ''}{fmtDate(rec.date)}{rec.store ? ` ・ ${rec.store}` : ''}{rec.scorer ? ` ・ 採点 ${rec.scorer}` : ''}
            </div>
          </div>
          <div style={{ textAlign:'right' }}>
            <div style={{ fontSize:'26px', fontWeight:700, color: rec.pass ? C.ok : C.text, lineHeight:1 }}>
              {rec.total}<span style={{ fontSize:'12px', color:C.mute, fontWeight:500 }}>/{MAX_TOTAL}</span>
            </div>
            <div style={{ marginTop:'6px' }}><Badge pass={rec.pass} /></div>
            {prev && (
              <div style={{ fontSize:'11px', color:C.mute, marginTop:'5px' }}>
                前回{fmtDate(prev.date)} {prev.total}点
                <span style={{ color: rec.total >= prev.total ? C.ok : C.ng, fontWeight:700, marginLeft:'5px' }}>
                  {rec.total - prev.total >= 0 ? '+' : ''}{rec.total - prev.total}
                </span>
              </div>
            )}
          </div>
        </div>
        {rec.memo && <div style={{ marginTop:'12px', padding:'10px 12px', background:C.soft, borderRadius:'9px', fontSize:'12px', color:C.text, lineHeight:1.7, whiteSpace:'pre-wrap' }}>{rec.memo}</div>}
      </div>

      {rec.reflected && (
        <div style={{ marginBottom:'14px', padding:'11px 14px', borderRadius:'11px', fontSize:'12px', lineHeight:1.7,
          background: rec.reflected.failed ? C.ngBg : C.okBg,
          border:`1px solid ${rec.reflected.failed ? '#F2C9CE' : '#C9DDD0'}`,
          color: rec.reflected.failed ? C.ng : '#2B4A3A' }}>
          {rec.reflected.failed
            ? <>カリキュラムに反映できませんでした：{rec.reflected.failed}</>
            : <>カリキュラムの「{rec.reflected.item}」に <b>{fmtDate(rec.reflected.at)}</b> で合格を入れました</>}
        </div>
      )}

      {!rec.pass && (rec.reasons || []).length > 0 && (
        <div style={{ background:C.ngBg, border:'1px solid #F2C9CE', borderRadius:'12px', padding:'12px 14px', marginBottom:'14px' }}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.ng, marginBottom:'6px' }}>不合格の理由</div>
          {rec.reasons.map((t, i) => <div key={i} style={{ fontSize:'12px', color:C.ng, lineHeight:1.7 }}>・{t}</div>)}
        </div>
      )}

      {/* セクション別 */}
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginBottom:'14px' }}>
        <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'10px', display:'flex', alignItems:'center', gap:'6px' }}>
          <BarChart2 size={13} /> セクション別
        </div>
        {SECTIONS.map(sec => {
          const v = sectionTotal(rec.scores, sec.key), max = SECTION_MAX[sec.key];
          const pv = prev ? sectionTotal(prev.scores, sec.key) : null;
          const pct = Math.round(v / max * 100);
          return (
            <div key={sec.key} style={{ marginBottom:'9px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:'12px', marginBottom:'3px' }}>
                <span style={{ color:C.text }}>{sec.name}</span>
                <span style={{ color:C.mute }}>
                  {v}/{max}
                  {pv !== null && <span style={{ color: v >= pv ? C.ok : C.ng, fontWeight:700, marginLeft:'6px' }}>{v - pv >= 0 ? '+' : ''}{v - pv}</span>}
                </span>
              </div>
              <div style={{ height:'6px', background:C.soft, borderRadius:'99px', overflow:'hidden' }}>
                <div style={{ width:`${pct}%`, height:'100%', background: pct >= 92 ? C.ok : pct >= 75 ? '#C9A227' : C.ng }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* 全項目 */}
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', marginBottom:'14px', overflow:'hidden' }}>
        {SECTIONS.map(sec => (
          <div key={sec.key}>
            <div style={{ padding:'9px 14px', background:C.soft, fontSize:'12px', fontWeight:700, color:C.text }}>{sec.name}</div>
            {sec.items.map(it => {
              const v = rec.scores[it.id];
              const pv = prev ? prev.scores[it.id] : undefined;
              return (
                <div key={it.id} style={{ display:'flex', alignItems:'center', gap:'10px', padding:'7px 14px', borderTop:'1px solid #F2EEE5' }}>
                  <div style={{ flex:1, minWidth:0, fontSize:'12px', color:C.text, lineHeight:1.45 }}>
                    {it.s && <Star size={10} fill={C.star} color={C.star} style={{ verticalAlign:'-1px', marginRight:'4px' }} />}
                    {itemLabel(it, rec.kind)}
                  </div>
                  {pv !== undefined && pv !== v && (
                    <span style={{ fontSize:'10px', color:C.mute }}>前回 {pv}</span>
                  )}
                  <span style={{ width:'26px', height:'26px', borderRadius:'7px', flexShrink:0,
                    display:'flex', alignItems:'center', justifyContent:'center',
                    background: SCORE_COLOR[v] || C.soft, color:'#FFF', fontSize:'12px', fontWeight:700 }}>
                    {v ?? '―'}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* 推移 */}
      {history.length > 1 && (
        <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginBottom:'14px' }}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'10px' }}>{rec.staffName}さんの推移（{kindLabel(rec.kind)}）</div>
          <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
            {history.map(h => (
              <div key={h.id} style={{ display:'flex', alignItems:'center', gap:'10px', fontSize:'12px' }}>
                <span style={{ width:'82px', color:C.mute, flexShrink:0 }}>{fmtDate(h.date)}</span>
                <div style={{ flex:1, height:'8px', background:C.soft, borderRadius:'99px', overflow:'hidden' }}>
                  <div style={{ width:`${Math.round(h.total / MAX_TOTAL * 100)}%`, height:'100%', background: h.pass ? C.ok : '#C9A227' }} />
                </div>
                <span style={{ width:'54px', textAlign:'right', fontWeight: h.id === rec.id ? 700 : 500, color: h.id === rec.id ? C.text : C.mute, flexShrink:0 }}>
                  {h.total}点
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display:'flex', gap:'8px', flexWrap:'wrap' }}>
        <button onClick={() => onEdit(rec)} style={{ padding:'11px 20px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'13px', fontWeight:600, cursor:'pointer' }}>
          修正する
        </button>
        {!asking ? (
          <button onClick={() => setAsking(true)} style={{ display:'flex', alignItems:'center', gap:'5px', padding:'11px 16px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.ng, fontSize:'13px', fontWeight:600, cursor:'pointer' }}>
            <Trash2 size={14} /> 削除
          </button>
        ) : (
          <div style={{ display:'flex', gap:'6px', alignItems:'center', flexWrap:'wrap' }}>
            {masterPw && <input type="password" value={pwInput} onChange={e => setPwInput(e.target.value)} placeholder="総管理者パスワード"
              style={{ ...selStyle, width:'180px' }} />}
            <button onClick={tryDelete} style={{ padding:'11px 16px', borderRadius:'10px', border:'none', background:C.ng, color:'#FFF', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>削除する</button>
            <button onClick={() => { setAsking(false); setPwInput(''); }} style={linkBtn}>やめる</button>
          </div>
        )}
      </div>
    </>
  );
}
const linkBtn = { background:'none', border:'none', color:C.mute, fontSize:'12px', cursor:'pointer', textDecoration:'underline', padding:'4px' };


// ─── パスワード画面 ─────────────────────────────────────────────
function PasswordGate({ title, note, expected, master, onOk, onCancel }) {
  const [pw, setPw]   = useState('');
  const [err, setErr] = useState('');
  function go() {
    if (master && pw === master) { onOk(true); return; }
    if (pw === expected) { onOk(false); return; }
    setErr('パスワードが違います');
  }
  return (
    <div style={{ maxWidth:'360px', margin:'30px auto', textAlign:'center' }}>
      <Lock size={24} color={C.mute} style={{ marginBottom:'10px' }} />
      <div style={{ fontSize:'15px', fontWeight:700, color:C.text, marginBottom:'4px' }}>{title}にはパスワードが必要です</div>
      <div style={{ fontSize:'12px', color:C.mute, marginBottom:'18px' }}>{note}</div>
      <input type="password" value={pw} autoFocus
        onChange={e => { setPw(e.target.value); setErr(''); }}
        onKeyDown={e => e.key === 'Enter' && go()}
        placeholder="パスワードを入力"
        style={{ width:'100%', padding:'12px 14px', borderRadius:'10px', border:`1px solid ${err ? C.ng : C.line}`, fontSize:'14px', boxSizing:'border-box', textAlign:'center' }} />
      {err && <div style={{ fontSize:'12px', color:C.ng, marginTop:'8px' }}>{err}</div>}
      <button onClick={go}
        style={{ width:'100%', marginTop:'12px', padding:'12px', borderRadius:'10px', border:'none', background:C.text, color:'#FFF', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>
        開く
      </button>
      <button onClick={onCancel} style={{ ...linkBtn, marginTop:'10px' }}>戻る</button>
    </div>
  );
}

// ─── 採点画面からその場で人を足す ───────────────────────────────
function AddPersonBox({ store, name, setName, msg, onAdd, onCancel, newgrad }) {
  const where = store === '*' ? '店舗なし' : (store === '' ? '店舗なし' : store);
  return (
    <div style={{ marginTop:'8px', padding:'10px', borderRadius:'9px', background:C.soft, border:`1px solid ${C.line}` }}>
      <div style={{ fontSize:'11px', color:C.mute, marginBottom:'6px' }}>
        <b style={{ color:C.text }}>{where}</b> に{newgrad ? '新卒として' : ''}人を追加します。カリキュラムに同じ名前があれば自動でそちらに紐づきます。
      </div>
      <div style={{ display:'flex', gap:'6px' }}>
        <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && onAdd()}
          placeholder="名前" autoFocus
          style={{ flex:1, minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
        <button onClick={onAdd}
          style={{ flexShrink:0, padding:'8px 14px', borderRadius:'8px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:600, cursor:'pointer' }}>追加</button>
        <button onClick={onCancel}
          style={{ flexShrink:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.mute, fontSize:'12px', cursor:'pointer' }}>やめる</button>
      </div>
      {msg && <div style={{ fontSize:'11px', color:C.ng, marginTop:'6px' }}>{msg}</div>}
    </div>
  );
}

// ─── 全員の記録 ─────────────────────────────────────────────────
function OverviewView({ people, results, onOpen }) {
  const [kindMode, setKindMode] = useState('all');   // all | curriculum | level
  const [year, setYear]   = useState('all');
  const [store, setStore] = useState('*');
  const [sort, setSort]   = useState('date');        // date | score | name | count
  const [grouped, setGrouped] = useState(true);      // 受けた人ごと ⇄ 1件ずつ

  const members = people.members || [];
  const stores  = people.stores  || [];
  const storeOf = id => (members.find(m => m.id === id) || {}).store;
  const years = [...new Set(results.map(r => (r.date || '').slice(0,4)).filter(Boolean))].sort().reverse();

  const scoped = results.filter(r =>
    (kindMode === 'all' || r.mode === kindMode) &&
    (year === 'all' || (r.date || '').startsWith(year)) &&
    (store === '*' || (r.store || storeOf(r.staffId) || '') === store));

  // 受けた人ごとにまとめる
  const byPerson = {};
  scoped.forEach(r => {
    const k = r.staffId || r.staffName;
    if (!byPerson[k]) byPerson[k] = { key:k, name:r.staffName, store:r.store || storeOf(r.staffId) || '', list:[] };
    byPerson[k].list.push(r);
  });
  let persons = Object.values(byPerson);
  persons.forEach(p => {
    p.list.sort((a,b) => (a.date||'').localeCompare(b.date||''));   // 古い順＝1回目から
    p.count = p.list.length;
    p.latest = p.list[p.list.length - 1];
    p.best = p.list.reduce((m,x) => (x.total||0) > (m.total||0) ? x : m, p.list[0]);
    p.passCount = p.list.filter(x => x.pass).length;
  });

  if (sort === 'count')      persons.sort((a,b) => b.count - a.count || (b.latest.total||0) - (a.latest.total||0));
  else if (sort === 'score') persons.sort((a,b) => (b.latest.total||0) - (a.latest.total||0));
  else if (sort === 'name')  persons.sort((a,b) => (a.name||'').localeCompare(b.name||'', 'ja'));
  else                       persons.sort((a,b) => (b.latest.date||'').localeCompare(a.latest.date||''));

  let flat = [...scoped];
  if (sort === 'score')     flat.sort((a,b) => (b.total||0) - (a.total||0));
  else if (sort === 'name') flat.sort((a,b) => (a.staffName||'').localeCompare(b.staffName||'', 'ja'));
  else                      flat.sort((a,b) => (b.date||'').localeCompare(a.date||''));

  const passN = scoped.filter(r => r.pass).length;
  const avg   = scoped.length ? Math.round(scoped.reduce((n,r) => n + (r.total||0), 0) / scoped.length) : null;

  const th = { padding:'8px 10px', fontSize:'11px', fontWeight:700, color:C.mute, textAlign:'left', whiteSpace:'nowrap' };
  const td = { padding:'8px 10px', fontSize:'12px', color:C.text, verticalAlign:'top' };
  const nw = { ...td, whiteSpace:'nowrap' };

  return (
    <>
      <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'12px' }}>
        <select value={kindMode} onChange={e => setKindMode(e.target.value)} style={selStyle}>
          <option value="all">両方のチェック</option>
          {Object.values(MODES).map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
        <select value={year} onChange={e => setYear(e.target.value)} style={selStyle}>
          <option value="all">すべての年</option>
          {years.map(y => <option key={y} value={y}>{y}年</option>)}
        </select>
        <select value={store} onChange={e => setStore(e.target.value)} style={selStyle}>
          <option value="*">すべての店舗</option>
          {stores.map(x => <option key={x} value={x}>{x}</option>)}
          <option value="">店舗なし</option>
        </select>
        <select value={sort} onChange={e => setSort(e.target.value)} style={selStyle}>
          <option value="date">日付順</option>
          <option value="score">点数順</option>
          <option value="count">回数順</option>
          <option value="name">名前順</option>
        </select>
        <div style={{ display:'flex', gap:'3px', background:C.soft, borderRadius:'9px', padding:'3px' }}>
          {[{ k:true, l:'受けた人ごと' }, { k:false, l:'1件ずつ' }].map(o => (
            <button key={String(o.k)} onClick={() => setGrouped(o.k)}
              style={{ padding:'6px 12px', borderRadius:'7px', border:'none', fontSize:'12px', cursor:'pointer',
                background: grouped === o.k ? '#FFF' : 'transparent',
                color: grouped === o.k ? C.text : C.mute, fontWeight: grouped === o.k ? 600 : 500 }}>
              {o.l}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
        {[
          { label:'受けた人', value:`${persons.length}名`, color:C.text },
          { label:'のべ回数', value:`${scoped.length}回`, color:C.text },
          { label:'合格', value:`${passN}回`, color:C.ok },
          { label:'不合格', value:`${scoped.length - passN}回`, color:C.ng },
          { label:'平均', value: avg === null ? '―' : `${avg}点`, color:C.text },
        ].map(x => (
          <div key={x.label} style={{ flex:'1 1 90px', padding:'10px 12px', borderRadius:'11px', background:C.card, border:`1px solid ${C.line}` }}>
            <div style={{ fontSize:'10px', color:C.mute, fontWeight:600 }}>{x.label}</div>
            <div style={{ fontSize:'16px', fontWeight:700, color:x.color, marginTop:'2px' }}>{x.value}</div>
          </div>
        ))}
      </div>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {grouped ? (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:C.soft }}>
                  <th style={th}>名前</th>
                  <th style={th}>店舗</th>
                  <th style={{ ...th, textAlign:'center' }}>回数</th>
                  <th style={th}>受けた日と点数</th>
                  <th style={th}>メモ</th>
                </tr>
              </thead>
              <tbody>
                {persons.length === 0 && (
                  <tr><td colSpan={5} style={{ ...td, textAlign:'center', color:C.mute, padding:'30px' }}>記録がありません</td></tr>
                )}
                {persons.map(p => (
                  <tr key={p.key} style={{ borderTop:'1px solid #F2EEE5' }}>
                    <td style={{ ...nw, fontWeight:600 }}>{p.name}</td>
                    <td style={{ ...nw, color:C.mute }}>{p.store || '―'}</td>
                    <td style={{ ...nw, textAlign:'center' }}>
                      <span style={{ display:'inline-block', minWidth:'22px', padding:'2px 7px', borderRadius:'999px', background:C.soft, fontSize:'12px', fontWeight:700 }}>
                        {p.count}
                      </span>
                      {p.passCount > 0 && <div style={{ fontSize:'10px', color:C.ok, marginTop:'2px' }}>合格{p.passCount}</div>}
                    </td>
                    <td style={td}>
                      {p.list.map((r, i) => (
                        <div key={r.id} onClick={() => onOpen(r.id)}
                          style={{ display:'flex', alignItems:'center', gap:'7px', padding:'2px 0', cursor:'pointer', flexWrap:'wrap' }}>
                          <span style={{ fontSize:'10px', color:C.mute, width:'34px' }}>{i+1}回目</span>
                          <span style={{ whiteSpace:'nowrap' }}>{fmtDate(r.date)}</span>
                          <span style={{ fontSize:'10px', color:C.mute }}>{MODES[r.mode]?.label.replace('チェック','')}・{kindLabel(r.kind)}</span>
                          <span style={{ fontWeight:700, color: r.pass ? C.ok : C.text, whiteSpace:'nowrap' }}>{r.total}</span>
                          <Badge pass={r.pass} />
                          {i > 0 && (
                            <span style={{ fontSize:'10px', fontWeight:700, color: r.total >= p.list[i-1].total ? C.ok : C.ng }}>
                              {r.total - p.list[i-1].total >= 0 ? '+' : ''}{r.total - p.list[i-1].total}
                            </span>
                          )}
                        </div>
                      ))}
                    </td>
                    <td style={{ ...td, color:C.mute, fontSize:'11px', lineHeight:1.7, minWidth:'160px', whiteSpace:'pre-wrap' }}>
                      {p.list.filter(r => r.memo).map(r => (
                        <div key={r.id} style={{ marginBottom:'4px' }}>
                          <span style={{ color:'#C2BBA9' }}>{fmtDate(r.date)}</span> {r.memo}
                        </div>
                      ))}
                      {p.list.every(r => !r.memo) && '―'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:C.soft }}>
                  <th style={th}>日付</th>
                  <th style={th}>名前</th>
                  <th style={th}>店舗</th>
                  <th style={th}>チェック</th>
                  <th style={th}>種類</th>
                  <th style={{ ...th, textAlign:'right' }}>点数</th>
                  <th style={th}>合否</th>
                  <th style={th}>採点者</th>
                  <th style={th}>メモ</th>
                </tr>
              </thead>
              <tbody>
                {flat.length === 0 && (
                  <tr><td colSpan={9} style={{ ...td, textAlign:'center', color:C.mute, padding:'30px' }}>記録がありません</td></tr>
                )}
                {flat.map(r => (
                  <tr key={r.id} onClick={() => onOpen(r.id)} style={{ borderTop:'1px solid #F2EEE5', cursor:'pointer' }}>
                    <td style={nw}>{fmtDate(r.date)}</td>
                    <td style={{ ...nw, fontWeight:600 }}>{r.staffName}</td>
                    <td style={{ ...nw, color:C.mute }}>{r.store || '―'}</td>
                    <td style={{ ...nw, color:C.mute }}>{MODES[r.mode]?.label.replace('チェック','') || '―'}</td>
                    <td style={{ ...nw, color:C.mute }}>{kindLabel(r.kind)}</td>
                    <td style={{ ...nw, textAlign:'right', fontWeight:700, color: r.pass ? C.ok : C.text }}>
                      {r.total}<span style={{ fontSize:'10px', color:C.mute, fontWeight:500 }}>/{MAX_TOTAL}</span>
                    </td>
                    <td style={nw}><Badge pass={r.pass} /></td>
                    <td style={{ ...nw, color:C.mute }}>{r.scorer || '―'}</td>
                    <td style={{ ...td, color:C.mute, fontSize:'11px', minWidth:'160px', whiteSpace:'pre-wrap' }}>{r.memo || '―'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div style={{ fontSize:'11px', color:C.mute, marginTop:'10px', lineHeight:1.7 }}>
        全員が受けるわけではないので、ここには受けた人だけが出ます。行を押すとその回の詳細（60項目の点数）が開きます。
      </div>
    </>
  );
}

// ─── 人員登録 ───────────────────────────────────────────────────
function MemberList({ title, note, list, listKey, stores, used, draft, setDraft, newStoreDefault }) {
  const [newName, setNewName] = useState('');
  const [newStore, setNewStore] = useState(newStoreDefault || '');
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);

  const setM = (id, patch) => setDraft(d => ({ ...d, [listKey]: d[listKey].map(m => m.id === id ? { ...m, ...patch } : m) }));
  const del = m => {
    const n = used[m.id] || 0;
    if (!confirm(n > 0
      ? `${m.name}さんを消します。採点履歴${n}件はそのまま残ります。よろしいですか。`
      : `${m.name}さんを消します。よろしいですか。`)) return;
    setDraft(d => ({ ...d, [listKey]: d[listKey].filter(x => x.id !== m.id) }));
  };
  const add = () => {
    const name = newName.trim();
    if (!name) return;
    if (list.some(m => m.name === name)) { alert('同じ名前がすでに登録されています'); return; }
    setDraft(d => ({ ...d, [listKey]: [...d[listKey], { id: uid(), name, store: newStore }] }));
    setNewName('');
  };
  const dropOn = targetId => {
    if (!drag || drag === targetId) return;
    setDraft(d => {
      const arr = [...d[listKey]];
      const from = arr.findIndex(m => m.id === drag);
      if (from < 0) return d;
      const [moved] = arr.splice(from, 1);
      const to = arr.findIndex(m => m.id === targetId);
      arr.splice(to < 0 ? arr.length : to, 0, moved);
      return { ...d, [listKey]: arr };
    });
  };
  const dropEnd = () => {
    if (!drag) return;
    setDraft(d => {
      const arr = [...d[listKey]];
      const from = arr.findIndex(m => m.id === drag);
      if (from < 0) return d;
      const [moved] = arr.splice(from, 1);
      arr.push(moved);
      return { ...d, [listKey]: arr };
    });
  };
  const endDrag = () => { setDrag(null); setOver(null); };
  const grip = { display:'flex', alignItems:'center', justifyContent:'center', width:'22px', flexShrink:0, color:'#C2BBA9', cursor:'grab' };

  return (
    <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', marginBottom:'12px', overflow:'hidden' }}>
      <div style={{ padding:'11px 14px', background:C.soft, fontSize:'13px', fontWeight:700, color:C.text }}>
        {title}<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>{list.length}名</span>
      </div>
      {note && <div style={{ padding:'7px 14px', fontSize:'11px', color:C.mute, borderTop:'1px solid #F2EEE5', lineHeight:1.7 }}>{note}</div>}
      {list.map(m => {
        const rowOver = over === m.id, dragging = drag === m.id;
        return (
          <div key={m.id}
            draggable={dragging}
            onDragOver={e => { e.preventDefault(); setOver(m.id); }}
            onDragLeave={() => setOver(o => o === m.id ? null : o)}
            onDrop={e => { e.preventDefault(); dropOn(m.id); endDrag(); }}
            onDragEnd={endDrag}
            style={{ display:'flex', alignItems:'center', gap:'8px', padding:'7px 12px',
              borderTop: rowOver ? `2px solid ${C.ok}` : '1px solid #F7F4EE',
              background: dragging ? '#F3EFE6' : 'transparent', opacity: dragging ? 0.5 : 1 }}>
            <span style={grip} onMouseDown={() => setDrag(m.id)} onMouseUp={() => setDrag(null)} onDragStart={() => setDrag(m.id)}>
              <GripVertical size={15} />
            </span>
            <input value={m.name} onChange={e => setM(m.id, { name: e.target.value })}
              style={{ flex:'1 1 110px', minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
            <select value={m.store || ''} onChange={e => setM(m.id, { store: e.target.value })}
              style={{ ...selStyle, flex:'0 0 124px', padding:'8px 6px' }}>
              <option value="">店舗なし</option>
              {stores.map(x => <option key={x} value={x}>{x}</option>)}
            </select>
            <button onClick={() => del(m)} title="削除"
              style={{ flexShrink:0, width:'32px', height:'32px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.ng, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <Trash2 size={13} />
            </button>
          </div>
        );
      })}
      <div
        onDragOver={e => { e.preventDefault(); setOver('__end__'); }}
        onDragLeave={() => setOver(o => o === '__end__' ? null : o)}
        onDrop={e => { e.preventDefault(); dropEnd(); endDrag(); }}
        style={{ display:'flex', alignItems:'center', gap:'8px', padding:'11px 12px',
          borderTop: over === '__end__' ? `2px solid ${C.ok}` : `1px solid ${C.line}`,
          background: over === '__end__' ? C.okBg : '#FBF9F5' }}>
        <input value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()}
          placeholder="名前"
          style={{ flex:1, minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
        <select value={newStore} onChange={e => setNewStore(e.target.value)} style={{ ...selStyle, flex:'0 0 124px', padding:'8px 6px' }}>
          <option value="">店舗なし</option>
          {stores.map(x => <option key={x} value={x}>{x}</option>)}
        </select>
        <button onClick={add}
          style={{ flexShrink:0, display:'flex', alignItems:'center', gap:'4px', padding:'8px 14px', borderRadius:'8px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
          <Plus size={13} /> 追加
        </button>
      </div>
    </div>
  );
}

function PeopleView({ people, results, onSave, saving, scorePw, peoplePw, statsPw, onSavePasswords, onImport }) {
  const [draft, setDraft]   = useState(() => JSON.parse(JSON.stringify({ stores:[], members:[], newgrads:[], ...(people || {}) })));
  const [newStore, setNewStore] = useState('');
  const [pwOpen, setPwOpen] = useState(false);
  const [pw1, setPw1] = useState(scorePw || '');
  const [pw2, setPw2] = useState(peoplePw || '');
  const [pw3, setPw3] = useState(statsPw || '');
  const [pwMsg, setPwMsg] = useState('');
  const [impMsg, setImpMsg] = useState('');
  const dirty = JSON.stringify(draft) !== JSON.stringify(people);

  const stores = draft.stores || [];
  const used = {};
  (results || []).forEach(r => { used[r.staffId] = (used[r.staffId] || 0) + 1; });

  function delStore(name) {
    const n = [...(draft.members||[]), ...(draft.newgrads||[])].filter(m => m.store === name).length;
    if (n > 0) { alert(`${name}の人が${n}名います。先に別の店舗へ変えてください。`); return; }
    if (!confirm(`店舗「${name}」を消します。よろしいですか。`)) return;
    setDraft(d => ({ ...d, stores: d.stores.filter(x => x !== name) }));
  }
  function addStore() {
    const name = newStore.trim();
    if (!name) return;
    if (stores.includes(name)) { alert('同じ店舗がすでにあります'); return; }
    setDraft(d => ({ ...d, stores: [...d.stores, name] }));
    setNewStore('');
  }

  return (
    <>
      <div style={{ fontSize:'12px', color:C.mute, lineHeight:1.8, marginBottom:'14px' }}>
        左の <GripVertical size={12} style={{ verticalAlign:'-2px' }} /> をつかんで上下にドラッグすると並べ替えでき、この順番がそのまま採点画面のプルダウンの順になります。
        カリキュラムやシフトは書き換えません。
      </div>

      <MemberList
        title="今年の新卒"
        note="新卒カリキュラムチェック（4〜6月）で受ける人です。毎年、入社後にここへ登録して、前年の人は消すか共通リストへ移してください。"
        list={draft.newgrads || []} listKey="newgrads" stores={stores} used={used} draft={draft} setDraft={setDraft} />

      <MemberList
        title="スタッフ"
        note="技術レベルチェック（11〜12月）で受ける人と、両方のチェックで点数をつける人です。"
        list={draft.members || []} listKey="members" stores={stores} used={used} draft={draft} setDraft={setDraft} />

      <div style={{ display:'flex', alignItems:'center', gap:'10px', flexWrap:'wrap', marginBottom:'12px' }}>
        <button onClick={async () => { const r = await onImport(); setImpMsg(r.added > 0 ? `${r.added}名をスタッフに取り込みました：${r.names.join('、')}` : 'カリキュラムに未登録の人はいませんでした'); }}
          style={{ display:'flex', alignItems:'center', gap:'5px', padding:'9px 16px', borderRadius:'9px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
          <Plus size={13} /> カリキュラムから未登録の人をスタッフに取り込む
        </button>
        {impMsg && <span style={{ fontSize:'11px', color:C.mute }}>{impMsg}</span>}
      </div>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'12px 14px', marginBottom:'12px' }}>
        <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'8px' }}>
          店舗<span style={{ fontSize:'11px', color:C.mute, fontWeight:500, marginLeft:'8px' }}>一覧の絞り込みに使います</span>
        </div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'6px', marginBottom:'10px' }}>
          {stores.map(x => (
            <span key={x} style={{ display:'inline-flex', alignItems:'center', gap:'5px', padding:'5px 8px 5px 9px', borderRadius:'999px', background:C.soft, fontSize:'12px', color:C.text }}>
              <span style={{ width:'10px', height:'10px', borderRadius:'50%', background: brandColor(x) || '#D8D2C6',
                border: needsBorder(brandColor(x) || '') ? '1px solid #D8D2C6' : 'none', boxSizing:'border-box' }} />
              {x}
              <span style={{ fontSize:'10px', color:C.mute }}>{[...(draft.members||[]), ...(draft.newgrads||[])].filter(m => m.store === x).length}</span>
              <button onClick={() => delStore(x)} style={{ background:'none', border:'none', cursor:'pointer', color:C.mute, padding:0, display:'flex' }}><X size={12} /></button>
            </span>
          ))}
          {stores.length === 0 && <span style={{ fontSize:'12px', color:C.mute }}>店舗がありません</span>}
        </div>
        <div style={{ display:'flex', gap:'8px' }}>
          <input value={newStore} onChange={e => setNewStore(e.target.value)} onKeyDown={e => e.key === 'Enter' && addStore()}
            placeholder="新しい店舗の名前"
            style={{ flex:1, minWidth:0, padding:'8px 10px', borderRadius:'8px', border:`1px solid ${C.line}`, fontSize:'13px' }} />
          <button onClick={addStore}
            style={{ flexShrink:0, padding:'8px 14px', borderRadius:'8px', border:`1px solid ${C.line}`, background:'#FFF', color:C.text, fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
            店舗を追加
          </button>
        </div>
      </div>

      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'12px 14px', marginBottom:'16px' }}>
        <button onClick={() => setPwOpen(v => !v)}
          style={{ display:'flex', alignItems:'center', gap:'6px', background:'none', border:'none', padding:0, cursor:'pointer', fontSize:'12px', fontWeight:700, color:C.text }}>
          <Lock size={13} /> パスワードの設定
          <span style={{ fontSize:'11px', color:C.mute, fontWeight:500 }}>
            {scorePw ? '採点：あり' : '採点：なし'} ／ {peoplePw ? '人員登録：あり' : '人員登録：なし'} ／ {statsPw ? 'データ：あり' : 'データ：なし'}
          </span>
        </button>
        {pwOpen && (
          <div style={{ marginTop:'12px' }}>
            <div style={{ fontSize:'11px', color:C.mute, lineHeight:1.8, marginBottom:'10px' }}>
              閲覧（一覧・詳細・全員の記録）はパスワードなしで誰でも見られます。空欄にすると外せます。
            </div>
            <label style={{ display:'block', fontSize:'11px', fontWeight:600, color:C.mute, marginBottom:'8px' }}>採点するときのパスワード
              <input type="text" value={pw1} onChange={e => { setPw1(e.target.value); setPwMsg(''); }}
                style={{ ...selStyle, width:'100%', marginTop:'4px', boxSizing:'border-box' }} />
            </label>
            <label style={{ display:'block', fontSize:'11px', fontWeight:600, color:C.mute, marginBottom:'8px' }}>人員登録のパスワード
              <input type="text" value={pw2} onChange={e => { setPw2(e.target.value); setPwMsg(''); }}
                style={{ ...selStyle, width:'100%', marginTop:'4px', boxSizing:'border-box' }} />
            </label>
            <label style={{ display:'block', fontSize:'11px', fontWeight:600, color:C.mute, marginBottom:'10px' }}>データのパスワード
              <input type="text" value={pw3} onChange={e => { setPw3(e.target.value); setPwMsg(''); }}
                style={{ ...selStyle, width:'100%', marginTop:'4px', boxSizing:'border-box' }} />
            </label>
            <button onClick={async () => { const ok = await onSavePasswords(pw1.trim(), pw2.trim(), pw3.trim()); setPwMsg(ok ? '保存しました' : ''); }}
              style={{ padding:'9px 18px', borderRadius:'8px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
              パスワードを保存
            </button>
            {pwMsg && <span style={{ fontSize:'12px', color:C.ok, marginLeft:'10px' }}>{pwMsg}</span>}
          </div>
        )}
      </div>

      <div style={{ position:'sticky', bottom:'10px', display:'flex', gap:'8px', alignItems:'center' }}>
        <button onClick={() => onSave(draft)} disabled={!dirty || saving}
          style={{ flex:1, padding:'13px 20px', borderRadius:'10px', border:'none',
            background: dirty ? C.text : '#D8D2C6', color:'#FFF', fontSize:'13px', fontWeight:700,
            cursor: dirty ? 'pointer' : 'default' }}>
          {saving ? '保存中…' : dirty ? '変更を保存する' : '保存済み'}
        </button>
        {dirty && (
          <button onClick={() => setDraft(JSON.parse(JSON.stringify(people)))}
            style={{ padding:'13px 18px', borderRadius:'10px', border:`1px solid ${C.line}`, background:'#FFF', color:C.mute, fontSize:'13px', fontWeight:600, cursor:'pointer' }}>
            元に戻す
          </button>
        )}
      </div>
    </>
  );
}

// ─── データ（パスワードあり）─────────────────────────────────────
function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }
function median(ns) {
  if (!ns.length) return null;
  const v = [...ns].sort((a,b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m-1] + v[m]) / 2);
}

function StatsView({ people, results }) {
  const [kindMode, setKindMode] = useState('all');
  const [store, setStore] = useState('*');
  const stores = people.stores || [];
  const all = [...(people.members || []), ...(people.newgrads || [])];
  const storeOf = id => (all.find(m => m.id === id) || {}).store;

  const scoped = results.filter(r =>
    (kindMode === 'all' || r.mode === kindMode) &&
    (store === '*' || (r.store || storeOf(r.staffId) || '') === store));

  // 人ごとにまとめる
  const byPerson = {};
  scoped.forEach(r => {
    const k = r.staffId || r.staffName;
    (byPerson[k] = byPerson[k] || { name:r.staffName, list:[] }).list.push(r);
  });
  const persons = Object.values(byPerson);
  persons.forEach(p => p.list.sort((a,b) => (a.date||'').localeCompare(b.date||'')));

  // 合格までにかかった日数（初回を受けた日 → はじめて合格した日）
  const passed = [], notYet = [];
  persons.forEach(p => {
    const first = p.list[0];
    const hit = p.list.find(r => r.pass);
    if (hit) passed.push({ name:p.name, first:first.date, at:hit.date, tries:p.list.indexOf(hit) + 1,
      days: daysBetween(first.date, hit.date), total:hit.total, kind:hit.kind, scorer:hit.scorer });
    else {
      const best = p.list.reduce((m,x) => (x.total||0) > (m.total||0) ? x : m, p.list[0]);
      notYet.push({ name:p.name, tries:p.list.length, best:best.total, kind:best.kind, scorer:best.scorer, at:best.date });
    }
  });
  passed.sort((a,b) => a.days - b.days);

  const dayList  = passed.map(x => x.days);
  const tryList  = passed.map(x => x.tries);
  const avgDays  = dayList.length ? Math.round(dayList.reduce((a,b) => a+b, 0) / dayList.length) : null;
  const avgTries = tryList.length ? (tryList.reduce((a,b) => a+b, 0) / tryList.length).toFixed(1) : null;
  const avgScore = scoped.length ? Math.round(scoped.reduce((n,r) => n + (r.total||0), 0) / scoped.length) : null;
  const rate = scoped.length ? Math.round(scoped.filter(r => r.pass).length / scoped.length * 100) : null;

  // 採点者ごと（合格・不合格の両方を含む）
  const scorerMap = {};
  scoped.forEach(r => {
    const k = r.scorer || '―';
    const x = scorerMap[k] = scorerMap[k] || { name:k, n:0, pass:0, fail:0, short:0, long:0, sum:0 };
    x.n++; x.sum += (r.total || 0);
    if (r.pass) x.pass++; else x.fail++;
    if (r.kind === 'short') x.short++; else if (r.kind === 'long') x.long++;
  });
  const byScorer = Object.values(scorerMap)
    .map(x => ({ ...x, avg: Math.round(x.sum / x.n) }))
    .sort((a,b) => b.n - a.n || b.avg - a.avg);

  // セクション別・項目別の平均
  const secAvg = SECTIONS.map(sec => {
    const vals = scoped.map(r => sectionTotal(r.scores || {}, sec.key));
    const avg = vals.length ? vals.reduce((a,b) => a+b, 0) / vals.length : 0;
    return { name:sec.name, avg, max:SECTION_MAX[sec.key], pct: vals.length ? avg / SECTION_MAX[sec.key] * 100 : 0 };
  });
  const itemAvg = ALL_ITEMS.map(it => {
    const vals = scoped.map(r => (r.scores || {})[it.id]).filter(v => typeof v === 'number');
    return { ...it, avg: vals.length ? vals.reduce((a,b) => a+b, 0) / vals.length : null, n: vals.length };
  }).filter(x => x.avg !== null).sort((a,b) => a.avg - b.avg);

  const card = { background:C.card, border:`1px solid ${C.line}`, borderRadius:'12px', padding:'14px', marginBottom:'12px' };

  return (
    <>
      <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
        <select value={kindMode} onChange={e => setKindMode(e.target.value)} style={selStyle}>
          <option value="all">両方のチェック</option>
          {Object.values(MODES).map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
        <select value={store} onChange={e => setStore(e.target.value)} style={selStyle}>
          <option value="*">すべての店舗</option>
          {stores.map(x => <option key={x} value={x}>{x}</option>)}
          <option value="">店舗なし</option>
        </select>
      </div>

      {scoped.length === 0 ? (
        <div style={{ ...card, textAlign:'center', color:C.mute, padding:'40px' }}>まだデータがありません</div>
      ) : (
      <>
        <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
          {[
            { label:'合格までの平均日数', value: avgDays === null ? '―' : `${avgDays}日` },
            { label:'中央値', value: median(dayList) === null ? '―' : `${median(dayList)}日` },
            { label:'合格までの平均回数', value: avgTries === null ? '―' : `${avgTries}回` },
            { label:'平均点', value: avgScore === null ? '―' : `${avgScore}点` },
            { label:'合格率', value: rate === null ? '―' : `${rate}%` },
          ].map(x => (
            <div key={x.label} style={{ flex:'1 1 110px', padding:'11px 12px', borderRadius:'11px', background:C.card, border:`1px solid ${C.line}` }}>
              <div style={{ fontSize:'10px', color:C.mute, fontWeight:600, lineHeight:1.5 }}>{x.label}</div>
              <div style={{ fontSize:'17px', fontWeight:700, color:C.text, marginTop:'3px' }}>{x.value}</div>
            </div>
          ))}
        </div>

        <div style={card}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'4px' }}>合格までにかかった日数</div>
          <div style={{ fontSize:'11px', color:C.mute, marginBottom:'10px', lineHeight:1.7 }}>
            はじめて受けた日から、はじめて合格した日までの日数です。1回目で合格した人は0日になります。
          </div>
          {passed.length === 0 ? <div style={{ fontSize:'12px', color:C.mute }}>まだ合格者がいません</div> : (
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead><tr style={{ background:C.soft }}>
                  {['名前','はじめて受けた日','合格した日','種類','採点者','回数','日数','点数'].map((h,i) => (
                    <th key={h} style={{ padding:'7px 10px', fontSize:'11px', fontWeight:700, color:C.mute, textAlign: i >= 5 ? 'right' : 'left', whiteSpace:'nowrap' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {passed.map(x => (
                    <tr key={x.name} style={{ borderTop:'1px solid #F2EEE5' }}>
                      <td style={{ padding:'7px 10px', fontSize:'12px', fontWeight:600, whiteSpace:'nowrap' }}>{x.name}</td>
                      <td style={{ padding:'7px 10px', fontSize:'12px', color:C.mute, whiteSpace:'nowrap' }}>{fmtDate(x.first)}</td>
                      <td style={{ padding:'7px 10px', fontSize:'12px', whiteSpace:'nowrap' }}>{fmtDate(x.at)}</td>
                      <td style={{ padding:'7px 10px', fontSize:'12px', color:C.mute, whiteSpace:'nowrap' }}>{kindLabel(x.kind)}</td>
                      <td style={{ padding:'7px 10px', fontSize:'12px', whiteSpace:'nowrap' }}>{x.scorer || '―'}</td>
                      <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right' }}>{x.tries}回</td>
                      <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', fontWeight:700 }}>{x.days}日</td>
                      <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', color:C.ok, fontWeight:700 }}>{x.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {notYet.length > 0 && (
            <div style={{ marginTop:'12px', paddingTop:'10px', borderTop:`1px solid ${C.line}`, fontSize:'11px', color:C.mute, lineHeight:1.8 }}>
              まだ合格していない人 {notYet.length}名：
              {notYet.map(x => `${x.name}（${x.tries}回・最高${x.best}点 ${kindLabel(x.kind)}・採点 ${x.scorer || '―'}）`).join('、')}
            </div>
          )}
        </div>

        <div style={card}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'4px' }}>点数をつけた人ごと</div>
          <div style={{ fontSize:'11px', color:C.mute, marginBottom:'10px', lineHeight:1.7 }}>
            合格・不合格どちらも含めた、採点した人ごとの回数と平均点です。
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr style={{ background:C.soft }}>
                {['採点者','回数','ショート','ロング','合格','不合格','平均点'].map((h,i) => (
                  <th key={h} style={{ padding:'7px 10px', fontSize:'11px', fontWeight:700, color:C.mute, textAlign: i === 0 ? 'left' : 'right', whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {byScorer.map(x => (
                  <tr key={x.name} style={{ borderTop:'1px solid #F2EEE5' }}>
                    <td style={{ padding:'7px 10px', fontSize:'12px', fontWeight:600, whiteSpace:'nowrap' }}>{x.name}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right' }}>{x.n}回</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', color:C.mute }}>{x.short}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', color:C.mute }}>{x.long}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', color:C.ok, fontWeight:700 }}>{x.pass}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', color: x.fail ? C.ng : C.mute, fontWeight: x.fail ? 700 : 500 }}>{x.fail}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', fontWeight:700 }}>{x.avg}点</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={card}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'4px' }}>すべての記録</div>
          <div style={{ fontSize:'11px', color:C.mute, marginBottom:'10px', lineHeight:1.7 }}>
            合格・不合格にかかわらず、1件ずつ残っているものすべてです。
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr style={{ background:C.soft }}>
                {['日付','名前','店舗','チェック','種類','点数','合否','採点者'].map((h,i) => (
                  <th key={h} style={{ padding:'7px 10px', fontSize:'11px', fontWeight:700, color:C.mute, textAlign: i === 5 ? 'right' : 'left', whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {[...scoped].sort((a,b) => (b.date||'').localeCompare(a.date||'')).map(r => (
                  <tr key={r.id} style={{ borderTop:'1px solid #F2EEE5' }}>
                    <td style={{ padding:'7px 10px', fontSize:'12px', whiteSpace:'nowrap' }}>{fmtDate(r.date)}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', fontWeight:600, whiteSpace:'nowrap' }}>{r.staffName}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', color:C.mute, whiteSpace:'nowrap' }}>{r.store || '―'}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', color:C.mute, whiteSpace:'nowrap' }}>{MODES[r.mode]?.label.replace('チェック','') || '―'}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', color:C.mute, whiteSpace:'nowrap' }}>{kindLabel(r.kind)}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', textAlign:'right', fontWeight:700, color: r.pass ? C.ok : C.text }}>{r.total}</td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', whiteSpace:'nowrap' }}><Badge pass={r.pass} /></td>
                    <td style={{ padding:'7px 10px', fontSize:'12px', whiteSpace:'nowrap' }}>{r.scorer || '―'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={card}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'10px' }}>セクション別の平均</div>
          {secAvg.map(x => (
            <div key={x.name} style={{ marginBottom:'9px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:'12px', marginBottom:'3px' }}>
                <span>{x.name}</span>
                <span style={{ color:C.mute }}>{x.avg.toFixed(1)} / {x.max}（{Math.round(x.pct)}%）</span>
              </div>
              <div style={{ height:'6px', background:C.soft, borderRadius:'99px', overflow:'hidden' }}>
                <div style={{ width:`${x.pct}%`, height:'100%', background: x.pct >= 92 ? C.ok : x.pct >= 80 ? '#C9A227' : C.ng }} />
              </div>
            </div>
          ))}
        </div>

        <div style={card}>
          <div style={{ fontSize:'12px', fontWeight:700, color:C.text, marginBottom:'4px' }}>平均が低い項目 15</div>
          <div style={{ fontSize:'11px', color:C.mute, marginBottom:'10px', lineHeight:1.7 }}>
            全員の平均点が低い順です。ここが練習会で優先して詰めるところになります。
          </div>
          {itemAvg.slice(0, 15).map((x, i) => (
            <div key={x.id} style={{ display:'flex', alignItems:'center', gap:'8px', padding:'5px 0', borderTop: i === 0 ? 'none' : '1px solid #F7F4EE' }}>
              <span style={{ fontSize:'10px', color:C.mute, width:'18px', flexShrink:0 }}>{i+1}</span>
              <span style={{ flex:1, minWidth:0, fontSize:'12px', lineHeight:1.45 }}>
                {x.s && <Star size={10} fill={C.star} color={C.star} style={{ verticalAlign:'-1px', marginRight:'4px' }} />}
                {x.t}
                <span style={{ fontSize:'10px', color:C.mute, marginLeft:'8px', background:C.soft, borderRadius:'5px', padding:'1px 6px', whiteSpace:'nowrap' }}>{x.section}</span>
              </span>
              <span style={{ fontSize:'13px', fontWeight:700, flexShrink:0, color: x.avg >= 2.7 ? C.ok : x.avg >= 2.2 ? '#C9A227' : C.ng }}>
                {x.avg.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </>
      )}
    </>
  );
}

// ─── 手入力した名前はそのまま人員登録に保存する ─────────────────
function ManualNameBox({ value, setValue, onDone, where, list }) {
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!value.trim() || busy) return;
    setBusy(true);
    await onDone();
    setBusy(false);
  }
  return (
    <div style={{ marginTop:'6px' }}>
      <div style={{ display:'flex', gap:'6px' }}>
        <input value={value} onChange={e => setValue(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && go()} onBlur={go}
          placeholder="名前を入力" autoFocus
          style={{ ...selStyle, flex:1, minWidth:0, boxSizing:'border-box' }} />
        <button onClick={go} disabled={busy}
          style={{ flexShrink:0, padding:'9px 14px', borderRadius:'9px', border:'none', background:C.text, color:'#FFF', fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
          {busy ? '保存中…' : '決定'}
        </button>
      </div>
      <div style={{ fontSize:'11px', color:C.mute, marginTop:'5px', lineHeight:1.7 }}>
        入れた名前は<b style={{ color:C.text }}>{list}</b>（{where}）に自動で登録されます。
        カリキュラムに同じ名前があれば、そちらに紐づけます。
      </div>
    </div>
  );
}
