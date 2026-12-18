"use client";
import {useEffect,useMemo,useState} from "react";
import {Pause,Play,RotateCcw,Expand,Shrink,BusFront,ExternalLink} from "lucide-react";
import {PairButton} from "./pairing";
import type {Control} from "@/lib/remote";
import {itinerary,positionAt,distance,hms,duration} from "@/lib/motion";
import {command,elapsed,type Drive,openStation} from "./drive-sync";
import {stopName,numberFor,vehicleName,type Ride} from "@/lib/trips";

export function usePlayer(ride:Ride|undefined,drive:Drive|null,ready:boolean,remote?:(change:Control)=>void){
  const trip=useMemo(()=>ride?itinerary(ride):undefined,[ride]);
  const total=trip?.total??0;
  const [now,tick]=useState(()=>Date.now());
  const [large,enlarge]=useState(false);
  const speed=drive?.speed??60,paused=!!drive?.paused;
  const time=drive?Math.min(total,elapsed(drive,Math.max(now,drive.at))):0;
  const playing=!!trip&&!!drive?.on&&!paused&&time<total;
  const motion=trip?positionAt(trip,time):undefined;
  useEffect(()=>{
    tick(Date.now());
    if(!playing)return;
    let frame=0,last=0;
    function update(t:number){
      if(t-last>=30){last=t;tick(Date.now())}
      frame=requestAnimationFrame(update);
    }
    frame=requestAnimationFrame(update);
    return ()=>cancelAnimationFrame(frame);
  },[playing,drive]);
  useEffect(()=>{if(!total)enlarge(false)},[total]);
  useEffect(()=>{
    if(!large)return;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    function key(e:KeyboardEvent){if(e.key==="Escape")enlarge(false)}
    document.addEventListener("keydown",key);
    return ()=>{document.body.style.overflow=overflow;document.removeEventListener("keydown",key)};
  },[large]);
  const send=(change:Control)=>{if(remote)remote(change);else if(drive)command(drive,change)};
  const seek=(seconds:number,stop?:boolean)=>send({offset:seconds,...(stop===undefined?{}:{paused:stop})});
  const setSpeed=(next:number)=>send({speed:next});
  const toggle=()=>{
    if(!drive)return;
    if(elapsed(drive)>=total)seek(0,false);
    else send({paused:!paused});
  };
  return {bell:drive?.bellLeg,trip,motion,speed,setSpeed,playing,paused,ready,large,enlarge,seek,toggle};
}
type Player=ReturnType<typeof usePlayer>;
export function StationLink({demo=false,short=false}:{demo?:boolean;short?:boolean}){
  const [blocked,failed]=useState(false);
  return <><button className="station-open" title="정류장 단말 새 창 열기" onClick={()=>failed(!openStation(demo))}>
    <ExternalLink size={16}/>{short?"단말 창":"단말 새 창"}</button>
    {blocked&&<a className="station-fallback" href={demo?"#terminal-demo":"#terminal"} target="_blank" rel="noopener">팝업 차단 · 새 탭으로 열기</a>}</>;
}
export function TripHeader({player:p,confirmed,close,station,drive}:{player:Player;confirmed:boolean;close:()=>void;station:boolean;drive:Drive}){
  const {motion:m,trip:t}=p;
  if(!m||!t)return null;
  return <div className="trip-header">
    <div className="trip-identity"><BusFront size={21}/><b>{vehicleName[t.ride.vehicle]} · {station?"호출 "+numberFor(drive.id):t.ride.ids.join("+")}</b>
      <span>{station?"관제 연동":confirmed?"확정 배차 시연":"배차 미리보기"}</span></div>
    <div className="trip-options">
      <span className="trip-clock">시연 시각 <b>{hms(m.now)}</b></span>
      {!station&&!p.bell&&<><PairButton short/><StationLink short demo={drive.demo}/></>}
      {!station&&!confirmed&&!p.large&&<button onClick={close}>미리보기 종료</button>}
      {!p.bell&&<button onClick={()=>p.enlarge(!p.large)} aria-pressed={p.large}>
        {p.large?<Shrink size={17}/>:<Expand size={17}/>}{p.large?"발표 종료":"발표 모드"}</button>}
    </div>
  </div>;
}
export function PlayerControls({player:p,resetView,station}:{player:Player;resetView:()=>void;station:boolean}){
  const {motion:m,trip:t}=p;
  if(!m||!t)return null;
  const r=t.ride,stop=stopName(m.empty?r.start:r.end);
  const label=m.empty?"승차지":"하차지";
  const start=p.bell==="boarded"?t.depart:0;
  const end=p.bell&&p.bell!=="boarded"?t.pickup:t.total;
  const value=(m.time-start)/(end-start)*100;
  if(p.bell==="arrived")return <div className="trip-panel bell-hold">
    <b className="station-headline">승차지에 도착했습니다</b>
    <div className="telemetry"><div><span>남은 거리</span><strong>0 m</strong></div><div><span>남은 시간</span><strong>0초</strong></div>
    <div><span>승차지 도착 시각</span><strong>{hms(t.start+t.pickup)}</strong></div></div>
    <p>{station?"차량 번호를 확인한 뒤 탑승 완료를 눌러 주세요.":"단말에서 탑승을 확인할 때까지 차량이 기다립니다."}</p>
  </div>;
  const replay=()=>{resetView();p.seek(start,false)};
  return <div className="trip-panel" aria-label="도로 경로 시뮬레이션">
    {station&&<div className="station-headline">{m.done?"도착했습니다":m.boarding?"차량이 도착했습니다. 탑승해 주세요":m.empty?"차량이 오고 있습니다":"목적지로 이동 중입니다"}</div>}
    <div className="trip-status"><span className={p.playing?"running":""}>{!p.ready?"지도 준비 중":m.done?m.status:p.paused?"일시정지":m.status}</span>
      <b>{m.empty?stopName(r.from):stopName(r.start)} → {stop}</b>
      {m.boarding&&<span>출발까지 {duration(t.depart-m.time)}</span>}
    </div>
    <div className="telemetry">
      <div><span>{label}까지 남은 거리</span><strong>{distance(m.remaining)}</strong></div>
      <div><span>{m.done?"주행 완료":"남은 시간"}</span><strong>{duration(m.left)}</strong></div>
      <div><span>{label} {m.done?"도착":"도착 예정"}</span><strong>{hms(m.next)}</strong></div>
    </div>
    <div className="trip-scrubber">
      <span>{hms(t.start+start).slice(0,5)}</span>
      <input aria-label="운행 시연 위치" aria-valuetext={hms(m.now)+" "+m.status}
        type="range" min={start} max={end} value={Math.floor(m.time)} step="1"
        onChange={e=>p.seek(Number(e.target.value))} style={{background:"linear-gradient(to right, #1766ac "+value+"%, #d1dfec "+value+"%)"}}/>
      <span>{hms(t.start+end).slice(0,5)}</span>
    </div>
    <div className="player-actions">
      <button className="play-toggle" disabled={!p.ready} onClick={m.done?replay:p.toggle}>
        {p.playing?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}
        {m.done?"다시 재생":p.playing?"일시정지":"재생"}</button>
      <button className="restart" onClick={replay}><RotateCcw size={16}/>처음부터</button>
      <label>재생 속도<select aria-label="재생 속도" value={p.speed} onChange={e=>p.setSpeed(Number(e.target.value))}>
        {[1,10,30,60,120,300].map(n=><option key={n} value={n}>{n}배속</option>)}
      </select></label>
    </div>
    <div className="trip-summary">
      <span>하차까지 <b>{distance(m.roadLeft)}</b> · 목적지 도착 {t.walk?"(도보 "+t.walk/60+"분 포함) ":""}<b>{hms(m.final)}</b></span>
      <span>{p.speed}배속 {p.bell?"구간":"재생"} 길이 {duration((end-start)/p.speed)} · GPS 미연동</span>
    </div>
  </div>;
}
