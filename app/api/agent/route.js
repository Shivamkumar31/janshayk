export const runtime = "nodejs";
export async function POST(req) {
  if (!req.headers.get("content-type")?.includes("application/json"))
    return new Response(null, { status: 415 });
  try {
    const body = await req.text();
    if (body.length > 4096) return new Response(null, { status: 413 });
    const response = await fetch(
      (process.env.AGENT_URL || "http://127.0.0.1:8000") + "/agent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Service-Key": process.env.SERVICE_KEY || "",
        },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(16000),
      },
    );
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return Response.json(
      { detail: "Python agent offline. Start the agent and try again." },
      { status: 503 },
    );
  }
}
