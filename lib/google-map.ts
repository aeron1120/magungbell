export type Geo={lat:number;lng:number};
type MapView={fitBounds(bounds:Bounds,padding:number|{top:number;left:number;right:number;bottom:number}):void;setCenter(c:Geo):void;setZoom(zoom:number):void};
type Bounds={extend(c:Geo):void};
type Line={setMap(m:MapView|null):void;setPath(points:Geo[]):void};
type MapsApi = {
  Map:new(el:HTMLElement,options:Record<string,unknown>)=>MapView;
  LatLngBounds:new()=>Bounds;
  marker:{
    AdvancedMarkerElement:new(opts:Record<string,unknown>)=>{map:MapView|null;position:Geo;append:(pin:HTMLElement)=>void};
    PinElement:new(opts:Record<string,unknown>)=>HTMLElement;
  };
  Polyline:new(options:Record<string,unknown>)=>Line;
};
type MapsWindow=Window&{google?:{maps?:MapsApi};majungMapsReady?:()=>void;gm_authFailure?:()=>void};
const failure="mb-map-auth-error";
let provider:Promise<MapsApi>|undefined;
let denied=false;
export const onMapError=(fn:()=>void)=>{
  window.addEventListener(failure,fn);
  return ()=>window.removeEventListener(failure,fn);
};
function load(key:string){
  if(denied)return Promise.reject(new Error("maps auth"));
  if(provider)return provider;
  provider=new Promise<MapsApi>((resolve,reject)=>{
    const global=window as MapsWindow;
    const script=document.createElement("script");
    const timeout=window.setTimeout(()=>reject(new Error("maps timeout")),14000);
    const fail=()=>{window.clearTimeout(timeout);reject(new Error("maps sdk"))};
    global.gm_authFailure=()=>{denied=true;fail();window.dispatchEvent(new Event(failure))};
    global.majungMapsReady=()=>{
      const maps=global.google?.maps;
      if(!maps?.marker||!maps.Map){fail();return}
      window.clearTimeout(timeout);resolve(maps);
    };
    const params=new URLSearchParams({key,language:"ko",region:"KR",loading:"async",v:"weekly",
      libraries:"maps,marker",callback:"majungMapsReady",auth_referrer_policy:"origin"});
    script.async=true;
    script.referrerPolicy="strict-origin-when-cross-origin";
    script.src="https://maps.googleapis.com/maps/api/js?"+params;
    script.onerror=fail;
    document.head.appendChild(script);
  });
  return provider;
}

export type Spot={pos:Geo;name:string;role:string};
export async function attachGoogleMap(el:HTMLElement,key:string) {
  const api=await load(key);
  if(!el.isConnected||denied)throw new Error("map not mounted");
  const map=new api.Map(el,{center:{lat:38.122,lng:127.108},zoom:12,mapId:"DEMO_MAP_ID",
    mapTypeControl:false,streetViewControl:false,fullscreenControl:true,zoomControl:true,gestureHandling:"cooperative"});
  const markers:InstanceType<MapsApi["marker"]["AdvancedMarkerElement"]>[]=[];
  const lines:Line[]=[];
  let vehicle:typeof markers[number]|undefined;
  let passed:Line|undefined;
  let fit=()=>{};
  let route:Geo[]=[];
  let lastPoint=-1;
  const resize=new ResizeObserver(()=>{if(el.clientWidth&&el.clientHeight)fit()});
  resize.observe(el);
  function clear(){
    vehicle=undefined;passed=undefined;route=[];lastPoint=-1;fit=()=>{};
    lines.splice(0).forEach(line=>line.setMap(null));
    markers.splice(0).forEach(marker=>{marker.map=null});
  }
  function draw(points:Spot[],color:string,path:Geo[],name?:string){
    clear();
    const bounds=new api.LatLngBounds();
    path.forEach(c=>bounds.extend(c));
    lines.push(new api.Polyline({map,path,strokeColor:"#ffffff",strokeOpacity:.95,strokeWeight:8,zIndex:1}));
    lines.push(new api.Polyline({map,path,strokeColor:color,strokeOpacity:1,strokeWeight:5,zIndex:2}));
    points.forEach((p,i)=>{
      const marker=new api.marker.AdvancedMarkerElement({map,position:p.pos,title:p.role+" · "+p.name});
      marker.append(new api.marker.PinElement({background:i===0?color:"#153960",glyphText:String(i+1),glyphColor:"white",borderColor:"white",scale:1.12}));
      markers.push(marker);bounds.extend(p.pos);
    });
    if(name){
      route=path;
      passed=new api.Polyline({map,path:[],strokeColor:"#818d9e",strokeOpacity:1,strokeWeight:5,zIndex:3});
      lines.push(passed);
      const badge=document.createElement("div");
      badge.className="moving-van";
      badge.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.9" aria-hidden="true"><rect x="4" y="3" width="16" height="16" rx="4"/><path d="M4 12h16M8 6h8M7 16h2m6 0h2M7 19v3m10-3v3"/></svg>';
      badge.append(name);
      vehicle=new api.marker.AdvancedMarkerElement({map,position:path[0],zIndex:1000,
        anchorLeft:"-50%",anchorTop:"-50%",title:name+" 모의 차량 위치"});
      vehicle.append(badge);markers.push(vehicle);
    }
    fit=()=>map.fitBounds(bounds,{top:53,left:36,right:36,bottom:32});
    fit();
  }
  function move(pos:Geo,index:number){
    if(!vehicle||!passed)return;
    vehicle.position=pos;
    if(lastPoint!==index||route.length<90||index===route.length-2){
      passed.setPath([...route.slice(0,index+1),pos]);
      lastPoint=index;
    }
  }
  return {draw,move,fit:()=>fit(),clear:()=>{resize.disconnect();clear()},focus:(p:Spot)=>{map.setCenter(p.pos);map.setZoom(16)}};
}
