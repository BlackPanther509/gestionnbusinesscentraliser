// Crée/met à jour les tables au moment du build Vercel.
// Pour Supabase, essaie les clusters du pooler (aws-0/1/2) si l'hôte configuré ne répond pas.
import { execSync } from "node:child_process";

const base = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!base) {
  console.error("DATABASE_URL manquante : impossible de créer les tables.");
  process.exit(1);
}
const candidates = [base];
if (/aws-\d-[a-z0-9-]+\.pooler\.supabase\.com/.test(base)) {
  for (const n of [0, 1, 2]) {
    const v = base.replace(/aws-\d-/, `aws-${n}-`);
    if (!candidates.includes(v)) candidates.push(v);
  }
}
for (const url of candidates) {
  const host = new URL(url).host;
  try {
    execSync("npx prisma db push --skip-generate ", {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
    });
    console.log(`DB_PUSH_OK host=${host}`);
    // Rattrapage idempotent : un lead sans historique d'étape prend sa dernière activité connue comme date d'entrée dans l'étape
    try {
      execSync("npx prisma db execute --stdin --schema prisma/schema.prisma", {
        input: `UPDATE "Lead" SET "stageChangedAt" = COALESCE("lastMessageAt", "contactedAt", "createdAt") WHERE NOT EXISTS (SELECT 1 FROM "LeadEvent" e WHERE e."leadId" = "Lead"."id");`,
        stdio: ["pipe", "inherit", "inherit"],
        env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
      });
      console.log("BACKFILL_OK");
    } catch { console.log("BACKFILL_SKIPPED"); }
    process.exit(0);
  } catch {
    console.log(`DB_PUSH_FAILED host=${host}`);
  }
}
process.exit(1);
