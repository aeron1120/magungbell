"use client";
import {useEffect,useState} from "react";
import type {Leg,Policy} from "@/lib/trips";
import {getKey} from "./ui";

export type Selection={
  date:string;leg:Leg;id:string;policy:Policy;limit:number;revision:number;
  run:string;total:number;confirmed:boolean;demo:boolean;
};
export type Drive=Selection&{bellLeg?:"coming"|"arrived"|"boarded";stopAt?:number;on:boolean;speed:number;paused:boolean;at:number;offset:number};
const signal="mb-journey-update";
const storeKey=(demo:boolean)=>"mb.drive.2."+getKey("mb.workspace")+(demo?".tour":"");
const rates=[1,10,30,60,120,300];
export function readDrive(demo=false):Drive|null{
  try{
    const value=JSON.parse(localStorage.getItem(storeKey(demo))||"null") as Drive|null;
    if(!value||!rates.includes(value.speed)||!Number.isFinite(value.at)||!Number.isFinite(value.offset)
      ||value.demo!==demo||!["out","back"].includes(value.leg)||!["priority","fifo"].includes(value.policy))return null;
    return value;
  }catch{return null}
}
export function matches(a:Drive|null,b:Selection){
  return !!a&&a.demo===b.demo&&a.date===b.date&&a.leg===b.leg&&a.id===b.id&&a.policy===b.policy&&
    a.limit===b.limit&&a.revision===b.revision&&a.run===b.run&&a.confirmed===b.confirmed&&a.total===b.total;
}
// Store commands only, never animation frames. A late-joining or background
// tab computes the same simulated second using the shared wall-clock anchor.
export function elapsed(d:Drive,at=Date.now()){
  return Math.min(d.stopAt??d.total,Math.max(0,d.offset+(d.paused||!d.on?0:Math.max(0,at-d.at)*d.speed/1000)));
}
function publish(d:Drive){
  localStorage.setItem(storeKey(d.demo),JSON.stringify(d));
  window.dispatchEvent(new Event(signal));
}
export function activate(s:Selection,on:boolean,options?:{offset:number;paused:boolean;speed:number}){
  const old=readDrive(s.demo);
  if(!options&&old&&matches(old,s)&&old.on===on)return;
  const sameRun=!!old&&old.run===s.run&&old.date===s.date&&old.leg===s.leg&&old.revision===s.revision&&
    old.total===s.total&&old.confirmed===s.confirmed&&old.on===on&&old.policy===s.policy&&old.limit===s.limit;
  if(sameRun&&!options){publish({...old,...s});return}
  publish({...s,on,speed:options?.speed??old?.speed??60,paused:options?.paused??false,at:Date.now(),offset:options?.offset??0});
}
export function command(base:Drive,change:{speed?:number;paused?:boolean;offset?:number}){
  const d=readDrive(base.demo);
  if(!d||!matches(d,base)||!d.on)return;
  const at=Date.now();
  const offset=Math.min(d.total,Math.max(0,change.offset??elapsed(d,at)));
  publish({...d,...change,at,offset});
}
export function clearDrive(demo=false){
  localStorage.removeItem(storeKey(demo));window.dispatchEvent(new Event(signal));
}
export function useDrive(demo:boolean){
  const [drive,set]=useState<Drive|null>(null);
  useEffect(()=>{
    const key=storeKey(demo);
    const update=()=>set(readDrive(demo));
    const storage=(e:StorageEvent)=>{if(!e.key||e.key===key)update()};
    window.addEventListener("storage",storage);
    window.addEventListener(signal,update);
    window.addEventListener("pageshow",update);
    document.addEventListener("visibilitychange",update);
    update();
    return ()=>{
      window.removeEventListener("storage",storage);
      window.removeEventListener(signal,update);
      window.removeEventListener("pageshow",update);
      document.removeEventListener("visibilitychange",update);
    };
  },[demo]);
  return drive?.demo===demo?drive:null;
}
export function openStation(demo=false){
  const url=new URL(location.href);
  url.hash=demo?"terminal-demo":"terminal";
  const child=window.open(url.href,demo?"majungbell_tour":"majungbell_terminal",
    "popup=yes,width=880,height=940,resizable=yes,scrollbars=yes");
  if(child){child.focus();return true}
  return false;
}
