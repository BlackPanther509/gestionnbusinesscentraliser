import { PageHeader } from "@/components/ui";
import { Chat } from "./chat";

export default function AssistantPage() {
  return (
    <>
      <PageHeader title="Assistant IA" subtitle="Ton copilote business (Claude), branché sur toutes tes données et ta base de connaissances." />
      <Chat />
    </>
  );
}
