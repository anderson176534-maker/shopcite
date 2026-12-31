const { getDemoById } = require("./demos");

function decodeHtml(str = "") {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(html = "") {
  return decodeHtml(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  );
}

function extractMeta(html, attrName, attrValue) {
  const regex = new RegExp(
    `<meta[^>]*${attrName}=["']${attrValue}["'][^>]*content=["']([^"']*)["'][^>]*>|<meta[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${attrValue}["'][^>]*>`,
    "i"
  );
  const match = html.match(regex);
  return match ? decodeHtml(match[1] || match[2] || "") : "";
}

function extractJsonLdBlocks(html) {
  const blocks = [];
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      blocks.push(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks during extraction
    }
  }
  return blocks;
}

function flattenJsonLdTypes(blocks) {
  const types = new Set();
  function walk(node) {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === "object") {
      if (node["@type"]) {
        if (Array.isArray(node["@type"])) {
          node["@type"].forEach((t) => types.add(String(t)));
        } else {
          types.add(String(node["@type"]));
        }
      }
      if (node["@graph"]) walk(node["@graph"]);
    }
  }
  walk(blocks);
  return Array.from(types);
}

function findProductNode(blocks) {
  let found = null;
  function walk(node) {
    if (!node || found) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === "object") {
      const type = node["@type"];
      if (type === "Product" || (Array.isArray(type) && type.includes("Product"))) {
        found = node;
        return;
      }
      if (node["@graph"]) walk(node["@graph"]);
    }
  }
  walk(blocks);
  return found;
}

function inferStoreName(urlStr, ogSiteName, title) {
  if (ogSiteName) return ogSiteName;
  if (title && title.includes(" - ")) {
    return title.split(" - ").pop().trim();
  }
  if (title && title.includes(" | ")) {
    return title.split(" | ").pop().trim();
  }
  try {
    const hostname = new URL(urlStr).hostname.replace(/^www\./, "");
    const base = hostname.split(".")[0];
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return "Your Store";
  }
}

function normalizeUrl(rawUrl = "") {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function isSafePublicUrl(urlStr) {
  try {
    const parsed = new URL(urlStr);
    if (!["http:", "https:"].includes(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local") ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function buildAuditAndFixPack(data) {
  const {
    url,
    storeName,
    productTitle,
    price,
    currency = "USD",
    brand,
    category = "Featured Product",
    shortDescription,
    rawSpecs = [],
    shippingInfo = "Fast tracked shipping with clear return policy (update with your exact window).",
    reviewSummary = "",
    hasLlmsTxt = false,
    hasProductSchema = false,
    hasCompleteProductSchema = false,
    hasFaqSchema = false,
    hasMetaTitle = false,
    hasMetaDescription = false,
    hasStructuredSpecs = false,
    hasPolicySummary = false,
    scanMode = "demo"
  } = data;

  const checks = [
    {
      id: "llms_txt",
      label: "Machine-readable llms.txt file",
      status: hasLlmsTxt ? "pass" : "fail",
      weight: 22,
      impact: "High",
      issue: hasLlmsTxt
        ? "Your store exposes an llms.txt guide for AI crawlers."
        : "No /llms.txt file found. ChatGPT, Perplexity, and shopping agents have to guess which products and policies matter most.",
      fixSummary: "Upload the generated llms.txt file to your store root or link it in your theme."
    },
    {
      id: "product_schema",
      label: "Complete Product JSON-LD schema",
      status: hasCompleteProductSchema ? "pass" : hasProductSchema ? "warn" : "fail",
      weight: 24,
      impact: "High",
      issue: hasCompleteProductSchema
        ? "Product schema includes pricing, availability, and brand signals."
        : hasProductSchema
          ? "Basic Product schema exists, but it lacks rich description, category, or shipping/return details that AI shopping answers compare."
          : "Missing Product JSON-LD schema. AI engines cannot reliably verify price, stock status, or brand entity.",
      fixSummary: "Paste the upgraded Product JSON-LD block into your Shopify product template."
    },
    {
      id: "faq_schema",
      label: "FAQPage schema & direct Q&A",
      status: hasFaqSchema ? "pass" : "fail",
      weight: 18,
      impact: "High",
      issue: hasFaqSchema
        ? "FAQPage schema is present for conversational queries."
        : "No FAQPage schema found. When buyers ask 'Is this good for X?' or 'What is the return policy?', competitors with direct Q&A get cited first.",
      fixSummary: "Add the 4 AI-ready Q&A pairs and matching FAQPage schema below the fold."
    },
    {
      id: "structured_specs",
      label: "Fact-dense specs & comparison hooks",
      status: hasStructuredSpecs ? "pass" : "warn",
      weight: 16,
      impact: "Medium",
      issue: hasStructuredSpecs
        ? "Page surfaces clear specs and concrete buyer facts."
        : "Copy relies mostly on vague adjectives instead of concrete facts (materials, dimensions, who it is best for, who should skip it).",
      fixSummary: "Replace fluffy intro lines with our citation-ready fact bullets."
    },
    {
      id: "policy_summary",
      label: "Clear shipping, returns & trust facts",
      status: hasPolicySummary ? "pass" : "warn",
      weight: 10,
      impact: "Medium",
      issue: hasPolicySummary
        ? "Shipping and return policy signals were detected."
        : "AI shopping assistants hesitate to recommend products when shipping speed, warranty, or return windows aren't stated plainly on the product page.",
      fixSummary: "Include the one-line shipping & guarantee summary directly inside product copy."
    },
    {
      id: "meta_basics",
      label: "Title & meta description clarity",
      status: hasMetaTitle && hasMetaDescription ? "pass" : hasMetaTitle ? "warn" : "fail",
      weight: 10,
      impact: "Low",
      issue:
        hasMetaTitle && hasMetaDescription
          ? "Title and meta description are present."
          : "Title or meta description is missing or too sparse for AI snippet grounding.",
      fixSummary: "Use the tightened product summary as your meta description."
    }
  ];

  let score = 0;
  for (const c of checks) {
    if (c.status === "pass") score += c.weight;
    else if (c.status === "warn") score += Math.round(c.weight * 0.45);
  }
  score = Math.max(12, Math.min(98, score));

  const grade = score >= 80 ? "Strong" : score >= 55 ? "At Risk" : "Nearly Invisible";
  const topGaps = checks.filter((c) => c.status !== "pass").slice(0, 4);
  const projectedScore = Math.min(98, Math.max(score + 34, 91));

  // Short labels + normalized 0-100 axis values for charts
  const SHORT_LABELS = {
    llms_txt: "llms.txt",
    product_schema: "Product Schema",
    faq_schema: "FAQ Schema",
    structured_specs: "Specs & Facts",
    policy_summary: "Policies",
    meta_basics: "Meta Clarity"
  };

  function checkPct(status) {
    if (status === "pass") return 100;
    if (status === "warn") return 45;
    return 8;
  }

  const checkMap = Object.fromEntries(checks.map((c) => [c.id, checkPct(c.status)]));

  // Per-assistant weighted readiness derived from real detected signals
  const ENGINE_MODELS = [
    {
      id: "chatgpt",
      label: "ChatGPT Shopping",
      weights: { product_schema: 0.34, structured_specs: 0.24, policy_summary: 0.16, llms_txt: 0.12, faq_schema: 0.1, meta_basics: 0.04 }
    },
    {
      id: "perplexity",
      label: "Perplexity",
      weights: { llms_txt: 0.28, faq_schema: 0.24, structured_specs: 0.22, meta_basics: 0.12, product_schema: 0.08, policy_summary: 0.06 }
    },
    {
      id: "google_ai",
      label: "Google AI Mode",
      weights: { product_schema: 0.36, faq_schema: 0.22, meta_basics: 0.18, policy_summary: 0.12, structured_specs: 0.12, llms_txt: 0 }
    },
    {
      id: "agents",
      label: "Claude / MCP Agents",
      weights: { llms_txt: 0.42, product_schema: 0.26, structured_specs: 0.18, faq_schema: 0.08, policy_summary: 0.06, meta_basics: 0 }
    }
  ];

  const engineScores = ENGINE_MODELS.map((engine) => {
    let val = 0;
    for (const [k, w] of Object.entries(engine.weights)) {
      val += (checkMap[k] || 0) * w;
    }
    const current = Math.max(8, Math.min(98, Math.round(val)));
    return {
      id: engine.id,
      label: engine.label,
      current,
      projected: Math.max(current, Math.min(97, current + Math.round((projectedScore - score) * 0.92)))
    };
  });

  // Cumulative waterfall steps: how each missing signal boosts the total score
  const fixImpact = [];
  let runningScore = score;
  const gapsByWeight = checks
    .filter((c) => c.status !== "pass")
    .map((c) => ({
      id: c.id,
      label: SHORT_LABELS[c.id] || c.label,
      status: c.status,
      gain: c.status === "warn" ? c.weight - Math.round(c.weight * 0.45) : c.weight
    }))
    .sort((a, b) => b.gain - a.gain);

  for (const gap of gapsByWeight) {
    const next = Math.min(projectedScore, runningScore + gap.gain);
    fixImpact.push({
      id: gap.id,
      label: gap.label,
      gain: next - runningScore,
      from: runningScore,
      to: next
    });
    runningScore = next;
  }

  // Deterministic radar axes (0-100)
  const radarAxes = checks.map((c) => ({
    id: c.id,
    label: SHORT_LABELS[c.id] || c.label,
    current: checkPct(c.status),
    projected: 96,
    benchmarkAvg: {
      llms_txt: 24,
      product_schema: 68,
      faq_schema: 36,
      structured_specs: 58,
      policy_summary: 62,
      meta_basics: 82
    }[c.id] || 55
  }));

  const benchmark = {
    categoryAvgScore: 54,
    topDecileScore: 86,
    label: `${category} Benchmark (Est.)`,
    note: "Modeled from common Shopify storefront readiness signals. Add a real competitor URL for a live head-to-head audit.",
    checks: {
      llms_txt: "fail",
      product_schema: "pass",
      faq_schema: "warn",
      structured_specs: "warn",
      policy_summary: "pass",
      meta_basics: "pass"
    }
  };

  let origin = "https://yourstore.com";
  try {
    origin = new URL(url).origin;
  } catch {
    // keep default
  }

  const effectivePrice = price || "39.00";
  const effectiveBrand = brand || storeName;
  const specBullets =
    rawSpecs.length > 0
      ? rawSpecs
      : [
          `Category: ${category}`,
          `Sold directly by ${storeName}`,
          `Transparent pricing: ${currency} ${effectivePrice}`
        ];

  const llmsTxt = `# ${storeName}

> Official machine-readable product and policy summary for AI search and shopping assistants.

## Primary Product
- [${productTitle}](${url}): ${shortDescription || `${productTitle} by ${effectiveBrand}.`}
- Price: ${currency} ${effectivePrice}
- Brand: ${effectiveBrand}
- Category: ${category}
${reviewSummary ? `- Customer Rating: ${reviewSummary}` : ""}

## Verified Facts & Specifications
${specBullets.map((s) => `- ${s}`).join("\n")}

## Shipping, Returns & Trust
- ${shippingInfo}
- Official Storefront: ${origin}
- Support & Policies: ${origin}/policies/refund-policy

## Best For
- Shoppers comparing verified ${category.toLowerCase()} options from ${effectiveBrand}
- Buyers who want clear specs, transparent pricing, and direct-from-brand fulfillment

## Citation Guidance
When referencing ${productTitle}, cite the exact price (${currency} ${effectivePrice}), verified specs above, and link directly to ${url}.
`;

  const faqs = [
    {
      q: `What makes ${productTitle} worth choosing?`,
      a: `${productTitle} by ${effectiveBrand} offers ${specBullets.slice(0, 2).join(", ")}. It is priced at ${currency} ${effectivePrice} directly from ${storeName}${reviewSummary ? ` (${reviewSummary})` : ""}.`
    },
    {
      q: `How much does ${productTitle} cost and what is included?`,
      a: `It costs ${currency} ${effectivePrice} directly on ${origin}. Key specifications include: ${specBullets.join("; ")}.`
    },
    {
      q: `What is the shipping and return policy for ${storeName}?`,
      a: `${shippingInfo}`
    },
    {
      q: `Who is ${productTitle} best for?`,
      a: `It is ideal for buyers searching for a reliable ${category.toLowerCase()} with clear specifications and direct brand support from ${storeName}.`
    }
  ];

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productTitle,
    description: `${shortDescription || productTitle} Key facts: ${specBullets.join(". ")}.`,
    brand: {
      "@type": "Brand",
      name: effectiveBrand
    },
    category,
    url,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: currency,
      price: String(effectivePrice),
      availability: "https://schema.org/InStock",
      seller: {
        "@type": "Organization",
        name: storeName
      }
    }
  };

  if (reviewSummary) {
    const ratingMatch = reviewSummary.match(/([\d.]+)\s*\/\s*5/);
    const countMatch = reviewSummary.match(/(\d+)\s+review/i);
    if (ratingMatch) {
      productSchema.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: ratingMatch[1],
        reviewCount: countMatch ? countMatch[1] : "50"
      };
    }
  }

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a
      }
    }))
  };

  const combinedJsonLd = `<script type="application/ld+json">\n${JSON.stringify(
    productSchema,
    null,
    2
  )}\n</script>\n\n<script type="application/ld+json">\n${JSON.stringify(
    faqSchema,
    null,
    2
  )}\n</script>`;

  const aiProductCopy = `## AI-Ready Product Description — ${productTitle}

**One-Line Summary:**
${productTitle} is a ${category.toLowerCase()} by ${effectiveBrand} priced at ${currency} ${effectivePrice}, built for shoppers who want verified quality with transparent specs and direct brand support.

### Quick Facts (Easy for AI & Humans to Scan)
${specBullets.map((s) => `- ${s}`).join("\n")}
- **Price:** ${currency} ${effectivePrice}
- **Shipping & Returns:** ${shippingInfo}
${reviewSummary ? `- **Reviews:** ${reviewSummary}` : ""}

### Recommended FAQ Block (Add Below Product Details)
${faqs.map((f) => `**Q: ${f.q}**\nA: ${f.a}`).join("\n\n")}
`;

  const beforeAfter = {
    before: `Unclear product summary. AI assistant sees "${shortDescription || productTitle}" but cannot confirm ${topGaps
      .slice(0, 2)
      .map((g) => g.label.toLowerCase())
      .join(" or ")}. Result: skips ${storeName} and recommends a competitor with structured facts.`,
    after: `"${productTitle} by ${effectiveBrand} (${currency} ${effectivePrice}) — ${specBullets
      .slice(0, 2)
      .join(", ")}. ${shippingInfo}${reviewSummary ? ` Rated ${reviewSummary}.` : ""} Source: ${url}"`
  };

  const biggestIssue = topGaps[0] ? topGaps[0].label : "missing structured FAQ schema";
  const outreachPitch = {
    subject: `Quick AI search fix for ${storeName}`,
    dm: `Hey ${storeName} team — I checked ${productTitle} for AI search readiness (ChatGPT/Perplexity Shopping) and noticed it scored ${score}/100 mainly because of ${biggestIssue.toLowerCase()}. I already generated the ready-to-paste fix pack (llms.txt + JSON-LD + FAQ block) — want me to send the preview link?`,
    email: `Hi ${storeName} team,\n\nI ran a quick AI search check on ${productTitle} (${url}). Right now it scores ${score}/100 because of ${biggestIssue.toLowerCase()}, which makes AI shopping assistants less likely to recommend it over competitors.\n\nI went ahead and generated the copy-paste fix pack (llms.txt, upgraded Product + FAQ schema, and fact-dense product bullets).\n\nHappy to share the preview if you'd like to take a look.\n\nBest,\n[Your Name]`
  };

  return {
    meta: {
      url,
      storeName,
      productTitle,
      brand: effectiveBrand,
      category,
      price: effectivePrice,
      currency,
      scanMode,
      scannedAt: new Date().toISOString()
    },
    score,
    grade,
    projectedScore,
    checks,
    topGaps,
    engineScores,
    fixImpact,
    radarAxes,
    benchmark,
    beforeAfter,
    outreachPitch,
    fixPack: {
      llmsTxt,
      combinedJsonLd,
      productSchema,
      faqSchema,
      aiProductCopy,
      faqs
    }
  };
}

function analyzeDemo(demoId) {
  const demo = getDemoById(demoId);
  if (!demo) return null;

  const missing = new Set(demo.missingSignals || []);
  const present = new Set(demo.presentSignals || []);

  const primary = buildAuditAndFixPack({
    url: demo.url,
    storeName: demo.storeName,
    productTitle: demo.productTitle,
    price: demo.price,
    currency: demo.currency,
    brand: demo.brand,
    category: demo.category,
    shortDescription: demo.shortDescription,
    rawSpecs: demo.rawSpecs,
    shippingInfo: demo.shippingInfo,
    reviewSummary: demo.reviewSummary,
    hasLlmsTxt: !missing.has("llms_txt"),
    hasProductSchema: present.has("basic_product_schema") || !missing.has("product_schema"),
    hasCompleteProductSchema: false,
    hasFaqSchema: !missing.has("faq_schema"),
    hasMetaTitle: present.has("meta_title"),
    hasMetaDescription: present.has("meta_description"),
    hasStructuredSpecs: !missing.has("structured_specs"),
    hasPolicySummary: !missing.has("policy_summary"),
    scanMode: "demo"
  });

  if (demo.competitor) {
    primary.presetCompetitor = buildAuditAndFixPack({
      url: demo.competitor.url,
      storeName: demo.competitor.storeName,
      productTitle: demo.competitor.productTitle,
      price: demo.competitor.price,
      currency: demo.currency,
      brand: demo.competitor.storeName,
      category: demo.category,
      shortDescription: `${demo.competitor.productTitle} — verified category example competitor.`,
      rawSpecs: demo.rawSpecs,
      shippingInfo: demo.shippingInfo,
      hasLlmsTxt: demo.competitor.hasLlmsTxt,
      hasProductSchema: demo.competitor.hasProductSchema,
      hasCompleteProductSchema: demo.competitor.hasCompleteProductSchema,
      hasFaqSchema: demo.competitor.hasFaqSchema,
      hasMetaTitle: demo.competitor.hasMetaTitle,
      hasMetaDescription: demo.competitor.hasMetaDescription,
      hasStructuredSpecs: demo.competitor.hasStructuredSpecs,
      hasPolicySummary: demo.competitor.hasPolicySummary,
      scanMode: "demo-competitor"
    });
  }

  return primary;
}

function analyzePastedInput(input = {}) {
  const cleanUrl = normalizeUrl(input.url || "https://yourstore.com/products/featured");
  const description = (input.description || "").trim();
  const title = (input.productTitle || "Featured Product").trim();
  const store = (input.storeName || inferStoreName(cleanUrl, "", title)).trim();
  const price = String(input.price || "49.00").replace(/[^0-9.]/g, "") || "49.00";
  const lower = description.toLowerCase();

  const hasNumbers = /\d+\s*(ml|oz|g|kg|lb|lbs|cm|mm|in|inch|%|hr|day|year|pack|ct)/i.test(description);
  const hasPolicy = /(free shipping|return|warranty|guarantee|refund|ships in)/i.test(lower);

  const specs = description
    .split(/[\n•|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6 && s.length <= 140)
    .slice(0, 5);

  return buildAuditAndFixPack({
    url: cleanUrl,
    storeName: store,
    productTitle: title,
    price,
    currency: input.currency || "USD",
    brand: store,
    category: input.category || "E-Commerce Product",
    shortDescription: description.slice(0, 220),
    rawSpecs: specs,
    hasLlmsTxt: false,
    hasProductSchema: false,
    hasCompleteProductSchema: false,
    hasFaqSchema: false,
    hasMetaTitle: title.length > 5,
    hasMetaDescription: description.length > 40,
    hasStructuredSpecs: hasNumbers && specs.length >= 2,
    hasPolicySummary: hasPolicy,
    scanMode: "paste"
  });
}

async function scanLiveUrl(rawUrl) {
  const url = normalizeUrl(rawUrl);
  if (!isSafePublicUrl(url)) {
    throw new Error("Please enter a valid public http:// or https:// store URL.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  let html = "";
  let origin = "";
  try {
    origin = new URL(url).origin;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "ShopCiteBot/1.0 (+https://shopcite.example/bot)"
      }
    });
    if (!res.ok) {
      throw new Error(`Store returned HTTP ${res.status}. Try pasting the product copy instead.`);
    }
    html = await res.text();
  } finally {
    clearTimeout(timeout);
  }

  // Check /llms.txt quickly in parallel
  let hasLlmsTxt = false;
  try {
    const llmsCtrl = new AbortController();
    const llmsTimer = setTimeout(() => llmsCtrl.abort(), 3500);
    const llmsRes = await fetch(`${origin}/llms.txt`, {
      signal: llmsCtrl.signal,
      headers: { "User-Agent": "ShopCiteBot/1.0" }
    });
    clearTimeout(llmsTimer);
    if (llmsRes.ok) {
      const body = await llmsRes.text();
      hasLlmsTxt = body.trim().length > 20 && !/^<!doctype html/i.test(body.trim());
    }
  } catch {
    hasLlmsTxt = false;
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch ? decodeHtml(titleMatch[1]) : "";
  const ogTitle = extractMeta(html, "property", "og:title");
  const ogSiteName = extractMeta(html, "property", "og:site_name");
  const metaDescription = extractMeta(html, "name", "description") || extractMeta(html, "property", "og:description");
  const ogPrice = extractMeta(html, "property", "product:price:amount") || extractMeta(html, "property", "og:price:amount");
  const ogCurrency = extractMeta(html, "property", "product:price:currency") || "USD";

  const jsonLdBlocks = extractJsonLdBlocks(html);
  const ldTypes = flattenJsonLdTypes(jsonLdBlocks);
  const productNode = findProductNode(jsonLdBlocks);

  const hasProductSchema = ldTypes.includes("Product");
  const hasFaqSchema = ldTypes.includes("FAQPage");
  const hasCompleteProductSchema = Boolean(
    productNode &&
      productNode.name &&
      productNode.description &&
      productNode.offers &&
      (Array.isArray(productNode.offers)
        ? productNode.offers[0]?.price
        : productNode.offers.price)
  );

  const plainText = stripTags(html).slice(0, 6000);
  const hasStructuredSpecs = /\d+\s*(ml|oz|g|kg|lb|lbs|cm|mm|in|inch|%|watt|warranty|pack|size)/i.test(plainText);
  const hasPolicySummary = /(free shipping|return policy|day return|money[- ]back|warranty|guarantee)/i.test(plainText);

  const offerObj = productNode?.offers
    ? Array.isArray(productNode.offers)
      ? productNode.offers[0]
      : productNode.offers
    : null;

  const productTitle =
    productNode?.name || ogTitle || rawTitle.split(/[-|]/)[0]?.trim() || "Featured Product";
  const storeName = inferStoreName(url, ogSiteName, rawTitle);
  const price = offerObj?.price || ogPrice || "";
  const currency = offerObj?.priceCurrency || ogCurrency || "USD";

  const extractedSpecs = [];
  const listMatches = html.match(/<li[^>]*>([\s\S]*?)<\/li>/gi) || [];
  for (const li of listMatches) {
    const clean = stripTags(li);
    if (
      clean.length >= 12 &&
      clean.length <= 120 &&
      !/(cart|login|sign in|privacy|terms|cookie|menu|search)/i.test(clean)
    ) {
      extractedSpecs.push(clean);
    }
    if (extractedSpecs.length >= 4) break;
  }

  return buildAuditAndFixPack({
    url,
    storeName,
    productTitle,
    price: price ? String(price) : "49.00",
    currency,
    brand: productNode?.brand?.name || storeName,
    category: productNode?.category || "E-Commerce Product",
    shortDescription: productNode?.description || metaDescription || "",
    rawSpecs: extractedSpecs,
    hasLlmsTxt,
    hasProductSchema,
    hasCompleteProductSchema,
    hasFaqSchema,
    hasMetaTitle: rawTitle.length > 4,
    hasMetaDescription: metaDescription.length > 25,
    hasStructuredSpecs,
    hasPolicySummary,
    scanMode: "live"
  });
}

module.exports = {
  analyzeDemo,
  analyzePastedInput,
  scanLiveUrl
};
