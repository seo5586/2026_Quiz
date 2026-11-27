import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getFirestore,doc,collection,onSnapshot,setDoc,getDoc,getDocs,updateDoc,deleteDoc,writeBatch,arrayUnion}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ▼ Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹)의 config 값으로 교체
const cfg={apiKey:"YOUR_API_KEY",authDomain:"YOUR_PROJECT.firebaseapp.com",projectId:"YOUR_PROJECT",appId:"YOUR_APP_ID"};

const app=initializeApp(cfg),db=getFirestore(app),auth=getAuth(app);
const SR=doc(db,"game","state"),QC=collection(db,"questions");
const DEF={title:"2026년 00또래 총결산 퀴즈 대회",current:null,solved:{},wrong:{},teams:[1,2,3].map(n=>({name:n+"팀",score:0}))};
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const upd=o=>updateDoc(SR,o);
let S=null,Q=null,adm=false,edit=null,cdraft=null;
const curQ=()=>S.current&&Q.find(x=>x.id==S.current);

const toast=m=>{const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,2400)};
const modal=h=>{$("#modal").innerHTML=h?`<div class="ov"><div class="box">${h}</div></div>`:""};
const rz=(f,m)=>new Promise(r=>{const i=new Image();i.onload=()=>{const k=Math.min(1,m/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=i.width*k;c.height=i.height*k;c.getContext("2d").drawImage(i,0,0,c.width,c.height);r(c.toDataURL("image/jpeg",.8))};i.src=URL.createObjectURL(f)});

const er=e=>toast("데이터를 불러오지 못했어요: "+e.code);
onSnapshot(SR,s=>{const p=S;S={...DEF,...s.data()};draw();fx(p,S)},er);
onSnapshot(QC,s=>{Q=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.num-b.num);draw()},er);
onAuthStateChanged(auth,async u=>{adm=!!u;if(u)await init();draw(true)});

async function init(){
  if(!(await getDoc(SR)).exists())await setDoc(SR,DEF);
  if((await getDocs(QC)).empty){
    const b=writeBatch(db);
    for(let n=1;n<=25;n++)b.set(doc(db,"questions",""+n),n==1
      ?{num:1,icon:"",score:100,text:"대한민국의 수도는 어디일까요?",img:"",choices:["부산","서울","인천","대전"],answer:1}
      :{num:n,icon:"",score:0,text:"",img:"",choices:[],answer:-1});
    await b.commit();
  }
}

function draw(force){
  if(!S||!Q||(edit&&!force))return;
  $("#adm").innerHTML=adm?`<div class="admbar"><b>관리자 모드</b><button data-a="title">제목 수정</button><button data-a="reset">전체 초기화</button></div>`:"";
  $("#admbtn").textContent=adm?"로그아웃":"관리자";
  const q=curQ();
  $("#app").innerHTML=q?qView(q):mView();
}

const cell=q=>`<div class="cell${S.solved[q.id]?" done":""}" ${adm?`data-a="open" data-id="${q.id}"`:""}><b>${esc(q.num)}</b>${q.icon?`<img src="${q.icon}" alt="">`:`<i class="qm">?</i>`}${adm?`<span class="ctl"><i data-a="editc" data-id="${q.id}">✎</i><i data-a="delq" data-id="${q.id}">✕</i></span>`:""}</div>`;
const scores=()=>{const m=Math.max(...S.teams.map(t=>+t.score||0));return `<div class="teams">${S.teams.map((t,i)=>`<div class="team${m>0&&+t.score==m?" lead":""}">`+(adm
  ?`<input class="tn" data-f="name" data-i="${i}" value="${esc(t.name)}"><div class="sc"><button data-a="sc" data-i="${i}" data-d="-10">−</button><input type="number" data-f="score" data-i="${i}" value="${t.score}"><button data-a="sc" data-i="${i}" data-d="10">＋</button></div>`
  :`<span class="tn">${esc(t.name)}</span><b class="sc">${t.score}</b>`)+`</div>`).join("")}</div>`};
const mView=()=>`<div class="hero"><span class="pill">총결산 퀴즈 대회</span><h1>${esc(S.title)}</h1><p>${adm?"칸을 누르면 모두의 화면에 문제가 열려요":"진행자가 문제를 열면 이 화면에 함께 나와요"}</p></div>
<div class="board"><div class="grid">${Q.map(cell).join("")}${adm?`<button class="cell add" data-a="addc" aria-label="문제 칸 추가">＋</button>`:""}</div></div>${scores()}`;

function qView(q){
  if(edit)return eView();
  const w=S.wrong[q.id]||[],sv=S.solved[q.id];
  return `<div class="qwrap"><div class="strip">${Q.map(x=>`<span class="${x.id==q.id?"on":S.solved[x.id]?"dn":""}" ${adm?`data-a="open" data-id="${x.id}"`:""}>${esc(x.num)}</span>`).join("")}</div>
<div class="qcard"><span class="pts">${esc(q.score||0)}점</span>
${adm?`<div class="qa"><button data-a="editq">수정하기</button><button data-a="resetq">이 문제 초기화</button></div>`:""}
<div class="qt">${esc(q.text)||'<span class="empty">문제가 아직 비어 있어요</span>'}</div>${q.img?`<img class="qi" src="${q.img}" alt="">`:""}</div>
<ol class="ch">${(q.choices||[]).map((c,i)=>c.trim()?`<li><button data-k="${i}" class="${sv&&i==q.answer?"ok":w.includes(i)?"no":""}" ${adm?`data-a="pick" data-i="${i}"`:""}><em>${i+1}</em>${esc(c)}</button></li>`:"").join("")}</ol>
${adm&&sv?`<div class="award"><span>점수 주기</span>${S.teams.map((t,i)=>`<button data-a="award" data-i="${i}">${esc(t.name)} +${q.score||0}</button>`).join("")}</div>`:""}${scores()}</div>`;
}

const eView=()=>`<div class="qwrap edit"><label>문제 점수<input type="number" data-e="score" value="${edit.score}"></label>
<label>문제<textarea data-e="text" rows="4">${esc(edit.text)}</textarea></label>
<div class="imgrow">${edit.img?`<img class="qi" src="${edit.img}" alt=""><button data-a="rmimg">사진 삭제</button>`:""}<label class="btn">사진 ${edit.img?"변경":"추가"}<input type="file" accept="image/*" data-e="img" hidden></label></div>
<p style="text-align:left;margin:14px 0 0;font-weight:700">선택지 <small style="font-weight:400">(왼쪽 라디오 = 정답)</small></p>
<ol class="ch">${edit.choices.map((c,i)=>`<li class="er"><input type="radio" name="ans" data-e="ans" data-i="${i}" ${edit.answer==i?"checked":""} aria-label="정답"><input data-e="ch" data-i="${i}" value="${esc(c)}" placeholder="선택지 ${i+1}"><button class="x" data-a="delch" data-i="${i}" aria-label="삭제">✕</button></li>`).join("")}</ol>
<div class="qa"><button data-a="addch">선택지 추가</button><button class="pri" data-a="saveq">저장</button><button data-a="cancel">취소</button></div></div>`;

function cellModal(id){
  const q=id&&Q.find(x=>x.id==id);
  cdraft={id,icon:q?.icon||""};
  modal(`<h3>${id?"문제 칸 수정":"문제 칸 추가"}</h3>
<label>문제 번호<input id="cn" type="number" value="${q?q.num:(Q.at(-1)?.num||0)+1}" ${id?"disabled":""}></label>
<div><img id="cp" alt="" ${cdraft.icon?`src="${cdraft.icon}"`:"hidden"}></div>
<label>아이콘/사진<input id="cf" type="file" accept="image/*"></label>
<div class="qa"><button data-a="rmicon">아이콘 제거</button><button class="pri" data-a="savec">저장</button><button data-a="close">닫기</button></div>`);
}

function loginModal(){
  modal(`<h3>관리자 로그인</h3><label>이메일<input id="le" type="email" autocomplete="username"></label><label>비밀번호<input id="lp" type="password" autocomplete="current-password"></label>
<div class="qa"><button class="pri" data-a="login">로그인</button><button data-a="close">닫기</button></div>`);
}

document.addEventListener("click",async e=>{
  if(e.target.closest(".logo")){e.preventDefault();if(adm&&S?.current){edit=null;upd({current:null})}return}
  const t=e.target.closest("[data-a]");if(!t)return;
  const a=t.dataset.a,id=t.dataset.id,i=+t.dataset.i;
  try{
    if(a=="adm")return adm?signOut(auth):loginModal();
    if(a=="close")return modal();
    if(a=="login"){await signInWithEmailAndPassword(auth,$("#le").value,$("#lp").value);return modal()}
    if(!adm)return;
    if(a=="open")return upd({current:id});
    if(a=="title"){const v=prompt("대회 제목",S.title);if(v)upd({title:v});return}
    if(a=="reset"){if(confirm("모든 문제를 처음 상태로 되돌릴까요? (점수는 유지됩니다)"))upd({solved:{},wrong:{},current:null});return}
    if(a=="sc"){const T=S.teams.map(x=>({...x}));T[i].score=(+T[i].score||0)+(+t.dataset.d);return upd({teams:T})}
    if(a=="addc")return cellModal();
    if(a=="editc")return cellModal(id);
    if(a=="rmicon"){cdraft.icon="";$("#cp").hidden=true;return}
    if(a=="savec"){
      const num=+$("#cn").value;if(!num)return toast("문제 번호를 입력하세요");
      if(!cdraft.id&&Q.some(x=>x.num==num))return toast("이미 있는 번호예요");
      await setDoc(doc(db,"questions",""+num),cdraft.id?{icon:cdraft.icon}:{num,icon:cdraft.icon,score:0,text:"",img:"",choices:["","","",""],answer:-1},{merge:true});
      return modal();
    }
    if(a=="delq"){if(confirm(Q.find(x=>x.id==id).num+"번 문제 칸을 삭제할까요?"))deleteDoc(doc(db,"questions",id));return}
    const q=S&&curQ();if(!q)return;
    if(a=="pick"){
      if(S.solved[q.id]||(S.wrong[q.id]||[]).includes(i))return;
      if(q.answer<0)return toast("정답이 지정되지 않았어요. 수정하기에서 정답을 체크하세요");
      return i==q.answer?upd({[`solved.${q.id}`]:true}):upd({[`wrong.${q.id}`]:arrayUnion(i)});
    }
    if(a=="award"){const T=S.teams.map(x=>({...x}));T[i].score=(+T[i].score||0)+(+q.score||0);return upd({teams:T})}
    if(a=="resetq")return upd({[`solved.${q.id}`]:false,[`wrong.${q.id}`]:[]});
    if(a=="editq"){edit={score:q.score||0,text:q.text||"",img:q.img||"",choices:Array.from({length:Math.max(4,(q.choices||[]).length)},(_,k)=>(q.choices||[])[k]||""),answer:q.answer??-1};return draw(true)}
    if(a=="cancel"){edit=null;return draw(true)}
    if(a=="rmimg"){edit.img="";return draw(true)}
    if(a=="addch"){edit.choices.push("");return draw(true)}
    if(a=="delch"){edit.choices.splice(i,1);edit.answer=edit.answer==i?-1:edit.answer>i?edit.answer-1:edit.answer;return draw(true)}
    if(a=="saveq"){
      await updateDoc(doc(db,"questions",q.id),{score:+edit.score||0,text:edit.text,img:edit.img,choices:edit.choices,answer:edit.answer});
      edit=null;draw(true);toast("저장했어요");
    }
  }catch(err){toast(err.code=="auth/invalid-credential"?"이메일 또는 비밀번호가 맞지 않아요":"오류: "+(err.code||err.message))}
});

document.addEventListener("input",e=>{
  const k=e.target.dataset.e,i=+e.target.dataset.i;
  if(k=="score"||k=="text")edit[k]=e.target.value;
  if(k=="ch")edit.choices[i]=e.target.value;
});

document.addEventListener("change",async e=>{
  const el=e.target,k=el.dataset.e,f=el.dataset.f,i=+el.dataset.i;
  if(k=="ans")edit.answer=i;
  if(k=="img"&&el.files[0]){edit.img=await rz(el.files[0],900);draw(true)}
  if(el.id=="cf"&&el.files[0]){cdraft.icon=await rz(el.files[0],240);$("#cp").src=cdraft.icon;$("#cp").hidden=false}
  if(f&&adm){const T=S.teams.map(x=>({...x}));T[i][f]=f=="score"?+el.value||0:el.value;upd({teams:T})}
});

// ── 효과: 정답/오답 연출 (상태 변화를 감지하므로 참가자 화면에서도 똑같이 실행됨)
let ac;addEventListener("pointerdown",()=>{ac??=new AudioContext;ac.resume()});
const still=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
function fx(p,n){
  const id=n.current;if(!p||!id||p.current!=id)return;
  const bt=i=>document.querySelector(`.ch button[data-k="${i}"]`),q=curQ();
  if(n.solved[id]&&!p.solved[id]){bt(q.answer)?.classList.add("pop");stamp(true);boom();tone(true)}
  else{const a=p.wrong[id]||[],b=n.wrong[id]||[],i=b.find(x=>!a.includes(x));if(i!=null){bt(i)?.classList.add("hit");stamp(false);tone(false)}}
}
function stamp(ok){const d=document.createElement("div");d.className="stamp "+(ok?"ok":"no");d.textContent=ok?"정답!":"땡!";document.body.append(d);setTimeout(()=>d.remove(),1600)}
function boom(){
  if(still())return;
  const c=document.createElement("canvas");c.className="fxc";c.width=innerWidth;c.height=innerHeight;document.body.append(c);
  const g=c.getContext("2d"),col=["#6f55a8","#5d7a2e","#c4566a","#f5b400","#a58ee0"];
  const P=Array.from({length:160},(_,i)=>({x:i%2?innerWidth:0,y:innerHeight*.75,vx:(i%2?-1:1)*(4+Math.random()*10),vy:-8-Math.random()*14,s:6+Math.random()*7,r:Math.random()*6,c:col[Math.random()*5|0]}));
  let f=0;(function t(){g.clearRect(0,0,c.width,c.height);P.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.4;p.vx*=.99;p.r+=.2;g.fillStyle=p.c;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore()});++f<170?requestAnimationFrame(t):c.remove()})();
}
function tone(ok){
  if(!ac)return;
  (ok?[523,659,784,1047]:[196,147]).forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*(ok?.1:.2);o.type=ok?"triangle":"sawtooth";o.frequency.value=f;g.gain.setValueAtTime(.18,t);g.gain.exponentialRampToValueAtTime(.001,t+.4);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.42)});
}
