/**
 * Streamable HTTP + stdio MCP Server for CloudPulse x402 (4 read-only annotated tools).
 */

import { auditGpuArbitrage, probeEndpointEgress, simulateCloudSpend } from "./cloudEngine.js";
import { SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";

const READONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const MCP_TOOLS = [
  {
    name: "simulate_cloud_egress",
    description:
      "Compare monthly cloud hosting, database, and CDN bills across 10 providers (Vercel Pro, AWS EC2+NAT, CloudFront, Cloudflare R2+Workers, Hetzner, DigitalOcean, Fly.io, Railway, Supabase, Neon) and return bill-shock flags plus a concrete migration plan.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["egressGb"],
      properties: {
        egressGb: { type: "number", description: "Monthly outbound bandwidth in GB (e.g. 5000 for 5 TB)." },
        storageGb: { type: "number", description: "Object/asset storage footprint in GB (default 500)." },
        requestsMillion: { type: "number", description: "Monthly HTTP requests in millions (default 25)." },
        natGb: { type: "number", description: "Monthly AWS NAT Gateway traffic in GB (default 2000)." },
        dbGb: { type: "number", description: "Database storage size in GB (default 50)." },
        seats: { type: "integer", description: "Team seats for per-seat PaaS plans (default 1)." },
      },
    },
  },
  {
    name: "audit_gpu_arbitrage",
    description:
      "Compare monthly GPU compute spend and idle waste across 6 providers (Vast.ai, RunPod Community/Secure, Lambda Cloud, Modal Serverless, AWS EC2) for H100 80GB, A100 80GB, L40S 48GB, RTX 4090, or A10G workloads.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["gpuModel"],
      properties: {
        gpuModel: {
          type: "string",
          enum: ["h100_80gb", "a100_80gb", "l40s_48gb", "rtx_4090_24gb", "a10g_24gb"],
          description: "Target GPU model.",
        },
        gpuCount: { type: "integer", description: "Number of GPUs (default 1)." },
        hoursPerDay: { type: "number", description: "Active GPU workload hours/day (default 8)." },
        idlePct: { type: "number", description: "Unstopped idle GPU time percentage (default 45)." },
        daysPerMonth: { type: "integer", description: "Active days per month (default 30)." },
      },
    },
  },
  {
    name: "probe_url_egress_cost",
    description:
      "Inspect a public HTTPS endpoint for CDN headers, compression, Cache-Control edge hit suitability, and projected 10M-request egress cost on Vercel Pro vs Cloudflare R2.",
    annotations: { ...READONLY_ANNOTATIONS, openWorldHint: true },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http(s) URL to probe safely." },
      },
    },
  },
  {
    name: "compare_serverless_vs_vps",
    description:
      "Compare Cloudflare R2 + Workers, Hetzner CPX31 + Caddy, and Vercel Pro side-by-side at a given monthly bandwidth tier.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["egressGb"],
      properties: {
        egressGb: { type: "number", description: "Monthly outbound egress in GB." },
        storageGb: { type: "number", description: "Static/media storage in GB (default 500)." },
      },
    },
  },
];

export async function handleMcpRequest(body, opts = {}) {
  if (!body || typeof body !== "object") {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request" } };
  }
  const { id = null, method, params = {} } = body;

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVICE_NAME, title: SERVICE_ID, version: SERVICE_VERSION },
      },
    };
  }
  if (method === "notifications/initialized" || method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }
  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};
    try {
      let payload;
      if (toolName === "simulate_cloud_egress") {
        payload = simulateCloudSpend(args);
      } else if (toolName === "audit_gpu_arbitrage") {
        payload = auditGpuArbitrage(args);
      } else if (toolName === "probe_url_egress_cost") {
        payload = await probeEndpointEgress(args.url, opts);
      } else if (toolName === "compare_serverless_vs_vps") {
        const sim = simulateCloudSpend({ egressGb: args.egressGb, storageGb: args.storageGb ?? 500 });
        payload = sim.ok
          ? {
              ok: true,
              egressGb: sim.inputs.egressGb,
              comparison: sim.providers.filter((p) =>
                ["cloudflare_r2_workers", "hetzner_caddy", "vercel_pro"].includes(p.id)
              ),
              summary: sim.summary,
            }
          : sim;
      } else {
        return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${toolName}` } };
      }

      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          isError: payload?.ok === false,
        },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify({ ok: false, error: err?.message || "Tool error" }) }],
          isError: true,
        },
      };
    }
  }
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unsupported method: ${method}` } };
}
