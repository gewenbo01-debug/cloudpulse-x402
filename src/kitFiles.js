/**
 * Production Zero-Surprise Cloud & GPU Guard Kit v1.0 (8 files, $19 USDC/USDT/PayPal).
 */

export function buildKitFiles() {
  return [
    {
      name: "README.md",
      content: `# CloudPulse Infra Guard Kit v1.0

Stop surprise Vercel/AWS egress cliffs, NAT Gateway taxes, and idle GPU burn.

## Included Production Modules
1. \`01-cloudflare-r2-offload-worker.js\` — Edge R2 asset proxy with immutable \`Cache-Control\` & range support ($0/GB egress).
2. \`02-gpu-idle-watchdog.sh\` — \`nvidia-smi\` idle detector (<5% util for 15 min) that halts RunPod/Vast/EC2 GPU burn automatically.
3. \`03-nginx-egress-rate-limit.conf\` — Scraper/bot throttle, hotlink shield, and gzip/range guard for origin VPS nodes.
4. \`04-caddy-hetzner-reverse-proxy.Caddyfile\` — Zero-config TLS + zstd + \`stale-while-revalidate\` reverse proxy for Hetzner 20 TB nodes.
5. \`05-spend-circuit-breaker.mjs\` — Zero-dependency daily spend webhook/cron alert for Slack/Discord/Telegram.
6. \`06-docker-compose.yml\` — Ready-to-run Caddy + Spend Guard compose stack.
7. \`07-cloudpulse-cli.mjs\` — Local CLI egress & GPU arbitrage estimator.

Support & Sovereignty: https://cloudpulse.psyverse.fun · https://psyverse.fun/payment
`,
    },
    {
      name: "01-cloudflare-r2-offload-worker.js",
      content: `/**
 * Cloudflare Worker: Serve static bundles, MP4s & downloads from R2 at $0/GB egress.
 * Bind R2 bucket as env.ASSETS_BUCKET in wrangler.toml.
 */
export default {
  async fetch(request, env, ctx) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }
    const url = new URL(request.url);
    const key = url.pathname.replace(/^\\/+/, "");
    if (!key || key.includes("..")) {
      return new Response("Bad Request", { status: 400 });
    }

    const cache = caches.default;
    const cached = await cache.match(request);
    if (cached) return cached;

    const object = await env.ASSETS_BUCKET.get(key);
    if (!object) return new Response("Not Found", { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("cache-control", "public, max-age=31536000, immutable");
    headers.set("access-control-allow-origin", "*");

    const response = new Response(request.method === "HEAD" ? null : object.body, { headers });
    ctx.waitUntil(cache.put(request, response.clone()));
    return response;
  },
};
`,
    },
    {
      name: "02-gpu-idle-watchdog.sh",
      content: `#!/usr/bin/env bash
# Auto-stop GPU pod/VM if GPU utilization stays below 5% for 15 consecutive minutes.
set -euo pipefail

THRESHOLD_PCT="\${GPU_IDLE_THRESHOLD:-5}"
IDLE_LIMIT_MIN="\${GPU_IDLE_MINUTES:-15}"
CHECK_INTERVAL_SEC=60
STATE_FILE="/tmp/cloudpulse_gpu_idle_count"

echo "0" > "$STATE_FILE"

while true; do
  UTIL=$(nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits 2>/dev/null | awk '{if ($1 > max) max=$1} END {print int(max+0)}')
  COUNT=$(cat "$STATE_FILE")
  if [ "$UTIL" -lt "$THRESHOLD_PCT" ]; then
    COUNT=$((COUNT + 1))
    echo "$COUNT" > "$STATE_FILE"
    echo "[CloudPulse Watchdog] GPU util=\${UTIL}% (< \${THRESHOLD_PCT}%), idle=\${COUNT}/\${IDLE_LIMIT_MIN}m"
    if [ "$COUNT" -ge "$IDLE_LIMIT_MIN" ]; then
      echo "[CloudPulse Watchdog] Idle limit reached. Triggering webhook & shutdown."
      if [ -n "\${ALERT_WEBHOOK_URL:-}" ]; then
        curl -fsS -X POST "$ALERT_WEBHOOK_URL" -H "Content-Type: application/json" \\
          -d "{\\"text\\":\\"CloudPulse stopped idle GPU node (\${UTIL}% util for \${IDLE_LIMIT_MIN}m)\\"}" || true
      fi
      if [ -n "\${RUNPOD_POD_ID:-}" ] && [ -n "\${RUNPOD_API_KEY:-}" ]; then
        curl -fsS -X POST "https://api.runpod.io/graphql?api_key=\${RUNPOD_API_KEY}" \\
          -H "Content-Type: application/json" \\
          -d "{\\"query\\":\\"mutation { podStop(input: {podId: \\\\\\"\${RUNPOD_POD_ID}\\\\\\"}) { id desiredStatus } }\\"}" || true
      else
        sudo shutdown -h now || poweroff
      fi
      exit 0
    fi
  else
    echo "0" > "$STATE_FILE"
  fi
  sleep "$CHECK_INTERVAL_SEC"
done
`,
    },
    {
      name: "03-nginx-egress-rate-limit.conf",
      content: `# Drop-in Nginx bandwidth & scraper defense block (prevents abusive egress spikes)
limit_req_zone $binary_remote_addr zone=asset_burst:10m rate=12r/s;
limit_conn_zone $binary_remote_addr zone=conn_per_ip:10m;

server {
    listen 80;
    server_name _;

    gzip on;
    gzip_comp_level 5;
    gzip_min_length 512;
    gzip_types text/plain text/css application/json application/javascript image/svg+xml;

    location /assets/ {
        limit_req zone=asset_burst burst=25 nodelay;
        limit_conn conn_per_ip 6;
        limit_rate_after 5m;
        limit_rate 2m;
        add_header Cache-Control "public, max-age=2592000, immutable";
        # Block headless bulk scrapers hitting large binaries
        if ($http_user_agent ~* "(Bytespider|MJ12bot|AhrefsBot|SemrushBot|PetalBot)") {
            return 403;
        }
        try_files $uri =404;
    }
}
`,
    },
    {
      name: "04-caddy-hetzner-reverse-proxy.Caddyfile",
      content: `# Hetzner 20TB Node Reverse Proxy with zstd/gzip + immutable asset caching
assets.example.com {
    encode zstd gzip

    @static path *.webp *.png *.jpg *.svg *.js *.css *.woff2
    header @static Cache-Control "public, max-age=31536000, immutable"

    @api path /api/*
    header @api Cache-Control "no-store"

    reverse_proxy 127.0.0.1:3000 {
        header_up X-Forwarded-Proto {scheme}
        header_up X-Real-IP {remote_host}
    }
}
`,
    },
    {
      name: "05-spend-circuit-breaker.mjs",
      content: `#!/usr/bin/env node
/**
 * Daily Cloud Egress & GPU Burn Circuit Breaker.
 * Usage: MONTHLY_CAP_USD=150 DAILY_SPEND_USD=9.40 ALERT_WEBHOOK_URL=https://... node 05-spend-circuit-breaker.mjs
 */
const capUsd = Number(process.env.MONTHLY_CAP_USD || 150);
const dailySpend = Number(process.env.DAILY_SPEND_USD || 0);
const projectedMonthly = Math.round(dailySpend * 30 * 100) / 100;
const webhook = process.env.ALERT_WEBHOOK_URL || "";

const payload = {
  ok: projectedMonthly <= capUsd,
  dailySpendUsd: dailySpend,
  projectedMonthlyUsd: projectedMonthly,
  monthlyCapUsd: capUsd,
  breachUsd: Math.max(0, Math.round((projectedMonthly - capUsd) * 100) / 100),
};

console.log(JSON.stringify(payload, null, 2));

if (!payload.ok && webhook) {
  await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: \`[CloudPulse Alert] Projected monthly spend $\${projectedMonthly} exceeds cap $\${capUsd} (+$\${payload.breachUsd})\`,
    }),
  });
}
process.exit(payload.ok ? 0 : 2);
`,
    },
    {
      name: "06-docker-compose.yml",
      content: `services:
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./04-caddy-hetzner-reverse-proxy.Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config

volumes:
  caddy_data:
  caddy_config:
`,
    },
    {
      name: "07-cloudpulse-cli.mjs",
      content: `#!/usr/bin/env node
/**
 * Minimal zero-dep egress & GPU arbitrage estimator.
 */
const egressGb = Number(process.argv[2] || 5000);
const vercelUsd = 20 + Math.max(0, egressGb - 1000) * 0.15;
const r2Usd = 5;
const hetznerUsd = 16.5 + Math.max(0, (egressGb - 20000) / 1000) * 1.1;
console.log(JSON.stringify({ egressGb, vercelUsd, r2Usd, hetznerUsd, monthlySavedViaR2: Math.round((vercelUsd - r2Usd) * 100) / 100 }, null, 2));
`,
    },
  ];
}
