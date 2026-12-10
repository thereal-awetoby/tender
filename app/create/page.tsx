import type { Metadata } from "next";
import CreateInvoiceForm from "@/components/CreateInvoiceForm";

export const metadata: Metadata = {
  title: "Create an invoice — Solana Invoice",
  description: "Create a crypto invoice in USD, NGN, EUR, or GBP and get paid in any Solana token.",
};

export default function CreatePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-brand mb-2">New invoice</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
          Create an invoice
        </h1>
        <p className="mt-2 text-sm sm:text-base text-muted leading-relaxed">
          Set your amount in your local currency. We&apos;ll lock the USD value at the live rate
          and generate a payment link for your client.
        </p>
      </div>
      <CreateInvoiceForm />
    </div>
  );
}
