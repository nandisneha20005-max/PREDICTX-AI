import { NextRequest, NextResponse } from "next/server";

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
]);

const MUTATING_METHODS = new Set(["POST", "PATCH", "DELETE"]);

const PRODUCTION_ORIGIN = "https://predictx-ai-mu.vercel.app";

function isSameOrigin(req: NextRequest): boolean {
  const originHeader = req.headers.get("origin");
  if (!originHeader) {
    return false;
  }
  try {
    const requestOrigin = new URL(originHeader).origin;
    if (process.env.NODE_ENV === "production") {
      return requestOrigin === PRODUCTION_ORIGIN;
    }
    const host =
      req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto =
      req.headers.get("x-forwarded-proto") ||
      req.nextUrl.protocol.replace(":", "");
    const expectedOrigin = host ? `${proto}://${host}` : req.nextUrl.origin;
    return (
      requestOrigin === expectedOrigin || requestOrigin === req.nextUrl.origin
    );
  } catch {
    return false;
  }
}

function getBackendOrigin(): string | null {
  const configured = process.env.BACKEND_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return "http://127.0.0.1:8000";
}

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  if (MUTATING_METHODS.has(req.method) && !isSameOrigin(req)) {
    return NextResponse.json(
      {
        error: {
          code: "forbidden_origin",
          message: "Cross-origin or missing-origin request rejected.",
        },
      },
      { status: 403 },
    );
  }

  const backendOrigin = getBackendOrigin();
  const apiKey = process.env.API_KEY?.trim();

  if (process.env.NODE_ENV === "production" && (!backendOrigin || !apiKey)) {
    return NextResponse.json(
      {
        error: {
          code: "service_unavailable",
          message: "Backend proxy service is not configured.",
        },
      },
      { status: 503 },
    );
  }

  const { path } = await context.params;
  const targetUrl = `${backendOrigin}/api/${path.join("/")}${req.nextUrl.search}`;

  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }
  const accept = req.headers.get("accept");
  if (accept) {
    headers.set("accept", accept);
  }

  if (apiKey) {
    headers.set("X-API-Key", apiKey);
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    return NextResponse.json(
      {
        error: {
          code: isTimeout ? "backend_timeout" : "backend_unreachable",
          message: isTimeout
            ? "The PREDICTX AI backend service timed out."
            : "Unable to reach the PREDICTX AI backend service.",
        },
      },
      { status: isTimeout ? 504 : 502 },
    );
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });

  if (upstream.status === 204 || upstream.status === 304) {
    return new NextResponse(null, {
      status: upstream.status,
      headers: responseHeaders,
    });
  }

  const responseBody = await upstream.arrayBuffer();
  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyRequest(req, context);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyRequest(req, context);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyRequest(req, context);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyRequest(req, context);
}
