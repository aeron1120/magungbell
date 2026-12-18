"use client";
import {useState,useEffect,useRef} from "react";
import {CheckCircle2,Copy,LoaderCircle,QrCode,Smartphone} from "lucide-react";
import {QRCodeSVG} from "qrcode.react";
import {activate,command,elapsed,readDrive,type Drive,type Selection} from "./drive-sync";
import type {Ride} from "@/lib/trips";
import {useRelay,relayOrigin,roomStorage,type Session} from "@/lib/remote";
import {Modal} from "./ui";

const event="mb-show-qr";
export function PairButton({short=false,startCall=false}:{short?:boolean;startCall?:boolean}){
  if(startCall)return <button type="button" className="pair-button" aria-label="휴대폰 QR 연결" title="호출벨부터 탑승까지 시연"
    onClick={()=>{location.hash="call"}}><QrCode size={18}/>휴대폰 연결</button>;
  return <button type="button" className="pair-button" aria-label="기존 운행 공유 QR" title="현재 운행을 단말에 공유"
    onClick={()=>window.dispatchEvent(new Event(event))}><QrCode size={18}/>{short?"운행 공유":"운행 공유 QR"}</button>;
}
export function PairHost({spec,drive,ride,guided}:{spec:Selection;drive:Drive|null;ride?:Ride;guided:boolean}){
  const [room,setRoom]=useState<Session>();
  const [opened,show]=useState(false);
  const [error,fail]=useState("");
  const [copied,copy]=useState(false);
  const starting=useRef(false);
  const relay=useRelay(room?.id??"",room?.host??"",msg=>{
    if(msg.type!=="control")return;
    const local=readDrive(spec.demo);
    if(local?.on&&local.run===msg.run)command(local,msg.change);
  });
  const link=room?relayOrigin()+"/#phone/"+room.id+"."+room.join:"";
  const connected=relay.state==="online"&&!!relay.phones;
  useEffect(()=>{
    try{
      const stored=JSON.parse(sessionStorage.getItem(roomStorage)||"null");
      if(stored&&stored.expires>Date.now())setRoom(stored);
    }catch{}
  },[]);
  useEffect(()=>{
    if(relay.state!=="online"||relay.skew===null)return;
    if(!drive?.on||!ride){relay.send({type:"idle"});return}
    const at=drive.at+relay.skew;
    relay.send({type:"frame",drive:{...drive,at},ride});
  },[relay.state,relay.skew,relay.send,drive,ride]);
  useEffect(()=>{
    if(relay.state==="ended"){sessionStorage.removeItem(roomStorage);setRoom(undefined);fail("연결이 종료됐습니다. 새 QR을 만들어 주세요.")}
  },[relay.state]);
  async function create(){
    if(starting.current)return;
    starting.current=true;fail("");copy(false);
    try{
      const response=await fetch(relayOrigin()+"/api/connect",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error();
      const next=await response.json() as Session;
      if(!next.id||!next.join||!next.host)throw Error();
      setRoom(next);
      try{sessionStorage.setItem(roomStorage,JSON.stringify(next))}catch{}
    }catch{fail("시연 연결을 준비하지 못했습니다. 네트워크를 확인한 뒤 다시 시도하세요.")}
    finally{starting.current=false}
  }
  useEffect(()=>{
    function open(){
      show(true);copy(false);
      if(!ride){fail("배차 가능한 여정을 먼저 선택해 주세요.");return}
      if(!room){
        if(!drive?.on)activate(spec,true,{speed:drive?.speed??60,offset:0,paused:true});
        else command(drive,{paused:true,offset:elapsed(drive)>=drive.total?0:elapsed(drive)});
        void create();
      }
    }
    window.addEventListener(event,open);
    return ()=>window.removeEventListener(event,open);
  });
  function end(){
    relay.send({type:"end"});sessionStorage.removeItem(roomStorage);setRoom(undefined);show(false);fail("");
  }
  function start(){
    if(!ride)return;
    if(!drive?.on)activate(spec,true,{offset:0,speed:drive?.speed??60,paused:false});
    else command(drive,{paused:false,offset:elapsed(drive)>=drive.total?0:elapsed(drive)});
    show(false);
  }
  async function copyLink(){
    try{await navigator.clipboard.writeText(link);copy(true)}
    catch{fail("복사를 허용하거나 카메라로 QR 코드를 스캔하세요.")}
  }
  const offline=relay.state==="ended"||relay.state==="error";
  return <>
    {room&&!guided&&!opened&&<button className={"pair-chip"+(connected?" joined":"")} onClick={()=>show(true)}>
      <Smartphone size={15}/>{connected?"휴대폰 "+relay.phones+"대 연결":relay.state==="online"?"QR 연결 대기":"연결 확인 중"}</button>}
    {opened&&<Modal title="휴대폰 단말 연결" onClose={()=>show(false)}>
      <div className="qr-panel">
        <p>휴대폰 카메라로 QR 코드를 스캔하세요. 로그인 없이 같은 차량의 위치와 도착 예정시각이 표시됩니다.</p>
        {room&&!offline?<div className="qr-paper">
          <QRCodeSVG value={link} size={256} level="M" marginSize={4} title="정류장 단말 연결 QR 코드"/>
        </div>:!error&&!offline&&<div className="qr-loading"><LoaderCircle/>QR 코드 준비 중</div>}
        <div role="status" className={"pair-message"+(connected?" joined":"")}>
          {connected?<><CheckCircle2 size={18}/>휴대폰 {relay.phones}대 연결됨</>:offline?"연결을 다시 만들어 주세요.":room&&relay.state==="online"?"스캔 대기 중":room?"동기화 서버 연결 중":""}
        </div>
        {room&&<p className="qr-privacy">QR을 받은 사람은 이 시연의 재생과 배속을 조절할 수 있습니다. 발급 후 1시간 동안 유효합니다.</p>}
        {error&&<p className="error" role="alert">{error}</p>}
        {room&&<div className="qr-tools">
          <button className="text-btn" onClick={copyLink}><Copy size={16}/>{copied?"복사 완료":"연결 링크 복사"}</button>
          <button className="text-btn" onClick={end}>연결 종료</button>
        </div>}
        <div className="actions">
          <button className="outline" onClick={()=>show(false)}>닫기</button>
          {(!room&&error)||offline?<button className="primary" onClick={create}>새 QR 만들기</button>:
          <button className="primary" disabled={!room||!ride||relay.state!=="online"} onClick={start}>시연 시작</button>}
        </div>
      </div>
    </Modal>}
  </>;
}
