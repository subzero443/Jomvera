/**
 * Jomvera - Supabase Automated Schema Sync Script
 * 
 * Pushes changes from `supabase/schema.sql` directly to your online
 * Supabase project without needing to copy-paste into the SQL Editor.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

// Load .env.local
function loadEnv() {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, "utf-8");
  const env = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      env[key] = val;
    }
  }
  return env;
}

const env = { ...process.env, ...loadEnv() };

// Extract project ref
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || "";
let projectRef = env.SUPABASE_PROJECT_REF || "";
if (!projectRef && supabaseUrl) {
  const match = supabaseUrl.match(/https:\/\/([a-z0-9]+)\.supabase\.co/);
  if (match) projectRef = match[1];
}

const schemaFile = path.join(rootDir, "supabase", "schema.sql");

if (!fs.existsSync(schemaFile)) {
  console.error("❌ Error: supabase/schema.sql not found at:", schemaFile);
  process.exitCode = 1;
}

const rawSql = fs.readFileSync(schemaFile, "utf-8");

// Sanitize SQL: Remove CREATE EXTENSION since Supabase extensions are pre-installed
// or managed via Dashboard and executing them in standard query endpoint triggers read-only transaction errors.
function sanitizeSql(sql) {
  return sql.replace(/create\s+extension\s+[^;]+;/gi, "-- [skipped CREATE EXTENSION - pre-installed in Supabase]");
}

const sqlContent = sanitizeSql(rawSql);

console.log("\n=======================================================");
console.log("🚀 Jomvera Supabase Schema Push Tool");
console.log("=======================================================");
console.log(`📁 Target Schema File: supabase/schema.sql (${sqlContent.length} bytes)`);
console.log(`🌐 Target Project Ref: ${projectRef || "Unknown"}`);
console.log("-------------------------------------------------------\n");

async function pushViaManagementApi(token) {
  console.log("🔄 Executing SQL schema via Supabase Management API...");
  const endpoint = `https://api.supabase.com/v1/projects/${projectRef}/database/query`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sqlContent }),
  });

  const data = await response.json();

  if (!response.ok) {
    const errorMsg = data.message || data.error || JSON.stringify(data);
    throw new Error(errorMsg);
  }

  console.log("✅ SUCCESS! Schema successfully applied to your remote Supabase database!");
  if (Array.isArray(data) && data.length > 0) {
    console.log(`ℹ️ Result: ${data.length} records / acknowledgments returned.`);
  }
}

async function pushViaDatabaseUrl(dbUrl) {
  console.log("🔄 Connecting directly to PostgreSQL database via connection string...");
  let pg;
  try {
    pg = await import("pg");
  } catch {
    console.error("❌ The 'pg' package is required for direct connection mode.");
    console.log("👉 Run: pnpm add -D pg @types/pg");
    process.exitCode = 1;
    return;
  }

  const { Client } = pg.default || pg;
  const client = new Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  console.log("🔌 Connected to database. Applying schema changes...");
  await client.query(sqlContent);
  await client.end();
  console.log("✅ SUCCESS! Schema successfully executed on remote Supabase database!");
}

async function main() {
  const token = env.SUPABASE_ACCESS_TOKEN;
  const dbUrl = env.DATABASE_URL;

  if (token) {
    try {
      await pushViaManagementApi(token);
      return;
    } catch (err) {
      console.error("\n❌ Management API execution failed:\n", err.message);
      process.exitCode = 1;
      return;
    }
  }

  if (dbUrl) {
    try {
      await pushViaDatabaseUrl(dbUrl);
      return;
    } catch (err) {
      console.error("\n❌ Database URL execution failed:\n", err.message);
      process.exitCode = 1;
      return;
    }
  }

  console.log("⚠️  Please set SUPABASE_ACCESS_TOKEN or DATABASE_URL in your .env.local file.\n");
  process.exitCode = 1;
}

main().catch((err) => {
  console.error("Unexpected error:", err);
  process.exitCode = 1;
});
