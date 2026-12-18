import {env} from "cloudflare:workers";
import {z} from "zod";
import {compare, readDay, Day, initialDay, nextId, places, inLeg} from "@/lib/trips";

const booking=z.object({
  origin:z.enum(["A","B","C"]), place:z.string().refine(s=>places.includes(s)),
  people:z.number().int().min(1).max(6), ready:z.number().int().min(555).max(660),
  deadline:z.number().int().min(556).max(719).nullable(), walk:z.number().int().min(0).max(30),
  back:z.number().int().min(720).max(1080).nullable(), source:z.enum(["전화","호출벨"])
});
const target=z.object({workspace:z.string().uuid(),date:z.string().date(),revision:z.number().int().min(0)});
const schema=z.discriminatedUnion("action",[
  target.extend({action:z.literal("get")}),target.extend({action:z.literal("reset")}),
  target.extend({action:z.literal("add"), booking}),
  target.extend({action:z.literal("reopen"),leg:z.enum(["out","back"])}),
  target.extend({action:z.literal("confirm"),leg:z.enum(["out","back"]),policy:z.enum(["priority","fifo"]),
    limit:z.number().int().min(30).max(120)})
]);
function problem(error:string,status=400) {return Response.json({error},{status});}
export async function POST(request:Request) {
  const input=schema.safeParse(await request.json().catch(()=>null));
  if(!input.success) return problem("운행일과 예약 조건을 확인해 주세요.");
  const db=env.DB;
  if(!db) return problem("운행 기록에 연결할 수 없습니다.",503);
  const data=input.data;
  const {workspace,date}=data;
  const row=await db.prepare("SELECT snapshot FROM operation_day WHERE workspace=? AND service_date=?")
    .bind(workspace,date).first<{snapshot:string}>();
  const day:Day=row?readDay(JSON.parse(row.snapshot)):initialDay(date);
  if(data.action==="get") return Response.json(day);
  const stale=()=>problem("다른 창에서 변경했습니다. 조회 후 다시 시도해 주세요.",409);
  if(day.revision!==data.revision) return stale();
  if(data.action==="add"){
    if(day.out||day.back) return problem("배차를 재검토하거나 다른 운행일을 선택해 주세요.");
    if(day.requests.length>=6) return problem("시연은 운행일당 최대 6건까지 접수할 수 있습니다.");
    const b=data.booking;
    if(b.deadline!==null && b.deadline<=b.ready) return problem("도착 기한을 승차 가능 시각보다 늦게 설정해 주세요.");
    day.requests.push({...b,id:nextId(day.requests),received:Math.min(554,(day.requests.at(-1)?.received??525)+3)});
  } else if(data.action==="reset"){
    Object.assign(day,{...initialDay(date),out:undefined,back:undefined,previous:undefined});
  } else if(data.action==="confirm") {
    if(day[data.leg]||!inLeg(day,data.leg).length) return problem("확정할 예약을 확인해 주세요.");
    if(data.leg==="back" && !day.out) return problem("먼저 가는 편 배차를 확정해 주세요.");
    const plan=compare(day,data.leg,data.limit)[data.policy];
    if(!plan || plan.longest>data.limit) return problem("대기 상한을 초과했습니다. 배차 조건을 다시 확인해 주세요.");
    if(data.leg==="out" && day.requests.some(b=>b.back!==null&&plan.rides.find(r=>r.id===b.id)!.arrival>=b.back!))
      return problem("도착 시각이 귀가 희망 시각보다 늦습니다. 다른 배차안을 선택해 주세요.");
    day[data.leg]={policy:data.policy,limit:data.limit,plan};
  } else {
    if(data.leg==="out" && day.back) return problem("귀가편 배차를 먼저 재검토해 주세요.");
    delete day[data.leg];
  }
  day.revision=data.revision+1;
  const saved=await db.prepare(`INSERT INTO operation_day (workspace,service_date,revision,snapshot)
    VALUES (?,?,?,?) ON CONFLICT(workspace,service_date) DO UPDATE
    SET revision=excluded.revision, snapshot=excluded.snapshot WHERE operation_day.revision=?`)
    .bind(workspace,date,day.revision,JSON.stringify(day),data.revision).run();
  if(!saved.meta.changes) return stale();
  return Response.json(day);
}
