"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {ExternalLink,Lightbulb} from "lucide-react";
import {PairButton} from "./pairing";
import {command,elapsed,openStation,readDrive} from "./drive-sync";

type Step={page:string;target:string;title:string;body:string;tip:string;action?:string};
export const guideSteps:Step[]=[
  {page:"bookings",target:".booking-list",title:"전화 한 통으로 이동을 예약합니다",
   body:"스마트폰이 없어도 상담원이 출발지, 목적지, 인원과 희망 시각을 접수합니다. 서쪽 마을 주민의 첫 번째 예약 J1을 따라가 볼까요?",
   tip:"안내에서는 예시 예약 4건을 씁니다. 실제 접수·확정 기록은 그대로 유지됩니다."},
  {page:"bookings",target:".booking-grid .details",title:"도착 기한과 귀가편을 함께 챙깁니다",
   body:"J1 주민은 9시 15분부터 탈 수 있고 10시까지 행정복지센터에 가야 합니다. 공동 하차장에서 걷는 2분과 낮 12시 귀가 희망도 반영합니다.",
   tip:"승차 시각과 도착 기한을 구분하는 이유를 설명해 주세요.",action:"배차안 비교"},
  {page:"dispatch",target:".dispatch-compare",title:"같은 예약으로 두 배차안을 비교합니다",
   body:"대기 상한이 60분이면 접수순에서 1건, 도착시각 우선에서 2건이 기한을 지킵니다. 대신 J1의 도착은 9시 55분에서 10시 29분으로 늦어집니다.",
   tip:"운영자가 지연될 주민을 확인한 뒤 대체편을 검토합니다."},
  {page:"dispatch",target:".preview-run",title:"도로에서 차량이 움직이는 모습을 봅니다",
   body:"평소에는 배차 확정 직후 재생됩니다. 지금은 확정 없이 같은 경로를 미리 봅니다. 강조된 버튼을 눌러 보세요.",
   tip:"실제 도로와 구간별 소요시간을 이용하는 모의 주행입니다.",action:"운행 시연"},
  {page:"dispatch",target:".tracking .map-window",title:"차량이 승차지까지 찾아갑니다",
   body:"주황색은 빈 차로 주민을 만나러 가는 길입니다. 승차지에서 2분간 멈춘 뒤 파란색 탑승 구간으로 이어집니다. 회색은 이미 지나온 길입니다.",
   tip:"초록색 V1 표시가 현재 차량 위치입니다. 실제 차량의 GPS는 사용하지 않습니다."},
  {page:"dispatch",target:".player-actions",title:"발표 길이에 맞춰 배속을 바꿉니다",
   body:"60배속에서는 실제 1초에 운행 1분이 흐릅니다. J1의 38분 운행은 38초면 끝납니다. 다음 단계에서는 120배속으로 처음부터 재생합니다.",
   tip:"진행 막대를 옮기거나 공차·탑승 버튼으로 원하는 장면을 찾을 수 있습니다.",action:"120배속 재생"},
  {page:"dispatch",target:".trip-options .pair-button",title:"노트북과 휴대폰을 연결해 보세요",
   body:"‘휴대폰 연결’을 누르고 카메라로 QR을 스캔하세요. 시연을 시작한 뒤 일시정지하면 양쪽에서 같은 차량 위치와 도착 예정시각을 볼 수 있습니다.",
   tip:"두 기기에서 인터넷에 접속하세요. 노트북만 사용할 때는 ‘단말 새 창’을 누르세요.",action:"단말 보기"},
  {page:"terminal",target:".station-board .telemetry",title:"주민에게 지금 필요한 정보를 알립니다",
   body:"호출번호 4821은 J1과 같은 차량을 보고 있습니다. 승차 전에는 차가 도착할 시간, 탑승 후에는 하차까지 남은 거리를 보여줍니다. 음성 안내로도 들을 수 있습니다.",
   tip:"재생·정지·배속과 이동 위치는 두 창에 함께 적용됩니다.",action:"운행통계 보기"},
  {page:"stats",target:".stats .dispatch-compare",title:"대기시간과 공차거리를 같이 봅니다",
   body:"예약별 평균 대기는 35.3분에서 23.8분으로 줄지만, 두 배차안의 공차거리는 모두 29.8km입니다. 어떤 지표가 개선됐는지 구분해서 보여주세요.",
   tip:"이 결과는 같은 가상 예약을 비교한 예상치입니다."},
  {page:"stats",target:".vehicle-totals",title:"합승은 차량 한 번으로 계산합니다",
   body:"산마을 J3와 J4가 함께 타기 때문에 4건을 처리하는 차량 운행은 3회입니다. 하차까지 총 71.5km 중 공차는 29.8km입니다.",
   tip:"안내를 마치면 원래 화면으로 돌아갑니다. 오른쪽 위 물음표에서 다시 볼 수 있습니다.",action:"마치기"}
];

type Rect={x:number;y:number;w:number;h:number};
export function Guide({step,move,stop}:{step:number;move:(n:number)=>void;stop:()=>void}){
  const data=guideSteps[step];
  const panel=useRef<HTMLDivElement>(null),nextButton=useRef<HTMLButtonElement>(null);
  const [layout,place]=useState<{hole:Rect;x:number;y:number}>();
  const [opened,setOpened]=useState<"ready"|"sent"|"blocked">("ready");
  const [paused,pause]=useState(false);
  function next(){
    if(step===guideSteps.length-1){stop();return}
    const d=readDrive(true);
    if(step===5&&d)command(d,{offset:0,speed:120,paused:false});
    if(step===6&&d)command(d,{offset:240,speed:60,paused:false});
    move(step+1);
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
  },[step,data.target]);
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(document.querySelector("dialog[open]"))return;
      if(e.key==="Escape"){e.preventDefault();stop()}
      if(e.key==="ArrowRight"){e.preventDefault();next()}
      if(e.key==="ArrowLeft"&&step>0){e.preventDefault();move(step-1)}
      if(e.key==="Tab"){
        const buttons=[...panel.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        const i=buttons.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
      }
    }
    window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key);
  });
  const r=layout?.hole;
  return <div className="guide-overlay" role="dialog" aria-modal="true" aria-labelledby="guide-title">
    {r&&<button aria-label={step===6?"휴대폰 연결 시작":"강조한 단계 실행"} tabIndex={-1} className="guide-focus"
     style={{left:r.x,top:r.y,width:r.w,height:r.h}} onClick={step===6?()=>window.dispatchEvent(new Event("mb-show-qr")):next}/>}
    <div className="guide-card" ref={panel} style={{visibility:layout?"visible":"hidden",left:layout?.x,top:layout?.y}}>
      <progress aria-label="안내 진행" value={step+1} max={guideSteps.length}/>
      <div className="guide-count"><strong>{step+1}</strong> / {guideSteps.length}　·　발표 튜토리얼</div>
      <h2 id="guide-title">{data.title}</h2>
      <p>{data.body}</p>
      <div className="guide-note"><Lightbulb size={16}/>{data.tip}</div>
      {step===6&&<div className="guide-demo"><PairButton/>
        <button onClick={pop}><ExternalLink size={16}/>{opened==="sent"?"단말 다시 열기":"단말 새 창"}</button>
        <button onClick={freeze}>{paused?"함께 재생":"함께 일시정지"}</button>
        {opened==="blocked"&&<a href="#terminal-demo" target="_blank" rel="noopener">팝업이 차단됐습니다. 새 탭으로 열기</a>}
      </div>}
      <div className="guide-actions">
        <button onClick={stop}>그만 보기</button>
        <button disabled={!step} onClick={()=>move(step-1)}>이전</button>
        <button ref={nextButton} onClick={next}>{data.action??"다음"}</button>
      </div>
    </div>
  </div>;
}
