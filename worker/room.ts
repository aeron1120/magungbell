import {DurableObject} from "cloudflare:workers";
import {z} from "zod";
import {places} from "../lib/trips";
import {initialBell,transition,type BellState} from "../lib/bell";
const key=()=>crypto.randomUUID().replaceAll("-","");
type Access={host:string;join:string;expires:number;bell?:boolean};
const station=z.enum(["A","B","C","H"]),village=z.enum(["A","B","C"]);
const id=z.string().regex(/^J[1-6]$/);
const rate=z.union([z.literal(1),z.literal(10),z.literal(30),z.literal(60),z.literal(120),z.literal(300)]);
const minute=z.number().int().min(0).max(3000);
const ride=z.object({id,ids:z.array(id).min(1).max(6),people:z.number().int().min(1).max(6),
  vehicle:z.enum(["T1","V1"]),origin:village,from:station,start:station,end:station,dispatch:minute,
  pickup:minute,depart:minute,drop:minute,arrival:minute,wait:minute,emptyMin:minute,driveMin:minute,
  emptyM:z.number().int().min(0).max(30000),loadedM:z.number().int().positive().max(30000)
}).refine(r=>r.start!==r.end&&r.depart===r.pickup+2&&r.drop>r.depart&&r.arrival>=r.drop&&
  r.pickup>=r.dispatch&&(r.pickup===r.dispatch)===(r.start===r.from)&&r.ids.includes(r.id));
const frame=z.object({type:z.literal("frame"),ride,
  drive:z.object({date:z.string().date(),leg:z.enum(["out","back"]),id,policy:z.enum(["priority","fifo"]),
    limit:minute,revision:z.number().int().nonnegative(),run:z.string().max(100),total:z.number().int().positive().max(9000),
    confirmed:z.boolean(),demo:z.boolean(),on:z.boolean(),speed:rate,paused:z.boolean(),offset:z.number().min(0).max(9000),at:z.number().finite()})
}).refine(({ride:r,drive:d})=>d.id===r.id&&d.total===(r.drop-r.dispatch)*60&&d.offset<=d.total&&
  (d.leg==="out"?r.start===r.origin&&r.end==="H":r.start==="H"&&r.end===r.origin));
const instruction=z.object({type:z.literal("control"),run:z.string().max(100),change:z.object({
  offset:z.number().min(0).max(9000).optional(),speed:rate.optional(),paused:z.boolean().optional()}).strict()});
const actions=z.discriminatedUnion("type",[
  z.object({type:z.literal("ring"),origin:village,people:z.number().int().min(1).max(6),
    place:z.string().refine(p=>places.includes(p))}),
  z.object({type:z.literal("dispatch"),vehicle:z.enum(["T1","V1"]),speed:rate}),
  z.object({type:z.literal("adjust"),change:instruction.shape.change}),
  z.object({type:z.literal("board")}),z.object({type:z.literal("reset")})
]);
type Snapshot=z.infer<typeof frame>;
export class RideSession extends DurableObject {
  private access?:Access;
  private last?:Snapshot;
  private bell?:BellState;
  private restoreBell(){
    const sql=this.ctx.storage.sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS station_calls (
      round INTEGER PRIMARY KEY, station TEXT, destination TEXT, people INTEGER,
      received_at INTEGER, vehicle TEXT, confirmed_at INTEGER, boarded_at INTEGER,
      snapshot TEXT NOT NULL)`);
    const row=sql.exec<{snapshot:string}>("SELECT snapshot FROM station_calls ORDER BY round DESC LIMIT 1").toArray()[0];
    this.bell=row?JSON.parse(row.snapshot):initialBell();
  }
  private applyBell(ws:WebSocket,role:"host"|"phone",data:Record<string,unknown>){
    const current=this.bell!;
    const parsed=actions.safeParse(data);
    if(!parsed.success||data.round!==current.round){
      ws.send(JSON.stringify({type:"bell",state:current}));return;
    }
    const next=transition(current,role,parsed.data,Date.now());
    if(next===current){ws.send(JSON.stringify({type:"bell",state:current}));return}
    try{
      this.ctx.storage.sql.exec(`INSERT OR REPLACE INTO station_calls
        (round,station,destination,people,received_at,vehicle,confirmed_at,boarded_at,snapshot)
        VALUES (?,?,?,?,?,?,?,?,?)`,next.round,next.call?.origin??null,next.call?.place??null,
        next.call?.people??null,next.call?.receivedAt??null,next.ride?.vehicle??null,
        next.confirmedAt??null,next.boardedAt??null,JSON.stringify(next));
      this.bell=next;
      this.send({type:"bell",state:next});
    }catch{ws.send(JSON.stringify({type:"callError"}))}
  }
  constructor(ctx:DurableObjectState,env:Cloudflare.Env){
    super(ctx,env);
    ctx.blockConcurrencyWhile(async()=>{
      this.access=await ctx.storage.get<Access>("access");
      this.last=await ctx.storage.get<Snapshot>("frame");
      if(this.access?.bell)this.restoreBell();
    });
  }
  async fetch(req:Request){
    if(req.method==="POST"&&new URL(req.url).pathname==="/start"&&!this.access){
      const bell=new URL(req.url).searchParams.get("mode")==="bell";
      this.access={host:key(),join:key(),expires:Date.now()+60*60*1000,bell};
      if(bell)this.restoreBell();
      await this.ctx.storage.put("access",this.access);
      await this.ctx.storage.setAlarm(this.access.expires);
      return Response.json(this.access);
    }
    if(!this.access||Date.now()>=this.access.expires)return new Response(null,{status:410});
    const offered=req.headers.get("Sec-WebSocket-Protocol")?.split(",").map(p=>p.trim())||[];
    const role=offered.includes("k."+this.access.host)?"host":offered.includes("k."+this.access.join)?"phone":null;
    if(!role||!offered.includes("mb1"))return new Response(null,{status:403});
    if(role==="phone"&&this.ctx.getWebSockets(role).length>=8)return new Response(null,{status:429});
    if(role==="host")for(const old of this.ctx.getWebSockets(role))old.close(4009,"replaced");
    const [client,socket]=Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(socket,[role]);
    socket.serializeAttachment({role});
    socket.send(JSON.stringify({type:"ready",expires:this.access.expires,now:Date.now()}));
    if(this.bell)socket.send(JSON.stringify({type:"bell",state:this.bell}));
    if(role==="phone"&&this.last)socket.send(JSON.stringify(this.last));
    this.presence();
    return new Response(null,{status:101,webSocket:client,headers:{"Sec-WebSocket-Protocol":"mb1"}});
  }
  send(data:unknown,role?:string,skip?:WebSocket){
    const body=JSON.stringify(data);
    for(const ws of this.ctx.getWebSockets(role))if(ws!==skip&&ws.readyState===1)ws.send(body);
  }
  presence(skip?:WebSocket){
    const available=(role:string)=>this.ctx.getWebSockets(role).filter(ws=>ws!==skip&&ws.readyState===1).length;
    this.send({type:"presence",host:available("host")>0,phones:available("phone")},undefined,skip);
  }
  async webSocketMessage(ws:WebSocket,input:string|ArrayBuffer){
    if(!this.access||Date.now()>=this.access.expires){await this.expire();return}
    if(typeof input!=="string"||input.length>4096){ws.close(1009,"length");return}
    let data;try{data=JSON.parse(input)}catch{return}
    if(!data||typeof data!=="object")return;
    if(data.type==="ping"&&Number.isFinite(data.t)){
      ws.send(JSON.stringify({type:"pong",t:data.t,now:Date.now()}));return;
    }
    const {role}=ws.deserializeAttachment();
    if(role==="host"&&data.type==="end"){await this.expire();return}
    if(this.bell){this.applyBell(ws,role,data);return}
    if(role==="host"){
      if(data.type==="idle"){
        this.last=undefined;await this.ctx.storage.delete("frame");this.send({type:"idle"},"phone");return;
      }
      const msg=frame.safeParse(data);
      if(!msg.success){ws.send(JSON.stringify({type:"invalid"}));return}
      this.last=msg.data;
      await this.ctx.storage.put("frame",this.last);
      this.send(msg.data,"phone");
    }else{
      const input=instruction.safeParse(data);
      if(!input.success||!this.last?.drive.on||input.data.run!==this.last.drive.run)return;
      this.send(input.data,"host");
    }
  }
  webSocketClose(ws:WebSocket){this.presence(ws)}
  webSocketError(ws:WebSocket){this.presence(ws)}
  async expire(){
    this.access=undefined;this.last=undefined;this.bell=undefined;
    for(const ws of this.ctx.getWebSockets())ws.close(4001,"ended");
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
  async alarm(){await this.expire()}
}
