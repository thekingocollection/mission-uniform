"use client";

import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Job={
 id:string;title:string;organization:string|null;department:string|null;description:string|null;
 official_url:string|null;official_source_url:string|null;notification_pdf_url:string|null;
 last_date:string|null;application_start_date:string|null;qualification:string|null;
 state:string;category:string;posts_count:number|null;age_min:number|null;age_max:number|null;
 age_relaxation:string|null;salary_min:number|null;salary_max:number|null;fee_general:number|null;
 fee_sc_st:number|null;fee_obc:number|null;vacancy_status:string;last_verified_at:string|null;
};
type Update={id:string;job_id:string|null;update_type:string;title:string;details:string|null;official_url:string|null;notification_pdf_url:string|null;published_at:string|null;created_at:string};
const dateText=(v:string|null)=>v?new Date(v.length===10?v+"T00:00:00+05:30":v).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"Not announced";
const rupees=(v:number|null)=>v===null||v===undefined?"Not specified":"₹"+Number(v).toLocaleString("en-IN");
const expired=(v:string|null)=>!!v&&new Date(v+"T23:59:59+05:30").getTime()<Date.now();

export default function Jobs(){
 const [jobs,setJobs]=useState<Job[]>([]);
 const [updates,setUpdates]=useState<Update[]>([]);
 const [bookmarks,setBookmarks]=useState<string[]>([]);
 const [search,setSearch]=useState("");
 const [category,setCategory]=useState("all");
 const [state,setState]=useState("all");
 const [qualification,setQualification]=useState("all");
 const [bookmarkedOnly,setBookmarkedOnly]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState<string|null>(null);
 const [age,setAge]=useState("");
 const [studentQualification,setStudentQualification]=useState("");
 const [studentCategory,setStudentCategory]=useState("General");
 const [eligibilityJob,setEligibilityJob]=useState<string|null>(null);

 async function load(){
  setLoading(true);setError("");
  try{
   const response=await fetch("/api/job-alerts",{cache:"no-store"});const body=await response.json();
   if(!response.ok)throw new Error(body.error||"Verified job alerts could not be loaded.");
   setJobs(body.jobs||[]);
   const sb=supabaseBrowser();
   if(sb){
    const [{data:{user}},{data:updatesData,error:updatesError}]=await Promise.all([
     sb.auth.getUser(),
     sb.from("job_updates").select("id,job_id,update_type,title,details,official_url,notification_pdf_url,published_at,created_at").eq("is_verified",true).eq("is_published",true).order("created_at",{ascending:false}).limit(30)
    ]);
    if(updatesError)throw updatesError;
    setUpdates((updatesData||[]) as Update[]);
    if(user){const {data:marks,error:markError}=await sb.from("job_bookmarks").select("job_id").eq("user_id",user.id);if(markError)throw markError;setBookmarks((marks||[]).map(x=>x.job_id));}
   }
  }catch(e){setError(e instanceof Error?e.message:"Unable to load jobs.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);

 const categories=useMemo(()=>[...new Set(jobs.map(j=>j.category).filter(Boolean))].sort(),[jobs]);
 const states=useMemo(()=>[...new Set(jobs.map(j=>j.state).filter(Boolean))].sort(),[jobs]);
 const visible=useMemo(()=>jobs.filter(j=>{
  const text=[j.title,j.organization,j.department,j.description,j.qualification,j.category,j.state].join(" ").toLowerCase();
  return text.includes(search.trim().toLowerCase())&&(category==="all"||j.category===category)&&(state==="all"||j.state===state)&&(qualification==="all"||String(j.qualification||"").toLowerCase().includes(qualification.toLowerCase()))&&(!bookmarkedOnly||bookmarks.includes(j.id));
 }),[jobs,search,category,state,qualification,bookmarkedOnly,bookmarks]);
 const openCount=jobs.filter(j=>!expired(j.last_date)&&j.vacancy_status!=="closed").length;

 async function toggleBookmark(jobId:string){
  const sb=supabaseBrowser();if(!sb){setMessage("Please sign in to save bookmarks.");return;}
  setBusy(jobId);setMessage("");setError("");
  try{const {data:{user}}=await sb.auth.getUser();if(!user)throw new Error("Please sign in to bookmark vacancies.");
   if(bookmarks.includes(jobId)){const r=await sb.from("job_bookmarks").delete().eq("user_id",user.id).eq("job_id",jobId);if(r.error)throw r.error;setBookmarks(v=>v.filter(x=>x!==jobId));setMessage("Bookmark removed.");}
   else{const r=await sb.from("job_bookmarks").insert({user_id:user.id,job_id:jobId});if(r.error)throw r.error;setBookmarks(v=>[...v,jobId]);setMessage("Vacancy saved to bookmarks.");}
  }catch(e){setError(e instanceof Error?e.message:"Could not update bookmark.");}finally{setBusy(null);}
 }
 function eligibility(job:Job){
  const years=Number(age);if(!age||!Number.isInteger(years)||years<14||years>100)return "Enter your age above to check the published age range.";
  const rule=job.category_eligibility?.[studentCategory]||{};
  const minimum=rule.min_age??job.age_min;
  const maximum=rule.max_age??(job.age_max===null?null:job.age_max+Number(rule.age_relaxation_years||0));
  if(minimum!==null&&minimum!==undefined&&years<minimum)return "Age is below the published minimum for "+studentCategory+".";
  if(maximum!==null&&maximum!==undefined&&years>maximum)return "Age is above the published maximum for "+studentCategory+". Check the official notice for any additional conditions.";
  const required=rule.qualification||job.qualification;
  const note=rule.notes?" Category note: "+rule.notes:"";
  if(!required)return "Age range appears to match. Qualification is not specified in this record; verify the official notice."+note;
  if(!studentQualification.trim())return "Age range appears to match. Enter your qualification and compare it with the official requirement: "+required+"."+note;
  return "Age range appears to match. Required qualification: "+required+". Your qualification has not been automatically certified; verify exact equivalence in the official notice."+note;
 }

 return <main className="content-wrap mu-jobs-page mu-jobs-v2">
  <header className="mu-jobs-hero"><span className="mu-jobs-kicker">MISSION UNIFORM OP · RECRUITMENT DESK</span><h1>Government Job Portal</h1><p>Verified government recruitment notices, official documents, deadlines and application links. Free for every student.</p><div className="mu-jobs-stats"><span><b>{jobs.length}</b> Verified vacancies</span><span><b>{openCount}</b> Current opportunities</span><span><b>{bookmarks.length}</b> Saved jobs</span></div></header>
  <section className="mu-jobs-toolbar mu-jobs-toolbar-v2"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search job, department or qualification…" aria-label="Search vacancies"/><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{categories.map(x=><option key={x}>{x}</option>)}</select><select value={state} onChange={e=>setState(e.target.value)}><option value="all">All states</option>{states.map(x=><option key={x}>{x}</option>)}</select><select value={qualification} onChange={e=>setQualification(e.target.value)}><option value="all">Any qualification</option>{["10th","12th","Graduate","Diploma","ITI","Post Graduate"].map(x=><option key={x}>{x}</option>)}</select><button type="button" className={bookmarkedOnly?"active":""} onClick={()=>setBookmarkedOnly(v=>!v)}>☆ Bookmarked</button><button type="button" className="mu-jobs-refresh" onClick={()=>void load()} disabled={loading}>↻ Refresh</button></section>
  {error&&<div className="mu-jobs-message" role="alert">{error}</div>}{message&&<div className="mu-jobs-message" role="status">{message}</div>}
  <section className="mu-jobs-eligibility"><div><span>PRELIMINARY ELIGIBILITY CHECK</span><h2>Check your age range</h2><p>This is only a screening aid. The official recruitment notice is final.</p></div><label>Your age<input type="number" min="14" max="100" value={age} onChange={e=>setAge(e.target.value)} placeholder="e.g. 22"/></label><label>Category<select value={studentCategory} onChange={e=>setStudentCategory(e.target.value)}><option>General</option><option>SC</option><option>ST</option><option>OBC</option><option>EWS</option></select></label><label>Your qualification<input value={studentQualification} onChange={e=>setStudentQualification(e.target.value)} placeholder="e.g. 12th pass"/></label></section>
  <section className="mu-jobs-updates"><div className="mu-jobs-subhead"><div><span>OFFICIAL UPDATES</span><h2>Admit cards & results</h2></div></div>{updates.length?updates.slice(0,6).map(u=><article key={u.id}><span>{u.update_type.replace("_"," ").toUpperCase()}</span><div><b>{u.title}</b><small>{u.details||"Official recruitment update"} · {dateText(u.published_at||u.created_at)}</small></div>{u.notification_pdf_url&&<a href={u.notification_pdf_url} target="_blank" rel="noopener noreferrer">PDF ↗</a>}{u.official_url&&<a href={u.official_url} target="_blank" rel="noopener noreferrer">Official link ↗</a>}</article>):<p>No verified admit-card or result updates are published currently.</p>}</section>
  <div className="mu-jobs-subhead"><div><span>VERIFIED RECRUITMENT</span><h2>Available vacancies</h2></div><small>{visible.length} results</small></div>
  {loading?<div className="mu-jobs-empty">Loading verified vacancies…</div>:visible.length===0?<div className="mu-jobs-empty"><b>No matching verified vacancies.</b><p>Try clearing filters or check again later.</p></div>:<section className="mu-jobs-list">{visible.map(job=><article className="mu-job-card mu-job-card-v2" key={job.id}>
   <div className="mu-job-card-top"><span className="mu-job-status open">✓ OFFICIALLY VERIFIED</span><span className="mu-job-deadline">Last date: <b>{dateText(job.last_date)}</b></span></div>
   <h2>{job.title}</h2><p className="mu-job-org">{job.department||job.organization||"Department not specified"} · {job.state} · {job.category}</p>
   <p className="mu-job-description">{job.description||"See the official notification for complete details."}</p>
   <div className="mu-job-facts"><span><small>POSTS</small><b>{job.posts_count??"Not confirmed"}</b></span><span><small>QUALIFICATION</small><b>{job.qualification||"See notice"}</b></span><span><small>AGE</small><b>{job.age_min??"—"} – {job.age_max??"—"} years</b></span><span><small>SALARY</small><b>{job.salary_min!==null||job.salary_max!==null?rupees(job.salary_min)+" – "+rupees(job.salary_max):"See notice"}</b></span><span><small>APPLICATION FEE</small><b>Gen {rupees(job.fee_general)} · SC/ST {rupees(job.fee_sc_st)} · OBC {rupees(job.fee_obc)}</b></span><span><small>APPLICATION WINDOW</small><b>{dateText(job.application_start_date)} – {dateText(job.last_date)}</b></span></div>
   {job.age_relaxation&&<p className="mu-job-description"><b>Age relaxation:</b> {job.age_relaxation}</p>}
   {eligibilityJob===job.id&&<p className="mu-job-eligibility-result">{eligibility(job)}</p>}
   <div className="mu-job-card-bottom"><span>Last verified: {dateText(job.last_verified_at)}</span><div><button type="button" onClick={()=>setEligibilityJob(v=>v===job.id?null:job.id)}>Check eligibility</button><button type="button" onClick={()=>void toggleBookmark(job.id)} disabled={busy===job.id}>{busy===job.id?"Saving…":bookmarks.includes(job.id)?"★ Saved":"☆ Save job"}</button>{job.notification_pdf_url&&<a href={job.notification_pdf_url} target="_blank" rel="noopener noreferrer">Notification PDF ↗</a>}{(job.official_source_url||job.official_url)&&<a href={job.official_source_url||job.official_url||"#"} target="_blank" rel="noopener noreferrer">Official source / Apply ↗</a>}</div></div>
  </article>)}</section>}
  <p className="mu-jobs-disclaimer">Job information is published only after admin verification. Eligibility guidance is preliminary. Always read the latest official notification for post count, age relaxation, category rules, fees, salary and deadlines before applying.</p>
 </main>;
}
