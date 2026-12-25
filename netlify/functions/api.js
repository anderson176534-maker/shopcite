const { CORS_HEADERS, handleApiRequest } = require("../../lib/routes");

const MAX_BODY_BYTES = 512 * 1024;

function normalizePath(rawPath = "/") {
  const withoutFnPrefix = rawPath.replace(/^\/\.netlify\/functions\/api/, "");
  return withoutFnPrefix.startsWith("/") ? withoutFnPrefix : `/${withoutFnPrefix}`;
}

function getHeader(headers = {}, name) {
  const target = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === target) return headers[key];
  }
  return "";
}

function buildQuery(event) {
  if (event.rawQuery) {
    return new URLSearchParams(event.rawQuery);
  }
  if (event.rawUrl) {
    try {
      return new URL(event.rawUrl).searchParams;
    } catch {
      // fall through
    }
  }
  const params = new URLSearchParams();
  if (event.queryStringParameters && typeof event.queryStringParameters === "object") {
    for (const [k, v] of Object.entries(event.queryStringParameters)) {
      if (v !== undefined && v !== null) params.set(k, String(v));
    }
  }
  return params;
}

function parseJsonBody(event) {
  if (!event.body) return {};
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    throw new Error("Request payload too large.");
  }
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Invalid JSON body.");
  }
}

exports.handler = async (event) => {
  const pathname = normalizePath(event.path || "/");
  const query = buildQuery(event);
  const protoHeader = getHeader(event.headers, "x-forwarded-proto") || "https";
  const proto = protoHeader.split(",")[0].trim();
  const host = getHeader(event.headers, "host") || "localhost";
  const origin = `${proto}://${host}`;

  const result = await handleApiRequest({
    method: event.httpMethod || "GET",
    pathname,
    query,
    origin,
    getBody: () => parseJsonBody(event)
  });

  if (!result) {
    return {
      statusCode: 404,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json; charset=utf-8"
      },
      body: JSON.stringify({ error: "Not Found" }, null, 2)
    };
  }

  if (result.status === 204) {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: ""
    };
  }

  return {
    statusCode: result.status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8"
    },
    body: JSON.stringify(result.body, null, 2)
  };
};
