// Request intake (TKFW-122): the form at /requests/ posts here and this
// Cloudflare Pages Function files one Jira ticket per submission.
//
// Nothing is filed without an access code. Codes live in one secret as
// "name=code" pairs, so giving someone their own code, or revoking one, is a
// change to that secret and not to this file. The name of the code that was
// used is written on the ticket. If the secret is missing the form is closed.
//
// Secrets and variables (Cloudflare Pages → Settings → Variables and Secrets):
//   REQUEST_ACCESS_CODES   secret, e.g. "shared=<long random code>", with more
//                          pairs separated by commas or new lines
//   JIRA_API_TOKEN         secret, API token of the Atlassian service account
//   JIRA_CLOUD_ID          the Atlassian site's cloud id
//   JIRA_PROJECT_KEY       the project tickets are filed in
//   JIRA_ISSUE_TYPE        optional, defaults to Task
//
// Request: POST application/json
//   { code, from, title, type, what, urgency, app?, why?, device?, examples?,
//     neededBy?, notes? }
// Responses: 200 { ok: true, key } · 400 { error: "invalid", field? }
//            · 403 { error: "code" } · 404 · 405 · 413 · 415
//            · 502 { error: "refused" } (Jira said no, nothing was filed)
//            · 502 { error: "uncertain" } (no clear answer, it may be filed)
//            · 503 { error: "unavailable" } (not configured)

import {
  EXISTING_APP_TYPES,
  REQUEST_DEVICES,
  REQUEST_LIMITS,
  REQUEST_TYPES,
  REQUEST_URGENCIES,
} from "../../src/lib/request-form";

interface Env {
  REQUEST_ACCESS_CODES?: string;
  JIRA_API_TOKEN?: string;
  JIRA_CLOUD_ID?: string;
  JIRA_PROJECT_KEY?: string;
  JIRA_ISSUE_TYPE?: string;
}

interface Context {
  request: Request;
  env: Env;
}

// The production copy on pages.dev is public and outside the zone's rate
// limit, so it does not take requests. Previews (<branch>.<this host>) are
// behind Cloudflare Access and do.
const PAGES_HOST = "tkforgeworks-website.pages.dev";

const MAX_BODY_BYTES = 64 * 1024;
// Short enough to type on a phone. Guessing is held back by the zone's rate
// limit on this path, so codes this short must be random, not words.
const MIN_CODE_LENGTH = 8;
const JIRA_TIMEOUT_MS = 15_000;

interface AccessCode {
  name: string;
  code: string;
}

interface IntakeRequest {
  from: string;
  title: string;
  type: string;
  what: string;
  urgency: string;
  app: string;
  why: string;
  device: string;
  examples: string;
  neededBy: string;
  notes: string;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

// --- Access codes ----------------------------------------------------------

/** Reads "name=code" pairs. Short codes are dropped: they could be guessed. */
function parseCodes(raw: string | undefined): AccessCode[] {
  const codes: AccessCode[] = [];
  for (const entry of (raw ?? "").split(/[,\n]/)) {
    if (!entry.trim()) continue;
    const split = entry.indexOf("=");
    const name = entry.slice(0, Math.max(split, 0)).trim();
    const code = entry.slice(split + 1).trim();
    if (!name || code.length < MIN_CODE_LENGTH) {
      console.error(
        `requests: ignoring an access code that has no name or is under ${MIN_CODE_LENGTH} characters`
      );
      continue;
    }
    codes.push({ name, code });
  }
  return codes;
}

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  );
}

/** The name of the matching code, or null. Compares digests in full so the
 *  response time says nothing about how close a guess was. */
async function matchCode(
  given: string,
  codes: AccessCode[]
): Promise<string | null> {
  const givenHash = await sha256(given);
  let match: string | null = null;
  for (const { name, code } of codes) {
    const hash = await sha256(code);
    let difference = 0;
    for (let i = 0; i < hash.length; i++) difference |= hash[i] ^ givenHash[i];
    if (difference === 0) match = name;
  }
  return match;
}

// --- Validation ------------------------------------------------------------

/** Trimmed single-line text; "" when absent, null when not usable. */
function line(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return cleaned.length <= max ? cleaned : null;
}

/** Like line(), but keeps line breaks. */
function block(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
    .trim();
  return cleaned.length <= max ? cleaned : null;
}

/** One of the allowed choices; "" when absent, null when not on the list. */
function choice(value: unknown, allowed: readonly string[]): string | null {
  if (value === undefined || value === null || value === "") return "";
  return typeof value === "string" && allowed.includes(value) ? value : null;
}

function parseRequest(
  o: Record<string, unknown>
): { request: IntakeRequest } | { field: string } {
  const neededBy = line(o.neededBy, 10);
  const fields: Record<keyof IntakeRequest, string | null> = {
    from: line(o.from, REQUEST_LIMITS.from),
    title: line(o.title, REQUEST_LIMITS.title),
    type: choice(o.type, REQUEST_TYPES),
    what: block(o.what, REQUEST_LIMITS.text),
    urgency: choice(o.urgency, REQUEST_URGENCIES),
    app: line(o.app, REQUEST_LIMITS.app),
    why: block(o.why, REQUEST_LIMITS.text),
    device: choice(o.device, REQUEST_DEVICES),
    examples: block(o.examples, REQUEST_LIMITS.text),
    neededBy: neededBy && !/^\d{4}-\d{2}-\d{2}$/.test(neededBy) ? null : neededBy,
    notes: block(o.notes, REQUEST_LIMITS.text),
  };
  for (const [field, value] of Object.entries(fields)) {
    if (value === null) return { field };
  }
  for (const field of ["title", "type", "what", "urgency", "from"] as const) {
    if (!fields[field]) return { field };
  }
  const request = fields as IntakeRequest;
  if (!EXISTING_APP_TYPES.includes(request.type)) request.app = "";
  return { request };
}

// --- Ticket ----------------------------------------------------------------

// Jira takes descriptions as Atlassian Document Format, a JSON tree. Building
// it from text nodes also means nothing a visitor types is read as markup.

function paragraph(text: string) {
  return {
    type: "paragraph",
    content: text.split("\n").flatMap((part, i) => [
      ...(i > 0 ? [{ type: "hardBreak" }] : []),
      ...(part ? [{ type: "text", text: part }] : []),
    ]),
  };
}

function section(title: string, text: string) {
  if (!text) return [];
  return [
    {
      type: "heading",
      attrs: { level: 3 },
      content: [{ type: "text", text: title }],
    },
    ...text
      .split(/\n\s*\n/)
      .filter((part) => part.trim())
      .map(paragraph),
  ];
}

function describe(r: IntakeRequest, codeName: string) {
  const facts = [
    ["From", r.from],
    ["Type", r.type],
    ["Which app", r.app],
    ["How much it matters", r.urgency],
    ["Used on", r.device],
    ["Needed by", r.neededBy],
    ["Access code used", codeName],
  ].filter(([, value]) => value);
  return {
    type: "doc",
    version: 1,
    content: [
      {
        type: "bulletList",
        content: facts.map(([label, value]) => ({
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: `${label}: `, marks: [{ type: "strong" }] },
                { type: "text", text: value },
              ],
            },
          ],
        })),
      },
      ...section("What it should do", r.what),
      ...section("What it would help with", r.why),
      ...section("Similar things", r.examples),
      ...section("Anything else", r.notes),
    ],
  };
}

type Filed = { key: string } | { error: "refused" | "uncertain" };

async function fileTicket(
  env: Env,
  fields: Record<string, unknown>
): Promise<Filed> {
  let status: number;
  let text: string;
  try {
    // Service-account tokens only work through this gateway, not on the
    // site's own *.atlassian.net address.
    const res = await fetch(
      `https://api.atlassian.com/ex/jira/${env.JIRA_CLOUD_ID}/rest/api/3/issue`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${env.JIRA_API_TOKEN}`,
          accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ fields }),
        signal: AbortSignal.timeout(JIRA_TIMEOUT_MS),
      }
    );
    status = res.status;
    text = await res.text();
  } catch (e) {
    console.error("requests: no answer from Jira", e);
    return { error: "uncertain" };
  }

  let body: { key?: unknown; errors?: Record<string, unknown> } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Not JSON: handled below by status.
  }
  if (status >= 200 && status < 300 && typeof body?.key === "string") {
    return { key: body.key };
  }
  // Some projects don't offer labels when creating a ticket. Jira refused
  // the whole ticket, so trying again without them cannot file it twice.
  if (status === 400 && body?.errors?.labels && "labels" in fields) {
    const rest = { ...fields };
    delete rest.labels;
    return fileTicket(env, rest);
  }
  console.error("requests: Jira answered", status, text.slice(0, 1000));
  return { error: status >= 400 && status < 500 ? "refused" : "uncertain" };
}

// --- Handler ---------------------------------------------------------------

export async function onRequest({ request, env }: Context): Promise<Response> {
  const host = new URL(request.url).hostname;
  if (host === PAGES_HOST) return new Response(null, { status: 404 });
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { allow: "POST" } });
  }
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return new Response(null, { status: 413 });

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return new Response(null, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "invalid" });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json(400, { error: "invalid" });
  }
  const input = body as Record<string, unknown>;

  const codes = parseCodes(env.REQUEST_ACCESS_CODES);
  const missing = [
    codes.length === 0 && "REQUEST_ACCESS_CODES",
    !env.JIRA_API_TOKEN && "JIRA_API_TOKEN",
    !env.JIRA_CLOUD_ID && "JIRA_CLOUD_ID",
    !env.JIRA_PROJECT_KEY && "JIRA_PROJECT_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    console.error("requests: missing or unusable", missing.join(", "));
    return json(503, { error: "unavailable" });
  }

  // The code comes before validation, so without one the answer is the same
  // whatever else was sent.
  const given = typeof input.code === "string" ? input.code.trim() : "";
  const codeName =
    given.length > 0 && given.length <= REQUEST_LIMITS.code
      ? await matchCode(given, codes)
      : null;
  if (!codeName) {
    console.warn("requests: wrong or missing access code");
    return json(403, { error: "code" });
  }

  const parsed = parseRequest(input);
  if ("field" in parsed) {
    return json(400, { error: "invalid", field: parsed.field });
  }

  const isPreview = host.endsWith(`.${PAGES_HOST}`);
  const filed = await fileTicket(env, {
    project: { key: env.JIRA_PROJECT_KEY },
    issuetype: { name: env.JIRA_ISSUE_TYPE || "Task" },
    summary: parsed.request.title,
    description: describe(parsed.request, codeName),
    labels: isPreview ? ["intake-form", "preview"] : ["intake-form"],
  });
  if ("error" in filed) return json(502, { error: filed.error });
  return json(200, { ok: true, key: filed.key });
}
