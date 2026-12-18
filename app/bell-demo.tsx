import {useEffect,useMemo,useRef,useState} from "react";
import {QRCodeSVG} from "qrcode.react";
import {ArrowLeft,ArrowRight,BellRing,BusFront,Check,CheckCircle2,CircleHelp,Clock3,Copy,ExternalLink,
  MapPin,Monitor,Navigation,QrCode,Radio,RotateCcw,Smartphone,Users,Volume2,WifiOff,X} from "lucide-react";
import {bounds,offer,phase,progress,rates,ticket,type BellAction,type BellState} from "@/lib/bell";
import {defaultDate,clock,places,villages,vehicleName,type Vehicle,type Village} from "@/lib/trips";
import {itinerary,positionAt,duration,hms} from "@/lib/motion";
import {km} from "@/lib/roads";
import {parseJoin,relayOrigin,useRelay,type Control,type Session} from "@/lib/remote";
import {DispatchMap} from "./dispatch-map";
import {Modal} from "./ui";
import type {Drive} from "./drive-sync";

const store="mb.station.host.1";
const stages=["단말 연결","호출벨","배차 확정","차량 이동","승차지 도착","탑승 완료","하차 완료"];
const tutorial=[
  ["노트북","휴대폰 카메라로 QR을 스캔하세요. 한 기기로 연습하려면 ‘단말 새 창’을 누르세요."],
  ["휴대폰","출발 정류장과 목적지, 인원을 확인하고 파란색 ‘호출벨 누르기’를 누르세요."],
  ["노트북","호출번호와 인원을 대조하고 추천 차량을 확인하세요. ‘배차 확정’을 누르면 단말에 지도가 뜹니다."],
  ["두 화면","차량 위치와 승차지 도착 예정시각을 비교하세요. 배속을 바꾸거나 잠시 멈춰도 함께 반영됩니다."],
  ["휴대폰","차량이 정류장에서 기다립니다. 차량 번호를 확인하고 ‘탑승 완료’를 눌러 주세요."],
  ["두 화면","탑승 확인이 관제에 전달됐습니다. 파란 경로를 따라 읍내 하차지까지 이동합니다."],
  ["노트북","운행이 끝났습니다. ‘다시 시연’을 누르면 휴대폰을 다시 연결하지 않고 다음 호출을 받을 수 있습니다."]
];
type Send=(a:BellAction)=>void;
const stamp=(at:number)=>new Date(at).toLocaleTimeString("ko-KR",{timeZone:"Asia/Seoul",hour12:false,hour:"2-digit",minute:"2-digit",second:"2-digit"});
function recover(){
  try{const s=JSON.parse(sessionStorage.getItem(store)||"null");if(s?.expires>Date.now()+1000&&s.id&&s.host&&s.join)return s as Session}catch{}
}
function getRoom(){
  return fetch(relayOrigin()+"/api/connect?mode=bell",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(12000)})
    .then(async res=>{if(!res.ok)throw Error();const session=await res.json() as Session&{bell?:boolean};
      if(!session.bell||!session.host||!session.join||!session.id)throw Error();
      try{sessionStorage.setItem(store,JSON.stringify(session))}catch{}
      return session});
}

function Steps({index,guided,phone,help}:{index:number;guided:boolean;phone:boolean;help:()=>void}){
  return <div className="bell-steps">
    {!phone&&<ol aria-label="시연 진행 순서">{stages.map((label,i)=><li key={label} aria-current={index===i?"step":undefined}
      className={i<index?"past":i===index?"now":""}><b>{i<index?<Check size={15}/>:i+1}</b>{label}</li>)}</ol>}
    {guided&&<div className="bell-tip" role="status">
      <strong>{index+1} / {stages.length} · {tutorial[index][0]}</strong>
      <span>{tutorial[index][1]}</span><button onClick={help} aria-label="안내 접기"><X size={18}/></button>
    </div>}
  </div>;
}

function QRPanel({room,link,waiting}:{room:Session;link:string;waiting:boolean}){
  const [copied,show]=useState(false);
  return <div className="bell-qr">
    <a href={link} target="_blank" rel="noopener noreferrer" className="qr-paper" aria-label="이 QR의 정류장 단말 새 창에서 열기">
      <QRCodeSVG value={link} level="M" marginSize={4} size={275} title="호출벨 정류장 단말 연결 QR 코드"/>
    </a>
    <b><Radio size={17}/>{waiting?"스캔 대기 중":"정류장 단말 연결됨"}</b>
    <small>{stamp(room.expires).slice(0,5)}까지 유효 · 발급 후 1시간</small>
    <div><a target="_blank" rel="noopener noreferrer" href={link}><ExternalLink size={16}/>단말 새 창</a>
    <button onClick={async()=>{try{await navigator.clipboard.writeText(link);show(true)}catch{window.prompt("단말 연결 링크",link)}}}>
      <Copy size={16}/>{copied?"복사 완료":"링크 복사"}</button></div>
  </div>;
}

function StationForm({send,disabled}:{send:Send;disabled:boolean}){
  const [origin,station]=useState<Village>("A");
  const [people,count]=useState(1);
  const [place,to]=useState("읍내 의원");
  return <div className="bell-form">
    <div className="bell-overline"><MapPin size={18}/>정류장 호출</div>
    <h1>어디로 가시나요?</h1>
    <label>출발 정류장<select aria-label="출발 정류장" value={origin} onChange={e=>station(e.target.value as Village)}>
      {Object.entries(villages).map(([k,v])=><option value={k} key={k}>{v.title}</option>)}</select></label>
    <label>목적지<select aria-label="목적지" value={place} onChange={e=>to(e.target.value)}>
      {places.map(p=><option key={p}>{p}</option>)}</select></label>
    <div className="bell-count"><b><Users size={21}/>탑승 인원</b>
      <div><button aria-label="한 명 줄이기" onClick={()=>count(people-1)} disabled={people===1}>−</button>
      <strong>{people}명</strong><button aria-label="한 명 늘리기" onClick={()=>count(people+1)} disabled={people===6}>＋</button></div>
    </div>
    <button disabled={disabled} className="bell-primary ring" onClick={()=>send({type:"ring",people,origin,place})}>
      <BellRing size={30}/>{disabled?"연결 확인 중":"호출벨 누르기"}</button>
    <p className="bell-note">호출하면 관제에 바로 접수됩니다.<br/>시연용 단말로 실제 차량은 호출되지 않습니다.</p>
  </div>
}

function Receipt({state:s}:{state:BellState}){
  const c=s.call!;
  return <dl className="bell-receipt">
    <div><dt>호출번호</dt><dd>{ticket(s)}</dd></div>
    <div><dt>승차지</dt><dd>{villages[c.origin].title}</dd></div>
    <div><dt>목적지</dt><dd>{c.place}</dd></div>
    <div><dt>탑승 인원</dt><dd>{c.people}명</dd></div>
    <div><dt>접수 시간</dt><dd>{stamp(c.receivedAt)}</dd></div>
  </dl>
}

function DispatchCard({s,disabled,send}:{s:BellState;disabled:boolean;send:Send}){
  const c=s.call!,canTaxi=c.people<=2;
  const [vehicle,pick]=useState<Vehicle>(canTaxi?"T1":"V1");
  const [speed,setSpeed]=useState(60);
  const ride=offer(s,vehicle);
  return <div className="bell-duo dispatch-confirm">
    <section><div className="bell-overline"><BellRing size={19}/>정류장 단말 · 신규 호출</div>
      <h2 role="status">호출이 접수됐습니다</h2>
      <Receipt state={s}/>
    </section>
    <section><div className="bell-overline"><BusFront size={20}/>배차 제안</div>
      <h2>배차할 차량을 확인하세요</h2>
      <div className="fleet">{(["T1","V1"] as Vehicle[]).map(v=>
        <button key={v} aria-pressed={vehicle===v} disabled={v==="T1"&&!canTaxi} onClick={()=>pick(v)}>
          <b>{vehicleName[v]}{vehicle===v&&<CheckCircle2 size={17}/>}</b>
          <span>{v==="T1"?"최대 2명":"최대 6명"}{(canTaxi?"T1":"V1")===v?" · 추천":""}</span>
        </button>)}</div>
      <div className="bell-times">
        <div><span>승차지까지</span><b>{km(ride.emptyM)} · {ride.emptyMin}분</b></div>
        <div><span>승차 예정</span><b>{clock(ride.pickup)}</b></div>
        <div><span>하차 예정</span><b>{clock(ride.drop)}</b></div>
      </div>
      <p className="bell-note">시연 시각 {clock(ride.dispatch)}에 읍내에서 출발합니다. 하차 후 {c.place}까지 도보 2분을 가정합니다.</p>
      <div className="bell-confirm"><label>시연 속도<select aria-label="출발 배속" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
        {rates.map(rate=><option key={rate} value={rate}>{rate}배속</option>)}</select></label>
        <button className="bell-primary" disabled={disabled} onClick={()=>send({type:"dispatch",vehicle,speed})}>배차 확정<ArrowRight size={20}/></button></div>
    </section>
  </div>
}

function LiveRide({s,phone,send,index,disabled,skew}:{s:BellState;phone:boolean;send:Send;index:number;disabled:boolean;skew:number}){
  const c=s.call!,ride=s.ride!,p=s.play!,arrived=index===4;
  const drive=useMemo<Drive>(()=>({
    date:defaultDate,leg:"out",id:ride.id,policy:"fifo",limit:120,revision:s.round,run:"station."+s.round,
    total:bounds(s).total,confirmed:true,demo:true,on:true,speed:p.speed,paused:arrived||p.paused,
    at:p.at-skew,offset:arrived?bounds(s).pickup:p.offset,stopAt:bounds(s).max,
    bellLeg:arrived?"arrived":s.boardedAt?"boarded":"coming"
  }),[s,skew,arrived,ride,p]);
  const delay=useRef<number|undefined>(undefined);
  useEffect(()=>()=>{window.clearTimeout(delay.current);window.speechSynthesis?.cancel()},[s.round]);
  const control=(change:Control)=>{
    if(disabled)return;
    window.clearTimeout(delay.current);
    if(change.offset!==undefined&&change.paused===undefined)delay.current=window.setTimeout(()=>send({type:"adjust",change}),65);
    else send({type:"adjust",change});
  };
  const [spoken,say]=useState("");
  useEffect(()=>{say("");if(arrived&&phone)navigator.vibrate?.([100,75,100])},[index,phone]);
  function speak(){
    const m=positionAt(itinerary(ride),progress(s,Date.now()+skew));
    const text=arrived?"차량이 도착했습니다. 탑승 완료를 눌러 주세요.":m.done?"하차지에 도착했습니다.":
      (m.empty?"승차지":"하차지")+"까지 약 "+duration(m.left)+" 남았습니다. 도착 예정은 "+hms(m.next).slice(0,5).replace(":","시 ")+"분입니다.";
    say(text);
    if(window.speechSynthesis&&window.SpeechSynthesisUtterance){
      window.speechSynthesis.cancel();const speech=new SpeechSynthesisUtterance(text);
      speech.lang="ko-KR";speech.rate=.9;window.speechSynthesis.speak(speech);
    }
  }
  return <>
    <div className={"bell-run"+(index>=4?" good":"")}>
      <div><b>{ticket(s)} · {vehicleName[ride.vehicle]}</b><span>{villages[c.origin].short} → {c.place} · {c.people}명</span></div>
      <strong role="status">{["","","","배차 확정 · 승차지로 이동 중","정류장 도착 · 탑승 대기","탑승 완료 · 읍내로 이동 중","하차 완료"][index]}</strong>
      {!phone&&index===3&&<button className="outline" disabled={disabled} onClick={()=>control({offset:bounds(s).pickup,paused:true})}>승차지 도착으로 이동</button>}
      {!phone&&index===5&&<button className="outline" disabled={disabled} onClick={()=>control({offset:bounds(s).total,paused:true})}>하차지 도착으로 이동</button>}
    </div>
    {arrived&&phone&&<button disabled={disabled} className="bell-primary board-now" onClick={()=>send({type:"board"})}><CheckCircle2/>탑승 완료</button>}
    <DispatchMap leg="out" station={phone} selected={ride} ride={ride} confirmed active blocked={disabled}
      drive={drive} remote={control} preview={()=>{}} guided/>
    {phone?<div className="phone-help"><button onClick={speak}><Volume2/>음성 안내 듣기</button><span>{spoken||"관제와 재생·배속이 동기화됩니다."}</span></div>:
    <div className="bell-record"><Clock3 size={17}/>실제 처리 시각
      <span>호출 접수 {stamp(c.receivedAt)}</span><span>배차 확정 {stamp(s.confirmedAt!)}</span>
      <span>탑승 확인 {s.boardedAt?stamp(s.boardedAt):"대기"}</span></div>}
  </>;
}

export function BellDemo({hash}:{hash:string}){
  const phone=hash.startsWith("#stop/");
  const join=phone?parseJoin(hash.replace("#stop/","#phone/").replace(/\/guide$/,"")):null;
  const [guided,toggle]=useState(hash==="#tutorial"||hash.endsWith("/guide"));
  const [room,setRoom]=useState<Session|undefined>(()=>phone?undefined:recover());
  const [state,setState]=useState<BellState>();
  const [modal,show]=useState("");
  const [error,fail]=useState("");
  const [busy,working]=useState(false);
  const [retry,again]=useState(0);
  const [,refresh]=useState(0);
  const busyTimer=useRef<number|undefined>(undefined);
  const creating=useRef(false);
  const link=room?relayOrigin()+"/#stop/"+room.id+"."+room.join+(guided?"/guide":""):"";
  const relay=useRelay(join?.id||room?.id||"",join?.key||room?.host||"",m=>{
    if(m.type==="bell"||m.type==="callError"){
      window.clearTimeout(busyTimer.current);working(false);
      if(m.type==="callError"){fail("저장에 실패했습니다. 다시 눌러 주세요.");return}
      fail("");setState(m.state);
    }
  });
  const {host,phones,skew,send}=relay;
  const online=relay.state==="online"&&skew!==null&&!!state;
  const linked=online&&(phone?host:phones>0);
  const ended=relay.state==="ended"||(phone&&!join);
  const disabled=!online||busy||(phone&&!host);
  const status=ended?"연결 종료":linked?(phone?"관제 연동 중":"단말 "+phones+"대 연결"):online?(phone?"관제 대기":"단말 대기"):relay.state==="retry"?"재연결 중":"연결 중";
  function submit(a:BellAction){
    if(disabled||!state)return;
    if(a.type!=="adjust"){
      working(true);fail("");
      window.clearTimeout(busyTimer.current);
      busyTimer.current=window.setTimeout(()=>{working(false);fail("응답을 기다리고 있습니다. 다시 눌러도 중복 접수되지 않습니다.")},6000);
    }
    send({...a,round:state.round});
  }
  function renew(){
    if(room)send({type:"end"});
    try{sessionStorage.removeItem(store)}catch{}
    show("");setRoom(undefined);setState(undefined);fail("");again(n=>n+1);
  }
  useEffect(()=>{
    if(phone||room||creating.current)return;
    creating.current=true;
    getRoom().then(next=>setRoom(next)).catch(()=>fail("연결을 준비하지 못했습니다. 네트워크를 확인하세요.")).finally(()=>{creating.current=false});
  },[phone,room,retry]);
  useEffect(()=>()=>window.clearTimeout(busyTimer.current),[]);
  const stage=state?phase(state,Date.now()+(skew??0)):"ready";
  const index=stage==="ready"?(linked||phone?1:0):stage==="requested"?2:stage==="coming"?3:stage==="arrived"?4:stage==="boarded"?5:6;
  useEffect(()=>{
    if(!state?.play||state.play.paused||skew===null||(index!==3&&index!==5))return;
    const left=bounds(state).max-progress(state,Date.now()+skew);
    const trigger=()=>refresh(n=>n+1);
    const timer=window.setTimeout(trigger,Math.max(0,Math.ceil(left*1000/state.play.speed))+8);
    document.addEventListener("visibilitychange",trigger);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",trigger)};
  },[state,index,skew]);
  useEffect(()=>{
    if(index===2||index===4||index===5){show("");window.scrollTo({top:0,behavior:"instant"})}
    if(index===1)show(old=>old==="qr"?"":old);
  },[index]);
  const help=()=>{if(guided)show("help");else toggle(true)};
  const exit=()=>{
    if(!phone){send({type:"end"});try{sessionStorage.removeItem(store)}catch{}}
    location.hash="dispatch";
  };
  const disconnected=ended||relay.state==="error"||(!room&&!phone&&!!error);
  return <div className={"bell-demo"+(phone?" is-phone":"")}>
    <header className="bell-top"><div className="wrap">
      <a className="bell-logo" href="#bookings" aria-label="마중벨 메인" title="메인으로 이동"><span className="logo"><BusFront size={26}/></span><b>마중벨</b><span>{phone?"정류장 단말":"배차관제"}</span></a>
      <div className="bell-tools">
        <span className={"bell-status"+(linked?" online":"")} role="status">{linked?<Radio size={16}/>:<WifiOff size={16}/>}{status}</span>
        {!phone&&room&&index!==0&&<button onClick={()=>show("qr")}><QrCode size={17}/>QR 다시 보기</button>}
        <button className="bell-help" aria-label="사용 안내 보기" title="호출부터 탑승까지" onClick={help}><CircleHelp size={24}/></button>
      </div>
    </div></header>
    <main className={phone?"phone-board bell-phone":"wrap bell-host"}>
      {!phone&&<div className="bell-title"><div>
        <h1>{guided?"호출부터 탑승까지":"실시간 호출 관제"}</h1><span>정류장 호출벨 시연</span></div>
        <button className="text-btn" onClick={()=>state?.call?show("exit"):exit()}><ArrowLeft size={17}/>일반 관제</button>
      </div>}
      {!disconnected&&<Steps index={index} guided={guided} phone={phone} help={()=>toggle(false)}/>}
      {error&&!disconnected&&<p className="notice error" role="alert">{error}</p>}
      {disconnected?<div className="phone-wait"><WifiOff size={38}/><h2>{ended?"시연 연결이 종료됐습니다":"연결을 확인해 주세요"}</h2>
        <p>{phone?"노트북의 휴대폰 연결에서 새 QR을 스캔하세요.":error||"새 QR 코드로 단말을 다시 연결할 수 있습니다."}</p>
        {!phone&&<button className="primary" onClick={renew}>새 QR 만들기</button>}
        {!ended&&<button className="outline" onClick={()=>location.reload()}>다시 연결</button>}</div>:
      !online||!state?<div className="phone-wait"><Radio size={38}/><h2>{relay.state==="retry"?"다시 연결하고 있습니다":"시연 연결 중"}</h2></div>:
      <>
        {phone&&!host&&<p className="notice" role="status">노트북에서 호출 관제를 열어 주세요. 연결이 복구되면 이어서 진행할 수 있습니다.</p>}
        {index<=1?!phone&&room?<div className="bell-duo setup">
          <section className="bell-scan"><QRPanel room={room} link={link} waiting={!linked}/></section>
          <section className="bell-instructions">
            <div className="bell-overline">{linked?<CheckCircle2 size={20}/>:<Smartphone size={20}/>}{linked?"정류장 단말 연결 완료":"휴대폰 연결"}</div>
            <h2>{linked?"첫 호출을 기다리고 있습니다":"휴대폰으로 QR을 스캔하세요"}</h2>
            <p>{linked?"휴대폰에서 호출벨을 누르면 이 자리에 호출번호와 배차 제안이 표시됩니다.":"기본 카메라로 스캔하면 로그인 없이 정류장 단말이 열립니다. 노트북은 이 화면을 유지하세요."}</p>
            <div className="bell-hints"><span><BellRing/>휴대폰에서 호출벨 누르기</span>
            <span><Monitor/>노트북에서 배차 확정하기</span><span><Navigation/>차량 도착 후 휴대폰에서 탑승 확인하기</span></div>
            {!guided&&<button className="text-btn" onClick={()=>toggle(true)}><CircleHelp size={18}/>단계별 안내 켜기</button>}
          </section>
        </div>:<StationForm send={submit} disabled={disabled}/>:
        index===2?phone?<section className="bell-pending"><div className="pending-icon"><CheckCircle2 size={42}/></div>
          <h1 role="status">호출이 접수됐습니다</h1><p>차량을 배정하고 있습니다.<br/>확정되면 위치와 도착 시간이 표시됩니다.</p>
          <Receipt state={state}/><div className="waiting-flag"><Clock3 size={18}/>배차 대기 중</div>
        </section>:<DispatchCard key={state.round} s={state} send={submit} disabled={disabled}/>:
        <LiveRide s={state} phone={phone} index={index} skew={skew??0} disabled={disabled} send={submit}/>}
        {!phone&&<div className="bell-foot">
          <span>모의 운행 · 기존 예약과 분리된 1시간 시연입니다.</span>
          {index<2&&<a href="#tour">예약관리부터 운행통계까지 전체 안내<ArrowRight size={16}/></a>}
          {index>=2&&<button className={index===6?"primary":"text-btn"} onClick={()=>index>=5?submit({type:"reset"}):show("reset")} disabled={disabled}>
            <RotateCcw size={16}/>다시 시연</button>}
          <button className="text-btn" onClick={()=>show("exit")}>연결 종료</button>
        </div>}
      </>}
    </main>
    {modal==="qr"&&room&&<Modal title="정류장 단말 연결" onClose={()=>show("")}><QRPanel room={room} link={link} waiting={!linked}/></Modal>}
    {modal==="help"&&<Modal title="호출부터 탑승까지" onClose={()=>show("")}>
      <ol className="bell-help-list">{stages.map((label,i)=><li key={label} aria-current={index===i?"step":undefined}>
        <b>{i+1}. {label} · {tutorial[i][0]}</b><span>{tutorial[i][1]}</span></li>)}</ol>
      <div className="actions end"><button className="primary" onClick={()=>show("")}>시연 계속하기</button></div>
    </Modal>}
    {(modal==="exit"||modal==="reset")&&<Modal title={modal==="exit"?"단말 연결을 종료할까요?":"처음부터 다시 시연할까요?"} onClose={()=>show("")}>
      <p>{modal==="exit"?"현재 QR과 단말 연결이 종료됩니다. 기존 예약관리의 기록은 유지됩니다.":"진행 중인 운행을 마치고 같은 휴대폰에서 새 호출을 받습니다."}</p>
      <div className="actions end"><button className="outline" onClick={()=>show("")}>취소</button>
      <button className="primary" onClick={()=>{if(modal==="exit"){exit();return}show("");submit({type:"reset"})}}>{modal==="exit"?"종료하기":"다시 시작"}</button></div>
    </Modal>}
  </div>
}
