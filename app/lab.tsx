"use client";
import { useEffect,useState } from "react";
import {Monitor, Server, Database, ArrowRight, Play, RotateCcw, RefreshCw, CheckCircle2, Info, CodeXml, Armchair, UsersRound} from "lucide-react";
import {Section, StateTag, getKey, post} from "./ui";

type Call={id:number;event:string;action:string;created:number};
type RecordRow={name:string;code:number;result:string};
const blocks=[
  "UNIQUE (run_id, terminal_id, event_id)\n\nINSERT INTO terminal_call\n  (run_id, terminal_id, event_id, action, received_ms)\nVALUES (?, 'K01', ?, ?, ?)\nON CONFLICT(run_id, terminal_id, event_id) DO NOTHING;",
  "PRIMARY KEY (run_id, service_id, seat_no)\n\nINSERT INTO seat_claim\n  (run_id, service_id, seat_no, request_id, received_ms)\nVALUES (?, 'V1-AM', 1, ?, ?)\nON CONFLICT DO NOTHING;"
];
export function Lab({seat}:{seat:boolean}){
  const [calls,setCalls]=useState<Call[]>([]);
  const [winner,setWinner]=useState("");
  const [logs,setLogs]=useState<RecordRow[]>([]);
  const [busy,setBusy]=useState(true);
  const [run,setRun]=useState("");
  const [error,setError]=useState("");
  const [hint,setHint]=useState("");
  const key=seat?"mb.seats":"mb.events";
  const first=calls.find(c=>c.event==="E17");
  const second=calls.find(c=>c.event==="E18");
  const total=seat?Number(!!winner):calls.length;
  const last=logs[0];
  const ackLost=last?.code===504;
  const intro=seat?"배차 담당자 두 명이 마지막 한 자리를 동시에 확정하면 누가 배정될까요?":"정류장 호출이 저장된 뒤 응답이 끊겨도, 재전송하면 한 건만 남을까요?";
  const reason=seat?"두 요청이 같은 운행의 같은 좌석을 차지하려고 합니다. DB가 먼저 저장한 한 건만 유효합니다. 다른 요청은 409를 받고, 승자가 다시 요청하면 확정 결과를 돌려줍니다.":
  "정류장 단말은 한 번 누를 때마다 이벤트 ID를 만듭니다. 응답을 받지 못하면 같은 ID로 다시 보내고, 서버는 저장된 원문을 대조해 같은 요청에 기존 번호를 돌려줍니다.";
  async function read(id:string){
    const {payload}=await post("lab",{kind:"read",run:id});
    setCalls(payload.calls);setWinner(payload.winner??"");
  }
  async function operation(work:()=>Promise<void>){
    setBusy(true);setError("");
    try{await work()}catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    const id=getKey(key);setRun(id);operation(()=>read(id));
  },[key]);
  function reset(){
    const id=crypto.randomUUID();
    localStorage.setItem(key,id);setRun(id);setLogs([]);setHint("");setCalls([]);setWinner("");
    operation(()=>read(id));
  }
  function send(type:"loss"|"retry"|"conflict"|"new"){
    operation(async()=>{
      const event=type==="new"?"E18":"E17";
      const action=type==="conflict"||type==="new"?"귀가상담":"상담";
      const {status,payload}=await post("lab",{kind:"call",run,event,action,lose:type==="loss"});
      const text=status===504?"응답 유실 모의":payload.result+(payload.id?" · #"+payload.id:"");
      setLogs(prev=>[{name:event+" · "+action,code:status,result:text},...prev].slice(0,12));
      if(status===504){
        setHint("접수 응답을 받지 못했습니다. SQL 저장 결과를 확인한 뒤 같은 E17을 다시 보내세요.");
        await read(run);
      }else{
        setCalls(payload.calls);
        setHint(status===409?"같은 E17에 다른 내용이 들어와 거절했습니다. 기존 상담 기록은 유지됩니다.":
          type==="new"?"다른 호출 E18은 새 접수번호로 저장됐습니다.":
          "같은 접수번호 #"+payload.id+"을 돌려받았습니다. E17은 여러 번 보내도 한 건입니다.");
      }
    })
  }
  function race(retry=false){
    operation(async()=>{
      const actors=retry?[winner]:["P1","P2"];
      const rows=await Promise.all(actors.map(async actor=>{
        const {payload,status}=await post("lab",{kind:"seat",run,actor});
        return {name:actor+" · 1번 좌석",code:status,result:payload.result};
      }));
      setLogs(prev=>[...rows,...prev].slice(0,12));
      await read(run);
      setHint(retry?"같은 담당자의 재요청입니다. 기존 확정 결과를 돌려주고 좌석은 추가하지 않습니다.":
        "두 건을 동시에 전송했습니다. 먼저 저장된 한 건만 200, 다른 한 건은 409로 처리됩니다.");
    })
  }
  return <>
    <div className="page-title row"><h1>{seat?"마지막 한 좌석 동시 예약":"단말 호출과 중복 접수 방지"}</h1>
      <button className="outline compact" onClick={reset} disabled={busy}><RotateCcw size={18}/>실습 초기화</button></div>
    <p className="lab-intro">{intro}</p>
    <div className="flow">
      <div>{seat?<UsersRound/>:<Monitor/>}<div><small>{seat?"배차 담당자":"정류장 단말 K01"}</small>
        <strong>{seat?"P1 · P2":ackLost?"응답 대기":first?"E17 전송 완료":"호출 대기"}</strong></div></div>
      <ArrowRight/>
      <div><Server/><div><small>통신 서버</small><strong>{busy?"요청 중":last?seat&&logs.length>1&&last.result!=="기존 확정 재조회"?"200 · 409":"HTTP "+last.code:"준비 완료"}</strong></div></div>
      <ArrowRight/>
      <div>{seat?<Armchair/>:<Database/>}<div><small>SQL 데이터베이스</small>
        <strong>{seat?winner?winner+" 확정":"잔여 1석":"접수 "+total+"건"}</strong></div></div>
    </div>
    <div className="split lab-grid">
      <Section title="요청 전송" extra={seat?"V1-AM · 1번 좌석":"단말 K01"}>
        <div className="controls">
          {seat?<><button className="primary" onClick={()=>race()} disabled={busy||!!winner}>
            <Play size={18}/>P1 · P2 동시 예약</button>
            <button className="outline" onClick={()=>race(true)} disabled={busy||!winner}>
            <RefreshCw size={18}/>{winner||"확정자"} 재요청</button></>:
            <><button className="primary" disabled={busy||!!first} onClick={()=>send("loss")}>1. 호출 후 응답 유실</button>
            <button className={first?"primary":"outline"} disabled={busy||!first} onClick={()=>send("retry")}>2. E17 재전송</button>
            <button className="outline" disabled={busy||!first} onClick={()=>send("conflict")}>같은 ID로 내용 변경</button>
            <button className="outline" disabled={busy||!first||!!second} onClick={()=>send("new")}>새 호출 E18 전송</button></>}
        </div>
        <table className="data log-table"><thead><tr><th>최근 요청</th><th>HTTP</th><th>응답 결과</th></tr></thead><tbody>
          {logs.length?logs.slice(0,5).map((r,i)=><tr key={i}><td>{r.name}</td><td><StateTag tone={r.code===200?"ok":"warn"}>{r.code}</StateTag></td><td>{r.result}</td></tr>):
            <tr><td colSpan={3} className="placeholder">요청을 보내면 응답 코드가 표시됩니다.</td></tr>}
        </tbody></table>
      </Section>
      <Section title="SQL 저장 결과" extra={<button className="text-btn" onClick={()=>operation(()=>read(run))} disabled={busy}><RefreshCw size={16}/>다시 조회</button>}>
        <div className="db-title"><code>{seat?"seat_claim":"terminal_call"}</code><b>{total}행{seat?" · 잔여 "+(1-total)+"석":""}</b></div>
        <table className="data"><thead><tr>{(seat?["운행","좌석","담당자","상태"]:["접수번호","단말","이벤트","내용"]).map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{!total?<tr><td className="placeholder" colSpan={4}>저장된 기록이 없습니다.</td></tr>:
            seat?<tr><td>V1-AM</td><td>1번</td><td className="focus-col">{winner}</td><td>확정</td></tr>:
            calls.map(c=><tr key={c.id}><td className="focus-col">#{c.id}</td><td>K01</td><td>{c.event}</td><td>{c.action}</td></tr>)}</tbody></table>
        <div className="description">{last&&last.code===200?<CheckCircle2 size={20}/>:<Info size={20}/>}
          <span aria-live="polite">{hint||(total?"저장된 기록을 불러왔습니다. 처음부터 보려면 실습을 초기화하세요.":seat?"같은 운행과 좌석에 서로 다른 담당자가 요청을 보냅니다.":"서버가 호출을 저장한 직후, HTTP 504로 응답 유실을 재현합니다.")}</span></div>
      </Section>
    </div>
    {error&&<p role="alert" className="error">{error}</p>}
    <details className="explain"><summary><CodeXml size={20}/> SQL 제약 조건과 처리 원리</summary>
      <p>{reason}</p><pre>{blocks[Number(seat)]}</pre>
      <p>run_id는 실습마다 달라지는 구분값입니다. 초기화하면 별도의 빈 실습을 시작합니다. {seat?"동시 요청은 브라우저에서 두 HTTP 요청을 병렬로 보냅니다.":"DB 저장과 조회는 실제로 실행하고 504 응답만 의도적으로 만듭니다."}</p>
    </details>
  </>;
}
