"use client";
import {useState} from "react";
import {MapPin, Info, CircleCheck, ArrowRightLeft} from "lucide-react";
import {clock, legName, timeRate, type Comparison, totals, stopName, walking, type Vehicle, type Ride, policyName, rideFor, vehicleName, villages, readyFor,
  dateLabel, inLeg, passengers, originFor, destinationFor, type Plan, type Policy, type Village, type Leg, type Booking} from "@/lib/trips";
import {km} from "@/lib/roads";
import {Section,Select,Modal} from "./ui";
import {LegPicker, type PanelProps} from "./reservations";
import {PairButton} from "./pairing";
import {DispatchMap} from "./dispatch-map";

type CompareProps = PanelProps & {limit:number;setLimit:(cap:number)=>void;policy:Policy;setPolicy:(p:Policy)=>void;
  savePlan:(reopen:boolean)=>Promise<void>};
const policies:Policy[]=["priority","fifo"];
export function Planning(props:CompareProps & {stats:boolean;showResults?:boolean}) {
  const {day,leg,setLeg,date,selected,choose,limit,setLimit,goto,stats,plans,plan,policy}=props;
  const list=inLeg(day,leg);
  const limits=[30,45,55,60,75,90,120];
  if(!limits.includes(limit))limits.push(limit);
  const chosen=selected??list[0];
  const frozen=day[leg];
  return <>
    <div className="page-title row"><h1>{stats?"운행통계":"배차관제"}</h1><div className="dispatch-tools">{!stats&&<PairButton startCall/>}<span className="date-label">{dateLabel(date)}</span></div></div>
    <div className="filter-bar planner-filters">
      <LegPicker leg={leg} setLeg={setLeg}/>
      {stats?<div className="quick">예약 <b>{list.length}건 · {passengers(list)}명</b></div>:
        <Select label="여정" value={chosen?.id??""} onChange={choose}>
          {list.length?list.map(b=><option value={b.id} key={b.id}>{b.id} · {villages[b.origin].short}</option>):<option>없음</option>}</Select>}
      {stats?<div className="quick">{frozen?"확정안":"선택안"} <b>{policyName[policy]}</b></div>:
        chosen&&<div className="quick"><b>{destinationFor(chosen,leg)}</b>{leg==="out"&&chosen.deadline!==null&&<b className="accent">{clock(chosen.deadline)}까지</b>}</div>}
      {frozen?<div className="quick">대기 상한 <b>{limit}분</b></div>:<Select label="대기 상한" value={String(limit)} onChange={v=>setLimit(Number(v))}>
        {limits.map(n=><option key={n} value={n}>{n}분</option>)}
      </Select>}
    </div>
    {!chosen?<div className="empty"><p>해당 운행 구분에 예약이 없습니다.</p><button className="outline" onClick={()=>goto("bookings")}>예약관리로 이동</button></div>:
    <>
      {stats?<Stats {...props} list={list}/>:<Dispatch {...props} selected={chosen}/>}
      {leg==="back"&&!day.out&&<div className="notice"><Info size={19}/><span>가는 편의 예상 종료 위치에서 출발합니다. 귀가편은 가는 편을 먼저 확정한 후 확정할 수 있습니다.</span></div>}
      {frozen&&<div className="notice ok"><CircleCheck size={20}/><b>{legName[leg]} 배차 확정</b>
        <span>{policyName[frozen.policy]} · {frozen.plan.rides.length}건</span>
        <button className="text-btn" onClick={()=>goto("terminal")}>단말에서 보기</button></div>}
      {stats&&plan&&<RunLedger {...props} plan={plan}/>}
      <details className="explain" key={props.guided?"sample":"normal"} open={props.guided?!!props.showResults:undefined}>
        <summary>예약별 배차 결과와 산출 기준</summary>
        <div className="scroll"><table className="data"><thead><tr><th>여정</th><th>승차 가능</th><th>접수순 도착</th><th>기한 우선 도착</th><th>대기 변화</th></tr></thead>
          <tbody>{list.map(b=>{
            const f=rideFor(plans.fifo,b.id)!;const p=rideFor(plans.priority,b.id);
            return <tr key={b.id}><th>{b.id} · {villages[b.origin].short}</th><td>{clock(readyFor(b,leg))}</td><td>{clock(f.arrival)}</td>
              <td>{p?clock(p.arrival):"후보 없음"}</td><td>{p?f.wait+"분 → "+p.wait+"분":"—"}</td></tr>})}</tbody></table></div>
        <p>오전 9시 15분에 승합차 V1은 읍내 승하차장, 밴택시 T1은 서쪽 마을에서 운행을 시작한다고 가정합니다. 이후에는 직전 하차지에서 2분 뒤 다음 배차가 가능합니다. 승객이 탈 수 있는 시각에 맞춰 출발하며, 승차지에 도착하기까지 빈 차로 달리는 구간을 공차로 셉니다.</p>
        <p>배차 출발에 공차 주행시간을 더하면 승차 예정 시각입니다. 승차 처리 2분과 탑승 구간 주행시간을 더하면 하차 예정 시각이 됩니다. 가는 편은 읍내 공용 승하차장에서 각 목적지까지 예약에 입력한 도보시간도 더합니다.</p>
        <p>연천군 4개 지점 사이 12개 방향의 자동차 경로와 소요시간을 저장해 사용합니다. 각 구간의 주행시간은 분 단위로 올림하고 거리는 미터로 합산합니다. 실시간 교통, 차량 GPS, 운행 종료 후 차고지 복귀는 포함하지 않습니다.</p>
        <p>예약별 대기는 승차 가능 시각부터 승차까지입니다. 기한이 있는 예약 중 기한 전에 목적지에 도착하는 건을 셉니다. 승합차는 같은 마을·같은 시각에 최대 6명이 합승하고 밴택시는 편도당 2인 이하 한 팀을 맡습니다. 도착시각 우선은 대기 상한을 지키는 후보에서 기한 내 도착 건수, 평균 대기, 공차거리 순으로 비교합니다.</p>
        <p>도로 경로 및 주행시간 제공 · <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">OSRM</a> / <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap 기여자</a></p>
      </details>
    </>}
  </>;
}

function Dispatch({plans,day,leg,drive,preview,guided,selected:b,limit,policy,setPolicy,savePlan,busy,goto}:CompareProps & {selected:Booking}) {
  const [dialog,setDialog]=useState(false);
  const [check,setCheck]=useState(false);
  const [err,setErr]=useState("");
  const frozen=day[leg];
  const plan=plans[policy];
  const invalid=!plan||plan.longest>limit;
  const ride=(p:Policy)=>rideFor(plans[p],b.id);
  const tracking=!!ride(policy)&&!!drive?.on;
  const metric=(name:string,fn:(r:Ride)=>string)=>[name,...policies.map(p=>{const r=ride(p);return r?fn(r):"—"})];
  const rows=[
    metric("배정 차량",r=>vehicleName[r.vehicle]),
    metric("배차 출발",r=>clock(r.dispatch)),
    metric("공차 이동",r=>km(r.emptyM)+" · "+r.emptyMin+"분"),
    metric("승차 예정",r=>clock(r.pickup)),
    metric("탑승 후 출발",r=>clock(r.depart)),
    metric("탑승 구간",r=>km(r.loadedM)+" · "+r.driveMin+"분"),
    metric("하차 예정",r=>clock(r.drop)),
    metric("목적지 도착",r=>clock(r.arrival)),
    metric("주민 대기",r=>r.wait+"분"),
  ];
  const latest=plan?.rides.reduce((a,r)=>r.wait>a.wait?r:a);
  async function commit(){
    try{await savePlan(!!frozen);setDialog(false)}
    catch(e){setErr((e as Error).message)}
  }
  return <>
    <div className={tracking?"split monitoring":"split"}>
      <Section title="배차안 비교" extra={b.id+" · "+originFor(b,leg)}>
        <table className="data dispatch-compare"><thead><tr><th>항목</th>{policies.map(p=>
          <th key={p} className={policy===p?"chosen":""}><button className="choose-policy" disabled={!!frozen&&policy!==p} aria-pressed={policy===p} onClick={()=>setPolicy(p)}>{policyName[p]}</button></th>)}</tr></thead>
          <tbody>{rows.map(([name,...values])=><tr key={name}><th>{name}</th>{values.map((v,i)=><td className={policy===policies[i]?"focus-col":""} key={i}>{v}</td>)}</tr>)}</tbody></table>
        <div className="route-caption">{leg==="out"?"읍내 공용 승하차장 → "+b.place+" 도보 "+walking(b,leg)+"분 포함":"마을 승차지에서 하차"}{ride(policy)&&ride(policy)!.ids.length>1&&" · "+ride(policy)!.ids.join("·")+" 합승"}</div>
      </Section>
      <Section title={tracking?"차량 운행 시연":"선택안 운행 경로"} extra={<><MapPin size={17}/>연천군 · Google 지도</>}>
        <DispatchMap leg={leg} selected={b} ride={ride(policy)} confirmed={!!frozen} active={tracking} blocked={dialog} preview={preview} drive={drive} guided={guided}/>
      </Section>
    </div>
    <div className="plan-actions">
      <div className="notice"><Info size={20}/><b>{invalid?"배차 조건 확인":legName[leg]+" 전체"}</b>
        <span>{invalid?limitMessage(plans,limit):plan&&latest?<>{timeRate(plan)!=="기한 없음"&&"기한 내 도착 "+timeRate(plan)+" · "}공차 {km(plan.emptyM)} · 최장 대기 {latest.wait}분</>:""}</span>
        <button className="text-btn" onClick={()=>goto("stats")}>운행통계 보기 →</button></div>
      <button className="primary wide confirm-plan" disabled={busy||(!frozen&&(invalid||(leg==="back"&&!day.out)))} onClick={()=>{setErr("");setCheck(false);setDialog(true)}}>
        {frozen?"배차 재검토":legName[leg]+" 배차 확정"}</button>
    </div>
    {dialog&&<Modal title={frozen?"확정 배차 재검토":legName[leg]+" 배차 확정"} onClose={()=>{if(!busy)setDialog(false)}}>
      {frozen?<p>이 운행일의 {legName[leg]} 배차 {frozen.plan.rides.length}건을 해제하고 다시 비교합니다. 예약은 유지됩니다.</p>:<>
        {guided&&<p className="practice-note">배차관제 안내 · 예시 4건으로 확정을 연습합니다. 아래에서 기사 수락을 체크하고 확정하면 저장 없이 모의 운행을 시작합니다.</p>}
        <p>{policyName[policy]} 기준으로 {plan?.rides.length}건을 함께 확정합니다. 확정 후 지도에서 {b.id} 차량 시연이 자동 재생됩니다.</p>
        <table className="data confirm-table"><thead><tr><th>여정</th><th>차량</th><th>배차 출발</th><th>승차</th><th>도착</th></tr></thead><tbody>
        {plan?.rides.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.vehicle}</td><td>{clock(r.dispatch)}</td><td>{clock(r.pickup)}</td><td>{clock(r.arrival)}</td></tr>)}</tbody></table>
        <label className="check consent"><input type="checkbox" checked={check} onChange={e=>setCheck(e.target.checked)}/>
          {leg==="out"?"시연용 기사 수락 확인":"시연용 귀가 연락 및 기사 수락 확인"}</label></>}
      {err&&<p className="error" role="alert">{err}</p>}
      <div className="actions end"><button className="outline" disabled={busy} onClick={()=>setDialog(false)}>취소</button>
      <button className="primary" disabled={busy||(!frozen&&!check)} onClick={commit}>{frozen?"확정 해제":guided?"예시 배차 확정":"배차 확정"}</button></div>
    </Modal>}
  </>;
}

function limitMessage(plans:Comparison,limit:number){
  if(plans.minWait>120)return "최소 대기 상한이 "+plans.minWait+"분입니다. 예약 또는 운행 구성을 조정해 주세요.";
  return plans.minWait>limit?"현재 배차에는 대기 상한이 최소 "+plans.minWait+"분 필요합니다.":"접수순은 대기 상한을 초과합니다. 도착시각 우선으로 비교해 주세요.";
}
function Stats({plans,list,leg,policy,day,setPolicy,limit,goto}:CompareProps & {list:Booking[]}) {
  const {fifo,priority}=plans;
  const fixed=day[leg];
  const metrics:[string,(p:Plan)=>string][]=[
    ["기한 내 도착",p=>timeRate(p)],["평균 대기",p=>p.average+"분"],["최장 대기",p=>p.longest+"분"],
    ["공차거리",p=>km(p.emptyM)],["탑승거리",p=>km(p.loadedM)],["총주행거리",p=>km(p.totalM)],
    ["공차율",p=>p.emptyRate.toFixed(1)+"%"],["차량 주행시간",p=>p.driveTime+"분"]
  ];
  const max=Math.max(fifo.longest,priority?.longest||0);
  const maxTick=Math.max(60,Math.ceil(max/15)*15);
  const points=([ "A","C","B" ] as Village[]).filter(v=>list.some(b=>b.origin===v));
  const wait=(p:Plan|undefined,v:Village)=>{
    if(!p)return null;
    const items=p.rides.filter(r=>r.origin===v);
    return Math.round(items.reduce((sum,r)=>sum+r.wait,0)/items.length*10)/10;
  };
  const changes=list.map(b=>({b,before:rideFor(fifo,b.id)!.wait,after:rideFor(priority,b.id)?.wait??0}))
    .sort((a,b)=>(b.after-b.before)-(a.after-a.before));
  const biggest=changes[0];
  return <>
    <div className="split stats">
      <Section title="예상 운행 지표" extra={legName[leg]+" · 기한 지정 "+fifo.timed+"건"}>
        <table className="data dispatch-compare"><thead><tr><th>항목</th>{policies.map(p=>
          <th key={p} className={policy===p?"chosen":""}><button className="choose-policy" aria-pressed={policy===p} disabled={!!fixed&&policy!==p} onClick={()=>setPolicy(p)}>{policyName[p]}</button></th>)}</tr></thead>
        <tbody>{metrics.map(([title,render])=><tr key={title}><th>{title}</th>{policies.map(p=>{
          const val=plans[p];return <td key={p} className={p===policy?"focus-col":""}>{val?render(val):"—"}</td>
        })}</tr>)}</tbody></table>
      </Section>
      <Section title="마을별 대기시간" extra="단위 · 분">
        <div className="chart-area">
          <div className="legend bars-legend"><span className="reference">접수순</span><span>도착시각 우선</span></div>
          <div className="chart">
            {points.map(v=><div key={v} className="pair"><strong>{villages[v].short}</strong><div className="plot">
              {[fifo,priority].map((plan,i)=>{
                const n=wait(plan,v);return <div key={i} className={"track t"+i}><div style={{width:(n??0)/maxTick*100+"%"}}/><b>{n??"—"}</b></div>
              })}</div></div>)}
            <div className="ticks">{[0,1,2,3].map(t=><span key={t}>{maxTick*t/3}</span>)}</div>
          </div>
        </div>
      </Section>
    </div>
    <div className="notice"><ArrowRightLeft size={20}/><b>{!priority?"배차 조건 확인":"접수순 대비"}</b>
      <span>{!priority?limitMessage(plans,limit):biggest.after>biggest.before?
        villages[biggest.b.origin].short+" "+(leg==="out"?biggest.b.place:"귀가")+" 대기 "+biggest.before+"분 → "+biggest.after+"분 ("+(biggest.after-biggest.before)+"분 증가)":
        "접수순보다 대기가 길어진 예약이 없습니다."}</span>
      <button className="text-btn" onClick={()=>goto("dispatch")}>배차관제 보기 →</button>
    </div>
  </>;
}

function RunLedger({plan,day,leg,policy,choose,goto}:CompareProps & {plan:Plan}) {
  const fleet=(["V1","T1"] as Vehicle[]).map(vehicle=>{
    const runs=plan.runs.filter(r=>r.vehicle===vehicle);
    return {label:vehicleName[vehicle],runs,...totals(runs)};
  });
  const round=day.out&&day.back?[...day.out.plan.runs,...day.back.plan.runs]:undefined;
  const rows=[...fleet,{...plan,label:legName[leg]+" 합계"},...(round?[{label:"왕복 합계",runs:round,...totals(round)}]:[])];
  return <div className="ledger">
    <Section title="차량별 주행거리" extra={(day[leg]?"확정안":"선택안")+" · "+policyName[policy]}>
      <div className="scroll"><table className="data vehicle-totals">
        <thead><tr><th>차량</th><th>운행</th><th>공차거리</th><th>탑승거리</th><th>총주행거리</th><th>공차율</th><th>주행시간</th></tr></thead>
        <tbody>{rows.map((row,i)=><tr key={row.label} className={i>=2?"focus-col":""}>
          <th>{row.label}</th><td>{row.runs.length}회</td><td>{km(row.emptyM)}</td><td>{km(row.loadedM)}</td><td>{km(row.totalM)}</td>
          <td>{row.totalM?row.emptyRate.toFixed(1)+"%":"—"}</td><td>{row.driveTime}분</td>
        </tr>)}</tbody>
      </table></div>
      <p className="route-caption">공차율은 총주행거리 중 승객 없이 달린 거리의 비율입니다. 합승은 한 번만 집계하며 주행시간에서 정차와 도보는 제외합니다.</p>
    </Section>
    <Section title="운행별 예상 시각" extra={plan.rides.length+"건 · 차량 운행 "+plan.runs.length+"회"}>
      <div className="scroll"><table className="data run-table">
        <thead><tr><th>차량 · 여정</th><th>출발지 → 승차지 → 하차지</th><th>배차 출발</th><th>공차거리</th><th>승차</th><th>탑승거리</th><th>하차</th><th>목적지 도착</th></tr></thead>
        <tbody>{plan.runs.map(r=><tr key={r.ids.join("-")}>
          <th><button className="text-btn" onClick={()=>{choose(r.ids[0]);goto("dispatch")}}>{r.vehicle} · {r.ids.join("+")}</button></th>
          <td>{r.from!==r.start?stopName(r.from)+" → ":""}{stopName(r.start)} → {stopName(r.end)}</td>
          <td>{clock(r.dispatch)}</td><td>{km(r.emptyM)}</td><td>{clock(r.pickup)}</td><td>{km(r.loadedM)}</td><td>{clock(r.drop)}</td>
          <td className="focus-col">{r.ids.map(id=><div key={id}>{r.ids.length>1?id+" ":""}{clock(rideFor(plan,id)!.arrival)}</div>)}</td>
        </tr>)}</tbody>
      </table></div>
      <p className="route-caption">차량·여정을 누르면 해당 경로가 열립니다. 도로 기준 예상치이며 실시간 교통과 GPS 실측값은 포함하지 않습니다.</p>
    </Section>
  </div>;
}
