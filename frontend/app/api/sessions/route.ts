import { cookies } from "next/headers";

const chatApiUrl = () => (process.env.CHAT_API_URL || "http://localhost:8000").replace(/\/$/, "");

async function proxy(request: Request, method: "GET" | "POST") {
  const token = (await cookies()).get("doclens_token")?.value;
  if (!token) return Response.json({ detail: "Sign in to continue" }, { status: 401 });

  try {
    const headers = new Headers({ Authorization: `Bearer ${token}` });
    let body: FormData | undefined;
    if (method === "POST") body = await request.formData();
    const response = await fetch(`${chatApiUrl()}/api/sessions`, {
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

export async function GET(request: Request) {
  return proxy(request, "GET");
}

export async function POST(request: Request) {
  return proxy(request, "POST");
}
