/**
 * Unified HTTP Router for CloudPulse x402 (Vercel Serverless + Node HTTP).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  auditGpuArbitrage,
  probeEndpointEgress,
  simulateCloudSpend,
  validateEgressInput,
  validateGpuInput,
} from "./cloudEngine.js";
import { CANONICAL_URL, PRICING, SERVICE_ID, SERVICE_VERSION } from "./config.js";
import {
  buildAgentCard,
  buildLlmsTxt,
  buildMcpDiscovery,
  buildOpenApiSpec,
  buildRobotsTxt,
  buildSitemapXml,
  buildX402Discovery,
} from "./discovery.js";
import { handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import { buildZipBuffer, getKitManifest, verifyOnChainStablecoinOrder, verifyOrderToken } from "./txVerifier.js";
import { verifyAndSettleX402 } from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICON_PATH = path.resolve(__dirname, "../public/icon.svg");
const OG_IMAGE_PATH = path.resolve(__dirname, "../public/og.png");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization, Mcp-Session-Id",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendJson(res, status, data, extraHeaders = {}, isHead = false) {
  res.writeHead(status, corsHeaders({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders }));
  res.end(isHead ? undefined : JSON.stringify(data, null, 2));
}

function sendText(res, status, text, contentType = "text/plain; charset=utf-8", isHead = false) {
  res.writeHead(status, corsHeaders({ "Content-Type": contentType }));
  res.end(isHead ? undefined : text);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (String(host).startsWith("127.0.0.1") || String(host).startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function routeRequest(req, res, deps = {}) {
  const rawMethod = String(req.method || "GET").toUpperCase();
  if (rawMethod === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    return res.end();
  }
  const isHead = rawMethod === "HEAD";
  const method = isHead ? "GET" : rawMethod;
  const fetchFn = deps.fetchFn || fetch;
  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url || "/", baseUrl);
  const pathname = urlObj.pathname;
  const query = Object.fromEntries(urlObj.searchParams.entries());

  if (pathname === "/icon.svg" && method === "GET") {
    return sendText(res, 200, fs.readFileSync(ICON_PATH, "utf8"), "image/svg+xml; charset=utf-8", isHead);
  }
  if (pathname === "/og.png" && method === "GET" && fs.existsSync(OG_IMAGE_PATH)) {
    res.writeHead(200, corsHeaders({ "Content-Type": "image/png" }));
    return res.end(isHead ? undefined : fs.readFileSync(OG_IMAGE_PATH));
  }
  if (pathname === "/api/health" && method === "GET") {
    return sendJson(res, 200, { ok: true, service: SERVICE_ID, version: SERVICE_VERSION }, {}, isHead);
  }
  if ((pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402" || pathname === "/api/x402/catalog") && method === "GET") {
    return sendJson(res, 200, buildX402Discovery(baseUrl), {}, isHead);
  }
  if (pathname === "/.well-known/mcp.json" && method === "GET") {
    return sendJson(res, 200, buildMcpDiscovery(baseUrl), {}, isHead);
  }
  if ((pathname === "/.well-known/agent-card.json" || pathname === "/.well-known/agent.json") && method === "GET") {
    return sendJson(res, 200, buildAgentCard(baseUrl), {}, isHead);
  }
  if (pathname === "/openapi.json" && method === "GET") {
    return sendJson(res, 200, buildOpenApiSpec(baseUrl), {}, isHead);
  }
  if (pathname === "/llms.txt" && method === "GET") {
    return sendText(res, 200, buildLlmsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }
  if (pathname === "/robots.txt" && method === "GET") {
    return sendText(res, 200, buildRobotsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }
  if (pathname === "/sitemap.xml" && method === "GET") {
    return sendText(res, 200, buildSitemapXml(baseUrl), "application/xml; charset=utf-8", isHead);
  }
  if (pathname === "/api/kit-manifest" && method === "GET") {
    return sendJson(res, 200, { ok: true, ...getKitManifest() }, {}, isHead);
  }
  if (pathname === "/api/sample/egress-audit" && method === "GET") {
    const cloud = simulateCloudSpend({ egressGb: 5000, storageGb: 500, requestsMillion: 25, natGb: 2000, dbGb: 50 });
    const gpu = auditGpuArbitrage({ gpuModel: "h100_80gb", gpuCount: 1, hoursPerDay: 8, idlePct: 45 });
    return sendJson(res, 200, { ok: true, cloudEgress: cloud, gpuArbitrage: gpu }, {}, isHead);
  }
  if (pathname === "/api/simulate" && (method === "GET" || method === "POST")) {
    let params = query;
    if (method === "POST") {
      try {
        params = { ...query, ...(await readJsonBody(req)) };
      } catch {
        return sendJson(res, 400, { ok: false, error: "Invalid JSON body" });
      }
    }
    const cloud = simulateCloudSpend(params);
    if (!cloud.ok) return sendJson(res, cloud.status || 400, cloud, {}, isHead);
    const gpu = auditGpuArbitrage(params);
    if (!gpu.ok) return sendJson(res, gpu.status || 400, gpu, {}, isHead);
    return sendJson(res, 200, { ok: true, cloudEgress: cloud, gpuArbitrage: gpu }, {}, isHead);
  }
  if (pathname === "/api/probe" && (method === "GET" || method === "POST")) {
    let params = query;
    if (method === "POST") {
      try {
        params = { ...query, ...(await readJsonBody(req)) };
      } catch {
        return sendJson(res, 400, { ok: false, error: "Invalid JSON body" });
      }
    }
    const result = await probeEndpointEgress(params.url, { fetchFn });
    return sendJson(res, result.ok ? 200 : result.status || 400, result, {}, isHead);
  }

  if (pathname === "/api/egress-audit" && (method === "GET" || method === "POST")) {
    let bodyObj = {};
    if (method === "POST") {
      try {
        bodyObj = await readJsonBody(req);
      } catch {
        bodyObj = {};
      }
    }
    const params = { ...query, ...bodyObj };
    const gate = await verifyAndSettleX402({
      headers: req.headers,
      amountAtomic: PRICING.egressAuditAtomic,
      resourceUrl: `${baseUrl}/api/egress-audit`,
      description: "10-Provider Cloud Egress, AWS NAT Gateway Tax & Optional Live URL Probe Audit ($0.01 Base USDC).",
      routePath: "/api/egress-audit",
      preVerifyFn: () => validateEgressInput(params),
      fetchFn,
    });
    if (!gate.paid) return sendJson(res, gate.status, gate.body, gate.headers, isHead);
    const result = simulateCloudSpend(params);
    let urlProbe = null;
    if (params.url) {
      urlProbe = await probeEndpointEgress(params.url, { fetchFn });
    }
    return sendJson(
      res,
      200,
      { ...result, urlProbe, payment: { payer: gate.payer, transaction: gate.transaction } },
      gate.headers,
      isHead
    );
  }

  if (pathname === "/api/gpu-arbitrage" && (method === "GET" || method === "POST")) {
    let bodyObj = {};
    if (method === "POST") {
      try {
        bodyObj = await readJsonBody(req);
      } catch {
        bodyObj = {};
      }
    }
    const params = { ...query, ...bodyObj };
    const gate = await verifyAndSettleX402({
      headers: req.headers,
      amountAtomic: PRICING.gpuArbitrageAtomic,
      resourceUrl: `${baseUrl}/api/gpu-arbitrage`,
      description: "6-Provider GPU Cloud Arbitrage & Auto-Idle Shutdown Audit ($0.01 Base USDC).",
      routePath: "/api/gpu-arbitrage",
      preVerifyFn: () => validateGpuInput(params),
      fetchFn,
    });
    if (!gate.paid) return sendJson(res, gate.status, gate.body, gate.headers, isHead);
    const result = auditGpuArbitrage(params);
    return sendJson(
      res,
      200,
      { ...result, payment: { payer: gate.payer, transaction: gate.transaction } },
      gate.headers,
      isHead
    );
  }

  if (pathname === "/api/verify-tx" && method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { ok: false, error: "Invalid JSON body" });
    }
    const resObj = await verifyOnChainStablecoinOrder({ chain: body.chain, txHash: body.txHash }, { fetchFn });
    return sendJson(res, resObj.ok ? 200 : 400, resObj);
  }

  if (pathname === "/api/download-kit" && method === "GET") {
    const claims = verifyOrderToken(query.token);
    if (!claims) return sendJson(res, 401, { ok: false, error: "Invalid or expired kit license token" });
    const zipBuf = buildZipBuffer();
    res.writeHead(
      200,
      corsHeaders({
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="cloudpulse-infra-kit-v1.0.zip"',
        "Content-Length": String(zipBuf.length),
      })
    );
    return res.end(isHead ? undefined : zipBuf);
  }

  if (pathname === "/mcp" && method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    }
    const rpcRes = await handleMcpRequest(body, { fetchFn });
    return sendJson(res, 200, rpcRes);
  }

  if (pathname === "/badge.svg" && method === "GET") {
    return sendText(res, 200, renderBadgeSvg(query), "image/svg+xml; charset=utf-8", isHead);
  }
  if (pathname === "/report" && method === "GET") {
    return sendText(res, 200, renderReportPage(query), "text/html; charset=utf-8", isHead);
  }
  if (pathname.startsWith("/guides/") && method === "GET") {
    const slug = pathname.replace(/^\/guides\//, "").replace(/\/$/, "");
    const html = renderGuidePage(slug);
    if (html) return sendText(res, 200, html, "text/html; charset=utf-8", isHead);
  }
  if (pathname === "/" && method === "GET") {
    return sendText(res, 200, renderHomePage(), "text/html; charset=utf-8", isHead);
  }

  return sendJson(res, 404, { ok: false, error: "Not found", path: pathname }, {}, isHead);
}
