import { DragBoard } from "@/components/board";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Card, Empty, Badge } from "@/components/ui";
import { Submit } from "@/components/forms";
import { saveTask, setTaskStatus, deleteTask, addHabit, toggleHabit, deleteHabit } from "@/app/actions/savoir";
import { dateFr, startOfDay, cn } from "@/lib/utils";

export default async function PersoPage() {
  const me = await requireUser();
  const days = [...Array(7)].map((_, i) => { const d = startOfDay(); d.setDate(d.getDate() - (6 - i)); return d; });
  const [tasks, habits, users] = await Promise.all([
    db.task.findMany({ where: { assigneeId: me.id, OR: [{ status: { not: "DONE" } }, { doneAt: { gte: days[0] } }] }, include: { client: true }, orderBy: [{ priority: "asc" }, { dueDate: "asc" }] }),
    db.habit.findMany({ where: { userId: me.id, active: true }, include: { logs: { where: { date: { gte: days[0] } } } } }),
    db.user.findMany({ where: { active: true } }),
  ]);
  const todayDone = habits.filter((h) => h.logs.some((l) => l.date.getTime() === startOfDay().getTime())).length;
  const cols = [{ s: "TODO", l: "À faire" }, { s: "DOING", l: "En cours" }, { s: "DONE", l: "Fait (7 j)" }];
  return (
    <>
      <PageHeader title="Tâches & habitudes" subtitle={`Bonjour ${me.name.split(" ")[0]} — ${todayDone}/${habits.length} habitudes validées aujourd'hui`} />
      <Card title="Habitudes quotidiennes" className="mb-4">
        {habits.length ? <table className="table"><thead><tr><th>Habitude</th>{days.map((d) => <th key={d.toISOString()} className="text-center">{d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })}</th>)}<th>Série</th><th></th></tr></thead><tbody>
          {habits.map((h) => {
            const done = new Set(h.logs.map((l) => l.date.getTime()));
            let streak = 0; for (let i = days.length - 1; i >= 0 && done.has(days[i].getTime()); i--) streak++;
            return <tr key={h.id}><td className="font-medium">{h.name}</td>{days.map((d) => <td key={d.toISOString()} className="text-center"><form action={toggleHabit.bind(null, h.id, d.toISOString())}><button className={cn("h-7 w-7 rounded-md border text-sm", done.has(d.getTime()) ? "border-emerald-500 bg-emerald-500 text-on-ink" : "border-zinc-200 hover:bg-zinc-50")}>{done.has(d.getTime()) ? "✓" : ""}</button></form></td>)}<td>{streak > 0 && <Badge tone="green">🔥 {streak}</Badge>}</td><td><form action={deleteHabit.bind(null, h.id)}><button className="text-xs text-zinc-300 hover:text-red-500">✕</button></form></td></tr>;
          })}
        </tbody></table> : <Empty>Ajoute tes habitudes (ex : 50 messages de prospection, 1 contenu publié, sport…)</Empty>}
        <form action={addHabit} className="mt-3 flex gap-2"><input name="name" placeholder="Nouvelle habitude" required className="input !w-72" /><Submit className="btn-ghost">+</Submit></form>
      </Card>
      <Card title="Nouvelle tâche" className="mb-4">
        <form action={saveTask} className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <input name="title" placeholder="Tâche *" required className="input md:col-span-2" />
          <input name="dueDate" type="date" className="input" />
          <select name="priority" defaultValue="2" className="input"><option value="1">Haute</option><option value="2">Normale</option><option value="3">Basse</option></select>
          <select name="assigneeId" defaultValue={me.id} className="input">{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <Submit>Ajouter</Submit>
        </form>
      </Card>
      <DragBoard move={setTaskStatus} className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cols.map((c) => (
          <div key={c.s} data-drop={c.s} className="rounded-xl bg-zinc-100/70 p-3">
            <div className="mb-2 text-sm font-semibold">{c.l}</div>
            <div data-drop-list="" className="min-h-16 space-y-2">{tasks.filter((t) => t.status === c.s).map((t) => (
              <div key={t.id} data-drag={t.id} className="rounded-lg border border-zinc-200 bg-white p-3 text-sm shadow-sm">
                <div className="flex justify-between gap-2"><span className={cn("font-medium", t.status === "DONE" && "text-zinc-400 line-through")}>{t.title}</span>{t.priority === 1 && <Badge tone="red">urgent</Badge>}</div>
                <div className="text-xs text-zinc-400">{t.dueDate && `échéance ${dateFr(t.dueDate)}`}{t.client && ` · ${t.client.name}`}</div>
                <div className="mt-2 flex gap-1">
                  {cols.filter((x) => x.s !== c.s).map((x) => <form key={x.s} action={setTaskStatus.bind(null, t.id, x.s)}><button className="btn-ghost btn-sm">→ {x.l}</button></form>)}
                  <form action={deleteTask.bind(null, t.id)} className="ml-auto"><button className="text-xs text-zinc-300 hover:text-red-500">✕</button></form>
                </div>
              </div>
            ))}{!tasks.some((t) => t.status === c.s) && <Empty>—</Empty>}</div>
          </div>
        ))}
      </DragBoard>
    </>
  );
}
