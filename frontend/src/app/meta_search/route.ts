import { isSearchRequest } from "@/lib/research";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ detail: "Invalid JSON request." }, { status: 400 });
  }
  if (!isSearchRequest(payload)) {
    return Response.json({ detail: "Invalid search term or research settings." }, { status: 422 });
  }

  // Server-side proxy: no browser CORS setup needed.
  const base = (process.env.BACKEND_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
  const path = process.env.META_SEARCH_PATH || "/meta_search";

  try {
    const upstream = await fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(600_000)]),
    });
    const body = await upstream.text();
    if (!upstream.headers.get("content-type")?.includes("application/json")) {
      return Response.json({ detail: `Backend returned a non-JSON response (HTTP ${upstream.status}). Check the backend URL and endpoint.` }, { status: 502 });
    }
    return new Response(body, {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return Response.json({ detail: "Research exceeded 10 minutes. Try fewer sources or shorter summaries." }, { status: 504 });
    }
    return Response.json({ detail: "Could not reach the FastAPI backend. Check that it is running and BACKEND_URL is correct." }, { status: 502 });
  }
}
