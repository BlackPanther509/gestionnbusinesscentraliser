import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PublicForm } from "./form";

type Field = { id: string; label: string; type: string; required: boolean; options: string[] };

export default async function FormPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const form = await db.form.findUnique({ where: { slug } });
  if (!form || !form.active) notFound();
  await db.form.update({ where: { id: form.id }, data: { views: { increment: 1 } } });
  const company = (await db.setting.findUnique({ where: { key: "COMPANY_NAME" } }))?.value;
  const utm = Object.fromEntries(Object.entries(sp).filter(([k]) => k.startsWith("utm_")));
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 to-white p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-xl shadow-indigo-100">
        {company && <div className="mb-4 text-xs font-semibold uppercase tracking-wider text-indigo-600">{company}</div>}
        <h1 className="mb-2 text-2xl font-bold">{form.title}</h1>
        {form.description && <p className="mb-6 whitespace-pre-line text-zinc-600">{form.description}</p>}
        <PublicForm slug={slug} fields={form.fields as Field[]} utm={utm} />
      </div>
    </div>
  );
}
