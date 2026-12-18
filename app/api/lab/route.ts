import {env} from "cloudflare:workers";
import {z} from "zod";

const payload = z.discriminatedUnion("kind", [
  z.object({kind:z.literal("read"), run:z.string().uuid()}),
  z.object({kind:z.literal("call"), run:z.string().uuid(), event:z.enum(["E17","E18"]),
    action:z.enum(["상담","귀가상담"]), lose:z.boolean()}),
  z.object({kind:z.literal("seat"), run:z.string().uuid(), actor:z.enum(["P1","P2"])}),
]);

export async function POST(request:Request) {
  const input=payload.safeParse(await request.json().catch(()=>null));
  if(!input.success) return Response.json({error:"실습 요청을 확인해 주세요."},{status:400});
  const db=env.DB;
  if(!db) return Response.json({error:"저장소 연결을 확인해 주세요."},{status:503});
  const data=input.data;
  const {run}=data;
  const list=db.prepare("SELECT call_id AS id, event_id AS event, action, received_ms AS created FROM terminal_call WHERE run_id=? ORDER BY call_id").bind(run);
  const current=db.prepare("SELECT request_id AS actor FROM seat_claim WHERE run_id=? AND service_id='V1-AM' AND seat_no=1").bind(run);
  if(data.kind==="read") {
    const [calls,seat]=await db.batch<{actor?:string}>([list,current]);
    return Response.json({calls:calls.results, winner:seat.results[0]?.actor??null});
  }
  if(data.kind==="seat") {
    // A single unique seat is the shared resource. The database decides
    // the winner atomically, even with two server instances.
    const claim=db.prepare("INSERT INTO seat_claim (run_id,service_id,seat_no,request_id,received_ms) VALUES (?, 'V1-AM',1,?,?) ON CONFLICT DO NOTHING")
      .bind(run,data.actor,Date.now());
    const [change,result]=await db.batch<{actor:string}>([claim,current]);
    const winner=result.results[0]?.actor;
    const ok=winner===data.actor;
    return Response.json({actor:data.actor, winner, result:ok?(change.meta.changes?"신규 확정":"기존 확정 재조회"):"잔여 좌석 부족"},{status:ok?200:409});
  }
  const add=db.prepare("INSERT INTO terminal_call (run_id,terminal_id,event_id,action,received_ms) VALUES (?, 'K01',?,?,?) ON CONFLICT(run_id,terminal_id,event_id) DO NOTHING")
    .bind(run,data.event,data.action,Date.now());
  const [change,all]=await db.batch<{id:number;event:string;action:string}>([add,list]);
  const saved=all.results.find(c=>c.event===data.event);
  if(!saved) throw new Error("저장된 호출을 찾을 수 없습니다.");
  if(saved.action!==data.action) return Response.json({result:"같은 요청 키에 다른 내용",calls:all.results},{status:409});
  // Drop the acknowledgement (not the inserted row). The client verifies
  // persistence through the independent read route.
  if(data.lose) return Response.json({simulatedLoss:true},{status:504});
  return Response.json({calls:all.results,id:saved.id,result:change.meta.changes?"신규 접수":"기존 접수번호 반환"});
}
