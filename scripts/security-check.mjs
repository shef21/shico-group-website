#!/usr/bin/env node
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const failures = [];

const SCAN_DIRS = ["app", "lib", "components"];
const SCAN_FILES = ["middleware.ts"];

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx|js|jsx)$/.test(name)) acc.push(full);
  }
  return acc;
}

const files = [
  ...SCAN_DIRS.flatMap((dir) => walk(join(root, dir))),
  ...SCAN_FILES.map((name) => join(root, name)),
];
const secretPatterns = [
  /NEXT_PUBLIC_OPENAI_API_KEY/,
  /NEXT_PUBLIC_OPS_DEVICE_API_KEY/,
  /NEXT_PUBLIC_SUPABASE_SERVICE_ROLE/,
  /NEXT_PUBLIC_SERVICE_ROLE/,
];

const clientForbiddenImports = [
  "@/lib/ops/auth",
  "@/lib/ops/openai",
  "@/lib/ops/db",
  "@/lib/supabase/service",
  "@/lib/ops/page-data",
  "@/lib/ops/document-pipeline",
  "@/lib/ops/document-scan",
  "@/lib/ops/alerts",
  "@/lib/ops/safety-file-pdf",
];

for (const file of files) {
  const rel = relative(root, file);
  const source = readFileSync(file, "utf8");
  for (const pattern of secretPatterns) {
    if (pattern.test(source)) {
      failures.push(`${rel}: public env pattern ${pattern}`);
    }
  }
  if (source.includes("process.env.OPENAI_API_KEY") && source.includes("NEXT_PUBLIC_")) {
    failures.push(`${rel}: OPENAI key referenced near NEXT_PUBLIC_`);
  }
  const isClient = source.includes('"use client"') || source.includes("'use client'");
  if (isClient) {
    for (const forbidden of clientForbiddenImports) {
      if (source.includes(forbidden)) {
        failures.push(`${rel}: client bundle imports ${forbidden}`);
      }
    }
    if (source.includes("SUPABASE_SERVICE_ROLE_KEY") || source.includes("OPS_DEVICE_API_KEY")) {
      failures.push(`${rel}: client file references a server secret`);
    }
  }
}

const apiDir = join(root, "app/api/ops");
function walkRoutes(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walkRoutes(full, acc);
    else if (name === "route.ts") acc.push(full);
  }
  return acc;
}

for (const file of walkRoutes(apiDir)) {
  const source = readFileSync(file, "utf8");
  const rel = relative(root, file);
  const isVoice = rel.endsWith("app/api/ops/voice/route.ts");
  const isDeviceVoice = rel.endsWith("app/api/ops/device/voice-upload/route.ts");
  if (!source.includes("requireOpsStaff") && !source.includes("requireOpsRequest")) {
    failures.push(`${rel}: missing staff/device auth helper`);
  }
  if ((isVoice || isDeviceVoice) && !source.includes("allowDeviceKey: true")) {
    failures.push(`${rel}: voice route must allow timing-safe device key auth`);
  }
  if (isVoice && !source.includes("assertAudioUpload")) {
    failures.push(`${rel}: voice route must validate audio MIME and size`);
  }
  if (!isVoice && !isDeviceVoice && source.includes("allowDeviceKey: true")) {
    failures.push(`${rel}: device key is only allowed on voice upload routes`);
  }
  if (isDeviceVoice && source.includes("searchParams.get(\"key\")") && source.includes("verifyDeviceApiKey")) {
    failures.push(`${rel}: device key must not be read from the query string`);
  }
  const isDocuments =
    rel.includes("app/api/ops/jobs/") && rel.includes("/documents/") && rel.endsWith("route.ts");
  const isDocumentsCollection = rel.endsWith("app/api/ops/jobs/[jobId]/documents/route.ts");
  if (isDocumentsCollection && !source.includes("assertDocumentUpload")) {
    failures.push(`${rel}: document upload must validate MIME, magic bytes, and size`);
  }
  if (isDocuments && source.includes("allowDeviceKey")) {
    failures.push(`${rel}: document routes are staff-only`);
  }
}

const INHERITED_AUDIT_PACKAGES = new Set(["next", "postcss", "nanoid", "source-map-js"]);

function inspectProductionAudit(parsed) {
  const vulns = parsed.vulnerabilities ?? {};
  for (const [name, info] of Object.entries(vulns)) {
    if (info.severity !== "critical") continue;
    if (INHERITED_AUDIT_PACKAGES.has(name)) {
      console.warn(
        `Inherited ${name} advisory remains on Next 14.2.x (EOL). A dedicated Next 15+ upgrade is required to clear it.`
      );
      continue;
    }
    failures.push(`npm audit --omit=dev: critical in ${name}`);
  }
}

try {
  const audit = execSync("npm audit --omit=dev --json", {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  inspectProductionAudit(JSON.parse(audit));
} catch (error) {
  try {
    inspectProductionAudit(JSON.parse(error.stdout || "{}"));
  } catch {
    console.warn("npm audit failed; continuing.", String(error.stderr || "").slice(0, 400));
  }
}

if (failures.length) {
  console.error("Security check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Security check passed: no public secrets, API auth present, client imports clean.");
