import {road,roadPath,type Stop} from "./roads";
import {intervals} from "./road-intervals";
import type {Ride} from "./trips";

// Use the exact booked minutes and meters at the endpoints. Routing annotations
// exclude some turn costs, so distribute that difference across each drive.
function cumulative(values:number[],end:number){
  const sum=values.reduce((a,b)=>a+b,0);
  let value=0;
  return [0,...values.map(v=>{value+=v;return end*(value/sum)})];
}
function track(from:Stop,to:Stop,seconds:number) {
  const seg=road(from,to),path=roadPath(seg);
  const {ds,dm}=intervals[from+to];
  if(ds.length+1!==path.length||ds.length!==dm.length)throw new Error("경로와 구간 정보가 일치하지 않습니다.");
  return {path,seconds,meters:seg.meters,t:cumulative(ds,seconds),d:cumulative(dm,seg.meters)};
}
type Track=ReturnType<typeof track>;
export function itinerary(r:Ride) {
  const pickup=(r.pickup-r.dispatch)*60,depart=(r.depart-r.dispatch)*60,total=(r.drop-r.dispatch)*60;
  return {ride:r,pickup,depart,total,approach:pickup?track(r.from,r.start,pickup):undefined,
    occupied:track(r.start,r.end,total-depart),start:r.dispatch*60,walk:(r.arrival-r.drop)*60};
}
export type Trip=ReturnType<typeof itinerary>;

function locate(route:Track,t:number) {
  let i=0,hi=route.t.length-1;
  while(hi-i>1){const mid=(i+hi)>>>1;if(route.t[mid]<=t)i=mid;else hi=mid}
  const ratio=Math.max(0,Math.min(1,(t-route.t[i])/(route.t[i+1]-route.t[i])));
  const between=(a:number,b:number)=>a+(b-a)*ratio;
  const a=route.path[i],b=route.path[i+1];
  return {index:i,pos:{lat:between(a.lat,b.lat),lng:between(a.lng,b.lng)},traveled:between(route.d[i],route.d[i+1])};
}

// The stop ETA blends the remaining route profile with the recent simulated
// pace. Limit short-lived changes near junctions. Playback speed is never an input.
function estimate(route:Track,t:number,meters:number){
  const planned=route.seconds-t;
  if(t<1||planned<=0||meters<=0)return Math.max(0,planned);
  const window=Math.min(75,t);
  const recent=(route.meters-meters-locate(route,t-window).traveled)/window;
  if(recent<=0)return planned;
  const offset=(meters/recent-planned)*0.22;
  const bound=Math.min(105,0.15*planned);
  return planned+Math.max(-bound,Math.min(bound,offset))*Math.min(1,t/75);
}
export function positionAt(trip:Trip,elapsed:number) {
  const time=Math.max(0,Math.min(trip.total,elapsed));
  const empty=time<trip.pickup;
  const boarding=!empty&&time<trip.depart;
  const done=time>=trip.total;
  const track=empty?trip.approach!:trip.occupied;
  const progress=empty?time:Math.max(0,time-trip.depart);
  const sample=locate(track,progress);
  const remaining=done?0:Math.max(0,track.meters-sample.traveled);
  const now=trip.start+time;
  const left=estimate(track,progress,remaining)+(boarding?trip.depart-time:0);
  const next=now+left;
  const final=next+(empty?trip.total-trip.pickup:0)+trip.walk;
  return {time,now,empty,boarding,done,remaining,left,next,final,track,...sample,
    roadLeft:remaining+(empty?trip.occupied.meters:0),
    status:done?"하차 완료":empty?"승차지 이동 중":boarding?"승차 중":"승객 탑승 운행 중"};
}
export type Motion=ReturnType<typeof positionAt>;
const pad=(n:number)=>String(n).padStart(2,"0");
export function hms(seconds:number){
  const n=Math.max(0,Math.round(seconds));
  return [Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60].map(pad).join(":");
}
export function duration(seconds:number){
  const n=Math.max(0,Math.ceil(seconds));
  return (n>=60?Math.floor(n/60)+"분 ":"")+pad(n%60)+"초";
}
export function distance(m:number){
  if(m<1000)return (m>0?Math.max(1,Math.round(m)):0)+" m";
  return (m/1000).toFixed(2)+" km";
}
