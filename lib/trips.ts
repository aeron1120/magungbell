import {road, driveMinutes, NETWORK, type Stop} from "./roads";
export const defaultDate = "2026-12-03";
export const villages = {
  A: { title: "서쪽 마을회관", short: "서쪽 마을" },
  B: { title: "동쪽 마을회관", short: "동쪽 마을" },
  C: { title: "산마을 승차지", short: "산마을" },
};
export type Village = keyof typeof villages;
export const places = ["행정복지센터", "읍내 시장", "환승 정류장", "문화센터", "읍내 의원", "연천읍 약국"];
export type Leg = "out" | "back";
export type Policy = "priority" | "fifo";
export const policyName = { priority: "도착시각 우선", fifo: "접수순" };
export const legName = { out: "가는 편", back: "귀가편" };
export const vehicleName = {T1: "밴택시 T1", V1: "승합차 V1"};
export type Vehicle = keyof typeof vehicleName;
export type Booking = {
  id: string; origin: Village; place: string; people: number;
  received: number; ready: number; deadline: number | null;
  walk: number; back: number | null; source: "전화" | "호출벨";
};
export type Run = {
  ids:string[]; people:number; vehicle:Vehicle; origin:Village;
  from:Stop; start:Stop; end:Stop; dispatch:number; pickup:number; depart:number; drop:number;
  emptyM:number; loadedM:number; emptyMin:number; driveMin:number;
};
export type Ride = Run & { id:string; arrival:number; wait:number };
export function totals(runs:Run[]) {
  const emptyM=runs.reduce((n,r)=>n+r.emptyM,0);
  const loadedM=runs.reduce((n,r)=>n+r.loadedM,0);
  const totalM=emptyM+loadedM;
  const driveTime=runs.reduce((n,r)=>n+r.driveMin+r.emptyMin,0);
  return {emptyM,loadedM,totalM,driveTime,emptyRate:totalM?100*emptyM/totalM:0};
}
export type Plan = ReturnType<typeof totals> & {
  network:string; rides:Ride[]; runs:Run[]; onTime:number; timed:number; average:number; longest:number;
};
export type Confirmation = {policy:Policy; plan:Plan; limit:number};
type OldPlan={policy:Policy;plan:{rides:Pick<Ride,"id"|"pickup"|"arrival"|"vehicle">[]}};
export type Day = {requests:Booking[];out?:Confirmation;back?:Confirmation;revision:number;previous?:Partial<Record<Leg,OldPlan>>};

// Retain legacy confirmations for reference. Their times must never be shown
// as road estimates or silently sent to a passenger as a new confirmation.
export function readDay(saved:Day):Day {
  const day={...saved};
  for(const leg of ["out","back"] as const) {
    const old=day[leg];
    if(old && old.plan.network!==NETWORK){
      day.previous={...day.previous,[leg]:old};
      delete day[leg];
    }
  }
  return day;
}
export const stopName=(s:Stop)=>s==="H"?"읍내 승하차장":villages[s].short;
export const sample: Booking[] = [
  {id:"J1",origin:"A",place:places[0],people:1,received:530,ready:555,deadline:600,walk:2,back:720,source:"전화"},
  {id:"J2",origin:"B",place:places[1],people:1,received:532,ready:555,deadline:null,walk:2,back:null,source:"전화"},
  {id:"J3",origin:"C",place:places[2],people:1,received:538,ready:555,deadline:600,walk:2,back:null,source:"전화"},
  {id:"J4",origin:"C",place:places[3],people:2,received:542,ready:555,deadline:600,walk:2,back:null,source:"전화"},
];
export function initialDay(date: string): Day {
  return {requests: date === defaultDate ? sample.map(b=>({...b})) : [],revision:0};
}
export const clock = (minutes: number) => [Math.floor(minutes/60),minutes%60].map(v=>String(v).padStart(2,"0")).join(":");
export const minutes = (s:string) => Number(s.slice(0,2))*60+Number(s.slice(-2));
export const periodTime = (t:number) => (t<720?"오전 ":t===720?"낮 ":"오후 ")+(Math.floor(t/60)%12||12)+":"+clock(t).slice(-2);
export const dateLabel = (s:string) => {
  const d = new Date(s+"T00:00:00");
  return (d.getMonth()+1)+"월 "+d.getDate()+"일 ("+"일월화수목금토"[d.getDay()]+")";
};
export const numberFor = (id:string) => 4820+Number(id.slice(1));
export const originFor = (b:Booking,leg:Leg) => leg==="out"?villages[b.origin].title:"읍내 공용 승하차장";
export const destinationFor = (b:Booking,leg:Leg) => leg==="out"?b.place:villages[b.origin].title;
export const passengers = (data:Booking[]) => data.reduce((sum,b)=>sum+b.people,0);
export const inLeg = (day:Day,leg:Leg) => leg==="out"?day.requests:day.requests.filter(b=>b.back!==null);
export const rideFor = (p:Plan|undefined,id:string) => p?.rides.find(r=>r.id===id);
export const bookingStatus = (day:Day,leg:Leg) => day[leg]?"배차 확정":leg==="out"?"접수":"좌석 보류";
export const readyFor = (b:Booking,leg:Leg) => leg==="out"?b.ready:b.back!;
export const walking = (b:Booking,leg:Leg) => leg==="out"?b.walk:0;

type Batch = {members: Booking[]; origin:Village; ready:number};
function makeBatches(bookings:Booking[],leg:Leg) {
  const result: Batch[]=[];
  for(const b of bookings) {
    const ready=readyFor(b,leg);
    const match=result.find(g=>g.origin===b.origin && g.ready===ready && passengers(g.members)+b.people<=6);
    if(match) match.members.push(b);
    else result.push({origin:b.origin,ready,members:[b]});
  }
  return result;
}

// V1 starts at the town hub and T1 at A. Track each physical movement
// once, even with multiple reservations in a single vehicle.
export const boarding=2, turnaround=2, serviceStart=555;
function evaluate(van:Batch[],taxi:Batch|undefined,leg:Leg,out?:Plan):Plan {
  const runs:Run[]=[],rides:Ride[]=[];
  let timed=0,onTime=0;
  function schedule(groups:Batch[],vehicle:Vehicle) {
    const prev=out?.runs.filter(r=>r.vehicle===vehicle).at(-1);
    let available=prev?prev.drop+turnaround:serviceStart;
    let from:Stop=prev?.end??(vehicle==="T1"?"A":"H");
    for(const group of groups) {
      const start:Stop=leg==="out"?group.origin:"H";
      const end:Stop=leg==="out"?"H":group.origin;
      const approach=road(from,start),loaded=road(start,end);
      const emptyMin=driveMinutes(approach),driveMin=driveMinutes(loaded);
      const dispatch=Math.max(available,group.ready-emptyMin,...group.members.map(b=>b.received));
      const pickup=dispatch+emptyMin,depart=pickup+boarding,drop=depart+driveMin;
      const run:Run={vehicle,from,start,end,dispatch,pickup,depart,drop,emptyMin,driveMin,
        ids:group.members.map(b=>b.id),origin:group.origin,people:passengers(group.members),
        emptyM:approach.meters,loadedM:loaded.meters};
      runs.push(run);
      for(const b of group.members) {
        const arrival=drop+walking(b,leg);
        if(leg==="out" && b.deadline!==null) {
          timed++;
          if(arrival<b.deadline)onTime++;
        }
        rides.push({...run,id:b.id,arrival,wait:pickup-readyFor(b,leg)});
      }
      available=drop+turnaround;
      from=end;
    }
  }
  schedule(van,"V1");
  if(taxi)schedule([taxi],"T1");
  runs.sort((a,b)=>a.dispatch-b.dispatch);
  const average=rides.reduce((sum,r)=>sum+r.wait,0)/Math.max(1,rides.length);
  return {network:NETWORK,runs,rides,...totals(runs),onTime,timed,average:Math.round(average*10)/10,
    longest:Math.max(0,...rides.map(r=>r.wait))};
}
function permutations<T>(items:T[]):T[][] {
  if(items.length<2) return [items];
  return items.flatMap((v,i)=>permutations(items.filter((_,j)=>i!==j)).map(rest=>[v,...rest]));
}
export type Comparison={priority?:Plan;fifo:Plan;minWait:number};
export function compare(day:Day,leg:Leg,limit:number):Comparison {
  const groups=makeBatches(inLeg(day,leg),leg);
  const taxiChoices=groups.filter(g=>g.members.length===1 && g.members[0].people<=2);
  const options:(Batch|undefined)[]=taxiChoices.length && groups.length>1?taxiChoices:[...taxiChoices,undefined];
  const fifoTaxi=groups.length>1?(taxiChoices.find(g=>g!==groups[0])??taxiChoices[0]):undefined;
  const prior=leg==="back"?day.out?.plan:undefined;
  const morning=leg==="back"&&!prior?compare(day,"out",limit):undefined;
  const fifo=evaluate(groups.filter(g=>g!==fifoTaxi),fifoTaxi,leg,prior??morning?.fifo);
  const plans:Plan[]=[];
  for(const taxi of options) {
    const others=groups.filter(g=>g!==taxi);
    for(const sequence of permutations(others))plans.push(evaluate(sequence,taxi,leg,prior??morning?.priority??morning?.fifo));
  }
  const best=plans.filter(p=>p.longest<=limit).sort((a,b)=>
    b.onTime-a.onTime||a.average-b.average||a.emptyM-b.emptyM
  )[0];
  const result:Comparison={priority:best,fifo,minWait:Math.min(...plans.map(p=>p.longest))};
  const fixed=day[leg];
  if(fixed)result[fixed.policy]=fixed.plan;
  return result;
}
export const timeRate = (plan?:Plan) => !plan?"후보 없음":plan.timed?plan.onTime+" / "+plan.timed+"건":"기한 없음";
export function nextId(data:Booking[]) {
  return "J"+(Math.max(0,...data.map(b=>Number(b.id.slice(1))))+1);
}
