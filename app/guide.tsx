"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {ArrowRight,ExternalLink,House,Lightbulb,QrCode} from "lucide-react";
import {PairButton} from "./pairing";
import {command,elapsed,openStation,readDrive} from "./drive-sync";

type Section="bookings"|"dispatch"|"stats"|"terminal";
type Step={
  page:Section;
  target:string;
  title:string;
  body:string;
  tip:string;
  practice?:"booking"|"confirm";
  live?:"map"|"telemetry"|"speed"|"share"|"station";
  action?:string;
  call?:boolean;
  results?:boolean;
};
const labels={bookings:"예약관리",dispatch:"배차관제",stats:"운행통계",terminal:"정류장 단말"};
const bookings:Step[]=[
  {page:"bookings",target:".filter-bar",title:"운행일과 예약 상태를 확인하세요",
   body:"운행일을 선택하고 가는 편과 귀가편을 구분합니다. 접수 상태를 고른 뒤 ‘조회’를 누르면 해당하는 예약만 표시됩니다.",
   tip:"안내에서는 예시 예약을 사용합니다. 기존 예약과 배차는 그대로 유지됩니다."},
  {page:"bookings",target:".new-booking",title:"전화로 받은 요청을 입력해 보세요",
   body:"“서쪽 마을회관에서 한 명이 타요. 10시까지 행정복지센터에 가고, 낮 12시에 돌아오고 싶어요.”",
   tip:"‘새 예약 열기’에서 직접 접수하거나 ‘다음’으로 예시를 확인하세요.",practice:"booking"},
  {page:"bookings",target:".booking-list",title:"접수 목록에서 J1을 찾으세요",
   body:"목록에는 접수한 순서대로 승차지와 목적지, 인원이 표시됩니다. 첫 번째 줄을 선택하면 J1의 요청과 접수 경로가 보입니다.",
   tip:"한 예약에 여러 명이 탈 수 있어 예약 건수와 탑승 인원을 따로 집계합니다."},
  {page:"bookings",target:".booking-grid .details",title:"승차 가능 시각과 도착 기한을 구분하세요",
   body:"주민이 탈 수 있는 시각과 목적지에 도착해야 하는 시각을 대조하세요. 도착 예정에는 하차 후 걷는 시간도 포함됩니다.",
   tip:"기본 예시에서는 9시 15분부터 승차할 수 있고, 하차 후 2분을 걸어 10시 전에 도착해야 합니다."},
  {page:"bookings",target:".booking-grid .details > div:nth-child(5)",title:"귀가편 좌석도 확인하세요",
   body:"귀가를 신청하면 희망 시각과 ‘좌석 보류’가 표시됩니다. 귀가편은 가는 편을 확정한 뒤 주민 연락과 기사 수락을 확인해 확정합니다.",
   tip:"귀가 희망이 ‘신청 안 함’인 예약은 귀가편 목록에서 제외됩니다."},
  {page:"bookings",target:".booking-grid .actions .primary",title:"선택한 예약을 배차관제로 넘깁니다",
   body:"일반 화면에서 ‘배차 후보 조회’를 누르면 선택한 여정의 예상 시각과 차량을 확인할 수 있습니다.",
   tip:"다음 메뉴의 안내에서는 기본 예시 4건으로 두 배차 방식을 비교합니다."}
];
const dispatch:Step[]=[
  {page:"dispatch",target:".planner-filters",title:"여정과 대기 상한을 확인하세요",
   body:"가는 편 J1과 대기 상한 60분으로 시작합니다. 대기 상한은 주민이 탈 수 있는 시각부터 승차까지 허용할 최대 시간입니다.",
   tip:"예약 4건을 비교하려면 ‘다음’을, 휴대폰에서 직접 호출하려면 ‘호출벨 시연’을 누르세요.",call:true},
  {page:"dispatch",target:".dispatch-compare",title:"J1의 배차안을 비교하세요",
   body:"승합차 V1의 배차 출발부터 공차 이동, 승차, 하차, 목적지 도착까지 열별로 읽어 보세요. J1은 접수순이면 9시 55분, 도착시각 우선이면 10시 29분에 도착합니다.",
   tip:"전체 도착률을 높여도 J1의 10시 기한은 놓칩니다. 대체 차량이 필요한 예약입니다."},
  {page:"dispatch",target:".preview-run",title:"선택한 차량의 도로 경로를 살펴보세요",
   body:"지도에서 승차지와 하차지를 확인하세요. ‘운행 미리보기’로 확정 전에 이동 경로와 소요시간을 점검할 수 있습니다.",
   tip:"승차지까지 빈 차로 달리는 구간도 운행시간과 거리에 들어갑니다."},
  {page:"dispatch",target:".plan-actions .notice",title:"전체 예약에 미치는 영향을 확인하세요",
   body:"도착 기한이 있는 세 건 중 두 건이 기한을 지킵니다. 최장 대기는 52분으로 상한 60분 이내이고, 공차거리는 29.8km입니다.",
   tip:"한 명의 여정을 보고 있어도 확정 대상은 선택한 방향의 예약 전체입니다."},
  {page:"dispatch",target:".confirm-plan",title:"배차 시각과 기사 수락을 확인하세요",
   body:"‘확정 연습’을 열어 네 건의 차량과 도착 시각을 확인하세요. 기사 수락에 체크한 뒤 ‘예시 배차 확정’을 누르면 지도가 움직입니다.",
   tip:"연습 결과는 저장되지 않습니다. ‘운행 보기’를 누르면 바로 모의 주행으로 넘어갑니다.",practice:"confirm",action:"운행 보기"},
  {page:"dispatch",target:".tracking .map-window",title:"차량 위치와 이동 경로를 따라가세요",
   body:"초록색 V1이 움직입니다. 주황색은 승객을 태우러 가는 구간, 파란색은 탑승 구간입니다. 지나간 경로는 회색으로 바뀝니다.",
   tip:"저장된 도로 경로와 구간별 소요시간으로 차량 이동을 재현합니다.",live:"map"},
  {page:"dispatch",target:".tracking .telemetry",title:"남은 거리와 도착 시각을 확인하세요",
   body:"승차 전에는 승차지까지, 탑승 후에는 하차지까지 남은 거리와 시간이 표시됩니다. 차량이 이동하면 도착 예정시각도 갱신됩니다.",
   tip:"예약 차량 시연은 승차지에서 2분 후 출발합니다. 호출벨 시연에서는 탑승 확인을 기다립니다.",live:"telemetry"},
  {page:"dispatch",target:".player-actions",title:"발표 시간에 맞춰 속도를 조절하세요",
   body:"60배속에서는 실제 1초마다 운행 시각이 1분씩 흐릅니다. 일반 화면에서는 일시정지와 처음부터 재생도 가능합니다.",
   tip:"아래 버튼으로 120배속 운행을 다시 시작합니다.",live:"speed",action:"120배속 재생"},
  {page:"dispatch",target:".trip-options .pair-button",title:"운행 중인 차량을 단말에 공유하세요",
   body:"‘운행 공유 QR’을 스캔하거나 ‘단말 새 창’을 여세요. 두 화면의 차량 위치와 배속이 연결됩니다. 새 호출을 접수하는 과정은 ‘호출벨 시연’에서 시작합니다.",
   tip:"휴대폰으로 호출하고 관제에서 배차한 뒤 탑승과 하차까지 진행할 수 있습니다.",live:"share",call:true}
];
const station:Step={page:"terminal",target:".station-board .telemetry",title:"주민의 화면에서 운행을 확인하세요",
  body:"호출번호 4821은 J1과 같은 차량을 보고 있습니다. 승차 전에는 차량 도착 시각을, 탑승 후에는 하차까지 남은 거리를 확인합니다.",
  tip:"재생 상태와 배속이 두 창에 함께 적용됩니다. 단말에서는 음성 안내도 들을 수 있습니다.",live:"station",action:"운행통계 보기"};
const stats:Step[]=[
  {page:"stats",target:".planner-filters",title:"비교할 운행 조건을 맞추세요",
   body:"가는 편 4건, 탑승객 5명, 대기 상한 60분을 기준으로 두 배차 방식을 비교합니다. 선택안과 확정안은 상단에서 구분할 수 있습니다.",
   tip:"이 수치는 예시 예약으로 계산한 예상치입니다. 휴대폰 호출 시연은 별도로 집계됩니다."},
  {page:"stats",target:".stats .dispatch-compare",title:"도착 기한과 평균 대기를 비교하세요",
   body:"접수순에서 도착시각 우선으로 바꾸면 기한을 지킨 예약은 3건 중 1건에서 2건으로 늘고, 평균 대기는 35.3분에서 23.8분으로 줄어듭니다.",
   tip:"두 방식의 공차거리는 모두 29.8km입니다. 개선된 지표와 그대로인 지표를 함께 보여 주세요."},
  {page:"stats",target:".stats .chart-area",title:"마을별 대기시간을 살펴보세요",
   body:"산마을의 대기는 55분에서 15분으로 짧아집니다. 동쪽 마을은 13분으로 같고, 서쪽 마을은 18분에서 52분으로 늘어납니다.",
   tip:"마을별 막대를 비교하면 평균값에서 드러나지 않는 차이가 보입니다."},
  {page:"stats",target:".stats + .notice",title:"대기가 가장 많이 늘어난 예약을 찾으세요",
   body:"서쪽 마을에서 행정복지센터에 가는 J1은 34분 더 기다립니다. 일반 화면에서 ‘배차관제 보기’를 누르면 차량과 시각을 다시 검토할 수 있습니다.",
   tip:"대기가 길어진 주민에게 다른 차량이 필요한지 확인하세요."},
  {page:"stats",target:".ledger .section:first-child .scroll",title:"차량별 공차거리와 공차율을 확인하세요",
   body:"승합차 V1과 밴택시 T1의 총주행거리는 71.5km입니다. 승객 없이 달린 29.8km가 전체의 41.7%를 차지합니다.",
   tip:"공차율은 공차거리를 총주행거리로 나눈 값입니다. 정차와 도보 시간은 차량 주행시간에서 제외합니다."},
  {page:"stats",target:".ledger .section:nth-child(2) .scroll",title:"예약 4건이 왜 운행 3회인지 확인하세요",
   body:"산마을 J3와 J4는 승합차 한 대에 함께 탑니다. 두 예약의 주행거리를 한 번만 더하고, 목적지 도착은 각자의 도보시간까지 반영합니다.",
   tip:"일반 화면에서 차량·여정 번호를 누르면 배차관제에서 해당 경로를 확인할 수 있습니다."},
  {page:"stats",target:".explain .scroll",title:"예약별 결과로 계산 근거를 확인하세요",
   body:"‘예약별 배차 결과와 산출 기준’을 펼쳤습니다. J1의 도착이 늦어진 대신 J3와 J4가 기한 안에 도착하는 과정을 비교하세요.",
   tip:"도로별 예상시간과 도보시간을 합친 결과입니다. 실시간 교통과 차고지 복귀는 포함하지 않습니다.",results:true}
];
export const guides={bookings,dispatch,stats,all:[...bookings,...dispatch,station,...stats]};
export type Tour=keyof typeof guides;
export function tourFor(key:string):Tour|null{
  switch(key){
    case "tour":return "all";
    case "tour/bookings":return "bookings";
    case "tour/dispatch":return "dispatch";
    case "tour/stats":return "stats";
    default:return null;
  }
}

type Rect={x:number;y:number;w:number;h:number};
export function Guide({tour,step,move,stop}:{tour:Tour;step:number;move:(n:number)=>void;stop:()=>void}){
  const steps=guides[tour],data=steps[step];
  const last=step===steps.length-1;
  const follow=last&&(tour==="bookings"?"dispatch":tour==="dispatch"?"stats":null);
  const share=data.live==="share";
  const panel=useRef<HTMLDivElement>(null),nextButton=useRef<HTMLButtonElement>(null);
  const [layout,place]=useState<{hole:Rect;x:number;y:number}>();
  const [opened,setOpened]=useState<"ready"|"sent"|"blocked">("ready");
  const [paused,pause]=useState(false);
  function next(){
    if(last){stop();return}
    move(step+1);
  }
  function practice(){
    // Use the same form and validation as the dashboard. Its guided handlers never save.
    document.querySelector<HTMLButtonElement>(data.target)?.click();
  }
  function highlight(){
    if(data.practice){practice();return}
    if(share){window.dispatchEvent(new Event("mb-show-qr"));return}
    next();
  }
  function pop(){
    setOpened(openStation(true)?"sent":"blocked");
    const d=readDrive(true);
    if(d)command(d,{offset:0,paused:false});
    pause(false);
  }
  function freeze(){
    const d=readDrive(true);
    if(!d)return;
    const finished=elapsed(d)>=d.total;
    const state=finished?false:!d.paused;
    command(d,finished?{offset:0,paused:false}:{paused:state});
    pause(state);
  }
  useLayoutEffect(()=>{
    const startY=window.scrollY;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{document.body.style.overflow=previous;window.scrollTo(0,startY)};
  },[]);
  useLayoutEffect(()=>{
    let frame=0,attempts=0,seen:Element|null=null;
    const card=panel.current!;
    function position(scroll:boolean){
      const target=document.querySelector(data.target);
      if((!target||target.getBoundingClientRect().width===0)&&attempts++<90){
        cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>position(true));return;
      }
      if(target&&seen!==target){seen=target;observer.observe(target)}
      const vw=window.innerWidth,vh=window.innerHeight;
      const w=card.offsetWidth,h=card.offsetHeight,gap=17,edge=12;
      const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max));
      if(!target){place({hole:{x:0,y:0,w:0,h:0},x:(vw-w)/2,y:(vh-h)/2});return}
      let r=target.getBoundingClientRect();
      const right=vw-r.right>w+gap+edge+6,left=r.left>w+gap+edge+6;
      if(scroll){
        const start=right||left?(vh-r.height)/2:Math.max(20,(vh-r.height-h-gap)/2);
        window.scrollBy(0,r.top-Math.max(18,start));
        r=target.getBoundingClientRect();
      }
      let top=clamp(r.top-5,7,vh-18),bottom=clamp(r.bottom+5,top+10,vh-7);
      const x0=clamp(r.left-5,7,vw-13),x1=clamp(r.right+5,x0+6,vw-7);
      let x=clamp((r.left+r.right-w)/2,edge,vw-w-edge),y=0;
      if(left||right){x=right?x1+gap:x0-w-gap;y=(top+bottom-h)/2}
      else if(vh-bottom>=h+edge+gap)y=bottom+gap;
      else if(top>=h+edge+gap)y=top-h-gap;
      else if(top<(vh-h)/2){y=vh-h-edge;bottom=Math.min(bottom,y-gap)}
      else {y=edge;top=Math.max(top,h+y+gap)}
      place({hole:{x:x0,y:top,w:x1-x0,h:Math.max(0,bottom-top)},x:clamp(x,edge,vw-w-edge),y:clamp(y,edge,vh-h-edge)});
    }
    const resize=()=>position(true);
    const observer=new ResizeObserver(resize);
    observer.observe(card);
    resize();window.addEventListener("resize",resize);
    nextButton.current?.focus({preventScroll:true});
    return ()=>{observer.disconnect();window.removeEventListener("resize",resize);cancelAnimationFrame(frame)};
  },[step,data.target,tour]);
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(document.querySelector("dialog[open]"))return;
      if(e.key==="Escape"){e.preventDefault();stop()}
      if(e.key==="ArrowRight"){e.preventDefault();next()}
      if(e.key==="ArrowLeft"&&step>0){e.preventDefault();move(step-1)}
      if(e.key==="Tab"){
        const buttons=[...panel.current!.querySelectorAll<HTMLElement>("button:not(:disabled),a[href]")];
        const i=buttons.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
      }
    }
    window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key);
  });
  const r=layout?.hole;
  return <div className="guide-overlay" role="dialog" aria-modal="true" aria-labelledby="guide-title">
    {r&&<button aria-label={share?"휴대폰 연결 시작":"강조한 단계 실행"} tabIndex={-1} className="guide-focus"
     style={{left:r.x,top:r.y,width:r.w,height:r.h}} onClick={highlight}/>}
    <div className="guide-card" ref={panel} style={{visibility:layout?"visible":"hidden",left:layout?.x,top:layout?.y}}>
      <progress aria-label="안내 진행" value={step+1} max={steps.length}/>
      <div className="guide-count">
        <strong>{labels[data.page]} 안내</strong><span>{step+1} / {steps.length}{tour==="all"?" · 전체":""}</span>
        <a href="#bookings" title="메인으로 이동"><House size={14}/>메인</a>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <h2 id="guide-title">{data.title}</h2>
        <p>{data.body}</p>
      </div>
      <div className="guide-note"><Lightbulb size={16}/>{data.tip}</div>
      {data.practice&&<button className="guide-link" onClick={practice}>{data.practice==="booking"?"새 예약 열기":"확정 연습"}<ArrowRight size={16}/></button>}
      {share&&<div className="guide-demo"><PairButton/>
        <button onClick={pop}><ExternalLink size={16}/>{opened==="sent"?"단말 다시 열기":"단말 새 창"}</button>
        <button onClick={freeze}>{paused?"함께 재생":"함께 일시정지"}</button>
        {opened==="blocked"&&<a href="#terminal-demo" target="_blank" rel="noopener">팝업이 차단됐습니다. 새 탭으로 열기</a>}
      </div>}
      {data.call&&<a className="guide-link" href="#tutorial"><QrCode size={17}/>휴대폰 호출벨 시연<ArrowRight size={16}/></a>}
      {follow&&<a className="guide-link" href={"#tour/"+follow}>{labels[follow]} 안내로 이어가기<ArrowRight size={16}/></a>}
      <div className="guide-actions">
        <button onClick={stop}>그만 보기</button>
        <button disabled={!step} onClick={()=>move(step-1)}>이전</button>
        <button ref={nextButton} onClick={next}>{last?"마치기":data.action??"다음"}</button>
      </div>
    </div>
  </div>;
}
