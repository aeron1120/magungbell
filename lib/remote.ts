import {useCallback,useEffect,useRef,useState} from "react";
import type {Drive} from "../app/drive-sync";
import type {Ride} from "./trips";

export type Session={id:string;join:string;host:string;expires:number};
export type Control={offset?:number;paused?:boolean;speed?:number};
export type Frame={type:"frame";drive:Drive;ride:Ride};
export const roomStorage="mb.host.v1";
export function relayOrigin(){
  const {hostname,origin}=location;
  return hostname.endsWith(".chatgpt.site")?"https://magungbell.a01085519047.workers.dev":origin;
}
export function parseJoin(hash:string){
  const match=/^#phone\/([a-f0-9]{64})\.([a-f0-9]{32})$/.exec(hash);
  return match?{id:match[1],key:match[2]}:null;
}
export function useRelay(id:string,key:string,receive:(data:any)=>void){
  const socket=useRef<WebSocket|null>(null);
  const deliver=useRef(receive);
  deliver.current=receive;
  const [state,change]=useState<"off"|"opening"|"online"|"retry"|"ended"|"error">("off");
  const [skew,setSkew]=useState<number|null>(null);
  const [presence,peers]=useState({host:false,phones:0});
  const send=useCallback((value:unknown)=>{
    if(socket.current?.readyState===WebSocket.OPEN)socket.current.send(JSON.stringify(value));
  },[]);
  useEffect(()=>{
    if(!id||!key){change("off");peers({host:false,phones:0});return}
    let disposed=false,attempt=0,retry=0,last=Date.now(),best=Infinity;
    let finished=false;
    const ping=()=>send({type:"ping",t:Date.now()});
    function connect(){
      if(disposed||finished)return;
      window.clearTimeout(retry);
      change(attempt?"retry":"opening");setSkew(null);best=Infinity;
      const url=relayOrigin().replace(/^http/,"ws")+"/api/ride/"+id;
      const ws=new WebSocket(url,["mb1","k."+key]);
      socket.current=ws;
      ws.onopen=()=>{last=Date.now();ping()};
      ws.onmessage=e=>{
        if(disposed||socket.current!==ws)return;
        const m=JSON.parse(e.data);last=Date.now();
        if(m.type==="ready"){
          attempt=0;
          window.setTimeout(()=>{if(socket.current===ws)ping()},200);
          window.setTimeout(()=>{if(socket.current===ws)ping()},660);
        }else if(m.type==="pong"){
          const rtt=last-m.t;
          if(rtt>=0&&rtt<best){best=rtt;setSkew(Math.round(m.now-(m.t+last)/2))}
          change("online");
        }else if(m.type==="presence"){peers({host:m.host,phones:m.phones})}
        else if(m.type==="invalid"){change("error")}
        else deliver.current(m);
      };
      ws.onclose=e=>{
        if(disposed||socket.current!==ws)return;
        socket.current=null;peers({host:false,phones:0});
        if(e.code===4001||e.code===4009){finished=true;change("ended");return}
        attempt++;
        change(attempt>3?"error":"retry");
        retry=window.setTimeout(connect,Math.min(1000*2**Math.min(4,attempt-1),12000));
      };
    }
    const sync=()=>{
      if(disposed||finished||document.hidden)return;
      if(!socket.current){connect();return}
      if(Date.now()-last>32000){socket.current.close();return}
      if(socket.current.readyState===1)ping();
    };
    connect();
    const ref=window.setInterval(sync,10000);
    window.addEventListener("online",sync);document.addEventListener("visibilitychange",sync);
    return ()=>{
      disposed=true;window.clearTimeout(retry);window.clearInterval(ref);
      window.removeEventListener("online",sync);document.removeEventListener("visibilitychange",sync);
      socket.current?.close();socket.current=null;
    };
  },[id,key,send]);
  return {state,send,skew,...presence};
}
