import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function resolveBackendBaseUrl(): string {
  // Vercel injects BACKEND_URL at runtime via the frontend service binding;
  // fallback supports standalone local Next.js runs outside `vercel dev`.
  const bound =
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";
  return bound.trim().replace(/\/+$/, "");
}

async function proxyToBackend(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const baseUrl = resolveBackendBaseUrl();
  const targetPath = `/api/${path.join("/")}${req.nextUrl.search}`;
  const targetUrl = new URL(targetPath, baseUrl);

  const forwardHeaders = new Headers();
  for (const headerName of [
    "accept",
    "content-type",
    "x-api-key",
    "x-gemini-api-key",
  ]) {
    const value = req.headers.get(headerName);
    if (value) {
      forwardHeaders.set(headerName, value);
    }
  }

  const body =
    req.method === "GET" || req.method === "HEAD"
      ? undefined
      : await req.arrayBuffer();

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body,
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    const contentType = upstream.headers.get("content-type");
    if (contentType) {
      responseHeaders.set("content-type", contentType);
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        detail: {
          code: "BACKEND_UNREACHABLE",
          message: "Unable to reach the CareerLens AI backend service.",
          fallback_available: false,
          suggestion:
            "Verify the backend service binding (BACKEND_URL) or confirm FastAPI is running.",
        },
      },
      { status: 502 }
    );
  }
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PUT = proxyToBackend;
export const PATCH = proxyToBackend;
export const DELETE = proxyToBackend;
export const OPTIONS = proxyToBackend;
