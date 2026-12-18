"use client";
import {useState,useEffect} from "react";
import {Headset,Volume2, VolumeX, CircleCheck} from "lucide-react";
import {inLeg, numberFor, periodTime, rideFor, vehicleName, originFor, villages, dateLabel} from "@/lib/trips";
import {Modal,StateTag,Select,post} from "./ui";
import {DispatchMap} from "./dispatch-map";
import {elapsed} from "./drive-sync";
import {itinerary,positionAt,duration,distance} from "@/lib/motion";
import {LegPicker, type PanelProps} from "./reservations";

export function Terminal({day,plan,selected:b,leg,setLeg,date,choose,register,goto,busy,drive,preview,guided,manual,follow,connected,sampleOnly}:PanelProps&{sampleOnly:boolean;register:()=>void;manual:boolean;follow:()=>void;connected:boolean}){
  const [popup,show]=useState("");
  const [status,setStatus]=useState("");
  const [read,setRead]=useState(false);
  const [sending,setSending]=useState(false);
  const [receipt,setReceipt]=useState<number>();
  const [pending,setPending]=useState("");
  useEffect(()=>()=>{window.speechSynthesis?.cancel()},[b?.id,leg,day.revision]);
  const fixed=day[leg];
  const live=!!drive?.on;
  const ride=b?rideFor(plan,b.id):undefined;
  const back=b?rideFor(day.back?.plan,b.id):undefined;
  const hub="읍내 공용 승하차장";
  const to=leg==="out"?hub:b?villages[b.origin].title:"";
  const vehicle=ride?(ride.vehicle==="T1"?"협력 ":"")+vehicleName[ride.vehicle]:"";
  const time=ride?periodTime(ride.pickup):"";
  const [announcement,setAnnouncement]=useState("");
  function sayTime(seconds:number){
    const t=Math.round(seconds/60);
    return periodTime(t).replace(":","시 ")+"분";
  }
  function spokenNow(){
    if(live&&ride&&drive){
      const m=positionAt(itinerary(ride),elapsed(drive));
      const where=m.done?"하차지에 도착했습니다.":m.boarding?"차량이 도착했습니다. 탑승해 주세요.":
        (m.empty?"승차지":"하차지")+"까지 "+distance(m.remaining).replace("km","킬로미터").replace(" m"," 미터")+
        ", 약 "+duration(m.left)+" 남았습니다. 도착 예정 시각은 "+sayTime(m.next)+"입니다.";
      return (fixed?"":"배차 미리보기입니다. ")+vehicle+". "+where+" 목적지 도착 예정 시각은 "+sayTime(m.final)+"입니다.";
    }
    return b&&ride?(fixed?"차량이 배정되었습니다. ":"배차 확정 전 안내 예시입니다. ")+
    "호출번호 "+String(numberFor(b.id)).split("").join(" ")+". "+time.replace(":","시 ")+"분, "+
    originFor(b,leg)+"에서 "+vehicle+"에 탑승해 주세요. 내리는 곳은 "+to+"입니다. 목적지 도착 예정 시각은 "+periodTime(ride.arrival).replace(":","시 ")+"분입니다."+
    (b.back!==null?" 귀가편은 "+(back?"배차가 확정되었습니다.":"좌석 보류 상태입니다."):""):"";
  }
  function stop(){window.speechSynthesis?.cancel();setRead(false)}
  function speak(){
    if(read){stop();return}
    setStatus("");
    const spoken=spokenNow();setAnnouncement(spoken);
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){show("voice");return}
    const audio=new SpeechSynthesisUtterance(spoken);
    audio.lang="ko-KR";audio.rate=0.85;
    audio.onend=()=>setRead(false);
    audio.onerror=(e)=>{setRead(false);if(!["canceled","interrupted"].includes(e.error))show("voice")};
    setRead(true);window.speechSynthesis.speak(audio);
  }
  async function contact(){
    stop(); show("call");setSending(true);setStatus("");setReceipt(undefined);
    const run=pending||crypto.randomUUID();setPending(run);
    try{
      const {payload}=await post("lab",{kind:"call",run,event:"E17",action:"상담",lose:false});
      setReceipt(payload.id);setPending("");
    }catch(e){setStatus((e as Error).message)}
    finally{setSending(false)}
  }
  return <>
    <div className="row terminal-opts">
      <div className="station-session"><span>{dateLabel(date)}</span>
        {manual?<button className="text-btn" onClick={follow}>관제 다시 연결</button>:
          <span className={"link-state"+(connected&&live?" connected":"")}>{live?"관제 연동 중":connected?"운행 시작 대기":"배차관제 대기"}</span>}</div>
      {sampleOnly?<b>발표 예시 · 호출 4821</b>:<div className="actions">
        <LegPicker leg={leg} setLeg={setLeg}/>
        {b&&<Select label="호출번호" value={b.id} onChange={choose}>{inLeg(day,leg).map(item=>
          <option key={item.id} value={item.id}>{numberFor(item.id)}</option>)}</Select>}
      </div>}
    </div>
    {b&&ride?<>{live?<div className="station-board">
      <DispatchMap selected={b} leg={leg} ride={ride} drive={drive} active={true} confirmed={!!fixed}
        blocked={!!popup} station guided={guided} preview={preview}/>
      <div className="station-route"><b>{originFor(b,leg)} → {to}</b><span>{fixed?"확정 배차 시연":"확정 전 미리보기"} · 재생과 배속은 두 창에 함께 적용됩니다.</span></div>
    </div>:<><div className="row terminal-title">
      <h1>{fixed?"차량이 배정되었습니다":"승차 예정 안내"}</h1>
      {!fixed&&<StateTag>확정 전 안내 예시</StateTag>}
    </div>
    <div className="ticket">
      <div><span>내 호출번호</span><strong>{numberFor(b.id)}</strong></div>
      <div><span>승차 예정</span><strong>{time}</strong></div>
    </div>
    </>}
    <dl className={"details terminal-details"+(live?" station-schedule":"")}>
      <div><dt>타는 곳</dt><dd>{originFor(b,leg)}</dd></div>
      <div><dt>내리는 곳</dt><dd>{to}</dd></div>
      <div><dt>{live?"계획 하차":"하차 예정"}</dt><dd>{periodTime(ride.drop)}</dd></div>
      <div><dt>{live?"계획 도착":"목적지 도착"}</dt><dd>{periodTime(ride.arrival)} 예정{leg==="out"&&b.walk>0&&<small> · 도보 {b.walk}분 포함</small>}</dd></div>
      <div><dt>탑승 차량</dt><dd>{vehicle}</dd></div>
      <div><dt>귀가편</dt><dd>{b.back!==null?<>{periodTime(back?.pickup??b.back)} <StateTag tone={back?"ok":"default"}>{back?"배차 확정":"좌석 보류"}</StateTag></>:"신청 안 함"}</dd></div>
    </dl></>:<div className="empty"><h2>{b?"대기 상한을 충족하는 배차안이 없습니다.":"이 운행에 접수된 예약이 없습니다."}</h2>
      <button className="outline" onClick={()=>goto(b?"dispatch":"bookings")}>{b?"배차 조건 확인":"예약관리로 이동"}</button></div>}
    <div className="terminal-actions" style={sampleOnly?{gridTemplateColumns:"1fr"}:undefined}>
      <button className="outline" onClick={speak} disabled={!ride||busy}>{read?<VolumeX/>:<Volume2/>}{read?"음성 안내 중지":"음성 안내 듣기"}</button>
      {!sampleOnly&&<button className="primary" onClick={contact} disabled={sending||busy}><Headset/>상담원 연결</button>}
    </div>
    {popup==="voice"&&<Modal title="안내문 읽기" onClose={()=>show("")}>
      <p className="muted">이 기기에서 음성을 재생할 수 없습니다.</p><p>{announcement}</p>
      <div className="actions end"><button className="primary" onClick={()=>show("")}>확인</button></div>
    </Modal>}
    {popup==="call"&&<Modal title="상담원 연결 시연" onClose={()=>show("")}>
      {sending?<p>정류장 단말 K01에서 호출을 보내고 있습니다.</p>:status?<p className="error">{status}</p>:
        <><h3 className="success"><CircleCheck/>상담 요청이 접수되었습니다</h3>
          <p>단말 K01 · 상담 접수번호 {receipt}</p><p className="muted">상담 요청이 실습 DB에 저장됐습니다. 실제 전화는 걸리지 않습니다. 상담원 화면으로 이동해 새 예약을 접수할 수 있습니다.</p></>}
      <div className="actions end"><button className="outline" onClick={()=>show("")}>닫기</button>
      {!sending&&(status?<button className="primary" onClick={contact}>다시 요청</button>:
        <button className="primary" onClick={register}>예약 접수로 이동</button>)}</div>
    </Modal>}
  </>;
}
