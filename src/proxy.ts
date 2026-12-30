import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/manifest.webmanifest", "/login", "/mot-de-passe", "/setup", "/invitation/", "/f/", "/l/", "/portail/", "/contrat/", "/api/webhooks/", "/api/cron/", "/api/public/"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!req.cookies.get("pilotage_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // l'URL demandée est transmise au layout, qui vérifie l'accès à la section
  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webmanifest)$|sw\\.js$).*)"] };
