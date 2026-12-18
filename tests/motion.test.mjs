import { read } from "./load-lib.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

test("Every simulated route has continuous geometry and consistent remaining distance and arrival time",()=>{
  const {compare,readDay,initialDay,defaultDate,clock}=read('trips'),{road,roadPath}=read('roads');
  const {itinerary,positionAt,duration,hms}=read("motion");
  const {intervals}=read('road-intervals');
  for(const k of Object.keys(intervals))assert.equal(intervals[k].ds.length+1,roadPath(road(k[0],k[1])).length);
  let trips=0;
  const day=initialDay(defaultDate);
  for(const limit of [60,75])for(const policy of ['priority','fifo']){
   const p=compare(day,'out',limit)[policy];
   const b=compare({...day,out:{policy,limit,plan:p}},'back',limit)[policy];
   for(const r of [...p.rides,...b.rides]){
    const t=itinerary(r),first=positionAt(t,0),last=positionAt(t,t.total);
    assert.equal(first.roadLeft,r.loadedM+r.emptyM);assert.equal(first.final,r.arrival*60);
    assert.deepEqual(last.pos,t.occupied.path.at(-1));assert.equal(last.final,r.arrival*60);
    assert.equal(last.roadLeft,0); assert.equal(last.left,0);assert.equal(last.done,true);
    assert.equal(positionAt(t,t.pickup).boarding,true);assert.equal(positionAt(t,t.depart).boarding,false);
    if(t.approach)assert.deepEqual(t.approach.path.at(-1),t.occupied.path[0]);
    let d=Infinity;
    const arrivals=new Set();
    for(let k=0;k<t.total;k+=2.5){
      const m=positionAt(t,k);assert.ok(m.roadLeft<=d+0.001);d=m.roadLeft;
      assert.ok(m.left>0&&m.final>=m.next&&m.next>=m.now&&Number.isFinite(m.next));
      arrivals.add(Math.round(m.final));
    }
    assert.ok(arrivals.size>5);
    trips++;
   }
  }
  assert.ok(trips>0);
});
