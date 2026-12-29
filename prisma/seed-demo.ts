/**
 * Données de démonstration (optionnel) : npm run seed:demo
 * À NE PAS lancer sur ta base de production si tu as déjà de vraies données.
 */
import { PrismaClient, type Platform, type LeadStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const daysAgo = (n: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, Math.floor(Math.random() * 60), 0, 0); return d; };

async function main() {
  const pw = await bcrypt.hash("demo1234", 10);
  const admin = (await db.user.findFirst({ where: { role: "ADMIN" } })) ||
    (await db.user.create({ data: { name: "Admin Démo", email: "admin@demo.fr", passwordHash: pw, role: "ADMIN", closerRate: 0 } }));
  const karim = await db.user.upsert({ where: { email: "karim@demo.fr" }, update: {}, create: { name: "Karim", email: "karim@demo.fr", passwordHash: pw, role: "SETTER", setterRate: 5 } });
  const lea = await db.user.upsert({ where: { email: "lea@demo.fr" }, update: {}, create: { name: "Léa", email: "lea@demo.fr", passwordHash: pw, role: "CLOSER", closerRate: 10 } });
  await db.setting.upsert({ where: { key: "COMPANY_NAME" }, update: {}, create: { key: "COMPANY_NAME", value: "Tenacity Dashboard" } });

  const offer = await db.offer.create({ data: { name: "Accompagnement 90 jours", price: 3000, durationDays: 90, hoursIncluded: 30, description: "Structuration acquisition + closing" } });
  const offer2 = await db.offer.create({ data: { name: "Pilotage mensuel", price: 900, durationDays: 30, hoursIncluded: 6 } });

  const ig = await db.socialAccount.create({ data: { platform: "INSTAGRAM", handle: "scalestudio", followers: 12840, lastSyncAt: new Date() } });
  const li = await db.socialAccount.create({ data: { platform: "LINKEDIN", handle: "fondateur", followers: 8420 } });
  for (const acc of [ig, li]) for (let i = 60; i >= 0; i--) {
    const date = daysAgo(i); date.setHours(0, 0, 0, 0);
    await db.socialSnapshot.create({ data: { accountId: acc.id, date, followers: acc.followers - i * (acc.platform === "INSTAGRAM" ? 18 : 11) } });
  }
  const captions = ["3 erreurs qui tuent ton closing", "Comment j'ai signé 12 clients en 30 jours", "Le script de setting que j'utilise", "Pourquoi tes DM ne convertissent pas", "Mon process d'onboarding client", "Arrête de faire du contenu sans stratégie"];
  const posts = [];
  for (let i = 0; i < 18; i++) {
    const acc = i % 2 ? ig : li;
    posts.push(await db.post.create({ data: { accountId: acc.id, externalId: `demo-${i}`, caption: rnd(captions), format: acc === ig ? "reel" : "texte", publishedAt: daysAgo(i * 3), views: 2000 + Math.floor(Math.random() * 40000), likes: 50 + Math.floor(Math.random() * 900), comments: Math.floor(Math.random() * 120), shares: Math.floor(Math.random() * 60), saves: Math.floor(Math.random() * 200) } }));
  }

  const bio = await db.trackingLink.create({ data: { slug: "ig-bio", name: "Lien bio Instagram", destination: "https://calendly.com/demo/appel", source: "INSTAGRAM", medium: "BIO", clicks: 340 } });
  const kLink = await db.trackingLink.create({ data: { slug: "karim-setting", name: "Setting Karim", destination: "https://calendly.com/demo/appel", source: "INSTAGRAM", medium: "SETTING", ownerId: karim.id, clicks: 85 } });

  const hooks = ["Hello ! J'ai vu ton post sur l'acquisition, tu fais comment aujourd'hui pour trouver tes clients ?", "Salut, curieux : tu as combien de RDV/semaine en ce moment ?", "Hey, ton dernier reel est top. Tu bosses seul ou avec une équipe ?"];
  const names = ["Antoine Martin", "Sarah Benali", "Thomas Durand", "Julie Moreau", "Nicolas Petit", "Camille Roux", "Mehdi Haddad", "Laura Fontaine", "Hugo Lambert", "Inès Garcia", "Lucas Bernard", "Emma Leroy", "Yanis Cohen", "Chloé Dubois", "Maxime Girard", "Sofia Rossi", "Paul Mercier", "Amandine Blanc", "Rayan Chevalier", "Manon Faure", "Kevin Andre", "Lina Robin", "Bastien Morel", "Zoé Fournier"];
  const statuses: LeadStatus[] = ["NEW", "CONTACTED", "CONTACTED", "FOLLOW_UP", "REPLIED", "CONVERSATION", "BOOKED", "BOOKED", "WON", "LOST", "NO_FIT"];
  let wonClients = 0;
  for (const [i, name] of names.entries()) {
    const channel: Platform = i % 3 === 0 ? "LINKEDIN" : "INSTAGRAM";
    const status = i < 4 ? "WON" : rnd(statuses);
    const created = daysAgo(2 + i * 2);
    const contacted = new Date(created.getTime() + 36e5);
    const replied = ["NEW", "CONTACTED", "FOLLOW_UP"].includes(status) ? null : new Date(contacted.getTime() + (2 + i) * 36e5);
    const lead = await db.lead.create({
      data: {
        name, email: `${name.split(" ")[0].toLowerCase()}@exemple.fr`, channel, medium: i % 4 === 0 ? "BIO" : "SETTING", status, hook: rnd(hooks),
        setterId: i % 4 === 0 ? null : karim.id, trackingLinkId: i % 4 === 0 ? bio.id : i % 5 === 0 ? kLink.id : null, postId: i % 6 === 0 ? posts[i % posts.length].id : null,
        createdAt: created, contactedAt: status === "NEW" ? null : contacted, repliedAt: replied, respondedAt: replied ? new Date(replied.getTime() + (1 + (i % 5)) * 36e5) : null,
        followUpCount: status === "FOLLOW_UP" ? 2 : i % 3, lastMessageAt: replied || contacted, externalChatId: `manual-demo-${i}`, lostReason: status === "LOST" ? rnd(["Pas le budget", "Pas le bon timing", "Ghosting"]) : null,
      },
    });
    if (status !== "NEW") {
      await db.message.create({ data: { leadId: lead.id, direction: "OUT", text: lead.hook!, sentAt: contacted, authorId: karim.id } });
      if (replied) {
        await db.message.create({ data: { leadId: lead.id, direction: "IN", text: rnd(["Salut ! Franchement c'est compliqué en ce moment, surtout du bouche à oreille", "Hello, je fais quelques posts mais ça ne ramène rien", "Merci ! Oui je cherche à structurer tout ça"]), sentAt: replied } });
        await db.message.create({ data: { leadId: lead.id, direction: "OUT", text: "Je comprends, c'est le cas de beaucoup. Qu'est-ce qui te bloque le plus aujourd'hui ?", sentAt: lead.respondedAt!, authorId: karim.id } });
      }
    }
    if (["BOOKED", "WON", "LOST"].includes(status)) {
      const start = new Date(created.getTime() + 3 * 864e5);
      const appt = await db.appointment.create({
        data: { leadId: lead.id, closerId: lea.id, setterId: lead.setterId, startAt: start, status: status === "BOOKED" && start > new Date() ? "SCHEDULED" : status === "LOST" && i % 2 ? "NO_SHOW" : "SHOWED", qualified: status !== "BOOKED", outcome: status === "WON" ? "WON" : status === "LOST" ? "LOST" : "PENDING", objection: status === "LOST" ? rnd(["prix", "besoin de réfléchir", "pas le moment"]) : status === "WON" && i % 2 ? "prix" : null },
      });
      if (status === "WON") {
        wonClients++;
        const o = i % 2 ? offer : offer2;
        const client = await db.client.create({
          data: {
            name, email: lead.email!, leadId: lead.id, offerId: o.id, ownerId: admin.id, status: "ACTIVE", stage: rnd(["Onboarding", "Audit", "Mise en place", "Optimisation"]),
            startDate: start, endDate: new Date(start.getTime() + o.durationDays * 864e5), hoursIncluded: o.hoursIncluded, objectives: "Atteindre 10k€/mois de CA récurrent\nStructurer la prospection LinkedIn",
            contractSignedAt: new Date(start.getTime() + 864e5), contractSignerName: name, contractBody: "Contrat de démonstration",
            milestones: { create: ["Onboarding & signature", "Audit de départ", "Plan d'action validé", "Mise en place", "Optimisation", "Bilan final"].map((title, order) => ({ title, order, done: order < 1 + (i % 4) })) },
            sessions: { create: [{ title: "Kick-off", date: new Date(start.getTime() + 2 * 864e5), durationMin: 90, notes: "Définition des objectifs et du plan d'action.", userId: admin.id }, { title: "Point hebdo", date: new Date(start.getTime() + 9 * 864e5), durationMin: 60, notes: "Revue des scripts de setting.", userId: admin.id }] },
          },
        });
        const deal = await db.deal.create({ data: { leadId: lead.id, appointmentId: appt.id, offerId: o.id, amountContracted: o.price, installments: o.price > 1000 ? 3 : 1, closerId: lea.id, setterId: lead.setterId, clientId: client.id, signedAt: start } });
        const n = o.price > 1000 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const p = await db.payment.create({ data: { externalId: `demo_ch_${i}_${k}`, source: "STRIPE", amount: o.price / (o.price > 1000 ? 3 : 1), email: lead.email, paidAt: new Date(start.getTime() + k * 30 * 864e5), dealId: deal.id, clientId: client.id } });
          if (lead.setterId) await db.commission.create({ data: { paymentId: p.id, userId: karim.id, role: "SETTER", rate: 5, amount: p.amount * 0.05 } });
          await db.commission.create({ data: { paymentId: p.id, userId: lea.id, role: "CLOSER", rate: 10, amount: p.amount * 0.1 } });
        }
      }
    }
  }

  const tx: [string, number, string][] = [["META PLATFORMS ADS", -450, "Publicité"], ["NOTION LABS", -16, "Logiciels & abonnements"], ["CALENDLY", -12, "Logiciels & abonnements"], ["URSSAF", -820, "Impôts & charges sociales"], ["FREELANCE MONTAGE VIDEO", -600, "Prestataires & freelances"], ["STRIPE PAYOUT", 2700, "Revenus clients"], ["FRAIS TENUE COMPTE", -9, "Frais bancaires"], ["GOOGLE WORKSPACE", -14, "Logiciels & abonnements"]];
  const acc = await db.bankAccount.create({ data: { provider: "MANUAL", name: "Compte pro (démo)", balance: 18450 } });
  for (let m = 0; m < 6; m++) for (const [label, amount, category] of tx) {
    await db.transaction.create({ data: { accountId: acc.id, date: daysAgo(m * 30 + Math.floor(Math.random() * 25)), amount: amount * (0.8 + Math.random() * 0.4), label, category, categorizedBy: "RULE" } });
  }
  await db.transaction.create({ data: { accountId: acc.id, date: daysAgo(1), amount: -49, label: "CANVA PRO" } });

  const kb: [string, string, string][] = [
    ["Offres", "Accompagnement 90 jours", "# Accompagnement 90 jours — 3 000 €\n\n- 30 h de suivi\n- Audit acquisition\n- Scripts setting + closing\n- Accès communauté\n\n**Cible** : coachs et consultants entre 3k et 10k€/mois."],
    ["Closing", "Script d'appel découverte", "# Script découverte\n\n## 1. Cadre (2 min)\n- Remercier, poser l'agenda\n\n## 2. Situation actuelle\n- Où en es-tu aujourd'hui ?\n- Qu'est-ce qui bloque ?\n\n## 3. Situation désirée\n## 4. Écart & coût de l'inaction\n## 5. Présentation de l'offre\n## 6. Closing"],
    ["Closing", "Réponses aux objections", "**C'est trop cher** : « Trop cher par rapport à quoi ? Si on ne fait rien, combien ça te coûte dans 6 mois ? »\n\n**Je dois réfléchir** : « Bien sûr. À quoi exactement ? Qu'est-ce qui te manque pour décider ? »"],
    ["Setting", "Process de setting Instagram", "1. Accroche personnalisée sur le contenu\n2. Question ouverte sur la situation\n3. Qualification (CA, ambition, budget)\n4. Proposition d'appel si qualifié\n5. Relance J+3, J+7, J+14"],
  ];
  for (const [folder, title, content] of kb) await db.knowledgeDoc.create({ data: { folder, title, content } });

  const comp = await db.competitor.create({ data: { name: "Concurrent Alpha", website: "alpha-coaching.fr", instagram: "@alpha", lastReport: "Lance une nouvelle offre de groupe à 997 €. Mise sur des carrousels LinkedIn « avant/après ».", lastCheckedAt: daysAgo(0) } });
  await db.competitorInsight.create({ data: { competitorId: comp.id, kind: "POST", platform: "LinkedIn", title: "Carrousel « 5 erreurs de setting » — 1 200 réactions", summary: "Format liste avec captures de DM floutées.", angle: "Montrer tes vrais DM qui ont converti (anonymisés) + le pourquoi", score: 8 } });
  await db.contentIdea.create({ data: { title: "Mes 3 accroches DM qui font 40 % de réponse", body: "J'ai testé 27 accroches en 3 mois.\n\nVoici les 3 qui marchent le mieux…", platforms: ["LINKEDIN"], status: "DRAFT", source: "ia" } });
  await db.form.create({ data: { slug: "guide-hooks", title: "Le guide des 10 hooks qui convertissent", description: "Télécharge gratuitement les 10 accroches qu'on utilise pour générer des RDV.", fields: [{ id: "f0_prenom", label: "Prénom", type: "text", required: true, options: [] }, { id: "f1_email", label: "Email", type: "email", required: true, options: [] }, { id: "f2_ca", label: "Ton CA mensuel", type: "select", required: true, options: ["<5k", "5-20k", "20k+"] }], resourceUrl: "https://exemple.fr/guide.pdf", views: 412 } });
  for (const h of ["50 messages de prospection", "1 contenu publié", "Sport"]) await db.habit.create({ data: { userId: admin.id, name: h } });
  console.log(`Démo créée : ${names.length} leads, ${wonClients} clients. Comptes : karim@demo.fr / lea@demo.fr (mot de passe demo1234)`);
}

main().finally(() => db.$disconnect());
