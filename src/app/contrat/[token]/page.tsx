import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { SignForm } from "@/app/portail/[token]/request";
import { dateTimeFr } from "@/lib/utils";
import { DEFAULT_CONTRACT } from "@/lib/business";

export default async function ContractPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await db.client.findUnique({ where: { portalToken: token } });
  if (!c) notFound();
  return (
    <div className="mx-auto max-w-3xl p-4 py-10">
      <div className="card">
        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-zinc-800">{c.contractBody || DEFAULT_CONTRACT}</pre>
        <div className="mt-6 border-t border-zinc-200 pt-6">
          {c.contractSignedAt ? (
            <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">✓ Signé électroniquement par <b>{c.contractSignerName}</b> le {dateTimeFr(c.contractSignedAt)} (IP {c.contractSignerIp}).</div>
          ) : <SignForm token={token} />}
          <Link href={`/portail/${token}`} className="mt-4 block text-sm text-indigo-600 underline">→ Mon espace client</Link>
        </div>
      </div>
    </div>
  );
}
