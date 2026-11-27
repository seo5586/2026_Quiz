import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getFirestore,doc,collection,onSnapshot,setDoc,getDoc,getDocs,updateDoc,deleteDoc,writeBatch,arrayUnion}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ▼ Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹)의 config 값으로 교체
const cfg={apiKey:"AIzaSyARX2Wmx1xVAMo_teUP5bnNif4xXmNNbfE",authDomain:"quiz-f481c.firebaseapp.com",projectId:"quiz-f481c",appId:"1:125459576322:web:796d3fd3766d94735f591b"};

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

onSnapshot(SR,s=>{S={...DEF,...s.data()};draw()});
onSnapshot(QC,s=>{Q=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.num-b.num);draw()});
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

const mView=()=>`<h1 class="hero"><small>사랑하는교회 청년</small>${esc(S.title)}</h1>
<div class="grid">${Q.map(q=>`<div class="cell${S.solved[q.id]?" done":""}" ${adm?`data-a="open" data-id="${q.id}"`:""}><b>${esc(q.num)}</b>${q.icon?`<img src="${q.icon}" alt="">`:""}${adm?`<span class="ctl"><i data-a="editc" data-id="${q.id}">✎</i><i data-a="delq" data-id="${q.id}">✕</i></span>`:""}</div>`).join("")}${adm?`<button class="cell add" data-a="addc" aria-label="문제 칸 추가">＋</button>`:""}</div>
<div class="teams">${S.teams.map((t,i)=>adm
  ?`<div class="team"><input class="tn" data-f="name" data-i="${i}" value="${esc(t.name)}"><div class="sc"><button data-a="sc" data-i="${i}" data-d="-10">−</button><input type="number" data-f="score" data-i="${i}" value="${t.score}"><button data-a="sc" data-i="${i}" data-d="10">＋</button></div></div>`
  :`<div class="team"><span class="tn">${esc(t.name)}</span><b class="sc">${t.score}</b></div>`).join("")}</div>`;

function qView(q){
  if(edit)return eView();
  const w=S.wrong[q.id]||[],sv=S.solved[q.id];
  return `<div class="qwrap"><div class="pts">${esc(q.score||0)}점</div>
${adm?`<div class="qa"><button data-a="editq">수정하기</button><button data-a="resetq">이 문제 초기화</button></div>`:""}
<div class="qt">${esc(q.text)||'<span class="empty">문제가 아직 비어 있어요</span>'}</div>${q.img?`<img class="qi" src="${q.img}" alt="">`:""}
<ol class="ch">${(q.choices||[]).map((c,i)=>`<li><button class="${sv&&i==q.answer?"ok":w.includes(i)?"no":""}" ${adm?`data-a="pick" data-i="${i}"`:""}><em>${i+1}</em>${esc(c)}</button></li>`).join("")}</ol></div>`;
}

const eView=()=>`<div class="qwrap edit"><label>문제 점수<input type="number" data-e="score" value="${edit.score}"></label>
<label>문제<textarea data-e="text" rows="4">${esc(edit.text)}</textarea></label>
<div class="imgrow">${edit.img?`<img class="qi" src="${edit.img}" alt=""><button data-a="rmimg">사진 삭제</button>`:""}<label class="btn">사진 ${edit.img?"변경":"추가"}<input type="file" accept="image/*" data-e="img" hidden></label></div>
<p style="text-align:left;margin:14px 0 0;font-weight:700">선택지 <small style="font-weight:400">(왼쪽 라디오 = 정답)</small></p>
<ol class="ch">${edit.choices.map((c,i)=>`<li class="er"><input type="radio" name="ans" data-e="ans" data-i="${i}" ${edit.answer==i?"checked":""} aria-label="정답"><input data-e="ch" data-i="${i}" value="${esc(c)}" placeholder="선택지 ${i+1}"><button data-a="delch" data-i="${i}" aria-label="삭제">✕</button></li>`).join("")}</ol>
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
      await setDoc(doc(db,"questions",""+num),cdraft.id?{icon:cdraft.icon}:{num,icon:cdraft.icon,score:0,text:"",img:"",choices:[],answer:-1},{merge:true});
      return modal();
    }
    if(a=="delq"){if(confirm(Q.find(x=>x.id==id).num+"번 문제 칸을 삭제할까요?"))deleteDoc(doc(db,"questions",id));return}
    const q=S&&curQ();if(!q)return;
    if(a=="pick"){
      if(S.solved[q.id]||(S.wrong[q.id]||[]).includes(i))return;
      if(q.answer<0)return toast("정답이 지정되지 않았어요. 수정하기에서 정답을 체크하세요");
      return i==q.answer?upd({[`solved.${q.id}`]:true}):upd({[`wrong.${q.id}`]:arrayUnion(i)});
    }
    if(a=="resetq")return upd({[`solved.${q.id}`]:false,[`wrong.${q.id}`]:[]});
    if(a=="editq"){edit={score:q.score||0,text:q.text||"",img:q.img||"",choices:[...(q.choices||[])],answer:q.answer??-1};return draw(true)}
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
