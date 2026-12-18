"use client";
import {useEffect, useRef, type ReactNode} from "react";
import {ChevronDown, X} from "lucide-react";
import type {Day} from "@/lib/trips";

export function Select({label,value,onChange,children,disabled=false}:{
  label:string; value:string; onChange:(value:string)=>void;children:ReactNode;disabled?:boolean
}) {
  return <label className="field"><span>{label}</span>
    <span className="select-box">
      <select aria-label={label} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}>{children}</select>
      <ChevronDown size={18} aria-hidden="true"/>
    </span>
  </label>;
}
export function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}) {
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const element=dialog.current!;
    element.showModal();
    return ()=>element.close();
  },[]);
  return <dialog ref={dialog} aria-label={title} onCancel={e=>{e.preventDefault();onClose()}}
    onClick={e=>{if(e.target===dialog.current)onClose()}}>
    <div className="modal-body">
      <header className="row"><h2>{title}</h2><button className="icon-only" aria-label="닫기" onClick={onClose}><X/></button></header>
      {children}
    </div>
  </dialog>;
}
export function Section({title,extra,children,className=""}:{
  title:string;extra?:ReactNode;children:ReactNode;className?:string
}) {
  return <section className={"section "+className}><div className="section-head row">
    <h2>{title}</h2>{extra && <div className="extra">{extra}</div>}</div>{children}</section>;
}
export function StateTag({children,tone="default"}:{children:ReactNode;tone?:"default"|"warn"|"ok"}) {
  return <span className={"tag "+tone}>{children}</span>;
}
type Reply<T> = Promise<{payload:T;status:number}>;
type LabReply={id:number;result:string;calls:{id:number;event:string;action:string;created:number}[];winner:string|null};
export function post(path:"day",data:unknown):Reply<Day>;
export function post(path:"lab",data:unknown):Reply<LabReply>;
export async function post(path:string, data:unknown):Reply<unknown> {
  const response=await fetch("/api/"+path,{method:"POST",body:JSON.stringify(data),headers:{"Content-Type":"application/json"}});
  const payload=await response.json().catch(()=>null);
  if(!payload) throw new Error("서버 응답을 확인할 수 없습니다. 다시 시도해 주세요.");
  if(typeof payload==="object"&&"error" in payload) throw new Error(String(payload.error));
  return {status:response.status,payload};
}
export function getKey(key:string) {
  const cached=localStorage.getItem(key);
  if(cached) return cached;
  const value=crypto.randomUUID();
  localStorage.setItem(key,value);
  return value;
}
