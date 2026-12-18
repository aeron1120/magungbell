import {compare,serviceStart,type Village,type Vehicle,type Ride} from "./trips";

export type CallInfo={origin:Village;people:number;place:string;receivedAt:number};
type Playback={offset:number;at:number;paused:boolean;speed:number};
export type BellState={
  round:number;call?:CallInfo;ride?:Ride;confirmedAt?:number;boardedAt?:number;play?:Playback;
};
export type BellPhase="ready"|"requested"|"coming"|"arrived"|"boarded"|"done";
export const rates=[1,10,30,60,120,300];
export const initialBell=(round=1):BellState=>({round});
export const ticket=(s:BellState)=>4820+s.round;

// Both vehicles start at the hub in this single-stop demo. Use the same
// road distances, travel time and 2-minute stop as the day planner.
export function offer(s:BellState,vehicle:Vehicle):Ride{
  const c=s.call!;
  const id="J"+s.round;
  const r=compare({revision:1,requests:[{...c,id,received:serviceStart,ready:serviceStart,
    deadline:null,walk:2,back:null,source:"호출벨"}]},"out",120).fifo.rides[0];
  return {...r,vehicle};
}
export function bounds(s:BellState){
  const r=s.ride!;
  const pickup=60*(r.pickup-r.dispatch),depart=60*(r.depart-r.dispatch),total=60*(r.drop-r.dispatch);
  return {pickup,depart,total,min:s.boardedAt?depart:0,max:s.boardedAt?total:pickup};
}
export function progress(s:BellState,now:number){
  if(!s.ride||!s.play)return 0;
  const p=s.play,{min,max}=bounds(s);
  return Math.max(min,Math.min(max,p.offset+(p.paused?0:Math.max(0,now-p.at)*p.speed/1000)));
}
export function phase(s:BellState,now:number):BellPhase{
  if(!s.call)return "ready";
  if(!s.ride)return "requested";
  const reached=progress(s,now)>=bounds(s).max;
  return s.boardedAt?(reached?"done":"boarded"):(reached?"arrived":"coming");
}
export type BellAction=
  |{type:"ring";origin:Village;place:string;people:number}
  |{type:"dispatch";vehicle:Vehicle;speed:number}
  |{type:"board"}|{type:"reset"}
  |{type:"adjust";change:{speed?:number;paused?:boolean;offset?:number}};

// Server clock is the sole authority for when boarding is possible.
// A seek can move only within the active leg.
export function transition(s:BellState,role:"host"|"phone",a:BellAction,now:number):BellState{
  switch(a.type){
    case "reset":return role==="host"&&s.call?initialBell(s.round+1):s;
    case "ring":
      if(role!=="phone"||s.call)return s;
      return {...s,call:{origin:a.origin,place:a.place,people:a.people,receivedAt:now}};
    case "dispatch":
      if(role!=="host"||!s.call||s.ride||(a.vehicle==="T1"&&s.call.people>2))return s;
      return {...s,ride:offer(s,a.vehicle),confirmedAt:now,play:{at:now,offset:0,speed:a.speed,paused:false}};
    case "board":
      if(role!=="phone"||!s.play||phase(s,now)!=="arrived")return s;
      return {...s,boardedAt:now,play:{...s.play,at:now,offset:bounds(s).depart,paused:false}};
    case "adjust":{
      if(!s.play||!s.ride)return s;
      const {min,max}=bounds(s);
      const offset=Math.min(max,Math.max(min,a.change.offset??progress(s,now)));
      return {...s,play:{...s.play,...a.change,at:now,offset}};
    }
  }
}
