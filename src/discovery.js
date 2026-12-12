/**
 * Machine-readable discovery documents for CloudPulse x402.
 */

import {
  CANONICAL_URL,
  GUIDE_SLUGS,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { buildPaymentRequiredBody } from "./x402.js";

export function buildX402Discovery(baseUrl = CANONICAL_URL) {
  const paidChallenge = buildPaymentRequiredBody({
    amountAtomic: PRICING.egressAuditAtomic,
    resourceUrl: `${baseUrl}/api/egress-audit`,
    description:
      "10-provider Cloud & Serverless Egress TCO, AWS NAT Gateway tax & Cloudflare R2 offload savings audit ($0.01 Base USDC).",
    routePath: "/api/egress-audit",
  });

  return {
    x402Version: 2,
    service: SERVICE_NAME,
    serviceId: SERVICE_ID,
    version: SERVICE_VERSION,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    resources: [
      `${baseUrl}/api/egress-audit`,
      `${baseUrl}/api/gpu-arbitrage`,
      `${baseUrl}/api/simulate`,
      `${baseUrl}/api/sample/egress-audit`,
    ],
    sampleUrl: `${baseUrl}/api/sample/egress-audit`,
    accepts: paidChallenge.accepts,
    extensions: paidChallenge.extensions,
    mcp: `${baseUrl}/mcp`,
    agentCard: `${baseUrl}/.well-known/agent-card.json`,
    openapi: `${baseUrl}/openapi.json`,
    llms: `${baseUrl}/llms.txt`,
  };
}

export function buildMcpDiscovery(baseUrl = CANONICAL_URL) {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: SERVICE_ID,
    title: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Cloud egress shock, AWS NAT tax, and H100/A100 GPU cost arbitrage engine via MCP & x402.",
    url: baseUrl,
    remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
  };
}

export function buildAgentCard(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_NAME,
    description:
      "Autonomous Cloud Egress & GPU Cost Arbitrage Engine. Models 10 cloud/DB/edge providers (Vercel, AWS NAT/EC2, Cloudflare R2, Hetzner, Supabase, Neon) and 6 GPU clouds (H100/A100/L40S/4090) plus live URL cache-control probes.",
    url: `${baseUrl}/api/egress-audit`,
    version: SERVICE_VERSION,
    provider: { organization: "Psyverse", url: "https://psyverse.fun" },
    documentationUrl: `${baseUrl}/llms.txt`,
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json"],
    skills: [
      {
        id: "cloud-egress-and-gpu-arbitrage",
        name: "Cloud Egress TCO & GPU Arbitrage Oracle",
        description:
          "Quantify Vercel/AWS NAT egress overages, rank 10 hosting/DB options, and optimize H100/A100/4090 GPU idle burn.",
        tags: ["cloud-egress", "aws-nat-gateway", "vercel-pricing", "gpu-arbitrage", "base-usdc"],
        examples: [
          "egressGb=5000&storageGb=500&natGb=2000&requestsMillion=25",
          "gpuModel=h100_80gb&gpuCount=2&hoursPerDay=8&idlePct=45",
        ],
      },
    ],
    payment: {
      protocol: "x402",
      priceUsd: PRICING.egressAuditUsd,
      network: "eip155:8453",
      asset: "USDC",
      payTo: PAY_TO_ADDRESS,
    },
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-dependency Cloud Egress Shock, AWS NAT Tax, GPU Cloud Arbitrage & Live Cache Probe API.",
      "x-guidance":
        "Use FREE GET /api/simulate, /api/probe, or /api/sample/egress-audit first. Use PAID GET/POST /api/egress-audit ($0.01) or /api/gpu-arbitrage ($0.01) via Base USDC x402.",
      contact: { name: "GeWenbo (gewenbo.eth)", url: "https://psyverse.fun/payment" },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": { get: { summary: "Health check", security: [], responses: { 200: { description: "Healthy" } } } },
      "/api/sample/egress-audit": {
        get: { summary: "Free sample 5 TB egress & AWS NAT Gateway cost breakdown", security: [], responses: { 200: { description: "JSON breakdown" } } },
      },
      "/api/simulate": {
        get: {
          summary: "Free interactive 10-provider Cloud Egress & GPU Arbitrage comparison",
          security: [],
          parameters: [
            { name: "egressGb", in: "query", schema: { type: "number", default: 5000 } },
            { name: "storageGb", in: "query", schema: { type: "number", default: 500 } },
            { name: "natGb", in: "query", schema: { type: "number", default: 2000 } },
            { name: "gpuModel", in: "query", schema: { type: "string", default: "h100_80gb" } },
          ],
          responses: { 200: { description: "Simulation output" } },
        },
      },
      "/api/probe": {
        get: {
          summary: "Free SSRF-protected live URL CDN, compression & egress cost probe",
          security: [],
          parameters: [{ name: "url", in: "query", schema: { type: "string", format: "uri" } }],
          responses: { 200: { description: "Live probe telemetry" } },
        },
      },
      "/api/egress-audit": {
        get: {
          summary: "Paid ($0.01 Base USDC x402) 10-Provider Cloud Egress, NAT Tax & Optional URL Probe Audit",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          parameters: [
            { name: "egressGb", in: "query", schema: { type: "number", default: 5000 } },
            { name: "storageGb", in: "query", schema: { type: "number", default: 500 } },
            { name: "natGb", in: "query", schema: { type: "number", default: 2000 } },
            { name: "url", in: "query", schema: { type: "string", format: "uri" } },
          ],
          responses: {
            200: { description: "Full cloud egress audit" },
            402: { description: "x402 Payment Required ($0.01 Base USDC)" },
          },
        },
        post: {
          summary: "Paid ($0.01 Base USDC x402) 10-Provider Cloud Egress Audit (POST)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          requestBody: {
            required: false,
            content: { "application/json": { schema: { type: "object", properties: { egressGb: { type: "number", default: 5000 }, storageGb: { type: "number", default: 500 }, natGb: { type: "number", default: 2000 }, url: { type: "string", format: "uri" } } } } },
          },
          responses: {
            200: { description: "Full cloud egress audit" },
            402: { description: "x402 Payment Required ($0.01 Base USDC)" },
          },
        },
      },
      "/api/gpu-arbitrage": {
        get: {
          summary: "Paid ($0.01 Base USDC x402) 6-Provider GPU Arbitrage & Auto-Idle Burn Matrix",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          parameters: [
            { name: "gpuModel", in: "query", schema: { type: "string", default: "h100_80gb" } },
            { name: "gpuCount", in: "query", schema: { type: "integer", default: 1 } },
            { name: "hoursPerDay", in: "query", schema: { type: "number", default: 8 } },
            { name: "idlePct", in: "query", schema: { type: "number", default: 45 } },
          ],
          responses: {
            200: { description: "GPU arbitrage matrix" },
            402: { description: "x402 Payment Required ($0.01 Base USDC)" },
          },
        },
        post: {
          summary: "Paid ($0.01 Base USDC x402) GPU Arbitrage Audit (POST)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          requestBody: {
            required: false,
            content: { "application/json": { schema: { type: "object", properties: { gpuModel: { type: "string", default: "h100_80gb" }, gpuCount: { type: "integer", default: 1 }, hoursPerDay: { type: "number", default: 8 }, idlePct: { type: "number", default: 45 } } } } },
          },
          responses: {
            200: { description: "GPU arbitrage matrix" },
            402: { description: "x402 Payment Required ($0.01 Base USDC)" },
          },
        },
      },
      "/api/kit-manifest": {
        get: { summary: "Inspect $19 CloudPulse Infra Guard Kit v1.0 file manifest", security: [], responses: { 200: { description: "Manifest JSON" } } },
      },
      "/api/verify-tx": {
        post: { summary: "Verify 5-chain USDC/USDT tx hash to unlock $19 Infra Guard Kit ZIP", security: [], responses: { 200: { description: "License token and download URL" } } },
      },
      "/mcp": {
        post: { summary: "Streamable HTTP MCP server (4 read-only annotated tools)", security: [], responses: { 200: { description: "JSON-RPC response" } } },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}

> Cloud egress shock, AWS NAT tax, and H100/A100 GPU cost arbitrage engine via MCP & x402.

## Endpoints
- Free sample: ${baseUrl}/api/sample/egress-audit
- Free simulation: ${baseUrl}/api/simulate?egressGb=5000&storageGb=500&natGb=2000&gpuModel=h100_80gb
- Free live URL egress probe: ${baseUrl}/api/probe?url=https://sovereign-ai.psyverse.fun
- Paid x402 egress audit ($0.01 Base USDC): ${baseUrl}/api/egress-audit
- Paid x402 GPU arbitrage ($0.01 Base USDC): ${baseUrl}/api/gpu-arbitrage
- MCP Streamable HTTP: ${baseUrl}/mcp
- Digital Kit ($19 USDC/USDT on 5 EVM chains or PayPal): ${baseUrl}/#kit

## Guides
${GUIDE_SLUGS.map((s) => `- ${baseUrl}/guides/${s}`).join("\n")}
`;
}

export function buildRobotsTxt(baseUrl = CANONICAL_URL) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
}

export function buildSitemapXml(baseUrl = CANONICAL_URL) {
  const urls = ["/", "/report", ...GUIDE_SLUGS.map((s) => `/guides/${s}`)];
  const entries = urls
    .map(
      (u) =>
        `  <url><loc>${baseUrl}${u}</loc><changefreq>weekly</changefreq><priority>${u === "/" ? "1.0" : "0.8"}</priority></url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
