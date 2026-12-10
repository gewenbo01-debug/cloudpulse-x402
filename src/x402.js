/**
 * x402 Payment Required (v2 + v1 normalized) verification & settlement via PayAI Facilitator on Base Mainnet.
 */

import { BASE_USDC_ADDRESS, FACILITATOR_URL, PAYMENT_PORTAL, PAY_TO_ADDRESS } from "./config.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    extra: {
      name: "USD Coin",
      version: "2",
      resource: resourceUrl,
      description,
    },
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  routePath = "/api/egress-audit",
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const isGpu = routePath.includes("gpu-arbitrage");

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: "CloudPulse x402",
        discoverable: true,
        category: "infrastructure",
        tags: [
          "cloud-egress",
          "finops",
          "gpu-arbitrage",
          "vercel-vs-cloudflare",
          "aws-nat-gateway",
          "base-usdc",
          "mcp",
          "x402",
        ],
        info: {
          input: isGpu
            ? {
                type: "http",
                method: "GET",
                queryParams: {
                  gpuModel: "h100_80gb",
                  gpuCount: "1",
                  hoursPerDay: "8",
                  idlePct: "45",
                },
                headers: { "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)" },
              }
            : {
                type: "http",
                method: "GET",
                queryParams: {
                  egressGb: "5000",
                  storageGb: "500",
                  requestsMillion: "25",
                  natGb: "2000",
                },
                headers: { "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)" },
              },
          output: {
            type: "json",
            example: isGpu
              ? { ok: true, summary: { cheapestWithWatchdog: "Vast.ai Marketplace (Verified)", monthlySavingsVsPriciestUsd: 1680 } }
              : { ok: true, summary: { cheapestProvider: "Cloudflare R2 + Workers Paid", maxMonthlySavingsUsd: 612 } },
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: "GET" },
                queryParams: isGpu
                  ? {
                      type: "object",
                      properties: {
                        gpuModel: { type: "string", description: "h100_80gb, a100_80gb, l40s_48gb, rtx_4090_24gb, or a10g_24gb" },
                        gpuCount: { type: "string", description: "Number of GPUs (default 1)" },
                        hoursPerDay: { type: "string", description: "Active GPU workload hours/day (default 8)" },
                        idlePct: { type: "string", description: "Unstopped idle GPU time percentage (default 45)" },
                      },
                    }
                  : {
                      type: "object",
                      properties: {
                        egressGb: { type: "string", description: "Monthly outbound bandwidth in GB (default 5000)" },
                        storageGb: { type: "string", description: "Object storage footprint in GB (default 500)" },
                        requestsMillion: { type: "string", description: "Monthly HTTP requests in millions (default 25)" },
                        natGb: { type: "string", description: "Monthly AWS NAT Gateway traffic in GB (default 2000)" },
                      },
                    },
              },
              required: ["method"],
            },
            output: {
              type: "object",
              properties: { type: { type: "string", const: "json" }, example: { type: "object" } },
            },
          },
        },
      },
    },
    links: {
      paymentPortal: PAYMENT_PORTAL,
      facilitator: FACILITATOR_URL,
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function extractPaymentHeader(headers = {}) {
  const normalized = {};
  for (const [k, v] of Object.entries(headers || {})) {
    normalized[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
  }
  const rawV2 = normalized["payment-signature"] || "";
  const rawV1 = normalized["x-payment"] || "";
  const raw = rawV2 || rawV1;
  if (!raw || typeof raw !== "string") return null;
  try {
    const trimmed = raw.trim();
    const jsonText = trimmed.startsWith("{")
      ? trimmed
      : Buffer.from(trimmed, "base64").toString("utf8");
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object") return null;
    if (!parsed.x402Version && rawV1 && !rawV2) {
      return { ...parsed, x402Version: 1 };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildV1PaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "base",
    maxAmountRequired: String(amountAtomic),
    resource: resourceUrl,
    description,
    mimeType: "application/json",
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    asset: BASE_USDC_ADDRESS,
    extra: {
      name: "USD Coin",
      version: "2",
    },
  };
}

function normalizePaymentPayload(paymentPayload, requirements) {
  if (!paymentPayload || typeof paymentPayload !== "object") return paymentPayload;
  const version = Number(paymentPayload.x402Version || (paymentPayload.network === "base" ? 1 : 2));
  if (version === 1) {
    return { ...paymentPayload, x402Version: 1 };
  }
  const hasFullAccepted =
    paymentPayload.accepted &&
    paymentPayload.accepted.network &&
    paymentPayload.accepted.amount &&
    paymentPayload.accepted.payTo;
  if (hasFullAccepted) return paymentPayload;
  return {
    ...paymentPayload,
    x402Version: 2,
    accepted: {
      ...requirements,
      ...(paymentPayload.accepted || {}),
      amount: String(paymentPayload.accepted?.amount || requirements.amount),
    },
  };
}

export async function verifyAndSettleX402({
  headers,
  amountAtomic,
  resourceUrl,
  description,
  routePath,
  preVerifyFn,
  fetchFn = fetch,
}) {
  const challengeBody = buildPaymentRequiredBody({
    amountAtomic,
    resourceUrl,
    description,
    routePath,
  });
  const paymentPayload = extractPaymentHeader(headers);

  if (!paymentPayload) {
    return {
      paid: false,
      status: 402,
      headers: {
        "PAYMENT-REQUIRED": encodeBase64Json(challengeBody),
        "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
      },
      body: challengeBody,
    };
  }

  if (typeof preVerifyFn === "function") {
    const preCheck = await preVerifyFn();
    if (preCheck && preCheck.ok === false) {
      return {
        paid: false,
        status: preCheck.status || 400,
        headers: {},
        body: { ok: false, error: preCheck.error || "Invalid request input before settlement" },
      };
    }
  }

  const v2Requirements = buildPaymentRequirements({
    amountAtomic,
    resourceUrl,
    description,
  });
  const normalizedPayload = normalizePaymentPayload(paymentPayload, v2Requirements);
  const version = Number(normalizedPayload.x402Version || (normalizedPayload.network === "base" ? 1 : 2));
  const paymentRequirements =
    version === 1
      ? buildV1PaymentRequirements({ amountAtomic, resourceUrl, description })
      : v2Requirements;

  try {
    const verifyRes = await fetchFn(`${FACILITATOR_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        x402Version: version,
        paymentPayload: normalizedPayload,
        paymentRequirements,
      }),
    });
    const verifyJson = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !verifyJson.isValid) {
      return {
        paid: false,
        status: 402,
        headers: {
          "PAYMENT-REQUIRED": encodeBase64Json(challengeBody),
          "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
        },
        body: {
          ...challengeBody,
          error: "Payment verification failed",
          invalidReason: verifyJson.invalidReason || verifyJson.error || `HTTP ${verifyRes.status}`,
        },
      };
    }

    const settleRes = await fetchFn(`${FACILITATOR_URL}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        x402Version: version,
        paymentPayload: normalizedPayload,
        paymentRequirements,
      }),
    });
    const settleJson = await settleRes.json().catch(() => ({}));
    if (!settleRes.ok || settleJson.success === false) {
      return {
        paid: false,
        status: 402,
        headers: {
          "PAYMENT-REQUIRED": encodeBase64Json(challengeBody),
          "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
        },
        body: {
          ...challengeBody,
          error: "Payment settlement failed",
          invalidReason: settleJson.errorReason || settleJson.error || `HTTP ${settleRes.status}`,
        },
      };
    }

    const encodedReceipt = encodeBase64Json({
      success: true,
      transaction: settleJson.transaction || settleJson.txHash || "",
      network: "eip155:8453",
      payer: settleJson.payer || verifyJson.payer || "",
    });
    return {
      paid: true,
      payer: settleJson.payer || verifyJson.payer || "",
      transaction: settleJson.transaction || settleJson.txHash || "",
      headers: {
        "PAYMENT-RESPONSE": encodedReceipt,
        "X-PAYMENT-RESPONSE": encodedReceipt,
        "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
      },
    };
  } catch (err) {
    return {
      paid: false,
      status: 502,
      headers: {},
      body: { ok: false, error: `Facilitator unreachable: ${err?.message || "network error"}` },
    };
  }
}
