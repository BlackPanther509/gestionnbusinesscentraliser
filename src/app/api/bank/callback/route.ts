import { NextResponse } from "next/server";
import { completeRequisition } from "@/lib/integrations/bank";
import { currentUser } from "@/lib/auth";
import { appUrl } from "@/lib/config";

export async function GET(req: Request) {
  if (!(await currentUser())) return NextResponse.redirect(`${appUrl()}/login`);
  const ref = new URL(req.url).searchParams.get("ref");
  try {
    const n = await completeRequisition(ref || "");
    return NextResponse.redirect(`${appUrl()}/finance/banque?ok=${n}`);
  } catch (e) {
    return NextResponse.redirect(`${appUrl()}/finance/banque?error=${encodeURIComponent((e as Error).message)}`);
  }
}
