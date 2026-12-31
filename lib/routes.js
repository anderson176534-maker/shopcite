const { DEMO_STORES } = require("./demos");
const { analyzeDemo, analyzePastedInput, scanLiveUrl } = require("./analyzer");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function buildMcpManifest(origin) {
  return {
    schema_version: "2026-01",
    name: "shopcite",
    description:
      "Audit Shopify/e-commerce product URLs for AI search readiness and generate llms.txt, Product + FAQPage JSON-LD schema, and citation-ready product copy.",
    tools: [
      {
        name: "audit_store_url",
        description:
          "Scan an e-commerce product URL and return an AI readiness score and generated Fix Pack.",
        endpoint: `${origin}/api/scan`,
        method: "POST",
        input_schema: {
          type: "object",
          properties: {
            url: { type: "string", description: "Public product or store URL to audit" }
          },
          required: ["url"]
        }
      },
      {
        name: "audit_pasted_product",
        description: "Generate a Fix Pack from raw product details without fetching a live URL.",
        endpoint: `${origin}/api/scan`,
        method: "POST",
        input_schema: {
          type: "object",
          properties: {
            mode: { type: "string", enum: ["paste"] },
            storeName: { type: "string" },
            productTitle: { type: "string" },
            price: { type: "string" },
            description: { type: "string" }
          },
          required: ["mode", "productTitle"]
        }
      },
      {
        name: "compare_stores",
        description: "Audit two product URLs side by side and compute readiness delta and signal gaps.",
        endpoint: `${origin}/api/compare`,
        method: "POST",
        input_schema: {
          type: "object",
          properties: {
            url: { type: "string", description: "Primary store product URL" },
            competitorUrl: { type: "string", description: "Competitor product URL" }
          },
          required: ["url", "competitorUrl"]
        }
      }
    ]
  };
}

/**
 * Shared route handler for both standalone Node server (server.js)
 * and serverless Netlify Functions (netlify/functions/api.js).
 * Returns null when the path does not match an API route.
 */
async function handleApiRequest({ method, pathname, query, origin, getBody }) {
  const upperMethod = (method || "GET").toUpperCase();

  if (upperMethod === "OPTIONS") {
    return { status: 204, body: null };
  }

  if (pathname === "/api/health" && upperMethod === "GET") {
    return {
      status: 200,
      body: { ok: true, service: "shopcite", version: "1.0.0" }
    };
  }

  if (pathname === "/.well-known/mcp.json" && upperMethod === "GET") {
    return {
      status: 200,
      body: buildMcpManifest(origin)
    };
  }

  if (pathname === "/api/demos" && upperMethod === "GET") {
    return {
      status: 200,
      body: DEMO_STORES.map(({ id, label, storeName, url, productTitle }) => ({
        id,
        label,
        storeName,
        url,
        productTitle
      }))
    };
  }

  if (pathname === "/api/audit" && upperMethod === "GET") {
    const targetUrl = query.get("url");
    const demoId = query.get("demo");
    try {
      if (demoId) {
        const result = analyzeDemo(demoId);
        if (!result) return { status: 404, body: { error: "Demo store not found." } };
        return { status: 200, body: result };
      }
      if (!targetUrl) {
        return {
          status: 400,
          body: { error: "Provide ?url=https://... or ?demo=sola-skincare" }
        };
      }
      const result = await scanLiveUrl(targetUrl);
      return { status: 200, body: result };
    } catch (err) {
      return {
        status: 400,
        body: { error: err.message || "Could not scan URL." }
      };
    }
  }

  if (pathname === "/api/scan" && upperMethod === "POST") {
    try {
      const body = (await getBody()) || {};
      if (body.mode === "demo" && body.demoId) {
        const result = analyzeDemo(body.demoId);
        if (!result) return { status: 404, body: { error: "Demo store not found." } };
        return { status: 200, body: result };
      }
      if (body.mode === "paste") {
        if (!body.productTitle && !body.description) {
          return {
            status: 400,
            body: { error: "Enter a product title or description to generate a Fix Pack." }
          };
        }
        const result = analyzePastedInput(body);
        return { status: 200, body: result };
      }
      if (body.url) {
        const result = await scanLiveUrl(body.url);
        return { status: 200, body: result };
      }
      return {
        status: 400,
        body: { error: "Provide a store URL, demoId, or pasted product details." }
      };
    } catch (err) {
      return {
        status: 400,
        body: {
          error:
            err.name === "AbortError"
              ? "Scan timed out (8s). The store may be blocking automated requests — try 'Paste Product Copy' instead."
              : err.message || "Unable to complete scan."
        }
      };
    }
  }

  if (pathname === "/api/compare" && upperMethod === "POST") {
    try {
      const body = (await getBody()) || {};
      if (body.demoId) {
        const primary = analyzeDemo(body.demoId);
        if (!primary) return { status: 404, body: { error: "Demo store not found." } };
        const competitor = primary.presetCompetitor || null;
        return {
          status: 200,
          body: {
            primary,
            competitor,
            delta: competitor ? primary.score - competitor.score : null
          }
        };
      }
      if (!body.url || !body.competitorUrl) {
        return {
          status: 400,
          body: { error: "Provide both url and competitorUrl (or demoId)." }
        };
      }
      const [primary, competitor] = await Promise.all([
        scanLiveUrl(body.url),
        scanLiveUrl(body.competitorUrl)
      ]);
      return {
        status: 200,
        body: {
          primary,
          competitor,
          delta: primary.score - competitor.score
        }
      };
    } catch (err) {
      return {
        status: 400,
        body: {
          error:
            err.name === "AbortError"
              ? "Comparison timed out (8s). One of the stores may be blocking automated requests."
              : err.message || "Unable to compare URLs."
        }
      };
    }
  }

  if (pathname.startsWith("/api/")) {
    return { status: 404, body: { error: "API route not found." } };
  }

  return null;
}

module.exports = {
  CORS_HEADERS,
  handleApiRequest
};
