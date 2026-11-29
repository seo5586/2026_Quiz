import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getFirestore,doc,collection,onSnapshot,setDoc,getDoc,getDocs,updateDoc,deleteDoc,deleteField,writeBatch,arrayUnion}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const AU="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"; // 관리자 로그인할 때만 불러옴(참가자는 안 받아서 빨라요)

// ▼ 1) Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹)의 값을 그대로 붙여넣기
const cfg={apiKey:"AIzaSyARX2Wmx1xVAMo_teUP5bnNif4xXmNNbfE",authDomain:"quiz-f481c.firebaseapp.com",projectId:"quiz-f481c",appId:"1:125459576322:web:796d3fd3766d94735f591b"};
// ▼ 2) Authentication > 사용자에 만들어 둔 관리자 이메일 (로그인 창에는 비밀번호만 나옵니다)
const ADMIN_EMAIL="seo558686@gmail.com";

const app=initializeApp(cfg),db=getFirestore(app);
const SR=doc(db,"game","state"),QC=collection(db,"questions"),BR=id=>doc(db,"qbody",id);
const DEF={title:"2026년 00또래 총결산 퀴즈 대회",started:false,current:null,solved:{},wrong:{},teams:[1,2,3].map(n=>({name:n+"팀",score:0}))};
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const upd=o=>updateDoc(SR,o);
let S=null,Q=null,B=null,adm=false,edit=null,cd=null,A,auth,AP,qun,bun,bid,C,BA=null,BAP=null;
// ── 혼자 풀기: 이 기기(localStorage)에만 저장되고 서버/다른 참가자와 무관
const SK="quizSolo";let me=null;try{me=JSON.parse(localStorage[SK])}catch{}
const save=()=>{try{localStorage[SK]=JSON.stringify(me)}catch{}};
const solo=()=>!adm&&!!me?.on;
const cid=()=>solo()?me.current:S.current;
const curQ=()=>cid()&&Q?.find(x=>x.id==cid());
const body=q=>({score:0,text:"",img:"",choices:[],answer:-1,explain:"",...q,...(solo()?BA?.[q.id]:B)});
const QL=()=>solo()&&BA?Q.filter(q=>{const b=BA[q.id];return b?.choices?.some(c=>c.trim())&&b.answer>=0&&b.choices[b.answer]?.trim()}):Q;
const val=(b,w)=>Math.max(Math.min(5,b.score),Math.ceil(b.score/2**w.length)); // 틀릴 때마다 절반(올림), 최소 5점
const mx=()=>QL().reduce((t,q)=>t+(+body(q).score||0),0);
const loadBA=()=>BAP??=getDocs(collection(db,"qbody")).then(s=>{BA={};s.forEach(d=>BA[d.id]=d.data());draw(true)},er);
async function soloOn(){me??={solved:{},wrong:{},score:0};me.on=true;me.current=null;save();subQ();BA=null;BAP=null;draw(true);loadBA()}
function ping(i,c){document.querySelector(`.ch button[data-k="${i}"]`)?.classList.add(c)}
function soloAct(a,id,i){
  const go=()=>{save();draw(true);scrollTo(0,0)};
  if(a=="open"){me.current=id;go();return true}
  if(a=="back"){me.current=null;go();return true}
  if(a=="next"){const L=QL(),k=L.findIndex(x=>x.id==me.current);me.current=[...L.slice(k+1),...L.slice(0,k)].find(x=>!me.solved[x.id])?.id??null;go();return true}
  if(a=="sexit"){me.on=false;save();draw(true);return true}
  if(a=="sreset"){if(confirm("지금까지의 기록을 지우고 처음부터 다시 풀까요?")){me={on:true,current:null,solved:{},wrong:{},score:0};go()}return true}
  if(a=="share"){shareScore();return true}
  if(a=="pick"){
    const q=curQ(),b=body(q),w=me.wrong[q.id]||[];
    if(me.solved[q.id]||w.includes(i))return true;
    const ok=i==b.answer;
    if(ok){me.solved[q.id]=1;me.score+=val(b,w)}else me.wrong[q.id]=[...w,i];
    save();draw(true);ping(i,ok?"pop":"hit");stamp(ok);if(ok)boom();tone(ok);return true;
  }
  return false;
}
async function shareScore(){
  const text=`${S.title}\n혼자 풀기 결과: ${me.score} / ${mx()}점!\n`,url=location.href.split("#")[0];
  try{if(navigator.share)await navigator.share({title:S.title,text,url});else{await navigator.clipboard.writeText(text+url);toast("점수를 복사했어요. 카카오톡에 붙여넣으세요")}}
  catch(e){if(e.name!="AbortError")toast("공유하지 못했어요")}
}
const LD='<div class="wait">불러오는 중…</div>';

const toast=m=>{const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,2600)};
const modal=h=>{$("#modal").innerHTML=h?`<div class="ov"><div class="box">${h}</div></div>`:""};
const rz=(f,m)=>new Promise(r=>{const i=new Image();i.onload=()=>{const k=Math.min(1,m/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=i.width*k;c.height=i.height*k;c.getContext("2d").drawImage(i,0,0,c.width,c.height);r(c.toDataURL("image/jpeg",.75))};i.src=URL.createObjectURL(f)});

// 설정이 안 바뀐 경우/연결 실패 안내
if(cfg.apiKey.startsWith("YOUR"))$("#app").innerHTML='<div class="wait">app.js 위쪽의 cfg(Firebase 설정)를 아직 바꾸지 않았어요</div>';
else setTimeout(()=>{if(!S)$("#app").innerHTML='<div class="wait">연결하지 못했어요. 인터넷과 app.js의 cfg 값을 확인하세요</div>'},10000);

const er=e=>toast("데이터를 불러오지 못했어요: "+e.code);
const subQ=()=>{qun??=onSnapshot(QC,s=>{Q=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.num-b.num);draw()},er)};
const subB=()=>{if(S.current==bid)return;bun?.();bid=S.current;B=null;if(bid)bun=onSnapshot(BR(bid),s=>{B=s.data()||{};draw()},er)};
onSnapshot(SR,s=>{
  const p=S;S={...DEF,...s.data()};
  if(S.started||adm||solo()){subQ();if(solo())loadBA()}
  subB();draw();
  if(!solo()){if(p&&!p.started&&S.started){$("#app .grid")?.classList.add("rev");boom();tone(true)}fx(p,S)}
},er);

const loadAuth=()=>AP??=(async()=>{
  A=await import(AU);auth=A.getAuth(app);
  A.onAuthStateChanged(auth,async u=>{adm=!!u;if(u){await init();subQ()}else edit=null;draw(true)});
})();
try{if(Object.keys(localStorage).some(k=>k.startsWith("firebase:authUser")))loadAuth()}catch{}

async function init(){
  if(!(await getDoc(SR)).exists())await setDoc(SR,DEF);
  if((await getDocs(QC)).empty){
    const b=writeBatch(db);
    for(let n=1;n<=25;n++)b.set(doc(db,"questions",""+n),{num:n,icon:""});
    b.set(BR("1"),{score:100,text:"대한민국의 수도는 어디일까요?",img:"",choices:["부산","서울","인천","대전"],answer:1});
    await b.commit();
  }
}

function draw(force){
  if(edit&&!force)return;
  $("#adm").innerHTML=adm?`<div class="admbar"><b>관리자 모드</b>${S?.started?'<button data-a="stop">대기 화면으로</button>':'<button data-a="start">게임 시작</button>'}<button data-a="imp">문제 일괄 입력</button><button data-a="exp">문제 내보내기</button><button data-a="title">제목 수정</button><button data-a="reset">전체 초기화</button></div>`:solo()?'<div class="admbar"><b>혼자 풀기</b><button data-a="sreset">처음부터 다시</button><button data-a="sexit">나가기</button></div>':"";
  $("#admbtn").textContent=adm?"로그아웃":"관리자";
  if(!S)return;
  C=solo()?me:S;const wait=!S.started&&!adm&&!solo();
  if(!wait&&(!Q||(solo()&&!BA)))return void($("#app").innerHTML=LD);
  const q=!wait&&curQ();
  $("#app").innerHTML=wait?wView():q?((solo()?BA:B)?qView(q):LD):mView();
}

const hero=p=>`<div class="hero"><span class="pill">총결산 퀴즈 대회</span><h1>${esc(S.title)}</h1><p>${p}</p></div>`;
const wView=()=>hero('<span class="blink">곧 시작해요. 잠시만 기다려 주세요</span>')+'<div class="qa"><button class="pri" data-a="solo">혼자 풀기</button></div>';
const cell=(q,n)=>`<div class="cell${C.solved[q.id]?" done":""}" style="--n:${n}" ${adm||solo()?`data-a="open" data-id="${q.id}"`:""}><b>${esc(q.num)}</b>${q.icon?`<img src="${q.icon}" alt="">`:`<i class="qm">?</i>`}${adm?`<span class="ctl"><i data-a="editc" data-id="${q.id}">✎</i><i data-a="delq" data-id="${q.id}">✕</i></span>`:""}</div>`;
const scores=()=>{const m=Math.max(...S.teams.map(t=>+t.score||0));return `<div class="teams">${S.teams.map((t,i)=>`<div class="team${m>0&&+t.score==m?" lead":""}">`+(adm
  ?`<input class="tn" data-f="name" data-i="${i}" value="${esc(t.name)}"><div class="sc"><button data-a="sc" data-i="${i}" data-d="-10">−</button><input type="number" data-f="score" data-i="${i}" value="${t.score}"><button data-a="sc" data-i="${i}" data-d="10">＋</button></div>`
  :`<span class="tn">${esc(t.name)}</span><b class="sc">${t.score}</b>`)+`</div>`).join("")}</div>`};
const mView=()=>hero(solo()?"칸을 눌러 문제를 풀어보세요. 한 번 틀릴 때마다 점수가 절반이 돼요":adm?(S.started?"칸을 누르면 모두의 화면에 문제가 열려요":"지금은 참가자에게 대기 화면이 보여요. 준비가 끝나면 '게임 시작'을 누르세요"):"문제가 열리면 이 화면에 함께 나와요")
+`<div class="board"><div class="grid">${QL().map(cell).join("")}${adm?`<button class="cell add" data-a="addc" aria-label="문제 칸 추가">＋</button>`:""}</div></div>${solo()?mine():scores()}`;

const mine=()=>{const L=QL(),dn=L.length&&L.every(q=>me.solved[q.id]);
  return `<div class="mine"><div><span class="tn">내 점수</span><b class="sc">${me.score}<small> / ${mx()}</small></b></div>${dn?`<div class="qa"><button class="pri" data-a="share">점수 공유하기</button></div>`:`<span class="tn">${L.filter(q=>me.solved[q.id]).length} / ${L.length} 문제 완료</span>`}</div>`};
function qView(q){
  if(edit)return eView();
  const b=body(q),w=C.wrong[q.id]||[],sv=C.solved[q.id],L=b.text.length;
  return `<div class="qwrap"><div class="qcard"><span class="pts">${solo()?val(b,w):esc(b.score||0)}점</span>
${adm?`<div class="qa"><button data-a="editq">수정하기</button><button data-a="resetq">이 문제 초기화</button></div>`:""}
<div class="qt${L>140?" s3":L>60?" s2":""}">${esc(b.text)||'<span class="empty">문제가 아직 비어 있어요</span>'}</div>${b.img?`<img class="qi" src="${b.img}" alt="">`:""}</div>
<ol class="ch">${b.choices.map((c,i)=>c.trim()?`<li><button data-k="${i}" class="${sv&&i==b.answer?"ok":w.includes(i)?"no":""}" ${adm||solo()?`data-a="pick" data-i="${i}"`:""}><em>${i+1}</em>${esc(c)}</button></li>`:"").join("")}</ol>
${sv&&b.explain?`<div class="exp"><b>해설</b>${esc(b.explain)}</div>`:""}${solo()?`<div class="qa"><button data-a="back">목록으로</button>${sv?'<button class="pri" data-a="next">다음 문제 →</button>':""}</div>`:""}${adm&&sv?`<div class="award"><span>점수 주기</span>${S.teams.map((t,i)=>`<button data-a="award" data-i="${i}">${esc(t.name)} +${b.score||0}</button>`).join("")}</div>`:""}</div>`;
}

const eView=()=>`<div class="qwrap edit"><label>문제 점수<input type="number" data-e="score" value="${edit.score}"></label>
<label>문제<textarea data-e="text" rows="4">${esc(edit.text)}</textarea></label>
<div class="imgrow">${edit.img?`<img class="qi" src="${edit.img}" alt=""><button data-a="rmimg">사진 삭제</button>`:""}<label class="btn">사진 ${edit.img?"변경":"추가"}<input type="file" accept="image/*" data-e="img" hidden></label></div>
<p style="margin:14px 0 0;font-weight:700">선택지 <small style="font-weight:400">(왼쪽 라디오 = 정답)</small></p>
<ol class="ch">${edit.choices.map((c,i)=>`<li class="er"><input type="radio" name="ans" data-e="ans" data-i="${i}" ${edit.answer==i?"checked":""} aria-label="정답"><input data-e="ch" data-i="${i}" value="${esc(c)}" placeholder="선택지 ${i+1}"><button class="x" data-a="delch" data-i="${i}" aria-label="삭제">✕</button></li>`).join("")}</ol>
<div class="qa"><button data-a="addch">선택지 추가</button></div>
<label>해설 <small>(정답이 공개되면 선택지 아래에 나와요)</small><textarea data-e="explain" rows="3">${esc(edit.explain)}</textarea></label>
<div class="qa"><button class="pri" data-a="saveq">저장</button><button data-a="cancel">취소</button></div></div>`;

function cellModal(id){
  const q=id&&Q.find(x=>x.id==id);
  cd={id,icon:q?.icon||""};
  modal(`<h3>${id?"문제 칸 수정":"문제 칸 추가"}</h3>
<label>문제 번호<input id="cn" type="number" value="${q?q.num:(Q.at(-1)?.num||0)+1}" ${id?"disabled":""}></label>
<div><img id="cp" alt="" ${cd.icon?`src="${cd.icon}"`:"hidden"}></div>
<label>아이콘/사진<input id="cf" type="file" accept="image/*"></label>
<div class="qa"><button data-a="rmicon">아이콘 제거</button><button class="pri" data-a="savec">저장</button><button data-a="close">닫기</button></div>`);
}
const loginModal=()=>{modal(`<h3>관리자 로그인</h3><label>비밀번호<input id="lp" type="password" autocomplete="current-password"></label><div class="qa"><button class="pri" data-a="login">입장</button><button data-a="close">닫기</button></div>`);$("#lp").focus()};
const IMPFMT="#1 100\n문제 내용 (여러 줄 가능)\n- 선택지 하나\n- 정답 선택지 *\n- 선택지 셋\n- 선택지 넷\n해설: 생략해도 돼요\n\n#2\n다음 문제...";
const impModal=()=>modal(`<h3>문제 일괄 입력</h3><label>.txt 파일 선택 (UTF-8)<input id="impf" type="file" accept=".txt,text/plain"></label><label>또는 여기에 붙여넣기<textarea id="impt" rows="9" placeholder="${IMPFMT}"></textarea></label><small>문제는 <b>#번호 [점수]</b> 줄로 시작해요. 선택지는 -, 1), ① 로 시작하고, 정답 뒤에 *를 붙이거나 '정답: 2' 줄을 쓰세요. '해설:'은 생략해도 돼요.</small><div class="qa"><button class="pri" data-a="doimp">불러오기</button><button data-a="close">닫기</button></div>`);
function parseQ(t){
  return t.split(/^\s*#(?=\d)/m).slice(1).map(blk=>{
    const L=blk.split("\n"),h=L.shift().trim().match(/^(\d+)\s*(\d+)?/);if(!h)return null;
    const tx=[],ch=[];let an=-1,ex=null,m;
    for(const raw of L){
      const l=raw.trim();if(!l)continue;
      if(m=l.match(/^해설\s*[:：]\s*(.*)/)){ex=[m[1]];continue}
      if(m=l.match(/^정답\s*[:：]\s*(\d+)/)){an=m[1]-1;continue}
      if(ex){ex.push(l);continue}
      if(m=l.match(/^(?:[-•]|\d+[.)]|[①-⑩])\s*(.+)$/)){let c=m[1];if(/\*\s*$/.test(c)){c=c.replace(/\s*\*\s*$/,"");an=ch.length}ch.push(c.trim())}
      else if(!ch.length)tx.push(l);
    }
    const r={num:+h[1],text:tx.join("\n"),choices:ch,answer:an,explain:ex?ex.join("\n").trim():""};
    if(h[2])r.score=+h[2];return r;
  });
}
async function doExport(){
  const bs={};(await getDocs(collection(db,"qbody"))).forEach(d=>bs[d.id]=d.data());
  const out=Q.map(q=>{
    const b={score:0,text:"",choices:[],answer:-1,explain:"",...q,...bs[q.id]};
    const cs=b.choices.map((c,i)=>[c,i]).filter(x=>x[0].trim());
    if(!b.text.trim()&&!cs.length&&!b.explain)return "";
    return `#${q.num}${b.score?" "+b.score:""}\n${b.text}\n`+cs.map(([c,i])=>`- ${c}${i==b.answer?" *":""}`).join("\n")+(b.explain?`\n해설: ${b.explain}`:"");
  }).filter(Boolean);
  if(!out.length)return toast("내보낼 문제가 없어요");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+out.join("\n\n")+"\n"],{type:"text/plain;charset=utf-8"}));
  a.download=`퀴즈문제_${new Date().toISOString().slice(0,10).replace(/-/g,"")}.txt`;
  a.click();URL.revokeObjectURL(a.href);toast(out.length+"개 문제를 내보냈어요");
}
async function doImport(){
  const list=parseQ($("#impt").value).filter(Boolean);
  if(!list.length)return toast("불러올 문제가 없어요. 형식을 확인하세요");
  const dup=list.filter(x=>Q.some(q=>q.num==x.num)).map(x=>x.num);
  if(!confirm(`${list.length}개 문제를 불러옵니다.`+(dup.length?`\n이미 있는 ${dup.join(", ")}번은 문제·선택지·해설·정답이 덮어써져요. (사진, 아이콘은 유지)`:"")))return;
  const b=writeBatch(db);
  list.forEach(({num,...d})=>{b.set(doc(db,"questions",""+num),{num},{merge:true});b.set(BR(""+num),d,{merge:true})});
  await b.commit();modal();toast(list.length+"개 문제를 불러왔어요");
}
document.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id=="lp")document.querySelector('[data-a="login"]').click()});

document.addEventListener("click",async e=>{
  if(e.target.closest(".logo")){e.preventDefault();if(solo()&&me.current){me.current=null;save();draw(true)}if(adm&&S?.current){edit=null;upd({current:null})}return}
  const t=e.target.closest("[data-a]");if(!t)return;
  const a=t.dataset.a,id=t.dataset.id,i=+t.dataset.i;
  try{
    if(a=="solo")return soloOn();
    if(solo()&&await soloAct(a,id,i))return;
    if(a=="close")return modal();
    if(a=="adm"){if(adm)return A.signOut(auth);return loginModal()}
    if(a=="login"){await loadAuth();await A.signInWithEmailAndPassword(auth,ADMIN_EMAIL,$("#lp").value);return modal()}
    if(!adm)return;
    if(a=="start")return upd({started:true});
    if(a=="stop")return upd({started:false,current:null});
    if(a=="open"){edit=null;return upd({current:id})}
    if(a=="imp")return impModal();
    if(a=="exp")return doExport();
    if(a=="doimp")return doImport();
    if(a=="title"){const v=prompt("대회 제목",S.title);if(v)upd({title:v});return}
    if(a=="reset"){if(confirm("모든 문제를 처음 상태로 되돌리고 대기 화면으로 돌아갈까요? (점수는 유지됩니다)"))upd({solved:{},wrong:{},current:null,started:false});return}
    if(a=="sc"){const T=S.teams.map(x=>({...x}));T[i].score=(+T[i].score||0)+(+t.dataset.d);return upd({teams:T})}
    if(a=="addc")return cellModal();
    if(a=="editc")return cellModal(id);
    if(a=="rmicon"){cd.icon="";$("#cp").hidden=true;return}
    if(a=="savec"){
      const num=+$("#cn").value;if(!num)return toast("문제 번호를 입력하세요");
      if(!cd.id&&Q.some(x=>x.num==num))return toast("이미 있는 번호예요");
      await setDoc(doc(db,"questions",""+num),cd.id?{icon:cd.icon}:{num,icon:cd.icon},{merge:true});
      return modal();
    }
    if(a=="delq"){if(confirm(Q.find(x=>x.id==id).num+"번 문제 칸을 삭제할까요?")){deleteDoc(doc(db,"questions",id));deleteDoc(BR(id))}return}
    const q=S&&curQ();if(!q)return;
    const b=body(q);
    if(a=="pick"){
      if(S.solved[q.id]||(S.wrong[q.id]||[]).includes(i))return;
      if(b.answer<0)return toast("정답이 지정되지 않았어요. 수정하기에서 정답을 체크하세요");
      return i==b.answer?upd({[`solved.${q.id}`]:true}):upd({[`wrong.${q.id}`]:arrayUnion(i)});
    }
    if(a=="award"){const T=S.teams.map(x=>({...x}));T[i].score=(+T[i].score||0)+(+b.score||0);return upd({teams:T})}
    if(a=="resetq")return upd({[`solved.${q.id}`]:false,[`wrong.${q.id}`]:[]});
    if(a=="editq"){edit={score:b.score,text:b.text,img:b.img,choices:Array.from({length:Math.max(4,b.choices.length)},(_,k)=>b.choices[k]||""),answer:b.answer,explain:b.explain||""};return draw(true)}
    if(a=="cancel"){edit=null;return draw(true)}
    if(a=="rmimg"){edit.img="";return draw(true)}
    if(a=="addch"){edit.choices.push("");return draw(true)}
    if(a=="delch"){edit.choices.splice(i,1);edit.answer=edit.answer==i?-1:edit.answer>i?edit.answer-1:edit.answer;return draw(true)}
    if(a=="saveq"){
      await setDoc(BR(q.id),{score:+edit.score||0,text:edit.text,img:edit.img,choices:edit.choices,answer:edit.answer,explain:edit.explain||""});
      updateDoc(doc(db,"questions",q.id),{score:deleteField(),text:deleteField(),img:deleteField(),choices:deleteField(),answer:deleteField()}).catch(()=>{});
      edit=null;draw(true);toast("저장했어요");
    }
  }catch(err){const c=err.code||"";toast(/invalid-credential|wrong-password/.test(c)?"비밀번호가 맞지 않아요":/api-key/.test(c)?"app.js의 apiKey가 올바르지 않아요":"오류: "+(c||err.message))}
});

document.addEventListener("input",e=>{
  const k=e.target.dataset.e,i=+e.target.dataset.i;
  if(k=="score"||k=="text"||k=="explain")edit[k]=e.target.value;
  if(k=="ch")edit.choices[i]=e.target.value;
});
document.addEventListener("change",async e=>{
  const el=e.target,k=el.dataset.e,f=el.dataset.f,i=+el.dataset.i;
  if(el.id=="impf"&&el.files[0])$("#impt").value=await el.files[0].text();
  if(k=="ans")edit.answer=i;
  if(k=="img"&&el.files[0]){edit.img=await rz(el.files[0],700);draw(true)}
  if(el.id=="cf"&&el.files[0]){cd.icon=await rz(el.files[0],160);$("#cp").src=cd.icon;$("#cp").hidden=false}
  if(f&&adm){const T=S.teams.map(x=>({...x}));T[i][f]=f=="score"?+el.value||0:el.value;upd({teams:T})}
});

// ── 효과 (상태 변화를 감지하므로 참가자 화면에서도 똑같이 실행)
let ac;addEventListener("pointerdown",()=>{ac??=new AudioContext;ac.resume()});
function fx(p,n){
  const id=n.current;if(!p||!id||p.current!=id||!Q)return;
  const bt=i=>document.querySelector(`.ch button[data-k="${i}"]`),q=curQ();if(!q)return;
  if(n.solved[id]&&!p.solved[id]){bt(body(q).answer)?.classList.add("pop");stamp(true);boom();tone(true)}
  else{const a=p.wrong[id]||[],b=n.wrong[id]||[],i=b.find(x=>!a.includes(x));if(i!=null){bt(i)?.classList.add("hit");stamp(false);tone(false)}}
}
function stamp(ok){const d=document.createElement("div");d.className="stamp "+(ok?"ok":"no");d.textContent=ok?"정답!":"땡!";document.body.append(d);setTimeout(()=>d.remove(),1600)}
function boom(){
  if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  const c=document.createElement("canvas");c.className="fxc";c.width=innerWidth;c.height=innerHeight;document.body.append(c);
  const g=c.getContext("2d"),col=["#8a5cf0","#4ccf84","#ff6b81","#ffc933","#b79cff"];
  const P=Array.from({length:160},(_,i)=>({x:i%2?innerWidth:0,y:innerHeight*.75,vx:(i%2?-1:1)*(4+Math.random()*10),vy:-8-Math.random()*14,s:6+Math.random()*7,r:Math.random()*6,c:col[Math.random()*5|0]}));
  let f=0;(function t(){g.clearRect(0,0,c.width,c.height);P.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.4;p.vx*=.99;p.r+=.2;g.fillStyle=p.c;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore()});++f<170?requestAnimationFrame(t):c.remove()})();
}
function tone(ok){
  if(!ac)return;
  (ok?[523,659,784,1047]:[196,147]).forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*(ok?.1:.2);o.type=ok?"triangle":"sawtooth";o.frequency.value=f;g.gain.setValueAtTime(.18,t);g.gain.exponentialRampToValueAtTime(.001,t+.4);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.42)});
}
