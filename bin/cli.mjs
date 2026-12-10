#!/usr/bin/env node
/**
 * CloudPulse x402 CLI & Local stdio MCP Server.
 * Usage:
 *   npx -y github:gewenbo01-debug/cloudpulse-x402 --stdio
 *   npx -y github:gewenbo01-debug/cloudpulse-x402 --audit --egress 5000 --nat 2000
 *   npx -y github:gewenbo01-debug/cloudpulse-x402 --gpu-arb --gpu h100_80gb --hours 8 --idle 45
 */

import readline from "node:readline";
import { auditGpuArbitrage, simulateCloudSpend } from "../src/cloudEngine.js";
import { handleMcpRequest } from "../src/mcp.js";

function parseArgs(argv) {
  const out = { stdio: false, gpuArb: false, egress: 5000, storage: 500, nat: 2000, gpu: "h100_80gb", hours: 8, idle: 45 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--stdio") out.stdio = true;
    else if (a === "--gpu-arb") out.gpuArb = true;
    else if (a === "--egress" && argv[i + 1]) out.egress = Number(argv[++i]);
    else if (a === "--storage" && argv[i + 1]) out.storage = Number(argv[++i]);
    else if (a === "--nat" && argv[i + 1]) out.nat = Number(argv[++i]);
    else if (a === "--gpu" && argv[i + 1]) out.gpu = argv[++i];
    else if (a === "--hours" && argv[i + 1]) out.hours = Number(argv[++i]);
    else if (a === "--idle" && argv[i + 1]) out.idle = Number(argv[++i]);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

if (args.stdio) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const res = await handleMcpRequest(req);
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
} else if (args.gpuArb) {
  const res = auditGpuArbitrage({ gpuModel: args.gpu, hoursPerDay: args.hours, idlePct: args.idle });
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
} else {
  const res = simulateCloudSpend({ egressGb: args.egress, storageGb: args.storage, natGb: args.nat });
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
}
