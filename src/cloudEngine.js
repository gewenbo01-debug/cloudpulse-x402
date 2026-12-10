/**
 * Deterministic Cloud Egress Shock, AWS NAT Tax, GPU Arbitrage & Live URL Egress Probe Engine.
 */

import net from "node:net";

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /\.localhost$/i,
  /^metadata\.google\.internal$/i,
];

function isPrivateIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateIpv6(ip) {
  const norm = ip.toLowerCase();
  if (norm === "::1" || norm === "::") return true;
  if (norm.startsWith("fc") || norm.startsWith("fd") || norm.startsWith("fe80")) return true;
  if (norm.startsWith("::ffff:")) {
    const v4 = norm.slice(7);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
  }
  return false;
}

export function assertSafePublicUrl(rawUrl) {
  const text = String(rawUrl || "").trim();
  if (!text || text.length > 512) {
    return { ok: false, status: 400, error: "Valid public http(s) URL (<= 512 chars) is required" };
  }
  let parsed;
  try {
    parsed = new URL(text.startsWith("http://") || text.startsWith("https://") ? text : `https://${text}`);
  } catch {
    return { ok: false, status: 400, error: "Malformed URL" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, status: 400, error: "Only http and https protocols are allowed" };
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!host || PRIVATE_HOST_PATTERNS.some((re) => re.test(host))) {
    return { ok: false, status: 400, error: "Private or internal hostnames are blocked" };
  }
  const ipVer = net.isIP(host);
  if (ipVer === 4 && isPrivateIpv4(host)) {
    return { ok: false, status: 400, error: "Private IPv4 ranges are blocked" };
  }
  if (ipVer === 6 && isPrivateIpv6(host)) {
    return { ok: false, status: 400, error: "Private IPv6 ranges are blocked" };
  }
  return { ok: true, url: parsed.toString(), host };
}

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function num(v, fallback, min = 0, max = 10_000_000) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function validateEgressInput(params = {}) {
  const egressGb = Number(params.egressGb ?? 5000);
  if (!Number.isFinite(egressGb) || egressGb < 0 || egressGb > 5_000_000) {
    return { ok: false, status: 400, error: "egressGb must be a finite number between 0 and 5000000" };
  }
  return { ok: true };
}

export function simulateCloudSpend(params = {}) {
  const check = validateEgressInput(params);
  if (!check.ok) return check;

  const egressGb = num(params.egressGb, 5000, 0, 5_000_000);
  const storageGb = num(params.storageGb, 500, 0, 5_000_000);
  const requestsMillion = num(params.requestsMillion, 25, 0, 100_000);
  const natGb = num(params.natGb, 2000, 0, 5_000_000);
  const dbGb = num(params.dbGb, 50, 0, 100_000);
  const seats = Math.max(1, Math.round(num(params.seats, 1, 1, 200)));

  const models = [
    {
      id: "cloudflare_r2_workers",
      name: "Cloudflare R2 + Workers Paid",
      category: "Zero-Egress Edge",
      baseUsd: 5,
      egressUsd: 0,
      storageUsd: Math.max(0, storageGb - 10) * 0.015,
      requestUsd: Math.max(0, requestsMillion - 10) * 0.3,
      natUsd: 0,
      egressPerGbMarginal: 0,
      notes: "Zero bandwidth egress fees; Class B operations $0.36/M cached via Worker.",
    },
    {
      id: "hetzner_caddy",
      name: "Hetzner Cloud CPX31 + Caddy CDN",
      category: "High-Quota VPS",
      baseUsd: 16.5,
      egressUsd: Math.max(0, (egressGb - 20000) / 1000) * 1.1,
      storageUsd: storageGb * 0.048,
      requestUsd: 0,
      natUsd: 0,
      egressPerGbMarginal: 0.0011,
      notes: "20 TB egress included per node; extra TB ~$1.10/TB (~$0.0011/GB).",
    },
    {
      id: "digitalocean_droplet",
      name: "DigitalOcean Droplet + Spaces",
      category: "Predictable Cloud",
      baseUsd: 24,
      egressUsd: Math.max(0, egressGb - 2000) * 0.01,
      storageUsd: Math.max(0, storageGb - 250) * 0.02,
      requestUsd: 0,
      natUsd: 0,
      egressPerGbMarginal: 0.01,
      notes: "$0.01/GB bandwidth overage above included pool.",
    },
    {
      id: "fly_io",
      name: "Fly.io Machines + Volumes",
      category: "Edge Containers",
      baseUsd: 18,
      egressUsd: Math.max(0, egressGb - 160) * 0.02,
      storageUsd: storageGb * 0.15,
      requestUsd: 0,
      natUsd: 0,
      egressPerGbMarginal: 0.02,
      notes: "North America/EU outbound $0.02/GB after included allowance.",
    },
    {
      id: "railway_pro",
      name: "Railway Pro",
      category: "PaaS Containers",
      baseUsd: 20 + 25,
      egressUsd: egressGb * 0.05,
      storageUsd: storageGb * 0.25,
      requestUsd: 0,
      natUsd: 0,
      egressPerGbMarginal: 0.05,
      notes: "$0.05/GB egress ($50/TB) plus vCPU/RAM usage.",
    },
    {
      id: "aws_cloudfront_s3",
      name: "AWS CloudFront + S3 Origin",
      category: "Hyperscaler CDN",
      baseUsd: 30.4,
      egressUsd: Math.max(0, egressGb - 1000) * 0.085,
      storageUsd: storageGb * 0.023,
      requestUsd: requestsMillion * 0.85,
      natUsd: 0,
      egressPerGbMarginal: 0.085,
      notes: "1 TB free CloudFront tier, then $0.085/GB US/EU.",
    },
    {
      id: "supabase_pro",
      name: "Supabase Pro (Direct Storage/DB Egress)",
      category: "Managed BaaS",
      baseUsd: 25,
      egressUsd: Math.max(0, egressGb - 250) * 0.09,
      storageUsd: Math.max(0, storageGb - 100) * 0.021 + Math.max(0, dbGb - 8) * 0.125,
      requestUsd: 0,
      natUsd: 0,
      egressPerGbMarginal: 0.09,
      notes: "250 GB included, then $0.09/GB uncached egress.",
    },
    {
      id: "neon_scale",
      name: "Neon Scale (Postgres + Egress)",
      category: "Serverless Postgres",
      baseUsd: 69,
      egressUsd: Math.max(0, egressGb - 100) * 0.1,
      storageUsd: Math.max(0, dbGb - 50) * 0.35,
      requestUsd: 0,
      natUsd: 0,
      egressPerGbMarginal: 0.1,
      notes: "100 GB included on Scale; $0.10/GB extra data transfer.",
    },
    {
      id: "aws_ec2_nat",
      name: "AWS EC2 + Managed NAT Gateway",
      category: "Hyperscaler VPC",
      baseUsd: 30.4,
      egressUsd: Math.max(0, egressGb - 100) * 0.09,
      storageUsd: storageGb * 0.023,
      requestUsd: 0,
      natUsd: 730 * 0.045 + natGb * 0.045,
      egressPerGbMarginal: 0.09,
      notes: "NAT Gateway adds $32.85/mo fixed + $0.045/GB processed before internet egress.",
    },
    {
      id: "vercel_pro",
      name: "Vercel Pro (Direct Uncached Egress)",
      category: "Serverless Frontend",
      baseUsd: 20 * seats,
      egressUsd: Math.max(0, egressGb - 1000) * 0.15,
      storageUsd: 0,
      requestUsd: Math.max(0, requestsMillion - 10) * 0.6,
      natUsd: 0,
      egressPerGbMarginal: 0.15,
      notes: "1 TB Fast Data Transfer included, then $0.15/GB ($150/TB).",
    },
  ];

  const ranked = models
    .map((m) => {
      const totalMonthlyUsd = round2(m.baseUsd + m.egressUsd + m.storageUsd + m.requestUsd + m.natUsd);
      return {
        id: m.id,
        name: m.name,
        category: m.category,
        totalMonthlyUsd,
        annualUsd: round2(totalMonthlyUsd * 12),
        breakdown: {
          baseUsd: round2(m.baseUsd),
          egressUsd: round2(m.egressUsd),
          storageUsd: round2(m.storageUsd),
          requestUsd: round2(m.requestUsd),
          natUsd: round2(m.natUsd),
        },
        egressSharePct: totalMonthlyUsd > 0 ? round2(((m.egressUsd + m.natUsd) / totalMonthlyUsd) * 100) : 0,
        egressPerGbMarginal: m.egressPerGbMarginal,
        notes: m.notes,
      };
    })
    .sort((a, b) => a.totalMonthlyUsd - b.totalMonthlyUsd);

  const cheapest = ranked[0];
  const priciest = ranked[ranked.length - 1];
  const vercel = ranked.find((x) => x.id === "vercel_pro");
  const awsNat = ranked.find((x) => x.id === "aws_ec2_nat");

  const billShockFlags = [];
  if (egressGb > 1000) {
    billShockFlags.push({
      code: "VERCEL_EGRESS_CLIFF",
      severity: "HIGH",
      message: `${egressGb} GB/mo exceeds Vercel Pro 1 TB allowance, triggering $${round2((egressGb - 1000) * 0.15)}/mo in overage fees alone.`,
    });
  }
  if (natGb > 500) {
    billShockFlags.push({
      code: "AWS_NAT_GATEWAY_TAX",
      severity: "HIGH",
      message: `${natGb} GB through AWS NAT Gateway adds $${round2(32.85 + natGb * 0.045)}/mo before internet egress charges even start.`,
    });
  }
  if (egressGb > 1000 && storageGb > 100) {
    billShockFlags.push({
      code: "ORIGIN_ASSET_EGRESS_LEAK",
      severity: "MEDIUM",
      message: "Serving media/bundles from app servers or BaaS storage instead of zero-egress R2 wastes >90% of bandwidth spend.",
    });
  }

  return {
    ok: true,
    inputs: { egressGb, storageGb, requestsMillion, natGb, dbGb, seats },
    summary: {
      cheapestProvider: cheapest.name,
      cheapestMonthlyUsd: cheapest.totalMonthlyUsd,
      priciestProvider: priciest.name,
      priciestMonthlyUsd: priciest.totalMonthlyUsd,
      maxMonthlySavingsUsd: round2(priciest.totalMonthlyUsd - cheapest.totalMonthlyUsd),
      maxAnnualSavingsUsd: round2((priciest.totalMonthlyUsd - cheapest.totalMonthlyUsd) * 12),
      savingsPctVsPriciest:
        priciest.totalMonthlyUsd > 0
          ? round2(((priciest.totalMonthlyUsd - cheapest.totalMonthlyUsd) / priciest.totalMonthlyUsd) * 100)
          : 0,
      vercelVsCloudflareDeltaUsd: round2((vercel?.totalMonthlyUsd || 0) - cheapest.totalMonthlyUsd),
      awsNatTaxUsd: round2(awsNat?.breakdown?.natUsd || 0),
    },
    billShockFlags,
    providers: ranked,
    migrationPlan: [
      `Move static bundles, MP4/WebP media, and user downloads (${storageGb} GB) to Cloudflare R2 ($0/GB egress) via presigned Worker URLs.`,
      `Keep Next.js/API SSR on edge or Hetzner CPX31 ($16.50/mo with 20 TB included) behind Caddy zstd + Cache-Control s-maxage=86400.`,
      `Replace AWS NAT Gateway S3/DynamoDB hops with free VPC Gateway Endpoints and cap bot scrapers at Nginx/Cloudflare edge.`,
    ],
  };
}

const GPU_CATALOG = {
  h100_80gb: {
    label: "NVIDIA H100 80GB SXM/PCIe",
    vramGb: 80,
    rates: {
      vast_ai: { name: "Vast.ai Marketplace (Verified)", hourlyUsd: 1.89, coldStartSec: 45 },
      runpod_community: { name: "RunPod Community Cloud", hourlyUsd: 2.39, coldStartSec: 35 },
      runpod_secure: { name: "RunPod Secure Cloud", hourlyUsd: 2.69, coldStartSec: 25 },
      lambda_cloud: { name: "Lambda Cloud On-Demand", hourlyUsd: 2.99, coldStartSec: 40 },
      modal_serverless: { name: "Modal Serverless H100 (Pay-per-sec)", hourlyUsd: 3.95, coldStartSec: 6 },
      aws_ec2: { name: "AWS EC2 p5 / Capacity Block", hourlyUsd: 6.88, coldStartSec: 90 },
    },
  },
  a100_80gb: {
    label: "NVIDIA A100 80GB",
    vramGb: 80,
    rates: {
      vast_ai: { name: "Vast.ai Marketplace (Verified)", hourlyUsd: 0.99, coldStartSec: 40 },
      runpod_community: { name: "RunPod Community Cloud", hourlyUsd: 1.39, coldStartSec: 30 },
      runpod_secure: { name: "RunPod Secure Cloud", hourlyUsd: 1.64, coldStartSec: 20 },
      lambda_cloud: { name: "Lambda Cloud On-Demand", hourlyUsd: 1.79, coldStartSec: 35 },
      modal_serverless: { name: "Modal Serverless A100 (Pay-per-sec)", hourlyUsd: 2.5, coldStartSec: 5 },
      aws_ec2: { name: "AWS EC2 p4de On-Demand", hourlyUsd: 4.1, coldStartSec: 90 },
    },
  },
  l40s_48gb: {
    label: "NVIDIA L40S 48GB",
    vramGb: 48,
    rates: {
      vast_ai: { name: "Vast.ai Marketplace (Verified)", hourlyUsd: 0.68, coldStartSec: 35 },
      runpod_community: { name: "RunPod Community Cloud", hourlyUsd: 0.79, coldStartSec: 25 },
      runpod_secure: { name: "RunPod Secure Cloud", hourlyUsd: 1.03, coldStartSec: 20 },
      lambda_cloud: { name: "Lambda Cloud / Equivalent", hourlyUsd: 1.25, coldStartSec: 30 },
      modal_serverless: { name: "Modal Serverless L40S (Pay-per-sec)", hourlyUsd: 1.95, coldStartSec: 4 },
      aws_ec2: { name: "AWS EC2 g6e.xlarge", hourlyUsd: 2.24, coldStartSec: 60 },
    },
  },
  rtx_4090_24gb: {
    label: "NVIDIA RTX 4090 24GB",
    vramGb: 24,
    rates: {
      vast_ai: { name: "Vast.ai Marketplace (Verified)", hourlyUsd: 0.34, coldStartSec: 30 },
      runpod_community: { name: "RunPod Community Cloud", hourlyUsd: 0.44, coldStartSec: 20 },
      runpod_secure: { name: "RunPod Secure Cloud", hourlyUsd: 0.69, coldStartSec: 15 },
      lambda_cloud: { name: "Lambda / CoreWeave Spot Tier", hourlyUsd: 0.75, coldStartSec: 25 },
      modal_serverless: { name: "Modal Serverless A10G/L4 Tier", hourlyUsd: 1.1, coldStartSec: 3 },
      aws_ec2: { name: "AWS EC2 g5.xlarge (A10G 24GB)", hourlyUsd: 1.01, coldStartSec: 50 },
    },
  },
  a10g_24gb: {
    label: "NVIDIA A10G 24GB",
    vramGb: 24,
    rates: {
      vast_ai: { name: "Vast.ai A10 / 3090 Equivalent", hourlyUsd: 0.24, coldStartSec: 30 },
      runpod_community: { name: "RunPod A4000/3090 Class", hourlyUsd: 0.32, coldStartSec: 20 },
      runpod_secure: { name: "RunPod Secure A40 48GB", hourlyUsd: 0.59, coldStartSec: 15 },
      lambda_cloud: { name: "Lambda A10", hourlyUsd: 0.75, coldStartSec: 25 },
      modal_serverless: { name: "Modal Serverless A10G (Pay-per-sec)", hourlyUsd: 1.1, coldStartSec: 3 },
      aws_ec2: { name: "AWS EC2 g5.xlarge", hourlyUsd: 1.01, coldStartSec: 50 },
    },
  },
};

export function validateGpuInput(params = {}) {
  const model = String(params.gpuModel || "h100_80gb").toLowerCase();
  if (!GPU_CATALOG[model]) {
    return {
      ok: false,
      status: 400,
      error: `Unsupported gpuModel '${model}'. Use ${Object.keys(GPU_CATALOG).join(", ")}.`,
    };
  }
  return { ok: true };
}

export function auditGpuArbitrage(params = {}) {
  const check = validateGpuInput(params);
  if (!check.ok) return check;

  const gpuModel = String(params.gpuModel || "h100_80gb").toLowerCase();
  const gpuCount = Math.max(1, Math.round(num(params.gpuCount, 1, 1, 128)));
  const activeHoursPerDay = num(params.hoursPerDay, 8, 0.25, 24);
  const idlePct = num(params.idlePct, 45, 0, 95);
  const daysPerMonth = num(params.daysPerMonth, 30, 1, 31);

  const spec = GPU_CATALOG[gpuModel];
  const activeHoursMonth = round2(activeHoursPerDay * daysPerMonth * gpuCount);
  const alwaysOnHoursMonth = round2(24 * daysPerMonth * gpuCount);
  // Dedicated nodes without idle auto-shutdown often run 24/7 or retain idlePct waste
  const effectiveDedicatedHours = round2(Math.min(alwaysOnHoursMonth, activeHoursMonth / Math.max(0.05, 1 - idlePct / 100)));

  const providers = Object.entries(spec.rates)
    .map(([id, rate]) => {
      const isServerless = id === "modal_serverless";
      const billedHours = isServerless ? activeHoursMonth : effectiveDedicatedHours;
      const monthlyUsd = round2(billedHours * rate.hourlyUsd);
      const withWatchdogMonthlyUsd = round2((isServerless ? activeHoursMonth : activeHoursMonth * 1.04) * rate.hourlyUsd);
      const idleWasteUsd = round2(monthlyUsd - withWatchdogMonthlyUsd);
      return {
        id,
        name: rate.name,
        billingModel: isServerless ? "per_second_serverless" : "dedicated_hourly",
        hourlyUsd: rate.hourlyUsd,
        coldStartSec: rate.coldStartSec,
        billedHoursMonth: billedHours,
        monthlyWithoutAutoStopUsd: monthlyUsd,
        monthlyWithAutoStopUsd: withWatchdogMonthlyUsd,
        idleWasteUsd,
      };
    })
    .sort((a, b) => a.monthlyWithAutoStopUsd - b.monthlyWithAutoStopUsd);

  const bestNoWatchdog = [...providers].sort((a, b) => a.monthlyWithoutAutoStopUsd - b.monthlyWithoutAutoStopUsd)[0];
  const bestWithWatchdog = providers[0];
  const priciest = [...providers].sort((a, b) => b.monthlyWithoutAutoStopUsd - a.monthlyWithoutAutoStopUsd)[0];

  return {
    ok: true,
    inputs: { gpuModel, label: spec.label, vramGb: spec.vramGb, gpuCount, hoursPerDay: activeHoursPerDay, idlePct, daysPerMonth },
    summary: {
      activeHoursMonth,
      effectiveDedicatedHours,
      cheapestWithoutWatchdog: bestNoWatchdog.name,
      cheapestNoWatchdogMonthlyUsd: bestNoWatchdog.monthlyWithoutAutoStopUsd,
      cheapestWithWatchdog: bestWithWatchdog.name,
      cheapestWithWatchdogMonthlyUsd: bestWithWatchdog.monthlyWithWatchdogMonthlyUsd,
      priciestMonthlyUsd: priciest.monthlyWithoutAutoStopUsd,
      monthlySavingsVsPriciestUsd: round2(priciest.monthlyWithoutAutoStopUsd - bestWithWatchdog.monthlyWithWatchdogMonthlyUsd),
      annualSavingsVsPriciestUsd: round2((priciest.monthlyWithoutAutoStopUsd - bestWithWatchdog.monthlyWithWatchdogMonthlyUsd) * 12),
      serverlessBreakevenHoursPerDay: round2((24 * bestWithWatchdog.hourlyUsd) / spec.rates.modal_serverless.hourlyUsd),
    },
    providers,
  };
}

export async function probeEndpointEgress(rawUrl, { fetchFn = fetch } = {}) {
  const safe = assertSafePublicUrl(rawUrl);
  if (!safe.ok) return safe;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  const started = Date.now();
  try {
    const res = await fetchFn(safe.url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": "CloudPulse-x402/1.0 (+https://cloudpulse.psyverse.fun)" },
      signal: controller.signal,
    });
    const text = await res.text();
    const latencyMs = Date.now() - started;
    const hdrs = {};
    res.headers.forEach((v, k) => {
      hdrs[k.toLowerCase()] = v;
    });

    const contentLength = Number(hdrs["content-length"] || Buffer.byteLength(text, "utf8"));
    const cacheControl = hdrs["cache-control"] || "missing";
    const encoding = hdrs["content-encoding"] || "none";
    const cdnDetected = hdrs["cf-ray"]
      ? "Cloudflare"
      : hdrs["x-vercel-id"]
        ? "Vercel Edge"
        : hdrs["x-amz-cf-id"]
          ? "AWS CloudFront"
          : hdrs["server"] || "Origin / Unknown";

    const gbPerMillionHits = round2((contentLength * 1_000_000) / (1024 * 1024 * 1024));
    const vercelMonthlyAt10M = round2(Math.max(0, gbPerMillionHits * 10 - 1000) * 0.15 + 20);
    const r2MonthlyAt10M = round2(5 + Math.max(0, 10 - 10) * 0.3);

    return {
      ok: true,
      url: safe.url,
      status: res.status,
      latencyMs,
      cdnDetected,
      payloadBytes: contentLength,
      contentEncoding: encoding,
      cacheControl,
      cacheableAtEdge: /public|s-maxage|max-age=[1-9]\d{2,}/i.test(cacheControl) && !/no-store|private/i.test(cacheControl),
      egressProjection: {
        gbPer1MHits: gbPerMillionHits,
        gbPer10MHits: round2(gbPerMillionHits * 10),
        vercelProMonthlyAt10MHitsUsd: vercelMonthlyAt10M,
        cloudflareWorkersR2At10MHitsUsd: r2MonthlyAt10M,
        monthlySavingsByOffloadingUsd: round2(Math.max(0, vercelMonthlyAt10M - r2MonthlyAt10M)),
      },
    };
  } catch (err) {
    return { ok: false, status: 502, error: `Probe failed: ${err?.message || "network timeout"}` };
  } finally {
    clearTimeout(timer);
  }
}
