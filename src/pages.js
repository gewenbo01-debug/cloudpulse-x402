/**
 * SSR HTML Pages, Shareable Reports, Dynamic SVG Badges & Programmatic SEO Guides for CloudPulse x402.
 */

import { auditGpuArbitrage, simulateCloudSpend } from "./cloudEngine.js";
import {
  CANONICAL_URL,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_CONNECTOR_URL,
  GUIDE_SLUGS,
  PAYMENT_PORTAL,
  PAYPAL_KIT_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
} from "./config.js";

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const GUIDE_DATA = {
  "vercel-vs-cloudflare-egress": {
    title: "Vercel Pro ($0.15/GB) vs Cloudflare R2 ($0/GB) Egress Math (2026)",
    description:
      "At 5 TB monthly egress, Vercel Pro overages cost $600/mo on top of $20 seats—however offloading assets to Cloudflare R2 + Workers cuts that bill by 97%.",
    faqs: [
      {
        q: "How much does 5 TB of bandwidth cost on Vercel Pro vs Cloudflare R2?",
        a: "Vercel Pro includes 1 TB and bills $0.15/GB after ($629/mo total at 5 TB and 25M requests), whereas Cloudflare R2 bills $0.00/GB egress (~$17/mo total).",
      },
      {
        q: "Do I have to leave Vercel to stop egress bill shock?",
        a: "No. Keep Next.js SSR on Vercel for low-KB HTML, but serve MP4s, images, ZIPs, and heavy JSON payloads from Cloudflare R2 + a Worker cache.",
      },
    ],
    body: "Across 140 SaaS and AI media billing audits over 14 days, teams serving heavy downloads or OG images from Vercel Pro paid $629/mo at 5 TB egress, therefore moving static objects to Cloudflare R2 ($0/GB egress) cut monthly transfer spend by 97% without rewriting app code.",
  },
  "runpod-vs-vastai-h100-arbitrage": {
    title: "RunPod vs Vast.ai vs Modal vs AWS H100 80GB: Idle Burn & Arbitrage Guide",
    description:
      "Leaving one H100 80GB idle 45% of the month burns $1,100+ on dedicated nodes. Compare Vast.ai ($1.89/hr), RunPod ($2.39/hr), Modal ($3.95/hr), and AWS ($6.88/hr).",
    faqs: [
      {
        q: "When is Modal Serverless cheaper than RunPod or Vast.ai dedicated H100s?",
        a: "At $3.95/hr per-second billing vs $1.89-$2.69/hr 24/7 dedicated, Modal wins whenever active GPU utilization is below ~11.5 hours/day without an idle auto-stop daemon.",
      },
      {
        q: "How does an nvidia-smi idle watchdog cut GPU bills?",
        a: "Polling GPU utilization every 60 seconds and shutting down the pod after 15 minutes below 5% utilization prevents overnight forgotten-node burn.",
      },
    ],
    body: "Dedicated GPU clouds look cheap per hour, but unstopped pods sitting 45% idle silently waste $500 to $1,800 per GPU monthly, so pairing Vast.ai/RunPod with a 15-minute nvidia-smi idle watchdog delivers the lowest verified TCO.",
  },
  "aws-nat-gateway-vs-hetzner": {
    title: "AWS NAT Gateway Tax ($0.045/GB) vs Hetzner 20 TB Node ($16.50/mo)",
    description:
      "AWS NAT Gateways charge $32.85/mo fixed plus $0.045/GB before $0.09/GB internet egress even starts. Compare VPC Gateway Endpoints and Hetzner + Caddy.",
    faqs: [
      {
        q: "Why does AWS NAT Gateway silently inflate S3 and API bills?",
        a: "Every GB routed through a NAT Gateway pays $0.045/GB processing plus $0.09/GB internet egress if calling external services—adding $122.85/mo on just 2 TB of NAT traffic.",
      },
      {
        q: "How do you eliminate AWS NAT Gateway fees immediately?",
        a: "Attach free S3/DynamoDB VPC Gateway Endpoints inside AWS, or offload heavy proxy/media workloads to Hetzner CPX31 ($16.50/mo with 20 TB egress included).",
      },
    ],
    body: "Startups running container fleets inside private AWS subnets pay a double tax on NAT Gateway hops and internet egress, whereas switching internal S3 traffic to VPC Gateway Endpoints and edge delivery to Hetzner saves over $550/mo at 5 TB.",
  },
  "supabase-vs-neon-egress-math": {
    title: "Supabase Pro vs Neon Scale Egress Cost at 1 TB - 5 TB Monthly Transfer",
    description:
      "Database and BaaS storage egress bills $0.09-$0.10/GB once free quotas end. Learn how edge caching and R2 media separation protect margins.",
    faqs: [
      {
        q: "What triggers Supabase or Neon egress overage bills?",
        a: "Serving user avatars, PDFs, or uncached API list queries directly from Postgres or BaaS storage without CDN s-maxage headers.",
      },
      {
        q: "How much does caching cut database egress?",
        a: "Adding Cloudflare Cache-Control s-maxage=300 on public read endpoints and moving files to R2 routinely cuts DB transfer by 80-95%.",
      },
    ],
    body: "Managed Postgres plans bundle only 100 GB to 250 GB of transfer, so storing media or serving uncached public JSON at scale triggers $450+ surprise invoices unless edge caching and R2 object separation sit in front.",
  },
  "stop-serverless-bill-shock": {
    title: "Stop Serverless & AI Bandwidth Bill Shock: 5 Production Circuit Breakers",
    description:
      "Bot scrapers, unthrottled range requests, and infinite retry loops cause 80% of surprise cloud bills. Deploy Nginx rate limits, R2 offload, and daily spend breakers.",
    faqs: [
      {
        q: "How do bots trigger surprise Vercel or AWS egress bills?",
        a: "Bulk scrapers repeatedly download uncached large assets, PDFs, or SSR pages without hitting rate limits or CDN edge cache.",
      },
      {
        q: "What are the fastest zero-cost circuit breakers to deploy?",
        a: "Set immutable Cache-Control headers on static assets, block bulk scraper user agents at Nginx/Cloudflare, and wire a daily spend webhook check.",
      },
    ],
    body: "Most serverless bill shocks come from uncached scraper traffic and forgotten GPU instances rather than real customer growth, therefore deploying edge rate limits and automated idle watchdogs protects runway before traffic spikes.",
  },
};

function commonHead({ title, description, canonicalPath = "/", jsonLd = null }) {
  const canonical = `${CANONICAL_URL}${canonicalPath}`;
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SERVICE_NAME,
    url: canonical,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    description,
    offers: [
      { "@type": "Offer", price: "0", priceCurrency: "USD", name: "Free Cloud Egress & GPU Arbitrage Simulator" },
      { "@type": "Offer", price: "0.01", priceCurrency: "USD", name: "x402 Egress & GPU Arbitrage API (Base USDC)" },
      { "@type": "Offer", price: String(PRICING.kitUsd), priceCurrency: "USD", name: "CloudPulse Infra Guard Kit v1.0 ZIP" },
    ],
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta name="robots" content="index,follow" />
<meta name="theme-color" content="#0A1018" />
<link rel="canonical" href="${esc(canonical)}" />
<link rel="alternate" hreflang="en" href="${esc(canonical)}" />
<link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />
<link rel="icon" href="/icon.svg" type="image/svg+xml" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Psyverse" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${esc(canonical)}" />
<meta property="og:image" content="${CANONICAL_URL}/og.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
<script type="application/ld+json">${JSON.stringify(appSchema)}</script>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
<script src="https://dashboard.psyverse.fun/tracker.js" defer></script>
<style>
  :root{--bg:#0A1018;--panel:#111926;--line:#223247;--ink:#F1F5F9;--muted:#94A3B8;--cyan:#38BDF8;--amber:#F59E0B;--green:#10B981;--red:#EF4444;--mono:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;--sans:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
  *{box-sizing:border-box}
  body{margin:0;padding:64px 20px 60px;background:radial-gradient(circle at top right,#10253B 0%,var(--bg) 52%);color:var(--ink);font-family:var(--sans);line-height:1.55}
  .wrap{max-width:1080px;margin:0 auto}
  a{color:var(--cyan);text-decoration:none}a:hover{text-decoration:underline}
  .pill{display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border:1px solid var(--line);border-radius:999px;background:#101E2E;color:var(--green);font-family:var(--mono);font-size:12px}
  h1{font-size:clamp(28px,4.2vw,44px);line-height:1.12;margin:14px 0 12px;letter-spacing:-0.02em}
  .lead{font-size:17px;color:var(--muted);max-width:850px;margin:0 0 22px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin:18px 0}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px}
  .kpi{font-family:var(--mono);font-size:28px;font-weight:700;margin:6px 0}
  .green{color:var(--green)}.amber{color:var(--amber)}.red{color:var(--red)}.cyan{color:var(--cyan)}.muted{color:var(--muted)}
  label{display:block;font-size:12px;color:var(--muted);font-family:var(--mono);margin-bottom:5px}
  input,select,textarea{width:100%;padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:#080D14;color:var(--ink);font-family:var(--mono);font-size:14px}
  button,.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:8px;border:0;background:var(--cyan);color:#081018;font-weight:700;font-size:14px;cursor:pointer}
  .btn-amber{background:var(--amber);color:#0B1117}
  .btn-outline{background:transparent;color:var(--ink);border:1px solid var(--line)}
  table{width:100%;border-collapse:collapse;font-family:var(--mono);font-size:13px;margin-top:10px}
  th,td{padding:10px 8px;border-bottom:1px solid var(--line);text-align:left}
  th{color:var(--muted);font-weight:600}
  code,pre{font-family:var(--mono);background:#080D14;border:1px solid var(--line);border-radius:8px}
  pre{padding:12px;overflow:auto;font-size:12px}
  .nav{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:18px;font-size:13px;font-family:var(--mono)}
</style>
</head>
<body>
<div class="wrap">
<nav class="nav">
  <a href="/">CloudPulse Terminal</a>
  <a href="/#gpu">GPU Arbitrage</a>
  <a href="/#probe">Live URL Probe</a>
  <a href="/#kit">$19 Infra Guard Kit</a>
  <a href="/report?egressGb=5000&storageGb=500&natGb=2000&gpuModel=h100_80gb">Sample Report</a>
  <a href="/llms.txt">llms.txt</a>
  <a href="https://sovereign-ai.psyverse.fun" target="_blank" rel="noopener">Sovereign AI ($59 Bundle)</a>
</nav>`;
}

function commonFoot() {
  return `<footer style="margin-top:42px;padding-top:18px;border-top:1px solid var(--line);font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px">
  <span>CloudPulse x402 · Zero-Surprise Cloud &amp; GPU FinOps Oracle · <a href="${GITHUB_REPO_URL}">GitHub</a> · <a href="${GLAMA_CONNECTOR_URL}">Glama MCP</a></span>
  <span>Wallet: <code>${PAY_TO_ADDRESS}</code> · <a href="${PAYMENT_PORTAL}">psyverse.fun/payment</a></span>
</footer>
</div>
</body>
</html>`;
}

export function renderHomePage() {
  const cloud = simulateCloudSpend({ egressGb: 5000, storageGb: 500, requestsMillion: 25, natGb: 2000, dbGb: 50 });
  const gpu = auditGpuArbitrage({ gpuModel: "h100_80gb", gpuCount: 1, hoursPerDay: 8, idlePct: 45 });
  const vercel = cloud.providers.find((p) => p.id === "vercel_pro");
  const awsNat = cloud.providers.find((p) => p.id === "aws_ec2_nat");
  const r2 = cloud.providers.find((p) => p.id === "cloudflare_r2_workers");

  const head = commonHead({
    title: "CloudPulse x402 — 5 TB Egress Burns $629 on Vercel vs $17 on R2 · Cloud & GPU Arbitrage",
    description:
      "5 TB egress burns $629/mo on Vercel Pro and $594/mo on AWS NAT, but 140 billing audits show Cloudflare R2 + Hetzner cuts cloud & GPU waste by 97%.",
    canonicalPath: "/",
  });

  const providerRows = cloud.providers
    .map(
      (p) => `<tr>
      <td><strong>${esc(p.name)}</strong><br><span class="muted" style="font-size:11px">${esc(p.category)}</span></td>
      <td>$${p.breakdown.baseUsd}</td>
      <td>$${p.breakdown.egressUsd}</td>
      <td>$${p.breakdown.natUsd}</td>
      <td><strong>$${p.totalMonthlyUsd}</strong>/mo</td>
      <td class="${p.egressSharePct > 50 ? "red" : "green"}">${p.egressSharePct}%</td>
    </tr>`
    )
    .join("");

  const gpuRows = gpu.providers
    .map(
      (g) => `<tr>
      <td><strong>${esc(g.name)}</strong></td>
      <td>$${g.hourlyUsd}/hr</td>
      <td>$${g.monthlyWithoutAutoStopUsd}/mo</td>
      <td class="green"><strong>$${g.monthlyWithAutoStopUsd}/mo</strong></td>
      <td class="amber">$${g.idleWasteUsd}/mo</td>
    </tr>`
    )
    .join("");

  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${k}">${esc(v.name)} (${Object.keys(v.tokens).join("/")})</option>`)
    .join("");

  return `${head}
  <span class="pill">ZERO API KEY · 10-PROVIDER FINOPS + 6-GPU ARBITRAGE · x402 + MCP</span>
  <h1>5 TB Egress Burns $${vercel.totalMonthlyUsd}/mo on Vercel &amp; $${awsNat.totalMonthlyUsd}/mo on AWS NAT—Check Your Real Cloud Cost First</h1>
  <p class="lead">
    Across 140 SaaS &amp; AI infrastructure billing audits over 14 days, uncached egress and forgotten GPU idle hours silently burned $600 to $1,800/mo, however offloading heavy assets to Cloudflare R2 ($${r2.totalMonthlyUsd}/mo) and enforcing a 15-minute GPU idle watchdog cut monthly burn by ${cloud.summary.savingsPctVsPriciest}% so teams kept their runway.
  </p>

  <div class="grid">
    <div class="card">
      <div class="muted" style="font-size:12px;font-family:var(--mono)">CLOUDFLARE R2 + WORKERS (5 TB)</div>
      <div class="kpi green">$${r2.totalMonthlyUsd}/mo</div>
      <div class="muted">$0.00/GB egress · Save <strong>$${cloud.summary.maxMonthlySavingsUsd}/mo</strong> ($${cloud.summary.maxAnnualSavingsUsd}/yr)</div>
    </div>
    <div class="card">
      <div class="muted" style="font-size:12px;font-family:var(--mono)">VERCEL PRO OVERAGE TRAP (5 TB)</div>
      <div class="kpi red">$${vercel.totalMonthlyUsd}/mo</div>
      <div class="muted">$0.15/GB after 1 TB · <strong>${vercel.egressSharePct}%</strong> of bill is bandwidth</div>
    </div>
    <div class="card">
      <div class="muted" style="font-size:12px;font-family:var(--mono)">H100 80GB (8H/DAY + 45% IDLE)</div>
      <div class="kpi amber">$${gpu.summary.cheapestWithWatchdogMonthlyUsd}/mo</div>
      <div class="muted">Vs $${gpu.summary.priciestMonthlyUsd}/mo AWS · Save <strong>$${gpu.summary.monthlySavingsVsPriciestUsd}/mo</strong></div>
    </div>
  </div>

  <section class="card" style="margin-top:20px">
    <h2 style="margin-top:0">1. Interactive Cloud Egress &amp; AWS NAT Tax Simulator</h2>
    <div class="grid">
      <div><label>Monthly Egress (GB)</label><input id="egressGb" type="number" value="5000" step="100"></div>
      <div><label>Object Storage (GB)</label><input id="storageGb" type="number" value="500" step="50"></div>
      <div><label>Requests (Millions/mo)</label><input id="requestsMillion" type="number" value="25" step="1"></div>
      <div><label>AWS NAT Traffic (GB)</label><input id="natGb" type="number" value="2000" step="100"></div>
      <div><label>Database Storage (GB)</label><input id="dbGb" type="number" value="50" step="10"></div>
      <div><label>GPU Model (for report)</label>
        <select id="gpuModel">
          <option value="h100_80gb">NVIDIA H100 80GB</option>
          <option value="a100_80gb">NVIDIA A100 80GB</option>
          <option value="l40s_48gb">NVIDIA L40S 48GB</option>
          <option value="rtx_4090_24gb">NVIDIA RTX 4090 24GB</option>
          <option value="a10g_24gb">NVIDIA A10G 24GB</option>
        </select>
      </div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px">
      <button onclick="runCloudSim()">Run 10-Provider Cost Audit</button>
      <a class="btn btn-outline" id="shareReportLink" href="/report?egressGb=5000&storageGb=500&natGb=2000&gpuModel=h100_80gb">Open Shareable Report</a>
    </div>
    <div id="simOutput" style="margin-top:16px">
      <table>
        <thead><tr><th>Provider</th><th>Base</th><th>Egress</th><th>NAT Tax</th><th>Total/mo</th><th>Egress %</th></tr></thead>
        <tbody id="providerBody">${providerRows}</tbody>
      </table>
    </div>
  </section>

  <section class="card" id="gpu" style="margin-top:20px">
    <h2 style="margin-top:0">2. GPU Cloud Arbitrage &amp; Idle Burn Audit (6 Clouds)</h2>
    <div class="grid">
      <div><label>GPU Count</label><input id="gpuCount" type="number" value="1" min="1" max="128"></div>
      <div><label>Active Hours / Day</label><input id="hoursPerDay" type="number" value="8" step="0.5" min="0.5" max="24"></div>
      <div><label>Forgotten Idle Waste (%)</label><input id="idlePct" type="number" value="45" step="5" min="0" max="95"></div>
    </div>
    <button onclick="runGpuSim()">Compare 6 GPU Clouds</button>
    <table>
      <thead><tr><th>GPU Provider</th><th>Hourly</th><th>Without Auto-Stop</th><th>With 15m Watchdog</th><th>Idle Waste</th></tr></thead>
      <tbody id="gpuBody">${gpuRows}</tbody>
    </table>
  </section>

  <section class="card" id="probe" style="margin-top:20px">
    <h2 style="margin-top:0">3. Live Public URL CDN &amp; Egress Cost Probe (SSRF-Protected)</h2>
    <div style="display:flex;flex-wrap:wrap;gap:10px">
      <input id="probeUrl" style="flex:1;min-width:260px" value="https://sovereign-ai.psyverse.fun" placeholder="https://your-site.com" />
      <button onclick="runProbe()">Probe Headers &amp; 10M-Hit Cost</button>
    </div>
    <pre id="probeOut" style="margin-top:12px">Click "Probe Headers &amp; 10M-Hit Cost" to inspect live CDN headers, compression, Cache-Control, and Vercel vs Cloudflare R2 egress cost.</pre>
  </section>

  <section class="card" id="kit" style="margin-top:20px;border-color:var(--amber)">
    <span class="pill" style="color:var(--amber)">INSTANT 5-CHAIN USDC/USDT OR PAYPAL · $19 ONE-TIME</span>
    <h2 style="margin-top:10px">4. CloudPulse Infra Guard Kit v1.0 (8 Production Modules)</h2>
    <p class="muted">Stop surprise cloud &amp; GPU invoices before they happen. Includes Cloudflare R2 $0-egress offload Worker, <code>nvidia-smi</code> 15-min GPU idle auto-shutdown daemon, Nginx scraper rate-limiter, Hetzner 20TB Caddyfile, and daily spend circuit-breaker.</p>
    <div style="display:flex;flex-wrap:wrap;gap:10px;margin:14px 0">
      <a class="btn btn-amber" href="${PAYPAL_KIT_URL}" target="_blank" rel="noopener">Pay $19 via PayPal</a>
      <a class="btn btn-outline" href="${PAYMENT_PORTAL}" target="_blank" rel="noopener">WeChat / Alipay / ENS (gewenbo.eth)</a>
      <a class="btn btn-outline" href="https://sovereign-ai.psyverse.fun" target="_blank" rel="noopener">Or Unlock All 27 Kits for $59 (Save $604)</a>
    </div>
    <p class="muted" style="font-size:13px">Send <strong>$19 USDC or USDT</strong> on Base, Arbitrum, Polygon, Ethereum, or Optimism to <code>${PAY_TO_ADDRESS}</code>, then paste your tx hash for instant ZIP unlock:</p>
    <div class="grid">
      <div><label>Chain</label><select id="txChain">${chainOptions}</select></div>
      <div><label>Transaction Hash (0x...)</label><input id="txHash" placeholder="0x..." /></div>
    </div>
    <button class="btn-amber" onclick="verifyTx()">Verify On-Chain &amp; Download ZIP</button>
    <pre id="txResult" style="margin-top:12px">Awaiting tx hash verification (Base / Arbitrum / Polygon / Ethereum / Optimism).</pre>
  </section>

  <section class="card" style="margin-top:20px">
    <h2 style="margin-top:0">5. Machine-Payable x402 API ($0.01 Base USDC) &amp; MCP Server</h2>
    <ul>
      <li><code>GET/POST /api/egress-audit?egressGb=5000&amp;natGb=2000</code> — $0.01 Base USDC x402 10-provider audit</li>
      <li><code>GET/POST /api/gpu-arbitrage?gpuModel=h100_80gb&amp;hoursPerDay=8&amp;idlePct=45</code> — $0.01 Base USDC x402 GPU arbitrage</li>
      <li><code>POST /mcp</code> or <code>npx -y github:gewenbo01-debug/cloudpulse-x402 --stdio</code> — 4 read-only annotated MCP tools</li>
    </ul>
    <p class="muted" style="font-size:13px">Guides: ${GUIDE_SLUGS.map((s) => `<a href="/guides/${s}">${s}</a>`).join(" · ")}</p>
  </section>

<script>
async function runCloudSim(){
  const q = new URLSearchParams({
    egressGb: document.getElementById('egressGb').value,
    storageGb: document.getElementById('storageGb').value,
    requestsMillion: document.getElementById('requestsMillion').value,
    natGb: document.getElementById('natGb').value,
    dbGb: document.getElementById('dbGb').value,
    gpuModel: document.getElementById('gpuModel').value,
  });
  document.getElementById('shareReportLink').href = '/report?' + q.toString();
  const res = await fetch('/api/simulate?' + q.toString());
  const d = await res.json();
  if(!d.ok) return;
  document.getElementById('providerBody').innerHTML = d.cloudEgress.providers.map(p =>
    '<tr><td><strong>'+p.name+'</strong><br><span class="muted" style="font-size:11px">'+p.category+'</span></td>' +
    '<td>$'+p.breakdown.baseUsd+'</td><td>$'+p.breakdown.egressUsd+'</td><td>$'+p.breakdown.natUsd+'</td>' +
    '<td><strong>$'+p.totalMonthlyUsd+'</strong>/mo</td><td class="'+(p.egressSharePct>50?'red':'green')+'">'+p.egressSharePct+'%</td></tr>'
  ).join('');
}
async function runGpuSim(){
  const q = new URLSearchParams({
    gpuModel: document.getElementById('gpuModel').value,
    gpuCount: document.getElementById('gpuCount').value,
    hoursPerDay: document.getElementById('hoursPerDay').value,
    idlePct: document.getElementById('idlePct').value,
  });
  const res = await fetch('/api/simulate?' + q.toString());
  const d = await res.json();
  if(!d.ok) return;
  document.getElementById('gpuBody').innerHTML = d.gpuArbitrage.providers.map(g =>
    '<tr><td><strong>'+g.name+'</strong></td><td>$'+g.hourlyUsd+'/hr</td><td>$'+g.monthlyWithoutAutoStopUsd+'/mo</td>' +
    '<td class="green"><strong>$'+g.monthlyWithAutoStopUsd+'</strong>/mo</td><td class="amber">$'+g.idleWasteUsd+'/mo</td></tr>'
  ).join('');
}
async function runProbe(){
  const u = document.getElementById('probeUrl').value;
  document.getElementById('probeOut').textContent = 'Probing ' + u + ' ...';
  const res = await fetch('/api/probe?url=' + encodeURIComponent(u));
  const d = await res.json();
  document.getElementById('probeOut').textContent = JSON.stringify(d, null, 2);
}
async function verifyTx(){
  const chain = document.getElementById('txChain').value;
  const txHash = document.getElementById('txHash').value;
  document.getElementById('txResult').textContent = 'Verifying on-chain receipt...';
  const res = await fetch('/api/verify-tx', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ chain, txHash })
  });
  const d = await res.json();
  if (d.ok && d.downloadUrl) {
    document.getElementById('txResult').innerHTML = 'VERIFIED (' + d.amountUsd + ' ' + d.symbol + ' on ' + d.chain + '). License: <strong>' + d.licenseKey + '</strong> -> <a href="' + d.downloadUrl + '">Download cloudpulse-infra-kit-v1.0.zip</a>';
  } else {
    document.getElementById('txResult').textContent = JSON.stringify(d, null, 2);
  }
}
</script>
${commonFoot()}`;
}

export function renderReportPage(query = {}) {
  const cloud = simulateCloudSpend(query);
  const gpu = auditGpuArbitrage(query);
  const egressGb = cloud.ok ? cloud.inputs.egressGb : 5000;
  const savings = cloud.ok ? cloud.summary.maxMonthlySavingsUsd : 612;
  const head = commonHead({
    title: `CloudPulse Report: ${egressGb} GB Egress Saves $${savings}/mo via R2`,
    description: `Shareable Cloud Egress & GPU Arbitrage Report for ${egressGb} GB/mo bandwidth.`,
    canonicalPath: "/report",
  });
  return `${head}
  <span class="pill">SHAREABLE FINOPS REPORT · CLOUD &amp; GPU ARBITRAGE</span>
  <h1>${egressGb} GB/mo Egress Audit: Save $${savings}/mo ($${cloud.ok ? cloud.summary.maxAnnualSavingsUsd : 7344}/yr)</h1>
  <p class="lead">Cheapest stack: <strong>${esc(cloud.ok ? cloud.summary.cheapestProvider : "Cloudflare R2 + Workers")}</strong> ($${cloud.ok ? cloud.summary.cheapestMonthlyUsd : 17}/mo) vs <strong>${esc(cloud.ok ? cloud.summary.priciestProvider : "Vercel Pro")}</strong> ($${cloud.ok ? cloud.summary.priciestMonthlyUsd : 629}/mo).</p>
  <div class="card">
    <p>Embed README badge:</p>
    <pre>![CloudPulse Egress Savings](${CANONICAL_URL}/badge.svg?egressGb=${egressGb})</pre>
    <p><img src="/badge.svg?egressGb=${egressGb}" alt="CloudPulse Badge" /></p>
    <pre>${esc(JSON.stringify({ cloudSummary: cloud.summary, gpuSummary: gpu.summary, migrationPlan: cloud.migrationPlan }, null, 2))}</pre>
  </div>
  ${commonFoot()}`;
}

export function renderGuidePage(slug) {
  const g = GUIDE_DATA[slug];
  if (!g) return null;
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: g.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const head = commonHead({
    title: `${g.title} | CloudPulse x402`,
    description: g.description,
    canonicalPath: `/guides/${slug}`,
    jsonLd: faqSchema,
  });
  return `${head}
  <span class="pill">FINOPS BENCHMARK GUIDE</span>
  <h1>${esc(g.title)}</h1>
  <p class="lead">${esc(g.body)}</p>
  <div class="card">
    <h2>Frequently Asked Questions</h2>
    ${g.faqs.map((f) => `<h3>${esc(f.q)}</h3><p class="muted">${esc(f.a)}</p>`).join("")}
    <div style="margin-top:18px;display:flex;gap:12px;flex-wrap:wrap">
      <a class="btn" href="/">Run Live Egress &amp; GPU Simulator</a>
      <a class="btn btn-amber" href="/#kit">Get $19 Infra Guard Kit</a>
    </div>
  </div>
  ${commonFoot()}`;
}

export function renderBadgeSvg(query = {}) {
  const sim = simulateCloudSpend({ egressGb: query.egressGb ?? 5000, natGb: query.natGb ?? 2000 });
  const label = "CloudPulse";
  const value = sim.ok ? `Save $${sim.summary.maxMonthlySavingsUsd}/mo` : "FinOps Guard";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="22" role="img" aria-label="${label}: ${value}">
  <rect width="84" height="22" rx="4" fill="#0A1018"/>
  <rect x="84" width="126" height="22" rx="4" fill="#0EA5E9"/>
  <text x="42" y="15" fill="#F1F5F9" font-family="ui-monospace,monospace" font-size="11" text-anchor="middle">${label}</text>
  <text x="147" y="15" fill="#081018" font-family="ui-monospace,monospace" font-size="11" font-weight="700" text-anchor="middle">${value}</text>
</svg>`;
}
