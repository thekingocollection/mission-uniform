"use client";

import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Job={
 id:string;title:string;organization:string|null;department:string|null;description:string|null;official_url:string|null;official_source_url:string|null;notification_pdf_url:string|null;
 last_date:string|null;application_start_date:string|null;qualification:string|null;state:string;category:string;posts_count:number|null;age_min:number|null;age_max:number|null;age_relaxation:string|null;
 salary_min:number|null;salary_max:number|null;fee_general:number|null;fee_sc_st:number|null;fee_obc:number|null;vacancy_status:string;is_verified:boolean;is_published:boolean;published:boolean;verification_notes:string|null;category_eligibility:Record<string,any>;last_verified_at:string|null;created_at:string;
};
const blank={title:"",organization:"",department:"",description:"",official_url:"",official_source_url:"",notification_pdf_url:"",last_date:"",application_start_date:"",qualification:"",state:"Odisha",category:"Odisha Government Jobs",posts_count:"",age_min:"",age_max:"",age_relaxation:"",salary_min:"",salary_max:"",fee_general:"",fee_sc_st:"",fee_obc:"",vacancy_status:"unknown",is_verified:false,is_published:false,verification_notes:"",category_eligibility:"{}"};
const numberOrNull=(v:string)=>v.trim()===""?null:Number(v);
const httpsOrEmpty=(v:string)=>!v.trim()||/^https:\/\//i.test(v.trim());

export default function AdminJobAlerts(){
 const sb=useMemo(()=>supabaseBrowser(),[]);
 const [rows,setRows]=useState<Job[]>([]);
 const [form,setForm]=useState(blank);
 const [editing,setEditing]=useState<string|null>(null);
 const [search,setSearch]=useState("");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [updates,setUpdates]=useState<any[]>([]);
 const [updateForm,setUpdateForm]=useState({job_id:"",update_type:"notification",title:"",details:"",official_url:"",notification_pdf_url:"",is_verified:false,is_published:false});

 async function load(){
  if(!sb){setMessage("Supabase configuration missing.");setLoading(false);return;}
  setLoading(true);
  const [jobs,news]=await Promise.all([
   sb.from("job_alerts").select("*").order("created_at",{ascending:false}).limit(300),
   sb.from("job_updates").select("id,job_id,update_type,title,is_verified,is_published,created_at").order("created_at",{ascending:false}).limit(100)
  ]);
  if(jobs.error)setMessage(jobs.error.message);else setRows((jobs.data||[]) as Job[]);
  if(news.error)setMessage(news.error.message);else setUpdates(news.data||[]);
  setLoading(false);
 }
 useEffect(()=>{void load();},[sb]);
 function reset(){setEditing(null);setForm(blank);setMessage("");}
 function edit(job:Job){
  setEditing(job.id);
  setForm({title:job.title||"",organization:job.organization||"",department:job.department||"",description:job.description||"",official_url:job.official_url||"",official_source_url:job.official_source_url||"",notification_pdf_url:job.notification_pdf_url||"",last_date:job.last_date||"",application_start_date:job.application_start_date||"",qualification:job.qualification||"",state:job.state||"Odisha",category:job.category||"Odisha Government Jobs",posts_count:job.posts_count===null?"":String(job.posts_count),age_min:job.age_min===null?"":String(job.age_min),age_max:job.age_max===null?"":String(job.age_max),age_relaxation:job.age_relaxation||"",salary_min:job.salary_min===null?"":String(job.salary_min),salary_max:job.salary_max===null?"":String(job.salary_max),fee_general:job.fee_general===null?"":String(job.fee_general),fee_sc_st:job.fee_sc_st===null?"":String(job.fee_sc_st),fee_obc:job.fee_obc===null?"":String(job.fee_obc),vacancy_status:job.vacancy_status||"unknown",is_verified:!!job.is_verified,is_published:!!job.is_published,verification_notes:job.verification_notes||"",category_eligibility:JSON.stringify(job.category_eligibility||{},null,2)});
  setMessage("");window.scrollTo({top:0,behavior:"smooth"});
 }
 async function save(e:React.FormEvent){
  e.preventDefault();if(!sb||busy)return;
  if(!httpsOrEmpty(form.official_url)||!httpsOrEmpty(form.official_source_url)||!httpsOrEmpty(form.notification_pdf_url)){setMessage("Official links and notification PDF must use HTTPS.");return;}
  if(form.is_verified&&!form.official_source_url.trim()&&!form.official_url.trim()){setMessage("Add an official source URL before marking this vacancy verified.");return;}
  let categoryRules:Record<string,any>;try{categoryRules=JSON.parse(form.category_eligibility||"{}");if(!categoryRules||Array.isArray(categoryRules)||typeof categoryRules!=="object")throw new Error();}catch{setMessage("Category eligibility must be a valid JSON object.");return;}
  if(form.is_published&&!form.is_verified){setMessage("Verify the official source before publishing this vacancy.");return;}
  setBusy(true);setMessage("");
  const payload={
   title:form.title.trim(),organization:form.organization.trim()||null,department:form.department.trim()||null,description:form.description.trim()||null,
   official_url:form.official_url.trim()||null,official_source_url:form.official_source_url.trim()||null,notification_pdf_url:form.notification_pdf_url.trim()||null,
   last_date:form.last_date||null,application_start_date:form.application_start_date||null,qualification:form.qualification.trim()||null,state:form.state.trim()||"India",category:form.category,
   posts_count:numberOrNull(form.posts_count),age_min:numberOrNull(form.age_min),age_max:numberOrNull(form.age_max),age_relaxation:form.age_relaxation.trim()||null,
   salary_min:numberOrNull(form.salary_min),salary_max:numberOrNull(form.salary_max),fee_general:numberOrNull(form.fee_general),fee_sc_st:numberOrNull(form.fee_sc_st),fee_obc:numberOrNull(form.fee_obc),
   vacancy_status:form.vacancy_status,category_eligibility:categoryRules,is_verified:form.is_verified,is_published:form.is_published,published:form.is_published,
   verified_at:form.is_verified?new Date().toISOString():null,last_verified_at:form.is_verified?new Date().toISOString():null,verification_notes:form.verification_notes.trim()||null
  };
  const result=editing?await sb.from("job_alerts").update(payload).eq("id",editing).select("id").single():await sb.from("job_alerts").insert(payload).select("id").single();
  if(result.error)setMessage(result.error.message);
  else{
   const action=editing?(form.is_verified?"verified":"updated"):"created";
   const {data:{user:adminUser}}=await sb.auth.getUser();
   const history=await sb.from("job_verification_history").insert({job_id:result.data.id,performed_by:adminUser?.id||null,action,source_url:form.official_source_url.trim()||form.official_url.trim()||null,notes:form.verification_notes.trim()||null,snapshot:payload});
   if(history.error)setMessage("Vacancy saved, but verification history could not be written: "+history.error.message);
   else setMessage(editing?"Vacancy updated.":"Vacancy created.");
   reset();await load();
  }
  setBusy(false);
 }
 async function verify(job:Job,value:boolean){
  if(!sb)return;setBusy(true);setMessage("");
  const now=new Date().toISOString();
  const result=await sb.from("job_alerts").update({is_verified:value,verified_at:value?now:null,last_verified_at:value?now:job.last_verified_at}).eq("id",job.id);
  if(result.error)setMessage(result.error.message);
  else{const history=await sb.from("job_verification_history").insert({job_id:job.id,performed_by:adminUser?.id||null,action:value?"verified":"unverified",source_url:job.official_source_url||job.official_url,notes:value?"Admin marked the official source as verified.":"Verification revoked."});setMessage(history.error?"Status updated, history logging failed: "+history.error.message:value?"Vacancy marked verified.":"Verification revoked.");await load();}
  setBusy(false);
 }
 async function publish(job:Job,value:boolean){
  if(!sb)return;if(value&&!job.is_verified){setMessage("Verify the official source before publishing.");return;}
  setBusy(true);const {data:{user:adminUser}}=await sb.auth.getUser();const result=await sb.from("job_alerts").update({is_published:value,published:value}).eq("id",job.id);
  if(result.error)setMessage(result.error.message);else{await sb.from("job_verification_history").insert({job_id:job.id,performed_by:adminUser?.id||null,action:value?"published":"unpublished",source_url:job.official_source_url||job.official_url});setMessage(value?"Vacancy published to students.":"Vacancy unpublished.");await load();}
  setBusy(false);
 }
 async function remove(job:Job){if(!sb||!window.confirm("Delete this vacancy and its linked bookmarks/verification history?"))return;setBusy(true);const r=await sb.from("job_alerts").delete().eq("id",job.id);if(r.error)setMessage(r.error.message);else{setMessage("Vacancy deleted.");await load();}setBusy(false);}
 async function saveUpdate(e:React.FormEvent){
  e.preventDefault();if(!sb||busy)return;
  if(!httpsOrEmpty(updateForm.official_url)||!httpsOrEmpty(updateForm.notification_pdf_url)){setMessage("Update links must use HTTPS.");return;}
  setBusy(true);
  const {data:{user}}=await sb.auth.getUser();if(!user){setMessage("Admin session expired.");setBusy(false);return;}
  const r=await sb.from("job_updates").insert({...updateForm,job_id:updateForm.job_id||null,official_url:updateForm.official_url||null,notification_pdf_url:updateForm.notification_pdf_url||null,created_by:user.id,verified_by:updateForm.is_verified?user.id:null,verified_at:updateForm.is_verified?new Date().toISOString():null,published_at:updateForm.is_published?new Date().toISOString():null});
  if(r.error)setMessage(r.error.message);else{setMessage("Recruitment update saved.");setUpdateForm({job_id:"",update_type:"notification",title:"",details:"",official_url:"",notification_pdf_url:"",is_verified:false,is_published:false});await load();}
  setBusy(false);
 }
 async function toggleUpdate(item:any,field:"is_verified"|"is_published"){
  if(!sb)return;const next=!item[field];if(field==="is_published"&&next&&!item.is_verified){setMessage("Verify the update before publishing.");return;}
  const patch:any={[field]:next};if(field==="is_published")patch.published_at=next?new Date().toISOString():null;if(field==="is_verified")patch.verified_at=next?new Date().toISOString():null;
  const r=await sb.from("job_updates").update(patch).eq("id",item.id);if(r.error)setMessage(r.error.message);else await load();
 }
 const filtered=rows.filter(j=>[j.title,j.organization,j.department,j.category,j.state].join(" ").toLowerCase().includes(search.trim().toLowerCase()));

 return <div className="admin-job-alerts mu-job-admin">
  <div className="admin-page-heading"><div><span className="admin-kicker">OFFICIAL RECRUITMENT CONTROL</span><h1>Government Job Portal</h1><p>Create vacancies, verify official sources and publish student updates.</p></div><button className="admin-primary compact" onClick={reset}>＋ New Vacancy</button></div>
  {message&&<div className="admin-inline-message" role="status">{message}</div>}
  <section className="admin-panel"><div className="admin-panel-title"><div><h2>{editing?"Edit vacancy":"Add vacancy"}</h2><small>Only verified and published vacancies appear to students.</small></div></div>
   <form className="admin-form-grid" onSubmit={save}>
    <label>Job title *<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
    <label>Department<input value={form.department} onChange={e=>setForm({...form,department:e.target.value})}/></label>
    <label>Organization<input value={form.organization} onChange={e=>setForm({...form,organization:e.target.value})}/></label>
    <label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["Odisha Government Jobs","Odisha Police","OSSC","OSSSC","OPSC","SSC","Railway","CRPF","BSF","Indian Army","Indian Navy","Banking","Teaching","Central Government","State Government"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>State<input value={form.state} onChange={e=>setForm({...form,state:e.target.value})}/></label>
    <label>Number of posts<input type="number" min="0" value={form.posts_count} onChange={e=>setForm({...form,posts_count:e.target.value})}/></label>
    <label>Qualification<input value={form.qualification} onChange={e=>setForm({...form,qualification:e.target.value})} placeholder="10th / 12th / Graduate / ITI"/></label>
    <label>Vacancy status<select value={form.vacancy_status} onChange={e=>setForm({...form,vacancy_status:e.target.value})}>{["announced","coming_soon","open","closed","result_declared","unknown"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Application start date<input type="date" value={form.application_start_date} onChange={e=>setForm({...form,application_start_date:e.target.value})}/></label>
    <label>Last application date<input type="date" value={form.last_date} onChange={e=>setForm({...form,last_date:e.target.value})}/></label>
    <label>Minimum age<input type="number" min="14" max="100" value={form.age_min} onChange={e=>setForm({...form,age_min:e.target.value})}/></label>
    <label>Maximum age<input type="number" min="14" max="100" value={form.age_max} onChange={e=>setForm({...form,age_max:e.target.value})}/></label>
    <label className="wide">Age relaxation<input value={form.age_relaxation} onChange={e=>setForm({...form,age_relaxation:e.target.value})} placeholder="As per official notification"/></label>
    <label>Minimum salary (₹)<input type="number" min="0" step="0.01" value={form.salary_min} onChange={e=>setForm({...form,salary_min:e.target.value})}/></label>
    <label>Maximum salary (₹)<input type="number" min="0" step="0.01" value={form.salary_max} onChange={e=>setForm({...form,salary_max:e.target.value})}/></label>
    <label>General fee (₹)<input type="number" min="0" step="0.01" value={form.fee_general} onChange={e=>setForm({...form,fee_general:e.target.value})}/></label>
    <label>SC/ST fee (₹)<input type="number" min="0" step="0.01" value={form.fee_sc_st} onChange={e=>setForm({...form,fee_sc_st:e.target.value})}/></label>
    <label>OBC fee (₹)<input type="number" min="0" step="0.01" value={form.fee_obc} onChange={e=>setForm({...form,fee_obc:e.target.value})}/></label>
    <label>Official apply URL (HTTPS)<input type="url" value={form.official_url} onChange={e=>setForm({...form,official_url:e.target.value})}/></label>
    <label>Official source URL (HTTPS)<input type="url" value={form.official_source_url} onChange={e=>setForm({...form,official_source_url:e.target.value})}/></label>
    <label className="wide">Notification PDF URL (HTTPS)<input type="url" value={form.notification_pdf_url} onChange={e=>setForm({...form,notification_pdf_url:e.target.value})}/></label>
    <label className="wide">Category-wise eligibility JSON<textarea rows={5} value={form.category_eligibility} onChange={e=>setForm({...form,category_eligibility:e.target.value})} placeholder={'{"SC":{"age_relaxation_years":5,"fee":0,"notes":"As per notification"},"ST":{"age_relaxation_years":5}}'}/></label>
    <label className="wide">Details / official eligibility notes<textarea rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
    <label className="wide">Verification notes<textarea rows={2} value={form.verification_notes} onChange={e=>setForm({...form,verification_notes:e.target.value})} placeholder="Source checked, notification date, relevant page…"/></label>
    <label className="wide admin-job-publish"><input type="checkbox" checked={form.is_verified} onChange={e=>setForm({...form,is_verified:e.target.checked})}/> I checked the official notification and source details</label>
    <label className="wide admin-job-publish"><input type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})}/> Publish for all students (requires verification)</label>
    <div className="wide admin-form-actions"><button className="admin-primary" disabled={busy}>{busy?"Saving…":editing?"Save vacancy":"Create vacancy"}</button><button type="button" className="admin-ghost" onClick={reset}>Reset</button></div>
   </form>
  </section>
  <section className="admin-panel"><div className="admin-panel-title"><div><h2>Vacancy records</h2><small>{rows.length} total · verified {rows.filter(x=>x.is_verified).length} · published {rows.filter(x=>x.is_published).length}</small></div><button className="admin-ghost" onClick={()=>void load()} disabled={loading}>↻ Refresh</button></div>
   <input className="admin-job-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search title, department, category or state…"/>
   {loading?<p className="admin-muted">Loading…</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Vacancy</th><th>Deadline</th><th>Verification</th><th>Publication</th><th>Actions</th></tr></thead><tbody>{filtered.map(job=><tr key={job.id}><td><b>{job.title}</b><small>{job.department||job.organization||job.category}</small></td><td>{job.last_date||"Not set"}</td><td>{job.is_verified?"Verified":"Unverified"}</td><td>{job.is_published?"Published":"Draft"}</td><td className="admin-actions"><button onClick={()=>edit(job)}>Edit</button><button disabled={busy} onClick={()=>void verify(job,!job.is_verified)}>{job.is_verified?"Revoke verify":"Verify"}</button><button disabled={busy||(!job.is_verified&&!job.is_published)} onClick={()=>void publish(job,!job.is_published)}>{job.is_published?"Unpublish":"Publish"}</button><button className="danger" disabled={busy} onClick={()=>void remove(job)}>Delete</button></td></tr>)}</tbody></table></div>}
  </section>
  <section className="admin-panel"><div className="admin-panel-title"><div><h2>Admit cards, results & notices</h2><small>Publish verified recruitment updates for students.</small></div></div>
   <form className="admin-form-grid" onSubmit={saveUpdate}>
    <label>Linked vacancy<select value={updateForm.job_id} onChange={e=>setUpdateForm({...updateForm,job_id:e.target.value})}><option value="">General update</option>{rows.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
    <label>Update type<select value={updateForm.update_type} onChange={e=>setUpdateForm({...updateForm,update_type:e.target.value})}>{["notification","admit_card","result","correction","exam_date","other"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="wide">Update title *<input required value={updateForm.title} onChange={e=>setUpdateForm({...updateForm,title:e.target.value})}/></label>
    <label className="wide">Details<textarea rows={3} value={updateForm.details} onChange={e=>setUpdateForm({...updateForm,details:e.target.value})}/></label>
    <label>Official URL (HTTPS)<input type="url" value={updateForm.official_url} onChange={e=>setUpdateForm({...updateForm,official_url:e.target.value})}/></label>
    <label>Notification PDF URL (HTTPS)<input type="url" value={updateForm.notification_pdf_url} onChange={e=>setUpdateForm({...updateForm,notification_pdf_url:e.target.value})}/></label>
    <label className="wide admin-job-publish"><input type="checkbox" checked={updateForm.is_verified} onChange={e=>setUpdateForm({...updateForm,is_verified:e.target.checked})}/> Verified against official source</label>
    <label className="wide admin-job-publish"><input type="checkbox" checked={updateForm.is_published} onChange={e=>setUpdateForm({...updateForm,is_published:e.target.checked})}/> Publish update</label>
    <div className="wide admin-form-actions"><button className="admin-primary" disabled={busy||!updateForm.is_verified&&updateForm.is_published}>Save update</button></div>
   </form>
   <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Update</th><th>Type</th><th>Verified</th><th>Published</th><th>Actions</th></tr></thead><tbody>{updates.map(item=><tr key={item.id}><td>{item.title}</td><td>{item.update_type}</td><td>{item.is_verified?"Yes":"No"}</td><td>{item.is_published?"Yes":"No"}</td><td className="admin-actions"><button onClick={()=>void toggleUpdate(item,"is_verified")}>{item.is_verified?"Unverify":"Verify"}</button><button onClick={()=>void toggleUpdate(item,"is_published")}>{item.is_published?"Unpublish":"Publish"}</button></td></tr>)}</tbody></table></div>
  </section>
 </div>;
}
