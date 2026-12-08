import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Trash2, Upload, AlertCircle, CheckCircle, Users, BookOpen, BarChart2, ChevronDown, ChevronRight } from 'lucide-react';

// ─── Firebase キー ───────────────────────────────────────────────
const DATA_KEY     = 'curriculum_v2';
const MASTER_PW_KEY   = 'curriculum_master_pw_v1';
const SCHEDULE_PW_KEY = 'curriculum_schedule_pw_v1';
const ADMIN_PW_KEY    = 'curriculum_admin_pw_v1';

// ─── 権限レベル ──────────────────────────────────────────────────
// master   : 全機能（総管理者）
// schedule : 合格マトリクス・スタッフ・カリキュラム編集+学年比較閲覧（カリキュラム管理者）
// admin    : 合格日編集不可・平均閲覧可・スタッフ管理可（管理者）
// viewer   : 合格マトリクスのみ閲覧・平均非表示

// ─── ユーティリティ ───────────────────────────────────────────────
function daysSince(from, to) {
  if (!from || !to) return null;
  return Math.round((new Date(to) - new Date(from)) / 86400000);
}
function fmtDate(ds) {
  if (!ds || ds === '◎') return ds || '―';
  const [y, m, d] = ds.split('-');
  return `${y}/${m}/${d}`;
}
function uid() { return Math.random().toString(36).slice(2, 10); }

// ─── 初期データ ───────────────────────────────────────────────────
const INIT_DATA = { curricula: [], staff: [], records: {} };

const SEED_STAFF = [{"id": "3i1140i6", "name": "池崎", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "e676athv", "name": "池田", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "kdssnvdm", "name": "岡本", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "iutcqc7q", "name": "梶原", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "46ly3qtp", "name": "鎌田", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "vyrvmev7", "name": "喜友名", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "o62rnwuv", "name": "久我", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "spdmy4qa", "name": "田村", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "rsh090vr", "name": "長山", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "xkq69r38", "name": "中原", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "qwwly7h1", "name": "祝部", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "8itq4hxo", "name": "中島(2023／8入社)", "cohort": "2023年入社", "joinDate": "2023-04-01"}, {"id": "4ur09s6s", "name": "石橋梨花", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "l2u6drha", "name": "石原まつり", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "wde1zo1q", "name": "扇本武", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "1t57hnt0", "name": "児島萌泉", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "2f54ihbg", "name": "齋藤弓希斗", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "a0vv53p3", "name": "佐藤美心", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "ofl0bgwj", "name": "須佐美悠二", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "puqcsa1q", "name": "鈴木帆乃花", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "z9lbrls8", "name": "中尾もも", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "87w1xonx", "name": "中村龍志", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "47jgrt8z", "name": "森田琴心", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "d4n5nhez", "name": "塩盛要人", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "y5biyyz4", "name": "穐山音乃", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "g02rtjgx", "name": "浅井理子", "cohort": "2024年入社", "joinDate": "2024-04-01"}, {"id": "0l27oe02", "name": "友保芽依", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "vbbo8qsx", "name": "伊木栞乃", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "49ro4h0j", "name": "三枝千尋", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "ognyqjbv", "name": "竹村まゆか", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "gebzd5kr", "name": "北村美羽", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "zwtte8om", "name": "横尾梨花", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "71i7nyuv", "name": "久部菜々子", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "mlv55ggr", "name": "大沼蘭", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "bkyy06oa", "name": "野崎結芽", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "4evbhiyl", "name": "井上詩央", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "4xfm719a", "name": "生田結愛", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "84idhdvi", "name": "森下陽菜多", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "w8dqzqoz", "name": "木村那奈", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "wokdqu62", "name": "山本彩陽", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "tg8ofq0g", "name": "黒田恵", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "ncy4alhf", "name": "西平光大", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "fe5u8utd", "name": "鵜澤想来", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "qgs7o87g", "name": "津屋さくら", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "ms1z4cur", "name": "新倉あかね", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "wifnvb2c", "name": "德元芙友", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "whbxbjeb", "name": "椎木優斗", "cohort": "2025年入社", "joinDate": "2025-04-01"}, {"id": "grfd8p82", "name": "アキヤマ ダイゴ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "tjzbd1c9", "name": "アベ ユウセイ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "jzhghgts", "name": "イデ マリコ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "ll0eo6r1", "name": "イナミ コウヘイ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "37ogl8bb", "name": "ウエキ ソラ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "8h0jmlnh", "name": "ウラタ マモル", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "a7ca8cw4", "name": "オオバヤシ リリカ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "p557nu9n", "name": "オクノ アオイ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "s7z75ldk", "name": "カトウ クルミ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "rk5bw52l", "name": "カネヤマ ショウノスケ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "r2cpqqgl", "name": "カミジョウ ミウ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "k8bd4hxq", "name": "キムラ リョウスケ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "xevozjt2", "name": "ケミ ナギサ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "8i8lwxdm", "name": "サカイ カナタ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "x5hs2e7k", "name": "サワダ コハナ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "1qyci982", "name": "ススギ リノ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "lh77xn2v", "name": "スズキ ユイナ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "xiw4pv2n", "name": "スズキ アイネ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "x29j9mid", "name": "タカベ マナカ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "7exramxk", "name": "トウドウ リコ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "0nflj2hk", "name": "トヨオカ サキ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "fgcixgfi", "name": "ナカニシ ユナ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "f5sj7j56", "name": "モリ リュウキ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "fyv86w0z", "name": "ヤマダ ルナ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "ibqgva05", "name": "ヨネモト コトネ", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "u7m9qo8w", "name": "イシハラ ミコト", "cohort": "2026年入社", "joinDate": "2026-04-01"}, {"id": "gtloc8gl", "name": "カゴヤ ライム", "cohort": "2026年入社", "joinDate": "2026-04-01"}];

// ─── 大枠カテゴリ ──────────────────────────────────
const CURR_CATEGORIES = ['アシスタント基礎技術', 'カラー技術', 'ブロー技術', 'パーマ技術', 'カット技術', 'デビュー'];

// ─── 年度カラー（2023年度起点） ──────────────────────────────────
const NENDO_COLORS = [
  { bg: '#D4EDDA', text: '#1A6B32', label: '23年度' },
  { bg: '#CCE5FF', text: '#0056B3', label: '24年度' },
  { bg: '#FFF3CD', text: '#856404', label: '25年度' },
  { bg: '#F8D7DA', text: '#721C24', label: '26年度' },
  { bg: '#E2D9F3', text: '#4A1F8C', label: '27年度' },
  { bg: '#FFDDC1', text: '#7B3000', label: '28年度' },
];
function nendoIndex(ds) {
  if (!ds || ds === '◎') return null;
  const [y, m] = ds.split('-').map(Number);
  const n = m >= 4 ? y - 2023 : y - 2024;
  return Math.max(0, n);
}
function nendoColor(ds) {
  const idx = nendoIndex(ds);
  if (idx === null) return null;
  return NENDO_COLORS[Math.min(idx, NENDO_COLORS.length - 1)];
}

// ─── コホートカラー ───────────────────────────────────────────────
const COHORT_COLORS = ['#4361EE','#E63946','#2A9D8F','#F4A300','#9D4EDD','#06A77D','#EF476F','#118AB2'];
function cohortColor(cohorts, cohort) {
  const idx = cohorts.indexOf(cohort);
  return COHORT_COLORS[idx >= 0 ? idx % COHORT_COLORS.length : 0];
}

// ─── CSV パース ──────────────────────────────────────────────────
function normalizeDate(raw) {
  if (!raw || !raw.trim()) return null;
  const s = raw.trim();
  if (s === '○' || s === '◯' || s === '◎' || s === '●' || s === '〇') return '◎';
  const n = s.replace(/\//g, '-');
  const m = n.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  const m2 = n.match(/^(\d{2})-(\d{1,2})-(\d{1,2})$/);
  if (m2) return `20${m2[1]}-${m2[2].padStart(2,'0')}-${m2[3].padStart(2,'0')}`;
  return null;
}
function parseCSVRow(line) {
  const result = []; let cur = '', inQ = false;
  for (const c of line) {
    if (c === '"') { inQ = !inQ; }
    else if (c === ',' && !inQ) { result.push(cur); cur = ''; }
    else { cur += c; }
  }
  result.push(cur);
  return result.map(s => s.trim().replace(/^"|"$/g, ''));
}
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return { error: '行数が少なすぎます' };
  const header = parseCSVRow(lines[0]);
  if (header.length < 2) return { error: '列が少なすぎます' };
  const staffNames = header.slice(1).filter(n => n.trim());
  let joinDateFromCSV = '';
  const curriculaNames = [], recordMatrix = {};
  for (let i = 1; i < lines.length; i++) {
    const row = parseCSVRow(lines[i]);
    const first = row[0]?.trim();
    if (!first) continue;
    if (first === '__joinDate__') {
      const d = normalizeDate(row[1]);
      if (d && d !== '◎') joinDateFromCSV = d;
      continue;
    }
    curriculaNames.push(first);
    staffNames.forEach((sName, si) => {
      const date = normalizeDate(row[si + 1]);
      if (date) {
        if (!recordMatrix[sName]) recordMatrix[sName] = {};
        recordMatrix[sName][first] = date;
      }
    });
  }
  return { staffNames, curriculaNames, recordMatrix, joinDateFromCSV };
}

// ─── メインコンポーネント ─────────────────────────────────────────
export default function CurriculumApp({ embedded = false, embeddedCanEdit = true, embeddedCanViewAvg = false, embeddedIsMaster = false }) {
  // 認証
  const [authLevel, setAuthLevel] = useState(null);
  const [pwInput, setPwInput]     = useState('');
  const [pwError, setPwError]     = useState('');
  const [masterPw,   setMasterPw]   = useState('1111');
  const [schedulePw, setSchedulePw] = useState('3333');
  const [adminPw,    setAdminPw]    = useState('2222');
  const [loadingAuth, setLoadingAuth] = useState(true);

  // データ
  const [data, setData]       = useState(INIT_DATA);
  const baseRef = useRef(null); // 最後にサーバーと一致していた内容（保存時の3方向マージの基準）
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);

  // UI
  const [tab, setTab]                   = useState('matrix');
  const [selectedCohort, setSelectedCohort] = useState('all');
  const [selectedCompareCategory, setSelectedCompareCategory] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [openCurrId, setOpenCurrId] = useState(null); // 学年比較で開いている項目（1つのみ）
  const [includeRetired, setIncludeRetired] = useState(true); // 学年比較に退社者を含めるか
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [editStaffName, setEditStaffName]   = useState('');
  const [editStaffDate, setEditStaffDate]   = useState('');
  const [editStaffCohort, setEditStaffCohort] = useState('');
  const [showPwForm, setShowPwForm]     = useState(false);
  const [newMasterPw, setNewMasterPw]   = useState('');
  const [newSchedulePw, setNewSchedulePw] = useState('');
  const [newAdminPw, setNewAdminPw]     = useState('');
  const [pwSaveMsg, setPwSaveMsg]       = useState('');
  const [newStaffName, setNewStaffName]   = useState('');
  const [newStaffDate, setNewStaffDate]   = useState('');
  const [newStaffCohort, setNewStaffCohort] = useState('');
  const [newCurrName, setNewCurrName]   = useState('');
  const [newCurrCategory, setNewCurrCategory] = useState(CURR_CATEGORIES[0]);
  const [draggedCurrId, setDraggedCurrId] = useState(null);
  const [openBasisEditorId, setOpenBasisEditorId] = useState(null);
  const [showScheduleLogin, setShowScheduleLogin] = useState(false);
  const [schedulePwInput, setSchedulePwInput]     = useState('');
  const [schedulePwError, setSchedulePwError]     = useState('');
  const [csvPreview, setCsvPreview]     = useState(null);
  const [csvFileName, setCsvFileName]   = useState('');
  const [csvError, setCsvError]         = useState('');
  const csvInputRef = useRef(null);

  // 権限フラグ
  const canEdit    = (authLevel === 'master' || authLevel === 'schedule') || (embedded && embeddedCanEdit);
  const canManage  = (authLevel === 'master' || authLevel === 'admin' || authLevel === 'schedule') || (embedded && embeddedIsMaster);
  const canViewAvg = (authLevel === 'master' || authLevel === 'schedule' || authLevel === 'admin') || (embedded && (embeddedCanViewAvg || embeddedCanEdit));
  const isMaster   = authLevel === 'master' || (embedded && embeddedIsMaster && !authLevel);

  // ── PW読み込み
  const CURR_AUTH_KEY = 'curriculum_auth_session';

  useEffect(() => {
    (async () => {
      // embedded時もFirebaseからPWを読み込む
      try { const r = await window.storage.get(MASTER_PW_KEY);   if (r) setMasterPw(r.value); } catch {}
      try { const r = await window.storage.get(SCHEDULE_PW_KEY); if (r) setSchedulePw(r.value); } catch {}
      try { const r = await window.storage.get(ADMIN_PW_KEY);    if (r) setAdminPw(r.value); } catch {}
      if (embedded) {
        const saved = sessionStorage.getItem(CURR_AUTH_KEY);
        if (saved) setAuthLevel(saved);
      }
      setLoadingAuth(false);
    })();
  }, [embedded]);

  // ── データ読み込み
  const [dataLoadError, setDataLoadError] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get(DATA_KEY);
        if (r) {
          const parsed = JSON.parse(r.value);
          if (!parsed.staff || parsed.staff.length === 0) {
            const seeded = { ...parsed, staff: SEED_STAFF };
            await window.storage.set(DATA_KEY, JSON.stringify(seeded));
            baseRef.current = seeded; setData(seeded);
          } else { baseRef.current = parsed; setData(parsed); }
        } else {
          const init = { ...INIT_DATA, staff: SEED_STAFF };
          await window.storage.set(DATA_KEY, JSON.stringify(init));
          setData(init);
        }
      } catch (e) {
        if (e && e.message === 'not found') {
          // Firebase側で「キーが存在しない」と明確に確認できた場合のみ初回とみなす
          const init = { ...INIT_DATA, staff: SEED_STAFF };
          try { await window.storage.set(DATA_KEY, JSON.stringify(init)); } catch {}
          setData(init);
        } else {
          // 読み込み自体が失敗（ネットワーク・権限エラー等）。
          // 空データを表示・保存すると既存データを消しかねないため、エラー状態にして編集不可にする。
          setDataLoadError(true);
        }
      }
      setLoading(false);
    })();
  }, []);

  // ── 保存
  // curriculum_v2 は JSON 文字列1本なので、画面に読み込んだ内容をそのまま書き戻すと、
  // 読み込んでから保存するまでの間に他から入った書き込み（シフトStep5の合否など）を
  // 丸ごと消してしまう。そこで保存直前にサーバーを読み直し、
  // 「この画面で変えた分だけ」を最新の内容に重ねる。
  // 2階層のマップ（records / sources / categoryStartDates）の差分を remote に適用する
  function applyMapDiff(remote, base, next, key) {
    const b = (base || {})[key] || {}, n = (next || {})[key] || {};
    const out = { ...((remote || {})[key] || {}) };
    const outer = new Set([...Object.keys(b), ...Object.keys(n)]);
    outer.forEach(id => {
      const bi = b[id] || {}, ni = n[id] || {};
      const inner = new Set([...Object.keys(bi), ...Object.keys(ni)]);
      let cur = { ...(out[id] || {}) };
      let touched = false;
      inner.forEach(k => {
        if (bi[k] === ni[k]) return;          // この画面では変えていない
        touched = true;
        if (ni[k] === undefined) delete cur[k];
        else cur[k] = ni[k];
      });
      if (touched) {
        if (Object.keys(cur).length) out[id] = cur;
        else delete out[id];
      }
    });
    return out;
  }

  function mergeOnto(remote, base, next) {
    if (!remote || !base) return next;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const merged = { ...remote };
    ['records', 'sources', 'categoryStartDates', 'cohortScope'].forEach(k => {
      merged[k] = applyMapDiff(remote, base, next, k);
    });
    // 配列（スタッフ・カリキュラム）は編集するのが実質1人なので、変更があれば丸ごと採用する
    ['staff', 'curricula'].forEach(k => {
      if (!same(base[k], next[k])) merged[k] = next[k];
    });
    // それ以外のキーも、この画面で変えていれば採用する
    Object.keys(next).forEach(k => {
      if (['records','sources','categoryStartDates','cohortScope','staff','curricula'].indexOf(k) >= 0) return;
      if (!same(base[k], next[k])) merged[k] = next[k];
    });
    return merged;
  }

  const persist = useCallback(async (next) => {
    setSaving(true);
    try {
      let remote = null;
      try {
        const r = await window.storage.get(DATA_KEY);
        remote = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
      } catch (e) { /* 読めなければ素直に書く */ }
      const merged = mergeOnto(remote, baseRef.current, next);
      await window.storage.set(DATA_KEY, JSON.stringify(merged));
      baseRef.current = merged;
      if (JSON.stringify(merged) !== JSON.stringify(next)) setData(merged);
    } catch (e) {}
    setSaving(false);
  }, []);
  function update(fn) {
    setData(prev => { const next = fn(prev); persist(next); return next; });
  }

  // ── 学年によってカリキュラムが違う項目。当時その項目が無かった期は「対象外」。
  //    data.cohortScope = { カリキュラムID: ['2023年入社', ...] } ＝ その期は対象外
  function excludedCohorts(currId) {
    const v = (data.cohortScope || {})[currId];
    return Array.isArray(v) ? v : [];
  }
  function outOfScope(staff, currId) {
    return excludedCohorts(currId).indexOf(staff.cohort) >= 0;
  }

  // ── 本人が入れた日付の印（sources）
  // 'self' … 本人がノートを見て入れた日付。学年比較にも使うが、見分けられるよう印を残す
  function sourceOf(staffId, currId) {
    return ((data.sources || {})[staffId] || {})[currId] || null;
  }

  // ── 認証
  function login() {
    let level = null;
    if (pwInput === masterPw)        level = 'master';
    else if (pwInput === schedulePw) level = 'schedule';
    else if (pwInput === adminPw)    level = 'admin';
    if (level) {
      setAuthLevel(level);
      if (embedded) sessionStorage.setItem(CURR_AUTH_KEY, level);
      setPwError('');
    } else {
      setPwError('パスワードが違います');
    }
  }

  function logout() {
    setAuthLevel(null);
    if (embedded) sessionStorage.removeItem(CURR_AUTH_KEY);
  }

  // ── PW更新
  // 保存してから読み直し、サーバーに入ったことを確かめたものだけ画面に反映する。
  // （以前は先に画面だけ切り替えていたため、保存に失敗しても設定できたように見えていた）
  async function savePw() {
    const jobs = [
      ['総管理者PW',           MASTER_PW_KEY,   newMasterPw.trim(),   setMasterPw,   setNewMasterPw],
      ['カリキュラム管理者PW', SCHEDULE_PW_KEY, newSchedulePw.trim(), setSchedulePw, setNewSchedulePw],
      ['管理者PW',             ADMIN_PW_KEY,    newAdminPw.trim(),    setAdminPw,    setNewAdminPw],
    ].filter(j => j[2]);
    if (jobs.length === 0) { setPwSaveMsg('変更するパスワードを入力してください'); return; }
    setPwSaveMsg('保存中…');
    const ok = [], ng = [];
    for (const [label, key, value, setCur, setInput] of jobs) {
      try {
        await window.storage.set(key, value);
        const r = await window.storage.get(key);
        if (r.value !== value) throw new Error('mismatch');
        setCur(value); setInput(''); ok.push(label);
      } catch (e) {
        console.error(label + 'の保存に失敗しました', e);
        ng.push(label);
      }
    }
    if (ng.length === 0) {
      setPwSaveMsg('');
      setShowPwForm(false);
      alert(ok.join('・') + 'を保存しました。');
    } else {
      setPwSaveMsg((ok.length ? ok.join('・') + 'は保存しました。' : '') +
        ng.join('・') + 'は保存できませんでした。通信を確認してもう一度押してください。');
    }
  }

  // ── コホート一覧
  const cohorts = [...new Set(data.staff.map(s => s.cohort).filter(Boolean))].sort();
  const displayedStaff = selectedCohort === 'all' ? data.staff : data.staff.filter(s => s.cohort === selectedCohort);
  const displayedCurricula = selectedCategory === 'all' ? data.curricula : data.curricula.filter(c => c.category === selectedCategory);

  // ── 在籍 / 退社の振り分け（合格記録は消さず、表示位置だけ分ける）
  const activeStaff  = displayedStaff.filter(s => !s.retired);
  const retiredStaff = displayedStaff.filter(s => s.retired);
  const orderedStaff = [...activeStaff, ...retiredStaff];

  // ── スタッフ操作
  function addStaff() {
    if (!newStaffName.trim()) return;
    update(d => ({ ...d, staff: [...d.staff, { id: uid(), name: newStaffName.trim(), joinDate: newStaffDate, cohort: newStaffCohort.trim() || '未設定' }] }));
    setNewStaffName(''); setNewStaffDate(''); setNewStaffCohort('');
  }
  function removeStaff(id) {
    const s = data.staff.find(s => s.id === id);
    if (!window.confirm(`「${s?.name}」を削除しますか？\n\nこのスタッフの合格記録も全て削除され、学年比較の集計からも消えます。\n\n退社した人はこのボタンではなく「退社にする」を使ってください。データを残したまま一覧の下に移動できます。`)) return;
    update(d => { const records = { ...d.records }; delete records[id]; return { ...d, staff: d.staff.filter(s => s.id !== id), records }; });
  }
  // 退社にする：合格記録は一切消さず、staffにフラグを立てるだけ
  function retireStaff(id) {
    const s = data.staff.find(s => s.id === id);
    if (!window.confirm(`「${s?.name}」を退社にしますか？\n\n合格記録はそのまま残り、一覧の「── 退社 ──」より下に移動します。いつでも在籍に戻せます。`)) return;
    const today = new Date().toISOString().slice(0, 10);
    update(d => ({ ...d, staff: d.staff.map(x => x.id === id ? { ...x, retired: true, retiredAt: x.retiredAt || today } : x) }));
    setEditingStaffId(null);
  }
  function unretireStaff(id) {
    update(d => ({ ...d, staff: d.staff.map(x => x.id === id ? { ...x, retired: false } : x) }));
    setEditingStaffId(null);
  }
  function startEditStaff(s) { setEditingStaffId(s.id); setEditStaffName(s.name); setEditStaffDate(s.joinDate || ''); setEditStaffCohort(s.cohort || ''); }
  function saveEditStaff() {
    if (!editStaffName.trim()) return;
    update(d => ({ ...d, staff: d.staff.map(s => s.id === editingStaffId ? { ...s, name: editStaffName.trim(), joinDate: editStaffDate, cohort: editStaffCohort.trim() || '未設定' } : s) }));
    setEditingStaffId(null);
  }

  // ── カリキュラム操作
  function addCurr() {
    if (!newCurrName.trim()) return;
    update(d => ({ ...d, curricula: [...d.curricula, { id: uid(), name: newCurrName.trim(), category: newCurrCategory }] }));
    setNewCurrName('');
  }
  function setCurrCategory(id, category) {
    update(d => ({ ...d, curricula: d.curricula.map(c => c.id === id ? { ...c, category } : c) }));
  }
  function setCurrStartBasis(id, basisIds) {
    update(d => ({ ...d, curricula: d.curricula.map(c => c.id === id ? { ...c, startBasisIds: basisIds } : c) }));
  }
  function setCategoryStartDate(staffId, category, dateStr) {
    update(d => {
      const all = { ...(d.categoryStartDates || {}) };
      const forStaff = { ...(all[staffId] || {}) };
      if (dateStr) forStaff[category] = dateStr; else delete forStaff[category];
      all[staffId] = forStaff;
      return { ...d, categoryStartDates: all };
    });
  }

  // 起算日の一括セットアップ（アシスタント基礎技術・パーマの依存関係を名前照合で設定）
  const [setupReport, setSetupReport] = useState(null);
  function runStartBasisSetup() {
    const byName = name => data.curricula.find(c => c.name === name);
    const { groups: allGroups } = buildCurrGroups(data.curricula);
    // 名前から起算元の参照値を解決する。単品項目ならそのid、グループ名（例：ブリーチ人頭）なら "group:プレフィックス"
    function resolveRef(name) {
      const item = byName(name);
      if (item) return { ref: item.id, ok: true };
      if (allGroups[name]) return { ref: `group:${name}`, ok: true };
      return { ref: null, ok: false };
    }

    const joinItems = ['クロスチェンジ', '炭酸泉', 'スチーマー', 'ハンドドライショート', 'ハンドドライロング', 'ショートシャンプー', 'マッサージ', 'トリートメント'];
    const chains = [
      ['ロングシャンプー', 'ショートシャンプー'],
      ['カラーシャンプー', 'ロングシャンプー'],
      ['グレーシャンプー', 'ロングシャンプー'],
      ['酸熱流し', 'ロングシャンプー'],
      ['STP/DP流し', 'ロングシャンプー'],
      ['マニキュア流し', 'ロングシャンプー'],
      ['ブリーチ流し', 'ロングシャンプー'],
      ['ヘッドスパ', 'ロングシャンプー'],
      ['液塗布ショート', 'ロングシャンプー'],
      ['液塗布ロング', '液塗布ショート'],
      // パーマ：ストレート系はブリーチ人頭終了時から連鎖
      ['ストレート塗布', 'ブリーチ人頭'],
      ['ストレートアイロン', 'ストレート塗布'],
      ['ストレート人頭', 'ストレートアイロン'],
      // パーマ：ウィッグ系は癖毛人頭終了時から連鎖
      ['パーパスウィッグ', '癖毛人頭'],
      ['リーゼントウィッグ', 'パーパスウィッグ'],
      ['スパイラルウィッグ', 'リーゼントウィッグ'],
      ['ウィッグデザイン', 'スパイラルウィッグ'],
    ];
    const wigChildren = ['ミディアム、ロング人頭', 'ボブ人頭', 'ショート人頭', 'メンズ人頭', 'デジパー人頭'];

    const found = [], notFound = [];
    const updates = {}; // id -> startBasisIds（単品項目のみ設定可能。id側は必ず単品項目）

    joinItems.forEach(name => {
      const item = byName(name);
      if (item) { updates[item.id] = ['__join__']; found.push(name); } else notFound.push(name);
    });
    chains.forEach(([name, prereqName]) => {
      const item = byName(name);
      const prereq = resolveRef(prereqName);
      if (item && prereq.ok) { updates[item.id] = [prereq.ref]; found.push(`${name}←${prereqName}`); }
      else notFound.push(`${name}←${prereqName}`);
    });
    const wigDesign = byName('ウィッグデザイン');
    if (wigDesign) {
      wigChildren.forEach(name => {
        const item = byName(name);
        if (item) { updates[item.id] = [wigDesign.id]; found.push(`${name}←ウィッグデザイン`); } else notFound.push(name);
      });
    } else {
      notFound.push('ウィッグデザイン（見つからないため人頭系5項目も未設定）');
    }
    const freeStyle = byName('フリースタイル');
    const wigChildIds = wigChildren.map(byName).filter(Boolean).map(i => i.id);
    if (freeStyle && wigChildIds.length === wigChildren.length) {
      updates[freeStyle.id] = wigChildIds;
      found.push('フリースタイル←人頭5項目の合流');
    } else if (freeStyle) {
      notFound.push('フリースタイル（人頭5項目が揃っていないため未設定）');
    } else {
      notFound.push('フリースタイル');
    }

    if (Object.keys(updates).length > 0) {
      update(d => ({ ...d, curricula: d.curricula.map(c => updates[c.id] ? { ...c, startBasisIds: updates[c.id] } : c) }));
    }
    setSetupReport({ found, notFound });
  }
  function handleCurrDragStart(id) {
    setDraggedCurrId(id);
  }
  function handleCurrDragOver(e, overId) {
    e.preventDefault();
    if (!draggedCurrId || draggedCurrId === overId) return;
    const fromIdx = data.curricula.findIndex(c => c.id === draggedCurrId);
    const toIdx = data.curricula.findIndex(c => c.id === overId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...data.curricula];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setData(prev => ({ ...prev, curricula: next }));
  }
  function handleCurrDragEnd() {
    if (draggedCurrId) persist(data);
    setDraggedCurrId(null);
  }
  function removeCurr(id) {
    if (!window.confirm('このカリキュラムを削除しますか？全スタッフの合格記録も削除されます。')) return;
    update(d => {
      const records = {};
      Object.entries(d.records).forEach(([sid, rec]) => { const r = { ...rec }; delete r[id]; records[sid] = r; });
      return { ...d, curricula: d.curricula.filter(c => c.id !== id), records };
    });
  }
  function moveCurr(id, dir) {
    update(d => {
      const arr = [...d.curricula];
      const idx = arr.findIndex(c => c.id === id);
      if (idx < 0) return d;
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= arr.length) return d;
      [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
      return { ...d, curricula: arr };
    });
  }

  // ── 合格記録
  function setRecord(staffId, currId, val) {
    update(d => ({ ...d, records: { ...d.records, [staffId]: { ...(d.records[staffId] || {}), [currId]: val || undefined } } }));
  }

  // ── CSV
  function handleCSVFile(file) {
    if (!file) return;
    setCsvError(''); setCsvPreview(null); setCsvFileName(file.name);
    const cohort = file.name.replace(/\.csv$/i, '').replace(/\s+/g, '') || file.name.replace(/\.csv$/i, '');
    const reader = new FileReader();
    reader.onload = e => {
      const result = parseCSV(e.target.result);
      if (result.error) { setCsvError(result.error); return; }
      setCsvPreview({ ...result, cohort });
    };
    reader.readAsText(file, 'UTF-8');
  }
  function importCSV() {
    if (!csvPreview) return;
    const { staffNames, curriculaNames, recordMatrix, cohort, joinDateFromCSV } = csvPreview;
    update(d => {
      let next = { ...d, curricula: [...d.curricula], staff: [...d.staff], records: { ...d.records } };
      curriculaNames.forEach(name => { if (!next.curricula.find(c => c.name === name)) next.curricula.push({ id: uid(), name }); });
      staffNames.forEach(name => { if (!next.staff.find(s => s.name === name)) next.staff.push({ id: uid(), name, joinDate: joinDateFromCSV || '', cohort }); });
      staffNames.forEach(sName => {
        const staff = next.staff.find(s => s.name === sName); if (!staff) return;
        const existing = { ...(next.records[staff.id] || {}) };
        Object.entries(recordMatrix[sName] || {}).forEach(([currName, date]) => {
          const curr = next.curricula.find(c => c.name === currName);
          if (curr) existing[curr.id] = date;
        });
        next.records = { ...next.records, [staff.id]: existing };
      });
      return next;
    });
    setCsvPreview(null); setCsvFileName('');
  }

  // ── 学年比較：日数計算の起点となるカテゴリ（先頭項目はカテゴリスタート日 or 入社日）
  const CATEGORIES_WITH_START = ['カラー技術', 'ブロー技術', 'カット技術'];

  // 学年比較の起算日。入社日（カテゴリスタート日があればそれ）に固定する。
  //
  // 以前は「同カテゴリで1個前の項目の合格日」または startBasisIds で指定した項目を
  // 起点にしていた。しかし実際には、カリキュラムを順番どおりに進める人がほとんどおらず
  // （順序の逆転が335箇所・65人中64人）、前の項目をまだ取っていない／後で取った人が
  // 構造的に負の日数になっていた。学年比較は代ごとの速さを並べて比べる画面なので、
  // 全員を同じ起点（入社日）で測るほうが比較として正しい。画面の説明文も
  // 「入社日から合格日までの日数で比較」と書いてあり、計算がそれに追いついた形。
  //
  // 入社前に合格した項目（2026年度のクロスチェンジなど）は負の日数になるが、
  // これは入社前研修で取ったという事実を表しているので、そのまま表示する。
  function getItemStartDate(staff, item) {
    if (CATEGORIES_WITH_START.includes(item.category)) {
      const cs = (data.categoryStartDates?.[staff.id] || {})[item.category];
      if (cs) return cs;
    }
    return staff.joinDate || null;
  }

  // 学年比較：起算日から合格日までの日数。item未指定（グループ集計時）はカテゴリスタート日 or 入社日を使う
  function calcDays(staff, dateStr, item) {
    if (!dateStr || dateStr === '◎') return null;
    let base;
    if (item) {
      base = getItemStartDate(staff, item);
    } else {
      base = staff.joinDate || null;
    }
    if (!base) return null;
    return daysSince(base, dateStr);
  }

  // 学年比較の開閉（1つだけ開く）
  function toggleCurr(id) {
    setOpenCurrId(prev => prev === id ? null : id);
  }

  // 大項目グループ化：「中ロール人頭1」→ prefix「中ロール人頭」、suffix 1
  // 「ブリーチ人頭（リタッチ1）」のような括弧形式も同様にグループ扱いする
  function parseCurrName(name) {
    const m1 = name.match(/^(.+?)(\d+)$/);
    if (m1) return { prefix: m1[1].trim(), num: parseInt(m1[2]), isGroupItem: true };
    // パターン2: 末尾が（サブラベル）形式かつ、prefixが「人頭」で終わる項目のみグループ扱い
    // 例: 「ブリーチ人頭（リタッチ1）」→ グループ化対象／「ブリーチウィッグ（リタッチ1）」→ 対象外（個別項目のまま）
    const m2 = name.match(/^(.+?)[（(].+[）)]$/);
    if (m2 && m2[1].trim().endsWith('人頭')) return { prefix: m2[1].trim(), num: null, isGroupItem: true };
    return { prefix: name, num: null, isGroupItem: false };
  }

  // カリキュラムを大項目でグループ化
  function buildCurrGroups(curricula) {
    const groups = {}; // prefix → [{ id, name, num }]
    const order = [];
    curricula.forEach(c => {
      const { prefix, num, isGroupItem } = parseCurrName(c.name);
      if (isGroupItem) {
        if (!groups[prefix]) { groups[prefix] = []; order.push({ type: 'group', prefix }); }
        groups[prefix].push({ ...c, num });
      } else {
        order.push({ type: 'single', curr: c });
      }
    });
    return { groups, order };
  }

  // ─── ローディング
  if (dataLoadError) return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height: embedded ? '200px' : '100vh', gap:'12px', padding:'0 20px', textAlign:'center' }}>
      <div style={{ color:'#C23B3B', fontWeight:700, fontSize:'14px' }}>カリキュラムデータの読み込みに失敗しました</div>
      <div style={{ color:'#8A8378', fontSize:'12px' }}>既存データを保護するため、空のデータは表示していません。編集はできません。</div>
      <button onClick={() => window.location.reload()} style={{ padding:'8px 16px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>再読み込みする</button>
    </div>
  );
  if (loadingAuth || loading) return <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height: embedded ? '200px' : '100vh', color:'#9C9486', fontSize:'13px' }}>読み込み中…</div>;

  // ─── ログイン画面（embeddedの場合はスキップ）
  if (!authLevel && !embedded) return (
    <div style={{ background:'#FAF8F4', minHeight: embedded ? 'auto' : '100vh', display:'flex', alignItems:'center', justifyContent:'center', padding:'24px' }}>
      <div style={{ background:'#FFFFFF', borderRadius:'16px', padding:'28px 24px', width:'100%', maxWidth:'360px', border:'1px solid #EEE9DE' }}>
        <div style={{ fontSize: embedded ? '15px' : '22px', fontWeight:800, color:'#1F1C18', marginBottom:'4px' }}>カリキュラム管理</div>
        <div style={{ fontSize:'13px', color:'#9C9486', marginBottom:'16px' }}>
          {embedded ? '総管理者・カリキュラム管理者・管理者でログインできます。' : 'NORA Group'}
        </div>
        <div style={{ fontSize:'12px', color:'#8A8378', marginBottom:'6px', fontWeight:600 }}>パスワード</div>
        <input value={pwInput} onChange={e => setPwInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()}
          type="password" placeholder="パスワードを入力"
          style={{ width:'100%', padding:'11px 14px', borderRadius:'10px', border:'1px solid #E2DCCC', fontSize:'14px', boxSizing:'border-box', marginBottom:'8px' }} />
        {pwError && <div style={{ fontSize:'12px', color:'#E63946', marginBottom:'8px' }}>{pwError}</div>}
        <button onClick={login} style={{ width:'100%', padding:'12px', borderRadius:'10px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'14px', fontWeight:700, cursor:'pointer', marginBottom:'12px' }}>ログイン</button>
        <button onClick={() => { setAuthLevel('viewer'); if (embedded) sessionStorage.setItem(CURR_AUTH_KEY, 'viewer'); }} style={{ width:'100%', padding:'12px', borderRadius:'10px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', fontSize:'13px', fontWeight:600, cursor:'pointer' }}>閲覧のみで入る</button>
      </div>
    </div>
  );

  const authLabel = { master:'総管理者', schedule:'カリキュラム管理者', admin:'管理者', viewer:'閲覧' }[authLevel] || '';

  // ─── メイン画面
  return (
    <div style={{ minHeight:'100vh', background:'#FAF8F4' }}>
      {!embedded && (
        <div style={{ background:'#FFFFFF', borderBottom:'1px solid #EEE9DE', padding:'0 16px', position:'sticky', top:0, zIndex:10 }}>
          <div style={{ maxWidth:'900px', margin:'0 auto', display:'flex', alignItems:'center', justifyContent:'space-between', height:'52px' }}>
            <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
              <span style={{ fontSize:'15px', fontWeight:800, color:'#1F1C18' }}>カリキュラム管理</span>
              <span style={{ fontSize:'11px', color:'#B0A99A', background:'#F3F1EC', padding:'3px 8px', borderRadius:'999px' }}>{authLabel}</span>
              {saving && <span style={{ fontSize:'11px', color:'#9C9486' }}>保存中…</span>}
            </div>
            <div style={{ display:'flex', gap:'6px' }}>
              {isMaster && <button onClick={() => setShowPwForm(v => !v)} style={{ fontSize:'11px', padding:'5px 10px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', cursor:'pointer' }}>PW設定</button>}
              <button onClick={logout} style={{ fontSize:'11px', padding:'5px 10px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', cursor:'pointer' }}>ログアウト</button>
            </div>
          </div>
          <div style={{ maxWidth:'900px', margin:'0 auto', display:'flex' }}>
            {[
              { key:'matrix', label:'合格マトリクス', icon:<BookOpen size={13}/> },
              { key:'compare', label:'学年比較', icon:<BarChart2 size={13}/> },
              { key:'staff', label:'スタッフ', icon:<Users size={13}/> },
              { key:'curriculum', label:'カリキュラム', icon:<BookOpen size={13}/> },
            ].map(t => (
              <button key={t.key} onClick={() => setTab(t.key)}
                style={{ display:'flex', alignItems:'center', gap:'5px', padding:'10px 14px', border:'none', borderBottom: tab===t.key ? '2px solid #2B2823' : '2px solid transparent', background:'transparent', fontSize:'12px', fontWeight: tab===t.key ? 700 : 500, color: tab===t.key ? '#2B2823' : '#9C9486', cursor:'pointer' }}>
                {t.icon}{t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PW設定 */}
      {showPwForm && (
        <div style={{ background:'#FFFDF9', borderBottom:'1px solid #EEE9DE', padding:'14px 16px' }}>
          <div style={{ maxWidth:'900px', margin:'0 auto', display:'flex', gap:'12px', flexWrap:'wrap', alignItems:'flex-end' }}>
            {[['総管理者PW', newMasterPw, setNewMasterPw], ['カリキュラム管理者PW', newSchedulePw, setNewSchedulePw], ['管理者PW', newAdminPw, setNewAdminPw]].map(([label, val, setter]) => (
              <div key={label}>
                <div style={{ fontSize:'11px', color:'#8A8378', marginBottom:'4px' }}>{label}（新）</div>
                <input value={val} onChange={e => setter(e.target.value)} type="password" placeholder="空欄=変更なし"
                  style={{ padding:'8px 10px', borderRadius:'8px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
              </div>
            ))}
            <button onClick={savePw} style={{ padding:'8px 16px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>保存</button>
            <button onClick={() => { setShowPwForm(false); setPwSaveMsg(''); }} style={{ padding:'8px 14px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', fontSize:'12px', cursor:'pointer' }}>キャンセル</button>
          </div>
          {pwSaveMsg && (
            <div style={{ maxWidth:'900px', margin:'8px auto 0', fontSize:'12px', fontWeight:600, color: pwSaveMsg === '保存中…' ? '#8A8378' : '#B4452F' }}>{pwSaveMsg}</div>
          )}
        </div>
      )}

      <div style={{ maxWidth:'900px', margin:'0 auto', padding:'20px 16px' }}>
        {/* 埋め込み時タブ */}
        {embedded && (
          <div style={{ marginBottom:'16px' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'8px' }}>
              <span style={{ fontSize:'11px', color:'#B0A99A', background:'#F3F1EC', padding:'3px 8px', borderRadius:'999px' }}>{authLabel || '閲覧'}</span>
              <div style={{ display:'flex', gap:'6px' }}>
                {isMaster && <button onClick={() => setShowPwForm(v => !v)} style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', cursor:'pointer' }}>PW設定</button>}
                <button onClick={logout} style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', cursor:'pointer' }}>ログアウト</button>
              </div>
            </div>
            <div style={{ display:'flex', gap:'4px', background:'#EFEAE0', borderRadius:'10px', padding:'4px' }}>
              {[
                { key:'matrix', label:'合格マトリクス' },
                { key:'compare', label:'学年比較' },
                { key:'staff', label:'スタッフ' },
                { key:'curriculum', label:'カリキュラム' },
              ].map(t => (
                <button key={t.key} onClick={() => setTab(t.key)}
                  style={{ padding:'8px 14px', borderRadius:'8px', border:'none', background: tab===t.key ? '#FFFFFF' : 'transparent', fontSize:'12px', fontWeight: tab===t.key ? 700 : 500, color: tab===t.key ? '#2B2823' : '#9C9486', cursor:'pointer', boxShadow: tab===t.key ? '0 1px 4px rgba(43,40,35,0.08)' : 'none' }}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── 合格マトリクス */}
        {tab === 'matrix' && (
          <div>
            {/* カリキュラム管理者ログインバー（管理者・閲覧者のみ表示） */}
            {!canEdit && (
              <div style={{ background:'#FFFDF9', border:'1px solid #EEE9DE', borderRadius:'10px', padding:'10px 14px', marginBottom:'14px', display:'flex', alignItems:'center', gap:'10px', flexWrap:'wrap' }}>
                {showScheduleLogin ? (
                  <>
                    <span style={{ fontSize:'12px', color:'#8A8378' }}>カリキュラム管理者PW：</span>
                    <input type="password" value={schedulePwInput} onChange={e => setSchedulePwInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          if (schedulePwInput === schedulePw) { setAuthLevel('schedule'); setShowScheduleLogin(false); setSchedulePwInput(''); setSchedulePwError(''); }
                          else { setSchedulePwError('パスワードが違います'); }
                        }
                      }}
                      placeholder="パスワードを入力"
                      style={{ padding:'6px 10px', borderRadius:'8px', border:'1px solid #E2DCCC', fontSize:'13px', width:'160px' }} />
                    <button onClick={() => {
                      if (schedulePwInput === schedulePw) { setAuthLevel('schedule'); setShowScheduleLogin(false); setSchedulePwInput(''); setSchedulePwError(''); }
                      else { setSchedulePwError('パスワードが違います'); }
                    }} style={{ padding:'6px 14px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
                      ログイン
                    </button>
                    <button onClick={() => { setShowScheduleLogin(false); setSchedulePwInput(''); setSchedulePwError(''); }}
                      style={{ padding:'6px 12px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', fontSize:'12px', cursor:'pointer' }}>
                      キャンセル
                    </button>
                    {schedulePwError && <span style={{ fontSize:'12px', color:'#E63946' }}>{schedulePwError}</span>}
                  </>
                ) : (
                  <>
                    <span style={{ fontSize:'12px', color:'#9C9486' }}>合格日を編集するにはカリキュラム管理者でログインしてください</span>
                    <button onClick={() => setShowScheduleLogin(true)}
                      style={{ padding:'6px 14px', borderRadius:'8px', border:'1px solid #4361EE', background:'#FFFFFF', color:'#4361EE', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
                      カリキュラム管理者でログイン
                    </button>
                  </>
                )}
              </div>
            )}
            <div style={{ display:'flex', gap:'6px', flexWrap:'wrap', marginBottom:'8px' }}>
              {['all', ...cohorts].map(c => (
                <button key={c} onClick={() => setSelectedCohort(c)}
                  style={{ fontSize:'12px', padding:'6px 14px', borderRadius:'999px', border: selectedCohort===c ? (c==='all' ? '1px solid #2B2823' : `1px solid ${cohortColor(cohorts,c)}`) : '1px solid #EEE9DE', background: selectedCohort===c ? (c==='all' ? '#2B2823' : cohortColor(cohorts,c)) : '#FFFFFF', color: selectedCohort===c ? '#FAF8F4' : '#2B2823', cursor:'pointer', fontWeight:600 }}>
                  {c === 'all' ? '全員' : c}
                </button>
              ))}
            </div>
            <div style={{ display:'flex', gap:'6px', flexWrap:'wrap', marginBottom:'8px' }}>
              {['all', ...CURR_CATEGORIES].map(cat => (
                <button key={cat} onClick={() => setSelectedCategory(cat)}
                  style={{ fontSize:'12px', padding:'6px 14px', borderRadius:'8px', border: selectedCategory===cat ? '1px solid #4361EE' : '1px solid #EEE9DE', background: selectedCategory===cat ? '#4361EE' : '#FFFFFF', color: selectedCategory===cat ? '#FFFFFF' : '#2B2823', cursor:'pointer', fontWeight:600 }}>
                  {cat === 'all' ? '【全て】' : `【${cat}】`}
                </button>
              ))}
            </div>
            <div style={{ display:'flex', gap:'6px', flexWrap:'wrap', marginBottom:'14px', alignItems:'center' }}>
              {NENDO_COLORS.map((nc, i) => (
                <span key={i} style={{ fontSize:'11px', padding:'3px 10px', borderRadius:'999px', background: nc.bg, color: nc.text, fontWeight:700 }}>{nc.label}</span>
              ))}
              <span style={{ fontSize:'11px', padding:'3px 10px', borderRadius:'999px', background:'#FFF8DC', color:'#7B5800', fontWeight:800 }}>◎ 飛び級</span>
            </div>
            {displayedCurricula.length === 0 || displayedStaff.length === 0 ? (
              <div style={{ textAlign:'center', padding:'60px 0', color:'#B0A99A', fontSize:'13px' }}>
                {data.curricula.length === 0 ? 'まずカリキュラムを追加してください' : displayedCurricula.length === 0 ? 'このカテゴリの項目がありません' : 'スタッフがいません'}
              </div>
            ) : (
              <div style={{ overflowX:'auto', overflowY:'auto', maxHeight:'70vh' }}>
                <table style={{ borderCollapse:'collapse', minWidth:`${180 + displayedCurricula.length * 120}px` }}>
                  <thead style={{ position:'sticky', top:0, zIndex:3 }}>
                    <tr style={{ background:'#F3F1EC' }}>
                      <th style={{ padding:'10px 14px', textAlign:'left', fontSize:'12px', fontWeight:700, color:'#2B2823', borderBottom:'1px solid #EEE9DE', position:'sticky', left:0, top:0, zIndex:4, background:'#F3F1EC', minWidth:'120px' }}>スタッフ</th>
                      {selectedCategory !== 'all' && CATEGORIES_WITH_START.includes(selectedCategory) && (
                        <th style={{ padding:'10px 12px', textAlign:'center', fontSize:'11px', fontWeight:700, color:'#8A6D00', borderBottom:'1px solid #EEE9DE', minWidth:'120px', whiteSpace:'nowrap', position:'sticky', top:0, background:'#FFF8E1', zIndex:3 }}>📅 {selectedCategory} スタート日</th>
                      )}
                      {displayedCurricula.map(c => (
                        <th key={c.id} style={{ padding:'10px 12px', textAlign:'center', fontSize:'11px', fontWeight:700, color:'#2B2823', borderBottom:'1px solid #EEE9DE', minWidth:'110px', whiteSpace:'nowrap', position:'sticky', top:0, background:'#F3F1EC', zIndex:3 }}>{c.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {orderedStaff.map((s, si) => {
                      const rec = data.records[s.id] || {};
                      const color = cohortColor(cohorts, s.cohort);
                      const isRetired = !!s.retired;
                      // 退社の1人目の直前に「── 退社 ──」の区切り行を差し込む
                      const isFirstRetired = isRetired && si === activeStaff.length;
                      const rowBg = isRetired ? (si%2===0 ? '#F7F5F1' : '#F2F0EB') : (si%2===0 ? '#FFFFFF' : '#FAFAF8');
                      const totalCols = 1 + (selectedCategory !== 'all' && CATEGORIES_WITH_START.includes(selectedCategory) ? 1 : 0) + displayedCurricula.length;
                      return (
                        <React.Fragment key={s.id}>
                        {isFirstRetired && (
                          <tr>
                            <td colSpan={totalCols} style={{ padding:'8px 14px', background:'#EFEDE7', borderTop:'2px solid #D8D3C6', borderBottom:'1px solid #E2DCCC' }}>
                              <div style={{ position:'sticky', left:'14px', display:'inline-flex', alignItems:'baseline', gap:'10px', whiteSpace:'nowrap' }}>
                                <span style={{ fontSize:'11px', fontWeight:800, color:'#8A8378', letterSpacing:'0.08em' }}>── 退社 ──</span>
                                <span style={{ fontSize:'10px', color:'#B0A99A' }}>合格記録はそのまま残しています</span>
                              </div>
                            </td>
                          </tr>
                        )}
                        <tr style={{ background: rowBg, opacity: isRetired ? 0.72 : 1 }}>
                          <td style={{ padding:'10px 14px', borderBottom:'1px solid #F0EDE6', position:'sticky', left:0, background: rowBg, zIndex:1 }}>
                            <div style={{ display:'flex', alignItems:'center', gap:'7px' }}>
                              <span style={{ width:'8px', height:'8px', borderRadius:'50%', background:color, flexShrink:0 }} />
                              <div>
                                <div style={{ fontSize:'13px', fontWeight:700, color: isRetired ? '#8A8378' : '#1F1C18', display:'flex', alignItems:'center', gap:'6px' }}>
                                  {s.name}
                                  {isRetired && <span style={{ fontSize:'9px', fontWeight:700, padding:'1px 6px', borderRadius:'999px', background:'#E5E1D8', color:'#7A7266' }}>退社</span>}
                                </div>
                                <div style={{ fontSize:'10px', color:'#B0A99A' }}>
                                  {s.cohort}{isRetired && s.retiredAt ? ` ／ ${fmtDate(s.retiredAt)}退社` : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          {selectedCategory !== 'all' && CATEGORIES_WITH_START.includes(selectedCategory) && (
                            <td style={{ padding:'6px 8px', borderBottom:'1px solid #F0EDE6', textAlign:'center', background:'#FFFDF0' }}>
                              {canEdit ? (
                                <input type="date" value={(data.categoryStartDates?.[s.id] || {})[selectedCategory] || ''}
                                  onChange={e => setCategoryStartDate(s.id, selectedCategory, e.target.value || undefined)}
                                  style={{ fontSize:'11px', padding:'3px 5px', borderRadius:'6px', border:'1px solid #E9D9A0', background:'#FFFFFF', color:'#7B5800', width:'108px' }} />
                              ) : (
                                <span style={{ fontSize:'11px', color:'#7B5800' }}>{(data.categoryStartDates?.[s.id] || {})[selectedCategory] ? fmtDate((data.categoryStartDates[s.id])[selectedCategory]) : '―'}</span>
                              )}
                            </td>
                          )}
                          {displayedCurricula.map(c => {
                            const val = rec[c.id];
                            const isSkip = val === '◎';
                            const src = sourceOf(s.id, c.id);
                            const oos = outOfScope(s, c.id);
                            const nc = (!isSkip && val) ? nendoColor(val) : null;
                            // 当時のカリキュラムに無かった項目は、未記入ではなく「対象外」
                            if (oos && !val) return (
                              <td key={c.id} style={{ padding:'6px 8px', borderBottom:'1px solid #F0EDE6', textAlign:'center', background:'#F7F5F1' }}>
                                <span title={s.cohort + 'は当時のカリキュラムに無い項目です'}
                                  style={{ fontSize:'10px', color:'#B0A99A', fontWeight:700 }}>対象外</span>
                              </td>
                            );
                            return (
                              <td key={c.id} style={{ padding:'6px 8px', borderBottom:'1px solid #F0EDE6', textAlign:'center' }}>
                                {canEdit ? (
                                  <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:'3px' }}>
                                    <div style={{ display:'flex', gap:'4px', alignItems:'center' }}>
                                      <input type="date" value={(!isSkip && val) ? val : ''}
                                        onChange={e => setRecord(s.id, c.id, e.target.value || undefined)}
                                        style={{ fontSize:'11px', padding:'3px 5px', borderRadius:'6px', border: (val && !isSkip) ? `1px solid ${nc?.text}` : '1px solid #E2DCCC', background: nc ? nc.bg : '#FFFFFF', color: nc ? nc.text : '#2B2823', width:'108px', fontWeight: val ? 700 : 400 }} />
                                      {val && (
                                        <button onClick={() => setRecord(s.id, c.id, undefined)} title="クリア（記録を消去）"
                                          style={{ fontSize:'12px', padding:'3px 7px', borderRadius:'6px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#B0A99A', cursor:'pointer', fontWeight:700, lineHeight:1 }}>✕</button>
                                      )}
                                      <button onClick={() => setRecord(s.id, c.id, isSkip ? undefined : '◎')} title="飛び級合格"
                                        style={{ fontSize:'12px', padding:'3px 7px', borderRadius:'6px', border: isSkip ? '1px solid #B8860B' : '1px solid #E2DCCC', background: isSkip ? '#FFD700' : '#FFFFFF', color: isSkip ? '#7B5800' : '#B0A99A', cursor:'pointer', fontWeight: isSkip ? 800 : 400 }}>◎</button>
                                    </div>
                                    <div style={{ display:'flex', gap:'3px', alignItems:'center' }}>
                                      {val && !isSkip && nc && <span style={{ fontSize:'9px', padding:'1px 5px', borderRadius:'999px', background: nc.text, color:'#FFFFFF', fontWeight:700 }}>{nc.label}</span>}
                                      {src && <span title="本人が入れた日付" style={{ fontSize:'9px', padding:'1px 5px', borderRadius:'999px', background:'#EDF1EC', color:'#3A5C46', fontWeight:800, border:'1px solid #CBD9CF' }}>申</span>}
                                    </div>
                                  </div>
                                ) : (
                                  isSkip ? <span style={{ fontSize:'13px', padding:'3px 8px', borderRadius:'6px', background:'#FFF8DC', color:'#7B5800', fontWeight:800 }}>◎</span>
                                  : (val && nc) ? <span style={{ fontSize:'11px', padding:'3px 8px', borderRadius:'6px', background: nc.bg, color: nc.text, fontWeight:700 }}>{fmtDate(val)}{src ? '（申）' : ''}</span>
                                  : <span style={{ fontSize:'12px', color:'#D0CCC4' }}>―</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── 学年比較 */}
        {tab === 'compare' && (
          <div>
            {!canViewAvg ? (
              <div style={{ textAlign:'center', padding:'60px 0', color:'#B0A99A', fontSize:'13px' }}>この機能は管理者以上のみ閲覧できます</div>
            ) : (() => {
              const { groups, order } = buildCurrGroups(data.curricula);

              // 大項目の合格日を計算：グループ内の全小項目が埋まって（日付 or ◎）初めて判定し、
              // 日付が入っている項目の中で最新のものを採用する（全項目◎の場合は◎扱い）
              function getGroupDate(staffId, prefix) {
                const items = groups[prefix] || [];
                const records = data.records[staffId] || {};
                const vals = items.map(item => records[item.id]);
                const allFilled = vals.length > 0 && vals.every(v => !!v);
                if (!allFilled) return undefined;
                const dateVals = vals.filter(v => v !== '◎');
                if (dateVals.length === 0) return '◎';
                return dateVals.sort().slice(-1)[0];
              }

              // 項目ごとのコホートデータを計算
              // グループは小項目のどれかが対象外なら、その期ごと対象外にする
              function excludedFor(key, isGroup) {
                if (!isGroup) return excludedCohorts(key);
                const out = new Set();
                (groups[key] || []).forEach(c => excludedCohorts(c.id).forEach(x => out.add(x)));
                return [...out];
              }

              function getCohortData(key, isGroup, itemObj) {
                const result = {};
                const skip = excludedFor(key, isGroup);
                data.staff.forEach(s => {
                  if (!s.joinDate) return;
                  if (!includeRetired && s.retired) return;
                  if (skip.indexOf(s.cohort) >= 0) return;
                  const val = isGroup
                    ? getGroupDate(s.id, key)
                    : (data.records[s.id] || {})[key];
                  const days = calcDays(s, val, itemObj);
                  if (days === null) return;
                  if (!result[s.cohort]) result[s.cohort] = [];
                  result[s.cohort].push({ name: s.name, days });
                });
                return result;
              }

              // 表示アイテムを構築（大項目はグループとして、単品はそのまま）
              const items = [];
              const seenPrefixes = new Set();
              order.forEach(o => {
                if (o.type === 'group' && !seenPrefixes.has(o.prefix)) {
                  seenPrefixes.add(o.prefix);
                  const groupFirstItem = groups[o.prefix]?.[0];
                  const cohortData = getCohortData(o.prefix, true, groupFirstItem);
                  if (Object.keys(cohortData).length > 0) {
                    items.push({ key: `group:${o.prefix}`, label: o.prefix, isGroup: true, cohortData, subItems: groups[o.prefix], category: groups[o.prefix]?.[0]?.category, excluded: excludedFor(o.prefix, true) });
                  }
                } else if (o.type === 'single') {
                  const cohortData = getCohortData(o.curr.id, false, o.curr);
                  if (Object.keys(cohortData).length > 0) {
                    items.push({ key: o.curr.id, label: o.curr.name, isGroup: false, cohortData, category: o.curr.category, excluded: excludedCohorts(o.curr.id) });
                  }
                }
              });
              const displayedItems = selectedCompareCategory === 'all' ? items : items.filter(it => it.category === selectedCompareCategory);

              return (
                <>
                  <div style={{ fontSize:'12px', color:'#9C9486', marginBottom:'12px' }}>
                    入社日から合格日までの日数で比較。入社日未登録・未合格のスタッフは除外。学年によってカリキュラムが違う項目は「◯◯は対象外」と表示し、その期を集計から外している。本人が入れた日付（申）は集計に含めている。連番や括弧付きの小項目を持つ項目（デンマン人頭1〜4、ブリーチ人頭（リタッチ1）等）は大項目として扱い、全小項目が埋まった時点の最新合格日で集計。
                  </div>
                  <div style={{ display:'flex', gap:'6px', flexWrap:'wrap', marginBottom:'12px' }}>
                    {['all', ...CURR_CATEGORIES].map(cat => (
                      <button key={cat} onClick={() => setSelectedCompareCategory(cat)}
                        style={{ fontSize:'12px', padding:'6px 14px', borderRadius:'8px', border: selectedCompareCategory===cat ? '1px solid #4361EE' : '1px solid #EEE9DE', background: selectedCompareCategory===cat ? '#4361EE' : '#FFFFFF', color: selectedCompareCategory===cat ? '#FFFFFF' : '#2B2823', cursor:'pointer', fontWeight:600 }}>
                        {cat === 'all' ? '【全て】' : `【${cat}】`}
                      </button>
                    ))}
                  </div>
                  {data.staff.some(s => s.retired) && (
                    <div style={{ display:'flex', alignItems:'center', gap:'10px', flexWrap:'wrap', marginBottom:'12px', padding:'9px 12px', borderRadius:'10px', background:'#F7F5F1', border:'1px solid #EEE9DE' }}>
                      <span style={{ fontSize:'12px', color:'#8A8378' }}>
                        退社した{data.staff.filter(s => s.retired).length}名の記録
                      </span>
                      <div style={{ display:'flex', gap:'6px' }}>
                        <button onClick={() => setIncludeRetired(true)}
                          style={{ fontSize:'11px', padding:'5px 12px', borderRadius:'8px', border: includeRetired ? '1px solid #4361EE' : '1px solid #E2DCCC', background: includeRetired ? '#4361EE' : '#FFFFFF', color: includeRetired ? '#FFFFFF' : '#8A8378', cursor:'pointer', fontWeight:700 }}>
                          含める
                        </button>
                        <button onClick={() => setIncludeRetired(false)}
                          style={{ fontSize:'11px', padding:'5px 12px', borderRadius:'8px', border: !includeRetired ? '1px solid #4361EE' : '1px solid #E2DCCC', background: !includeRetired ? '#4361EE' : '#FFFFFF', color: !includeRetired ? '#FFFFFF' : '#8A8378', cursor:'pointer', fontWeight:700 }}>
                          含めない
                        </button>
                      </div>
                      <span style={{ fontSize:'10px', color:'#B0A99A' }}>
                        {includeRetired ? '在籍者と退社者の両方で集計しています' : '在籍者だけで集計しています'}
                      </span>
                    </div>
                  )}
                  <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
                    {displayedItems.map(item => {
                      const isOpen = openCurrId === item.key;
                      const allDays = Object.values(item.cohortData).flat().map(r => r.days);
                      const maxDays = Math.max(...allDays, 1);
                      return (
                        <div key={item.key} style={{ background:'#FFFFFF', borderRadius:'12px', border: isOpen ? '1px solid #4361EE' : '1px solid #EEE9DE', overflow:'hidden' }}>
                          <button onClick={() => toggleCurr(item.key)}
                            style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'11px 16px', border:'none', background: isOpen ? '#F5F8FF' : 'transparent', cursor:'pointer', textAlign:'left' }}>
                            <div style={{ display:'flex', alignItems:'center', gap:'8px' }}>
                              {item.isGroup && <span style={{ fontSize:'9px', padding:'1px 6px', borderRadius:'999px', background:'#EEF2FF', color:'#4361EE', fontWeight:700 }}>大項目</span>}
                              <span style={{ fontSize:'13px', fontWeight:700, color:'#1F1C18' }}>{item.label}</span>
                              {item.excluded && item.excluded.length > 0 && (
                                <span title="当時のカリキュラムに無かったため、この期は集計から除いています"
                                  style={{ fontSize:'9.5px', padding:'1px 7px', borderRadius:'999px', background:'#F7EFE0', color:'#8A6B2F', fontWeight:700, border:'1px solid #DCCFA8' }}>
                                  {item.excluded.map(x => x.replace('年入社','')).join('・')}は対象外
                                </span>
                              )}
                            </div>
                            <div style={{ display:'flex', alignItems:'center', gap:'6px', flexShrink:0 }}>
                              {Object.entries(item.cohortData).sort((a,b) => a[0].localeCompare(b[0])).map(([cohort, entries]) => {
                                const avg = Math.round(entries.reduce((s,e) => s+e.days,0) / entries.length);
                                const col = cohortColor(cohorts, cohort);
                                return <span key={cohort} style={{ fontSize:'10px', padding:'2px 7px', borderRadius:'999px', background: col, color:'#FFFFFF', fontWeight:700 }}>{cohort.replace('年入社','')}: {avg}日</span>;
                              })}
                              {isOpen ? <ChevronDown size={14} color="#4361EE"/> : <ChevronRight size={14} color="#9C9486"/>}
                            </div>
                          </button>
                          {isOpen && (
                            <div style={{ padding:'0 16px 14px', borderTop:'1px solid #EEF2FF' }}>
                              {Object.entries(item.cohortData).sort((a,b) => a[0].localeCompare(b[0])).map(([cohort, entries]) => {
                                const color = cohortColor(cohorts, cohort);
                                const avg = Math.round(entries.reduce((s,e) => s+e.days,0) / entries.length);
                                return (
                                  <div key={cohort} style={{ marginTop:'10px' }}>
                                    <div style={{ display:'flex', alignItems:'center', gap:'6px', marginBottom:'5px' }}>
                                      <span style={{ width:'7px', height:'7px', borderRadius:'50%', background:color }} />
                                      <span style={{ fontSize:'11px', fontWeight:700, color:'#2B2823' }}>{cohort}</span>
                                      <span style={{ fontSize:'10px', color:'#9C9486' }}>平均 {avg}日</span>
                                    </div>
                                    {entries.sort((a,b) => a.days - b.days).map((e,i) => (
                                      <div key={i} style={{ display:'flex', alignItems:'center', gap:'6px', marginBottom:'3px' }}>
                                        <span style={{ fontSize:'10px', color:'#8A8378', minWidth:'72px', textAlign:'right' }}>{e.name}</span>
                                        <div style={{ flex:1, background:'#F3F1EC', borderRadius:'3px', height:'10px' }}>
                                          <div style={{ width:`${(e.days/maxDays)*100}%`, background:color, borderRadius:'3px', height:'10px', minWidth:'3px' }} />
                                        </div>
                                        <span style={{ fontSize:'10px', color, fontWeight:700, minWidth:'36px' }}>{e.days}日</span>
                                      </div>
                                    ))}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* ── スタッフ管理 */}
        {tab === 'staff' && (
          <div style={{ maxWidth:'560px' }}>
            {canManage && (
              <div style={{ background:'#FFFFFF', borderRadius:'12px', padding:'16px', border:'1px solid #EEE9DE', marginBottom:'20px' }}>
                <div style={{ fontSize:'13px', fontWeight:700, marginBottom:'12px', color:'#1F1C18' }}>スタッフを追加</div>
                <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
                  <input value={newStaffName} onChange={e => setNewStaffName(e.target.value)} placeholder="名前（必須）" style={{ padding:'9px 12px', borderRadius:'8px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
                  <input value={newStaffCohort} onChange={e => setNewStaffCohort(e.target.value)} placeholder="入社年度（例：2024年入社）" style={{ padding:'9px 12px', borderRadius:'8px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
                  <div>
                    <div style={{ fontSize:'11px', color:'#8A8378', marginBottom:'4px' }}>入社日</div>
                    <input type="date" value={newStaffDate} onChange={e => setNewStaffDate(e.target.value)} style={{ padding:'9px 12px', borderRadius:'8px', border:'1px solid #E2DCCC', fontSize:'13px', width:'100%', boxSizing:'border-box' }} />
                  </div>
                  <button onClick={addStaff} style={{ padding:'10px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>追加</button>
                </div>
              </div>
            )}
            <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
              {data.staff.length === 0 && <div style={{ textAlign:'center', padding:'40px 0', color:'#B0A99A', fontSize:'13px' }}>スタッフがまだいません</div>}
              {cohorts.map(cohort => {
                const members = data.staff.filter(s => s.cohort === cohort && !s.retired);
                if (members.length === 0) return null;
                const color = cohortColor(cohorts, cohort);
                return (
                  <div key={cohort}>
                    <div style={{ fontSize:'11px', fontWeight:700, color, marginBottom:'6px', display:'flex', alignItems:'center', gap:'6px' }}>
                      <span style={{ width:'8px', height:'8px', borderRadius:'50%', background:color }} />{cohort}
                    </div>
                    {members.map(s => (
                      <div key={s.id} style={{ background:'#FFFFFF', borderRadius:'10px', border: editingStaffId===s.id ? '1px solid #4361EE' : '1px solid #EEE9DE', marginBottom:'6px', overflow:'hidden' }}>
                        {editingStaffId === s.id ? (
                          <div style={{ padding:'12px 14px', display:'flex', flexDirection:'column', gap:'8px' }}>
                            <input value={editStaffName} onChange={e => setEditStaffName(e.target.value)} placeholder="名前" style={{ padding:'7px 10px', borderRadius:'7px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
                            <input value={editStaffCohort} onChange={e => setEditStaffCohort(e.target.value)} placeholder="入社年度" style={{ padding:'7px 10px', borderRadius:'7px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
                            <input type="date" value={editStaffDate} onChange={e => setEditStaffDate(e.target.value)} style={{ padding:'7px 10px', borderRadius:'7px', border:'1px solid #E2DCCC', fontSize:'13px', width:'100%', boxSizing:'border-box' }} />
                            <div style={{ display:'flex', gap:'8px' }}>
                              <button onClick={saveEditStaff} style={{ flex:1, padding:'8px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>保存</button>
                              <button onClick={() => setEditingStaffId(null)} style={{ padding:'8px 14px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', fontSize:'13px', cursor:'pointer' }}>キャンセル</button>
                            </div>
                            <button onClick={() => retireStaff(s.id)} style={{ padding:'8px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#F7F5F1', color:'#8A8378', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>退社にする（記録は残ります）</button>
                          </div>
                        ) : (
                          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 14px' }}>
                            <div style={{ flex:1, cursor: canManage ? 'pointer' : 'default' }} onClick={() => canManage && startEditStaff(s)}>
                              <div style={{ fontSize:'13px', fontWeight:700, color:'#1F1C18' }}>{s.name}</div>
                              <div style={{ fontSize:'11px', color:'#B0A99A' }}>
                                入社日：{s.joinDate ? fmtDate(s.joinDate) : '未登録'}
                                {canManage && <span style={{ marginLeft:'6px', color:'#C9C2B2', fontSize:'10px' }}>タップで編集</span>}
                              </div>
                            </div>
                            {canManage && <button onClick={() => removeStaff(s.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#C2A98E', padding:'4px' }}><Trash2 size={14} /></button>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}

              {data.staff.some(s => s.retired) && (
                <div style={{ marginTop:'14px' }}>
                  <div style={{ fontSize:'11px', fontWeight:800, color:'#8A8378', letterSpacing:'0.08em', marginBottom:'6px', paddingTop:'12px', borderTop:'2px solid #E2DCCC' }}>
                    ── 退社 ──　<span style={{ fontWeight:500, letterSpacing:'normal', color:'#B0A99A' }}>合格記録は残しています</span>
                  </div>
                  {data.staff.filter(s => s.retired).map(s => (
                    <div key={s.id} style={{ background:'#F7F5F1', borderRadius:'10px', border:'1px solid #EEE9DE', marginBottom:'6px', padding:'12px 14px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px' }}>
                      <div>
                        <div style={{ fontSize:'13px', fontWeight:700, color:'#8A8378' }}>{s.name}</div>
                        <div style={{ fontSize:'11px', color:'#B0A99A' }}>
                          {s.cohort || '未設定'}　入社：{s.joinDate ? fmtDate(s.joinDate) : '未登録'}
                          {s.retiredAt ? `　退社：${fmtDate(s.retiredAt)}` : ''}
                        </div>
                      </div>
                      {canManage && (
                        <button onClick={() => unretireStaff(s.id)} style={{ padding:'7px 12px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', fontSize:'11px', fontWeight:700, cursor:'pointer', whiteSpace:'nowrap' }}>在籍に戻す</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {data.staff.filter(s => (!s.cohort || s.cohort === '未設定') && !s.retired).map(s => (
                <div key={s.id} style={{ background:'#FFFFFF', borderRadius:'10px', border: editingStaffId===s.id ? '1px solid #4361EE' : '1px solid #EEE9DE', marginBottom:'6px', overflow:'hidden' }}>
                  {editingStaffId === s.id ? (
                    <div style={{ padding:'12px 14px', display:'flex', flexDirection:'column', gap:'8px' }}>
                      <input value={editStaffName} onChange={e => setEditStaffName(e.target.value)} placeholder="名前" style={{ padding:'7px 10px', borderRadius:'7px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
                      <input value={editStaffCohort} onChange={e => setEditStaffCohort(e.target.value)} placeholder="入社年度" style={{ padding:'7px 10px', borderRadius:'7px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
                      <input type="date" value={editStaffDate} onChange={e => setEditStaffDate(e.target.value)} style={{ padding:'7px 10px', borderRadius:'7px', border:'1px solid #E2DCCC', fontSize:'13px', width:'100%', boxSizing:'border-box' }} />
                      <div style={{ display:'flex', gap:'8px' }}>
                        <button onClick={saveEditStaff} style={{ flex:1, padding:'8px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>保存</button>
                        <button onClick={() => setEditingStaffId(null)} style={{ padding:'8px 14px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', fontSize:'13px', cursor:'pointer' }}>キャンセル</button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 14px' }}>
                      <div style={{ flex:1, cursor: canManage ? 'pointer' : 'default' }} onClick={() => canManage && startEditStaff(s)}>
                        <div style={{ fontSize:'13px', fontWeight:700, color:'#1F1C18' }}>{s.name}</div>
                        <div style={{ fontSize:'11px', color:'#B0A99A' }}>
                          {s.cohort || '未設定'}・入社日：{s.joinDate ? fmtDate(s.joinDate) : '未登録'}
                          {canManage && <span style={{ marginLeft:'6px', color:'#C9C2B2', fontSize:'10px' }}>タップで編集</span>}
                        </div>
                      </div>
                      {canManage && <button onClick={() => removeStaff(s.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#C2A98E', padding:'4px' }}><Trash2 size={14} /></button>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── カリキュラム管理 */}
        {tab === 'curriculum' && (
          <div style={{ maxWidth:'560px' }}>
            {canManage && (
              <div style={{ background:'#FFFFFF', borderRadius:'12px', padding:'16px', border:'1px solid #EEE9DE', marginBottom:'20px' }}>
                <div style={{ fontSize:'13px', fontWeight:700, marginBottom:'4px', color:'#1F1C18' }}>CSVから一括インポート</div>
                <div style={{ fontSize:'11px', color:'#9C9486', marginBottom:'12px', lineHeight:1.6 }}>
                  ファイル名が入社年度として設定されます（例：2024年入社.csv）<br/>
                  フォーマット：1行目に「空欄,スタッフA,スタッフB…」、2行目以降に「カリキュラム名,合格日…」
                </div>
                <div onClick={() => csvInputRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); handleCSVFile(e.dataTransfer.files[0]); }}
                  style={{ border:'2px dashed #C9C2B2', borderRadius:'10px', padding:'20px', textAlign:'center', cursor:'pointer', background:'#FAF8F4', marginBottom:'12px' }}>
                  <Upload size={20} style={{ color:'#B0A99A', marginBottom:'6px' }} />
                  <div style={{ fontSize:'12px', color:'#8A8378', fontWeight:600 }}>{csvFileName || 'CSVファイルをクリックまたはドラッグ＆ドロップ'}</div>
                  <input ref={csvInputRef} type="file" accept=".csv" style={{ display:'none' }} onChange={e => handleCSVFile(e.target.files[0])} />
                </div>
                {csvError && <div style={{ display:'flex', alignItems:'center', gap:'6px', fontSize:'12px', color:'#E63946', marginBottom:'10px' }}><AlertCircle size={14}/>{csvError}</div>}
                {csvPreview && (
                  <div style={{ background:'#FAF8F4', borderRadius:'8px', padding:'12px', marginBottom:'12px' }}>
                    <div style={{ fontSize:'12px', fontWeight:700, color:'#2B2823', marginBottom:'8px' }}>インポート内容の確認</div>
                    <div style={{ fontSize:'12px', color:'#4A6B5A', marginBottom:'4px' }}>✓ 入社年度：<b>{csvPreview.cohort}</b></div>
                    {csvPreview.joinDateFromCSV && <div style={{ fontSize:'12px', color:'#4A6B5A', marginBottom:'4px' }}>✓ 入社日：<b>{fmtDate(csvPreview.joinDateFromCSV)}</b>（全員）</div>}
                    <div style={{ fontSize:'12px', color:'#4A6B5A', marginBottom:'4px' }}>✓ スタッフ：{csvPreview.staffNames.length}人</div>
                    <div style={{ fontSize:'12px', color:'#4A6B5A', marginBottom:'10px' }}>✓ カリキュラム：{csvPreview.curriculaNames.length}項目</div>
                    <div style={{ display:'flex', gap:'8px' }}>
                      <button onClick={importCSV} style={{ display:'flex', alignItems:'center', gap:'6px', padding:'9px 16px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'13px', fontWeight:700, cursor:'pointer' }}><CheckCircle size={14}/>インポート実行</button>
                      <button onClick={() => { setCsvPreview(null); setCsvFileName(''); }} style={{ padding:'9px 14px', borderRadius:'8px', border:'1px solid #E2DCCC', background:'#FFFFFF', color:'#8A8378', fontSize:'13px', cursor:'pointer' }}>キャンセル</button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {canManage && (
              <div style={{ background:'#FFFFFF', borderRadius:'12px', padding:'16px', border:'1px solid #EEE9DE', marginBottom:'20px' }}>
                <div style={{ fontSize:'13px', fontWeight:700, marginBottom:'12px', color:'#1F1C18' }}>カリキュラムを手動追加</div>
                <div style={{ display:'flex', gap:'8px' }}>
                  <input value={newCurrName} onChange={e => setNewCurrName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addCurr()}
                    placeholder="例：シャンプー合格" style={{ flex:1, padding:'9px 12px', borderRadius:'8px', border:'1px solid #E2DCCC', fontSize:'13px' }} />
                  <select value={newCurrCategory} onChange={e => setNewCurrCategory(e.target.value)}
                    style={{ padding:'9px 10px', borderRadius:'8px', border:'1px solid #E2DCCC', fontSize:'13px', background:'#FFFFFF', color:'#2B2823' }}>
                    {CURR_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                  <button onClick={addCurr} style={{ padding:'9px 14px', borderRadius:'8px', border:'none', background:'#2B2823', color:'#FAF8F4', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>追加</button>
                </div>
              </div>
            )}
            {canManage && (
              <div style={{ background:'#F5F8FF', border:'1px solid #C7D2FE', borderRadius:'10px', padding:'12px 16px', marginBottom:'10px' }}>
                <div style={{ fontSize:'12px', fontWeight:700, color:'#4361EE', marginBottom:'6px' }}>起算日の一括セットアップ</div>
                <div style={{ fontSize:'11px', color:'#6B7BB8', marginBottom:'8px' }}>アシスタント基礎技術・パーマの依存関係を、項目名を照合して一括設定する。項目名が一致しないと反映されないので注意（実行後に結果を表示）。<br /><b>学年比較の日数は入社日起点に変更したため、この設定はもう日数計算には使われていません。</b></div>
                <button onClick={runStartBasisSetup} style={{ padding:'7px 14px', borderRadius:'7px', border:'none', background:'#4361EE', color:'#FFFFFF', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>実行する</button>
                {setupReport && (
                  <div style={{ marginTop:'10px', fontSize:'11px', lineHeight:1.7 }}>
                    <div style={{ color:'#1A6B32', fontWeight:700 }}>✓ 設定できた（{setupReport.found.length}件）</div>
                    <div style={{ color:'#4A6B5A' }}>{setupReport.found.join('　/　') || 'なし'}</div>
                    {setupReport.notFound.length > 0 && (
                      <>
                        <div style={{ color:'#C23B3B', fontWeight:700, marginTop:'6px' }}>✕ 項目名が見つからなかった（{setupReport.notFound.length}件）</div>
                        <div style={{ color:'#A85A5A' }}>{setupReport.notFound.join('　/　')}</div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
            <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
              {data.curricula.length === 0 && <div style={{ textAlign:'center', padding:'40px 0', color:'#B0A99A', fontSize:'13px' }}>カリキュラムがまだありません</div>}
              {data.curricula.map((c, i) => (
                <div key={c.id}>
                <div
                  draggable={canManage}
                  onDragStart={() => canManage && handleCurrDragStart(c.id)}
                  onDragOver={(e) => canManage && handleCurrDragOver(e, c.id)}
                  onDragEnd={handleCurrDragEnd}
                  style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', background:'#FFFFFF', borderRadius: openBasisEditorId === c.id ? '10px 10px 0 0' : '10px', border:'1px solid #EEE9DE', opacity: draggedCurrId === c.id ? 0.5 : 1 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:'10px', flex:1, flexWrap:'wrap' }}>
                    {canManage && <span style={{ cursor:'grab', color:'#C9C2B2', fontSize:'14px', lineHeight:1 }} title="ドラッグして並び替え">⠿</span>}
                    <span style={{ fontSize:'11px', color:'#B0A99A', fontWeight:700, minWidth:'22px' }}>{i+1}</span>
                    <span style={{ fontSize:'13px', fontWeight:600, color:'#1F1C18' }}>{c.name}</span>
                    {canManage ? (
                      <select value={c.category || ''} onChange={e => setCurrCategory(c.id, e.target.value || undefined)}
                        style={{ fontSize:'11px', padding:'4px 8px', borderRadius:'6px', border:'1px solid #E2DCCC', background: c.category ? '#F3F1EC' : '#FFF3CD', color:'#2B2823' }}>
                        <option value="">未分類</option>
                        {CURR_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                      </select>
                    ) : (
                      c.category && <span style={{ fontSize:'11px', padding:'3px 8px', borderRadius:'999px', background:'#F3F1EC', color:'#8A8378' }}>{c.category}</span>
                    )}
                    {canManage && (
                      <button onClick={() => setOpenBasisEditorId(prev => prev === c.id ? null : c.id)}
                        style={{ fontSize:'11px', padding:'4px 8px', borderRadius:'6px', border: (c.startBasisIds?.length > 0) ? '1px solid #D8C97A' : '1px solid #E2DCCC', background: (c.startBasisIds?.length > 0) ? '#FFFDF0' : '#FFFFFF', color: (c.startBasisIds?.length > 0) ? '#7B5800' : '#9C9486', cursor:'pointer', fontWeight:600 }}>
                        起算日：{c.startBasisIds?.length > 0 ? `${c.startBasisIds.length}項目指定` : 'デフォルト'}
                      </button>
                    )}
                  </div>
                  {canManage && (
                    <div style={{ display:'flex', gap:'2px', alignItems:'center' }}>
                      <button onClick={() => moveCurr(c.id, -1)} disabled={i === 0}
                        style={{ fontSize:'13px', padding:'2px 7px', borderRadius:'6px', border:'1px solid #E2DCCC', background: i===0 ? '#F5F5F5' : '#FFFFFF', color: i===0 ? '#D0CCC4' : '#8A8378', cursor: i===0 ? 'default' : 'pointer' }}>↑</button>
                      <button onClick={() => moveCurr(c.id, 1)} disabled={i === data.curricula.length-1}
                        style={{ fontSize:'13px', padding:'2px 7px', borderRadius:'6px', border:'1px solid #E2DCCC', background: i===data.curricula.length-1 ? '#F5F5F5' : '#FFFFFF', color: i===data.curricula.length-1 ? '#D0CCC4' : '#8A8378', cursor: i===data.curricula.length-1 ? 'default' : 'pointer' }}>↓</button>
                      <button onClick={() => removeCurr(c.id)}
                        style={{ background:'none', border:'none', cursor:'pointer', color:'#C2A98E', padding:'4px', marginLeft:'4px' }}><Trash2 size={14}/></button>
                    </div>
                  )}
                </div>
                {openBasisEditorId === c.id && canManage && (
                  <div style={{ background:'#FFFDF0', border:'1px solid #E9D9A0', borderTop:'none', borderRadius:'0 0 10px 10px', padding:'12px 16px' }}>
                    <div style={{ fontSize:'11px', color:'#8A6D00', marginBottom:'8px', lineHeight:1.6 }}>
                      何も選ばない＝デフォルト（同カテゴリの1個前の項目の合格日。カテゴリ最初の項目はカテゴリスタート日 or 入社日）。<br/>
                      1つ選ぶ＝その項目の合格日を起点にする。複数選ぶ＝選んだ項目が全部埋まってから、一番新しい日付を起点にする（分岐合流用）。
                    </div>
                    <div style={{ display:'flex', flexDirection:'column', gap:'4px', maxHeight:'220px', overflowY:'auto' }}>
                      {data.curricula.filter(other => other.id !== c.id).map(other => {
                        const checked = (c.startBasisIds || []).includes(other.id);
                        return (
                          <label key={other.id} style={{ display:'flex', alignItems:'center', gap:'8px', fontSize:'12px', color:'#5C4A00', padding:'3px 0', cursor:'pointer' }}>
                            <input type="checkbox" checked={checked}
                              onChange={e => {
                                const cur = c.startBasisIds || [];
                                const next = e.target.checked ? [...cur, other.id] : cur.filter(id => id !== other.id);
                                setCurrStartBasis(c.id, next);
                              }} />
                            {other.category && <span style={{ fontSize:'9px', padding:'1px 5px', borderRadius:'999px', background:'#F3F1EC', color:'#8A8378' }}>{other.category}</span>}
                            {other.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
// redeploy
