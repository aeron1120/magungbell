"use client";
import {useState,useEffect,useRef,useMemo} from "react";
import {BusFront,Radio,RefreshCw,Volume2,WifiOff} from "lucide-react";
import {parseJoin,useRelay,type Control,type Frame} from "@/lib/remote";
import {itinerary,positionAt,duration,hms} from "@/lib/motion";
import {numberFor,stopName,dateLabel,legName} from "@/lib/trips";
import {elapsed} from "./drive-sync";
import {DispatchMap} from "./dispatch-map";

export function PhoneBoard({hash}:{hash:string}){
  const link=parseJoin(hash);
  const [frame,setFrame]=useState<Frame|null>(null);
  const [transcript,say]=useState("");
  const relay=useRelay(link?.id??"",link?.key??"",packet=>{
    if(packet.type==="frame")setFrame(packet);
    if(packet.type==="idle")setFrame(null);
  });
  const {state,host,send,skew}=relay;
  const ended=!link||state==="ended";
  const connected=host&&state==="online"&&skew!==null;
  const ride=frame?.ride;
  const drive=useMemo(()=>frame&&skew!==null?{...frame.drive,at:frame.drive.at-skew}:null,[frame,skew]);
  const timeout=useRef<number|undefined>(undefined);
  useEffect(()=>()=>{window.clearTimeout(timeout.current);window.speechSynthesis?.cancel()},[ride?.id]);
  function control(change:Control){
    if(!drive||!connected)return;
    window.clearTimeout(timeout.current);
    const transmit=()=>send({type:"control",run:drive.run,change});
    if(change.offset!==undefined&&change.paused===undefined)timeout.current=window.setTimeout(transmit,45);
    else transmit();
  }
  function speak(){
    if(!ride||!drive)return;
    const m=positionAt(itinerary(ride),elapsed(drive));
    const text=m.done?"하차지에 도착했습니다.":m.boarding?"차량이 도착했습니다. 탑승해 주세요.":
      (m.empty?"타는 곳":"내리는 곳")+"까지 약 "+duration(m.left)+" 남았습니다. "+
      "도착 예정 시각은 "+hms(m.next).slice(0,5).replace(":","시 ")+"분입니다.";
    say(text);
    if(window.speechSynthesis&&window.SpeechSynthesisUtterance){
      window.speechSynthesis.cancel();
      const audio=new SpeechSynthesisUtterance(text);
      audio.lang="ko-KR";audio.rate=.88;window.speechSynthesis.speak(audio);
    }
  }
  const pending=state==="opening"||state==="off";
  const label=ended?"연결 종료":connected?"관제 연동 중":state==="online"?"관제 대기":pending?"연결 중":"연결 재확인";
  useEffect(()=>{say("")},[frame?.drive.run]);
  return <main className="phone-board">
    <div className="phone-heading"><b><a className="phone-brand" href="#bookings" aria-label="마중벨 메인" title="메인으로 이동"><BusFront size={24}/>마중벨</a> <span>정류장 단말</span></b>
      <span role="status" className={connected?"online":""}>{connected?<Radio size={17}/>:<WifiOff size={17}/>}{label}</span></div>
    {connected&&drive?.on&&ride?<><div className="phone-lead">
      <div><span>호출번호</span><b>{numberFor(ride.id)}</b></div>
      <div><b>{stopName(ride.start)} → {stopName(ride.end)}</b>
        <small>{dateLabel(drive.date)} · {legName[drive.leg]} · {drive.confirmed?"배차 확정":"미리보기"}</small></div>
    </div>
    <DispatchMap station drive={drive} ride={ride} selected={ride} leg={drive.leg} active={true} confirmed={drive.confirmed}
      blocked={false} preview={()=>{}} remote={control}/>
    <div className="phone-help"><button onClick={speak}><Volume2 size={21}/>음성 안내 듣기</button>
      <span>노트북과 재생·일시정지·배속을 공유합니다.</span></div>
    {transcript&&<p role="status">{transcript}</p>}
    </>:<div className="phone-wait">
      <BusFront size={45}/>
      <h1>{ended?"연결이 종료되었습니다":connected?"운행을 기다리고 있습니다":pending?"단말 연결 중":state==="online"?"관제 화면을 기다립니다":"단말을 다시 연결하는 중입니다"}</h1>
      <p>{ended||state==="error"?"노트북의 휴대폰 연결 메뉴에서 새 QR을 스캔해 주세요.":connected?"배차를 확정하거나 운행 미리보기를 시작하면 차량 위치가 나타납니다.":"노트북에서 배차관제를 열어 두세요. 같은 와이파이를 쓰지 않아도 됩니다."}</p>
      {!ended&&!pending&&<button className="outline" onClick={()=>location.reload()}><RefreshCw size={17}/>다시 연결</button>}
    </div>}
  </main>;
}
