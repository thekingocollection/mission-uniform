"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Subject = { id: string; name_en: string; name_hi: string | null; name_or: string | null };
type Task = { id: string; title: string; description: string | null; task_date: string; start_time: string | null; end_time: string | null; target_minutes: number; task_type: string; status: string; subject_id: string | null };
type Session = { id: string; title: string; task_id: string | null; subject_id: string | null; started_at: string; last_resumed_at: string; ended_at: string | null; accumulated_seconds: number; status: "active" | "paused" | "completed" | "abandoned" };
type Note = { id: string; title: string; content: string; subject_id: string | null; updated_at: string };

function indiaDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
function indiaWeekdayOffset() {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", weekday: "short" }).format(new Date());
  return ({ Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 } as Record<string, number>)[weekday] ?? 0;
}
function dateOffset(offset: number) {
  const [y,m,d] = indiaDate().split("-").map(Number);
  const date = new Date(Date.UTC(y,m-1,d+offset));
  return [date.getUTCFullYear(),String(date.getUTCMonth()+1).padStart(2,"0"),String(date.getUTCDate()).padStart(2,"0")].join("-");
}
function durationLabel(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600), m = Math.floor((safe % 3600) / 60), s = safe % 60;
  return h ? `${h}h ${String(m).padStart(2,"0")}m` : `${m}m ${String(s).padStart(2,"0")}s`;
}
function elapsed(session: Session) {
  return session.accumulated_seconds + (session.status === "active" ? Math.max(0, Math.floor((Date.now() - new Date(session.last_resumed_at).getTime()) / 1000)) : 0);
}
const blank = { title: "", description: "", subject_id: "", task_date: indiaDate(), start_time: "", end_time: "", target_minutes: "45", task_type: "study" };

export default function StudyPlannerPage() {
  const [subjects,setSubjects] = useState<Subject[]>([]);
  const [tasks,setTasks] = useState<Task[]>([]);
  const [sessions,setSessions] = useState<Session[]>([]);
  const [notes,setNotes] = useState<Note[]>([]);
  const [activeSession,setActiveSession] = useState<Session|null>(null);\n  const [timerSubject,setTimerSubject] = useState("");
  const [seconds,setSeconds] = useState(0);
  const [form,setForm] = useState(blank);
  const [editingId,setEditingId] = useState<string|null>(null);
  const [noteTitle,setNoteTitle] = useState("");
  const [noteContent,setNoteContent] = useState("");
  const [noteSubject,setNoteSubject] = useState("");
  const [view,setView] = useState<"today"|"week"|"month">("today");
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");

  const client = () => {
    const sb = supabaseBrowser();
    if (!sb) throw new Error("Student portal is unavailable.");
    return sb;
  };

  async function load() {
    const sb = client();
    const {data:{user}} = await sb.auth.getUser();
    if (!user) throw new Error("Please sign in again.");
    const start = dateOffset(-30), end = dateOffset(60);
    const [sub,tasksResult,sessionResult,noteResult,openResult] = await Promise.all([
      sb.from("subjects").select("id,name_en,name_hi,name_or").eq("is_active",true).order("name_en"),
      sb.from("study_tasks").select("*").gte("task_date",start).lte("task_date",end).order("task_date").order("start_time"),
      sb.from("study_sessions").select("*").gte("started_at",new Date(Date.now()-90*86400000).toISOString()).order("started_at",{ascending:false}).limit(500),
      sb.from("study_notes").select("id,title,content,subject_id,updated_at").order("updated_at",{ascending:false}).limit(50),
      sb.from("study_sessions").select("*").in("status",["active","paused"]).maybeSingle()
    ]);
    for (const result of [sub,tasksResult,sessionResult,noteResult,openResult]) if (result.error) throw result.error;
    setSubjects(sub.data||[]); setTasks(tasksResult.data||[]); setSessions(sessionResult.data||[]); setNotes(noteResult.data||[]); setActiveSession(openResult.data as Session|null);
    if (openResult.data) setSeconds(elapsed(openResult.data as Session));
  }

  useEffect(() => {
    let alive = true;
    (async()=>{try{await load();}catch(e){if(alive)setError(e instanceof Error?e.message:"Unable to load study planner.");}finally{if(alive)setLoading(false);}})();
    return ()=>{alive=false;};
  },[]);
  useEffect(()=>{if(!activeSession||activeSession.status!=="active")return;const id=setInterval(()=>{setSeconds(elapsed(activeSession));},1000);return()=>clearInterval(id);},[activeSession]);

  const subjectName = (id:string|null) => subjects.find(s=>s.id===id)?.name_en || "General study";
  const today = indiaDate();
  const visibleTasks = useMemo(()=>tasks.filter(t=>view==="today"?t.task_date===today:view==="week"?t.task_date>=dateOffset(-indiaWeekdayOffset())&&t.task_date<=dateOffset(6-indiaWeekdayOffset()):t.task_date.slice(0,7)===today.slice(0,7)),[tasks,view,today]);
  const completedSessions = sessions.filter(s=>s.status==="completed");
  const weekSeconds = completedSessions.filter(s=>s.ended_at && s.ended_at>=new Date(dateOffset(-indiaWeekdayOffset())+"T00:00:00+05:30").toISOString()).reduce((n,s)=>n+s.accumulated_seconds,0);
  const monthSeconds = completedSessions.filter(s=>s.ended_at && indiaDate(new Date(s.ended_at)).slice(0,7)===today.slice(0,7)).reduce((n,s)=>n+s.accumulated_seconds,0);\n  const subjectBreakdown = useMemo(() => { const totals = new Map<string,number>(); completedSessions.forEach(s => { const key = s.subject_id || "general"; totals.set(key,(totals.get(key)||0)+s.accumulated_seconds); }); return [...totals.entries()].map(([id,seconds])=>({id,seconds})).sort((a,b)=>b.seconds-a.seconds); },[completedSessions]);
  const todayTasks = tasks.filter(t=>t.task_date===today);
  const completedToday = todayTasks.filter(t=>t.status==="completed").length;
  const plannedToday = todayTasks.reduce((n,t)=>n+t.target_minutes,0);

  async function saveTask(e:FormEvent) {
    e.preventDefault(); setSaving(true);setError("");setMessage("");
    try {
      const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
      const payload={user_id:user.id,title:form.title.trim(),description:form.description.trim()||null,subject_id:form.subject_id||null,task_date:form.task_date,start_time:form.start_time||null,end_time:form.end_time||null,target_minutes:Number(form.target_minutes),task_type:form.task_type};
      const result=editingId?await sb.from("study_tasks").update(payload).eq("id",editingId).select().single():await sb.from("study_tasks").insert(payload).select().single();
      if(result.error)throw result.error;
      setForm(blank);setEditingId(null);await load();setMessage(editingId?"Task updated.":"Study task saved.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save task.");}finally{setSaving(false);}
  }
  function editTask(t:Task){setEditingId(t.id);setForm({title:t.title,description:t.description||"",subject_id:t.subject_id||"",task_date:t.task_date,start_time:t.start_time||"",end_time:t.end_time||"",target_minutes:String(t.target_minutes),task_type:t.task_type});}
  async function completeTask(t:Task){const r=await client().from("study_tasks").update({status:t.status==="completed"?"pending":"completed",completed_at:t.status==="completed"?null:new Date().toISOString()}).eq("id",t.id);if(r.error)setError(r.error.message);else await load();}
  async function deleteTask(id:string){if(!window.confirm("Delete this study task?"))return;const r=await client().from("study_tasks").delete().eq("id",id);if(r.error)setError(r.error.message);else{await load();setMessage("Task deleted.");}}

  async function startTimer(){
    setError("");setMessage("");
    try{const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
      const title=window.prompt("What are you studying?","Focused study session");if(!title||title.trim().length<2)return;
      const r=await sb.from("study_sessions").insert({user_id:user.id,title:title.trim(),subject_id:timerSubject||null,status:"active"}).select().single();if(r.error)throw r.error;
      setActiveSession(r.data as Session);setSeconds(0);await load();
    }catch(e){setError(e instanceof Error?e.message:"Could not start timer.");}
  }
  async function pauseTimer(){
    if(!activeSession)return;const total=elapsed(activeSession);
    const r=await client().from("study_sessions").update({status:"paused",accumulated_seconds:total}).eq("id",activeSession.id).eq("status","active").select().single();
    if(r.error)setError(r.error.message);else{setActiveSession(r.data as Session);setSeconds(total);}
  }
  async function resumeTimer(){
    if(!activeSession)return;
    const r=await client().from("study_sessions").update({status:"active",last_resumed_at:new Date().toISOString()}).eq("id",activeSession.id).eq("status","paused").select().single();
    if(r.error)setError(r.error.message);else setActiveSession(r.data as Session);
  }
  async function finishTimer(){
    if(!activeSession)return;const total=elapsed(activeSession);
    const r=await client().from("study_sessions").update({status:"completed",accumulated_seconds:total,ended_at:new Date().toISOString()}).eq("id",activeSession.id).in("status",["active","paused"]).select().single();
    if(r.error)setError(r.error.message);else{setActiveSession(null);setSeconds(0);await load();setMessage("Study session saved: "+durationLabel(total));}
  }
  async function saveNote(e:FormEvent){
    e.preventDefault();if(!noteTitle.trim())return;setSaving(true);
    try{const sb=client();const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in again.");
      const r=await sb.from("study_notes").insert({user_id:user.id,title:noteTitle.trim(),content:noteContent,subject_id:noteSubject||null});if(r.error)throw r.error;
      setNoteTitle("");setNoteContent("");setNoteSubject("");await load();setMessage("Study note saved.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save note.");}finally{setSaving(false);}
  }
  async function deleteNote(id:string){if(!window.confirm("Delete this note?"))return;const r=await client().from("study_notes").delete().eq("id",id);if(r.error)setError(r.error.message);else await load();}

  return <main className="mu-study-page">
    <header className="mu-study-hero"><div><span>MISSION UNIFORM · STUDY COMMAND</span><h1>Study Planner</h1><p>Plan your day, record focused sessions and keep your revision organised.</p></div><div className="mu-study-timer"><small>FOCUS TIMER</small><strong>{durationLabel(seconds)}</strong>{!activeSession&&<select aria-label="Timer subject" value={timerSubject} onChange={e=>setTimerSubject(e.target.value)}><option value="">General study</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name_en}</option>)}</select> }{activeSession?<><span>{activeSession.title} · {activeSession.status==="paused"?"Paused":"Running"}</span><div>{activeSession.status==="active"?<button onClick={()=>void pauseTimer()}>Pause</button>:<button onClick={()=>void resumeTimer()}>Resume</button>}<button onClick={()=>void finishTimer()}>Finish session</button></div></>:<button onClick={()=>void startTimer()}>Start study timer</button>}</div></header>
    {error&&<p className="mu-study-alert error" role="alert">{error}</p>}{message&&<p className="mu-study-alert" role="status">{message}</p>}
    <section className="mu-study-stats"><article><small>TODAY'S TASKS</small><b>{completedToday}/{todayTasks.length}</b><span>{todayTasks.length?Math.round(completedToday/todayTasks.length*100):0}% completed</span></article><article><small>PLANNED TODAY</small><b>{plannedToday} min</b><span>From saved timetable</span></article><article><small>THIS WEEK</small><b>{durationLabel(weekSeconds)}</b><span>Completed focus sessions</span></article><article><small>THIS MONTH</small><b>{durationLabel(monthSeconds)}</b><span>Completed focus sessions</span></article></section>
    <div className="mu-study-layout">
      <section className="mu-study-panel"><div className="mu-study-panel-head"><div><span>YOUR TIMETABLE</span><h2>Study tasks</h2></div><div className="mu-study-tabs"><button className={view==="today"?"active":""} onClick={()=>setView("today")}>Today</button><button className={view==="week"?"active":""} onClick={()=>setView("week")}>Week</button><button className={view==="month"?"active":""} onClick={()=>setView("month")}>Month</button></div></div>
      {loading?<p className="mu-study-empty">Loading your saved timetable…</p>:visibleTasks.length?visibleTasks.map(t=><article className={"mu-study-task "+(t.status==="completed"?"done":"")} key={t.id}><button className="mu-study-check" onClick={()=>void completeTask(t)} aria-label={t.status==="completed"?"Mark pending":"Mark completed"}>{t.status==="completed"?"✓":""}</button><div className="mu-study-task-main"><b>{t.title}</b><span>{subjectName(t.subject_id)} · {t.task_type} · {t.target_minutes} min</span>{t.start_time&&<small>{t.start_time.slice(0,5)} – {t.end_time?.slice(0,5)} · {t.task_date}</small>}</div><div className="mu-study-task-actions"><button onClick={()=>editTask(t)}>Edit</button><button onClick={()=>void deleteTask(t.id)}>Delete</button></div></article>):<p className="mu-study-empty">No tasks in this view yet. Add your first study task.</p>}
      </section>
      <section className="mu-study-panel"><div className="mu-study-panel-head"><div><span>BUILD YOUR ROUTINE</span><h2>{editingId?"Edit task":"Add a study task"}</h2></div></div>
      <form className="mu-study-form" onSubmit={saveTask}><label>Task title<input required minLength={2} maxLength={140} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Mathematics practice"/></label><label>Subject<select value={form.subject_id} onChange={e=>setForm({...form,subject_id:e.target.value})}><option value="">Select subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name_en}</option>)}</select></label><div className="mu-study-form-row"><label>Date<input type="date" required value={form.task_date} onChange={e=>setForm({...form,task_date:e.target.value})}/></label><label>Target minutes<input type="number" min="1" max="1440" required value={form.target_minutes} onChange={e=>setForm({...form,target_minutes:e.target.value})}/></label></div><div className="mu-study-form-row"><label>Start time<input type="time" value={form.start_time} onChange={e=>setForm({...form,start_time:e.target.value})}/></label><label>End time<input type="time" value={form.end_time} onChange={e=>setForm({...form,end_time:e.target.value})}/></label></div><label>Task type<select value={form.task_type} onChange={e=>setForm({...form,task_type:e.target.value})}><option value="study">Study</option><option value="revision">Revision</option><option value="practice">Practice</option><option value="break">Break</option></select></label><label>Notes (optional)<textarea rows={2} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Topics to cover, chapters or reminders"/></label><div className="mu-study-form-actions"><button disabled={saving}>{saving?"Saving…":editingId?"Update task":"Save task"}</button>{editingId&&<button type="button" className="secondary" onClick={()=>{setEditingId(null);setForm(blank);}}>Cancel</button>}</div></form></section>
    </div>
    <section className="mu-study-panel mu-study-notes"><div className="mu-study-panel-head"><div><span>QUICK REVISION</span><h2>Study notes</h2></div></div><form className="mu-study-note-form" onSubmit={saveNote}><input required value={noteTitle} onChange={e=>setNoteTitle(e.target.value)} placeholder="Note title"/><select value={noteSubject} onChange={e=>setNoteSubject(e.target.value)}><option value="">General</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name_en}</option>)}</select><textarea value={noteContent} onChange={e=>setNoteContent(e.target.value)} placeholder="Write a formula, concept or revision note…"/><button disabled={saving}>Save note</button></form><div className="mu-study-note-list">{notes.map(n=><article key={n.id}><div><b>{n.title}</b><small>{subjectName(n.subject_id)} · Updated {new Date(n.updated_at).toLocaleDateString("en-IN")}</small><p>{n.content||"No note content."}</p></div><button onClick={()=>void deleteNote(n.id)}>Delete</button></article>)}{!notes.length&&<p className="mu-study-empty">Your saved revision notes will appear here.</p>}</div></section>
    <section className="mu-study-panel mu-study-subject-report"><div className="mu-study-panel-head"><div><span>SUBJECT-WISE REPORT</span><h2>Focused time by subject</h2></div></div>{subjectBreakdown.length?subjectBreakdown.map(item=><div className="mu-study-subject-row" key={item.id}><span>{subjectName(item.id==="general"?null:item.id)}</span><b>{durationLabel(item.seconds)}</b></div>):<p className="mu-study-empty">Complete a focus session with a subject selected to build your subject-wise report.</p>}</section>\n    <p className="mu-study-footnote">Your study records are private to your account. Timetable overlap is checked by the database using India Standard Time. Timer duration and timestamps are enforced by the database clock.</p>
  </main>;
}
