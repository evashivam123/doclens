export type User = { id: string; name: string; email: string };

export type PdfSession = {
  id: string;
  title: string;
  imageKitUrl?: string | null;
  status: "processing" | "ready" | "failed";
  pageCount?: number | null;
  chunkCount?: number;
  createdAt?: string;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  sources?: { page: number; chunkIndex: number }[];
};

async function readResponse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.detail || payload.message || `Request failed (${response.status})`;
    const error = new Error(message) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

export async function getSessions() {
  const response = await fetch("/api/sessions", { cache: "no-store" });
  return readResponse<{ sessions: PdfSession[] }>(response);
}

export async function uploadPdf(file: File, title: string) {
  const body = new FormData();
  body.append("file", file);
  if (title.trim()) body.append("title", title.trim());
  const response = await fetch("/api/sessions", { method: "POST", body });
  return readResponse<{ session: PdfSession }>(response);
}

export async function getMessages(sessionId: string) {
  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/messages`, {
    cache: "no-store",
  });
  return readResponse<{ messages: ChatMessage[] }>(response);
}

export async function deleteSession(sessionId: string) {
  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
  return readResponse<{ deleted: boolean; sessionId: string }>(response);
}

export async function askQuestion(sessionId: string, question: string) {
  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  return readResponse<{ sessionId: string; answer: string; sources: ChatMessage["sources"] }>(response);
}
