import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const { id } = params;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }
    return NextResponse.json({ invoice: data });
  } catch (err) {
    console.error("Get invoice error:", err);
    const message = err instanceof Error ? err.message : "Internal server error.";
    if (message.includes("Supabase config")) {
      return NextResponse.json({ error: "Server is not configured (missing Supabase env vars)." }, { status: 500 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
