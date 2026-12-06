"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Run = { id:string; started_at:string; ended_at:string; duration_seconds:number; distance_meters:number; source:"manual"|"gps"; route_points:{lat:number;lng:number}[] };
type FitnessLog = { id:string; log_date:string; log_type:"steps"|"workout"; exercise:string|null; quantity:number; unit:string; duration_seconds:number; source:string };
type Point = {lat:number;lng:number;accuracy:number};
type LiveRun = {startedAt:number;points:Point[];distanceMeters:number};
const dateIndia=(d=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
function indiaWeekdayOffset(){const weekday=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Kolkata",weekday:"short"}).format(new Date());return ({Mon:0,Tue:1,Wed:2,Thu:3,Fri:4,Sat:5,Sun:6} as Record<string,number>)[weekday]??0;}
function dateOffset(offset:number){const [y,m,d]=dateIndia().split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+offset));return [x.getUTCFullYear(),String(x.getUTCMonth()+1).padStart(2,"0"),String(x.getUTCDate()).padStart(2,"0")].join("-");}
function indiaWeekdayOffset(){const weekday=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Kolkata",weekday:"short"}).format(new Date());return ({Mon:0,Tue:1,Wed:2,Thu:3,Fri:4,Sat:5,Sun:6} as Record<string,number>)[weekday]??0;}
function dateOffset(offset:number){const [y,m,d]=dateIndia().split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+offset));return [x.getUTCFullYear(),String(x.getUTCMonth()+1).padStart(2,"0"),String(x.getUTCDate()).padStart(2,"0")].join("-");}
const fmt=(seconds:number)=>{const n=Math.max(0,Math.floor(seconds));const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return h?`${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`:`${m}:${String(s).padStart(2,"0")}`;};
const km=(meters:number)=>(meters/1000).toFixed(2);
function haversine(a:Point,b:Point){const rad=(x:number)=>x*Math.PI/180;const dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng);const q=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;return 6371000*2*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));}

export default function FitnessPage(){
  const [runs,setRuns]=useState<Run[]>([]);
  const [logs,setLogs]=useState<FitnessLog[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [saving,setSaving]=useState(false);
  const [clock,setClock]=useState(Date.now());
  const [liveRun,setLiveRun]=useState<LiveRun|null>(null);
  const liveRef=useRef<LiveRun|null>(null);
  const watchRef=useRef<number|null>(null);
  const [gpsStatus,setGpsStatus]=useState("GPS not started");
  const [manualDate,setManualDate]=useState(dateIndia());
  const [manualKm,setManualKm]=useState("");
  const [manualMinutes,setManualMinutes]=useState("");
  const [steps,setSteps]=useState("");
  const [exercise,setExercise]=useState("Push-ups");
  const [customExercise,setCustomExercise]=useState("");
  const [quantity,setQuantity]=useState("");
  const [workoutMinutes,setWorkoutMinutes]=useState("0");
  const [workoutDate,setWorkoutDate]=useState(dateIndia());

  const client=()=>{const sb=supabaseBrowser();if(!sb)throw new Error("Student portal is unavailable.");return sb;};
  async function load(){
    const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
    const since=new Date(Date.now()-35*86400000).toISOString();
    const [r,l]=await Promise.all([
      sb.from("running_sessions").select("*").gte("started_at",since).order("started_at",{ascending:false}).limit(250),
      sb.from("fitness_logs").select("*").gte("log_date",dateIndia(new Date(Date.now()-35*86400000))).order("log_date",{ascending:false}).limit(500)
    ]);
    if(r.error)throw r.error;if(l.error)throw l.error;
    setRuns((r.data||[]) as Run[]);setLogs((l.data||[]) as FitnessLog[]);
  }
  useEffect(()=>{let alive=true;(async()=>{try{await load();}catch(e){if(alive)setError(e instanceof Error?e.message:"Unable to load fitness records.");}finally{if(alive)setLoading(false);}})();return()=>{alive=false;if(watchRef.current!==null&&navigator.geolocation)navigator.geolocation.clearWatch(watchRef.current);};},[]);
  useEffect(()=>{if(!liveRef.current)return;const id=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(id);},[liveRun!==null]);

  const today=dateIndia();
  const todaySteps=logs.find(x=>x.log_type==="steps"&&x.log_date===today)?.quantity||0;
  const weekStart=dateOffset(-indiaWeekdayOffset());
  const weekRuns=runs.filter(r=>r.started_at>=new Date(weekStart+"T00:00:00+05:30").toISOString());
  const monthRuns=runs.filter(r=>dateIndia(new Date(r.started_at)).slice(0,7)===today.slice(0,7));
  const weekMeters=weekRuns.reduce((n,r)=>n+Number(r.distance_meters),0);
  const monthMeters=monthRuns.reduce((n,r)=>n+Number(r.distance_meters),0);
  const weekWorkouts=logs.filter(x=>x.log_type==="workout"&&x.log_date>=weekStart);
  const personalRecords=useMemo(()=>{const m=new Map<string,number>();logs.filter(x=>x.log_type==="workout").forEach(x=>m.set(x.exercise||"Workout",Math.max(m.get(x.exercise||"Workout")||0,x.quantity)));return [...m.entries()].sort((a,b)=>b[1]-a[1]);},[logs]);
  const weeklyBars=Array.from({length:7},(_,i)=>{const d=new Date(new Date(weekStart+"T00:00:00+05:30").getTime()+i*86400000);const day=dateIndia(d);return {day: new Intl.DateTimeFormat("en-IN",{weekday:"short",timeZone:"Asia/Kolkata"}).format(d),meters:runs.filter(r=>dateIndia(new Date(r.started_at))===day).reduce((n,r)=>n+Number(r.distance_meters),0)};});
  const maxBar=Math.max(1,...weeklyBars.map(x=>x.meters));
  const route=liveRun?.points||[];
  const routeSvg=route.length>1?(()=>{const lats=route.map(p=>p.lat),lngs=route.map(p=>p.lng),minLat=Math.min(...lats),maxLat=Math.max(...lats),minLng=Math.min(...lngs),maxLng=Math.max(...lngs);return route.map(p=>{const x=12+(maxLng===minLng?0.5:(p.lng-minLng)/(maxLng-minLng)) * 276;const y=12+(maxLat===minLat?0.5:1-(p.lat-minLat)/(maxLat-minLat))*156;return x+","+y;}).join(" ");})():"";

  async function startGps(){
    setError("");setMessage("");
    if(!("geolocation" in navigator)){setError("GPS is not supported by this browser. Use manual run entry.");return;}
    if(!window.isSecureContext){setError("GPS requires a secure HTTPS connection. Use manual run entry on this connection.");return;}
    if(watchRef.current!==null){navigator.geolocation.clearWatch(watchRef.current);watchRef.current=null;}
    const initial:LiveRun={startedAt:Date.now(),points:[],distanceMeters:0};liveRef.current=initial;setLiveRun(initial);setGpsStatus("Waiting for GPS signal…");
    watchRef.current=navigator.geolocation.watchPosition(position=>{
      const current=liveRef.current;if(!current)return;
      const point:Point={lat:position.coords.latitude,lng:position.coords.longitude,accuracy:position.coords.accuracy};
      if(point.accuracy>50){setGpsStatus("GPS accuracy is low; waiting for a better signal.");return;}
      let add=0;
      const last=current.points[current.points.length-1];
      if(last){add=haversine(last,point);const seconds=(position.timestamp-(current as any).lastTimestamp||0)/1000;if(seconds>0&&add/seconds>12){setGpsStatus("Ignoring an inaccurate GPS jump.");return;}}
      const next={...current,points:[...current.points,point],distanceMeters:current.distanceMeters+add};
      (next as any).lastTimestamp=position.timestamp;liveRef.current=next;setLiveRun(next);setGpsStatus("GPS tracking active");
    },err=>{setGpsStatus("GPS error");setError(err.code===1?"Location permission denied. Allow location access or enter your run manually.":err.code===2?"GPS position unavailable. Move outdoors or use manual entry.":"GPS timed out. Try again or use manual entry.");if(err.code===1){if(watchRef.current!==null)navigator.geolocation.clearWatch(watchRef.current);watchRef.current=null;liveRef.current=null;setLiveRun(null);}},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
  }

  async function stopGps(){
    const current=liveRef.current;if(!current)return;
    if(watchRef.current!==null&&navigator.geolocation){navigator.geolocation.clearWatch(watchRef.current);watchRef.current=null;}
    const duration=Math.floor((Date.now()-current.startedAt)/1000);
    liveRef.current=null;setLiveRun(null);setGpsStatus("GPS run stopped");
    if(duration<=0||current.distanceMeters<=0){setError("No reliable GPS distance was recorded. You can save a manual run instead.");return;}
    setSaving(true);
    try{const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
      const end=new Date();const start=new Date(current.startedAt);
      const r=await sb.from("running_sessions").insert({user_id:user.id,started_at:start.toISOString(),ended_at:end.toISOString(),duration_seconds:duration,distance_meters:Math.round(current.distanceMeters*100)/100,source:"gps",route_points:current.points.map(p=>({lat:p.lat,lng:p.lng}))});
      if(r.error)throw r.error;await load();setMessage("GPS run saved. Distance is based only on recorded GPS points.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save GPS run.");}finally{setSaving(false);}
  }

  async function saveManualRun(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");setMessage("");
    try{const distance=Number(manualKm),minutes=Number(manualMinutes);if(!Number.isFinite(distance)||distance<=0||distance>100||!Number.isFinite(minutes)||minutes<=0||minutes>1440)throw new Error("Enter a valid distance (0–100 km) and duration (1–1440 minutes).");
      const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
      const end=manualDate===today?new Date():new Date(manualDate+"T18:00:00+05:30");const start=new Date(end.getTime()-minutes*60000);
      const r=await sb.from("running_sessions").insert({user_id:user.id,started_at:start.toISOString(),ended_at:end.toISOString(),duration_seconds:Math.round(minutes*60),distance_meters:Math.round(distance*1000*100)/100,source:"manual",route_points:[]});
      if(r.error)throw r.error;setManualKm("");setManualMinutes("");await load();setMessage("Manual run saved.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save run.");}finally{setSaving(false);}
  }

  async function saveSteps(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");setMessage("");
    try{const count=Number(steps);if(!Number.isInteger(count)||count<0||count>200000)throw new Error("Enter a valid daily step total (0–200,000).");
      const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
      const existing=logs.find(x=>x.log_type==="steps"&&x.log_date===today);
      const result=existing?await sb.from("fitness_logs").update({quantity:count,source:"manual"}).eq("id",existing.id):await sb.from("fitness_logs").insert({user_id:user.id,log_date:today,log_type:"steps",quantity:count,unit:"steps",source:"manual"});
      if(result.error)throw result.error;setSteps("");await load();setMessage("Today's step total saved.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save steps.");}finally{setSaving(false);}
  }

  async function saveWorkout(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");setMessage("");
    try{const count=Number(quantity),mins=Number(workoutMinutes);const isPlank=exercise==="Plank";const name=exercise==="Other"?customExercise.trim():exercise;
      if(!name||name.length<2||!Number.isInteger(count)||count<1||count>100000||!Number.isFinite(mins)||mins<0||mins>1440)throw new Error("Enter a valid exercise, count and duration.");
      const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
      const r=await sb.from("fitness_logs").insert({user_id:user.id,log_date:workoutDate,log_type:"workout",exercise:name,quantity:count,unit:isPlank?"seconds":"reps",duration_seconds:Math.round(mins*60),source:"manual"});
      if(r.error)throw r.error;setQuantity("");setCustomExercise("");setWorkoutMinutes("0");await load();setMessage("Workout saved.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save workout.");}finally{setSaving(false);}
  }

  return <main className="mu-fitness-page">
    <header className="mu-fitness-hero"><div><span>MISSION UNIFORM · PHYSICAL TRAINING</span><h1>Fitness & Running Tracker</h1><p>Build your physical readiness for Police, Army, CRPF and other fitness tests. Record only real activity.</p></div><div className="mu-fitness-live"><small>{liveRun?"GPS RUN IN PROGRESS":"RUNNING TRACKER"}</small><b>{liveRun?fmt(Math.floor((clock-liveRun.startedAt)/1000)):"READY"}</b><span>{liveRun?km(liveRun.distanceMeters)+" km recorded":gpsStatus}</span>{liveRun?<button onClick={()=>void stopGps()} disabled={saving}>Stop & Save Run</button>:<button onClick={()=>void startGps()}>Start GPS Run</button>}</div></header>
    {error&&<p className="mu-fitness-alert error" role="alert">{error}</p>}{message&&<p className="mu-fitness-alert" role="status">{message}</p>}
    <section className="mu-fitness-stats"><article><small>RUNNING THIS WEEK</small><b>{km(weekMeters)} km</b><span>{weekRuns.length} saved runs</span></article><article><small>RUNNING THIS MONTH</small><b>{km(monthMeters)} km</b><span>{monthRuns.length} saved runs</span></article><article><small>TODAY'S STEPS</small><b>{todaySteps.toLocaleString("en-IN")}</b><span>Manual/device recorded total</span></article><article><small>WORKOUTS THIS WEEK</small><b>{weekWorkouts.length}</b><span>Saved workout entries</span></article></section>
    {liveRun&&<section className="mu-fitness-route"><div><b>LIVE GPS ROUTE</b><span>{gpsStatus} · Accuracy-filtered points only</span></div>{routeSvg?<svg viewBox="0 0 300 180" role="img" aria-label="Recorded GPS route trace"><polyline points={routeSvg} fill="none" stroke="#c9a227" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx={Number(routeSvg.split(" ").at(-1)?.split(",")[0])} cy={Number(routeSvg.split(" ").at(-1)?.split(",")[1])} r="4" fill="#10b981"/></svg>:<p>Waiting for enough GPS points to draw the route.</p>}</section>}
    <div className="mu-fitness-entry-grid">
      <section className="mu-fitness-panel"><span>MANUAL FALLBACK</span><h2>Record a run</h2><p>Use this if GPS is unavailable or permission is denied.</p><form onSubmit={saveManualRun}><label>Date<input type="date" max={today} value={manualDate} onChange={e=>setManualDate(e.target.value)} required/></label><label>Distance (km)<input type="number" min="0.01" max="100" step="0.01" value={manualKm} onChange={e=>setManualKm(e.target.value)} placeholder="e.g. 2.40" required/></label><label>Duration (minutes)<input type="number" min="1" max="1440" value={manualMinutes} onChange={e=>setManualMinutes(e.target.value)} placeholder="e.g. 15" required/></label><button disabled={saving}>Save manual run</button></form></section>
      <section className="mu-fitness-panel"><span>DAILY ACTIVITY</span><h2>Update steps</h2><p>Enter your total steps for today. Saving again replaces today's manual total.</p><form onSubmit={saveSteps}><label>Today's steps<input type="number" min="0" max="200000" value={steps} onChange={e=>setSteps(e.target.value)} placeholder={String(todaySteps)} required/></label><button disabled={saving}>Save today's steps</button></form><small className="mu-fitness-note">This browser does not expose a standard reliable step-counter API. Enter the total from your phone or fitness band; no steps are estimated.</small></section>
      <section className="mu-fitness-panel"><span>STRENGTH & CONDITIONING</span><h2>Log a workout</h2><p>Record repetitions or plank duration for your physical preparation.</p><form onSubmit={saveWorkout}><label>Date<input type="date" max={today} value={workoutDate} onChange={e=>setWorkoutDate(e.target.value)} required/></label><label>Exercise<select value={exercise} onChange={e=>setExercise(e.target.value)}><option>Push-ups</option><option>Sit-ups</option><option>Squats</option><option>Plank</option><option>Other</option></select></label>{exercise==="Other"&&<label>Exercise name<input value={customExercise} onChange={e=>setCustomExercise(e.target.value)} required/></label>}<label>{exercise==="Plank"?"Duration (seconds)":"Repetitions"}<input type="number" min="1" max="100000" value={quantity} onChange={e=>setQuantity(e.target.value)} required/></label><label>Workout duration (minutes)<input type="number" min="0" max="1440" value={workoutMinutes} onChange={e=>setWorkoutMinutes(e.target.value)}/></label><button disabled={saving}>Save workout</button></form></section>
    </div>
    <section className="mu-fitness-panel mu-fitness-week"><div className="mu-fitness-panel-head"><div><span>WEEKLY REPORT</span><h2>Running progress</h2></div><small>Distance by day · this week</small></div><div className="mu-fitness-bars">{weeklyBars.map(x=><div key={x.day}><span>{km(x.meters)} km</span><i><b style={{height:Math.max(3,x.meters/maxBar*100)+"%"}}/></i><small>{x.day}</small></div>)}</div></section>
    <section className="mu-fitness-bottom-grid"><section className="mu-fitness-panel"><span>PERSONAL RECORDS</span><h2>Workout bests</h2>{personalRecords.length?personalRecords.map(([name,value])=><div className="mu-fitness-record" key={name}><b>{name}</b><strong>{value.toLocaleString("en-IN")} {name==="Plank"?"sec":"reps"}</strong></div>):<p className="mu-fitness-empty">Your workout records will appear here.</p>}</section><section className="mu-fitness-panel"><span>RECENT ACTIVITY</span><h2>Running history</h2>{loading?<p className="mu-fitness-empty">Loading…</p>:runs.slice(0,8).map(r=><div className="mu-fitness-history" key={r.id}><div><b>{km(Number(r.distance_meters))} km</b><small>{new Date(r.started_at).toLocaleDateString("en-IN")} · {r.source.toUpperCase()}</small></div><span>{fmt(r.duration_seconds)}</span></div>)}{!loading&&!runs.length&&<p className="mu-fitness-empty">No saved runs yet. Start GPS tracking or add a manual run.</p>}</section></section>
    <p className="mu-fitness-privacy">GPS route points are saved privately to your account under Supabase RLS. Location permission is requested only when you start a GPS run. If you do not want route data stored, use manual run entry.</p>
  </main>;
}
