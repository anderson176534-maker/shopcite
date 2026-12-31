/**
 * Realistic sample Shopify/e-commerce product pages so users can test
 * ShopCite in one click even before scanning a live store.
 */
const DEMO_STORES = [
  {
    id: "sola-skincare",
    label: "Skincare Store",
    storeName: "Sola Botanics",
    url: "https://solabotanics.example/products/dew-vitamin-c-serum",
    productTitle: "Dew 15% Vitamin C Brightening Serum",
    price: "42.00",
    currency: "USD",
    brand: "Sola Botanics",
    category: "Facial Serum",
    shortDescription:
      "Daily brightening serum that brings back your natural glow. Lightweight, vegan, and made for everyday confidence.",
    rawSpecs: [
      "30ml / 1.0 fl oz dropper bottle",
      "15% L-Ascorbic Acid, Ferulic Acid, Vitamin E",
      "Fragrance-free, sensitive skin tested"
    ],
    shippingInfo: "Free US shipping over $50. 30-day empty-bottle returns.",
    reviewSummary: "4.8 / 5 from 312 reviews",
    missingSignals: ["llms_txt", "faq_schema", "structured_specs", "comparison_facts", "policy_summary"],
    presentSignals: ["meta_title", "basic_product_schema"],
    competitor: {
      storeName: "Lumina Derm",
      url: "https://luminaderm.example/products/c-glow-serum",
      productTitle: "C+ Ferulic Daily Antioxidant Serum",
      price: "48.00",
      hasLlmsTxt: true,
      hasProductSchema: true,
      hasCompleteProductSchema: true,
      hasFaqSchema: true,
      hasMetaTitle: true,
      hasMetaDescription: true,
      hasStructuredSpecs: true,
      hasPolicySummary: false
    }
  },
  {
    id: "roastcraft-coffee",
    label: "Specialty Coffee",
    storeName: "RoastCraft Goods",
    url: "https://roastcraft.example/products/single-origin-ethiopia-beans",
    productTitle: "Ethiopia Yirgacheffe Whole Bean Coffee",
    price: "21.00",
    currency: "USD",
    brand: "RoastCraft Goods",
    category: "Whole Bean Coffee",
    shortDescription:
      "Hand-roasted in small batches every Tuesday. Bright floral cup with hints of bergamot and stone fruit.",
    rawSpecs: [
      "12 oz (340g) valve bag",
      "Washed process, light-medium roast",
      "Altitude: 1,950–2,100m, Grade 1"
    ],
    shippingInfo: "Ships within 24 hours of roasting. Free shipping on 2+ bags.",
    reviewSummary: "4.9 / 5 from 184 reviews",
    missingSignals: ["llms_txt", "product_schema", "faq_schema", "meta_description", "policy_summary"],
    presentSignals: ["meta_title"],
    competitor: {
      storeName: "Peak Roast Co.",
      url: "https://peakroast.example/products/ethiopia-washed",
      productTitle: "Washed Ethiopia Single-Origin Beans",
      price: "23.00",
      hasLlmsTxt: false,
      hasProductSchema: true,
      hasCompleteProductSchema: true,
      hasFaqSchema: true,
      hasMetaTitle: true,
      hasMetaDescription: true,
      hasStructuredSpecs: true,
      hasPolicySummary: true
    }
  },
  {
    id: "formdesk-chair",
    label: "Home Office",
    storeName: "FormDesk Studio",
    url: "https://formdesk.example/products/aero-mesh-ergonomic-chair",
    productTitle: "Aero Mesh Ergonomic Desk Chair",
    price: "349.00",
    currency: "USD",
    brand: "FormDesk Studio",
    category: "Ergonomic Office Chair",
    shortDescription:
      "Built for long focus sessions. Breathable Korean mesh, adjustable lumbar support, and clean modern lines.",
    rawSpecs: [
      "Weight capacity: 300 lbs (136 kg)",
      "Seat height: 17.5\" to 21.5\" adjustable",
      "4D armrests + 10-year frame warranty"
    ],
    shippingInfo: "Free ground shipping (3–5 business days). 60-day home trial.",
    reviewSummary: "4.7 / 5 from 96 reviews",
    missingSignals: ["llms_txt", "faq_schema", "structured_specs", "comparison_facts"],
    presentSignals: ["meta_title", "meta_description", "basic_product_schema"],
    competitor: {
      storeName: "Kinetix Seating",
      url: "https://kinetixseating.example/products/task-pro-mesh",
      productTitle: "TaskPro Ergonomic Mesh Chair",
      price: "389.00",
      hasLlmsTxt: true,
      hasProductSchema: true,
      hasCompleteProductSchema: true,
      hasFaqSchema: false,
      hasMetaTitle: true,
      hasMetaDescription: true,
      hasStructuredSpecs: true,
      hasPolicySummary: true
    }
  }
];

function getDemoById(id) {
  return DEMO_STORES.find((store) => store.id === id) || null;
}

module.exports = { DEMO_STORES, getDemoById };
