"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Entry = { id: string; value: number; at: string };
type Pick = { id: string; numbers: number[]; at: string; checked?: boolean; hit?: boolean };

const initialResults = [7,2,9,0,5,3,8,1,4,6,2,7,0,9,5,1,8,3,6,4,4,3,8,5,2,0,6,9,7,6,7,0,7,0,5,0,9,2,6,4,2,8,1];
const colour = (n: number) => n === 0 ? "Red + Violet" : n === 5 ? "Green + Violet" : [1,3,7,9].includes(n) ? "Green" : "Red";
const size = (n: number) => n <= 4 ? "Small" : "Big";

export default function Wingo60Page() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [value, setValue] = useState("");
  const [seconds, setSeconds] = useState(60);
  const [running, setRunning] = useState(false);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("mu-wingo60-v1");
      if (saved) {
        const data = JSON.parse(saved);
        setEntries(Array.isArray(data.entries) ? data.entries : initialResults.map((v,i)=>({id:String(i),value:v,at:""})));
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

  const recent = entries.slice(-30);
  const stats = useMemo(() => {
    const counts = Array.from({length:10},(_,n)=>recent.filter(e=>e.value===n).length);
    const ranked = counts.map((count,n)=>({n,count})).sort((a,b)=>b.count-a.count || a.n-b.n);
    const big = recent.filter(e=>e.value>=5).length;
    const small = recent.length-big;
    const greens = recent.filter(e=>[1,3,5,7,9].includes(e.value)).length;
    const reds = recent.filter(e=>[0,2,4,6,8].includes(e.value)).length;
    return {counts,ranked,big,small,greens,reds,hot:ranked.slice(0,3).map(x=>x.n),cold:[...ranked].reverse().slice(0,3).map(x=>x.n)};
  },[recent]);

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
    reader.onload=()=>{try{const d=JSON.parse(String(reader.result)); if(Array.isArray(d.entries)&&Array.isArray(d.picks)){setEntries(d.entries);setPicks(d.picks);}}catch{alert("Backup file is not valid.");}};
    reader.readAsText(file);
  }
  const panel: React.CSSProperties = {background:"#111d2d",border:"1px solid #29384b",borderRadius:16,padding:18};
  const muted: React.CSSProperties = {color:"#9aabc0",fontSize:13};
  const button: React.CSSProperties = {border:0,borderRadius:9,padding:"11px 15px",fontWeight:800,cursor:"pointer",background:"#d9ad54",color:"#111827"};
  return <main style={{minHeight:"100vh",background:"#0a1422",color:"#f5f0e5",padding:"24px 16px 60px",fontFamily:"Arial,sans-serif"}}>
    <div style={{maxWidth:1100,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:22}}>
        <div><div style={{color:"#d9ad54",fontSize:12,fontWeight:900,letterSpacing:3}}>MISSION UNIFORM OP · TOOLKIT</div><h1 style={{fontSize:34,margin:"7px 0"}}>Wingo 60 <span style={{color:"#d9ad54"}}>Tracker</span></h1><div style={muted}>Manual result log · 30-result analysis · personal accuracy tracker</div></div>
        <Link href="/" style={{color:"#e8c879",textDecoration:"none",border:"1px solid #566174",padding:"10px 14px",borderRadius:9}}>← Home</Link>
      </div>
      <div style={{...panel,marginBottom:16,borderColor:"#80652f"}}>
        <div style={{color:"#e8c879",fontWeight:800,marginBottom:6}}>Important note</div>
        <div style={muted}>This is a statistics and record-keeping tool, not a winning system. Random game outcomes cannot be reliably predicted from previous results. Top 3 digits are frequency-based observations only; no guaranteed edge or betting advice.</div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:14,marginBottom:16}}>
        <section style={panel}><div style={muted}>60-SECOND REMINDER</div><div style={{fontSize:42,fontWeight:900,margin:"8px 0",fontVariantNumeric:"tabular-nums"}}>{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</div><div style={{display:"flex",gap:8}}><button style={button} onClick={()=>{if(seconds===0)setSeconds(60);setRunning(!running)}}>{running?"Pause":"Start"}</button><button style={{...button,background:"#29384b",color:"#f5f0e5"}} onClick={()=>{setRunning(false);setSeconds(60)}}>Reset</button></div></section>
        <section style={panel}><div style={muted}>RECENT SAMPLE</div><div style={{fontSize:38,fontWeight:900,margin:"8px 0"}}>{recent.length}<span style={{fontSize:15,color:"#9aabc0"}}> / 30</span></div><div style={muted}>Latest 30 manually recorded results</div></section>
        <section style={panel}><div style={muted}>BIG / SMALL</div><div style={{fontSize:24,fontWeight:900,margin:"12px 0"}}><span style={{color:"#e8c879"}}>{stats.big} Big</span> / {stats.small} Small</div><div style={muted}>Big: 5–9 · Small: 0–4</div></section>
        <section style={panel}><div style={muted}>COLOUR COUNTS</div><div style={{fontSize:22,fontWeight:900,margin:"12px 0"}}><span style={{color:"#65d69a"}}>{stats.greens} Green</span> / <span style={{color:"#ff7777"}}>{stats.reds} Red</span></div><div style={muted}>Violet overlap: 0 and 5</div></section>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16,marginBottom:16}}>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>Add actual result</h2><div style={{display:"flex",gap:9}}><input aria-label="Result digit 0 to 9" value={value} onChange={e=>setValue(e.target.value.replace(/[^0-9]/g,"").slice(0,1))} onKeyDown={e=>{if(e.key==="Enter")addResult()}} placeholder="0–9" inputMode="numeric" style={{width:90,background:"#091321",border:"1px solid #526176",borderRadius:9,color:"white",fontSize:22,textAlign:"center"}}/><button style={button} onClick={addResult}>Save result</button></div><p style={muted}>Every saved result updates the latest-30 analysis automatically.</p><button style={{...button,background:"#29384b",color:"#f5f0e5"}} onClick={()=>setEntries([])}>Clear all results</button></section>
        <section style={panel}><h2 style={{marginTop:0,fontSize:19}}>Top 3 frequency digits</h2><div style={{display:"flex",gap:10,margin:"15px 0"}}>{stats.hot.map(n=><div key={n} style={{width:54,height:54,borderRadius:50,display:"grid",placeItems:"center",background:"#d9ad54",color:"#111827",fontSize:23,fontWeight:900}}>{n}</div>)}</div><div style={muted}>Hot = most frequent in the current sample. Cold digits: {stats.cold.join(", ")}</div><button style={{...button,marginTop:14}} onClick={savePick}>Save Top 3 snapshot</button></section>
      </div>
      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>Number frequency · latest 30</h2><div style={{display:"grid",gridTemplateColumns:"repeat(5,minmax(0,1fr))",gap:9}}>{stats.counts.map((count,n)=><div key={n} style={{background:"#0a1422",borderRadius:10,padding:12,textAlign:"center"}}><div style={{fontSize:24,fontWeight:900}}>{n}</div><div style={{color:"#d9ad54",fontWeight:800}}>{count} times</div><div style={muted}>{colour(n)}</div><div style={muted}>{size(n)}</div></div>)}</div></section>
      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>Recent result history</h2><div style={{display:"flex",flexWrap:"wrap",gap:7}}>{[...recent].reverse().map((e,i)=><span key={e.id} title={colour(e.value)+" · "+size(e.value)} style={{width:36,height:36,borderRadius:20,display:"grid",placeItems:"center",background:[1,3,7,9].includes(e.value)?"#16784f":[0,5].includes(e.value)?"#7c3e82":"#a33b42",fontWeight:900}}>{e.value}</span>)}</div><p style={muted}>Newest first. Colours follow the selected number mapping.</p></section>
      <section style={{...panel,marginBottom:16}}><h2 style={{marginTop:0,fontSize:19}}>Saved Top 3 accuracy log</h2>{picks.length===0?<p style={muted}>No snapshots saved yet. Save a Top 3 snapshot before entering the next result.</p>:picks.map(p=><div key={p.id} style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",padding:"10px 0",borderBottom:"1px solid #29384b"}}><span>{p.numbers.join(" · ")} <small style={muted}>{new Date(p.at).toLocaleString()}</small></span><b style={{color:p.checked?(p.hit?"#65d69a":"#ff9999"):"#e8c879"}}>{p.checked?(p.hit?"Hit · within Top 3":"Miss · outside Top 3"):"Waiting for next result"}</b></div>)}</section>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}><button style={button} onClick={exportBackup}>Export backup</button><label style={{...button,display:"inline-block"}}>Import backup<input type="file" accept="application/json" hidden onChange={e=>importBackup(e.target.files?.[0])}/></label><span style={muted}>Data is saved in this browser only. Export regularly to keep a backup.</span></div>
      <footer style={{...muted,marginTop:28,borderTop:"1px solid #29384b",paddingTop:16}}>Wingo 60 is a separate informational tracker. No automatic game access, result scraping, wallet connection or betting is included.</footer>
    </div>
  </main>;
}
