"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {BusFront} from "lucide-react";
import type {Geo} from "@/lib/google-map";
import type {Motion} from "@/lib/motion";

// If the Google SDK can't load during a presentation, keep the same trip
// and project its road polyline and marker on standard Web Mercator tiles.
function project({lat,lng}:Geo){
  return {x:(lng+180)/360,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2};
}
function layout(path:Geo[],width:number,height:number,focus:number) {
  const all=path.map(project),xs=all.map(p=>p.x),ys=all.map(p=>p.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const zoom=focus<0?Math.min(16,Math.floor(Math.log2(Math.min((width-78)/(right-left),(height-100)/(bottom-top))/256))):15;
  const center=focus<0?{x:(left+right)/2,y:(top+bottom)/2}:all[focus===0?0:all.length-1];
  const size=256*2**zoom;
  const ox=Math.round(center.x*size-width/2),oy=Math.round(center.y*size-height/2);
  const xy=(p:{x:number;y:number})=>({x:p.x*size-ox,y:p.y*size-oy});
  const tiles=[];
  for(let x=Math.floor(ox/256);x*256<ox+width;x++){
    for(let y=Math.floor(oy/256);y*256<oy+height;y++){
      const url="https://tile.openstreetmap.org/"+zoom+"/"+x+"/"+y+".png";
      tiles.push(<img aria-hidden="true" key={url} src={url} alt="" width={256} height={256}
        style={{position:"absolute",left:x*256-ox,top:y*256-oy,width:256,height:256,maxWidth:"none"}}/>);
    }
  }
  const points=all.map(xy);
  return {tiles,xy,points,line:points.map(p=>p.x+","+p.y).join(" ")};
}
export function BackupMap({motion,vehicle,color,focused}:{motion:Motion;vehicle:string;color:string;focused:number}){
  const ref=useRef<HTMLDivElement>(null);
  const [dim,resize]=useState({width:0,height:0});
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;resize({width,height});
    });
    if(ref.current)observer.observe(ref.current);
    return ()=>observer.disconnect();
  },[]);
  const {width,height}=dim;
  const map=useMemo(()=>width>115&&height>125?layout(motion.track.path,width,height,focused):null,[motion.track,width,height,focused]);
  const pos=map?.xy(project(motion.pos));
  return <div className="backup-map" ref={ref} aria-label="OpenStreetMap 운행 경로">
    {map&&pos&&<>{map.tiles}
      <svg width={width} height={height} style={{position:"absolute",inset:0}} strokeLinejoin="round" strokeLinecap="round">
        <polyline points={map.line} stroke="white" strokeWidth={8} fill="none"/>
        <polyline points={map.line} stroke={color} strokeWidth={5} fill="none"/>
        <polyline points={map.points.slice(0,motion.index+1).concat(pos).map(q=>q.x+","+q.y).join(" ")} stroke="#818d9e" strokeWidth={5} fill="none"/>
        {[map.points[0],map.points[map.points.length-1]].map((point,i)=>
          <g key={i} transform={"translate("+point.x+","+point.y+")"}>
            <circle r="13" fill={i===0?color:"#153960"} stroke="white" strokeWidth={2}/>
            <text textAnchor="middle" y="5" fontSize={14} fill="white">{i+1}</text></g>)}
      </svg>
      <div className="moving-van" style={{position:"absolute",left:pos.x,top:pos.y,transform:"translate(-50%,-50%)"}}><BusFront size={19}/>{vehicle}</div>
      <a className="tiles-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">대체 지도 · © OpenStreetMap 기여자</a>
    </>}
  </div>;
}
