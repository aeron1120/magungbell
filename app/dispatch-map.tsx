"use client";
import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {KeyRound,ExternalLink,Maximize2,CheckCircle2,Play} from "lucide-react";
import {attachGoogleMap,onMapError,type Spot} from "@/lib/google-map";
import {vehicleName,type Booking,type Leg,type Ride,clock} from "@/lib/trips";
import {road,roadPath,driveMinutes,km} from "@/lib/roads";
import type {Control} from "@/lib/remote";
import type {Drive} from "./drive-sync";
import {Modal} from "./ui";
import {TripHeader,PlayerControls,usePlayer} from "./ride-player";
import {BackupMap} from "./backup-map";

const titles={A:"내산리 마을회관 인근",B:"내산리 동내로 인근",C:"내산리 도내로 인근"};
const hub="연천읍 행정복지센터 인근";
const stopTitles={...titles,H:hub};
const coords=(s:Spot)=>s.pos.lat+","+s.pos.lng;
const demoKeyUrl="https://console.cloud.google.com/google/maps-hosted/tos";
const keyPath="mb.maps.browser";
const googleDirections=(pts:Spot[])=>"https://www.google.com/maps/dir/?"+new URLSearchParams({api:"1",origin:coords(pts[0]),destination:coords(pts[1]),travelmode:"driving"});
type GoogleInstance=Awaited<ReturnType<typeof attachGoogleMap>>;
type Settings={key?:string;personal?:boolean;canSave?:boolean;error?:string};

type MapProps={leg:Leg;selected:Pick<Booking,"id"|"origin">;remote?:(change:Control)=>void;ride?:Ride;active:boolean;confirmed:boolean;blocked:boolean;
  drive:Drive|null;station?:boolean;guided?:boolean;preview:(value:boolean)=>void};
export function DispatchMap({leg,selected,ride,active:tracking,confirmed,blocked,preview,drive,station=false,guided=false,remote}:MapProps){
  const [settings,edit]=useState(false);
  const [state,change]=useState<"loading"|"basic"|"connected"|"failed">("loading");
  const [mode,setMode]=useState<"personal"|"site"|"tab"|"none">("none");
  const [error,showError]=useState("");
  const [busy,setBusy]=useState(false);
  const [canSave,setCanSave]=useState(false);
  const [savingPref,chooseSaving]=useState(false);
  const [focused,focus]=useState(-1);
  const [instance,setInstance]=useState<GoogleInstance>();
  const mapEl=useRef<HTMLDivElement>(null);
  const [emptyKey,setEmptyKey]=useState("");
  const vehicle=ride?.vehicle;
  const mapKey=[leg,selected.id,ride?.vehicle,ride?.from,ride?.start,ride?.end].join("-");
  const surface=useRef<HTMLDivElement>(null);
  const session=tracking&&ride?[drive?.date,leg,ride.ids.join("+"),vehicle,ride.dispatch,ride.from,ride.start,ride.end,confirmed].join(":"):"";
  const player=usePlayer(tracking?ride:undefined,drive,state!=="loading"&&!settings&&!blocked,remote);
  const {motion,trip}=player;
  const marker=tracking?vehicle:undefined;
  useEffect(()=>{
    if(session&&!guided&&!station)surface.current?.scrollIntoView({block:"start",behavior:"instant"});
  },[session,guided,station]);
  const held=drive?.bellLeg==="arrived";
  const empty=motion?(held||motion.empty):!!ride&&ride.emptyM>0&&emptyKey===mapKey;
  const from=empty&&ride?ride.from:leg==="out"?selected.origin:"H";
  const to=empty&&ride?ride.start:leg==="out"?"H":selected.origin;
  const shape=road(from,to);
  const path=useMemo(()=>held&&trip?.approach?trip.approach.path:motion?.track.path??roadPath(shape),[shape,motion?.track,held,trip]);
  const points=useMemo(()=>[
    {pos:path[0],name:stopTitles[from],role:empty?"공차 출발":"승차"},
    {pos:path[path.length-1],name:stopTitles[to],role:empty?"승차지 도착":"하차"}
  ],[from,to,path,empty]);
  const color=empty?"#ae5110":"#145fac";
  const fallback=state==="basic"||state==="failed";
  const active=points[focused]??points[0];
  const midpoint=(points[0].pos.lat+points[1].pos.lat)/2+","+(points[0].pos.lng+points[1].pos.lng)/2;
  const embed="https://www.google.com/maps?"+new URLSearchParams({q:coords(active),ll:focused<0?midpoint:coords(active),
    z:focused<0?(shape.meters<6500?"13":shape.meters<14500?"12":"11"):"16",hl:"ko",region:"KR",output:"embed"});
  useEffect(()=>{
    let live=true;
    let current:GoogleInstance|undefined;
    const fail=()=>{if(live){current?.clear();setInstance(undefined);change("failed")}};
    const unsubscribe=onMapError(fail);
    async function connect(){
      let local="";
      try{local=sessionStorage.getItem(keyPath)??""}catch{}
      let server:Settings={};
      try{
        const response=await fetch("/api/maps",{cache:"no-store",signal:AbortSignal.timeout(8000)});
        if(response.ok)server=await response.json() as Settings;
      }catch{}
      if(!live)return;
      setCanSave(!!server.canSave);
      const shared=!!server.key&&!server.personal;
      const key=shared?server.key:local||server.key;
      if(!key){change("basic");return}
      setMode(shared?"site":local?"tab":"personal");
      if(!mapEl.current)return;
      current=await attachGoogleMap(mapEl.current,key);
      if(!live){current.clear();return}
      setInstance(current);change("connected");
    }
    connect().catch(fail);
    return ()=>{live=false;unsubscribe();current?.clear()};
  },[]);
  useEffect(()=>{
    focus(-1);
    instance?.draw(points,color,path,marker);
  },[instance,points,path,color,marker]);
  useEffect(()=>{
    if(instance&&motion)instance.move(motion.pos,held?path.length-1:motion.index);
  },[instance,motion,held,path]);
  function zoom(i:number){
    focus(i);
    if(!instance)return;
    if(i===-1)instance.fit();
    else instance.focus(points[i]);
  }
  async function configure(action:"clear"|"remember"|"tab",key?:string){
    showError("");setBusy(true);
    try{
      if(action!=="clear"&&(!key||!/^AIza[\w-]{35}$/.test(key)))throw new Error("Google 지도용 브라우저 키 형식을 확인해 주세요.");
      if(action==="remember"||(action==="clear"&&mode==="personal")){
        const saved=await fetch("/api/maps",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,key})});
        const data=await saved.json() as {error?:string;ok?:boolean};
        if(!saved.ok||!data.ok)throw new Error(data.error||"지도 설정을 저장하지 못했습니다.");
      }
      if(action==="tab"&&key)sessionStorage.setItem(keyPath,key);
      else sessionStorage.removeItem(keyPath);
      if(action==="remember"&&mode==="tab"&&instance&&key===lastKey.current){
        setMode("personal");lastKey.current="";edit(false);return;
      }
      window.location.reload();
    }catch(e){showError(e instanceof Error?e.message:"지도 설정을 확인해 주세요.")}
    finally{setBusy(false)}
  }
  const lastKey=useRef("");
  function remember(){
    lastKey.current=sessionStorage.getItem(keyPath)??"";
    configure("remember",lastKey.current);
  }
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const key=String(new FormData(e.currentTarget).get("browserKey")??"").trim();
    configure(savingPref&&canSave?"remember":"tab",key);
  }
  function jump(toPickup:boolean){
    zoom(-1);
    if(trip)player.seek(toPickup?0:trip.depart);
    else setEmptyKey(toPickup?mapKey:"");
  }
  return <div ref={surface} className={"dispatch-map"+(station?" station-tracking":"")+(tracking?" tracking":"")+(tracking&&player.large?" presenting":"")}>
    {tracking&&drive&&<TripHeader drive={drive} station={station} player={player} confirmed={confirmed} close={()=>preview(false)}/>}
    <div className="road-view">
    <div className="stage-buttons" role="group" aria-label="지도 구간 선택">
      <button aria-pressed={empty} disabled={!ride?.emptyM||drive?.bellLeg==="boarded"||held} onClick={()=>jump(true)}>
        공차 이동 <b>{ride?ride.emptyM?km(ride.emptyM)+" · "+ride.emptyMin+"분":"이동 없음":"—"}</b></button>
      <button disabled={!!drive?.bellLeg&&drive.bellLeg!=="boarded"} aria-pressed={!empty} onClick={()=>jump(false)}>
        승객 탑승 <b>{km(ride?.loadedM??shape.meters)} · {ride?.driveMin??driveMinutes(shape)}분</b></button>
    </div>
    <div className="map-window">
      <div className="map-canvas" hidden={fallback} ref={mapEl} aria-label="선택한 여정의 Google 지도"/>
      {state==="loading"&&<div className="map-wait">Google 지도 불러오는 중…</div>}
      {fallback&&motion&&vehicle?<BackupMap motion={motion} vehicle={vehicle} color={color} focused={focused}/>:fallback&&<iframe title={"Google 지도 · "+active.name} src={embed} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>}
    </div>
    </div>
    {tracking&&<PlayerControls station={station} player={player} resetView={()=>zoom(-1)}/>}
    <div className="map-bottom">
    <div className="map-points">
      {points.map((spot,i)=><button key={spot.name} className={focused===i?"map-current":""} onClick={()=>zoom(i)} aria-pressed={focused===i}>
        <b style={{background:i===0?color:"#153960"}}>{i+1}</b><span>{spot.name}</span></button>)}
      <button onClick={()=>zoom(-1)} title="두 지점이 보이도록 맞추기" aria-label="지도 전체 보기"><Maximize2 size={17}/></button>
    </div>
    <div className="map-tools">
      <span>{ride&&vehicle?vehicleName[vehicle]+" · "+clock(empty?ride.dispatch:ride.depart)+" → "+clock(empty?ride.pickup:ride.drop):"배차 전 · 탑승 구간"}</span>
      <a href={googleDirections(points)} target="_blank" rel="noopener noreferrer">Google 지도<ExternalLink size={14}/></a>
      {mode==="site"||state==="loading"?null:
        <button onClick={()=>{edit(true);showError("");chooseSaving(false)}}><KeyRound size={15}/>{instance?"연결 설정":"API 키 연결"}</button>}
    </div>
    {!tracking&&ride&&<button className="preview-run" onClick={()=>preview(true)}><Play size={16} fill="currentColor"/>운행 미리보기</button>}
    <div className="route-credit">
      <span>도로 경로 · <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">OSRM</a> / <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap 기여자</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">지도 수정</a></span>
      <span>{tracking?"도착 예정은 남은 경로와 최근 75초 이내의 모의 주행속도로 갱신합니다.":"도로 기준 예상 시간 · 실시간 교통 미반영"}</span>
    </div>
    {state==="failed"&&<div className="map-help" role="status">{mode==="site"?(tracking?"Google 지도를 불러오지 못해 같은 경로를 대체 지도에 표시합니다.":"Google 지도를 불러오지 못했습니다. 시연을 시작하면 대체 지도에 경로가 표시됩니다."):"Google 지도 연결에 실패했습니다. 키와 허용 도메인을 확인하세요."}</div>}
    </div>
    {settings&&<Modal title="Google 지도 연결" onClose={()=>{if(!busy)edit(false)}}>
      <div className="map-settings">
        {instance?<p className="success"><CheckCircle2 size={19}/>{mode==="personal"?"내 계정에 저장한 지도 키로 연결됐습니다.":mode==="site"?"사이트의 브라우저 키로 연결됐습니다.":"이 탭의 지도 키로 연결됐습니다."}</p>:
          <p>지도 API를 연결하면 승차지와 하차지, 도로를 따라가는 시연 경로를 한 화면에서 볼 수 있습니다.</p>}
        {instance&&mode==="tab"&&canSave&&<>
          <p className="muted">현재 지도 키를 마중벨에 암호화해 보관합니다. 같은 계정으로 다른 탭이나 기기에서 열어도 자동으로 연결됩니다.</p>
          <button className="primary" onClick={remember} disabled={busy}>내 계정에 지도 키 저장</button>
        </>}
        <details open={!instance} className="key-replace"><summary>{instance?"다른 키로 연결":"지도 키 설정"}</summary>
          <a className="google-account" href={demoKeyUrl} target="_blank" rel="noopener noreferrer"><KeyRound size={18}/>Google 계정으로 데모 키 발급<ExternalLink size={15}/></a>
          <p className="muted">Google Cloud에서 개인 계정으로 로그인한 뒤 Maps Demo Key를 복사하세요. 일반 브라우저 키는 이 사이트 도메인과 Maps JavaScript API로 제한하세요.</p>
          <form onSubmit={submit}>
            <label>Maps JavaScript API 브라우저 키
              <input type="password" name="browserKey" autoComplete="off" spellCheck="false" required placeholder="Google 지도용 키 붙여넣기"/></label>
            {canSave&&<label className="save-choice"><input type="checkbox" checked={savingPref} onChange={e=>chooseSaving(e.target.checked)}/>내 계정에 암호화해 저장</label>}
            <p className="muted">저장하지 않으면 이 탭에서만 적용됩니다. 새 키를 연결하면 화면이 새로고침됩니다. 서버용 비밀 키는 입력하지 마세요.</p>
            <button className="primary" disabled={busy}>지도 연결</button>
          </form>
        </details>
        {error&&<p className="error" role="alert">{error}</p>}
        <div className="actions end">
          {(mode==="tab"||mode==="personal")&&<button type="button" className="outline" onClick={()=>configure("clear")} disabled={busy}>{mode==="tab"?"탭 키 지우기":"저장된 키 지우기"}</button>}
          <button className="outline" onClick={()=>edit(false)} disabled={busy}>확인</button>
        </div>
      </div>
    </Modal>}
  </div>
}
