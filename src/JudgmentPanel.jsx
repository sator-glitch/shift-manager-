import React, { useState } from 'react';
import { X, Plus } from 'lucide-react';

// ===========================================================================
// Step 5：合否の判定
//
// 担当トレーナーとリーダーがそれぞれ別に合否を出し、割れた場合は話し合った結果を
// 「最終ジャッジ」として記録する。一致・不一致の蓄積が、リーダー格を増やすための
// 判断材料になる。
//
// リーダーが先に「どう？」と聞き、トレーナーの答えを入れてから自分の判定を入れること。
// 逆順だとトレーナーの判定がただの追認になり、データとして意味を持たなくなる。
// リーダー側のボタンはトレーナーの判定が入るまで押せないようにしてある。
//
// 最終ジャッジを押した時点でカリキュラムの合格マトリクスに反映される。
//   途中のカウント（大ロール人頭2など）… 不合格でも日付が入る（カウントは進む）
//   最終のカウント／カウントでない項目 … 合格のときだけ日付が入る
//   合格した場合、そのシリーズの残りには ◎（飛び級）が付く。実際にやった日ではないので
//   日付は入れない（Curriculum.jsx は ◎ を日数計算から除外している）
//   ノーカウント／モデルキャンセル … 何も書かない
// 補講は勉強会以外の日に終わるので、従来どおりカリキュラム画面で日付を入れる。
//
// 1日に2項目合格することがあるため、1人につき複数の判定を持てる（判定は配列）。
//
// Step 4 で「割り振りなし・トレーナー全員」にした日は、担当とリーダーの判定を分けず、
// 全員で話した結果を最終ジャッジとして1つだけ入れる（mode: 'all'）。trainerCall と
// leaderCall を持たないので、判定の一致率には数えない。
// ===========================================================================

// 「デンマン人頭1」「ブリーチ人頭(リタッチ3)」のような連番項目を分解する
export function splitCountName(name) {
  const m = /^(.*?)(\d+)(\)?)$/.exec(name || '');
  if (!m) return null;
  return { base: m[1] + '|' + m[3], num: Number(m[2]) };
}

// 連番項目なら「何回目 / 全何回」を返す。連番でなければ null（＝ふつうの合格項目）
export function countInfoOf(curricula, item) {
  const cur = splitCountName(item && item.name);
  if (!cur) return null;
  let max = cur.num;
  (curricula || []).forEach(c => {
    const o = splitCountName(c.name);
    if (o && o.base === cur.base && o.num > max) max = o.num;
  });
  return { num: cur.num, max, isFinal: cur.num === max };
}

// 最終ジャッジのあとに、カリキュラムへ何を書いたかをそのまま出す
function writeMessage(item, info, finalCall, dateStr) {
  if (!item) return '';
  if (finalCall === 'pass') {
    if (info && info.num < info.max) {
      const base = item.name.replace(/(\d+)(\)?)$/, '');
      const rest = info.num + 1 === info.max
        ? base + info.max
        : base + (info.num + 1) + '〜' + base + info.max;
      return 'カリキュラムの ' + item.name + ' に ' + dateStr + '、' + rest + ' に ◎（飛び級）を付けました';
    }
    return 'カリキュラムの ' + item.name + ' に ' + dateStr + ' を記入しました';
  }
  if (info && !info.isFinal) {
    return 'カリキュラムの ' + item.name + ' に ' + dateStr + ' を記入しました（カウントのみ）';
  }
  return '不合格なので、カリキュラムには日付を入れていません';
}

function CallRow({ label, value, onPick, leader, strong, locked, lockMsg }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap' }}>
      <span style={{ fontSize: '11px', minWidth: '96px', fontWeight: (leader || strong) ? 700 : 400,
        color: leader ? '#B0746A' : (strong ? '#2B2823' : '#8A8378') }}>{label}</span>
      <div style={{ display: 'flex', gap: '5px' }}>
        {[['pass', '合格'], ['fail', '不合格']].map(([v, txt]) => {
          const on = value === v;
          return (
            <button key={v} type="button" disabled={locked} onClick={() => onPick(on ? null : v)}
              style={{
                fontSize: '12px', fontWeight: 700, fontFamily: 'inherit',
                padding: '6px 15px', borderRadius: '7px',
                cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.38 : 1,
                border: on ? '1px solid #2B2823' : '1px solid #E2DCCC',
                background: on ? '#2B2823' : '#FFFFFF',
                color: on ? '#FAF8F4' : '#2B2823',
              }}>{txt}</button>
          );
        })}
      </div>
      {locked && <span style={{ fontSize: '10.5px', color: '#B0A99A' }}>{lockMsg}</span>}
    </div>
  );
}

// 回数に数えない理由のボタン。どちらもカリキュラムには何も書かない
function StatusButton({ label, active, title, onClick }) {
  return (
    <button type="button" title={title} onClick={onClick}
      style={{ fontSize: '10px', fontWeight: 700, fontFamily: 'inherit', padding: '3px 10px',
        borderRadius: '999px', cursor: 'pointer',
        border: active ? '1px solid #A9742A' : '1px solid #E2DCCC',
        background: active ? '#A9742A' : '#FFFFFF',
        color: active ? '#FFFFFF' : '#8A8378' }}>{label}</button>
  );
}

// 当日欠席・遅刻のトグル
function AttButton({ label, active, onClick, title, tone, disabled }) {
  return (
    <button onClick={disabled ? undefined : onClick} title={title} disabled={disabled}
      style={{ fontSize: '10.5px', fontWeight: 700, padding: '4px 10px',
        borderRadius: '999px', cursor: disabled ? 'not-allowed' : 'pointer',
        border: active ? '1px solid ' + tone : '1px solid #E2DCCC',
        background: active ? tone : '#FFFFFF',
        color: active ? '#FFFFFF' : (disabled ? '#D6D0C4' : '#8A8378') }}>{label}</button>
  );
}

function LateBadge() {
  return (
    <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#FBF0DF', color: '#A9742A' }}>遅刻</span>
  );
}

// 判定は配列で持つが、古い形（1人1件のオブジェクト）が残っていても落ちないようにする。
// id が無い古いデータには、その場で仮のキーを与える。
export function asEntryList(v) {
  if (Array.isArray(v)) return v.filter(Boolean).map((e, i) => (e.id ? e : { ...e, id: 'legacy' + i }));
  if (v && typeof v === 'object') return [{ ...v, id: v.id || 'legacy0' }];
  return [];
}

// Step 1 の項目（基礎技術・カラー・ブロー・カット など）に対応するカリキュラムの分野か。
// 「アシスタント基礎技術」「カラー技術」のように、分野名に Step 1 の項目名が含まれていれば対応とみなす
function catMatches(currCat, sessionCats) {
  return sessionCats.some(sc => sc && (currCat === sc || currCat.indexOf(sc) >= 0));
}

export default function JudgmentPanel({ dateStr, day, curriculum, staffLink, nameById, onSet, onAdd, onRemove, onAttendance, sessionCategories }) {
  const [openFor, setOpenFor] = useState({});
  const [showAllFor, setShowAllFor] = useState({});
  const label = (id, type) => (typeof nameById === 'function' ? (nameById(id, type) || '（名前なし）') : id);

  const allMode = !!(day && day.dayAllTrainers);
  const leaderId = (day && day.dayLeader) || null;
  // その日のトレーナー（リーダーを除く）
  const dayTrainerIds = [];
  ((day && day.sessions) || []).forEach(s => ((s.assigned && s.assigned.trainers) || []).forEach(id => {
    if (id && id !== leaderId && dayTrainerIds.indexOf(id) < 0) dayTrainerIds.push(id);
  }));
  // アシスタント1人に1つの判定欄。1人のアシスタントを複数のトレーナーで見ることがある
  const pairs = [];
  if (allMode) {
    ((day && day.dayParticipants) || []).forEach(aid => pairs.push({ trainerIds: dayTrainerIds, assistantId: aid }));
  } else {
    Object.entries((day && day.dayPairings) || {}).forEach(([tid, aids]) => {
      if (tid === leaderId) return;
      (aids || []).forEach(aid => {
        let p = pairs.find(x => x.assistantId === aid);
        if (!p) { p = { trainerIds: [], assistantId: aid }; pairs.push(p); }
        if (p.trainerIds.indexOf(tid) < 0) p.trainerIds.push(tid);
      });
    });
  }

  const title = <div style={{ fontSize: '11px', fontWeight: 700, color: '#4361EE', marginBottom: '4px' }}>Step 5｜合否の判定</div>;
  if (pairs.length === 0) {
    return <div>{title}<div style={{ fontSize: '12px', color: '#B0A99A' }}>{allMode ? 'Step 3で参加アシスタントを選ぶと、ここに判定欄が出ます。' : 'Step 4で担当を割り振ると、ここに判定欄が出ます。'}</div></div>;
  }

  const attendance = (day && day.attendance) || {};
  const attOf = aid => attendance[aid] || null;   // null=出席 / 'absent'=当日欠席 / 'late'=遅刻

  const curricula = Array.isArray(curriculum && curriculum.curricula) ? curriculum.curricula : [];
  const records = (curriculum && curriculum.records) || {};

  function skippedCountFor(assistantId) {
    const sid = staffLink && staffLink[assistantId];
    if (!sid) return 0;
    const rec = records[sid] || {};
    let last = -1;
    curricula.forEach((c, i) => { if (rec[c.id]) last = i; });
    if (last < 0) return 0;
    return curricula.slice(0, last).filter(c => !rec[c.id]).length;
  }
  function passedDateOf(assistantId, currId) {
    const sid = staffLink && staffLink[assistantId];
    if (!sid) return null;
    return (records[sid] || {})[currId] || null;
  }

  const byCategory = [];
  curricula.forEach(c => {
    const cat = c.category || '未分類';
    let g = byCategory.find(x => x.cat === cat);
    if (!g) { g = { cat, items: [] }; byCategory.push(g); }
    g.items.push(c);
  });
  // Step 1 の項目に対応する分野だけを候補に出す。対応する分野が1つもなければ全部出す
  const dayCats = (sessionCategories || []).filter(Boolean);
  const matchedCats = byCategory.filter(g => catMatches(g.cat, dayCats)).map(g => g.cat);
  const groupsFor = (currentId, showAll) => {
    if (showAll || matchedCats.length === 0) return byCategory;
    const cur = curricula.find(c => c.id === currentId);
    return byCategory.filter(g => matchedCats.includes(g.cat) || (cur && (cur.category || '未分類') === g.cat));
  };

  return (
    <div>
      {title}
      {allMode ? (
        <div style={{ fontSize: '11px', color: '#8A8378', marginBottom: '10px', lineHeight: 1.7 }}>
          割り振りなしの日です。トレーナーそれぞれの合否を入れると、そろった時点で一致していれば最終の判定も入ります。割れたときは全員で話して決めた結果を入れてください。
        </div>
      ) : (
        <div style={{ fontSize: '11px', color: '#8A8378', marginBottom: '10px', lineHeight: 1.7 }}>
          リーダーが先に「どう？」と聞き、トレーナーの答えを入れてから自分の判定を入れてください。
          逆の順番だと、トレーナーの判定がただの追認になりデータになりません。
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {pairs.map(({ trainerIds, assistantId }) => {
          const entries = asEntryList(((day && day.judgments) || {})[assistantId]);
          const trainerId = trainerIds[0] || null;
          // 複数のトレーナーで見る場合と、全員で見る日は、トレーナーごとに合否を入れる
          const multi = allMode || trainerIds.length > 1;
          const trainerName = allMode ? 'トレーナー全員' : trainerIds.map(t => label(t, 'trainer')).join('・');
          const addExtra = allMode ? { mode: 'all' } : undefined;
          const assistantName = label(assistantId, 'assistant');
          const linked = !!(staffLink && staffLink[assistantId]);

          const att = attOf(assistantId);
          const attButtons = (
            <>
              <AttButton label="当日欠席" active={att === 'absent'} tone="#B0746A"
                disabled={entries.length > 0}
                title={entries.length > 0 ? '判定が入っています。先に判定を取り消してください' : '来なかった場合。押せば終わりです'}
                onClick={() => onAttendance && onAttendance(dateStr, assistantId, att === 'absent' ? null : 'absent')} />
              <AttButton label="遅刻" active={att === 'late'} tone="#A9742A"
                title="遅れて来た場合。このあと判定も入れられます"
                onClick={() => onAttendance && onAttendance(dateStr, assistantId, att === 'late' ? null : 'late')} />
            </>
          );

          // 当日欠席は押せば終わり。判定欄は出さない
          if (att === 'absent') {
            return (
              <div key={assistantId} style={{ border: '1px solid #EADDD8', borderRadius: '10px', padding: '10px 12px', background: '#FBF6F4', display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#8A8378' }}>{trainerName}</span>
                <span style={{ fontSize: '11px', color: '#C2BBA9' }}>→</span>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#B0746A' }}>{assistantName}</span>
                <span style={{ fontSize: '11px', color: '#B0746A', fontWeight: 700 }}>当日欠席</span>
                <span style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>{attButtons}</span>
              </div>
            );
          }

          if (entries.length === 0 && !openFor[assistantId]) {
            return (
              <div key={assistantId} style={{ border: '1px solid #EEE9DE', borderRadius: '10px', padding: '10px 12px', background: '#FFFFFF', display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#8A8378' }}>{trainerName}</span>
                <span style={{ fontSize: '11px', color: '#C2BBA9' }}>→</span>
                <span style={{ fontSize: '13px', fontWeight: 700 }}>{assistantName}</span>
                {att === 'late' && <LateBadge />}
                <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                  {attButtons}
                  <button onClick={() => { setOpenFor(p => ({ ...p, [assistantId]: true })); onAdd(dateStr, assistantId, trainerId, '', addExtra); }}
                    style={{ fontSize: '11px', fontWeight: 600, padding: '5px 12px', borderRadius: '6px', border: '1px solid #E2DCCC', background: '#FAF8F4', cursor: 'pointer', color: '#2B2823' }}>
                    判定を記録する
                  </button>
                </span>
              </div>
            );
          }

          return (
            <div key={assistantId} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {entries.map((j, idx) => {
                const item = curricula.find(c => c.id === j.curriculumId) || null;
                const info = item ? countInfoOf(curricula, item) : null;
                const agreed = j.trainerCall && j.leaderCall && j.trainerCall === j.leaderCall;
                const split = j.trainerCall && j.leaderCall && j.trainerCall !== j.leaderCall;
                const skipped = j.status === 'nocount' || j.status === 'modelcancel';
                const noItem = !j.curriculumId;
                const showAll = !!showAllFor[j.id];
                const groups = groupsFor(j.curriculumId, showAll);

                return (
                  <div key={j.id} style={{ border: '1px solid #E2DCCC', borderRadius: '10px', padding: '12px 13px', background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '11px', color: '#8A8378' }}>{trainerName}</span>
                      <span style={{ fontSize: '11px', color: '#C2BBA9' }}>→</span>
                      <span style={{ fontSize: '13px', fontWeight: 700 }}>{assistantName}</span>
                      {entries.length > 1 && <span style={{ fontSize: '10px', color: '#B0A99A' }}>{idx + 1}件目</span>}
                      {idx === 0 && att === 'late' && <LateBadge />}
                      {info && (
                        <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px',
                          background: info.isFinal ? '#F4EAE8' : '#F0F0EA', color: info.isFinal ? '#B0746A' : '#8A8378' }}>
                          {info.isFinal ? '最終 ' + info.num + '/' + info.max : 'カウント ' + info.num + '/' + info.max}
                        </span>
                      )}
                      <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                        {idx === 0 && attButtons}
                        <StatusButton label="ノーカウント" active={j.status === 'nocount'} title="回数に数えない場合"
                          onClick={() => onSet(dateStr, assistantId, j.id, { status: j.status === 'nocount' ? null : 'nocount' })} />
                        <StatusButton label="モデルキャンセル" active={j.status === 'modelcancel'} title="モデルが来なかった場合"
                          onClick={() => onSet(dateStr, assistantId, j.id, { status: j.status === 'modelcancel' ? null : 'modelcancel' })} />
                        <button onClick={() => { if (entries.length === 1) setOpenFor(p => ({ ...p, [assistantId]: false })); onRemove(dateStr, assistantId, j.id); }}
                          title="この判定を取り消す"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#C2A98E', padding: '2px' }}>
                          <X size={14} />
                        </button>
                      </span>
                    </div>

                    <select value={j.curriculumId || ''} onChange={e => onSet(dateStr, assistantId, j.id, { curriculumId: e.target.value })}
                      style={{ width: '100%', fontSize: '12px', padding: '7px 9px', borderRadius: '6px', border: noItem ? '1px solid #B0746A' : '1px solid #E2DCCC', background: noItem ? '#FBF6F4' : '#FAF8F4', color: '#2B2823', fontFamily: 'inherit' }}>
                      <option value="">項目を選んでください</option>
                      {groups.map(g => (
                        <optgroup key={g.cat} label={g.cat}>
                          {g.items.map(c => (
                            <option key={c.id} value={c.id}>{c.name}{passedDateOf(assistantId, c.id) ? '　済' : ''}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    {matchedCats.length > 0 && matchedCats.length < byCategory.length && (
                      <div style={{ fontSize: '10.5px', color: '#8A8378', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span>{showAll ? 'すべての分野を表示しています' : 'この日の項目（' + dayCats.filter((c, i) => dayCats.indexOf(c) === i).join('・') + '）の分野だけ表示しています'}</span>
                        <button type="button" onClick={() => setShowAllFor(p => ({ ...p, [j.id]: !showAll }))}
                          style={{ fontSize: '10.5px', padding: '2px 8px', borderRadius: '6px', border: '1px solid #E2DCCC', background: '#FFFFFF', cursor: 'pointer', color: '#2B2823', fontFamily: 'inherit' }}>
                          {showAll ? '絞り込みに戻す' : 'ほかの分野も出す'}
                        </button>
                      </div>
                    )}
                    {noItem && (
                      <div style={{ fontSize: '10.5px', color: '#B0746A', fontWeight: 700 }}>
                        項目を選ぶと、合否を入れられるようになります。
                      </div>
                    )}
                    {!linked && (
                      <div style={{ fontSize: '10.5px', color: '#B0746A' }}>
                        この人はカリキュラム側と紐付いていないため、合格日はカリキュラムに入りません。
                      </div>
                    )}
                    {linked && idx === 0 && skippedCountFor(assistantId) > 0 && (
                      <div style={{ fontSize: '10.5px', color: '#8A8378' }}>
                        手前に未合格の項目が{skippedCountFor(assistantId)}件あります（順不同なので候補にも出ます）
                      </div>
                    )}

                    {skipped ? (
                      <div style={{ fontSize: '11.5px', color: '#A9742A', fontWeight: 700 }}>
                        {j.status === 'nocount' ? 'ノーカウントです。' : 'モデルキャンセルです。'}
                        回数に数えず、カリキュラムにも何も書きません。
                      </div>
                    ) : (<>
                      {j.finalCall === 'fail' && info && !info.isFinal && (
                        <div style={{ fontSize: '10.5px', color: '#2B4A3A' }}>
                          途中のカウントなので、不合格でもこの日付が {item ? item.name : 'この項目'} に入ります
                        </div>
                      )}
                      {multi ? (() => {
                        const calls = j.calls || {};
                        const useLeader = !allMode && !!leaderId;
                        const allIn = trainerIds.every(t => calls[t]);
                        const vals = trainerIds.map(t => calls[t]).concat(useLeader ? [j.leaderCall] : []);
                        const complete = vals.length > 0 && vals.every(Boolean);
                        const same = complete && vals.every(v => v === vals[0]);
                        // 全員の判定がそろったら、一致していれば最終ジャッジを自動で埋める。割れていれば空にする
                        const pick = (nextCalls, nextLeader) => {
                          const patch = { calls: nextCalls };
                          if (useLeader) patch.leaderCall = nextLeader;
                          if (allMode) patch.mode = 'all';
                          const vs = trainerIds.map(t => nextCalls[t]).concat(useLeader ? [nextLeader] : []);
                          if (vs.every(Boolean)) patch.finalCall = vs.every(v => v === vs[0]) ? vs[0] : null;
                          onSet(dateStr, assistantId, j.id, patch);
                        };
                        return (<>
                          {trainerIds.length === 0 && (
                            <div style={{ fontSize: '11px', color: '#B0A99A' }}>Step 1でこの日のトレーナーを選ぶと、名前ごとに合否を入れられます。</div>
                          )}
                          {trainerIds.map(t => (
                            <CallRow key={t} label={label(t, 'trainer') + 'の判定'} value={calls[t] || null}
                              locked={noItem} lockMsg="先に項目を選んでください"
                              onPick={v => { const nc = { ...calls }; if (v) nc[t] = v; else delete nc[t]; pick(nc, j.leaderCall || null); }} />
                          ))}
                          {useLeader && (
                            <CallRow label="リーダーの判定" value={j.leaderCall} leader
                              locked={noItem || !allIn} lockMsg={noItem ? '先に項目を選んでください' : 'トレーナーの判定を先に'}
                              onPick={v => pick(calls, v)} />
                          )}
                          <div style={{ borderTop: '1px dashed #E2DCCC', paddingTop: '9px' }}>
                            <CallRow label={allMode ? '全員で決めた判定' : '最終ジャッジ'} value={j.finalCall} strong
                              locked={noItem || (!allMode && !complete)} lockMsg={noItem ? '先に項目を選んでください' : '全員の判定を先に'}
                              onPick={v => onSet(dateStr, assistantId, j.id, allMode ? { finalCall: v, mode: 'all' } : { finalCall: v })} />
                            {same && <div style={{ fontSize: '11px', color: '#2B4A3A', fontWeight: 700, marginTop: '4px' }}>全員の判定が一致しています</div>}
                            {complete && !same && !j.finalCall && (
                              <div style={{ fontSize: '11px', color: '#A9742A', fontWeight: 700, marginTop: '4px' }}>
                                判定が割れています。話し合った結果を入れてください。
                              </div>
                            )}
                            {j.finalCall && (
                              <div style={{ fontSize: '11px', color: '#8A8378', marginTop: '4px' }}>
                                {writeMessage(item, info, j.finalCall, dateStr)}
                              </div>
                            )}
                          </div>
                        </>);
                      })() : (<>
                      <CallRow label={trainerName + 'の判定'} value={j.trainerCall}
                        locked={noItem} lockMsg="先に項目を選んでください"
                        onPick={v => onSet(dateStr, assistantId, j.id, { trainerCall: v })} />
                      <CallRow label="リーダーの判定" value={j.leaderCall} leader
                        locked={noItem || !j.trainerCall} lockMsg={noItem ? '先に項目を選んでください' : 'トレーナーの判定を先に'}
                        onPick={v => onSet(dateStr, assistantId, j.id, { leaderCall: v })} />
                      {(agreed || split) && (
                        <div style={{ borderTop: '1px dashed #E2DCCC', paddingTop: '9px' }}>
                          <CallRow label="最終ジャッジ" value={j.finalCall} strong
                            locked={noItem} lockMsg="先に項目を選んでください"
                            onPick={v => onSet(dateStr, assistantId, j.id, { finalCall: v })} />
                          {agreed && <div style={{ fontSize: '11px', color: '#2B4A3A', fontWeight: 700, marginTop: '4px' }}>二人の判定が一致しています</div>}
                          {split && !j.finalCall && (
                            <div style={{ fontSize: '11px', color: '#A9742A', fontWeight: 700, marginTop: '4px' }}>
                              判定が割れています。話し合った結果を最終ジャッジに入れてください。
                            </div>
                          )}
                          {j.finalCall && (
                            <div style={{ fontSize: '11px', color: '#8A8378', marginTop: '4px' }}>
                              {writeMessage(item, info, j.finalCall, dateStr)}
                            </div>
                          )}
                        </div>
                      )}
                      </>)}
                    </>)}
                  </div>
                );
              })}

              {entries.length > 0 && (
                <button onClick={() => onAdd(dateStr, assistantId, trainerId, '', addExtra)}
                  style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 600, padding: '4px 11px', borderRadius: '6px', border: '1px dashed #E2DCCC', background: 'transparent', cursor: 'pointer', color: '#8A8378' }}>
                  <Plus size={11} /> {assistantName} に項目を追加
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
