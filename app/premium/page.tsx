"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

declare global { interface Window { Razorpay?: new (options:any)=>{open:()=>void}; } }
type Status={
 is_premium:boolean;premium_source:"trial"|"subscription"|null;premium_expires_at:string|null;
 trial_used:boolean;trial_available:boolean;trial_started_at:string|null;trial_expires_at:string|null;
 plan:{code:string;price_paise:number;duration_days:number};
 payment_history:{id:string;razorpay_order_id:string;razorpay_payment_id:string|null;amount_paise:number;currency:string;status:string;paid_at:string|null;refunded_at:string|null;created_at:string;failure_reason:string|null}[];
};
const dateTime=(value:string|null)=>value?new Date(value).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
function remaining(value:string|null){if(!value)return "—";const ms=Math.max(0,new Date(value).getTime()-Date.now());const total=Math.floor(ms/1000);const h=Math.floor(total/3600),m=Math.floor(total%3600/60),s=total%60;return [h,m,s].map(x=>String(x).padStart(2,"0")).join(":");}

export default function PremiumPage(){
 const [status,setStatus]=useState<Status|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [razorpayReady,setRazorpayReady]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [clock,setClock]=useState(Date.now());
 async function token(){const sb=supabaseBrowser();if(!sb)throw new Error("Supabase is unavailable.");const {data:{session}}=await sb.auth.getSession();if(!session)throw new Error("Please sign in again.");return session.access_token;}
 async function load(){
  const access=await token();const response=await fetch("/api/premium/status",{headers:{Authorization:"Bearer "+access},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load membership.");setStatus(data);
 }
 useEffect(()=>{let live=true;(async()=>{try{await load();}catch(e){if(live)setError(e instanceof Error?e.message:"Could not load membership.");}finally{if(live)setLoading(false);}})();const timer=setInterval(()=>setClock(Date.now()),1000);return()=>{live=false;clearInterval(timer);};},[]);
 void clock;
 async function activateTrial(){
  setBusy(true);setError("");setMessage("");
  try{const access=await token();const response=await fetch("/api/premium/trial/activate",{method:"POST",headers:{Authorization:"Bearer "+access}});const data=await response.json();if(!response.ok)throw new Error(data.error||"Trial activation failed.");setMessage(data.activated?"Your one-time 3-hour Premium trial is now active.":"This account has already used its one-time trial.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Trial activation failed.");}finally{setBusy(false);}
 }
 async function pay(){
  setBusy(true);setError("");setMessage("");
  try{
   if(!razorpayReady||!window.Razorpay)throw new Error("Secure Razorpay checkout is still loading. Please try again.");
   const access=await token();const response=await fetch("/api/premium/payment/order",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:"{}"});const order=await response.json();if(!response.ok)throw new Error(order.error||"Could not start payment.");
   const checkout=new window.Razorpay({
    key:order.key_id,amount:order.amount,currency:order.currency,name:order.name,description:order.description,order_id:order.order_id,
    theme:{color:"#C9A227"},
    handler:async(paymentResponse:any)=>{
     try{setBusy(true);const verify=await fetch("/api/premium/payment/verify",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify(paymentResponse)});const result=await verify.json();if(!verify.ok)throw new Error(result.error||"Payment verification failed.");setMessage("Payment verified. Premium is active for 90 days.");await load();}
     catch(e){setError(e instanceof Error?e.message:"Payment verification failed. If money was deducted, contact support.");}
     finally{setBusy(false);}
    },
    modal:{ondismiss:()=>{setBusy(false);setMessage("Payment window closed. No membership was activated unless payment is verified.");}}
   });
   checkout.open();
  }catch(e){setError(e instanceof Error?e.message:"Unable to start payment.");setBusy(false);}
 }
 const active=status?.is_premium;
 return <main className="mu-premium-page">
  <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onLoad={()=>setRazorpayReady(true)} onError={()=>setError("Razorpay checkout could not load. Check your connection and retry.")}/>
  <header className="mu-premium-hero"><span>MISSION UNIFORM · MEMBERSHIP</span><h1>Prepare without limits.</h1><p>Choose when to activate your free trial, or unlock the full Premium question bank and test series.</p><div className="mu-premium-hero-tag">GOVERNMENT JOB UPDATES REMAIN FREE FOR EVERYONE</div></header>
  {error&&<p className="mu-premium-alert error" role="alert">{error}</p>}{message&&<p className="mu-premium-alert" role="status">{message}</p>}
  <section className="mu-premium-status">
   <div><span>YOUR MEMBERSHIP</span><h2>{loading?"Checking…":active?"Premium Active":"Free Plan"}</h2><p>{status?.premium_source==="trial"?"You are using your one-time free trial.":status?.premium_source==="subscription"?"Your paid 90-day Premium membership is active.":"Your saved study, fitness and government job features remain available."}</p></div>
   {status?.is_premium&&<div className="mu-premium-countdown"><small>ACCESS EXPIRES</small><b>{remaining(status.premium_expires_at)}</b><span>{dateTime(status.premium_expires_at)}</span></div>}
  </section>
  <section className="mu-premium-plans">
   <article className="mu-premium-plan"><span className="mu-premium-plan-label">FREE FOREVER</span><h2>Free Plan</h2><div className="mu-premium-price">₹0 <small>/ permanent</small></div><ul><li>Government job updates and official notices</li><li>Study Planner and study reports</li><li>Basic fitness and running tracker</li><li>2 successful mock-test submissions per India day</li><li>Basic results and explanations</li></ul><span className="mu-premium-included">Always available</span></article>
   <article className="mu-premium-plan featured"><span className="mu-premium-plan-label">FULL PREPARATION</span><h2>Premium</h2><div className="mu-premium-price">₹29 <small>/ 90 days</small></div><ul><li>Everything in Free</li><li>Full question bank and advanced mock tests</li><li>All available exam test series</li><li>Previous-year papers</li><li>Detailed performance and weak-topic analysis</li><li>Unlimited mock-test submissions while active</li></ul><button disabled={busy||loading||!!(status?.premium_source==="subscription")} onClick={()=>void pay()}>{busy?"Please wait…":status?.premium_source==="subscription"?"Already subscribed":"Pay ₹29 securely"}</button><small>No auto-renewal. One-time payment for 90 days.</small></article>
  </section>
  <section className="mu-premium-trial"><div><span>ONE-TIME STUDENT BENEFIT</span><h2>Try Premium free for 3 hours</h2><p>Your trial starts only when you press Activate. It cannot be restarted, including after clearing browser data or signing out. Your saved study and fitness data remain yours after it expires.</p>{status?.trial_used&&<small>Trial already used · Started {dateTime(status.trial_started_at)} · Expired {dateTime(status.trial_expires_at)}</small>}</div>{status?.premium_source==="trial"?<div className="mu-premium-countdown"><small>TRIAL TIME LEFT</small><b>{remaining(status.trial_expires_at)}</b></div>:status?.premium_source==="subscription"?<span className="mu-premium-used">Available after paid membership ends</span>:status?.trial_available?<button disabled={busy||loading} onClick={()=>void activateTrial()}>{busy?"Activating…":"Activate 3-hour free trial"}</button>:<span className="mu-premium-used">One-time trial used</span>}</section>
  <section className="mu-premium-payments"><div><span>ACCOUNT HISTORY</span><h2>Payment history</h2></div>{loading?<p>Loading…</p>:status?.payment_history?.length?<div className="mu-premium-table-wrap"><table><thead><tr><th>Date</th><th>Order / Payment</th><th>Amount</th><th>Status</th></tr></thead><tbody>{status.payment_history.map(p=><tr key={p.id}><td>{dateTime(p.paid_at||p.created_at)}</td><td><small>{p.razorpay_order_id}</small><small>{p.razorpay_payment_id||"Payment ID pending"}</small></td><td>₹{(p.amount_paise/100).toFixed(2)}</td><td>{p.status}</td></tr>)}</tbody></table></div>:<p>No Premium payments recorded yet.</p>}</section>
  <p className="mu-premium-footnote">Payments are processed by Razorpay. Premium activates only after server-side signature and payment-status verification. Refunds and failures are reflected in account history. No recurring charges are created.</p>
 </main>;
}
