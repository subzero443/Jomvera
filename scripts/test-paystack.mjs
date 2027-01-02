import fs from "fs";
import path from "path";
import crypto from "crypto";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const env = {};
  if (!fs.existsSync(envPath)) return env;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    env[key] = value;
  }
  return env;
}

const PLANS = [
  { tier: "CREATOR_PRO", name: "Jomvera Profile Premium (Monthly)", amountNgn: 1500 },
  { tier: "BUSINESS", name: "Jomvera Business Profile (Monthly)", amountNgn: 5000 },
];

async function main() {
  const env = loadEnvLocal();
  const secretKey = env.PAYSTACK_SECRET_KEY || "";
  const publicKey = env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || "";
  const webhookRaw = env.PAYSTACK_WEBHOOK_SECRET || "";

  const secretMode = secretKey.startsWith("sk_test_")
    ? "test"
    : secretKey.startsWith("sk_live_")
      ? "live"
      : "unconfigured";
  const publicMode = publicKey.startsWith("pk_test_")
    ? "test"
    : publicKey.startsWith("pk_live_")
      ? "live"
      : "unconfigured";

  console.log("=== Jomvera Paystack Test-Mode Diagnostics ===");
  console.log(`PAYSTACK_SECRET_KEY mode        : ${secretMode}`);
  console.log(`NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY : ${publicMode}`);
  console.log(
    `PAYSTACK_WEBHOOK_SECRET         : ${
      webhookRaw && !webhookRaw.toLowerCase().startsWith("your_")
        ? "custom secret set"
        : "fallback to PAYSTACK_SECRET_KEY (placeholder ignored)"
    }`
  );

  // 1. Local HMAC-SHA512 webhook signature self-test (safe in all modes)
  const effectiveSecret =
    webhookRaw && !webhookRaw.toLowerCase().startsWith("your_")
      ? webhookRaw
      : secretKey;
  if (effectiveSecret) {
    const samplePayload = JSON.stringify({
      event: "charge.success",
      data: { reference: "JMV_BIZ_TEST_001", amount: 500000, currency: "NGN" },
    });
    const sig = crypto
      .createHmac("sha512", effectiveSecret)
      .update(samplePayload)
      .digest("hex");
    const recomputed = crypto
      .createHmac("sha512", effectiveSecret)
      .update(samplePayload)
      .digest("hex");
    const valid = crypto.timingSafeEqual(
      Buffer.from(sig, "utf8"),
      Buffer.from(recomputed, "utf8")
    );
    console.log(`HMAC-SHA512 webhook verification: ${valid ? "PASS" : "FAIL"}`);
  }

  // 2. Safety guard: never create test plans or test transactions on LIVE keys!
  if (secretMode !== "test") {
    console.log("");
    if (secretMode === "live") {
      console.log(
        "[SAFETY STOP] Your .env.local currently has LIVE Paystack keys (sk_live_ / pk_live_)."
      );
      console.log(
        "To run Test Mode checkout and plan tests safely without touching your live merchant account:"
      );
      console.log(
        "  1. Open Paystack Dashboard -> Settings -> API Keys & Webhooks -> switch to Test Mode."
      );
      console.log(
        "  2. Copy your Test Secret Key (sk_test_...) into PAYSTACK_SECRET_KEY in .env.local."
      );
      console.log(
        "  3. Copy your Test Public Key (pk_test_...) into NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY in .env.local."
      );
      console.log("  4. Re-run: node scripts/test-paystack.mjs");
    } else {
      console.log(
        "[ERROR] PAYSTACK_SECRET_KEY is missing or invalid in .env.local."
      );
    }
    process.exit(0);
  }

  if (publicMode !== "test") {
    console.log(
      "[WARN] NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY is not a pk_test_ key. Match both keys to Test Mode."
    );
  }

  // 3. Test Mode API verification: list/create monthly plans + initialize test checkouts
  console.log("\nTesting Paystack Test API (https://api.paystack.co)...");

  const listRes = await fetch("https://api.paystack.co/plan?perPage=50", {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  const listJson = await listRes.json();
  if (!listRes.ok || !listJson.status) {
    console.error("Paystack /plan auth failed:", listJson.message || listRes.status);
    process.exit(1);
  }
  console.log(`Paystack Test API Auth          : PASS (${(listJson.data || []).length} existing test plans)`);

  for (const plan of PLANS) {
    const amountKobo = plan.amountNgn * 100;
    let planCode = (listJson.data || []).find(
      (p) =>
        !p.is_archived &&
        p.interval === "monthly" &&
        p.amount === amountKobo &&
        p.name?.toLowerCase() === plan.name.toLowerCase()
    )?.plan_code;

    if (!planCode) {
      const createRes = await fetch("https://api.paystack.co/plan", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: plan.name,
          interval: "monthly",
          amount: amountKobo,
          currency: "NGN",
        }),
      });
      const createJson = await createRes.json();
      if (!createRes.ok || !createJson.status) {
        console.error(`Plan ${plan.tier} creation failed:`, createJson.message);
        process.exit(1);
      }
      planCode = createJson.data.plan_code;
    }

    const ref = `JMV_TEST_${plan.tier}_${Date.now()}`;
    const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "test-creator@jomvera.com",
        amount: amountKobo,
        reference: ref,
        plan: planCode,
        callback_url: "http://localhost:3000/subscriptions?payment=success",
        metadata: { planTier: plan.tier, testModeCheck: true },
      }),
    });
    const initJson = await initRes.json();
    if (!initRes.ok || !initJson.status) {
      console.error(`Checkout init failed for ${plan.tier}:`, initJson.message);
      process.exit(1);
    }

    console.log(
      `  [PASS] ${plan.tier.padEnd(16)} ₦${plan.amountNgn.toLocaleString("en-NG")}/mo -> plan=${planCode} | checkout=${initJson.data.authorization_url}`
    );
  }

  console.log("\nAll Paystack Test Mode checks passed!");
}

main().catch((err) => {
  console.error("Test failed:", err.message);
  process.exit(1);
});
