"use client";
import {useState,type FormEvent} from "react";
import { CalendarDays, Phone, BellRing, Search, CalendarPlus, UsersRound } from "lucide-react";
import {type Comparison,type Plan,Booking, Leg, Day, clock, legName, readyFor, villages, originFor, destinationFor, passengers,
  dateLabel, minutes, places, bookingStatus, periodTime, rideFor, vehicleName, inLeg, defaultDate} from "@/lib/trips";
import type {Drive} from "./drive-sync";
import {Section,Select,Modal,StateTag} from "./ui";

export function DatePicker({date,onChange}:{date:string;onChange:(s:string)=>void}) {
  return <label className="field"><span>운행일</span><span className="date-box">{dateLabel(date)}<CalendarDays size={18}/>
    <input aria-label="운행일" type="date" value={date} min="2026-01-01" max="2028-12-31" onChange={e=>{
      if(e.target.value && e.target.validity.valid)onChange(e.target.value);
    }} onClick={e=>{try{e.currentTarget.showPicker()}catch{}}}/></span></label>;
}
export function LegPicker({leg,setLeg}:{leg:Leg;setLeg:(l:Leg)=>void}) {
  return <Select label="운행 구분" value={leg} onChange={s=>setLeg(s as Leg)}>
    <option value="out">가는 편</option><option value="back">귀가편</option></Select>;
}
export type PanelProps={
  drive:Drive|null;preview:(on:boolean)=>void;guided:boolean;
  plans:Comparison;plan?:Plan;day:Day;leg:Leg;date:string;setDate:(s:string)=>void;setLeg:(l:Leg)=>void;
  selected?:Booking;choose:(id:string)=>void;busy:boolean;refresh:()=>void;
  goto:(s:string)=>void; add:()=>void;
};
export function Reservations({day,plan,date,setDate,leg,setLeg,selected,choose,refresh,busy,goto,add}:PanelProps) {
  const [filter,setFilter]=useState("전체");
  const status=bookingStatus(day,leg);
  const visible=filter==="전체"||filter===status?inLeg(day,leg):[];
  const b=visible.find(item=>item.id===selected?.id)??visible[0];
  const ride=b?rideFor(plan,b.id):undefined;
  return <>
    <div className="page-title row"><h1>왕복 예약 접수</h1>
      <button className="outline compact new-booking" onClick={add} disabled={busy}><CalendarPlus size={19}/>새 예약</button>
    </div>
    <div className="filter-bar">
      <DatePicker date={date} onChange={value=>{setDate(value);setFilter("전체")}}/>
      <LegPicker leg={leg} setLeg={value=>{setLeg(value);setFilter("전체")}}/>
      <Select label="접수 상태" value={filter} onChange={setFilter}>
        {["전체",leg==="out"?"접수":"좌석 보류","배차 확정"].map(s=><option key={s}>{s}</option>)}
      </Select>
      <button className="primary compact" disabled={busy} onClick={refresh}><Search size={18}/>조회</button>
    </div>
    {!b?<div className="empty">
      <CalendarDays size={38}/><h2>조건에 맞는 예약이 없습니다</h2>
      <p>{leg==="back"?"귀가 희망 시각을 지정한 예약을 확인해 주세요.":"운행일 또는 접수 상태를 변경해 주세요."}</p>
      <button className="outline" onClick={()=>{setFilter("전체");setLeg("out");if(date!==defaultDate)setDate(defaultDate)}}>기본 예약 보기</button>
    </div>:<div className="booking-grid">
      <Section title="접수 목록" extra={<>{visible.length}건 <span>·</span> {passengers(visible)}명</>}>
        <div className="booking-list">
          <div className="list-row list-head"><span>접수</span><span>승차지·목적지</span><span>인원</span></div>
          {visible.map(item=><button key={item.id} className={"list-row entry "+(item.id===b.id?"picked":"")}
            aria-pressed={item.id===b.id} onClick={()=>{
              choose(item.id);
              if(window.matchMedia("(max-width: 760px)").matches){
                requestAnimationFrame(()=>document.querySelector(".booking-grid .section:last-child")?.scrollIntoView({block:"nearest"}));
              }
            }}>
            <span>{clock(item.received)}</span>
            <span><strong>{originFor(item,leg)}</strong><small>{destinationFor(item,leg)}</small></span>
            <span>{item.people}명</span>
          </button>)}
        </div>
      </Section>
      <Section title={"선택 예약 "+b.id} extra={<>{b.source==="전화"?<Phone size={18}/>:<BellRing size={18}/>} {b.source} 접수</>}>
        <dl className="details">
          <div><dt>승차지</dt><dd>{originFor(b,leg)}</dd></div>
          <div className="paired"><dt>목적지</dt><dd>{destinationFor(b,leg)}</dd><dt>탑승 인원</dt><dd>{b.people}명</dd></div>
          <div className="paired"><dt>승차 가능</dt><dd>{clock(readyFor(b,leg))}</dd><dt>도착 기한</dt><dd className="accent">{leg==="out"&&b.deadline!==null?clock(b.deadline):"미지정"}</dd></div>
          <div><dt>도보 이동</dt><dd className="plain">{leg==="out"?"공동 하차지에서 목적지까지 "+b.walk+"분":"마을 승차지 하차"}</dd></div>
          <div><dt>귀가 희망</dt><dd>{b.back!==null?<>{periodTime(b.back)} <StateTag tone={day.back?"ok":"default"}>{day.back?"배차 확정":"좌석 보류"}</StateTag></>:"신청 안 함"}</dd></div>
          <div><dt>귀가 구간</dt><dd className="plain">{b.back!==null?"읍내 공용 승하차장 → "+villages[b.origin].title:"해당 없음"}</dd></div>
          {ride?<><div><dt>{day[leg]?"확정 배차":"배차 예상"}</dt><dd>{vehicleName[ride.vehicle]} · {clock(ride.dispatch)} 배차 출발 {day[leg]&&<StateTag tone="ok">확정</StateTag>}</dd></div>
          <div className="paired"><dt>승차 예정</dt><dd>{clock(ride.pickup)}</dd><dt>도착 예정</dt><dd className="accent">{clock(ride.arrival)}</dd></div></>:
          <div><dt>배차 예상</dt><dd className="plain">대기 상한을 충족하는 후보가 없습니다.</dd></div>}
        </dl>
        <div className="actions end"><button className="primary wide" disabled={busy} onClick={()=>{choose(b.id);goto("dispatch")}}>{day[leg]?"확정 배차 보기":"배차 후보 조회"}</button></div>
      </Section>
    </div>}
  </>;
}

export function BookingForm({day,date,save,close,busy,fromBell,practice=false}:{
  day:Day;date:string;save:(v:Omit<Booking,"id"|"received">)=>Promise<void>;close:()=>void;busy:boolean;fromBell:boolean;practice?:boolean
}) {
  const [origin,setOrigin]=useState("A");
  const [place,setPlace]=useState(places[0]);
  const [people,setPeople]=useState("1");
  const [source,setSource]=useState(fromBell?"호출벨":"전화");
  const [timed,setTimed]=useState(true);
  const [returning,setReturning]=useState(true);
  const [problem,setProblem]=useState("");
  const blocked=day.out||day.back||day.requests.length>=6;
  async function handle(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const time=(key:string)=>minutes(String(f.get(key)));
    const ready=time("ready");
    const deadline=timed?time("deadline"):null;
    if(deadline!==null && deadline<=ready){setProblem("도착 기한은 승차 가능 시각 이후로 선택해 주세요.");return}
    try{await save({origin:origin as Booking["origin"],place,people:Number(people),source:source as Booking["source"],
      ready,deadline,walk:Number(f.get("walk")),back:returning?time("back"):null})}
    catch(err){setProblem((err as Error).message)}
  }
  return <Modal title="새 예약 접수" onClose={close}>
    {blocked?<><p>{day.out||day.back?"확정된 배차가 있습니다. 배차관제에서 재검토하거나 다른 운행일을 선택해 주세요.":"시연에서는 하루 최대 6건까지 접수할 수 있습니다. 다른 운행일을 선택해 주세요."}</p>
    <div className="actions end"><button className="primary" onClick={close}>확인</button></div></>:
    <form onSubmit={handle}>
      <div className="form-top"><CalendarDays size={19}/> {dateLabel(date)} <span>{practice?"예약관리 안내 · 접수 연습":"오전 운행 · 시연용 접수"}</span></div>
      {practice&&<p className="practice-note">서쪽 마을 주민의 왕복 예약 예시입니다. 항목을 바꿔도 좋습니다. 아래에서 접수하면 이 안내에서만 J1으로 표시됩니다.</p>}
      <div className="form-grid">
        <Select label="승차지" value={origin} onChange={setOrigin}>{Object.entries(villages).map(([key,p])=><option key={key} value={key}>{p.title}</option>)}</Select>
        <Select label="목적지" value={place} onChange={setPlace}>{places.map(p=><option key={p}>{p}</option>)}</Select>
        <Select label="탑승 인원" value={people} onChange={setPeople}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n}명</option>)}</Select>
        <Select label="접수 경로" value={source} onChange={setSource}><option>전화</option><option>호출벨</option></Select>
        <label className="field"><span>승차 가능 시각</span><input type="time" min="09:15" max="11:00" required defaultValue="09:15" name="ready"/></label>
        <label className="field"><span>하차 후 도보 (분)</span><input name="walk" type="number" min={0} max={30} defaultValue={2} required/></label>
        <div className="field"><label className="check"><input type="checkbox" checked={timed} onChange={e=>setTimed(e.target.checked)}/>도착 기한 지정</label>
          <input type="time" aria-label="도착 기한" name="deadline" defaultValue="10:00" max="11:59" required disabled={!timed}/></div>
        <div className="field"><label className="check"><input type="checkbox" checked={returning} onChange={e=>setReturning(e.target.checked)}/>귀가편 보류</label>
          <input type="time" aria-label="귀가 시각" name="back" defaultValue="12:00" min="12:00" max="18:00" required disabled={!returning}/></div>
      </div>
      <p className="muted">승차 가능 09:15~11:00 · 귀가 희망 12:00~18:00</p>
      {problem&&<p className="error" role="alert">{problem}</p>}
      <div className="actions end"><button type="button" className="outline" onClick={close}>취소</button>
        <button className="primary" disabled={busy}><UsersRound size={19}/>{practice?"예시 예약 접수":"예약 접수"}</button></div>
    </form>}
  </Modal>;
}
