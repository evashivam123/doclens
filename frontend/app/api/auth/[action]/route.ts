import { cookies } from "next/headers";

type RouteContext = { params: Promise<{ action: string }> };

function authUrl() {
  return (process.env.AUTH_API_URL || "http://localhost:3001").replace(/\/$/, "");
}

export async function GET(_request: Request, context: RouteContext) {
  const { action } = await context.params;
  if (action !== "session") return Response.json({ message: "Not found" }, { status: 404 });
  const store = await cookies();
  return Response.json({ authenticated: Boolean(store.get("doclens_token")?.value) });
}

export async function POST(request: Request, context: RouteContext) {
  const { action } = await context.params;
  const store = await cookies();

  if (action === "logout") {
    store.set("doclens_token", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return Response.json({ ok: true });
  }
  if (action !== "login" && action !== "signup") {
    return Response.json({ message: "Not found" }, { status: 404 });
  }

  try {
    const response = await fetch(`${authUrl()}/api/auth/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return Response.json(payload, { status: response.status });
    }
    if (!payload.token) {
      return Response.json({ message: "Auth API did not return an access token" }, { status: 502 });
    }
    store.set("doclens_token", payload.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return Response.json({ user: payload.user });
  } catch {
    return Response.json({ message: "Could not reach the auth API" }, { status: 502 });
  }
}
