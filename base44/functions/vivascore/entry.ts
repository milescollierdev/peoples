// VivaScore Health Scan (web) – Base44 backend function "vivascore".
//
// Built from the VivaScore Health Scan web pack 1.0.11 (server/ docs + CONTRACT.md).
// One function, three actions, sent by the pages with base44.functions.invoke("vivascore", {...}):
//   { action: "session",      language, userAgent, profile: {...} }  -> start a scan, returns redirectUrl,
//                                                                       plus request ("r") and sessionId for the in-app <viva-scan>
//   { action: "availability", language }                             -> scan limit (scanAllowed, nextScanAllowed)
//   { action: "observations", language, refresh: true|false }        -> results
//
// Every answer is HTTP 200 with either { ok: true, data: {...} }
// or { ok: false, status, error: { code, message, field? }, retryAfter? }
// (status mirrors the pack's CONTRACT.md status codes: 400, 401, 502, 503).
//
// Secrets (Base44 Dashboard -> Secrets):
//   VIVASCORE_ACTIVE_ENVIRONMENT  "uat" or "production"
//   VIVASCORE_UAT_API_KEY / VIVASCORE_UAT_API_SECRET
//   VIVASCORE_PROD_API_KEY / VIVASCORE_PROD_API_SECRET / VIVASCORE_PROD_REGION (ZA|GB|US)   (production only)
//   VIVASCORE_RETURN_URL          https://<your app>/HealthScanReturn   (no "?" part)
//   VIVASCORE_DEFAULT_LANGUAGE    optional, default en-ZA
// The scan may return to the VIVASCORE_RETURN_URL host, peopleshealth.app or www.peopleshealth.app.
//
// Entities (service role only, users must not be able to read or write them):
//   VivaScoreProfile           { user_id, environment, profile_id, obs_generation }
//   VivaScoreObservationCache  { cache_key, profile_id, environment, language, generation, fetched_at, payload }
//
// The browser never sees the API key, secret, service token, profileId or VivaScore base URLs.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";

// Secrets: Base44 exposes them through base44:runtime and/or as environment variables.
// deno-lint-ignore no-explicit-any
let runtimeSecrets: any = undefined;
async function loadRuntimeSecrets() {
  if (runtimeSecrets !== undefined) return;
  try {
    const rt = await import("base44:runtime");
    runtimeSecrets = rt?.secrets ?? null;
  } catch {
    runtimeSecrets = null;
  }
}
function readSecret(name: string): string {
  let v: unknown;
  try { v = runtimeSecrets?.get?.(name); } catch { v = undefined; }
  if (typeof v !== "string" || !v) v = Deno.env.get(name);
  return typeof v === "string" ? v.trim() : "";
}

// Copy of the pack's endpoints.json (Base44 functions can't read a separate file).
// When VivaScore changes a URL, change it here only.
const ENDPOINTS: Record<string, { auth: string; healthScan: string; observations: string }> = {
  UAT: {
    auth: "https://api.alula.health/authorization",
    healthScan: "https://api.alula.health/health/digitalhealthcheck",
    observations: "https://api.alula.health/health/za/datapoints",
  },
  ZA: {
    auth: "https://api.alulahealth.com/health/za/authorization",
    healthScan: "https://api.alulahealth.com/health/za/digitalhealthcheck",
    observations: "https://api.alulahealth.com/health/za/datapoints",
  },
  GB: {
    auth: "https://api.alulahealth.com/health/gb/authorization",
    healthScan: "https://api.alulahealth.com/health/gb/digitalhealthcheck",
    observations: "https://api.alulahealth.com/health/gb/datapoints",
  },
  US: {
    auth: "https://api.alulahealth.com/health/us/authorization",
    healthScan: "https://api.alulahealth.com/health/us/digitalhealthcheck",
    observations: "https://api.alulahealth.com/health/us/datapoints",
  },
};

const DEFAULT_DISCLAIMER =
  "These results are for wellness information only and are not a medical diagnosis.";
const CALL_TIMEOUT_MS = 15_000;
const READ_RETRY_WAITS_MS = [1_000, 3_000];
const CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const CONFIG_BACKOFF_MS = 60_000;

// ---------- errors and responses ----------

class ApiError extends Error {
  status: number;
  code: string;
  field?: string;
  retryAfter?: string | null;
  constructor(status: number, code: string, message: string, extra: { field?: string; retryAfter?: string | null } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = extra.field;
    this.retryAfter = extra.retryAfter;
  }
}

const unavailable = () =>
  new ApiError(502, "vivascore_unavailable", "Health Scan is unavailable right now. Please try again later.");
const busy = (retryAfter: string | null) =>
  new ApiError(503, "vivascore_busy", "Health Scan is busy right now. Please try again later.", { retryAfter });

const PROFILE_MESSAGES: Record<string, string> = {
  ageInYears: "Enter an age from 13 to 120.",
  gender: "Choose male or female.",
  heightInCm: "Enter a height from 120 to 220 cm (whole number).",
  weightInKg: "Enter a weight from 30 to 300 kg (whole number).",
  smoking: "Answer yes or no.",
  bloodPressureMedication: "Answer yes or no.",
  diabetes: "Choose no, type 1 or type 2.",
};
const invalid = (field: string) =>
  new ApiError(400, "invalid_profile", PROFILE_MESSAGES[field] ?? "Check this value.", { field });

function reply(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function replyError(e: unknown): Response {
  if (e instanceof ApiError) {
    const error: Record<string, string> = { code: e.code, message: e.message };
    if (e.field) error.field = e.field;
    const body: Record<string, unknown> = { ok: false, status: e.status, error };
    if (e.retryAfter) body.retryAfter = e.retryAfter;
    return reply(body);
  }
  console.error("vivascore: unexpected error", (e as Error)?.name ?? "Error");
  return replyError(unavailable());
}

// ---------- configuration (read on every request; secrets can change) ----------

type Config = {
  env: "uat" | "production";
  clientId: string;
  secret: string;
  bases: { auth: string; healthScan: string; observations: string };
  returnUrl: string;
  defaultLanguage: string;
};

function configProblem(setting: string): ApiError {
  console.error(`VIVASCORE_CONFIG missing or invalid setting: ${setting}`);
  return unavailable();
}

function loadConfig(): Config {
  const get = readSecret;
  const env = get("VIVASCORE_ACTIVE_ENVIRONMENT").toLowerCase();
  if (env !== "uat" && env !== "production") throw configProblem("VIVASCORE_ACTIVE_ENVIRONMENT");

  const keyName = env === "uat" ? "VIVASCORE_UAT_API_KEY" : "VIVASCORE_PROD_API_KEY";
  const secretName = env === "uat" ? "VIVASCORE_UAT_API_SECRET" : "VIVASCORE_PROD_API_SECRET";
  const clientId = get(keyName);
  const secret = get(secretName);
  if (!clientId || clientId.startsWith("REPLACE_WITH_")) throw configProblem(keyName);
  if (!secret || secret.startsWith("REPLACE_WITH_")) throw configProblem(secretName);

  const region = env === "uat" ? "UAT" : get("VIVASCORE_PROD_REGION").toUpperCase();
  if (env === "production" && !["ZA", "GB", "US"].includes(region)) throw configProblem("VIVASCORE_PROD_REGION");

  const bases = ENDPOINTS[region];
  if (!bases) throw configProblem("VIVASCORE_PROD_REGION");

  const returnUrl = get("VIVASCORE_RETURN_URL");
  if (!/^https:\/\/[^?#\s]+$/.test(returnUrl)) throw configProblem("VIVASCORE_RETURN_URL");

  const defaultLanguage = isLanguageTag(get("VIVASCORE_DEFAULT_LANGUAGE")) ? get("VIVASCORE_DEFAULT_LANGUAGE") : "en-ZA";
  return { env, clientId, secret, bases, returnUrl, defaultLanguage };
}

function isLanguageTag(s: string): boolean {
  return /^[A-Za-z]+(-[A-Za-z0-9]+)*$/.test(s);
}

function pickLanguage(raw: unknown, cfg: Config): string {
  if (typeof raw !== "string") return cfg.defaultLanguage;
  const first = raw.split(",")[0].split(";")[0].trim();
  return isLanguageTag(first) ? first : cfg.defaultLanguage;
}

// ---------- HTTP helpers ----------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function drain(r: Response) {
  try { await r.body?.cancel(); } catch { /* ignore */ }
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
}

async function readJson(r: Response): Promise<unknown> {
  try { return await r.json(); } catch { return undefined; }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// ---------- service token (TOKENS.md §1, server/02) ----------

const tokenCache: {
  credKey: string | null;
  token: string | null;
  expiresAt: number;
  lifetimeMs: number;
  inFlight: Promise<string> | null;
  configError: ApiError | null;
  configErrorUntil: number;
} = { credKey: null, token: null, expiresAt: 0, lifetimeMs: 0, inFlight: null, configError: null, configErrorUntil: 0 };

async function getServiceToken(cfg: Config): Promise<string> {
  const c = tokenCache;
  const credKey = `${cfg.env}|${cfg.bases.auth}|${cfg.clientId}|${cfg.secret.length}`;
  if (c.credKey !== credKey) {
    // credentials or environment changed: forget everything
    Object.assign(c, { credKey, token: null, expiresAt: 0, lifetimeMs: 0, inFlight: null, configError: null, configErrorUntil: 0 });
  }
  const now = Date.now();
  if (c.token && now < c.expiresAt - Math.min(15 * 60_000, c.lifetimeMs / 2)) return c.token;
  if (c.inFlight) return await c.inFlight;
  if (c.configError && now < c.configErrorUntil) throw c.configError;

  c.inFlight = (async () => {
    let r: Response;
    const started = Date.now();
    try {
      r = await fetchWithTimeout(`${cfg.bases.auth}/ServiceToken/AccessToken`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ clientId: cfg.clientId, secret: cfg.secret }),
      }, CALL_TIMEOUT_MS);
    } catch {
      console.error("vivascore: VivaScore unavailable (POST /ServiceToken/AccessToken: time-out or network error)");
      throw unavailable();
    }
    console.log(`vivascore: POST /ServiceToken/AccessToken ${r.status} ${Date.now() - started}ms`);
    if (r.status === 429) {
      const ra = r.headers.get("retry-after");
      await drain(r);
      throw busy(ra);
    }
    if (r.status !== 200) {
      await drain(r);
      const e = unavailable();
      if ([400, 401, 403, 500].includes(r.status)) {
        console.error(
          `VIVASCORE_CONFIG VivaScore rejected the service credentials (HTTP ${r.status}): check the API key and secret of the active environment and region`,
        );
        c.configError = e;
        c.configErrorUntil = Date.now() + CONFIG_BACKOFF_MS;
      } else {
        console.error(`vivascore: VivaScore unavailable (token call HTTP ${r.status})`);
      }
      throw e;
    }
    const body = await readJson(r);
    const expiresIn = isObject(body) ? Number(body.expiresIn) : NaN;
    if (!isObject(body) || typeof body.accessToken !== "string" || !body.accessToken || !(expiresIn > 0)) {
      console.error("vivascore: VivaScore unavailable (token call returned an unusable answer)");
      throw unavailable();
    }
    c.configError = null;
    c.token = body.accessToken;
    c.lifetimeMs = expiresIn * 1000;
    c.expiresAt = Date.now() + c.lifetimeMs;
    return c.token;
  })();
  try {
    return await c.inFlight;
  } finally {
    c.inFlight = null;
  }
}

// One VivaScore call with: service token, one re-auth on 401, read retries (GET only),
// 429 -> 503 busy, 5xx/time-out/network -> 502. Returns 2xx and 4xx (except 401/429) to the caller.
async function callVivaScore(
  cfg: Config,
  method: "GET" | "POST",
  url: string,
  logPath: string,
  opts: { body?: string; headers?: Record<string, string>; read?: boolean } = {},
): Promise<Response> {
  const waits = opts.read ? READ_RETRY_WAITS_MS : [];
  let retries = 0;
  let reauthed = false;
  while (true) {
    const token = await getServiceToken(cfg);
    const headers: Record<string, string> = { Authorization: `Bearer ${token}`, Accept: "application/json", ...(opts.headers ?? {}) };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    let r: Response;
    const started = Date.now();
    try {
      r = await fetchWithTimeout(url, { method, headers, body: opts.body }, CALL_TIMEOUT_MS);
    } catch {
      console.warn(`vivascore: ${method} ${logPath} time-out or network error ${Date.now() - started}ms`);
      if (retries < waits.length) { await sleep(waits[retries++]); continue; }
      throw unavailable();
    }
    console.log(`vivascore: ${method} ${logPath} ${r.status} ${Date.now() - started}ms`);

    if (r.status === 401) {
      await drain(r);
      if (!reauthed) {
        reauthed = true;
        if (tokenCache.token === token) tokenCache.token = null; // discard only the token that failed
        continue;
      }
      console.error(`VIVASCORE_CONFIG ${method} ${logPath} still answers 401 after re-authentication`);
      throw unavailable();
    }
    if (r.status === 429) {
      const ra = r.headers.get("retry-after");
      await drain(r);
      throw busy(ra);
    }
    if (r.status >= 500) {
      await drain(r);
      if (retries < waits.length) { await sleep(waits[retries++]); continue; }
      throw unavailable();
    }
    return r;
  }
}

// ---------- dates ----------

function normaliseDate(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  let s = v.trim();
  if (!/(Z|z|[+-]\d{2}:?\d{2})$/.test(s)) s += "Z"; // no zone = UTC
  const t = Date.parse(s);
  if (Number.isNaN(t)) return null;
  return new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
}

// ---------- profile validation (CONTRACT.md §1) ----------

type Profile = {
  ageInYears: number; gender: string; heightInCm: number; weightInKg: number;
  smoking: boolean; bloodPressureMedication: boolean; diabetes: string;
};

function validateProfile(p: unknown): Profile {
  if (!isObject(p)) throw invalid("ageInYears");
  const wholeIn = (v: unknown, min: number, max: number) =>
    typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
  if (!wholeIn(p.ageInYears, 13, 120)) throw invalid("ageInYears");
  if (p.gender !== "male" && p.gender !== "female") throw invalid("gender");
  if (!wholeIn(p.heightInCm, 120, 220)) throw invalid("heightInCm");
  if (!wholeIn(p.weightInKg, 30, 300)) throw invalid("weightInKg");
  const optBool = (v: unknown, f: string) => {
    if (v === undefined || v === null) return false;
    if (typeof v !== "boolean") throw invalid(f);
    return v;
  };
  const smoking = optBool(p.smoking, "smoking");
  const bloodPressureMedication = optBool(p.bloodPressureMedication, "bloodPressureMedication");
  let diabetes = "no";
  if (p.diabetes !== undefined && p.diabetes !== null) {
    if (!["no", "type1", "type2"].includes(p.diabetes as string)) throw invalid("diabetes");
    diabetes = p.diabetes as string;
  }
  return {
    ageInYears: p.ageInYears as number, gender: p.gender as string,
    heightInCm: p.heightInCm as number, weightInKg: p.weightInKg as number,
    smoking, bloodPressureMedication, diabetes,
  };
}

// ---------- profileId mapping (server/03) ----------

type ProfileRecord = { id: string; user_id: string; environment: string; profile_id: string; obs_generation?: number; created_date?: string };

function oldest(rows: ProfileRecord[]): ProfileRecord {
  return [...rows].sort((a, b) =>
    String(a.created_date ?? "").localeCompare(String(b.created_date ?? "")) || String(a.id).localeCompare(String(b.id))
  )[0];
}

// deno-lint-ignore no-explicit-any
async function findProfile(base44: any, userId: string, env: string): Promise<ProfileRecord | null> {
  const rows: ProfileRecord[] = await base44.asServiceRole.entities.VivaScoreProfile.filter({ user_id: userId, environment: env });
  return rows.length ? oldest(rows) : null;
}

// deno-lint-ignore no-explicit-any
async function getOrCreateProfile(base44: any, userId: string, env: string): Promise<ProfileRecord> {
  const existing = await findProfile(base44, userId, env);
  if (existing) return existing;
  const E = base44.asServiceRole.entities.VivaScoreProfile;
  await E.create({ user_id: userId, environment: env, profile_id: crypto.randomUUID(), obs_generation: 0 });
  // Two first requests at once could both create one: keep the oldest, remove the rest.
  const rows: ProfileRecord[] = await E.filter({ user_id: userId, environment: env });
  const keep = oldest(rows);
  for (const r of rows) if (r.id !== keep.id) { try { await E.delete(r.id); } catch { /* ignore */ } }
  return keep;
}

// ---------- action: session (server/04) ----------

// The scan returns to the same address the member started from (base44.app or the custom
// domain), so their sign-in and saved scan state are still there. Only allow-listed https hosts;
// anything else falls back to VIVASCORE_RETURN_URL.
const ALWAYS_ALLOWED_RETURN_HOSTS = ["peopleshealth.app", "www.peopleshealth.app"];

function callbackFor(cfg: Config, returnOrigin: unknown): string {
  try {
    if (typeof returnOrigin !== "string" || returnOrigin.length > 200) return cfg.returnUrl;
    const o = new URL(returnOrigin);
    if (o.protocol !== "https:" || o.port || o.pathname !== "/" || o.search || o.hash || o.username) return cfg.returnUrl;
    const configured = new URL(cfg.returnUrl);
    const allowed = new Set([configured.hostname.toLowerCase(), ...ALWAYS_ALLOWED_RETURN_HOSTS]);
    if (!allowed.has(o.hostname.toLowerCase())) return cfg.returnUrl;
    return `https://${o.hostname.toLowerCase()}${configured.pathname}`;
  } catch {
    return cfg.returnUrl;
  }
}

async function startSession(cfg: Config, profileId: string, profile: Profile, language: string, userAgent: string, callbackURL: string) {
  const body = {
    callbackURL,
    platform: "web",
    deviceModel: "web",
    browserUserAgent: userAgent,
    requestedScanProviderType: 0,
    languageCode: language,
    emailReport: false,
    profile: { identifier: profileId, ...profile },
  };
  const r = await callVivaScore(cfg, "POST", `${cfg.bases.healthScan}/Scan/RequestSession`, "/Scan/RequestSession", {
    body: JSON.stringify(body),
  });
  if (r.status !== 200) {
    await drain(r);
    console.error(`vivascore: RequestSession answered HTTP ${r.status}`);
    throw unavailable();
  }
  const b = await readJson(r);
  if (!isObject(b) || typeof b.scanAllowed !== "boolean") {
    console.error("vivascore: RequestSession returned an unusable answer");
    throw unavailable();
  }
  if (b.scanAllowed) {
    if (typeof b.redirectUrl !== "string" || !b.redirectUrl.startsWith("https://")) {
      console.error("vivascore: RequestSession returned no redirectUrl");
      throw unavailable();
    }
    // Embedded scan (<viva-scan>): the element takes the "r" scan request from redirectUrl.
    // redirectUrl stays as the fallback (VivaScore's own page) when the in-app scan can't run.
    let request: string | null = null;
    try { request = new URL(b.redirectUrl).searchParams.get("r"); } catch { request = null; }
    const sessionId = typeof b.sessionId === "string" && b.sessionId ? b.sessionId : null;
    return { scanAllowed: true, redirectUrl: b.redirectUrl, request, sessionId, message: null, nextScanAllowed: null };
  }
  return {
    scanAllowed: false,
    redirectUrl: null,
    request: null,
    sessionId: null,
    message: typeof b.errorMessage === "string" ? b.errorMessage : null,
    nextScanAllowed: normaliseDate(b.nextScanAllowed),
  };
}

// ---------- action: availability (server/04 § Scan availability) ----------

async function getAvailability(cfg: Config, profileId: string) {
  const r = await callVivaScore(
    cfg, "GET", `${cfg.bases.healthScan}/Scan/Available/${encodeURIComponent(profileId)}`, "/Scan/Available/{profileId}",
    { read: true },
  );
  if (r.status !== 200) {
    await drain(r);
    console.error(`vivascore: Scan/Available answered HTTP ${r.status}`);
    throw unavailable();
  }
  const b = await readJson(r);
  if (!isObject(b)) {
    console.error("vivascore: Scan/Available returned an unusable answer");
    throw unavailable();
  }
  return {
    scanAllowed: typeof b.scanAllowed === "boolean" ? b.scanAllowed : null,
    nextScanAllowed: normaliseDate(b.nextScanAllowed),
  };
}

// ---------- action: observations (server/05) ----------

// VivaScore's overall score (healthScore on the Observation answer). This is the headline score;
// Longevity_Score is one of the observations listed underneath it.
type HealthScore = {
  score: number;
  previousScore: number | null;
  benchmark: string | null;
  benchmarkScore: number | null;
  calculatedAt: string | null;
  level: string | null; // rangeLevel of the overall score: Poor, Fair, Average, Good or Excellent
  insights: Array<{ heading: string | null; text: string }>;
  // The groups that build the score (biometricDataPoints), as VivaScore advised (Willie, 15 Dec 2026):
  // Heart & Blood Pressure, Activity & Movement, Metabolic & Weight, Mind & Mood.
  groups: Array<{ key: string; name: string; score: number | null; previousScore: number | null; level: string | null }>;
};
type Observations = {
  items: Array<{ type: string; name: string; value: string; date: string; status: string | null; num?: number | null }>;
  disclaimer: string;
  healthScore: HealthScore | null;
};
const MAX_INSIGHTS = 5;
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
const text = (v: unknown, max = 600) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

// Insight text can hold placeholders, filled from templateVariables: {name} or {{name}}.
function fillTemplate(t: string, vars: unknown): string {
  if (!isObject(vars)) return t;
  return t.replace(/\{\{?\s*([A-Za-z0-9_.-]+)\s*\}?\}/g, (whole, key: string) => {
    const v = (vars as Record<string, unknown>)[key];
    return typeof v === "string" || typeof v === "number" ? String(v) : whole;
  });
}

function parseHealthScore(h: unknown): HealthScore | null {
  if (!isObject(h)) return null;
  const score = int(h.score) ?? int(h.healthScore); // healthScore is the deprecated name
  if (score === null) return null;
  const insights = (Array.isArray(h.insights) ? h.insights : [])
    .filter(isObject)
    .map((i, idx) => ({ i, idx, order: int(i.impactOrder) ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => (a.order === b.order ? a.idx - b.idx : a.order < b.order ? -1 : 1))
    .map(({ i }) => {
      const raw = text(i.insightText, 1000);
      return raw ? { heading: text(i.heading, 200), text: fillTemplate(raw, i.templateVariables).slice(0, 600) } : null;
    })
    .filter((x): x is { heading: string | null; text: string } => x !== null)
    .slice(0, MAX_INSIGHTS);
  return {
    score,
    previousScore: int(h.previousScore) ?? int(h.previousHealthScore),
    benchmark: text(h.benchmark, 80),
    benchmarkScore: int(h.benchmarkScore),
    calculatedAt: normaliseDate(h.dateCalculated),
    level: levelOf(h.rangeLevel),
    insights,
    groups: parseGroups(h.biometricDataPoints),
  };
}
const MAX_GROUPS = 8;
function levelOf(v: unknown): string | null {
  const t = text(v, 20);
  return t && ["Poor", "Fair", "Average", "Good", "Excellent"].includes(t) ? t : null;
}
function parseGroups(list: unknown): HealthScore["groups"] {
  return (Array.isArray(list) ? list : [])
    .filter(isObject)
    .map((g) => {
      const key = text(g.group, 60) ?? text(g.dataPointType, 60);
      const name = text(g.biometric, 80) ?? key;
      if (!key || !name) return null;
      return {
        key,
        name,
        score: int(g.groupScore) ?? int(g.calculatedGroupScore),
        previousScore: int(g.previousGroupScore),
        level: levelOf(g.rangeLevel),
      };
    })
    .filter((x): x is HealthScore["groups"][number] => x !== null)
    .slice(0, MAX_GROUPS);
}
const RANGE_LEVELS = ["Poor", "Fair", "Average", "Good", "Excellent"];

async function fetchObservations(cfg: Config, profileId: string, language: string): Promise<Observations> {
  const r = await callVivaScore(
    cfg, "GET", `${cfg.bases.observations}/External/Observation/${encodeURIComponent(profileId)}`,
    "/External/Observation/{profileId}", { read: true, headers: { "Accept-Language": language } },
  );
  if (r.status === 404) {
    await drain(r);
    return { items: [], disclaimer: DEFAULT_DISCLAIMER, healthScore: null }; // profile not known yet = no results yet
  }
  if (r.status !== 200) {
    await drain(r);
    console.error(`vivascore: External/Observation answered HTTP ${r.status}`);
    throw unavailable();
  }
  const b = await readJson(r);
  if (!isObject(b)) {
    console.error("vivascore: External/Observation returned an unusable answer");
    throw unavailable();
  }
  const list = Array.isArray(b.observations) ? b.observations : [];
  let disclaimer: string | null = null;
  const kept: Array<{ order: number; idx: number; item: Observations["items"][number] }> = [];
  list.forEach((o: unknown, idx: number) => {
    if (!isObject(o)) return;
    if (!disclaimer && typeof o.disclaimerText === "string" && o.disclaimerText.trim()) disclaimer = o.disclaimerText;
    const type = typeof o.observationType === "string" ? o.observationType : "";
    const name = typeof o.name === "string" ? o.name : "";
    const value = typeof o.displayValue === "string" ? o.displayValue : "";
    const date = normaliseDate(o.eventDate);
    if (!type || !name || !value || !date) {
      console.warn(`vivascore: skipped incomplete observation ${type || "(no type)"}`);
      return;
    }
    const status = RANGE_LEVELS.includes(o.rangeLevel as string) ? (o.rangeLevel as string) : null;
    const order = typeof o.displayOrderNumber === "number" && Number.isFinite(o.displayOrderNumber)
      ? o.displayOrderNumber : Number.POSITIVE_INFINITY;
    const num = typeof o.value === "number" && Number.isFinite(o.value) ? o.value : null; // kept server-side only
    kept.push({ order, idx, item: { type, name, value, date, status, num } });
  });
  kept.sort((a, b) => (a.order === b.order ? a.idx - b.idx : a.order < b.order ? -1 : 1));
  return { items: kept.map((k) => k.item), disclaimer: disclaimer ?? DEFAULT_DISCLAIMER, healthScore: parseHealthScore(b.healthScore) };
}

// 2-hour cache in a Base44 entity, with a generation counter on the profile record so a
// refresh never shows pre-scan values as new (server/05 § Caching).
// deno-lint-ignore no-explicit-any
async function getObservations(base44: any, cfg: Config, userId: string, profile: ProfileRecord, language: string, refresh: boolean) {
  const C = base44.asServiceRole.entities.VivaScoreObservationCache;
  const P = base44.asServiceRole.entities.VivaScoreProfile;
  const lang = language.toLowerCase();
  const cacheKey = `${cfg.env}|${profile.profile_id}|${lang}`;
  let gen = Number(profile.obs_generation) || 0;

  if (refresh) {
    gen += 1;
    await P.update(profile.id, { obs_generation: gen });
    const old = await C.filter({ profile_id: profile.profile_id, environment: cfg.env });
    for (const row of old) { try { await C.delete(row.id); } catch { /* ignore */ } }
  } else {
    const rows = await C.filter({ cache_key: cacheKey });
    const hit = rows.find((row: Record<string, unknown>) =>
      Number(row.generation) === gen && Date.now() - Date.parse(String(row.fetched_at)) < CACHE_TTL_MS
    );
    if (hit) {
      try {
        const cached = JSON.parse(String(hit.payload)) as Observations;
        return { ...cached, healthScore: cached.healthScore ?? null }; // entries cached before healthScore existed
      } catch { /* refetch */ }
    }
  }

  const fresh = await fetchObservations(cfg, profile.profile_id, language);

  // Write back only if no refresh happened meanwhile.
  try {
    const now = await findProfile(base44, userId, cfg.env);
    if (now && (Number(now.obs_generation) || 0) === gen) {
      const stale = await C.filter({ cache_key: cacheKey });
      for (const row of stale) { try { await C.delete(row.id); } catch { /* ignore */ } }
      await C.create({
        cache_key: cacheKey, profile_id: profile.profile_id, environment: cfg.env, language: lang,
        generation: gen, fetched_at: new Date().toISOString(), payload: JSON.stringify(fresh),
      });
    }
  } catch {
    console.warn("vivascore: could not write the observations cache");
  }
  return fresh;
}

// Contract fields only (the numeric value stays on the server).
function publicObservations(o: Observations): Observations {
  return {
    disclaimer: o.disclaimer,
    healthScore: o.healthScore ?? null,
    items: o.items.map(({ type, name, value, date, status }) => ({ type, name, value, date, status })),
  };
}

// ---------- action: applyToFaceScan (Peoples) ----------
// After a completed VivaScore scan, copy the measured pulse and blood pressure onto the user's
// FaceScan record, replacing any estimate. Values come from VivaScore on the server, never from the browser.

const PULSE_TYPES = ["HeartRate_Instant"];
const SYSTOLIC_TYPES = ["BPSystolic_Estimate_Instant", "BPSystolic_Verified_Instant"];
const DIASTOLIC_TYPES = ["BPDiastolic_Estimate_Instant", "BPDiastolic_Verified_Instant"];

// deno-lint-ignore no-explicit-any
async function applyToFaceScan(base44: any, cfg: Config, user: { id?: string; email?: string }, profile: ProfileRecord, language: string, faceScanId: unknown) {
  if (typeof faceScanId !== "string" || !faceScanId) throw new ApiError(400, "invalid_request", "Missing scan record.", { field: "faceScanId" });
  const FS = base44.asServiceRole.entities.FaceScan;
  const rows = await FS.filter({ id: faceScanId });
  const row = rows?.[0];
  const owner = row && ((row.created_by_id && row.created_by_id === user.id) || (row.created_by && row.created_by === user.email));
  if (!row || !owner) throw new ApiError(404, "not_found", "Scan record not found.");

  if (row.vitals_source === "vivascore") {
    return { applied: true, vitals: row.vitals ?? null, results: row.vivascore_results ?? [], healthScore: row.vivascore_health_score ?? null };
  }

  const createdAt = Date.parse(normaliseDate(row.created_date) ?? "");
  const threshold = (Number.isNaN(createdAt) ? Date.now() - 60 * 60_000 : createdAt) - 5 * 60_000;

  const obs = await getObservations(base44, cfg, String(user.id), profile, language, true);
  const fresh = obs.items.filter((i) => !i.type.endsWith("_Aggregate") && Date.parse(i.date) >= threshold);
  const pick = (types: string[]) => {
    for (const t of types) {
      const hit = fresh.filter((i) => i.type === t && typeof i.num === "number").sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0];
      if (hit) return hit;
    }
    return null;
  };
  const pulse = pick(PULSE_TYPES);
  const sys = pick(SYSTOLIC_TYPES);
  const dia = pick(DIASTOLIC_TYPES);
  if (!fresh.length) return { applied: false, vitals: null, results: [], healthScore: null }; // not in yet: the page retries

  const vitals: Record<string, number> = {};
  if (pulse) vitals.pulse_rate = Math.round(pulse.num as number);
  if (sys) vitals.blood_pressure_systolic = Math.round(sys.num as number);
  if (dia) vitals.blood_pressure_diastolic = Math.round(dia.num as number);

  // Keep every reading VivaScore returned for this scan (incl. BP risk and other risk scores).
  // Blood pressure numbers only appear if VivaScore has enabled them for the account.
  const results = fresh.map(({ type, name, value, date, status }) => ({ type, name, value, date, status }));

  // The headline score as it stands right after this scan.
  const healthScore = obs.healthScore ?? null;
  const base = { vitals, vitals_source: "vivascore", vivascore_results: results, vivascore_measured_at: new Date().toISOString() };
  try {
    await FS.update(row.id, healthScore ? { ...base, vivascore_health_score: healthScore } : base);
  } catch {
    try {
      // FaceScan schema without vivascore_health_score yet: keep everything else.
      await FS.update(row.id, base);
    } catch {
      // FaceScan schema without the extra fields: store the vitals alone.
      await FS.update(row.id, { vitals });
    }
  }
  return { applied: true, vitals, results, healthScore };
}

// ---------- handler ----------

async function handler(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    let user: { id?: string; email?: string } | null = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user?.id) throw new ApiError(401, "unauthorized", "Please sign in again.");

    let body: unknown;
    try { body = await req.json(); } catch { body = undefined; }
    const input = isObject(body) ? body : {};
    const action = input.action;

    await loadRuntimeSecrets();
    const cfg = loadConfig();
    const language = pickLanguage(input.language ?? req.headers.get("accept-language"), cfg);

    if (action === "session") {
      const profileValues = validateProfile(input.profile); // 400 before any VivaScore call
      const uaRaw = typeof input.userAgent === "string" && input.userAgent ? input.userAgent : req.headers.get("user-agent");
      const userAgent = uaRaw ? uaRaw.slice(0, 512) : "unknown";
      const rec = await getOrCreateProfile(base44, user.id, cfg.env);
      const callbackURL = callbackFor(cfg, input.returnOrigin);
      return reply({ ok: true, data: await startSession(cfg, rec.profile_id, profileValues, language, userAgent, callbackURL) });
    }
    if (action === "availability") {
      const rec = await getOrCreateProfile(base44, user.id, cfg.env);
      return reply({ ok: true, data: await getAvailability(cfg, rec.profile_id) });
    }
    if (action === "observations") {
      const rec = await getOrCreateProfile(base44, user.id, cfg.env);
      const obs = await getObservations(base44, cfg, user.id, rec, language, input.refresh === true);
      return reply({ ok: true, data: publicObservations(obs) });
    }
    if (action === "applyToFaceScan") {
      const rec = await getOrCreateProfile(base44, user.id, cfg.env);
      return reply({ ok: true, data: await applyToFaceScan(base44, cfg, user, rec, language, input.faceScanId) });
    }
    throw new ApiError(400, "unknown_action", "Unknown action.");
  } catch (e) {
    return replyError(e);
  }
}

export default handler;
