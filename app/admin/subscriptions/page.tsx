"use client";

import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Subscription={id:string;user_id:string;plan_code:string;amount_paise:number;status:string;started_at:string;expires_at:string;payment_id:string};
type Payment={id:string;user_id:string;razorpay_order_id:string;razorpay_payment_id:string|null;amount_paise:number;status:string;paid_at:string|null;refunded_at:string|null;created_at:string;failure_reason:string|null};
type Trial={user_id:string;started_at:string;expires_at:string};
const stamp=(v:string|null)=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";

export default function AdminSubscriptions(){
 const sb=useMemo(()=>supabaseBrowser(),[]);
 const [subscriptions,setSubscriptions]=useState<Subscription[]>([]);
 const [payments,setPayments]=useState<Payment[]>([]);
 const [trials,setTrials]=useState<Trial[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 async function load(){
  if(!sb)return;
  setLoading(true);setError("");
  const [s,p,t]=await Promise.all([
   sb.from("platform_subscriptions").select("*").order("created_at",{ascending:false}).limit(500),
   sb.from("platform_payments").select("*").order("created_at",{ascending:false}).limit(500),
   sb.from("student_premium_trials").select("user_id,started_at,expires_at").order("started_at",{ascending:false}).limit(500)
  ]);
  if(s.error||p.error||t.error)setError(s.error?.message||p.error?.message||t.error?.message||"Unable to load membership records.");
  setSubscriptions((s.data||[]) as Subscription[]);setPayments((p.data||[]) as Payment[]);setTrials((t.data||[]) as Trial[]);setLoading(false);
 }
 useEffect(()=>{void load();},[sb]);
 const active=subscriptions.filter(s=>s.status==="active"&&new Date(s.expires_at).getTime()>Date.now()).length;
 const revenue=payments.filter(p=>p.status==="captured").reduce((n,p)=>n+p.amount_paise,0);
 return <main className="mu-admin-memberships">
  <div className="admin-page-heading"><div><span className="admin-kicker">PREMIUM CONTROL</span><h1>Subscriptions & Payments</h1><p>Read-only membership, trial and payment records. Payment status is updated only by verified Razorpay flows.</p></div><button className="admin-ghost" onClick={()=>void load()} disabled={loading}>↻ Refresh</button></div>
  {error&&<p className="admin-inline-message" role="alert">{error}</p>}
  <section className="admin-stat-grid"><article className="admin-stat-card"><small>ACTIVE PREMIUM</small><b>{loading?"—":active}</b></article><article className="admin-stat-card"><small>PAID TRANSACTIONS</small><b>{loading?"—":payments.filter(p=>p.status==="captured").length}</b></article><article className="admin-stat-card"><small>PREMIUM REVENUE</small><b>{loading?"—":"₹"+(revenue/100).toLocaleString("en-IN")}</b></article><article className="admin-stat-card"><small>TRIALS ACTIVATED</small><b>{loading?"—":trials.length}</b></article></section>
  <section className="admin-panel"><div className="admin-panel-title"><div><h2>Paid subscriptions</h2><small>₹29 · 90 days · no recurring billing</small></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student ID</th><th>Plan</th><th>Activated</th><th>Expiry</th><th>Status</th><th>Payment ID</th></tr></thead><tbody>{subscriptions.map(s=><tr key={s.id}><td><small>{s.user_id}</small></td><td>Premium 90 days · ₹{(s.amount_paise/100).toFixed(2)}</td><td>{stamp(s.started_at)}</td><td>{stamp(s.expires_at)}</td><td>{s.status==="active"&&new Date(s.expires_at).getTime()<Date.now()?"Expired":s.status}</td><td><small>{s.payment_id}</small></td></tr>)}{!loading&&!subscriptions.length&&<tr><td colSpan={6}>No Premium subscriptions yet.</td></tr>}</tbody></table></div></section>
  <section className="admin-panel"><div className="admin-panel-title"><div><h2>One-time free trials</h2><small>Each student account can activate one 180-minute trial.</small></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student ID</th><th>Started</th><th>Expiry</th><th>Status</th></tr></thead><tbody>{trials.map(t=><tr key={t.user_id}><td><small>{t.user_id}</small></td><td>{stamp(t.started_at)}</td><td>{stamp(t.expires_at)}</td><td>{new Date(t.expires_at).getTime()>Date.now()?"Active":"Expired / Used"}</td></tr>)}{!loading&&!trials.length&&<tr><td colSpan={4}>No trial activations yet.</td></tr>}</tbody></table></div></section>
  <section className="admin-panel"><div className="admin-panel-title"><div><h2>Payment records</h2><small>Includes created, captured, failed and refunded transactions.</small></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student ID</th><th>Order ID</th><th>Payment ID</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td><small>{p.user_id}</small></td><td><small>{p.razorpay_order_id}</small></td><td><small>{p.razorpay_payment_id||"—"}</small></td><td>₹{(p.amount_paise/100).toFixed(2)}</td><td>{p.status}{p.failure_reason?" · "+p.failure_reason:""}</td><td>{stamp(p.paid_at||p.created_at)}</td></tr>)}{!loading&&!payments.length&&<tr><td colSpan={6}>No payment records yet.</td></tr>}</tbody></table></div></section>
 </main>;
}
