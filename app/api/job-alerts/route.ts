import { NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const db = getServiceSupabase();
    const { data, error } = await db
      .from("job_alerts")
      .select("id,title,organization,department,description,official_url,official_source_url,notification_pdf_url,last_date,application_start_date,qualification,state,category,posts_count,age_min,age_max,age_relaxation,salary_min,salary_max,fee_general,fee_sc_st,fee_obc,vacancy_status,category_eligibility,last_verified_at")
      .eq("is_published", true)
      .eq("is_verified", true)
      .order("last_date", { ascending: true, nullsFirst: false })
      .limit(300);
    if (error) throw error;
    return NextResponse.json(
      { jobs: data || [] },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch (error: any) {
    console.error("JOB_ALERTS_LIST_ERROR", error);
    return NextResponse.json(
      { error: error.message || "Unable to load verified job alerts." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
