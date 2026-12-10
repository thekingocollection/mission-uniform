"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Entry = { id: string; value: number; at: string };
type Pick = { id: string; numbers: number[]; at: string; checked?: boolean; hit?: boolean };
type WindowSize = 5 | 10 | 20 | 30 | 60 | 0;

const initialResults = [7,2,9,0,5,3,8,1,4,6,2,7,0,9,5,1,8,3,6,4,4,3,8,5,2,0,6,9,7,6,7,0,7,0,5,0,9,2,6,4,2,8,1];
const colour = (n: number) => n === 0 ? "Red + Violet" : n === 5 ? "Green + Violet" : [1,3,7,9].includes(n) ? "Green" : "Red";
const size = (n: number) => n <= 4 ? "Small" : "Big";
const pct = (n: number, d: number) => d ? `${(n / d * 100).toFixed(1)}%` : "—";

export default function Wingo60Page() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [value, setValue] = useState("");
  const [seconds, setSeconds] = useState(60);
  const [running, setRunning] = useState(false);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [ready, setReady] = useState(false);
  const [windowSize, setWindowSize] = useState<WindowSize>(30);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("mu-wingo60-v1");
      if (saved) {
        const data = JSON.parse(saved);
        setEntries(Array.isArray(data.entries) ? data.entries.filter((e: Entry) => Number.isInteger(e.value) && e.value >= 0 && e.value <= 9) : initialResults.map((v,i)=>({id:String(i),value:v,at:""})));
        setPicks(Array.isArray(data.picks) ? data.picks : []);
      } else setEntries(initialResults.map((v,i)=>({id:String(i),value:v,at:""})));
    } catch { setEntries(initialResults.map((v,i)=>({id:String(i),value:v,at:""}))); }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem("mu-wingo60-v1", JSON.stringify({entries,picks}));
  }, [entries,picks,ready]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setSeconds(s => {
      if (s <= 1) { setRunning(false); return 0; }
      return s - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const recent = useMemo(() => windowSize === 0 ? entries : entries.slice(-windowSize), [entries, windowSize]);
  const stats = useMemo(() => {
    const counts = Array.from({length:10},(_,n)=>recent.filter(e=>e.value===n).length);
    const ranked = counts.map((count,n)=>({n,count,rate:recent.length ? count/recent.length : 0})).sort((a,b)=>b.count-a.count || a.n-b.n);
    const big = recent.filter(e=>e.value>=5).length;
    const small = recent.length-big;
    const greens = recent.filter(e=>[1,3,5,7,9].includes(e.value)).length;
    const reds = recent.filter(e=>[0,2,4,6,8].includes(e.value)).length;
    const violet = recent.filter(e=>e.value===0 || e.value===5).length;
    const odd = recent.filter(e=>e.value%2===1).length;
    const even = recent.length-odd;
    const gaps = Array.from({length:10},(_,n)=> {
      const index = entries.map(e=>e.value).lastIndexOf(n);
      return {n, gap:index < 0 ? entries.length : entries.length-1-index};
    });
    const transitions = Array.from({length:10},(_,from)=> {
      const row = Array(10).fill(0);
      for (let i=1;i<recent.length;i++) if (recent[i-1].value===from) row[recent[i].value]++;
      const total = row.reduce((a,b)=>a+b,0);
      return {from,row,total,top:row.map((count,to)=>({to,count})).sort((a,b)=>b.count-a.count || a.to-b.to)[0]};
    });
    const last = recent[recent.length-1]?.value;
    const lastTransition = last === undefined ? undefined : transitions[last];
    let streak = 0;
    if (recent.length) { const lastValue=recent[recent.length-1].value; for(let i=recent.length-1;i>=0 && recent[i].value===lastValue;i--) streak++; }
    const entropy = counts.reduce((sum,c)=> { if(!c || !recent.length) return sum; const p=c/recent.length; return sum-p*Math.log2(p); },0);
    return {counts,ranked,big,small,greens,reds,violet,odd,even,gaps:gaps.sort((a,b)=>b.gap-a.gap),transitions,hot:ranked.slice(0,3).map(x=>x.n),cold:[...ranked].reverse().slice(0,3).map(x=>x.n),last,lastTransition,streak,entropy};
  },[recent,entries]);

  const backtest = useMemo(() => {
    const values=entries.map(e=>e.value);
    let top3Hits=0, top3Tests=0, bigHits=0, bigTests=0, colourHits=0, colourTests=0;
    for(let i=10;i<values.length;i++) {
      const history=values.slice(Math.max(0,i-30),i);
      const counts=Array(10).fill(0); history.forEach(n=>counts[n]++);
      const top3=counts.map((count,n)=>({n,count})).sort((a,b)=>b.count-a.count || a.n-b.n).slice(0,3).map(x=>x.n);
      if(top3.includes(values[i])) top3Hits++; top3Tests++;
      const bigCount=history.filter(n=>n>=5).length;
      const predictedBig=bigCount>=history.length/2;
      if((values[i]>=5)===predictedBig) bigHits++; bigTests++;
      const greenCount=history.filter(n=>[1,3,5,7,9].includes(n)).length;
      const predictedGreen=greenCount>=history.length/2;
      if(([1,3,5,7,9].includes(values[i]))===predictedGreen) colourHits++; colourTests++;
    }
    return {top3Hits,top3Tests,bigHits,bigTests,colourHits,colourTests};
  },[entries]);

  function addResult() {
    if (!/^[0-9]$/.test(value)) return;
    const n = Number(value);
    setEntries(old => [...old,{id:crypto.randomUUID(),value:n,at:new Date().toISOString()}]);
    setPicks(old => old.map(p => p.checked ? p : {...p,checked:true,hit:p.numbers.includes(n)}));
    setValue("");
  }
  function savePick() {
    setPicks(old=>[{id:crypto.randomUUID(),numbers:stats.hot,at:new Date().toISOString()},...old].slice(0,100));
  }
  function exportBackup() {
    const blob = new Blob([JSON.stringify({entries,picks},null,2)],{type:"application/json"});
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href=url; a.download="wingo60-backup.json"; a.click(); URL.revokeObjectURL(url);
  }
  function importBackup(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload=()=>{try{const d=JSON.parse(String(reader.result)); if(Array.isArray(d.entries)&&Array.isArray(d.picks)&&d.entries.every((e: Entry)=>Number.isInteger(e.value)&&e.value>=0&&e.value<=9)){setEntries(d.entries);setPicks(d.picks);}}catch{alert("Backup file is not valid.");}};
    reader.readAsText(file);
  }
  const panel: React.CSSProperties = {background:"#111d2d",border:"1px solid #29384b",borderRadius:16,padding:18};
  const muted: React.CSSProperties = {color:"#9aabc0",fontSize:13};
  const button: React.CSSProperties = {border:0,borderRadius:9,padding:"10px 14px",fontWeight:800,cursor:"pointer",background:"#d9ad54",color:"#111827"};
  const statCard: React.CSSProperties = {background:"#0a1422",border:"1px solid #29384b",borderRadius:11,padding:12};
  return <main style={{minHeight:"100vh",background:"#0a1422",color:"#f5f0e5",padding:"24px 16px 60px",fontFamily:"Arial,sans-serif"}}>
    <div style={{maxWidth:1150,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:22}}>
        <div><div style={{color:"#d9ad54",fontSize:12,fontWeight:900,letterSpacing:3}}>MISSION UNIFORM OP · ADVANCED TOOLKIT</div><h1 style={{fontSize:34,margin:"7px 0"}}>Wingo 60 <span style={{color:"#d9ad54"}}>Analysis Lab</span></h1><div style={muted}>Statistical patterns · transition explorer · walk-forward backtesting</div></div>
        <Link href="/" style={{color:"#e8c879",textDecoration:"none",border:"1px solid #566174",padding:"10px 14px",borderRadius:9}}>← Home</Link>
      </div>
      <section style={{...panel,marginBottom:16,borderColor:"#80652f"}}><b style={{color:"#e8c879"}}>Reality check — no guaranteed prediction</b><p style={{...muted,marginBottom:0}}>All insights below describe past data only. If each digit 0–9 is independent and equally likely, an exact digit has a 10% chance and any 3 distinct digits have a 30% chance on the next round. Hot, cold, gap, Markov and pattern analysis do not change those odds. Backtest scores are historical sample results, not future winning probabilities. Never stake money based on these indicators.</p></section>

      <section style={{...panel,marginBottom:16}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",flexWrap:"wrap"}}><div><h2 style={{margin:"0 0 5px",fontSize:19}}>Analysis window</h2><div style={muted}>Choose how many latest results to include.</div></div><select value={windowSize} onChange={e=>setWindowSize(Number(e.target.value) as WindowSize)} style={{background:"#091321",color:"#fff",padding:10,borderRadius:8,border:"1px solid #526176"}}><option value={5}>Last 5</option><option value={10}>Last 10</option><option value={20}>Last 20</option><option value={30}>Last 30</option><option value={60}>Last 60</option><option value={0}>All results</option></select></div>
        <div style={{...muted,marginTop:10}}>Analysing {recent.length} of {entries.length} saved results · initial sample data may be replaced with your verified results.</div>
      </section>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12,marginBottom:16}}>
        <section style={panel}><div style={muted}>RESULTS LOGGED</div><div style={{fontSize:34,fontWeight:900,margin:"8px 0"}}>{entries.length}</div><div style={muted}>All saved entries</div></section>
        <section style={panel}><div style={muted}>BIG / SMALL</div><div style={{fontSize:22,fontWeight:900,margin:"12px 0"}}><span style={{color:"#e8c879"}}>{stats.big} Big</span> / {stats.small} Small</div><div style={muted}>5–9 / 0–4</div></section>
        <section style={panel}><div style={muted}>ODD / EVEN</div><div style={{fontSize:22,fontWeight:900,margin:"12px 0"}}>{stats.odd} Odd / {stats.even} Even</div><div style={muted}>Observed in selected window</div></section>
        <section style={panel}><div style={muted}>COLOUR COUNTS</div><div style={{fontSize:20,fontWeight:900,margin:"12px 0"}}><span style={{color:"#65d69a"}}>{stats.greens} Green</span> / <span style={{color:"#ff7777"}}>{stats.reds} Red</span></div><div style={muted}>Violet overlap: {stats.violet}</div></section>
        <section style={panel}><div style={muted}>CURRENT STREAK</div><div style={{fontSize:30,fontWeight:900,margin:"8px 0"}}>{stats.streak ? `${stats.last} × ${stats.streak}` : "—"}</div><div style={muted}>Same digit repeated at end of window</div></section>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16,marginBottom:16}}>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>Add actual result</h2><div style={{display:"flex",gap:9}}><input aria-label="Result digit 0 to 9" value={value} onChange={e=>setValue(e.target.value.replace(/[^0-9]/g,"").slice(0,1))} onKeyDown={e=>{if(e.key==="Enter")addResult()}} placeholder="0–9" inputMode="numeric" style={{width:90,background:"#091321",border:"1px solid #526176",borderRadius:9,color:"white",fontSize:22,textAlign:"center"}}/><button style={button} onClick={addResult}>Save result</button></div><p style={muted}>Only enter verified results. Saving a result checks waiting Top 3 snapshots.</p><button style={{...button,background:"#29384b",color:"#f5f0e5"}} onClick={()=>{if(confirm("Clear all saved results and snapshots? Export a backup first.")){setEntries([]);setPicks([])}}}>Clear all results</button></section>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>Frequency shortlist (Top 3)</h2><div style={{display:"flex",gap:10,margin:"15px 0"}}>{stats.hot.map(n=><div key={n} style={{width:54,height:54,borderRadius:50,display:"grid",placeItems:"center",background:"#d9ad54",color:"#111827",fontSize:23,fontWeight:900}}>{n}</div>)}</div><div style={muted}>Observed frequency leaders only — not next-round predictions. Lowest-frequency digits: {stats.cold.join(", ")}</div><button style={{...button,marginTop:14}} onClick={savePick}>Save Top 3 for accuracy test</button></section>
      </div>

      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>1 · Number frequency & empirical share</h2><div style={{display:"grid",gridTemplateColumns:"repeat(5,minmax(0,1fr))",gap:9}}>{stats.counts.map((count,n)=><div key={n} style={statCard}><div style={{fontSize:24,fontWeight:900}}>{n}</div><div style={{color:"#d9ad54",fontWeight:800}}>{count} times</div><div style={muted}>{pct(count,recent.length)}</div><div style={muted}>{colour(n)} · {size(n)}</div></div>)}</div></section>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16,marginBottom:16}}>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>2 · Hot / Cold & 3 · Gap analysis</h2><p style={muted}>Hot/cold = count rank. Gap = rounds since last appearance in all saved entries. A long gap does not make a digit due.</p>{stats.gaps.map(g=><div key={g.n} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid #29384b"}}><span>Digit {g.n} {stats.hot.includes(g.n)?"· Hot":stats.cold.includes(g.n)?"· Cold":""}</span><b>{g.gap} rounds gap</b></div>)}</section>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>4 · Odd / Even · 5 · Big / Small</h2><p style={muted}>Observed balance in selected window. This is a descriptive split, not a forecast.</p>{[{name:"Odd",count:stats.odd},{name:"Even",count:stats.even},{name:"Big (5–9)",count:stats.big},{name:"Small (0–4)",count:stats.small}].map(x=><div key={x.name} style={{margin:"13px 0"}}><div style={{display:"flex",justifyContent:"space-between"}}><span>{x.name}</span><b>{x.count} · {pct(x.count,recent.length)}</b></div><div style={{height:8,background:"#29384b",borderRadius:8,overflow:"hidden",marginTop:6}}><div style={{height:8,width:pct(x.count,recent.length),background:"#d9ad54"}}/></div></div>)}</section>
      </div>

      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>6 · Markov / number transition explorer</h2><p style={muted}>Counts what digit followed each previous digit in the selected sequence. Rows with few observations are especially unstable.</p><div style={{overflowX:"auto"}}><table style={{borderCollapse:"collapse",width:"100%",minWidth:650,fontSize:12}}><thead><tr><th style={{padding:7,textAlign:"left"}}>From</th>{Array.from({length:10},(_,n)=><th key={n} style={{padding:7}}>{n}</th>)}<th style={{padding:7}}>Most seen next</th></tr></thead><tbody>{stats.transitions.map(t=><tr key={t.from}><td style={{padding:7,borderTop:"1px solid #29384b",fontWeight:800}}>{t.from}</td>{t.row.map((v,n)=><td key={n} style={{padding:7,textAlign:"center",borderTop:"1px solid #29384b",color:v?"#e8c879":"#718096"}}>{v||"·"}</td>)}<td style={{padding:7,borderTop:"1px solid #29384b"}}>{t.total ? `${t.top.to} (${t.top.count}/${t.total})` : "No data"}</td></tr>)}</tbody></table></div><p style={muted}>Last digit: {stats.last ?? "—"} · historically most frequent next digit after it: {stats.lastTransition?.total ? stats.lastTransition.top.to : "Not enough data"} · transition count: {stats.lastTransition?.total ?? 0}</p></section>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:16,marginBottom:16}}>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>7 · Repeat & streak detection</h2><p style={muted}>Current ending streak: {stats.streak ? `${stats.last} repeated ${stats.streak} time(s)` : "No results yet"}.</p><p style={muted}>Repeat frequency in this window: {recent.slice(1).filter((e,i)=>e.value===recent[i].value).length} adjacent identical pairs.</p></section>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>8 · Distribution / entropy</h2><p style={muted}>Observed Shannon entropy: {stats.entropy.toFixed(2)} bits (maximum about 3.32 for 10 equally frequent digits).</p><p style={muted}>Entropy describes how spread out this sample is; it does not estimate the next outcome.</p></section>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>9 · Colour trend</h2><p style={muted}>Green: {stats.greens} ({pct(stats.greens,recent.length)}) · Red: {stats.reds} ({pct(stats.reds,recent.length)}) · Violet overlap: {stats.violet} ({pct(stats.violet,recent.length)}).</p><p style={muted}>Colour mapping follows the app's current rule: 0 red+violet; 5 green+violet; 1,3,7,9 green; 2,4,6,8 red.</p></section>
      </div>

      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>10 · Walk-forward backtesting (historical only)</h2><p style={muted}>For every recorded result after the first 10, the tool uses only earlier results (up to 30) to form a simple majority/frequency rule, then checks the next recorded result. No future data is used in each test.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10}}>{[{name:"Top 3 frequency",hits:backtest.top3Hits,total:backtest.top3Tests,baseline:"30% theoretical if uniform"},{name:"Big / Small majority",hits:backtest.bigHits,total:backtest.bigTests,baseline:"50% theoretical if balanced"},{name:"Colour majority",hits:backtest.colourHits,total:backtest.colourTests,baseline:"Depends on game mapping"}].map(x=><div key={x.name} style={statCard}><b>{x.name}</b><div style={{fontSize:26,fontWeight:900,color:"#e8c879",margin:"8px 0"}}>{pct(x.hits,x.total)}</div><div style={muted}>{x.hits} correct / {x.total} tests</div><div style={muted}>{x.baseline}</div></div>)}</div><p style={{...muted,marginBottom:0}}>A small or seeded sample can give misleading results. Use a large set of verified real outcomes before drawing conclusions. Backtest accuracy is not the same as the next-round winning chance.</p></section>

      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>11 · Saved Top 3 accuracy log</h2>{picks.length===0?<p style={muted}>No snapshots saved yet. Save a Top 3 snapshot before entering the next result.</p>:picks.map(p=><div key={p.id} style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",padding:"10px 0",borderBottom:"1px solid #29384b"}}><span>{p.numbers.join(" · ")} <small style={muted}>{new Date(p.at).toLocaleString()}</small></span><b style={{color:p.checked?(p.hit?"#65d69a":"#ff9999"):"#e8c879"}}>{p.checked?(p.hit?"Hit · within Top 3":"Miss · outside Top 3"):"Waiting for next result"}</b></div>)}</section>

      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>12 · 60-second round reminder</h2><div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}><div style={{fontSize:38,fontWeight:900,fontVariantNumeric:"tabular-nums"}}>{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</div><button style={button} onClick={()=>{if(seconds===0)setSeconds(60);setRunning(!running)}}>{running?"Pause":"Start"}</button><button style={{...button,background:"#29384b",color:"#f5f0e5"}} onClick={()=>{setRunning(false);setSeconds(60)}}>Reset</button></div><p style={muted}>Reminder only; it does not connect to or read the game timer.</p></section>

      <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}><button style={button} onClick={exportBackup}>Export backup</button><label style={{...button,display:"inline-block"}}>Import backup<input type="file" accept="application/json" hidden onChange={e=>importBackup(e.target.files?.[0])}/></label><span style={muted}>Data is saved in this browser only. Export regularly to keep a backup.</span></div>
      <footer style={{...muted,marginTop:28,borderTop:"1px solid #29384b",paddingTop:16}}>Informational statistics tool only. No auto-betting, game access, result scraping, wallet connection or betting recommendation.</footer>
    </div>
  </main>;
}
