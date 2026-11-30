"use server";
import { setStage } from "@/app/actions/delivery";

export async function setStageForm(fd: FormData) {
  await setStage(String(fd.get("id")), String(fd.get("stage")));
}
