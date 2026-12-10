import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import PayInvoice from "@/components/PayInvoice";
import type { Invoice } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: { id: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("invoices")
      .select("freelancer_name, amount_fiat, currency, description, status")
      .eq("id", params.id)
      .single();
    if (!data) return { title: "Invoice not found — Solana Invoice" };
    const title =
      data.status === "paid"
        ? `Paid invoice from ${data.freelancer_name} — Solana Invoice`
        : `Invoice from ${data.freelancer_name} — Solana Invoice`;
    return {
      title,
      description: `${data.amount_fiat} ${data.currency} — ${data.description || "Invoice"}`,
    };
  } catch {
    return { title: "Invoice — Solana Invoice" };
  }
}

export default async function PayPage({ params }: Props) {
  const { id } = params;

  let invoice: Invoice | null = null;
  let configError = false;
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .single();
    if (!error && data) invoice = data as Invoice;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Supabase config") || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
      configError = true;
    }
  }

  if (!invoice) {
    if (configError) {
      return (
        <div className="mx-auto max-w-2xl py-10">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h1 className="text-lg font-semibold text-amber-900 mb-2">Setup required</h1>
            <p className="text-sm text-amber-800">
              Supabase is not configured. Copy <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code>, set your Supabase and CoinGecko keys,
              then run the SQL in <code className="font-mono">supabase/migration.sql</code>.
            </p>
          </div>
        </div>
      );
    }
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PayInvoice initialInvoice={invoice} />
    </div>
  );
}
