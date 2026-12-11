import { cookies } from "next/headers";

type RouteContext = { params: Promise<{ path: string[] }> };
const chatApiUrl = () => (process.env.CHAT_API_URL || "http://localhost:8000").replace(/\/$/, "");

async function proxy(request: Request, context: RouteContext, method: "GET" | "POST" | "DELETE") {
  const token = (await cookies()).get("doclens_token")?.value;
  if (!token) return Response.json({ detail: "Sign in to continue" }, { status: 401 });
  const { path } = await context.params;
  const suffix = path.map((segment) => encodeURIComponent(segment)).join("/");

  try {
    const headers = new Headers({ Authorization: `Bearer ${token}` });
    let body: string | undefined;
    if (method === "POST") {
      body = await request.text();
      headers.set("Content-Type", request.headers.get("content-type") || "application/json");
    }
    const response = await fetch(`${chatApiUrl()}/api/sessions/${suffix}`, {
      method,
      headers,
      body,
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json({ detail: "Could not reach the PDF chat API" }, { status: 502 });
  }
}

export async function GET(request: Request, context: RouteContext) {
  return proxy(request, context, "GET");
}

export async function POST(request: Request, context: RouteContext) {
  return proxy(request, context, "POST");
}

export async function DELETE(request: Request, context: RouteContext) {
  return proxy(request, context, "DELETE");
}
