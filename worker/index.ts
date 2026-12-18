import {POST as day} from "../app/api/day/route";
import {POST as lab} from "../app/api/lab/route";
import {RideSession} from "./room";
export {RideSession};
interface Bindings{
  DB:D1Database;
  RIDES:DurableObjectNamespace<RideSession>;
  ASSETS:Fetcher;
  CF_VERSION_METADATA:WorkerVersionMetadata;
  GOOGLE_MAPS_BROWSER_KEY?:string;
}
declare global {
  namespace Cloudflare { interface Env extends Bindings {} }
}
const privateSite="https://majungbell-cals.aeron-kim.chatgpt.site";
function allowed(url:URL,origin:string|null){
  return !!origin&&(origin===url.origin||origin===privateSite);
}
const json=(data:unknown,status=200,origin="")=>Response.json(data,{status,headers:{
  "Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
  ...(origin?{"Access-Control-Allow-Origin":origin,"Vary":"Origin"}:{})
}});
export default {
  async fetch(req:Request,env:Bindings):Promise<Response>{
    const url=new URL(req.url),path=url.pathname,origin=req.headers.get("Origin");
    if(path==="/api/version"&&req.method==="GET")return json({tag:env.CF_VERSION_METADATA?.tag??null});
    if(path==="/api/connect"){
      if(req.method!=="POST"||!allowed(url,origin))return json({error:"허용되지 않은 연결입니다."},403);
      const id=env.RIDES.newUniqueId();
      const result=await env.RIDES.get(id).fetch("https://internal/start"+(url.searchParams.get("mode")==="bell"?"?mode=bell":""),{method:"POST"});
      if(!result.ok)return json({error:"연결을 준비할 수 없습니다."},503,origin!);
      return json({id:id.toString(),...await result.json<object>()},200,origin!);
    }
    if(path.startsWith("/api/ride/")){
      if(!allowed(url,origin)||req.headers.get("Upgrade")?.toLowerCase()!=="websocket")return json({},403);
      const room=path.slice(10);
      if(!/^[a-f0-9]{64}$/.test(room))return json({},404);
      try{
        const id=env.RIDES.idFromString(room);
        return await env.RIDES.get(id).fetch(req);
      }catch{return json({},404)}
    }
    if(path==="/api/maps"){
      if(req.method!=="GET")return json({error:"이 시연에서는 개인 키를 서버에 저장하지 않습니다."},403);
      // Browser keys must reach the map SDK. Avoid serving settings on direct
      // navigation or on cross-site requests, and never cache the response.
      const site=req.headers.get("Sec-Fetch-Site");
      const local=site?site==="same-origin":req.headers.get("Referer")?.startsWith(url.origin+"/");
      if(!local||req.headers.get("Sec-Fetch-Mode")==="navigate"||(origin&&origin!==url.origin))return json({},403);
      const settings=json({key:env.GOOGLE_MAPS_BROWSER_KEY?.trim()||null,canSave:false});
      settings.headers.set("Cross-Origin-Resource-Policy","same-origin");
      return settings;
    }
    if(path==="/api/day"||path==="/api/lab"){
      if(req.method!=="POST"||!req.headers.get("Content-Type")?.startsWith("application/json")||
        (origin&&origin!==url.origin))return json({error:"요청 방식을 확인하세요."},403);
      if(Number(req.headers.get("Content-Length"))>16000)return json({error:"입력이 너무 깁니다."},413);
      return path==="/api/day"?day(req):lab(req);
    }
    if(path.startsWith("/api/"))return json({},404);
    return env.ASSETS.fetch(req);
  }
} satisfies ExportedHandler<Bindings>;
