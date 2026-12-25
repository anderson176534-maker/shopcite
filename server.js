const http = require("http");
const fs = require("fs");
const path = require("path");
const { DEMO_STORES } = require("./lib/demos");
const { analyzeDemo, analyzePastedInput, scanLiveUrl } = require("./lib/analyzer");

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(payload, null, 2));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
      if (body.length > 512 * 1024) {
        reject(new Error("Request payload too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(res, reqPath) {
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath === "/" ? "index.html" : safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === "ENOENT") {
        fs.readFile(path.join(PUBLIC_DIR, "index.html"), (indexErr, indexContent) => {
          if (indexErr) {
            res.writeHead(404);
            return res.end("Not Found");
          }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(indexContent);
        });
        return;
      }
      res.writeHead(500);
      return res.end("Server Error");
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = reqUrl.pathname;

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    return res.end();
  }

  if (pathname === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, service: "shopcite", version: "1.0.0" });
  }

  if (pathname === "/.well-known/mcp.json" && req.method === "GET") {
    const proto = (req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
    const origin = `${proto}://${req.headers.host || `localhost:${PORT}`}`;
    return sendJson(res, 200, {
      schema_version: "2026-01",
      name: "shopcite",
      description:
        "Audit Shopify/e-commerce product URLs for AI search readiness and generate llms.txt, Product + FAQPage JSON-LD schema, and citation-ready product copy.",
      tools: [
        {
          name: "audit_store_url",
          description: "Scan an e-commerce product URL and return an AI readiness score and generated Fix Pack.",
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
        }
      ]
    });
  }

  if (pathname === "/api/demos" && req.method === "GET") {
    return sendJson(
      res,
      200,
      DEMO_STORES.map(({ id, label, storeName, url, productTitle }) => ({
        id,
        label,
        storeName,
        url,
        productTitle
      }))
    );
  }

  if (pathname === "/api/audit" && req.method === "GET") {
    const targetUrl = reqUrl.searchParams.get("url");
    const demoId = reqUrl.searchParams.get("demo");
    try {
      if (demoId) {
        const result = analyzeDemo(demoId);
        if (!result) return sendJson(res, 404, { error: "Demo store not found." });
        return sendJson(res, 200, result);
      }
      if (!targetUrl) {
        return sendJson(res, 400, { error: "Provide ?url=https://... or ?demo=sola-skincare" });
      }
      const result = await scanLiveUrl(targetUrl);
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 400, { error: err.message || "Could not scan URL." });
    }
  }

  if (pathname === "/api/scan" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      if (body.mode === "demo" && body.demoId) {
        const result = analyzeDemo(body.demoId);
        if (!result) return sendJson(res, 404, { error: "Demo store not found." });
        return sendJson(res, 200, result);
      }
      if (body.mode === "paste") {
        if (!body.productTitle && !body.description) {
          return sendJson(res, 400, { error: "Enter a product title or description to generate a Fix Pack." });
        }
        const result = analyzePastedInput(body);
        return sendJson(res, 200, result);
      }
      if (body.url) {
        const result = await scanLiveUrl(body.url);
        return sendJson(res, 200, result);
      }
      return sendJson(res, 400, { error: "Provide a store URL, demoId, or pasted product details." });
    } catch (err) {
      return sendJson(res, 400, {
        error:
          err.name === "AbortError"
            ? "Scan timed out (8s). The store may be blocking automated requests — try 'Paste Product Copy' instead."
            : err.message || "Unable to complete scan."
      });
    }
  }

  serveStatic(res, pathname);
});

server.listen(PORT, () => {
  console.log(`ShopCite server running at http://localhost:${PORT}`);
});
