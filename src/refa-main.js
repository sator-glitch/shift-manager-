import { initializeApp, getApps, getApp } from 'firebase/app';
import IMG from './refa-images.json';
import { getDatabase, ref, onValue, update, set, get, increment, runTransaction } from 'firebase/database';
const firebaseConfig={apiKey:'AIzaSyD7tKI0K7tiNiB5kUMJS2lr3k0bRfjUXvE',authDomain:'aaaa-716d7.firebaseapp.com',databaseURL:'https://aaaa-716d7-default-rtdb.asia-southeast1.firebasedatabase.app',projectId:'aaaa-716d7',storageBucket:'aaaa-716d7.firebasestorage.app'};
const fapp=getApps().length?getApp():initializeApp(firebaseConfig);
const fdb=getDatabase(fapp);
const R=p=>ref(fdb,p?'refa/'+p:'refa');
{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const S={db:null,cfg:null,cfgLoaded:false,sales:[],raw:{},view:'',store:'',tab:'mine',
  canEdit:true,canWrite:true,ready:false,err:'',stale:false,mode:'left',q:'',pid:'',np:{name:'',price:''},unlocked:(()=>{try{return sessionStorage.getItem('refa.unlock')==='1'}catch(e){return false}})(),setMode:false,draft:null,sort:LS.get('refa.sort')||'asc',hold:null};
const pend={},busy={},timers={};let unStock=null,stockFor='',toastT=0,undoFn=null;
const LOW=1;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const rid=p=>p+Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-3);
const stores=()=>Array.isArray(S.cfg?.stores)?S.cfg.stores:[];
const sale=()=>S.sales.find(x=>x.id===S.view)||S.sales.find(x=>x.id===S.cfg?.active)||null;
const prods=()=>{const s=sale();return Array.isArray(s?.products)?s.products:[]};
const key=(sid,st)=>sid+'--'+st;
const storeName=id=>stores().find(s=>s.id===id)?.name||id;
const dot=t=>{const c=/^#[0-9a-fA-F]{6}$/.test(t?.color||'')?t.color:'';return c?`<i class="dot" style="background:${c}"></i>`:''};
function base(st){const s=sale();return s?S.raw[key(s.id,st)]:null}
function getI(st,p){const s=sale();if(!s)return 0;const pp=pend[key(s.id,st)];if(pp&&p in pp.initial)return pp.initial[p];return Math.max(0,+(base(st)?.initial?.[p])||0)}
function getS(st,p){const s=sale();if(!s)return 0;const pp=pend[key(s.id,st)];return (+(base(st)?.sold?.[p])||0)+(pp?.sold?.[p]||0)}
function holdsOf(st,p){const h=base(st)?.holds;if(!h||typeof h!=='object')return[];return Object.entries(h).filter(([k,v])=>v&&v.pid&&(!p||v.pid===p)).map(([k,v])=>({id:k,pid:v.pid,qty:Math.max(1,+v.qty||1),name:String(v.name||''),at:v.at||''})).sort((a,b)=>String(a.at).localeCompare(String(b.at)))}
const getH=(st,p)=>holdsOf(st,p).reduce((a,h)=>a+h.qty,0);
const left=(st,p)=>getI(st,p)-getS(st,p)-getH(st,p);
function sortBy(list,val){const dir=S.sort==='desc'?-1:1;return list.map((p,i)=>({p,i,v:val(p)})).sort((a,b)=>((a.v<=0)-(b.v<=0))||(dir*(a.v-b.v))||(a.i-b.i)).map(x=>x.p)}
const sortSel=()=>`<select id="sortsel" aria-label="並び順"><option value="asc"${S.sort!=='desc'?' selected':''}>残り少ない順</option><option value="desc"${S.sort==='desc'?' selected':''}>残り多い順</option></select>`;
function isSet(st,p){const s=sale();if(!s)return false;const pp=pend[key(s.id,st)];return !!(pp&&p in pp.initial)||base(st)?.initial?.[p]!=null||getS(st,p)!==0||getH(st,p)>0}
const fmtDate=s=>{if(!s)return'';const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?(+m[2])+'/'+(+m[3]):''};
const fmtTime=iso=>{if(!iso)return'—';const d=new Date(iso);if(isNaN(d))return'—';const t=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');return(d.toDateString()===new Date().toDateString())?t:(d.getMonth()+1)+'/'+d.getDate()+' '+t};
function daysLeft(end){if(!end)return null;const [y,m,d]=end.split('-').map(Number);if(!y)return null;const e=new Date(y,m-1,d),n=new Date();n.setHours(0,0,0,0);return Math.round((e-n)/864e5)}

/* ---------- writes ---------- */
function change(st,p,kind,val){const s=sale();if(!s||!S.db)return;const k=key(s.id,st);
  const pp=pend[k]||(pend[k]={sale:s.id,store:st,initial:{},sold:{}});
  if(kind==='sold')pp.sold[p]=(pp.sold[p]||0)+val;else pp.initial[p]=val;
  render();clearTimeout(timers[k]);timers[k]=setTimeout(()=>flush(k),350)}
async function flush(k){
  if(busy[k]){clearTimeout(timers[k]);timers[k]=setTimeout(()=>flush(k),300);return}
  const pp=pend[k];if(!pp)return;busy[k]=true;
  try{
    const upd={};
    for(const p in pp.sold)if(pp.sold[p])upd['sold/'+p]=increment(pp.sold[p]);
    for(const p in pp.initial)upd['initial/'+p]=pp.initial[p];
    upd.at=new Date().toISOString();
    delete pend[k];
    await update(R('stock/'+pp.sale+'/'+pp.store),upd);
  }catch(e){delete pend[k];toast('保存できませんでした。電波を確認してもう一度お試しください')}
  finally{busy[k]=false;render()}
}
const mapPath=p=>p==='config/main'?'config':p;
async function save(path,data,how){if(!S.db)return false;try{const clean=JSON.parse(JSON.stringify(data));if(how==='update')await update(R(mapPath(path)),clean);else await set(R(mapPath(path)),clean);return true}
  catch(e){toast('保存できませんでした');return false}}

/* ---------- toast ---------- */
function toast(msg,undo){$('#tmsg').textContent=msg;undoFn=undo||null;$('#tundo').style.display=undo?'':'none';$('#toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('#toast').classList.remove('on'),undo?5000:3500)}
$('#tundo').addEventListener('click',()=>{if(undoFn)undoFn();undoFn=null;$('#toast').classList.remove('on')});

/* ---------- header ---------- */
function renderHead(){
  const s=sale(),el=$('#sale');
  document.querySelectorAll('nav.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===S.tab));
  
  if(!s){el.textContent=S.ready?'セール未設定':'読み込み中…';return}
  const dl=daysLeft(s.end);
  const opts=S.sales.map(x=>`<option value="${esc(x.id)}"${x.id===s.id?' selected':''}>${esc(x.name||'無題のセール')}${x.id===S.cfg?.active?'（開催中）':''}</option>`).join('');
  el.innerHTML=`<label for="salesel">期間</label><select id="salesel" aria-label="期間">${opts}</select><span>${esc(fmtDate(s.start))}${s.start||s.end?'〜':''}${esc(fmtDate(s.end))}${dl!=null&&s.id===S.cfg?.active?(dl>=0?` ・ 残り${dl}日`:' ・ 終了'):''}</span>`;
}

/* ---------- views ---------- */
const IMGBASE='https://www.mtgec.jp/img/goods/';
const nkey=n=>String(n||'').normalize('NFKC').replace(/\s+/g,'');
const IMGK={};for(const k in IMG)IMGK[nkey(k)]=IMG[k];
const imgOf=p=>IMGK[nkey(p.name)]||'';
function thumb(p,cls){const f=imgOf(p);return f?`<button type="button" class="th ${cls||''}" data-act="zoom" data-id="${esc(p.id)}" aria-label="${esc(p.name)}の写真を大きく表示"><img src="${IMGBASE}${f.includes('/')?'':'S/'}${esc(f)}" alt="" loading="lazy" decoding="async"></button>`:`<span class="th noimg ${cls||''}" aria-hidden="true">写真なし</span>`}
function holdUI(st,p,ro,L){const hs=holdsOf(st,p.id);let h='';
  if(hs.length)h+=`<div class="holds">${hs.map(x=>`<div class="hold"><span><b>取り置き ${x.qty}</b> ${esc(x.name||'名前なし')}<small>${esc(fmtTime(x.at))}</small></span>${ro?'':`<span class="hbtns"><button class="btn sm" data-act="hdone" data-id="${esc(x.id)}" aria-label="${esc(x.name)}さんの取り置きをお渡し済みにする">渡した</button><button class="btn sm ghost" data-act="hcancel" data-id="${esc(x.id)}" aria-label="${esc(x.name)}さんの取り置きをキャンセルして在庫に戻す">取り置きキャンセル</button></span>`}</div>`).join('')}</div>`;
  if(!ro&&S.hold&&S.hold.pid===p.id)h+=`<form class="holdf" data-pid="${esc(p.id)}"><label for="hn-${esc(p.id)}">スタイリスト名</label><input id="hn-${esc(p.id)}" data-h="name" value="${esc(S.hold.name)}" placeholder="名前を入力" autocomplete="off"><label for="hq-${esc(p.id)}">数</label><input id="hq-${esc(p.id)}" data-h="qty" class="n q" inputmode="numeric" value="${esc(S.hold.qty)}"><button class="btn pri" type="submit">保存</button><button class="btn ghost" type="button" data-act="hclose">やめる</button></form>`;
  return h}
function viewMine(){
  const st=S.store,P=prods();
  if(!stores().length)return'<p class="empty">店舗がまだ登録されていません。</p>';
  if(!st||!stores().some(s=>s.id===st)){
    return`<h2>あなたの店舗を選んでください</h2><p class="note">開くたびにここから選びます。上の選択欄で、あとから店舗を変えられます。</p><div class="stores">${stores().map(s=>`<button class="btn" data-act="pick" data-id="${esc(s.id)}"><span>${dot(s)}${esc(s.name)}</span><small class="upd">${base(s.id)?.at?'最終更新 '+esc(fmtTime(base(s.id).at)):'まだ更新なし'}</small></button>`).join('')}</div>`}
  const vis=P.filter(p=>(!S.pid||p.id===S.pid)&&(S.setMode||isSet(st,p.id)));
  const ok=[sale()?.id,st,S.sort,S.pid,S.setMode?1:0,S.stockReady?1:0].join('|');
  if(!S.ord||S.ord.k!==ok)S.ord={k:ok,ids:sortBy(vis,p=>isSet(st,p.id)?left(st,p.id):-1).map(p=>p.id)};
  const pos=new Map(S.ord.ids.map((id,i)=>[id,i])),at=p=>pos.has(p.id)?pos.get(p.id):1e6+P.indexOf(p);
  const list=vis.slice().sort((a,b)=>at(a)-at(b));
  let tl=0,ts=0;for(const p of P){tl+=left(st,p.id);ts+=getS(st,p.id)}
  const ro=!S.canWrite||sale()?.id!==S.cfg?.active;
  const cards=list.map(p=>{const L=left(st,p.id),I=getI(st,p.id),So=getS(st,p.id),un=!isSet(st,p.id),cls=un?'':L<=0?'zero':L<=LOW?'low':'';
    const set=S.setMode?`<div class="setrow"><label for="i-${esc(p.id)}">今ある数</label><input id="i-${esc(p.id)}" class="n" inputmode="numeric" data-init="${esc(p.id)}" value="${un?'':L}" placeholder="入力" ${ro?'disabled':''}></div>`
      :`<div class="acts"><button class="btn pri" data-act="sell" data-id="${esc(p.id)}" ${ro||L<=0?'disabled':''} aria-label="${esc(p.name)}を1つ減らす">−1</button><button class="btn" data-act="back" data-id="${esc(p.id)}" ${ro?'disabled':''} aria-label="${esc(p.name)}を1つ増やす">＋1</button><button class="btn hb" data-act="hold" data-id="${esc(p.id)}" ${ro||L<=0?'disabled':''}>取り置き</button></div>${holdUI(st,p,ro,L)}`;
    return`<div class="card ${cls}">${thumb(p)}<div><div class="pname">${esc(p.name)}</div></div><div class="left"><b class="n">${un?'':L}</b><small>${un?'':L<=0?'在庫なし':'残り'}</small></div>${set}</div>`}).join('');
  return`<div class="bar"><select id="storesel" aria-label="店舗">${stores().map(s=>`<option value="${esc(s.id)}"${s.id===st?' selected':''}>${esc(s.name)}</option>`).join('')}</select>
    <select id="psel" class="grow" aria-label="商品をえらぶ"><option value="">すべての商品</option>${P.map(p=>`<option value="${esc(p.id)}"${p.id===S.pid?' selected':''}>${esc(p.name)}</option>`).join('')}</select>
    ${sortSel()}<button class="btn ${S.setMode?'pri':''}" data-act="setmode">${S.setMode?'設定を終える':'在庫を設定'}</button></div>
  ${ro?`<div class="msg">${sale()?.id!==S.cfg?.active?'過去のセールを表示しています（閲覧のみ）。':'閲覧のみの権限です。'}</div>`:''}
  ${S.setMode?'<div class="msg">お店に今ある数を入力してください。入力した数がそのまま「残り」になります。</div>':''}
  <div class="sum"><div><b class="n">${tl}</b><span>${esc(storeName(st))}の残り合計</span></div><div><b class="n">${P.filter(p=>left(st,p.id)>0).length}</b><span>在庫ありの商品</span></div><div><b class="n">${P.filter(p=>isSet(st,p.id)&&left(st,p.id)<=0).length}</b><span>在庫なしの商品</span></div></div>
  ${P.length?(list.length?`<div class="list">${cards}</div>`:`<p class="empty">${S.pid?'この商品はまだ在庫が入力されていません。':'まだ在庫が入力されていません。'}<br>「在庫を設定」から今ある数を入力してください。</p>`):'<p class="empty">商品がまだ登録されていません。下から追加してください。</p>'}
  ${ro?'':`<section class="set" style="margin-top:24px;border-top:1px solid var(--line);padding-top:20px"><h2>商品を追加</h2><p class="note">この期間に扱う商品を登録します。全店の商品リストに入り、数を入れると全店一覧にもすぐ出ます。</p>
   <form id="addpf" class="row" style="margin-top:12px"><input class="nm" data-np="name" id="npn" value="${esc(S.np.name)}" placeholder="商品名（例：ReFa CARAT RAY）" aria-label="商品名"><input class="pr n" data-np="qty" id="npq" inputmode="numeric" value="${esc(S.np.qty||'')}" placeholder="${esc(storeName(st))}の数" aria-label="この店の数"><button class="btn pri" type="submit">追加</button></form></section>`}`;
}
function viewAll(){
  const P=prods(),T=stores();
  if(!P.length||!T.length)return'<p class="empty">商品または店舗がまだ登録されていません。</p>';
  const tot0=p=>T.reduce((a,t)=>a+Math.max(0,left(t.id,p.id)),0);const list=sortBy(P.filter(p=>(!S.pid||p.id===S.pid)&&T.some(t=>isSet(t.id,p.id))),tot0);
  const lay=S.lay||(innerWidth<700?'card':'table');
  const bar=`<div class="bar"><div class="seg" role="group" aria-label="表示">${[['card','商品ごと'],['table','表']].map(([k,l])=>`<button data-act="lay" data-id="${k}" aria-pressed="${lay===k}">${l}</button>`).join('')}</div>
    <select id="psel" class="grow" aria-label="商品をえらぶ"><option value="">すべての商品</option>${P.map(p=>`<option value="${esc(p.id)}"${p.id===S.pid?' selected':''}>${esc(p.name)}</option>`).join('')}</select>${sortSel()}</div>`;
  if(!list.length)return bar+'<p class="empty">まだどの店舗も在庫を入力していません。</p>';
  let body='';
  if(lay==='card'){
    body='<div class="pl">'+list.map(p=>{let tot=0;const has=[],no=[];
      for(const t of T){const v=left(t.id,p.id);if(v>0){tot+=v;has.push([t,v])}else if(isSet(t.id,p.id))no.push(t)}
      has.sort((a,b)=>b[1]-a[1]);
      const any=T.some(t=>isSet(t.id,p.id));return`<div class="pi ${tot<=0&&any?'zero':''}"><div class="ph">${thumb(p,"sm")}<span class="pname">${esc(p.name)}</span><span><b class="n">${tot}</b><small>全店の残り</small></span></div>
      ${has.length?`<div class="chips">${has.map(([t,v])=>`<span class="chip ${v<=LOW?'l':''} ${t.id===S.store?'me':''}">${dot(t)}${esc(t.name)}<b class="n">${v}</b></span>`).join('')}</div>`:(any?'<div class="none">どの店舗にも残っていません</div>':'<div class="none">まだ在庫が入力されていません</div>')}
      ${no.length&&has.length?`<div class="none">在庫なし：${no.map(t=>esc(t.name)).join('、')}</div>`:''}${(()=>{const hl=T.flatMap(t=>holdsOf(t.id,p.id).map(x=>esc(t.name)+' '+x.qty+'（'+esc(x.name||'名前なし')+'）'));return hl.length?`<div class="none hnote">取り置き中：${hl.join('、')}</div>`:''})()}</div>`}).join('')+'</div>';
  }else{
    const head=`<tr><th>商品</th>${T.map(s=>`<th class="${s.id===S.store?'me':''}">${dot(s)}${esc(s.name)}</th>`).join('')}<th>合計</th></tr>`;
    const rows=list.map(p=>{let tot=0;const tds=T.map(s=>{const v=left(s.id,p.id),un=!isSet(s.id,p.id);if(v>0)tot+=v;const c=un?'u':v<=0?'z':v<=LOW?'l':'';return`<td class="n ${c} ${s.id===S.store?'me':''}">${un?'':v}</td>`}).join('');
      return`<tr><th><span class="tn">${thumb(p,"xs")}<span>${esc(p.name)}</span></span></th>${tds}<td class="n"><b>${tot}</b></td></tr>`}).join('');
    let grand=0;const tot=T.map(s=>{let t=0;for(const p of list)t+=Math.max(0,left(s.id,p.id));grand+=t;return`<td class="n ${s.id===S.store?'me':''}">${t}</td>`}).join('');
    const upd=T.map(s=>`<td class="note">${esc(fmtTime(base(s.id)?.at))}</td>`).join('');
    body=`<div class="scroll"><table><thead>${head}</thead><tbody>${rows}<tr class="tot"><th>合計</th>${tot}<td class="n">${grand}</td></tr><tr><th class="note">最終更新</th>${upd}<td></td></tr></tbody></table></div>`;
  }
  return bar+body+`<p class="note">数字はすべて「今残っている数」です。${lay==='table'?'赤は在庫なし、オレンジは残り1、空欄は未入力。':'残りの多い店舗から順に並びます。'}ほかの店舗で「−1」「＋1」を押すと自動で更新されます。</p>`;
}
function draft(){if(!S.draft){const s=sale()||{};S.draft={stores:stores().map(x=>({...x})),products:prods().map(x=>({...x})),name:s.name||'',start:s.start||'',end:s.end||'',nn:'',ns:'',ne:'',copy:true}}return S.draft}
async function hashPw(v){const t=new TextEncoder().encode('refa-stock:'+v);try{const b=await crypto.subtle.digest('SHA-256',t);return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){let h=5381;for(const c of t)h=((h<<5)+h+c)>>>0;return'd'+h.toString(16)}}
async function pwOk(v){const stored=S.cfg?.pw;if(!stored)return v==='1111';return(await hashPw(v))===stored}
function viewLock(){return`<section class="set"><h2>設定はパスワードが必要です</h2><p class="note">店舗名・期間・商品の編集ができます。</p><form id="lockf" class="row" style="margin-top:12px"><input id="pwin" type="password" autocomplete="off" placeholder="パスワード" aria-label="パスワード"><button class="btn pri" type="submit">ひらく</button></form><p class="note" id="pwmsg"></p></section>`}
document.addEventListener('submit',async e=>{const f=e.target;e.preventDefault();
  if(f.id==='lockf'){const v=$('#pwin').value;if(await pwOk(v)){S.unlocked=true;try{sessionStorage.setItem('refa.unlock','1')}catch(x){}S.draft=null;S.forceSet=true;render()}else{$('#pwmsg').textContent='パスワードがちがいます';$('#pwin').value=''}}
  else if(f.id==='pwf'){const a=$('#pw1').value,b=$('#pw2').value;if(a.length<4){toast('4文字以上にしてください');return}if(a!==b){toast('確認用と一致しません');return}if(await save('config/main',{pw:await hashPw(a)},'update')){toast('パスワードを変更しました');$('#pw1').value='';$('#pw2').value=''}}
  else if(f.id==='addpf'){addProduct()}
});
async function addProduct(){const s=sale();const name=String(S.np.name||'').trim();if(!s||!name){toast('商品名を入れてください');return}
  const num=v=>{const n=parseInt(String(v||'').replace(/[^\d]/g,''),10);return isNaN(n)?null:n};
  const price=num(S.np.price),qty=num(S.np.qty),pid=rid('p');let dup=false;
  try{
    await runTransaction(R('sales/'+s.id+'/products'),cur=>{const list=arr(cur);if(list.some(p=>String(p.name).trim()===name)){dup=true;return}const item={id:pid,name};if(price!=null)item.price=price;return[...list,item]});
    if(dup){toast('同じ名前の商品がすでにあります');return}
    if(qty!=null&&S.store)await update(R('stock/'+s.id+'/'+S.store),{['initial/'+pid]:qty,at:new Date().toISOString()});
    toast(name+' を追加しました');S.np={name:'',price:'',qty:''};render();
  }catch(e){toast('追加できませんでした')}}
/* ---------- backup ---------- */
const BK='refa_backups',KEEP=30;
const stamp=()=>{const d=new Date(),z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'_'+z(d.getHours())+z(d.getMinutes())};
async function backup(label){
  const snap=await get(R(''));if(!snap.exists())return null;
  const id=stamp()+(label?'_'+label:'');
  await set(ref(fdb,BK+'/items/'+id),{at:new Date().toISOString(),label:label||'',data:snap.val()});
  const mr=await get(ref(fdb,BK+'/meta'));const meta=mr.val()||{};let keys=arr(meta.keys).filter(k=>k!==id);keys.push(id);keys.sort();
  const drop=keys.length>KEEP?keys.slice(0,keys.length-KEEP):[];keys=keys.slice(-KEEP);
  const upd={['meta/keys']:keys};if(!label)upd['meta/lastDay']=today();for(const k of drop)upd['items/'+k]=null;
  await update(ref(fdb,BK),upd);S.bkeys=keys;return id}
async function autoBackup(){try{const mr=await get(ref(fdb,BK+'/meta'));const meta=mr.val()||{};S.bkeys=arr(meta.keys);if(meta.lastDay!==today())await backup('')}catch(e){}}
async function restore(id){
  try{const sn=await get(ref(fdb,BK+'/items/'+id));const v=sn.val();if(!v?.data){toast('バックアップが見つかりません');return}
    await backup('戻す前');await set(R(''),v.data);toast(fmtBk(id)+' の状態に戻しました');S.confirm='';S.draft=null;S.forceSet=true;render()}
  catch(e){toast('戻せませんでした')}}
async function downloadBk(id){try{const sn=await get(id?ref(fdb,BK+'/items/'+id+'/data'):R(''));const blob=new Blob([JSON.stringify(sn.val(),null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='refa-stock-'+(id||stamp())+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}catch(e){toast('ダウンロードできませんでした')}}
function fmtBk(id){const m=/^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(?:_(.*))?$/.exec(id);return m?`${+m[2]}/${+m[3]} ${m[4]}:${m[5]}${m[6]?'（'+m[6]+'）':''}`:id}
function viewBackup(){const ks=arr(S.bkeys).slice().reverse();
  return`<section class="set"><h2>バックアップ</h2><p class="note">毎日、その日最初にアプリが開かれたときに自動で保存します（30回分）。期間の切り替えや復元の前にも保存します。</p>
  <div class="row" style="margin:12px 0"><button class="btn" data-act="bknow">今すぐバックアップ</button><button class="btn ghost" data-act="bkdl" data-id="">今のデータをダウンロード</button></div>
  ${ks.length?ks.map(k=>`<div class="past"><span class="n">${esc(fmtBk(k))}</span><span class="row">${S.confirm===k?`<button class="btn pri" data-act="bkrestore" data-id="${esc(k)}">本当に戻す</button><button class="btn ghost" data-act="bkcancel">やめる</button>`:`<button class="btn ghost" data-act="bkask" data-id="${esc(k)}">この時点に戻す</button><button class="btn ghost" data-act="bkdl" data-id="${esc(k)}">保存</button>`}</span></div>`).join(''):'<p class="note">まだバックアップはありません。</p>'}</section>`}
function viewSet(){
  const d=draft(),s=sale(),act=S.cfg?.active;
  if(!S.cfg)return`<section class="set"><h2>はじめに</h2><p class="note">9店舗（仮の店舗名）とセールを1つ作成します。名前はあとで変更できます。</p><button class="btn pri" data-act="initcfg">初期設定を作成</button></section>`;
  return`<section class="set"><h2>表示中の期間${s&&s.id===act?'<span class="badge">開催中</span>':''}</h2>
   ${s?`<div class="rows"><div class="row"><input class="nm" data-d="name" value="${esc(d.name)}" aria-label="セール名" placeholder="セール名"></div>
   <div class="row"><input type="date" data-d="start" value="${esc(d.start)}" aria-label="開始日"><span>〜</span><input type="date" data-d="end" value="${esc(d.end)}" aria-label="終了日"></div></div>
   <div class="row"><button class="btn pri" data-act="savesale">セール情報を保存</button>${s.id!==act?'<button class="btn" data-act="activate">この期間を開催中にする</button>':''}</div>`:'<p class="note">セールがありません。</p>'}
  </section>
  <section class="set"><h2>商品（${esc(s?.name||'')}）</h2><p class="note">このセールで扱う商品です。削除しても販売記録は消えませんが、一覧からは見えなくなります。</p>
   <div class="rows">${d.products.map((p,i)=>`<div class="row"><input class="nm" data-p="${i}" data-f="name" value="${esc(p.name)}" placeholder="商品名" aria-label="商品名"><button class="btn ghost" data-act="delp" data-id="${i}" aria-label="削除">削除</button></div>`).join('')}</div>
   <div class="row"><button class="btn" data-act="addp">＋ 商品を追加</button><button class="btn pri" data-act="saveprod">商品を保存</button></div></section>
  <section class="set"><h2>店舗名</h2><div class="rows">${d.stores.map((t,i)=>`<div class="row"><input class="nm" data-s="${i}" value="${esc(t.name)}" aria-label="店舗名"></div>`).join('')}</div>
   <div class="row"><button class="btn" data-act="adds">＋ 店舗を追加</button><button class="btn pri" data-act="savestores">店舗名を保存</button></div></section>
  <section class="set"><h2>新しい期間を始める</h2><p class="note">次回のセール期間用です。期間ごとに別のページになり、商品も期間ごとに登録できます。在庫と販売数は0から始まり、前回の記録は「過去のセール」として残ります。</p>
   <div class="rows"><div class="row"><input class="nm" data-d="nn" value="${esc(d.nn)}" placeholder="例：2027 夏セール" aria-label="新しいセール名"></div>
   <div class="row"><input type="date" data-d="ns" value="${esc(d.ns)}" aria-label="開始日"><span>〜</span><input type="date" data-d="ne" value="${esc(d.ne)}" aria-label="終了日"></div>
   <label class="row"><input type="checkbox" data-d="copy" ${d.copy?'checked':''} style="min-height:auto;width:22px;height:22px"> 今の商品リストを引き継ぐ</label></div>
   <button class="btn pri" data-act="newsale">新しい期間を開始</button></section>
  <section class="set"><h2>設定のパスワード</h2><p class="note">変更すると全員に反映されます。</p>
   <form id="pwf" class="row" style="margin-top:12px"><input id="pw1" type="password" autocomplete="new-password" placeholder="新しいパスワード" aria-label="新しいパスワード"><input id="pw2" type="password" autocomplete="new-password" placeholder="もう一度" aria-label="確認"><button class="btn pri" type="submit">変更</button></form>
   <div class="row" style="margin-top:16px"><button class="btn ghost" data-act="lock">設定を閉じる（ロック）</button></div></section>
  ${viewBackup()}
  <section class="set"><h2>すべての期間</h2>${S.sales.map(x=>`<div class="past"><span>${esc(x.name||'無題')}${x.id===act?'<span class="badge">開催中</span>':''}<br><span class="note">${esc(fmtDate(x.start))}〜${esc(fmtDate(x.end))}</span></span><button class="btn ghost" data-act="viewsale" data-id="${esc(x.id)}">表示</button></div>`).join('')}</section>`;
}
function render(){
  renderHead();const main=$('#main');
  if(S.tab==='set'&&S.draft&&main.dataset.v==='set'&&!S.forceSet)return;
  S.forceSet=false;
  const a=document.activeElement,aid=a&&main.contains(a)&&a.id?a.id:null,sel=aid&&typeof a.selectionStart==='number'?[a.selectionStart,a.selectionEnd]:null,aval=aid?a.value:null;
  let h='';
  if(S.err)h+=`<div class="msg err">${esc(S.err)}</div>`;
  else if(S.stale)h+='<div class="msg">データの最新状態を確認できていません。電波を確認してください。</div>';
  if(!S.ready&&!S.err){main.innerHTML='<p class="empty">データを読み込んでいます…</p>';return}
  if(S.ready&&!S.cfg&&S.tab!=='set')h+=`<div class="msg">まだデータがありません。<div class="row" style="margin-top:12px"><button class="btn pri" data-act="seed">在庫データを読み込む（9店舗・53商品）</button></div></div>`;
  else h+=S.tab==='all'?viewAll():S.tab==='set'?(S.unlocked?viewSet():viewLock()):viewMine();
  main.dataset.v=S.tab;main.innerHTML=h;
  if(aid){const e=document.getElementById(aid);if(e){if(e.dataset.init==null||true)e.value=aval;e.focus();if(sel)try{e.setSelectionRange(sel[0],sel[1])}catch(x){}}}
}

/* ---------- events ---------- */
document.querySelector('nav.tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(!b)return;S.tab=b.dataset.tab;S.draft=null;S.ord=null;LS.set('refa.tab',S.tab);render()});
document.addEventListener('change',async e=>{const t=e.target;
  if(t.id==='salesel'){goSale(t.value)}
  else if(t.id==='psel'){S.pid=t.value;render()}
  else if(t.id==='sortsel'){S.sort=t.value==='desc'?'desc':'asc';LS.set('refa.sort',S.sort);render()}
  else if(t.id==='storesel'){S.store=t.value;LS.set('refa.store',S.store);render()}
  else if(t.dataset.init!=null){const v=parseInt(String(t.value).replace(/[^\d]/g,''),10);if(isNaN(v)){t.value=isSet(S.store,t.dataset.init)?left(S.store,t.dataset.init):'';return}const n=Math.min(v,99999),pid=t.dataset.init,ni=n+getS(S.store,pid)+getH(S.store,pid);if(ni!==getI(S.store,pid)||!isSet(S.store,pid))change(S.store,pid,'initial',ni);else t.value=n}
  else if(t.dataset.d==='copy'){draft().copy=t.checked}
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.dataset.h!=null&&S.hold){S.hold[t.dataset.h]=t.value}
  else if(t.dataset.np!=null){S.np[t.dataset.np]=t.value}
  else if(t.dataset.d&&t.type!=='checkbox')draft()[t.dataset.d]=t.value;
  else if(t.dataset.p!=null)draft().products[+t.dataset.p][t.dataset.f]=t.value;
  else if(t.dataset.s!=null)draft().stores[+t.dataset.s].name=t.value;
});
function openZoom(p){const f=imgOf(p);if(!f)return;const z=document.getElementById('zoom');z.querySelector('img').src=IMGBASE+(f.includes('/')?f.replace(/^S\//,'L/'):'L/'+f);z.querySelector('p').textContent=p.name;z.hidden=false;z.querySelector('.zc').focus()}
function closeZoom(){const z=document.getElementById('zoom');z.hidden=true;z.querySelector('img').removeAttribute('src')}
document.getElementById('zoom').addEventListener('click',closeZoom);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeZoom()});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.init!=null)e.target.blur()});
document.addEventListener('submit',async e=>{const f=e.target;if(!f.classList||!f.classList.contains('holdf'))return;e.preventDefault();
  const s=sale(),st=S.store,pid=f.dataset.pid,hd=S.hold;if(!s||!hd||hd.pid!==pid)return;
  const name=String(hd.name||'').trim();if(!name){toast('スタイリスト名を入力してください');const i=document.getElementById('hn-'+pid);if(i)i.focus();return}
  const q=parseInt(String(hd.qty).replace(/[^\d]/g,''),10)||1,L=left(st,pid);if(q>L){toast('残り'+Math.max(0,L)+'個までしか取り置きできません');return}
  const btn=f.querySelector('button[type=submit]');if(btn)btn.disabled=true;
  try{await update(R('stock/'+s.id+'/'+st),{['holds/'+rid('h')]:{pid,qty:q,name,at:new Date().toISOString()},at:new Date().toISOString()});LS.set('refa.stylist',name);S.hold=null;toast(name+' の取り置きを保存しました');render()}
  catch(x){toast('保存できませんでした。電波を確認してもう一度お試しください');if(btn)btn.disabled=false}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act,id=b.dataset.id;
  if(a==='zoom'){const p=prods().find(x=>x.id===id);if(p)openZoom(p);return}
  if(a==='seed'){importSeed(b)}
  else if(a==='bknow'){b.disabled=true;try{await backup('手動');toast('バックアップしました');S.forceSet=true;render()}catch(e){toast('バックアップできませんでした')}b.disabled=false}
  else if(a==='bkdl'){downloadBk(id)}
  else if(a==='bkask'){S.confirm=id;S.forceSet=true;render()}
  else if(a==='bkcancel'){S.confirm='';S.forceSet=true;render()}
  else if(a==='bkrestore'){b.disabled=true;await restore(id)}
  else if(a==='lock'){S.unlocked=false;try{sessionStorage.removeItem('refa.unlock')}catch(x){}render()}
  else if(a==='pick'){S.store=id;LS.set('refa.store',id);render()}
  else if(a==='setmode'){S.setMode=!S.setMode;render()}
  else if(a==='lay'){S.lay=id;render()}
  else if(a==='sell'){const st=S.store,p=prods().find(x=>x.id===id);change(st,id,'sold',1);toast(`${p?.name||'商品'} を1つ減らしました`,()=>change(st,id,'sold',-1))}
  else if(a==='back'){const st=S.store,p=prods().find(x=>x.id===id);change(st,id,'sold',-1);toast(`${p?.name||'商品'} を1つ増やしました`,()=>change(st,id,'sold',1))}
  else if(a==='hold'){S.hold={pid:id,name:LS.get('refa.stylist')||'',qty:'1'};render();setTimeout(()=>{const e=document.getElementById('hn-'+id);if(e)e.focus()},0)}
  else if(a==='hclose'){S.hold=null;render()}
  else if(a==='hdone'||a==='hcancel'){const s=sale(),st=S.store,h=holdsOf(st).find(x=>x.id===id);if(!s||!h)return;b.disabled=true;const upd={['holds/'+id]:null,at:new Date().toISOString()};if(a==='hdone')upd['sold/'+h.pid]=increment(h.qty);
    try{await update(R('stock/'+s.id+'/'+st),upd);toast(a==='hdone'?`${h.name||''} の取り置きをお渡し済みにしました`:`${h.name||''} の取り置きをキャンセルしました（在庫に戻しました）`)}catch(x){toast('保存できませんでした。電波を確認してもう一度お試しください');b.disabled=false}}
  else if(a==='addp'){draft().products.push({id:rid('p'),name:'',price:''});S.forceSet=true;render()}
  else if(a==='delp'){draft().products.splice(+id,1);S.forceSet=true;render()}
  else if(a==='adds'){const d=draft();d.stores.push({id:rid('s'),name:'店舗'+(d.stores.length+1)});S.forceSet=true;render()}
  else if(a==='saveprod'){const s=sale();if(!s)return;const products=draft().products.filter(p=>String(p.name).trim()).map(p=>({id:p.id,name:String(p.name).trim(),price:p.price===''||p.price==null?null:(parseInt(String(p.price).replace(/[^\d]/g,''),10)||null)}));
    if(await save('sales/'+s.id,{products},'update')){toast('商品を保存しました');S.draft=null;S.forceSet=true;render()}}
  else if(a==='savestores'){const st=draft().stores.map((x,i)=>({...x,name:String(x.name).trim()||('店舗'+(i+1))}));if(await save('config/main',{stores:st},'update')){toast('店舗名を保存しました');S.draft=null;S.forceSet=true;render()}}
  else if(a==='savesale'){const s=sale(),d=draft();if(!s)return;if(await save('sales/'+s.id,{name:d.name.trim()||'無題のセール',start:d.start,end:d.end},'update')){toast('セール情報を保存しました');S.draft=null;S.forceSet=true;render()}}
  else if(a==='activate'){const s=sale();if(s&&await save('config/main',{active:s.id},'update')){toast('開催中のセールを切り替えました');S.view='';S.draft=null;S.forceSet=true;render()}}
  else if(a==='viewsale'){goSale(id);scrollTo(0,0)}
  else if(a==='newsale'){const d=draft();if(!d.nn.trim()){toast('新しいセール名を入れてください');return}
    const nid=rid('sale-');const products=d.copy?prods().map(p=>({id:p.id,name:p.name,price:p.price??null})):[];
    b.disabled=true;
    try{await backup('期間切替前')}catch(e){}
    if(await save('sales/'+nid,{name:d.nn.trim(),start:d.ns,end:d.ne,products,createdAt:new Date().toISOString()})&&await save('config/main',{active:nid},'update')){toast('新しいセールを開始しました');S.view='';S.draft=null;S.forceSet=true;render()}
    b.disabled=false}
  else if(a==='initcfg'){const sid=rid('sale-');b.disabled=true;
    const ok=await save('sales/'+sid,{name:'セール',start:today(),end:'',products:[],createdAt:new Date().toISOString()})&&await save('config/main',{stores:Array.from({length:9},(_,i)=>({id:'s'+(i+1),name:'店舗'+(i+1)})),active:sid});
    if(ok){S.draft=null;S.forceSet=true;render()}b.disabled=false}
});

function goSale(id){S.view=id;S.pid='';S.draft=null;S.forceSet=true;try{if(location.hash.slice(1)!==id)location.hash=id}catch(e){}subStock();render()}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h&&h!==S.view&&S.sales.some(x=>x.id===h)){S.view=h;S.pid='';S.draft=null;S.forceSet=true;subStock();render()}});
/* ---------- data ---------- */
const arr=x=>Array.isArray(x)?x.filter(Boolean):x&&typeof x==='object'?Object.keys(x).sort((a,b)=>a-b).map(k=>x[k]).filter(Boolean):[];
function subStock(){const s=sale();const id=s?s.id:'';if(id===stockFor)return;stockFor=id;if(unStock){unStock();unStock=null}S.raw={};S.stockReady=false;S.ord=null;if(!id||!S.db)return;
  unStock=onValue(R('stock/'+id),snap=>{const v=snap.val()||{},r={};for(const st in v)r[key(id,st)]=v[st];S.raw=r;S.stockReady=true;render()},()=>{S.err='在庫データを読み込めませんでした。ページを開き直してください。';render()})}
async function importSeed(btn){
  if(btn)btn.disabled=true;
  try{const seed=(await import('./refa-seed.json')).default;await update(R(''),seed);toast('データを読み込みました')}
  catch(e){toast('読み込めませんでした');if(btn)btn.disabled=false}}
(()=>{
  const t=setTimeout(()=>{if(!S.ready){S.stale=true;render()}},10000);
  S.db=true;
  let gotCfg=false,gotSales=false;
  const done=()=>{if(gotCfg&&gotSales&&!S.ready){S.ready=true;S.stale=false;clearTimeout(t);autoBackup()}};
  onValue(R('config'),snap=>{const v=snap.val();S.cfg=v?{...v,stores:arr(v.stores)}:null;gotCfg=true;done();S.stale=false;subStock();render()},()=>{S.err='設定を読み込めませんでした。';S.ready=true;clearTimeout(t);render()});
  onValue(R('sales'),snap=>{const v=snap.val()||{};S.sales=Object.keys(v).map(id=>({id,...v[id],products:arr(v[id].products)})).sort((a,b)=>String(b.start||b.createdAt||'').localeCompare(String(a.start||a.createdAt||'')));if(!S.view){const h=location.hash.slice(1);if(h&&S.sales.some(x=>x.id===h))S.view=h}gotSales=true;done();subStock();render()},()=>{S.err='期間を読み込めませんでした。';S.ready=true;clearTimeout(t);render()});
})();
render();
}
