const $=id=>document.getElementById(id), panel=$('panel');
const grades=['要復習','あと一歩','正解'], styles=['miss','partial','ok'];
const lessons=Array.from({length:13},()=>({}));
const groups=new Map();
for(const set of questionSets){
  const numbers=Object.keys(set.slots).map(Number);
  const group={...set,numbers,title:'第'+numbers[0]+'〜'+numbers.at(-1)+'回',capacity:0,items:[]};
  for(const no of numbers){
    const slots=set.slots[no];
    const items=slots.filter(Boolean).map(q=>({
      ...q,lesson:no,type:set.type,
      uid:JSON.stringify([set.type,no,q.id||q.prompt||q.term])
    }));
    lessons[no-1][set.type]=items;
    group.items.push(...items);
    group.capacity+=slots.length;
  }
  groups.set(group.id,group);
}
const ranges=[...groups.values()];
function combine(id,title,type){
  const selected=ranges.filter(pack=>type==='mixed'||pack.type===type);
  const items=selected.flatMap(pack=>pack.items);
  const capacity=selected.reduce((sum,pack)=>sum+pack.capacity,0);
  const pack={id,title,type,items,capacity,combined:true};
  groups.set(id,pack);
  return pack;
}
const termsAll=combine('terms-all','用語全部','standard');
const essaysAll=combine('essays-all','記述全部','essay');
const all=combine('all','まとめて練習','mixed');
const sessions=new Map();
const scoreKey='hougaku-2.quiz.v1:';
const scores=new Set();
function loadScores(){
  try{
    for(const q of all.items){
      if(localStorage.getItem(scoreKey+q.uid)==='1')scores.add(q.uid);
      else scores.delete(q.uid);
    }
  }catch{} // Storage may be unavailable in private browsing.
}
function mark(q,grade){
  if(grade===2)scores.add(q.uid);
  else scores.delete(q.uid);
  try{
    if(grade===2)localStorage.setItem(scoreKey+q.uid,'1');
    else localStorage.removeItem(scoreKey+q.uid);
  }catch{}
}
function score(items,capacity=items.length){
  return '正解 '+items.filter(q=>scores.has(q.uid)).length+'/'+capacity+'問';
}
loadScores();
window.addEventListener('storage',event=>{
  if(event.key===null||event.key.startsWith(scoreKey)){
    loadScores();
    if(!$('modes').hidden)menu(location.hash==='#lessons');
  }
});
let lesson, format, questions, order, results, key, group;
const longForm=()=>format==='essay';
const labelFor=type=>type==='essay'?'本記述':'用語説明';
function menu(perLesson=false){
  $('home').hidden=!perLesson;$('range').hidden=perLesson;$('below').hidden=true;
  $('modes').hidden=false;
  $('byGroup').disabled=all.items.length===0;
  $('byLesson').textContent=perLesson?'まとめ一覧に戻る':'各回から選ぶ';
  $('heading').textContent='記述トレーニング';
  const available=[...new Set(all.items.map(q=>q.lesson))];
  $('caption').textContent=perLesson?'練習する回を選んでください':
    available.length===1?'現在は第'+available[0]+'回の'+all.items.length+'問を練習できます':
    '用語説明 '+termsAll.items.length+'問　／　本記述 '+essaysAll.items.length+'問';
  $('allCount').textContent=score(all.items,all.capacity);
  panel.className='panel catalog';
  if(!perLesson){showGroups();return}
  panel.innerHTML='<div class="row"><h2>用語説明</h2><small>第1回〜第10回</small></div><div class="grid" id="early"></div><div class="row" id="later"><h2>用語説明・本記述</h2><small>第11回〜第13回</small></div>';
  lessons.forEach((group,i)=>{
    const num=i+1;
    const row=num<=10?$('early'):document.createElement('div');
    if(num>10){row.className='choices';row.innerHTML='<strong>第'+num+'回</strong>';panel.append(row)}
    for(const [type,set] of Object.entries(group)){
      const btn=document.createElement('button');
      const id=num+'-'+type;
      const state=set.length?score(set):sessions.get(id)?.draft?'途中':'未登録';
      btn.className=type+(set.length?' ready':'');
      btn.innerHTML='<span>'+(num<=10?'第'+num+'回':labelFor(type))+'</span><small>'+state+'</small>';
      btn.setAttribute('aria-label','第'+num+'回 '+labelFor(type)+' '+state);
      btn.onclick=()=>{location.hash=id};row.append(btn)
    }
  });
}
function showGroups(){
  panel.innerHTML='<div class="row"><h2>用語説明</h2><small>範囲別</small></div><div class="packs" id="terms"></div><div class="row break"><h2>全範囲</h2><small>種類別</small></div><div class="packs" id="whole"></div>';
  for(const pack of [...ranges.filter(p=>p.type==='standard'),termsAll,essaysAll]){
    const essay=pack.type==='essay';
    const button=document.createElement('button');
    const ready=pack.items.length>0;
    button.className='pack'+(ready?' ready':'')+(essay?' essay':'');
    const status=score(pack.items,pack.capacity);
    const icon='<svg viewBox="0 0 40 36" aria-hidden="true" stroke="#37316d" stroke-width="1.6" stroke-linejoin="round"><path d="M3 29V7q0-3 3-3h10l4 5h14q3 0 3 3v17Z" fill="'+(essay?'#ff9e88':'#b7acff')+'"/><rect x="7" y="11" width="27" height="16" rx="2" fill="white"/><path d="M2 18q0-3 3-3h30q3 0 3 3l-2 12q0 2-3 2H7q-3 0-3-2Z" fill="'+(essay?'#ffbeae':ready?'#ffda81':'#d1caff')+'"/><path d="M15 21h10" stroke-linecap="round"/></svg>';
    const title=pack.combined?pack.title:labelFor(pack.type)+' '+pack.title;
    button.innerHTML=icon+'<span><strong>'+pack.title+'</strong><small>'+status+'</small></span>';
    button.setAttribute('aria-label',title+' '+status+(ready?'':' 準備中'));
    button.disabled=!ready;
    button.onclick=()=>location.hash=pack.id;
    $(pack.combined?'whole':'terms').append(button);
  }
}
function route(){
  window.scrollTo(0,0);
  key=location.hash.slice(1);
  group=groups.get(key);
  const match=key.match(/^([1-9]|1[0-3])-(standard|essay)$/);
  if(!group&&(!match||!lessons[Number(match[1])-1][match[2]])){menu(key==='lessons');return}
  $('modes').hidden=true;
  if(group){
    format=group.type;
    questions=group.items;
    $('heading').textContent=group.combined?group.title:group.title+'　'+labelFor(format);
    $('caption').textContent=score(group.items,group.capacity);
  }else{
    lesson=Number(match[1]);format=match[2];
    questions=lessons[lesson-1][format];
    $('heading').textContent='第'+lesson+'回　'+labelFor(format);
    $('caption').textContent=lesson===9?'法の体系　レジュメの赤枠から出題':longForm()?'長文で答える問題':'用語の意味を説明する問題';
  }
  $('range').hidden=true;$('home').hidden=false;$('below').hidden=!questions.length;
  panel.className='panel';
  if(!questions.length){blank();return}
  const saved=sessions.get(key);
  if(!saved||saved.results.length===saved.order.length){restart();return}
  ({order,results}=sessions.get(key));render()
}
function setupField(field,initial,update){
  field.rows=longForm()?10:4;
  field.classList.toggle('essayField',longForm());
  field.value=initial;
  field.oninput=()=>{
    $('counter').textContent=Array.from(field.value.replace(/[\r\n]/g,'')).length+' 字';
    update(field.value)
  };field.oninput()
}
function blank(){
  panel.classList.add('blank');
  panel.innerHTML='<h2>問題はまだ登録されていません</h2><div class="row"><label for="practice">自由練習</label><button class="hint" id="back">問題一覧に戻る</button></div><textarea id="practice" placeholder="ここに自由に記述できます"></textarea><span class="count" id="counter"></span>';
  $('back').textContent=group?'問題一覧に戻る':'各回の一覧に戻る';
  $('back').onclick=()=>location.hash=group?'':'lessons';
  const id=key;
  setupField($('practice'),sessions.get(id)?.draft||'',value=>sessions.set(id,{draft:value}))
}
function restart(ids=questions.map((_,i)=>i)){
  order=ids;results=[];sessions.set(key,{order,results,draft:''});
  render();window.scrollTo(0,0)
}
function render(){
const n=results.length, total=order.length, q=questions[order[n]], correct=results.filter(r=>r.grade===2).length;
if(group)$('caption').textContent=score(group.items,group.capacity);
if(q)format=q.type;
$('status').textContent='今回の正解 '+correct+' / '+total+'問';
if(!q){
const review=results.filter(r=>r.grade!==2).map(r=>r.id);
panel.innerHTML='<b>練習結果</b><div class="score">'+correct+' / '+total+' 問正解</div><div class="controls"><button class="secondary" id="again">全問やり直す</button>'+(review.length?'<button class="primary" id="retry">もう一度復習する</button>':'')+'</div><h2>回答を振り返る</h2>';
for(const r of results){
const item=questions[r.id], el=document.createElement('details');
el.innerHTML='<summary>第'+item.lesson+'回　'+(item.term||item.prompt)+'　'+grades[r.grade]+'</summary><p class="answer"></p><div class="box"><b>模範解答</b>'+item.model+'</div>';
el.querySelector('p').textContent='自分の回答　'+(r.value||'未回答');panel.append(el)}
$('again').onclick=()=>restart();if(review.length)$('retry').onclick=()=>restart(review);return;
}
panel.innerHTML='<div class="row"><div class="kind"><strong>Q'+String(n+1).padStart(2,'0')+'</strong><small>/ '+total+' 問</small></div><span class="tag">'+(group?'第'+q.lesson+'回　':'')+(longForm()?'本記述':'赤枠')+'</span></div><div class="track">'+order.map((_,j)=>'<i class="'+(j<n?styles[results[j].grade]:j===n?'on':'')+'"></i>').join('')+'</div><h2>'+(q.prompt||'「'+q.term+'」について説明せよ。')+'</h2><div id="body"></div>';
const state=sessions.get(key);let draft=state.draft,hint=false;
function write(){
$('body').innerHTML='<div class="row"><label for="write">あなたの回答</label><button class="hint" id="help">ヒントを見る</button></div><div class="tip" id="tip" hidden>'+q.hint+'</div><textarea rows="4" id="write" placeholder="自分の言葉で説明を入力"></textarea><span class="count" id="counter"></span><div class="controls"><button class="secondary" id="pass">わからない</button><button class="primary" id="grade">模範解答と比べる</button></div>';
setupField($('write'),draft,value=>{draft=value;state.draft=value;$('grade').disabled=!draft.trim()});
function toggle(){ $('tip').hidden=!hint;$('help').textContent=hint?'ヒントを閉じる':'ヒントを見る';$('help').setAttribute('aria-expanded',hint) }
toggle();$('help').onclick=()=>{hint=!hint;toggle()};
$('pass').onclick=()=>compare(true);$('grade').onclick=()=>compare(false)
}
function compare(skip){
$('body').innerHTML='<div class="row"><b>あなたの回答</b><button class="hint" id="edit">書き直す</button></div><div class="answer" id="mine"></div><div class="box"><b>模範解答</b>'+q.model+'<b>自己採点のポイント</b><ul class="points">'+q.points.map(p=>'<li>'+p+'</li>').join('')+'</ul><b>言い換えの例</b>'+q.example+'</div><details class="examples"><summary>どこまで正解？　迷ったときの例</summary><p>'+q.near+'</p><p>'+q.miss+'</p></details><div class="controls grade">'+(skip?'<button id="passNext" class="primary">要復習にして進む</button>':grades.map((g,k)=>'<button id="g'+k+'" class="'+(k===2?'primary':'secondary '+styles[k])+'">'+g+'</button>').join(''))+'</div>';
$('mine').textContent=draft.trim()||'未回答';$('edit').onclick=write;
function finish(grade){mark(q,grade);state.draft='';results.push({id:order[n],grade,value:draft});render();window.scrollTo(0,0)}
if(skip)$('passNext').onclick=()=>finish(0);else grades.forEach((_,k)=>$('g'+k).onclick=()=>finish(k))
}
write()
}
$('reset').onclick=()=>{$('confirm').returnValue='';$('confirm').showModal()};$('confirm').onclose=()=>{if($('confirm').returnValue==='yes')restart()};
$('home').onclick=()=>location.hash=group||key==='lessons'?'':'lessons';
$('byGroup').onclick=()=>location.hash='all';
$('byLesson').onclick=()=>location.hash=key==='lessons'?'':'lessons';
window.addEventListener('hashchange',route);route()
