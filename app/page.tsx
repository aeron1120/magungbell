"use client";
import { useMemo, useEffect, useRef, useState } from "react";
import {BusFront, Monitor, Database, RotateCcw, ClipboardList, CircleCheck, CircleHelp, X, Info} from "lucide-react";
import {compare,rideFor,clock,policyName,defaultDate,initialDay,inLeg,dateLabel, type Booking, type Day,type Leg,type Policy} from "@/lib/trips";
import {Modal, getKey, post} from "./ui";
import {Reservations, BookingForm} from "./reservations";
import {Planning} from "./planning";
import {Terminal} from "./terminal";
import {Lab} from "./lab";
import {activate,clearDrive,matches,readDrive,useDrive,type Selection} from "./drive-sync";
import {StationLink} from "./ride-player";
import {PhoneBoard} from "./phone";
import {PairHost} from "./pairing";
import {BellDemo} from "./bell-demo";
import {Guide,guides,tourFor,type Tour} from "./guide";

const pages=["bookings","dispatch","stats","terminal","terminal-demo","lab","lab-seats"];
const management=[["bookings","예약관리"],["dispatch","배차관제"],["stats","운행통계"]];
const experiments=[["lab","호출 재전송"],["lab-seats","좌석 동시 예약"]];
function goto(next:string) {window.location.hash=next;}

export default function Home(){
  const [hash,change]=useState(()=>typeof window==="undefined"?"":window.location.hash);
  useEffect(()=>{
    function sync(){change(location.hash)}
    window.addEventListener("hashchange",sync);sync();
    return ()=>window.removeEventListener("hashchange",sync);
  },[]);
  if(hash==="#tutorial"||hash==="#call"||hash.startsWith("#stop/"))return <BellDemo key={hash} hash={hash}/>;
  return hash.startsWith("#phone/")?<PhoneBoard key={hash} hash={hash}/>:<Dashboard/>;
}
function Dashboard(){
  const [route,setPage]=useState("bookings");
  const [localDate,setDate]=useState(defaultDate);
  const [localDay,setDay]=useState<Day>(()=>initialDay(defaultDate));
  const [localLeg,setLeg]=useState<Leg>("out");
  const [choice,choose]=useState("J1");
  const [limit,setLimit]=useState(60);
  const [policy,setPolicy]=useState<Policy>("priority");
  const [busy,setBusy]=useState(true);
  const [modal,setModal]=useState("");
  const [message,setMessage]=useState("");
  const [issue,setIssue]=useState("");
  const tick=useRef(0);
  const openBell=useRef(false);
  const [tour,setTour]=useState<Tour|null>(null);
  const [step,setStep]=useState(0);
  const [practiceBooking,setPracticeBooking]=useState<Booking>();
  const lesson=tour?guides[tour][step]:undefined;
  const [manual,setManual]=useState(false);
  const guided=!!lesson;
  const demo=guided||route==="terminal-demo";
  const page=lesson?.page??(route==="terminal-demo"?"terminal":route);
  const menu=management.find(([id])=>id===page);
  const isLab=page==="lab"||page==="lab-seats";
  const terminal=page==="terminal";
  const feed=useDrive(demo);
  const linked=terminal&&!manual&&!guided?feed:null;
  const fixture=useMemo(()=>{
    const sample=initialDay(defaultDate);
    if(page==="bookings"&&practiceBooking)sample.requests[0]=practiceBooking;
    return sample;
  },[practiceBooking,page]);
  const day=demo?fixture:localDay;
  const date=demo?defaultDate:localDate;
  const leg=demo?"out":linked?.leg??localLeg;
  const list=inLeg(day,leg);
  const selected=list.find(b=>b.id===(demo?"J1":linked?.id??choice))??list[0];
  const cap=day[leg]?.limit??(demo?60:linked?.limit??limit);
  const active=day[leg]?.policy??(demo?"priority":linked?.policy??policy);
  const plans=useMemo(()=>compare(day,leg,cap),[day,leg,cap]);
  const plan=plans[active];
  const legacy=day.previous?.[leg];
  const current=selected?rideFor(plan,selected.id):undefined;
  const spec=useMemo<Selection>(()=>({
    date,leg,id:selected?.id??"",policy:active,limit:cap,revision:day.revision,demo,
    run:current?[current.vehicle,...current.ids,current.dispatch,current.start,current.end].join("."):"",
    total:current?(current.drop-current.dispatch)*60:0,confirmed:!!day[leg]
  }),[date,leg,selected,active,cap,day,demo,current]);
  const drive=feed&&matches(feed,spec)&&(guided?!!lesson.live:!terminal||!manual)?feed:null;
  function preview(on:boolean){activate(spec,on)}
  // A tour has its own playback channel. Never replace a saved dispatch while rehearsing.
  const live=lesson?.live;
  const rehearsing=!!live;
  useEffect(()=>{
    if(rehearsing)return ()=>clearDrive(true);
  },[rehearsing]);
  useEffect(()=>{
    if(!live)return;
    if(live==="map")activate(spec,true,{offset:0,paused:false,speed:60});
    else if(live==="share")activate(spec,true,{offset:0,paused:false,speed:120});
    else if(live==="station")activate(spec,true,{offset:240,paused:false,speed:60});
    else activate(spec,true);
  },[live,spec]);
  useEffect(()=>{
    if(guided||busy||issue)return;
    if(terminal&&!demo&&!manual&&!readDrive()&&spec.confirmed&&spec.total)activate(spec,true);
    if(page!=="dispatch")return;
    const old=readDrive();
    const continuing=old?.on&&!old.confirmed&&old.date===date&&old.leg===leg&&old.revision===day.revision;
    activate(spec,!!spec.total&&(spec.confirmed||!!continuing));
  },[page,guided,spec,busy,issue]);
  useEffect(()=>{
    if(!linked||demo)return;
    if(linked.date!==localDate||linked.revision>localDay.revision)reload(linked.date);
  },[linked?.date,linked?.revision,demo,terminal,manual]);
  useEffect(()=>{
    if(route==="terminal-demo"&&!guided&&!readDrive(true))goto("terminal");
  },[route,guided,feed]);
  function finishGuide(){
    history.replaceState(history.state,"","#"+route);
    setTour(null);setPracticeBooking(undefined);
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>(".tour-trigger")?.focus({preventScroll:true}));
  }
  useEffect(()=>{
    function sync(){
      const key=window.location.hash.slice(1);
      const lessonMenu=tourFor(key);
      setTour(lessonMenu);setStep(0);setPracticeBooking(undefined);
      setPage(lessonMenu==="all"?"dispatch":lessonMenu??(pages.includes(key)?key:"bookings"));
      setManual(false);
      setModal(openBell.current&&key==="bookings"?"bell":"");
      openBell.current=false;
      window.scrollTo(0,0);
    }
    sync();
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[]);
  useEffect(()=>{
    if(!message)return;
    const t=setTimeout(()=>setMessage(""),2900);
    return ()=>clearTimeout(t);
  },[message]);

  async function save(action:string,body:Record<string,unknown>={},target=date) {
    const id=++tick.current;
    setBusy(true);
    try{
      const {payload}=await post("day",{action,workspace:getKey("mb.workspace"),date:target,revision:localDay.revision,...body});
      if(tick.current===id){
        setDate(target);setDay(payload);setIssue("");
      }
      return payload as Day;
    }finally{if(tick.current===id)setBusy(false)}
  }
  function reload(target:string,announce=false){
    save("get",{},target).then(()=>{
      if(announce)setMessage("예약을 다시 조회했습니다.");
      if(target!==localDate){choose("J1");setPolicy("priority")}
    }).catch(e=>setIssue(e.message));
  }
  useEffect(()=>{
    const saved=readDrive();
    if(saved&&(["#terminal","#dispatch","#stats"].includes(location.hash)||tourFor(location.hash.slice(1)))){
      setLeg(saved.leg);setLimit(saved.limit);setPolicy(saved.policy);choose(saved.id);
      save("get",{},saved.date).catch(e=>setIssue(e.message));
    }else reload(defaultDate);
  },[]);
  async function saveBooking(booking:Omit<Booking,"received"|"id">){
    if(guided){
      setPracticeBooking({...booking,id:"J1",received:fixture.requests[0].received});
      setModal("");setStep(step+1);return;
    }
    const updated=await save("add",{booking});
    const last=updated.requests.at(-1)!;
    clearDrive();
    choose(last.id);setLeg("out");setModal("");setMessage(last.id+" 예약을 접수했습니다.");
  }
  async function savePlan(reopen:boolean){
    if(guided){setStep(step+1);return}
    await save(reopen?"reopen":"confirm",{leg,limit:cap,policy:active});
    if(reopen){setPolicy(active);setLimit(cap)}
    setMessage(reopen?"확정을 해제했습니다.":"배차가 확정되었습니다. 차량 운행 시연을 시작합니다.");
  }
  async function reset(){
    try{
      await save("reset");clearDrive();
      setLimit(60);setLeg("out");setPolicy("priority");choose("J1");
      setModal("");goto("bookings");setMessage("선택한 운행일을 초기화했습니다.");
    }catch(e){setModal("");setIssue((e as Error).message)}
  }
  const props={date,day,leg,plans,plan,drive,preview,guided,
    setLeg:(value:Leg)=>{if(terminal)setManual(true);setLeg(value)},setDate:reload,selected,
    choose:(value:string)=>{if(terminal){setLeg(leg);setManual(true)}choose(value)},busy:!guided&&busy,refresh:()=>reload(date,true),goto,
    add:()=>setModal("book")};
  const subtitle=terminal?"정류장 안내 단말":isLab?"단말 통신·SQL 실습":"농촌교통 운행관리시스템";
  return <>
    <header className="top">
      <div className="wrap row brandbar">
        <a href="#bookings" className="brand" aria-label="마중벨 메인" title="메인으로 이동">
          <span className="logo"><BusFront strokeWidth={2.1}/></span>마중벨
        </a><span className="subtitle">{subtitle}</span>
        <div className="tools">
          {(terminal||isLab)&&<a href="#bookings"><ClipboardList/>운행관리</a>}
          {!terminal&&<a href="#terminal"><Monitor/>정류장 단말</a>}
          {!terminal&&!isLab&&<StationLink demo={demo}/>}
          {!isLab&&<a href="#lab"><Database/>통신·SQL 실습</a>}
          {route!=="terminal-demo"&&<button className="tour-trigger" aria-label="사용 안내 보기" title={menu?menu[1]+" 단계별 안내":"호출벨 시연 안내"} onClick={()=>goto(menu?"tour/"+page:"tutorial")}><CircleHelp/></button>}
        </div>
      </div>
      <nav aria-label={subtitle}><div className="wrap navlinks">
        {terminal?<span>정류장 운행 안내</span>:(isLab?experiments:management).map(([id,label])=>
          <a key={id} href={"#"+id} aria-current={page===id?"page":undefined}>{label}</a>)}
      </div></nav>
    </header>
    <main className={"wrap "+(terminal?"terminal":isLab?"lab":"")}>
      {issue&&!isLab&&!guided&&<div role="alert" className="notice error"><Info size={20}/><span>{issue}</span>
        <button className="text-btn" onClick={()=>reload(date)}>다시 조회</button></div>}
      {legacy&&!day[leg]&&!isLab&&!terminal&&<details className="old-plan">
        <summary>이전 배차는 보관했습니다. 도로 기준 예상 시간을 확인한 뒤 다시 확정해 주세요.</summary>
        <p>{policyName[legacy.policy]} · 이전 기준 승차 → 도착</p>
        <p>{legacy.plan.rides.map(r=>r.id+"  "+clock(r.pickup)+" → "+clock(r.arrival)).join("　·　")}</p>
      </details>}
      {page==="bookings"?<Reservations key={(guided?"tour-":"")+date+"-"+day.revision} {...props}/>:
        terminal?<Terminal {...props} connected={!!linked||guided} sampleOnly={demo} follow={()=>setManual(false)} manual={manual} register={()=>{openBell.current=true;goto("bookings")}}/>:
        isLab?<Lab key={page} seat={page==="lab-seats"}/>:
        <Planning key={guided?"tour":"normal"} {...props} showResults={lesson?.results} stats={page==="stats"} limit={cap} setLimit={setLimit} policy={active} setPolicy={setPolicy} savePlan={savePlan}/>}
    </main>
    <footer className="wrap row">
      <span>{isLab?"실습용 SQL DB · 실제 서버 요청":"시연용 가상 예약 · 실제 운행과 연결되지 않습니다."}</span>
      {!isLab&&!demo&&<button className="text-btn" disabled={busy} onClick={()=>setModal("reset")}><RotateCcw size={16}/>운행일 초기화</button>}
    </footer>
    {modal==="reset"&&<Modal title="운행일 초기화" onClose={()=>setModal("")}>
      <p>{dateLabel(date)}에 추가한 예약과 배차 확정을 지우고 {date===defaultDate?"기획서의 기본 예약 4건으로 되돌립니다.":"빈 예약 목록으로 되돌립니다."}</p>
      <p className="muted">다른 날짜와 실습 기록은 유지됩니다.</p>
      <div className="actions end"><button className="outline" onClick={()=>setModal("")}>취소</button>
        <button className="primary" disabled={busy} onClick={reset}>초기화</button></div>
    </Modal>}
    {(modal==="book"||modal==="bell")&&<BookingForm date={date} day={day} save={saveBooking} busy={props.busy} practice={guided}
      fromBell={modal==="bell"} close={()=>{if(!props.busy)setModal("")}}/>}
    {page==="dispatch"&&(!guided||live)&&<PairHost spec={spec} drive={drive} ride={current} guided={guided}/>}
    {tour&&<Guide key={tour} tour={tour} step={step} move={setStep} stop={finishGuide}/>}
    {message&&!guided&&<div className="toast" role="status"><CircleCheck size={19}/>{message}<button aria-label="닫기" onClick={()=>setMessage("")}><X size={17}/></button></div>}
  </>;
}
