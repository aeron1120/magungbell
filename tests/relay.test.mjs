import WebSocket from "ws";
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { read } from "./load-lib.mjs";

const base=process.env.DEMO_ORIGIN;
const privateSite="https://majungbell-cals.aeron-kim.chatgpt.site";

// Wrangler can return before the new build reaches the runner's edge location.
// Wait for this commit before opening a test room or checking access control.
before(async()=>{
  if(!base||!process.env.EXPECTED_COMMIT)return;
  const expected="git-"+process.env.EXPECTED_COMMIT.slice(0,12);
  const deadline=Date.now()+75000;
  do {
    const version=await fetch(base+"/api/version",{cache:"no-store",signal:AbortSignal.timeout(5000)})
      .then(r=>r.ok?r.json():null).catch(()=>null);
    if(version?.tag===expected)return;
    await delay(2000);
  }while(Date.now()<deadline);
  throw new Error("Cloudflare did not serve "+expected+" in time");
});

test("Public demo serves the Maps browser configuration to its own app",{skip:!base,timeout:15000},async()=>{
  const external=await fetch(base+"/api/maps",{headers:{Origin:"https://example.org","Sec-Fetch-Site":"cross-site"}});
  assert.equal(external.status,403);
  const cfg=await fetch(base+"/api/maps",{headers:{Referer:base+"/","Sec-Fetch-Site":"same-origin"}});
  assert.equal(cfg.status,200);
  assert.equal(cfg.headers.get("cache-control"),"no-store");
  const body=await cfg.json();
  assert.equal(body.canSave,false);
  assert.ok(/^AIza[\w-]{35}$/.test(body.key||""),"Check the Worker Maps browser configuration");
});

function connect(url,key,origin){
  const socket=new WebSocket(url,["mb1","k."+key],{origin,handshakeTimeout:9000});
  const list=[],waiters=[];
  socket.on("error",()=>{});
  socket.on("message",data=>{
    const msg=JSON.parse(data.toString());
    const index=waiters.findIndex(w=>w.f(msg));
    if(index<0)list.push(msg);
    else waiters.splice(index,1)[0].resolve(msg);
  });
  return {
    socket,
    put(msg){socket.send(JSON.stringify(msg))},
    take(type,check=()=>true){
      const f=m=>m.type===type&&check(m);
      const index=list.findIndex(f);
      if(index>=0)return Promise.resolve(list.splice(index,1)[0]);
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error("Missing message "+type)),9000);
        waiters.push({f,resolve:v=>{clearTimeout(timer);resolve(v)}});
      });
    }
  };
}

test("Cross-device dispatch, late join, controls, viewer permissions and end",{skip:!base,timeout:52000},async t=>{
  const {compare,defaultDate}=read("trips");
  const db=await fetch(base+"/api/day",{method:"POST",headers:{Origin:base,"Content-Type":"application/json"},
    body:JSON.stringify({action:"get",workspace:crypto.randomUUID(),date:defaultDate,revision:0})});
  assert.equal(db.status,200,"D1 demo");
  const day=await db.json();
  const ride=compare(day,"out",60).priority.rides.find(r=>r.id==="J1");
  const drive={date:defaultDate,leg:"out",id:ride.id,policy:"priority",limit:60,revision:day.revision,run:"test",
    total:60*(ride.drop-ride.dispatch),confirmed:false,demo:false,on:true,speed:60,paused:true,at:Date.now(),offset:90};
  const reject=await fetch(base+"/api/connect",{method:"POST",headers:{Origin:"https://example.org"}});
  assert.equal(reject.status,403);
  const res=await fetch(base+"/api/connect",{method:"POST",headers:{Origin:privateSite}});
  assert.equal(res.status,200);
  assert.equal(res.headers.get("access-control-allow-origin"),privateSite);
  const room=await res.json();
  assert.ok(room.expires>Date.now()+3500000);
  const url=base.replace(/^http/,"ws")+"/api/ride/"+room.id;
  const host=connect(url,room.host,privateSite);
  t.after(()=>{if(host.socket.readyState===1)host.put({type:"end"});host.socket.close()});
  await host.take("ready");
  const mark=Date.now();
  host.put({type:"ping",t:mark});
  const pong=await host.take("pong");
  assert.equal(pong.t,mark);assert.ok(Number.isFinite(pong.now));
  host.put({type:"frame",drive,ride,privateField:"omit",workspace:"omit"});
  const phone=connect(url,room.join,base);
  t.after(()=>phone.socket.close());
  await phone.take("ready");
  await host.take("presence",m=>m.phones===1&&m.host);
  const frame=await phone.take("frame");
  assert.equal(frame.drive.offset,90);
  assert.equal(frame.drive.speed,60);
  assert.equal(frame.ride.id,ride.id);
  assert.equal(frame.privateField,undefined);assert.equal(frame.workspace,undefined);
  phone.put({type:"frame",drive:{...drive,offset:999},ride});
  phone.put({type:"control",run:"test",change:{speed:120,paused:false}});
  const ctrl=await host.take("control");
  assert.deepEqual(ctrl.change,{speed:120,paused:false});
  const joiner=connect(url,room.join,base);
  t.after(()=>joiner.socket.close());
  assert.equal((await joiner.take("frame")).drive.offset,90);
  host.put({type:"frame",drive:{...drive,...ctrl.change,at:Date.now()},ride});
  assert.equal((await phone.take("frame")).drive.speed,120);
  assert.equal((await joiner.take("frame")).drive.paused,false);
  host.put({type:"idle"});
  await joiner.take("idle");
  const closed=new Promise(resolve=>phone.socket.once("close",resolve));
  host.put({type:"end"});
  assert.equal(await closed,4001);
});
