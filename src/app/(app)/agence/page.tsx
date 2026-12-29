import { Megaphone, Users, Inbox, Receipt } from "lucide-react";
import { PageHeader, Card } from "@/components/ui";

export const metadata = { title: "Agence · Meta Elite" };

// Espace Agence : séparé de l'accompagnement (Tenacity). Rien n'est encore branché :
// chaque bloc ci-dessous attend sa source de données.
const BLOCS = [
  { icon: Users, title: "Clients de l'agence", text: "La liste des clients Meta Elite, leur offre et leur statut." },
  { icon: Megaphone, title: "Campagnes", text: "Dépense, leads et coût par lead, compte par compte." },
  { icon: Inbox, title: "Leads livrés", text: "Les leads envoyés à chaque client et leur suivi." },
  { icon: Receipt, title: "Facturation", text: "Factures émises, payées et en retard." },
];

export default function AgencePage() {
  return (
    <>
      <PageHeader title="Meta Elite" subtitle="L'espace de l'agence, séparé de l'accompagnement Tenacity. Aucune donnée de Tenacity n'apparaît ici." />
      <div className="grid gap-4 sm:grid-cols-2">
        {BLOCS.map((b) => (
          <Card key={b.title} title={<span className="inline-flex items-center gap-2"><b.icon size={16} aria-hidden="true" />{b.title}</span>}>
            <p className="text-[13.5px] text-muted">{b.text}</p>
            <p className="mt-3 text-[12.5px] font-semibold" style={{ color: "var(--accent)" }}>Pas encore branché</p>
          </Card>
        ))}
      </div>
    </>
  );
}
