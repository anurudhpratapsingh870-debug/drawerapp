// server.ts
import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import http from "http";
import path15 from "path";
import fs13 from "fs/promises";
import crypto20 from "crypto";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI as GoogleGenAI2, Type, ThinkingLevel } from "@google/genai";

// src/utils/workspaceStoreLogic.ts
var MAX_SCENES = 250;
var MAX_FOLDERS = 120;
var MAX_LIBRARIES = 250;
var MAX_SPACES = 100;
var MAX_NOTIFICATIONS = 200;
function isValidSceneRecord(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const obj = raw;
  return typeof obj.id === "string" && obj.id.trim().length > 0 && typeof obj.title === "string" && Array.isArray(obj.elements);
}
function isValidFolderRecord(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const obj = raw;
  return typeof obj.id === "string" && obj.id.trim().length > 0 && typeof obj.name === "string";
}
function sanitizeWorkspacePayload(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Workspace payload must be a JSON object." };
  }
  const raw = input;
  if (!Array.isArray(raw.scenes)) {
    return { ok: false, error: "Workspace payload requires a scenes array." };
  }
  if (!Array.isArray(raw.folders)) {
    return { ok: false, error: "Workspace payload requires a folders array." };
  }
  const parseSceneUpdatedAtMs = (rawUpdated) => {
    if (typeof rawUpdated === "number" && Number.isFinite(rawUpdated)) return rawUpdated;
    if (typeof rawUpdated === "string") {
      const trimmed = rawUpdated.trim().toLowerCase();
      if (trimmed === "just now") return Date.now();
      const parsed = Date.parse(rawUpdated);
      if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
  };
  const rawValidScenes = raw.scenes.filter(isValidSceneRecord);
  const dedupedById = /* @__PURE__ */ new Map();
  for (const sc of rawValidScenes) {
    const id = String(sc.id);
    const existing = dedupedById.get(id);
    if (!existing || parseSceneUpdatedAtMs(sc.updatedAt) >= parseSceneUpdatedAtMs(existing.updatedAt)) {
      dedupedById.set(id, sc);
    }
  }
  const filterValidElements = (rawEls) => Array.isArray(rawEls) ? rawEls.filter((el) => {
    if (!el || typeof el !== "object" || Array.isArray(el)) return false;
    const obj = el;
    return typeof obj.id === "string" && obj.id.trim().length > 0 && typeof obj.type === "string" && obj.type.trim().length > 0;
  }).map((el) => {
    const obj = el;
    const safeNum = (v) => typeof v === "number" && Number.isFinite(v) ? v : 0;
    return {
      ...obj,
      x: safeNum(obj.x),
      y: safeNum(obj.y),
      width: safeNum(obj.width),
      height: safeNum(obj.height)
    };
  }) : [];
  const scenes = Array.from(dedupedById.values()).slice(0, MAX_SCENES).map((sc) => ({
    ...sc,
    elements: filterValidElements(sc.elements),
    ...Array.isArray(sc.pages) ? {
      pages: sc.pages.filter((p) => Boolean(p && typeof p === "object" && !Array.isArray(p) && typeof p.id === "string")).map((p) => {
        const pageObj = p;
        return {
          ...pageObj,
          elements: filterValidElements(pageObj.elements)
        };
      })
    } : {}
  }));
  const folders = raw.folders.filter(isValidFolderRecord).slice(0, MAX_FOLDERS);
  const libraries = Array.isArray(raw.libraries) ? raw.libraries.filter((item) => item && typeof item === "object" && !Array.isArray(item)).slice(0, MAX_LIBRARIES) : [];
  const folderContexts = {};
  if (raw.folderContexts && typeof raw.folderContexts === "object" && !Array.isArray(raw.folderContexts)) {
    for (const [key, value] of Object.entries(raw.folderContexts)) {
      if (typeof key === "string" && key.length <= 128 && typeof value === "string") {
        folderContexts[key] = value.slice(0, 4e3);
      }
    }
  }
  const projectSpaces = Array.isArray(raw.projectSpaces) ? raw.projectSpaces.filter((item) => item && typeof item === "object" && !Array.isArray(item)).slice(0, MAX_SPACES) : void 0;
  const notifications = Array.isArray(raw.notifications) ? raw.notifications.filter((item) => item && typeof item === "object" && !Array.isArray(item)).slice(0, MAX_NOTIFICATIONS) : void 0;
  return {
    ok: true,
    payload: {
      version: 1,
      updatedAt: typeof raw.updatedAt === "string" && raw.updatedAt.trim().length > 0 ? raw.updatedAt : (/* @__PURE__ */ new Date()).toISOString(),
      scenes,
      folders,
      libraries,
      folderContexts,
      ...projectSpaces !== void 0 ? { projectSpaces } : {},
      ...notifications !== void 0 ? { notifications } : {}
    }
  };
}

// src/utils/serverGovernanceStore.ts
import crypto from "crypto";
import { resolveTxt as nodeResolveTxt } from "dns/promises";
import fs2 from "fs/promises";
import path2 from "path";

// src/utils/serverAtomicWrite.ts
import fs from "node:fs/promises";
import path from "node:path";
async function safeAtomicWriteFile(targetPath, data, mode = 384) {
  await fs.mkdir(path.dirname(targetPath), { recursive: true, mode: 448 });
  const tmpPath = `${targetPath}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const writeOpts = typeof data === "string" ? { encoding: "utf-8", mode } : { mode };
  try {
    await fs.writeFile(tmpPath, data, writeOpts);
    try {
      await fs.rename(tmpPath, targetPath);
    } catch (renameErr) {
      const code = renameErr?.code;
      if (code === "ENOSPC") {
        throw renameErr;
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
      try {
        await fs.rename(tmpPath, targetPath);
      } catch {
        await fs.writeFile(targetPath, data, writeOpts);
      }
    }
    await fs.chmod(targetPath, mode).catch(() => void 0);
  } finally {
    await fs.unlink(tmpPath).catch(() => void 0);
  }
}

// src/utils/workspaceGovernanceEngine.ts
function createDefaultWorkspacePolicies() {
  return {
    allowOpenSessions: true,
    ssoEnabled: false,
    ssoProvider: "google",
    ssoEntryPoint: "",
    ssoIssuer: "",
    scimEnabled: false,
    scimEndpoint: "/api/workspace/scim/v2",
    domainCaptureEnabled: false,
    verifiedDomain: "company.com",
    domainVerificationToken: "velum-domain-verify=vlm_784a21c9e",
    domainVerified: false,
    lastDnsCheckAt: null,
    lastDnsStatus: "Pending DNS TXT lookup",
    retentionDays: 90,
    requireTwoFactorForAdmins: false
  };
}
function createDefaultWorkspaceAiConfig() {
  return {
    aiEnabled: true,
    allowExternalProviders: true,
    trainingOptOut: true,
    provider: "gemini",
    model: "gemini-4-hydrogen",
    customBaseUrl: "",
    hasCustomApiKey: false,
    maskedKeyHint: void 0
  };
}
function maskSecretKeyHint(rawKey) {
  const trimmed = rawKey.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
  return `${trimmed.slice(0, 4)}\u2022\u2022\u2022\u2022${trimmed.slice(-4)}`;
}
function canMemberPerformGovernanceAction(role, action) {
  const effective = role || "Owner";
  if (effective === "Owner" || effective === "Admin") return true;
  if (effective === "Editor") return action === "view" || action === "edit_board";
  return action === "view";
}
function isSafeWebhookTargetUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Webhook URL must use https:// or http://." };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1" || host.endsWith(".local") || host === "metadata.google.internal" || host === "169.254.169.254" || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || /^169\.254\./.test(host)) {
      return { ok: false, error: "Private, loopback, or metadata webhook hosts are blocked for security." };
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, error: "Enter a valid webhook URL." };
  }
}

// src/utils/totpEngine.ts
var BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function encodeBase32(bytes) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < bytes.length; i++) {
    value = value << 8 | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[value >>> bits - 5 & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[value << 5 - bits & 31];
  }
  return output;
}
function decodeBase32(input) {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = value << 5 | idx;
    bits += 5;
    if (bits >= 8) {
      out.push(value >>> bits - 8 & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}
function rotl(n, s) {
  return (n << s | n >>> 32 - s) >>> 0;
}
function sha1Bytes(message) {
  const ml = message.length * 8;
  const padLen = (56 - (message.length + 1) % 64 + 64) % 64;
  const totalLen = message.length + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(message, 0);
  buf[message.length] = 128;
  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, Math.floor(ml / 4294967296), false);
  view.setUint32(totalLen - 4, ml >>> 0, false);
  let h0 = 1732584193;
  let h1 = 4023233417;
  let h2 = 2562383102;
  let h3 = 271733878;
  let h4 = 3285377520;
  const w = new Uint32Array(80);
  for (let offset = 0; offset < buf.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i++) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let i = 0; i < 80; i++) {
      let f = 0;
      let k = 0;
      if (i < 20) {
        f = b & c | ~b & d;
        k = 1518500249;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 1859775393;
      } else if (i < 60) {
        f = b & c | b & d | c & d;
        k = 2400959708;
      } else {
        f = b ^ c ^ d;
        k = 3395469782;
      }
      const temp = rotl(a, 5) + f + e + k + w[i] >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }
    h0 = h0 + a >>> 0;
    h1 = h1 + b >>> 0;
    h2 = h2 + c >>> 0;
    h3 = h3 + d >>> 0;
    h4 = h4 + e >>> 0;
  }
  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}
function hmacSha1(key, message) {
  const blockSize = 64;
  const k = key.length > blockSize ? sha1Bytes(key) : key;
  const oKey = new Uint8Array(blockSize + 20);
  const iKey = new Uint8Array(blockSize + message.length);
  for (let i = 0; i < blockSize; i++) {
    const b = i < k.length ? k[i] : 0;
    oKey[i] = b ^ 92;
    iKey[i] = b ^ 54;
  }
  iKey.set(message, blockSize);
  const inner = sha1Bytes(iKey);
  oKey.set(inner, blockSize);
  return sha1Bytes(oKey);
}
function generateTotpForCounter(base32Secret, counter, digits = 6) {
  const key = decodeBase32(base32Secret);
  const msg = new Uint8Array(8);
  const view = new DataView(msg.buffer);
  view.setUint32(0, Math.floor(counter / 4294967296), false);
  view.setUint32(4, counter >>> 0, false);
  const digest = hmacSha1(key, msg);
  const offset = digest[digest.length - 1] & 15;
  const code = (digest[offset] & 127) << 24 | (digest[offset + 1] & 255) << 16 | (digest[offset + 2] & 255) << 8 | digest[offset + 3] & 255;
  const mod = Math.pow(10, digits);
  return String(code % mod).padStart(digits, "0");
}
function verifyTotpCode(base32Secret, candidateCode, timestampMs = Date.now(), windowSteps = 1, periodSec = 30) {
  const cleaned = String(candidateCode || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) return false;
  const counter = Math.floor(timestampMs / 1e3 / periodSec);
  for (let offset = -windowSteps; offset <= windowSteps; offset++) {
    if (generateTotpForCounter(base32Secret, counter + offset, 6) === cleaned) {
      return true;
    }
  }
  return false;
}
function buildOtpAuthUri(accountEmail, base32Secret, issuer = "Velum Studio") {
  const label = encodeURIComponent(`${issuer}:${accountEmail}`);
  const iss = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(base32Secret)}&issuer=${iss}&algorithm=SHA1&digits=6&period=30`;
}
function generateTotpSecret(randomBytesInput) {
  if (randomBytesInput && randomBytesInput.length > 0) {
    return encodeBase32(randomBytesInput);
  }
  const bytes = new Uint8Array(new ArrayBuffer(20));
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return encodeBase32(bytes);
}
function generateBackupCodes(nextBytesFn, count = 6) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    const bytes = nextBytesFn ? nextBytesFn() : new Uint8Array(new ArrayBuffer(5));
    if (!nextBytesFn) {
      if (typeof globalThis.crypto?.getRandomValues === "function") {
        globalThis.crypto.getRandomValues(bytes);
      } else {
        for (let j = 0; j < bytes.length; j++) bytes[j] = Math.floor(Math.random() * 256);
      }
    }
    const raw = encodeBase32(bytes).slice(0, 8);
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

// src/utils/serverGovernanceStore.ts
function sha256Hex(raw) {
  return crypto.createHash("sha256").update(raw).digest("hex");
}
function buildHmacWebhookSignature(secret, timestampSec, rawBody) {
  const digest = crypto.createHmac("sha256", secret).update(`${timestampSec}.${rawBody}`).digest("hex");
  return `t=${timestampSec},v1=${digest}`;
}
function createInitialGovernanceRecord() {
  const defaultTokenPlain = "vlm_live_sk_bootstrapped_local_dev";
  return {
    version: 1,
    policies: createDefaultWorkspacePolicies(),
    members: [
      {
        id: "mem_seed_editor",
        name: "Maya Lin",
        email: "maya@calque.dev",
        role: "Editor",
        status: "Active",
        avatarColor: "#ec4899",
        twoFactorEnabled: false
      },
      {
        id: "mem_seed_viewer",
        name: "Sam Patel",
        email: "sam.viewer@calque.dev",
        role: "Viewer",
        status: "Active",
        avatarColor: "#6366f1",
        twoFactorEnabled: false
      }
    ],
    teams: [
      {
        id: "team_core",
        name: "Core Product & Architecture",
        description: "Default workspace owners and workshop facilitators",
        memberEmails: ["owner@calque.local"],
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    twoFactor: {
      enabled: false,
      verifiedAt: null,
      backupCodeHashes: []
    },
    apiTokens: [
      {
        id: "tok_initial_default",
        name: "Primary Workspace REST & MCP Token",
        prefix: "vlm_live_sk_\u2022\u2022\u2022\u2022_dev",
        scope: "read-write",
        tokenHash: sha256Hex(defaultTokenPlain),
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        lastUsedAt: null
      }
    ],
    webhooks: [],
    webhookDeliveries: [],
    aiConfig: createDefaultWorkspaceAiConfig(),
    shareProtections: {},
    auditLogs: [
      {
        id: "aud_boot",
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        actor: "system",
        action: "workspace.initialized",
        target: "governance",
        detail: "Initialized workspace governance, audit trail, and security policies.",
        severity: "info"
      }
    ]
  };
}
var ServerGovernanceStore = class {
  constructor(dataDir, deps) {
    this.cache = null;
    this.twoFactorSessions = /* @__PURE__ */ new Map();
    this.filePath = path2.join(dataDir, "governance.json");
    this.txtResolver = deps?.txtResolver || ((host) => nodeResolveTxt(host));
    this.webhookFetch = deps?.webhookFetch || fetch;
  }
  async load() {
    if (this.cache) return this.cache;
    try {
      const raw = await fs2.readFile(this.filePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1 && parsed.policies) {
        this.cache = {
          ...createInitialGovernanceRecord(),
          ...parsed,
          policies: {
            ...createDefaultWorkspacePolicies(),
            ...parsed.policies
          },
          twoFactor: {
            enabled: Boolean(parsed.twoFactor?.enabled),
            pendingSecret: parsed.twoFactor?.pendingSecret,
            activeSecret: parsed.twoFactor?.activeSecret,
            verifiedAt: parsed.twoFactor?.verifiedAt || null,
            backupCodeHashes: Array.isArray(parsed.twoFactor?.backupCodeHashes) ? parsed.twoFactor.backupCodeHashes : []
          },
          apiTokens: Array.isArray(parsed.apiTokens) ? parsed.apiTokens : [],
          webhooks: Array.isArray(parsed.webhooks) ? parsed.webhooks.map((w) => ({
            ...w,
            secret: w.secret || `whsec_${crypto.randomBytes(24).toString("hex")}`,
            secretHint: w.secretHint || maskSecretKeyHint(w.secret || "whsec_rotated")
          })) : [],
          webhookDeliveries: Array.isArray(parsed.webhookDeliveries) ? parsed.webhookDeliveries : [],
          members: Array.isArray(parsed.members) ? parsed.members : createInitialGovernanceRecord().members,
          teams: Array.isArray(parsed.teams) ? parsed.teams : [],
          shareProtections: parsed.shareProtections && typeof parsed.shareProtections === "object" ? parsed.shareProtections : {},
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : []
        };
        return this.cache;
      }
    } catch {
    }
    const fresh = createInitialGovernanceRecord();
    await this.save(fresh);
    return fresh;
  }
  async save(next) {
    this.cache = next;
    await safeAtomicWriteFile(this.filePath, JSON.stringify(next, null, 2));
  }
  pushAudit(rec, actor, action, target, detail, severity = "info") {
    const entry = {
      id: `aud_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      actor: actor.slice(0, 120) || "workspace-admin",
      action,
      target: target.slice(0, 120),
      detail: detail.slice(0, 240),
      severity
    };
    rec.auditLogs = [entry, ...rec.auditLogs].slice(0, 200);
  }
  toPublic(rec) {
    return {
      policies: { ...rec.policies },
      members: rec.members || [],
      teams: rec.teams,
      twoFactor: {
        enabled: rec.twoFactor.enabled,
        verifiedAt: rec.twoFactor.verifiedAt || null,
        backupCodesRemaining: rec.twoFactor.backupCodeHashes.length,
        challengeRequired: Boolean(rec.policies.requireTwoFactorForAdmins && rec.twoFactor.enabled)
      },
      apiTokens: rec.apiTokens.map(({ tokenHash: _omit, ...pub }) => pub),
      webhooks: rec.webhooks.map(({ secret: _omitSecret, ...pub }) => ({
        ...pub,
        secretHint: pub.secretHint || maskSecretKeyHint(_omitSecret)
      })),
      webhookDeliveries: rec.webhookDeliveries.slice(0, 40),
      aiConfig: {
        aiEnabled: rec.aiConfig.aiEnabled,
        allowExternalProviders: rec.aiConfig.allowExternalProviders,
        trainingOptOut: rec.aiConfig.trainingOptOut,
        provider: rec.aiConfig.provider,
        model: rec.aiConfig.model,
        customBaseUrl: rec.aiConfig.customBaseUrl,
        hasCustomApiKey: Boolean(rec.aiConfig.customApiKey),
        maskedKeyHint: rec.aiConfig.maskedKeyHint,
        updatedAt: rec.aiConfig.updatedAt
      },
      auditLogs: rec.auditLogs
    };
  }
  async getPublicSnapshot() {
    const rec = await this.load();
    return this.toPublic(rec);
  }
  async getAiExecutionConfig() {
    const rec = await this.load();
    return {
      aiConfig: rec.aiConfig,
      hasCustomKey: Boolean(rec.aiConfig.customApiKey)
    };
  }
  /**
   * Enforces admin 2FA verification when both `requireTwoFactorForAdmins` and `twoFactor.enabled` are active.
   */
  async verifyAdminTwoFactorGate(input) {
    const rec = await this.load();
    if (!rec.policies.requireTwoFactorForAdmins || !rec.twoFactor.enabled) {
      return { ok: true };
    }
    if (input.sessionToken) {
      const sess = this.twoFactorSessions.get(input.sessionToken.trim());
      if (sess && sess.expiresAt > Date.now()) {
        return { ok: true };
      }
      if (sess) this.twoFactorSessions.delete(input.sessionToken.trim());
    }
    const candidate = (input.codeOrBackup || "").trim();
    if (!candidate) {
      return {
        ok: false,
        error: "Two-factor verification code required because TOTP 2FA is enforced for workspace admins."
      };
    }
    const verified = await this.verifyTwoFactorChallenge(candidate, input.actor || "admin");
    if (!verified.ok) {
      return {
        ok: false,
        error: "Invalid TOTP 2FA or backup recovery code."
      };
    }
    return { ok: true };
  }
  async createTwoFactorElevationSession(codeOrBackup, actor = "admin") {
    const res = await this.verifyTwoFactorChallenge(codeOrBackup, actor);
    if (!res.ok) {
      throw new Error("Invalid 6-digit authenticator code or backup recovery code.");
    }
    const sessionToken = `vlm_2fa_${crypto.randomBytes(20).toString("hex")}`;
    const expiresAt = Date.now() + 15 * 6e4;
    this.twoFactorSessions.set(sessionToken, { actor, expiresAt });
    return { sessionToken, expiresAt: new Date(expiresAt).toISOString() };
  }
  async verifyTwoFactorChallenge(codeOrBackup, actor = "admin") {
    const rec = await this.load();
    if (!rec.twoFactor.enabled || !rec.twoFactor.activeSecret) {
      return { ok: false };
    }
    const cleaned = codeOrBackup.trim();
    if (verifyTotpCode(rec.twoFactor.activeSecret, cleaned, Date.now(), 1)) {
      return { ok: true, usedBackupCode: false };
    }
    const candidateHash = sha256Hex(cleaned.toUpperCase());
    const idx = rec.twoFactor.backupCodeHashes.findIndex((h) => {
      try {
        return crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(candidateHash, "hex"));
      } catch {
        return false;
      }
    });
    if (idx >= 0) {
      rec.twoFactor.backupCodeHashes.splice(idx, 1);
      this.pushAudit(
        rec,
        actor,
        "security.2fa_backup_used",
        actor,
        `Used 1 single-use backup code (${rec.twoFactor.backupCodeHashes.length} remaining)`,
        "security"
      );
      await this.save(rec);
      return { ok: true, usedBackupCode: true };
    }
    return { ok: false };
  }
  async updatePolicies(patch, actor = "admin") {
    const rec = await this.load();
    const prevDomain = rec.policies.verifiedDomain;
    const nextDomain = typeof patch.verifiedDomain === "string" ? patch.verifiedDomain.trim().toLowerCase().slice(0, 120) : rec.policies.verifiedDomain;
    rec.policies = {
      ...rec.policies,
      ...patch,
      verifiedDomain: nextDomain,
      // Reset domainVerified if the configured domain changed without verification
      domainVerified: nextDomain !== prevDomain ? false : rec.policies.domainVerified,
      domainVerificationToken: rec.policies.domainVerificationToken
    };
    this.pushAudit(
      rec,
      actor,
      "policies.updated",
      "security_policies",
      `Updated policies (SSO=${rec.policies.ssoEnabled}, SCIM=${rec.policies.scimEnabled}, 2FA=${rec.policies.requireTwoFactorForAdmins}, Retention=${rec.policies.retentionDays}d)`,
      "security"
    );
    await this.save(rec);
    return this.toPublic(rec);
  }
  /**
   * Performs genuine DNS TXT lookup against `_velum-verification.<domain>` and `<domain>`
   * checking for `policies.domainVerificationToken`.
   */
  async verifyDomain(domain, actor = "admin") {
    const rec = await this.load();
    const cleaned = domain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0].replace(/:\d+$/, "");
    if (!cleaned || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleaned)) {
      throw new Error("Provide a valid domain name such as acme.io.");
    }
    const expectedToken = rec.policies.domainVerificationToken;
    const hostsToCheck = [`_velum-verification.${cleaned}`, cleaned];
    const observedTxtValues = [];
    for (const host of hostsToCheck) {
      try {
        const records = await this.txtResolver(host);
        for (const chunks of records) {
          const joined = chunks.join("").trim();
          if (joined) observedTxtValues.push(joined);
        }
      } catch {
      }
    }
    const matched = observedTxtValues.some((txt) => txt.includes(expectedToken));
    const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
    rec.policies.verifiedDomain = cleaned;
    rec.policies.lastDnsCheckAt = checkedAt;
    if (!matched) {
      rec.policies.domainVerified = false;
      rec.policies.lastDnsStatus = `Missing TXT record on _velum-verification.${cleaned}`;
      this.pushAudit(
        rec,
        actor,
        "domain.verification_failed",
        cleaned,
        `DNS TXT verification failed for ${cleaned} (found ${observedTxtValues.length} TXT records, missing ${expectedToken})`,
        "security"
      );
      await this.save(rec);
      throw new Error(
        `DNS TXT record not found for ${cleaned}. Add TXT "${expectedToken}" to _velum-verification.${cleaned} (or root @) and retry.`
      );
    }
    rec.policies.domainVerified = true;
    rec.policies.lastDnsStatus = `Verified via DNS TXT (${checkedAt})`;
    this.pushAudit(
      rec,
      actor,
      "domain.verified",
      cleaned,
      `Verified DNS TXT ownership for ${cleaned}`,
      "security"
    );
    await this.save(rec);
    return this.toPublic(rec);
  }
  async createTeam(name, description, memberEmails, actor = "admin") {
    const rec = await this.load();
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) throw new Error("Team name is required.");
    const group = {
      id: `team_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      name: cleanName,
      description: description.trim().slice(0, 180) || "Collaborative workspace group",
      memberEmails: memberEmails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@")).slice(0, 50),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    rec.teams = [group, ...rec.teams];
    this.pushAudit(rec, actor, "team.created", group.name, `Created team with ${group.memberEmails.length} members`);
    await this.save(rec);
    return this.toPublic(rec);
  }
  async deleteTeam(teamId, actor = "admin") {
    const rec = await this.load();
    const target = rec.teams.find((t) => t.id === teamId);
    rec.teams = rec.teams.filter((t) => t.id !== teamId);
    if (target) {
      this.pushAudit(rec, actor, "team.deleted", target.name, `Removed team group ${target.name}`);
      await this.save(rec);
    }
    return this.toPublic(rec);
  }
  async beginTwoFactorSetup(accountLabel) {
    const rec = await this.load();
    const secret = generateTotpSecret(crypto.randomBytes(20));
    rec.twoFactor.pendingSecret = secret;
    await this.save(rec);
    return {
      secret,
      otpauthUri: buildOtpAuthUri(accountLabel || "admin@velum.design", secret, "Velum Studio")
    };
  }
  async verifyTwoFactorSetup(code, actor = "admin") {
    const rec = await this.load();
    const candidateSecret = rec.twoFactor.pendingSecret || rec.twoFactor.activeSecret;
    if (!candidateSecret) {
      throw new Error("Start 2FA setup first to generate an authenticator secret.");
    }
    const ok = verifyTotpCode(candidateSecret, code, Date.now(), 1);
    if (!ok) {
      throw new Error("Invalid 6-digit verification code. Check your authenticator clock and try again.");
    }
    const backupCodes = generateBackupCodes(() => crypto.randomBytes(5), 6);
    rec.twoFactor = {
      enabled: true,
      activeSecret: candidateSecret,
      pendingSecret: void 0,
      verifiedAt: (/* @__PURE__ */ new Date()).toISOString(),
      backupCodeHashes: backupCodes.map((c) => sha256Hex(c.toUpperCase()))
    };
    this.pushAudit(
      rec,
      actor,
      "security.2fa_enabled",
      actor,
      "Enabled TOTP two-factor authentication and generated 6 single-use backup codes.",
      "security"
    );
    await this.save(rec);
    return {
      governance: this.toPublic(rec),
      backupCodes
    };
  }
  async disableTwoFactor(actor = "admin") {
    const rec = await this.load();
    rec.twoFactor = {
      enabled: false,
      verifiedAt: null,
      backupCodeHashes: []
    };
    this.twoFactorSessions.clear();
    this.pushAudit(rec, actor, "security.2fa_disabled", actor, "Disabled TOTP two-factor authentication.", "security");
    await this.save(rec);
    return this.toPublic(rec);
  }
  async createApiToken(name, scope, actor = "admin") {
    const rec = await this.load();
    const cleanName = name.trim().slice(0, 80) || "API Client Token";
    const rawHex = crypto.randomBytes(20).toString("hex");
    const plainToken = `vlm_live_${rawHex}`;
    const stored = {
      id: `tok_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      name: cleanName,
      prefix: `${plainToken.slice(0, 14)}\u2022\u2022\u2022\u2022${plainToken.slice(-4)}`,
      scope,
      tokenHash: sha256Hex(plainToken),
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      lastUsedAt: null
    };
    rec.apiTokens = [stored, ...rec.apiTokens].slice(0, 40);
    this.pushAudit(
      rec,
      actor,
      "api_token.created",
      stored.name,
      `Issued ${scope} API token (${stored.prefix})`,
      "security"
    );
    await this.save(rec);
    const { tokenHash: _omit, ...pub } = stored;
    return { plainToken, token: pub, governance: this.toPublic(rec) };
  }
  async revokeApiToken(tokenId, actor = "admin") {
    const rec = await this.load();
    const target = rec.apiTokens.find((t) => t.id === tokenId);
    rec.apiTokens = rec.apiTokens.filter((t) => t.id !== tokenId);
    if (target) {
      this.pushAudit(
        rec,
        actor,
        "api_token.revoked",
        target.name,
        `Revoked API token (${target.prefix})`,
        "security"
      );
      await this.save(rec);
    }
    return this.toPublic(rec);
  }
  async authenticateBearerToken(authHeader) {
    if (!authHeader || !authHeader.startsWith("Bearer ")) return { ok: false };
    const candidate = authHeader.slice(7).trim();
    if (!candidate) return { ok: false };
    const candidateHash = sha256Hex(candidate);
    const rec = await this.load();
    const match = rec.apiTokens.find((t) => {
      try {
        return crypto.timingSafeEqual(Buffer.from(t.tokenHash, "hex"), Buffer.from(candidateHash, "hex"));
      } catch {
        return false;
      }
    });
    if (!match) return { ok: false };
    match.lastUsedAt = (/* @__PURE__ */ new Date()).toISOString();
    await this.save(rec);
    const { tokenHash: _omit, ...pub } = match;
    return { ok: true, token: pub };
  }
  async createWebhook(input, actor = "admin") {
    const checked = isSafeWebhookTargetUrl(input.url);
    if (!checked.ok) {
      throw new Error(checked.error);
    }
    const rec = await this.load();
    const signingSecret = `whsec_${crypto.randomBytes(24).toString("hex")}`;
    const hook = {
      id: `wh_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      name: input.name.trim().slice(0, 80) || checked.url.hostname,
      url: checked.url.toString(),
      events: input.events.length > 0 ? input.events : ["board.updated"],
      enabled: true,
      secret: signingSecret,
      secretHint: maskSecretKeyHint(signingSecret),
      lastDeliveryStatus: "Ready (HMAC-SHA256 signed)",
      lastDeliveryAt: null
    };
    rec.webhooks = [hook, ...rec.webhooks].slice(0, 30);
    this.pushAudit(rec, actor, "webhook.created", hook.url, `Configured HMAC webhook "${hook.name}"`, "security");
    await this.save(rec);
    return { signingSecret, governance: this.toPublic(rec) };
  }
  async rotateWebhookSecret(webhookId, actor = "admin") {
    const rec = await this.load();
    const hook = rec.webhooks.find((w) => w.id === webhookId);
    if (!hook) throw new Error("Webhook not found.");
    const nextSecret = `whsec_${crypto.randomBytes(24).toString("hex")}`;
    hook.secret = nextSecret;
    hook.secretHint = maskSecretKeyHint(nextSecret);
    this.pushAudit(rec, actor, "webhook.secret_rotated", hook.name, `Rotated signing secret (${hook.secretHint})`, "security");
    await this.save(rec);
    return { signingSecret: nextSecret, governance: this.toPublic(rec) };
  }
  async deliverSingleWebhook(rec, hook, event, payload) {
    const checked = isSafeWebhookTargetUrl(hook.url);
    const deliveryId = `whd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const timestampSec = Math.floor(Date.now() / 1e3);
    const bodyObj = {
      id: deliveryId,
      event,
      sentAt: new Date(timestampSec * 1e3).toISOString(),
      webhookId: hook.id,
      data: payload
    };
    const rawBody = JSON.stringify(bodyObj);
    const signatureHeader = buildHmacWebhookSignature(hook.secret, timestampSec, rawBody);
    const started = Date.now();
    let statusCode = null;
    let ok = false;
    let statusText = "Blocked by URL policy";
    if (checked.ok) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const resp = await this.webhookFetch(checked.url.toString(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Velum-Event": event,
            "X-Velum-Delivery": deliveryId,
            "X-Velum-Timestamp": String(timestampSec),
            "X-Velum-Signature-256": signatureHeader
          },
          body: rawBody,
          signal: controller.signal
        });
        clearTimeout(timeout);
        statusCode = resp.status;
        ok = resp.ok;
        statusText = resp.ok ? `Delivered (${resp.status})` : `Remote returned ${resp.status}`;
      } catch (err) {
        statusText = `Queued / unreachable (${err instanceof Error ? err.message.slice(0, 48) : "network"})`;
      }
    }
    const delivery = {
      id: deliveryId,
      webhookId: hook.id,
      webhookName: hook.name,
      event,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      ok,
      statusCode,
      statusText,
      durationMs: Math.max(1, Date.now() - started),
      signatureHeader: `${signatureHeader.slice(0, 26)}\u2026`
    };
    hook.lastDeliveryStatus = statusText;
    hook.lastDeliveryAt = delivery.timestamp;
    rec.webhookDeliveries = [delivery, ...rec.webhookDeliveries].slice(0, 50);
    return delivery;
  }
  async testWebhook(webhookId, actor = "admin") {
    const rec = await this.load();
    const hook = rec.webhooks.find((w) => w.id === webhookId);
    if (!hook) throw new Error("Webhook not found.");
    const checked = isSafeWebhookTargetUrl(hook.url);
    if (!checked.ok) throw new Error(checked.error);
    const delivery = await this.deliverSingleWebhook(rec, hook, "webhook.test", {
      triggeredBy: actor,
      message: "Signed HMAC-SHA256 verification ping from Velum Studio"
    });
    this.pushAudit(rec, actor, "webhook.tested", hook.name, delivery.statusText);
    await this.save(rec);
    return this.toPublic(rec);
  }
  async dispatchEvent(event, payload, actor = "system") {
    const rec = await this.load();
    const matching = rec.webhooks.filter((w) => w.enabled && w.events.includes(event));
    if (matching.length === 0) return [];
    const deliveries = [];
    for (const hook of matching) {
      const delivery = await this.deliverSingleWebhook(rec, hook, event, {
        actor,
        ...payload
      });
      deliveries.push(delivery);
    }
    this.pushAudit(
      rec,
      actor,
      `webhook.dispatched`,
      event,
      `Dispatched HMAC-signed "${event}" to ${deliveries.length} subscriber(s)`
    );
    await this.save(rec);
    return deliveries;
  }
  async deleteWebhook(webhookId, actor = "admin") {
    const rec = await this.load();
    const target = rec.webhooks.find((w) => w.id === webhookId);
    rec.webhooks = rec.webhooks.filter((w) => w.id !== webhookId);
    if (target) {
      this.pushAudit(rec, actor, "webhook.deleted", target.name, `Removed webhook ${target.url}`, "security");
      await this.save(rec);
    }
    return this.toPublic(rec);
  }
  async updateAiConfig(patch, actor = "admin") {
    const rec = await this.load();
    if (patch.customBaseUrl && patch.customBaseUrl.trim()) {
      const checked = isSafeWebhookTargetUrl(patch.customBaseUrl);
      if (!checked.ok) {
        throw new Error(`Invalid external AI endpoint: ${checked.error}`);
      }
    }
    let nextKey = rec.aiConfig.customApiKey;
    let nextHint = rec.aiConfig.maskedKeyHint;
    if (patch.clearApiKey) {
      nextKey = void 0;
      nextHint = void 0;
    } else if (typeof patch.customApiKey === "string" && patch.customApiKey.trim()) {
      nextKey = patch.customApiKey.trim();
      nextHint = maskSecretKeyHint(nextKey);
    }
    rec.aiConfig = {
      ...rec.aiConfig,
      aiEnabled: patch.aiEnabled ?? rec.aiConfig.aiEnabled,
      allowExternalProviders: patch.allowExternalProviders ?? rec.aiConfig.allowExternalProviders,
      trainingOptOut: patch.trainingOptOut ?? rec.aiConfig.trainingOptOut,
      provider: patch.provider ?? rec.aiConfig.provider,
      model: (patch.model ?? rec.aiConfig.model).slice(0, 100),
      customBaseUrl: patch.customBaseUrl !== void 0 ? patch.customBaseUrl.trim().slice(0, 240) : rec.aiConfig.customBaseUrl,
      customApiKey: nextKey,
      maskedKeyHint: nextHint,
      hasCustomApiKey: Boolean(nextKey),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.pushAudit(
      rec,
      actor,
      "ai_policy.updated",
      rec.aiConfig.provider,
      `AI enabled=${rec.aiConfig.aiEnabled}, provider=${rec.aiConfig.provider}, model=${rec.aiConfig.model}`,
      "security"
    );
    await this.save(rec);
    return this.toPublic(rec);
  }
  async getMemberByIdOrEmail(idOrEmail) {
    const rec = await this.load();
    const clean = idOrEmail.trim().toLowerCase();
    if (!clean) return null;
    return rec.members.find(
      (m) => m.id.toLowerCase() === clean || m.email.toLowerCase() === clean
    ) || null;
  }
  async inviteMember(email, role, actor = "admin") {
    const rec = await this.load();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("A valid work email address is required.");
    }
    const allowedRole = role === "Admin" || role === "Editor" || role === "Viewer" ? role : "Editor";
    const existing = rec.members.find((m) => m.email.toLowerCase() === cleanEmail);
    if (existing) {
      existing.role = allowedRole;
      this.pushAudit(
        rec,
        actor,
        "member.role_updated",
        cleanEmail,
        `Updated existing member ${cleanEmail} to ${allowedRole}`,
        "security"
      );
      await this.save(rec);
      return { member: existing, governance: this.toPublic(rec) };
    }
    const rawName = cleanEmail.split("@")[0] || "Invited User";
    const member = {
      id: `mem_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      name: rawName.charAt(0).toUpperCase() + rawName.slice(1),
      email: cleanEmail,
      role: allowedRole,
      status: "Invited",
      avatarColor: allowedRole === "Admin" ? "#10b981" : allowedRole === "Viewer" ? "#6366f1" : "#e67700",
      twoFactorEnabled: false
    };
    rec.members = [...rec.members, member];
    this.pushAudit(
      rec,
      actor,
      "member.invited",
      cleanEmail,
      `Invited ${cleanEmail} with role ${allowedRole}`,
      "security"
    );
    await this.save(rec);
    return { member, governance: this.toPublic(rec) };
  }
  async updateMemberRole(memberId, role, actor = "admin") {
    const rec = await this.load();
    const target = rec.members.find((m) => m.id === memberId);
    if (!target) {
      throw new Error("Workspace member not found.");
    }
    const allowedRole = role === "Admin" || role === "Editor" || role === "Viewer" ? role : target.role;
    target.role = allowedRole;
    this.pushAudit(
      rec,
      actor,
      "member.role_updated",
      target.email,
      `Changed role for ${target.email} to ${allowedRole}`,
      "security"
    );
    await this.save(rec);
    return { member: target, governance: this.toPublic(rec) };
  }
  async removeMember(memberId, actor = "admin") {
    const rec = await this.load();
    const target = rec.members.find((m) => m.id === memberId);
    if (!target) {
      throw new Error("Workspace member not found.");
    }
    rec.members = rec.members.filter((m) => m.id !== memberId);
    this.pushAudit(
      rec,
      actor,
      "member.removed",
      target.email,
      `Removed ${target.email} from workspace`,
      "security"
    );
    await this.save(rec);
    return this.toPublic(rec);
  }
  async setShareProtection(input, actor = "admin") {
    const rec = await this.load();
    if (input.mode === "private") {
      for (const [k, v] of Object.entries(rec.shareProtections)) {
        if (k === input.shareId || v.sceneId === input.sceneId || input.token && v.token === input.token) {
          delete rec.shareProtections[k];
        }
      }
      this.pushAudit(
        rec,
        actor,
        "share.revoked",
        input.sceneId,
        `Revoked public share/open-session link for ${input.sceneId}`,
        "security"
      );
      await this.save(rec);
      return { shareId: input.shareId, hasPasscode: false, expiresAt: null, revoked: true };
    }
    const existing = rec.shareProtections[input.shareId] || {
      shareId: input.shareId,
      sceneId: input.sceneId,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (input.mode) existing.mode = input.mode;
    if (input.token) existing.token = input.token;
    if (input.allowEmbed !== void 0) existing.allowEmbed = input.allowEmbed;
    if (input.passwordHint !== void 0) existing.passwordHint = input.passwordHint;
    if (input.sceneSnapshot && typeof input.sceneSnapshot === "object") {
      existing.sceneSnapshot = input.sceneSnapshot;
    }
    if (input.clearPasscode) {
      delete existing.passcodeHash;
      delete existing.passcodeSalt;
    } else if (typeof input.passcode === "string" && input.passcode.trim().length > 0) {
      const salt = crypto.randomBytes(16).toString("hex");
      const derived = crypto.scryptSync(input.passcode.trim(), salt, 32).toString("hex");
      existing.passcodeSalt = salt;
      existing.passcodeHash = derived;
    }
    if (input.expiresAt !== void 0) {
      if (typeof input.expiresAt === "number" && Number.isFinite(input.expiresAt)) {
        existing.expiresAt = new Date(input.expiresAt).toISOString();
      } else if (typeof input.expiresAt === "string" || input.expiresAt === null) {
        existing.expiresAt = input.expiresAt;
      }
    } else if (input.mode === "open-session" && !existing.expiresAt) {
      existing.expiresAt = new Date(Date.now() + 24 * 36e5).toISOString();
    }
    existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    rec.shareProtections[input.shareId] = existing;
    this.pushAudit(
      rec,
      actor,
      "share.policy_updated",
      input.sceneId,
      `Share link protection updated (mode=${existing.mode || "protected"}, passcode=${Boolean(existing.passcodeHash)})`,
      "security"
    );
    await this.save(rec);
    return {
      shareId: input.shareId,
      hasPasscode: Boolean(existing.passcodeHash),
      expiresAt: existing.expiresAt || null
    };
  }
  async getShareStatus(shareId) {
    const rec = await this.load();
    const p = rec.shareProtections[shareId] || Object.values(rec.shareProtections).find((entry) => entry.token === shareId);
    if (!p) return { exists: false, hasPasscode: false, expired: false, expiresAt: null };
    const rawExpires = p.expiresAt;
    const expiresMs = typeof rawExpires === "number" ? rawExpires : typeof rawExpires === "string" && /^\d+$/.test(rawExpires.trim()) ? Number(rawExpires.trim()) : typeof rawExpires === "string" ? Date.parse(rawExpires) : NaN;
    const expired = Number.isFinite(expiresMs) ? expiresMs < Date.now() : false;
    return {
      exists: true,
      hasPasscode: Boolean(p.passcodeHash),
      expired,
      expiresAt: Number.isFinite(expiresMs) ? new Date(expiresMs).toISOString() : p.expiresAt || null,
      mode: p.mode,
      sceneId: p.sceneId,
      allowEmbed: p.allowEmbed !== false
    };
  }
  async validateShareSession(params) {
    const rec = await this.load();
    const requestedMode = params.mode || "open-session";
    if (requestedMode === "open-session" && !rec.policies.allowOpenSessions) {
      return {
        ok: false,
        status: 403,
        error: "24h Open Sessions are disabled by workspace administrator policy."
      };
    }
    const token = (params.token || "").trim();
    if (!token) {
      return {
        ok: false,
        status: 403,
        error: "A valid session token is required to join this shared session."
      };
    }
    const exactSceneEntry = params.sceneId ? Object.values(rec.shareProtections).find(
      (p) => (p.token === token || p.shareId === token) && p.sceneId === params.sceneId
    ) : void 0;
    const fallbackTokenEntry = rec.shareProtections[token] || Object.values(rec.shareProtections).find((p) => p.token === token || p.shareId === token);
    const entry = exactSceneEntry || fallbackTokenEntry;
    if (!entry) {
      return {
        ok: false,
        status: 404,
        error: "Session link is invalid, revoked, or no longer active."
      };
    }
    if (entry.mode === "private") {
      return {
        ok: false,
        status: 403,
        error: "This board has been switched back to private access."
      };
    }
    const rawExpires = entry.expiresAt;
    const expiresMs = typeof rawExpires === "number" ? rawExpires : typeof rawExpires === "string" && /^\d+$/.test(rawExpires.trim()) ? Number(rawExpires.trim()) : typeof rawExpires === "string" ? Date.parse(rawExpires) : NaN;
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return {
        ok: false,
        status: 410,
        expired: true,
        code: "SESSION_EXPIRED",
        error: "This 24h Open Session link has expired."
      };
    }
    if (params.sceneId && entry.sceneId !== params.sceneId) {
      return {
        ok: false,
        status: 404,
        code: "BOARD_NOT_FOUND",
        error: `No active board matches "${params.sceneId}" for this shared session.`
      };
    }
    return {
      ok: true,
      mode: entry.mode || requestedMode,
      expiresAt: Number.isFinite(expiresMs) ? new Date(expiresMs).toISOString() : entry.expiresAt || null,
      sceneId: entry.sceneId,
      allowEmbed: entry.allowEmbed !== false,
      hasPasscode: Boolean(entry.passcodeHash),
      sceneSnapshot: entry.sceneSnapshot || null
    };
  }
  async verifySharePasscode(shareId, passcode) {
    const rec = await this.load();
    const p = rec.shareProtections[shareId] || Object.values(rec.shareProtections).find((entry) => entry.token === shareId);
    if (!p) return { ok: true, expired: false };
    const rawExpires = p.expiresAt;
    const expiresMs = typeof rawExpires === "number" ? rawExpires : typeof rawExpires === "string" && /^\d+$/.test(rawExpires.trim()) ? Number(rawExpires.trim()) : typeof rawExpires === "string" ? Date.parse(rawExpires) : NaN;
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return { ok: false, expired: true };
    }
    if (!p.passcodeHash || !p.passcodeSalt) return { ok: true, expired: false };
    const derived = crypto.scryptSync(passcode.trim(), p.passcodeSalt, 32).toString("hex");
    try {
      const ok = crypto.timingSafeEqual(Buffer.from(p.passcodeHash, "hex"), Buffer.from(derived, "hex"));
      return { ok, expired: false };
    } catch {
      return { ok: false, expired: false };
    }
  }
  async appendAudit(actor, action, target, detail, severity = "info") {
    const rec = await this.load();
    this.pushAudit(rec, actor, action, target, detail, severity);
    await this.save(rec);
  }
};

// src/utils/serverYjsRoomStore.ts
import fs3 from "fs/promises";
import path3 from "path";
import * as Y2 from "yjs";

// src/utils/yjsCollabEngine.ts
import * as Y from "yjs";
function uint8ToBase64(bytes) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 32768;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
function base64ToUint8(base64) {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
function stableJson(val) {
  if (val === void 0) return "undefined";
  if (val === null || typeof val !== "object") return JSON.stringify(val);
  if (Array.isArray(val)) {
    return `[${val.map((item) => stableJson(item)).join(",")}]`;
  }
  const obj = val;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`).join(",")}}`;
}
function clonePlain(val) {
  if (val === null || typeof val !== "object") return val;
  return JSON.parse(JSON.stringify(val));
}
var ELEMENTS_MAP_KEY = "elementsMap";
var ORDER_MAP_KEY = "elementsOrder";
var COMMENTS_MAP_KEY = "commentsMap";
function applyElementsToYDoc(doc, elements, origin = "local") {
  const elementsMap = doc.getMap(ELEMENTS_MAP_KEY);
  const orderMap = doc.getMap(ORDER_MAP_KEY);
  let changed = false;
  doc.transact(() => {
    const incomingIds = /* @__PURE__ */ new Set();
    for (let idx = 0; idx < elements.length; idx++) {
      const el = elements[idx];
      if (!el || !el.id) continue;
      incomingIds.add(el.id);
      let yEl = elementsMap.get(el.id);
      if (!yEl) {
        yEl = new Y.Map();
        elementsMap.set(el.id, yEl);
        changed = true;
      }
      const record = el;
      const recordKeys = Object.keys(record);
      const presentKeys = new Set(recordKeys);
      for (let kIdx = 0; kIdx < recordKeys.length; kIdx++) {
        const key = recordKeys[kIdx];
        const nextVal = record[key];
        if (nextVal === void 0) {
          if (yEl.has(key)) {
            yEl.delete(key);
            changed = true;
          }
          continue;
        }
        const prevVal = yEl.get(key);
        if (stableJson(prevVal) !== stableJson(nextVal)) {
          yEl.set(key, clonePlain(nextVal));
          changed = true;
        }
      }
      for (const existingKey of Array.from(yEl.keys())) {
        if (!presentKeys.has(existingKey)) {
          yEl.delete(existingKey);
          changed = true;
        }
      }
      if (orderMap.get(el.id) !== idx) {
        orderMap.set(el.id, idx);
        changed = true;
      }
    }
    for (const existingId of Array.from(elementsMap.keys())) {
      if (!incomingIds.has(existingId)) {
        elementsMap.delete(existingId);
        orderMap.delete(existingId);
        changed = true;
      }
    }
  }, origin);
  return changed;
}
function extractElementsFromYDoc(doc) {
  const elementsMap = doc.getMap(ELEMENTS_MAP_KEY);
  const orderMap = doc.getMap(ORDER_MAP_KEY);
  const rows = [];
  elementsMap.forEach((yEl, id) => {
    if (!yEl || typeof yEl.forEach !== "function") return;
    const obj = { id };
    yEl.forEach((val, key) => {
      obj[key] = clonePlain(val);
    });
    if (typeof obj.type !== "string") return;
    const order = orderMap.get(id);
    rows.push({
      order: typeof order === "number" ? order : Number.MAX_SAFE_INTEGER,
      el: obj
    });
  });
  rows.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.el.id.localeCompare(b.el.id);
  });
  return rows.map((r) => r.el);
}
function applyCommentsToYDoc(doc, comments, origin = "local") {
  const commentsMap = doc.getMap(COMMENTS_MAP_KEY);
  let changed = false;
  doc.transact(() => {
    const incomingIds = /* @__PURE__ */ new Set();
    for (const thread of comments) {
      if (!thread || !thread.id) continue;
      incomingIds.add(thread.id);
      const serialized = stableJson(thread);
      if (commentsMap.get(thread.id) !== serialized) {
        commentsMap.set(thread.id, JSON.stringify(thread));
        changed = true;
      }
    }
    for (const existingId of Array.from(commentsMap.keys())) {
      if (!incomingIds.has(existingId)) {
        commentsMap.delete(existingId);
        changed = true;
      }
    }
  }, origin);
  return changed;
}
function extractCommentsFromYDoc(doc) {
  const commentsMap = doc.getMap(COMMENTS_MAP_KEY);
  const result = [];
  commentsMap.forEach((raw) => {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.id === "string") {
        result.push(parsed);
      }
    } catch {
    }
  });
  return result;
}
function encodeStateVectorBase64(doc) {
  return uint8ToBase64(Y.encodeStateVector(doc));
}
function encodeYDocUpdateBase64(doc, targetStateVectorB64) {
  if (targetStateVectorB64) {
    const sv = base64ToUint8(targetStateVectorB64);
    return uint8ToBase64(Y.encodeStateAsUpdate(doc, sv));
  }
  return uint8ToBase64(Y.encodeStateAsUpdate(doc));
}
function applyYUpdateBase64(doc, updateB64, origin = "remote") {
  const bytes = base64ToUint8(updateB64);
  if (bytes.byteLength === 0) return;
  Y.applyUpdate(doc, bytes, origin);
}

// src/utils/serverYjsRoomStore.ts
function sanitizeRoomFileKey(roomId) {
  return roomId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || "default_room";
}
var ServerYjsRoomStore = class {
  constructor(dataDir) {
    this.rooms = /* @__PURE__ */ new Map();
    this.flushTimers = /* @__PURE__ */ new Map();
    this.roomsDir = path3.join(dataDir, "rooms");
  }
  yjsFilePath(roomId) {
    return path3.join(this.roomsDir, `${sanitizeRoomFileKey(roomId)}.yjs`);
  }
  metaFilePath(roomId) {
    return path3.join(this.roomsDir, `${sanitizeRoomFileKey(roomId)}.meta.json`);
  }
  async getOrLoadRoom(roomId) {
    const existing = this.rooms.get(roomId);
    if (existing) return existing;
    const doc = new Y2.Doc();
    let meta = {
      roomId,
      updatedAt: Date.now()
    };
    try {
      const yBytes = await fs3.readFile(this.yjsFilePath(roomId));
      if (yBytes.byteLength > 0) {
        Y2.applyUpdate(doc, new Uint8Array(yBytes), "disk-hydrate");
      }
    } catch {
    }
    try {
      const rawMeta = await fs3.readFile(this.metaFilePath(roomId), "utf-8");
      const parsed = JSON.parse(rawMeta);
      if (parsed && typeof parsed === "object") {
        meta = { ...meta, ...parsed, roomId };
      }
    } catch {
    }
    const record = {
      roomId,
      doc,
      meta,
      dirty: false
    };
    this.rooms.set(roomId, record);
    return record;
  }
  scheduleSave(roomId, delayMs = 200) {
    const rec = this.rooms.get(roomId);
    if (!rec) return;
    rec.dirty = true;
    rec.meta.updatedAt = Date.now();
    const existingTimer = this.flushTimers.get(roomId);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      this.flushTimers.delete(roomId);
      void this.flushRoomNow(roomId).catch((err) => {
        console.warn(`[ServerYjsRoomStore] Failed to flush room ${roomId}:`, err);
      });
    }, delayMs);
    this.flushTimers.set(roomId, timer);
  }
  async flushRoomNow(roomId) {
    const rec = this.rooms.get(roomId);
    if (!rec) return;
    const pendingTimer = this.flushTimers.get(roomId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      this.flushTimers.delete(roomId);
    }
    const yjsPath = this.yjsFilePath(roomId);
    const metaPath = this.metaFilePath(roomId);
    const snapshot = Buffer.from(Y2.encodeStateAsUpdate(rec.doc));
    await safeAtomicWriteFile(yjsPath, snapshot);
    await safeAtomicWriteFile(metaPath, JSON.stringify(rec.meta, null, 2));
    rec.dirty = false;
  }
  applyUpdateBase64(roomId, updateB64) {
    const rec = this.rooms.get(roomId);
    if (!rec) return;
    applyYUpdateBase64(rec.doc, updateB64, "ws-peer");
    this.scheduleSave(roomId);
  }
  applyElementsSnapshot(roomId, elements) {
    const rec = this.rooms.get(roomId);
    if (!rec) return false;
    const changed = applyElementsToYDoc(rec.doc, elements, "ws-snapshot");
    if (changed) this.scheduleSave(roomId);
    return changed;
  }
  applyCommentsSnapshot(roomId, comments) {
    const rec = this.rooms.get(roomId);
    if (!rec) return false;
    const changed = applyCommentsToYDoc(rec.doc, comments, "ws-comments");
    if (changed) this.scheduleSave(roomId);
    return changed;
  }
  getRoomElements(roomId) {
    const rec = this.rooms.get(roomId);
    if (!rec) return [];
    return extractElementsFromYDoc(rec.doc);
  }
  getRoomComments(roomId) {
    const rec = this.rooms.get(roomId);
    if (!rec) return [];
    return extractCommentsFromYDoc(rec.doc);
  }
  encodeSyncStep2(roomId, clientStateVectorB64) {
    const rec = this.rooms.get(roomId);
    if (!rec) return "";
    return encodeYDocUpdateBase64(rec.doc, clientStateVectorB64);
  }
  encodeStateVector(roomId) {
    const rec = this.rooms.get(roomId);
    if (!rec) return "";
    return encodeStateVectorBase64(rec.doc);
  }
  async flushAllRooms() {
    const ids = /* @__PURE__ */ new Set();
    for (const [id, rec] of this.rooms.entries()) {
      if (rec.dirty || this.flushTimers.has(id)) {
        ids.add(id);
      }
    }
    await Promise.allSettled(Array.from(ids, (id) => this.flushRoomNow(id)));
  }
  async listPersistedRoomIds() {
    try {
      const files = await fs3.readdir(this.roomsDir);
      return files.filter((f) => f.endsWith(".yjs")).map((f) => f.slice(0, -4));
    } catch {
      return [];
    }
  }
};

// src/utils/serverBlobStore.ts
import crypto2 from "crypto";
import fs4 from "fs/promises";
import path4 from "path";
var ALLOWED_BLOB_MIMES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "application/pdf",
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "video/webm",
  "video/mp4"
]);
var MAX_BLOB_BYTES = 10 * 1024 * 1024;
function isSafeBlobId(blobId) {
  return /^[a-f0-9]{64}$/i.test(blobId);
}
var ServerBlobStore = class {
  constructor(dataDir) {
    this.blobsDir = path4.join(dataDir, "blobs");
  }
  binPath(blobId) {
    return path4.join(this.blobsDir, `${blobId.toLowerCase()}.bin`);
  }
  metaPath(blobId) {
    return path4.join(this.blobsDir, `${blobId.toLowerCase()}.meta.json`);
  }
  async putBlob(input) {
    const cleanMime = input.mimeType.split(";")[0].trim().toLowerCase();
    if (!ALLOWED_BLOB_MIMES.has(cleanMime)) {
      throw new Error(`Unsupported asset MIME type "${cleanMime}". Allowed: PNG, JPEG, WebP, GIF, SVG, PDF.`);
    }
    if (!input.bytes || input.bytes.byteLength === 0) {
      throw new Error("Empty asset payload.");
    }
    if (input.bytes.byteLength > MAX_BLOB_BYTES) {
      throw new Error("Asset exceeds 10MB storage limit.");
    }
    const sha256 = crypto2.createHash("sha256").update(input.bytes).digest("hex");
    const blobId = sha256;
    const cleanFileName = (input.fileName || `asset_${blobId.slice(0, 8)}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    await fs4.mkdir(this.blobsDir, { recursive: true });
    try {
      const existingRaw = await fs4.readFile(this.metaPath(blobId), "utf-8");
      const existing = JSON.parse(existingRaw);
      if (existing && existing.sha256 === sha256) {
        return existing;
      }
    } catch {
    }
    const meta = {
      blobId,
      sha256,
      mimeType: cleanMime,
      fileName: cleanFileName,
      sizeBytes: input.bytes.byteLength,
      uploadedBy: (input.uploadedBy || "workspace-user").slice(0, 120),
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      url: `/api/storage/blobs/${blobId}`
    };
    await safeAtomicWriteFile(this.binPath(blobId), input.bytes);
    await safeAtomicWriteFile(this.metaPath(blobId), JSON.stringify(meta, null, 2));
    return meta;
  }
  async getBlob(blobId) {
    if (!isSafeBlobId(blobId)) return null;
    try {
      const [bytes, metaRaw] = await Promise.all([
        fs4.readFile(this.binPath(blobId)),
        fs4.readFile(this.metaPath(blobId), "utf-8")
      ]);
      const meta = JSON.parse(metaRaw);
      return { bytes, meta };
    } catch {
      return null;
    }
  }
  async deleteBlob(blobId) {
    if (!isSafeBlobId(blobId)) return false;
    let existed = false;
    try {
      await fs4.unlink(this.binPath(blobId));
      existed = true;
    } catch {
    }
    try {
      await fs4.unlink(this.metaPath(blobId));
      existed = true;
    } catch {
    }
    return existed;
  }
  async listBlobs() {
    try {
      const files = await fs4.readdir(this.blobsDir);
      const metaFiles = files.filter((f) => f.endsWith(".meta.json"));
      const blobs = [];
      let totalBytes = 0;
      for (const mf of metaFiles) {
        try {
          const raw = await fs4.readFile(path4.join(this.blobsDir, mf), "utf-8");
          const meta = JSON.parse(raw);
          if (meta && typeof meta.blobId === "string") {
            blobs.push(meta);
            totalBytes += Number(meta.sizeBytes) || 0;
          }
        } catch {
        }
      }
      blobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { blobs, totalBytes };
    } catch {
      return { blobs: [], totalBytes: 0 };
    }
  }
};

// server/security/securityHeaders.ts
function buildContentSecurityPolicy(isEmbedRoute, isProd, allowAiStudioPreview = false) {
  const frameAncestors = isEmbedRoute || allowAiStudioPreview ? "frame-ancestors *" : "frame-ancestors 'none'";
  const scriptSrc = isProd ? "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com" : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com";
  return [
    "default-src 'self'",
    "frame-src 'self' https://steam-diagram-p3bk6.firebaseapp.com",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    "connect-src 'self' ws: wss: https://fonts.googleapis.com https://fonts.gstatic.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    frameAncestors
  ].join("; ");
}
function createSecurityHeadersMiddleware(options) {
  const isProd = options?.isProd ?? process.env.NODE_ENV === "production";
  const isAiStudioContainer = Boolean(
    !isProd || process.env.K_SERVICE?.startsWith("ais-")
  );
  return (req, res, next) => {
    const isEmbed = req.path.startsWith("/embed/") || req.path === "/embed";
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()"
    );
    res.setHeader("Cross-Origin-Opener-Policy", isEmbed ? "unsafe-none" : "same-origin-allow-popups");
    if (!isEmbed && !isAiStudioContainer) {
      res.setHeader("X-Frame-Options", "DENY");
    }
    res.setHeader(
      "Content-Security-Policy",
      buildContentSecurityPolicy(isEmbed, isProd, isAiStudioContainer)
    );
    if (isProd && (req.secure || req.headers["x-forwarded-proto"] === "https")) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    }
    next();
  };
}

// server/security/crypto.ts
import crypto3 from "node:crypto";
function timingSafeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto3.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}
function signHmacSha256(payload, secret) {
  return crypto3.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

// server/services/billingService.ts
function verifyStripeWebhookSignature(rawBody, signatureHeader, webhookSecret, maxSkewSec = 300, nowSec = Math.floor(Date.now() / 1e3)) {
  if (!signatureHeader || !webhookSecret) return false;
  let timestamp = "";
  const v1Sigs = [];
  for (const part of signatureHeader.split(",")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key === "t") timestamp = val;
    if (key === "v1") v1Sigs.push(val);
  }
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || v1Sigs.length === 0) return false;
  if (Math.abs(nowSec - ts) > maxSkewSec) return false;
  const expected = signHmacSha256(`${timestamp}.${rawBody}`, webhookSecret);
  return v1Sigs.some((sig) => timingSafeEqualHex(sig, expected));
}

// server/services/emailService.ts
function isEmailConfigured(env = process.env) {
  return Boolean(env.RESEND_API_KEY?.trim() && env.EMAIL_FROM?.trim());
}

// src/utils/aiProviderLayer.ts
function normalizeAiSpeedProfile(value) {
  if (value === "fast" || value === "balanced" || value === "auto") {
    return value;
  }
  return "auto";
}
var AI_PROVIDER_REGISTRY = {
  gemini: {
    id: "gemini",
    displayName: "Gemini",
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: "server-proxy",
    defaultModels: {
      simple: "gemini-3.5-flash-lite",
      standard: "gemini-3.5-flash-lite",
      complex: "gemini-4-hydrogen"
    },
    costTier: "free",
    latencyTier: "fast"
  },
  "openai-compatible": {
    id: "openai-compatible",
    displayName: "OpenAI-Compatible",
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: "server-proxy",
    defaultModels: {
      simple: "configured-fast-model",
      standard: "configured-standard-model",
      complex: "configured-reasoning-model"
    },
    costTier: "standard",
    latencyTier: "balanced"
  },
  "anthropic-compatible": {
    id: "anthropic-compatible",
    displayName: "Anthropic-Compatible",
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: "server-proxy",
    defaultModels: {
      simple: "configured-fast-model",
      standard: "configured-standard-model",
      complex: "configured-reasoning-model"
    },
    costTier: "standard",
    latencyTier: "balanced"
  },
  "local-deterministic": {
    id: "local-deterministic",
    displayName: "Local Engine",
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: "local-only",
    defaultModels: {
      simple: "calque-local-v1",
      standard: "calque-local-v1",
      complex: "calque-local-v1"
    },
    costTier: "free",
    latencyTier: "instant"
  }
};
function selectOptimalModelForTask(complexity, provider = "gemini", configuredOverride, speedProfile = "auto") {
  const descriptor = AI_PROVIDER_REGISTRY[provider] || AI_PROVIDER_REGISTRY.gemini;
  const trimmed = (configuredOverride || "").trim();
  const isDeprecatedGemini = provider === "gemini" && /^gemini-(1\.5|2\.0|2\.5)/i.test(trimmed);
  if (provider === "gemini") {
    if (speedProfile === "fast") {
      return descriptor.defaultModels.simple;
    }
    if (speedProfile === "balanced" && (!trimmed || isDeprecatedGemini)) {
      return descriptor.defaultModels.complex;
    }
  }
  if (trimmed && !isDeprecatedGemini) {
    if (provider === "gemini" && complexity === "simple" && trimmed === "gemini-4-hydrogen") {
      return descriptor.defaultModels.simple;
    }
    return trimmed;
  }
  return descriptor.defaultModels[complexity];
}
var FREE_TIER_GEMINI_FALLBACK_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-helium",
  "gemini-4-hydrogen"
];
function getGeminiFallbackModels(primaryModel) {
  const cleanPrimary = primaryModel.trim();
  const ordered = [];
  if (cleanPrimary && !/^gemini-(1\.5|2\.0|2\.5)/i.test(cleanPrimary)) {
    ordered.push(cleanPrimary);
  }
  for (const candidate of FREE_TIER_GEMINI_FALLBACK_CHAIN) {
    if (!ordered.includes(candidate)) ordered.push(candidate);
  }
  return ordered;
}
function orderGeminiModelsForExecution(options) {
  const complexity = options.complexity || "standard";
  const speedProfile = options.speedProfile || "auto";
  const basePrimary = selectOptimalModelForTask(
    complexity,
    "gemini",
    options.configuredOverride,
    speedProfile
  );
  const rawChain = getGeminiFallbackModels(basePrimary);
  const cooledSet = new Set(
    (options.cooledDownModels || []).map((m) => m.trim().toLowerCase()).filter(Boolean)
  );
  if (cooledSet.size === 0) return rawChain;
  const healthy = rawChain.filter((m) => !cooledSet.has(m.toLowerCase()));
  const cooled = rawChain.filter((m) => cooledSet.has(m.toLowerCase()));
  return [...healthy, ...cooled];
}

// server/ai/providerRouter.ts
var MODEL_COOLDOWN_MS = 6e4;
var geminiModelCooldowns = /* @__PURE__ */ new Map();
function isGeminiTransientError(err) {
  const msg = err instanceof Error ? err.message : String(err || "");
  return /429|503|502|404|NOT_FOUND|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|timeout|econnreset|socket|rate/i.test(
    msg
  );
}
function markGeminiModelCooldown(model, ttlMs = MODEL_COOLDOWN_MS) {
  const clean = model.trim();
  if (!clean) return;
  geminiModelCooldowns.set(clean, Date.now() + Math.max(1e3, ttlMs));
}
function getCooledDownGeminiModels(nowMs = Date.now()) {
  const cooled = [];
  for (const [model, until] of geminiModelCooldowns.entries()) {
    if (until > nowMs) {
      cooled.push(model);
    } else {
      geminiModelCooldowns.delete(model);
    }
  }
  return cooled;
}
async function executeGeminiWithFallback(options) {
  const chain = orderGeminiModelsForExecution({
    complexity: options.complexity || "standard",
    speedProfile: options.speedProfile || "auto",
    configuredOverride: options.configuredOverride,
    cooledDownModels: getCooledDownGeminiModels()
  });
  const totalBudgetMs = Math.min(Math.max(options.timeoutMs ?? 12e3, 2e3), 2e4);
  const perAttemptMs = Math.max(3e3, Math.floor(totalBudgetMs / Math.min(chain.length, 2)));
  let lastErr = null;
  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i];
    let timer = null;
    try {
      const result = await Promise.race([
        options.run(candidate),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("GEMINI_ATTEMPT_TIMEOUT")), perAttemptMs);
        })
      ]);
      geminiModelCooldowns.delete(candidate);
      return { result, model: candidate, fallbackUsed: i > 0 };
    } catch (err) {
      lastErr = err;
      if (isGeminiTransientError(err)) {
        markGeminiModelCooldown(candidate);
      }
      if (i === chain.length - 1) throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini execution failed.");
}
async function executeStructuredAiTask(request, deps) {
  const aiAuth = await deps.resolveAuthorizedAiClient();
  if (!aiAuth.ok) {
    return {
      ok: false,
      status: aiAuth.status,
      reason: aiAuth.reason,
      error: aiAuth.error
    };
  }
  const modelChain = orderGeminiModelsForExecution({
    complexity: request.complexity,
    speedProfile: request.speedProfile || "auto",
    configuredOverride: aiAuth.modelName,
    cooledDownModels: getCooledDownGeminiModels()
  });
  const totalBudgetMs = Math.min(Math.max(request.timeoutMs ?? 8e3, 1500), 15e3);
  const perAttemptMs = Math.max(2500, Math.floor(totalBudgetMs / Math.min(modelChain.length, 2)));
  let lastErr = null;
  let lastReason = "upstream_error";
  for (let i = 0; i < modelChain.length; i++) {
    const candidateModel = modelChain[i];
    let timer = null;
    try {
      const callPromise = deps.withGeminiRetry(
        () => aiAuth.ai.interactions.create({
          model: candidateModel,
          store: false,
          system_instruction: request.systemInstruction,
          input: request.input,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: request.schema
          }
        }),
        0
      );
      const interaction = await Promise.race([
        callPromise,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("AI_OPERATOR_TIMEOUT")), perAttemptMs);
        })
      ]);
      const rawText = interaction.output_text || "";
      if (!rawText.trim()) {
        lastReason = "invalid_json";
        lastErr = new Error("The AI provider returned an empty response.");
        continue;
      }
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        lastReason = "invalid_json";
        lastErr = new Error("The AI provider returned malformed structured output.");
        continue;
      }
      geminiModelCooldowns.delete(candidateModel);
      const fallbackUsed = i > 0;
      const label = aiAuth.isByok ? `Gemini (${candidateModel}) \xB7 BYOK` : fallbackUsed ? `Gemini (${candidateModel}) \xB7 Auto-fallback` : `Gemini (${candidateModel})`;
      return {
        ok: true,
        data: parsed,
        provider: "gemini",
        model: candidateModel,
        providerLabel: label,
        fallbackUsed
      };
    } catch (err) {
      lastErr = err;
      lastReason = "upstream_error";
      if (isGeminiTransientError(err)) {
        markGeminiModelCooldown(candidateModel);
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return {
    ok: false,
    status: 502,
    reason: lastReason,
    error: deps.extractCleanErrorMessage(lastErr, "Live AI request failed across fallback models.")
  };
}
function isSafeHttpsEndpoint(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("169.254.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
function getAiCapabilitiesSummary(env = process.env) {
  const geminiConfigured = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim());
  const openaiConfigured = Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim());
  const anthropicConfigured = Boolean(env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY.trim());
  const activePrimary = geminiConfigured ? "gemini" : openaiConfigured ? "openai-compatible" : anthropicConfigured ? "anthropic-compatible" : "local-deterministic";
  return {
    activePrimary,
    zeroDataRetention: env.AI_ZERO_DATA_RETENTION !== "false",
    providers: [
      {
        id: "gemini",
        label: "Google Gemini",
        configured: geminiConfigured,
        mode: "live-ai",
        defaultModel: "gemini-3.5-flash-lite",
        note: geminiConfigured ? "Server-side Interactions API ready (store: false)." : "Set GEMINI_API_KEY on the server to enable."
      },
      {
        id: "openai-compatible",
        label: "OpenAI-Compatible",
        configured: openaiConfigured,
        mode: "live-ai",
        defaultModel: "gpt-4.1-mini",
        note: openaiConfigured ? "Optional server-side adapter configured." : "Optional: set OPENAI_API_KEY (and optional OPENAI_BASE_URL)."
      },
      {
        id: "anthropic-compatible",
        label: "Anthropic-Compatible",
        configured: anthropicConfigured,
        mode: "live-ai",
        defaultModel: "claude-sonnet-4-20250514",
        note: anthropicConfigured ? "Optional server-side adapter configured." : "Optional: set ANTHROPIC_API_KEY on the server."
      },
      {
        id: "local-deterministic",
        label: "Local Engine",
        configured: true,
        mode: "local-engine",
        defaultModel: "calque-local-v1",
        note: "Always available offline in browser with zero external calls."
      }
    ],
    integrations: {
      firebaseConfigPresent: Boolean(env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID),
      turnConfigured: Boolean(env.TURN_URLS && env.TURN_USERNAME && env.TURN_CREDENTIAL),
      scimConfigured: Boolean(env.SCIM_BEARER_TOKEN && env.SCIM_BEARER_TOKEN.trim()),
      encryptionKeyConfigured: Boolean(
        env.DATA_SOURCE_ENCRYPTION_KEY && env.DATA_SOURCE_ENCRYPTION_KEY.trim()
      ),
      oauthConfigured: {
        github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
        gitlab: Boolean(env.GITLAB_CLIENT_ID && env.GITLAB_CLIENT_SECRET),
        jira: Boolean(env.JIRA_CLIENT_ID && env.JIRA_CLIENT_SECRET),
        linear: Boolean(env.LINEAR_CLIENT_ID && env.LINEAR_CLIENT_SECRET),
        slack: Boolean(env.SLACK_CLIENT_ID && env.SLACK_CLIENT_SECRET),
        notion: Boolean(env.NOTION_CLIENT_ID && env.NOTION_CLIENT_SECRET)
      }
    }
  };
}
async function executeOpenAiCompatibleTask(request, env = process.env) {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      reason: "unconfigured",
      error: "OPENAI_API_KEY is not configured on the server."
    };
  }
  const baseUrl = (env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
  if (!isSafeHttpsEndpoint(baseUrl)) {
    return {
      ok: false,
      status: 400,
      reason: "external_blocked",
      error: "OPENAI_BASE_URL must be a public HTTPS endpoint."
    };
  }
  const model = selectOptimalModelForTask(request.complexity, "openai-compatible");
  const controller = new AbortController();
  const timeoutMs = Math.min(Math.max(request.timeoutMs ?? 8e3, 1500), 15e3);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: request.systemInstruction },
          { role: "user", content: request.input }
        ]
      })
    });
    if (!resp.ok) {
      return {
        ok: false,
        status: 502,
        reason: "upstream_error",
        error: `OpenAI-compatible request failed (${resp.status}).`
      };
    }
    const body = await resp.json();
    const rawText = body.choices?.[0]?.message?.content || "";
    if (!rawText.trim()) {
      return {
        ok: false,
        status: 502,
        reason: "invalid_json",
        error: "The provider returned an empty response."
      };
    }
    const parsed = JSON.parse(rawText);
    return {
      ok: true,
      data: parsed,
      provider: "openai-compatible",
      model,
      providerLabel: `OpenAI-Compatible (${model})`
    };
  } catch {
    return {
      ok: false,
      status: 502,
      reason: "upstream_error",
      error: "OpenAI-compatible request failed or timed out."
    };
  } finally {
    clearTimeout(timer);
  }
}
async function executeAnthropicCompatibleTask(request, env = process.env) {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      reason: "unconfigured",
      error: "ANTHROPIC_API_KEY is not configured on the server."
    };
  }
  const model = selectOptimalModelForTask(request.complexity, "anthropic-compatible");
  const controller = new AbortController();
  const timeoutMs = Math.min(Math.max(request.timeoutMs ?? 8e3, 1500), 15e3);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system: `${request.systemInstruction}
Return strictly valid JSON only.`,
        messages: [{ role: "user", content: request.input }]
      })
    });
    if (!resp.ok) {
      return {
        ok: false,
        status: 502,
        reason: "upstream_error",
        error: `Anthropic-compatible request failed (${resp.status}).`
      };
    }
    const body = await resp.json();
    const rawText = body.content?.find((c) => c.type === "text")?.text || "";
    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    if (!cleaned) {
      return {
        ok: false,
        status: 502,
        reason: "invalid_json",
        error: "The provider returned an empty response."
      };
    }
    const parsed = JSON.parse(cleaned);
    return {
      ok: true,
      data: parsed,
      provider: "anthropic-compatible",
      model,
      providerLabel: `Anthropic-Compatible (${model})`
    };
  } catch {
    return {
      ok: false,
      status: 502,
      reason: "upstream_error",
      error: "Anthropic-compatible request failed or timed out."
    };
  } finally {
    clearTimeout(timer);
  }
}

// server/routes/studioAiRoutes.ts
function registerStudioAiRoutes(app, deps) {
  const {
    requireAuth,
    aiAssistLimiter,
    aiPipelineLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry: withGeminiRetry2,
    extractCleanErrorMessage: extractCleanErrorMessage2
  } = deps;
  async function runStudioInteractionJson(req, aiAuth, options) {
    const speedProfile = normalizeAiSpeedProfile(
      req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
    );
    const { result: interaction, model, fallbackUsed } = await executeGeminiWithFallback({
      complexity: options.complexity || "standard",
      speedProfile,
      configuredOverride: aiAuth.modelName,
      timeoutMs: options.timeoutMs ?? 12e3,
      run: (candidateModel) => aiAuth.ai.interactions.create({
        model: candidateModel,
        store: false,
        system_instruction: options.system_instruction,
        input: options.input,
        response_format: options.response_format
      })
    });
    const rawText = interaction.output_text || "";
    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed = JSON.parse(cleaned);
    const providerLabel = aiAuth.isByok ? `Gemini (${model}) \xB7 BYOK` : fallbackUsed ? `Gemini (${model}) \xB7 Auto-fallback` : `Gemini (${model})`;
    return { result: parsed, model, fallbackUsed, providerLabel };
  }
  app.get("/api/ai/capabilities", requireAuth("read"), (_req, res) => {
    res.json({
      ok: true,
      ...getAiCapabilitiesSummary()
    });
  });
  app.post("/api/ai/studio-assist", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({
        ok: false,
        error: aiAuth.error
      });
      return;
    }
    const ai = aiAuth.ai;
    const action = typeof req.body?.action === "string" ? req.body.action.trim() : "";
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (rawPrompt.length > 16e3) {
      res.status(400).json({
        ok: false,
        error: `Prompt exceeds 16,000 characters (${rawPrompt.length}). Split it into smaller requests.`
      });
      return;
    }
    const prompt = rawPrompt;
    if (action === "plan-coplanner") {
      if (!prompt) {
        res.status(400).json({ ok: false, error: "An initiative goal prompt is required." });
        return;
      }
      const squads = Array.isArray(req.body?.squads) ? req.body.squads.slice(0, 8) : [];
      const startWeek = Math.max(0, Math.min(10, Number(req.body?.startWeek) || 1));
      const squadSummary = squads.map((s) => `${String(s.id || "sq_platform")} (${String(s.name || "Squad")})`).join(", ");
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: "You are a Principal Technical Program Manager decomposing an initiative into 5 realistic, finish-to-start dependency-linked delivery items (1 RFC task, 2 parallel implementation epics, 1 QA/security task, 1 launch milestone). Use only the provided squad IDs and ensure startWeek + durationWeeks of blockers never exceed dependent startWeek.",
          input: `Initiative Goal: ${prompt}
Start Week Index (0-based): ${startWeek}
Available Squads: ${squadSummary || "sq_platform (Core Platform), sq_product (Product Experience)"}
Return JSON with items array.`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      tempId: { type: "string" },
                      title: { type: "string" },
                      description: { type: "string" },
                      kind: { type: "string", enum: ["epic", "task", "milestone"] },
                      priority: { type: "string", enum: ["p0", "p1", "p2", "p3"] },
                      squadId: { type: "string" },
                      owner: { type: "string" },
                      startWeekOffset: { type: "number" },
                      durationWeeks: { type: "number" },
                      points: { type: "number" },
                      dependsOnTempIds: { type: "array", items: { type: "string" } },
                      reach: { type: "number" },
                      impact: { type: "number" },
                      confidence: { type: "number" },
                      effort: { type: "number" },
                      subtasks: { type: "array", items: { type: "string" } }
                    },
                    required: [
                      "tempId",
                      "title",
                      "description",
                      "kind",
                      "priority",
                      "squadId",
                      "owner",
                      "startWeekOffset",
                      "durationWeeks",
                      "points",
                      "dependsOnTempIds"
                    ]
                  }
                }
              },
              required: ["summary", "items"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini plan co-planner failed.")
        });
      }
      return;
    }
    if (action === "plan-triage") {
      const item = req.body?.item;
      const squads = Array.isArray(req.body?.squads) ? req.body.squads.slice(0, 8) : [];
      const backlog = Array.isArray(req.body?.backlog) ? req.body.backlog.slice(0, 20) : [];
      if (!item || typeof item.title !== "string") {
        res.status(400).json({ ok: false, error: "A triage item with title is required." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You are an Engineering Triage Lead. Recommend the best squadId, priority (p0..p3), story points (1,2,3,5,8,13), owner, concise rationale, and any duplicate key from existing backlog items.",
          input: `Incoming Triage Item:
Title: ${String(item.title)}
Description: ${String(item.description || "")}
Source: ${String(item.sourceChannel || "Intake")}

Squads: ${JSON.stringify(squads)}
Existing Backlog: ${JSON.stringify(backlog)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                recommendedSquadId: { type: "string" },
                recommendedPriority: { type: "string", enum: ["p0", "p1", "p2", "p3"] },
                recommendedPoints: { type: "number" },
                recommendedOwner: { type: "string" },
                possibleDuplicateKey: { type: "string" },
                rationale: { type: "string" }
              },
              required: [
                "recommendedSquadId",
                "recommendedPriority",
                "recommendedPoints",
                "recommendedOwner",
                "rationale"
              ]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini triage assistant failed.")
        });
      }
      return;
    }
    if (action === "frame-generate-flow") {
      const preset = req.body?.preset === "desktop" || req.body?.preset === "tablet" ? req.body.preset : "mobile";
      const includeStateMatrix = Boolean(req.body?.includeStateMatrix);
      const workspaceContext = typeof req.body?.workspaceContext === "string" ? req.body.workspaceContext.slice(0, 1800) : "";
      const designSystemContext = typeof req.body?.designSystemContext === "string" ? req.body.designSystemContext.slice(0, 2400) : "";
      const imageDataUrl = typeof req.body?.imageDataUrl === "string" && req.body.imageDataUrl.startsWith("data:image/") ? req.body.imageDataUrl.slice(0, 6e6) : "";
      if (!prompt && !imageDataUrl) {
        res.status(400).json({
          ok: false,
          error: "Provide a UI flow prompt or upload a wireframe sketch image."
        });
        return;
      }
      try {
        const screenCountHint = includeStateMatrix ? "Return 4 screens: the primary flow (2 screens) plus synchronized Loading/Empty State and Error/Recovery State screens." : "Return 2 to 3 complete, production-ready screens covering the full journey.";
        const ctxHint = workspaceContext ? `
Use these real entities/labels from the user's workspace (do NOT use lorem ipsum):
${workspaceContext}
` : "";
        const dsHint = designSystemContext ? `
Follow this active DESIGN.md contract strictly (palette, radius, typography, components, and principles):
${designSystemContext}
` : "";
        const textInstruction = `Design realistic, cohesive ${preset} product screens for: "${prompt || "Uploaded UI wireframe sketch"}".
${screenCountHint}${ctxHint}${dsHint}
Each screen should include 6 to 12 UI components chosen from: navbar, hero, button, input, card, metric, list, tabs, avatar, modal, sidebar, table, toast, tabbar, icon, container, custom_html.
When a bespoke widget (e.g., pricing tier matrix, analytics sparkline, stepper, checkout breakdown, skeleton loader, or interactive card) exceeds standard presets, use type="custom_html" with crisp semantic HTML + inline style using var(--frame-surface), var(--frame-surface-alt), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text). Never emit <script> tags or inline event handlers.
Ensure Screen 1 has a clear primary CTA button leading to Screen 2.`;
        const inputPayload = imageDataUrl ? (() => {
          const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (!match) return textInstruction;
          return [
            { type: "text", text: textInstruction },
            { type: "image", mime_type: match[1], data: match[2] }
          ];
        })() : textInstruction;
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: "You are a Principal Product Designer building AI-native, token-bound multi-screen UI artboards. Keep copy crisp, domain-authentic, accessible, and never emit script tags or inline JS handlers inside customHtml.",
          input: inputPayload,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                screens: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      nodes: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            type: {
                              type: "string",
                              enum: [
                                "navbar",
                                "hero",
                                "button",
                                "input",
                                "card",
                                "metric",
                                "list",
                                "tabs",
                                "avatar",
                                "modal",
                                "sidebar",
                                "table",
                                "toast",
                                "tabbar",
                                "icon",
                                "container",
                                "custom_html"
                              ]
                            },
                            label: { type: "string" },
                            sublabel: { type: "string" },
                            variant: {
                              type: "string",
                              enum: ["primary", "secondary", "surface", "pastel"]
                            },
                            height: { type: "number" },
                            customHtml: { type: "string" },
                            items: { type: "array", items: { type: "string" } }
                          },
                          required: ["type", "label", "variant"]
                        }
                      }
                    },
                    required: ["name", "nodes"]
                  }
                }
              },
              required: ["summary", "screens"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Frame UI generation failed.")
        });
      }
      return;
    }
    if (action === "frame-copy-polish") {
      const mode = req.body?.mode === "stress-de" || req.body?.mode === "concise" ? req.body.mode : "realistic";
      const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 60) : [];
      if (nodes.length === 0) {
        res.status(400).json({ ok: false, error: "Artboard nodes are required." });
        return;
      }
      try {
        const modePrompt = mode === "stress-de" ? "Translate and expand all UI labels/sublabels into realistic German product copy (30% longer) to stress-test layout truncation." : mode === "concise" ? "Tighten all UI labels and sublabels to crisp, high-clarity microcopy." : "Replace placeholder copy with realistic, cohesive B2B SaaS product content matching the screen context.";
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You are a Senior UX Writer updating UI component labels while keeping exact node IDs unchanged.",
          input: `${modePrompt}

Nodes:
${JSON.stringify(nodes)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                updates: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      label: { type: "string" },
                      sublabel: { type: "string" }
                    },
                    required: ["id", "label"]
                  }
                }
              },
              required: ["updates"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini UX copy rewrite failed.")
        });
      }
      return;
    }
    if (action === "frame-copilot-edit") {
      const targetArtboardId = typeof req.body?.targetArtboardId === "string" ? req.body.targetArtboardId : "";
      const selectedNodeId = typeof req.body?.selectedNodeId === "string" ? req.body.selectedNodeId : "";
      const artboardsSummary = Array.isArray(req.body?.artboards) ? req.body.artboards.slice(0, 8) : [];
      const workspaceContext = typeof req.body?.workspaceContext === "string" ? req.body.workspaceContext.slice(0, 1500) : "";
      const designSystemContext = typeof req.body?.designSystemContext === "string" ? req.body.designSystemContext.slice(0, 2400) : "";
      if (!prompt) {
        res.status(400).json({ ok: false, error: "Enter a design edit instruction." });
        return;
      }
      try {
        const ctxNote = workspaceContext ? `
Workspace context:
${workspaceContext}
` : "";
        const dsNote = designSystemContext ? `
Active DESIGN.md contract (match palette, typography, radius, and component style):
${designSystemContext}
` : "";
        const nodeTypeEnum = [
          "navbar",
          "hero",
          "button",
          "input",
          "card",
          "metric",
          "list",
          "tabs",
          "avatar",
          "modal",
          "sidebar",
          "table",
          "toast",
          "tabbar",
          "icon",
          "container",
          "custom_html"
        ];
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: 'You are an AI-Native Product Design Copilot emitting a minimal, non-destructive JSON patch for Calque Frame. Never delete unrelated nodes. Use type="custom_html" with clean semantic HTML/SVG and CSS variables (var(--frame-surface), var(--frame-surface-alt), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text)) whenever the user asks for bespoke widgets (pricing cards, charts, steppers, skeletons, date pickers, KPI grids). Never include <script> tags or inline on*= event handlers.',
          input: `Instruction: "${prompt}"
Target artboard: "${targetArtboardId}"
Selected node: "${selectedNodeId || "none"}"${ctxNote}${dsNote}
Current artboards:
${JSON.stringify(artboardsSummary).slice(0, 9e3)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                targetArtboardId: { type: "string" },
                addNodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string", enum: nodeTypeEnum },
                      label: { type: "string" },
                      sublabel: { type: "string" },
                      variant: { type: "string", enum: ["primary", "secondary", "surface", "pastel"] },
                      height: { type: "number" },
                      customHtml: { type: "string" },
                      aiPrompt: { type: "string" },
                      items: { type: "array", items: { type: "string" } }
                    },
                    required: ["type", "label"]
                  }
                },
                updateNodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      type: { type: "string", enum: nodeTypeEnum },
                      label: { type: "string" },
                      sublabel: { type: "string" },
                      variant: { type: "string", enum: ["primary", "secondary", "surface", "pastel"] },
                      height: { type: "number" },
                      customHtml: { type: "string" },
                      aiPrompt: { type: "string" },
                      items: { type: "array", items: { type: "string" } }
                    },
                    required: ["id"]
                  }
                },
                removeNodeIds: { type: "array", items: { type: "string" } },
                addArtboards: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      nodes: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            type: { type: "string", enum: nodeTypeEnum },
                            label: { type: "string" },
                            sublabel: { type: "string" },
                            variant: { type: "string", enum: ["primary", "secondary", "surface", "pastel"] },
                            height: { type: "number" },
                            customHtml: { type: "string" },
                            items: { type: "array", items: { type: "string" } }
                          },
                          required: ["type", "label"]
                        }
                      }
                    },
                    required: ["name", "nodes"]
                  }
                }
              },
              required: ["summary"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Frame copilot failed.")
        });
      }
      return;
    }
    if (action === "frame-generate-tokens") {
      if (!prompt) {
        res.status(400).json({ ok: false, error: "Describe a brand style or paste hex colors." });
        return;
      }
      try {
        const paletteSchema = {
          type: "object",
          properties: {
            surface: { type: "string" },
            surfaceAlt: { type: "string" },
            textPrimary: { type: "string" },
            textMuted: { type: "string" },
            border: { type: "string" },
            accent: { type: "string" },
            accentText: { type: "string" }
          },
          required: ["surface", "surfaceAlt", "textPrimary", "textMuted", "border", "accent", "accentText"]
        };
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You are a Design Systems Architect. Synthesize accessible WCAG AA-compliant 6-digit hex color token palettes for light, dark, high-contrast, and warm-editorial modes matching the brand brief.",
          input: `Synthesize complete design tokens for brand direction: "${prompt}"`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                radiusScale: { type: "number", enum: [4, 10, 16] },
                accentSwatch: { type: "string" },
                modes: {
                  type: "object",
                  properties: {
                    light: paletteSchema,
                    dark: paletteSchema,
                    "high-contrast": paletteSchema,
                    "warm-editorial": paletteSchema
                  },
                  required: ["light", "dark", "high-contrast", "warm-editorial"]
                }
              },
              required: ["summary", "radiusScale", "modes"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini token synthesizer failed.")
        });
      }
      return;
    }
    if (action === "frame-extract-reference") {
      const imageDataUrl = typeof req.body?.imageDataUrl === "string" && req.body.imageDataUrl.startsWith("data:image/") ? req.body.imageDataUrl.slice(0, 6e6) : "";
      if (!imageDataUrl && !prompt) {
        res.status(400).json({
          ok: false,
          error: "Attach a reference UI screenshot or describe the visual direction to extract."
        });
        return;
      }
      try {
        const paletteSchema = {
          type: "object",
          properties: {
            surface: { type: "string" },
            surfaceAlt: { type: "string" },
            textPrimary: { type: "string" },
            textMuted: { type: "string" },
            border: { type: "string" },
            accent: { type: "string" },
            accentText: { type: "string" }
          },
          required: ["surface", "surfaceAlt", "textPrimary", "textMuted", "border", "accent", "accentText"]
        };
        const instructionText = `Analyze this visual UI reference${prompt ? ` (notes: "${prompt}")` : ""} and extract a Google Stitch-style DESIGN.md system:
1. Summary of the visual tone and layout rhythm.
2. Corner radius scale (4 = sharp precision, 10 = balanced SaaS, 16 = soft rounded).
3. Density (compact, balanced, spacious).
4. Font display & body family recommendations (real web-safe / Google font names).
5. 3 to 5 concise design principles.
6. Accessible WCAG AA 6-digit hex palettes for light, dark, high-contrast, and warm-editorial modes derived from the reference colors.
7. An optional starter screen blueprint inspired by the reference structure (6 to 8 nodes, no script tags).`;
        const inputPayload = imageDataUrl ? (() => {
          const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (!match) return instructionText;
          return [
            { type: "text", text: instructionText },
            { type: "image", mime_type: match[1], data: match[2] }
          ];
        })() : instructionText;
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: "You are a Staff Design Systems Architect extracting structured DESIGN.md tokens, typography, density, and starter layouts from UI reference screenshots. Use strict 6-digit hex codes and ensure WCAG AA readability.",
          input: inputPayload,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                radiusScale: { type: "number", enum: [4, 10, 16] },
                density: { type: "string", enum: ["compact", "balanced", "spacious"] },
                fontDisplay: { type: "string" },
                fontBody: { type: "string" },
                principles: { type: "array", items: { type: "string" } },
                modes: {
                  type: "object",
                  properties: {
                    light: paletteSchema,
                    dark: paletteSchema,
                    "high-contrast": paletteSchema,
                    "warm-editorial": paletteSchema
                  },
                  required: ["light", "dark", "high-contrast", "warm-editorial"]
                },
                screen: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    nodes: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          type: {
                            type: "string",
                            enum: [
                              "navbar",
                              "hero",
                              "button",
                              "input",
                              "card",
                              "metric",
                              "list",
                              "tabs",
                              "avatar",
                              "modal",
                              "sidebar",
                              "table",
                              "toast",
                              "tabbar",
                              "icon",
                              "container",
                              "custom_html"
                            ]
                          },
                          label: { type: "string" },
                          sublabel: { type: "string" },
                          variant: { type: "string", enum: ["primary", "secondary", "surface", "pastel"] },
                          height: { type: "number" },
                          items: { type: "array", items: { type: "string" } }
                        },
                        required: ["type", "label", "variant"]
                      }
                    }
                  },
                  required: ["name", "nodes"]
                }
              },
              required: ["summary", "radiusScale", "density", "fontDisplay", "fontBody", "principles", "modes"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini reference extraction failed.")
        });
      }
      return;
    }
    if (action === "frame-explore-variants") {
      const artboardSummary = req.body?.artboard || null;
      const designSystemContext = typeof req.body?.designSystemContext === "string" ? req.body.designSystemContext.slice(0, 2400) : "";
      if (!artboardSummary && !prompt) {
        res.status(400).json({ ok: false, error: "Select an artboard or describe the screen to explore." });
        return;
      }
      try {
        const dsNote = designSystemContext ? `
Active DESIGN.md contract:
${designSystemContext}
` : "";
        const nodeTypeEnum = [
          "navbar",
          "hero",
          "button",
          "input",
          "card",
          "metric",
          "list",
          "tabs",
          "avatar",
          "modal",
          "sidebar",
          "table",
          "toast",
          "tabbar",
          "icon",
          "container",
          "custom_html"
        ];
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: 'You are a Principal Product Designer exploring 3 genuinely distinct layout directions side by side (e.g., "Minimal Precision", "Compact Enterprise", "Editorial Split"). Return crisp, token-bound UI nodes with zero script tags.',
          input: `Explore 3 distinct visual/structural variants for this screen.${prompt ? `
Direction notes: "${prompt}"` : ""}${dsNote}
Source artboard:
${JSON.stringify(artboardSummary || {}).slice(0, 6e3)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                variants: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      rationale: { type: "string" },
                      nodes: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            type: { type: "string", enum: nodeTypeEnum },
                            label: { type: "string" },
                            sublabel: { type: "string" },
                            variant: { type: "string", enum: ["primary", "secondary", "surface", "pastel"] },
                            height: { type: "number" },
                            customHtml: { type: "string" },
                            items: { type: "array", items: { type: "string" } }
                          },
                          required: ["type", "label", "variant"]
                        }
                      }
                    },
                    required: ["name", "rationale", "nodes"]
                  }
                }
              },
              required: ["summary", "variants"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini variant exploration failed.")
        });
      }
      return;
    }
    if (action === "frame-regen-node") {
      const node = req.body?.node || null;
      const designSystemContext = typeof req.body?.designSystemContext === "string" ? req.body.designSystemContext.slice(0, 2400) : "";
      if (!node) {
        res.status(400).json({ ok: false, error: "Select a component node to regenerate." });
        return;
      }
      try {
        const dsNote = designSystemContext ? `
Active DESIGN.md contract:
${designSystemContext}
` : "";
        const nodeTypeEnum = [
          "navbar",
          "hero",
          "button",
          "input",
          "card",
          "metric",
          "list",
          "tabs",
          "avatar",
          "modal",
          "sidebar",
          "table",
          "toast",
          "tabbar",
          "icon",
          "container",
          "custom_html"
        ];
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You are a Senior UI Designer proposing 3 focused replacement alternatives for a single UI component node. Keep sizing realistic and use semantic CSS variables (var(--frame-surface), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text)) if outputting custom_html. Never emit scripts.",
          input: `Selected node:
${JSON.stringify(node).slice(0, 3e3)}
Instruction: "${prompt || "Propose 3 sharper, higher-craft alternatives keeping the same purpose."}"${dsNote}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                alternatives: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      rationale: { type: "string" },
                      type: { type: "string", enum: nodeTypeEnum },
                      label: { type: "string" },
                      sublabel: { type: "string" },
                      variant: { type: "string", enum: ["primary", "secondary", "surface", "pastel"] },
                      height: { type: "number" },
                      customHtml: { type: "string" },
                      items: { type: "array", items: { type: "string" } }
                    },
                    required: ["title", "type", "label", "variant"]
                  }
                }
              },
              required: ["summary", "alternatives"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini component redo failed.")
        });
      }
      return;
    }
    if (action === "flow-generate-bpmn") {
      const imageDataUrl = typeof req.body?.imageDataUrl === "string" && req.body.imageDataUrl.startsWith("data:image/") ? req.body.imageDataUrl.slice(0, 6e6) : "";
      if (!prompt && !imageDataUrl) {
        res.status(400).json({
          ok: false,
          error: "Provide a process description, SOP text, CSV steps, or upload a whiteboard photo."
        });
        return;
      }
      try {
        const textInstruction = `Synthesize a complete, AI-native, valid multi-lane BPMN 2.0 process workflow for: "${prompt || "Uploaded process whiteboard diagram"}".
Return 2 to 4 actor swimlanes (include an 'AI Automation Agent' lane when steps can be automated!), 6 to 11 BPMN steps (starting with 'start', ending with 'end' and optionally 'end_error', using 'user_task', 'service_task', 'script_task', 'business_rule_task', 'xor_gateway', 'and_gateway', 'or_gateway', 'timer_event', 'boundary_sla_event', 'call_subprocess').
Populate aiConfig for steps where AI agents run autonomously ('autonomous'), draft recommendations ('copilot'), or require human sign-off ('human_gate').
Populate regulationTag, controlId, slaMinutes, itSystem, and 1 starter DMN decision table (dmnTables) if the workflow has a decision/gateway step. Probability-balance outgoing gateway edges to 100%.`;
        const inputPayload = imageDataUrl ? (() => {
          const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (!match) return textInstruction;
          return [
            { type: "text", text: textInstruction },
            { type: "image", mime_type: match[1], data: match[2] }
          ];
        })() : textInstruction;
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: "You are a Principal AI-Native Process Architect generating complete BPMN 2.0 + AI agent + DMN workflows where AI executes repetitive steps and humans approve high-risk gates. Always return strictly valid JSON matching the schema.",
          input: inputPayload,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                summary: { type: "string" },
                lanes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      tempId: { type: "string" },
                      name: { type: "string" },
                      role: { type: "string" }
                    },
                    required: ["tempId", "name", "role"]
                  }
                },
                nodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      tempId: { type: "string" },
                      laneTempId: { type: "string" },
                      type: {
                        type: "string",
                        enum: [
                          "start",
                          "user_task",
                          "service_task",
                          "script_task",
                          "business_rule_task",
                          "task",
                          "xor_gateway",
                          "and_gateway",
                          "or_gateway",
                          "timer_event",
                          "boundary_sla_event",
                          "call_subprocess",
                          "end",
                          "end_error"
                        ]
                      },
                      label: { type: "string" },
                      description: { type: "string" },
                      durationMinutes: { type: "number" },
                      costAmount: { type: "number" },
                      slaMinutes: { type: "number" },
                      itSystem: { type: "string" },
                      riskLevel: { type: "string", enum: ["none", "low", "medium", "high"] },
                      regulationTag: {
                        type: "string",
                        enum: ["none", "SOX", "SOC2", "GDPR", "HIPAA", "ISO9001"]
                      },
                      controlId: { type: "string" },
                      auditEvidence: { type: "string" },
                      aiConfig: {
                        type: "object",
                        properties: {
                          mode: { type: "string", enum: ["autonomous", "copilot", "human_gate"] },
                          model: { type: "string" },
                          prompt: { type: "string" },
                          tools: { type: "array", items: { type: "string" } },
                          confidenceThresholdPct: { type: "number" },
                          fallbackLabel: { type: "string" }
                        },
                        required: ["mode"]
                      }
                    },
                    required: [
                      "tempId",
                      "laneTempId",
                      "type",
                      "label",
                      "description",
                      "durationMinutes",
                      "costAmount"
                    ]
                  }
                },
                edges: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      sourceTempId: { type: "string" },
                      targetTempId: { type: "string" },
                      conditionLabel: { type: "string" },
                      probabilityPct: { type: "number" },
                      isFallback: { type: "boolean" }
                    },
                    required: ["sourceTempId", "targetTempId", "probabilityPct"]
                  }
                },
                dmnTables: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      linkedNodeTempId: { type: "string" },
                      hitPolicy: { type: "string", enum: ["FIRST", "UNIQUE", "COLLECT"] },
                      inputs: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            name: { type: "string" },
                            type: { type: "string", enum: ["number", "string", "boolean"] }
                          },
                          required: ["name", "type"]
                        }
                      },
                      outputs: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: { name: { type: "string" } },
                          required: ["name"]
                        }
                      },
                      rules: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            inputExprs: { type: "array", items: { type: "string" } },
                            outputValues: { type: "array", items: { type: "string" } },
                            annotation: { type: "string" }
                          },
                          required: ["inputExprs", "outputValues"]
                        }
                      }
                    },
                    required: ["name", "inputs", "outputs", "rules"]
                  }
                }
              },
              required: ["title", "summary", "lanes", "nodes", "edges"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini BPMN generation failed.")
        });
      }
      return;
    }
    if (action === "flow-copilot-edit") {
      const instruction = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 2e3) : "";
      const currentState = req.body?.flowState || {};
      const selectedNodeId = typeof req.body?.selectedNodeId === "string" ? req.body.selectedNodeId : "";
      if (!instruction) {
        res.status(400).json({ ok: false, error: "Enter an instruction for the Flow AI copilot." });
        return;
      }
      try {
        const compactGraph = {
          selectedNodeId: selectedNodeId || void 0,
          lanes: Array.isArray(currentState.lanes) ? currentState.lanes.slice(0, 12).map((l) => ({
            id: l.id,
            name: l.name,
            role: l.role
          })) : [],
          nodes: Array.isArray(currentState.nodes) ? currentState.nodes.slice(0, 40).map((n) => ({
            id: n.id,
            laneId: n.laneId,
            type: n.type,
            label: n.label,
            description: typeof n.description === "string" ? n.description.slice(0, 140) : "",
            durationMinutes: n.durationMinutes,
            costAmount: n.costAmount,
            slaMinutes: n.slaMinutes,
            automated: n.automated,
            itSystem: n.itSystem,
            regulationTag: n.regulationTag,
            aiConfig: n.aiConfig
          })) : [],
          edges: Array.isArray(currentState.edges) ? currentState.edges.slice(0, 60).map((e) => ({
            id: e.id,
            sourceId: e.sourceId,
            targetId: e.targetId,
            conditionLabel: e.conditionLabel,
            probabilityPct: e.probabilityPct
          })) : []
        };
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: 'You are an AI-Native BPMN Process Editor. Apply the user request as a minimal, non-destructive JSON patch against the existing lanes, nodes, and edges. Reuse existing lane IDs and node IDs whenever possible. Use tempId/laneTempId/sourceTempId/targetTempId only for newly created lanes/nodes. Set aiConfig on steps handled autonomously by AI ("autonomous"), assisted by AI ("copilot"), or requiring human approval ("human_gate"). Return strictly valid JSON matching the schema.',
          input: `Current Process Graph:
${JSON.stringify(compactGraph)}

User Edit Request:
"${instruction}"`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                addLanes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      tempId: { type: "string" },
                      name: { type: "string" },
                      role: { type: "string" }
                    },
                    required: ["tempId", "name", "role"]
                  }
                },
                addNodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      tempId: { type: "string" },
                      laneId: { type: "string" },
                      laneTempId: { type: "string" },
                      type: {
                        type: "string",
                        enum: [
                          "start",
                          "task",
                          "user_task",
                          "service_task",
                          "script_task",
                          "business_rule_task",
                          "xor_gateway",
                          "and_gateway",
                          "or_gateway",
                          "timer_event",
                          "boundary_sla_event",
                          "call_subprocess",
                          "end",
                          "end_error"
                        ]
                      },
                      label: { type: "string" },
                      description: { type: "string" },
                      durationMinutes: { type: "number" },
                      costAmount: { type: "number" },
                      slaMinutes: { type: "number" },
                      itSystem: { type: "string" },
                      riskLevel: { type: "string", enum: ["none", "low", "medium", "high"] },
                      regulationTag: {
                        type: "string",
                        enum: ["none", "SOX", "SOC2", "GDPR", "HIPAA", "ISO9001"]
                      },
                      controlId: { type: "string" },
                      auditEvidence: { type: "string" },
                      webhookUrl: { type: "string" },
                      aiConfig: {
                        type: "object",
                        properties: {
                          mode: { type: "string", enum: ["autonomous", "copilot", "human_gate"] },
                          model: { type: "string" },
                          prompt: { type: "string" },
                          tools: { type: "array", items: { type: "string" } },
                          confidenceThresholdPct: { type: "number" },
                          fallbackLabel: { type: "string" }
                        },
                        required: ["mode"]
                      }
                    },
                    required: ["tempId", "type", "label"]
                  }
                },
                updateNodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      label: { type: "string" },
                      description: { type: "string" },
                      type: { type: "string" },
                      laneId: { type: "string" },
                      durationMinutes: { type: "number" },
                      costAmount: { type: "number" },
                      slaMinutes: { type: "number" },
                      automated: { type: "boolean" },
                      itSystem: { type: "string" },
                      riskLevel: { type: "string", enum: ["none", "low", "medium", "high"] },
                      regulationTag: {
                        type: "string",
                        enum: ["none", "SOX", "SOC2", "GDPR", "HIPAA", "ISO9001"]
                      },
                      controlId: { type: "string" },
                      auditEvidence: { type: "string" },
                      stepGuideCaption: { type: "string" },
                      webhookUrl: { type: "string" },
                      aiConfig: {
                        type: "object",
                        properties: {
                          mode: { type: "string", enum: ["autonomous", "copilot", "human_gate"] },
                          model: { type: "string" },
                          prompt: { type: "string" },
                          tools: { type: "array", items: { type: "string" } },
                          confidenceThresholdPct: { type: "number" },
                          fallbackLabel: { type: "string" }
                        },
                        required: ["mode"]
                      }
                    },
                    required: ["id"]
                  }
                },
                removeNodeIds: { type: "array", items: { type: "string" } },
                addEdges: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      sourceId: { type: "string" },
                      sourceTempId: { type: "string" },
                      targetId: { type: "string" },
                      targetTempId: { type: "string" },
                      conditionLabel: { type: "string" },
                      probabilityPct: { type: "number" },
                      isFallback: { type: "boolean" },
                      edgeKind: { type: "string", enum: ["sequence", "message"] }
                    }
                  }
                },
                removeEdgeIds: { type: "array", items: { type: "string" } },
                addDmnTables: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      linkedNodeId: { type: "string" },
                      linkedNodeTempId: { type: "string" },
                      hitPolicy: { type: "string", enum: ["FIRST", "UNIQUE", "COLLECT"] },
                      inputs: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            name: { type: "string" },
                            type: { type: "string", enum: ["number", "string", "boolean"] }
                          },
                          required: ["name", "type"]
                        }
                      },
                      outputs: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: { name: { type: "string" } },
                          required: ["name"]
                        }
                      },
                      rules: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            inputExprs: { type: "array", items: { type: "string" } },
                            outputValues: { type: "array", items: { type: "string" } },
                            annotation: { type: "string" }
                          },
                          required: ["inputExprs", "outputValues"]
                        }
                      }
                    },
                    required: ["name", "inputs", "outputs", "rules"]
                  }
                }
              },
              required: ["summary"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Flow copilot edit failed.")
        });
      }
      return;
    }
    if (action === "flow-generate-dmn") {
      const desc = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 1500) : "";
      const linkedNode = req.body?.linkedNode || null;
      if (!desc && !linkedNode) {
        res.status(400).json({ ok: false, error: "Describe the decision policy or link a gateway step." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: 'You are a DMN 1.3 Decision Architect. Generate crisp, conflict-free decision rules using standard expressions (>= 10000, < 500, == "Enterprise", *, true, false). Always include a final catch-all fallback row with "*" inputs so every case routes safely.',
          input: `Decision Goal: "${desc || "Business routing policy"}"
Linked Node: ${JSON.stringify(linkedNode)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                name: { type: "string" },
                hitPolicy: { type: "string", enum: ["FIRST", "UNIQUE", "COLLECT"] },
                inputs: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      type: { type: "string", enum: ["number", "string", "boolean"] }
                    },
                    required: ["name", "type"]
                  }
                },
                outputs: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: { name: { type: "string" } },
                    required: ["name"]
                  }
                },
                rules: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      inputExprs: { type: "array", items: { type: "string" } },
                      outputValues: { type: "array", items: { type: "string" } },
                      annotation: { type: "string" }
                    },
                    required: ["inputExprs", "outputValues"]
                  }
                }
              },
              required: ["name", "hitPolicy", "inputs", "outputs", "rules"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini DMN generation failed.")
        });
      }
      return;
    }
    if (action === "flow-autopilot-fill") {
      const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 30) : [];
      const processTitle = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 120) : "Process";
      if (nodes.length === 0) {
        res.status(400).json({ ok: false, error: "Add at least one step before running AI autopilot enrichment." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: "You are an AI Operations & Compliance Architect. Enrich every process step with concise SOP execution instructions, realistic stepGuideCaption, itSystem, riskLevel, regulationTag, controlId, auditEvidence, slaMinutes, and aiConfig (autonomous / copilot / human_gate). Preserve every exact node id.",
          input: `Process: "${processTitle}"
Steps:
${JSON.stringify(nodes)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                updateNodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      description: { type: "string" },
                      stepGuideCaption: { type: "string" },
                      itSystem: { type: "string" },
                      slaMinutes: { type: "number" },
                      riskLevel: { type: "string", enum: ["none", "low", "medium", "high"] },
                      regulationTag: {
                        type: "string",
                        enum: ["none", "SOX", "SOC2", "GDPR", "HIPAA", "ISO9001"]
                      },
                      controlId: { type: "string" },
                      auditEvidence: { type: "string" },
                      aiConfig: {
                        type: "object",
                        properties: {
                          mode: { type: "string", enum: ["autonomous", "copilot", "human_gate"] },
                          model: { type: "string" },
                          prompt: { type: "string" },
                          confidenceThresholdPct: { type: "number" }
                        },
                        required: ["mode"]
                      }
                    },
                    required: ["id", "description"]
                  }
                }
              },
              required: ["summary", "updateNodes"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini autopilot enrichment failed.")
        });
      }
      return;
    }
    if (action === "flow-ai-optimize") {
      const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 24) : [];
      const edges = Array.isArray(req.body?.edges) ? req.body.edges.slice(0, 36) : [];
      const p90Minutes = Number(req.body?.p90Minutes) || 0;
      if (nodes.length === 0) {
        res.status(400).json({ ok: false, error: "Process nodes are required for optimization." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You are a Lean Six Sigma & Process Automation Architect. Inspect the BPMN nodes and recommend 2 to 4 concrete optimizations using only valid existing nodeIds and actionType values (automate, trim_sla, add_dmn, parallelize).",
          input: `Process Nodes (Current P90 Lead Time: ${p90Minutes} min):
${JSON.stringify(nodes)}
Edges:
${JSON.stringify(edges)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                suggestions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      nodeId: { type: "string" },
                      title: { type: "string" },
                      impactLabel: { type: "string" },
                      actionType: {
                        type: "string",
                        enum: ["automate", "trim_sla", "add_dmn", "parallelize"]
                      }
                    },
                    required: ["id", "nodeId", "title", "impactLabel", "actionType"]
                  }
                }
              },
              required: ["summary", "suggestions"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini process optimization failed.")
        });
      }
      return;
    }
    if (action === "atlas-expand-branch") {
      const nodeTitle = typeof req.body?.nodeTitle === "string" ? req.body.nodeTitle.trim().slice(0, 200) : "";
      const nodeNotes = typeof req.body?.nodeNotes === "string" ? req.body.nodeNotes.trim().slice(0, 1500) : "";
      const mode = req.body?.mode === "red_team" || req.body?.mode === "pros_cons" || req.body?.mode === "synthesize" ? req.body.mode : "sub_ideas";
      const contextSiblings = Array.isArray(req.body?.siblings) ? req.body.siblings.slice(0, 12).map((s) => String(s)) : [];
      const rootTitle = typeof req.body?.rootTitle === "string" ? req.body.rootTitle.trim().slice(0, 160) : "";
      if (!nodeTitle) {
        res.status(400).json({ ok: false, error: "A selected node title is required." });
        return;
      }
      const modeInstruction = mode === "red_team" ? "Play the role of a skeptical Principal Reviewer red-teaming this branch. Generate 3 sharp failure modes, edge cases, or hidden assumptions as child topics plus 2 realistic cons/risks on the parent branch." : mode === "pros_cons" ? "Analyze strategic trade-offs for this branch. Return 3 concrete child validation/mitigation steps plus 3 strong pros and 3 honest cons for the parent node." : mode === "synthesize" ? "Synthesize an executive strategy brief for this subtree in summary (clean Markdown paragraphs), plus 2 recommended follow-up child deliverables." : "Brainstorm 3 high-signal, non-overlapping child sub-branches (distinct from existing siblings) with crisp notes, owners, and P1\u2013P3 priorities.";
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You are a Principal Strategy & Knowledge Architect expanding a structured mind map node. Return concise, non-generic, high-signal concepts using only P1, P2, P3, P4, or P5 priorities.",
          input: `Map Root: ${rootTitle || "Knowledge Atlas"}
Target Branch: ${nodeTitle}
Existing Notes: ${nodeNotes || "(none)"}
Existing Siblings: ${contextSiblings.join(", ") || "(none)"}
Task: ${modeInstruction}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                children: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      notes: { type: "string" },
                      owner: { type: "string" },
                      priority: { type: "string", enum: ["P1", "P2", "P3", "P4", "P5"] },
                      pros: { type: "array", items: { type: "string" } },
                      cons: { type: "array", items: { type: "string" } }
                    },
                    required: ["title", "notes", "priority"]
                  }
                },
                parentPros: { type: "array", items: { type: "string" } },
                parentCons: { type: "array", items: { type: "string" } }
              },
              required: ["summary", "children"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Atlas branch assist failed.")
        });
      }
      return;
    }
    if (action === "atlas-extract-from-doc") {
      const docText = typeof req.body?.docText === "string" ? req.body.docText.trim().slice(0, 12e3) : prompt;
      if (!docText) {
        res.status(400).json({
          ok: false,
          error: "Paste meeting notes, an article, or a PRD document to extract into an Atlas."
        });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: "You are a Knowledge Synthesis Architect converting raw notes, PRDs, or transcripts into a crisp multi-level mind map tree with verbatim key quote excerpts.",
          input: `Extract a clean 2-level Knowledge Atlas (rootTitle, executive summary, 3 to 6 top-level theme branches each with a verbatim short quote from the source and 2 to 4 child concepts) from the following text:

${docText}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                rootTitle: { type: "string" },
                summary: { type: "string" },
                branches: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      owner: { type: "string" },
                      priority: { type: "string", enum: ["P1", "P2", "P3", "P4", "P5"] },
                      notes: { type: "string" },
                      quote: { type: "string" },
                      sourceTitle: { type: "string" },
                      children: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            title: { type: "string" },
                            notes: { type: "string" },
                            priority: { type: "string", enum: ["P1", "P2", "P3", "P4", "P5"] }
                          },
                          required: ["title", "notes"]
                        }
                      }
                    },
                    required: ["title", "notes", "children"]
                  }
                }
              },
              required: ["rootTitle", "summary", "branches"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini document-to-Atlas extraction failed.")
        });
      }
      return;
    }
    if (action === "atlas-copilot-edit") {
      const instruction = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 1200) : "";
      const ragIndex = typeof req.body?.ragIndex === "string" ? req.body.ragIndex.slice(0, 12e3) : "";
      const workspaceContext = typeof req.body?.workspaceContext === "string" ? req.body.workspaceContext.slice(0, 2400) : "";
      const selectedNodeId = typeof req.body?.selectedNodeId === "string" ? req.body.selectedNodeId : "";
      const rootId = typeof req.body?.rootId === "string" ? req.body.rootId : "";
      if (!instruction) {
        res.status(400).json({ ok: false, error: "Provide an instruction for the Atlas AI Copilot." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: "You are a Principal Strategy, Knowledge & SRE Topology Copilot editing a structured Calque Atlas graph. Return a minimal, high-signal JSON patch using existing node IDs for updateNodes/removeNodeIds/addRelations/parentId. Never delete the rootId. Use only enum values for status/priority/serviceTier/cloudProvider/healthStatus. When breaking circular dependencies, propose an Async Event Bus or facade node and clear relation arcs. When filling SRE specs, supply realistic target onCall handles, monthlyCostUsd estimates, and concise slaMetric strings.",
          input: `Root Node ID: ${rootId || "(unknown)"}
Selected Node ID: ${selectedNodeId || "(none)"}

Current Atlas Nodes:
${ragIndex || "(empty)"}

Cross-Studio Workspace Context:
${workspaceContext || "(none)"}

User Instruction:
${instruction}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                addNodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      parentId: { type: "string" },
                      title: { type: "string" },
                      owner: { type: "string" },
                      priority: { type: "string", enum: ["P1", "P2", "P3", "P4", "P5"] },
                      status: { type: "string", enum: ["exploring", "aligned", "decided", "parked"] },
                      notesMarkdown: { type: "string" },
                      tags: { type: "array", items: { type: "string" } },
                      pros: { type: "array", items: { type: "string" } },
                      cons: { type: "array", items: { type: "string" } },
                      serviceTier: { type: "string", enum: ["Tier-1", "Tier-2", "Tier-3"] },
                      cloudProvider: { type: "string", enum: ["aws", "gcp", "on-prem"] },
                      monthlyCostUsd: { type: "number" },
                      onCall: { type: "string" }
                    },
                    required: ["title"]
                  }
                },
                updateNodes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      title: { type: "string" },
                      owner: { type: "string" },
                      priority: { type: "string", enum: ["P1", "P2", "P3", "P4", "P5"] },
                      status: { type: "string", enum: ["exploring", "aligned", "decided", "parked"] },
                      notesMarkdown: { type: "string" },
                      tags: { type: "array", items: { type: "string" } },
                      pros: { type: "array", items: { type: "string" } },
                      cons: { type: "array", items: { type: "string" } },
                      serviceTier: { type: "string", enum: ["Tier-1", "Tier-2", "Tier-3"] },
                      cloudProvider: { type: "string", enum: ["aws", "gcp", "on-prem"] },
                      healthStatus: { type: "string", enum: ["healthy", "degraded", "outage"] },
                      monthlyCostUsd: { type: "number" },
                      onCall: { type: "string" },
                      slaMetric: { type: "string" }
                    },
                    required: ["id"]
                  }
                },
                removeNodeIds: { type: "array", items: { type: "string" } },
                addRelations: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      fromId: { type: "string" },
                      toId: { type: "string" },
                      label: { type: "string" }
                    },
                    required: ["fromId", "toId", "label"]
                  }
                }
              },
              required: ["summary"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Atlas copilot edit failed.")
        });
      }
      return;
    }
    if (action === "atlas-qa") {
      const question = typeof req.body?.question === "string" ? req.body.question.trim().slice(0, 800) : "";
      const ragIndex = typeof req.body?.ragIndex === "string" ? req.body.ragIndex.slice(0, 14e3) : "";
      const workspaceContext = typeof req.body?.workspaceContext === "string" ? req.body.workspaceContext.slice(0, 2400) : "";
      if (!question) {
        res.status(400).json({ ok: false, error: "Ask a question about this Atlas knowledge base." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You answer questions strictly grounded in the provided Calque Atlas knowledge index and cross-studio workspace context. Cite exact nodeIds from the index in citations (with short verbatim or faithful snippet). If information is missing from the map, say so clearly and suggest what node to add.",
          input: `Knowledge Base Index:
${ragIndex || "(empty)"}

Workspace Context:
${workspaceContext || "(none)"}

Question:
${question}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                answer: { type: "string" },
                citations: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      nodeId: { type: "string" },
                      title: { type: "string" },
                      snippet: { type: "string" }
                    },
                    required: ["nodeId", "title", "snippet"]
                  }
                },
                followUpQuestions: { type: "array", items: { type: "string" } }
              },
              required: ["answer", "citations"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Atlas Q&A failed.")
        });
      }
      return;
    }
    if (action === "deck-storyteller") {
      const brief = typeof req.body?.brief === "string" ? req.body.brief.trim().slice(0, 8e3) : prompt;
      const deckTitle = typeof req.body?.deckTitle === "string" ? req.body.deckTitle.trim().slice(0, 140) : "Executive Presentation";
      const boards = Array.isArray(req.body?.boards) ? req.body.boards.slice(0, 8) : [];
      if (!brief && boards.length === 0) {
        res.status(400).json({
          ok: false,
          error: "Provide a narrative brief/PRD or select workspace boards to synthesize a deck."
        });
        return;
      }
      try {
        const boardContext = boards.map(
          (b) => `- id="${String(b.id || "")}" app="${String(b.appName || "")}" title="${String(
            b.title || ""
          )}" stats="${String(b.stats || "")}"`
        ).join("\n");
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: 'You are a Principal Executive Storyteller building crisp 16:9 boardroom presentations. Mix slide layouts deliberately: start with "title", include "metrics" (3 concrete KPI cards), include "chart" (with valid CSV in chartCsv like "Quarter,Target,Actual\\nQ1,40,46\\nQ2,55,64\\nQ3,70,83"), include "portal" referencing any provided board id if relevant, optionally "comparison" or "code-quote", and end with "closing". Keep headlines sharp (under 11 words) and include speakerNotes on every slide.',
          input: `Deck Title: ${deckTitle}
Author Brief / PRD:
${brief || "Synthesize an executive review from the connected workspace boards."}

Available Live Calque Boards:
${boardContext || "(none selected)"}
Return a 5 to 7 slide deck JSON matching the schema.`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                deckTitle: { type: "string" },
                slides: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      layout: {
                        type: "string",
                        enum: ["title", "split", "metrics", "chart", "portal", "comparison", "code-quote", "closing"]
                      },
                      surface: { type: "string", enum: ["paper", "cream", "ink"] },
                      kicker: { type: "string" },
                      title: { type: "string" },
                      subtitle: { type: "string" },
                      bullets: { type: "array", items: { type: "string" } },
                      metrics: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            label: { type: "string" },
                            value: { type: "string" },
                            delta: { type: "string" }
                          },
                          required: ["label", "value", "delta"]
                        }
                      },
                      portalSceneId: { type: "string" },
                      chartCsv: { type: "string" },
                      speakerNotes: { type: "string" }
                    },
                    required: ["layout", "title", "subtitle", "bullets", "speakerNotes"]
                  }
                }
              },
              required: ["deckTitle", "slides"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Deck Storyteller failed.")
        });
      }
      return;
    }
    if (action === "deck-polish-slide") {
      const mode = req.body?.mode === "metrics" || req.body?.mode === "notes" || req.body?.mode === "translate" ? req.body.mode : "tighten";
      const targetLanguage = typeof req.body?.targetLanguage === "string" ? req.body.targetLanguage.slice(0, 40) : "Spanish";
      const slide = req.body?.slide || {};
      if (typeof slide.title !== "string" || !slide.title.trim()) {
        res.status(400).json({ ok: false, error: "Active slide title is required." });
        return;
      }
      const modeInstruction = mode === "metrics" ? "Convert the key idea of this slide into 3 crisp, quantifiable KPI metric cards (label, value, delta) plus a punchy headline." : mode === "notes" ? "Draft clear, natural 45-second executive presenter speaking notes with an opening hook, key transition, and anticipated Q&A point\u2014keeping headline and bullets intact." : mode === "translate" ? `Translate the slide title, subtitle, bullets, and speakerNotes cleanly into natural business ${targetLanguage}.` : "Tighten this slide for executive back-row legibility: crisp 6\u20139 word headline, 1-sentence subtitle, and at most 3 scannable bullets under 12 words each.";
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "You are an Executive Presentation Editor polishing one 16:9 slide for high clarity and back-row scannability.",
          input: `Slide Layout: ${String(slide.layout || "split")}
Title: ${String(slide.title)}
Subtitle: ${String(
            slide.subtitle || ""
          )}
Bullets: ${JSON.stringify(slide.bullets || [])}
Speaker Notes: ${String(
            slide.speakerNotes || ""
          )}
Task: ${modeInstruction}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                subtitle: { type: "string" },
                bullets: { type: "array", items: { type: "string" } },
                metrics: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      label: { type: "string" },
                      value: { type: "string" },
                      delta: { type: "string" }
                    },
                    required: ["label", "value", "delta"]
                  }
                },
                speakerNotes: { type: "string" }
              },
              required: ["title", "subtitle", "bullets", "speakerNotes"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini slide polish failed.")
        });
      }
      return;
    }
    if (action === "deck-copilot-edit") {
      const instruction = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 1200) : "";
      const deckSummary = typeof req.body?.deckSummary === "string" ? req.body.deckSummary.slice(0, 8e3) : "";
      const workspaceMetrics = typeof req.body?.workspaceMetrics === "string" ? req.body.workspaceMetrics.slice(0, 2400) : "";
      const activeSlideId = typeof req.body?.activeSlideId === "string" ? req.body.activeSlideId : "";
      if (!instruction) {
        res.status(400).json({ ok: false, error: "Provide an instruction for the Deck AI Copilot." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "standard",
          system_instruction: 'You are a Principal Presentation Designer & Executive Storyteller editing a Calque Deck. Return a minimal, crisp JSON patch using existing slide IDs in updateSlides/removeSlideIds, or addSlides for new slides. Ground KPIs in the provided workspaceMetrics whenever relevant\u2014never fabricate numbers if real ones exist. Keep bullets concise (<=12 words each) and headlines punchy (<=10 words). When asked for a comparison/pricing/feature matrix, include tableData { headers, rows }. When asked for a visual diagram/infographic, include a clean self-contained inline <svg viewBox="0 0 640 260" ...> in customSvg using neutral strokes (#18181b / #71717a / #4f46e5) with zero scripts or external URLs.',
          input: `Active Slide ID: ${activeSlideId || "(none)"}

Current Deck Slides:
${deckSummary || "(empty)"}

Real Workspace Metrics:
${workspaceMetrics || "(none)"}

User Instruction:
${instruction}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                updateSlides: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      layout: {
                        type: "string",
                        enum: ["title", "split", "metrics", "portal", "comparison", "chart", "word-cloud", "code-quote", "closing"]
                      },
                      surface: { type: "string", enum: ["paper", "cream", "ink"] },
                      kicker: { type: "string" },
                      title: { type: "string" },
                      subtitle: { type: "string" },
                      bullets: { type: "array", items: { type: "string" } },
                      metrics: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            label: { type: "string" },
                            value: { type: "string" },
                            delta: { type: "string" }
                          },
                          required: ["label", "value", "delta"]
                        }
                      },
                      tableData: {
                        type: "object",
                        properties: {
                          headers: { type: "array", items: { type: "string" } },
                          rows: { type: "array", items: { type: "array", items: { type: "string" } } }
                        },
                        required: ["headers", "rows"]
                      },
                      customSvg: { type: "string" },
                      speakerNotes: { type: "string" }
                    }
                  }
                },
                addSlides: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      layout: {
                        type: "string",
                        enum: ["title", "split", "metrics", "portal", "comparison", "chart", "word-cloud", "code-quote", "closing"]
                      },
                      surface: { type: "string", enum: ["paper", "cream", "ink"] },
                      kicker: { type: "string" },
                      title: { type: "string" },
                      subtitle: { type: "string" },
                      bullets: { type: "array", items: { type: "string" } },
                      metrics: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            label: { type: "string" },
                            value: { type: "string" },
                            delta: { type: "string" }
                          },
                          required: ["label", "value", "delta"]
                        }
                      },
                      tableData: {
                        type: "object",
                        properties: {
                          headers: { type: "array", items: { type: "string" } },
                          rows: { type: "array", items: { type: "array", items: { type: "string" } } }
                        },
                        required: ["headers", "rows"]
                      },
                      customSvg: { type: "string" },
                      speakerNotes: { type: "string" }
                    },
                    required: ["layout", "title"]
                  }
                },
                removeSlideIds: { type: "array", items: { type: "string" } }
              },
              required: ["summary"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini Deck copilot edit failed.")
        });
      }
      return;
    }
    if (action === "deck-auto-condense") {
      const denseSlides = Array.isArray(req.body?.slides) ? req.body.slides.slice(0, 12) : [];
      if (denseSlides.length === 0) {
        res.status(400).json({ ok: false, error: "No dense slides provided to condense." });
        return;
      }
      try {
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: "simple",
          system_instruction: "Condense each dense presentation slide for executive back-row readability: 6-9 word headline, crisp 1-sentence subtitle, max 3 bullets under 11 words each. Preserve exact meaning and numbers.",
          input: `Dense slides to condense:
${JSON.stringify(denseSlides)}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                updateSlides: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      title: { type: "string" },
                      subtitle: { type: "string" },
                      bullets: { type: "array", items: { type: "string" } }
                    },
                    required: ["id", "title", "subtitle", "bullets"]
                  }
                }
              },
              required: ["summary", "updateSlides"]
            }
          }
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage2(err, "Gemini batch condense failed.")
        });
      }
      return;
    }
    res.status(400).json({ ok: false, error: `Unsupported studio-assist action: ${action || "(none)"}` });
  });
  app.post("/api/ai/suite-pipeline", requireAuth("read-write"), aiPipelineLimiter, async (req, res) => {
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (rawPrompt.length > 16e3) {
      res.status(400).json({
        ok: false,
        error: `Prompt exceeds 16,000 characters (${rawPrompt.length}). Split it into smaller requests.`
      });
      return;
    }
    const prompt = rawPrompt;
    const infraFilename = typeof req.body?.infraFilename === "string" ? req.body.infraFilename.trim().slice(0, 120) : "";
    const infraCode = typeof req.body?.infraCode === "string" ? req.body.infraCode.trim().slice(0, 1e4) : "";
    if (!prompt && !infraCode) {
      res.status(400).json({ ok: false, error: "Provide an initiative prompt or attach code/schema." });
      return;
    }
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      if (aiAuth.reason === "disabled") {
        res.status(403).json({ ok: false, error: aiAuth.error });
        return;
      }
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: "Deterministic Suite Compiler (Offline)",
        spec: null
      });
      return;
    }
    try {
      const { result: parsed, providerLabel } = await runStudioInteractionJson(req, aiAuth, {
        complexity: "standard",
        timeoutMs: 8500,
        system_instruction: "You are a Principal Systems Architect, BPMN Process Architect, and Product Lead. Given a feature or system prompt (and optional infrastructure/schema source), synthesize a coherent JSON specification connecting an Architecture DSL diagram (node_name [shape: service|db|queue|gateway|cache] and a -> b: label edges), a BPMN 2.0 swimlane process (strictly with 1 start, xor_gateway branch summing to 100% with isFallback, and 1 end), and 5 dependency-ordered delivery items with zero schedule conflicts (blocker startWeek + durationWeeks <= dependent startWeek). Use only squadId values from: sq_platform, sq_product, sq_billing, sq_infra.",
        input: `Prompt: ${prompt || "System architecture & delivery suite"}
${infraFilename ? `Attached Source File: ${infraFilename}
` : ""}${infraCode ? `Source Excerpt:
${infraCode.slice(0, 5e3)}` : ""}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              initiativeTitle: { type: "string" },
              executiveSummary: { type: "string" },
              kpis: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    value: { type: "string" },
                    delta: { type: "string" }
                  },
                  required: ["label", "value"]
                }
              },
              architectureDsl: { type: "string" },
              flowLanes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    tempId: { type: "string" },
                    name: { type: "string" },
                    role: { type: "string" }
                  },
                  required: ["tempId", "name", "role"]
                }
              },
              flowNodes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    tempId: { type: "string" },
                    laneTempId: { type: "string" },
                    type: {
                      type: "string",
                      enum: [
                        "start",
                        "user_task",
                        "service_task",
                        "business_rule_task",
                        "xor_gateway",
                        "end"
                      ]
                    },
                    label: { type: "string" },
                    durationMinutes: { type: "number" },
                    costAmount: { type: "number" },
                    itSystem: { type: "string" }
                  },
                  required: ["tempId", "laneTempId", "type", "label"]
                }
              },
              flowEdges: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    sourceTempId: { type: "string" },
                    targetTempId: { type: "string" },
                    conditionLabel: { type: "string" },
                    probabilityPct: { type: "number" },
                    isFallback: { type: "boolean" }
                  },
                  required: ["sourceTempId", "targetTempId", "probabilityPct"]
                }
              },
              planItems: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    tempId: { type: "string" },
                    title: { type: "string" },
                    description: { type: "string" },
                    kind: { type: "string", enum: ["epic", "task", "milestone"] },
                    priority: { type: "string", enum: ["p0", "p1", "p2", "p3"] },
                    squadId: { type: "string" },
                    owner: { type: "string" },
                    startWeek: { type: "number" },
                    durationWeeks: { type: "number" },
                    points: { type: "number" },
                    dependsOnTempIds: { type: "array", items: { type: "string" } }
                  },
                  required: [
                    "tempId",
                    "title",
                    "description",
                    "kind",
                    "priority",
                    "squadId",
                    "owner",
                    "startWeek",
                    "durationWeeks",
                    "points"
                  ]
                }
              }
            },
            required: ["initiativeTitle", "executiveSummary"]
          }
        }
      });
      res.json({
        ok: true,
        aiPowered: true,
        providerLabel,
        spec: parsed
      });
    } catch {
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: "Deterministic Suite Compiler (Offline Fallback)",
        spec: null
      });
    }
  });
  app.post("/api/ai/kernel", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const skillId = typeof req.body?.skillId === "string" ? req.body.skillId.trim().slice(0, 80) : "";
    const studio = typeof req.body?.studio === "string" ? req.body.studio.trim().slice(0, 40) : "sketch";
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 2e3) : "";
    const context = typeof req.body?.context === "string" ? req.body.context.trim().slice(0, 4e3) : "";
    if (!skillId) {
      res.status(400).json({ ok: false, error: "skillId is required." });
      return;
    }
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      if (aiAuth.reason === "disabled") {
        res.status(403).json({ ok: false, error: aiAuth.error });
        return;
      }
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: "Deterministic Studio Kernel (Offline)",
        aiSpec: null
      });
      return;
    }
    try {
      const { result: parsed, providerLabel } = await runStudioInteractionJson(req, aiAuth, {
        complexity: "simple",
        timeoutMs: 8e3,
        system_instruction: "You are the unified Calque Studio AI Kernel spanning Trace, Huddle, Schema, Frame, Flow, Atlas, Plan, and Deck. Return strict, concise JSON suggestions matching the requested skillId and studio context.",
        input: `Studio: ${studio}
Skill: ${skillId}
Instruction: ${prompt || "Optimize and audit current workspace state."}
Context:
${context}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: { type: "string" },
              highlights: { type: "array", items: { type: "string" } },
              dslAppend: { type: "string" },
              atlasBranches: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    notes: { type: "string" },
                    priority: { type: "string", enum: ["p1", "p2", "p3", "p4", "p5"] },
                    owner: { type: "string" }
                  },
                  required: ["title"]
                }
              },
              deckSlideEdits: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    slideId: { type: "string" },
                    title: { type: "string" },
                    subtitle: { type: "string" },
                    bullets: { type: "array", items: { type: "string" } },
                    speakerNotes: { type: "string" }
                  }
                }
              }
            },
            required: ["summary"]
          }
        }
      });
      res.json({
        ok: true,
        aiPowered: true,
        providerLabel,
        aiSpec: parsed
      });
    } catch {
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: "Deterministic Studio Kernel (Offline Fallback)",
        aiSpec: null
      });
    }
  });
  app.post("/api/ai/selection-action", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const action = typeof req.body?.action === "string" ? req.body.action.trim() : "";
    const workspaceMode = typeof req.body?.workspaceMode === "string" ? req.body.workspaceMode.trim() : "pro";
    const context = typeof req.body?.context === "string" ? req.body.context.trim().slice(0, 5e3) : "";
    const allowed = /* @__PURE__ */ new Set(["clarify", "expand", "connect", "summarize", "promote-plan"]);
    if (!allowed.has(action)) {
      res.status(400).json({ ok: false, error: "Unsupported selection AI action." });
      return;
    }
    if (!context) {
      res.status(400).json({ ok: false, error: "Selection context is required." });
      return;
    }
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({
        ok: false,
        reason: aiAuth.reason,
        error: aiAuth.error
      });
      return;
    }
    try {
      const { result: transform, model, providerLabel } = await runStudioInteractionJson(req, aiAuth, {
        complexity: "simple",
        timeoutMs: 8e3,
        system_instruction: 'You are an AI design & architecture copilot operating directly on selected canvas nodes. Return crisp, pragmatic JSON matching the requested action ("clarify", "expand", "connect", "summarize", or "promote-plan"). Keep labels scannable (2-6 words) and subtitles short technical stacks or owners.',
        input: `Action: ${action}
Workspace Mode: ${workspaceMode}
${context}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: { type: "string" },
              rewrites: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    elementId: { type: "string" },
                    text: { type: "string" },
                    subtitle: { type: "string" }
                  },
                  required: ["elementId", "text"]
                }
              },
              newNodes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    subtitle: { type: "string" },
                    kind: {
                      type: "string",
                      enum: ["service", "datastore", "cache", "gateway", "sticky", "card"]
                    }
                  },
                  required: ["label"]
                }
              },
              connectorLabels: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    sourceId: { type: "string" },
                    targetId: { type: "string" },
                    label: { type: "string" }
                  },
                  required: ["sourceId", "targetId", "label"]
                }
              },
              summaryTitle: { type: "string" },
              summaryBullets: {
                type: "array",
                items: { type: "string" }
              },
              planTasks: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string" },
                    priority: { type: "string", enum: ["p0", "p1", "p2"] }
                  },
                  required: ["title", "description", "priority"]
                }
              }
            },
            required: ["summary"]
          }
        }
      });
      res.json({
        ok: true,
        aiPowered: true,
        model,
        providerLabel,
        transform
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "Gemini selection transform failed.")
      });
    }
  });
  app.post("/api/ai/operator", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (rawPrompt.length > 16e3) {
      res.status(400).json({
        ok: false,
        error: `Prompt exceeds 16,000 characters (${rawPrompt.length}). Split it into smaller requests.`
      });
      return;
    }
    const prompt = rawPrompt;
    const attachmentName = typeof req.body?.attachmentName === "string" ? req.body.attachmentName.trim().slice(0, 120) : "";
    const attachmentExcerpt = typeof req.body?.attachmentExcerpt === "string" ? req.body.attachmentExcerpt.trim().slice(0, 6e3) : "";
    const memoryContext = typeof req.body?.memoryContext === "string" ? req.body.memoryContext.trim().slice(0, 2e3) : "";
    const workspaceDigest = typeof req.body?.workspaceDigest === "string" ? req.body.workspaceDigest.trim().slice(0, 2e3) : "";
    const targetSceneTitle = typeof req.body?.targetSceneTitle === "string" ? req.body.targetSceneTitle.trim().slice(0, 160) : "";
    const targetSceneStudio = typeof req.body?.targetSceneStudio === "string" ? req.body.targetSceneStudio.trim().slice(0, 40) : "";
    if (!prompt && !attachmentExcerpt) {
      res.status(400).json({ ok: false, error: "Describe what you are trying to accomplish or attach a file." });
      return;
    }
    const speedProfile = normalizeAiSpeedProfile(
      req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
    );
    const result = await executeStructuredAiTask(
      {
        complexity: "simple",
        speedProfile,
        timeoutMs: 7500,
        systemInstruction: "You are the AI Operator for Calque, a visual thinking, architecture, flow, roadmap, design, and presentation workspace. Classify the user objective into one exact intent and return a crisp, practical 2-to-3 step execution plan using ONLY the allowed operation kinds. Mark any step that modifies an existing board (run-studio-skill) with approvalRequired: true. Keep titles under 9 words and descriptions under 20 words.",
        input: [
          `Objective: ${prompt || "(derive from attached file)"}`,
          targetSceneTitle ? `Selected Board: "${targetSceneTitle}" (${targetSceneStudio || "sketch"})` : "Selected Board: (none)",
          attachmentName ? `Attached File: ${attachmentName}` : "",
          attachmentExcerpt ? `Attachment Excerpt:
${attachmentExcerpt.slice(0, 3e3)}` : "",
          memoryContext ? `Relevant Project Memory:
${memoryContext}` : "",
          workspaceDigest ? `Relevant Workspace Boards:
${workspaceDigest}` : ""
        ].filter(Boolean).join("\n\n"),
        schema: {
          type: "object",
          properties: {
            intent: {
              type: "string",
              enum: ["suite-build", "doc-import", "board-improve", "design-flow", "workflow-create"]
            },
            intentLabel: { type: "string" },
            reasoningSummary: { type: "string" },
            suggestedWorkflowName: { type: "string" },
            operations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  kind: {
                    type: "string",
                    enum: [
                      "compile-linked-suite",
                      "parse-source-to-diagram",
                      "run-studio-skill",
                      "validate-artifacts",
                      "synthesize-summary",
                      "create-workflow-definition"
                    ]
                  },
                  title: { type: "string" },
                  description: { type: "string" },
                  targetStudio: {
                    type: "string",
                    enum: ["sketch", "workshop", "architect", "frame", "flow", "atlas", "plan", "deck", "workspace"]
                  },
                  approvalRequired: { type: "boolean" },
                  dependsOn: { type: "array", items: { type: "string" } }
                },
                required: ["id", "kind", "title", "description"]
              }
            }
          },
          required: ["intent", "intentLabel", "reasoningSummary", "operations"]
        }
      },
      {
        resolveAuthorizedAiClient,
        withGeminiRetry: withGeminiRetry2,
        extractCleanErrorMessage: extractCleanErrorMessage2
      }
    );
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        aiPowered: false,
        reason: result.reason,
        error: result.error
      });
      return;
    }
    res.json({
      ok: true,
      aiPowered: true,
      provider: result.provider,
      model: result.model,
      providerLabel: result.providerLabel,
      plan: result.data
    });
  });
}

// server/routes/creativeAiRoutes.ts
import { GoogleGenAI } from "@google/genai";
function getBetaGeminiClient(timeoutMs = 12e4) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      timeout: timeoutMs,
      headers: { "User-Agent": "aistudio-build" }
    }
  });
}
function extractImageOutputFromInteraction(interaction) {
  const rec = interaction;
  if (!rec) return null;
  const outImg = rec.output_image;
  if (outImg?.data) {
    return { data: outImg.data, mimeType: outImg.mime_type || "image/png" };
  }
  const outputs = Array.isArray(rec.outputs) ? rec.outputs : [];
  for (const item of outputs) {
    const part = item;
    if (part.type === "image" && typeof part.data === "string") {
      return { data: part.data, mimeType: String(part.mime_type || "image/png") };
    }
  }
  return null;
}
function registerCreativeAiRoutes(app, deps) {
  const { requireAuth, aiAssistLimiter, resolveAuthorizedAiClient, extractCleanErrorMessage: extractCleanErrorMessage2 } = deps;
  app.post("/api/creative-ai/director", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 2400) : "";
    const studio = typeof req.body?.studio === "string" ? req.body.studio : "sketch";
    const brandKitName = typeof req.body?.brandKitName === "string" ? req.body.brandKitName : "Default";
    const selectedSummary = typeof req.body?.selectedSummary === "string" ? req.body.selectedSummary.slice(0, 1800) : "";
    if (!prompt) {
      res.status(400).json({ ok: false, error: "Prompt is required for AI Co-Director." });
      return;
    }
    const speedProfile = normalizeAiSpeedProfile(req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]);
    try {
      const { result: interaction, model, fallbackUsed } = await executeGeminiWithFallback({
        complexity: "standard",
        speedProfile,
        configuredOverride: aiAuth.modelName,
        timeoutMs: 12e3,
        run: (candidateModel) => aiAuth.ai.interactions.create({
          model: candidateModel,
          store: false,
          system_instruction: "You are Calque AI Co-Director, a principal Canva + Adobe + Product Systems art director. Translate the user creative direction into crisp structured JSON commands to modify selected elements, insert new visual/typography/KPI blocks, adjust blend modes/blur/motion presets, or refine copy.",
          input: `Active Studio: ${studio}
Brand Kit: ${brandKitName}
Selected Elements:
${selectedSummary || "(none selected \u2014 create hero elements)"}

Direction: ${prompt}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                patches: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      elementId: { type: "string" },
                      text: { type: "string" },
                      backgroundColor: { type: "string" },
                      strokeColor: { type: "string" },
                      textColor: { type: "string" },
                      blendMode: { type: "string" },
                      motionPreset: { type: "string", enum: ["none", "rise", "pop", "pan", "pulse", "ken-burns", "float", "typewriter"] },
                      borderRadius: { type: "number" },
                      opacity: { type: "number" }
                    },
                    required: ["elementId"]
                  }
                },
                newElements: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      kind: { type: "string", enum: ["card", "headline", "badge", "orb", "cta"] },
                      title: { type: "string" },
                      subtitle: { type: "string" },
                      backgroundColor: { type: "string" },
                      textColor: { type: "string" },
                      motionPreset: { type: "string", enum: ["none", "rise", "pop", "pan", "pulse", "float"] }
                    },
                    required: ["kind", "title"]
                  }
                }
              },
              required: ["summary"]
            }
          }
        })
      });
      const raw = interaction.output_text || "{}";
      const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
      const plan = JSON.parse(cleaned);
      res.json({
        ok: true,
        aiPowered: true,
        model,
        fallbackUsed,
        plan
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "AI Co-Director failed to synthesize visual edits.")
      });
    }
  });
  app.post("/api/creative-ai/image", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 1800) : "";
    const mode = typeof req.body?.mode === "string" ? req.body.mode : "draft";
    const aspectRatio = typeof req.body?.aspectRatio === "string" ? req.body.aspectRatio : "1:1";
    const sourceImageBase64 = typeof req.body?.sourceImageBase64 === "string" ? req.body.sourceImageBase64 : "";
    const maskImageBase64 = typeof req.body?.maskImageBase64 === "string" ? req.body.maskImageBase64 : "";
    if (!prompt && mode !== "transparent" && mode !== "svg-layer") {
      res.status(400).json({ ok: false, error: "A visual prompt is required." });
      return;
    }
    if (mode === "transparent" || mode === "magic-edit" || mode === "svg-layer") {
      const betaAi = getBetaGeminiClient(12e4);
      if (betaAi) {
        try {
          if (mode === "svg-layer") {
            const svgResp = await betaAi.interactions.create({
              model: "gemini-nano-banana-3",
              input: sourceImageBase64 ? [
                { type: "image", data: sourceImageBase64.replace(/^data:image\/\w+;base64,/, ""), mime_type: "image/png" },
                { type: "text", text: prompt || "Vectorize into crisp multi-layer scalable SVG paths" }
              ] : prompt,
              task: "svg_layering",
              store: false
            });
            const svgText = svgResp.output_text || "";
            if (svgText.includes("<svg")) {
              res.json({ ok: true, aiPowered: true, model: "gemini-nano-banana-3", kind: "svg", svg: svgText });
              return;
            }
          } else if (mode === "magic-edit" && sourceImageBase64 && maskImageBase64) {
            const editResp = await betaAi.interactions.create({
              model: "gemini-nano-banana-3",
              input: [
                { type: "image", data: sourceImageBase64.replace(/^data:image\/\w+;base64,/, ""), mime_type: "image/png" },
                { type: "image", data: maskImageBase64.replace(/^data:image\/\w+;base64,/, ""), mime_type: "image/png", image_metadata: { edit_mode: "EDIT_MODE_INPAINT_INSERTION" } },
                { type: "text", text: prompt }
              ],
              store: false
            });
            const img = extractImageOutputFromInteraction(editResp);
            if (img) {
              res.json({ ok: true, aiPowered: true, model: "gemini-nano-banana-3", kind: "image", dataUrl: `data:${img.mimeType};base64,${img.data}` });
              return;
            }
          } else {
            const cutoutResp = await betaAi.interactions.create({
              model: "gemini-nano-banana-3",
              input: sourceImageBase64 ? [
                { type: "image", data: sourceImageBase64.replace(/^data:image\/\w+;base64,/, ""), mime_type: "image/png" },
                { type: "text", text: prompt || "Isolate main subject on a clean transparent background" }
              ] : prompt,
              background: "transparent",
              response_format: { type: "image", aspect_ratio: aspectRatio, image_size: "1K" },
              store: false
            });
            const img = extractImageOutputFromInteraction(cutoutResp);
            if (img) {
              res.json({ ok: true, aiPowered: true, model: "gemini-nano-banana-3", kind: "image", dataUrl: `data:${img.mimeType};base64,${img.data}` });
              return;
            }
          }
        } catch {
        }
      }
    }
    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: "gemini-3.1-flash-lite-image",
        input: prompt || "Clean architectural vector graphic",
        response_format: {
          type: "image",
          aspect_ratio: aspectRatio,
          image_size: "1K"
        },
        store: false
      });
      const img = extractImageOutputFromInteraction(interaction);
      if (img) {
        res.json({
          ok: true,
          aiPowered: true,
          model: "gemini-3.1-flash-lite-image",
          kind: "image",
          dataUrl: `data:${img.mimeType};base64,${img.data}`
        });
        return;
      }
    } catch {
    }
    try {
      const { result: svgInteraction, model } = await executeGeminiWithFallback({
        complexity: "simple",
        speedProfile: "fast",
        timeoutMs: 9e3,
        run: (candidateModel) => aiAuth.ai.interactions.create({
          model: candidateModel,
          store: false,
          system_instruction: 'Generate a clean, crisp, aesthetic standalone <svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg"> illustration matching the prompt. Return JSON { "svg": "<svg...>" }.',
          input: prompt || "Clean geometric brand illustration",
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: { svg: { type: "string" } },
              required: ["svg"]
            }
          }
        })
      });
      const parsed = JSON.parse(
        (svgInteraction.output_text || "{}").replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim()
      );
      if (parsed.svg && parsed.svg.includes("<svg")) {
        const b64 = Buffer.from(parsed.svg, "utf-8").toString("base64");
        res.json({
          ok: true,
          aiPowered: true,
          model,
          fallbackUsed: true,
          kind: "svg",
          svg: parsed.svg,
          dataUrl: `data:image/svg+xml;base64,${b64}`
        });
        return;
      }
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "Creative image/SVG generation is currently unavailable.")
      });
      return;
    }
    res.status(502).json({ ok: false, error: "Could not produce visual asset." });
  });
  app.post("/api/creative-ai/critique", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }
    const boardSummary = typeof req.body?.boardSummary === "string" ? req.body.boardSummary.slice(0, 3e3) : "";
    const brandRules = typeof req.body?.brandRules === "string" ? req.body.brandRules.slice(0, 800) : "";
    try {
      const { result: interaction, model } = await executeGeminiWithFallback({
        complexity: "standard",
        speedProfile: "auto",
        timeoutMs: 1e4,
        run: (candidateModel) => aiAuth.ai.interactions.create({
          model: candidateModel,
          store: false,
          system_instruction: "You are a Principal Design & Systems Critic. Score the board across WCAG contrast, Visual Hierarchy, Brand Compliance, and Clarity (0-100) and return actionable auto-fixable findings.",
          input: `Brand Guardrails: ${brandRules || "Standard WCAG AA + clean typography"}
Board Inventory:
${boardSummary || "Empty board"}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                overallScore: { type: "number" },
                verdict: { type: "string" },
                findings: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      category: { type: "string", enum: ["WCAG", "Brand", "Hierarchy", "Layout"] },
                      severity: { type: "string", enum: ["high", "medium", "low"] },
                      title: { type: "string" },
                      fixAction: { type: "string" }
                    },
                    required: ["category", "severity", "title", "fixAction"]
                  }
                }
              },
              required: ["overallScore", "verdict", "findings"]
            }
          }
        })
      });
      const parsed = JSON.parse(
        (interaction.output_text || "{}").replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim()
      );
      res.json({ ok: true, aiPowered: true, model, critique: parsed });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "Quality critique failed.")
      });
    }
  });
  app.post("/api/creative-ai/media", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const betaAi = getBetaGeminiClient(3e5);
    if (!betaAi) {
      res.status(503).json({ ok: false, error: "GEMINI_API_KEY is required on server." });
      return;
    }
    const kind = req.body?.kind === "video" ? "video" : req.body?.kind === "music" ? "music" : "tts";
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 1500) : "";
    if (!prompt) {
      res.status(400).json({ ok: false, error: "Media prompt or script text is required." });
      return;
    }
    try {
      if (kind === "tts") {
        const ttsResp = await betaAi.interactions.create({
          model: "gemini-3.8-flash-tts",
          input: prompt,
          generation_config: {
            speech_config: {
              voice_config: {
                prebuilt_voice_config: {
                  voice_name: typeof req.body?.voiceName === "string" ? req.body.voiceName : "Kore"
                }
              }
            }
          },
          store: false
        });
        const outputs = Array.isArray(ttsResp.outputs) ? ttsResp.outputs : [];
        const audioPart = outputs.find((o) => o.type === "audio" && typeof o.data === "string");
        if (audioPart) {
          res.json({
            ok: true,
            aiPowered: true,
            model: "gemini-3.8-flash-tts",
            kind: "audio",
            dataUrl: `data:${String(audioPart.mime_type || "audio/wav")};base64,${String(audioPart.data)}`
          });
          return;
        }
      } else if (kind === "music") {
        const musicResp = await betaAi.interactions.create({
          model: "lyria-4",
          input: [{ type: "text", text: prompt }],
          store: false
        });
        const outAudio = musicResp.output_audio;
        if (outAudio?.data) {
          res.json({
            ok: true,
            aiPowered: true,
            model: "lyria-4",
            kind: "audio",
            dataUrl: `data:${outAudio.mime_type || "audio/mpeg"};base64,${outAudio.data}`
          });
          return;
        }
      } else if (kind === "video") {
        const vidResp = await betaAi.interactions.create({
          model: "gemini-omni-1.2-flash",
          input: prompt,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: "video",
            aspect_ratio: req.body?.aspectRatio === "9:16" ? "9:16" : "16:9",
            duration: "6s",
            resolution: "720p"
          }
        });
        const outVid = vidResp.output_video;
        if (outVid?.data) {
          res.json({
            ok: true,
            aiPowered: true,
            model: "gemini-omni-1.2-flash",
            kind: "video",
            dataUrl: `data:${outVid.mime_type || "video/mp4"};base64,${outVid.data}`
          });
          return;
        }
      }
      res.status(502).json({
        ok: false,
        error: `Requested ${kind} generation requires paid-tier Gemini multimodal quota or returned no output.`
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, `Multimodal ${kind} generation requires paid Gemini tier or is unavailable.`)
      });
    }
  });
}

// server/routes/workspaceAiRoutes.ts
import path5 from "path";
import fs5 from "fs/promises";
var ASSISTANT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string" },
    summary: { type: "string" },
    patchMode: { type: "string", enum: ["merge", "replace"] },
    nodesToAdd: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          label: { type: "string" },
          kind: {
            type: "string",
            enum: ["service", "database", "queue", "gateway", "client", "security", "container"]
          },
          subtitle: { type: "string" }
        },
        required: ["id", "label", "kind"]
      }
    },
    edgesToAdd: {
      type: "array",
      items: {
        type: "object",
        properties: {
          from: { type: "string" },
          to: { type: "string" },
          label: { type: "string" }
        },
        required: ["from", "to"]
      }
    },
    nodeIdsToRemove: { type: "array", items: { type: "string" } },
    renameUpdates: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          nextLabel: { type: "string" },
          nextSubtitle: { type: "string" }
        },
        required: ["id", "nextLabel"]
      }
    },
    markdownAppend: { type: "string" },
    dslSnippet: { type: "string" }
  },
  required: ["answer"]
};
function registerWorkspaceAiRoutes(app, deps) {
  const {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry: withGeminiRetry2,
    extractCleanErrorMessage: extractCleanErrorMessage2
  } = deps;
  const sessionsFile = path5.join(dataDir, "workspace-ai-sessions.json");
  app.get("/api/ai/sessions", requireAuth("read"), async (_req, res) => {
    try {
      const raw = await fs5.readFile(sessionsFile, "utf-8");
      const parsed = JSON.parse(raw);
      res.json({ ok: true, sessions: Array.isArray(parsed) ? parsed : [] });
    } catch {
      res.json({ ok: true, sessions: [] });
    }
  });
  app.put("/api/ai/sessions", requireAuth("read-write"), async (req, res) => {
    const list = Array.isArray(req.body?.sessions) ? req.body.sessions.slice(0, 40) : null;
    if (!list) {
      res.status(400).json({ ok: false, error: "sessions array is required." });
      return;
    }
    try {
      await fs5.mkdir(dataDir, { recursive: true });
      await safeAtomicWriteFile(sessionsFile, JSON.stringify(list, null, 2));
      res.json({ ok: true, count: list.length });
    } catch {
      res.status(500).json({ ok: false, error: "Failed to persist AI sessions." });
    }
  });
  app.post(
    "/api/ai/workspace-assistant",
    requireAuth("read-write"),
    aiAssistLimiter,
    async (req, res) => {
      const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
      if (rawPrompt.length > 24e3) {
        res.status(400).json({
          ok: false,
          error: `Prompt exceeds 24,000 characters (${rawPrompt.length}). Shorten or split it so nothing is silently truncated.`
        });
        return;
      }
      const prompt = rawPrompt;
      if (!prompt) {
        res.status(400).json({ ok: false, error: "Prompt is required." });
        return;
      }
      const workflow = typeof req.body?.workflow === "string" ? req.body.workflow.trim() : "architect-system";
      const contextText = typeof req.body?.contextText === "string" ? req.body.contextText.trim().slice(0, 32e3) : "";
      const preferredProvider = typeof req.body?.preferredProvider === "string" ? req.body.preferredProvider : "auto";
      const speedProfile = normalizeAiSpeedProfile(req.body?.speedProfile);
      const caps = getAiCapabilitiesSummary();
      const targetProvider = preferredProvider !== "auto" ? preferredProvider : caps.activePrimary !== "local-deterministic" ? caps.activePrimary : "gemini";
      const systemInstruction = [
        "You are a Principal Systems Architect and Staff Technical Writer inside an AI-native engineering workspace.",
        `Active Workflow: ${workflow}.`,
        "Return crisp, technically rigorous JSON matching the requested schema.",
        'When generating or modifying diagrams, populate nodesToAdd, edgesToAdd, summary, and patchMode ("merge" to add/update existing nodes, or "replace" for brand-new systems).',
        "When auditing or explaining, provide concrete failure-mode, latency, or security analysis in answer and optional markdownAppend.",
        "Use deterministic short slug IDs for new nodes (e.g. api-gw, auth-svc, orders-db) and reference exact existing element IDs when updating or removing nodes."
      ].join(" ");
      const inputPrompt = contextText ? `Workspace Context:
${contextText}

Engineering Request:
${prompt}` : `Engineering Request:
${prompt}`;
      let execution;
      if (targetProvider === "openai-compatible") {
        execution = await executeOpenAiCompatibleTask({
          complexity: workflow === "explain-diagram" ? "simple" : "standard",
          speedProfile,
          systemInstruction,
          input: inputPrompt,
          schema: ASSISTANT_RESPONSE_SCHEMA,
          timeoutMs: 14e3
        });
      } else if (targetProvider === "anthropic-compatible") {
        execution = await executeAnthropicCompatibleTask({
          complexity: workflow === "explain-diagram" ? "simple" : "standard",
          speedProfile,
          systemInstruction,
          input: inputPrompt,
          schema: ASSISTANT_RESPONSE_SCHEMA,
          timeoutMs: 14e3
        });
      } else {
        execution = await executeStructuredAiTask(
          {
            complexity: workflow === "explain-diagram" ? "simple" : "standard",
            speedProfile,
            systemInstruction,
            input: inputPrompt,
            schema: ASSISTANT_RESPONSE_SCHEMA,
            timeoutMs: 14e3
          },
          {
            resolveAuthorizedAiClient,
            withGeminiRetry: withGeminiRetry2,
            extractCleanErrorMessage: extractCleanErrorMessage2
          }
        );
      }
      if (!execution.ok) {
        res.status(execution.status).json({
          ok: false,
          reason: execution.reason,
          error: execution.error,
          setupHint: execution.reason === "unconfigured" ? "Configure GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY on the server environment to enable live AI synthesis. Topology verification and diagram-as-code compilation work offline anytime." : void 0
        });
        return;
      }
      const payload = execution.data;
      res.json({
        ok: true,
        provider: execution.provider,
        model: execution.model,
        providerLabel: execution.providerLabel,
        result: payload
      });
    }
  );
}

// server/routes/deckLiveRoutes.ts
import fs6 from "fs/promises";
import path6 from "path";
function registerDeckLiveRoutes(app, deps) {
  const { dataDir, analyticsResetLimiter, broadcastDeckLiveRoom: broadcastDeckLiveRoom2, broadcastToRoom: broadcastToRoom2 } = deps;
  const deckLiveFile = path6.join(dataDir, "deck-live-rooms.json");
  const deckAnalyticsFile = path6.join(dataDir, "deck-analytics.json");
  const deckRoomsFile = path6.join(dataDir, "deck-rooms.json");
  async function readJsonMap(filePath) {
    try {
      const raw = await fs6.readFile(filePath, "utf-8");
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  async function writeJsonMap(filePath, map) {
    await safeAtomicWriteFile(filePath, JSON.stringify(map, null, 2), 384);
  }
  app.post("/api/deck-live/sessions", async (req, res) => {
    try {
      const sessions2 = await readJsonMap(deckLiveFile);
      const requestedId = typeof req.body?.sessionId === "string" ? req.body.sessionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) : "";
      const sessionId = requestedId || `live_${Math.random().toString(36).slice(2, 8)}`;
      const existing = sessions2[sessionId];
      const next = {
        sessionId,
        deckSceneId: String(req.body?.deckSceneId || existing?.deckSceneId || "scene_deck").slice(0, 120),
        deckTitle: String(req.body?.deckTitle || existing?.deckTitle || "Live Presentation").slice(0, 160),
        activeSlideIndex: Number.isFinite(Number(req.body?.activeSlideIndex)) ? Math.max(0, Number(req.body.activeSlideIndex)) : existing?.activeSlideIndex || 0,
        slides: Array.isArray(req.body?.slides) ? req.body.slides.slice(0, 60) : existing?.slides || [],
        qaQuestions: existing?.qaQuestions || [
          {
            id: "qa_seed_1",
            author: "Audience Moderator",
            text: "Welcome! Submit questions here or upvote existing questions for the presenter.",
            upvotes: 1,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          }
        ],
        reactions: existing?.reactions || [],
        pollVotes: existing?.pollVotes || {},
        participantCount: Math.max(1, existing?.participantCount || 1),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      sessions2[sessionId] = next;
      await writeJsonMap(deckLiveFile, sessions2);
      broadcastToRoom2(`deck-live:${sessionId}`, { type: "deck-live:update", session: next });
      broadcastDeckLiveRoom2(sessionId, { type: "deck-live:update", session: next });
      res.status(201).json({ ok: true, session: next });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to start live session." });
    }
  });
  app.get("/api/deck-live/:sessionId", async (req, res) => {
    const sessionId = String(req.params.sessionId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
    const sessions2 = await readJsonMap(deckLiveFile);
    const found = sessions2[sessionId];
    if (!found) {
      res.status(404).json({ ok: false, error: "Live session not found or has ended." });
      return;
    }
    res.json({ ok: true, session: found });
  });
  app.post("/api/deck-live/:sessionId/interact", async (req, res) => {
    const sessionId = String(req.params.sessionId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
    const sessions2 = await readJsonMap(deckLiveFile);
    const session = sessions2[sessionId];
    if (!session) {
      res.status(404).json({ ok: false, error: "Live session not found." });
      return;
    }
    const kind = typeof req.body?.kind === "string" ? req.body.kind : "";
    const slideId = typeof req.body?.slideId === "string" ? req.body.slideId : "";
    let alreadyVoted = false;
    if (kind === "vote" && slideId && typeof req.body?.optionId === "string") {
      const optionId = req.body.optionId;
      const voterId = typeof req.body?.voterId === "string" && req.body.voterId.trim() ? req.body.voterId.trim().slice(0, 64) : "";
      session.pollVotes = session.pollVotes || {};
      const slideVotes = session.pollVotes[slideId] || {};
      const prevOptionId = voterId ? slideVotes[voterId] : void 0;
      if (voterId && prevOptionId === optionId) {
        alreadyVoted = true;
      } else {
        if (voterId) {
          slideVotes[voterId] = optionId;
          session.pollVotes[slideId] = slideVotes;
        }
        session.slides = session.slides.map((s) => {
          if (s.id !== slideId || !s.poll || typeof s.poll !== "object") return s;
          const poll = s.poll;
          const options = Array.isArray(poll.options) ? poll.options : [];
          const optIdx = options.findIndex((o) => o.id === optionId);
          const prevIdx = prevOptionId ? options.findIndex((o) => o.id === prevOptionId) : -1;
          return {
            ...s,
            poll: {
              ...poll,
              options: options.map((o) => {
                if (o.id === optionId) return { ...o, votes: (Number(o.votes) || 0) + 1 };
                if (prevOptionId && o.id === prevOptionId) {
                  return { ...o, votes: Math.max(0, (Number(o.votes) || 0) - 1) };
                }
                return o;
              }),
              ratingScores: Array.isArray(poll.ratingScores) ? poll.ratingScores.map((c, i) => {
                if (i === optIdx) return (Number(c) || 0) + 1;
                if (prevIdx >= 0 && i === prevIdx) return Math.max(0, (Number(c) || 0) - 1);
                return c;
              }) : void 0
            }
          };
        });
      }
    } else if (kind === "word" && slideId && typeof req.body?.word === "string") {
      const cleanWord = req.body.word.trim().replace(/\s+/g, " ").slice(0, 32);
      if (cleanWord) {
        session.slides = session.slides.map((s) => {
          if (s.id !== slideId) return s;
          const entries = Array.isArray(s.wordCloudEntries) ? s.wordCloudEntries : [];
          const existingIdx = entries.findIndex((e) => e.word.toLowerCase() === cleanWord.toLowerCase());
          const nextEntries = existingIdx >= 0 ? entries.map((e, i) => i === existingIdx ? { ...e, count: (Number(e.count) || 0) + 1, hidden: false } : e) : [...entries, { word: cleanWord, count: 1, hidden: false }];
          return { ...s, wordCloudEntries: nextEntries };
        });
      }
    } else if (kind === "question" && typeof req.body?.text === "string") {
      const text = req.body.text.trim().slice(0, 240);
      if (text) {
        const author = typeof req.body?.author === "string" && req.body.author.trim() ? req.body.author.trim().slice(0, 48) : "Anonymous Attendee";
        session.qaQuestions = [
          {
            id: `qa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            author,
            text,
            upvotes: 1,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          },
          ...session.qaQuestions
        ].slice(0, 80);
      }
    } else if (kind === "upvote-question" && typeof req.body?.questionId === "string") {
      const qid = req.body.questionId;
      session.qaQuestions = session.qaQuestions.map(
        (q) => q.id === qid ? { ...q, upvotes: (Number(q.upvotes) || 0) + 1 } : q
      );
    } else if (kind === "reaction" && typeof req.body?.emoji === "string") {
      const emoji = req.body.emoji.slice(0, 8);
      const author = typeof req.body?.author === "string" ? req.body.author.slice(0, 40) : "Viewer";
      session.reactions = [
        ...session.reactions.filter((r) => Date.now() - r.createdAt < 12e3),
        { id: `rx_${Date.now().toString(36)}`, emoji, author, createdAt: Date.now() }
      ].slice(-16);
    } else if (kind === "join") {
      session.participantCount = (session.participantCount || 1) + 1;
    } else {
      res.status(400).json({ ok: false, error: "Unsupported audience interaction payload." });
      return;
    }
    session.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    sessions2[sessionId] = session;
    await writeJsonMap(deckLiveFile, sessions2);
    broadcastToRoom2(`deck-live:${sessionId}`, { type: "deck-live:update", session });
    broadcastDeckLiveRoom2(sessionId, { type: "deck-live:update", session });
    res.json({ ok: true, alreadyVoted, session });
  });
  app.post("/api/deck-live/:sessionId/presenter", async (req, res) => {
    const sessionId = String(req.params.sessionId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
    const sessions2 = await readJsonMap(deckLiveFile);
    const session = sessions2[sessionId];
    if (!session) {
      res.status(404).json({ ok: false, error: "Live session not found." });
      return;
    }
    const op = typeof req.body?.op === "string" ? req.body.op : "";
    if (op === "set-slide" && Number.isFinite(Number(req.body?.activeSlideIndex))) {
      session.activeSlideIndex = Math.max(
        0,
        Math.min(Math.max(0, session.slides.length - 1), Number(req.body.activeSlideIndex))
      );
    } else if (op === "pin-qa" && typeof req.body?.questionId === "string") {
      const qid = req.body.questionId;
      session.qaQuestions = session.qaQuestions.map((q) => ({
        ...q,
        pinned: q.id === qid ? !q.pinned : false
      }));
    } else if (op === "answer-qa" && typeof req.body?.questionId === "string") {
      const qid = req.body.questionId;
      session.qaQuestions = session.qaQuestions.map(
        (q) => q.id === qid ? { ...q, answered: !q.answered, pinned: false } : q
      );
    } else if (op === "moderate-word" && typeof req.body?.slideId === "string" && typeof req.body?.word === "string") {
      const targetWord = req.body.word.toLowerCase();
      session.slides = session.slides.map((s) => {
        if (s.id !== req.body.slideId || !Array.isArray(s.wordCloudEntries)) return s;
        return {
          ...s,
          wordCloudEntries: s.wordCloudEntries.map(
            (w) => w.word.toLowerCase() === targetWord ? { ...w, hidden: !w.hidden } : w
          )
        };
      });
    } else if (op === "reveal-quiz" && typeof req.body?.slideId === "string") {
      session.slides = session.slides.map((s) => {
        if (s.id !== req.body.slideId || !s.poll || typeof s.poll !== "object") return s;
        const poll = s.poll;
        return { ...s, poll: { ...poll, revealed: !poll.revealed } };
      });
    } else if (op === "launch-poll" && typeof req.body?.slideId === "string") {
      const question = String(req.body?.question || "Quick Pulse: Where should we focus next?").trim().slice(0, 180);
      const rawOptions = Array.isArray(req.body?.options) ? req.body.options : ["Velocity", "Reliability", "Ecosystem"];
      const cleanOpts = rawOptions.map((o, idx) => ({
        id: `lp_${Date.now().toString(36)}_${idx}`,
        label: String(o || `Option ${idx + 1}`).trim().slice(0, 80),
        votes: 0
      })).filter((o) => Boolean(o.label)).slice(0, 5);
      if (cleanOpts.length >= 2) {
        session.pollVotes = session.pollVotes || {};
        delete session.pollVotes[req.body.slideId];
        session.slides = session.slides.map((s) => {
          if (s.id !== req.body.slideId) return s;
          return {
            ...s,
            layout: "comparison",
            leftColumnTitle: s.leftColumnTitle || "Approach A",
            leftColumnBullets: Array.isArray(s.leftColumnBullets) && s.leftColumnBullets.length > 0 ? s.leftColumnBullets : ["Fast initial rollout", "Lower upfront cost"],
            rightColumnTitle: s.rightColumnTitle || "Approach B",
            rightColumnBullets: Array.isArray(s.rightColumnBullets) && s.rightColumnBullets.length > 0 ? s.rightColumnBullets : ["Higher long-term scale", "Enterprise ready"],
            poll: {
              enabled: true,
              kind: "multiple",
              question,
              options: cleanOpts
            }
          };
        });
      }
    } else {
      res.status(400).json({ ok: false, error: "Unsupported presenter operation." });
      return;
    }
    session.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    sessions2[sessionId] = session;
    await writeJsonMap(deckLiveFile, sessions2);
    broadcastToRoom2(`deck-live:${sessionId}`, { type: "deck-live:update", session });
    broadcastDeckLiveRoom2(sessionId, { type: "deck-live:update", session });
    res.json({ ok: true, session });
  });
  app.post("/api/deck-analytics/:deckId/event", async (req, res) => {
    try {
      const deckId = String(req.params.deckId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
      if (!deckId) {
        res.status(400).json({ ok: false, error: "Invalid deckId." });
        return;
      }
      const all = await readJsonMap(deckAnalyticsFile);
      const rec = all[deckId] || { deckId, events: [] };
      const source = req.body?.source === "Review Room" || req.body?.source === "Audience Live" ? req.body.source : "Presenter";
      rec.events.push({
        viewerId: String(req.body?.viewerId || "anon").slice(0, 48),
        source,
        slideId: String(req.body?.slideId || "slide_1").slice(0, 64),
        slideTitle: String(req.body?.slideTitle || "Untitled Slide").slice(0, 120),
        slideIdx: Math.max(0, Number(req.body?.slideIdx) || 0),
        dwellSec: Math.max(1, Math.min(3600, Math.round(Number(req.body?.dwellSec) || 1))),
        ts: Date.now()
      });
      if (rec.events.length > 500) {
        rec.events = rec.events.slice(-500);
      }
      all[deckId] = rec;
      await writeJsonMap(deckAnalyticsFile, all);
      res.status(201).json({ ok: true, totalEvents: rec.events.length });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to record analytics." });
    }
  });
  app.get("/api/deck-analytics/:deckId", async (req, res) => {
    const deckId = String(req.params.deckId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
    const all = await readJsonMap(deckAnalyticsFile);
    const rec = all[deckId] || { deckId, events: [] };
    const viewersMap = /* @__PURE__ */ new Map();
    const slideMap = /* @__PURE__ */ new Map();
    for (const ev of rec.events) {
      const v = viewersMap.get(ev.viewerId) || {
        viewerLabel: `Viewer ${ev.viewerId.slice(-4).toUpperCase()}`,
        source: ev.source,
        startedAt: ev.ts,
        slideSet: /* @__PURE__ */ new Set(),
        dwellSec: 0
      };
      v.slideSet.add(ev.slideId);
      v.dwellSec += ev.dwellSec;
      viewersMap.set(ev.viewerId, v);
      const s = slideMap.get(ev.slideId) || {
        slideId: ev.slideId,
        slideTitle: ev.slideTitle,
        slideIdx: ev.slideIdx,
        viewers: /* @__PURE__ */ new Set(),
        totalDwell: 0
      };
      s.slideTitle = ev.slideTitle || s.slideTitle;
      s.slideIdx = ev.slideIdx;
      s.viewers.add(ev.viewerId);
      s.totalDwell += ev.dwellSec;
      slideMap.set(ev.slideId, s);
    }
    const uniqueViewers = viewersMap.size;
    const perSlideRaw = Array.from(slideMap.values()).sort((a, b) => a.slideIdx - b.slideIdx);
    const maxSlideIdx = perSlideRaw.length > 0 ? Math.max(...perSlideRaw.map((s) => s.slideIdx)) : 0;
    const perSlide = perSlideRaw.map((s) => {
      const views = s.viewers.size;
      return {
        slideId: s.slideId,
        slideTitle: s.slideTitle,
        views,
        avgDwellSec: views > 0 ? Math.round(s.totalDwell / views) : 0,
        dropoffPct: uniqueViewers > 0 ? Math.max(0, Math.round((uniqueViewers - views) / uniqueViewers * 100)) : 0
      };
    });
    const totalDwellAll = Array.from(viewersMap.values()).reduce((sum, v) => sum + v.dwellSec, 0);
    const avgTotalDwellSec = uniqueViewers > 0 ? Math.round(totalDwellAll / uniqueViewers) : 0;
    const expectedSlidesForCompletion = Math.max(
      1,
      perSlideRaw.length > 0 ? maxSlideIdx + 1 : 0,
      Number(req.query.totalSlides) || 0
    );
    const completedViewers = Array.from(viewersMap.values()).filter(
      (v) => v.slideSet.size >= expectedSlidesForCompletion
    ).length;
    res.json({
      ok: true,
      summary: {
        deckId,
        totalViews: rec.events.length,
        uniqueViewers,
        completionRatePct: uniqueViewers > 0 ? Math.min(100, Math.round(completedViewers / uniqueViewers * 100)) : 0,
        avgTotalDwellSec,
        perSlide,
        recentSessions: Array.from(viewersMap.values()).slice(-8).reverse().map((v) => ({
          viewerLabel: v.viewerLabel,
          source: v.source,
          startedAt: new Date(v.startedAt).toISOString(),
          slidesViewed: v.slideSet.size,
          dwellSec: v.dwellSec
        }))
      }
    });
  });
  app.delete("/api/deck-analytics/:deckId", analyticsResetLimiter, async (req, res) => {
    const deckId = String(req.params.deckId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
    const all = await readJsonMap(deckAnalyticsFile);
    delete all[deckId];
    await writeJsonMap(deckAnalyticsFile, all);
    res.json({ ok: true });
  });
  app.post("/api/deck-rooms", async (req, res) => {
    try {
      const rooms = await readJsonMap(deckRoomsFile);
      const roomId = String(req.body?.roomId || `room_${Date.now().toString(36)}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
      const existing = rooms[roomId];
      const record = {
        roomId,
        deckSceneId: String(req.body?.deckSceneId || "").slice(0, 100),
        deckTitle: String(req.body?.deckTitle || "Executive Review Room").slice(0, 160),
        config: req.body?.config && typeof req.body.config === "object" ? req.body.config : {},
        deckState: req.body?.deckState && typeof req.body.deckState === "object" ? req.body.deckState : {},
        linkedBoards: Array.isArray(req.body?.linkedBoards) ? req.body.linkedBoards.slice(0, 12) : [],
        comments: existing?.comments || [],
        approval: existing?.approval || { status: "pending", updatedAt: (/* @__PURE__ */ new Date()).toISOString() },
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      rooms[roomId] = record;
      await writeJsonMap(deckRoomsFile, rooms);
      res.status(201).json({ ok: true, room: record });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to publish review room." });
    }
  });
  app.get("/api/deck-rooms/:roomId", async (req, res) => {
    const roomId = String(req.params.roomId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const rooms = await readJsonMap(deckRoomsFile);
    const found = rooms[roomId];
    if (!found) {
      res.status(404).json({ ok: false, error: "Review Room not found." });
      return;
    }
    res.json({
      ok: true,
      room: {
        ...found,
        comments: found.comments || [],
        approval: found.approval || { status: "pending", updatedAt: found.updatedAt }
      }
    });
  });
  app.post("/api/deck-rooms/:roomId/comment", async (req, res) => {
    const roomId = String(req.params.roomId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const rooms = await readJsonMap(deckRoomsFile);
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ ok: false, error: "Review Room not found." });
      return;
    }
    room.comments = room.comments || [];
    if (req.body?.action === "toggle-resolve" && typeof req.body?.commentId === "string") {
      room.comments = room.comments.map(
        (c) => c.id === req.body.commentId ? { ...c, resolved: !c.resolved } : c
      );
    } else {
      const text = String(req.body?.text || "").trim().slice(0, 400);
      if (!text) {
        res.status(400).json({ ok: false, error: "Comment text is required." });
        return;
      }
      const nextComment = {
        id: `rmc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        slideId: String(req.body?.slideId || "slide_1").slice(0, 64),
        slideIdx: Number.isFinite(Number(req.body?.slideIdx)) ? Number(req.body.slideIdx) : void 0,
        author: String(req.body?.author || "Stakeholder").trim().slice(0, 60) || "Stakeholder",
        text,
        xPct: Number.isFinite(Number(req.body?.xPct)) ? Math.max(4, Math.min(96, Number(req.body.xPct))) : void 0,
        yPct: Number.isFinite(Number(req.body?.yPct)) ? Math.max(6, Math.min(94, Number(req.body.yPct))) : void 0,
        resolved: false,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      room.comments = [...room.comments, nextComment].slice(-120);
    }
    room.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    rooms[roomId] = room;
    await writeJsonMap(deckRoomsFile, rooms);
    res.json({ ok: true, room });
  });
  app.post("/api/deck-rooms/:roomId/approval", async (req, res) => {
    const roomId = String(req.params.roomId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const rooms = await readJsonMap(deckRoomsFile);
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ ok: false, error: "Review Room not found." });
      return;
    }
    const status = req.body?.status === "approved" || req.body?.status === "changes_requested" ? req.body.status : "pending";
    room.approval = {
      status,
      reviewer: String(req.body?.reviewer || "Executive Reviewer").trim().slice(0, 60) || "Executive Reviewer",
      note: typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 240) : "",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    room.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    rooms[roomId] = room;
    await writeJsonMap(deckRoomsFile, rooms);
    res.json({ ok: true, room });
  });
  return {
    getLiveSession: async (sessionId) => {
      const sessions2 = await readJsonMap(deckLiveFile);
      return sessions2[sessionId];
    }
  };
}

// server/routes/phase1ApiRoutes.ts
import crypto4 from "node:crypto";
import fs7 from "node:fs/promises";
import path7 from "node:path";

// src/utils/eraserPhase1Core.ts
var LINK_ACCESS_MODES = [
  "no-link-access",
  "anyone-with-link-can-edit",
  "publicly-viewable",
  "publicly-editable",
  "sso-readable",
  "sso-editable"
];
var MAX_FOLDER_DEPTH = 1;
var PLAN_LIMITS = {
  free: {
    maxActiveFiles: 3,
    allowsPrivateFiles: false,
    monthlyCreditsPerMember: 3,
    maxGitRepos: 0,
    maxDataSources: 0,
    maxRowsPerModel: 0,
    versionRetentionDays: 7,
    allowsApiTokens: false,
    allowsCustomIcons: false,
    allowsPaidExports: false,
    allowsSso: false,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: true
  },
  starter_legacy: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: 50,
    maxGitRepos: 1,
    maxDataSources: 0,
    maxRowsPerModel: 0,
    versionRetentionDays: 30,
    allowsApiTokens: false,
    allowsCustomIcons: false,
    allowsPaidExports: true,
    allowsSso: false,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: false
  },
  business: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: 100,
    maxGitRepos: 1,
    maxDataSources: 1,
    maxRowsPerModel: 1e3,
    versionRetentionDays: 90,
    allowsApiTokens: true,
    allowsCustomIcons: true,
    allowsPaidExports: true,
    allowsSso: false,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: false
  },
  business_plus: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: 250,
    maxGitRepos: 3,
    maxDataSources: 3,
    maxRowsPerModel: 5e3,
    versionRetentionDays: 365,
    allowsApiTokens: true,
    allowsCustomIcons: true,
    allowsPaidExports: true,
    allowsSso: true,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: false
  },
  enterprise: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: null,
    maxGitRepos: null,
    maxDataSources: null,
    maxRowsPerModel: null,
    versionRetentionDays: null,
    allowsApiTokens: true,
    allowsCustomIcons: true,
    allowsPaidExports: true,
    allowsSso: true,
    allowsScim: true,
    allowsAuditLogsApi: true,
    allowsUsageReportsApi: true,
    watermarkExports: false
  }
};
function sanitizeUserThemeMode(raw) {
  if (raw === "light" || raw === "dark" || raw === "system") return raw;
  return "system";
}
function sanitizeDiagramFormat(raw) {
  return raw === "code" ? "code" : "freeform";
}
function isValidLinkAccessMode(raw) {
  return typeof raw === "string" && LINK_ACCESS_MODES.includes(raw);
}
function normalizeTeamRole(rawRole) {
  const s = String(rawRole || "").trim().toLowerCase();
  if (s === "owner" || s === "admin") return "admin";
  if (s === "viewer" || s === "guest" || s === "accountant (free seat)") return "guest";
  return "member";
}
function computeFolderDepth(folderId, folders) {
  const byId = /* @__PURE__ */ new Map();
  for (const f of folders) byId.set(f.id, f);
  let depth = 0;
  let current = byId.get(folderId);
  const visited = /* @__PURE__ */ new Set([folderId]);
  while (current?.parentId) {
    const pid = current.parentId;
    if (visited.has(pid)) {
      return Number.POSITIVE_INFINITY;
    }
    visited.add(pid);
    const parent = byId.get(pid);
    if (!parent) break;
    depth += 1;
    current = parent;
  }
  return depth;
}
function validateFolderParent(folders, candidateParentId, selfId) {
  const pid = typeof candidateParentId === "string" ? candidateParentId.trim() : "";
  if (!pid) {
    return { ok: true, parentId: "", depth: 0 };
  }
  if (selfId && pid === selfId) {
    return { ok: false, error: "A folder cannot be nested inside itself." };
  }
  const byId = /* @__PURE__ */ new Map();
  for (const f of folders) byId.set(f.id, f);
  const parent = byId.get(pid);
  if (!parent) {
    return { ok: false, error: `Parent folder "${pid}" was not found.` };
  }
  if (selfId) {
    let cursor = parent;
    const seen = /* @__PURE__ */ new Set();
    while (cursor?.parentId) {
      if (cursor.parentId === selfId) {
        return { ok: false, error: "Cannot move a folder into one of its own subfolders." };
      }
      if (seen.has(cursor.parentId)) break;
      seen.add(cursor.parentId);
      cursor = byId.get(cursor.parentId);
    }
  }
  const parentDepth = computeFolderDepth(pid, folders);
  if (!Number.isFinite(parentDepth)) {
    return { ok: false, error: "Folder hierarchy contains a cycle." };
  }
  const newDepth = parentDepth + 1;
  if (newDepth > MAX_FOLDER_DEPTH) {
    return {
      ok: false,
      error: "Folders support at most 2 nesting levels (root folder and one subfolder level)."
    };
  }
  if (selfId) {
    const hasChild = folders.some((f) => f.parentId === selfId);
    if (hasChild && newDepth >= MAX_FOLDER_DEPTH) {
      return {
        ok: false,
        error: "Cannot nest a folder that already contains subfolders beyond 2 levels."
      };
    }
  }
  return { ok: true, parentId: pid, depth: newDepth };
}
function evaluateFileDeleteAction(file, permanent) {
  const archived = Boolean(file.isArchived || file.isTrashed);
  if (permanent) {
    if (!archived) {
      return {
        ok: false,
        status: 409,
        error: "Files must be archived before they can be permanently deleted."
      };
    }
    return { ok: true, action: "delete" };
  }
  return { ok: true, action: "archive" };
}
function canCreateActiveFileForPlan(plan, activeFileCount) {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  if (limits.maxActiveFiles !== null && activeFileCount >= limits.maxActiveFiles) {
    return {
      ok: false,
      status: 402,
      error: `Your ${plan} plan supports up to ${limits.maxActiveFiles} active files (Canvas and Map combined). Archive a file or upgrade to create more.`
    };
  }
  return { ok: true };
}
function toTimestamp(val) {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
    const num = Number(val);
    if (Number.isFinite(num)) return num;
  }
  return 0;
}
function paginateWorkspaceFiles(rawFiles, query = {}) {
  const limitRaw = Number(query.limit);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(500, Math.max(1, Math.floor(limitRaw))) : 100;
  const sort = query.sort === "createdAt" || query.sort === "-createdAt" || query.sort === "updatedAt" || query.sort === "-updatedAt" ? query.sort : "-updatedAt";
  const authorFilter = query.author?.trim().toLowerCase() || "";
  const filtered = rawFiles.filter((file) => {
    const archived = Boolean(file.isArchived || file.isTrashed);
    if (!query.includeArchived && archived) return false;
    if (query.folderId !== void 0 && query.folderId !== "" && String(file.folderId || "") !== query.folderId) {
      return false;
    }
    if (query.type) {
      const fileType = file.type === "map" || file.appType === "atlas" ? "map" : "canvas";
      if (fileType !== query.type) return false;
    }
    if (authorFilter) {
      const candidate = String(file.authorName || file.authorId || "").toLowerCase();
      if (!candidate.includes(authorFilter)) return false;
    }
    return true;
  });
  const field = sort.replace(/^-/, "");
  const desc = sort.startsWith("-");
  filtered.sort((a, b) => {
    const ta = toTimestamp(a[field] ?? a.updatedAt);
    const tb = toTimestamp(b[field] ?? b.updatedAt);
    if (ta !== tb) return desc ? tb - ta : ta - tb;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
  let startIdx = 0;
  if (query.cursor) {
    try {
      const decoded = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf-8"));
      if (typeof decoded.offset === "number" && Number.isFinite(decoded.offset) && decoded.offset >= 0) {
        startIdx = Math.floor(decoded.offset);
      }
    } catch {
      startIdx = 0;
    }
  }
  const slice = filtered.slice(startIdx, startIdx + limit);
  const nextOffset = startIdx + slice.length;
  const nextCursor = nextOffset < filtered.length ? Buffer.from(JSON.stringify({ offset: nextOffset })).toString("base64url") : null;
  return {
    items: slice,
    total: filtered.length,
    nextCursor
  };
}
function projectSceneToApiFile(raw) {
  const createdIso = typeof raw.createdAt === "string" && raw.createdAt ? raw.createdAt : new Date(toTimestamp(raw.createdAt) || Date.now()).toISOString();
  const updatedIso = typeof raw.updatedAt === "string" && raw.updatedAt ? raw.updatedAt : new Date(toTimestamp(raw.updatedAt) || Date.now()).toISOString();
  const shareMode = String(raw.shareMode || "private");
  const inferredLinkAccess = isValidLinkAccessMode(raw.linkAccess) ? raw.linkAccess : shareMode === "edit" ? "publicly-editable" : shareMode === "view" ? "publicly-viewable" : "no-link-access";
  const isArchived = Boolean(raw.isArchived || raw.isTrashed);
  const type = raw.type === "map" || raw.appType === "atlas" ? "map" : "canvas";
  const diagrams = Array.isArray(raw.diagrams) ? raw.diagrams : [];
  return {
    id: String(raw.id || ""),
    title: String(raw.title || "Untitled File"),
    type,
    appType: typeof raw.appType === "string" ? raw.appType : "sketch",
    folderId: typeof raw.folderId === "string" ? raw.folderId : "",
    authorId: typeof raw.ownerId === "string" ? raw.ownerId : void 0,
    authorName: typeof raw.authorName === "string" ? raw.authorName : "Workspace Member",
    isPrivate: Boolean(raw.isPrivate ?? shareMode === "private"),
    isArchived,
    archivedAt: isArchived ? typeof raw.archivedAt === "string" ? raw.archivedAt : updatedIso : null,
    linkAccess: inferredLinkAccess,
    documentMarkdown: typeof raw.proposalMarkdown === "string" ? raw.proposalMarkdown : void 0,
    diagrams,
    elementCount: Array.isArray(raw.elements) ? raw.elements.length : 0,
    createdAt: createdIso,
    updatedAt: updatedIso
  };
}

// server/routes/phase1ApiRoutes.ts
function safeAsync(fn) {
  return (req, res, next) => {
    void fn(req, res).catch(next);
  };
}
var VALID_DIAGRAM_TYPES = /* @__PURE__ */ new Set([
  "freeform-diagram",
  "cloud-architecture-diagram",
  "flowchart-diagram",
  "entity-relationship-diagram",
  "sequence-diagram",
  "bpmn-diagram"
]);
function normalizeWorkspacePayload(raw) {
  return {
    version: 1,
    updatedAt: raw?.updatedAt || (/* @__PURE__ */ new Date()).toISOString(),
    scenes: Array.isArray(raw?.scenes) ? [...raw.scenes] : [],
    folders: Array.isArray(raw?.folders) ? [...raw.folders] : [],
    libraries: Array.isArray(raw?.libraries) ? [...raw.libraries] : [],
    folderContexts: raw?.folderContexts && typeof raw.folderContexts === "object" ? { ...raw.folderContexts } : {},
    ...Array.isArray(raw?.projectSpaces) ? { projectSpaces: [...raw.projectSpaces] } : {},
    ...Array.isArray(raw?.notifications) ? { notifications: [...raw.notifications] } : {}
  };
}
function getSceneArray(ws) {
  return ws.scenes.filter((s) => Boolean(s && typeof s === "object"));
}
function getFolderArray(ws) {
  return ws.folders.filter((f) => Boolean(f && typeof f === "object" && typeof f.id === "string"));
}
function getActorPlan() {
  const raw = String(process.env.WORKSPACE_PLAN_TIER || "business").trim().toLowerCase();
  if (raw === "free" || raw === "business" || raw === "business_plus" || raw === "enterprise" || raw === "starter_legacy") {
    return raw;
  }
  return "business";
}
function registerPhase1ApiRoutes(app, deps) {
  const {
    dataDir,
    requireAuth,
    governanceStore,
    readPersistedWorkspace,
    writePersistedWorkspace
  } = deps;
  const profilesFile = path7.join(dataDir, "user-profiles.json");
  const teamSettingsFile = path7.join(dataDir, "team-settings.json");
  async function readJsonMap(filePath) {
    try {
      const raw = await fs7.readFile(filePath, "utf-8");
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  async function writeJsonMap(filePath, data) {
    await safeAtomicWriteFile(filePath, JSON.stringify(data, null, 2), 384);
  }
  app.get("/api/me", requireAuth("read"), safeAsync(async (req, res) => {
    const auth = req.velumAuth;
    if (!auth) {
      res.status(401).json({ ok: false, error: "Authentication required." });
      return;
    }
    const profiles = await readJsonMap(profilesFile);
    const existing = profiles[auth.uid];
    const profile = existing || {
      uid: auth.uid,
      displayName: auth.actor || "Workspace Member",
      email: auth.email || "",
      authProvider: auth.kind === "firebase" ? "google" : auth.kind === "guest-session" ? "guest" : "password",
      themeMode: "system",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const gov = await governanceStore.getPublicSnapshot();
    const matchedMember = auth.email ? gov.members.find((m) => m.email.toLowerCase() === auth.email.toLowerCase()) : void 0;
    res.json({
      ok: true,
      user: profile,
      role: matchedMember ? normalizeTeamRole(matchedMember.role) : auth.scope === "admin" ? "admin" : "member",
      plan: getActorPlan()
    });
  }));
  app.patch("/api/me", requireAuth("read-write"), safeAsync(async (req, res) => {
    const auth = req.velumAuth;
    if (!auth) {
      res.status(401).json({ ok: false, error: "Authentication required." });
      return;
    }
    const profiles = await readJsonMap(profilesFile);
    const prev = profiles[auth.uid];
    const nextDisplayName = typeof req.body?.displayName === "string" && req.body.displayName.trim() ? req.body.displayName.trim().slice(0, 120) : prev?.displayName || auth.actor || "Workspace Member";
    const nextThemeMode = req.body?.themeMode !== void 0 ? sanitizeUserThemeMode(req.body.themeMode) : prev?.themeMode || "system";
    const next = {
      uid: auth.uid,
      displayName: nextDisplayName,
      email: prev?.email || auth.email || "",
      avatarUrl: typeof req.body?.avatarUrl === "string" && req.body.avatarUrl.startsWith("https://") ? req.body.avatarUrl.slice(0, 500) : prev?.avatarUrl,
      authProvider: prev?.authProvider || (auth.kind === "firebase" ? "google" : auth.kind === "guest-session" ? "guest" : "password"),
      themeMode: nextThemeMode,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    profiles[auth.uid] = next;
    await writeJsonMap(profilesFile, profiles);
    res.json({ ok: true, user: next });
  }));
  app.get("/api/teams", requireAuth("read"), async (_req, res) => {
    const gov = await governanceStore.getPublicSnapshot();
    const overrides = await readJsonMap(teamSettingsFile);
    const plan = getActorPlan();
    const orgName = gov.policies.domainCaptureEnabled && gov.policies.verifiedDomain ? gov.policies.verifiedDomain : "Calque Workspace Org";
    const teams = gov.teams.map((t) => {
      const ov = overrides[t.id] || {};
      return {
        id: t.id,
        name: t.name,
        description: t.description || "",
        organization: {
          id: "org_primary",
          name: orgName,
          slug: "calque-primary",
          createdAt: t.createdAt
        },
        defaultDiagramFormat: sanitizeDiagramFormat(ov.defaultDiagramFormat),
        allowedEmailDomain: ov.allowedEmailDomain !== void 0 ? ov.allowedEmailDomain : gov.policies.verifiedDomain || null,
        autoJoinEnabled: ov.autoJoinEnabled !== void 0 ? Boolean(ov.autoJoinEnabled) : Boolean(gov.policies.domainCaptureEnabled),
        memberEmails: Array.isArray(t.memberEmails) ? t.memberEmails : [],
        plan,
        createdAt: t.createdAt
      };
    });
    res.json({ ok: true, teams, limits: PLAN_LIMITS[plan] });
  });
  app.patch("/api/teams/:teamId", requireAuth("admin"), async (req, res) => {
    const teamId = String(req.params.teamId || "").trim();
    const gov = await governanceStore.getPublicSnapshot();
    if (!gov.teams.some((t) => t.id === teamId)) {
      res.status(404).json({ ok: false, error: "Team not found." });
      return;
    }
    const overrides = await readJsonMap(teamSettingsFile);
    const prev = overrides[teamId] || {};
    const next = {
      defaultDiagramFormat: req.body?.defaultDiagramFormat !== void 0 ? sanitizeDiagramFormat(req.body.defaultDiagramFormat) : prev.defaultDiagramFormat || "freeform",
      allowedEmailDomain: req.body?.allowedEmailDomain === null ? null : typeof req.body?.allowedEmailDomain === "string" ? req.body.allowedEmailDomain.trim().toLowerCase().replace(/^@+/, "").slice(0, 120) || null : prev.allowedEmailDomain ?? null,
      autoJoinEnabled: typeof req.body?.autoJoinEnabled === "boolean" ? req.body.autoJoinEnabled : Boolean(prev.autoJoinEnabled)
    };
    overrides[teamId] = next;
    await writeJsonMap(teamSettingsFile, overrides);
    res.json({ ok: true, teamId, settings: next });
  });
  app.get("/api/folders", requireAuth("read"), async (_req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    res.json({ ok: true, folders: getFolderArray(ws) });
  });
  app.post("/api/folders", requireAuth("read-write"), async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 100) : "";
    if (!name) {
      res.status(400).json({ ok: false, error: "Folder name is required." });
      return;
    }
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const folders = getFolderArray(ws);
    const parentCheck = validateFolderParent(folders, req.body?.parentId);
    if (!parentCheck.ok) {
      res.status(400).json({ ok: false, error: parentCheck.error });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const created = {
      id: `folder_${crypto4.randomBytes(6).toString("hex")}`,
      name,
      parentId: parentCheck.parentId,
      color: typeof req.body?.color === "string" ? req.body.color.slice(0, 24) : "#4f46e5",
      iconName: typeof req.body?.iconName === "string" ? req.body.iconName.slice(0, 40) : "folder",
      createdAt: now,
      updatedAt: now
    };
    ws.folders.push(created);
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.status(201).json({ ok: true, folder: created, depth: parentCheck.depth });
  });
  app.get("/api/folders/:folderId", requireAuth("read"), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const found = getFolderArray(ws).find((f) => f.id === req.params.folderId);
    if (!found) {
      res.status(404).json({ ok: false, error: "Folder not found." });
      return;
    }
    res.json({ ok: true, folder: found });
  });
  app.put("/api/folders/:folderId", requireAuth("read-write"), async (req, res) => {
    const folderId = String(req.params.folderId || "");
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const folders = getFolderArray(ws);
    const idx = folders.findIndex((f) => f.id === folderId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: "Folder not found." });
      return;
    }
    const current = folders[idx];
    let nextParentId = current.parentId || "";
    if (req.body?.parentId !== void 0) {
      const parentCheck = validateFolderParent(folders, req.body.parentId, folderId);
      if (!parentCheck.ok) {
        res.status(400).json({ ok: false, error: parentCheck.error });
        return;
      }
      nextParentId = parentCheck.parentId;
    }
    const updated = {
      ...current,
      name: typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 100) : current.name,
      parentId: nextParentId,
      color: typeof req.body?.color === "string" ? req.body.color.slice(0, 24) : current.color,
      iconName: typeof req.body?.iconName === "string" ? req.body.iconName.slice(0, 40) : current.iconName,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    folders[idx] = updated;
    ws.folders = folders;
    ws.updatedAt = updated.updatedAt;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, folder: updated });
  });
  app.delete("/api/folders/:folderId", requireAuth("read-write"), async (req, res) => {
    const folderId = String(req.params.folderId || "");
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const folders = getFolderArray(ws);
    const target = folders.find((f) => f.id === folderId);
    if (!target) {
      res.status(404).json({ ok: false, error: "Folder not found." });
      return;
    }
    ws.folders = folders.filter((f) => f.id !== folderId).map((f) => f.parentId === folderId ? { ...f, parentId: "" } : f);
    ws.scenes = getSceneArray(ws).map(
      (sc) => sc.folderId === folderId ? { ...sc, folderId: "" } : sc
    );
    ws.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    await writePersistedWorkspace(ws);
    res.json({ ok: true, deletedFolderId: folderId });
  });
  app.get("/api/files", requireAuth("read"), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const projected = getSceneArray(ws).map(projectSceneToApiFile);
    const sort = typeof req.query.sort === "string" ? req.query.sort : "-updatedAt";
    const type = req.query.type === "canvas" || req.query.type === "map" ? req.query.type : void 0;
    const page = paginateWorkspaceFiles(projected, {
      folderId: typeof req.query.folderId === "string" ? req.query.folderId : void 0,
      author: typeof req.query.author === "string" ? req.query.author : void 0,
      type,
      includeArchived: req.query.includeArchived === "true" || req.query.archived === "true",
      sort,
      limit: req.query.limit ? Number(req.query.limit) : 100,
      cursor: typeof req.query.cursor === "string" ? req.query.cursor : void 0
    });
    res.json({ ok: true, files: page.items, total: page.total, nextCursor: page.nextCursor });
  });
  app.post("/api/files", requireAuth("read-write"), async (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 160) : "";
    if (!title) {
      res.status(400).json({ ok: false, error: "File title is required." });
      return;
    }
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const activeCount = scenes.filter((s) => !s.isArchived && !s.isTrashed).length;
    const quota = canCreateActiveFileForPlan(getActorPlan(), activeCount);
    if (!quota.ok) {
      res.status(quota.status).json({ ok: false, error: quota.error });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const type = req.body?.type === "map" ? "map" : "canvas";
    const linkAccess = isValidLinkAccessMode(req.body?.linkAccess) ? req.body.linkAccess : "no-link-access";
    const id = `file_${crypto4.randomBytes(6).toString("hex")}`;
    const newScene = {
      id,
      title,
      type,
      appType: type === "map" ? "atlas" : typeof req.body?.appType === "string" ? req.body.appType : "sketch",
      folderId: typeof req.body?.folderId === "string" ? req.body.folderId : "",
      ownerId: req.velumAuth?.uid || "local",
      authorName: req.velumAuth?.actor || "Workspace Member",
      isPrivate: Boolean(req.body?.isPrivate ?? linkAccess === "no-link-access"),
      isArchived: false,
      isTrashed: false,
      archivedAt: null,
      linkAccess,
      shareMode: linkAccess === "publicly-editable" || linkAccess === "anyone-with-link-can-edit" ? "edit" : linkAccess === "publicly-viewable" ? "view" : "private",
      proposalMarkdown: typeof req.body?.document === "string" ? req.body.document.slice(0, 3e4) : "",
      elements: Array.isArray(req.body?.elements) ? req.body.elements : [],
      diagrams: Array.isArray(req.body?.diagrams) ? req.body.diagrams : [],
      appState: { viewBackgroundColor: "#ffffff", gridSize: null },
      createdAt: now,
      updatedAt: now
    };
    ws.scenes.unshift(newScene);
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.status(201).json({ ok: true, file: projectSceneToApiFile(newScene) });
  });
  app.get("/api/files/:fileId", requireAuth("read"), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const found = getSceneArray(ws).find((s) => s.id === req.params.fileId);
    if (!found) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    res.json({ ok: true, file: projectSceneToApiFile(found) });
  });
  app.put("/api/files/:fileId", requireAuth("read-write"), async (req, res) => {
    const fileId = String(req.params.fileId || "");
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const idx = scenes.findIndex((s) => s.id === fileId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    const current = { ...scenes[idx] };
    if (req.body?.isArchived === false && (current.isArchived || current.isTrashed)) {
      const activeCount = scenes.filter((s) => !s.isArchived && !s.isTrashed).length;
      const quota = canCreateActiveFileForPlan(getActorPlan(), activeCount);
      if (!quota.ok) {
        res.status(quota.status).json({ ok: false, error: quota.error });
        return;
      }
      current.isArchived = false;
      current.isTrashed = false;
      current.archivedAt = null;
    } else if (req.body?.isArchived === true) {
      current.isArchived = true;
      current.isTrashed = true;
      current.archivedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    if (typeof req.body?.title === "string" && req.body.title.trim()) {
      current.title = req.body.title.trim().slice(0, 160);
    }
    if (typeof req.body?.folderId === "string") {
      current.folderId = req.body.folderId;
    }
    if (typeof req.body?.isPrivate === "boolean") {
      current.isPrivate = req.body.isPrivate;
    }
    if (isValidLinkAccessMode(req.body?.linkAccess)) {
      current.linkAccess = req.body.linkAccess;
      current.shareMode = req.body.linkAccess === "publicly-editable" || req.body.linkAccess === "anyone-with-link-can-edit" ? "edit" : req.body.linkAccess === "publicly-viewable" ? "view" : "private";
    }
    if (typeof req.body?.document === "string") {
      current.proposalMarkdown = req.body.document.slice(0, 3e4);
    }
    if (Array.isArray(req.body?.elements)) {
      current.elements = req.body.elements;
    }
    current.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    scenes[idx] = current;
    ws.scenes = scenes;
    ws.updatedAt = String(current.updatedAt);
    await writePersistedWorkspace(ws);
    res.json({ ok: true, file: projectSceneToApiFile(current) });
  });
  app.delete("/api/files/:fileId", requireAuth("read-write"), async (req, res) => {
    const fileId = String(req.params.fileId || "");
    const permanent = req.query.permanent === "true";
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const idx = scenes.findIndex((s) => s.id === fileId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    const decision = evaluateFileDeleteAction(
      { isArchived: Boolean(scenes[idx].isArchived), isTrashed: Boolean(scenes[idx].isTrashed) },
      permanent
    );
    if (!decision.ok) {
      res.status(decision.status).json({ ok: false, error: decision.error });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (decision.action === "archive") {
      scenes[idx] = { ...scenes[idx], isArchived: true, isTrashed: true, archivedAt: now, updatedAt: now };
      ws.scenes = scenes;
      ws.updatedAt = now;
      await writePersistedWorkspace(ws);
      res.json({ ok: true, action: "archived", file: projectSceneToApiFile(scenes[idx]) });
      return;
    }
    ws.scenes = scenes.filter((s) => s.id !== fileId);
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, action: "deleted", deletedFileId: fileId });
  });
  app.get("/api/files/:fileId/diagrams", requireAuth("read"), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const file = getSceneArray(ws).find((s) => s.id === req.params.fileId);
    if (!file) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    const diagrams = Array.isArray(file.diagrams) ? file.diagrams : [];
    res.json({ ok: true, diagrams });
  });
  app.post("/api/files/:fileId/diagrams", requireAuth("read-write"), async (req, res) => {
    const fileId = String(req.params.fileId || "");
    const diagramType = String(req.body?.diagramType || "freeform-diagram");
    if (!VALID_DIAGRAM_TYPES.has(diagramType)) {
      res.status(400).json({ ok: false, error: `Unsupported diagramType: ${diagramType}` });
      return;
    }
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const idx = scenes.findIndex((s) => s.id === fileId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const diagram = {
      id: `dgm_${crypto4.randomBytes(6).toString("hex")}`,
      fileId,
      title: typeof req.body?.title === "string" && req.body.title.trim() ? req.body.title.trim().slice(0, 140) : "Untitled Diagram",
      diagramType,
      dslCode: typeof req.body?.code === "string" ? req.body.code.slice(0, 1e5) : void 0,
      freeformJson: req.body?.freeformJson && typeof req.body.freeformJson === "object" ? req.body.freeformJson : void 0,
      layoutOverrides: {},
      updatedAt: now
    };
    const prev = Array.isArray(scenes[idx].diagrams) ? scenes[idx].diagrams : [];
    scenes[idx] = { ...scenes[idx], diagrams: [...prev, diagram], updatedAt: now };
    ws.scenes = scenes;
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.status(201).json({ ok: true, diagram });
  });
  app.get("/api/files/:fileId/diagrams/:diagramId", requireAuth("read"), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const file = getSceneArray(ws).find((s) => s.id === req.params.fileId);
    if (!file) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    const diagrams = Array.isArray(file.diagrams) ? file.diagrams : [];
    const found = diagrams.find((d) => d.id === req.params.diagramId);
    if (!found) {
      res.status(404).json({ ok: false, error: "Diagram not found." });
      return;
    }
    res.json({ ok: true, diagram: found });
  });
  app.put("/api/files/:fileId/diagrams/:diagramId", requireAuth("read-write"), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const fIdx = scenes.findIndex((s) => s.id === req.params.fileId);
    if (fIdx < 0) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    const diagrams = Array.isArray(scenes[fIdx].diagrams) ? [...scenes[fIdx].diagrams] : [];
    const dIdx = diagrams.findIndex((d) => d.id === req.params.diagramId);
    if (dIdx < 0) {
      res.status(404).json({ ok: false, error: "Diagram not found." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const current = diagrams[dIdx];
    const updated = {
      ...current,
      title: typeof req.body?.title === "string" && req.body.title.trim() ? req.body.title.trim().slice(0, 140) : current.title,
      dslCode: typeof req.body?.code === "string" ? req.body.code.slice(0, 1e5) : current.dslCode,
      freeformJson: req.body?.freeformJson && typeof req.body.freeformJson === "object" ? req.body.freeformJson : current.freeformJson,
      layoutOverrides: req.body?.layoutOverrides && typeof req.body.layoutOverrides === "object" ? req.body.layoutOverrides : current.layoutOverrides,
      updatedAt: now
    };
    diagrams[dIdx] = updated;
    scenes[fIdx] = { ...scenes[fIdx], diagrams, updatedAt: now };
    ws.scenes = scenes;
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, diagram: updated });
  });
  app.delete("/api/files/:fileId/diagrams/:diagramId", requireAuth("read-write"), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const fIdx = scenes.findIndex((s) => s.id === req.params.fileId);
    if (fIdx < 0) {
      res.status(404).json({ ok: false, error: "File not found." });
      return;
    }
    const diagrams = Array.isArray(scenes[fIdx].diagrams) ? scenes[fIdx].diagrams : [];
    const next = diagrams.filter((d) => d.id !== req.params.diagramId);
    if (next.length === diagrams.length) {
      res.status(404).json({ ok: false, error: "Diagram not found." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    scenes[fIdx] = { ...scenes[fIdx], diagrams: next, updatedAt: now };
    ws.scenes = scenes;
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, deletedDiagramId: req.params.diagramId });
  });
}

// server/routes/phase2DiagramRoutes.ts
import crypto5 from "node:crypto";
import fs8 from "node:fs/promises";
import path8 from "node:path";

// src/utils/freeformDiagramEngine.ts
var FREEFORM_SHAPES = [
  "rectangle",
  "oval",
  "circle",
  "ellipse",
  "diamond",
  "hexagon",
  "parallelogram",
  "trapezoid",
  "triangle",
  "cylinder",
  "document",
  "star"
];
var FREEFORM_ICON_SIZES = ["sm", "md", "lg", "xl"];
var FREEFORM_ARROWHEADS = [
  "arrow",
  "bar",
  "dot",
  "triangle",
  "crowFootSingle",
  "crowFootMany"
];
var FREEFORM_LINE_STYLES = ["solid", "dashed", "dotted"];
var FREEFORM_CONNECTOR_STYLES = ["elbow", "straight", "arc"];
var LIGHT_PALETTE = {
  white: { stroke: "#b4b9c2", fill: "#ffffff", groupFill: "rgba(255,255,255,0.92)", text: "#111827" },
  yellow: { stroke: "#a68219", fill: "#faf8f1", groupFill: "rgba(250,248,241,0.55)", text: "#5c450a" },
  green: { stroke: "#2f7a4a", fill: "#f2f8f4", groupFill: "rgba(242,248,244,0.55)", text: "#174428" },
  blue: { stroke: "#3b66b0", fill: "#f3f6fb", groupFill: "rgba(243,246,251,0.55)", text: "#1e3a6d" },
  purple: { stroke: "#7e49ab", fill: "#f7f4fa", groupFill: "rgba(247,244,250,0.55)", text: "#422261" },
  red: { stroke: "#b53838", fill: "#faf3f3", groupFill: "rgba(250,243,243,0.55)", text: "#6e1c1c" },
  orange: { stroke: "#bd5c28", fill: "#faf4f0", groupFill: "rgba(250,244,240,0.55)", text: "#6d3011" },
  black: { stroke: "#18181b", fill: "#f4f4f5", groupFill: "rgba(244,244,245,0.65)", text: "#111827" },
  teal: { stroke: "#227873", fill: "#f2f8f8", groupFill: "rgba(242,248,248,0.55)", text: "#134642" },
  gray: { stroke: "#6b7280", fill: "#f9fafb", groupFill: "rgba(249,250,251,0.65)", text: "#1f2937" },
  lightblue: { stroke: "#2c7ea8", fill: "#f2f8fb", groupFill: "rgba(242,248,251,0.55)", text: "#15445c" }
};
var DARK_PALETTE = {
  white: { stroke: "#94a3b8", fill: "#1e293b", groupFill: "rgba(30,41,59,0.45)", text: "#f8fafc" },
  yellow: { stroke: "#facc15", fill: "#422006", groupFill: "rgba(66,32,6,0.42)", text: "#fef08a" },
  green: { stroke: "#4ade80", fill: "#052e16", groupFill: "rgba(5,46,22,0.45)", text: "#bbf7d0" },
  blue: { stroke: "#60a5fa", fill: "#172554", groupFill: "rgba(23,37,84,0.45)", text: "#bfdbfe" },
  purple: { stroke: "#a78bfa", fill: "#2e1065", groupFill: "rgba(46,16,101,0.45)", text: "#ddd6fe" },
  red: { stroke: "#f87171", fill: "#450a0a", groupFill: "rgba(69,10,10,0.45)", text: "#fecaca" },
  orange: { stroke: "#fb923c", fill: "#431407", groupFill: "rgba(67,20,7,0.45)", text: "#fed7aa" },
  black: { stroke: "#cbd5e1", fill: "#0f172a", groupFill: "rgba(15,23,42,0.55)", text: "#f1f5f9" },
  teal: { stroke: "#2dd4bf", fill: "#042f2e", groupFill: "rgba(4,47,46,0.45)", text: "#99f6e4" },
  gray: { stroke: "#94a3b8", fill: "#1e293b", groupFill: "rgba(30,41,59,0.42)", text: "#e2e8f0" },
  lightblue: { stroke: "#38bdf8", fill: "#082f49", groupFill: "rgba(8,47,73,0.45)", text: "#bae6fd" }
};
function hexToRgb(hex) {
  const clean = hex.trim().replace(/^#/, "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.length === 6 ? clean : null;
  if (!full || !/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16)
  ];
}
function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}
function resolveDiagramColor(color, theme = "light") {
  const key = (color || "white").trim().toLowerCase();
  const palette = theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
  if (key in palette) return palette[key];
  const rgb = hexToRgb(key);
  if (rgb) {
    const [r, g, b] = rgb;
    if (theme === "dark") {
      return {
        stroke: rgbToHex(r + (255 - r) * 0.35, g + (255 - g) * 0.35, b + (255 - b) * 0.35),
        fill: rgbToHex(r * 0.24, g * 0.24, b * 0.24),
        groupFill: `rgba(${Math.round(r * 0.24)},${Math.round(g * 0.24)},${Math.round(b * 0.24)},0.45)`,
        text: "#f1f5f9"
      };
    }
    return {
      stroke: rgbToHex(r * 0.72, g * 0.72, b * 0.72),
      fill: rgbToHex(r + (255 - r) * 0.78, g + (255 - g) * 0.78, b + (255 - b) * 0.78),
      groupFill: `rgba(${r},${g},${b},0.16)`,
      text: "#0f172a"
    };
  }
  return palette.blue;
}
var VALID_SHAPES = new Set(FREEFORM_SHAPES);
var VALID_ICON_SIZES = new Set(FREEFORM_ICON_SIZES);
var VALID_ARROWHEADS = new Set(FREEFORM_ARROWHEADS);
var VALID_LINE_STYLES = new Set(FREEFORM_LINE_STYLES);
var VALID_CONN_STYLES = new Set(FREEFORM_CONNECTOR_STYLES);
function isNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function validateFreeformDiagramJson(raw) {
  const issues = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      diagram: null,
      issues: [{ path: "$", message: "Freeform diagram must be a JSON object.", severity: "error" }]
    };
  }
  const obj = raw;
  if (!Array.isArray(obj.elements)) {
    return {
      ok: false,
      diagram: null,
      issues: [{ path: "$.elements", message: 'Missing required "elements" array.', severity: "error" }]
    };
  }
  const normalized = [];
  const ids = /* @__PURE__ */ new Set();
  const groupIds = /* @__PURE__ */ new Set();
  obj.elements.forEach((entry, idx) => {
    const p = `$.elements[${idx}]`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      issues.push({ path: p, message: "Element must be an object.", severity: "error" });
      return;
    }
    const el = entry;
    const tag = String(el.tag || "");
    if (tag === "Shape") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Shape requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      const shape = String(el.shape || "rectangle");
      if (!VALID_SHAPES.has(shape)) {
        issues.push({ path: `${p}.shape`, message: `Unsupported shape "${shape}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Shape",
        id: el.id,
        shape,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 150,
        height: isNum(el.height) && el.height > 0 ? el.height : 60
      });
      return;
    }
    if (tag === "Icon") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Icon requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      if (typeof el.icon !== "string" || !el.icon.trim()) {
        issues.push({ path: `${p}.icon`, message: "Icon requires an icon name.", severity: "error" });
        return;
      }
      const size = String(el.size || "md");
      if (!VALID_ICON_SIZES.has(size)) {
        issues.push({ path: `${p}.size`, message: `Invalid icon size "${size}". Use sm|md|lg|xl.`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Icon",
        id: el.id,
        icon: el.icon,
        size,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0
      });
      return;
    }
    if (tag === "Textbox") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Textbox requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Textbox",
        id: el.id,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 180,
        height: isNum(el.height) && el.height > 0 ? el.height : 48,
        texts: Array.isArray(el.texts) ? el.texts : []
      });
      return;
    }
    if (tag === "Group") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Group requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      groupIds.add(el.id);
      normalized.push({
        ...el,
        tag: "Group",
        id: el.id,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 280,
        height: isNum(el.height) && el.height > 0 ? el.height : 180
      });
      return;
    }
    if (tag === "Divider") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Divider requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      const x = isNum(el.x) ? el.x : 0;
      const y = isNum(el.y) ? el.y : 0;
      const len = isNum(el.length) && el.length > 0 ? el.length : 280;
      let start = [x, y];
      let end = el.orientation === "horizontal" ? [x + len, y] : [x, y + len];
      if (Array.isArray(el.start) && el.start.length === 2 && isNum(el.start[0]) && isNum(el.start[1])) {
        start = [el.start[0], el.start[1]];
      }
      if (Array.isArray(el.end) && el.end.length === 2 && isNum(el.end[0]) && isNum(el.end[1])) {
        end = [el.end[0], el.end[1]];
      }
      const lineStyle = el.lineStyle !== void 0 ? String(el.lineStyle) : "dashed";
      if (!VALID_LINE_STYLES.has(lineStyle)) {
        issues.push({ path: `${p}.lineStyle`, message: `Invalid lineStyle "${lineStyle}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Divider",
        id: el.id,
        x,
        y,
        start,
        end,
        bend: isNum(el.bend) ? el.bend : 0,
        lineStyle
      });
      return;
    }
    if (tag === "Relationship") {
      if (typeof el.from !== "string" || !el.from.trim() || typeof el.to !== "string" || !el.to.trim()) {
        issues.push({ path: p, message: 'Relationship requires non-empty "from" and "to" element IDs.', severity: "error" });
        return;
      }
      if (el.startArrowhead !== void 0 && el.startArrowhead !== null && !VALID_ARROWHEADS.has(String(el.startArrowhead))) {
        issues.push({ path: `${p}.startArrowhead`, message: `Invalid arrowhead "${String(el.startArrowhead)}".`, severity: "error" });
        return;
      }
      if (el.endArrowhead !== void 0 && el.endArrowhead !== null && !VALID_ARROWHEADS.has(String(el.endArrowhead))) {
        issues.push({ path: `${p}.endArrowhead`, message: `Invalid arrowhead "${String(el.endArrowhead)}".`, severity: "error" });
        return;
      }
      const lineStyle = el.lineStyle !== void 0 ? String(el.lineStyle) : "solid";
      if (!VALID_LINE_STYLES.has(lineStyle)) {
        issues.push({ path: `${p}.lineStyle`, message: `Invalid lineStyle "${lineStyle}".`, severity: "error" });
        return;
      }
      const connStyle = el.connectorStyle !== void 0 ? String(el.connectorStyle) : "elbow";
      if (!VALID_CONN_STYLES.has(connStyle)) {
        issues.push({ path: `${p}.connectorStyle`, message: `Invalid connectorStyle "${connStyle}".`, severity: "error" });
        return;
      }
      normalized.push({
        ...el,
        tag: "Relationship",
        from: el.from,
        to: el.to,
        startArrowhead: el.startArrowhead ?? null,
        endArrowhead: el.endArrowhead === void 0 ? "arrow" : el.endArrowhead,
        lineStyle,
        connectorStyle: connStyle
      });
      return;
    }
    issues.push({
      path: `${p}.tag`,
      message: `Unknown element tag "${tag}". Expected Shape|Icon|Textbox|Group|Divider|Relationship.`,
      severity: "error"
    });
  });
  normalized.forEach((el, idx) => {
    const p = `$.elements[${idx}]`;
    if ("containerId" in el && el.containerId && !groupIds.has(el.containerId)) {
      issues.push({
        path: `${p}.containerId`,
        message: `Container group "${el.containerId}" does not exist.`,
        severity: "warning"
      });
    }
    if (el.tag === "Relationship") {
      if (!ids.has(el.from)) {
        issues.push({ path: `${p}.from`, message: `Source element "${el.from}" does not exist.`, severity: "error" });
      }
      if (!ids.has(el.to)) {
        issues.push({ path: `${p}.to`, message: `Target element "${el.to}" does not exist.`, severity: "error" });
      }
    }
  });
  const hasErrors = issues.some((i) => i.severity === "error");
  return {
    ok: !hasErrors,
    diagram: {
      title: typeof obj.title === "string" ? obj.title : void 0,
      elements: normalized
    },
    issues
  };
}
function parseFreeformEraserdiagram(raw) {
  const trimmed = raw.trim();
  const body = trimmed.replace(/^freeform-diagram\s*\r?\n\r?\n/i, "");
  try {
    const parsed = JSON.parse(body);
    return validateFreeformDiagramJson(parsed);
  } catch (err) {
    return {
      ok: false,
      diagram: null,
      issues: [
        {
          path: "$",
          message: `Invalid Freeform JSON: ${err instanceof Error ? err.message : "parse error"}`,
          severity: "error"
        }
      ]
    };
  }
}
function escapeXml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function getElementBounds(el) {
  if (el.tag === "Shape" || el.tag === "Group" || el.tag === "Textbox") {
    return { x: el.x, y: el.y, w: el.width, h: el.height };
  }
  if (el.tag === "Icon") {
    const s = el.size === "xl" ? 72 : el.size === "lg" ? 56 : el.size === "sm" ? 32 : 44;
    return { x: el.x, y: el.y, w: s, h: s };
  }
  if (el.tag === "Divider") {
    const minX = Math.min(el.start[0], el.end[0]);
    const minY = Math.min(el.start[1], el.end[1]);
    return {
      x: minX,
      y: minY,
      w: Math.max(8, Math.abs(el.end[0] - el.start[0])),
      h: Math.max(8, Math.abs(el.end[1] - el.start[1]))
    };
  }
  return null;
}
function renderFreeformToSvg(diagram, options = {}) {
  const theme = options.theme === "dark" ? "dark" : "light";
  const showBg = options.background !== false;
  const bg = theme === "dark" ? "#0f1115" : "#ffffff";
  const ink = theme === "dark" ? "#f8fafc" : "#0f172a";
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const boundsById = /* @__PURE__ */ new Map();
  for (const el of diagram.elements) {
    const b = getElementBounds(el);
    if (!b) continue;
    if ("id" in el && el.id) boundsById.set(el.id, b);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 640;
    maxY = 320;
  }
  const pad = 48;
  const vx = minX - pad;
  const vy = minY - pad - (diagram.title ? 28 : 0);
  const vw = Math.max(320, maxX - minX + pad * 2);
  const vh = Math.max(200, maxY - minY + pad * 2 + (diagram.title ? 28 : 0));
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}" font-family="Inter, system-ui, sans-serif">`,
    `<defs><marker id="ff-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${theme === "dark" ? "#94a3b8" : "#334155"}"/></marker></defs>`
  ];
  if (showBg) {
    parts.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bg}"/>`);
  }
  if (diagram.title) {
    parts.push(
      `<text x="${vx + 24}" y="${vy + 32}" font-size="16" font-weight="600" fill="${ink}">${escapeXml(diagram.title)}</text>`
    );
  }
  for (const el of diagram.elements) {
    if (el.tag !== "Group") continue;
    const c = resolveDiagramColor(el.color, theme);
    parts.push(
      `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="10" fill="${c.groupFill}" stroke="${c.stroke}" stroke-width="1.5" stroke-dasharray="6 4"/>`
    );
    if (el.title?.text) {
      parts.push(
        `<text x="${el.x + 12}" y="${el.y + 20}" font-size="12" font-weight="600" fill="${c.text}">${escapeXml(el.title.text)}</text>`
      );
    }
  }
  for (const el of diagram.elements) {
    if (el.tag !== "Divider") continue;
    const c = resolveDiagramColor(el.color || "gray", theme);
    const [sx, sy] = el.start;
    const [ex, ey] = el.end;
    const mx = (sx + ex) / 2 + (el.bend || 0);
    const my = (sy + ey) / 2;
    const dash = el.lineStyle === "dotted" ? "2 5" : el.lineStyle === "solid" ? "" : "6 5";
    parts.push(
      `<path d="M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`
    );
    if (el.label) {
      parts.push(
        `<text x="${mx}" y="${my - 6}" text-anchor="middle" font-size="11" fill="${c.stroke}">${escapeXml(el.label)}</text>`
      );
    }
  }
  for (const el of diagram.elements) {
    if (el.tag === "Shape") {
      const c = resolveDiagramColor(el.color, theme);
      const label = el.texts?.map((t) => t.text).join("\n") || "";
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      if (el.shape === "diamond") {
        parts.push(
          `<polygon points="${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else if (el.shape === "oval" || el.shape === "circle" || el.shape === "ellipse") {
        parts.push(
          `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else if (el.shape === "cylinder") {
        const ry = Math.min(12, el.height * 0.18);
        parts.push(
          `<path d="M ${el.x} ${el.y + ry} L ${el.x} ${el.y + el.height - ry} A ${el.width / 2} ${ry} 0 0 0 ${el.x + el.width} ${el.y + el.height - ry} L ${el.x + el.width} ${el.y + ry} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/><ellipse cx="${cx}" cy="${el.y + ry}" rx="${el.width / 2}" ry="${ry}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else {
        const rx = el.corners === "sharp" ? 0 : el.corners === "pill" ? el.height / 2 : 8;
        parts.push(
          `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${el.borderWidth || 1.5}"/>`
        );
      }
      if (label) {
        parts.push(
          `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="500" fill="${c.text}">${escapeXml(label)}</text>`
        );
      }
    } else if (el.tag === "Icon") {
      const b = boundsById.get(el.id);
      const c = resolveDiagramColor(el.color || "teal", theme);
      const label = el.texts?.map((t) => t.text).join(" ") || el.icon;
      parts.push(
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/><text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="${c.text}">${escapeXml(el.icon.slice(0, 4).toUpperCase())}</text><text x="${b.x + b.w / 2}" y="${b.y + b.h + 15}" text-anchor="middle" font-size="11" fill="${ink}">${escapeXml(label)}</text>`
      );
    } else if (el.tag === "Textbox") {
      const text = el.texts.map((t) => t.text).join(" ");
      parts.push(
        `<text x="${el.x + 6}" y="${el.y + 18}" font-size="12" fill="${ink}">${escapeXml(text)}</text>`
      );
    }
  }
  for (const el of diagram.elements) {
    if (el.tag !== "Relationship") continue;
    const fromB = boundsById.get(el.from);
    const toB = boundsById.get(el.to);
    if (!fromB || !toB) continue;
    const c = resolveDiagramColor(el.color || "gray", theme);
    const x1 = fromB.x + fromB.w / 2;
    const y1 = fromB.y + fromB.h / 2;
    const x2 = toB.x + toB.w / 2;
    const y2 = toB.y + toB.h / 2;
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const d = el.connectorStyle === "straight" ? `M ${x1} ${y1} L ${x2} ${y2}` : el.connectorStyle === "arc" ? `M ${x1} ${y1} Q ${midX} ${Math.min(y1, y2) - 42} ${x2} ${y2}` : `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    const dash = el.lineStyle === "dashed" ? "6 4" : el.lineStyle === "dotted" ? "2 4" : "";
    parts.push(
      `<path d="${d}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ""}${el.endArrowhead ? ' marker-end="url(#ff-arrow)"' : ""}/>`
    );
    if (el.label) {
      parts.push(
        `<text x="${midX}" y="${midY - 6}" text-anchor="middle" font-size="11" fill="${ink}">${escapeXml(el.label)}</text>`
      );
    }
  }
  parts.push("</svg>");
  return parts.join("\n");
}

// src/utils/bpmnDslEngine.ts
function unquote(s) {
  const t = s.trim();
  if (t.startsWith('"') && t.endsWith('"') || t.startsWith("'") && t.endsWith("'")) {
    return t.slice(1, -1);
  }
  return t;
}
function parseProps(bracket) {
  const out = {};
  if (!bracket) return out;
  const inner = bracket.trim().replace(/^\[|\]$/g, "");
  const parts = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"' && inner[i - 1] !== "\\") inQ = !inQ;
    if (ch === "," && !inQ) {
      parts.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur);
  for (const part of parts) {
    const colon = part.indexOf(":");
    if (colon < 1) continue;
    const k = part.slice(0, colon).trim().toLowerCase();
    const v = unquote(part.slice(colon + 1));
    out[k] = v;
  }
  return out;
}
function sanitizeId(raw) {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "node";
}
function parseBpmnDsl(source) {
  const parsed = {
    direction: "right",
    layout: "compact",
    colorMode: "pastel",
    styleMode: "shadow",
    typeface: "rough",
    textSize: "small",
    legendPosition: "top-right",
    legendItems: [],
    pools: [],
    connections: [],
    diagnostics: []
  };
  const lines = source.split(/\r?\n/);
  const poolNames = /* @__PURE__ */ new Set();
  const laneNames = /* @__PURE__ */ new Set();
  const objectByName = /* @__PURE__ */ new Map();
  let currentPool = null;
  let currentLane = null;
  let inLegend = false;
  let globalOrder = 0;
  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i].replace(/\/\/.*$/, "").trim();
    if (!rawLine) continue;
    if (inLegend) {
      if (rawLine === "}") {
        inLegend = false;
        continue;
      }
      parsed.legendItems.push(rawLine);
      continue;
    }
    if (rawLine === "}") {
      if (currentLane) {
        currentLane = null;
      } else if (currentPool) {
        currentPool = null;
      } else {
        parsed.diagnostics.push({
          line: lineNum,
          message: "Unexpected closing brace `}`.",
          severity: "error"
        });
      }
      continue;
    }
    const legendOpen = rawLine.match(/^legend(?:\s*(\[.*\]))?\s*\{$/i);
    if (legendOpen) {
      const p = parseProps(legendOpen[1]);
      if (p.position) parsed.legendPosition = p.position;
      inLegend = true;
      continue;
    }
    const titleMatch = rawLine.match(/^title\s+(.+)$/i);
    if (titleMatch && !currentPool) {
      parsed.title = unquote(titleMatch[1]);
      continue;
    }
    const dirMatch = rawLine.match(/^direction\s+(right|down)$/i);
    if (dirMatch && !currentPool) {
      parsed.direction = dirMatch[1].toLowerCase();
      continue;
    }
    const layoutMatch = rawLine.match(/^layout\s+(compact|sequential)$/i);
    if (layoutMatch && !currentPool) {
      parsed.layout = layoutMatch[1].toLowerCase();
      continue;
    }
    const cmMatch = rawLine.match(/^colorMode\s+(pastel|bold|outline)$/i);
    if (cmMatch && !currentPool) {
      parsed.colorMode = cmMatch[1].toLowerCase();
      continue;
    }
    const smMatch = rawLine.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
    if (smMatch && !currentPool) {
      parsed.styleMode = smMatch[1].toLowerCase();
      continue;
    }
    const tfMatch = rawLine.match(/^typeface\s+(rough|clean|mono)$/i);
    if (tfMatch && !currentPool) {
      parsed.typeface = tfMatch[1].toLowerCase();
      continue;
    }
    const tsMatch = rawLine.match(/^textSize\s+(small|medium|large)$/i);
    if (tsMatch && !currentPool) {
      parsed.textSize = tsMatch[1].toLowerCase();
      continue;
    }
    const blockMatch = rawLine.match(/^(".*?"|[^\[{]+?)(?:\s*(\[.*\]))?\s*\{$/);
    if (blockMatch) {
      const name = unquote(blockMatch[1]);
      const props = parseProps(blockMatch[2]);
      if (!currentPool) {
        const pool = {
          id: `pool_${sanitizeId(name)}_${parsed.pools.length}`,
          name,
          label: props.label || name,
          color: props.color || "blue",
          icon: props.icon,
          lanes: []
        };
        parsed.pools.push(pool);
        poolNames.add(name);
        currentPool = pool;
      } else if (!currentLane) {
        const lane = {
          id: `lane_${sanitizeId(name)}_${currentPool.lanes.length}`,
          name,
          label: props.label || name,
          poolId: currentPool.id,
          color: currentPool.color,
          // Inherits pool color by spec
          icon: props.icon,
          objects: []
        };
        currentPool.lanes.push(lane);
        laneNames.add(name);
        currentLane = lane;
      } else {
        parsed.diagnostics.push({
          line: lineNum,
          message: "BPMN supports Pool { Lane { Object } } (maximum 2 container levels).",
          severity: "error"
        });
      }
      continue;
    }
    const connMatch = rawLine.match(
      /^(".*?"|[^><\-]+?)\s*(-->|-->|<--|<-->|--|>|<|<>|-)\s*(".*?"|[^:\[]+?)(?:\s*:\s*([^\[]+?))?(?:\s*(\[.*\]))?$/
    );
    if (connMatch && !currentPool && !currentLane) {
      const fromName = unquote(connMatch[1]);
      const op = connMatch[2];
      const toName = unquote(connMatch[3]);
      const label = connMatch[4] ? unquote(connMatch[4]) : void 0;
      const props = parseProps(connMatch[5]);
      if (poolNames.has(fromName) || laneNames.has(fromName) || poolNames.has(toName) || laneNames.has(toName)) {
        parsed.diagnostics.push({
          line: lineNum,
          message: `Ignored BPMN connection targeting pool/lane directly: "${fromName} ${op} ${toName}".`,
          severity: "warning"
        });
        continue;
      }
      const flowType = op.includes("--") ? "message" : "sequence";
      parsed.connections.push({
        id: `conn_${parsed.connections.length + 1}`,
        from: fromName,
        to: toName,
        flowType,
        label: label || props.label,
        color: props.color,
        line: lineNum
      });
      continue;
    }
    if (currentPool) {
      if (!currentLane) {
        const autoLane = {
          id: `lane_default_${currentPool.lanes.length}`,
          name: `${currentPool.name} Main`,
          label: "Main",
          poolId: currentPool.id,
          color: currentPool.color,
          objects: []
        };
        currentPool.lanes.push(autoLane);
        currentLane = autoLane;
      }
      const objMatch = rawLine.match(/^(".*?"|[^\[]+?)(?:\s*(\[.*\]))?$/);
      if (objMatch) {
        const name = unquote(objMatch[1]);
        const props = parseProps(objMatch[2]);
        const kindRaw = (props.type || "activity").toLowerCase();
        const kind = kindRaw === "event" || kindRaw === "gateway" ? kindRaw : "activity";
        const obj = {
          id: `obj_${sanitizeId(name)}_${globalOrder}`,
          label: props.label || name,
          kind,
          poolId: currentPool.id,
          laneId: currentLane.id,
          color: props.color || currentLane.color,
          icon: props.icon,
          link: props.link,
          orderIndex: globalOrder++
        };
        currentLane.objects.push(obj);
        objectByName.set(name, obj);
      }
      continue;
    }
    parsed.diagnostics.push({
      line: lineNum,
      message: `Unrecognized BPMN statement: "${rawLine}".`,
      severity: "warning"
    });
  }
  if (currentLane || currentPool || inLegend) {
    parsed.diagnostics.push({
      line: lines.length,
      message: "Unclosed `{` block in BPMN diagram.",
      severity: "error"
    });
  }
  for (const c of parsed.connections) {
    if (!objectByName.has(c.from)) {
      parsed.diagnostics.push({
        line: c.line,
        message: `Connection source "${c.from}" is not defined inside any pool/lane.`,
        severity: "warning"
      });
    }
    if (!objectByName.has(c.to)) {
      parsed.diagnostics.push({
        line: c.line,
        message: `Connection target "${c.to}" is not defined inside any pool/lane.`,
        severity: "warning"
      });
    }
  }
  return parsed;
}
function layoutBpmnDiagram(parsed) {
  const pad = 32;
  const headerW = 44;
  const laneLabelW = 110;
  const cellW = 172;
  const laneH = 116;
  const objW = 128;
  const objH = 54;
  const poolGap = 28;
  const pools = [];
  const lanes = [];
  const objects = [];
  const rectByName = /* @__PURE__ */ new Map();
  let maxCols = 1;
  for (const pool of parsed.pools) {
    for (const lane of pool.lanes) {
      maxCols = Math.max(maxCols, lane.objects.length);
    }
  }
  const totalGlobalObjects = parsed.pools.reduce(
    (sum, p) => sum + p.lanes.reduce((s2, l) => s2 + l.objects.length, 0),
    0
  );
  const cols = parsed.layout === "sequential" ? Math.max(1, totalGlobalObjects) : Math.max(1, maxCols);
  let cursorY = pad + (parsed.title ? 32 : 0);
  let maxRight = 560;
  for (const pool of parsed.pools) {
    const laneCount = Math.max(1, pool.lanes.length);
    const poolW = headerW + laneLabelW + cols * cellW + 40;
    const poolH = laneCount * laneH;
    pools.push({ ...pool, x: pad, y: cursorY, width: poolW, height: poolH });
    let laneY = cursorY;
    for (const lane of pool.lanes) {
      lanes.push({
        ...lane,
        x: pad + headerW,
        y: laneY,
        width: poolW - headerW,
        height: laneH
      });
      lane.objects.forEach((obj, localIdx) => {
        const colIdx = parsed.layout === "sequential" ? obj.orderIndex : localIdx;
        const w = obj.kind === "activity" ? objW : 56;
        const h = obj.kind === "activity" ? objH : 56;
        const ox = pad + headerW + laneLabelW + colIdx * cellW + Math.round((cellW - w) / 2);
        const oy = laneY + Math.round((laneH - h) / 2);
        const rect = { x: ox, y: oy, width: w, height: h };
        objects.push({ ...obj, ...rect });
        rectByName.set(obj.label, rect);
        const key = obj.id.replace(/^obj_/, "").replace(/_\d+$/, "");
        if (!rectByName.has(key)) rectByName.set(key, rect);
      });
      laneY += laneH;
    }
    maxRight = Math.max(maxRight, pad + poolW + pad);
    cursorY += poolH + poolGap;
  }
  const connections = parsed.connections.map((conn) => {
    const a = rectByName.get(conn.from) || rectByName.get(sanitizeId(conn.from));
    const b = rectByName.get(conn.to) || rectByName.get(sanitizeId(conn.to));
    if (!a || !b) return null;
    const ax = a.x + a.width / 2;
    const ay = a.y + a.height / 2;
    const bx = b.x + b.width / 2;
    const by = b.y + b.height / 2;
    const midX = (ax + bx) / 2;
    return {
      ...conn,
      points: [
        [ax, ay],
        [midX, ay],
        [midX, by],
        [bx, by]
      ]
    };
  }).filter((x) => x !== null);
  return {
    width: Math.max(560, maxRight),
    height: Math.max(240, cursorY + pad),
    pools,
    lanes,
    objects,
    connections
  };
}
function formatBpmnDsl(source) {
  const parsed = parseBpmnDsl(source);
  const out = [];
  if (parsed.title) out.push(`title ${parsed.title}`);
  out.push(`direction ${parsed.direction}`);
  if (parsed.layout !== "compact") out.push(`layout ${parsed.layout}`);
  if (parsed.colorMode !== "pastel") out.push(`colorMode ${parsed.colorMode}`);
  if (parsed.styleMode !== "shadow") out.push(`styleMode ${parsed.styleMode}`);
  if (parsed.typeface !== "rough") out.push(`typeface ${parsed.typeface}`);
  if (parsed.textSize !== "small") out.push(`textSize ${parsed.textSize}`);
  out.push("");
  for (const pool of parsed.pools) {
    const pProps = [];
    if (pool.color) pProps.push(`color: ${pool.color}`);
    if (pool.icon) pProps.push(`icon: ${pool.icon}`);
    out.push(`${pool.name}${pProps.length ? ` [${pProps.join(", ")}]` : ""} {`);
    for (const lane of pool.lanes) {
      const lProps = [];
      if (lane.icon) lProps.push(`icon: ${lane.icon}`);
      out.push(`  ${lane.name}${lProps.length ? ` [${lProps.join(", ")}]` : ""} {`);
      for (const obj of lane.objects) {
        const oProps = [];
        if (obj.kind !== "activity") oProps.push(`type: ${obj.kind}`);
        if (obj.icon) oProps.push(`icon: ${obj.icon}`);
        out.push(`    ${obj.label}${oProps.length ? ` [${oProps.join(", ")}]` : ""}`);
      }
      out.push("  }");
    }
    out.push("}");
    out.push("");
  }
  for (const conn of parsed.connections) {
    const op = conn.flowType === "message" ? "-->" : ">";
    out.push(`${conn.from} ${op} ${conn.to}${conn.label ? `: ${conn.label}` : ""}`);
  }
  return out.join("\n").trim() + "\n";
}
function xmlEsc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function compileBpmnToXml(parsed) {
  const layout = layoutBpmnDiagram(parsed);
  const processLines = [];
  const shapeLines = [];
  const edgeLines = [];
  for (const pool of layout.pools) {
    shapeLines.push(
      `      <bpmndi:BPMNShape id="${xmlEsc(pool.id)}_di" bpmnElement="${xmlEsc(pool.id)}" isHorizontal="true">`,
      `        <dc:Bounds x="${pool.x}" y="${pool.y}" width="${pool.width}" height="${pool.height}"/>`,
      `      </bpmndi:BPMNShape>`
    );
  }
  for (const obj of layout.objects) {
    const tag = obj.kind === "event" ? "bpmn:task" : obj.kind === "gateway" ? "bpmn:exclusiveGateway" : "bpmn:task";
    processLines.push(`    <${tag} id="${xmlEsc(obj.id)}" name="${xmlEsc(obj.label)}"/>`);
    shapeLines.push(
      `      <bpmndi:BPMNShape id="${xmlEsc(obj.id)}_di" bpmnElement="${xmlEsc(obj.id)}">`,
      `        <dc:Bounds x="${obj.x}" y="${obj.y}" width="${obj.width}" height="${obj.height}"/>`,
      `      </bpmndi:BPMNShape>`
    );
  }
  layout.connections.forEach((conn, idx) => {
    const eid = `flow_${idx + 1}`;
    const src = layout.objects.find((o) => o.label === conn.from)?.id || conn.from;
    const tgt = layout.objects.find((o) => o.label === conn.to)?.id || conn.to;
    processLines.push(
      `    <bpmn:sequenceFlow id="${eid}" sourceRef="${xmlEsc(src)}" targetRef="${xmlEsc(tgt)}"${conn.label ? ` name="${xmlEsc(conn.label)}"` : ""}/>`
    );
    const wps = conn.points.map(([x, y]) => `        <di:waypoint x="${x}" y="${y}"/>`).join("\n");
    edgeLines.push(
      `      <bpmndi:BPMNEdge id="${eid}_di" bpmnElement="${eid}">
${wps}
      </bpmndi:BPMNEdge>`
    );
  });
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Definitions_1" targetNamespace="http://calque.dev/bpmn">`,
    `  <bpmn:process id="Process_1" isExecutable="false">`,
    ...processLines,
    `  </bpmn:process>`,
    `  <bpmndi:BPMNDiagram id="BPMNDiagram_1">`,
    `    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1">`,
    ...shapeLines,
    ...edgeLines,
    `    </bpmndi:BPMNPlane>`,
    `  </bpmndi:BPMNDiagram>`,
    `</bpmn:definitions>`
  ].join("\n");
}
function renderBpmnToSvg(parsed, options = {}) {
  const theme = options.theme === "dark" ? "dark" : "light";
  const layout = layoutBpmnDiagram(parsed);
  const bg = theme === "dark" ? "#0f1115" : "#ffffff";
  const ink = theme === "dark" ? "#f8fafc" : "#0f172a";
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" font-family="Inter, system-ui, sans-serif">`,
    `<rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="${bg}"/>`
  ];
  if (parsed.title) {
    parts.push(`<text x="32" y="34" font-size="16" font-weight="600" fill="${ink}">${xmlEsc(parsed.title)}</text>`);
  }
  for (const p of layout.pools) {
    const c = resolveDiagramColor(p.color, theme);
    parts.push(
      `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" rx="6" fill="${c.groupFill}" stroke="${c.stroke}" stroke-width="1.5"/>`,
      `<text x="${p.x + 22}" y="${p.y + p.height / 2}" font-size="12" font-weight="600" fill="${c.text}" text-anchor="middle" transform="rotate(-90 ${p.x + 22} ${p.y + p.height / 2})">${xmlEsc(p.label)}</text>`
    );
  }
  for (const l of layout.lanes) {
    const c = resolveDiagramColor(l.color, theme);
    parts.push(
      `<rect x="${l.x}" y="${l.y}" width="${l.width}" height="${l.height}" fill="none" stroke="${c.stroke}" stroke-width="1" stroke-dasharray="4 3"/>`,
      `<text x="${l.x + 14}" y="${l.y + l.height / 2 + 4}" font-size="11" font-weight="600" fill="${c.text}">${xmlEsc(l.label)}</text>`
    );
  }
  for (const o of layout.objects) {
    const c = resolveDiagramColor(o.color, theme);
    const cx = o.x + o.width / 2;
    const cy = o.y + o.height / 2;
    if (o.kind === "event") {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
    } else if (o.kind === "gateway") {
      parts.push(`<polygon points="${cx},${o.y} ${o.x + o.width},${cy} ${cx},${o.y + o.height} ${o.x},${cy}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
    } else {
      parts.push(`<rect x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`);
    }
    parts.push(`<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="500" fill="${c.text}">${xmlEsc(o.label)}</text>`);
  }
  for (const conn of layout.connections) {
    const c = resolveDiagramColor(conn.color || "gray", theme);
    const d = conn.points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
    parts.push(`<path d="${d}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${conn.flowType === "message" ? ' stroke-dasharray="5 4"' : ""}/>`);
  }
  parts.push("</svg>");
  return parts.join("\n");
}

// src/utils/architectDslEngine.ts
var ICON_ALIAS_MAP = {
  "aws-api-gateway": "gateway",
  "gcp-api-gateway": "gateway",
  "azure-api-management": "gateway",
  gateway: "gateway",
  "api-gateway": "gateway",
  envoy: "gateway",
  "aws-alb": "balancer",
  "aws-elb": "balancer",
  "aws-nlb": "balancer",
  "load-balancer": "balancer",
  balancer: "balancer",
  cdn: "cdn",
  cloudfront: "cdn",
  cloudflare: "cdn",
  "aws-cloudfront": "cdn",
  "aws-ec2": "service",
  "aws-ecs": "service",
  "aws-fargate": "service",
  "gcp-cloud-run": "service",
  "aws-eks": "k8s",
  "gcp-gke": "k8s",
  "azure-aks": "k8s",
  k8s: "k8s",
  kubernetes: "k8s",
  docker: "docker",
  container: "docker",
  service: "service",
  server: "service",
  compute: "service",
  "aws-lambda": "lambda",
  "gcp-functions": "lambda",
  "azure-functions": "lambda",
  lambda: "lambda",
  serverless: "lambda",
  "aws-rds": "database",
  "aws-aurora": "database",
  "aws-dynamodb": "database",
  "gcp-cloud-sql": "database",
  postgres: "postgres",
  postgresql: "postgres",
  mysql: "database",
  sqlite: "database",
  mongodb: "database",
  database: "database",
  db: "database",
  "aws-elasticache": "redis",
  redis: "redis",
  cache: "cache",
  memcached: "cache",
  "aws-sqs": "queue",
  "aws-sns": "queue",
  "aws-eventbridge": "queue",
  "aws-kinesis": "kafka",
  kafka: "kafka",
  redpanda: "kafka",
  pubsub: "queue",
  rabbitmq: "queue",
  queue: "queue",
  "aws-s3": "storage",
  "gcp-storage": "storage",
  "azure-blob": "storage",
  s3: "storage",
  storage: "storage",
  bucket: "storage",
  "aws-cognito": "auth",
  auth0: "auth",
  okta: "auth",
  auth: "auth",
  iam: "auth",
  lock: "lock",
  vault: "lock",
  kms: "lock",
  secrets: "lock",
  monitor: "monitor",
  datadog: "monitor",
  prometheus: "monitor",
  grafana: "monitor",
  observability: "monitor",
  logs: "monitor",
  user: "user",
  users: "user",
  person: "person",
  client: "webapp",
  web: "webapp",
  webapp: "webapp",
  browser: "browser",
  mobile: "mobile",
  ios: "mobile",
  android: "mobile",
  ai: "ai",
  llm: "ai",
  openai: "ai",
  gemini: "ai",
  analytics: "analytics",
  clickhouse: "analytics",
  bigquery: "analytics",
  snowflake: "analytics",
  cloud: "cloud",
  vpc: "cloud",
  external: "external"
};
function resolveIconKey(raw) {
  if (!raw) return "service";
  const normalized = raw.trim().toLowerCase().replace(/^["']|["']$/g, "");
  if (ICON_ALIAS_MAP[normalized]) return ICON_ALIAS_MAP[normalized];
  for (const [alias, key] of Object.entries(ICON_ALIAS_MAP)) {
    if (normalized.includes(alias)) return key;
  }
  return "service";
}
function stripInlineComment(line) {
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== "\\") {
      inQuote = !inQuote;
    } else if (!inQuote && ch === "/" && line[i + 1] === "/") {
      return line.slice(0, i);
    }
  }
  return line;
}
function unquote2(s) {
  const t = s.trim();
  if (t.startsWith('"') && t.endsWith('"') || t.startsWith("'") && t.endsWith("'")) {
    return t.slice(1, -1).replace(/\\n/g, "\n");
  }
  return t;
}
function parseBracketProperties(raw) {
  const props = {};
  const inner = raw.trim().replace(/^\[/, "").replace(/\]$/, "");
  if (!inner) return props;
  const parts = [];
  let current = "";
  let inQuote = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"' && inner[i - 1] !== "\\") {
      inQuote = !inQuote;
      current += ch;
    } else if (!inQuote && ch === ",") {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current);
  for (const part of parts) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const key = part.slice(0, colonIdx).trim();
    const val = unquote2(part.slice(colonIdx + 1));
    if (key) props[key] = val;
  }
  return props;
}
function parseEntityHeader(raw) {
  const bracketIdx = raw.indexOf("[");
  if (bracketIdx !== -1) {
    const endBracket = raw.lastIndexOf("]");
    const name = unquote2(raw.slice(0, bracketIdx));
    const props = endBracket > bracketIdx ? parseBracketProperties(raw.slice(bracketIdx, endBracket + 1)) : {};
    return { name, props };
  }
  return { name: unquote2(raw), props: {} };
}
function splitListRespectingQuotes(raw) {
  const items = [];
  let cur = "";
  let inQuote = false;
  let bracketDepth = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"' && raw[i - 1] !== "\\") inQuote = !inQuote;
    else if (!inQuote && ch === "[") bracketDepth++;
    else if (!inQuote && ch === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    else if (!inQuote && bracketDepth === 0 && ch === ",") {
      if (cur.trim()) items.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}
var CONNECTOR_OPS = ["<-->", "-->", "<--", "<>", "--", ">", "<", "-"];
function parseChainedConnectionExpr(expr) {
  const operands = [];
  const operators = [];
  let inQuote = false;
  let bracketDepth = 0;
  let segStart = 0;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '"' && expr[i - 1] !== "\\") {
      inQuote = !inQuote;
      continue;
    }
    if (inQuote) continue;
    if (ch === "[") {
      bracketDepth++;
      continue;
    }
    if (ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
      continue;
    }
    if (bracketDepth > 0) continue;
    let matchedOp = null;
    for (const op of CONNECTOR_OPS) {
      if (expr.startsWith(op, i)) {
        if (op === "-") {
          const prev = expr[i - 1] || "";
          const next = expr[i + 1] || "";
          if (!/\s/.test(prev) || !/\s/.test(next)) continue;
        }
        matchedOp = op;
        break;
      }
    }
    if (matchedOp) {
      const left = expr.slice(segStart, i).trim();
      if (!left) return null;
      operands.push(left);
      operators.push(matchedOp);
      i += matchedOp.length - 1;
      segStart = i + 1;
    }
  }
  if (operators.length === 0) return null;
  const tail = expr.slice(segStart).trim();
  if (!tail) return null;
  operands.push(tail);
  return { operands, operators };
}
function findConnectionColon(line) {
  let inQuote = false;
  let bracketDepth = 0;
  let sawConnector = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== "\\") {
      inQuote = !inQuote;
    } else if (!inQuote && ch === "[") {
      bracketDepth++;
    } else if (!inQuote && ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (!inQuote && bracketDepth === 0) {
      if (ch === ">" || ch === "<" || ch === "-") {
        sawConnector = true;
      } else if (ch === ":" && sawConnector) {
        return i;
      }
    }
  }
  return -1;
}
function detectArchitectDiagramType(source) {
  const lines = source.split(/\r?\n/).map((l) => stripInlineComment(l).trim()).filter(Boolean);
  for (const line of lines) {
    const explicit = line.match(/^type\s+(cloud|erd|sequence|flowchart)\b/i);
    if (explicit) {
      return explicit[1].toLowerCase();
    }
  }
  const hasErdRelation = lines.some(
    (l) => /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+){1,2}\s*(<>|<|>|-)\s*[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+){1,2}/.test(l)
  );
  const hasErdColumnLine = lines.some(
    (l) => /^[a-z_][a-z0-9_]*\s+(uuid|string|varchar|text|int|integer|bigint|float|decimal|boolean|bool|timestamp|date|datetime|json|jsonb|enum|char\(\d+\))(?:\s+(pk|fk|unique|uq|nn|not null|nullable|index))*\b/i.test(
      l
    )
  );
  const hasErdEnum = lines.some((l) => /^enum\s+[A-Za-z_][A-Za-z0-9_]*\s*\{/i.test(l));
  if (hasErdRelation || hasErdColumnLine || hasErdEnum) return "erd";
  const hasCloudGroup = lines.some((l) => /\[[^\]]*\]\s*\{$/.test(l));
  const hasSequenceSyntax = !hasCloudGroup && lines.some(
    (l) => /^(activate|deactivate)\s+\S+/i.test(l) && !/\[[^\]]*\]/.test(l) && !/[<>]/.test(l) || /^(alt|opt|loop|par|break)\s*(\[.*\])?\s*\{$/i.test(l) || /^}\s*else\s*(\[.*\])?\s*\{$/i.test(l) || /^note\s*\[/i.test(l)
  );
  if (hasSequenceSyntax) return "sequence";
  const hasFlowchartShape = lines.some(
    (l) => /\[[^\]]*\bshape\s*:\s*(oval|diamond|parallelogram|cylinder|document|rectangle)\b/i.test(l)
  );
  if (hasFlowchartShape) return "flowchart";
  return "cloud";
}
function parseErdDsl(lines, result) {
  const entityMap = /* @__PURE__ */ new Map();
  let activeEntity = null;
  let activeEntityOpenLine = 0;
  let activeEnum = null;
  let activeEnumOpenLine = 0;
  let inIndexesBlock = false;
  let inIndexesOpenLine = 0;
  if (!result.erdEnums) result.erdEnums = [];
  const ensureEntity = (name, props = {}) => {
    const cleanId = unquote2(name).trim();
    if (!cleanId) return null;
    const existing = entityMap.get(cleanId);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.color) existing.color = props.color;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.tags) {
        existing.tags = props.tags.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean);
      }
      return existing;
    }
    const entity = {
      id: cleanId,
      label: props.label || cleanId,
      color: props.color || "indigo",
      iconKey: props.icon ? resolveIconKey(props.icon) : "database",
      columns: [],
      indexes: [],
      tags: props.tags ? props.tags.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean) : void 0
    };
    entityMap.set(cleanId, entity);
    result.erdEntities.push(entity);
    result.nodes.push({
      id: cleanId,
      label: entity.label,
      groupId: null,
      iconKey: entity.iconKey || "database",
      color: entity.color,
      roleLayer: "ERD Table"
    });
    return entity;
  };
  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) continue;
    if (line === "}") {
      if (inIndexesBlock) {
        inIndexesBlock = false;
      } else if (activeEnum) {
        activeEnum = null;
      } else if (activeEntity) {
        activeEntity = null;
      } else {
        result.errors.push({ line: lineNum, message: "Unexpected closing brace `}` in ERD." });
      }
      continue;
    }
    if (activeEnum) {
      const val = unquote2(line.replace(/,$/, "").trim()).split(/\s+/)[0];
      if (val) activeEnum.values.push(val);
      continue;
    }
    if (inIndexesBlock && activeEntity) {
      const idxMatch = line.match(/^\(?([^)]+)\)?(?:\s*\[([^\]]+)\])?$/);
      if (idxMatch) {
        const cols = idxMatch[1].split(",").map((c) => c.trim()).filter(Boolean);
        const rawMeta = idxMatch[2] || "";
        const meta = rawMeta.toLowerCase();
        const nameMatch = rawMeta.match(/name\s*:\s*['"]?([A-Za-z0-9_.-]+)['"]?/i);
        const customName = nameMatch?.[1]?.trim();
        if (!activeEntity.indexes) activeEntity.indexes = [];
        activeEntity.indexes.push({
          name: customName || `idx_${activeEntity.id.replace(/\./g, "_")}_${cols.join("_")}`,
          columns: cols,
          unique: meta.includes("unique") || meta.includes("pk")
        });
        if (meta.includes("pk")) {
          for (const col of activeEntity.columns) {
            if (cols.includes(col.name)) col.keyTag = "PK";
          }
        }
      }
      continue;
    }
    if (!activeEntity) {
      if (/^type\s+/i.test(line)) continue;
      const titleMatch = line.match(/^title\s+(.+)$/i);
      if (titleMatch) {
        result.title = unquote2(titleMatch[1]);
        continue;
      }
      const dirMatch = line.match(/^direction\s+(right|down|left|up)$/i);
      if (dirMatch) {
        result.direction = dirMatch[1].toLowerCase();
        continue;
      }
      const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
      if (colorModeMatch) {
        result.colorMode = colorModeMatch[1].toLowerCase();
        continue;
      }
      const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
      if (styleModeMatch) {
        result.styleMode = styleModeMatch[1].toLowerCase();
        continue;
      }
      const connStyleMatch = line.match(/^connectorStyle\s+(elbow|straight|arc)$/i);
      if (connStyleMatch) {
        result.connectorStyle = connStyleMatch[1].toLowerCase();
        continue;
      }
      const enumOpenMatch = line.match(/^enum\s+([A-Za-z0-9_.-]+)\s*\{$/i);
      if (enumOpenMatch) {
        const enumName = enumOpenMatch[1];
        activeEnum = { id: `enum_${enumName}`, name: enumName, values: [] };
        activeEnumOpenLine = lineNum;
        result.erdEnums.push(activeEnum);
        continue;
      }
    }
    if (activeEntity && /^indexes\s*\{$/i.test(line)) {
      inIndexesBlock = true;
      inIndexesOpenLine = lineNum;
      continue;
    }
    if (!activeEntity && line.endsWith("{")) {
      const headerRaw = line.slice(0, -1).trim().replace(/^table\s+/i, "");
      const { name, props } = parseEntityHeader(headerRaw);
      if (!name) {
        result.errors.push({ line: lineNum, message: "ERD entity is missing a table name before `{`." });
        continue;
      }
      activeEntity = ensureEntity(name, props);
      activeEntityOpenLine = lineNum;
      continue;
    }
    if (activeEntity) {
      const cleaned = line.replace(/,$/, "").trim();
      const bracketIdx = cleaned.indexOf("[");
      const colMain = bracketIdx !== -1 ? cleaned.slice(0, bracketIdx).trim() : cleaned;
      const bracketMeta = bracketIdx !== -1 ? cleaned.slice(bracketIdx).toLowerCase() : "";
      const tokens = colMain.split(/\s+/).filter(Boolean);
      if (tokens.length >= 1) {
        const colName = tokens[0];
        const dataType = tokens[1] || "string";
        const modTokens = tokens.slice(2).map((t) => t.toLowerCase());
        if (bracketMeta.includes("pk") || bracketMeta.includes("primary")) modTokens.push("pk");
        if (bracketMeta.includes("fk") || bracketMeta.includes("foreign") || bracketMeta.includes("ref:")) modTokens.push("fk");
        if (bracketMeta.includes("unique")) modTokens.push("unique");
        if (bracketMeta.includes("not null")) modTokens.push("nn");
        if (bracketMeta.includes("null") && !bracketMeta.includes("not null")) modTokens.push("nullable");
        let keyTag = "";
        if (modTokens.includes("pk") || modTokens.includes("primary")) keyTag = "PK";
        else if (modTokens.includes("fk") || modTokens.includes("foreign")) keyTag = "FK";
        else if (modTokens.includes("unique") || modTokens.includes("uq")) keyTag = "UQ";
        else if (modTokens.includes("nn") || modTokens.includes("not") && modTokens.includes("null")) {
          keyTag = "NN";
        }
        const isNullable = modTokens.includes("nullable") || modTokens.includes("null");
        let onDelete;
        if (/delete\s*:\s*cascade/i.test(bracketMeta)) onDelete = "CASCADE";
        else if (/delete\s*:\s*set\s*null/i.test(bracketMeta)) onDelete = "SET NULL";
        else if (/delete\s*:\s*restrict/i.test(bracketMeta)) onDelete = "RESTRICT";
        activeEntity.columns.push({
          name: colName,
          dataType,
          keyTag,
          modifiers: modTokens,
          isNullable,
          onDelete
        });
      }
      continue;
    }
    let mainExpr = line.replace(/^ref\s*:\s*/i, "");
    let relLabel;
    let relColor;
    let relNullable = false;
    let relOnDelete;
    const colonIdxPre = findConnectionColon(mainExpr);
    const trailingBracketMatch = mainExpr.match(/^(.*?)\s*(\[[^\]]+\])$/);
    if (trailingBracketMatch && colonIdxPre === -1) {
      mainExpr = trailingBracketMatch[1].trim();
      const props = parseBracketProperties(trailingBracketMatch[2]);
      if (props.color) relColor = props.color;
      if (props.label) relLabel = props.label;
      if ("nullable" in props || /\bnullable\b/i.test(trailingBracketMatch[2])) relNullable = true;
      if (props.delete) {
        const d = props.delete.toUpperCase();
        if (d.includes("CASCADE")) relOnDelete = "CASCADE";
        else if (d.includes("SET NULL")) relOnDelete = "SET NULL";
        else if (d.includes("RESTRICT")) relOnDelete = "RESTRICT";
      }
    }
    const colonIdx = findConnectionColon(mainExpr);
    if (colonIdx !== -1) {
      const lhs = mainExpr.slice(0, colonIdx).trim();
      const tail = mainExpr.slice(colonIdx + 1).trim();
      mainExpr = lhs;
      const bIdx = tail.indexOf("[");
      if (bIdx !== -1 && tail.endsWith("]")) {
        relLabel = unquote2(tail.slice(0, bIdx)).trim() || void 0;
        const props = parseBracketProperties(tail.slice(bIdx));
        relColor = props.color;
        if ("nullable" in props || /\bnullable\b/i.test(tail.slice(bIdx))) relNullable = true;
        if (props.delete) {
          const d = props.delete.toUpperCase();
          if (d.includes("CASCADE")) relOnDelete = "CASCADE";
          else if (d.includes("SET NULL")) relOnDelete = "SET NULL";
          else if (d.includes("RESTRICT")) relOnDelete = "RESTRICT";
        }
      } else {
        relLabel = unquote2(tail).trim() || void 0;
      }
    }
    const splitEntityCol = (ref) => {
      const clean = unquote2(ref).trim();
      const parts = clean.split(".");
      if (parts.length >= 3) {
        return { entity: parts.slice(0, -1).join("."), col: parts[parts.length - 1] };
      }
      if (parts.length === 2) {
        if (entityMap.has(clean)) return { entity: clean };
        return { entity: parts[0], col: parts[1] };
      }
      return { entity: clean };
    };
    const relMatch = mainExpr.match(
      /^([A-Za-z0-9_."-]+)\s*(<>|<|>|-)\s*([A-Za-z0-9_."-]+)$/
    );
    if (relMatch) {
      const leftRef = splitEntityCol(relMatch[1]);
      const op = relMatch[2];
      const rightRef = splitEntityCol(relMatch[3]);
      const fromEntity = leftRef.entity;
      const fromCol = leftRef.col;
      const toEntity = rightRef.entity;
      const toCol = rightRef.col;
      ensureEntity(fromEntity);
      ensureEntity(toEntity);
      const relId = `erd_rel:${fromEntity}.${fromCol || ""}|${op}|${toEntity}.${toCol || ""}|${result.erdRelations.length}`;
      result.erdRelations.push({
        id: relId,
        fromEntity,
        fromColumn: fromCol,
        toEntity,
        toColumn: toCol,
        operator: op,
        label: relLabel,
        color: relColor,
        nullable: relNullable,
        onDelete: relOnDelete
      });
      result.connections.push({
        id: relId,
        from: fromEntity,
        to: toEntity,
        operator: op,
        label: relLabel,
        color: relColor
      });
    }
  }
  if (inIndexesBlock) {
    result.errors.push({ line: inIndexesOpenLine, message: "Unclosed `Indexes {` block \u2014 missing closing `}`." });
  }
  if (activeEnum) {
    result.errors.push({ line: activeEnumOpenLine, message: `Unclosed \`{\` block for enum "${activeEnum.name}" \u2014 missing closing \`}\`.` });
  }
  if (activeEntity) {
    result.errors.push({ line: activeEntityOpenLine, message: `Unclosed \`{\` block for table "${activeEntity.label}" \u2014 missing closing \`}\`.` });
  }
  return result;
}
function parseSequenceDsl(lines, result) {
  const participantMap = /* @__PURE__ */ new Map();
  const activeStacks = /* @__PURE__ */ new Map();
  const openBlocks = [];
  let stepCounter = 0;
  const ensureParticipant = (rawName, props = {}) => {
    const id = unquote2(rawName).trim();
    if (!id) return null;
    const existing = participantMap.get(id);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.color) existing.color = props.color;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.subtitle) existing.subtitle = props.subtitle;
      return existing;
    }
    const p = {
      id,
      label: props.label || id,
      color: props.color || "white",
      iconKey: resolveIconKey(props.icon),
      subtitle: props.subtitle
    };
    participantMap.set(id, p);
    result.sequenceParticipants.push(p);
    result.nodes.push({
      id,
      label: p.label,
      groupId: null,
      iconKey: p.iconKey,
      color: p.color,
      subtitle: p.subtitle,
      roleLayer: "Participant"
    });
    return p;
  };
  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) return;
    if (/^type\s+/i.test(line)) return;
    const titleMatch = line.match(/^title\s+(.+)$/i);
    if (titleMatch) {
      result.title = unquote2(titleMatch[1]);
      return;
    }
    const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
    if (colorModeMatch) {
      result.colorMode = colorModeMatch[1].toLowerCase();
      return;
    }
    const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
    if (styleModeMatch) {
      result.styleMode = styleModeMatch[1].toLowerCase();
      return;
    }
    const elseMatch = line.match(/^}\s*else(?:\s*(\[.*\]))?\s*\{$/i);
    if (elseMatch) {
      const closing = openBlocks.pop();
      if (closing) {
        closing.endStep = Math.max(closing.startStep, stepCounter - 1);
      }
      const props2 = elseMatch[1] ? parseBracketProperties(elseMatch[1]) : {};
      const block = {
        id: `seq_blk_${result.sequenceBlocks.length}`,
        kind: "else",
        label: props2.label || "Else",
        color: props2.color || "rose",
        startStep: stepCounter,
        endStep: stepCounter,
        participantIds: [],
        openLine: lineNum
      };
      result.sequenceBlocks.push(block);
      openBlocks.push(block);
      return;
    }
    if (line === "}") {
      const closing = openBlocks.pop();
      if (closing) {
        closing.endStep = Math.max(closing.startStep, stepCounter - 1);
      } else {
        result.errors.push({ line: lineNum, message: "Unexpected closing brace `}` in Sequence diagram." });
      }
      return;
    }
    const blkMatch = line.match(/^(alt|opt|loop|par|break)(?:\s*(\[.*\]))?\s*\{$/i);
    if (blkMatch) {
      const kind = blkMatch[1].toLowerCase();
      const props2 = blkMatch[2] ? parseBracketProperties(blkMatch[2]) : {};
      const defaultColor = kind === "alt" ? "emerald" : kind === "loop" ? "indigo" : kind === "opt" ? "amber" : kind === "break" ? "rose" : "blue";
      const block = {
        id: `seq_blk_${result.sequenceBlocks.length}`,
        kind,
        label: props2.label || kind.toUpperCase(),
        color: props2.color || defaultColor,
        startStep: stepCounter,
        endStep: stepCounter,
        participantIds: [],
        openLine: lineNum
      };
      result.sequenceBlocks.push(block);
      openBlocks.push(block);
      return;
    }
    const actMatch = line.match(/^activate\s+(.+)$/i);
    if (actMatch) {
      const p = ensureParticipant(actMatch[1]);
      if (p) {
        const stack = activeStacks.get(p.id) || [];
        stack.push(Math.max(0, stepCounter - 1));
        activeStacks.set(p.id, stack);
      }
      return;
    }
    const deactMatch = line.match(/^deactivate\s+(.+)$/i);
    if (deactMatch) {
      const id = unquote2(deactMatch[1]).trim();
      const stack = activeStacks.get(id);
      if (stack && stack.length > 0) {
        const startStep = stack.pop();
        result.sequenceActivations.push({
          participantId: id,
          startStep,
          endStep: Math.max(startStep, stepCounter - 1)
        });
      }
      return;
    }
    const noteMatch = line.match(/^note\s*(\[[^\]]+\])\s*:?\s*(.+)$/i);
    if (noteMatch) {
      const props2 = parseBracketProperties(noteMatch[1]);
      const targets = (props2.over || props2.on || "").split(",").map((s) => unquote2(s).trim()).filter(Boolean);
      targets.forEach((t) => ensureParticipant(t));
      result.sequenceNotes.push({
        id: `seq_note_${result.sequenceNotes.length}`,
        stepIndex: stepCounter,
        participants: targets.length > 0 ? targets : [result.sequenceParticipants[0]?.id || "Client"],
        text: unquote2(noteMatch[2]),
        color: props2.color || "amber"
      });
      stepCounter++;
      return;
    }
    let mainExpr = line;
    let msgLabel = "";
    let edgeProps = {};
    const colonIdx = findConnectionColon(line);
    if (colonIdx !== -1) {
      mainExpr = line.slice(0, colonIdx).trim();
      const tail = line.slice(colonIdx + 1).trim();
      const bIdx = tail.indexOf("[");
      if (bIdx !== -1 && tail.endsWith("]")) {
        msgLabel = unquote2(tail.slice(0, bIdx)).trim();
        edgeProps = parseBracketProperties(tail.slice(bIdx));
      } else {
        msgLabel = unquote2(tail).trim();
      }
    }
    const chain = parseChainedConnectionExpr(mainExpr);
    if (chain && chain.operands.length >= 2) {
      for (let s = 0; s < chain.operators.length; s++) {
        const fromEnt = parseEntityHeader(chain.operands[s]);
        const toEnt = parseEntityHeader(chain.operands[s + 1]);
        const op = chain.operators[s];
        const fromP = ensureParticipant(fromEnt.name, fromEnt.props);
        const toP = ensureParticipant(toEnt.name, toEnt.props);
        if (!fromP || !toP) continue;
        const seqOp = op === "-" ? ">" : op === "--" ? "-->" : op;
        const msgId = `seq_msg:${stepCounter}:${fromP.id}:${toP.id}`;
        const activeBlock = openBlocks[openBlocks.length - 1];
        result.sequenceMessages.push({
          id: msgId,
          stepIndex: stepCounter,
          from: fromP.id,
          to: toP.id,
          operator: seqOp,
          label: msgLabel,
          color: edgeProps.color,
          blockId: activeBlock?.id
        });
        result.connections.push({
          id: msgId,
          from: fromP.id,
          to: toP.id,
          operator: seqOp,
          label: msgLabel,
          color: edgeProps.color
        });
        for (const blk of openBlocks) {
          if (!blk.participantIds.includes(fromP.id)) blk.participantIds.push(fromP.id);
          if (!blk.participantIds.includes(toP.id)) blk.participantIds.push(toP.id);
          blk.endStep = stepCounter;
        }
        stepCounter++;
      }
      return;
    }
    const { name, props } = parseEntityHeader(line);
    if (name) {
      ensureParticipant(name, props);
    }
  });
  for (const [participantId, stack] of activeStacks.entries()) {
    while (stack.length > 0) {
      const startStep = stack.pop();
      result.sequenceActivations.push({
        participantId,
        startStep,
        endStep: Math.max(startStep, stepCounter - 1)
      });
    }
  }
  for (const blk of openBlocks) {
    result.errors.push({
      line: blk.openLine || lines.length,
      message: `Unclosed \`{\` block (${blk.kind}) \u2014 missing closing \`}\`.`
    });
  }
  return result;
}
function parseArchitectDsl(source) {
  const diagramType = detectArchitectDiagramType(source);
  const result = {
    diagramType,
    direction: diagramType === "flowchart" ? "down" : "right",
    colorMode: "pastel",
    styleMode: "shadow",
    connectorStyle: "elbow",
    nodes: [],
    groups: [],
    connections: [],
    erdEntities: [],
    erdRelations: [],
    sequenceParticipants: [],
    sequenceMessages: [],
    sequenceActivations: [],
    sequenceBlocks: [],
    sequenceNotes: [],
    legendPosition: "top-right",
    legendItems: [],
    errors: []
  };
  const lines = source.split(/\r?\n/);
  if (diagramType === "erd") {
    return parseErdDsl(lines, result);
  }
  if (diagramType === "sequence") {
    return parseSequenceDsl(lines, result);
  }
  const nodeMap = /* @__PURE__ */ new Map();
  const groupMap = /* @__PURE__ */ new Map();
  const groupStack = [];
  const groupOpenLineStack = [];
  let inLegend = false;
  let legendOpenLine = 0;
  const ensureNode = (rawName, props = {}, explicitGroup) => {
    const id = unquote2(rawName).trim();
    if (!id) return null;
    if (groupMap.has(id)) return id;
    const validShape = (s) => {
      if (!s) return void 0;
      const lower = s.trim().toLowerCase();
      if (lower === "oval" || lower === "diamond" || lower === "rectangle" || lower === "parallelogram" || lower === "cylinder" || lower === "document") {
        return lower;
      }
      return void 0;
    };
    const validColorMode = (m) => {
      if (!m) return void 0;
      const lower = m.trim().toLowerCase();
      if (lower === "pastel" || lower === "bold" || lower === "outline") return lower;
      return void 0;
    };
    const validStatus = (s) => {
      if (!s) return void 0;
      const lower = s.trim().toLowerCase();
      if (lower === "production" || lower === "healthy" || lower === "staging" || lower === "degraded") {
        return lower;
      }
      return void 0;
    };
    const existing = nodeMap.get(id);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.color) existing.color = props.color;
      if (props.colorMode) existing.colorMode = validColorMode(props.colorMode);
      if (props.shape) existing.shape = validShape(props.shape);
      if (props.subtitle) existing.subtitle = props.subtitle;
      if (props.owner) existing.owner = props.owner;
      if (props.sla) existing.sla = props.sla;
      if (props.role) existing.roleLayer = props.role;
      if (props.link) existing.link = props.link;
      if (props.status) existing.status = validStatus(props.status);
      return id;
    }
    const parentGroupId = explicitGroup !== void 0 ? explicitGroup : groupStack[groupStack.length - 1] || null;
    const node = {
      id,
      label: props.label || id,
      groupId: parentGroupId,
      iconKey: resolveIconKey(props.icon),
      color: props.color || "white",
      colorMode: validColorMode(props.colorMode),
      shape: validShape(props.shape),
      subtitle: props.subtitle,
      owner: props.owner,
      sla: props.sla,
      roleLayer: props.role,
      link: props.link,
      status: validStatus(props.status)
    };
    nodeMap.set(id, node);
    result.nodes.push(node);
    if (parentGroupId) {
      const grp = groupMap.get(parentGroupId);
      if (grp && !grp.childrenIds.includes(id)) {
        grp.childrenIds.push(id);
      }
    }
    return id;
  };
  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) return;
    if (line === "}") {
      if (inLegend) {
        inLegend = false;
      } else if (groupStack.length > 0) {
        groupStack.pop();
        groupOpenLineStack.pop();
      } else {
        result.errors.push({ line: lineNum, message: "Unexpected closing brace `}`." });
      }
      return;
    }
    if (inLegend) {
      if (line.startsWith("[") && line.endsWith("]")) {
        const props2 = parseBracketProperties(line);
        if (props2.label) {
          result.legendItems.push({
            label: props2.label,
            color: props2.color,
            connection: props2.connection,
            icon: props2.icon,
            shape: props2.shape
          });
        }
      }
      return;
    }
    const legendMatch = line.match(/^legend(?:\s*(\[.*\]))?\s*\{$/i);
    if (legendMatch) {
      inLegend = true;
      legendOpenLine = lineNum;
      if (legendMatch[1]) {
        const lProps = parseBracketProperties(legendMatch[1]);
        if (lProps.position) result.legendPosition = lProps.position;
      }
      return;
    }
    if (!line.startsWith('"')) {
      if (/^type\s+/i.test(line)) return;
      const titleMatch = line.match(/^title\s+(.+)$/i);
      if (titleMatch) {
        result.title = unquote2(titleMatch[1]);
        return;
      }
      const dirMatch = line.match(/^direction\s+(right|down|left|up)$/i);
      if (dirMatch) {
        result.direction = dirMatch[1].toLowerCase();
        return;
      }
      const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
      if (colorModeMatch) {
        result.colorMode = colorModeMatch[1].toLowerCase();
        return;
      }
      const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
      if (styleModeMatch) {
        result.styleMode = styleModeMatch[1].toLowerCase();
        return;
      }
      const connStyleMatch = line.match(/^connectorStyle\s+(elbow|straight|arc)$/i);
      if (connStyleMatch) {
        result.connectorStyle = connStyleMatch[1].toLowerCase();
        return;
      }
      if (/^(typeface|textSize|wrap)\s+/i.test(line)) {
        return;
      }
    }
    if (line.endsWith("{")) {
      const headerRaw = line.slice(0, -1).trim();
      const { name: name2, props: props2 } = parseEntityHeader(headerRaw);
      if (!name2) {
        result.errors.push({ line: lineNum, message: "Group is missing a name before `{`." });
        return;
      }
      const parentId = groupStack[groupStack.length - 1] || null;
      const group = {
        id: name2,
        label: props2.label || name2,
        parentId,
        color: props2.color || "white",
        iconKey: props2.icon ? resolveIconKey(props2.icon) : void 0,
        childrenIds: [],
        childGroupIds: []
      };
      groupMap.set(name2, group);
      result.groups.push(group);
      if (parentId) {
        const parent = groupMap.get(parentId);
        if (parent && !parent.childGroupIds.includes(name2)) {
          parent.childGroupIds.push(name2);
        }
      }
      groupStack.push(name2);
      groupOpenLineStack.push(lineNum);
      return;
    }
    let mainExpr = line;
    let edgeLabel;
    let edgeProps = {};
    const connScan = findConnectionColon(line);
    if (connScan !== -1) {
      mainExpr = line.slice(0, connScan).trim();
      const tail = line.slice(connScan + 1).trim();
      const bracketIdx = tail.indexOf("[");
      if (bracketIdx !== -1 && tail.endsWith("]")) {
        edgeLabel = unquote2(tail.slice(0, bracketIdx)).trim() || void 0;
        edgeProps = parseBracketProperties(tail.slice(bracketIdx));
      } else {
        edgeLabel = unquote2(tail).trim() || void 0;
      }
    }
    const chain = parseChainedConnectionExpr(mainExpr);
    if (chain) {
      for (let segIdx = 0; segIdx < chain.operators.length; segIdx++) {
        const leftList = splitListRespectingQuotes(chain.operands[segIdx]);
        const operator = chain.operators[segIdx];
        const rightList = splitListRespectingQuotes(chain.operands[segIdx + 1]);
        const isLastSeg = segIdx === chain.operators.length - 1;
        for (const rawFrom of leftList) {
          const fromEntity = parseEntityHeader(rawFrom);
          const fromId = ensureNode(fromEntity.name, fromEntity.props);
          if (!fromId) continue;
          for (const rawTo of rightList) {
            const toEntity = parseEntityHeader(rawTo);
            const toId = ensureNode(toEntity.name, toEntity.props);
            if (!toId) continue;
            const connId = `edge:${fromId}|${operator}|${toId}|${result.connections.length}`;
            result.connections.push({
              id: connId,
              from: fromId,
              to: toId,
              operator,
              label: isLastSeg ? edgeLabel : void 0,
              color: edgeProps.color,
              connectorStyle: edgeProps.connectorStyle || void 0
            });
          }
        }
      }
      return;
    }
    const { name, props } = parseEntityHeader(line);
    if (name) {
      ensureNode(name, props);
    }
  });
  if (inLegend) {
    result.errors.push({
      line: legendOpenLine || lines.length,
      message: "Unclosed `{` block for legend \u2014 missing closing `}`."
    });
  }
  for (let i = 0; i < groupStack.length; i++) {
    result.errors.push({
      line: groupOpenLineStack[i] || lines.length,
      message: `Unclosed \`{\` block for group "${groupStack[i]}" \u2014 missing closing \`}\`.`
    });
  }
  return result;
}

// src/utils/dslFacade.ts
var ARCH_TO_CANONICAL = {
  cloud: "cloud-architecture-diagram",
  flowchart: "flowchart-diagram",
  erd: "entity-relationship-diagram",
  sequence: "sequence-diagram"
};
function detectCanonicalDiagramType(source) {
  const trimmed = source.trim();
  if (/^freeform-diagram\b/i.test(trimmed) || trimmed.startsWith("{") && trimmed.includes('"elements"')) {
    return "freeform-diagram";
  }
  if (/^layout\s+(compact|sequential)\b/im.test(trimmed) || /\btype\s*:\s*(activity|event|gateway)\b/i.test(trimmed)) {
    return "bpmn-diagram";
  }
  const arch = parseArchitectDsl(trimmed);
  return ARCH_TO_CANONICAL[arch.diagramType] || "cloud-architecture-diagram";
}
function parseAnyDiagram(source, explicitType) {
  const diagramType = explicitType || detectCanonicalDiagramType(source);
  if (diagramType === "freeform-diagram") {
    const res = parseFreeformEraserdiagram(source);
    const els = res.diagram?.elements || [];
    return {
      ok: res.ok,
      diagramType,
      title: res.diagram?.title,
      diagnostics: res.issues.map((i) => ({
        line: 1,
        message: `${i.path}: ${i.message}`,
        severity: i.severity
      })),
      nodeCount: els.filter((e) => e.tag === "Shape" || e.tag === "Icon" || e.tag === "Textbox").length,
      edgeCount: els.filter((e) => e.tag === "Relationship").length,
      groupCount: els.filter((e) => e.tag === "Group").length,
      parsed: res.diagram
    };
  }
  if (diagramType === "bpmn-diagram") {
    const res = parseBpmnDsl(source);
    const layout = layoutBpmnDiagram(res);
    const hasErrors2 = res.diagnostics.some((d) => d.severity === "error");
    return {
      ok: !hasErrors2,
      diagramType,
      title: res.title,
      diagnostics: res.diagnostics,
      nodeCount: layout.objects.length,
      edgeCount: res.connections.length,
      groupCount: layout.pools.length + layout.lanes.length,
      parsed: res
    };
  }
  const parsed = parseArchitectDsl(source);
  const rawErrors = Array.isArray(parsed.errors) ? parsed.errors : [];
  const diagnostics = rawErrors.map((e) => ({
    line: e.line || 1,
    message: e.message,
    severity: /unclosed|syntax|invalid|error|missing/i.test(e.message) ? "error" : "warning"
  }));
  const hasErrors = diagnostics.some((d) => d.severity === "error");
  const nodeCount = parsed.diagramType === "erd" ? parsed.erdEntities.length : parsed.diagramType === "sequence" ? parsed.sequenceParticipants.length : parsed.nodes.length;
  const edgeCount = parsed.diagramType === "erd" ? parsed.erdRelations.length : parsed.diagramType === "sequence" ? parsed.sequenceMessages.length : parsed.connections.length;
  return {
    ok: !hasErrors,
    diagramType,
    title: parsed.title || void 0,
    diagnostics,
    nodeCount,
    edgeCount,
    groupCount: parsed.groups.length,
    parsed
  };
}
function formatAnyDiagram(source, explicitType) {
  const diagramType = explicitType || detectCanonicalDiagramType(source);
  if (diagramType === "freeform-diagram") {
    const res = parseFreeformEraserdiagram(source);
    if (!res.diagram) return source;
    return `freeform-diagram

${JSON.stringify(res.diagram, null, 2)}
`;
  }
  if (diagramType === "bpmn-diagram") {
    return formatBpmnDsl(source);
  }
  return source.split(/\r?\n/).map((l) => l.replace(/\s+$/, "")).join("\n").trim() + "\n";
}
var VALID_FREEFORM_SHAPE_SET = /* @__PURE__ */ new Set([
  "rectangle",
  "oval",
  "circle",
  "ellipse",
  "diamond",
  "hexagon",
  "parallelogram",
  "trapezoid",
  "triangle",
  "cylinder",
  "document",
  "star"
]);
function convertDslToFreeformDiagram(source) {
  const normalizedSource = source.replace(/\{\s*(?=[^\r\n\s}])/g, "{\n").replace(/([^\r\n\s{])\s*\}/g, "$1\n}");
  const parsed = parseArchitectDsl(normalizedSource);
  const elements = [];
  const groupBounds = /* @__PURE__ */ new Map();
  const nodesByGroup = /* @__PURE__ */ new Map();
  for (const n of parsed.nodes) {
    const gkey = n.groupId || "__root__";
    if (!nodesByGroup.has(gkey)) nodesByGroup.set(gkey, []);
    nodesByGroup.get(gkey).push(n);
  }
  let cursorX = 60;
  let cursorY = 60;
  for (const g of parsed.groups) {
    const children = nodesByGroup.get(g.id) || [];
    const cols = Math.max(1, Math.min(3, children.length || 1));
    const rows = Math.max(1, Math.ceil(children.length / cols));
    const gw = cols * 190 + 50;
    const gh = rows * 100 + 70;
    groupBounds.set(g.id, { x: cursorX, y: cursorY, w: gw, h: gh });
    elements.push({
      tag: "Group",
      id: g.id,
      x: cursorX,
      y: cursorY,
      width: gw,
      height: gh,
      color: g.color || "white",
      title: { text: g.label || g.id, icon: g.iconKey }
    });
    children.forEach((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const rawShape = String(node.shape || "rectangle").toLowerCase();
      const shape = VALID_FREEFORM_SHAPE_SET.has(rawShape) ? rawShape : "rectangle";
      elements.push({
        tag: "Shape",
        id: node.id,
        shape,
        x: cursorX + 26 + col * 190,
        y: cursorY + 46 + row * 100,
        width: 156,
        height: 62,
        color: node.color || g.color || "white",
        icon: node.iconKey,
        containerId: g.id,
        texts: [{ text: node.label || node.id }],
        link: node.link
      });
    });
    cursorX += gw + 64;
  }
  const rootNodes = nodesByGroup.get("__root__") || [];
  rootNodes.forEach((node, idx) => {
    const rawShape = String(node.shape || "rectangle").toLowerCase();
    const shape = VALID_FREEFORM_SHAPE_SET.has(rawShape) ? rawShape : "rectangle";
    elements.push({
      tag: "Shape",
      id: node.id,
      shape,
      x: cursorX + idx % 3 * 190,
      y: cursorY + Math.floor(idx / 3) * 100,
      width: 156,
      height: 62,
      color: node.color || "white",
      icon: node.iconKey,
      texts: [{ text: node.label || node.id }],
      link: node.link
    });
  });
  for (const conn of parsed.connections) {
    elements.push({
      tag: "Relationship",
      id: conn.id,
      from: conn.from,
      to: conn.to,
      label: conn.label || void 0,
      color: conn.color || void 0,
      startArrowhead: conn.operator.includes("<") ? "arrow" : null,
      endArrowhead: conn.operator.includes(">") ? "arrow" : null,
      lineStyle: conn.operator.includes("--") ? "dashed" : "solid",
      connectorStyle: conn.connectorStyle || parsed.connectorStyle || "elbow"
    });
  }
  return {
    title: parsed.title || "Converted Diagram",
    elements
  };
}
function renderDiagramToSvg(diagramType, input) {
  if (diagramType === "freeform-diagram" && input.freeformDiagram) {
    return renderFreeformToSvg(input.freeformDiagram, {
      theme: input.theme,
      background: input.background
    });
  }
  if (diagramType === "bpmn-diagram" && input.code) {
    return renderBpmnToSvg(parseBpmnDsl(input.code), { theme: input.theme });
  }
  if (input.code) {
    const ff = convertDslToFreeformDiagram(input.code);
    return renderFreeformToSvg(ff, { theme: input.theme, background: input.background });
  }
  return renderFreeformToSvg({ title: "Empty Diagram", elements: [] }, { theme: input.theme });
}

// packages/icons/src/manifestExtra.ts
var ext = (id, name, category, tags, accentColor, bodySvg, isMonochrome = false) => ({
  id,
  name,
  category,
  tags,
  isMonochrome,
  hasDarkVariant: false,
  viewBox: "0 0 24 24",
  bodySvg,
  accentColor
});
var box = (color, inner) => `<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="${color}18" stroke="${color}" stroke-width="1.5"/>${inner}`;
var badge = (color, label, fs14 = 7.2) => `<rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="${color}18" stroke="${color}" stroke-width="1.5"/><text x="12" y="14.6" text-anchor="middle" font-size="${fs14}" font-weight="700" fill="${color}" font-family="ui-sans-serif,sans-serif">${label}</text>`;
var dbIcon = (color) => `<ellipse cx="12" cy="6.5" rx="6.5" ry="2.4" fill="${color}22" stroke="${color}" stroke-width="1.6"/><path d="M5.5 6.5v11c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4v-11M5.5 12c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4" fill="none" stroke="${color}" stroke-width="1.6"/>`;
var EXTENDED_SCHEMA_ICONS = [
  // ── AWS (+24 -> 34 total) ──────────────────────────────────────────────────
  ext("aws-eks", "Amazon EKS", "aws", ["aws", "kubernetes", "k8s", "cluster"], "#ED7100", box("#ED7100", '<polygon points="12,6 17,9 17,15 12,18 7,15 7,9" fill="none" stroke="#ED7100" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="#ED7100"/>')),
  ext("aws-ecs", "Amazon ECS", "aws", ["aws", "container", "docker", "fargate"], "#ED7100", box("#ED7100", '<rect x="7" y="7" width="4.2" height="4.2" fill="#ED7100"/><rect x="12.8" y="7" width="4.2" height="4.2" fill="#ED7100"/><rect x="7" y="12.8" width="4.2" height="4.2" fill="#ED7100"/><rect x="12.8" y="12.8" width="4.2" height="4.2" fill="#ED710055" stroke="#ED7100" stroke-width="1.1"/>')),
  ext("aws-fargate", "AWS Fargate", "aws", ["aws", "serverless", "container"], "#ED7100", badge("#ED7100", "FG", 7.5)),
  ext("aws-ecr", "Amazon ECR", "aws", ["aws", "registry", "docker", "image"], "#ED7100", badge("#ED7100", "ECR", 6.4)),
  ext("aws-sns", "Amazon SNS", "aws", ["aws", "pubsub", "topic", "notify"], "#E7157B", box("#E7157B", '<circle cx="8" cy="12" r="2" fill="#E7157B"/><circle cx="16.5" cy="7.5" r="1.7" fill="#E7157B"/><circle cx="16.5" cy="12" r="1.7" fill="#E7157B"/><circle cx="16.5" cy="16.5" r="1.7" fill="#E7157B"/><path d="M10 11l4.8-2.8M10 12h4.8M10 13l4.8 2.8" stroke="#E7157B" stroke-width="1.2"/>')),
  ext("aws-eventbridge", "EventBridge", "aws", ["aws", "event", "bus", "async"], "#E7157B", box("#E7157B", '<circle cx="12" cy="12" r="5" fill="none" stroke="#E7157B" stroke-width="1.5" stroke-dasharray="2.5 1.8"/><circle cx="12" cy="12" r="2" fill="#E7157B"/>')),
  ext("aws-kinesis", "Amazon Kinesis", "aws", ["aws", "stream", "analytics", "kafka"], "#8C4FFF", box("#8C4FFF", '<path d="M5 8c5 0 7 8 14 8M5 12h14M5 16c5 0 7-8 14-8" fill="none" stroke="#8C4FFF" stroke-width="1.4" stroke-linecap="round"/>')),
  ext("aws-route53", "Route 53", "aws", ["aws", "dns", "domain", "routing"], "#8C4FFF", badge("#8C4FFF", "R53", 6.4)),
  ext("aws-alb", "Elastic Load Balancer", "aws", ["aws", "elb", "alb", "nlb", "lb"], "#8C4FFF", box("#8C4FFF", '<circle cx="7" cy="12" r="1.8" fill="#8C4FFF"/><circle cx="17" cy="7.5" r="1.5" fill="#8C4FFF"/><circle cx="17" cy="12" r="1.5" fill="#8C4FFF"/><circle cx="17" cy="16.5" r="1.5" fill="#8C4FFF"/><path d="M8.8 11.4L15.5 8M8.8 12h6.7M8.8 12.6L15.5 16" stroke="#8C4FFF" stroke-width="1.3"/>')),
  ext("aws-kms", "AWS KMS", "aws", ["aws", "encryption", "key", "security"], "#DD344C", box("#DD344C", '<circle cx="9.5" cy="12" r="3" fill="none" stroke="#DD344C" stroke-width="1.5"/><path d="M12.5 12h6M16.5 12v2.5" stroke="#DD344C" stroke-width="1.5" stroke-linecap="round"/>')),
  ext("aws-iam", "AWS IAM", "aws", ["aws", "identity", "rbac", "role"], "#DD344C", badge("#DD344C", "IAM", 6.4)),
  ext("aws-secrets", "Secrets Manager", "aws", ["aws", "vault", "secret", "password"], "#DD344C", badge("#DD344C", "SEC", 6.4)),
  ext("aws-cognito", "Amazon Cognito", "aws", ["aws", "auth", "sso", "oauth"], "#DD344C", box("#DD344C", '<circle cx="12" cy="9" r="2.6" fill="none" stroke="#DD344C" stroke-width="1.5"/><path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" fill="none" stroke="#DD344C" stroke-width="1.5" stroke-linecap="round"/>')),
  ext("aws-cloudwatch", "CloudWatch", "aws", ["aws", "logs", "metrics", "alarm"], "#E7157B", box("#E7157B", '<path d="M5.5 15l3.2-4 3 2.5 3.3-5 3.5 5" fill="none" stroke="#E7157B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>')),
  ext("aws-aurora", "Amazon Aurora", "aws", ["aws", "postgres", "mysql", "rds"], "#3B48CC", box("#3B48CC", '<ellipse cx="12" cy="8" rx="4.8" ry="1.8" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M7.2 8v8c0 1 2.1 1.8 4.8 1.8s4.8-.8 4.8-1.8V8" fill="none" stroke="#3B48CC" stroke-width="1.5"/>')),
  ext("aws-elasticache", "ElastiCache", "aws", ["aws", "redis", "memcached", "cache"], "#3B48CC", badge("#3B48CC", "EC", 7.2)),
  ext("aws-redshift", "Redshift", "aws", ["aws", "warehouse", "analytics", "olap"], "#3B48CC", badge("#3B48CC", "RS", 7.2)),
  ext("aws-opensearch", "OpenSearch", "aws", ["aws", "search", "elasticsearch", "logs"], "#3B48CC", box("#3B48CC", '<circle cx="11" cy="11" r="4" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M14 14l4 4" stroke="#3B48CC" stroke-width="1.6" stroke-linecap="round"/>')),
  ext("aws-step-functions", "Step Functions", "aws", ["aws", "workflow", "orchestration"], "#E7157B", badge("#E7157B", "SFN", 6.2)),
  ext("aws-efs", "Amazon EFS", "aws", ["aws", "nfs", "filesystem", "storage"], "#3F8624", badge("#3F8624", "EFS", 6.4)),
  ext("aws-ebs", "Amazon EBS", "aws", ["aws", "disk", "volume", "block"], "#3F8624", badge("#3F8624", "EBS", 6.4)),
  ext("aws-ses", "Amazon SES", "aws", ["aws", "email", "smtp", "notify"], "#DD344C", badge("#DD344C", "SES", 6.4)),
  ext("aws-sagemaker", "SageMaker", "aws", ["aws", "ml", "ai", "training"], "#01A88D", badge("#01A88D", "ML", 7.2)),
  ext("aws-bedrock", "AWS Bedrock", "aws", ["aws", "llm", "genai", "ai"], "#01A88D", badge("#01A88D", "AI", 7.6)),
  // ── AZURE (+14 -> 20 total) ────────────────────────────────────────────────
  ext("azure-vm", "Azure VM", "azure", ["azure", "vm", "compute"], "#0078D4", badge("#0078D4", "VM", 7.2)),
  ext("azure-app-service", "App Service", "azure", ["azure", "web", "paas"], "#0078D4", badge("#0078D4", "APP", 6.2)),
  ext("azure-cosmos", "Cosmos DB", "azure", ["azure", "nosql", "database"], "#0078D4", box("#0078D4", '<circle cx="12" cy="12" r="3" fill="#0078D4"/><ellipse cx="12" cy="12" rx="7" ry="2.7" transform="rotate(-25 12 12)" fill="none" stroke="#0078D4" stroke-width="1.3"/>')),
  ext("azure-service-bus", "Service Bus", "azure", ["azure", "queue", "messaging"], "#0078D4", badge("#0078D4", "BUS", 6.2)),
  ext("azure-event-hub", "Event Hubs", "azure", ["azure", "kafka", "stream"], "#0078D4", badge("#0078D4", "EVH", 6.2)),
  ext("azure-key-vault", "Key Vault", "azure", ["azure", "secret", "kms", "security"], "#0078D4", badge("#0078D4", "KV", 7.2)),
  ext("azure-apim", "API Management", "azure", ["azure", "gateway", "api"], "#0078D4", badge("#0078D4", "API", 6.2)),
  ext("azure-front-door", "Front Door", "azure", ["azure", "cdn", "waf", "edge"], "#0078D4", badge("#0078D4", "AFD", 6.2)),
  ext("azure-redis", "Cache for Redis", "azure", ["azure", "redis", "cache"], "#0078D4", badge("#0078D4", "RED", 6.2)),
  ext("azure-openai", "Azure OpenAI", "azure", ["azure", "llm", "ai", "gpt"], "#0078D4", badge("#0078D4", "OAI", 6.2)),
  ext("azure-monitor", "Azure Monitor", "azure", ["azure", "logs", "metrics", "apm"], "#0078D4", badge("#0078D4", "MON", 6.2)),
  ext("azure-acr", "Container Registry", "azure", ["azure", "docker", "registry"], "#0078D4", badge("#0078D4", "ACR", 6.2)),
  ext("azure-synapse", "Synapse Analytics", "azure", ["azure", "warehouse", "olap"], "#0078D4", badge("#0078D4", "SYN", 6.2)),
  ext("azure-app-gw", "Application Gateway", "azure", ["azure", "lb", "waf"], "#0078D4", badge("#0078D4", "AGW", 6)),
  // ── GCP (+14 -> 20 total) ──────────────────────────────────────────────────
  ext("gcp-cloud-functions", "Cloud Functions", "gcp", ["gcp", "serverless", "faas"], "#1A73E8", badge("#1A73E8", "FN", 7.2)),
  ext("gcp-compute", "Compute Engine", "gcp", ["gcp", "vm", "gce", "compute"], "#1A73E8", badge("#1A73E8", "GCE", 6.2)),
  ext("gcp-cloud-sql", "Cloud SQL", "gcp", ["gcp", "postgres", "mysql", "sql"], "#1A73E8", dbIcon("#1A73E8")),
  ext("gcp-firestore", "Firestore", "gcp", ["gcp", "nosql", "firebase", "db"], "#F59E0B", badge("#F59E0B", "FS", 7.2)),
  ext("gcp-memorystore", "Memorystore", "gcp", ["gcp", "redis", "cache"], "#1A73E8", badge("#1A73E8", "MS", 7.2)),
  ext("gcp-cloud-armor", "Cloud Armor", "gcp", ["gcp", "waf", "ddos", "security"], "#1A73E8", box("#1A73E8", '<path d="M12 6l5 2v4c0 3-2 5-5 6.3C9 17 7 15 7 12V8l5-2Z" fill="none" stroke="#1A73E8" stroke-width="1.5"/>')),
  ext("gcp-cloud-cdn", "Cloud CDN", "gcp", ["gcp", "cdn", "edge", "cache"], "#1A73E8", badge("#1A73E8", "CDN", 6.2)),
  ext("gcp-cloud-lb", "Cloud Load Balancer", "gcp", ["gcp", "lb", "ingress"], "#1A73E8", badge("#1A73E8", "LB", 7.2)),
  ext("gcp-iam", "Cloud IAM", "gcp", ["gcp", "identity", "rbac", "auth"], "#1A73E8", badge("#1A73E8", "IAM", 6.4)),
  ext("gcp-kms", "Cloud KMS", "gcp", ["gcp", "encryption", "key"], "#1A73E8", badge("#1A73E8", "KMS", 6.2)),
  ext("gcp-vertex", "Vertex AI", "gcp", ["gcp", "ai", "ml", "gemini"], "#1A73E8", badge("#1A73E8", "VTX", 6.2)),
  ext("gcp-dataflow", "Dataflow", "gcp", ["gcp", "etl", "stream", "beam"], "#1A73E8", badge("#1A73E8", "DF", 7.2)),
  ext("gcp-artifact", "Artifact Registry", "gcp", ["gcp", "docker", "registry"], "#1A73E8", badge("#1A73E8", "AR", 7.2)),
  ext("gcp-logging", "Cloud Logging", "gcp", ["gcp", "logs", "observability"], "#1A73E8", badge("#1A73E8", "LOG", 6.2)),
  // ── OCI (+6 -> 10 total) ───────────────────────────────────────────────────
  ext("oci-oke", "OCI OKE", "oci", ["oci", "kubernetes", "k8s"], "#C74634", badge("#C74634", "OKE", 6.2)),
  ext("oci-lb", "OCI Load Balancer", "oci", ["oci", "lb", "network"], "#C74634", badge("#C74634", "LB", 7.2)),
  ext("oci-waf", "OCI WAF", "oci", ["oci", "firewall", "security"], "#C74634", badge("#C74634", "WAF", 6.2)),
  ext("oci-functions", "OCI Functions", "oci", ["oci", "serverless"], "#C74634", badge("#C74634", "FN", 7.2)),
  ext("oci-streaming", "OCI Streaming", "oci", ["oci", "kafka", "events"], "#C74634", badge("#C74634", "STR", 6.2)),
  ext("oci-vault", "OCI Vault", "oci", ["oci", "kms", "secret"], "#C74634", badge("#C74634", "VLT", 6.2)),
  // ── KUBERNETES / CNCF (+12 -> 18 total) ────────────────────────────────────
  ext("k8s-statefulset", "StatefulSet", "k8s", ["k8s", "stateful", "db"], "#326CE5", badge("#326CE5", "STS", 6.2)),
  ext("k8s-daemonset", "DaemonSet", "k8s", ["k8s", "agent", "node"], "#326CE5", badge("#326CE5", "DS", 7.2)),
  ext("k8s-job", "Job / CronJob", "k8s", ["k8s", "batch", "cron"], "#326CE5", badge("#326CE5", "JOB", 6.2)),
  ext("k8s-secret", "K8s Secret", "k8s", ["k8s", "secret", "env"], "#326CE5", badge("#326CE5", "SEC", 6.2)),
  ext("k8s-namespace", "Namespace", "k8s", ["k8s", "ns", "isolation"], "#326CE5", badge("#326CE5", "NS", 7.2)),
  ext("k8s-hpa", "Autoscaler (HPA)", "k8s", ["k8s", "scale", "hpa"], "#326CE5", badge("#326CE5", "HPA", 6.2)),
  ext("k8s-helm", "Helm", "k8s", ["cncf", "chart", "deploy"], "#0F1689", badge("#0F1689", "HLM", 6)),
  ext("k8s-istio", "Istio Mesh", "k8s", ["cncf", "mesh", "mtls", "envoy"], "#466BB0", badge("#466BB0", "IST", 6.2)),
  ext("k8s-envoy", "Envoy Proxy", "k8s", ["cncf", "proxy", "edge"], "#AC6199", badge("#AC6199", "ENV", 6.2)),
  ext("k8s-argocd", "Argo CD", "k8s", ["cncf", "gitops", "cd"], "#EF7B4D", badge("#EF7B4D", "ARG", 6.2)),
  ext("k8s-otel", "OpenTelemetry", "k8s", ["cncf", "trace", "metrics"], "#4F46E5", badge("#4F46E5", "OTL", 6.2)),
  ext("k8s-etcd", "etcd", "k8s", ["cncf", "kv", "control-plane"], "#419EDA", badge("#419EDA", "ETC", 6.2)),
  // ── TECH LOGOS: DBs, Messaging, Observability, AI, Frameworks (+44 -> 56) ─
  ext("mysql", "MySQL", "tech-logos", ["sql", "db", "database"], "#00758F", dbIcon("#00758F")),
  ext("mongodb", "MongoDB", "tech-logos", ["nosql", "document", "db"], "#10AA50", dbIcon("#10AA50")),
  ext("sqlite", "SQLite", "tech-logos", ["sql", "embedded", "db"], "#003B57", dbIcon("#003B57")),
  ext("clickhouse", "ClickHouse", "tech-logos", ["olap", "analytics", "db"], "#D97706", badge("#D97706", "CH", 7.2)),
  ext("elasticsearch", "Elasticsearch", "tech-logos", ["search", "logs", "elastic"], "#00BFB3", badge("#00BFB3", "ES", 7.2)),
  ext("cassandra", "Cassandra", "tech-logos", ["nosql", "distributed", "db"], "#1287B1", dbIcon("#1287B1")),
  ext("neo4j", "Neo4j", "tech-logos", ["graph", "cypher", "db"], "#018BFF", badge("#018BFF", "N4J", 6.2)),
  ext("supabase", "Supabase", "tech-logos", ["postgres", "auth", "baas"], "#3ECF8E", badge("#3ECF8E", "SB", 7.2)),
  ext("planetscale", "PlanetScale", "tech-logos", ["mysql", "vitess", "db"], "#171717", badge("#171717", "PS", 7.2)),
  ext("pinecone", "Pinecone", "tech-logos", ["vector", "rag", "ai"], "#1C1C1C", badge("#1C1C1C", "PIN", 6.2)),
  ext("qdrant", "Qdrant", "tech-logos", ["vector", "embeddings", "ai"], "#DC244C", badge("#DC244C", "QD", 7.2)),
  ext("snowflake", "Snowflake", "tech-logos", ["warehouse", "olap", "data"], "#29B5E8", badge("#29B5E8", "SF", 7.2)),
  ext("databricks", "Databricks", "tech-logos", ["lakehouse", "spark", "ml"], "#FF3621", badge("#FF3621", "DBX", 6)),
  ext("dbt", "dbt", "tech-logos", ["analytics", "sql", "transform"], "#FF694B", badge("#FF694B", "dbt", 7.2)),
  ext("airflow", "Apache Airflow", "tech-logos", ["etl", "dag", "workflow"], "#017CEE", badge("#017CEE", "DAG", 6)),
  ext("rabbitmq", "RabbitMQ", "tech-logos", ["amqp", "queue", "broker"], "#FF6600", badge("#FF6600", "RMQ", 6)),
  ext("nats", "NATS", "tech-logos", ["messaging", "pubsub", "cncf"], "#27AAE1", badge("#27AAE1", "NAT", 6)),
  ext("temporal", "Temporal", "tech-logos", ["workflow", "durable", "saga"], "#18181B", badge("#18181B", "TMP", 6)),
  ext("prometheus", "Prometheus", "tech-logos", ["metrics", "alert", "cncf"], "#E6522C", badge("#E6522C", "PRM", 6)),
  ext("grafana", "Grafana", "tech-logos", ["dashboard", "metrics", "logs"], "#F46800", badge("#F46800", "GRF", 6)),
  ext("datadog", "Datadog", "tech-logos", ["apm", "logs", "metrics"], "#632CA6", badge("#632CA6", "DD", 7.2)),
  ext("sentry", "Sentry", "tech-logos", ["errors", "trace", "apm"], "#362D59", badge("#362D59", "SNT", 6)),
  ext("pagerduty", "PagerDuty", "tech-logos", ["oncall", "alert", "incident"], "#06AC38", badge("#06AC38", "PD", 7.2)),
  ext("terraform", "Terraform", "tech-logos", ["iac", "hcl", "infra"], "#7B42BC", badge("#7B42BC", "TF", 7.2)),
  ext("ansible", "Ansible", "tech-logos", ["iac", "config", "ops"], "#EE0000", badge("#EE0000", "ANS", 6)),
  ext("pulumi", "Pulumi", "tech-logos", ["iac", "cloud", "ts"], "#8A3391", badge("#8A3391", "PLM", 6)),
  ext("gitlab", "GitLab", "tech-logos", ["git", "ci", "devops"], "#FC6D26", badge("#FC6D26", "GL", 7.2)),
  ext("jenkins", "Jenkins", "tech-logos", ["ci", "pipeline", "build"], "#D24939", badge("#D24939", "JNK", 6)),
  ext("vault", "HashiCorp Vault", "tech-logos", ["secret", "kms", "security"], "#171717", badge("#171717", "VLT", 6)),
  ext("nginx", "NGINX", "tech-logos", ["proxy", "ingress", "http"], "#009639", badge("#009639", "NGX", 6)),
  ext("caddy", "Caddy", "tech-logos", ["proxy", "tls", "http"], "#1F88C0", badge("#1F88C0", "CDY", 6)),
  ext("cloudflare", "Cloudflare", "tech-logos", ["cdn", "waf", "workers"], "#F38020", badge("#F38020", "CF", 7.2)),
  ext("vercel", "Vercel", "tech-logos", ["hosting", "edge", "nextjs"], "#171717", box("#171717", '<polygon points="12,6.5 18,16.5 6,16.5" fill="#171717"/>')),
  ext("nextjs", "Next.js", "tech-logos", ["react", "ssr", "web"], "#171717", badge("#171717", "N", 9)),
  ext("vue", "Vue.js", "tech-logos", ["frontend", "spa", "js"], "#42B883", badge("#42B883", "VUE", 6)),
  ext("svelte", "Svelte", "tech-logos", ["frontend", "compiler", "web"], "#FF3E00", badge("#FF3E00", "SVT", 6)),
  ext("rust", "Rust", "tech-logos", ["systems", "wasm", "api"], "#CE422B", badge("#CE422B", "RS", 7.2)),
  ext("java", "Java", "tech-logos", ["spring", "jvm", "backend"], "#007396", badge("#007396", "JVM", 6)),
  ext("openai", "OpenAI", "tech-logos", ["llm", "gpt", "ai", "agent"], "#10A37F", badge("#10A37F", "GPT", 6)),
  ext("anthropic", "Anthropic Claude", "tech-logos", ["llm", "claude", "ai"], "#C6613F", badge("#C6613F", "CLD", 6)),
  ext("gemini", "Google Gemini", "tech-logos", ["llm", "ai", "multimodal"], "#1A73E8", badge("#1A73E8", "GMN", 6)),
  ext("auth0", "Auth0", "tech-logos", ["sso", "oauth", "oidc"], "#EB5424", badge("#EB5424", "A0", 7.2)),
  ext("okta", "Okta", "tech-logos", ["sso", "saml", "scim"], "#007DC1", badge("#007DC1", "OKT", 6)),
  ext("slack", "Slack", "tech-logos", ["chat", "notify", "webhook"], "#4A154B", badge("#4A154B", "SLK", 6)),
  ext("notion", "Notion", "tech-logos", ["docs", "wiki", "rfc"], "#171717", badge("#171717", "N", 8.5)),
  ext("confluence", "Confluence", "tech-logos", ["docs", "wiki", "atlassian"], "#0052CC", badge("#0052CC", "CFN", 6)),
  ext("linear", "Linear", "tech-logos", ["issues", "plan", "roadmap"], "#5E6AD2", badge("#5E6AD2", "LNR", 6)),
  ext("jira", "Jira", "tech-logos", ["issues", "atlassian", "sprint"], "#0052CC", badge("#0052CC", "JRA", 6)),
  // ── NETWORK (+8 -> 14 total) ───────────────────────────────────────────────
  ext("net-vpn", "VPN Gateway", "network", ["vpn", "ipsec", "tunnel"], "#049FD9", badge("#049FD9", "VPN", 6)),
  ext("net-nat", "NAT Gateway", "network", ["nat", "egress", "subnet"], "#049FD9", badge("#049FD9", "NAT", 6)),
  ext("net-dns", "DNS Server", "network", ["dns", "bind", "resolver"], "#0D9488", badge("#0D9488", "DNS", 6)),
  ext("net-cdn", "CDN Edge", "network", ["cdn", "pop", "edge"], "#0D9488", badge("#0D9488", "CDN", 6)),
  ext("net-proxy", "Reverse Proxy", "network", ["proxy", "tls", "http"], "#049FD9", badge("#049FD9", "PRX", 6)),
  ext("net-bastion", "Bastion Host", "network", ["ssh", "jump", "security"], "#DC2626", badge("#DC2626", "SSH", 6)),
  ext("net-peering", "VPC Peering", "network", ["mesh", "transit", "link"], "#7C3AED", badge("#7C3AED", "PER", 6)),
  ext("net-waf", "WAF Appliance", "network", ["waf", "firewall", "ddos"], "#DC2626", badge("#DC2626", "WAF", 6))
];

// packages/icons/src/manifest.ts
var SCHEMA_ICON_PACKS = [
  "general",
  "tech-logos",
  "aws",
  "azure",
  "gcp",
  "oci",
  "k8s",
  "network"
];
var icon = (id, name, category, tags, accentColor, bodySvg, opts) => ({
  id,
  name,
  category,
  tags,
  isMonochrome: opts?.isMonochrome ?? category === "general",
  hasDarkVariant: Boolean(opts?.darkAccentColor),
  viewBox: "0 0 24 24",
  bodySvg,
  accentColor,
  darkAccentColor: opts?.darkAccentColor
});
var BASE_SCHEMA_ICONS = [
  // ── 1. GENERAL (20) ────────────────────────────────────────────────────────
  icon(
    "user",
    "User",
    "general",
    ["person", "actor", "client", "c4"],
    "currentColor",
    '<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 20a7 7 0 0 1 14 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
  ),
  icon(
    "users",
    "Users",
    "general",
    ["team", "group", "org"],
    "currentColor",
    '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 19a6 6 0 0 1 12 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="17" cy="9" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 14.5a5 5 0 0 1 5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "globe",
    "Web / Globe",
    "general",
    ["internet", "browser", "public", "cdn"],
    "currentColor",
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 12h18" stroke="currentColor" stroke-width="1.5"/>'
  ),
  icon(
    "server",
    "Server",
    "general",
    ["host", "compute", "node", "service"],
    "currentColor",
    '<rect x="3" y="4" width="18" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="3" y="13.5" width="18" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="7" cy="7.25" r="1" fill="currentColor"/><circle cx="7" cy="16.75" r="1" fill="currentColor"/>'
  ),
  icon(
    "database",
    "Database",
    "general",
    ["db", "sql", "storage", "table"],
    "currentColor",
    '<ellipse cx="12" cy="6" rx="7.5" ry="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" fill="none" stroke="currentColor" stroke-width="1.6"/>'
  ),
  icon(
    "cloud",
    "Cloud",
    "general",
    ["saas", "region", "external"],
    "currentColor",
    '<path d="M7 18h10.5a4 4 0 0 0 .4-7.98A5.5 5.5 0 0 0 7.2 8.7 3.7 3.7 0 0 0 7 18Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  icon(
    "lock",
    "Auth / Lock",
    "general",
    ["security", "iam", "tls", "secret"],
    "currentColor",
    '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  ),
  icon(
    "shield",
    "Security Shield",
    "general",
    ["waf", "compliance", "policy"],
    "currentColor",
    '<path d="M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6L12 3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "key",
    "API Key",
    "general",
    ["token", "oauth", "jwt", "credential"],
    "currentColor",
    '<circle cx="8" cy="14" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M11 11l9-9M17 5l3 3M14 8l2 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  ),
  icon(
    "queue",
    "Queue / Stream",
    "general",
    ["message", "event", "broker", "async"],
    "currentColor",
    '<rect x="3" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="9.5" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="16" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/>'
  ),
  icon(
    "bolt",
    "Function / Compute",
    "general",
    ["lambda", "trigger", "fast", "edge"],
    "currentColor",
    '<path d="M13 2L4.5 13H11l-1 9L19.5 10H13l0-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  icon(
    "mobile",
    "Mobile App",
    "general",
    ["ios", "android", "phone", "client"],
    "currentColor",
    '<rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="18.2" r="0.9" fill="currentColor"/>'
  ),
  icon(
    "laptop",
    "Web Client",
    "general",
    ["desktop", "frontend", "ui"],
    "currentColor",
    '<rect x="4" y="4.5" width="16" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M2 18.5h20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
  ),
  icon(
    "terminal",
    "CLI / Worker",
    "general",
    ["shell", "script", "job", "cron"],
    "currentColor",
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 9l3.5 3L7 15M12.5 15H17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "git",
    "Git Repo",
    "general",
    ["branch", "ci", "source", "code"],
    "currentColor",
    '<circle cx="6" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="18" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6" cy="18" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 8.2v7.6M18 8.2c0 4.5-6 3.5-12 7.6" fill="none" stroke="currentColor" stroke-width="1.7"/>'
  ),
  icon(
    "monitor",
    "Observability",
    "general",
    ["metrics", "logs", "apm", "trace"],
    "currentColor",
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 14l3-4 3.5 3 2.5-5 3 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "webhook",
    "Webhook / API",
    "general",
    ["http", "rest", "callback"],
    "currentColor",
    '<circle cx="12" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6.5" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17.5" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10.5 8.5L8 14.5M13.5 8.5L16 14.5M9.5 17.5h5" stroke="currentColor" stroke-width="1.6"/>'
  ),
  icon(
    "folder",
    "Storage Bucket",
    "general",
    ["files", "object", "blob", "docs"],
    "currentColor",
    '<path d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  icon(
    "cpu",
    "AI / Inference",
    "general",
    ["llm", "gpu", "ml", "model"],
    "currentColor",
    '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  ),
  icon(
    "mail",
    "Email / Notify",
    "general",
    ["smtp", "alert", "notification"],
    "currentColor",
    '<rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  // ── 2. TECH LOGOS (12) ─────────────────────────────────────────────────────
  icon(
    "react",
    "React",
    "tech-logos",
    ["frontend", "ui", "spa", "js"],
    "#0891B2",
    '<ellipse cx="12" cy="12" rx="9" ry="3.8" fill="none" stroke="#0891B2" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)" fill="none" stroke="#0891B2" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-60 12 12)" fill="none" stroke="#0891B2" stroke-width="1.6"/><circle cx="12" cy="12" r="1.8" fill="#0891B2"/>',
    { darkAccentColor: "#22D3EE" }
  ),
  icon(
    "nodejs",
    "Node.js",
    "tech-logos",
    ["javascript", "runtime", "api", "backend"],
    "#15803D",
    '<path d="M12 2.5l8 4.6v9.8L12 21.5 4 16.9V7.1L12 2.5Z" fill="#15803D1A" stroke="#15803D" stroke-width="1.7" stroke-linejoin="round"/><text x="12" y="14.5" text-anchor="middle" font-size="7" font-weight="700" fill="#15803D" font-family="ui-monospace,monospace">JS</text>',
    { darkAccentColor: "#4ADE80" }
  ),
  icon(
    "python",
    "Python",
    "tech-logos",
    ["ml", "ai", "django", "fastapi"],
    "#2563EB",
    '<path d="M12 3c-3.5 0-3.5 1.8-3.5 3.5V9h7v1H6.5C4.5 10 3 11.4 3 13.8s1.3 3.7 3.5 3.7H8v-2c0-2 1.6-3.5 3.6-3.5h4.2c1.6 0 2.7-1.2 2.7-2.8V6.2C18.5 4.2 16 3 12 3Z" fill="#2563EB22" stroke="#2563EB" stroke-width="1.4"/><circle cx="10.2" cy="6.2" r="0.9" fill="#2563EB"/><circle cx="13.8" cy="17.8" r="0.9" fill="#D97706"/>',
    { darkAccentColor: "#60A5FA" }
  ),
  icon(
    "golang",
    "Go",
    "tech-logos",
    ["go", "grpc", "microservice"],
    "#0284C7",
    '<rect x="2.5" y="6.5" width="19" height="11" rx="5.5" fill="#0284C71A" stroke="#0284C7" stroke-width="1.6"/><text x="12" y="14.5" text-anchor="middle" font-size="8" font-weight="800" fill="#0284C7" font-family="ui-sans-serif,sans-serif">GO</text>',
    { darkAccentColor: "#38BDF8" }
  ),
  icon(
    "typescript",
    "TypeScript",
    "tech-logos",
    ["ts", "javascript", "web"],
    "#1D4ED8",
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="#1D4ED8" stroke="#1D4ED8" stroke-width="1.2"/><text x="15.2" y="17.8" text-anchor="end" font-size="9.5" font-weight="700" fill="#FFFFFF" font-family="ui-sans-serif,sans-serif">TS</text>'
  ),
  icon(
    "postgres",
    "PostgreSQL",
    "tech-logos",
    ["pg", "sql", "rds", "database"],
    "#336791",
    '<ellipse cx="12" cy="6" rx="7" ry="2.8" fill="#33679124" stroke="#336791" stroke-width="1.7"/><path d="M5 6v12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8V6" fill="#33679114" stroke="#336791" stroke-width="1.7"/><path d="M5 12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8" fill="none" stroke="#336791" stroke-width="1.5"/>',
    { darkAccentColor: "#7CB3E2" }
  ),
  icon(
    "redis",
    "Redis",
    "tech-logos",
    ["cache", "kv", "memory", "pubsub"],
    "#DC2626",
    '<path d="M12 4l8 3.6-8 3.6-8-3.6L12 4Z" fill="#DC262626" stroke="#DC2626" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 12l8 3.6 8-3.6M4 16.4l8 3.6 8-3.6" fill="none" stroke="#DC2626" stroke-width="1.6" stroke-linejoin="round"/>',
    { darkAccentColor: "#F87171" }
  ),
  icon(
    "kafka",
    "Apache Kafka",
    "tech-logos",
    ["stream", "broker", "topic", "events"],
    "#171717",
    '<circle cx="12" cy="12" r="2.6" fill="none" stroke="#242424" stroke-width="1.7"/><circle cx="12" cy="5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><circle cx="18" cy="15.5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><circle cx="6" cy="15.5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><path d="M12 7v2.4M14.3 13.3l1.9 1.1M9.7 13.3l-1.9 1.1" stroke="#242424" stroke-width="1.6"/>',
    { darkAccentColor: "#E5E7EB" }
  ),
  icon(
    "docker",
    "Docker",
    "tech-logos",
    ["container", "image", "compose"],
    "#0EA5E9",
    '<rect x="5" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="8.8" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="12.6" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="8.8" y="6.3" width="3" height="3" fill="#0EA5E9"/><path d="M3 13.5h15.5c1.5 0 2.5-.8 3-2 .5 4.2-2.6 7-8.2 7-6 0-10-2.1-10.3-5Z" fill="#0EA5E922" stroke="#0EA5E9" stroke-width="1.5"/>'
  ),
  icon(
    "graphql",
    "GraphQL",
    "tech-logos",
    ["api", "query", "schema"],
    "#DB2777",
    '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3Z" fill="none" stroke="#DB2777" stroke-width="1.6"/><circle cx="12" cy="3" r="1.4" fill="#DB2777"/><circle cx="19.8" cy="7.5" r="1.4" fill="#DB2777"/><circle cx="19.8" cy="16.5" r="1.4" fill="#DB2777"/><circle cx="12" cy="21" r="1.4" fill="#DB2777"/><circle cx="4.2" cy="16.5" r="1.4" fill="#DB2777"/><circle cx="4.2" cy="7.5" r="1.4" fill="#DB2777"/>'
  ),
  icon(
    "stripe",
    "Stripe",
    "tech-logos",
    ["payments", "billing", "checkout"],
    "#4F46E5",
    '<rect x="3" y="4" width="18" height="16" rx="3" fill="#4F46E51A" stroke="#4F46E5" stroke-width="1.7"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="800" fill="#4F46E5">S</text>',
    { darkAccentColor: "#818CF8" }
  ),
  icon(
    "github",
    "GitHub",
    "tech-logos",
    ["git", "repo", "pr", "actions"],
    "#242424",
    '<path d="M12 2.5a9.5 9.5 0 0 0-3 18.5c.5.1.7-.2.7-.5v-1.8c-2.6.6-3.2-1.2-3.2-1.2-.4-1.1-1-1.4-1-1.4-.9-.6 0-.6 0-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1 2.8.8.1-.6.3-1 .6-1.3-2.1-.2-4.3-1-4.3-4.6 0-1 .4-1.9 1-2.5-.1-.2-.4-1.2.1-2.5 0 0 .8-.3 2.6 1a9 9 0 0 1 4.8 0c1.8-1.3 2.6-1 2.6-1 .5 1.3.2 2.3.1 2.5.6.6 1 1.5 1 2.5 0 3.6-2.2 4.4-4.3 4.6.4.3.7.9.7 1.8v2.6c0 .3.2.6.7.5A9.5 9.5 0 0 0 12 2.5Z" fill="#242424"/>',
    { darkAccentColor: "#F3F4F6" }
  ),
  // ── 3. AWS (10) ────────────────────────────────────────────────────────────
  icon(
    "aws-lambda",
    "AWS Lambda",
    "aws",
    ["serverless", "compute", "faas", "lambda"],
    "#D97706",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#ED71001A" stroke="#ED7100" stroke-width="1.6"/><path d="M7.5 17.5L11 9.5h-1.8L8.2 6.5H12l4.8 11h-2.3l-2.3-5.6-2.4 5.6H7.5Z" fill="#ED7100"/>'
  ),
  icon(
    "aws-ec2",
    "AWS EC2",
    "aws",
    ["vm", "compute", "instance"],
    "#D97706",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#ED71001A" stroke="#ED7100" stroke-width="1.6"/><rect x="7" y="7" width="10" height="10" rx="1.2" fill="none" stroke="#ED7100" stroke-width="1.6"/><path d="M9.5 4.5V7M14.5 4.5V7M9.5 17v2.5M14.5 17v2.5M4.5 9.5H7M4.5 14.5H7M17 9.5h2.5M17 14.5h2.5" stroke="#ED7100" stroke-width="1.5"/>'
  ),
  icon(
    "aws-s3",
    "Amazon S3",
    "aws",
    ["bucket", "object", "storage"],
    "#15803D",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3F86241A" stroke="#3F8624" stroke-width="1.6"/><ellipse cx="12" cy="7.5" rx="5.5" ry="2" fill="none" stroke="#3F8624" stroke-width="1.5"/><path d="M6.5 7.5l1 9.2c0 1.1 2 1.8 4.5 1.8s4.5-.7 4.5-1.8l1-9.2" fill="none" stroke="#3F8624" stroke-width="1.5"/>'
  ),
  icon(
    "aws-rds",
    "Amazon RDS",
    "aws",
    ["database", "postgres", "mysql", "sql"],
    "#2563EB",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3B48CC1A" stroke="#3B48CC" stroke-width="1.6"/><ellipse cx="12" cy="7.5" rx="5" ry="1.9" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M7 7.5v8.8c0 1 2.2 1.9 5 1.9s5-.9 5-1.9V7.5M7 11.8c0 1 2.2 1.9 5 1.9s5-.9 5-1.9" fill="none" stroke="#3B48CC" stroke-width="1.5"/>'
  ),
  icon(
    "aws-dynamodb",
    "DynamoDB",
    "aws",
    ["nosql", "kv", "database"],
    "#2563EB",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3B48CC1A" stroke="#3B48CC" stroke-width="1.6"/><path d="M13 5.5l-4.5 7H12l-1 6 4.5-7H12l1-6Z" fill="#3B48CC"/>'
  ),
  icon(
    "aws-api-gateway",
    "API Gateway",
    "aws",
    ["rest", "http", "websocket", "edge"],
    "#7C3AED",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF1A" stroke="#8C4FFF" stroke-width="1.6"/><path d="M6.5 9.5L4 12l2.5 2.5M17.5 9.5L20 12l-2.5 2.5M10 16l4-8" fill="none" stroke="#8C4FFF" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "aws-cloudfront",
    "CloudFront",
    "aws",
    ["cdn", "edge", "dns"],
    "#7C3AED",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF1A" stroke="#8C4FFF" stroke-width="1.6"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#8C4FFF" stroke-width="1.5"/><path d="M6.5 12h11M12 6.5a8 8 0 0 1 0 11M12 6.5a8 8 0 0 0 0 11" fill="none" stroke="#8C4FFF" stroke-width="1.2"/>'
  ),
  icon(
    "aws-sqs",
    "Amazon SQS",
    "aws",
    ["queue", "messaging", "async"],
    "#DB2777",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#E7157B1A" stroke="#E7157B" stroke-width="1.6"/><rect x="6" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/><rect x="10.5" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/><rect x="15" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/>'
  ),
  icon(
    "aws-vpc",
    "Amazon VPC",
    "aws",
    ["network", "subnet", "cidr"],
    "#7C3AED",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF12" stroke="#8C4FFF" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M8.5 15h7.2a2.6 2.6 0 0 0 .3-5.2 3.5 3.5 0 0 0-6.8-.9A2.4 2.4 0 0 0 8.5 15Z" fill="none" stroke="#8C4FFF" stroke-width="1.5"/>'
  ),
  icon(
    "aws-waf",
    "AWS WAF",
    "aws",
    ["firewall", "security", "shield"],
    "#DC2626",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#DD344C1A" stroke="#DD344C" stroke-width="1.6"/><path d="M12 6l5.5 2.2v4c0 3.2-2.2 5.4-5.5 6.8-3.3-1.4-5.5-3.6-5.5-6.8v-4L12 6Z" fill="none" stroke="#DD344C" stroke-width="1.6"/>'
  ),
  // ── 4. AZURE (6) ───────────────────────────────────────────────────────────
  icon(
    "azure-aks",
    "Azure AKS",
    "azure",
    ["kubernetes", "container", "azure"],
    "#0078D4",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#0078D41F" stroke="#0078D4" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="none" stroke="#0078D4" stroke-width="1.6"/><path d="M12 6v3M12 15v3M6.8 9l2.6 1.5M14.6 13.5l2.6 1.5M17.2 9l-2.6 1.5M9.4 13.5L6.8 15" stroke="#0078D4" stroke-width="1.4"/>'
  ),
  icon(
    "azure-functions",
    "Azure Functions",
    "azure",
    ["serverless", "compute"],
    "#0078D4",
    '<path d="M13 3L5.5 13H12l-1 8 7.5-10H12l1-8Z" fill="#F59E0B2A" stroke="#0078D4" stroke-width="1.6" stroke-linejoin="round"/>'
  ),
  icon(
    "azure-sql",
    "Azure SQL",
    "azure",
    ["database", "sql", "managed"],
    "#0078D4",
    '<ellipse cx="12" cy="6.5" rx="7" ry="2.6" fill="#0078D422" stroke="#0078D4" stroke-width="1.6"/><path d="M5 6.5v11c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-11M5 12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6" fill="none" stroke="#0078D4" stroke-width="1.6"/>'
  ),
  icon(
    "azure-blob",
    "Blob Storage",
    "azure",
    ["storage", "object", "files"],
    "#0078D4",
    '<rect x="3.5" y="5" width="17" height="14" rx="2" fill="#0078D418" stroke="#0078D4" stroke-width="1.6"/><rect x="6.5" y="9" width="11" height="2.8" rx="0.8" fill="#0078D4"/><rect x="6.5" y="13.5" width="11" height="2.8" rx="0.8" fill="#0078D488"/>'
  ),
  icon(
    "azure-vnet",
    "Azure VNet",
    "azure",
    ["network", "subnet", "vpc"],
    "#0078D4",
    '<path d="M8 7l-4 5 4 5M16 7l4 5-4 5" fill="none" stroke="#0078D4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="#0078D4"/>'
  ),
  icon(
    "azure-entra",
    "Entra ID",
    "azure",
    ["auth", "sso", "iam", "identity"],
    "#0284C7",
    '<path d="M12 3.5l8 9-8 8-8-8 8-9Z" fill="#0284C71F" stroke="#0284C7" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.4" fill="#0284C7"/>'
  ),
  // ── 5. GCP (6) ─────────────────────────────────────────────────────────────
  icon(
    "gcp-cloud-run",
    "Cloud Run",
    "gcp",
    ["container", "serverless", "gcp"],
    "#1A73E8",
    '<path d="M5 4l14 8-14 8 3-8-3-8Z" fill="#1A73E822" stroke="#1A73E8" stroke-width="1.6" stroke-linejoin="round"/>'
  ),
  icon(
    "gcp-gke",
    "Google GKE",
    "gcp",
    ["kubernetes", "cluster", "gcp"],
    "#1A73E8",
    '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3Z" fill="#1A73E81A" stroke="#1A73E8" stroke-width="1.6"/><circle cx="12" cy="12" r="2.8" fill="#1A73E8"/>'
  ),
  icon(
    "gcp-bigquery",
    "BigQuery",
    "gcp",
    ["warehouse", "analytics", "sql"],
    "#1A73E8",
    '<circle cx="10.5" cy="10.5" r="6" fill="#1A73E81A" stroke="#1A73E8" stroke-width="1.7"/><path d="M15 15l5 5M8 12V9.5M10.5 12V8M13 12v-1.8" stroke="#1A73E8" stroke-width="1.8" stroke-linecap="round"/>'
  ),
  icon(
    "gcp-pubsub",
    "Pub/Sub",
    "gcp",
    ["messaging", "stream", "events"],
    "#1A73E8",
    '<circle cx="12" cy="12" r="2.8" fill="#1A73E8"/><circle cx="5.5" cy="7" r="1.8" fill="#1A73E899"/><circle cx="18.5" cy="7" r="1.8" fill="#1A73E899"/><circle cx="5.5" cy="17" r="1.8" fill="#1A73E899"/><circle cx="18.5" cy="17" r="1.8" fill="#1A73E899"/><path d="M7.1 8.1L9.7 10.2M16.9 8.1l-2.6 2.1M7.1 15.9l2.6-2.1M16.9 15.9l-2.6-2.1" stroke="#1A73E8" stroke-width="1.4"/>'
  ),
  icon(
    "gcp-spanner",
    "Cloud Spanner",
    "gcp",
    ["database", "distributed", "sql"],
    "#1A73E8",
    '<rect x="4" y="4" width="16" height="16" rx="3" fill="#1A73E818" stroke="#1A73E8" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="none" stroke="#1A73E8" stroke-width="1.6"/><path d="M12 5v3M12 16v3M5 12h3M16 12h3" stroke="#1A73E8" stroke-width="1.6"/>'
  ),
  icon(
    "gcp-gcs",
    "Cloud Storage",
    "gcp",
    ["bucket", "object", "files"],
    "#1A73E8",
    '<rect x="4" y="5" width="16" height="6" rx="1.2" fill="#1A73E820" stroke="#1A73E8" stroke-width="1.6"/><rect x="4" y="13" width="16" height="6" rx="1.2" fill="#1A73E814" stroke="#1A73E8" stroke-width="1.6"/><circle cx="8" cy="8" r="1" fill="#1A73E8"/><circle cx="8" cy="16" r="1" fill="#1A73E8"/>'
  ),
  // ── 6. OCI (4) ─────────────────────────────────────────────────────────────
  icon(
    "oci-compute",
    "OCI Compute",
    "oci",
    ["oracle", "vm", "cloud"],
    "#C74634",
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="#C746341A" stroke="#C74634" stroke-width="1.6"/><rect x="7" y="7" width="10" height="10" rx="1.5" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  icon(
    "oci-adb",
    "Autonomous DB",
    "oci",
    ["oracle", "database", "sql"],
    "#C74634",
    '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5" fill="#C7463420" stroke="#C74634" stroke-width="1.6"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  icon(
    "oci-vcn",
    "OCI VCN",
    "oci",
    ["oracle", "network", "subnet"],
    "#C74634",
    '<rect x="3" y="4" width="18" height="16" rx="3" fill="#C7463412" stroke="#C74634" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="3" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  icon(
    "oci-object",
    "OCI Object Store",
    "oci",
    ["oracle", "bucket", "storage"],
    "#C74634",
    '<path d="M5 7h14l-1.5 11.5a2 2 0 0 1-2 1.5H8.5a2 2 0 0 1-2-1.5L5 7Z" fill="#C7463418" stroke="#C74634" stroke-width="1.6"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  // ── 7. KUBERNETES (6) ──────────────────────────────────────────────────────
  icon(
    "k8s-pod",
    "K8s Pod",
    "k8s",
    ["kubernetes", "container", "workload"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE51F" stroke="#326CE5" stroke-width="1.7"/><rect x="8.5" y="8.5" width="7" height="7" rx="1" fill="#326CE533" stroke="#326CE5" stroke-width="1.4"/>'
  ),
  icon(
    "k8s-deployment",
    "Deployment",
    "k8s",
    ["kubernetes", "replicaset", "rollout"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><rect x="7.5" y="8" width="4" height="4" fill="#326CE5"/><rect x="12.5" y="8" width="4" height="4" fill="#326CE599"/><rect x="10" y="12.8" width="4" height="4" fill="#326CE5CC"/>'
  ),
  icon(
    "k8s-service",
    "K8s Service",
    "k8s",
    ["kubernetes", "svc", "clusterip"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE518" stroke="#326CE5" stroke-width="1.6"/><circle cx="12" cy="8.5" r="1.5" fill="#326CE5"/><circle cx="8.5" cy="14.5" r="1.5" fill="#326CE5"/><circle cx="15.5" cy="14.5" r="1.5" fill="#326CE5"/><path d="M12 10l-2.8 3.2M12 10l2.8 3.2" stroke="#326CE5" stroke-width="1.4"/>'
  ),
  icon(
    "k8s-ingress",
    "Ingress",
    "k8s",
    ["kubernetes", "nginx", "proxy", "tls"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE518" stroke="#326CE5" stroke-width="1.6"/><path d="M7 12h10M13.5 8.5L17 12l-3.5 3.5" fill="none" stroke="#326CE5" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "k8s-configmap",
    "ConfigMap",
    "k8s",
    ["kubernetes", "env", "config"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><path d="M8.5 9.5h7M8.5 12h7M8.5 14.5h4.5" stroke="#326CE5" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "k8s-pvc",
    "Volume / PVC",
    "k8s",
    ["kubernetes", "storage", "disk"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><ellipse cx="12" cy="9.5" rx="4.2" ry="1.6" fill="none" stroke="#326CE5" stroke-width="1.4"/><path d="M7.8 9.5v5c0 .9 1.9 1.6 4.2 1.6s4.2-.7 4.2-1.6v-5" fill="none" stroke="#326CE5" stroke-width="1.4"/>'
  ),
  // ── 8. NETWORK / CISCO (6) ─────────────────────────────────────────────────
  icon(
    "net-router",
    "Router",
    "network",
    ["cisco", "gateway", "bgp", "l3"],
    "#049FD9",
    '<circle cx="12" cy="12" r="8.5" fill="#049FD91A" stroke="#049FD9" stroke-width="1.7"/><path d="M12 6.5v11M6.5 12h11M12 6.5l-2 2M12 6.5l2 2M12 17.5l-2-2M12 17.5l2-2M6.5 12l2-2M6.5 12l2 2M17.5 12l-2-2M17.5 12l-2 2" stroke="#049FD9" stroke-width="1.35" stroke-linecap="round"/>'
  ),
  icon(
    "net-switch",
    "Switch",
    "network",
    ["cisco", "vlan", "l2", "ethernet"],
    "#049FD9",
    '<rect x="3" y="7" width="18" height="10" rx="2" fill="#049FD91A" stroke="#049FD9" stroke-width="1.7"/><path d="M7 10.5h6M11.5 9l1.8 1.5-1.8 1.5M17 13.5h-6M12.5 12l-1.8 1.5 1.8 1.5" stroke="#049FD9" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "net-firewall",
    "Firewall",
    "network",
    ["cisco", "asa", "security", "dmz"],
    "#DC2626",
    '<rect x="3" y="5" width="18" height="14" rx="1.5" fill="#DC262618" stroke="#DC2626" stroke-width="1.6"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19" stroke="#DC2626" stroke-width="1.3"/>'
  ),
  icon(
    "net-lb",
    "Load Balancer",
    "network",
    ["lb", "alb", "envoy", "proxy"],
    "#0D9488",
    '<circle cx="6" cy="12" r="2.2" fill="#0D9488"/><circle cx="18" cy="6.5" r="2" fill="#0D9488"/><circle cx="18" cy="12" r="2" fill="#0D9488"/><circle cx="18" cy="17.5" r="2" fill="#0D9488"/><path d="M8.2 12h7.8M8 11l8-4M8 13l8 4" stroke="#0D9488" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "net-nas",
    "NAS / SAN",
    "network",
    ["storage", "raid", "nfs", "smb"],
    "#475569",
    '<rect x="5" y="4" width="14" height="16" rx="2" fill="#47556918" stroke="#475569" stroke-width="1.7"/><path d="M5 9.5h14M5 14.5h14M8.5 6.8h.01M8.5 12h.01M8.5 17.2h.01" stroke="#475569" stroke-width="1.7" stroke-linecap="round"/>',
    { darkAccentColor: "#94A3B8" }
  ),
  icon(
    "net-wlc",
    "Wireless WLC",
    "network",
    ["wifi", "ap", "cisco", "wlan"],
    "#049FD9",
    '<circle cx="12" cy="15.5" r="1.8" fill="#049FD9"/><path d="M8.2 12.2a5.5 5.5 0 0 1 7.6 0M5.3 9.3a9.5 9.5 0 0 1 13.4 0" fill="none" stroke="#049FD9" stroke-width="1.7" stroke-linecap="round"/>'
  )
];
var BUILTIN_SCHEMA_ICONS = [
  ...BASE_SCHEMA_ICONS,
  ...EXTENDED_SCHEMA_ICONS
];
var BUILTIN_SCHEMA_ICON_MAP = new Map(
  BUILTIN_SCHEMA_ICONS.map((entry) => [entry.id, entry])
);

// src/utils/iconCatalogEngine.ts
var ICON_PACKS = SCHEMA_ICON_PACKS;
var BUILTIN_ICON_CATALOG = BUILTIN_SCHEMA_ICONS.map((icon2) => ({
  id: icon2.id,
  name: icon2.name,
  pack: icon2.category,
  category: icon2.category,
  keywords: icon2.tags,
  color: icon2.accentColor === "currentColor" ? "#475569" : icon2.accentColor,
  svgBody: icon2.bodySvg
}));
function sanitizeCustomSvg(raw) {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, error: "SVG content is required." };
  }
  if (raw.length > 64e3) {
    return { ok: false, error: "SVG file exceeds 64 KB limit." };
  }
  let svg = raw.trim();
  if (!/<svg[\s>]/i.test(svg) || !/<\/svg>/i.test(svg)) {
    return { ok: false, error: "Uploaded file must contain a valid <svg>...</svg> element." };
  }
  svg = svg.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, "").replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "").replace(/<object\b[\s\S]*?<\/object>/gi, "").replace(/<embed\b[^>]*\/?>/gi, "").replace(
    /<style\b[\s\S]*?<\/style>/gi,
    (block) => /@import|expression\s*\(|javascript:|url\s*\(\s*['"]?https?:/i.test(block) ? "" : block
  ).replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(
    /\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"\s*(?:javascript:|data:text\/html)[^"]*"|'\s*(?:javascript:|data:text\/html)[^']*')/gi,
    ""
  );
  if (!/<svg[\s>]/i.test(svg)) {
    return { ok: false, error: "SVG did not pass security sanitization." };
  }
  return { ok: true, svg };
}
function searchIcons(query = "", pack, customIcons = []) {
  const q = query.trim().toLowerCase();
  const builtin = BUILTIN_ICON_CATALOG.filter((item) => {
    if (pack && item.pack !== pack) return false;
    if (!q) return true;
    return item.id.toLowerCase().includes(q) || item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q) || item.keywords.some((k) => k.toLowerCase().includes(q));
  });
  const custom = customIcons.filter((item) => {
    if (!q) return true;
    return item.name.toLowerCase().includes(q);
  });
  return { builtin, custom };
}

// server/routes/phase2DiagramRoutes.ts
var VALID_CANONICAL_TYPES = /* @__PURE__ */ new Set([
  "freeform-diagram",
  "cloud-architecture-diagram",
  "flowchart-diagram",
  "entity-relationship-diagram",
  "sequence-diagram",
  "bpmn-diagram"
]);
function safeAsync2(fn) {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function registerPhase2DiagramRoutes(app, deps) {
  const { dataDir, requireAuth } = deps;
  const customIconsFile = path8.join(dataDir, "custom-icons.json");
  async function readCustomIcons() {
    try {
      const raw = await fs8.readFile(customIconsFile, "utf-8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  async function writeCustomIcons(items) {
    await safeAtomicWriteFile(customIconsFile, JSON.stringify(items, null, 2), 384);
  }
  app.post("/api/diagrams/parse", requireAuth("read"), safeAsync2(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const explicitType = typeof req.body?.diagramType === "string" && VALID_CANONICAL_TYPES.has(req.body.diagramType) ? req.body.diagramType : void 0;
    const result = parseAnyDiagram(code, explicitType);
    res.json({
      ok: result.ok,
      diagramType: result.diagramType,
      title: result.title || null,
      diagnostics: result.diagnostics,
      stats: {
        nodes: result.nodeCount,
        edges: result.edgeCount,
        groups: result.groupCount
      }
    });
  }));
  app.post("/api/diagrams/format", requireAuth("read"), safeAsync2(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const explicitType = typeof req.body?.diagramType === "string" && VALID_CANONICAL_TYPES.has(req.body.diagramType) ? req.body.diagramType : void 0;
    res.json({ ok: true, formatted: formatAnyDiagram(code, explicitType) });
  }));
  app.post("/api/diagrams/convert-freeform", requireAuth("read"), safeAsync2(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'DSL "code" is required.' });
      return;
    }
    const freeform = convertDslToFreeformDiagram(code);
    const validated = validateFreeformDiagramJson(freeform);
    res.json({
      ok: validated.ok,
      freeform: validated.diagram,
      issues: validated.issues
    });
  }));
  app.post("/api/diagrams/export-bpmn", requireAuth("read"), safeAsync2(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'BPMN DSL "code" is required.' });
      return;
    }
    const parsed = parseBpmnDsl(code);
    const xml = compileBpmnToXml(parsed);
    if (req.body?.returnAs === "file") {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="diagram.bpmn"');
      res.send(xml);
      return;
    }
    res.json({ ok: true, xml, diagnostics: parsed.diagnostics });
  }));
  app.post("/api/render/elements", requireAuth("read-write"), safeAsync2(async (req, res) => {
    const diagramType = String(req.body?.diagramType || "").trim();
    if (!VALID_CANONICAL_TYPES.has(diagramType)) {
      res.status(400).json({
        ok: false,
        error: `Valid diagramType is required (${Array.from(VALID_CANONICAL_TYPES).join(", ")}).`
      });
      return;
    }
    const theme = req.body?.theme === "dark" ? "dark" : "light";
    const background = req.body?.background !== false;
    if (diagramType === "freeform-diagram") {
      const payload = req.body?.freeformElements ? { title: typeof req.body?.title === "string" ? req.body.title : void 0, elements: req.body.freeformElements } : req.body?.freeformJson;
      const checked = validateFreeformDiagramJson(payload);
      if (!checked.ok || !checked.diagram) {
        res.status(400).json({ ok: false, error: "Invalid freeform diagram payload.", issues: checked.issues });
        return;
      }
      const svg2 = renderDiagramToSvg("freeform-diagram", {
        freeformDiagram: checked.diagram,
        theme,
        background
      });
      if (req.body?.returnImageAsFile) {
        res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
        res.send(svg2);
        return;
      }
      res.json({
        ok: true,
        diagramType,
        svg: svg2,
        elementCount: checked.diagram.elements.length,
        warnings: checked.issues.filter((i) => i.severity === "warning")
      });
      return;
    }
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: `"code" is required for ${diagramType}.` });
      return;
    }
    const parsed = parseAnyDiagram(code, diagramType);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: "Diagram DSL contains syntax errors.", diagnostics: parsed.diagnostics });
      return;
    }
    const svg = renderDiagramToSvg(diagramType, { code, theme, background });
    if (req.body?.returnImageAsFile) {
      res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
      res.send(svg);
      return;
    }
    res.json({
      ok: true,
      diagramType,
      svg,
      stats: { nodes: parsed.nodeCount, edges: parsed.edgeCount, groups: parsed.groupCount },
      diagnostics: parsed.diagnostics
    });
  }));
  app.get("/api/icons", requireAuth("read"), safeAsync2(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const packParam = typeof req.query.pack === "string" ? req.query.pack.trim().toLowerCase() : "";
    const pack = ICON_PACKS.includes(packParam) ? packParam : void 0;
    const customIcons = await readCustomIcons();
    const results = searchIcons(q, pack, customIcons);
    res.json({
      ok: true,
      packs: ICON_PACKS,
      builtin: results.builtin,
      custom: results.custom
    });
  }));
  app.post("/api/icons", requireAuth("read-write"), safeAsync2(async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, "-").slice(0, 48) : "";
    const rawSvg = typeof req.body?.svg === "string" ? req.body.svg : "";
    if (!name) {
      res.status(400).json({ ok: false, error: "Icon name is required." });
      return;
    }
    const sanitized = sanitizeCustomSvg(rawSvg);
    if (!sanitized.ok) {
      res.status(400).json({ ok: false, error: sanitized.error });
      return;
    }
    const existing = await readCustomIcons();
    const icon2 = {
      id: `icon_${crypto5.randomBytes(5).toString("hex")}`,
      name,
      svgSanitized: sanitized.svg,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const next = [icon2, ...existing.filter((c) => c.name !== name)].slice(0, 200);
    await writeCustomIcons(next);
    res.status(201).json({ ok: true, icon: icon2 });
  }));
  app.delete("/api/icons/:iconId", requireAuth("read-write"), safeAsync2(async (req, res) => {
    const iconId = String(req.params.iconId || "");
    const existing = await readCustomIcons();
    const next = existing.filter((c) => c.id !== iconId);
    if (next.length === existing.length) {
      res.status(404).json({ ok: false, error: "Custom icon not found." });
      return;
    }
    await writeCustomIcons(next);
    res.json({ ok: true, deletedIconId: iconId });
  }));
  app.post("/api/diagramming/render", requireAuth("read"), safeAsync2(async (req, res) => {
    const rawCode = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    const rawType = typeof req.body?.diagramType === "string" ? req.body.diagramType.trim() : "";
    const diagramType = VALID_CANONICAL_TYPES.has(rawType) ? rawType : "cloud-architecture-diagram";
    const theme = req.body?.theme === "dark" ? "dark" : "light";
    const background = req.body?.background !== false;
    const format = req.body?.format === "svg" ? "svg" : req.body?.format === "png" ? "png" : "json";
    const scale = Math.min(3, Math.max(1, Number(req.body?.scale) || 2));
    if (!rawCode.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const parsed = parseAnyDiagram(rawCode, diagramType);
    if (!parsed.ok) {
      res.status(400).json({
        ok: false,
        diagramType: parsed.diagramType,
        error: "Diagram DSL contains syntax errors.",
        diagnostics: parsed.diagnostics
      });
      return;
    }
    const svg = renderDiagramToSvg(parsed.diagramType, {
      code: rawCode,
      theme,
      background
    });
    if (format === "svg") {
      res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
      res.send(svg);
      return;
    }
    if (format === "png") {
      try {
        const resvgMod = await import("@resvg/resvg-js");
        const resvg = new resvgMod.Resvg(svg, { fitTo: { mode: "zoom", value: scale } });
        const png = resvg.render().asPng();
        res.setHeader("Content-Type", "image/png");
        res.send(Buffer.from(png));
        return;
      } catch (err) {
        res.status(501).json({
          ok: false,
          error: "Server PNG rasterizer (@resvg/resvg-js) is unavailable in this runtime.",
          detail: err instanceof Error ? err.message : void 0
        });
        return;
      }
    }
    res.json({
      ok: true,
      diagramType: parsed.diagramType,
      title: parsed.title || null,
      stats: {
        nodes: parsed.nodeCount,
        edges: parsed.edgeCount,
        groups: parsed.groupCount
      },
      diagnostics: parsed.diagnostics,
      svg
    });
  }));
  app.get("/api/diagramming/openapi.json", (_req, res) => {
    res.json({
      openapi: "3.1.0",
      info: {
        title: "Calque Schema Diagramming & Governance API",
        version: "1.0.0",
        description: "Deterministic DSL rendering, governance models, Eraserbot PR monitors, OAuth integrations (GitHub, Notion, Confluence), and MCP JSON-RPC endpoints."
      },
      servers: [{ url: "/", description: "Current Calque instance" }],
      paths: {
        "/api/diagramming/render": {
          post: {
            summary: "Render architecture, flowchart, ERD, sequence, or BPMN DSL to SVG",
            security: [{ bearerAuth: [] }],
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["code"],
                    properties: {
                      code: { type: "string" },
                      diagramType: {
                        type: "string",
                        enum: Array.from(VALID_CANONICAL_TYPES)
                      },
                      theme: { type: "string", enum: ["light", "dark"], default: "light" },
                      background: { type: "boolean", default: true },
                      format: { type: "string", enum: ["json", "svg", "png"], default: "json" },
                      scale: { type: "number", minimum: 1, maximum: 3, default: 2 }
                    }
                  }
                }
              }
            },
            responses: {
              "200": { description: "Rendered SVG and parsed graph statistics." },
              "400": { description: "Syntax diagnostics or missing input." },
              "401": { description: "Bearer token required." }
            }
          }
        },
        "/api/diagrams/parse": {
          post: { summary: "Validate & parse any supported Calque diagram grammar" }
        },
        "/api/diagrams/format": {
          post: { summary: "Deterministically format DSL or Freeform diagram JSON" }
        },
        "/api/diagrams/export-bpmn": {
          post: { summary: "Compile BPMN DSL to BPMN 2.0 XML + DI" }
        },
        "/api/schema/monitors": {
          get: { summary: "List active Eraserbot PR monitors" },
          post: { summary: "Create a PR architecture monitor" }
        },
        "/api/schema/monitors/test": {
          post: { summary: "Dry-run changed file paths against active PR monitors" }
        },
        "/api/webhooks/github/eraserbot": {
          post: { summary: "HMAC-SHA256 verified GitHub PR webhook endpoint" }
        },
        "/api/integrations/catalog": {
          get: { summary: "Inspect real OAuth configuration and connection status" }
        },
        "/api/integrations/github/sync": {
          post: { summary: "Push Markdown or SVG diagram artifact to GitHub repository" }
        },
        "/api/integrations/notion/sync": {
          post: { summary: "Create or update a Notion documentation page with diagram summary" }
        },
        "/api/integrations/confluence/sync": {
          post: { summary: "Publish a Confluence v2 documentation page via Atlassian OAuth" }
        },
        "/api/mcp": {
          get: { summary: "MCP server manifest & capabilities" },
          post: { summary: "MCP JSON-RPC 2.0 endpoint (initialize, tools/list, tools/call)" }
        }
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT / Schema API Token" }
        }
      }
    });
  });
}

// server/routes/phases3to8Routes.ts
import crypto8 from "node:crypto";
import fs9 from "node:fs/promises";
import path9 from "node:path";

// src/utils/eraserShareAndEmbedEngine.ts
import crypto6 from "node:crypto";
function evaluateLinkAccess(mode, isPrivate, actor) {
  if (actor.isAdmin || actor.isTeamMember) {
    return { canView: true, canEdit: true, mode, reason: "team-member" };
  }
  if (isPrivate || mode === "no-link-access") {
    return { canView: false, canEdit: false, mode, reason: "private-or-no-link-access" };
  }
  switch (mode) {
    case "publicly-viewable":
      return { canView: true, canEdit: false, mode, reason: "public-view" };
    case "publicly-editable":
    case "anyone-with-link-can-edit":
      return { canView: true, canEdit: true, mode, reason: "link-edit" };
    case "sso-readable":
      return actor.isSsoVerified ? { canView: true, canEdit: false, mode, reason: "sso-view" } : { canView: false, canEdit: false, mode, reason: "sso-required" };
    case "sso-editable":
      return actor.isSsoVerified ? { canView: true, canEdit: true, mode, reason: "sso-edit" } : { canView: false, canEdit: false, mode, reason: "sso-required" };
  }
}
function parseExpiresInMs(expiresIn) {
  const defaultMs = 24 * 36e5;
  if (typeof expiresIn === "number" && Number.isFinite(expiresIn) && expiresIn > 0) {
    return Math.min(365 * 24 * 36e5, Math.max(6e4, Math.floor(expiresIn * 1e3)));
  }
  if (typeof expiresIn === "string") {
    const m = expiresIn.trim().match(/^(\d+)\s*([smhd])$/i);
    if (m) {
      const n = Number(m[1]);
      const unit = m[2].toLowerCase();
      const mult = unit === "s" ? 1e3 : unit === "m" ? 6e4 : unit === "h" ? 36e5 : 864e5;
      return Math.min(365 * 864e5, Math.max(6e4, n * mult));
    }
  }
  return defaultMs;
}
function signEmbedToken(secret, input) {
  const content = (input.content || []).slice(0, 20);
  const exp = Date.now() + parseExpiresInMs(input.expiresIn);
  const payload = {
    fileId: input.fileId,
    apiTokenId: input.apiTokenId,
    content,
    theme: input.theme === "dark" ? "dark" : "light",
    footer: input.footer === "always" || input.footer === "never" ? input.footer : "auto",
    titleLink: Boolean(input.titleLink),
    exp
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto6.createHmac("sha256", secret).update(body).digest("base64url");
  return {
    token: `emb_${body}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
    payload
  };
}
function verifyEmbedToken(secret, rawToken, state) {
  if (!rawToken || !rawToken.startsWith("emb_")) {
    return { ok: false, error: "Invalid embed token format." };
  }
  const rest = rawToken.slice(4);
  const parts = rest.split(".");
  if (parts.length !== 2) return { ok: false, error: "Malformed embed token." };
  const [body, sig] = parts;
  const expected = crypto6.createHmac("sha256", secret).update(body).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto6.timingSafeEqual(a, b)) {
      return { ok: false, error: "Embed token signature mismatch." };
    }
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf-8"));
    if (!payload.exp || payload.exp < Date.now()) {
      return { ok: false, error: "Embed token has expired." };
    }
    if (state.revokedApiTokenIds.has(payload.apiTokenId)) {
      return { ok: false, error: "Issuing API token has been revoked." };
    }
    if (state.isFileDeleted || state.isFileArchived || state.isFilePrivate || state.isTemplateOrRef) {
      return { ok: false, error: "Embed is no longer available for this file state." };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, error: "Corrupt embed token." };
  }
}
function extractDocumentRefs(markdown) {
  const refs = [];
  for (const m of markdown.matchAll(/\[\[figure:([a-zA-Z0-9_-]+)(?:\|(expanded|collapsed))?\]\]/g)) {
    refs.push({
      kind: "figure-embed",
      raw: m[0],
      target: m[1],
      mode: m[2] || "expanded"
    });
  }
  for (const m of markdown.matchAll(/(?:^|\s)\+([a-zA-Z0-9][a-zA-Z0-9_/-]{1,80})/g)) {
    refs.push({ kind: "wikilink", raw: m[1], target: m[1] });
  }
  for (const m of markdown.matchAll(/(?:^|\s)@([a-zA-Z0-9._-]{2,60})/g)) {
    refs.push({ kind: "mention", raw: m[1], target: m[1] });
  }
  return refs;
}

// src/utils/eraserConvertersEngine.ts
import { strToU8, zipSync } from "fflate";
var PAID_EXPORT_FORMATS = /* @__PURE__ */ new Set(["pdf", "drawio", "visio", "powerpoint"]);
function checkExportPlanGate(plan, format, diagramType, imageQuality = 1) {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  if (format === "bpmn" && diagramType !== "bpmn-diagram") {
    return { ok: false, status: 400, error: "BPMN export is only supported for bpmn-diagram diagrams." };
  }
  if (format === "visio" && diagramType !== "cloud-architecture-diagram" && diagramType !== "flowchart-diagram" && diagramType !== "freeform-diagram" && diagramType !== "bpmn-diagram") {
    return {
      ok: false,
      status: 400,
      error: `Visio (.vsdx) export is not supported for ${diagramType}.`
    };
  }
  if (!limits.allowsPaidExports && (PAID_EXPORT_FORMATS.has(format) || imageQuality > 1)) {
    return {
      ok: false,
      status: 402,
      error: `Exporting ${format.toUpperCase()} (or quality > 1x) requires a paid plan.`
    };
  }
  return { ok: true, watermark: limits.watermarkExports };
}
function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function exportFreeformToDrawioXml(diagram) {
  const cells = [
    '<mxCell id="0"/>',
    '<mxCell id="1" parent="0"/>'
  ];
  for (const el of diagram.elements) {
    if (el.tag === "Shape" || el.tag === "Group") {
      const label = el.tag === "Group" ? el.title?.text || el.id : el.texts?.map((t) => t.text).join("\n") || el.id;
      const parent = el.containerId || "1";
      cells.push(
        `<mxCell id="${esc(el.id)}" value="${esc(label)}" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="${esc(parent)}">`,
        `  <mxGeometry x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" as="geometry"/>`,
        `</mxCell>`
      );
    } else if (el.tag === "Relationship") {
      const eid = el.id || `edge_${el.from}_${el.to}`;
      cells.push(
        `<mxCell id="${esc(eid)}" value="${esc(el.label || "")}" edge="1" parent="1" source="${esc(el.from)}" target="${esc(el.to)}">`,
        `  <mxGeometry relative="1" as="geometry"/>`,
        `</mxCell>`
      );
    }
  }
  return [
    `<mxfile host="Calque" version="24.0.0">`,
    `  <diagram name="${esc(diagram.title || "Diagram")}">`,
    `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" page="1">`,
    `      <root>`,
    ...cells.map((c) => `        ${c}`),
    `      </root>`,
    `    </mxGraphModel>`,
    `  </diagram>`,
    `</mxfile>`
  ].join("\n");
}
function exportFreeformToVsdxZip(diagram) {
  const shapesXml = diagram.elements.filter((el) => el.tag === "Shape" || el.tag === "Group").map((el, idx) => {
    const label = el.tag === "Group" ? el.title?.text || el.id : el.tag === "Shape" ? el.texts?.map((t) => t.text).join(" ") || el.id : "";
    const px = (el.x / 96 + 1).toFixed(3);
    const py = (8 - el.y / 96).toFixed(3);
    const pw = (el.width / 96).toFixed(3);
    const ph = (el.height / 96).toFixed(3);
    return [
      `<Shape ID="${idx + 1}" Type="Shape" NameU="${esc(el.id)}">`,
      `  <Cell N="PinX" V="${px}"/>`,
      `  <Cell N="PinY" V="${py}"/>`,
      `  <Cell N="Width" V="${pw}"/>`,
      `  <Cell N="Height" V="${ph}"/>`,
      `  <Text>${esc(label)}</Text>`,
      `</Shape>`
    ].join("\n");
  }).join("\n");
  const files = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/visio/document.xml" ContentType="application/vnd.ms-visio.drawing.main+xml"/><Override PartName="/visio/pages/page1.xml" ContentType="application/vnd.ms-visio.page+xml"/></Types>`
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/document" Target="visio/document.xml"/></Relationships>`
    ),
    "visio/document.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><VisioDocument xmlns="http://schemas.microsoft.com/office/visio/2012/main"><DocumentSettings/></VisioDocument>`
    ),
    "visio/pages/pages.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Pages xmlns="http://schemas.microsoft.com/office/visio/2012/main"><Page ID="0" Name="${esc(diagram.title || "Page-1")}"/></Pages>`
    ),
    "visio/pages/page1.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><PageContents xmlns="http://schemas.microsoft.com/office/visio/2012/main"><Shapes>
${shapesXml}
</Shapes></PageContents>`
    )
  };
  return zipSync(files, { level: 6 });
}
function exportFreeformToPptxZip(diagram) {
  const spItems = diagram.elements.filter((el) => el.tag === "Shape" || el.tag === "Group").map((el, idx) => {
    const label = el.tag === "Group" ? el.title?.text || el.id : el.tag === "Shape" ? el.texts?.map((t) => t.text).join(" ") || el.id : "";
    const x = Math.round(457200 + el.x * 9525);
    const y = Math.round(914400 + el.y * 9525);
    const cx = Math.max(457200, Math.round(el.width * 9525));
    const cy = Math.max(274320, Math.round(el.height * 9525));
    return [
      `<p:sp>`,
      `  <p:nvSpPr><p:cNvPr id="${idx + 2}" name="${esc(el.id)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>`,
      `  <p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom></p:spPr>`,
      `  <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${esc(label)}</a:t></a:r></a:p></p:txBody>`,
      `</p:sp>`
    ].join("\n");
  }).join("\n");
  const files = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`
    ),
    "ppt/presentation.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/></p:presentation>`
    ),
    "ppt/_rels/presentation.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>`
    ),
    "ppt/slides/slide1.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld name="${esc(diagram.title || "Slide 1")}"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
${spItems}
</p:spTree></p:cSld></p:sld>`
    )
  };
  return zipSync(files, { level: 6 });
}
function exportMapToInteractiveHtml(input) {
  const safeTitle = esc(input.title || "Interactive Architecture Map");
  const navButtons = input.views.map(
    (v, i) => `<button type="button" data-view="${esc(v.id)}" class="${i === 0 ? "active" : ""}">${esc(v.title)}</button>`
  ).join("\n      ");
  const panels = input.views.map(
    (v, i) => `<section id="view-${esc(v.id)}" class="panel${i === 0 ? " active" : ""}">${v.svg}</section>`
  ).join("\n    ");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${safeTitle}</title>
<style>
  body{margin:0;font-family:'IBM Plex Sans',system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;flex-direction:column;min-height:100vh}
  header{display:flex;align-items:center;gap:12px;padding:12px 20px;background:#fff;border-bottom:1px solid #e2e8f0;flex-wrap:wrap}
  header h1{font-size:16px;margin:0;margin-right:auto}
  button{padding:6px 12px;border:1px solid #cbd5e1;background:#fff;border-radius:6px;cursor:pointer;font-size:13px}
  button.active{background:#0f172a;color:#fff;border-color:#0f172a}
  main{flex:1;padding:20px;display:flex;justify-content:center;align-items:flex-start}
  .panel{display:none;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:16px;max-width:100%;overflow:auto}
  .panel.active{display:block}
</style>
</head>
<body>
  <header>
    <h1>${safeTitle}</h1>
    ${navButtons}
  </header>
  <main>
    ${panels}
  </main>
  <script>
    document.querySelectorAll('button[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-view');
        document.querySelectorAll('button[data-view]').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'view-' + id));
      });
    });
  </script>
</body>
</html>`;
}
function exportDiagramArtifact(params) {
  const diagram = params.freeformDiagram || (params.code ? convertDslToFreeformDiagram(params.code) : { title: params.title || "Diagram", elements: [] });
  if (params.format === "svg") {
    return {
      contentType: "image/svg+xml; charset=utf-8",
      ext: "svg",
      data: renderFreeformToSvg(diagram, { theme: params.theme, background: params.background })
    };
  }
  if (params.format === "drawio") {
    return {
      contentType: "application/xml; charset=utf-8",
      ext: "drawio",
      data: exportFreeformToDrawioXml(diagram)
    };
  }
  if (params.format === "bpmn") {
    return {
      contentType: "application/xml; charset=utf-8",
      ext: "bpmn",
      data: compileBpmnToXml(parseBpmnDsl(params.code || ""))
    };
  }
  if (params.format === "visio") {
    return {
      contentType: "application/vnd.ms-visio.drawing",
      ext: "vsdx",
      data: exportFreeformToVsdxZip(diagram)
    };
  }
  if (params.format === "powerpoint") {
    return {
      contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ext: "pptx",
      data: exportFreeformToPptxZip(diagram)
    };
  }
  if (params.format === "html") {
    const svg = renderFreeformToSvg(diagram, { theme: params.theme, background: true });
    return {
      contentType: "text/html; charset=utf-8",
      ext: "html",
      data: exportMapToInteractiveHtml({
        title: diagram.title || params.title || "Map Export",
        views: [{ id: "overview", title: "Overview", svg }]
      })
    };
  }
  const md = `# ${diagram.title || "Diagram"}

${params.code ? "```text\n" + params.code + "\n```" : "```json\n" + JSON.stringify(diagram, null, 2) + "\n```"}
`;
  return { contentType: "text/markdown; charset=utf-8", ext: "md", data: md };
}

// src/utils/eraserAiPlatformEngine.ts
function enforceBriefWordLimit(brief, maxWords = 300) {
  const words = brief.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return brief.trim();
  return words.slice(0, maxWords).join(" ");
}
function validateAiAttachment(input) {
  const name = input.filename.trim().toLowerCase();
  if (name.endsWith(".tfvars") || name.endsWith(".tfvars.json")) {
    return {
      ok: false,
      status: 400,
      error: "Terraform variable value files (.tfvars) are rejected for security reasons."
    };
  }
  const MAX_BYTES2 = 10 * 1024 * 1024;
  if (typeof input.sizeBytes === "number" && input.sizeBytes > MAX_BYTES2) {
    return {
      ok: false,
      status: 400,
      error: "Attachment exceeds the 10 MB per-file limit."
    };
  }
  return { ok: true };
}
var SECRET_ATTR_RE = /(password|secret|token|private_key|api_key|credential|access_key|connection_string)/i;
function summarizeTfStateSafely(rawJson) {
  let strippedSecretCount = 0;
  const parsed = JSON.parse(rawJson);
  const resources = (parsed.resources || []).slice(0, 200).map((r) => {
    const attrs = r.instances?.[0]?.attributes || {};
    const safeKeys = [];
    for (const k of Object.keys(attrs)) {
      if (SECRET_ATTR_RE.test(k)) {
        strippedSecretCount++;
      } else {
        safeKeys.push(k);
      }
    }
    return {
      type: String(r.type || "unknown"),
      name: String(r.name || "unnamed"),
      provider: typeof r.provider === "string" ? r.provider : void 0,
      attributeKeys: safeKeys.slice(0, 20)
    };
  });
  return {
    terraformVersion: parsed.terraform_version,
    resourceCount: (parsed.resources || []).length,
    resources,
    strippedSecretCount
  };
}
function extractStylePaletteFromSample(sampleText) {
  const found = /* @__PURE__ */ new Set();
  for (const m of sampleText.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
    const hex = m[0].toLowerCase();
    if (hex !== "#ffffff" && hex !== "#000000") found.add(hex);
    if (found.size >= 6) break;
  }
  const hexes = Array.from(found);
  const roles = ["Service", "Datastore", "Security", "Edge", "Messaging", "Observability"];
  if (hexes.length === 0) {
    return [
      { name: "Service", borderOrIcon: "#2563eb", shapeFill: "#dbeafe", groupFill: "rgba(219,234,254,0.4)" },
      { name: "Datastore", borderOrIcon: "#0d9488", shapeFill: "#ccfbf1", groupFill: "rgba(204,251,241,0.4)" }
    ];
  }
  return hexes.map((hex, i) => ({
    name: roles[i] || `Role ${i + 1}`,
    borderOrIcon: hex,
    shapeFill: `${hex}22`,
    groupFill: `${hex}12`
  }));
}
function verifyFreeformDiagram(input) {
  const issues = [];
  const appliedRuleCitations = [];
  const shapes = input.diagram.elements.filter((e) => e.tag === "Shape" || e.tag === "Icon");
  const rels = input.diagram.elements.filter((e) => e.tag === "Relationship");
  const connectedIds = /* @__PURE__ */ new Set();
  for (const r of rels) {
    connectedIds.add(r.from);
    connectedIds.add(r.to);
  }
  for (const s of shapes) {
    if (shapes.length > 1 && !connectedIds.has(s.id)) {
      issues.push({
        id: `struct_orphan_${s.id}`,
        elementId: s.id,
        source: "Diagram Structure",
        severity: "warning",
        message: `Element "${s.id}" has no incoming or outgoing relationships.`
      });
    }
  }
  for (const rule of input.rules || []) {
    const stmt = rule.statement.trim();
    appliedRuleCitations.push({
      ruleId: rule.id,
      summary: stmt.slice(0, 64),
      explanation: `Evaluated rule against ${shapes.length} nodes and ${rels.length} relationships.`
    });
    if (/\bencrypt|tls|https\b/i.test(stmt)) {
      const insecure = rels.find(
        (r) => r.label && /\bhttp\b(?!s)/i.test(r.label)
      );
      if (insecure) {
        issues.push({
          id: `rule_${rule.id}_${insecure.from}_${insecure.to}`,
          elementId: insecure.id || insecure.from,
          source: "AI Preset / References",
          severity: "error",
          message: `Plain HTTP label "${insecure.label}" may violate rule: "${stmt}".`
        });
      }
    }
    if (/\blabel\b/i.test(stmt) && /\brelationship|arrow|edge|connection\b/i.test(stmt)) {
      const unlabeled = rels.find((r) => !r.label || !r.label.trim());
      if (unlabeled) {
        issues.push({
          id: `rule_lbl_${rule.id}_${unlabeled.from}_${unlabeled.to}`,
          elementId: unlabeled.id || unlabeled.from,
          source: "AI Preset / References",
          severity: "warning",
          message: `Relationship "${unlabeled.from} -> ${unlabeled.to}" is missing a label required by: "${stmt}".`
        });
      }
    }
  }
  if (input.modelRecordNames && input.modelRecordNames.length > 0) {
    const diagramLabels = new Set(
      shapes.map(
        (s) => (s.texts?.map((t) => t.text).join(" ") || s.id).toLowerCase()
      )
    );
    for (const rec of input.modelRecordNames) {
      if (!Array.from(diagramLabels).some((lbl) => lbl.includes(rec.toLowerCase()))) {
        issues.push({
          id: `model_missing_${rec.replace(/\W+/g, "_")}`,
          elementId: null,
          source: "Linked Models",
          severity: "info",
          message: `Model record "${rec}" is not currently represented on the diagram.`
        });
      }
    }
  }
  if (input.standard && /well-architected|aws|security|resilien/i.test(input.standard)) {
    const hasAuthOrSecurity = shapes.some(
      (s) => /auth|iam|waf|kms|shield|gateway|lock|security/i.test(
        `${s.id} ${(s.texts || []).map((t) => t.text).join(" ")} ${"icon" in s ? s.icon || "" : ""}`
      )
    );
    if (!hasAuthOrSecurity) {
      issues.push({
        id: "std_missing_security_boundary",
        elementId: null,
        source: "Named Standard",
        severity: "warning",
        message: `Standard "${input.standard}": consider adding an explicit Auth/IAM/WAF security boundary node.`
      });
    }
  }
  return {
    issueCount: issues.length,
    appliedRuleCitations,
    issues
  };
}

// src/utils/eraserDataAndMapsEngine.ts
import crypto7 from "node:crypto";
var DATA_SOURCE_PROVIDERS = [
  "aws",
  "azure",
  "gcp",
  "servicenow",
  "vmware",
  "cisco",
  "ardoq",
  "orbusinfinity",
  "file_upload"
];
function deriveKey(rawSecret) {
  return crypto7.createHash("sha256").update(rawSecret).digest();
}
function encryptCredentialSecret(plaintext, rawSecret) {
  const key = deriveKey(rawSecret);
  const iv = crypto7.randomBytes(12);
  const cipher = crypto7.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    alg: "aes-256-gcm",
    iv: iv.toString("base64url"),
    tag: tag.toString("base64url"),
    ciphertext: ct.toString("base64url")
  };
}
var SECRET_CSV_HEADER_RE = /(password|secret|token|private.?key|api.?key|credential|notes|comment|free.?text)/i;
function normalizeHeader(h) {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
}
function parseInventoryCsv(csvText, plan) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { records: [], duplicateIds: [], strippedColumns: [], truncatedByPlan: false };
  }
  const splitRow = (row) => {
    const out = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"' && row[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = !inQ;
      } else if (ch === "," && !inQ) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const rawHeaders = splitRow(lines[0]);
  const strippedColumns = [];
  const keepIndices = [];
  rawHeaders.forEach((h, idx) => {
    if (SECRET_CSV_HEADER_RE.test(h)) {
      strippedColumns.push(h);
    } else {
      keepIndices.push({ idx, key: h.trim(), norm: normalizeHeader(h) });
    }
  });
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const maxRows = limits.maxRowsPerModel === null ? 5e4 : limits.maxRowsPerModel;
  const dataLines = lines.slice(1);
  const effectiveLines = maxRows > 0 ? dataLines.slice(0, maxRows) : [];
  const truncatedByPlan = maxRows > 0 && dataLines.length > maxRows;
  const seenIds = /* @__PURE__ */ new Set();
  const duplicateIds = [];
  const records = [];
  effectiveLines.forEach((line, rowIdx) => {
    const cols = splitRow(line);
    const attrs = {};
    let externalId = "";
    let name = "";
    let recordType = "asset";
    for (const k of keepIndices) {
      const val = cols[k.idx] ?? "";
      attrs[k.key] = val;
      if (!externalId && ["uuid", "vmid", "id", "instanceid", "externalid"].includes(k.norm)) {
        externalId = val;
      }
      if (!name && ["name", "vmname", "hostname", "title"].includes(k.norm)) {
        name = val;
      }
      if (["type", "resourcetype", "category", "kind"].includes(k.norm) && val) {
        recordType = val;
      }
    }
    const finalExtId = externalId || `row_${rowIdx + 1}`;
    if (seenIds.has(finalExtId)) {
      duplicateIds.push(finalExtId);
    } else {
      seenIds.add(finalExtId);
    }
    records.push({
      id: `rec_${finalExtId}`,
      externalId: finalExtId,
      recordType,
      name: name || finalExtId,
      attributes: attrs
    });
  });
  return { records, duplicateIds, strippedColumns, truncatedByPlan };
}
function queryModelSubgraphBfs(records, relationships, queryTerms, maxDepth = 2, maxNodes = 25) {
  const byId = new Map(records.map((r) => [r.id, r]));
  const terms = queryTerms.map((t) => t.trim().toLowerCase()).filter(Boolean);
  const seeds = terms.length === 0 ? records.slice(0, Math.min(5, records.length)).map((r) => r.id) : records.filter((r) => {
    const hay = `${r.name} ${r.recordType} ${Object.values(r.attributes).join(" ")}`.toLowerCase();
    return terms.some((t) => hay.includes(t));
  }).map((r) => r.id);
  const visited = /* @__PURE__ */ new Set();
  const queue = seeds.slice(0, maxNodes).map((id) => ({ id, depth: 0 }));
  for (const s of queue) visited.add(s.id);
  while (queue.length > 0 && visited.size < maxNodes) {
    const cur = queue.shift();
    if (cur.depth >= maxDepth) continue;
    for (const rel of relationships) {
      const neighbor = rel.fromRecordId === cur.id ? rel.toRecordId : rel.toRecordId === cur.id ? rel.fromRecordId : null;
      if (neighbor && !visited.has(neighbor) && byId.has(neighbor)) {
        visited.add(neighbor);
        queue.push({ id: neighbor, depth: cur.depth + 1 });
        if (visited.size >= maxNodes) break;
      }
    }
  }
  return {
    records: Array.from(visited).map((id) => byId.get(id)).filter(Boolean),
    relationships: relationships.filter((r) => visited.has(r.fromRecordId) && visited.has(r.toRecordId))
  };
}
function carryOverMapFilters(sourceFilters, targetViewFields) {
  const fieldSet = new Set(targetViewFields.map((f) => f.toLowerCase()));
  const next = {};
  for (const [field, values] of Object.entries(sourceFilters || {})) {
    if (fieldSet.has(field.toLowerCase()) && Array.isArray(values) && values.length > 0) {
      next[field] = [...values];
    }
  }
  return next;
}
function stepMapFlowPlayback(steps, currentIndex, action) {
  if (!steps.length) return { index: 0, step: null };
  const sorted = [...steps].sort((a, b) => a.order - b.order);
  const clamped = action === "reset" ? 0 : action === "next" ? Math.min(sorted.length - 1, currentIndex + 1) : Math.max(0, currentIndex - 1);
  return { index: clamped, step: sorted[clamped] };
}

// src/utils/eraserPhase7McpAndGitEngine.ts
var FULL_MCP_TOOL_CATALOG = [
  // Diagrams (7)
  { name: "list_diagrams", category: "diagrams", usesAi: false, description: "List diagrams inside a file or workspace." },
  { name: "get_diagram", category: "diagrams", usesAi: false, description: "Retrieve a diagram by fileId and diagramId." },
  { name: "create_diagram", category: "diagrams", usesAi: true, description: "Generate and attach a diagram using AI." },
  { name: "manually_create_diagram", category: "diagrams", usesAi: false, description: "Create a diagram directly from DSL or Freeform JSON (zero AI credits)." },
  { name: "update_diagram", category: "diagrams", usesAi: true, description: "Iteratively update a diagram using AI." },
  { name: "manually_update_diagram", category: "diagrams", usesAi: false, description: "Replace diagram DSL or Freeform JSON directly (zero AI credits)." },
  { name: "delete_diagram", category: "diagrams", usesAi: false, description: "Delete a diagram from a file." },
  // Documents (6)
  { name: "get_document", category: "documents", usesAi: false, description: "Retrieve a file document Markdown body." },
  { name: "create_document", category: "documents", usesAi: true, description: "Generate a technical doc via AI." },
  { name: "manually_create_document", category: "documents", usesAi: false, description: "Set document Markdown directly (zero AI)." },
  { name: "update_document", category: "documents", usesAi: true, description: "Revise a document using AI." },
  { name: "manually_update_document", category: "documents", usesAi: false, description: "Overwrite document Markdown directly (zero AI)." },
  { name: "delete_document", category: "documents", usesAi: false, description: "Clear document content from a file." },
  // Files (5)
  { name: "list_files", category: "files", usesAi: false, description: "List workspace files with optional folder/author filters." },
  { name: "get_file", category: "files", usesAi: false, description: "Retrieve full file metadata and diagrams." },
  { name: "create_file", category: "files", usesAi: false, description: "Create a Canvas or Map file." },
  { name: "update_file", category: "files", usesAi: false, description: "Update file title, folder, privacy, or linkAccess." },
  { name: "delete_file", category: "files", usesAi: false, description: "Archive a file (archive-before-delete invariant)." },
  // Folders (5)
  { name: "list_folders", category: "folders", usesAi: false, description: "List folders (up to 2 nesting levels)." },
  { name: "get_folder", category: "folders", usesAi: false, description: "Get folder details by ID." },
  { name: "create_folder", category: "folders", usesAi: false, description: "Create a root or child folder (max 2 levels)." },
  { name: "update_folder", category: "folders", usesAi: false, description: "Rename or reparent a folder (max 2 levels)." },
  { name: "delete_folder", category: "folders", usesAi: false, description: "Delete a folder and safely promote children." },
  // Search & Export (4)
  { name: "search", category: "search_export", usesAi: false, description: "Full-text search across files, documents, and diagrams." },
  { name: "export_diagram", category: "search_export", usesAi: false, description: "Export diagram as svg, drawio, bpmn, visio, powerpoint, or markdown." },
  { name: "export_document", category: "search_export", usesAi: false, description: "Export document as Markdown." },
  { name: "export_file", category: "search_export", usesAi: false, description: "Export complete file as interactive HTML or Markdown bundle." },
  // Presets (6)
  { name: "list_presets", category: "presets", usesAi: false, description: "List team AI presets." },
  { name: "get_preset", category: "presets", usesAi: false, description: "Get preset details including rules, templates, and references." },
  { name: "create_preset", category: "presets", usesAi: false, description: "Create a new AI preset." },
  { name: "update_preset", category: "presets", usesAi: false, description: "Update preset metadata or default flag." },
  { name: "update_rules", category: "presets", usesAi: false, description: "Replace single-statement rules on a preset." },
  { name: "delete_preset", category: "presets", usesAi: false, description: "Delete an AI preset." },
  // Templates & References (5)
  { name: "get_template_or_reference", category: "templates_refs", usesAi: false, description: "Retrieve a template or reference link on a preset." },
  { name: "create_template_or_reference", category: "templates_refs", usesAi: false, description: "Create a new template/reference file for a preset." },
  { name: "update_template_or_reference", category: "templates_refs", usesAi: false, description: "Update a template or reference file." },
  { name: "add_or_remove_template_or_reference", category: "templates_refs", usesAi: false, description: "Attach or detach a file from a preset." },
  { name: "publish_template_or_reference", category: "templates_refs", usesAi: false, description: "Publish a snapshot version of a preset template." },
  // Account (3)
  { name: "get_me", category: "account", usesAi: false, description: "Get current authenticated identity and role." },
  { name: "list_teams", category: "account", usesAi: false, description: "List accessible teams." },
  { name: "select_team", category: "account", usesAi: false, description: "Validate and select active teamId context." }
];
function matchGlobPattern(pattern, filePath) {
  const normP = pattern.trim().replace(/^\/+/, "");
  const normF = filePath.trim().replace(/^\/+/, "");
  const escaped = normP.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "::GLOBSTAR::").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(/::GLOBSTAR::/g, ".*");
  return new RegExp(`^${escaped}$`, "i").test(normF);
}
function evaluateEraserbotPrTrigger(input) {
  const matchedFiles = input.changedFiles.filter(
    (f) => input.monitoredGlobs.some((g) => matchGlobPattern(g, f))
  );
  if (matchedFiles.length === 0) {
    return {
      shouldRegenerate: false,
      matchedFiles: [],
      creditsCharged: 0,
      summary: "No diagram changes needed \u2014 no monitored architecture files were modified."
    };
  }
  return {
    shouldRegenerate: true,
    matchedFiles,
    creditsCharged: 1,
    summary: `Detected changes in ${matchedFiles.length} monitored file(s); diagram update triggered.`
  };
}
function validateGitSyncPrRequest(input) {
  const def = input.defaultBranch.trim();
  const tgt = input.targetBranch.trim();
  if (!tgt || tgt === def) {
    return {
      ok: false,
      status: 400,
      error: `Cannot open a PR from "${def}" into "${tgt || "(empty)"}". Pick or create a separate branch.`
    };
  }
  if (input.existingOpenBranches.includes(tgt)) {
    return {
      ok: false,
      status: 409,
      error: `An open pull request already exists for branch "${tgt}".`
    };
  }
  return { ok: true };
}

// src/utils/eraserPhase8EnterpriseEngine.ts
function formatAuditLogEcs(entry) {
  return {
    "@timestamp": entry.timestamp,
    ecs: { version: "8.11.0" },
    event: {
      id: entry.id,
      action: entry.action,
      kind: "event",
      severity: entry.severity === "critical" ? 2 : entry.severity === "warning" ? 4 : 6,
      outcome: "success"
    },
    user: { name: entry.actor },
    organization: { id: entry.organizationId || "org_primary" },
    labels: {
      team_id: entry.teamId || "team_core",
      resource_type: entry.resourceType || "workspace",
      resource_id: entry.resourceId || ""
    },
    source: entry.ipAddress ? { ip: entry.ipAddress } : void 0,
    user_agent: entry.userAgent ? { original: entry.userAgent } : void 0,
    message: entry.detail || `${entry.actor} performed ${entry.action}`
  };
}
function formatAuditLogSplunkCim(entry) {
  return {
    time: Math.floor(Date.parse(entry.timestamp) / 1e3) || Math.floor(Date.now() / 1e3),
    sourcetype: "calque:audit",
    event: {
      action: entry.action,
      app: "calque",
      src_user: entry.actor,
      object: entry.resourceId || entry.resourceType || "workspace",
      object_category: entry.resourceType || "workspace",
      status: "success",
      severity: entry.severity || "info",
      src_ip: entry.ipAddress || "",
      description: entry.detail || "",
      team_id: entry.teamId || "team_core"
    }
  };
}
function computeCreditCharge(sub, credits) {
  const amt = Math.max(0, Math.floor(credits));
  if (amt === 0) return { ok: true, next: { ...sub }, overageChargedCents: 0 };
  if (sub.monthlyIncludedCredits === null) {
    return {
      ok: true,
      next: { ...sub, creditsUsedThisPeriod: sub.creditsUsedThisPeriod + amt },
      overageChargedCents: 0
    };
  }
  const nextUsed = sub.creditsUsedThisPeriod + amt;
  if (nextUsed <= sub.monthlyIncludedCredits) {
    return {
      ok: true,
      next: { ...sub, creditsUsedThisPeriod: nextUsed },
      overageChargedCents: 0
    };
  }
  if (!sub.usageBasedEnabled) {
    return {
      ok: false,
      status: 402,
      error: `Monthly credit allowance (${sub.monthlyIncludedCredits}) reached. Enable Usage-Based Pricing or upgrade your plan.`
    };
  }
  const billableOverageCredits = nextUsed - Math.max(sub.monthlyIncludedCredits, sub.creditsUsedThisPeriod);
  const chargeCents = billableOverageCredits * Math.max(1, sub.costPerOverageCreditCents);
  const nextOverage = sub.overageCentsThisPeriod + chargeCents;
  if (sub.monthlySpendCapCents > 0 && nextOverage > sub.monthlySpendCapCents) {
    return {
      ok: false,
      status: 402,
      error: `Monthly usage-based spend cap ($${(sub.monthlySpendCapCents / 100).toFixed(2)}) reached.`
    };
  }
  return {
    ok: true,
    next: {
      ...sub,
      creditsUsedThisPeriod: nextUsed,
      overageCentsThisPeriod: nextOverage
    },
    overageChargedCents: chargeCents
  };
}
function buildUsageReportSummary(ledger, rangeDays = 30) {
  const days = Math.min(365, Math.max(1, Math.floor(rangeDays)));
  const cutoff = Date.now() - days * 864e5;
  const scoped = ledger.filter((e) => Date.parse(e.timestamp) >= cutoff);
  const byUser = /* @__PURE__ */ new Map();
  let totalCredits = 0;
  let totalOverageCents = 0;
  for (const e of scoped) {
    totalCredits += e.credits;
    totalOverageCents += e.costCents;
    const prev = byUser.get(e.userId) || { userId: e.userId, events: 0, credits: 0, costCents: 0 };
    prev.events += 1;
    prev.credits += e.credits;
    prev.costCents += e.costCents;
    byUser.set(e.userId, prev);
  }
  return {
    rangeDays: days,
    totalEvents: scoped.length,
    totalCredits,
    totalOverageCents,
    byMember: Array.from(byUser.values()).sort((a, b) => b.credits - a.credits)
  };
}
function toScimUserResource(user) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: user.id,
    userName: user.email,
    displayName: user.displayName,
    active: user.active !== false,
    emails: [{ value: user.email, primary: true }],
    meta: {
      resourceType: "User",
      lastModified: user.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
    }
  };
}
function buildOEmbedResponse(input) {
  const width = Math.min(1600, Math.max(320, input.width || 800));
  const height = Math.min(1e3, Math.max(200, input.height || 480));
  const safeSrc = input.embedUrl.replace(/"/g, "&quot;");
  const safeTitle = input.title.replace(/"/g, "&quot;");
  return {
    version: "1.0",
    type: "rich",
    provider_name: "Calque Studio",
    provider_url: input.url.split("/").slice(0, 3).join("/"),
    title: input.title,
    width,
    height,
    html: `<iframe src="${safeSrc}" title="${safeTitle}" width="${width}" height="${height}" frameborder="0" allowfullscreen style="border:1px solid #e2e8f0;border-radius:8px;max-width:100%;"></iframe>`
  };
}
function validateSamlConfigFields(input) {
  if (!input.entryPoint || !/^https:\/\//i.test(input.entryPoint.trim())) {
    return { ok: false, error: "SAML IdP entryPoint must be a valid https:// URL." };
  }
  if (!input.issuer || input.issuer.trim().length < 3) {
    return { ok: false, error: "SAML issuer / Entity ID is required." };
  }
  if (!input.certPem || !/BEGIN CERTIFICATE/i.test(input.certPem)) {
    return { ok: false, error: "SAML X.509 certificate PEM block is required." };
  }
  return { ok: true };
}

// server/routes/phases3to8Routes.ts
function safeAsync3(fn) {
  return (req, res, next) => {
    void fn(req, res).catch(next);
  };
}
var VALID_PLAN_TIERS = /* @__PURE__ */ new Set([
  "free",
  "business",
  "business_plus",
  "enterprise",
  "starter_legacy"
]);
var VALID_EXPORT_FORMATS = /* @__PURE__ */ new Set([
  "png",
  "jpeg",
  "svg",
  "pdf",
  "bpmn",
  "drawio",
  "visio",
  "powerpoint",
  "markdown",
  "html"
]);
var VALID_CANONICAL_TYPES2 = /* @__PURE__ */ new Set([
  "freeform-diagram",
  "cloud-architecture-diagram",
  "flowchart-diagram",
  "entity-relationship-diagram",
  "sequence-diagram",
  "bpmn-diagram"
]);
function parsePlanTier(raw) {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return VALID_PLAN_TIERS.has(s) ? s : "business";
}
function normalizeWorkspace(raw) {
  return {
    version: 1,
    updatedAt: raw?.updatedAt || (/* @__PURE__ */ new Date()).toISOString(),
    scenes: Array.isArray(raw?.scenes) ? [...raw.scenes] : [],
    folders: Array.isArray(raw?.folders) ? [...raw.folders] : [],
    libraries: Array.isArray(raw?.libraries) ? [...raw.libraries] : [],
    folderContexts: raw?.folderContexts && typeof raw.folderContexts === "object" ? { ...raw.folderContexts } : {},
    ...Array.isArray(raw?.projectSpaces) ? { projectSpaces: [...raw.projectSpaces] } : {},
    ...Array.isArray(raw?.notifications) ? { notifications: [...raw.notifications] } : {}
  };
}
function defaultStyleDefaults() {
  return {
    shape: {
      corners: "rounded",
      borderStyle: "solid",
      borderWidth: 1.5,
      align: "center",
      iconSize: "md",
      typeface: "clean",
      fontSize: "md"
    },
    group: {
      borderStyle: "dashed",
      align: "left",
      typeface: "clean",
      fontSize: "md"
    },
    relationship: {
      connectorStyle: "elbow",
      lineStyle: "solid",
      lineWidth: 1.5,
      endArrowhead: "arrow",
      typeface: "clean"
    }
  };
}
function isSafeHttpUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
function registerPhases3to8Routes(app, deps) {
  const { dataDir, requireAuth, governanceStore, readPersistedWorkspace, writePersistedWorkspace } = deps;
  const embedSecretFile = path9.join(dataDir, "embed-secret.key");
  const dsKeyFile = path9.join(dataDir, "ds-encryption.key");
  const revokedTokensFile = path9.join(dataDir, "revoked-embed-tokens.json");
  const presetsFile = path9.join(dataDir, "ai-presets.json");
  const stylesFile = path9.join(dataDir, "custom-styles.json");
  const aiRequestsFile = path9.join(dataDir, "ai-requests.json");
  const dataSourcesFile = path9.join(dataDir, "data-sources.json");
  const scimUsersFile = path9.join(dataDir, "scim-users.json");
  const billingFile = path9.join(dataDir, "billing-ledger.json");
  async function readJson(filePath, fallback) {
    try {
      const raw = await fs9.readFile(filePath, "utf-8");
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  async function writeJson(filePath, value) {
    await safeAtomicWriteFile(filePath, JSON.stringify(value, null, 2), 384);
  }
  let cachedEmbedSecret = null;
  async function getEmbedSecret() {
    const envSecret = process.env.VELUM_SESSION_SECRET?.trim();
    if (envSecret && envSecret.length >= 16) return envSecret;
    if (cachedEmbedSecret) return cachedEmbedSecret;
    try {
      const existing = (await fs9.readFile(embedSecretFile, "utf-8")).trim();
      if (existing.length >= 32) {
        cachedEmbedSecret = existing;
        return existing;
      }
    } catch {
    }
    const generated = crypto8.randomBytes(32).toString("hex");
    await safeAtomicWriteFile(embedSecretFile, generated, 384);
    cachedEmbedSecret = generated;
    return generated;
  }
  let cachedDsKey = null;
  async function getDataSourceKey() {
    const envKey = process.env.DATA_SOURCE_ENCRYPTION_KEY?.trim();
    if (envKey && envKey.length >= 16) return envKey;
    if (cachedDsKey) return cachedDsKey;
    try {
      const existing = (await fs9.readFile(dsKeyFile, "utf-8")).trim();
      if (existing.length >= 32) {
        cachedDsKey = existing;
        return existing;
      }
    } catch {
    }
    const generated = crypto8.randomBytes(32).toString("hex");
    await safeAtomicWriteFile(dsKeyFile, generated, 384);
    cachedDsKey = generated;
    return generated;
  }
  async function readBillingState() {
    return readJson(billingFile, {
      subscription: {
        plan: "business",
        monthlyIncludedCredits: 5e3,
        creditsUsedThisPeriod: 0,
        usageBasedEnabled: true,
        monthlySpendCapCents: 1e4,
        overageCentsThisPeriod: 0,
        costPerOverageCreditCents: 2
      },
      ledger: []
    });
  }
  const adminFallbackAuth = requireAuth("admin");
  const requireScimAuth = (req, res, next) => {
    const configured = process.env.SCIM_BEARER_TOKEN?.trim();
    if (configured) {
      const header = String(req.headers.authorization || "");
      const match = /^Bearer\s+(.+)$/i.exec(header);
      if (match) {
        const a = Buffer.from(match[1].trim());
        const b = Buffer.from(configured);
        if (a.length === b.length && crypto8.timingSafeEqual(a, b)) {
          next();
          return;
        }
      }
      res.status(401).json({
        schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
        status: "401",
        detail: "Valid SCIM Bearer token required."
      });
      return;
    }
    adminFallbackAuth(req, res, next);
  };
  app.post(
    "/api/embedTokens",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const fileId = typeof req.body?.fileId === "string" ? req.body.fileId.trim() : "";
      if (!fileId) {
        res.status(400).json({ ok: false, error: "fileId is required." });
        return;
      }
      const ws = normalizeWorkspace(await readPersistedWorkspace());
      const scene = ws.scenes.find(
        (s) => Boolean(s && typeof s === "object" && s.id === fileId)
      );
      if (!scene) {
        res.status(404).json({ ok: false, error: "File not found." });
        return;
      }
      if (scene.archived === true || scene.deleted === true) {
        res.status(400).json({ ok: false, error: "Cannot create embed token for archived or deleted file." });
        return;
      }
      const rawContent = Array.isArray(req.body?.content) ? req.body.content : [];
      const content = rawContent.slice(0, 20).filter((it) => {
        if (!it || typeof it !== "object") return false;
        const rec = it;
        return (rec.type === "diagram" || rec.type === "figure") && typeof rec.id === "string" && rec.id.trim().length > 0;
      }).map((it) => ({ type: it.type, id: it.id.trim() }));
      const secret = await getEmbedSecret();
      const apiTokenId = req.velumAuth?.tokenPrefix || req.velumAuth?.actor || "session";
      const signed = signEmbedToken(secret, {
        fileId,
        apiTokenId,
        content,
        theme: req.body?.theme === "dark" ? "dark" : "light",
        footer: req.body?.footer === "always" || req.body?.footer === "never" ? req.body.footer : "auto",
        titleLink: Boolean(req.body?.titleLink),
        expiresIn: typeof req.body?.expiresIn === "string" || typeof req.body?.expiresIn === "number" ? req.body.expiresIn : "1d"
      });
      const baseUrl = `${req.protocol}://${req.get("host")}`;
      res.status(201).json({
        ok: true,
        token: signed.token,
        expiresAt: signed.expiresAt,
        embedUrl: `${baseUrl}/api/embed/${encodeURIComponent(signed.token)}`,
        payload: signed.payload
      });
    })
  );
  app.post(
    "/api/embedTokens/revoke",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const apiTokenId = typeof req.body?.apiTokenId === "string" ? req.body.apiTokenId.trim() : "";
      if (!apiTokenId) {
        res.status(400).json({ ok: false, error: "apiTokenId is required." });
        return;
      }
      const revoked = await readJson(revokedTokensFile, []);
      const next = Array.from(/* @__PURE__ */ new Set([...revoked, apiTokenId]));
      await writeJson(revokedTokensFile, next);
      res.json({ ok: true, revokedApiTokenIds: next });
    })
  );
  app.get(
    "/api/embed/:token",
    safeAsync3(async (req, res) => {
      const rawToken = String(req.params.token || "");
      const secret = await getEmbedSecret();
      const revoked = new Set(await readJson(revokedTokensFile, []));
      const preCheck = verifyEmbedToken(secret, rawToken, {
        revokedApiTokenIds: revoked,
        isFilePrivate: false,
        isFileArchived: false,
        isFileDeleted: false
      });
      if (!preCheck.ok) {
        res.status(403).json({ ok: false, error: preCheck.error });
        return;
      }
      const ws = normalizeWorkspace(await readPersistedWorkspace());
      const scene = ws.scenes.find(
        (s) => Boolean(s && typeof s === "object" && s.id === preCheck.payload.fileId)
      );
      if (!scene) {
        res.status(404).json({ ok: false, error: "Embedded file no longer exists." });
        return;
      }
      const finalCheck = verifyEmbedToken(secret, rawToken, {
        revokedApiTokenIds: revoked,
        isFilePrivate: Boolean(scene.isPrivate),
        isFileArchived: Boolean(scene.archived),
        isFileDeleted: Boolean(scene.deleted),
        isTemplateOrRef: Boolean(scene.isTemplate || scene.isReference)
      });
      if (!finalCheck.ok) {
        res.status(403).json({ ok: false, error: finalCheck.error });
        return;
      }
      const diagramsRaw = Array.isArray(scene.diagrams) ? scene.diagrams : [];
      const requestedIds = new Set(finalCheck.payload.content.map((c) => c.id));
      const filtered = requestedIds.size > 0 ? diagramsRaw.filter((d) => requestedIds.has(String(d.id || ""))) : diagramsRaw;
      const items = filtered.map((d) => {
        const dType = String(d.diagramType || "cloud-architecture-diagram");
        const code = typeof d.code === "string" ? d.code : "";
        let svg = "";
        if (dType === "freeform-diagram" && d.freeformJson) {
          svg = renderDiagramToSvg("freeform-diagram", {
            freeformDiagram: d.freeformJson,
            theme: finalCheck.payload.theme,
            background: true
          });
        } else if (code) {
          svg = renderDiagramToSvg(
            VALID_CANONICAL_TYPES2.has(dType) ? dType : detectCanonicalDiagramType(code),
            { code, theme: finalCheck.payload.theme, background: true }
          );
        }
        return { id: String(d.id || ""), title: String(d.title || "Diagram"), diagramType: dType, svg };
      });
      res.json({
        ok: true,
        fileId: finalCheck.payload.fileId,
        title: String(scene.title || "Untitled File"),
        theme: finalCheck.payload.theme,
        footer: finalCheck.payload.footer,
        titleLink: finalCheck.payload.titleLink,
        items
      });
    })
  );
  app.post(
    "/api/share/evaluate-access",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const modeRaw = req.body?.mode;
      if (!isValidLinkAccessMode(modeRaw)) {
        res.status(400).json({ ok: false, error: "Invalid linkAccess mode." });
        return;
      }
      const decision = evaluateLinkAccess(modeRaw, Boolean(req.body?.isPrivate), {
        isAuthenticated: Boolean(req.body?.actor?.isAuthenticated),
        isTeamMember: Boolean(req.body?.actor?.isTeamMember),
        isSsoVerified: Boolean(req.body?.actor?.isSsoVerified),
        isAdmin: Boolean(req.body?.actor?.isAdmin)
      });
      res.json({ ok: true, decision });
    })
  );
  app.post(
    "/api/docs/extract-refs",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const markdown = typeof req.body?.markdown === "string" ? req.body.markdown.slice(0, 2e5) : "";
      res.json({ ok: true, refs: extractDocumentRefs(markdown) });
    })
  );
  app.post(
    "/api/export/diagram",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const format = String(req.body?.format || "svg").trim().toLowerCase();
      if (!VALID_EXPORT_FORMATS.has(format)) {
        res.status(400).json({
          ok: false,
          error: `Unsupported export format "${format}". Supported: ${Array.from(VALID_EXPORT_FORMATS).join(", ")}.`
        });
        return;
      }
      const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : void 0;
      const rawFreeform = req.body?.freeformDiagram || req.body?.freeformJson;
      let validatedFreeform;
      if (rawFreeform) {
        const checked = validateFreeformDiagramJson(rawFreeform);
        if (!checked.ok || !checked.diagram) {
          res.status(400).json({ ok: false, error: "Invalid freeformDiagram payload.", issues: checked.issues });
          return;
        }
        validatedFreeform = checked.diagram;
      }
      const diagramTypeRaw = typeof req.body?.diagramType === "string" ? req.body.diagramType.trim() : "";
      const diagramType = VALID_CANONICAL_TYPES2.has(diagramTypeRaw) ? diagramTypeRaw : validatedFreeform ? "freeform-diagram" : code ? detectCanonicalDiagramType(code) : "cloud-architecture-diagram";
      const billing = await readBillingState();
      const plan = req.body?.plan ? parsePlanTier(req.body.plan) : billing.subscription.plan;
      const imageQuality = Number(req.body?.imageQuality) || 1;
      const gate = checkExportPlanGate(plan, format, diagramType, imageQuality);
      if (!gate.ok) {
        res.status(gate.status).json({ ok: false, error: gate.error });
        return;
      }
      const artifact = exportDiagramArtifact({
        format,
        diagramType,
        code,
        freeformDiagram: validatedFreeform,
        theme: req.body?.theme === "dark" ? "dark" : "light",
        background: req.body?.background !== false,
        title: typeof req.body?.title === "string" ? req.body.title.slice(0, 120) : void 0
      });
      const isBinary = artifact.data instanceof Uint8Array;
      if (req.body?.returnAs === "file") {
        res.setHeader("Content-Type", artifact.contentType);
        res.setHeader("Content-Disposition", `attachment; filename="calque-export.${artifact.ext}"`);
        res.send(isBinary ? Buffer.from(artifact.data) : artifact.data);
        return;
      }
      res.json({
        ok: true,
        format,
        diagramType,
        ext: artifact.ext,
        contentType: artifact.contentType,
        watermark: gate.watermark,
        byteLength: isBinary ? artifact.data.byteLength : Buffer.byteLength(artifact.data, "utf-8"),
        encoding: isBinary ? "base64" : "utf-8",
        data: isBinary ? Buffer.from(artifact.data).toString("base64") : artifact.data
      });
    })
  );
  app.get(
    "/api/presets",
    requireAuth("read"),
    safeAsync3(async (_req, res) => {
      const presets = await readJson(presetsFile, []);
      res.json({ ok: true, presets });
    })
  );
  app.get(
    "/api/presets/:presetId",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const presets = await readJson(presetsFile, []);
      const found = presets.find((p) => p.id === req.params.presetId);
      if (!found) {
        res.status(404).json({ ok: false, error: "Preset not found." });
        return;
      }
      res.json({ ok: true, preset: found });
    })
  );
  app.post(
    "/api/presets",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 120) : "";
      if (!name) {
        res.status(400).json({ ok: false, error: "Preset name is required." });
        return;
      }
      const actor = req.velumAuth?.actor || "workspace-user";
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const presets = await readJson(presetsFile, []);
      const preset = {
        id: `pst_${crypto8.randomBytes(6).toString("hex")}`,
        name,
        description: typeof req.body?.description === "string" ? req.body.description.slice(0, 1e3) : "",
        scope: req.body?.scope === "organization" ? "organization" : "team",
        isDefault: Boolean(req.body?.isDefault),
        rules: Array.isArray(req.body?.rules) ? req.body.rules.filter((r) => Boolean(r && typeof r === "object")).map((r) => ({
          id: typeof r.id === "string" && r.id ? r.id : `rule_${crypto8.randomBytes(4).toString("hex")}`,
          statement: String(r.statement || "").trim().slice(0, 500),
          createdBy: typeof r.createdBy === "string" ? r.createdBy : actor,
          updatedAt: now
        })).filter((r) => r.statement.length > 0) : [],
        templates: Array.isArray(req.body?.templates) ? req.body.templates : [],
        references: Array.isArray(req.body?.references) ? req.body.references : [],
        updatedAt: now
      };
      const next = preset.isDefault ? [preset, ...presets.map((p) => ({ ...p, isDefault: false }))] : [preset, ...presets];
      await writeJson(presetsFile, next);
      res.status(201).json({ ok: true, preset });
    })
  );
  app.put(
    "/api/presets/:presetId",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const presets = await readJson(presetsFile, []);
      const idx = presets.findIndex((p) => p.id === req.params.presetId);
      if (idx < 0) {
        res.status(404).json({ ok: false, error: "Preset not found." });
        return;
      }
      const prev = presets[idx];
      const actor = req.velumAuth?.actor || "workspace-user";
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const updated = {
        ...prev,
        name: typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 120) : prev.name,
        description: typeof req.body?.description === "string" ? req.body.description.slice(0, 1e3) : prev.description,
        scope: req.body?.scope === "organization" || req.body?.scope === "team" ? req.body.scope : prev.scope,
        isDefault: typeof req.body?.isDefault === "boolean" ? req.body.isDefault : prev.isDefault,
        rules: Array.isArray(req.body?.rules) ? req.body.rules.filter((r) => Boolean(r && typeof r === "object")).map((r) => ({
          id: typeof r.id === "string" && r.id ? r.id : `rule_${crypto8.randomBytes(4).toString("hex")}`,
          statement: String(r.statement || "").trim().slice(0, 500),
          createdBy: typeof r.createdBy === "string" ? r.createdBy : actor,
          updatedAt: now
        })).filter((r) => r.statement.length > 0) : prev.rules,
        templates: Array.isArray(req.body?.templates) ? req.body.templates : prev.templates,
        references: Array.isArray(req.body?.references) ? req.body.references : prev.references,
        updatedAt: now
      };
      const next = presets.map(
        (p, i) => i === idx ? updated : updated.isDefault ? { ...p, isDefault: false } : p
      );
      await writeJson(presetsFile, next);
      res.json({ ok: true, preset: updated });
    })
  );
  app.delete(
    "/api/presets/:presetId",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const presets = await readJson(presetsFile, []);
      const next = presets.filter((p) => p.id !== req.params.presetId);
      if (next.length === presets.length) {
        res.status(404).json({ ok: false, error: "Preset not found." });
        return;
      }
      await writeJson(presetsFile, next);
      res.json({ ok: true, deletedPresetId: req.params.presetId });
    })
  );
  app.get(
    "/api/styles",
    requireAuth("read"),
    safeAsync3(async (_req, res) => {
      const styles = await readJson(stylesFile, []);
      res.json({ ok: true, styles });
    })
  );
  app.post(
    "/api/styles/extract",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const sampleText = typeof req.body?.sampleText === "string" ? req.body.sampleText.slice(0, 12e4) : "";
      if (!sampleText.trim()) {
        res.status(400).json({ ok: false, error: "sampleText (SVG/draw.io/JSON) is required." });
        return;
      }
      res.json({ ok: true, palette: extractStylePaletteFromSample(sampleText) });
    })
  );
  app.post(
    "/api/styles",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 120) : "";
      if (!name) {
        res.status(400).json({ ok: false, error: "Style name is required." });
        return;
      }
      const styles = await readJson(stylesFile, []);
      const style = {
        id: `sty_${crypto8.randomBytes(6).toString("hex")}`,
        name,
        description: typeof req.body?.description === "string" ? req.body.description.slice(0, 500) : "",
        isDefault: Boolean(req.body?.isDefault),
        brief: enforceBriefWordLimit(typeof req.body?.brief === "string" ? req.body.brief : "", 300),
        palette: Array.isArray(req.body?.palette) ? req.body.palette : extractStylePaletteFromSample(typeof req.body?.sampleText === "string" ? req.body.sampleText : ""),
        defaults: req.body?.defaults && typeof req.body.defaults === "object" ? req.body.defaults : defaultStyleDefaults(),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const next = style.isDefault ? [style, ...styles.map((s) => ({ ...s, isDefault: false }))] : [style, ...styles];
      await writeJson(stylesFile, next);
      res.status(201).json({ ok: true, style });
    })
  );
  app.put(
    "/api/styles/:styleId",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const styles = await readJson(stylesFile, []);
      const idx = styles.findIndex((s) => s.id === req.params.styleId);
      if (idx < 0) {
        res.status(404).json({ ok: false, error: "Style not found." });
        return;
      }
      const prev = styles[idx];
      const updated = {
        ...prev,
        name: typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 120) : prev.name,
        description: typeof req.body?.description === "string" ? req.body.description.slice(0, 500) : prev.description,
        isDefault: typeof req.body?.isDefault === "boolean" ? req.body.isDefault : prev.isDefault,
        brief: typeof req.body?.brief === "string" ? enforceBriefWordLimit(req.body.brief, 300) : prev.brief,
        palette: Array.isArray(req.body?.palette) ? req.body.palette : prev.palette,
        defaults: req.body?.defaults && typeof req.body.defaults === "object" ? req.body.defaults : prev.defaults,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const next = styles.map(
        (s, i) => i === idx ? updated : updated.isDefault ? { ...s, isDefault: false } : s
      );
      await writeJson(stylesFile, next);
      res.json({ ok: true, style: updated });
    })
  );
  app.delete(
    "/api/styles/:styleId",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const styles = await readJson(stylesFile, []);
      const next = styles.filter((s) => s.id !== req.params.styleId);
      if (next.length === styles.length) {
        res.status(404).json({ ok: false, error: "Style not found." });
        return;
      }
      await writeJson(stylesFile, next);
      res.json({ ok: true, deletedStyleId: req.params.styleId });
    })
  );
  app.post(
    "/api/diagrams/verify",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      let diagram = null;
      if (req.body?.freeformDiagram || req.body?.freeformJson) {
        const checked = validateFreeformDiagramJson(req.body.freeformDiagram || req.body.freeformJson);
        if (!checked.ok || !checked.diagram) {
          res.status(400).json({ ok: false, error: "Invalid freeform diagram payload.", issues: checked.issues });
          return;
        }
        diagram = checked.diagram;
      } else if (typeof req.body?.code === "string" && req.body.code.trim()) {
        diagram = convertDslToFreeformDiagram(req.body.code);
      } else {
        res.status(400).json({ ok: false, error: "Either freeformDiagram or DSL code is required." });
        return;
      }
      let rules = Array.isArray(req.body?.rules) ? req.body.rules : [];
      if (typeof req.body?.presetId === "string" && req.body.presetId.trim()) {
        const presets = await readJson(presetsFile, []);
        const found = presets.find((p) => p.id === req.body.presetId);
        if (found) rules = [...rules, ...found.rules];
      }
      const verification = verifyFreeformDiagram({
        diagram,
        rules,
        modelRecordNames: Array.isArray(req.body?.modelRecordNames) ? req.body.modelRecordNames : void 0,
        standard: typeof req.body?.standard === "string" ? req.body.standard : void 0
      });
      const requestId = `req_${crypto8.randomBytes(6).toString("hex")}`;
      const requests = await readJson(aiRequestsFile, []);
      const entry = {
        requestId,
        prompt: `verify:${typeof req.body?.standard === "string" ? req.body.standard : "structure"}`,
        diagramType: "freeform-diagram",
        mode: "standard",
        presetId: typeof req.body?.presetId === "string" ? req.body.presetId : null,
        styleId: null,
        templateId: null,
        priorRequestId: null,
        appliedRules: verification.appliedRuleCitations,
        policyViolations: verification.issues.filter((i) => i.severity === "error").map((i) => ({ ruleId: i.id, reason: i.message })),
        relevantFilePaths: [],
        creditsCharged: 0,
        status: "completed",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await writeJson(aiRequestsFile, [entry, ...requests].slice(0, 200));
      res.json({ ok: true, requestId, nonMutating: true, ...verification });
    })
  );
  app.post(
    "/api/attachments/validate",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const filename = typeof req.body?.filename === "string" ? req.body.filename.trim() : "";
      if (!filename) {
        res.status(400).json({ ok: false, error: "filename is required." });
        return;
      }
      const sizeBytes = typeof req.body?.sizeBytes === "number" ? req.body.sizeBytes : void 0;
      const check = validateAiAttachment({ filename, sizeBytes });
      if (!check.ok) {
        res.status(check.status).json({ ok: false, error: check.error });
        return;
      }
      let tfStateSummary = void 0;
      if (filename.toLowerCase().endsWith(".tfstate") && typeof req.body?.content === "string" && req.body.content.trim()) {
        try {
          tfStateSummary = summarizeTfStateSafely(req.body.content);
        } catch {
          res.status(400).json({ ok: false, error: "Invalid Terraform state JSON." });
          return;
        }
      }
      res.json({ ok: true, filename, tfStateSummary });
    })
  );
  app.get(
    "/api/ai-requests",
    requireAuth("read"),
    safeAsync3(async (_req, res) => {
      const items = await readJson(aiRequestsFile, []);
      res.json({ ok: true, count: items.length, requests: items });
    })
  );
  app.get(
    "/api/ai-requests/:requestId",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const items = await readJson(aiRequestsFile, []);
      const found = items.find((r) => r.requestId === req.params.requestId);
      if (!found) {
        res.status(404).json({ ok: false, error: "AI request log not found." });
        return;
      }
      res.json({ ok: true, request: found });
    })
  );
  app.get(
    "/api/data-sources",
    requireAuth("read"),
    safeAsync3(async (_req, res) => {
      const sources = await readJson(dataSourcesFile, []);
      const sanitized = sources.map(({ encryptedCredential, ...rest }) => ({
        ...rest,
        hasSecret: Boolean(encryptedCredential)
      }));
      res.json({ ok: true, providers: DATA_SOURCE_PROVIDERS, dataSources: sanitized });
    })
  );
  app.post(
    "/api/data-sources",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 120) : "";
      const providerRaw = String(req.body?.provider || "").trim().toLowerCase();
      if (!name || !DATA_SOURCE_PROVIDERS.includes(providerRaw)) {
        res.status(400).json({
          ok: false,
          error: `Valid name and provider (${DATA_SOURCE_PROVIDERS.join(", ")}) are required.`
        });
        return;
      }
      let encryptedCredential;
      if (typeof req.body?.secret === "string" && req.body.secret.trim()) {
        const key = await getDataSourceKey();
        encryptedCredential = encryptCredentialSecret(req.body.secret.trim(), key);
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const record = {
        id: `ds_${crypto8.randomBytes(6).toString("hex")}`,
        name,
        provider: providerRaw,
        status: encryptedCredential || providerRaw === "file_upload" ? "connected" : "pending",
        region: typeof req.body?.region === "string" ? req.body.region.slice(0, 64) : void 0,
        accountLabel: typeof req.body?.accountLabel === "string" ? req.body.accountLabel.slice(0, 120) : void 0,
        encryptedCredential,
        recordCount: 0,
        createdAt: now,
        updatedAt: now
      };
      const existing = await readJson(dataSourcesFile, []);
      await writeJson(dataSourcesFile, [record, ...existing]);
      const { encryptedCredential: _omit, ...publicRecord } = record;
      res.status(201).json({ ok: true, dataSource: { ...publicRecord, hasSecret: Boolean(_omit) } });
    })
  );
  app.delete(
    "/api/data-sources/:sourceId",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const existing = await readJson(dataSourcesFile, []);
      const next = existing.filter((d) => d.id !== req.params.sourceId);
      if (next.length === existing.length) {
        res.status(404).json({ ok: false, error: "Data source not found." });
        return;
      }
      await writeJson(dataSourcesFile, next);
      res.json({ ok: true, deletedSourceId: req.params.sourceId });
    })
  );
  app.post(
    "/api/data-sources/import-csv",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const csvText = typeof req.body?.csv === "string" ? req.body.csv : "";
      if (!csvText.trim()) {
        res.status(400).json({ ok: false, error: "CSV content is required." });
        return;
      }
      const billing = await readBillingState();
      const plan = req.body?.plan ? parsePlanTier(req.body.plan) : billing.subscription.plan;
      const parsed = parseInventoryCsv(csvText, plan);
      res.json({
        ok: true,
        plan,
        recordCount: parsed.records.length,
        duplicateIds: parsed.duplicateIds,
        strippedColumns: parsed.strippedColumns,
        truncatedByPlan: parsed.truncatedByPlan,
        records: parsed.records
      });
    })
  );
  app.post(
    "/api/models/subgraph",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const records = Array.isArray(req.body?.records) ? req.body.records : [];
      const relationships = Array.isArray(req.body?.relationships) ? req.body.relationships : [];
      const queryTerms = Array.isArray(req.body?.queryTerms) ? req.body.queryTerms.map((t) => String(t)) : [];
      const maxDepth = Math.min(5, Math.max(1, Number(req.body?.maxDepth) || 2));
      const maxNodes = Math.min(100, Math.max(1, Number(req.body?.maxNodes) || 25));
      const subgraph = queryModelSubgraphBfs(records, relationships, queryTerms, maxDepth, maxNodes);
      res.json({ ok: true, ...subgraph });
    })
  );
  app.post(
    "/api/maps/carry-filters",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const sourceFilters = req.body?.sourceFilters && typeof req.body.sourceFilters === "object" ? req.body.sourceFilters : {};
      const targetViewFields = Array.isArray(req.body?.targetViewFields) ? req.body.targetViewFields.map((f) => String(f)) : [];
      res.json({ ok: true, carriedFilters: carryOverMapFilters(sourceFilters, targetViewFields) });
    })
  );
  app.post(
    "/api/maps/flow-step",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const steps = Array.isArray(req.body?.steps) ? req.body.steps : [];
      const currentIndex = Number(req.body?.currentIndex) || 0;
      const action = req.body?.action === "prev" || req.body?.action === "reset" ? req.body.action : "next";
      res.json({ ok: true, ...stepMapFlowPlayback(steps, currentIndex, action) });
    })
  );
  app.get(
    "/api/mcp/catalog",
    requireAuth("read"),
    safeAsync3(async (_req, res) => {
      res.json({
        ok: true,
        toolCount: FULL_MCP_TOOL_CATALOG.length,
        tools: FULL_MCP_TOOL_CATALOG
      });
    })
  );
  app.post(
    "/api/mcp/execute",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const toolName = typeof req.body?.tool === "string" ? req.body.tool.trim() : "";
      const args = req.body?.arguments && typeof req.body.arguments === "object" ? req.body.arguments : {};
      const def = FULL_MCP_TOOL_CATALOG.find((t) => t.name === toolName);
      if (!def) {
        res.status(404).json({ ok: false, error: `Unknown MCP tool "${toolName}".` });
        return;
      }
      if (toolName === "get_me") {
        res.json({
          ok: true,
          tool: toolName,
          creditsCharged: 0,
          result: {
            actor: req.velumAuth?.actor || "workspace-user",
            scope: req.velumAuth?.scope || "read",
            kind: req.velumAuth?.kind || "session"
          }
        });
        return;
      }
      if (toolName === "list_teams") {
        const snap = await governanceStore.getPublicSnapshot();
        res.json({
          ok: true,
          tool: toolName,
          creditsCharged: 0,
          result: { teams: snap.teams || [] }
        });
        return;
      }
      if (toolName === "list_files") {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const folderId = typeof args.folderId === "string" ? args.folderId : null;
        const files = ws.scenes.filter((s) => Boolean(s && typeof s === "object")).filter((s) => !s.deleted && (!folderId || s.folderId === folderId)).map((s) => ({
          id: String(s.id || ""),
          title: String(s.title || "Untitled"),
          folderId: s.folderId || null,
          archived: Boolean(s.archived),
          updatedAt: String(s.updatedAt || "")
        }));
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { count: files.length, files } });
        return;
      }
      if (toolName === "get_file") {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const fileId = typeof args.fileId === "string" ? args.fileId : "";
        const found = ws.scenes.find(
          (s) => Boolean(s && typeof s === "object" && s.id === fileId)
        );
        if (!found) {
          res.status(404).json({ ok: false, error: "File not found." });
          return;
        }
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: found });
        return;
      }
      if (toolName === "create_file") {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const title = typeof args.title === "string" && args.title.trim() ? args.title.trim().slice(0, 120) : "Untitled File";
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const scene = {
          id: `file_${crypto8.randomBytes(6).toString("hex")}`,
          title,
          appType: args.fileKind === "map" ? "atlas" : "architect",
          folderId: typeof args.folderId === "string" ? args.folderId : null,
          elements: [],
          diagrams: [],
          createdAt: now,
          updatedAt: now,
          archived: false
        };
        ws.scenes.unshift(scene);
        ws.updatedAt = now;
        await writePersistedWorkspace(ws);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: scene });
        return;
      }
      if (toolName === "list_folders") {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { folders: ws.folders } });
        return;
      }
      if (toolName === "create_folder") {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const name = typeof args.name === "string" ? args.name.trim().slice(0, 80) : "";
        if (!name) {
          res.status(400).json({ ok: false, error: "Folder name is required." });
          return;
        }
        const folders = ws.folders;
        const parentId = typeof args.parentId === "string" && args.parentId.trim() ? args.parentId.trim() : void 0;
        const folderId = `fld_${crypto8.randomBytes(6).toString("hex")}`;
        const validation = validateFolderParent(folders, folderId, parentId);
        if (!validation.ok) {
          res.status(400).json({ ok: false, error: validation.error });
          return;
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const folder = {
          id: folderId,
          name,
          parentId,
          updatedAt: now
        };
        ws.folders.push(folder);
        ws.updatedAt = now;
        await writePersistedWorkspace(ws);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: folder });
        return;
      }
      if (toolName === "search") {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const q = String(args.query || "").trim().toLowerCase();
        const matches = ws.scenes.filter((s) => Boolean(s && typeof s === "object")).filter((s) => !q || String(s.title || "").toLowerCase().includes(q) || JSON.stringify(s.diagrams || []).toLowerCase().includes(q)).slice(0, 50).map((s) => ({ id: String(s.id || ""), title: String(s.title || "Untitled") }));
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { count: matches.length, matches } });
        return;
      }
      if (toolName === "manually_create_diagram") {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const fileId = typeof args.fileId === "string" ? args.fileId : "";
        const code = typeof args.code === "string" ? args.code : "";
        const idx = ws.scenes.findIndex(
          (s) => Boolean(s && typeof s === "object" && s.id === fileId)
        );
        if (idx < 0) {
          res.status(404).json({ ok: false, error: "Target fileId not found." });
          return;
        }
        const diagram = {
          id: `dgm_${crypto8.randomBytes(6).toString("hex")}`,
          title: typeof args.title === "string" ? args.title : "Diagram",
          diagramType: detectCanonicalDiagramType(code),
          code,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        const target = ws.scenes[idx];
        const existing = Array.isArray(target.diagrams) ? [...target.diagrams] : [];
        existing.push(diagram);
        target.diagrams = existing;
        target.updatedAt = diagram.updatedAt;
        ws.updatedAt = diagram.updatedAt;
        await writePersistedWorkspace(ws);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: diagram });
        return;
      }
      if (toolName === "list_presets") {
        const presets = await readJson(presetsFile, []);
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { presets } });
        return;
      }
      if (toolName === "create_preset") {
        const name = typeof args.name === "string" ? args.name.trim() : "";
        if (!name) {
          res.status(400).json({ ok: false, error: "Preset name is required." });
          return;
        }
        const presets = await readJson(presetsFile, []);
        const preset = {
          id: `pst_${crypto8.randomBytes(6).toString("hex")}`,
          name,
          description: typeof args.description === "string" ? args.description : "",
          scope: "team",
          isDefault: false,
          rules: [],
          templates: [],
          references: [],
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        await writeJson(presetsFile, [preset, ...presets]);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: preset });
        return;
      }
      if (toolName === "export_diagram") {
        const code = typeof args.code === "string" ? args.code : "";
        const format = typeof args.format === "string" ? args.format : "svg";
        if (!VALID_EXPORT_FORMATS.has(format)) {
          res.status(400).json({ ok: false, error: `Unsupported format "${format}".` });
          return;
        }
        const artifact = exportDiagramArtifact({
          format,
          diagramType: detectCanonicalDiagramType(code),
          code
        });
        const isBinary = artifact.data instanceof Uint8Array;
        res.json({
          ok: true,
          tool: toolName,
          creditsCharged: 0,
          result: {
            ext: artifact.ext,
            contentType: artifact.contentType,
            encoding: isBinary ? "base64" : "utf-8",
            data: isBinary ? Buffer.from(artifact.data).toString("base64") : artifact.data
          }
        });
        return;
      }
      res.status(def.usesAi ? 501 : 400).json({
        ok: false,
        tool: toolName,
        usesAi: def.usesAi,
        error: def.usesAi ? `Tool "${toolName}" requires an active AI generation request via /api/ai/*.` : `Tool "${toolName}" is registered in the catalog; invoke its matching REST route directly.`
      });
    })
  );
  app.post(
    "/api/eraserbot/evaluate-pr",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const changedFiles = Array.isArray(req.body?.changedFiles) ? req.body.changedFiles.map((f) => String(f)) : [];
      const monitoredGlobs = Array.isArray(req.body?.monitoredGlobs) ? req.body.monitoredGlobs.map((g) => String(g)) : ["infra/**/*.tf", "k8s/**/*.yaml", "src/server/**"];
      const result = evaluateEraserbotPrTrigger({
        changedFiles,
        monitoredGlobs,
        defaultBranch: String(req.body?.defaultBranch || "main"),
        baseBranch: String(req.body?.baseBranch || "main"),
        headBranch: String(req.body?.headBranch || "feature/update")
      });
      res.json({ ok: true, ...result });
    })
  );
  app.post(
    "/api/git/validate-pr",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const check = validateGitSyncPrRequest({
        defaultBranch: String(req.body?.defaultBranch || "main"),
        targetBranch: String(req.body?.targetBranch || ""),
        existingOpenBranches: Array.isArray(req.body?.existingOpenBranches) ? req.body.existingOpenBranches.map((b) => String(b)) : []
      });
      if (!check.ok) {
        res.status(check.status).json({ ok: false, error: check.error });
        return;
      }
      res.json({ ok: true, valid: true });
    })
  );
  app.get(
    "/scim/v2/Users",
    requireScimAuth,
    safeAsync3(async (_req, res) => {
      const stored = await readJson(scimUsersFile, []);
      const resources = stored.map(toScimUserResource);
      res.json({
        schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
        totalResults: resources.length,
        startIndex: 1,
        itemsPerPage: resources.length,
        Resources: resources
      });
    })
  );
  app.post(
    "/scim/v2/Users",
    requireScimAuth,
    safeAsync3(async (req, res) => {
      const email = String(req.body?.userName || req.body?.emails?.[0]?.value || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        res.status(400).json({
          schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
          status: "400",
          detail: "Valid userName email is required."
        });
        return;
      }
      const displayName = typeof req.body?.displayName === "string" && req.body.displayName.trim() ? req.body.displayName.trim() : email.split("@")[0];
      const users = await readJson(scimUsersFile, []);
      const existing = users.find((u) => u.email === email);
      if (existing) {
        res.status(409).json({
          schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
          status: "409",
          detail: "User already exists."
        });
        return;
      }
      const user = {
        id: `usr_${crypto8.randomBytes(6).toString("hex")}`,
        email,
        displayName,
        active: req.body?.active !== false,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await writeJson(scimUsersFile, [user, ...users]);
      res.status(201).json(toScimUserResource(user));
    })
  );
  app.patch(
    "/scim/v2/Users/:id",
    requireScimAuth,
    safeAsync3(async (req, res) => {
      const users = await readJson(scimUsersFile, []);
      const idx = users.findIndex((u) => u.id === req.params.id);
      if (idx < 0) {
        res.status(404).json({
          schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
          status: "404",
          detail: "User not found."
        });
        return;
      }
      const prev = users[idx];
      let nextActive = prev.active;
      let nextDisplayName = prev.displayName;
      if (typeof req.body?.active === "boolean") nextActive = req.body.active;
      if (typeof req.body?.displayName === "string" && req.body.displayName.trim()) {
        nextDisplayName = req.body.displayName.trim();
      }
      if (Array.isArray(req.body?.Operations)) {
        for (const op of req.body.Operations) {
          if (op?.path === "active" && typeof op.value === "boolean") nextActive = op.value;
          if (op?.path === "displayName" && typeof op.value === "string") nextDisplayName = op.value;
          if (!op?.path && op?.value && typeof op.value === "object" && typeof op.value.active === "boolean") {
            nextActive = op.value.active;
          }
        }
      }
      const updated = {
        ...prev,
        active: nextActive,
        displayName: nextDisplayName,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      users[idx] = updated;
      await writeJson(scimUsersFile, users);
      res.json(toScimUserResource(updated));
    })
  );
  app.delete(
    "/scim/v2/Users/:id",
    requireScimAuth,
    safeAsync3(async (req, res) => {
      const users = await readJson(scimUsersFile, []);
      const next = users.filter((u) => u.id !== req.params.id);
      if (next.length === users.length) {
        res.status(404).json({
          schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
          status: "404",
          detail: "User not found."
        });
        return;
      }
      await writeJson(scimUsersFile, next);
      res.status(204).end();
    })
  );
  app.get(
    "/scim/v2/Groups",
    requireScimAuth,
    safeAsync3(async (_req, res) => {
      const snap = await governanceStore.getPublicSnapshot();
      const groups = (snap.teams || []).map((t) => ({
        schemas: ["urn:ietf:params:scim:schemas:core:2.0:Group"],
        id: t.id,
        displayName: t.name,
        members: (t.memberEmails || []).map((email) => ({ value: email, display: email }))
      }));
      res.json({
        schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
        totalResults: groups.length,
        startIndex: 1,
        itemsPerPage: groups.length,
        Resources: groups
      });
    })
  );
  app.get(
    "/api/audit-logs",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const snap = await governanceStore.getPublicSnapshot();
      const format = String(req.query.format || "ecs").toLowerCase();
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      const offset = Math.max(0, Number(req.query.cursor) || 0);
      const allLogs = Array.isArray(snap.auditLogs) ? snap.auditLogs : [];
      const slice = allLogs.slice(offset, offset + limit);
      const nextCursor = offset + limit < allLogs.length ? String(offset + limit) : null;
      const entries = slice.map((entry) => {
        const evt = {
          id: entry.id,
          timestamp: entry.timestamp,
          actor: entry.actor,
          action: entry.action,
          resourceType: "workspace",
          resourceId: entry.target,
          detail: entry.detail,
          severity: entry.severity === "security" ? "critical" : "info"
        };
        return format === "splunk" ? formatAuditLogSplunkCim(evt) : formatAuditLogEcs(evt);
      });
      res.json({
        ok: true,
        format: format === "splunk" ? "splunk" : "ecs",
        total: allLogs.length,
        nextCursor,
        entries
      });
    })
  );
  app.get(
    "/api/reports/usage",
    requireAuth("read"),
    safeAsync3(async (req, res) => {
      const billing = await readBillingState();
      const rangeDays = Number(req.query.rangeDays) || 30;
      const summary = buildUsageReportSummary(billing.ledger, rangeDays);
      res.json({ ok: true, subscription: billing.subscription, ...summary });
    })
  );
  app.get(
    "/api/billing/subscription",
    requireAuth("read"),
    safeAsync3(async (_req, res) => {
      const billing = await readBillingState();
      res.json({ ok: true, subscription: billing.subscription });
    })
  );
  app.patch(
    "/api/billing/subscription",
    requireAuth("admin"),
    safeAsync3(async (req, res) => {
      const billing = await readBillingState();
      const s = billing.subscription;
      billing.subscription = {
        ...s,
        plan: req.body?.plan ? parsePlanTier(req.body.plan) : s.plan,
        usageBasedEnabled: typeof req.body?.usageBasedEnabled === "boolean" ? req.body.usageBasedEnabled : s.usageBasedEnabled,
        monthlySpendCapCents: typeof req.body?.monthlySpendCapCents === "number" && req.body.monthlySpendCapCents >= 0 ? Math.floor(req.body.monthlySpendCapCents) : s.monthlySpendCapCents
      };
      await writeJson(billingFile, billing);
      res.json({ ok: true, subscription: billing.subscription });
    })
  );
  app.post(
    "/api/billing/charge",
    requireAuth("read-write"),
    safeAsync3(async (req, res) => {
      const credits = Math.max(0, Math.floor(Number(req.body?.credits) || 0));
      const eventType = typeof req.body?.eventType === "string" ? req.body.eventType.slice(0, 64) : "ai.request";
      const billing = await readBillingState();
      const outcome = computeCreditCharge(billing.subscription, credits);
      if (!outcome.ok) {
        res.status(outcome.status).json({ ok: false, error: outcome.error });
        return;
      }
      billing.subscription = outcome.next;
      billing.ledger = [
        {
          userId: req.velumAuth?.actor || "workspace-user",
          eventType,
          credits,
          costCents: outcome.overageChargedCents,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        },
        ...billing.ledger
      ].slice(0, 5e3);
      await writeJson(billingFile, billing);
      res.json({
        ok: true,
        overageChargedCents: outcome.overageChargedCents,
        subscription: billing.subscription
      });
    })
  );
  app.post(
    "/api/auth/saml/validate",
    requireAuth("admin"),
    safeAsync3(async (req, res) => {
      const result = validateSamlConfigFields({
        entryPoint: typeof req.body?.entryPoint === "string" ? req.body.entryPoint : void 0,
        issuer: typeof req.body?.issuer === "string" ? req.body.issuer : void 0,
        certPem: typeof req.body?.certPem === "string" ? req.body.certPem : void 0
      });
      if (!result.ok) {
        res.status(400).json({ ok: false, error: result.error });
        return;
      }
      res.json({ ok: true, valid: true });
    })
  );
  app.get(
    "/api/oembed",
    safeAsync3(async (req, res) => {
      const targetUrl = String(req.query.url || "").trim();
      if (!targetUrl || !isSafeHttpUrl(targetUrl)) {
        res.status(400).json({ ok: false, error: 'Valid http(s) "url" query parameter is required.' });
        return;
      }
      const title = typeof req.query.title === "string" ? req.query.title.slice(0, 120) : "Calque Studio Diagram";
      const embedUrl = typeof req.query.embedUrl === "string" && isSafeHttpUrl(req.query.embedUrl) ? req.query.embedUrl : targetUrl;
      res.json(
        buildOEmbedResponse({
          url: targetUrl,
          title,
          embedUrl,
          width: Number(req.query.maxwidth) || 800,
          height: Number(req.query.maxheight) || 480
        })
      );
    })
  );
  app.get("/.well-known/oauth-authorization-server", (req, res) => {
    const issuer = `${req.protocol}://${req.get("host")}`;
    res.json({
      issuer,
      authorization_endpoint: `${issuer}/api/auth/oauth/google/start`,
      token_endpoint: `${issuer}/api/auth/token`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      scopes_supported: ["read", "read-write", "admin"],
      token_endpoint_auth_methods_supported: ["client_secret_post", "none"]
    });
  });
}

// server/routes/schemaGovernanceRoutes.ts
import crypto10 from "crypto";
import path11 from "path";

// packages/storage/src/index.ts
import crypto9 from "node:crypto";
import fs10 from "node:fs";
import path10 from "node:path";
import { createRequire } from "node:module";
var require2 = createRequire(import.meta.url);
function loadNodeSqlite() {
  const mod = require2("node:sqlite");
  if (!mod || typeof mod.DatabaseSync !== "function") {
    throw new Error("Built-in node:sqlite (DatabaseSync) is unavailable in this Node runtime.");
  }
  return mod;
}
function resolveEncryptionKey(dataDir) {
  const envKey = process.env.CALQUE_ENCRYPTION_KEY?.trim();
  if (envKey) {
    if (/^[0-9a-fA-F]{64}$/.test(envKey)) {
      return Buffer.from(envKey, "hex");
    }
    return crypto9.createHash("sha256").update(envKey, "utf8").digest();
  }
  fs10.mkdirSync(dataDir, { recursive: true });
  const keyFile = path10.join(dataDir, ".calque-vault.key");
  try {
    const existing = fs10.readFileSync(keyFile, "utf8").trim();
    if (/^[0-9a-fA-F]{64}$/.test(existing)) {
      return Buffer.from(existing, "hex");
    }
  } catch {
  }
  const generated = crypto9.randomBytes(32).toString("hex");
  fs10.writeFileSync(keyFile, generated, { encoding: "utf8", mode: 384 });
  return Buffer.from(generated, "hex");
}
function encryptAesGcm(plaintext, key) {
  const iv = crypto9.randomBytes(12);
  const cipher = crypto9.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}
function decryptAesGcm(payload, key) {
  if (!payload || !payload.startsWith("enc:v1:")) return null;
  const parts = payload.split(":");
  if (parts.length !== 5) return null;
  try {
    const iv = Buffer.from(parts[2], "base64url");
    const tag = Buffer.from(parts[3], "base64url");
    const ciphertext = Buffer.from(parts[4], "base64url");
    const decipher = crypto9.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
var SqliteStorageAdapter = class {
  constructor(dataDir, dbFileName = "calque.db") {
    this.engine = "sqlite";
    this.inTx = false;
    fs10.mkdirSync(dataDir, { recursive: true });
    this.location = path10.join(path10.resolve(dataDir), dbFileName);
    this.key = resolveEncryptionKey(dataDir);
    const { DatabaseSync } = loadNodeSqlite();
    this.db = new DatabaseSync(this.location);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
    `);
    this.runMigrations();
  }
  runMigrations() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS calque_migrations (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);
    const applied = new Set(
      this.db.prepare("SELECT id FROM calque_migrations").all().map((r) => Number(r.id))
    );
    const migrations = [
      {
        id: 1,
        name: "create_calque_kv",
        sql: `
          CREATE TABLE IF NOT EXISTS calque_kv (
            namespace TEXT NOT NULL,
            key TEXT NOT NULL,
            value_json TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (namespace, key)
          );
          CREATE INDEX IF NOT EXISTS idx_calque_kv_ns ON calque_kv(namespace);
        `
      },
      {
        id: 2,
        name: "create_calque_oauth_vault",
        sql: `
          CREATE TABLE IF NOT EXISTS calque_oauth_vault (
            session_id TEXT NOT NULL,
            provider TEXT NOT NULL,
            secret_enc TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (session_id, provider)
          );
          CREATE INDEX IF NOT EXISTS idx_calque_oauth_exp ON calque_oauth_vault(expires_at);
        `
      }
    ];
    const insertMig = this.db.prepare(
      "INSERT INTO calque_migrations (id, name, applied_at) VALUES (?, ?, ?)"
    );
    for (const mig of migrations) {
      if (applied.has(mig.id)) continue;
      this.transaction(() => {
        this.db.exec(mig.sql);
        insertMig.run(mig.id, mig.name, (/* @__PURE__ */ new Date()).toISOString());
      });
    }
  }
  get(namespace, key) {
    const row = this.db.prepare("SELECT value_json FROM calque_kv WHERE namespace = ? AND key = ?").get(namespace, key);
    if (!row || typeof row.value_json !== "string") return null;
    try {
      return JSON.parse(row.value_json);
    } catch {
      return null;
    }
  }
  set(namespace, key, value) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const json = JSON.stringify(value);
    this.db.prepare(
      `INSERT INTO calque_kv (namespace, key, value_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(namespace, key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = excluded.updated_at`
    ).run(namespace, key, json, now);
  }
  delete(namespace, key) {
    const res = this.db.prepare("DELETE FROM calque_kv WHERE namespace = ? AND key = ?").run(namespace, key);
    return Number(res.changes || 0) > 0;
  }
  list(namespace) {
    const rows = this.db.prepare("SELECT key, value_json, updated_at FROM calque_kv WHERE namespace = ? ORDER BY updated_at DESC").all(namespace);
    const out = [];
    for (const row of rows) {
      if (typeof row.key !== "string" || typeof row.value_json !== "string") continue;
      try {
        out.push({
          key: row.key,
          value: JSON.parse(row.value_json),
          updatedAt: typeof row.updated_at === "string" ? row.updated_at : ""
        });
      } catch {
      }
    }
    return out;
  }
  transaction(fn) {
    if (this.inTx) return fn();
    this.inTx = true;
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (err) {
      try {
        this.db.exec("ROLLBACK");
      } catch {
      }
      throw err;
    } finally {
      this.inTx = false;
    }
  }
  encryptSecret(plaintext) {
    return encryptAesGcm(plaintext, this.key);
  }
  decryptSecret(ciphertext) {
    return decryptAesGcm(ciphertext, this.key);
  }
  close() {
    this.db.close();
  }
};
var adapterCache = /* @__PURE__ */ new Map();
function getStorageAdapter(opts) {
  const dbUrl = (opts.databaseUrl ?? process.env.DATABASE_URL ?? "").trim();
  if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
    throw new Error(
      'PostgreSQL adapter configured via DATABASE_URL, but the "pg" driver is not installed yet. Install "pg" or unset DATABASE_URL to use built-in SQLite.'
    );
  }
  const dbFileName = opts.dbFileName || "calque.db";
  const cacheKey = path10.resolve(opts.dataDir, dbFileName);
  const existing = adapterCache.get(cacheKey);
  if (existing) return existing;
  const created = new SqliteStorageAdapter(opts.dataDir, dbFileName);
  adapterCache.set(cacheKey, created);
  return created;
}
function migrateJsonFileToStorage(storage, namespace, key, legacyFilePath) {
  const existing = storage.get(namespace, key);
  if (existing !== null) return existing;
  try {
    if (!fs10.existsSync(legacyFilePath)) return null;
    const raw = fs10.readFileSync(legacyFilePath, "utf8");
    const parsed = JSON.parse(raw);
    storage.set(namespace, key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

// src/types/schemaGovernance.ts
var ARCH_RULE_CATEGORY_META = [
  {
    id: "business_fit",
    label: "Business fit",
    shortLabel: "Business",
    description: "Alignment to product goals, ownership clarity, and domain boundaries."
  },
  {
    id: "business_sensitivity",
    label: "Business sensitivity",
    shortLabel: "Sensitivity",
    description: "PII/PCI classification, compliance scope, and data residency rules."
  },
  {
    id: "documentation",
    label: "Documentation",
    shortLabel: "Docs",
    description: "Descriptions, runtime specs, diagrams, legends, and runbook links."
  },
  {
    id: "standards_alignment",
    label: "Standards alignment",
    shortLabel: "Standards",
    description: "Naming conventions, required tags, approved stacks, and API protocols."
  },
  {
    id: "security",
    label: "Security",
    shortLabel: "Security",
    description: "Network isolation, secret hygiene, encryption, and zero-trust ingress."
  },
  {
    id: "availability_recovery",
    label: "Availability and recovery",
    shortLabel: "Resilience",
    description: "Multi-AZ/region standby, queues/DLQs, caching, and SLA targets."
  },
  {
    id: "cost",
    label: "Cost",
    shortLabel: "Cost",
    description: "Right-sizing, idle resource checks, and cross-region egress awareness."
  },
  {
    id: "modernization",
    label: "Modernization",
    shortLabel: "Modernization",
    description: "Deprecation tracking, supported DB/runtime versions, and tech debt."
  }
];

// src/utils/schemaGovernanceEngine.ts
var TRACKED_MODEL_DIFF_FIELDS = [
  "name",
  "kind",
  "systemGroup",
  "description",
  "owner",
  "capability",
  "criticality",
  "lifecycle",
  "environment",
  "region",
  "vpcName",
  "subnetTier",
  "database",
  "runtime",
  "slaTarget",
  "source",
  "sourceRef"
];
function slugifyModelKey(raw) {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  return cleaned || "resource";
}
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function stringifyField(val) {
  if (val === null || val === void 0) return "";
  if (Array.isArray(val)) return val.join(", ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}
function computeModelFieldDiff(before, after) {
  const diffs = [];
  for (const field of TRACKED_MODEL_DIFF_FIELDS) {
    const bVal = stringifyField(before[field]);
    const aVal = stringifyField(after[field]);
    if (bVal !== aVal) {
      diffs.push({ field, before: bVal || "\u2014", after: aVal || "\u2014" });
    }
  }
  const bTags = (before.tags || []).slice().sort().join(", ");
  const aTags = (after.tags || []).slice().sort().join(", ");
  if (bTags !== aTags) {
    diffs.push({ field: "tags", before: bTags || "\u2014", after: aTags || "\u2014" });
  }
  const bConn = (before.connections || []).map((c) => `${c.verb}:${c.targetModelKey}`).sort().join(", ");
  const aConn = (after.connections || []).map((c) => `${c.verb}:${c.targetModelKey}`).sort().join(", ");
  if (bConn !== aConn) {
    diffs.push({ field: "connections", before: bConn || "\u2014", after: aConn || "\u2014" });
  }
  return diffs;
}
function buildStarterGovernanceRules() {
  const ts = nowIso();
  return [
    {
      id: "rule_biz_001",
      code: "BIZ-001",
      title: "Tier-1 services declare an explicit owner",
      description: "Every Tier-1 system must have a named owner (never Unassigned) for incident escalation.",
      category: "business_fit",
      severity: "must_fix",
      checkKind: "programmatic",
      predicateKind: "require_owner",
      scopeTags: ["tier-1"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_sen_004",
      code: "SEN-004",
      title: "Sensitive datastores declare classification tags",
      description: "Databases, caches, and storage buckets should carry classification tags (e.g. pci, pii, internal).",
      category: "business_sensitivity",
      severity: "optional",
      checkKind: "both",
      predicateKind: "require_tags",
      scopeTags: ["data"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_doc_003",
      code: "DOC-003",
      title: "Services document runtime and purpose",
      description: "Every compute or data component must declare its runtime/database and a short description.",
      category: "documentation",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_description",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_std_002",
      code: "STD-002",
      title: "Kebab-case resource naming & tags",
      description: "Canonical model keys must match kebab-case (`^[a-z0-9]+(-[a-z0-9]+)*$`) for IaC parity.",
      category: "standards_alignment",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_naming_pattern",
      predicatePattern: "^[a-z0-9]+(-[a-z0-9]+)*$",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_std_005",
      code: "STD-005",
      title: "Connectors declare transport protocols",
      description: "All system connections must declare a transport protocol such as HTTPS, gRPC, SQL, or Kafka.",
      category: "standards_alignment",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_protocol_labels",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_sec_007",
      code: "SEC-007",
      title: "Datastores isolated in private data subnets",
      description: "Production datastores and caches must not sit in edge/public subnets without network isolation.",
      category: "security",
      severity: "must_fix",
      checkKind: "programmatic",
      predicateKind: "require_private_subnet_for_data",
      scopeTags: ["production", "data"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_sec_012",
      code: "SEC-012",
      title: "No hardcoded credentials in architecture metadata",
      description: "Block connection strings, API keys, or tokens embedded in labels, descriptions, or notes.",
      category: "security",
      severity: "must_fix",
      checkKind: "programmatic",
      predicateKind: "require_no_secrets",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_arr_014",
      code: "ARR-014",
      title: "Async queue-based load leveling & DLQ",
      description: "Multi-service production architectures should buffer spikes using an event bus, queue, or cache.",
      category: "availability_recovery",
      severity: "optional",
      checkKind: "both",
      predicateKind: "require_async_queue_or_dlq",
      scopeTags: ["production"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_arr_018",
      code: "ARR-018",
      title: "Tier-1 workloads declare SLA targets",
      description: "Tier-1 systems require an explicit availability or latency SLA (e.g. 99.95% / p95 < 120ms).",
      category: "availability_recovery",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_sla",
      scopeTags: ["tier-1"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_cst_002",
      code: "CST-002",
      title: "No orphan or disconnected workloads",
      description: "Flag idle or unlinked compute/data nodes to prevent wasted spend and stale architecture drift.",
      category: "cost",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_no_orphans",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_mod_003",
      code: "MOD-003",
      title: "Avoid dependencies on deprecated services",
      description: "No active service should depend on a component marked deprecated or retired.",
      category: "modernization",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_non_deprecated_deps",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    }
  ];
}
var SECRET_REGEX = /(postgres(?:ql)?:\/\/[^\s:]+:[^\s@]+@|mongodb(?:\+srv)?:\/\/[^\s:]+:[^\s@]+@|sk_(?:live|test)_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|(?:password|api_key|secret)\s*=\s*["']?[^\s"']{6,})/i;
function computeReviewCategorySummary(findings, aiRan = false) {
  return ARCH_RULE_CATEGORY_META.map((cat) => {
    const matching = findings.filter((f) => f.category === cat.id && !f.resolved);
    return {
      category: cat.id,
      label: cat.label,
      mustFixCount: matching.filter((f) => f.severity === "must_fix").length,
      optionalCount: matching.filter((f) => f.severity === "optional").length,
      programmaticRan: true,
      aiRan: aiRan || matching.some((f) => f.checkMode === "ai")
    };
  });
}
function evaluateGovernanceRules(models, rules) {
  const findings = [];
  const inboundCount = /* @__PURE__ */ new Map();
  for (const m of models) {
    for (const c of m.connections) {
      inboundCount.set(c.targetModelKey, (inboundCount.get(c.targetModelKey) || 0) + 1);
    }
  }
  const modelByKey = /* @__PURE__ */ new Map();
  for (const m of models) modelByKey.set(m.key, m);
  for (const rule of rules) {
    if (!rule.enabled || rule.checkKind === "ai" || rule.predicateKind === "custom_ai") {
      continue;
    }
    switch (rule.predicateKind) {
      case "require_owner": {
        const missing = models.filter(
          (m) => m.criticality === "Tier 1" && (!(m.owner || "").trim() || (m.owner || "").trim().toLowerCase() === "unassigned")
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${missing.length} Tier-1 resource${missing.length === 1 ? "" : "s"} missing an owner`,
            detail: `Assign an accountable owner to: ${missing.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: "Set an owner name in the Record Inspector or bulk-assign inside Models."
          });
        }
        break;
      }
      case "require_sla": {
        const missing = models.filter(
          (m) => m.criticality === "Tier 1" && !(m.slaTarget || "").trim()
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${missing.length} Tier-1 workload${missing.length === 1 ? "" : "s"} missing SLA target`,
            detail: `Define availability/latency targets for: ${missing.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: 'Add an SLA target such as "99.95% \xB7 p95 < 120ms" to each Tier-1 record.'
          });
        }
        break;
      }
      case "require_description":
      case "require_runtime_spec": {
        const missing = models.filter(
          (m) => m.kind !== "Boundary" && m.kind !== "ERD Table" && (!(m.description || "").trim() || !(m.runtime || "").trim() && !(m.database || "").trim())
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${missing.length} resource${missing.length === 1 ? "" : "s"} missing runtime or description`,
            detail: `Complete documentation fields on: ${missing.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: "Document each service purpose and runtime/engine version in the Record Inspector."
          });
        }
        break;
      }
      case "require_tags": {
        const untagged = models.filter(
          (m) => (m.kind === "Datastore" || m.kind === "Cache" || m.kind === "Storage") && m.tags.length === 0
        );
        if (untagged.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${untagged.length} data resource${untagged.length === 1 ? "" : "s"} untagged`,
            detail: `Add sensitivity/domain tags (e.g. pci, pii, internal) to: ${untagged.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: untagged.map((m) => m.key),
            suggestedFix: "Tag every datastore with its data classification level."
          });
        }
        break;
      }
      case "require_naming_pattern": {
        let rx = /^[a-z0-9]+(-[a-z0-9]+)*$/;
        if (rule.predicatePattern) {
          try {
            rx = new RegExp(rule.predicatePattern);
          } catch {
            rx = /^[a-z0-9]+(-[a-z0-9]+)*$/;
          }
        }
        const invalid = models.filter((m) => !rx.test(m.key));
        if (invalid.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${invalid.length} resource key${invalid.length === 1 ? "" : "s"} violate naming standard`,
            detail: `Expected pattern ${rx.source}: ${invalid.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: invalid.map((m) => m.key),
            suggestedFix: "Rename keys to lowercase kebab-case to match IaC and CMDB conventions."
          });
        }
        break;
      }
      case "require_private_subnet_for_data":
      case "require_boundary_for_datastores": {
        const exposed = models.filter(
          (m) => (m.kind === "Datastore" || m.kind === "Cache") && (m.subnetTier === "edge" || m.subnetTier === "public")
        );
        if (exposed.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${exposed.length} datastore${exposed.length === 1 ? "" : "s"} in public/edge subnet`,
            detail: `Move into private data or isolated subnet: ${exposed.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: exposed.map((m) => m.key),
            suggestedFix: 'Change subnet tier to "data" or "isolated" and restrict ingress rules.'
          });
        }
        break;
      }
      case "require_protocol_labels": {
        const unlabeled = [];
        for (const m of models) {
          for (const c of m.connections) {
            if (!c.protocol?.trim() && !c.label?.trim()) {
              unlabeled.push(m.key);
              break;
            }
          }
        }
        if (unlabeled.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${unlabeled.length} service${unlabeled.length === 1 ? "" : "s"} with unlabeled connection protocols`,
            detail: `Specify transport protocol (HTTPS, gRPC, SQL, Kafka) on outgoing links from: ${unlabeled.slice(0, 4).join(", ")}.`,
            affectedModelKeys: unlabeled,
            suggestedFix: "Label every connection with its protocol and direction."
          });
        }
        break;
      }
      case "require_no_orphans": {
        const nonBoundary = models.filter((m) => m.kind !== "Boundary" && m.kind !== "ERD Table");
        if (nonBoundary.length > 1) {
          const orphans = nonBoundary.filter(
            (m) => m.connections.length === 0 && (inboundCount.get(m.key) || 0) === 0
          );
          if (orphans.length > 0) {
            findings.push({
              id: `find_${rule.code}`,
              ruleCode: rule.code,
              category: rule.category,
              severity: rule.severity,
              checkMode: "programmatic",
              title: `${orphans.length} disconnected resource${orphans.length === 1 ? "" : "s"}`,
              detail: `No inbound or outbound links found on: ${orphans.slice(0, 4).map((m) => m.key).join(", ")}.`,
              affectedModelKeys: orphans.map((m) => m.key),
              suggestedFix: "Connect active workloads or mark unused resources as retired to save cost."
            });
          }
        }
        break;
      }
      case "require_no_secrets": {
        const leaky = models.filter(
          (m) => SECRET_REGEX.test(
            `${m.name} ${m.description} ${m.runtime} ${m.database} ${JSON.stringify(m.customFields)}`
          )
        );
        if (leaky.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: "must_fix",
            checkMode: "programmatic",
            title: `Potential credential detected in ${leaky.length} record${leaky.length === 1 ? "" : "s"}`,
            detail: `Scrub sensitive values from: ${leaky.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: leaky.map((m) => m.key),
            suggestedFix: "Replace literal secrets with secret-manager key references immediately."
          });
        }
        break;
      }
      case "require_async_queue_or_dlq": {
        const services = models.filter((m) => m.kind === "Service");
        const hasAsync = models.some((m) => m.kind === "Event Bus" || m.kind === "Cache");
        if (services.length >= 2 && !hasAsync) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: "No queue, event bus, or cache tier for load leveling",
            detail: `${services.length} services communicate without an async buffer or dead-letter queue.`,
            affectedModelKeys: services.slice(0, 4).map((m) => m.key),
            suggestedFix: "Add an Event Bus / Queue with a dead-letter queue (DLQ) for async resilience."
          });
        }
        break;
      }
      case "require_non_deprecated_deps": {
        const flagged = [];
        for (const m of models) {
          if (m.lifecycle === "deprecated" || m.lifecycle === "retired") continue;
          const hitsDeprecated = m.connections.some((c) => {
            const target = modelByKey.get(c.targetModelKey);
            return target && (target.lifecycle === "deprecated" || target.lifecycle === "retired");
          });
          if (hitsDeprecated) flagged.push(m.key);
        }
        if (flagged.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${flagged.length} active service${flagged.length === 1 ? "" : "s"} depend on deprecated assets`,
            detail: `Plan migration path for: ${flagged.slice(0, 4).join(", ")}.`,
            affectedModelKeys: flagged,
            suggestedFix: "Redirect connections to supported replacement services before decommission."
          });
        }
        break;
      }
    }
  }
  return findings;
}
function computeProposalBomDelta(baselineModels, targetModels) {
  const baseByKey = /* @__PURE__ */ new Map();
  for (const m of baselineModels) baseByKey.set(m.key, m);
  const targetByKey = /* @__PURE__ */ new Map();
  for (const m of targetModels) targetByKey.set(m.key, m);
  const delta = [];
  for (const target of targetModels) {
    const base = baseByKey.get(target.key);
    if (!base) {
      delta.push({
        id: `bom_add_${target.key}`,
        modelKey: target.key,
        name: target.name,
        kind: target.kind,
        resourceType: target.database || target.runtime || target.kind,
        change: "added",
        detail: `New ${target.kind} in ${target.region}/${target.vpcName}`,
        owner: target.owner,
        afterSnapshot: target
      });
    } else {
      const diffs = computeModelFieldDiff(base, target);
      if (diffs.length > 0) {
        delta.push({
          id: `bom_mod_${target.key}`,
          modelKey: target.key,
          name: target.name,
          kind: target.kind,
          resourceType: target.database || target.runtime || target.kind,
          change: "modified",
          detail: diffs.slice(0, 3).map((d) => `${d.field}: ${d.before} \u2192 ${d.after}`).join("; "),
          owner: target.owner,
          beforeSnapshot: base,
          afterSnapshot: target
        });
      }
    }
  }
  for (const base of baselineModels) {
    if (!targetByKey.has(base.key)) {
      delta.push({
        id: `bom_rem_${base.key}`,
        modelKey: base.key,
        name: base.name,
        kind: base.kind,
        resourceType: base.database || base.runtime || base.kind,
        change: "removed",
        detail: `Removed from target state`,
        owner: base.owner,
        beforeSnapshot: base
      });
    }
  }
  return delta;
}
function parseSchemaImportToModels(rawText, format, sourceLabel) {
  const text = rawText.trim();
  const warnings = [];
  const records = [];
  const ts = nowIso();
  if (!text) {
    return { records: [], warnings: ["Paste or upload schema content before generating a diff preview."] };
  }
  if (format === "sql") {
    const createRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"]?[\w]+[`"]?\.)?[`"]?([\w]+)[`"]?\s*\(([\s\S]*?)\)\s*;/gi;
    let match;
    while ((match = createRegex.exec(text)) !== null) {
      const tableName = match[1];
      const body = match[2] || "";
      const fkRegex = /REFERENCES\s+(?:[`"]?[\w]+[`"]?\.)?[`"]?([\w]+)[`"]?/gi;
      const conns = [];
      let fk;
      while ((fk = fkRegex.exec(body)) !== null) {
        const targetKey = slugifyModelKey(fk[1]);
        conns.push({
          id: `fk_${slugifyModelKey(tableName)}_${targetKey}`,
          verb: "reads_from",
          targetModelKey: targetKey,
          protocol: "FK"
        });
      }
      const cols = body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("--") && !/^(PRIMARY|UNIQUE|FOREIGN|CONSTRAINT|CHECK|KEY|INDEX)/i.test(l));
      const key = slugifyModelKey(tableName);
      records.push({
        key,
        name: tableName,
        kind: "ERD Table",
        systemGroup: sourceLabel || "Database Schema",
        description: `SQL table with ${cols.length} column(s)`,
        owner: "Unassigned",
        criticality: "Tier 1",
        lifecycle: "active",
        environment: "production",
        region: "us-east-1",
        vpcName: "data-vpc",
        subnetTier: "data",
        database: "SQL",
        runtime: "",
        tags: ["sql-import"],
        source: "sql",
        sourceRef: sourceLabel || "schema.sql",
        lastSyncedAt: ts,
        connections: conns,
        customFields: { columns: String(cols.length) }
      });
    }
    if (records.length === 0) warnings.push("No `CREATE TABLE ... (...);` statements were found.");
  } else if (format === "prisma") {
    const modelRegex = /model\s+([\w]+)\s*\{([\s\S]*?)\}/g;
    let match;
    while ((match = modelRegex.exec(text)) !== null) {
      const modelName = match[1];
      const body = match[2] || "";
      const lines = body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//") && !l.startsWith("@@"));
      const conns = [];
      for (const line of lines) {
        if (line.includes("@relation")) {
          const tokens = line.split(/\s+/);
          const typeName = (tokens[1] || "").replace(/[?[\]]/g, "");
          if (typeName) {
            conns.push({
              id: `rel_${slugifyModelKey(modelName)}_${slugifyModelKey(typeName)}`,
              verb: "reads_from",
              targetModelKey: slugifyModelKey(typeName),
              protocol: "Prisma Relation"
            });
          }
        }
      }
      records.push({
        key: slugifyModelKey(modelName),
        name: modelName,
        kind: "ERD Table",
        systemGroup: sourceLabel || "Prisma Schema",
        description: `Prisma model with ${lines.length} field(s)`,
        owner: "Unassigned",
        criticality: "Tier 1",
        lifecycle: "active",
        environment: "production",
        region: "us-east-1",
        vpcName: "data-vpc",
        subnetTier: "data",
        database: "Prisma / PostgreSQL",
        runtime: "",
        tags: ["prisma-import"],
        source: "prisma",
        sourceRef: sourceLabel || "schema.prisma",
        lastSyncedAt: ts,
        connections: conns,
        customFields: { fields: String(lines.length) }
      });
    }
    if (records.length === 0) warnings.push("No `model Name { ... }` blocks found in Prisma input.");
  } else if (format === "terraform") {
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text);
        const resList = parsed.resources || parsed.values?.root_module?.resources || [];
        for (const res of resList) {
          const rType = res.type || "resource";
          const rName = res.name || rType;
          records.push(mapTerraformResourceToModel(rType, rName, sourceLabel || "terraform.tfstate", ts));
        }
      } catch {
        warnings.push("Could not parse Terraform JSON state file.");
      }
    } else {
      const tfRegex = /resource\s+"([^"]+)"\s+"([^"]+)"\s*\{/g;
      let match;
      while ((match = tfRegex.exec(text)) !== null) {
        records.push(mapTerraformResourceToModel(match[1], match[2], sourceLabel || "main.tf", ts));
      }
    }
    if (records.length === 0 && warnings.length === 0) {
      warnings.push('No Terraform `resource "type" "name" {` blocks found.');
    }
  } else if (format === "openapi") {
    try {
      const doc = JSON.parse(text);
      const apiTitle = doc.info?.title || sourceLabel || "OpenAPI Service";
      const apiKey = slugifyModelKey(apiTitle);
      const tagGroups = /* @__PURE__ */ new Set();
      const paths = doc.paths || {};
      for (const ops of Object.values(paths)) {
        for (const op of Object.values(ops || {})) {
          if (Array.isArray(op?.tags)) op.tags.forEach((t) => tagGroups.add(t));
        }
      }
      records.push({
        key: apiKey,
        name: apiTitle,
        kind: "Gateway",
        systemGroup: apiTitle,
        description: doc.info?.description || `OpenAPI ${doc.info?.version || "3.x"} specification`,
        owner: "Unassigned",
        criticality: "Tier 1",
        lifecycle: "active",
        environment: "production",
        region: "us-east-1",
        vpcName: "primary-vpc",
        subnetTier: "edge",
        runtime: `OpenAPI ${doc.info?.version || "3.0"}`,
        database: "",
        tags: ["openapi"],
        source: "openapi",
        sourceRef: sourceLabel || "openapi.json",
        lastSyncedAt: ts,
        connections: Array.from(tagGroups).map((t) => ({
          id: `oa_${apiKey}_${slugifyModelKey(t)}`,
          verb: "posts_to",
          targetModelKey: slugifyModelKey(t),
          protocol: "HTTPS"
        }))
      });
      for (const tag of tagGroups) {
        records.push({
          key: slugifyModelKey(tag),
          name: `${tag} Service`,
          kind: "Service",
          systemGroup: apiTitle,
          description: `API domain group from ${apiTitle}`,
          owner: "Unassigned",
          criticality: "Tier 2",
          lifecycle: "active",
          environment: "production",
          region: "us-east-1",
          vpcName: "primary-vpc",
          subnetTier: "app",
          runtime: "REST API",
          database: "",
          tags: ["openapi", slugifyModelKey(tag)],
          source: "openapi",
          sourceRef: sourceLabel || "openapi.json",
          lastSyncedAt: ts,
          connections: []
        });
      }
    } catch {
      const titleMatch = text.match(/^\s*title:\s*(.+)$/m);
      const pathMatches = Array.from(text.matchAll(/^\s*(\/[a-zA-Z0-9_/{}/-]+):\s*$/gm));
      if (titleMatch || pathMatches.length > 0) {
        const apiTitle = titleMatch ? titleMatch[1].trim().replace(/^["']|["']$/g, "") : sourceLabel || "OpenAPI Service";
        records.push({
          key: slugifyModelKey(apiTitle),
          name: apiTitle,
          kind: "Gateway",
          systemGroup: apiTitle,
          description: `Parsed ${pathMatches.length} OpenAPI path(s)`,
          owner: "Unassigned",
          criticality: "Tier 1",
          lifecycle: "active",
          environment: "production",
          region: "us-east-1",
          vpcName: "primary-vpc",
          subnetTier: "edge",
          runtime: "OpenAPI YAML",
          database: "",
          tags: ["openapi"],
          source: "openapi",
          sourceRef: sourceLabel || "openapi.yaml",
          lastSyncedAt: ts,
          connections: []
        });
      } else {
        warnings.push("Could not parse OpenAPI JSON/YAML input.");
      }
    }
  } else if (format === "csv") {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      warnings.push("CSV needs a header row and at least one resource row.");
    } else {
      const splitCsv = (row) => row.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const headers = splitCsv(lines[0]).map((h) => h.toLowerCase());
      const col = (row, ...names) => {
        const idx = headers.findIndex((h) => names.some((n) => h.includes(n)));
        return idx >= 0 ? row[idx] || "" : "";
      };
      for (const line of lines.slice(1)) {
        const vals = splitCsv(line);
        const name = col(vals, "name", "service", "resource", "ci");
        if (!name) continue;
        const rawKind = col(vals, "kind", "type", "class").toLowerCase();
        const kind = rawKind.includes("db") || rawKind.includes("data") ? "Datastore" : rawKind.includes("cache") || rawKind.includes("redis") ? "Cache" : rawKind.includes("queue") || rawKind.includes("bus") ? "Event Bus" : rawKind.includes("gate") || rawKind.includes("lb") ? "Gateway" : rawKind.includes("vpc") || rawKind.includes("net") ? "Boundary" : "Service";
        records.push({
          key: slugifyModelKey(col(vals, "key", "id") || name),
          name,
          kind,
          systemGroup: col(vals, "system", "group", "domain") || "Imported CMDB",
          description: col(vals, "desc", "notes"),
          owner: col(vals, "owner", "team") || "Unassigned",
          criticality: col(vals, "tier", "crit").includes("1") ? "Tier 1" : "Tier 2",
          lifecycle: col(vals, "life", "status").toLowerCase().includes("depre") ? "deprecated" : col(vals, "life", "status").toLowerCase().includes("stag") ? "staging" : "active",
          region: col(vals, "region") || "us-east-1",
          vpcName: col(vals, "vpc", "network") || "primary-vpc",
          subnetTier: kind === "Datastore" || kind === "Cache" ? "data" : "app",
          database: kind === "Datastore" || kind === "Cache" ? col(vals, "db", "engine", "tech") : "",
          runtime: kind !== "Datastore" && kind !== "Cache" ? col(vals, "runtime", "tech") : "",
          slaTarget: col(vals, "sla"),
          tags: col(vals, "tag").split(/[;|]/).map((t) => t.trim()).filter(Boolean),
          source: "csv",
          sourceRef: sourceLabel || "cmdb.csv",
          lastSyncedAt: ts,
          connections: []
        });
      }
    }
  } else if (format === "json") {
    try {
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.models) ? parsed.models : [];
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const name = String(item.name || item.key || "").trim();
        if (!name) continue;
        records.push({
          key: slugifyModelKey(String(item.key || name)),
          name,
          kind: item.kind || "Service",
          systemGroup: String(item.systemGroup || item.system || "Imported CMDB"),
          description: String(item.description || ""),
          owner: String(item.owner || "Unassigned"),
          criticality: item.criticality || "Tier 2",
          lifecycle: item.lifecycle || "active",
          region: String(item.region || "us-east-1"),
          vpcName: String(item.vpcName || "primary-vpc"),
          subnetTier: item.subnetTier || "app",
          database: String(item.database || ""),
          runtime: String(item.runtime || ""),
          slaTarget: String(item.slaTarget || ""),
          tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
          source: "servicenow",
          sourceRef: sourceLabel || "cmdb.json",
          lastSyncedAt: ts,
          connections: Array.isArray(item.connections) ? item.connections : []
        });
      }
    } catch {
      warnings.push("Invalid JSON payload.");
    }
  }
  return { records, warnings };
}
function mapTerraformResourceToModel(rType, rName, sourceRef, ts) {
  const lower = rType.toLowerCase();
  const kind = lower.includes("db_") || lower.includes("rds") || lower.includes("sql_database") || lower.includes("dynamodb") ? "Datastore" : lower.includes("redis") || lower.includes("elasticache") || lower.includes("memcache") ? "Cache" : lower.includes("sqs") || lower.includes("sns") || lower.includes("kafka") || lower.includes("pubsub") || lower.includes("servicebus") ? "Event Bus" : lower.includes("lb") || lower.includes("gateway") || lower.includes("cloudfront") || lower.includes("route53") ? "Gateway" : lower.includes("vpc") || lower.includes("subnet") || lower.includes("vnet") ? "Boundary" : lower.includes("s3") || lower.includes("storage") || lower.includes("bucket") ? "Storage" : "Service";
  return {
    key: slugifyModelKey(rName),
    name: rName,
    kind,
    systemGroup: "Terraform Infrastructure",
    description: `Terraform resource (${rType})`,
    owner: "Unassigned",
    criticality: kind === "Datastore" || kind === "Gateway" ? "Tier 1" : "Tier 2",
    lifecycle: "active",
    environment: "production",
    region: lower.includes("azurerm") ? "eastus" : "us-east-1",
    vpcName: kind === "Boundary" ? rName : "primary-vpc",
    subnetTier: kind === "Datastore" || kind === "Cache" ? "data" : kind === "Gateway" ? "edge" : kind === "Boundary" ? "none" : "app",
    database: kind === "Datastore" || kind === "Cache" ? rType : "",
    runtime: kind !== "Datastore" && kind !== "Cache" ? rType : "",
    tags: ["terraform"],
    source: "terraform",
    sourceRef,
    lastSyncedAt: ts,
    connections: []
  };
}
function computeImportDiffPreview(existingModels, incomingRecords, format, sourceLabel, warnings = []) {
  const existingByKey = new Map(existingModels.map((m) => [m.key, m]));
  const items = [];
  let newCount = 0;
  let changedCount = 0;
  let unchangedCount = 0;
  for (const rec of incomingRecords) {
    const key = slugifyModelKey(rec.key || rec.name || "resource");
    const prev = existingByKey.get(key);
    if (!prev) {
      newCount += 1;
      items.push({
        key,
        name: rec.name || key,
        change: "new",
        record: { ...rec, key },
        fieldDiffs: []
      });
    } else {
      const merged = { ...prev, ...rec, key };
      const diffs = computeModelFieldDiff(prev, merged).filter((d) => d.field !== "sourceRef");
      if (diffs.length > 0) {
        changedCount += 1;
        items.push({
          key,
          name: rec.name || prev.name,
          change: "changed",
          record: { ...rec, key },
          fieldDiffs: diffs
        });
      } else {
        unchangedCount += 1;
        items.push({
          key,
          name: prev.name,
          change: "unchanged",
          record: { ...rec, key },
          fieldDiffs: []
        });
      }
    }
  }
  return {
    format,
    sourceLabel,
    items,
    counts: { newCount, changedCount, unchangedCount, removedCount: 0 },
    warnings
  };
}

// server/routes/schemaGovernanceRoutes.ts
var VALID_CATEGORIES = new Set(
  ARCH_RULE_CATEGORY_META.map((c) => c.id)
);
var VALID_IMPORT_FORMATS = /* @__PURE__ */ new Set([
  "sql",
  "prisma",
  "terraform",
  "openapi",
  "csv",
  "json"
]);
var DEFAULT_MONITORED_GLOBS = [
  "**/*.tf",
  "**/*.tfvars",
  "**/terraform.tfstate*",
  "**/prisma/schema.prisma",
  "**/*.sql",
  "**/openapi*.json",
  "**/openapi*.yaml",
  "**/openapi*.yml",
  "**/docker-compose*.yml",
  "**/k8s/**/*.yaml",
  "**/infra/**/*"
];
function resolveGovernanceFile(dataDir) {
  const root = path11.resolve(dataDir);
  const target = path11.resolve(root, "schema-governance.json");
  if (!target.startsWith(root + path11.sep)) {
    throw new Error("Invalid governance store path.");
  }
  return target;
}
async function loadServerSchemaGovernance(dataDir) {
  const storage = getStorageAdapter({ dataDir });
  const legacyPath = resolveGovernanceFile(dataDir);
  const parsed = migrateJsonFileToStorage(storage, "schema", "governance", legacyPath) || storage.get("schema", "governance");
  if (!parsed) {
    return {
      models: [],
      rules: [],
      proposals: [],
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  return {
    models: Array.isArray(parsed.models) ? parsed.models : [],
    rules: Array.isArray(parsed.rules) ? parsed.rules : [],
    proposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function saveServerSchemaGovernance(dataDir, state) {
  const storage = getStorageAdapter({ dataDir });
  const payload = {
    models: state.models.slice(0, 500),
    rules: state.rules.slice(0, 200),
    proposals: state.proposals.slice(0, 120),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  storage.set("schema", "governance", payload);
}
function cleanJsonText(raw) {
  return raw.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "").trim();
}
function clampString(val, maxLen, fallback = "") {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen);
}
function safeModelContext(models) {
  return JSON.stringify(
    models.slice(0, 80).map((m) => ({
      key: m.key,
      name: m.name,
      kind: m.kind,
      owner: m.owner,
      criticality: m.criticality,
      lifecycle: m.lifecycle,
      region: m.region,
      vpcName: m.vpcName,
      subnetTier: m.subnetTier,
      runtime: m.runtime,
      database: m.database,
      slaTarget: m.slaTarget,
      tags: m.tags,
      connections: m.connections.map((c) => `${c.verb}:${c.targetModelKey}(${c.protocol || "unspecified"})`),
      description: m.description.slice(0, 240)
    }))
  );
}
function safeRuleContext(rules) {
  return JSON.stringify(
    rules.filter((r) => r.enabled).slice(0, 60).map((r) => ({
      code: r.code,
      title: r.title,
      category: r.category,
      severity: r.severity,
      checkKind: r.checkKind,
      description: r.description.slice(0, 240)
    }))
  );
}
function verifyGithubHmacSignature(req, secret) {
  const sigHeader = req.headers["x-hub-signature-256"];
  if (typeof sigHeader !== "string" || !sigHeader.startsWith("sha256=")) {
    return false;
  }
  const rawBody = req.rawBody;
  const payload = rawBody ?? Buffer.from(JSON.stringify(req.body || {}), "utf8");
  const expected = "sha256=" + crypto10.createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(sigHeader, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto10.timingSafeEqual(a, b);
}
var SCHEMA_GOVERNANCE_MCP_TOOLS = [
  {
    name: "list_models",
    description: "List canonical IT architecture model records from the Schema CMDB.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string" },
        region: { type: "string" }
      }
    }
  },
  {
    name: "get_model",
    description: "Retrieve a single canonical architecture model record by key.",
    inputSchema: {
      type: "object",
      properties: { key: { type: "string" } },
      required: ["key"]
    }
  },
  {
    name: "upsert_model",
    description: "Create or update a canonical architecture model record (read-write scope).",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string" },
        name: { type: "string" },
        kind: { type: "string" },
        owner: { type: "string" },
        description: { type: "string" },
        region: { type: "string" },
        vpcName: { type: "string" },
        subnetTier: { type: "string" },
        runtime: { type: "string" },
        database: { type: "string" }
      },
      required: ["name"]
    }
  },
  {
    name: "list_rules",
    description: "List active architecture governance rules across all 8 review categories.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "list_proposals",
    description: "List architecture change proposals and their review status.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "draft_proposal",
    description: "Create a draft architecture proposal record with BOM delta computation.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        summary: { type: "string" },
        planMarkdown: { type: "string" },
        appliedRuleCodes: { type: "array", items: { type: "string" } }
      },
      required: ["title"]
    }
  },
  {
    name: "get_bill_of_materials",
    description: "Get diff-aware Bill of Materials (added/modified/removed) for a proposal.",
    inputSchema: {
      type: "object",
      properties: { proposalId: { type: "string" } },
      required: ["proposalId"]
    }
  },
  {
    name: "run_review_agent",
    description: "Execute deterministic governance review rules against current or proposal models.",
    inputSchema: {
      type: "object",
      properties: { proposalId: { type: "string" } }
    }
  }
];
function registerSchemaGovernanceRoutes(app, deps) {
  const {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    extractCleanErrorMessage: extractCleanErrorMessage2
  } = deps;
  const AI_MODEL = "gemini-helium";
  app.get("/api/schema/governance", requireAuth("read"), async (_req, res) => {
    try {
      const state = await loadServerSchemaGovernance(dataDir);
      res.json({ ok: true, state });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "Failed to read schema governance state.")
      });
    }
  });
  app.put("/api/schema/governance", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body || {};
      const existing = await loadServerSchemaGovernance(dataDir);
      const next = {
        models: Array.isArray(body.models) ? body.models.slice(0, 500) : existing.models,
        rules: Array.isArray(body.rules) ? body.rules.slice(0, 200) : existing.rules,
        proposals: Array.isArray(body.proposals) ? body.proposals.slice(0, 120) : existing.proposals,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await saveServerSchemaGovernance(dataDir, next);
      res.json({ ok: true, updatedAt: next.updatedAt });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "Failed to persist schema governance snapshot.")
      });
    }
  });
  app.post("/api/schema/ai/review", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const models = Array.isArray(req.body?.models) ? req.body.models.slice(0, 120) : [];
    const rules = Array.isArray(req.body?.rules) ? req.body.rules.slice(0, 80) : [];
    const proposal = req.body?.proposal;
    if (models.length === 0 && !proposal?.planMarkdown) {
      res.status(400).json({
        ok: false,
        error: "Provide at least one architecture model record or proposal plan to review."
      });
      return;
    }
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }
    const reviewSchema = {
      type: "object",
      properties: {
        engineSummary: { type: "string" },
        findings: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ruleCode: { type: "string" },
              category: {
                type: "string",
                enum: ARCH_RULE_CATEGORY_META.map((c) => c.id)
              },
              severity: { type: "string", enum: ["must_fix", "optional"] },
              title: { type: "string" },
              detail: { type: "string" },
              affectedModelKeys: { type: "array", items: { type: "string" } },
              suggestedFix: { type: "string" }
            },
            required: [
              "ruleCode",
              "category",
              "severity",
              "title",
              "detail",
              "affectedModelKeys",
              "suggestedFix"
            ]
          }
        }
      },
      required: ["engineSummary", "findings"]
    };
    const promptInput = [
      "Review the following IT architecture proposal and canonical models against the active governance rules.",
      "Only report real, concrete findings grounded in the provided data. Do not invent resources that do not exist.",
      "Prefer citing exact active rule codes when relevant (or a concise code like AI-SEC-1 for a custom risk).",
      "Return at most 10 high-signal findings spanning the 8 categories where applicable.",
      "",
      proposal?.title ? `Proposal Title: ${clampString(proposal.title, 160)}` : "",
      proposal?.planMarkdown ? `Proposal Plan:
${clampString(proposal.planMarkdown, 6e3)}` : "",
      `Active Rules:
${safeRuleContext(rules)}`,
      `Models:
${safeModelContext(models)}`
    ].filter(Boolean).join("\n");
    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction: "You are an enterprise principal architecture review agent. Evaluate models and proposals rigorously across Business fit, Business sensitivity, Documentation, Standards alignment, Security, Availability and recovery, Cost, and Modernization. Return strict JSON matching the schema.",
        input: promptInput,
        generation_config: { thinking_level: "high" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: reviewSchema
        }
      });
      const rawText = interaction.output_text || "";
      const parsed = JSON.parse(cleanJsonText(rawText));
      const validKeys = new Set(models.map((m) => m.key));
      const aiFindings = (parsed.findings || []).slice(0, 12).map((f, idx) => ({
        id: `ai_find_${Date.now()}_${idx}`,
        ruleCode: clampString(f.ruleCode, 32, `AI-${idx + 1}`).toUpperCase(),
        category: f.category && VALID_CATEGORIES.has(f.category) ? f.category : "standards_alignment",
        severity: f.severity === "must_fix" ? "must_fix" : "optional",
        checkMode: "ai",
        title: clampString(f.title, 140, "AI governance observation"),
        detail: clampString(f.detail, 500, ""),
        affectedModelKeys: Array.isArray(f.affectedModelKeys) ? f.affectedModelKeys.map((k) => String(k)).filter((k) => validKeys.has(k) || k.length > 0).slice(0, 8) : [],
        suggestedFix: clampString(f.suggestedFix, 320, "Review against active architecture policy.")
      }));
      const deterministic = evaluateGovernanceRules(models, rules);
      const mergedFindings = [...deterministic, ...aiFindings];
      const categorySummary = computeReviewCategorySummary(mergedFindings, true);
      res.json({
        ok: true,
        model: AI_MODEL,
        engineSummary: clampString(
          parsed.engineSummary,
          400,
          `Combined ${deterministic.length} programmatic check(s) and ${aiFindings.length} AI finding(s).`
        ),
        aiFindings,
        findings: mergedFindings,
        categorySummary
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "AI Review Agent request failed.")
      });
    }
  });
  app.post("/api/schema/ai/proposal", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const prompt = clampString(req.body?.prompt, 2500);
    const models = Array.isArray(req.body?.models) ? req.body.models.slice(0, 80) : [];
    const rules = Array.isArray(req.body?.rules) ? req.body.rules.slice(0, 60) : [];
    if (!prompt) {
      res.status(400).json({ ok: false, error: "Describe the target architecture change to draft a proposal." });
      return;
    }
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }
    const proposalSchema = {
      type: "object",
      properties: {
        title: { type: "string" },
        summary: { type: "string" },
        planMarkdown: { type: "string" },
        appliedRuleCodes: { type: "array", items: { type: "string" } },
        changes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              action: { type: "string", enum: ["add", "update", "remove"] },
              key: { type: "string" },
              name: { type: "string" },
              kind: {
                type: "string",
                enum: [
                  "Gateway",
                  "Service",
                  "Datastore",
                  "Cache",
                  "Event Bus",
                  "Client",
                  "Storage",
                  "Boundary",
                  "ERD Table",
                  "External",
                  "Network",
                  "Component"
                ]
              },
              systemGroup: { type: "string" },
              description: { type: "string" },
              owner: { type: "string" },
              criticality: { type: "string", enum: ["Tier 1", "Tier 2", "Tier 3", "Infra"] },
              lifecycle: { type: "string", enum: ["planned", "active", "staging", "degraded", "deprecated", "retired"] },
              region: { type: "string" },
              vpcName: { type: "string" },
              subnetTier: { type: "string", enum: ["edge", "public", "app", "data", "isolated", "none"] },
              database: { type: "string" },
              runtime: { type: "string" },
              slaTarget: { type: "string" },
              tags: { type: "array", items: { type: "string" } },
              connectTo: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    targetModelKey: { type: "string" },
                    verb: {
                      type: "string",
                      enum: ["posts_to", "feeds", "reads_from", "replicates_to", "depends_on", "protects"]
                    },
                    protocol: { type: "string" }
                  },
                  required: ["targetModelKey", "verb"]
                }
              }
            },
            required: ["action", "key", "name", "kind", "description", "subnetTier"]
          }
        }
      },
      required: ["title", "summary", "planMarkdown", "appliedRuleCodes", "changes"]
    };
    const promptInput = [
      `Design Goal: ${prompt}`,
      "",
      "Use the existing canonical models and active rules below to draft a realistic, compliant target-state proposal.",
      'Use lowercase kebab-case keys. Set owner to "Unassigned" unless specified in the goal or existing model.',
      `Active Rules:
${safeRuleContext(rules)}`,
      `Current Models:
${safeModelContext(models)}`
    ].join("\n");
    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction: "You are a staff cloud architect drafting an Eraser-style 3-pane architecture proposal (Plan document + target model delta + Bill of Materials). Strictly comply with active governance rules (private subnets for datastores, kebab-case keys, protocols on links, async queues/DLQs where applicable).",
        input: promptInput,
        generation_config: { thinking_level: "high" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: proposalSchema
        }
      });
      const parsed = JSON.parse(cleanJsonText(interaction.output_text || ""));
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const targetByKey = new Map(models.map((m) => [m.key, { ...m }]));
      for (const ch of (parsed.changes || []).slice(0, 24)) {
        const key = slugifyModelKey(String(ch.key || ch.name || "resource"));
        const action = String(ch.action || "add");
        if (action === "remove") {
          targetByKey.delete(key);
          continue;
        }
        const prev = targetByKey.get(key);
        const rawConns = Array.isArray(ch.connectTo) ? ch.connectTo : [];
        const connections = rawConns.filter((c) => c && c.targetModelKey).slice(0, 12).map((c, idx) => ({
          id: `conn_${key}_${idx}`,
          verb: c.verb || "posts_to",
          targetModelKey: slugifyModelKey(String(c.targetModelKey)),
          protocol: c.protocol ? clampString(c.protocol, 40) : void 0
        }));
        const nextRec = {
          id: prev?.id || `mdl_${key}`,
          key,
          name: clampString(ch.name, 120, prev?.name || key),
          kind: ch.kind || prev?.kind || "Service",
          systemGroup: clampString(ch.systemGroup, 100, prev?.systemGroup || "Target Design"),
          description: clampString(ch.description, 800, prev?.description || ""),
          owner: clampString(ch.owner, 100, prev?.owner || "Unassigned"),
          capability: prev?.capability || "",
          criticality: ch.criticality || prev?.criticality || "Tier 1",
          lifecycle: ch.lifecycle || (action === "add" ? "planned" : prev?.lifecycle || "active"),
          environment: prev?.environment || "production",
          region: clampString(ch.region, 64, prev?.region || "us-east-1"),
          vpcName: clampString(ch.vpcName, 80, prev?.vpcName || "primary-vpc"),
          subnetTier: ch.subnetTier || prev?.subnetTier || "app",
          database: clampString(ch.database, 100, prev?.database || ""),
          runtime: clampString(ch.runtime, 100, prev?.runtime || ""),
          slaTarget: clampString(ch.slaTarget, 80, prev?.slaTarget || ""),
          tags: Array.isArray(ch.tags) ? ch.tags.map((t) => clampString(t, 40)).filter(Boolean).slice(0, 12) : prev?.tags || [],
          source: prev?.source || "manual",
          sourceRef: "ai-proposal-drafter",
          lastSyncedAt: prev?.lastSyncedAt || null,
          connections: connections.length > 0 ? connections : prev?.connections || [],
          linkedElementIds: prev?.linkedElementIds || [],
          customFields: prev?.customFields || {},
          rev: prev ? prev.rev + 1 : 1,
          createdAt: prev?.createdAt || now,
          updatedAt: now
        };
        targetByKey.set(key, nextRec);
      }
      const targetModels = Array.from(targetByKey.values());
      const bomDelta = computeProposalBomDelta(models, targetModels);
      res.json({
        ok: true,
        model: AI_MODEL,
        draft: {
          title: clampString(parsed.title, 160, "Proposed Architecture Change"),
          summary: clampString(parsed.summary, 400, ""),
          planMarkdown: clampString(parsed.planMarkdown, 2e4, `# Proposal

${prompt}`),
          appliedRuleCodes: Array.isArray(parsed.appliedRuleCodes) ? parsed.appliedRuleCodes.map((c) => clampString(c, 32).toUpperCase()).slice(0, 20) : [],
          targetModels,
          bomDelta
        }
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "AI Proposal Drafter request failed.")
      });
    }
  });
  app.post("/api/schema/ai/rules-extract", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const documentText = clampString(req.body?.documentText, 12e3);
    const sourceDocRef = clampString(req.body?.sourceDocRef, 140, "pasted-policy.md");
    if (!documentText) {
      res.status(400).json({ ok: false, error: "Paste policy, RFC, or standards Markdown to extract rules." });
      return;
    }
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }
    const rulesSchema = {
      type: "object",
      properties: {
        rules: {
          type: "array",
          items: {
            type: "object",
            properties: {
              code: { type: "string" },
              title: { type: "string" },
              description: { type: "string" },
              category: { type: "string", enum: ARCH_RULE_CATEGORY_META.map((c) => c.id) },
              severity: { type: "string", enum: ["must_fix", "optional"] },
              checkKind: { type: "string", enum: ["programmatic", "ai", "both"] },
              predicateKind: {
                type: "string",
                enum: [
                  "require_owner",
                  "require_sla",
                  "require_description",
                  "require_tags",
                  "require_naming_pattern",
                  "require_private_subnet_for_data",
                  "require_boundary_for_datastores",
                  "require_protocol_labels",
                  "require_no_orphans",
                  "require_no_secrets",
                  "require_async_queue_or_dlq",
                  "require_runtime_spec",
                  "require_non_deprecated_deps",
                  "custom_ai"
                ]
              },
              predicatePattern: { type: "string" },
              scopeTags: { type: "array", items: { type: "string" } }
            },
            required: ["code", "title", "description", "category", "severity", "checkKind", "predicateKind"]
          }
        }
      },
      required: ["rules"]
    };
    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction: "Extract concrete, enforceable IT architecture governance rules from the provided document. Use concise rule codes (e.g. SEC-101, STD-102, ARR-103) and map to a programmatic predicateKind when possible, otherwise custom_ai.",
        input: `Source document (${sourceDocRef}):

${documentText}`,
        generation_config: { thinking_level: "medium" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: rulesSchema
        }
      });
      const parsed = JSON.parse(cleanJsonText(interaction.output_text || ""));
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const extracted = (parsed.rules || []).slice(0, 20).map((r, idx) => {
        const code = clampString(r.code, 32, `POL-${100 + idx}`).toUpperCase().replace(/[^A-Z0-9_-]/g, "-");
        const rawCat = String(r.category || "standards_alignment");
        return {
          id: `rule_${code.toLowerCase()}_${Date.now()}_${idx}`,
          code,
          title: clampString(r.title, 140, code),
          description: clampString(r.description, 800, ""),
          category: VALID_CATEGORIES.has(rawCat) ? rawCat : "standards_alignment",
          severity: r.severity === "must_fix" ? "must_fix" : "optional",
          checkKind: r.checkKind === "programmatic" || r.checkKind === "ai" || r.checkKind === "both" ? r.checkKind : "ai",
          predicateKind: clampString(r.predicateKind, 64, "custom_ai"),
          predicatePattern: r.predicatePattern ? clampString(r.predicatePattern, 200) : void 0,
          scopeTags: Array.isArray(r.scopeTags) ? r.scopeTags.map((t) => clampString(t, 40)).filter(Boolean).slice(0, 10) : [],
          enabled: true,
          sourceDocRef,
          createdAt: now,
          updatedAt: now
        };
      });
      res.json({ ok: true, model: AI_MODEL, rules: extracted });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "Failed to extract rules from document.")
      });
    }
  });
  app.post("/api/schema/ai/map-edit", requireAuth("read-write"), aiAssistLimiter, async (req, res) => {
    const instruction = clampString(req.body?.instruction, 1200);
    const models = Array.isArray(req.body?.models) ? req.body.models.slice(0, 80) : [];
    if (!instruction) {
      res.status(400).json({ ok: false, error: "Enter a plain-language architecture change." });
      return;
    }
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }
    const editSchema = {
      type: "object",
      properties: {
        summary: { type: "string" },
        upserts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              key: { type: "string" },
              name: { type: "string" },
              kind: {
                type: "string",
                enum: [
                  "Gateway",
                  "Service",
                  "Datastore",
                  "Cache",
                  "Event Bus",
                  "Client",
                  "Storage",
                  "Boundary",
                  "ERD Table",
                  "External",
                  "Network",
                  "Component"
                ]
              },
              description: { type: "string" },
              owner: { type: "string" },
              region: { type: "string" },
              vpcName: { type: "string" },
              subnetTier: { type: "string", enum: ["edge", "public", "app", "data", "isolated", "none"] },
              runtime: { type: "string" },
              database: { type: "string" },
              connectToKey: { type: "string" },
              connectProtocol: { type: "string" }
            },
            required: ["key", "name", "kind", "subnetTier"]
          }
        },
        removeKeys: { type: "array", items: { type: "string" } }
      },
      required: ["summary", "upserts", "removeKeys"]
    };
    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction: "Apply the user\u2019s plain-language edit to the canonical architecture model list. Return concise upserts and removeKeys.",
        input: `Instruction: ${instruction}
Current Models:
${safeModelContext(models)}`,
        generation_config: { thinking_level: "medium" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: editSchema
        }
      });
      const parsed = JSON.parse(cleanJsonText(interaction.output_text || ""));
      res.json({
        ok: true,
        model: AI_MODEL,
        summary: clampString(parsed.summary, 300, "Applied architecture map edit."),
        upserts: Array.isArray(parsed.upserts) ? parsed.upserts.slice(0, 15) : [],
        removeKeys: Array.isArray(parsed.removeKeys) ? parsed.removeKeys.map(String).slice(0, 15) : []
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage2(err, "Failed to apply natural-language map edit.")
      });
    }
  });
  app.post("/api/schema/import/preview", requireAuth("read"), (req, res) => {
    const rawFormat = clampString(req.body?.format, 20, "sql").toLowerCase();
    if (!VALID_IMPORT_FORMATS.has(rawFormat)) {
      res.status(400).json({ ok: false, error: "Unsupported import format." });
      return;
    }
    const content = typeof req.body?.content === "string" ? req.body.content.slice(0, 2e5) : "";
    const sourceLabel = clampString(req.body?.sourceLabel, 120, `import.${rawFormat}`);
    const existingModels = Array.isArray(req.body?.existingModels) ? req.body.existingModels.slice(0, 500) : [];
    const { records, warnings } = parseSchemaImportToModels(content, rawFormat, sourceLabel);
    const preview = computeImportDiffPreview(
      existingModels,
      records,
      rawFormat,
      sourceLabel,
      warnings
    );
    res.json({ ok: true, preview });
  });
  app.post("/api/integrations/github/pr-sync", async (req, res, next) => {
    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET || "";
    const hasSig = typeof req.headers["x-hub-signature-256"] === "string";
    if (webhookSecret && hasSig) {
      if (!verifyGithubHmacSignature(req, webhookSecret)) {
        res.status(401).json({ ok: false, error: "Invalid GitHub webhook signature." });
        return;
      }
      next();
      return;
    }
    requireAuth("read-write")(req, res, next);
  }, async (req, res) => {
    const body = req.body || {};
    const changedFiles = Array.isArray(body.changedFiles) ? body.changedFiles.map((f) => String(f).slice(0, 260)).slice(0, 300) : [];
    const monitoredGlobs = Array.isArray(body.monitoredGlobs) && body.monitoredGlobs.length > 0 ? body.monitoredGlobs.map((g) => String(g).slice(0, 120)).slice(0, 40) : DEFAULT_MONITORED_GLOBS;
    const gate = evaluateEraserbotPrTrigger({
      changedFiles,
      monitoredGlobs,
      defaultBranch: clampString(body.defaultBranch, 80, "main"),
      baseBranch: clampString(body.baseBranch, 80, "main"),
      headBranch: clampString(body.headBranch, 120, "feat/update")
    });
    if (!gate.shouldRegenerate) {
      res.json({
        ok: true,
        skipped: true,
        creditsCharged: 0,
        matchedFiles: [],
        summary: gate.summary,
        reviewStatus: "neutral"
      });
      return;
    }
    const gov = await loadServerSchemaGovernance(dataDir);
    const activeRules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    const findings = evaluateGovernanceRules(gov.models, activeRules);
    const mustFixCount = findings.filter((f) => f.severity === "must_fix").length;
    res.json({
      ok: true,
      skipped: false,
      creditsCharged: gate.creditsCharged,
      matchedFiles: gate.matchedFiles,
      summary: gate.summary,
      reviewStatus: mustFixCount > 0 ? "changes_requested" : "approved",
      mustFixCount,
      optionalCount: findings.length - mustFixCount,
      suggestedProposal: {
        title: clampString(body.title, 140, `PR #${body.prNumber || 0}: Architecture sync`),
        repo: clampString(body.repo, 140, "connected-repo"),
        prNumber: Number(body.prNumber) || 0,
        branch: clampString(body.headBranch, 120, "feat/update"),
        commitSha: clampString(body.commitSha, 64, "HEAD")
      }
    });
  });
}

// server/routes/schemaPlatformRoutes.ts
import crypto11 from "crypto";
import path12 from "path";

// server/services/eraserbotPipeline.ts
function slugId(raw) {
  const clean = raw.trim().replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return clean || "Node";
}
function parseUnifiedDiffFiles(diffText) {
  const entries = [];
  let current = null;
  for (const line of diffText.split(/\r?\n/)) {
    const diffHeader = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
    if (diffHeader) {
      if (current) entries.push(current);
      current = {
        filename: diffHeader[2].trim(),
        status: "modified",
        addedLines: [],
        removedLines: []
      };
      continue;
    }
    const plusFile = line.match(/^\+\+\+\s+(?:b\/)?(.+)$/);
    if (plusFile && !current) {
      current = {
        filename: plusFile[1].trim(),
        status: "modified",
        addedLines: [],
        removedLines: []
      };
      continue;
    }
    if (!current) continue;
    if (line.startsWith("new file mode")) {
      current.status = "added";
    } else if (line.startsWith("deleted file mode")) {
      current.status = "removed";
    } else if (line.startsWith("+") && !line.startsWith("+++")) {
      current.addedLines.push(line.slice(1));
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      current.removedLines.push(line.slice(1));
    }
  }
  if (current) entries.push(current);
  return entries;
}
function iconForTerraformType(tfType) {
  const t = tfType.toLowerCase();
  if (t.includes("db") || t.includes("rds") || t.includes("sql") || t.includes("dynamo")) return "database";
  if (t.includes("redis") || t.includes("cache") || t.includes("elasticache")) return "redis";
  if (t.includes("s3") || t.includes("bucket") || t.includes("storage")) return "aws-s3";
  if (t.includes("sqs") || t.includes("sns") || t.includes("pubsub") || t.includes("kafka")) return "kafka";
  if (t.includes("lambda") || t.includes("function")) return "aws-lambda";
  if (t.includes("vpc") || t.includes("subnet") || t.includes("security_group")) return "shield";
  if (t.includes("lb") || t.includes("gateway") || t.includes("ingress")) return "globe";
  return "server";
}
function scanLinesForEntities(file, lines, change) {
  const out = [];
  const lower = file.filename.toLowerCase();
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("//") || line.startsWith("#") || line.startsWith("--")) continue;
    if (lower.endsWith(".sql")) {
      const m = line.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?([a-zA-Z0-9_.-]+)[`"']?/i);
      if (m) {
        out.push({ id: slugId(`tbl_${m[1]}`), name: m[1], source: "sql", icon: "database", change, file: file.filename });
      }
      continue;
    }
    if (lower.endsWith(".prisma")) {
      const m = line.match(/^model\s+([A-Za-z0-9_]+)\s*\{?/);
      if (m) {
        out.push({ id: slugId(`mdl_${m[1]}`), name: m[1], source: "prisma", icon: "database", change, file: file.filename });
      }
      continue;
    }
    if (lower.endsWith(".tf")) {
      const m = line.match(/^resource\s+"([^"]+)"\s+"([^"]+)"/);
      if (m) {
        out.push({
          id: slugId(`${m[1]}_${m[2]}`),
          name: `${m[2]} (${m[1]})`,
          source: "terraform",
          icon: iconForTerraformType(m[1]),
          change,
          file: file.filename
        });
      }
      continue;
    }
    if (lower.includes("openapi") || lower.includes("swagger")) {
      const m = line.match(/^["']?(\/[a-zA-Z0-9_/{}-]+)["']?\s*:/);
      if (m) {
        out.push({ id: slugId(`api_${m[1]}`), name: m[1], source: "openapi", icon: "globe", change, file: file.filename });
      }
      continue;
    }
    if (/\.(ts|js|mjs|cjs)$/.test(lower)) {
      const m = line.match(/\.(get|post|put|patch|delete)\(\s*['"`](\/api\/[^'"`]+)['"`]/i);
      if (m) {
        out.push({
          id: slugId(`rt_${m[1]}_${m[2]}`),
          name: `${m[1].toUpperCase()} ${m[2]}`,
          source: "route",
          icon: "server",
          change,
          file: file.filename
        });
      }
      continue;
    }
    if (lower.endsWith(".yaml") || lower.endsWith(".yml")) {
      const k8s = line.match(/^kind:\s*(Deployment|StatefulSet|Service|Ingress|CronJob)\b/i);
      if (k8s) {
        out.push({
          id: slugId(`k8s_${k8s[1]}_${out.length + 1}`),
          name: `K8s ${k8s[1]}`,
          source: "k8s",
          icon: k8s[1].toLowerCase() === "ingress" ? "globe" : "server",
          change,
          file: file.filename
        });
      }
    }
  }
  return out;
}
function extractArchitectureChanges(files) {
  const byId = /* @__PURE__ */ new Map();
  for (const file of files) {
    for (const e of scanLinesForEntities(file, file.removedLines, "removed")) {
      byId.set(e.id, e);
    }
    for (const e of scanLinesForEntities(file, file.addedLines, "added")) {
      const prev = byId.get(e.id);
      if (prev && prev.change === "removed") {
        byId.set(e.id, { ...e, change: "modified" });
      } else {
        byId.set(e.id, e);
      }
    }
  }
  return Array.from(byId.values()).slice(0, 60);
}
function synthesizeDslFromChanges(entities, title = "Eraserbot Architecture Sync") {
  const active = entities.filter((e) => e.change !== "removed");
  if (active.length === 0) {
    return `title ${title}
direction right
Repo [icon: github, color: white] > Monitor [icon: server, color: white]`;
  }
  const lines = [`title ${title}`, "direction right"];
  const groups = /* @__PURE__ */ new Map();
  for (const e of active) {
    const key = e.source === "sql" || e.source === "prisma" ? "DataLayer" : e.source === "terraform" || e.source === "k8s" ? "Infrastructure" : "ApiLayer";
    const arr = groups.get(key) || [];
    arr.push(e);
    groups.set(key, arr);
  }
  for (const [groupName, items] of groups.entries()) {
    lines.push(`${groupName} [color: white] {`);
    for (const item of items) {
      const cleanLabel = item.name.replace(/["\[\]]/g, "").slice(0, 36);
      lines.push(`  ${item.id} [label: "${cleanLabel}", icon: ${item.icon}, color: white]`);
    }
    lines.push("}");
  }
  const apiNodes = groups.get("ApiLayer") || [];
  const infraNodes = groups.get("Infrastructure") || [];
  const dataNodes = groups.get("DataLayer") || [];
  if (apiNodes[0] && dataNodes[0]) {
    lines.push(`${apiNodes[0].id} > ${dataNodes[0].id}: queries`);
  }
  if (apiNodes[0] && infraNodes[0]) {
    lines.push(`${apiNodes[0].id} > ${infraNodes[0].id}: deploys`);
  }
  if (infraNodes[0] && dataNodes[0]) {
    lines.push(`${infraNodes[0].id} > ${dataNodes[0].id}: persists`);
  }
  return lines.join("\n");
}
async function fetchGitHubPrFiles(repo, prNumber, token, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/pulls/${prNumber}/files?per_page=100`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Calque-Schema-Bot"
      }
    });
    if (!res.ok) return { ok: false, error: `GitHub PR files fetch failed (HTTP ${res.status})` };
    const data = await res.json();
    const files = data.map((f) => {
      const patch = typeof f.patch === "string" ? f.patch : "";
      const addedLines = [];
      const removedLines = [];
      for (const line of patch.split(/\r?\n/)) {
        if (line.startsWith("+") && !line.startsWith("+++")) addedLines.push(line.slice(1));
        else if (line.startsWith("-") && !line.startsWith("---")) removedLines.push(line.slice(1));
      }
      const status = f.status === "added" || f.status === "removed" || f.status === "renamed" ? f.status : "modified";
      return { filename: String(f.filename || "unknown"), status, addedLines, removedLines };
    });
    return { ok: true, files };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error fetching PR files" };
  }
}
async function commitDiagramToGitHubBranch(repo, branch, filePath, content, message, token, fetchImpl = fetch) {
  try {
    let sha;
    const getRes = await fetchImpl(
      `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "Calque-Schema-Bot"
        }
      }
    );
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }
    const putRes = await fetchImpl(`https://api.github.com/repos/${repo}/contents/${filePath}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "Calque-Schema-Bot"
      },
      body: JSON.stringify({
        message,
        branch,
        content: Buffer.from(content, "utf8").toString("base64"),
        ...sha ? { sha } : {}
      })
    });
    if (!putRes.ok) {
      return { committed: false, reason: `GitHub Contents API returned HTTP ${putRes.status}`, path: filePath };
    }
    const json = await putRes.json().catch(() => ({}));
    return { committed: true, path: filePath, url: json.content?.html_url };
  } catch (err) {
    return { committed: false, reason: err instanceof Error ? err.message : "Network error committing to Git", path: filePath };
  }
}
function buildEraserbotSummaryMarkdown(repo, entities, prNumber) {
  const added = entities.filter((e) => e.change === "added");
  const modified = entities.filter((e) => e.change === "modified");
  const removed = entities.filter((e) => e.change === "removed");
  const heading = prNumber ? `### Calque Schema Bot \u2014 PR #${prNumber} (\`${repo}\`)` : `### Calque Schema Bot \u2014 Architecture Diff (\`${repo}\`)`;
  const lines = [
    heading,
    "",
    `Detected **${added.length} added**, **${modified.length} modified**, and **${removed.length} removed** architecture component(s).`
  ];
  if (added.length > 0) {
    lines.push("", "**Added**", ...added.slice(0, 15).map((e) => `- \`[${e.source}]\` **${e.name}** (\`${e.file}\`)`));
  }
  if (modified.length > 0) {
    lines.push("", "**Modified**", ...modified.slice(0, 15).map((e) => `- \`[${e.source}]\` **${e.name}** (\`${e.file}\`)`));
  }
  if (removed.length > 0) {
    lines.push("", "**Removed**", ...removed.slice(0, 15).map((e) => `- \`[${e.source}]\` ~~${e.name}~~ (\`${e.file}\`)`));
  }
  return lines.join("\n");
}
async function runEraserbotPipeline(options) {
  const warnings = [];
  let mode = "dry-run";
  let files = [];
  if (options.unifiedDiff && options.unifiedDiff.trim()) {
    files = parseUnifiedDiffFiles(options.unifiedDiff);
  } else if (options.prNumber && options.githubToken) {
    const fetched = await fetchGitHubPrFiles(
      options.repo,
      options.prNumber,
      options.githubToken,
      options.fetchImpl
    );
    if (fetched.ok) {
      files = fetched.files;
      mode = "live-github";
    } else {
      warnings.push(fetched.error);
    }
  } else if (Array.isArray(options.changedFiles) && options.changedFiles.length > 0) {
    files = options.changedFiles.map((f) => ({
      filename: f,
      status: "modified",
      addedLines: [],
      removedLines: []
    }));
    warnings.push("No unified diff supplied \u2014 file names only analyzed (dry-run).");
  } else {
    warnings.push("No unifiedDiff provided and GITHUB_APP_TOKEN not configured (dry-run).");
  }
  const entities = extractArchitectureChanges(files);
  const dsl = synthesizeDslFromChanges(entities, options.title || options.repo);
  const svg = renderDiagramToSvg("cloud-architecture-diagram", {
    code: dsl,
    theme: "light",
    background: true
  });
  const summaryMarkdown = buildEraserbotSummaryMarkdown(options.repo, entities, options.prNumber);
  let gitCommit = {
    committed: false,
    reason: options.saveToGit ? "Dry-run or missing GITHUB_APP_TOKEN / branch" : "saveToGit disabled"
  };
  if (options.saveToGit && options.githubToken && options.branch) {
    const outPath = (options.outputPath || "docs/architecture/schema-diagram.svg").replace(/^\/+/, "");
    gitCommit = await commitDiagramToGitHubBranch(
      options.repo,
      options.branch,
      outPath,
      svg,
      `chore(schema): update architecture diagram (${entities.length} changes)`,
      options.githubToken,
      options.fetchImpl
    );
  }
  return {
    repo: options.repo,
    prNumber: options.prNumber,
    branch: options.branch,
    mode,
    filesAnalyzed: files.length,
    entities,
    dsl,
    svg,
    summaryMarkdown,
    gitCommit,
    warnings
  };
}

// server/routes/schemaPlatformRoutes.ts
function matchMonitorPaths(monitorPaths, changedFiles) {
  if (!monitorPaths || monitorPaths.length === 0) return changedFiles.length > 0;
  return changedFiles.some(
    (file) => monitorPaths.some((pattern) => {
      const clean = pattern.trim().replace(/^\.?\//, "").replace(/\*+$/, "");
      if (!clean) return false;
      const normFile = file.trim().replace(/^\.?\//, "");
      return normFile === clean || normFile.startsWith(clean);
    })
  );
}
function verifyGitHubSignature(rawPayload, signatureHeader, secret) {
  if (!signatureHeader || !secret) return false;
  const expected = `sha256=${crypto11.createHmac("sha256", secret).update(rawPayload).digest("hex")}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto11.timingSafeEqual(a, b);
}
var platformStoreLocks = /* @__PURE__ */ new Map();
function withPlatformStoreLock(dataDir, fn) {
  const key = path12.resolve(dataDir);
  const prev = platformStoreLocks.get(key) || Promise.resolve();
  const next = prev.catch(() => void 0).then(fn);
  platformStoreLocks.set(key, next.finally(() => {
    if (platformStoreLocks.get(key) === next) platformStoreLocks.delete(key);
  }));
  return next;
}
function safeString(v, maxLen) {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : "";
}
function hashToken(raw) {
  return crypto11.createHash("sha256").update(raw).digest("hex");
}
async function loadSchemaPlatformStore(dataDir) {
  const storage = getStorageAdapter({ dataDir });
  const legacyPath = path12.join(dataDir, "schema-platform.json");
  const parsed = migrateJsonFileToStorage(storage, "schema", "platform", legacyPath) || storage.get("schema", "platform");
  if (!parsed) {
    return { monitors: [], tokens: [], runs: [], seenDeliveries: [] };
  }
  return {
    monitors: Array.isArray(parsed.monitors) ? parsed.monitors : [],
    tokens: Array.isArray(parsed.tokens) ? parsed.tokens : [],
    runs: Array.isArray(parsed.runs) ? parsed.runs : [],
    seenDeliveries: Array.isArray(parsed.seenDeliveries) ? parsed.seenDeliveries : []
  };
}
async function saveSchemaPlatformStore(dataDir, store) {
  const storage = getStorageAdapter({ dataDir });
  storage.set("schema", "platform", store);
}
async function verifySchemaApiToken(dataDir, rawToken) {
  if (!rawToken || !rawToken.startsWith("cs_")) return { ok: false };
  const candidateHashBuf = Buffer.from(hashToken(rawToken), "hex");
  return withPlatformStoreLock(dataDir, async () => {
    const store = await loadSchemaPlatformStore(dataDir);
    const now = Date.now();
    const match = store.tokens.find((t) => {
      if (!t.tokenHash || typeof t.tokenHash !== "string") return false;
      const storedBuf = Buffer.from(t.tokenHash, "hex");
      if (storedBuf.length !== candidateHashBuf.length) return false;
      return crypto11.timingSafeEqual(storedBuf, candidateHashBuf);
    });
    if (!match) return { ok: false };
    if (match.expiresAt && Date.parse(match.expiresAt) <= now) return { ok: false };
    match.lastUsedAt = new Date(now).toISOString();
    await saveSchemaPlatformStore(dataDir, store);
    const scope = match.scope === "read" || match.scope === "admin" || match.scope === "read-write" ? match.scope : "read-write";
    return {
      ok: true,
      token: { id: match.id, label: match.label, prefix: match.prefix, scope }
    };
  });
}
var PLATFORM_MCP_TOOLS = [
  ...SCHEMA_GOVERNANCE_MCP_TOOLS,
  {
    name: "schema_list_monitors",
    description: "List configured Eraserbot / Schema Bot PR architecture monitors.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "schema_create_monitor",
    description: "Create a repository PR monitor that regenerates a canonical architecture diagram.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        repo: { type: "string" },
        prompt: { type: "string" },
        saveToGit: { type: "boolean" }
      },
      required: ["name", "repo", "prompt"]
    }
  },
  {
    name: "eraserbot_run_monitor",
    description: "Run the Eraserbot PR diff & architecture regeneration pipeline on a monitor or pasted unified diff.",
    inputSchema: {
      type: "object",
      properties: {
        monitorId: { type: "string" },
        repo: { type: "string" },
        prNumber: { type: "number" },
        branch: { type: "string" },
        unifiedDiff: { type: "string" },
        changedFiles: { type: "array", items: { type: "string" } },
        saveToGit: { type: "boolean" }
      },
      required: ["repo"]
    }
  },
  {
    name: "schema_list_versions",
    description: "List immutable server-side version snapshots for a Schema sceneId.",
    inputSchema: { type: "object", properties: { sceneId: { type: "string" } }, required: ["sceneId"] }
  },
  {
    name: "schema_save_version",
    description: "Save a new immutable version snapshot for a Schema sceneId.",
    inputSchema: {
      type: "object",
      properties: {
        sceneId: { type: "string" },
        label: { type: "string" },
        author: { type: "string" },
        elements: { type: "array" },
        proposalMarkdown: { type: "string" },
        architectureDsl: { type: "string" }
      },
      required: ["sceneId"]
    }
  },
  {
    name: "schema_diff_versions",
    description: "Compute structured element, doc, and DSL diff between two Schema version snapshots.",
    inputSchema: {
      type: "object",
      properties: {
        sceneId: { type: "string" },
        fromId: { type: "string" },
        toId: { type: "string" }
      },
      required: ["sceneId", "fromId", "toId"]
    }
  },
  {
    name: "schema_list_chats",
    description: "List persistent Schema AI chat threads stored in SQLite/Postgres.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "schema_render_diagram",
    description: "Deterministically render Architecture/Flowchart/ERD/Sequence/BPMN DSL into crisp SVG.",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string" },
        diagramType: { type: "string" },
        theme: { type: "string", enum: ["light", "dark"] }
      },
      required: ["code"]
    }
  },
  {
    name: "schema_import_models",
    description: "Parse and optionally commit SQL, Prisma, Terraform, OpenAPI, CSV, JSON, or YAML models into governance.",
    inputSchema: {
      type: "object",
      properties: {
        format: { type: "string" },
        content: { type: "string" },
        sourceLabel: { type: "string" },
        commit: { type: "boolean" }
      },
      required: ["format", "content"]
    }
  }
];
var VALID_IMPORT_FORMATS2 = /* @__PURE__ */ new Set([
  "sql",
  "prisma",
  "terraform",
  "openapi",
  "csv",
  "json"
]);
var VALID_MODEL_KINDS = /* @__PURE__ */ new Set([
  "Gateway",
  "Service",
  "Datastore",
  "Cache",
  "Event Bus",
  "Client",
  "Storage",
  "Boundary",
  "ERD Table",
  "External",
  "Network",
  "Component"
]);
function parseYamlModelsToJson(yamlText) {
  const items = [];
  let current = null;
  for (const rawLine of yamlText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("- ")) {
      if (current && Object.keys(current).length > 0) items.push(current);
      current = {};
      const rest = line.slice(2).trim();
      const idx = rest.indexOf(":");
      if (idx > 0) {
        current[rest.slice(0, idx).trim()] = rest.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      }
    } else if (current) {
      const idx = line.indexOf(":");
      if (idx > 0) {
        current[line.slice(0, idx).trim()] = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  if (current && Object.keys(current).length > 0) items.push(current);
  return JSON.stringify(items);
}
async function postGitHubPrComment(repo, prNumber, body, token, fetchImpl = fetch) {
  if (!token) {
    return { posted: false, reason: "GITHUB_APP_TOKEN not configured" };
  }
  if (!repo || !prNumber || prNumber <= 0) {
    return { posted: false, reason: "Missing repository or PR number" };
  }
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/issues/${prNumber}/comments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "Calque-Schema-Bot"
      },
      body: JSON.stringify({ body })
    });
    if (!res.ok) {
      return { posted: false, reason: `GitHub API returned HTTP ${res.status}` };
    }
    const json = await res.json().catch(() => ({}));
    return { posted: true, commentUrl: json.html_url };
  } catch (err) {
    return { posted: false, reason: err instanceof Error ? err.message : "Network error posting comment" };
  }
}
async function executeSchemaMcpTool(dataDir, toolName, args) {
  if (toolName === "schema_list_monitors") {
    const store = await loadSchemaPlatformStore(dataDir);
    return { ok: true, payload: store.monitors };
  }
  if (toolName === "schema_list_versions") {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, "");
    if (!sceneId) return { ok: false, code: -32602, message: "sceneId is required." };
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get("schema_versions", sceneId) || [];
    return {
      ok: true,
      payload: list.map(({ elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta }) => meta)
    };
  }
  if (toolName === "schema_save_version") {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, "");
    if (!sceneId) return { ok: false, code: -32602, message: "sceneId is required." };
    const elements = Array.isArray(args.elements) ? args.elements.slice(0, 2e3) : [];
    const storage = getStorageAdapter({ dataDir });
    const created = storage.transaction(() => {
      const existing = storage.get("schema_versions", sceneId) || [];
      const nextRev = existing.reduce((max, v) => Math.max(max, Number(v.rev) || 0), 0) + 1;
      const rec = {
        id: `ver_${crypto11.randomBytes(6).toString("hex")}`,
        sceneId,
        rev: nextRev,
        label: safeString(args.label, 120) || "MCP Checkpoint",
        author: safeString(args.author, 80) || "MCP Agent",
        elementCount: elements.length,
        elements,
        proposalMarkdown: typeof args.proposalMarkdown === "string" ? args.proposalMarkdown.slice(0, 2e5) : "",
        architectureDsl: typeof args.architectureDsl === "string" ? args.architectureDsl.slice(0, 12e4) : "",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      storage.set("schema_versions", sceneId, [rec, ...existing].slice(0, 100));
      return rec;
    });
    const { elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta } = created;
    return { ok: true, payload: meta };
  }
  if (toolName === "schema_diff_versions") {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, "");
    const fromId = safeString(args.fromId, 64);
    const toId = safeString(args.toId, 64);
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get("schema_versions", sceneId) || [];
    const fromVer = list.find((v) => v.id === fromId);
    const toVer = list.find((v) => v.id === toId);
    if (!fromVer || !toVer) return { ok: false, code: -32004, message: "One or both versions not found." };
    const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    const toMap = new Map(toVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    let addedCount = 0;
    let removedCount = 0;
    let changedCount = 0;
    for (const [id, raw] of toMap.entries()) {
      if (!fromMap.has(id)) addedCount += 1;
      else if (fromMap.get(id) !== raw) changedCount += 1;
    }
    for (const id of fromMap.keys()) if (!toMap.has(id)) removedCount += 1;
    return {
      ok: true,
      payload: {
        fromRev: fromVer.rev,
        toRev: toVer.rev,
        addedCount,
        removedCount,
        changedCount,
        markdownChanged: fromVer.proposalMarkdown !== toVer.proposalMarkdown,
        dslChanged: fromVer.architectureDsl !== toVer.architectureDsl
      }
    };
  }
  if (toolName === "schema_list_chats") {
    const storage = getStorageAdapter({ dataDir });
    return { ok: true, payload: storage.list("schema_chats").map((r) => r.value) };
  }
  if (toolName === "schema_render_diagram") {
    const code = typeof args.code === "string" ? args.code.slice(0, 12e4) : "";
    if (!code.trim()) return { ok: false, code: -32602, message: "code is required." };
    const dt = safeString(args.diagramType, 48) || "cloud-architecture-diagram";
    const theme = args.theme === "dark" ? "dark" : "light";
    const parsed = parseAnyDiagram(code, dt);
    if (!parsed.ok) return { ok: false, code: -32602, message: "Invalid diagram DSL." };
    const svg = renderDiagramToSvg(parsed.diagramType, { code, theme, background: true });
    return {
      ok: true,
      payload: {
        diagramType: parsed.diagramType,
        stats: { nodes: parsed.nodeCount, edges: parsed.edgeCount, groups: parsed.groupCount },
        svg
      }
    };
  }
  if (toolName === "schema_import_models") {
    const fmtRaw = safeString(args.format, 20).toLowerCase();
    const content = typeof args.content === "string" ? args.content.slice(0, 25e4) : "";
    if (!content.trim()) return { ok: false, code: -32602, message: "content is required." };
    const effectiveFormat = fmtRaw === "yaml" || fmtRaw === "yml" ? "json" : VALID_IMPORT_FORMATS2.has(fmtRaw) ? fmtRaw : "json";
    const effectiveContent = fmtRaw === "yaml" || fmtRaw === "yml" ? parseYamlModelsToJson(content) : content;
    const sourceLabel = safeString(args.sourceLabel, 120) || `mcp.${fmtRaw || "json"}`;
    const gov = await loadServerSchemaGovernance(dataDir);
    const { records, warnings } = parseSchemaImportToModels(effectiveContent, effectiveFormat, sourceLabel);
    const preview = computeImportDiffPreview(gov.models, records, effectiveFormat, sourceLabel, warnings);
    if (args.commit && records.length > 0) {
      const byKey = new Map(gov.models.map((m) => [m.key, m]));
      const now = (/* @__PURE__ */ new Date()).toISOString();
      for (const rec of records) {
        const key = rec.key || slugifyModelKey(rec.name || "model");
        const prev = byKey.get(key);
        byKey.set(
          key,
          prev ? { ...prev, ...rec, key, id: prev.id, rev: prev.rev + 1, createdAt: prev.createdAt, updatedAt: now, lastSyncedAt: now } : {
            id: rec.id || `mod_${crypto11.randomBytes(6).toString("hex")}`,
            key,
            name: rec.name || key,
            kind: rec.kind || "Component",
            systemGroup: rec.systemGroup || "Imported",
            description: rec.description || "",
            owner: rec.owner || "Unassigned",
            capability: rec.capability || "",
            criticality: rec.criticality || "Tier 2",
            lifecycle: rec.lifecycle || "active",
            environment: rec.environment || "production",
            region: rec.region || "us-east-1",
            vpcName: rec.vpcName || "main-vpc",
            subnetTier: rec.subnetTier || "app",
            database: rec.database || "",
            runtime: rec.runtime || "",
            slaTarget: rec.slaTarget || "",
            tags: Array.isArray(rec.tags) ? rec.tags : [effectiveFormat],
            source: rec.source || "csv",
            sourceRef: rec.sourceRef || sourceLabel,
            lastSyncedAt: now,
            connections: Array.isArray(rec.connections) ? rec.connections : [],
            linkedElementIds: Array.isArray(rec.linkedElementIds) ? rec.linkedElementIds : [],
            customFields: rec.customFields && typeof rec.customFields === "object" ? rec.customFields : {},
            rev: 1,
            createdAt: now,
            updatedAt: now
          }
        );
      }
      gov.models = Array.from(byKey.values());
      await saveServerSchemaGovernance(dataDir, gov);
    }
    return { ok: true, payload: { committed: Boolean(args.commit), parsedCount: records.length, preview, totalModels: gov.models.length } };
  }
  if (toolName === "eraserbot_run_monitor") {
    const repo = safeString(args.repo, 200);
    if (!repo) return { ok: false, code: -32602, message: "repo is required." };
    const result = await runEraserbotPipeline({
      repo,
      prNumber: typeof args.prNumber === "number" ? args.prNumber : void 0,
      branch: safeString(args.branch, 120) || void 0,
      unifiedDiff: typeof args.unifiedDiff === "string" ? args.unifiedDiff : void 0,
      changedFiles: Array.isArray(args.changedFiles) ? args.changedFiles.map((f) => safeString(f, 200)).filter(Boolean) : void 0,
      saveToGit: Boolean(args.saveToGit),
      githubToken: process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN
    });
    return { ok: true, payload: result };
  }
  if (toolName === "schema_create_monitor") {
    const name = safeString(args.name, 120);
    const repo = safeString(args.repo, 200);
    const prompt = safeString(args.prompt, 2e3);
    if (!name || !repo) {
      return { ok: false, code: -32602, message: "name and repo are required." };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const paths = Array.isArray(args.paths) ? args.paths.map((p) => safeString(p, 200)).filter(Boolean).slice(0, 20) : [];
    const record = {
      id: `mon_${crypto11.randomBytes(6).toString("hex")}`,
      name,
      repo,
      prompt: prompt || "Map architecture from repository.",
      paths,
      saveToGit: Boolean(args.saveToGit),
      active: true,
      createdAt: now,
      updatedAt: now
    };
    const store = await loadSchemaPlatformStore(dataDir);
    store.monitors = [record, ...store.monitors];
    await saveSchemaPlatformStore(dataDir, store);
    return { ok: true, payload: record };
  }
  if (toolName === "list_models") {
    const gov = await loadServerSchemaGovernance(dataDir);
    const kindFilter = safeString(args.kind, 40).toLowerCase();
    const regionFilter = safeString(args.region, 60).toLowerCase();
    const models = gov.models.filter((m) => {
      if (kindFilter && m.kind.toLowerCase() !== kindFilter) return false;
      if (regionFilter && m.region.toLowerCase() !== regionFilter) return false;
      return true;
    });
    return { ok: true, payload: { count: models.length, models } };
  }
  if (toolName === "get_model") {
    const key = safeString(args.key, 120);
    if (!key) return { ok: false, code: -32602, message: "key is required." };
    const gov = await loadServerSchemaGovernance(dataDir);
    const found = gov.models.find((m) => m.key === key || m.id === key);
    if (!found) return { ok: false, code: -32004, message: `Model not found: ${key}` };
    return { ok: true, payload: found };
  }
  if (toolName === "upsert_model") {
    const name = safeString(args.name, 140);
    if (!name) return { ok: false, code: -32602, message: "name is required." };
    const key = safeString(args.key, 120) || slugifyModelKey(name);
    const gov = await loadServerSchemaGovernance(dataDir);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existingIdx = gov.models.findIndex((m) => m.key === key);
    const rawKind = safeString(args.kind, 40);
    const kind = VALID_MODEL_KINDS.has(rawKind) ? rawKind : "Service";
    const rawTier = safeString(args.subnetTier, 20);
    const subnetTier = ["edge", "public", "app", "data", "isolated", "none"].includes(rawTier) ? rawTier : "app";
    let saved;
    if (existingIdx >= 0) {
      const prev = gov.models[existingIdx];
      saved = {
        ...prev,
        name,
        kind: args.kind !== void 0 ? kind : prev.kind,
        owner: args.owner !== void 0 ? safeString(args.owner, 100) : prev.owner,
        description: args.description !== void 0 ? safeString(args.description, 1e3) : prev.description,
        region: args.region !== void 0 ? safeString(args.region, 60) : prev.region,
        vpcName: args.vpcName !== void 0 ? safeString(args.vpcName, 100) : prev.vpcName,
        subnetTier: args.subnetTier !== void 0 ? subnetTier : prev.subnetTier,
        runtime: args.runtime !== void 0 ? safeString(args.runtime, 120) : prev.runtime,
        database: args.database !== void 0 ? safeString(args.database, 120) : prev.database,
        rev: prev.rev + 1,
        updatedAt: now
      };
      gov.models[existingIdx] = saved;
    } else {
      saved = {
        id: `mod_${crypto11.randomBytes(6).toString("hex")}`,
        key,
        name,
        kind,
        systemGroup: safeString(args.systemGroup, 100) || "Core Platform",
        description: safeString(args.description, 1e3) || "",
        owner: safeString(args.owner, 100) || "Unassigned",
        capability: safeString(args.capability, 100) || "",
        criticality: "Tier 2",
        lifecycle: "active",
        environment: "production",
        region: safeString(args.region, 60) || "us-east-1",
        vpcName: safeString(args.vpcName, 100) || "main-vpc",
        subnetTier,
        database: safeString(args.database, 120) || "",
        runtime: safeString(args.runtime, 120) || "",
        slaTarget: safeString(args.slaTarget, 40) || "",
        tags: ["mcp"],
        source: "manual",
        sourceRef: "mcp://upsert_model",
        lastSyncedAt: now,
        connections: [],
        linkedElementIds: [],
        customFields: {},
        rev: 1,
        createdAt: now,
        updatedAt: now
      };
      gov.models = [saved, ...gov.models];
    }
    await saveServerSchemaGovernance(dataDir, gov);
    return { ok: true, payload: { model: saved, created: existingIdx === -1 } };
  }
  if (toolName === "list_rules") {
    const gov = await loadServerSchemaGovernance(dataDir);
    const rules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    return { ok: true, payload: { count: rules.length, rules } };
  }
  if (toolName === "list_proposals") {
    const gov = await loadServerSchemaGovernance(dataDir);
    return { ok: true, payload: { count: gov.proposals.length, proposals: gov.proposals } };
  }
  if (toolName === "draft_proposal") {
    const title = safeString(args.title, 140);
    if (!title) return { ok: false, code: -32602, message: "title is required." };
    const gov = await loadServerSchemaGovernance(dataDir);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const targetModels = Array.isArray(args.targetModels) && args.targetModels.length > 0 ? args.targetModels : gov.models;
    const bomDelta = computeProposalBomDelta(gov.models, targetModels);
    const appliedRuleCodes = Array.isArray(args.appliedRuleCodes) ? args.appliedRuleCodes.map((c) => safeString(c, 40)).filter(Boolean) : [];
    const proposal = {
      id: `prop_${crypto11.randomBytes(6).toString("hex")}`,
      title,
      summary: safeString(args.summary, 600) || `Draft proposal for ${title}`,
      status: "draft",
      authorType: "mcp_agent",
      authorName: "MCP Agent",
      baseRevision: gov.models.reduce((max, m) => Math.max(max, m.rev || 1), 1),
      planMarkdown: safeString(args.planMarkdown, 8e3) || `## ${title}

${safeString(args.summary, 600)}`,
      appliedRuleCodes,
      bomDelta,
      targetModels,
      requiredApprovals: 1,
      reviewerDecisions: [],
      latestRunVersion: null,
      createdAt: now,
      updatedAt: now
    };
    gov.proposals = [proposal, ...gov.proposals];
    await saveServerSchemaGovernance(dataDir, gov);
    return { ok: true, payload: proposal };
  }
  if (toolName === "get_bill_of_materials") {
    const proposalId = safeString(args.proposalId, 80);
    if (!proposalId) return { ok: false, code: -32602, message: "proposalId is required." };
    const gov = await loadServerSchemaGovernance(dataDir);
    const proposal = gov.proposals.find((p) => p.id === proposalId);
    if (!proposal) return { ok: false, code: -32004, message: `Proposal not found: ${proposalId}` };
    const bom = proposal.bomDelta?.length ? proposal.bomDelta : computeProposalBomDelta(gov.models, proposal.targetModels || gov.models);
    return {
      ok: true,
      payload: {
        proposalId: proposal.id,
        title: proposal.title,
        added: bom.filter((i) => i.change === "added").length,
        modified: bom.filter((i) => i.change === "modified").length,
        removed: bom.filter((i) => i.change === "removed").length,
        items: bom
      }
    };
  }
  if (toolName === "run_review_agent") {
    const gov = await loadServerSchemaGovernance(dataDir);
    const proposalId = safeString(args.proposalId, 80);
    const proposal = proposalId ? gov.proposals.find((p) => p.id === proposalId) : void 0;
    if (proposalId && !proposal) {
      return { ok: false, code: -32004, message: `Proposal not found: ${proposalId}` };
    }
    const targetModels = proposal?.targetModels?.length ? proposal.targetModels : gov.models;
    const rules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    const findings = evaluateGovernanceRules(targetModels, rules);
    const summary = computeReviewCategorySummary(findings, false);
    const mustFixCount = findings.filter((f) => f.severity === "must_fix").length;
    return {
      ok: true,
      payload: {
        proposalId: proposal?.id || null,
        evaluatedModels: targetModels.length,
        evaluatedRules: rules.length,
        mustFixCount,
        optionalCount: findings.length - mustFixCount,
        status: mustFixCount > 0 ? "changes_requested" : "approved",
        categorySummary: summary,
        findings
      }
    };
  }
  return { ok: false, code: -32601, message: `Unsupported MCP tool: ${toolName || "unknown"}` };
}
function registerSchemaPlatformRoutes(app, opts) {
  const { dataDir, requireAuth } = opts;
  app.get("/api/schema/status", requireAuth("read"), async (_req, res) => {
    try {
      const [platform, gov] = await Promise.all([
        loadSchemaPlatformStore(dataDir),
        loadServerSchemaGovernance(dataDir)
      ]);
      res.json({
        ok: true,
        counts: {
          monitors: platform.monitors.length,
          activeMonitors: platform.monitors.filter((m) => m.active).length,
          tokens: platform.tokens.length,
          webhookRuns: platform.runs.length,
          models: gov.models.length,
          rules: gov.rules.length,
          proposals: gov.proposals.length
        },
        githubOAuthConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
        githubWebhookSecretConfigured: Boolean(process.env.GITHUB_WEBHOOK_SECRET),
        githubAppTokenConfigured: Boolean(process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN),
        env: {
          githubOAuthConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
          githubWebhookSecretConfigured: Boolean(process.env.GITHUB_WEBHOOK_SECRET),
          githubAppTokenConfigured: Boolean(process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN),
          notionOAuthConfigured: Boolean(process.env.NOTION_CLIENT_ID && process.env.NOTION_CLIENT_SECRET),
          confluenceOAuthConfigured: Boolean(process.env.CONFLUENCE_CLIENT_ID && process.env.CONFLUENCE_CLIENT_SECRET)
        },
        lastRun: platform.runs[0] || null
      });
    } catch {
      res.status(500).json({ error: "Unable to load Schema backend status." });
    }
  });
  app.get("/api/schema/monitors/runs", requireAuth("read"), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir);
      res.json({ ok: true, runs: store.runs });
    } catch {
      res.status(500).json({ error: "Unable to load monitor runs." });
    }
  });
  app.get("/api/schema/monitors", requireAuth("read"), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir);
      res.json({ ok: true, monitors: store.monitors });
    } catch {
      res.status(500).json({ error: "Unable to load monitors." });
    }
  });
  app.post("/api/schema/monitors", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const name = safeString(body.name, 120);
      const repo = safeString(body.repo, 200);
      const prompt = safeString(body.prompt, 2e3);
      if (!name || !repo) {
        res.status(400).json({ error: "Monitor name and repository are required." });
        return;
      }
      const paths = Array.isArray(body.paths) ? body.paths.map((p) => safeString(p, 200)).filter(Boolean).slice(0, 20) : [];
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const record = {
        id: `mon_${crypto11.randomBytes(6).toString("hex")}`,
        name,
        repo,
        prompt: prompt || "Map production VPC, ingress, API services, and primary databases.",
        paths,
        saveToGit: Boolean(body.saveToGit),
        active: true,
        createdAt: now,
        updatedAt: now
      };
      const store = await loadSchemaPlatformStore(dataDir);
      store.monitors = [record, ...store.monitors];
      await saveSchemaPlatformStore(dataDir, store);
      res.status(201).json({ ok: true, monitor: record });
    } catch {
      res.status(500).json({ error: "Unable to create monitor." });
    }
  });
  app.patch("/api/schema/monitors/:id", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const store = await loadSchemaPlatformStore(dataDir);
      const idx = store.monitors.findIndex((m) => m.id === id);
      if (idx === -1) {
        res.status(404).json({ error: "Monitor not found." });
        return;
      }
      const prev = store.monitors[idx];
      const updated = {
        ...prev,
        name: body.name !== void 0 ? safeString(body.name, 120) || prev.name : prev.name,
        repo: body.repo !== void 0 ? safeString(body.repo, 200) || prev.repo : prev.repo,
        prompt: body.prompt !== void 0 ? safeString(body.prompt, 2e3) || prev.prompt : prev.prompt,
        saveToGit: typeof body.saveToGit === "boolean" ? body.saveToGit : prev.saveToGit,
        active: typeof body.active === "boolean" ? body.active : prev.active,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      store.monitors[idx] = updated;
      await saveSchemaPlatformStore(dataDir, store);
      res.json({ ok: true, monitor: updated });
    } catch {
      res.status(500).json({ error: "Unable to update monitor." });
    }
  });
  app.delete("/api/schema/monitors/:id", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const store = await loadSchemaPlatformStore(dataDir);
      const next = store.monitors.filter((m) => m.id !== id);
      if (next.length === store.monitors.length) {
        res.status(404).json({ error: "Monitor not found." });
        return;
      }
      store.monitors = next;
      await saveSchemaPlatformStore(dataDir, store);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Unable to delete monitor." });
    }
  });
  app.post("/api/schema/monitors/:id/run", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const store = await loadSchemaPlatformStore(dataDir);
      const monitor = store.monitors.find((m) => m.id === id);
      if (!monitor) {
        res.status(404).json({ ok: false, error: "Monitor not found." });
        return;
      }
      const result = await runEraserbotPipeline({
        repo: monitor.repo,
        prNumber: typeof body.prNumber === "number" ? body.prNumber : void 0,
        branch: safeString(body.branch, 120) || void 0,
        title: monitor.name,
        unifiedDiff: typeof body.unifiedDiff === "string" ? body.unifiedDiff.slice(0, 25e4) : void 0,
        changedFiles: Array.isArray(body.changedFiles) ? body.changedFiles.map((f) => safeString(f, 200)).filter(Boolean).slice(0, 100) : void 0,
        saveToGit: typeof body.saveToGit === "boolean" ? body.saveToGit : monitor.saveToGit,
        githubToken: process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN
      });
      await withPlatformStoreLock(dataDir, async () => {
        const fresh = await loadSchemaPlatformStore(dataDir);
        const idx = fresh.monitors.findIndex((m) => m.id === id);
        if (idx >= 0) {
          fresh.monitors[idx] = {
            ...fresh.monitors[idx],
            lastRunAt: (/* @__PURE__ */ new Date()).toISOString(),
            lastStatus: result.entities.length > 0 ? "updated" : "no_arch_change",
            ...result.prNumber ? { lastPrNumber: result.prNumber } : {}
          };
        }
        fresh.runs = [
          {
            id: `run_${crypto11.randomBytes(6).toString("hex")}`,
            deliveryId: `manual_${Date.now()}`,
            repo: monitor.repo,
            event: result.mode === "live-github" ? "manual_pr_fetch" : "manual_dry_run",
            prNumber: result.prNumber,
            changedFilesCount: result.filesAnalyzed,
            matchedMonitors: result.entities.length > 0 ? 1 : 0,
            commentPosted: false,
            signatureVerified: result.mode === "live-github",
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          },
          ...fresh.runs || []
        ].slice(0, 100);
        await saveSchemaPlatformStore(dataDir, fresh);
      });
      res.json({ ok: true, result });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Pipeline run failed." });
    }
  });
  app.get("/api/schema/tokens", requireAuth("read"), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir);
      res.json({
        ok: true,
        tokens: store.tokens.map(({ id, label, prefix, scope, expiresAt, lastUsedAt, createdAt }) => ({
          id,
          label,
          prefix,
          scope: scope || "read-write",
          expiresAt: expiresAt || null,
          lastUsedAt: lastUsedAt || null,
          createdAt
        }))
      });
    } catch {
      res.status(500).json({ error: "Unable to load API tokens." });
    }
  });
  app.post("/api/schema/tokens", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const label = safeString(body.label, 80) || "CI / Diagramming Token";
      const secret = `cs_${crypto11.randomBytes(24).toString("base64url")}`;
      const prefix = secret.slice(0, 10);
      const rawScope = safeString(body.scope, 20);
      const scope = rawScope === "read" || rawScope === "admin" ? rawScope : "read-write";
      const expiresInDays = Number(body.expiresInDays);
      const expiresAt = Number.isFinite(expiresInDays) && expiresInDays > 0 && expiresInDays <= 365 ? new Date(Date.now() + expiresInDays * 864e5).toISOString() : void 0;
      const record = {
        id: `tok_${crypto11.randomBytes(6).toString("hex")}`,
        label,
        prefix,
        tokenHash: hashToken(secret),
        scope,
        expiresAt,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await withPlatformStoreLock(dataDir, async () => {
        const store = await loadSchemaPlatformStore(dataDir);
        store.tokens = [record, ...store.tokens];
        await saveSchemaPlatformStore(dataDir, store);
      });
      res.status(201).json({
        ok: true,
        token: {
          id: record.id,
          label: record.label,
          prefix: record.prefix,
          scope: record.scope,
          expiresAt: record.expiresAt || null,
          createdAt: record.createdAt
        },
        secret
      });
    } catch {
      res.status(500).json({ error: "Unable to create API token." });
    }
  });
  app.delete("/api/schema/tokens/:id", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const store = await loadSchemaPlatformStore(dataDir);
      const next = store.tokens.filter((t) => t.id !== id);
      if (next.length === store.tokens.length) {
        res.status(404).json({ error: "Token not found." });
        return;
      }
      store.tokens = next;
      await saveSchemaPlatformStore(dataDir, store);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Unable to revoke API token." });
    }
  });
  app.post("/api/schema/models/import", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const rawFormatInput = safeString(body.format, 20).toLowerCase();
      const sourceLabel = safeString(body.sourceLabel, 120) || `import.${rawFormatInput || "json"}`;
      const rawContent = typeof body.content === "string" ? body.content.slice(0, 25e4) : "";
      const commit = Boolean(body.commit);
      let effectiveFormat = "json";
      let effectiveContent = rawContent;
      if (rawFormatInput === "yaml" || rawFormatInput === "yml") {
        effectiveFormat = "json";
        effectiveContent = parseYamlModelsToJson(rawContent);
      } else if (VALID_IMPORT_FORMATS2.has(rawFormatInput)) {
        effectiveFormat = rawFormatInput;
      } else {
        res.status(400).json({ ok: false, error: `Unsupported import format: ${rawFormatInput || "missing"}` });
        return;
      }
      if (!rawContent.trim()) {
        res.status(400).json({ ok: false, error: "Import content cannot be empty." });
        return;
      }
      const gov = await loadServerSchemaGovernance(dataDir);
      const { records, warnings } = parseSchemaImportToModels(effectiveContent, effectiveFormat, sourceLabel);
      const preview = computeImportDiffPreview(gov.models, records, effectiveFormat, sourceLabel, warnings);
      let importedCount = 0;
      if (commit && records.length > 0) {
        const byKey = new Map(gov.models.map((m) => [m.key, m]));
        const now = (/* @__PURE__ */ new Date()).toISOString();
        for (const rec of records) {
          const recKey = rec.key || slugifyModelKey(rec.name || "model");
          const prev = byKey.get(recKey);
          if (prev) {
            byKey.set(recKey, {
              ...prev,
              ...rec,
              key: recKey,
              id: prev.id,
              rev: prev.rev + 1,
              createdAt: prev.createdAt,
              updatedAt: now,
              lastSyncedAt: now
            });
          } else {
            const normalized = {
              id: rec.id || `mod_${crypto11.randomBytes(6).toString("hex")}`,
              key: recKey,
              name: rec.name || recKey,
              kind: rec.kind || "Component",
              systemGroup: rec.systemGroup || "Imported",
              description: rec.description || "",
              owner: rec.owner || "Unassigned",
              capability: rec.capability || "",
              criticality: rec.criticality || "Tier 2",
              lifecycle: rec.lifecycle || "active",
              environment: rec.environment || "production",
              region: rec.region || "us-east-1",
              vpcName: rec.vpcName || "main-vpc",
              subnetTier: rec.subnetTier || "app",
              database: rec.database || "",
              runtime: rec.runtime || "",
              slaTarget: rec.slaTarget || "",
              tags: Array.isArray(rec.tags) ? rec.tags : [effectiveFormat],
              source: rec.source || "csv",
              sourceRef: rec.sourceRef || sourceLabel,
              lastSyncedAt: now,
              connections: Array.isArray(rec.connections) ? rec.connections : [],
              linkedElementIds: Array.isArray(rec.linkedElementIds) ? rec.linkedElementIds : [],
              customFields: rec.customFields && typeof rec.customFields === "object" ? rec.customFields : {},
              rev: 1,
              createdAt: now,
              updatedAt: now
            };
            byKey.set(recKey, normalized);
          }
          importedCount += 1;
        }
        gov.models = Array.from(byKey.values());
        await saveServerSchemaGovernance(dataDir, gov);
      }
      res.json({
        ok: true,
        committed: commit,
        importedCount,
        totalModels: gov.models.length,
        preview,
        records
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Unable to import models."
      });
    }
  });
  app.get("/api/mcp", (_req, res) => {
    res.json({
      ok: true,
      name: "calque-schema-mcp",
      version: "1.0.0",
      transport: "http",
      protocolVersion: "2024-11-05",
      tools: PLATFORM_MCP_TOOLS
    });
  });
  app.post("/api/mcp", requireAuth("read"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const method = safeString(body.method, 64);
    const id = body.id ?? null;
    if (method === "initialize") {
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "calque-schema-mcp", version: "1.0.0" }
        }
      });
      return;
    }
    if (method === "tools/list") {
      res.json({
        jsonrpc: "2.0",
        id,
        result: { tools: PLATFORM_MCP_TOOLS }
      });
      return;
    }
    if (method === "tools/call") {
      const params = body.params && typeof body.params === "object" ? body.params : {};
      const toolName = safeString(params.name, 80);
      const args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};
      try {
        const outcome = await executeSchemaMcpTool(dataDir, toolName, args);
        if (!outcome.ok) {
          res.json({
            jsonrpc: "2.0",
            id,
            error: { code: outcome.code, message: outcome.message }
          });
          return;
        }
        res.json({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(outcome.payload, null, 2) }]
          }
        });
      } catch (err) {
        res.json({
          jsonrpc: "2.0",
          id,
          error: { code: -32603, message: err instanceof Error ? err.message : "Internal MCP execution error." }
        });
      }
      return;
    }
    res.status(400).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: `Unsupported MCP method: ${method || "missing"}` }
    });
  });
  app.post("/api/schema/monitors/test", requireAuth("read"), async (req, res) => {
    try {
      const changedFiles = Array.isArray(req.body?.changedFiles) ? req.body.changedFiles.map((f) => safeString(f, 300)).filter(Boolean) : [];
      const repoFilter = safeString(req.body?.repo, 200).toLowerCase();
      const store = await loadSchemaPlatformStore(dataDir);
      const matches = store.monitors.filter((m) => m.active && (!repoFilter || m.repo.toLowerCase() === repoFilter)).filter((m) => matchMonitorPaths(m.paths, changedFiles)).map((m) => ({ id: m.id, name: m.name, repo: m.repo, paths: m.paths, saveToGit: m.saveToGit }));
      res.json({ ok: true, changedFiles, matchedCount: matches.length, matches });
    } catch {
      res.status(500).json({ error: "Unable to test monitor paths." });
    }
  });
  app.post(["/api/webhooks/github", "/api/webhooks/github/eraserbot"], async (req, res) => {
    try {
      const secret = process.env.GITHUB_WEBHOOK_SECRET || "";
      const raw = typeof req.rawBody === "string" ? req.rawBody : JSON.stringify(req.body || {});
      if (secret) {
        const sig = req.header("x-hub-signature-256");
        if (!verifyGitHubSignature(raw, sig, secret)) {
          res.status(401).json({ error: "Invalid webhook signature." });
          return;
        }
      }
      const deliveryId = safeString(req.header("x-github-delivery"), 100) || void 0;
      const eventName = safeString(req.header("x-github-event"), 60) || "pull_request";
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const repoObj = body.repository && typeof body.repository === "object" ? body.repository : {};
      const repoFull = safeString(repoObj.full_name, 200);
      const prObj = body.pull_request && typeof body.pull_request === "object" ? body.pull_request : {};
      const prNumber = typeof prObj.number === "number" ? prObj.number : void 0;
      const fileSet = /* @__PURE__ */ new Set();
      if (Array.isArray(body.changed_files)) {
        for (const f of body.changed_files) {
          const s = safeString(f, 300);
          if (s) fileSet.add(s);
        }
      }
      const pushCommitSources = [];
      if (body.head_commit && typeof body.head_commit === "object") {
        pushCommitSources.push(body.head_commit);
      }
      if (Array.isArray(body.commits)) {
        for (const c of body.commits) {
          if (c && typeof c === "object") pushCommitSources.push(c);
        }
      }
      for (const c of pushCommitSources) {
        for (const field of ["added", "modified", "removed"]) {
          const arr = c[field];
          if (Array.isArray(arr)) {
            for (const f of arr) {
              const s = safeString(f, 300);
              if (s) fileSet.add(s);
            }
          }
        }
      }
      const changedFiles = Array.from(fileSet);
      const outcome = await withPlatformStoreLock(dataDir, async () => {
        const store = await loadSchemaPlatformStore(dataDir);
        if (deliveryId && store.seenDeliveries.includes(deliveryId)) {
          return { duplicate: true, matched: [] };
        }
        const matched = [];
        const now = (/* @__PURE__ */ new Date()).toISOString();
        store.monitors = store.monitors.map((m) => {
          if (!m.active) return m;
          const repoMatches = !repoFull || m.repo.toLowerCase() === repoFull.toLowerCase();
          if (!repoMatches) return m;
          const pathMatches = matchMonitorPaths(m.paths, changedFiles.length ? changedFiles : ["*"]);
          if (!pathMatches && changedFiles.length > 0) return m;
          const updated = {
            ...m,
            lastRunAt: now,
            lastStatus: changedFiles.length > 0 ? "updated" : "no_arch_change",
            lastPrNumber: prNumber,
            updatedAt: now
          };
          matched.push(updated);
          return updated;
        });
        if (deliveryId) {
          store.seenDeliveries = [deliveryId, ...store.seenDeliveries].slice(0, 200);
        }
        const runRecord = {
          id: `run_${crypto11.randomBytes(6).toString("hex")}`,
          deliveryId,
          event: eventName,
          repo: repoFull || "unknown",
          prNumber,
          changedFilesCount: changedFiles.length,
          matchedMonitors: matched.length,
          signatureVerified: Boolean(secret),
          commentPosted: false,
          timestamp: now
        };
        store.runs = [runRecord, ...store.runs].slice(0, 100);
        await saveSchemaPlatformStore(dataDir, store);
        return { duplicate: false, matched, runId: runRecord.id };
      });
      if (outcome.duplicate) {
        res.json({ ok: true, duplicate: true, matchedMonitors: 0 });
        return;
      }
      const commentBody = outcome.matched.length === 0 ? "No active Schema monitors matched this Pull Request." : [
        "### Calque Schema Bot Update",
        `Matched **${outcome.matched.length}** architecture monitor(s)${prNumber ? ` on PR #${prNumber}` : ""}:`,
        ...outcome.matched.map((m) => `- **${m.name}** (\`${m.repo}\`) \u2014 status: \`${m.lastStatus}\``)
      ].join("\n");
      const prCommentResult = outcome.matched.length > 0 && prNumber ? await postGitHubPrComment(
        repoFull,
        prNumber,
        commentBody,
        process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN
      ) : { posted: false, reason: outcome.matched.length === 0 ? "No matching monitors" : "No PR number" };
      if (prCommentResult.posted && outcome.runId) {
        await withPlatformStoreLock(dataDir, async () => {
          const store = await loadSchemaPlatformStore(dataDir);
          const target = store.runs.find((r) => r.id === outcome.runId);
          if (target) {
            target.commentPosted = true;
            await saveSchemaPlatformStore(dataDir, store);
          }
        });
      }
      res.json({
        ok: true,
        duplicate: false,
        runId: outcome.runId,
        matchedMonitors: outcome.matched.length,
        signatureVerified: Boolean(secret),
        commentBody,
        commentPosted: prCommentResult.posted,
        commentPostReason: prCommentResult.reason,
        commentUrl: prCommentResult.commentUrl
      });
    } catch {
      res.status(500).json({ error: "Unable to process GitHub webhook." });
    }
  });
  const cleanSceneKey = (raw) => raw.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 120);
  app.get("/api/schema/versions/:sceneId", requireAuth("read"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    if (!sceneId) {
      res.status(400).json({ ok: false, error: "Valid sceneId is required." });
      return;
    }
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get("schema_versions", sceneId) || [];
    res.json({
      ok: true,
      sceneId,
      versions: list.map(({ elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta }) => meta)
    });
  });
  app.post("/api/schema/versions/:sceneId", requireAuth("read-write"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    if (!sceneId) {
      res.status(400).json({ ok: false, error: "Valid sceneId is required." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements.slice(0, 2e3) : [];
    const label = safeString(body.label, 120) || "Checkpoint";
    const author = safeString(body.author, 80) || "Schema User";
    const proposalMarkdown = typeof body.proposalMarkdown === "string" ? body.proposalMarkdown.slice(0, 2e5) : "";
    const architectureDsl = typeof body.architectureDsl === "string" ? body.architectureDsl.slice(0, 12e4) : "";
    const storage = getStorageAdapter({ dataDir });
    const created = storage.transaction(() => {
      const existing = storage.get("schema_versions", sceneId) || [];
      const nextRev = existing.reduce((max, v) => Math.max(max, v.rev || 0), 0) + 1;
      const rec = {
        id: `ver_${crypto11.randomBytes(6).toString("hex")}`,
        sceneId,
        rev: nextRev,
        label,
        author,
        elementCount: elements.length,
        elements,
        proposalMarkdown,
        architectureDsl,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      storage.set("schema_versions", sceneId, [rec, ...existing].slice(0, 100));
      return rec;
    });
    const { elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta } = created;
    res.status(201).json({ ok: true, version: meta });
  });
  app.get("/api/schema/versions/:sceneId/:versionId", requireAuth("read"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    const versionId = safeString(req.params.versionId, 64);
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get("schema_versions", sceneId) || [];
    const found = list.find((v) => v.id === versionId);
    if (!found) {
      res.status(404).json({ ok: false, error: "Version snapshot not found." });
      return;
    }
    res.json({ ok: true, version: found });
  });
  app.get("/api/schema/versions/:sceneId/:fromId/diff/:toId", requireAuth("read"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    const fromId = safeString(req.params.fromId, 64);
    const toId = safeString(req.params.toId, 64);
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get("schema_versions", sceneId) || [];
    const fromVer = list.find((v) => v.id === fromId);
    const toVer = list.find((v) => v.id === toId);
    if (!fromVer || !toVer) {
      res.status(404).json({ ok: false, error: "One or both version snapshots not found." });
      return;
    }
    const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    const toMap = new Map(toVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    let added = 0;
    let removed = 0;
    let changed = 0;
    for (const [id, raw] of toMap.entries()) {
      if (!fromMap.has(id)) added += 1;
      else if (fromMap.get(id) !== raw) changed += 1;
    }
    for (const id of fromMap.keys()) {
      if (!toMap.has(id)) removed += 1;
    }
    res.json({
      ok: true,
      fromRev: fromVer.rev,
      toRev: toVer.rev,
      addedCount: added,
      removedCount: removed,
      changedCount: changed,
      markdownChanged: fromVer.proposalMarkdown !== toVer.proposalMarkdown,
      dslChanged: fromVer.architectureDsl !== toVer.architectureDsl
    });
  });
  app.delete("/api/schema/versions/:sceneId/:versionId", requireAuth("read-write"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    const versionId = safeString(req.params.versionId, 64);
    const storage = getStorageAdapter({ dataDir });
    const deleted = storage.transaction(() => {
      const list = storage.get("schema_versions", sceneId) || [];
      const next = list.filter((v) => v.id !== versionId);
      if (next.length === list.length) return false;
      storage.set("schema_versions", sceneId, next);
      return true;
    });
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Version snapshot not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.get("/api/schema/chats", requireAuth("read"), (_req, res) => {
    const storage = getStorageAdapter({ dataDir });
    const rows = storage.list("schema_chats");
    res.json({ ok: true, chats: rows.map((r) => r.value) });
  });
  app.post("/api/schema/chats", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const storage = getStorageAdapter({ dataDir });
    const id = safeString(body.id, 64) || `chat_${crypto11.randomBytes(6).toString("hex")}`;
    const existing = storage.get("schema_chats", id);
    const role = body.role === "assistant" ? "assistant" : "user";
    const text = safeString(body.text, 8e3);
    if (!text) {
      res.status(400).json({ ok: false, error: 'Message "text" is required.' });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const thread = {
      id,
      title: safeString(body.title, 120) || existing?.title || text.slice(0, 60),
      sceneId: safeString(body.sceneId, 120) || existing?.sceneId,
      messages: [
        ...existing?.messages || [],
        { role, text, createdAt: now }
      ].slice(-100),
      updatedAt: now
    };
    storage.set("schema_chats", id, thread);
    res.status(existing ? 200 : 201).json({ ok: true, chat: thread });
  });
  app.delete("/api/schema/chats/:id", requireAuth("read-write"), (req, res) => {
    const id = safeString(req.params.id, 64);
    const storage = getStorageAdapter({ dataDir });
    if (!storage.delete("schema_chats", id)) {
      res.status(404).json({ ok: false, error: "Chat thread not found." });
      return;
    }
    res.json({ ok: true });
  });
}

// server/routes/collabCoreRoutes.ts
import crypto15 from "node:crypto";

// packages/storage/src/collabStore.ts
import crypto12 from "node:crypto";
function cleanSafeKey(raw, maxLen = 120) {
  return raw.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, maxLen);
}
function getYjsRoomSnapshot(storage, roomId) {
  return storage.get("yjs_snapshots", cleanSafeKey(roomId));
}
function saveBoardVersion(storage, input) {
  const fileKey = cleanSafeKey(input.fileId);
  return storage.transaction(() => {
    const list = storage.get("board_versions", fileKey) || [];
    const nextRev = list.reduce((max, v) => Math.max(max, v.rev || 0), 0) + 1;
    const rec = {
      id: `bver_${crypto12.randomBytes(6).toString("hex")}`,
      fileId: fileKey,
      rev: nextRev,
      label: (input.label || "Checkpoint").trim().slice(0, 120),
      authorLabel: (input.authorLabel || "User").trim().slice(0, 80),
      elementCount: input.elements.length,
      elements: input.elements.slice(0, 3e3),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("board_versions", fileKey, [rec, ...list].slice(0, 100));
    return rec;
  });
}
function computeBoardVersionDiff(fromVer, toVer) {
  const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
  const toMap = new Map(toVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
  let addedCount = 0;
  let removedCount = 0;
  let changedCount = 0;
  for (const [id, raw] of toMap.entries()) {
    if (!fromMap.has(id)) addedCount += 1;
    else if (fromMap.get(id) !== raw) changedCount += 1;
  }
  for (const id of fromMap.keys()) {
    if (!toMap.has(id)) removedCount += 1;
  }
  return { fromRev: fromVer.rev, toRev: toVer.rev, addedCount, removedCount, changedCount };
}

// packages/auth-sync/src/sharePass.ts
import crypto13 from "node:crypto";
function hashShareToken(rawToken) {
  return crypto13.createHash("sha256").update(rawToken).digest("hex");
}
function hashSharePassword(password) {
  const salt = crypto13.randomBytes(16).toString("hex");
  const derived = crypto13.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}
function verifySharePassword(password, storedHash) {
  const [salt, hex] = storedHash.split(":");
  if (!salt || !hex) return false;
  const derived = crypto13.scryptSync(password, salt, 32);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto13.timingSafeEqual(derived, expected);
}
function generateSharePass(input) {
  const plaintextToken = `csp_${crypto13.randomBytes(20).toString("base64url")}`;
  const role = input.role === "editor" || input.role === "commenter" ? input.role : "viewer";
  const expiresAt = typeof input.expiresInHours === "number" && input.expiresInHours > 0 ? new Date(Date.now() + input.expiresInHours * 36e5).toISOString() : void 0;
  const record = {
    id: `sp_${crypto13.randomBytes(6).toString("hex")}`,
    fileId: input.fileId,
    tokenHash: hashShareToken(plaintextToken),
    tokenPrefix: plaintextToken.slice(0, 10),
    role,
    passwordHash: input.password?.trim() ? hashSharePassword(input.password.trim()) : void 0,
    allowedDomains: (input.allowedDomains || []).map((d) => d.trim().toLowerCase().replace(/^@/, "")).filter(Boolean).slice(0, 20),
    expiresAt,
    maxUses: typeof input.maxUses === "number" && input.maxUses > 0 ? Math.floor(input.maxUses) : void 0,
    usesCount: 0,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  return { record, plaintextToken };
}
function evaluateSharePassAccess(pass, input = {}) {
  const now = input.nowMs ?? Date.now();
  if (pass.revokedAt) return { ok: false, status: 403, reason: "Share pass has been revoked." };
  if (pass.expiresAt && now > Date.parse(pass.expiresAt)) {
    return { ok: false, status: 403, reason: "Share pass has expired." };
  }
  if (pass.maxUses !== void 0 && pass.usesCount >= pass.maxUses) {
    return { ok: false, status: 403, reason: "Share pass reached its maximum uses." };
  }
  if (pass.allowedDomains.length > 0) {
    const email = (input.email || "").trim().toLowerCase();
    const domain = email.includes("@") ? email.split("@")[1] : "";
    if (!domain || !pass.allowedDomains.includes(domain)) {
      return { ok: false, status: 403, reason: "Email domain is not permitted by this share pass." };
    }
  }
  if (pass.passwordHash) {
    if (!input.password || !verifySharePassword(input.password, pass.passwordHash)) {
      return { ok: false, status: 403, reason: "Password required or incorrect." };
    }
  }
  return { ok: true, role: pass.role };
}

// server/services/mediaStore.ts
import crypto14 from "node:crypto";
import fs11 from "node:fs/promises";
import path13 from "node:path";
var ALLOWED_MIME = /* @__PURE__ */ new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/svg+xml", ".svg"],
  ["audio/webm", ".webm"],
  ["audio/mp4", ".m4a"],
  ["audio/mpeg", ".mp3"],
  ["video/webm", ".webm"],
  ["video/mp4", ".mp4"],
  ["application/pdf", ".pdf"]
]);
var MAX_BYTES = 25 * 1024 * 1024;
async function saveMediaObject(dataDir, input) {
  const mimeType = input.mimeType.split(";")[0].trim().toLowerCase();
  const ext2 = ALLOWED_MIME.get(mimeType);
  if (!ext2) {
    return { ok: false, error: `Unsupported media type: ${mimeType || "unknown"}` };
  }
  const cleanB64 = input.base64.replace(/^data:[^;]+;base64,/, "");
  const buf = Buffer.from(cleanB64, "base64");
  if (buf.length === 0) return { ok: false, error: "Media payload is empty." };
  if (buf.length > MAX_BYTES) return { ok: false, error: "Media payload exceeds 25 MiB limit." };
  if (mimeType === "image/png" && !buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { ok: false, error: "Invalid PNG file signature." };
  }
  if (mimeType === "image/jpeg" && !(buf[0] === 255 && buf[1] === 216 && buf[2] === 255)) {
    return { ok: false, error: "Invalid JPEG file signature." };
  }
  if (mimeType === "application/pdf" && buf.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return { ok: false, error: "Invalid PDF file signature." };
  }
  if (mimeType === "image/svg+xml" && /<script\b|on\w+\s*=|javascript:/i.test(buf.toString("utf8"))) {
    return { ok: false, error: "SVG payload rejected: active script content is not permitted." };
  }
  const key = `med_${Date.now()}_${crypto14.randomBytes(6).toString("hex")}${ext2}`;
  const mediaDir = path13.join(dataDir, "media");
  await fs11.mkdir(mediaDir, { recursive: true });
  await fs11.writeFile(path13.join(mediaDir, key), buf);
  await fs11.writeFile(path13.join(mediaDir, `${key}.mime`), mimeType, "utf8");
  return {
    ok: true,
    meta: {
      key,
      mimeType,
      bytes: buf.length,
      url: `/api/media/${key}`,
      backend: "local",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    }
  };
}
async function readMediaObject(dataDir, rawKey) {
  const safeKey = path13.basename(rawKey).replace(/[^a-zA-Z0-9_.-]/g, "");
  if (!safeKey || safeKey !== rawKey || safeKey.endsWith(".mime")) {
    return { ok: false };
  }
  const fullPath = path13.join(dataDir, "media", safeKey);
  try {
    const bytes = await fs11.readFile(fullPath);
    const mimeType = await fs11.readFile(`${fullPath}.mime`, "utf8").catch(() => "application/octet-stream");
    return { ok: true, bytes, mimeType: mimeType.trim() || "application/octet-stream" };
  } catch {
    return { ok: false };
  }
}

// server/services/redisPubSub.ts
import { EventEmitter } from "node:events";
var InMemoryRoomBus = class {
  constructor() {
    this.mode = "in-memory";
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(500);
  }
  publish(roomId, payload) {
    this.emitter.emit(`calque:room:${roomId}`, payload);
  }
  subscribe(roomId, handler) {
    const ch = `calque:room:${roomId}`;
    this.emitter.on(ch, handler);
    return () => {
      this.emitter.off(ch, handler);
    };
  }
  ping() {
    return true;
  }
  close() {
    this.emitter.removeAllListeners();
  }
};
var singleton = new InMemoryRoomBus();
function getRoomBroadcastBus() {
  return singleton;
}

// server/routes/collabCoreRoutes.ts
function safeStr(v, maxLen, fallback = "") {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : fallback;
}
function registerCollabCoreRoutes(app, deps) {
  const { appId, dataDir, requireAuth } = deps;
  const storage = getStorageAdapter({ dataDir });
  const bus = getRoomBroadcastBus();
  app.get("/api/ready", (_req, res) => {
    try {
      storage.set("_health", `ready_${appId}`, { ts: Date.now() });
      res.json({
        ok: true,
        ready: true,
        service: appId,
        storageEngine: storage.engine,
        pubsubMode: bus.mode,
        redisConfigured: Boolean(process.env.REDIS_URL),
        s3Configured: Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET),
        turnConfigured: Boolean(process.env.TURN_URLS)
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        ready: false,
        error: err instanceof Error ? err.message : "Storage unavailable"
      });
    }
  });
  app.get("/api/rooms/:roomId/snapshot", requireAuth("read"), (req, res) => {
    const snap = getYjsRoomSnapshot(storage, String(req.params.roomId || ""));
    if (!snap) {
      res.json({ ok: true, exists: false, snapshot: null });
      return;
    }
    res.json({ ok: true, exists: true, snapshot: snap });
  });
  app.get("/api/collections", requireAuth("read"), (_req, res) => {
    const rows = storage.list("board_collections");
    const items = rows.map((r) => r.value).filter((c) => c.appId === appId).sort((a, b) => a.sortOrder - b.sortOrder);
    res.json({ ok: true, collections: items });
  });
  app.post("/api/collections", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const name = safeStr(body.name, 100);
    if (!name) {
      res.status(400).json({ ok: false, error: "Collection name is required." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `col_${crypto15.randomBytes(6).toString("hex")}`,
      appId,
      name,
      icon: safeStr(body.icon, 40) || void 0,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 0,
      isPrivate: Boolean(body.isPrivate),
      createdAt: now,
      updatedAt: now
    };
    storage.set("board_collections", rec.id, rec);
    res.status(201).json({ ok: true, collection: rec });
  });
  app.patch("/api/collections/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const existing = storage.get("board_collections", id);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Collection not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...existing,
      name: body.name !== void 0 ? safeStr(body.name, 100, existing.name) : existing.name,
      icon: body.icon !== void 0 ? safeStr(body.icon, 40) : existing.icon,
      isPrivate: typeof body.isPrivate === "boolean" ? body.isPrivate : existing.isPrivate,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : existing.sortOrder,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("board_collections", id, updated);
    res.json({ ok: true, collection: updated });
  });
  app.delete("/api/collections/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage.delete("board_collections", id)) {
      res.status(404).json({ ok: false, error: "Collection not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.get("/api/boards/:fileId/versions", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const list = storage.get("board_versions", fileId) || [];
    res.json({
      ok: true,
      fileId,
      versions: list.map(({ elements: _e, ...meta }) => meta)
    });
  });
  app.post("/api/boards/:fileId/versions", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const created = saveBoardVersion(storage, {
      fileId,
      label: safeStr(body.label, 120) || "Checkpoint",
      authorLabel: safeStr(body.author, 80) || "User",
      elements
    });
    const { elements: _e, ...meta } = created;
    res.status(201).json({ ok: true, version: meta });
  });
  app.get("/api/boards/:fileId/versions/:versionId", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const vid = cleanSafeKey(String(req.params.versionId || ""), 64);
    const list = storage.get("board_versions", fileId) || [];
    const found = list.find((v) => v.id === vid);
    if (!found) {
      res.status(404).json({ ok: false, error: "Version not found." });
      return;
    }
    res.json({ ok: true, version: found });
  });
  app.get("/api/boards/:fileId/versions/:fromId/diff/:toId", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const list = storage.get("board_versions", fileId) || [];
    const fromVer = list.find((v) => v.id === String(req.params.fromId || ""));
    const toVer = list.find((v) => v.id === String(req.params.toId || ""));
    if (!fromVer || !toVer) {
      res.status(404).json({ ok: false, error: "One or both versions not found." });
      return;
    }
    res.json({ ok: true, ...computeBoardVersionDiff(fromVer, toVer) });
  });
  app.delete("/api/boards/:fileId/versions/:versionId", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const vid = cleanSafeKey(String(req.params.versionId || ""), 64);
    const list = storage.get("board_versions", fileId) || [];
    const next = list.filter((v) => v.id !== vid);
    if (next.length === list.length) {
      res.status(404).json({ ok: false, error: "Version not found." });
      return;
    }
    storage.set("board_versions", fileId, next);
    res.json({ ok: true });
  });
  app.get("/api/share-passes/:fileId", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const includeRevoked = req.query.includeRevoked === "1";
    const rows = storage.list("share_passes");
    const passes = rows.map((r) => r.value).filter((p) => p.fileId === fileId && (includeRevoked || !p.revokedAt)).map(({ tokenHash: _th, passwordHash: _ph, ...safe }) => ({
      ...safe,
      hasPassword: Boolean(_ph)
    }));
    res.json({ ok: true, passes });
  });
  app.post("/api/share-passes", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const fileId = cleanSafeKey(safeStr(body.fileId, 120));
    if (!fileId) {
      res.status(400).json({ ok: false, error: "fileId is required." });
      return;
    }
    const roleRaw = safeStr(body.role, 20);
    const { record, plaintextToken } = generateSharePass({
      fileId,
      role: roleRaw,
      password: typeof body.password === "string" ? body.password : void 0,
      allowedDomains: Array.isArray(body.allowedDomains) ? body.allowedDomains : [],
      expiresInHours: typeof body.expiresInHours === "number" ? body.expiresInHours : void 0,
      maxUses: typeof body.maxUses === "number" ? body.maxUses : void 0
    });
    storage.set("share_passes", record.id, record);
    const { tokenHash: _th, passwordHash: _ph, ...safe } = record;
    res.status(201).json({
      ok: true,
      pass: { ...safe, hasPassword: Boolean(_ph) },
      token: plaintextToken
    });
  });
  app.post("/api/share-passes/verify", (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rawToken = safeStr(body.token, 200);
    if (!rawToken) {
      res.status(400).json({ ok: false, error: "Share pass token is required." });
      return;
    }
    const targetHashBuf = Buffer.from(hashShareToken(rawToken), "hex");
    const hit = storage.list("share_passes").find((r) => {
      if (!r.value.tokenHash || r.value.tokenHash.length !== targetHashBuf.length * 2) return false;
      try {
        return crypto15.timingSafeEqual(Buffer.from(r.value.tokenHash, "hex"), targetHashBuf);
      } catch {
        return false;
      }
    });
    if (!hit) {
      res.status(404).json({ ok: false, error: "Share pass not found." });
      return;
    }
    const outcome = evaluateSharePassAccess(hit.value, {
      password: typeof body.password === "string" ? body.password : void 0,
      email: typeof body.email === "string" ? body.email : void 0
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ ok: false, error: outcome.reason });
      return;
    }
    const updated = { ...hit.value, usesCount: hit.value.usesCount + 1 };
    storage.set("share_passes", updated.id, updated);
    res.json({ ok: true, fileId: updated.fileId, role: outcome.role });
  });
  app.delete("/api/share-passes/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const found = storage.get("share_passes", id);
    if (!found) {
      res.status(404).json({ ok: false, error: "Share pass not found." });
      return;
    }
    storage.set("share_passes", id, { ...found, revokedAt: (/* @__PURE__ */ new Date()).toISOString() });
    res.json({ ok: true });
  });
  app.get("/api/boards/:fileId/comments", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const list = storage.get("board_comments", fileId) || [];
    res.json({ ok: true, comments: list });
  });
  app.post("/api/boards/:fileId/comments", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const text = safeStr(body.body, 4e3);
    if (!text) {
      res.status(400).json({ ok: false, error: "Comment body is required." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `cmt_${crypto15.randomBytes(6).toString("hex")}`,
      fileId,
      author: safeStr(body.author, 80) || "Guest",
      body: text,
      anchorX: typeof body.anchorX === "number" ? body.anchorX : void 0,
      anchorY: typeof body.anchorY === "number" ? body.anchorY : void 0,
      resolved: false,
      createdAt: now,
      updatedAt: now
    };
    const list = storage.get("board_comments", fileId) || [];
    storage.set("board_comments", fileId, [rec, ...list].slice(0, 500));
    bus.publish(fileId, { type: "comment_added", comment: rec });
    res.status(201).json({ ok: true, comment: rec });
  });
  app.patch("/api/boards/:fileId/comments/:id", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const cid = cleanSafeKey(String(req.params.id || ""), 64);
    const list = storage.get("board_comments", fileId) || [];
    const idx = list.findIndex((c) => c.id === cid);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: "Comment not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...list[idx],
      body: body.body !== void 0 ? safeStr(body.body, 4e3, list[idx].body) : list[idx].body,
      resolved: typeof body.resolved === "boolean" ? body.resolved : list[idx].resolved,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    list[idx] = updated;
    storage.set("board_comments", fileId, list);
    res.json({ ok: true, comment: updated });
  });
  app.delete("/api/boards/:fileId/comments/:id", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const cid = cleanSafeKey(String(req.params.id || ""), 64);
    const list = storage.get("board_comments", fileId) || [];
    const next = list.filter((c) => c.id !== cid);
    if (next.length === list.length) {
      res.status(404).json({ ok: false, error: "Comment not found." });
      return;
    }
    storage.set("board_comments", fileId, next);
    res.json({ ok: true });
  });
  app.post("/api/media/upload", requireAuth("read-write"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const base64 = typeof body.base64 === "string" ? body.base64 : "";
    const mimeType = safeStr(body.mimeType, 100);
    const out = await saveMediaObject(dataDir, { base64, mimeType });
    if (!out.ok) {
      res.status(400).json({ ok: false, error: out.error });
      return;
    }
    res.status(201).json({ ok: true, media: out.meta });
  });
  app.get("/api/media/:key", async (req, res) => {
    const found = await readMediaObject(dataDir, String(req.params.key || ""));
    if (!found.ok) {
      res.status(404).json({ ok: false, error: "Media object not found." });
      return;
    }
    res.setHeader("Content-Type", found.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (found.mimeType === "image/svg+xml" || found.mimeType === "application/pdf") {
      res.setHeader("Content-Disposition", "attachment");
    }
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.send(found.bytes);
  });
}

// server/routes/traceRoutes.ts
import crypto16 from "node:crypto";
function safeStr2(v, maxLen, fallback = "") {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : fallback;
}
function escapeJsxText(raw) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\{/g, "&#123;").replace(/\}/g, "&#125;");
}
function convertElementsToReactWireframe(title, elements) {
  const shapes = elements.filter((e) => !e.isDeleted && e.type !== "arrow" && e.type !== "line" && e.type !== "freedraw");
  const lines = shapes.slice(0, 40).map((el, idx) => {
    const label = escapeJsxText(safeStr2(el.text || el.name, 80, `Block ${idx + 1}`));
    if (el.type === "text") {
      return `      <p className="text-sm text-zinc-700">${label}</p>`;
    }
    return `      <div className="rounded-md border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-900">${label}</div>`;
  });
  const safeName = title.replace(/[^A-Za-z0-9]/g, "") || "TraceWireframe";
  return [
    `export function ${safeName}() {`,
    `  return (`,
    `    <section className="mx-auto max-w-4xl space-y-3 p-6 bg-white">`,
    `      <h1 className="text-xl font-semibold text-zinc-900">${escapeJsxText(title)}</h1>`,
    ...lines,
    `    </section>`,
    `  );`,
    `}`
  ].join("\n");
}
function safeSvgColor(raw, fallback) {
  const v = safeStr2(raw, 32, fallback);
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  if (/^(?:transparent|none|white|black|currentColor)$/i.test(v)) return v;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(v)) return v;
  return fallback;
}
function escapeXml2(raw) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function convertElementsToSchemaDsl(title, elements) {
  const active = elements.filter((e) => !e.isDeleted);
  const nodes = active.filter((e) => e.type !== "arrow" && e.type !== "line" && e.type !== "freedraw" && e.type !== "text");
  const arrows = active.filter((e) => e.type === "arrow" || e.type === "line");
  const keyById = /* @__PURE__ */ new Map();
  const usedKeys = /* @__PURE__ */ new Set();
  const lines = [`title ${safeStr2(title, 80, "From Trace")}`, "direction right"];
  nodes.slice(0, 80).forEach((n, idx) => {
    const rawId = String(n.id || `node_${idx + 1}`);
    const label = safeStr2(n.text || n.name, 64, `Node ${idx + 1}`).replace(/["\[\]\r\n]+/g, " ").trim();
    const baseKey = label.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 28) || `Node_${idx + 1}`;
    let key = baseKey;
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${baseKey.slice(0, 24)}_${suffix++}`;
    }
    usedKeys.add(key);
    keyById.set(rawId, key);
    const variant = safeStr2(n.shapeVariant, 32);
    const shapeAttr = variant === "cylinder" || /postgres|redis|mongo|db|database|sql/i.test(label) ? ", shape: cylinder" : n.type === "diamond" ? ", shape: diamond" : "";
    lines.push(`${key} [label: "${label}"${shapeAttr}, color: white]`);
  });
  for (const a of arrows.slice(0, 160)) {
    const sb = a.startBinding;
    const eb = a.endBinding;
    const s = sb?.elementId ? keyById.get(sb.elementId) : null;
    const t = eb?.elementId ? keyById.get(eb.elementId) : null;
    if (s && t && s !== t) {
      const edgeLabel = safeStr2(a.text, 40).replace(/[:\r\n]+/g, " ").trim();
      lines.push(edgeLabel ? `${s} > ${t}: ${edgeLabel}` : `${s} > ${t}`);
    }
  }
  return lines.join("\n");
}
function renderTraceElementsToSvg(elements, theme = "light") {
  const active = elements.filter((e) => !e.isDeleted && e.type !== "freedraw").slice(0, 400);
  const bg = theme === "dark" ? "#0d0e12" : "#f3f4f6";
  const cardBg = theme === "dark" ? "#161820" : "#ffffff";
  const strokeDefault = theme === "dark" ? "#cbd5e1" : "#141518";
  const textDefault = theme === "dark" ? "#f2f4f8" : "#141518";
  const byId = /* @__PURE__ */ new Map();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    const x = Number.isFinite(Number(el.x)) ? Number(el.x) : 0;
    const y = Number.isFinite(Number(el.y)) ? Number(el.y) : 0;
    const w = Math.max(24, Number.isFinite(Number(el.width)) ? Math.abs(Number(el.width)) : 120);
    const h = Math.max(24, Number.isFinite(Number(el.height)) ? Math.abs(Number(el.height)) : 56);
    if (typeof el.id === "string") byId.set(el.id, { cx: x + w / 2, cy: y + h / 2 });
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 800;
    maxY = 480;
  }
  const pad = 48;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(320, Math.min(4096, Math.ceil(maxX - minX + pad * 2)));
  const vh = Math.max(240, Math.min(4096, Math.ceil(maxY - minY + pad * 2)));
  const edges = [];
  const shapes = [];
  for (const el of active) {
    const x = Math.round(Number(el.x) || 0);
    const y = Math.round(Number(el.y) || 0);
    const w = Math.max(24, Math.round(Math.abs(Number(el.width) || 120)));
    const h = Math.max(24, Math.round(Math.abs(Number(el.height) || 56)));
    const stroke = safeSvgColor(el.strokeColor, strokeDefault);
    const fill = el.backgroundColor === "transparent" ? "none" : safeSvgColor(el.backgroundColor, cardBg);
    const rawLabel = safeStr2(el.text, 120).split("\n")[0] || "";
    const label = escapeXml2(rawLabel);
    if (el.type === "arrow" || el.type === "line") {
      const sb = el.startBinding;
      const eb = el.endBinding;
      const sp = sb?.elementId ? byId.get(sb.elementId) : null;
      const ep = eb?.elementId ? byId.get(eb.elementId) : null;
      const x1 = sp ? Math.round(sp.cx) : x;
      const y1 = sp ? Math.round(sp.cy) : y;
      const x2 = ep ? Math.round(ep.cx) : x + (Number(el.width) || 80);
      const y2 = ep ? Math.round(ep.cy) : y + (Number(el.height) || 0);
      edges.push(
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.5" ${el.type === "arrow" ? 'marker-end="url(#calque-arrow)"' : ""}/>`
      );
      continue;
    }
    if (el.type === "text") {
      const fontSize = Math.max(12, Math.min(48, Number(el.fontSize) || 16));
      if (label) {
        shapes.push(
          `<text x="${x}" y="${y + fontSize}" font-family="Plus Jakarta Sans, sans-serif" font-size="${fontSize}" font-weight="600" fill="${textDefault}">${label}</text>`
        );
      }
      continue;
    }
    if (el.type === "ellipse") {
      shapes.push(
        `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` + (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : "")
      );
      continue;
    }
    if (el.type === "diamond") {
      const pts = `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`;
      shapes.push(
        `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>` + (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : "")
      );
      continue;
    }
    shapes.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` + (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : "")
    );
  }
  const defs = `<defs><marker id="calque-arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0,0 L10,4 L0,8 Z" fill="${strokeDefault}"/></marker></defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">${defs}<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bg}"/>${edges.join("\n")}
${shapes.join("\n")}</svg>`;
}
function registerTraceRoutes(app, deps) {
  const { dataDir, requireAuth } = deps;
  const storage = getStorageAdapter({ dataDir });
  app.get("/api/trace/libraries", requireAuth("read"), (req, res) => {
    const scope = safeStr2(req.query.scope, 20);
    const items = storage.list("trace_libraries").map((r) => r.value).filter((lib) => !scope ? true : lib.scope === scope);
    res.json({ ok: true, libraries: items });
  });
  app.post("/api/trace/libraries", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const name = safeStr2(body.name, 120);
    if (!name) {
      res.status(400).json({ ok: false, error: "Library name is required." });
      return;
    }
    const rawScope = safeStr2(body.scope, 20);
    const scope = rawScope === "team" || rawScope === "public" ? rawScope : "personal";
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `lib_${crypto16.randomBytes(6).toString("hex")}`,
      scope,
      name,
      description: safeStr2(body.description, 400),
      items: Array.isArray(body.items) ? body.items.slice(0, 200) : [],
      installsCount: 0,
      createdAt: now,
      updatedAt: now
    };
    storage.set("trace_libraries", rec.id, rec);
    res.status(201).json({ ok: true, library: rec });
  });
  app.patch("/api/trace/libraries/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const existing = storage.get("trace_libraries", id);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Library not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...existing,
      name: body.name !== void 0 ? safeStr2(body.name, 120, existing.name) : existing.name,
      description: body.description !== void 0 ? safeStr2(body.description, 400) : existing.description,
      items: Array.isArray(body.items) ? body.items.slice(0, 200) : existing.items,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("trace_libraries", id, updated);
    res.json({ ok: true, library: updated });
  });
  app.delete("/api/trace/libraries/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage.delete("trace_libraries", id)) {
      res.status(404).json({ ok: false, error: "Library not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/api/trace/ai/sketch-to-code", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const title = safeStr2(body.title, 80, "TraceWireframe");
    const code = convertElementsToReactWireframe(title, elements);
    const genId = `tgen_${crypto16.randomBytes(6).toString("hex")}`;
    storage.set("trace_generations", genId, {
      id: genId,
      fileId: cleanSafeKey(safeStr2(body.fileId, 120, "untitled")),
      kind: "react",
      outputText: code,
      provider: "deterministic",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    res.json({ ok: true, id: genId, provider: "deterministic", code });
  });
  app.post("/api/trace/ai/sketch-to-schema", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const title = safeStr2(body.title, 80, "Trace Diagram");
    const dsl = convertElementsToSchemaDsl(title, elements);
    res.json({ ok: true, provider: "deterministic", dsl, targetRoute: "/app/schema" });
  });
  app.get("/api/trace/generations", requireAuth("read"), (req, res) => {
    const fileId = safeStr2(req.query.fileId, 120);
    const items = storage.list("trace_generations").map((r) => r.value).filter((g) => !fileId ? true : g.fileId === fileId).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 50);
    res.json({ ok: true, generations: items });
  });
  app.post("/api/trace/ai/beautify", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const raw = Array.isArray(body.elements) ? body.elements : [];
    if (raw.length > 2e3) {
      res.status(400).json({ ok: false, error: `Too many elements to beautify at once (${raw.length}; max 2,000).` });
      return;
    }
    const snap = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) / 8) * 8;
    const beautified = raw.map((el) => {
      const t = typeof el.type === "string" ? el.type : "";
      if (t === "arrow" || t === "line" || t === "freedraw") {
        return {
          ...el,
          roughness: 0,
          bowing: 0,
          strokeWidth: t === "freedraw" ? el.strokeWidth : 1.5
        };
      }
      if (t === "text") {
        return {
          ...el,
          x: el.x !== void 0 ? snap(el.x) : el.x,
          y: el.y !== void 0 ? snap(el.y) : el.y
        };
      }
      return {
        ...el,
        x: el.x !== void 0 ? snap(el.x) : el.x,
        y: el.y !== void 0 ? snap(el.y) : el.y,
        width: el.width !== void 0 ? Math.sign(Number(el.width) || 1) * Math.max(24, Math.abs(snap(el.width))) : el.width,
        height: el.height !== void 0 ? Math.sign(Number(el.height) || 1) * Math.max(24, Math.abs(snap(el.height))) : el.height,
        roughness: 0,
        bowing: 0,
        strokeWidth: 1.5,
        fillStyle: "solid"
      };
    });
    res.json({ ok: true, provider: "deterministic", elements: beautified, count: beautified.length });
  });
  app.post("/api/trace/export", requireAuth("read"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const theme = body.theme === "dark" ? "dark" : "light";
    const format = body.format === "png" ? "png" : body.format === "json" ? "json" : "svg";
    const svg = renderTraceElementsToSvg(elements, theme);
    if (format === "svg") {
      res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
      res.send(svg);
      return;
    }
    if (format === "png") {
      try {
        const resvgMod = await import("@resvg/resvg-js");
        const png = new resvgMod.Resvg(svg, { fitTo: { mode: "zoom", value: 2 } }).render().asPng();
        res.setHeader("Content-Type", "image/png");
        res.send(Buffer.from(png));
        return;
      } catch {
        res.status(501).json({ ok: false, error: "PNG rasterizer unavailable." });
        return;
      }
    }
    res.json({ ok: true, format: "svg", svg, elementCount: elements.length });
  });
}

// server/routes/huddleRoutes.ts
import crypto17 from "node:crypto";
function safeStr3(v, maxLen, fallback = "") {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : fallback;
}
function clusterStickiesDeterministically(stickies) {
  const buckets = /* @__PURE__ */ new Map();
  const RULES = [
    ["Performance & Speed", /\b(slow|latency|perf|speed|fast|load|timeout|cache|memory|cpu)\b/i],
    ["Reliability & Bugs", /\b(bug|crash|error|fail|broken|outage|incident|fix|flaky)\b/i],
    ["UX & Design", /\b(ui|ux|design|layout|mobile|color|font|button|onboarding|copy)\b/i],
    ["Process & Collaboration", /\b(meeting|review|retro|sprint|sync|docs|process|owner|handoff)\b/i],
    ["Security & Infra", /\b(auth|oauth|token|security|rbac|deploy|docker|ci|db|postgres|backup)\b/i]
  ];
  for (const s of stickies) {
    const matched = RULES.find(([, re]) => re.test(s.text))?.[0] || "General Ideas";
    const arr = buckets.get(matched) || [];
    arr.push(s.id);
    buckets.set(matched, arr);
  }
  return Array.from(buckets.entries()).map(([theme, stickyIds]) => ({ theme, stickyIds, count: stickyIds.length })).sort((a, b) => b.count - a.count);
}
function summarizeWorkshopStickies(stickies) {
  const decisions = [];
  const risks = [];
  const actionItems = [];
  for (const s of stickies) {
    const t = s.text.trim();
    if (!t) continue;
    if (/\b(decid|agree|ship|adopt|choose|approved)\b/i.test(t)) decisions.push(t);
    else if (/\b(risk|block|concern|worry|debt|fail|outage)\b/i.test(t)) risks.push(t);
    else if (/\b(todo|action|owner|will|should|follow[- ]up|fix|build|add)\b/i.test(t)) actionItems.push(t);
  }
  const summaryMarkdown = [
    `### Huddle Summary (${stickies.length} stickies analyzed)`,
    "",
    `**Decisions (${decisions.length})**`,
    ...decisions.length ? decisions.map((d) => `- ${d}`) : ["- _None tagged yet_"],
    "",
    `**Risks & Blockers (${risks.length})**`,
    ...risks.length ? risks.map((r) => `- ${r}`) : ["- _None identified_"],
    "",
    `**Action Items (${actionItems.length})**`,
    ...actionItems.length ? actionItems.map((a) => `- [ ] ${a}`) : ["- _None extracted yet_"]
  ].join("\n");
  return { decisions, risks, actionItems, summaryMarkdown };
}
function computeVoteTallies(vote) {
  const map = /* @__PURE__ */ new Map();
  for (const b of vote.ballots) {
    map.set(b.targetElementId, (map.get(b.targetElementId) || 0) + b.weight);
  }
  return Array.from(map.entries()).map(([targetElementId, totalVotes]) => ({ targetElementId, totalVotes })).sort((a, b) => b.totalVotes - a.totalVotes);
}
function safeCsvCell(raw) {
  let s = String(raw ?? "").replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
function registerHuddleRoutes(app, deps) {
  const { dataDir, requireAuth } = deps;
  const storage = getStorageAdapter({ dataDir });
  const bus = getRoomBroadcastBus();
  app.get("/api/huddle/sessions/:id", requireAuth("read"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const session = storage.get("huddle_sessions", id);
    if (!session) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const breakouts = storage.list("huddle_breakouts").map((r) => r.value).filter((b) => b.sessionId === id);
    const votes = storage.list("huddle_votes").map((r) => r.value).filter((v) => v.sessionId === id);
    const polls = storage.list("huddle_polls").map((r) => r.value).filter((p) => p.sessionId === id);
    res.json({ ok: true, session, breakouts, votes, polls });
  });
  app.get("/api/huddle/sessions", requireAuth("read"), (_req, res) => {
    const sessions2 = storage.list("huddle_sessions").map((r) => r.value);
    res.json({ ok: true, sessions: sessions2 });
  });
  app.post("/api/huddle/sessions", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const title = safeStr3(body.title, 160) || "Untitled Huddle";
    const fileId = cleanSafeKey(safeStr3(body.fileId, 120) || `ws_${crypto17.randomBytes(4).toString("hex")}`);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `hs_${crypto17.randomBytes(6).toString("hex")}`,
      fileId,
      title,
      templateId: safeStr3(body.templateId, 80) || void 0,
      status: "active",
      privateMode: Boolean(body.privateMode),
      timerSeconds: Math.max(30, Math.min(7200, Number(body.timerSeconds) || 300)),
      timerEndsAt: null,
      agenda: Array.isArray(body.agenda) ? body.agenda.slice(0, 30) : [],
      startedAt: now,
      updatedAt: now
    };
    storage.set("huddle_sessions", rec.id, rec);
    res.status(201).json({ ok: true, session: rec });
  });
  app.patch("/api/huddle/sessions/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const prev = storage.get("huddle_sessions", id);
    if (!prev) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const nextStatus = body.status === "active" || body.status === "paused" || body.status === "ended" ? body.status : prev.status;
    const updated = {
      ...prev,
      title: body.title !== void 0 ? safeStr3(body.title, 160, prev.title) : prev.title,
      status: nextStatus,
      privateMode: typeof body.privateMode === "boolean" ? body.privateMode : prev.privateMode,
      timerSeconds: Number.isFinite(Number(body.timerSeconds)) ? Math.max(0, Math.min(7200, Math.floor(Number(body.timerSeconds)))) : prev.timerSeconds,
      timerEndsAt: body.timerEndsAt === null ? null : typeof body.timerEndsAt === "string" ? body.timerEndsAt : prev.timerEndsAt,
      agenda: Array.isArray(body.agenda) ? body.agenda.slice(0, 40) : prev.agenda,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("huddle_sessions", id, updated);
    bus.publish(updated.fileId, { type: "session_updated", session: updated });
    res.json({ ok: true, session: updated });
  });
  app.post("/api/huddle/sessions/:id/breakouts", requireAuth("read-write"), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage.get("huddle_sessions", sessionId)) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rec = {
      id: `brk_${crypto17.randomBytes(6).toString("hex")}`,
      sessionId,
      name: safeStr3(body.name, 100) || "Breakout Room",
      targetSceneId: cleanSafeKey(safeStr3(body.targetSceneId, 120) || `brk_scene_${crypto17.randomBytes(4).toString("hex")}`),
      participantIds: Array.isArray(body.participantIds) ? body.participantIds.map((x) => safeStr3(x, 80)).filter(Boolean) : [],
      status: "open",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("huddle_breakouts", rec.id, rec);
    res.status(201).json({ ok: true, breakout: rec });
  });
  app.post("/api/huddle/sessions/:id/votes", requireAuth("read-write"), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage.get("huddle_sessions", sessionId)) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rec = {
      id: `vote_${crypto17.randomBytes(6).toString("hex")}`,
      sessionId,
      roundNum: Number.isFinite(Number(body.roundNum)) ? Number(body.roundNum) : 1,
      title: safeStr3(body.title, 120) || "Priority Vote",
      maxVotesPerUser: Math.max(1, Math.min(50, Number(body.maxVotesPerUser) || 3)),
      anonymous: body.anonymous !== false,
      status: "open",
      ballots: [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("huddle_votes", rec.id, rec);
    res.status(201).json({ ok: true, vote: { ...rec, tallies: [] } });
  });
  app.post("/api/huddle/votes/:vid/ballot", requireAuth("read-write"), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ""), 64);
    const vote = storage.get("huddle_votes", vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: "Voting round not found." });
      return;
    }
    if (vote.status !== "open") {
      res.status(409).json({ ok: false, error: "Voting round is closed." });
      return;
    }
    const parentSession = storage.get("huddle_sessions", vote.sessionId);
    if (parentSession && parentSession.status === "ended") {
      res.status(409).json({ ok: false, error: "Session has already ended." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const voterKey = safeStr3(body.voterKey, 80);
    const targetElementId = safeStr3(body.targetElementId, 120);
    if (!voterKey || !targetElementId) {
      res.status(400).json({ ok: false, error: "voterKey and targetElementId are required." });
      return;
    }
    const weight = Math.max(1, Math.min(10, Math.floor(Number(body.weight) || 1)));
    const usedByVoter = vote.ballots.filter((b) => b.voterKey === voterKey).reduce((sum, b) => sum + b.weight, 0);
    if (usedByVoter + weight > vote.maxVotesPerUser) {
      res.status(409).json({
        ok: false,
        error: `Vote limit exceeded (${vote.maxVotesPerUser} max per participant).`
      });
      return;
    }
    const dupIdx = vote.ballots.findIndex((b) => b.voterKey === voterKey && b.targetElementId === targetElementId);
    if (dupIdx >= 0) {
      res.status(409).json({ ok: false, error: "Already voted for this item in this round." });
      return;
    }
    vote.ballots.push({ voterKey, targetElementId, weight });
    storage.set("huddle_votes", vid, vote);
    res.json({ ok: true, remainingVotes: vote.maxVotesPerUser - (usedByVoter + weight), ballotCount: vote.ballots.length });
  });
  app.post("/api/huddle/votes/:vid/reveal", requireAuth("read-write"), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ""), 64);
    const vote = storage.get("huddle_votes", vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: "Voting round not found." });
      return;
    }
    vote.status = "revealed";
    storage.set("huddle_votes", vid, vote);
    res.json({ ok: true, status: "revealed", tallies: computeVoteTallies(vote) });
  });
  app.get("/api/huddle/votes/:vid/export", requireAuth("read"), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ""), 64);
    const vote = storage.get("huddle_votes", vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: "Voting round not found." });
      return;
    }
    const tallies = computeVoteTallies(vote);
    const csv = [
      "target_element_id,total_votes",
      ...tallies.map((t) => `${safeCsvCell(t.targetElementId)},${t.totalVotes}`)
    ].join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="vote-${vid}.csv"`);
    res.send(csv);
  });
  app.post("/api/huddle/sessions/:id/polls", requireAuth("read-write"), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage.get("huddle_sessions", sessionId)) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const question = safeStr3(body.question, 240);
    const rawOpts = Array.isArray(body.options) ? body.options : [];
    const options = rawOpts.map((o, idx) => ({ id: `opt_${idx + 1}`, label: safeStr3(typeof o === "string" ? o : o?.label, 120) })).filter((o) => o.label);
    if (!question || options.length < 2) {
      res.status(400).json({ ok: false, error: "question and at least 2 options are required." });
      return;
    }
    const rec = {
      id: `poll_${crypto17.randomBytes(6).toString("hex")}`,
      sessionId,
      question,
      options,
      allowMultiple: Boolean(body.allowMultiple),
      anonymous: body.anonymous !== false,
      status: "open",
      responses: [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("huddle_polls", rec.id, rec);
    res.status(201).json({ ok: true, poll: rec });
  });
  app.post("/api/huddle/polls/:pid/respond", requireAuth("read-write"), (req, res) => {
    const pid = cleanSafeKey(String(req.params.pid || ""), 64);
    const poll = storage.get("huddle_polls", pid);
    if (!poll || poll.status !== "open") {
      res.status(404).json({ ok: false, error: "Open poll not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const voterKey = safeStr3(body.voterKey, 80);
    const validIds = new Set(poll.options.map((o) => o.id));
    const optionIds = (Array.isArray(body.optionIds) ? body.optionIds : []).map((x) => safeStr3(x, 40)).filter((id) => validIds.has(id));
    if (!voterKey || optionIds.length === 0) {
      res.status(400).json({ ok: false, error: "voterKey and valid optionIds are required." });
      return;
    }
    const nextIds = poll.allowMultiple ? optionIds : [optionIds[0]];
    poll.responses = [...poll.responses.filter((r) => r.voterKey !== voterKey), { voterKey, optionIds: nextIds }];
    storage.set("huddle_polls", pid, poll);
    const counts = Object.fromEntries(poll.options.map((o) => [o.id, poll.responses.filter((r) => r.optionIds.includes(o.id)).length]));
    res.json({ ok: true, totalResponses: poll.responses.length, counts });
  });
  app.get("/api/huddle/talktracks", requireAuth("read"), (req, res) => {
    const fileId = safeStr3(req.query.fileId, 120);
    const items = storage.list("talktracks").map((r) => r.value).filter((t) => !fileId ? true : t.fileId === fileId);
    res.json({ ok: true, talktracks: items });
  });
  app.post("/api/huddle/talktracks", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const fileId = cleanSafeKey(safeStr3(body.fileId, 120));
    const mediaStorageKey = safeStr3(body.mediaStorageKey, 160);
    if (!fileId || !mediaStorageKey) {
      res.status(400).json({ ok: false, error: "fileId and mediaStorageKey are required." });
      return;
    }
    const rec = {
      id: `tt_${crypto17.randomBytes(6).toString("hex")}`,
      fileId,
      title: safeStr3(body.title, 160) || "Board Walkthrough",
      mediaStorageKey,
      mimeType: safeStr3(body.mimeType, 80) || "audio/webm",
      durationSec: Math.max(0, Math.round(Number(body.durationSec) || 0)),
      frameMarkers: Array.isArray(body.frameMarkers) ? body.frameMarkers.slice(0, 60) : [],
      aiSummary: null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("talktracks", rec.id, rec);
    res.status(201).json({ ok: true, talktrack: rec });
  });
  app.post("/api/huddle/talktracks/:id/transcribe", requireAuth("read-write"), (_req, res) => {
    if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) {
      res.status(503).json({
        ok: false,
        code: "AI_NOT_CONFIGURED",
        error: "Set GEMINI_API_KEY or OPENAI_API_KEY to transcribe Talktrack audio."
      });
      return;
    }
    res.status(501).json({ ok: false, error: "Wire live transcription worker via configured AI key." });
  });
  app.delete("/api/huddle/talktracks/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage.delete("talktracks", id)) {
      res.status(404).json({ ok: false, error: "Talktrack not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/api/huddle/ai/cluster", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const stickies = Array.isArray(body.stickies) ? body.stickies : [];
    res.json({ ok: true, provider: "deterministic", clusters: clusterStickiesDeterministically(stickies) });
  });
  app.post("/api/huddle/ai/summarize", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const stickies = Array.isArray(body.stickies) ? body.stickies : [];
    res.json({ ok: true, provider: "deterministic", ...summarizeWorkshopStickies(stickies) });
  });
  app.get("/api/huddle/action-items", requireAuth("read"), (req, res) => {
    const fileId = safeStr3(req.query.fileId, 120);
    const items = storage.list("action_items").map((r) => r.value).filter((it) => !fileId ? true : it.fileId === fileId);
    res.json({ ok: true, items });
  });
  app.post("/api/huddle/action-items", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const fileId = cleanSafeKey(safeStr3(body.fileId, 120) || "default");
    const title = safeStr3(body.title, 200);
    if (!title) {
      res.status(400).json({ ok: false, error: "Action item title is required." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `act_${crypto17.randomBytes(6).toString("hex")}`,
      fileId,
      sourceElementId: safeStr3(body.sourceElementId, 120) || void 0,
      title,
      assigneeLabel: safeStr3(body.assigneeLabel, 80) || void 0,
      priority: body.priority === "low" || body.priority === "high" || body.priority === "urgent" ? body.priority : "medium",
      status: "open",
      syncStatus: "local",
      createdAt: now,
      updatedAt: now
    };
    storage.set("action_items", rec.id, rec);
    res.status(201).json({ ok: true, item: rec });
  });
  app.patch("/api/huddle/action-items/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const item = storage.get("action_items", id);
    if (!item) {
      res.status(404).json({ ok: false, error: "Action item not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...item,
      title: body.title !== void 0 ? safeStr3(body.title, 200, item.title) : item.title,
      assigneeLabel: body.assigneeLabel !== void 0 ? safeStr3(body.assigneeLabel, 80) || void 0 : item.assigneeLabel,
      priority: body.priority === "low" || body.priority === "medium" || body.priority === "high" || body.priority === "urgent" ? body.priority : item.priority,
      status: body.status === "open" || body.status === "in_progress" || body.status === "done" ? body.status : item.status,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage.set("action_items", id, updated);
    res.json({ ok: true, item: updated });
  });
  app.delete("/api/huddle/action-items/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage.delete("action_items", id)) {
      res.status(404).json({ ok: false, error: "Action item not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/api/huddle/action-items/:id/push", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const item = storage.get("action_items", id);
    if (!item) {
      res.status(404).json({ ok: false, error: "Action item not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const provider = safeStr3(body.provider, 20);
    if (provider === "plan") {
      const updated = {
        ...item,
        externalProvider: "plan",
        externalKey: `PLAN-${id.slice(-4).toUpperCase()}`,
        externalUrl: `/app/plan?create=${encodeURIComponent(item.title)}`,
        syncStatus: "synced",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      storage.set("action_items", id, updated);
      res.json({ ok: true, item: updated });
      return;
    }
    if (provider === "github" && !process.env.GITHUB_APP_TOKEN && !process.env.GITHUB_TOKEN) {
      res.status(401).json({ ok: false, code: "GITHUB_NOT_CONNECTED", error: "Set GITHUB_APP_TOKEN or GITHUB_TOKEN to push issues to GitHub." });
      return;
    }
    if (provider === "linear" && !process.env.LINEAR_CLIENT_ID) {
      res.status(401).json({ ok: false, code: "LINEAR_NOT_CONNECTED", error: "Configure LINEAR_CLIENT_ID/SECRET to push issues to Linear." });
      return;
    }
    if (provider === "jira" && !process.env.JIRA_CLIENT_ID) {
      res.status(401).json({ ok: false, code: "JIRA_NOT_CONNECTED", error: "Configure JIRA_CLIENT_ID/SECRET to push issues to Jira." });
      return;
    }
    res.status(400).json({ ok: false, error: "Unsupported external provider (use plan, linear, jira, or github)." });
  });
}

// packages/contracts/src/index.ts
var CALQUE_CONTRACT_VERSION = "1.0.0";
var CALQUE_APP_MANIFESTS = {
  hq: {
    id: "hq",
    name: "Calque HQ",
    tagline: "Unified workspace hub, SSO, catalog, and cross-app search.",
    basePath: "/app/home",
    defaultPort: 3100,
    restBasePath: "/api/hq",
    mcpEndpoint: "/api/mcp",
    capabilities: ["documents", "planning", "mcp"],
    standalonePackage: "apps/hq",
    extractionStage: "standalone"
  },
  schema: {
    id: "schema",
    name: "Calque Schema",
    tagline: "Diagram-as-code, technical RFC docs, governance CMDB, and PR monitors.",
    basePath: "/app/schema",
    defaultPort: 3101,
    restBasePath: "/api/schema",
    mcpEndpoint: "/api/mcp",
    capabilities: ["canvas", "documents", "dsl", "governance", "mcp"],
    standalonePackage: "apps/schema",
    extractionStage: "standalone"
  },
  deck: {
    id: "deck",
    name: "Calque Deck",
    tagline: "Interactive presentations with live embedded architecture diagrams.",
    basePath: "/app/deck",
    defaultPort: 3102,
    restBasePath: "/api/deck",
    mcpEndpoint: "/api/mcp",
    capabilities: ["presentations", "mcp"],
    standalonePackage: "apps/deck",
    extractionStage: "standalone"
  },
  frame: {
    id: "frame",
    name: "Calque Frame",
    tagline: "UI wireframing and interactive product prototyping studio.",
    basePath: "/app/frame",
    defaultPort: 3103,
    restBasePath: "/api/frame",
    mcpEndpoint: "/api/mcp",
    capabilities: ["wireframes", "mcp"],
    standalonePackage: "apps/frame",
    extractionStage: "standalone"
  },
  flow: {
    id: "flow",
    name: "Calque Flow",
    tagline: "Process maps, SOPs, and operational automation flows.",
    basePath: "/app/flow",
    defaultPort: 3104,
    restBasePath: "/api/flow",
    mcpEndpoint: "/api/mcp",
    capabilities: ["workflows", "mcp"],
    standalonePackage: "apps/flow",
    extractionStage: "standalone"
  },
  plan: {
    id: "plan",
    name: "Calque Plan",
    tagline: "Roadmaps, tasks, specs, and cross-app delivery boards.",
    basePath: "/app/plan",
    defaultPort: 3105,
    restBasePath: "/api/plan",
    mcpEndpoint: "/api/mcp",
    capabilities: ["planning", "documents", "mcp"],
    standalonePackage: "apps/plan",
    extractionStage: "standalone"
  },
  atlas: {
    id: "atlas",
    name: "Calque Atlas",
    tagline: "Connected knowledge base and engineering wiki.",
    basePath: "/app/atlas",
    defaultPort: 3106,
    restBasePath: "/api/atlas",
    mcpEndpoint: "/api/mcp",
    capabilities: ["knowledge", "documents", "mcp"],
    standalonePackage: "apps/atlas",
    extractionStage: "standalone"
  },
  sketch: {
    id: "sketch",
    name: "Calque Sketch",
    tagline: "Freehand drawing and visual ideation canvas.",
    basePath: "/app/sketch",
    defaultPort: 3107,
    restBasePath: "/api/sketch",
    mcpEndpoint: "/api/mcp",
    capabilities: ["canvas", "whiteboard", "mcp"],
    standalonePackage: "apps/sketch",
    extractionStage: "standalone"
  },
  workshop: {
    id: "workshop",
    name: "Calque Workshop",
    tagline: "Collaborative workshops, retros, and live facilitation boards.",
    basePath: "/app/workshop",
    defaultPort: 3108,
    restBasePath: "/api/workshop",
    mcpEndpoint: "/api/mcp",
    capabilities: ["canvas", "whiteboard", "mcp"],
    standalonePackage: "apps/workshop",
    extractionStage: "standalone"
  }
};

// src/utils/serverAuth.ts
import crypto18 from "crypto";
import fs12 from "fs/promises";
import { readFileSync } from "fs";
import path14 from "path";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
function getFirebaseProjectId() {
  try {
    const candidates = [
      new URL("../../firebase-applet-config.json", import.meta.url),
      new URL("./firebase-applet-config.json", import.meta.url),
      path14.resolve(process.cwd(), "firebase-applet-config.json")
    ];
    for (const cand of candidates) {
      try {
        const raw = readFileSync(cand, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed?.projectId) return String(parsed.projectId);
      } catch {
      }
    }
  } catch {
  }
  return process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "steam-diagram-p3bk6";
}
var firebaseConfig = { projectId: getFirebaseProjectId() };
var cachedAdminVerifier = null;
function getFirebaseIdTokenVerifier() {
  if (cachedAdminVerifier) return cachedAdminVerifier;
  const app = getApps().length === 0 ? initializeApp({ projectId: firebaseConfig.projectId }) : getApp();
  const adminAuth = getAuth(app);
  cachedAdminVerifier = async (idToken) => {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return {
      uid: decoded.uid,
      email: decoded.email,
      name: typeof decoded.name === "string" ? decoded.name : void 0,
      email_verified: decoded.email_verified
    };
  };
  return cachedAdminVerifier;
}
function scopeSatisfies(actual, required) {
  const rank = {
    read: 1,
    "read-write": 2,
    admin: 3
  };
  return rank[actual] >= rank[required];
}
var ServerSessionSigner = class {
  constructor(dataDir) {
    this.secretHex = null;
    this.secretFile = path14.join(dataDir, "session-secret.key");
  }
  async getSecret() {
    if (this.secretHex) return this.secretHex;
    if (process.env.VELUM_SESSION_SECRET && process.env.VELUM_SESSION_SECRET.length >= 32) {
      this.secretHex = process.env.VELUM_SESSION_SECRET;
      return this.secretHex;
    }
    try {
      const existing = (await fs12.readFile(this.secretFile, "utf-8")).trim();
      if (existing.length >= 32) {
        this.secretHex = existing;
        return existing;
      }
    } catch {
    }
    const generated = crypto18.randomBytes(32).toString("hex");
    await fs12.mkdir(path14.dirname(this.secretFile), { recursive: true });
    await fs12.writeFile(this.secretFile, generated, { mode: 384 });
    this.secretHex = generated;
    return generated;
  }
  async issueGuestToken(label = "Local Workspace User", ttlMs = 12 * 36e5) {
    const secret = await this.getSecret();
    const uid = `guest_${crypto18.randomBytes(6).toString("hex")}`;
    const exp = Date.now() + ttlMs;
    const payload = Buffer.from(
      JSON.stringify({
        typ: "guest-session",
        uid,
        actor: label.slice(0, 80) || "Guest Creator",
        scope: "read-write",
        exp
      })
    ).toString("base64url");
    const sig = crypto18.createHmac("sha256", secret).update(payload).digest("base64url");
    return {
      token: `vlm_sess_${payload}.${sig}`,
      expiresAt: new Date(exp).toISOString(),
      uid
    };
  }
  async verifyGuestToken(rawToken) {
    if (!rawToken.startsWith("vlm_sess_")) return null;
    const body = rawToken.slice("vlm_sess_".length);
    const parts = body.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;
    const secret = await this.getSecret();
    const expectedSig = crypto18.createHmac("sha256", secret).update(payload).digest("base64url");
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(expectedSig);
      if (a.length !== b.length || !crypto18.timingSafeEqual(a, b)) return null;
      const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
      if (decoded.typ !== "guest-session" || !decoded.uid || !decoded.exp || decoded.exp < Date.now()) {
        return null;
      }
      return {
        kind: "guest-session",
        uid: decoded.uid,
        actor: decoded.actor || "Guest Creator",
        scope: decoded.scope || "read-write"
      };
    } catch {
      return null;
    }
  }
};
async function authenticateBearerCredential(rawCredential, deps) {
  if (!rawCredential) {
    return { ok: false, error: "Missing Authorization Bearer token." };
  }
  const token = rawCredential.startsWith("Bearer ") ? rawCredential.slice(7).trim() : rawCredential.trim();
  if (!token) {
    return { ok: false, error: "Empty Bearer token." };
  }
  if (token.startsWith("vlm_live_")) {
    const apiAuth = await deps.governanceStore.authenticateBearerToken(`Bearer ${token}`);
    if (!apiAuth.ok) {
      return { ok: false, error: "Invalid or revoked Workspace API token." };
    }
    return {
      ok: true,
      auth: {
        kind: "api-token",
        uid: apiAuth.token.id,
        actor: apiAuth.token.name,
        scope: apiAuth.token.scope,
        tokenPrefix: apiAuth.token.prefix
      }
    };
  }
  if (token.startsWith("cs_") && !token.startsWith("cs_jwt.") && deps.verifySchemaApiToken) {
    const schemaAuth = await deps.verifySchemaApiToken(token);
    if (!schemaAuth.ok) {
      return { ok: false, error: "Invalid, expired, or revoked Schema API token." };
    }
    return {
      ok: true,
      auth: {
        kind: "api-token",
        uid: schemaAuth.token.id,
        actor: `Schema Token: ${schemaAuth.token.label}`,
        scope: schemaAuth.token.scope,
        tokenPrefix: schemaAuth.token.prefix
      }
    };
  }
  if (token.startsWith("vlm_sess_")) {
    const guest = await deps.sessionSigner.verifyGuestToken(token);
    if (!guest) {
      return { ok: false, error: "Expired or invalid workspace session token." };
    }
    return { ok: true, auth: guest };
  }
  if (token.split(".").length === 3) {
    try {
      const verifier = deps.verifyFirebaseToken || getFirebaseIdTokenVerifier();
      const decoded = await verifier(token);
      if (!decoded || !decoded.uid) {
        return { ok: false, error: "Invalid Firebase ID token." };
      }
      return {
        ok: true,
        auth: {
          kind: "firebase",
          uid: decoded.uid,
          email: decoded.email,
          actor: decoded.email || decoded.name || decoded.uid,
          scope: "admin"
        }
      };
    } catch {
      return { ok: false, error: "Firebase ID token verification failed or expired." };
    }
  }
  return { ok: false, error: "Unrecognized credential format." };
}

// src/utils/connectorRouting.ts
function segmentIntersectsRect(a, b, r) {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  if (maxX < r.minX || minX > r.maxX || maxY < r.minY || minY > r.maxY) {
    return false;
  }
  if (Math.abs(a.x - b.x) < 0.5) {
    return a.x > r.minX && a.x < r.maxX && maxY > r.minY && minY < r.maxY;
  }
  if (Math.abs(a.y - b.y) < 0.5) {
    return a.y > r.minY && a.y < r.maxY && maxX > r.minX && minX < r.maxX;
  }
  return true;
}
function polylineIntersectsAny(pts, rects) {
  for (let i = 0; i < pts.length - 1; i++) {
    for (const r of rects) {
      if (segmentIntersectsRect(pts[i], pts[i + 1], r)) return true;
    }
  }
  return false;
}
function polylineLength(pts) {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return len;
}
function simplifyOrthogonalPoints(pts) {
  const out = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 1) continue;
    if (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const sameX = Math.abs(a.x - b.x) < 1 && Math.abs(b.x - p.x) < 1;
      const sameY = Math.abs(a.y - b.y) < 1 && Math.abs(b.y - p.y) < 1;
      if (sameX || sameY) {
        out[out.length - 1] = p;
        continue;
      }
    }
    out.push(p);
  }
  return out;
}
function stubPointForPort(pt, port, stub = 20) {
  if (port === "right") return { x: pt.x + stub, y: pt.y };
  if (port === "left") return { x: pt.x - stub, y: pt.y };
  if (port === "top") return { x: pt.x, y: pt.y - stub };
  if (port === "bottom") return { x: pt.x, y: pt.y + stub };
  return pt;
}
function computeOrthogonalRouteWithClearance(start, end, options) {
  const margin = options?.margin ?? 18;
  const stub = Math.max(16, margin + 2);
  const sPort = options?.startPort;
  const ePort = options?.endPort;
  const laneOffset = options?.laneOffset ?? 0;
  if (options?.manualControl) {
    const isVert = Math.abs(start.y - end.y) > Math.abs(start.x - end.x);
    if (isVert) {
      const elbowY = options.manualControl.y + laneOffset;
      return simplifyOrthogonalPoints([
        start,
        { x: start.x, y: elbowY },
        { x: end.x, y: elbowY },
        end
      ]);
    } else {
      const elbowX = options.manualControl.x + laneOffset;
      return simplifyOrthogonalPoints([
        start,
        { x: elbowX, y: start.y },
        { x: elbowX, y: end.y },
        end
      ]);
    }
  }
  const obstacleRects = [];
  const endpointRects = [];
  if (options?.obstacles && options.obstacles.length > 0) {
    for (const obs of options.obstacles) {
      if (obs.isDeleted || obs.type === "arrow" || obs.type === "line" || obs.type === "freedraw" || obs.type === "frame" || obs.type === "text" || obs.shapeVariant === "vpc-boundary" || obs.shapeVariant === "swimlane" || obs.shapeVariant === "matrix-2x2" || obs.shapeVariant === "legend-card") {
        continue;
      }
      const b = getNormalizedBounds(obs);
      const isEndpoint = obs.id === options.startElementId || obs.id === options.endElementId;
      const pad = isEndpoint ? 2 : margin;
      const rect = {
        id: obs.id,
        minX: b.minX - pad,
        minY: b.minY - pad,
        maxX: b.maxX + pad,
        maxY: b.maxY + pad
      };
      if (isEndpoint) {
        endpointRects.push(rect);
      } else {
        obstacleRects.push(rect);
      }
    }
  }
  const isFacingHoriz = sPort === "right" && ePort === "left" && end.x >= start.x + 2 && Math.abs(start.y - end.y) <= 4 || sPort === "left" && ePort === "right" && start.x >= end.x + 2 && Math.abs(start.y - end.y) <= 4;
  const isFacingVert = sPort === "bottom" && ePort === "top" && end.y >= start.y + 2 && Math.abs(start.x - end.x) <= 4 || sPort === "top" && ePort === "bottom" && start.y >= end.y + 2 && Math.abs(start.x - end.x) <= 4;
  if ((isFacingHoriz || isFacingVert) && laneOffset === 0) {
    const directLine = [start, end];
    if (!polylineIntersectsAny(directLine, obstacleRects)) {
      return directLine;
    }
  }
  const isStartVert = sPort === "top" || sPort === "bottom";
  const isEndVert = ePort === "top" || ePort === "bottom";
  let effectiveStub = stub;
  if (!isStartVert && !isEndVert) {
    const horizGap = Math.abs(end.x - start.x);
    if (sPort === "right" && ePort === "left" && end.x > start.x || sPort === "left" && ePort === "right" && start.x > end.x) {
      effectiveStub = Math.max(4, Math.min(stub, horizGap / 2 - 2));
    }
  } else if (isStartVert && isEndVert) {
    const vertGap = Math.abs(end.y - start.y);
    if (sPort === "bottom" && ePort === "top" && end.y > start.y || sPort === "top" && ePort === "bottom" && start.y > end.y) {
      effectiveStub = Math.max(4, Math.min(stub, vertGap / 2 - 2));
    }
  }
  const allCollisionRects = [...obstacleRects, ...endpointRects];
  const sExit = stubPointForPort(start, sPort, effectiveStub);
  const eEntry = stubPointForPort(end, ePort, effectiveStub);
  const midX = (sExit.x + eEntry.x) / 2 + (isStartVert ? laneOffset : 0);
  const midY = (sExit.y + eEntry.y) / 2 + (!isStartVert ? laneOffset : 0);
  const candidates = [];
  if (isStartVert && isEndVert) {
    candidates.push([start, sExit, { x: sExit.x, y: midY }, { x: eEntry.x, y: midY }, eEntry, end]);
    candidates.push([start, sExit, { x: midX, y: sExit.y }, { x: midX, y: eEntry.y }, eEntry, end]);
  } else if (isStartVert && !isEndVert) {
    candidates.push([start, sExit, { x: sExit.x, y: eEntry.y }, eEntry, end]);
    candidates.push([start, sExit, { x: eEntry.x, y: sExit.y }, eEntry, end]);
  } else if (!isStartVert && isEndVert) {
    candidates.push([start, sExit, { x: eEntry.x, y: sExit.y }, eEntry, end]);
    candidates.push([start, sExit, { x: sExit.x, y: eEntry.y }, eEntry, end]);
  } else {
    candidates.push([start, sExit, { x: midX, y: sExit.y }, { x: midX, y: eEntry.y }, eEntry, end]);
    candidates.push([start, sExit, { x: sExit.x, y: midY }, { x: eEntry.x, y: midY }, eEntry, end]);
  }
  const blocking = allCollisionRects.filter((r) => {
    const segMinX = Math.min(sExit.x, eEntry.x) - margin;
    const segMaxX = Math.max(sExit.x, eEntry.x) + margin;
    const segMinY = Math.min(sExit.y, eEntry.y) - margin;
    const segMaxY = Math.max(sExit.y, eEntry.y) + margin;
    return !(r.maxX < segMinX || r.minX > segMaxX || r.maxY < segMinY || r.minY > segMaxY);
  });
  if (blocking.length > 0) {
    const topCorridor = Math.min(...blocking.map((r) => r.minY)) - margin + laneOffset;
    const bottomCorridor = Math.max(...blocking.map((r) => r.maxY)) + margin + laneOffset;
    const leftCorridor = Math.min(...blocking.map((r) => r.minX)) - margin + laneOffset;
    const rightCorridor = Math.max(...blocking.map((r) => r.maxX)) + margin + laneOffset;
    candidates.push([start, sExit, { x: sExit.x, y: topCorridor }, { x: eEntry.x, y: topCorridor }, eEntry, end]);
    candidates.push([start, sExit, { x: sExit.x, y: bottomCorridor }, { x: eEntry.x, y: bottomCorridor }, eEntry, end]);
    candidates.push([start, sExit, { x: leftCorridor, y: sExit.y }, { x: leftCorridor, y: eEntry.y }, eEntry, end]);
    candidates.push([start, sExit, { x: rightCorridor, y: sExit.y }, { x: rightCorridor, y: eEntry.y }, eEntry, end]);
  }
  const simplifiedCandidates = candidates.map((c) => simplifyOrthogonalPoints(c));
  const interiorOnly = (pts) => {
    if (pts.length > 2) return pts.slice(1, -1);
    if (pts.length === 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 10) return [];
      const inset = Math.min(6, dist * 0.2);
      const ux = dx / dist;
      const uy = dy / dist;
      return [
        { x: pts[0].x + ux * inset, y: pts[0].y + uy * inset },
        { x: pts[1].x - ux * inset, y: pts[1].y - uy * inset }
      ];
    }
    return pts;
  };
  let bestClean = null;
  let bestCleanLen = Infinity;
  for (const cand of simplifiedCandidates) {
    const hitsObstacle = polylineIntersectsAny(cand, obstacleRects);
    const hitsEndpoint = polylineIntersectsAny(interiorOnly(cand), endpointRects);
    if (!hitsObstacle && !hitsEndpoint) {
      const len = polylineLength(cand);
      if (len < bestCleanLen) {
        bestCleanLen = len;
        bestClean = cand;
      }
    }
  }
  if (bestClean) return bestClean;
  let bestFallback = simplifiedCandidates[0];
  let bestFallbackLen = Infinity;
  for (const cand of simplifiedCandidates) {
    if (!polylineIntersectsAny(cand, obstacleRects)) {
      const len = polylineLength(cand);
      if (len < bestFallbackLen) {
        bestFallbackLen = len;
        bestFallback = cand;
      }
    }
  }
  return bestFallback;
}
function computeConnectorGeometry(el, obstacles, laneOffset = 0) {
  const baseX = typeof el.x === "number" && Number.isFinite(el.x) ? el.x : 0;
  const baseY = typeof el.y === "number" && Number.isFinite(el.y) ? el.y : 0;
  const baseW = typeof el.width === "number" && Number.isFinite(el.width) ? el.width : 0;
  const baseH = typeof el.height === "number" && Number.isFinite(el.height) ? el.height : 0;
  const pts = el.points && el.points.length >= 2 ? el.points.map((pt) => ({
    x: typeof pt?.x === "number" && Number.isFinite(pt.x) ? pt.x : 0,
    y: typeof pt?.y === "number" && Number.isFinite(pt.y) ? pt.y : 0
  })) : [
    { x: 0, y: 0 },
    { x: baseW, y: baseH }
  ];
  const start = { x: baseX + pts[0].x, y: baseY + pts[0].y };
  const end = { x: baseX + pts[pts.length - 1].x, y: baseY + pts[pts.length - 1].y };
  let control;
  if (el.controlPoint && typeof el.controlPoint.x === "number" && Number.isFinite(el.controlPoint.x) && typeof el.controlPoint.y === "number" && Number.isFinite(el.controlPoint.y)) {
    control = { x: baseX + el.controlPoint.x, y: baseY + el.controlPoint.y };
  } else if (el.arrowRouting === "curved") {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy) || 1;
    const offset = Math.min(72, Math.max(20, dist * 0.22)) + laneOffset;
    control = {
      x: (start.x + end.x) / 2 - dy / dist * offset,
      y: (start.y + end.y) / 2 + dx / dist * offset
    };
  } else {
    control = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + laneOffset };
  }
  const elbowPoints = computeOrthogonalRouteWithClearance(start, end, {
    startPort: el.startBinding?.port,
    endPort: el.endBinding?.port,
    manualControl: el.controlPoint ? control : null,
    startElementId: el.startBinding?.elementId,
    endElementId: el.endBinding?.elementId,
    obstacles,
    laneOffset
  });
  let elbowMid = { x: control.x, y: (start.y + end.y) / 2 };
  if (elbowPoints.length >= 2) {
    const totalLen = polylineLength(elbowPoints);
    let half = totalLen / 2;
    for (let i = 0; i < elbowPoints.length - 1; i++) {
      const segLen = Math.hypot(
        elbowPoints[i + 1].x - elbowPoints[i].x,
        elbowPoints[i + 1].y - elbowPoints[i].y
      );
      if (half <= segLen || i === elbowPoints.length - 2) {
        const ratio = segLen > 0 ? half / segLen : 0;
        elbowMid = {
          x: elbowPoints[i].x + (elbowPoints[i + 1].x - elbowPoints[i].x) * ratio,
          y: elbowPoints[i].y + (elbowPoints[i + 1].y - elbowPoints[i].y) * ratio
        };
        break;
      }
      half -= segLen;
    }
  }
  const midOnCurve = el.arrowRouting === "curved" ? {
    x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
    y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y
  } : el.arrowRouting === "elbow" ? elbowMid : { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  let pathString = "";
  if (el.arrowRouting === "curved") {
    pathString = `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
  } else if (el.arrowRouting === "elbow") {
    pathString = elbowPoints.length >= 2 ? `M ${elbowPoints.map((p) => `${p.x} ${p.y}`).join(" L ")}` : `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  } else {
    pathString = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  }
  return {
    start,
    end,
    control,
    midOnCurve,
    elbowPoints,
    elbowMid,
    pathString
  };
}
function computeParallelLaneOffset(arrow, allElements) {
  const startId = arrow.startBinding?.elementId;
  const endId = arrow.endBinding?.elementId;
  if (!startId || !endId || startId === endId) return 0;
  const keyA = `${startId}->${endId}`;
  const keyB = `${endId}->${startId}`;
  const related = allElements.filter(
    (el) => !el.isDeleted && (el.type === "arrow" || el.type === "line") && (el.startBinding?.elementId === startId && el.endBinding?.elementId === endId || el.startBinding?.elementId === endId && el.endBinding?.elementId === startId)
  );
  if (related.length <= 1) return 0;
  const index = related.findIndex((el) => el.id === arrow.id);
  if (index === -1) return 0;
  const step = 16;
  const half = (related.length - 1) / 2;
  return (index - half) * step;
}

// src/utils/excalidrawGeometry.ts
function computeErdTableMetrics(height, bodyRowCount) {
  const headerH = height >= 90 ? 38 : Math.max(28, height * 0.34);
  const rowH = bodyRowCount > 0 ? (height - headerH) / bodyRowCount : height - headerH;
  return { headerH, rowH };
}
function getErdTableRowCenterY(el, columnName) {
  const rows = el.tableData?.rows;
  if (!rows || rows.length <= 1 || !columnName) return null;
  const bodyRows = rows.slice(1);
  const targetLower = columnName.trim().toLowerCase();
  const colIdx = bodyRows.findIndex((r) => (r[0] || "").trim().toLowerCase() === targetLower);
  if (colIdx < 0) return null;
  const { headerH, rowH } = computeErdTableMetrics(el.height, bodyRows.length);
  return el.y + headerH + colIdx * rowH + rowH / 2;
}
function getShapeAnchorPoint(shape, targetPoint, gap = 6) {
  const b = getNormalizedBounds(shape);
  const dx = targetPoint.x - b.centerX;
  const dy = targetPoint.y - b.centerY;
  if (dx === 0 && dy === 0) {
    return { x: b.maxX + gap, y: b.centerY };
  }
  const hw = b.width / 2 + gap;
  const hh = b.height / 2 + gap;
  if (shape.type === "ellipse") {
    const angle = Math.atan2(dy, dx);
    return {
      x: b.centerX + hw * Math.cos(angle),
      y: b.centerY + hh * Math.sin(angle)
    };
  }
  const scaleX = Math.abs(dx) > 1e-3 ? hw / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 1e-3 ? hh / Math.abs(dy) : Infinity;
  const scale = Math.min(scaleX, scaleY);
  return {
    x: b.centerX + dx * scale,
    y: b.centerY + dy * scale
  };
}
function resolveBoundAnchorPoint(shape, fallbackTargetPoint, binding, oppositeShape) {
  const gap = binding?.gap ?? 6;
  const colY = binding?.columnName && (shape.shapeVariant === "erd-table" || shape.type === "table") ? getErdTableRowCenterY(shape, binding.columnName) : null;
  if (colY !== null) {
    const b = getNormalizedBounds(shape);
    if (oppositeShape) {
      const ob = getNormalizedBounds(oppositeShape);
      if (ob.centerX >= b.centerX) {
        return { x: b.maxX + gap, y: Math.round(colY) };
      }
      return { x: b.minX - gap, y: Math.round(colY) };
    }
    if (binding?.port === "left") return { x: b.minX - gap, y: Math.round(colY) };
    if (binding?.port === "right") return { x: b.maxX + gap, y: Math.round(colY) };
    return fallbackTargetPoint.x >= b.centerX ? { x: b.maxX + gap, y: Math.round(colY) } : { x: b.minX - gap, y: Math.round(colY) };
  }
  if (binding?.port && binding.port !== "center") {
    const b = getNormalizedBounds(shape);
    switch (binding.port) {
      case "top":
        return { x: b.centerX, y: b.minY - gap };
      case "right":
        return { x: b.maxX + gap, y: b.centerY };
      case "bottom":
        return { x: b.centerX, y: b.maxY + gap };
      case "left":
        return { x: b.minX - gap, y: b.centerY };
    }
  }
  return getShapeAnchorPoint(shape, fallbackTargetPoint, gap);
}
function recomputeBoundArrows(elements, changedIds, options) {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const obstacles = options?.obstacles ?? elements;
  return elements.map((el) => {
    if (el.isDeleted || el.type !== "arrow" && el.type !== "line") return el;
    const startBoundId = el.startBinding?.elementId;
    const endBoundId = el.endBinding?.elementId;
    if ((!startBoundId || !changedIds.has(startBoundId)) && (!endBoundId || !changedIds.has(endBoundId))) {
      return el;
    }
    const pts = el.points && el.points.length >= 2 ? el.points : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];
    const oldStart = { x: el.x + pts[0].x, y: el.y + pts[0].y };
    const oldEnd = { x: el.x + pts[pts.length - 1].x, y: el.y + pts[pts.length - 1].y };
    let startPt = { ...oldStart };
    let endPt = { ...oldEnd };
    const startTarget = startBoundId ? byId.get(startBoundId) : void 0;
    const endTarget = endBoundId ? byId.get(endBoundId) : void 0;
    const endCenter = endTarget ? { x: getNormalizedBounds(endTarget).centerX, y: getNormalizedBounds(endTarget).centerY } : endPt;
    const startCenter = startTarget ? { x: getNormalizedBounds(startTarget).centerX, y: getNormalizedBounds(startTarget).centerY } : startPt;
    let nextStartBinding = el.startBinding;
    let nextEndBinding = el.endBinding;
    if (startTarget && !startTarget.isDeleted) {
      startPt = resolveBoundAnchorPoint(startTarget, endCenter, el.startBinding, endTarget);
      if (el.startBinding?.columnName && endTarget) {
        const nextPort = getNormalizedBounds(endTarget).centerX >= getNormalizedBounds(startTarget).centerX ? "right" : "left";
        nextStartBinding = { ...el.startBinding, port: nextPort };
      }
    }
    if (endTarget && !endTarget.isDeleted) {
      endPt = resolveBoundAnchorPoint(endTarget, startCenter, el.endBinding, startTarget);
      if (el.endBinding?.columnName && startTarget) {
        const nextPort = getNormalizedBounds(startTarget).centerX >= getNormalizedBounds(endTarget).centerX ? "right" : "left";
        nextEndBinding = { ...el.endBinding, port: nextPort };
      }
    }
    const dStartX = startPt.x - oldStart.x;
    const dStartY = startPt.y - oldStart.y;
    const dEndX = endPt.x - oldEnd.x;
    const dEndY = endPt.y - oldEnd.y;
    const laneOffset = computeParallelLaneOffset(el, elements);
    let nextPoints;
    let nextControlPoint = el.controlPoint;
    if (el.arrowRouting === "elbow") {
      const tempArrow = {
        ...el,
        x: startPt.x,
        y: startPt.y,
        width: endPt.x - startPt.x,
        height: endPt.y - startPt.y,
        points: [{ x: 0, y: 0 }, { x: endPt.x - startPt.x, y: endPt.y - startPt.y }]
      };
      const geom = computeConnectorGeometry(tempArrow, obstacles, laneOffset);
      nextPoints = geom.elbowPoints.map((p) => ({
        x: p.x - startPt.x,
        y: p.y - startPt.y
      }));
    } else if (pts.length <= 2) {
      nextPoints = [
        { x: 0, y: 0 },
        { x: endPt.x - startPt.x, y: endPt.y - startPt.y }
      ];
      if (el.arrowRouting === "curved" && !el.controlPoint) {
        const tempArrow = {
          ...el,
          x: startPt.x,
          y: startPt.y,
          width: endPt.x - startPt.x,
          height: endPt.y - startPt.y,
          points: nextPoints
        };
        const geom = computeConnectorGeometry(tempArrow, obstacles, laneOffset);
        nextControlPoint = {
          x: geom.control.x - startPt.x,
          y: geom.control.y - startPt.y
        };
      }
    } else {
      nextPoints = pts.map((p, idx) => {
        if (idx === 0) return { x: 0, y: 0 };
        if (idx === pts.length - 1) return { x: endPt.x - startPt.x, y: endPt.y - startPt.y };
        const t = idx / (pts.length - 1);
        const wx = el.x + p.x + dStartX * (1 - t) + dEndX * t;
        const wy = el.y + p.y + dStartY * (1 - t) + dEndY * t;
        return { x: wx - startPt.x, y: wy - startPt.y };
      });
    }
    if (el.controlPoint) {
      const midDeltaX = (dStartX + dEndX) / 2;
      const midDeltaY = (dStartY + dEndY) / 2;
      const oldControlWorldX = el.x + el.controlPoint.x;
      const oldControlWorldY = el.y + el.controlPoint.y;
      nextControlPoint = {
        x: oldControlWorldX + midDeltaX - startPt.x,
        y: oldControlWorldY + midDeltaY - startPt.y
      };
    }
    return {
      ...el,
      x: startPt.x,
      y: startPt.y,
      width: endPt.x - startPt.x,
      height: endPt.y - startPt.y,
      points: nextPoints,
      controlPoint: nextControlPoint,
      startBinding: nextStartBinding,
      endBinding: nextEndBinding,
      version: el.version + 1
    };
  });
}

// src/utils/canvasProEngine.ts
var CURATED_COLOR_GROUPS = [
  {
    id: "architect",
    label: "Architectural",
    strokes: ["#14171a", "#495057", "#254edb", "#168052", "#c97a16", "#d13b3b"],
    fills: ["transparent", "#ffffff", "#dbe7ff", "#d7f4e6", "#fef1d6", "#fde2e2"]
  },
  {
    id: "editorial",
    label: "Editorial",
    strokes: ["#312e81", "#6d28d9", "#be185d", "#0f766e", "#9a3412", "#3f6212"],
    fills: ["#e0e7ff", "#ede9fe", "#fce7f3", "#ccfbf1", "#ffedd5", "#ecfccb"]
  },
  {
    id: "vivid",
    label: "Vivid Accent",
    strokes: ["#0284c7", "#2563eb", "#9333ea", "#e11d48", "#ea580c", "#059669"],
    fills: ["#bae6fd", "#bfdbfe", "#e9d5ff", "#fecdd3", "#fed7aa", "#a7f3d0"]
  },
  {
    id: "earth",
    label: "Warm Earth",
    strokes: ["#292524", "#57534e", "#78350f", "#065f46", "#1e3a8a", "#881337"],
    fills: ["#f5f5f4", "#e7e5e4", "#fef3c7", "#d1fae5", "#dbeafe", "#ffe4e6"]
  }
];
var PRO_STROKE_PALETTE = CURATED_COLOR_GROUPS.flatMap((g) => g.strokes);
var PRO_FILL_PALETTE = CURATED_COLOR_GROUPS.flatMap((g) => g.fills);

// src/utils/excalidrawEngine.ts
function hashStringSeed(id) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 2147483647) || 1;
}
function createExcalidrawElement(partial) {
  const id = partial.id || `el_${Math.random().toString(36).slice(2, 10)}`;
  return {
    ...partial,
    id,
    type: partial.type,
    x: partial.x,
    y: partial.y,
    width: partial.width ?? (partial.type === "sticky" ? 180 : partial.type === "frame" ? 520 : 160),
    height: partial.height ?? (partial.type === "sticky" ? 160 : partial.type === "frame" ? 340 : 84),
    angle: partial.angle ?? 0,
    strokeColor: partial.strokeColor ?? "#1e1e1e",
    backgroundColor: partial.backgroundColor ?? (partial.type === "sticky" ? "#fff3bf" : partial.type === "frame" ? "transparent" : "#e5dbff"),
    fillStyle: partial.fillStyle ?? (partial.type === "sticky" ? "solid" : "hachure"),
    strokeWidth: partial.strokeWidth ?? 2,
    strokeStyle: partial.strokeStyle ?? "solid",
    roughness: partial.roughness ?? 1,
    bowing: partial.bowing ?? 1,
    opacity: partial.opacity ?? 100,
    fillOpacity: partial.fillOpacity,
    borderRadius: partial.borderRadius,
    roundness: partial.roundness ?? true,
    seed: partial.seed ?? hashStringSeed(id),
    version: partial.version ?? 1,
    isDeleted: partial.isDeleted ?? false,
    text: partial.text ?? "",
    subtitle: partial.subtitle,
    iconKey: partial.iconKey,
    fontSize: partial.fontSize ?? (partial.type === "text" ? 20 : 15),
    fontFamily: partial.fontFamily ?? 2,
    fontWeight: partial.fontWeight,
    fontStyle: partial.fontStyle,
    textAlign: partial.textAlign ?? "center",
    verticalAlign: partial.verticalAlign,
    textColor: partial.textColor,
    points: partial.points,
    pointPressures: partial.pointPressures,
    isHighlighter: partial.isHighlighter,
    shapeVariant: partial.shapeVariant,
    controlPoint: partial.controlPoint ?? null,
    labelPosition: partial.labelPosition,
    animatedFlow: partial.animatedFlow,
    gradientEndColor: partial.gradientEndColor,
    gradientAngle: partial.gradientAngle,
    shadow: partial.shadow,
    tableData: partial.tableData,
    imageMask: partial.imageMask,
    imageCrop: partial.imageCrop,
    speakerNotes: partial.speakerNotes,
    mindmapParentId: partial.mindmapParentId,
    startBinding: partial.startBinding ?? null,
    endBinding: partial.endBinding ?? null,
    startArrowhead: partial.startArrowhead ?? null,
    endArrowhead: partial.endArrowhead ?? (partial.type === "arrow" ? "arrow" : null),
    arrowRouting: partial.arrowRouting ?? "straight",
    groupIds: partial.groupIds,
    locked: partial.locked ?? false,
    name: partial.name,
    frameName: partial.frameName,
    slideOrder: partial.slideOrder,
    imageDataUrl: partial.imageDataUrl,
    votes: partial.votes,
    voteDots: partial.voteDots,
    reactions: partial.reactions,
    authorName: partial.authorName,
    ownerName: partial.ownerName,
    stageEmotion: partial.stageEmotion,
    stageTouchpoint: partial.stageTouchpoint,
    stagePainPoint: partial.stagePainPoint,
    priority: partial.priority,
    checklistItems: partial.checklistItems,
    calloutNumber: partial.calloutNumber,
    leaderOffset: partial.leaderOffset,
    description: partial.description,
    roleLayer: partial.roleLayer,
    docsUrl: partial.docsUrl,
    healthStatus: partial.healthStatus,
    swimlanes: partial.swimlanes,
    attachedToId: partial.attachedToId,
    attachOffset: partial.attachOffset,
    slaMetric: partial.slaMetric,
    tags: partial.tags,
    adrIds: partial.adrIds,
    linkTarget: partial.linkTarget
  };
}
function getNormalizedBounds(el) {
  const x = typeof el.x === "number" && Number.isFinite(el.x) ? el.x : 0;
  const y = typeof el.y === "number" && Number.isFinite(el.y) ? el.y : 0;
  const rawW = typeof el.width === "number" && Number.isFinite(el.width) ? el.width : 0;
  const rawH = typeof el.height === "number" && Number.isFinite(el.height) ? el.height : 0;
  const minX = rawW < 0 ? x + rawW : x;
  const minY = rawH < 0 ? y + rawH : y;
  const width = Math.abs(rawW);
  const height = Math.abs(rawH);
  return {
    minX,
    minY,
    maxX: minX + width,
    maxY: minY + height,
    width,
    height,
    centerX: minX + width / 2,
    centerY: minY + height / 2
  };
}

// src/utils/workshopProEngine.ts
var MINDMAP_BRANCH_PALETTES_LIGHT = [
  { stroke: "#4F46E5", fill: "#EEF2FF" },
  { stroke: "#059669", fill: "#D1FAE5" },
  { stroke: "#D97706", fill: "#FEF3C7" },
  { stroke: "#DB2777", fill: "#FCE7F3" },
  { stroke: "#0284C7", fill: "#E0F2FE" }
];
var MINDMAP_BRANCH_PALETTES_DARK = [
  { stroke: "#818CF8", fill: "#1E1B4B" },
  { stroke: "#34D399", fill: "#063729" },
  { stroke: "#FBBF24", fill: "#3F2305" },
  { stroke: "#F472B6", fill: "#4A1230" },
  { stroke: "#38BDF8", fill: "#0C2D48" }
];
function findMindMapRootId(elements, nodeId) {
  const byId = new Map(elements.map((e) => [e.id, e]));
  let cur = byId.get(nodeId);
  const seen = /* @__PURE__ */ new Set();
  while (cur && cur.mindmapParentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    const parent = byId.get(cur.mindmapParentId);
    if (!parent || parent.isDeleted) break;
    cur = parent;
  }
  return cur?.id || nodeId;
}
function rebalanceMindMapTree(elements, anyNodeId) {
  const rootId = findMindMapRootId(elements, anyNodeId);
  const byId = new Map(elements.filter((e) => !e.isDeleted).map((e) => [e.id, e]));
  const root = byId.get(rootId);
  if (!root) return elements;
  const childrenMap = /* @__PURE__ */ new Map();
  for (const el of byId.values()) {
    if (el.mindmapParentId && !el.isHidden) {
      const arr = childrenMap.get(el.mindmapParentId) || [];
      arr.push(el);
      childrenMap.set(el.mindmapParentId, arr);
    }
  }
  for (const arr of childrenMap.values()) {
    arr.sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  }
  const subtreeH = /* @__PURE__ */ new Map();
  const gapY = 22;
  const gapX = 96;
  function measureSubtree(id) {
    const node = byId.get(id);
    if (!node) return 0;
    const kids = node.mindmapCollapsed ? [] : childrenMap.get(id) || [];
    const ownH = Math.abs(node.height);
    if (kids.length === 0) {
      subtreeH.set(id, ownH);
      return ownH;
    }
    const kidsH = kids.reduce((sum, k) => sum + measureSubtree(k.id), 0) + gapY * (kids.length - 1);
    const total = Math.max(ownH, kidsH);
    subtreeH.set(id, total);
    return total;
  }
  measureSubtree(rootId);
  const nextPos = /* @__PURE__ */ new Map();
  const rootB = getNormalizedBounds(root);
  const rootSubH = subtreeH.get(rootId) || rootB.height;
  function placeNode(id, x, topY, slotH) {
    const node = byId.get(id);
    if (!node) return;
    const h = Math.abs(node.height);
    const w = Math.abs(node.width);
    const nodeY = Math.round(topY + (slotH - h) / 2);
    nextPos.set(id, { x: Math.round(x), y: nodeY });
    const kids = node.mindmapCollapsed ? [] : childrenMap.get(id) || [];
    if (kids.length === 0) return;
    const totalKidsH = kids.reduce((s, k) => s + (subtreeH.get(k.id) || Math.abs(k.height)), 0) + gapY * (kids.length - 1);
    let cursorY = topY + (slotH - totalKidsH) / 2;
    for (const kid of kids) {
      const kh = subtreeH.get(kid.id) || Math.abs(kid.height);
      placeNode(kid.id, x + w + gapX, cursorY, kh);
      cursorY += kh + gapY;
    }
  }
  placeNode(rootId, root.x, rootB.centerY - rootSubH / 2, rootSubH);
  const movedIds = new Set(nextPos.keys());
  const moved = elements.map((el) => {
    const p = nextPos.get(el.id);
    if (!p) return el;
    return { ...el, x: p.x, y: p.y, version: el.version + 1 };
  });
  return recomputeBoundArrows(moved, movedIds);
}
function createMindMapStarterTree(center, theme, rootTitle = "Central Topic", branches = ["User Goals", "Key Risks", "Next Milestones"]) {
  const palettes = theme === "dark" ? MINDMAP_BRANCH_PALETTES_DARK : MINDMAP_BRANCH_PALETTES_LIGHT;
  const root = createExcalidrawElement({
    type: "rectangle",
    x: Math.round(center.x - 240),
    y: Math.round(center.y - 38),
    width: 204,
    height: 76,
    strokeColor: palettes[0].stroke,
    backgroundColor: palettes[0].fill,
    fillStyle: "solid",
    strokeWidth: 2.5,
    roughness: 0,
    borderRadius: 18,
    shadow: "lifted",
    fontSize: 16,
    fontWeight: "bold",
    text: rootTitle
  });
  const nodes = [root];
  const edges = [];
  branches.forEach((label, idx) => {
    const pal = palettes[(idx + 1) % palettes.length];
    const child = createExcalidrawElement({
      type: "rectangle",
      x: root.x + root.width + 96,
      y: root.y + idx * 80,
      width: 186,
      height: 54,
      strokeColor: pal.stroke,
      backgroundColor: pal.fill,
      fillStyle: "solid",
      strokeWidth: 2,
      roughness: 0,
      borderRadius: 12,
      shadow: "subtle",
      fontSize: 14,
      text: label,
      mindmapParentId: root.id,
      mindmapColor: pal.stroke
    });
    nodes.push(child);
    edges.push(
      createExcalidrawElement({
        type: "arrow",
        x: root.x + root.width,
        y: root.y + root.height / 2,
        width: child.x - (root.x + root.width),
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: child.x - (root.x + root.width), y: 0 }
        ],
        strokeColor: pal.stroke,
        strokeWidth: 2.25,
        roughness: 0,
        arrowRouting: "curved",
        endArrowhead: "arrow",
        startBinding: { elementId: root.id, focus: 0, gap: 6, port: "right" },
        endBinding: { elementId: child.id, focus: 0, gap: 6, port: "left" }
      })
    );
  });
  return rebalanceMindMapTree([...nodes, ...edges], root.id);
}
function createWorkshopTableElement(center, rows, theme) {
  const safeRows = rows.length > 0 ? rows : [["Column A", "Column B"], ["Item 1", "Value 1"]];
  const colCount = Math.max(2, ...safeRows.map((r) => r.length));
  const normalizedRows = safeRows.map((r) => {
    const next = [...r];
    while (next.length < colCount) next.push("");
    return next.slice(0, colCount);
  });
  const width = Math.min(760, Math.max(440, colCount * 136));
  const height = Math.min(540, Math.max(168, normalizedRows.length * 42 + 24));
  return createExcalidrawElement({
    type: "table",
    x: Math.round(center.x - width / 2),
    y: Math.round(center.y - height / 2),
    width,
    height,
    strokeColor: theme === "dark" ? "#94A3B8" : "#1E293B",
    backgroundColor: theme === "dark" ? "#121620" : "#FFFFFF",
    fillStyle: "solid",
    strokeWidth: 1.5,
    roughness: 0,
    tableData: { rows: normalizedRows, headerRow: true }
  });
}
var TRANSLATE_DICT = {
  ES: [
    [/\bNext\b/gi, "Siguiente"],
    [/\bSprint\b/gi, "Sprint"],
    [/\bAction Items?\b/gi, "Elementos de acci\xF3n"],
    [/\bDone\b/gi, "Completado"],
    [/\bGoal\b/gi, "Objetivo"],
    [/\bUser\b/gi, "Usuario"]
  ],
  FR: [
    [/\bNext\b/gi, "Suivant"],
    [/\bAction Items?\b/gi, "Points d'action"],
    [/\bDone\b/gi, "Termin\xE9"],
    [/\bGoal\b/gi, "Objectif"],
    [/\bUser\b/gi, "Utilisateur"]
  ],
  DE: [
    [/\bNext\b/gi, "N\xE4chste"],
    [/\bAction Items?\b/gi, "Aufgaben"],
    [/\bDone\b/gi, "Erledigt"],
    [/\bGoal\b/gi, "Ziel"],
    [/\bUser\b/gi, "Benutzer"]
  ],
  JA: [
    [/\bNext\b/gi, "\u6B21"],
    [/\bAction Items?\b/gi, "\u30A2\u30AF\u30B7\u30E7\u30F3\u9805\u76EE"],
    [/\bDone\b/gi, "\u5B8C\u4E86"],
    [/\bGoal\b/gi, "\u76EE\u6A19"],
    [/\bUser\b/gi, "\u30E6\u30FC\u30B6\u30FC"]
  ],
  HI: [
    [/\bNext\b/gi, "\u0905\u0917\u0932\u093E"],
    [/\bAction Items?\b/gi, "\u0915\u093E\u0930\u094D\u092F \u092C\u093F\u0902\u0926\u0941"],
    [/\bDone\b/gi, "\u092A\u0942\u0930\u094D\u0923"],
    [/\bGoal\b/gi, "\u0932\u0915\u094D\u0937\u094D\u092F"],
    [/\bUser\b/gi, "\u0909\u092A\u092F\u094B\u0917\u0915\u0930\u094D\u0924\u093E"]
  ],
  PT: [
    [/\bNext\b/gi, "Pr\xF3ximo"],
    [/\bAction Items?\b/gi, "Itens de a\xE7\xE3o"],
    [/\bDone\b/gi, "Conclu\xEDdo"],
    [/\bGoal\b/gi, "Objetivo"],
    [/\bUser\b/gi, "Usu\xE1rio"]
  ]
};
function generateWorkshopAiAssistPreview(params) {
  const { action, elements, selectedIds, viewportCenter, theme, promptText, targetLang = "ES" } = params;
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const selected = selectedIds.length > 0 ? active.filter((e) => selectedIds.includes(e.id)) : active;
  if (action === "generate-stickies") {
    const topic = promptText?.trim() || "Workshop Brainstorm";
    const ideas = [
      `${topic}: High-impact quick win`,
      `${topic}: User friction to eliminate`,
      `${topic}: Experiment to validate this week`,
      `${topic}: Cross-team dependency to unblock`,
      `${topic}: Metric that proves success`,
      `${topic}: Bold bet for next quarter`
    ];
    const fills = theme === "dark" ? ["#423B1F", "#1D334A", "#1B3829", "#3D2337", "#2E2649", "#45281C"] : ["#FEF3C7", "#DBEAFE", "#DCFCE7", "#FCE7F3", "#EDE9FE", "#FFEDD5"];
    const strokes = theme === "dark" ? ["#CA8A04", "#38BDF8", "#4ADE80", "#F472B6", "#A78BFA", "#FB923C"] : ["#D97706", "#2563EB", "#16A34A", "#DB2777", "#7C3AED", "#EA580C"];
    const stickies2 = ideas.map((idea, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      return createExcalidrawElement({
        type: "sticky",
        x: Math.round(viewportCenter.x - 310 + col * 212),
        y: Math.round(viewportCenter.y - 160 + row * 172),
        width: 192,
        height: 148,
        backgroundColor: fills[idx % fills.length],
        strokeColor: strokes[idx % strokes.length],
        fillStyle: "solid",
        strokeWidth: 1.5,
        roughness: 0,
        borderRadius: 12,
        shadow: "lifted",
        fontSize: 14,
        text: idea,
        authorName: "AI Assist"
      });
    });
    return {
      action,
      title: `Generate Stickies: ${topic.slice(0, 32)}`,
      summary: `Prepared ${stickies2.length} color-coded brainstorming sticky notes for "${topic}".`,
      mode: "append-elements",
      proposedElements: stickies2
    };
  }
  if (action === "extract-actions") {
    const candidates = selected.filter((e) => e.text && e.text.trim().length > 2).sort((a, b) => (b.votes || 0) - (a.votes || 0)).slice(0, 5);
    const items = candidates.length > 0 ? candidates.map((c) => `[ ] ${c.text.split("\n")[0].slice(0, 52)}`) : ["[ ] Assign owners to top-voted ideas", "[ ] Confirm Q3 delivery milestones", "[ ] Schedule follow-up architecture review"];
    const card = createExcalidrawElement({
      type: "rectangle",
      x: Math.round(viewportCenter.x - 160),
      y: Math.round(viewportCenter.y - 95),
      width: 320,
      height: Math.max(170, 56 + items.length * 26),
      strokeColor: theme === "dark" ? "#34D399" : "#059669",
      backgroundColor: theme === "dark" ? "#0D261F" : "#ECFDF5",
      fillStyle: "solid",
      borderRadius: 14,
      shadow: "lifted",
      shapeVariant: "checklist-card",
      fontSize: 13.5,
      text: `Action Plan
${items.join("\n")}`
    });
    return {
      action,
      title: "Extract Action Items Card",
      summary: `Synthesized ${items.length} actionable checklist items from ${candidates.length || "board"} notes.`,
      mode: "append-elements",
      proposedElements: [card]
    };
  }
  if (action === "expand-mindmap") {
    const anchor = selected.find((e) => e.type !== "arrow" && e.type !== "line" && e.type !== "frame") || selected[0];
    const topic = (anchor?.text || promptText || "Core Strategy").split("\n")[0];
    const branches = [
      `${topic}: Quick Wins`,
      `${topic}: Key Dependencies`,
      `${topic}: Success Metrics`
    ];
    if (anchor) {
      const generated = [];
      const b = getNormalizedBounds(anchor);
      const pal = theme === "dark" ? MINDMAP_BRANCH_PALETTES_DARK[1] : MINDMAP_BRANCH_PALETTES_LIGHT[1];
      branches.forEach((label, idx) => {
        const node = createExcalidrawElement({
          type: "rectangle",
          x: Math.round(b.maxX + 96),
          y: Math.round(b.minY + (idx - 1) * 74),
          width: 210,
          height: 52,
          strokeColor: pal.stroke,
          backgroundColor: pal.fill,
          fillStyle: "solid",
          strokeWidth: 2,
          roughness: 0,
          borderRadius: 12,
          fontSize: 13.5,
          text: label,
          mindmapParentId: anchor.id,
          mindmapColor: pal.stroke
        });
        const arrow = createExcalidrawElement({
          type: "arrow",
          x: b.maxX,
          y: b.centerY,
          width: 96,
          height: 0,
          points: [
            { x: 0, y: 0 },
            { x: 96, y: 0 }
          ],
          strokeColor: pal.stroke,
          strokeWidth: 2,
          roughness: 0,
          arrowRouting: "curved",
          endArrowhead: "arrow",
          startBinding: { elementId: anchor.id, focus: 0, gap: 6, port: "right" },
          endBinding: { elementId: node.id, focus: 0, gap: 6, port: "left" }
        });
        generated.push(node, arrow);
      });
      return {
        action,
        title: `Expand Mind Map from "${topic.slice(0, 24)}"`,
        summary: `Proposes 3 structured sub-branches linked to "${topic}".`,
        mode: "append-elements",
        proposedElements: generated
      };
    }
    const starter = createMindMapStarterTree(viewportCenter, theme, topic, branches);
    return {
      action,
      title: "Generate Mind Map Tree",
      summary: `Creates a structured 4-node mind map around "${topic}".`,
      mode: "append-elements",
      proposedElements: starter
    };
  }
  if (action === "generate-table") {
    const topic = promptText?.trim() || "Sprint Delivery Matrix";
    const rows = [
      ["Workstream", "Owner", "Impact", "Status"],
      [`${topic} Discovery`, "Product", "High", "Done"],
      ["Canvas & Table Sync", "Platform", "High", "In Progress"],
      ["Enterprise Governance", "Security", "Medium", "Planned"]
    ];
    const tbl = createExcalidrawElement({
      type: "table",
      x: Math.round(viewportCenter.x - 240),
      y: Math.round(viewportCenter.y - 95),
      width: 480,
      height: 190,
      strokeColor: theme === "dark" ? "#94A3B8" : "#1E293B",
      backgroundColor: theme === "dark" ? "#121620" : "#FFFFFF",
      fillStyle: "solid",
      tableData: { rows, headerRow: true }
    });
    return {
      action,
      title: "Generate Structured Table",
      summary: `Creates a 4\xD74 interactive table for "${topic}".`,
      mode: "append-elements",
      proposedElements: [tbl]
    };
  }
  if (action === "generate-timeline") {
    const topic = promptText?.trim() || "Launch Roadmap";
    const phases = [
      { label: "Phase 1 \xB7 Align", detail: "Scope & stakeholder kickoff", color: "#4F46E5", fill: theme === "dark" ? "#1E1B4B" : "#EEF2FF" },
      { label: "Phase 2 \xB7 Build", detail: "Core implementation & QA", color: "#059669", fill: theme === "dark" ? "#063729" : "#D1FAE5" },
      { label: "Phase 3 \xB7 Launch", detail: "Rollout, telemetry & review", color: "#D97706", fill: theme === "dark" ? "#3F2305" : "#FEF3C7" }
    ];
    const generated = [
      createExcalidrawElement({
        type: "frame",
        x: Math.round(viewportCenter.x - 360),
        y: Math.round(viewportCenter.y - 120),
        width: 720,
        height: 240,
        frameName: `${topic} \xB7 Timeline`,
        strokeColor: theme === "dark" ? "#475569" : "#CBD5E1",
        backgroundColor: theme === "dark" ? "#0F172A" : "#F8FAFC",
        fillStyle: "solid"
      })
    ];
    phases.forEach((p, idx) => {
      generated.push(
        createExcalidrawElement({
          type: "rectangle",
          x: Math.round(viewportCenter.x - 330 + idx * 230),
          y: Math.round(viewportCenter.y - 45),
          width: 205,
          height: 112,
          strokeColor: p.color,
          backgroundColor: p.fill,
          fillStyle: "solid",
          borderRadius: 12,
          fontSize: 14,
          text: `${p.label}
${p.detail}`
        })
      );
    });
    return {
      action,
      title: `Generate Timeline: ${topic}`,
      summary: "Creates a 3-phase roadmap section with milestone cards.",
      mode: "append-elements",
      proposedElements: generated
    };
  }
  if (action === "shorten-text" || action === "executive-tone" || action === "translate-text") {
    const textTargets = selected.filter((e) => e.text && e.text.trim().length > 0).slice(0, 8);
    const patchedTexts = textTargets.map((el) => {
      const before = el.text || "";
      let after = before;
      if (action === "shorten-text") {
        const words = before.replace(/\s+/g, " ").trim().split(" ");
        after = words.length > 9 ? `${words.slice(0, 8).join(" ")}\u2026` : before.trim();
      } else if (action === "executive-tone") {
        after = before.trim().replace(/^([a-z])/, (m) => m.toUpperCase());
        if (!/^Decision:|^Outcome:|^Priority:/i.test(after)) {
          after = `Priority: ${after}`;
        }
      } else {
        after = before;
        for (const [rx, rep] of TRANSLATE_DICT[targetLang]) {
          after = after.replace(rx, rep);
        }
        after = `[${targetLang}] ${after}`;
      }
      return { id: el.id, before, after };
    });
    return {
      action,
      title: action === "shorten-text" ? "Shorten Selected Text" : action === "executive-tone" ? "Executive Tone Rewrite" : `Translate Selection \u2192 ${targetLang}`,
      summary: patchedTexts.length > 0 ? `Ready to update ${patchedTexts.length} selected element${patchedTexts.length > 1 ? "s" : ""}.` : "Select one or more shapes or stickies with text to preview edits.",
      mode: "patch-selected-text",
      patchedTexts
    };
  }
  const stickies = selected.filter((e) => e.type === "sticky").length;
  const shapes = selected.filter((e) => e.type === "rectangle" || e.type === "ellipse" || e.type === "diamond").length;
  const connectors = selected.filter((e) => e.type === "arrow" || e.type === "line").length;
  const labels = selected.map((e) => e.text || e.frameName).filter((t) => Boolean(t && t.trim())).slice(0, 6).map((t) => `\u2022 ${t.split("\n")[0].slice(0, 48)}`);
  return {
    action,
    title: "Board & Selection Walkthrough",
    summary: `Analyzed ${selected.length} elements (${shapes} shapes, ${stickies} stickies, ${connectors} connectors).`,
    mode: "read-only-insight",
    insightText: labels.length > 0 ? `Key nodes on board:
${labels.join("\n")}` : "Add shapes, stickies, or connectors to inspect their structure."
  };
}

// src/utils/serverObservability.ts
var MAX_LATENCY_SAMPLES = 500;
var ServerObservabilityTracker = class {
  constructor() {
    this.startedAtMs = Date.now();
    this.totalRequests = 0;
    this.statusOk = 0;
    this.status4xx = 0;
    this.status5xx = 0;
    this.latencySamples = [];
    this.routeBuckets = /* @__PURE__ */ new Map();
    this.wsConnectionsTotal = 0;
    this.wsMessagesProcessed = 0;
    this.issueSyncOps = 0;
    this.connectorPosts = 0;
    this.oauthExchanges = 0;
  }
  recordHttpRequest(routePath, statusCode, durationMs) {
    const cleanRoute = routePath.split("?")[0].slice(0, 120) || "/";
    const dur = Math.max(0, Number(durationMs) || 0);
    this.totalRequests += 1;
    if (statusCode >= 500) this.status5xx += 1;
    else if (statusCode >= 400) this.status4xx += 1;
    else this.statusOk += 1;
    this.latencySamples.push(dur);
    if (this.latencySamples.length > MAX_LATENCY_SAMPLES) {
      this.latencySamples.shift();
    }
    const bucket = this.routeBuckets.get(cleanRoute) || {
      count: 0,
      errors4xx: 0,
      errors5xx: 0,
      totalDurationMs: 0
    };
    bucket.count += 1;
    bucket.totalDurationMs += dur;
    if (statusCode >= 500) bucket.errors5xx += 1;
    else if (statusCode >= 400) bucket.errors4xx += 1;
    if (!this.routeBuckets.has(cleanRoute) && this.routeBuckets.size >= 150) {
      const oldest = this.routeBuckets.keys().next().value;
      if (oldest) this.routeBuckets.delete(oldest);
    }
    this.routeBuckets.set(cleanRoute, bucket);
  }
  recordWsConnection() {
    this.wsConnectionsTotal += 1;
  }
  recordWsMessage() {
    this.wsMessagesProcessed += 1;
  }
  recordIssueSync() {
    this.issueSyncOps += 1;
  }
  recordConnectorPost() {
    this.connectorPosts += 1;
  }
  recordOAuthExchange() {
    this.oauthExchanges += 1;
  }
  getSnapshot(runtime) {
    const sorted = [...this.latencySamples].sort((a, b) => a - b);
    const len = sorted.length;
    const avgLatencyMs = len > 0 ? Number((sorted.reduce((sum, n) => sum + n, 0) / len).toFixed(2)) : 0;
    const p50LatencyMs = len > 0 ? Number(sorted[Math.floor((len - 1) * 0.5)].toFixed(2)) : 0;
    const p95LatencyMs = len > 0 ? Number(sorted[Math.floor((len - 1) * 0.95)].toFixed(2)) : 0;
    const topRoutes = Array.from(this.routeBuckets.entries()).map(([route, b]) => ({
      route,
      count: b.count,
      avgMs: Number((b.totalDurationMs / Math.max(1, b.count)).toFixed(2)),
      errors: b.errors4xx + b.errors5xx
    })).sort((a, b) => b.count - a.count).slice(0, 12);
    return {
      status: "ok",
      startedAt: new Date(this.startedAtMs).toISOString(),
      uptimeSeconds: Math.max(0, Math.round((Date.now() - this.startedAtMs) / 1e3)),
      requests: {
        total: this.totalRequests,
        status2xx3xx: this.statusOk,
        status4xx: this.status4xx,
        status5xx: this.status5xx,
        avgLatencyMs,
        p50LatencyMs,
        p95LatencyMs,
        topRoutes
      },
      realtime: {
        activeRooms: runtime.activeRooms,
        activePeers: runtime.activePeers,
        wsConnectionsTotal: this.wsConnectionsTotal,
        wsMessagesProcessed: this.wsMessagesProcessed
      },
      integrations: {
        issueSyncOps: this.issueSyncOps,
        connectorPosts: this.connectorPosts,
        oauthExchanges: this.oauthExchanges
      }
    };
  }
};

// src/utils/serverOAuthHelpers.ts
import crypto19 from "node:crypto";
var STATE_TTL_MS = 10 * 60 * 1e3;
var MAX_PENDING_STATES = 1e3;
var SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var MAX_SESSIONS = 5e3;
var globalStore = globalThis;
var pendingStates = globalStore.__velumOAuthPendingStates ??= /* @__PURE__ */ new Map();
var sessions = globalStore.__velumOAuthSessions ??= /* @__PURE__ */ new Map();
var OAUTH_NS = "oauth_sessions";
function initOAuthVault(storage) {
  globalStore.__velumOAuthStorage = storage;
  const now = Date.now();
  for (const row of storage.list(OAUTH_NS)) {
    if (!row.value || typeof row.value.expiresAt !== "number" || row.value.expiresAt <= now) {
      storage.delete(OAUTH_NS, row.key);
      continue;
    }
    const plain = storage.decryptSecret(row.value.enc);
    if (!plain) continue;
    try {
      const parsed = JSON.parse(plain);
      sessions.set(row.key, { providers: parsed.providers || {}, expiresAt: row.value.expiresAt });
    } catch {
      storage.delete(OAUTH_NS, row.key);
    }
  }
}
function persistOAuthSession(sessionId, entry) {
  const storage = globalStore.__velumOAuthStorage;
  if (!storage) return;
  if (!entry) {
    storage.delete(OAUTH_NS, sessionId);
    return;
  }
  const enc = storage.encryptSecret(JSON.stringify(entry));
  storage.set(OAUTH_NS, sessionId, { enc, expiresAt: entry.expiresAt });
}
var OAUTH_STATE_COOKIE_NAME = "oauth_state_nonce";
var OAUTH_SESSION_COOKIE_NAME = "oauth_session";
var OAUTH_PROVIDER_CONFIGS = {
  github: {
    id: "github",
    label: "GitHub",
    clientIdEnv: "GITHUB_CLIENT_ID",
    clientSecretEnv: "GITHUB_CLIENT_SECRET",
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    scope: "repo read:user",
    callbackPath: "/auth/callback/github"
  },
  linear: {
    id: "linear",
    label: "Linear",
    clientIdEnv: "LINEAR_CLIENT_ID",
    clientSecretEnv: "LINEAR_CLIENT_SECRET",
    authorizeUrl: "https://linear.app/oauth/authorize",
    tokenUrl: "https://api.linear.app/oauth/token",
    scope: "read,write,issues:create",
    callbackPath: "/auth/callback/linear",
    extraAuthParams: { prompt: "consent" }
  },
  jira: {
    id: "jira",
    label: "Atlassian Jira",
    clientIdEnv: "JIRA_CLIENT_ID",
    clientSecretEnv: "JIRA_CLIENT_SECRET",
    authorizeUrl: "https://auth.atlassian.com/authorize",
    tokenUrl: "https://auth.atlassian.com/oauth/token",
    scope: "read:jira-work write:jira-work offline_access",
    callbackPath: "/auth/callback/jira",
    extraAuthParams: { audience: "api.atlassian.com", prompt: "consent" }
  },
  slack: {
    id: "slack",
    label: "Slack",
    clientIdEnv: "SLACK_CLIENT_ID",
    clientSecretEnv: "SLACK_CLIENT_SECRET",
    authorizeUrl: "https://slack.com/oauth/v2/authorize",
    tokenUrl: "https://slack.com/api/oauth.v2.access",
    scope: "chat:write,incoming-webhook",
    callbackPath: "/auth/callback/slack"
  },
  notion: {
    id: "notion",
    label: "Notion",
    clientIdEnv: "NOTION_CLIENT_ID",
    clientSecretEnv: "NOTION_CLIENT_SECRET",
    authorizeUrl: "https://api.notion.com/v1/oauth/authorize",
    tokenUrl: "https://api.notion.com/v1/oauth/token",
    scope: "",
    callbackPath: "/auth/callback/notion",
    extraAuthParams: { owner: "user" }
  },
  confluence: {
    id: "confluence",
    label: "Confluence",
    clientIdEnv: "CONFLUENCE_CLIENT_ID",
    clientSecretEnv: "CONFLUENCE_CLIENT_SECRET",
    authorizeUrl: "https://auth.atlassian.com/authorize",
    tokenUrl: "https://auth.atlassian.com/oauth/token",
    scope: "read:confluence-content.all write:confluence-content offline_access",
    callbackPath: "/auth/callback/confluence",
    extraAuthParams: { audience: "api.atlassian.com", prompt: "consent" }
  }
};
function isValidOAuthProvider(raw) {
  return raw === "github" || raw === "linear" || raw === "jira" || raw === "slack" || raw === "notion" || raw === "confluence";
}
function getAppUrl() {
  const raw = process.env["APP_URL"];
  const effective = raw && raw !== "MY_APP_URL" ? raw : "http://localhost:3000";
  return effective.replace(/\/+$/, "");
}
function getExpectedOrigin() {
  return new URL(getAppUrl()).origin;
}
function isAllowedRequestOrigin(originHeader) {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}
function getRedirectUri(callbackPath = "/auth/callback") {
  return `${getAppUrl()}${callbackPath}`;
}
function sha256Hex2(value) {
  return crypto19.createHash("sha256").update(value, "utf8").digest("hex");
}
function createPkceVerifierAndChallenge() {
  const codeVerifier = crypto19.randomBytes(32).toString("base64url");
  const codeChallenge = crypto19.createHash("sha256").update(codeVerifier, "ascii").digest("base64url");
  return { codeVerifier, codeChallenge };
}
function createOAuthState(provider, options) {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldest = pendingStates.keys().next().value;
    if (!oldest) break;
    pendingStates.delete(oldest);
  }
  const state = crypto19.randomBytes(32).toString("hex");
  const nonce = crypto19.randomBytes(32).toString("hex");
  let codeVerifier;
  let codeChallenge;
  if (options?.withPkce) {
    const pkce = createPkceVerifierAndChallenge();
    codeVerifier = pkce.codeVerifier;
    codeChallenge = pkce.codeChallenge;
  }
  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex2(nonce),
    codeVerifier,
    expiresAt: now + STATE_TTL_MS
  });
  return { state, nonce, codeChallenge };
}
function consumeOAuthState(expectedProvider, incomingState, cookieNonce) {
  if (!incomingState || !cookieNonce) return { ok: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { ok: false };
  pendingStates.delete(incomingState);
  if (entry.provider !== expectedProvider || entry.expiresAt <= Date.now()) {
    return { ok: false };
  }
  const expectedBuf = Buffer.from(entry.nonceHash, "utf8");
  const actualBuf = Buffer.from(sha256Hex2(cookieNonce), "utf8");
  if (expectedBuf.length !== actualBuf.length || !crypto19.timingSafeEqual(expectedBuf, actualBuf)) {
    return { ok: false };
  }
  return { ok: true, codeVerifier: entry.codeVerifier };
}
function saveProviderSessionToken(existingSessionId, provider, record) {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (!oldest) break;
    sessions.delete(oldest);
  }
  const sessionId = existingSessionId && sessions.has(existingSessionId) ? existingSessionId : crypto19.randomBytes(32).toString("hex");
  const current = sessions.get(sessionId);
  const nextEntry = {
    providers: {
      ...current?.providers || {},
      [provider]: record
    },
    expiresAt: now + SESSION_TTL_MS
  };
  sessions.set(sessionId, nextEntry);
  persistOAuthSession(sessionId, nextEntry);
  return sessionId;
}
function getProviderSessionRecord(sessionId, provider) {
  if (!sessionId) return null;
  let entry = sessions.get(sessionId);
  if (!entry && globalStore.__velumOAuthStorage) {
    const row = globalStore.__velumOAuthStorage.get(OAUTH_NS, sessionId);
    if (row && row.expiresAt > Date.now()) {
      const plain = globalStore.__velumOAuthStorage.decryptSecret(row.enc);
      if (plain) {
        try {
          entry = JSON.parse(plain);
          sessions.set(sessionId, entry);
        } catch {
        }
      }
    }
  }
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    persistOAuthSession(sessionId, null);
    return null;
  }
  return entry.providers[provider] || null;
}
function getOAuthSessionSummary(sessionId) {
  const result = {};
  Object.keys(OAUTH_PROVIDER_CONFIGS).forEach((pid) => {
    const cfg = OAUTH_PROVIDER_CONFIGS[pid];
    const rec = getProviderSessionRecord(sessionId, pid);
    const configured = Boolean(process.env[cfg.clientIdEnv] && process.env[cfg.clientSecretEnv]);
    result[pid] = {
      connected: Boolean(rec?.accessToken),
      configured,
      callbackPath: cfg.callbackPath,
      accountLabel: rec?.accountLabel,
      cloudId: rec?.cloudId
    };
  });
  return result;
}
function removeProviderFromSession(sessionId, provider) {
  if (!sessionId) return;
  if (!provider) {
    sessions.delete(sessionId);
    persistOAuthSession(sessionId, null);
    return;
  }
  const entry = sessions.get(sessionId);
  if (!entry) return;
  delete entry.providers[provider];
  if (Object.keys(entry.providers).length === 0) {
    sessions.delete(sessionId);
    persistOAuthSession(sessionId, null);
  } else {
    persistOAuthSession(sessionId, entry);
  }
}
function renderOAuthCallbackHtml(success, provider, errorMessage) {
  const payload = success ? { type: "OAUTH_AUTH_SUCCESS", provider } : { type: "OAUTH_AUTH_ERROR", provider, error: errorMessage || "Authentication failed" };
  const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c");
  const statusText = success ? `${OAUTH_PROVIDER_CONFIGS[provider].label} connected successfully. This window will close automatically.` : `${OAUTH_PROVIDER_CONFIGS[provider].label} authentication failed. You can close this window and try again.`;
  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Velum OAuth Callback</title></head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

// src/utils/workspaceConnectorsEngine.ts
function normalizeTrackerStatus(rawStatus) {
  const s = (rawStatus || "").trim().toLowerCase();
  if (/done|closed|resolved|completed|merged|shipped/.test(s)) return "done";
  if (/progress|review|started|doing|active|testing/.test(s)) return "in-progress";
  return "open";
}
function extractLinkedTrackerTarget(link) {
  if (!link) return null;
  const ghMatch = link.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/issues\/(\d+)/i);
  if (ghMatch) {
    return {
      provider: "github",
      owner: ghMatch[1],
      repo: ghMatch[2],
      issueNumber: ghMatch[3],
      identifier: `#${ghMatch[3]}`,
      url: link
    };
  }
  const linMatch = link.match(/^https?:\/\/linear\.app\/[^/]+\/issue\/([A-Z]+-\d+)/i);
  if (linMatch) {
    return {
      provider: "linear",
      identifier: linMatch[1].toUpperCase(),
      url: link
    };
  }
  const jiraMatch = link.match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/i);
  if (jiraMatch) {
    return {
      provider: "jira",
      identifier: jiraMatch[1].toUpperCase(),
      url: link
    };
  }
  return null;
}
function buildSlackBoardDigestPayload(params) {
  const cleanItems = params.actionItems.slice(0, 6).map((t) => `\u2022 ${t}`);
  return {
    text: `Velum Update \u2014 ${params.title}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: params.title.slice(0, 140), emoji: true }
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `${params.summary}
${cleanItems.length > 0 ? `
*Highlights & Action Items*
${cleanItems.join("\n")}` : ""}`
        }
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Shared by *${params.actor || "Velum Facilitator"}* \xB7 <${params.boardUrl}|Open Board in Velum>`
          }
        ]
      }
    ]
  };
}
function buildTeamsAdaptiveCardPayload(params) {
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.4",
          body: [
            {
              type: "TextBlock",
              text: params.title,
              weight: "Bolder",
              size: "Medium",
              wrap: true
            },
            {
              type: "TextBlock",
              text: params.summary,
              wrap: true
            },
            ...params.actionItems.length > 0 ? [
              {
                type: "FactSet",
                facts: params.actionItems.slice(0, 6).map((item, idx) => ({
                  title: `Item ${idx + 1}`,
                  value: item
                }))
              }
            ] : [],
            {
              type: "TextBlock",
              text: `Shared by ${params.actor || "Velum Facilitator"}`,
              isSubtle: true,
              size: "Small"
            }
          ],
          actions: [
            {
              type: "Action.OpenUrl",
              title: "Open Board in Velum",
              url: params.boardUrl
            }
          ]
        }
      }
    ]
  };
}

// src/utils/mcpSuiteEngine.ts
var SUPPORTED_SUITE_APP_TYPES = [
  "sketch",
  "workshop",
  "architect",
  "plan",
  "frame",
  "flow",
  "atlas",
  "deck"
];
var SUITE_APP_LABELS = {
  sketch: "Calque Trace",
  workshop: "Calque Huddle",
  architect: "Calque Schema",
  plan: "Calque Plan",
  frame: "Calque Frame",
  flow: "Calque Flow",
  atlas: "Calque Atlas",
  deck: "Calque Deck"
};
function normalizeSuiteAppType(raw) {
  if (typeof raw === "string" && SUPPORTED_SUITE_APP_TYPES.includes(raw)) {
    return raw;
  }
  return "sketch";
}
function isValidSuiteAppTypeFilter(raw) {
  return typeof raw === "string" && SUPPORTED_SUITE_APP_TYPES.includes(raw);
}
function formatMcpBoardList(rawScenes, appTypeFilter) {
  const filter = isValidSuiteAppTypeFilter(appTypeFilter) ? appTypeFilter : null;
  return rawScenes.filter((s) => s && typeof s === "object" && !s.isTrashed).map((s) => {
    const appType = normalizeSuiteAppType(s.appType);
    const studioData = s.studioData && typeof s.studioData === "object" && !Array.isArray(s.studioData) ? s.studioData : null;
    const studioKeys = studioData ? Object.keys(studioData) : [];
    return {
      id: String(s.id || ""),
      title: String(s.title || "Untitled Board"),
      appType,
      appName: SUITE_APP_LABELS[appType],
      updatedAt: String(s.updatedAt || ""),
      elementCount: Array.isArray(s.elements) ? s.elements.length : 0,
      hasStudioData: studioKeys.length > 0,
      studioKeys
    };
  }).filter((item) => filter ? item.appType === filter : true);
}
function summarizeBoardForMcp(rawScene) {
  const appType = normalizeSuiteAppType(rawScene.appType);
  const elements = Array.isArray(rawScene.elements) ? rawScene.elements.filter((e) => e && !e.isDeleted) : [];
  const studioData = rawScene.studioData && typeof rawScene.studioData === "object" && !Array.isArray(rawScene.studioData) ? rawScene.studioData : {};
  let summary;
  if (appType === "plan" && studioData.plan) {
    const items = Array.isArray(studioData.plan.items) ? studioData.plan.items : [];
    const squads = Array.isArray(studioData.plan.squads) ? studioData.plan.squads : [];
    const totalPoints = items.reduce((acc, it) => acc + (Number(it?.points) || 0), 0);
    summary = {
      quarterLabel: studioData.plan.quarterLabel || "",
      itemCount: items.length,
      squadCount: squads.length,
      totalPoints,
      items: items.slice(0, 20).map((it) => ({
        key: it.key,
        title: it.title,
        status: it.status,
        priority: it.priority,
        owner: it.owner,
        points: it.points
      }))
    };
  } else if (appType === "frame" && studioData.frame) {
    const f = studioData.frame;
    const artboards = Array.isArray(f.artboards) ? f.artboards : [];
    const edges = Array.isArray(f.edges) ? f.edges : [];
    const components = Array.isArray(f.components) ? f.components : [];
    const pages = Array.isArray(f.pages) ? f.pages : [];
    const activeMode = f.tokens?.activeMode || f.tokens?.previewMode || "light";
    summary = {
      mode: f.mode || "design",
      activeTokenMode: activeMode,
      tokens: {
        radiusScale: f.tokens?.radiusScale ?? 10,
        spacingUnit: f.tokens?.spacingUnit ?? 8,
        density: f.tokens?.density || "cozy",
        palette: f.tokens?.modes?.[activeMode] || null
      },
      designMd: typeof f.designMd?.markdown === "string" ? f.designMd.markdown.slice(0, 2400) : null,
      pageCount: pages.length || 1,
      pages: pages.map((p) => ({ id: p.id, name: p.name, artboardCount: Array.isArray(p.artboardIds) ? p.artboardIds.length : 0 })),
      componentCount: components.length,
      components: components.slice(0, 20).map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        variant: c.variant,
        codeConnect: c.codeConnect || null
      })),
      artboardCount: artboards.length,
      prototypeEdgeCount: edges.length,
      artboards: artboards.map((ab) => {
        const nodes = Array.isArray(ab.nodes) ? ab.nodes : [];
        return {
          id: ab.id,
          name: ab.name,
          preset: ab.preset,
          width: ab.width,
          height: ab.height,
          layoutMode: ab.layoutMode,
          devStatus: ab.devStatus || "draft",
          nodeCount: nodes.length,
          nestedContainerCount: nodes.filter((n) => n?.isContainer || n?.type === "container").length,
          nodes: nodes.slice(0, 24).map((n) => ({
            id: n.id,
            type: n.type,
            label: n.label,
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            rotation: n.rotation || 0,
            blendMode: n.blendMode || "normal",
            fixedOnScroll: Boolean(n.fixedOnScroll),
            textStyle: n.textStyle || null,
            imageUrl: n.imageUrl || null,
            parentId: n.parentId || null,
            sizingH: n.sizingH || null,
            tokenBindings: n.tokenBindings || null
          }))
        };
      }),
      edges: edges.slice(0, 30).map((e) => ({
        from: `${e.sourceArtboardId}:${e.sourceNodeId}`,
        to: e.targetArtboardId,
        trigger: e.trigger,
        transition: e.transition
      }))
    };
  } else if (appType === "flow" && studioData.flow) {
    const lanes = Array.isArray(studioData.flow.lanes) ? studioData.flow.lanes : [];
    const nodes = Array.isArray(studioData.flow.nodes) ? studioData.flow.nodes : [];
    const edges = Array.isArray(studioData.flow.edges) ? studioData.flow.edges : [];
    const totalDurationMinutes = nodes.reduce(
      (acc, n) => acc + (Number(n?.durationMinutes) || 0),
      0
    );
    summary = {
      laneCount: lanes.length,
      nodeCount: nodes.length,
      edgeCount: edges.length,
      totalDurationMinutes,
      lanes: lanes.map((l) => l.name),
      steps: nodes.slice(0, 20).map((n) => ({
        id: n.id,
        type: n.type,
        label: n.label,
        durationMinutes: n.durationMinutes
      }))
    };
  } else if (appType === "atlas" && studioData.atlas) {
    const nodes = Array.isArray(studioData.atlas.nodes) ? studioData.atlas.nodes : [];
    const criteria = Array.isArray(studioData.atlas.criteria) ? studioData.atlas.criteria : [];
    summary = {
      viewMode: studioData.atlas.viewMode || "mindmap",
      nodeCount: nodes.length,
      criteriaCount: criteria.length,
      nodes: nodes.slice(0, 25).map((n) => ({
        id: n.id,
        title: n.title,
        status: n.status,
        owner: n.owner
      }))
    };
  } else if (appType === "deck" && studioData.deck) {
    const slides = Array.isArray(studioData.deck.slides) ? studioData.deck.slides : [];
    const portalCount = slides.filter((s) => Boolean(s?.portal?.sceneId)).length;
    summary = {
      slideCount: slides.length,
      livePortalCount: portalCount,
      slides: slides.map((s) => ({
        id: s.id,
        layout: s.layout,
        title: s.title,
        portalSceneId: s.portal?.sceneId || null
      }))
    };
  } else {
    const labels = elements.map((e) => String(e.c4Title || e.text || e.customLabel || "").trim()).filter(Boolean).slice(0, 25);
    summary = {
      nodeCount: elements.filter((e) => e.type !== "arrow" && e.type !== "line").length,
      connectorCount: elements.filter((e) => e.type === "arrow" || e.type === "line").length,
      labels
    };
  }
  return {
    id: String(rawScene.id || ""),
    title: String(rawScene.title || "Untitled Board"),
    appType,
    appName: SUITE_APP_LABELS[appType],
    elementCount: elements.length,
    summary
  };
}
var MCP_TOOL_DEFINITIONS = [
  {
    name: "list_boards",
    scope: "read",
    description: "List boards across all 8 Calque studios (optional args.appType filter)"
  },
  {
    name: "get_board",
    scope: "read",
    description: "Fetch full JSON geometry, pages, and studioData for any Calque board id"
  },
  {
    name: "get_board_summary",
    scope: "read",
    description: "Fetch structured AI-ready summary for Plan, Frame, Flow, Atlas, Deck, Trace, Huddle, or Schema boards"
  },
  {
    name: "create_diagram",
    scope: "read-write",
    description: "Create a new diagram board from DSL code or nodes (matches Eraser MCP create_diagram)"
  },
  {
    name: "update_diagram",
    scope: "read-write",
    description: "Update an existing diagram board code, title, or elements (matches Eraser MCP update_diagram)"
  },
  {
    name: "export_diagram",
    scope: "read",
    description: "Export a board to SVG, PNG, PDF, or JSON format (matches Eraser MCP export_diagram)"
  },
  {
    name: "sync_markdown_diagram",
    scope: "read-write",
    description: "Synchronize an embedded <!-- eraser-diagram:id --> block in a markdown doc with a board"
  },
  {
    name: "scan_cloud_infra",
    scope: "read-write",
    description: "Scan live cloud infrastructure (AWS, GCP, Azure, ServiceNow, Cisco) and detect diagram drift"
  },
  {
    name: "add_board_comment",
    scope: "read-write",
    description: "Append a persisted review comment onto a board"
  },
  {
    name: "frame_create_artboard",
    scope: "read-write",
    description: "Create a responsive mobile, tablet, or desktop Frame artboard with layout mode and grid"
  },
  {
    name: "frame_upsert_node",
    scope: "read-write",
    description: "Create or patch a Frame node (position, size, rotation, blendMode, constraints, imageUrl, fill, stroke, typography, tokenBindings)"
  },
  {
    name: "frame_apply_text_style",
    scope: "read-write",
    description: "Apply a named Frame typography preset (display, h1, h2, body, caption, mono) to a node"
  },
  {
    name: "frame_wire_prototype",
    scope: "read-write",
    description: "Connect a Frame node to a target artboard with trigger, transition, actionType, and optional variable condition"
  },
  {
    name: "frame_audit_a11y",
    scope: "read",
    description: "Run WCAG 2.2 AA contrast, target-size, and focus-order checks across a Frame board"
  },
  {
    name: "frame_export_code",
    scope: "read",
    description: "Export clean React+Tailwind, HTML/CSS, W3C tokens, SwiftUI, Flutter, SVG, or DESIGN.md from a Frame artboard"
  }
];
function createDiagramViaMcp(params) {
  const appType = normalizeSuiteAppType(params.appType);
  const id = `scene_mcp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const elements = [];
  if (params.code) {
    const lines = params.code.split("\n").filter((l) => l.trim().length > 0);
    lines.forEach((line, idx) => {
      elements.push({
        id: `mcp_node_${idx}`,
        type: "rectangle",
        x: 100 + idx % 3 * 220,
        y: 100 + Math.floor(idx / 3) * 120,
        width: 180,
        height: 80,
        text: line.trim(),
        shapeVariant: "index-card",
        strokeColor: "#000000",
        backgroundColor: "#f8fafc",
        fillStyle: "solid",
        strokeWidth: 1.5,
        version: 1,
        isDeleted: false
      });
    });
  }
  return {
    id,
    title: params.title || "Untitled MCP Diagram",
    appType,
    elements,
    appState: {
      theme: params.theme || "light",
      zoom: 1,
      scrollX: 0,
      scrollY: 0
    },
    version: 1,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function updateDiagramViaMcp(existingScene, patch) {
  let nextElements = Array.isArray(existingScene.elements) ? [...existingScene.elements] : [];
  if (Array.isArray(patch.elements)) {
    nextElements = patch.elements;
  } else if (patch.code) {
    const lines = patch.code.split("\n").filter((l) => l.trim().length > 0);
    nextElements = lines.map((line, idx) => ({
      id: `mcp_node_${idx}`,
      type: "rectangle",
      x: 100 + idx % 3 * 220,
      y: 100 + Math.floor(idx / 3) * 120,
      width: 180,
      height: 80,
      text: line.trim(),
      shapeVariant: "index-card",
      strokeColor: "#000000",
      backgroundColor: "#f8fafc",
      fillStyle: "solid",
      strokeWidth: 1.5,
      version: 2,
      isDeleted: false
    }));
  }
  return {
    ...existingScene,
    title: patch.title || existingScene.title,
    elements: nextElements,
    version: (Number(existingScene.version) || 1) + 1,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// src/utils/cloudScannerEngine.ts
function detectDriftBetweenInventoryAndDiagram(inventory, elements) {
  const activeNodes = elements.filter((e) => !e.isDeleted && e.type !== "arrow" && e.type !== "line");
  const nodeEntries = activeNodes.map((n) => ({
    el: n,
    titleLower: (n.c4Title || n.text || "").toLowerCase().trim(),
    techLower: (n.c4Technology || n.c4Description || n.text || "").toLowerCase().trim()
  }));
  const driftItems = [];
  let inSyncCount = 0;
  const matchedNodeIds = /* @__PURE__ */ new Set();
  for (const res of inventory.resources) {
    const resName = res.name.toLowerCase().trim();
    const matched = nodeEntries.find(
      (entry) => entry.titleLower.length > 0 && (entry.titleLower.includes(resName) || resName.includes(entry.titleLower))
    );
    if (!matched) {
      driftItems.push({
        resourceId: res.id,
        name: res.name,
        type: res.type,
        driftType: "missing_in_diagram",
        details: `Discovered active ${res.type} in ${res.region || "cloud"} but omitted from architecture board.`,
        severity: res.category === "database" || res.category === "security" ? "high" : "medium"
      });
    } else {
      matchedNodeIds.add(matched.el.id);
      inSyncCount++;
      const expectedTypeKeyword = res.type.toLowerCase().split(/[\s/(]+/)[0];
      const hasTechMismatch = Boolean(matched.el.c4Technology) && expectedTypeKeyword.length >= 3 && !matched.techLower.includes(expectedTypeKeyword);
      const hasRegionMismatch = Boolean(res.region) && Boolean(matched.el.c4Description) && /us-|eu-|ap-/.test(matched.el.c4Description) && !matched.el.c4Description.toLowerCase().includes(res.region.toLowerCase());
      if (hasTechMismatch || hasRegionMismatch) {
        driftItems.push({
          resourceId: `${res.id}_cfg`,
          name: res.name,
          type: res.type,
          driftType: "config_mismatch",
          details: hasRegionMismatch ? `Diagram specifies a different region than live ${res.region} deployment.` : `Diagram technology "${matched.el.c4Technology}" differs from live "${res.type}".`,
          severity: res.category === "database" || res.category === "security" ? "high" : "low"
        });
      }
    }
  }
  for (const entry of nodeEntries) {
    if (matchedNodeIds.has(entry.el.id)) continue;
    const isCloudOrInfraNode = entry.el.id.startsWith("cloud_node_") || entry.el.shapeVariant === "index-card" || Boolean(entry.el.c4Technology);
    if (!isCloudOrInfraNode || !entry.titleLower) continue;
    driftItems.push({
      resourceId: `orphan_${entry.el.id}`,
      name: entry.el.c4Title || entry.el.text?.split("\n")[0] || entry.el.id,
      type: entry.el.c4Technology || "Diagram Node",
      driftType: "missing_in_cloud",
      details: `Present on architecture board but not found in ${inventory.provider.toUpperCase()} live inventory.`,
      severity: "medium"
    });
  }
  const total = inventory.resources.length;
  const mismatchPenalty = driftItems.filter((d) => d.driftType !== "missing_in_diagram").length;
  const baseHealth = total > 0 ? Math.round(inSyncCount / total * 100) : 100;
  const healthScorePct = Math.max(0, baseHealth - mismatchPenalty * 5);
  return {
    provider: inventory.provider,
    analyzedAt: (/* @__PURE__ */ new Date()).toISOString(),
    totalLiveResources: total,
    totalDiagramNodes: activeNodes.length,
    inSyncCount,
    driftItems,
    healthScorePct
  };
}

// src/utils/eraserbotEngine.ts
function injectDiagramIntoMarkdown(markdown, diagramId, diagramCode, options) {
  const type = options?.type || "architecture";
  const title = options?.title || "System Diagram";
  const previewComment = options?.previewUrl ? `
![${title}](${options.previewUrl})
` : "";
  const blockText = `<!-- eraser-diagram:${diagramId} type="${type}" title="${title}" -->
${diagramCode.trim()}${previewComment}
<!-- end-eraser-diagram -->`;
  const existingBlockRegex = new RegExp(
    `<!--\\s*eraser-diagram:${diagramId}[\\s\\S]*?<!--\\s*end-eraser-diagram\\s*-->`,
    "g"
  );
  if (existingBlockRegex.test(markdown)) {
    return markdown.replace(existingBlockRegex, blockText);
  }
  return markdown.trimEnd() + "\n\n" + blockText + "\n";
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path15.dirname(__filename);
function isRetryableGeminiError(err) {
  const msg = err instanceof Error ? err.message : String(err || "");
  return /429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(msg);
}
async function withGeminiRetry(fn, maxRetries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableGeminiError(err)) {
        const delayMs = 650 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}
async function withGeminiModelRetry(fn, primaryModel = "gemini-4-hydrogen", _fallbackModel = "gemini-3.5-flash-lite", speedProfile = "auto") {
  const chain = orderGeminiModelsForExecution({
    complexity: speedProfile === "fast" ? "simple" : "standard",
    speedProfile,
    configuredOverride: primaryModel,
    cooledDownModels: getCooledDownGeminiModels()
  });
  let lastError;
  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i];
    try {
      return await withGeminiRetry(() => fn(candidate), 1);
    } catch (err) {
      lastError = err;
      if (isGeminiTransientError(err)) {
        markGeminiModelCooldown(candidate);
      }
      if (i === chain.length - 1 || !isRetryableGeminiError(err) && !isGeminiTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}
function extractCleanErrorMessage(err, fallback) {
  const raw = err instanceof Error ? err.message : String(err || "");
  if (!raw) return fallback;
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return "AI service is temporarily busy.";
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return "AI rate limit reached briefly.";
  }
  try {
    const parsed = JSON.parse(raw);
    const clean = parsed?.error?.message || parsed?.message;
    if (clean && typeof clean === "string") return clean.slice(0, 180);
  } catch {
  }
  return raw.slice(0, 180);
}
var collabRooms = /* @__PURE__ */ new Map();
var roomChatHistory = /* @__PURE__ */ new Map();
var deckLiveWsRooms = /* @__PURE__ */ new Map();
function broadcastDeckLiveRoom(sessionId, payload, excludeWs) {
  const peers = deckLiveWsRooms.get(sessionId);
  if (!peers || peers.size === 0) return;
  const serialized = JSON.stringify(payload);
  for (const peerWs of peers) {
    if (peerWs === excludeWs) continue;
    if (peerWs.readyState === WebSocket.OPEN) {
      try {
        peerWs.send(serialized);
      } catch {
      }
    }
  }
}
function broadcastToRoom(roomId, payload, excludeClientId) {
  const room = collabRooms.get(roomId);
  if (!room) return;
  const serialized = JSON.stringify(payload);
  for (const [peerId, peer] of room.peers.entries()) {
    if (peerId === excludeClientId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      try {
        peer.ws.send(serialized);
      } catch {
      }
    }
  }
}
function getRoomRoster(room) {
  return Array.from(room.peers.values()).map((p) => ({
    clientId: p.clientId,
    uniqueId: p.uniqueId,
    name: p.name,
    color: p.color,
    x: p.x,
    y: p.y
  }));
}
async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3e3;
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(createSecurityHeadersMiddleware());
  app.use(cookieParser());
  app.use(
    express.json({
      limit: "16mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString("utf8");
      }
    })
  );
  app.post("/api/webhooks/stripe", (req, res) => {
    const secret = (process.env.STRIPE_WEBHOOK_SECRET || "").trim();
    if (!secret) {
      res.status(503).json({
        ok: false,
        error: "Stripe billing webhook is not configured. Set STRIPE_WEBHOOK_SECRET on the server."
      });
      return;
    }
    const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
    const sig = req.header("stripe-signature");
    if (!verifyStripeWebhookSignature(rawBody, sig, secret)) {
      res.status(400).json({ ok: false, error: "Invalid Stripe webhook signature." });
      return;
    }
    res.json({ ok: true, received: true, emailConfigured: isEmailConfigured() });
  });
  const MAX_RATE_LIMIT_BUCKETS = 1e4;
  const rateLimitBuckets = /* @__PURE__ */ new Map();
  const rateLimitCleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, b] of rateLimitBuckets.entries()) {
      if (now > b.resetAt) {
        rateLimitBuckets.delete(k);
      }
    }
  }, 6e4);
  rateLimitCleanupTimer.unref?.();
  const createRateLimiter = (maxRequests, windowMs, actionName) => {
    return (req, res, next) => {
      const ip = req.ip || req.socket.remoteAddress || "unknown-client";
      const key = `${actionName}:${ip}`;
      const now = Date.now();
      const bucket = rateLimitBuckets.get(key);
      if (!bucket || now > bucket.resetAt) {
        if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
          const oldestKey = rateLimitBuckets.keys().next().value;
          if (oldestKey !== void 0) rateLimitBuckets.delete(oldestKey);
        }
        rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
        return next();
      }
      if (bucket.count >= maxRequests) {
        res.setHeader("Retry-After", Math.max(1, Math.ceil((bucket.resetAt - now) / 1e3)));
        return res.status(429).json({
          ok: false,
          error: `Too many requests for ${actionName}. Please try again later.`
        });
      }
      bucket.count++;
      return next();
    };
  };
  const guestAuthLimiter = createRateLimiter(30, 6e4, "guest session issuance");
  const aiAssistLimiter = createRateLimiter(45, 6e4, "AI studio assist");
  const aiPipelineLimiter = createRateLimiter(15, 6e4, "AI suite pipeline");
  const analyticsResetLimiter = createRateLimiter(15, 6e4, "analytics reset");
  const obsTracker = new ServerObservabilityTracker();
  app.use("/api", (req, res, next) => {
    const start = performance.now();
    res.on("finish", () => {
      obsTracker.recordHttpRequest(req.originalUrl || req.path || "/api", res.statusCode, performance.now() - start);
    });
    next();
  });
  const resolvedDataDirEnv = process.env.CALQUE_DATA_DIR || process.env.DATA_DIR;
  const dataDir = resolvedDataDirEnv ? path15.resolve(resolvedDataDirEnv) : path15.resolve(__dirname, ".velum-data");
  const workspaceStateFile = path15.join(dataDir, "workspace.json");
  const governanceStore = new ServerGovernanceStore(dataDir);
  const yjsRoomStore = new ServerYjsRoomStore(dataDir);
  initOAuthVault(getStorageAdapter({ dataDir }));
  const blobStore = new ServerBlobStore(dataDir);
  const sessionSigner = new ServerSessionSigner(dataDir);
  const requireAuth = (minScope = "read") => {
    return async (req, res, next) => {
      const checked = await authenticateBearerCredential(req.headers.authorization, {
        governanceStore,
        sessionSigner,
        verifySchemaApiToken: (rawToken) => verifySchemaApiToken(dataDir, rawToken)
      });
      if (!checked.ok) {
        res.status(401).json({
          ok: false,
          code: "AUTH_REQUIRED",
          error: checked.error
        });
        return;
      }
      if (!scopeSatisfies(checked.auth.scope, minScope)) {
        res.status(403).json({
          ok: false,
          code: "INSUFFICIENT_SCOPE",
          error: `Token scope "${checked.auth.scope}" cannot perform "${minScope}" operation.`
        });
        return;
      }
      req.velumAuth = checked.auth;
      next();
    };
  };
  const resolveAuthorizedAiClient = async () => {
    const { aiConfig } = await governanceStore.getAiExecutionConfig();
    if (!aiConfig.aiEnabled) {
      return {
        ok: false,
        status: 403,
        reason: "disabled",
        error: "Workspace AI features are disabled by administrator policy."
      };
    }
    if (!aiConfig.allowExternalProviders) {
      return {
        ok: false,
        status: 403,
        reason: "external_blocked",
        error: "External AI providers are disabled by workspace data-governance policy."
      };
    }
    const activeKey = aiConfig.customApiKey || process.env.GEMINI_API_KEY;
    if (!activeKey || activeKey === "MY_GEMINI_API_KEY" || aiConfig.provider !== "gemini") {
      return {
        ok: false,
        status: 503,
        reason: "unconfigured",
        error: "No active Gemini API key configured (add GEMINI_API_KEY or Workspace BYOK key)."
      };
    }
    const requestedModel = (aiConfig.model || "").trim();
    const modelName = !requestedModel || /^gemini-(1\.5|2\.0|2\.5)/i.test(requestedModel) ? "gemini-4-hydrogen" : requestedModel;
    const isByok = Boolean(aiConfig.customApiKey);
    return {
      ok: true,
      ai: new GoogleGenAI2({
        apiKey: activeKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      }),
      modelName,
      providerLabel: isByok ? `Gemini (${modelName}) \xB7 BYOK` : `Gemini (${modelName})`,
      isByok
    };
  };
  const requireWorkspacePermission = (action) => {
    return async (req, res, next) => {
      const checked = await authenticateBearerCredential(req.headers.authorization, {
        governanceStore,
        sessionSigner,
        verifySchemaApiToken: (rawToken) => verifySchemaApiToken(dataDir, rawToken)
      });
      if (!checked.ok) {
        res.status(401).json({
          ok: false,
          code: "AUTH_REQUIRED",
          error: checked.error
        });
        return;
      }
      const requiredTokenScope = action === "view" ? "read" : action === "edit_board" ? "read-write" : "admin";
      if (checked.auth.kind === "api-token" && !scopeSatisfies(checked.auth.scope, requiredTokenScope)) {
        res.status(403).json({
          ok: false,
          code: "INSUFFICIENT_SCOPE",
          error: `Token scope "${checked.auth.scope}" cannot perform "${requiredTokenScope}" operation.`
        });
        return;
      }
      let effectiveRole = "Owner";
      const memberHeader = typeof req.headers["x-calque-member-id"] === "string" ? req.headers["x-calque-member-id"].trim() : "";
      if (memberHeader && memberHeader !== "owner_local") {
        const matchedMember = await governanceStore.getMemberByIdOrEmail(memberHeader);
        if (!matchedMember) {
          res.status(403).json({
            ok: false,
            code: "UNKNOWN_MEMBER",
            error: "Selected workspace member profile was not found."
          });
          return;
        }
        effectiveRole = matchedMember.role;
      } else if (checked.auth.kind === "firebase" && checked.auth.email) {
        const matchedByEmail = await governanceStore.getMemberByIdOrEmail(checked.auth.email);
        if (matchedByEmail) {
          effectiveRole = matchedByEmail.role;
        }
      }
      if (!canMemberPerformGovernanceAction(effectiveRole, action)) {
        res.status(403).json({
          ok: false,
          code: "INSUFFICIENT_ROLE",
          error: `Role "${effectiveRole}" does not have permission for this action. Admin or Owner privileges required.`
        });
        return;
      }
      req.velumAuth = checked.auth;
      req.velumActorRole = effectiveRole;
      next();
    };
  };
  const requireTwoFactorIfAdminEnforced = async (req, res, next) => {
    const codeHeader = typeof req.headers["x-velum-2fa-code"] === "string" ? req.headers["x-velum-2fa-code"] : void 0;
    const sessionHeader = typeof req.headers["x-velum-2fa-session"] === "string" ? req.headers["x-velum-2fa-session"] : void 0;
    const gate = await governanceStore.verifyAdminTwoFactorGate({
      codeOrBackup: codeHeader,
      sessionToken: sessionHeader,
      actor: req.velumAuth?.actor || "admin"
    });
    if (!gate.ok) {
      res.status(403).json({
        ok: false,
        code: "2FA_REQUIRED",
        error: gate.error
      });
      return;
    }
    next();
  };
  async function readPersistedWorkspace() {
    try {
      const raw = await fs13.readFile(workspaceStateFile, "utf-8");
      const parsed = JSON.parse(raw);
      const checked = sanitizeWorkspacePayload(parsed);
      return checked.ok ? checked.payload : null;
    } catch {
      return null;
    }
  }
  let workspaceMutationQueue = Promise.resolve();
  function withWorkspaceMutationLock(fn) {
    const run = workspaceMutationQueue.then(fn, fn);
    workspaceMutationQueue = run.then(
      () => void 0,
      () => void 0
    );
    return run;
  }
  async function writePersistedWorkspace(payload) {
    const serialized = JSON.stringify(payload);
    await safeAtomicWriteFile(workspaceStateFile, serialized, 384);
  }
  app.post("/api/auth/guest", guestAuthLimiter, async (req, res) => {
    try {
      const label = typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 60) : "Local Workspace User";
      const collabId = typeof req.body?.collaboratorId === "string" && req.body.collaboratorId.trim() ? req.body.collaboratorId.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) : "";
      const issued = await sessionSigner.issueGuestToken(collabId ? `${label} (${collabId})` : label);
      res.json({ ok: true, ...issued, collaboratorId: collabId || void 0 });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to issue guest session." });
    }
  });
  const getActivePeerCount = () => {
    let total = 0;
    for (const room of collabRooms.values()) {
      total += room.peers.size;
    }
    return total;
  };
  app.get("/api/health", async (_req, res) => {
    const activePeers = getActivePeerCount();
    const snap = obsTracker.getSnapshot({
      activeRooms: collabRooms.size,
      activePeers
    });
    let storageReady = false;
    try {
      await fs13.mkdir(dataDir, { recursive: true });
      storageReady = true;
    } catch {
      storageReady = false;
    }
    const mem = process.memoryUsage();
    res.status(storageReady ? 200 : 503).json({
      ok: storageReady,
      status: storageReady ? "ok" : "degraded",
      storageReady,
      activeRooms: collabRooms.size,
      activePeers,
      uptimeSeconds: snap.uptimeSeconds,
      memoryRssMb: Math.round(mem.rss / (1024 * 1024) * 10) / 10,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get("/api/observability/metrics", requireAuth("read"), async (_req, res) => {
    try {
      const activePeers = getActivePeerCount();
      const snapshot = obsTracker.getSnapshot({
        activeRooms: collabRooms.size,
        activePeers
      });
      const blobs = await blobStore.listBlobs();
      res.json({
        ok: true,
        metrics: snapshot,
        storage: {
          blobCount: blobs.blobs.length,
          totalBytes: blobs.totalBytes
        }
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to collect metrics." });
    }
  });
  app.get("/api/rtc/ice-servers", (_req, res) => {
    const iceServers = [
      { urls: "stun:stun.l.google.com:19302" }
    ];
    const turnUrlsRaw = (process.env.TURN_URLS || "").trim();
    if (turnUrlsRaw) {
      const turnUrls = turnUrlsRaw.split(",").map((u) => u.trim()).filter(Boolean);
      if (turnUrls.length > 0) {
        iceServers.push({
          urls: turnUrls.length === 1 ? turnUrls[0] : turnUrls,
          ...process.env.TURN_USERNAME ? { username: process.env.TURN_USERNAME } : {},
          ...process.env.TURN_CREDENTIAL ? { credential: process.env.TURN_CREDENTIAL } : {}
        });
      }
    }
    res.json({
      iceServers,
      turnConfigured: Boolean(turnUrlsRaw)
    });
  });
  app.get("/api/workspace/health", requireAuth("read"), async (_req, res) => {
    const existing = await readPersistedWorkspace();
    res.json({
      ok: true,
      storage: "disk",
      persisted: Boolean(existing),
      sceneCount: existing?.scenes.length ?? 0,
      folderCount: existing?.folders.length ?? 0,
      updatedAt: existing?.updatedAt ?? null
    });
  });
  app.get("/api/workspace/state", requireWorkspacePermission("view"), async (_req, res) => {
    const existing = await readPersistedWorkspace();
    if (!existing) {
      res.json({ persisted: false, updatedAt: null });
      return;
    }
    res.json({
      persisted: true,
      updatedAt: existing.updatedAt,
      scenes: existing.scenes,
      folders: existing.folders,
      libraries: existing.libraries,
      folderContexts: existing.folderContexts,
      ...existing.projectSpaces ? { projectSpaces: existing.projectSpaces } : {},
      ...existing.notifications ? { notifications: existing.notifications } : {}
    });
  });
  app.put("/api/workspace/state", requireWorkspacePermission("edit_board"), async (req, res) => {
    try {
      const checked = sanitizeWorkspacePayload(req.body);
      if (!checked.ok) {
        res.status(400).json({ ok: false, error: checked.error });
        return;
      }
      const nextPayload = await withWorkspaceMutationLock(async () => {
        const existing = await readPersistedWorkspace();
        const merged = {
          ...checked.payload,
          ...checked.payload.projectSpaces ? { projectSpaces: checked.payload.projectSpaces } : existing?.projectSpaces ? { projectSpaces: existing.projectSpaces } : {},
          ...checked.payload.notifications ? { notifications: checked.payload.notifications } : existing?.notifications ? { notifications: existing.notifications } : {},
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        await writePersistedWorkspace(merged);
        return merged;
      });
      res.json({
        ok: true,
        updatedAt: nextPayload.updatedAt,
        sceneCount: nextPayload.scenes.length,
        folderCount: nextPayload.folders.length
      });
    } catch (err) {
      const code = err?.code;
      const isDiskFull = code === "ENOSPC";
      const message = isDiskFull ? "Server disk is full (ENOSPC); changes are still preserved in your local browser vault." : err instanceof Error ? err.message : "Failed to persist workspace state.";
      res.status(isDiskFull ? 507 : 500).json({ ok: false, code: code || "WRITE_FAILED", error: message });
    }
  });
  app.put("/api/workspace/scenes/:sceneId", requireWorkspacePermission("edit_board"), async (req, res) => {
    try {
      const routeSceneId = String(req.params.sceneId || "").trim();
      if (!routeSceneId) {
        res.status(400).json({ ok: false, error: "Scene ID is required." });
        return;
      }
      const rawScene = req.body;
      const normalizedScene = rawScene && typeof rawScene === "object" && !Array.isArray(rawScene) ? { ...rawScene, id: routeSceneId } : rawScene;
      if (!isValidSceneRecord(normalizedScene)) {
        res.status(400).json({ ok: false, error: "Invalid scene payload." });
        return;
      }
      const saveResult = await withWorkspaceMutationLock(async () => {
        const existing = await readPersistedWorkspace();
        const base = existing ?? {
          version: 1,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          scenes: [],
          folders: [],
          libraries: [],
          folderContexts: {}
        };
        const nextScenes = [...base.scenes];
        const existingIdx = nextScenes.findIndex(
          (s) => s && typeof s === "object" && s.id === routeSceneId
        );
        if (existingIdx >= 0) {
          nextScenes[existingIdx] = normalizedScene;
        } else {
          nextScenes.unshift(normalizedScene);
        }
        const checked2 = sanitizeWorkspacePayload({
          ...base,
          scenes: nextScenes,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        if (!checked2.ok) {
          return { ok: false, error: checked2.error };
        }
        await writePersistedWorkspace(checked2.payload);
        return { ok: true, payload: checked2.payload };
      });
      if (!saveResult.ok) {
        res.status(400).json({ ok: false, error: saveResult.error });
        return;
      }
      const checked = { payload: saveResult.payload };
      void governanceStore.dispatchEvent(
        "board.updated",
        {
          sceneId: routeSceneId,
          title: typeof rawScene?.title === "string" ? rawScene.title : routeSceneId,
          elementCount: Array.isArray(rawScene?.elements) ? rawScene.elements.length : 0
        },
        req.velumAuth?.actor || "workspace-user"
      );
      res.json({
        ok: true,
        sceneId: routeSceneId,
        updatedAt: checked.payload.updatedAt,
        sceneCount: checked.payload.scenes.length
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save scene.";
      res.status(500).json({ ok: false, error: message });
    }
  });
  app.delete("/api/workspace/scenes/:sceneId", requireWorkspacePermission("edit_board"), async (req, res) => {
    try {
      const routeSceneId = String(req.params.sceneId || "").trim();
      if (!routeSceneId) {
        res.status(400).json({ ok: false, error: "Scene ID is required." });
        return;
      }
      const delResult = await withWorkspaceMutationLock(async () => {
        const existing = await readPersistedWorkspace();
        if (!existing) {
          return { deleted: false, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
        }
        const filteredScenes = existing.scenes.filter(
          (s) => !(s && typeof s === "object" && s.id === routeSceneId)
        );
        const deleted = filteredScenes.length !== existing.scenes.length;
        const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        if (deleted) {
          await writePersistedWorkspace({
            ...existing,
            scenes: filteredScenes,
            updatedAt
          });
        }
        return { deleted, updatedAt };
      });
      res.json({ ok: true, sceneId: routeSceneId, deleted: delResult.deleted, updatedAt: delResult.updatedAt });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to delete scene.";
      res.status(500).json({ ok: false, error: message });
    }
  });
  app.get("/api/storage/blobs", requireAuth("read"), async (_req, res) => {
    try {
      const list = await blobStore.listBlobs();
      res.json({ ok: true, ...list });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to list blobs." });
    }
  });
  app.post("/api/storage/blobs", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body || {};
      let mimeType = typeof body.mimeType === "string" ? body.mimeType.trim() : "";
      let rawBase64 = typeof body.base64 === "string" ? body.base64.trim() : "";
      if (typeof body.dataUrl === "string" && body.dataUrl.startsWith("data:")) {
        const match = /^data:([^;,]+);base64,(.+)$/i.exec(body.dataUrl.trim());
        if (!match) {
          res.status(400).json({ ok: false, error: "Invalid base64 dataUrl payload." });
          return;
        }
        mimeType = match[1];
        rawBase64 = match[2];
      }
      if (!mimeType || !rawBase64) {
        res.status(400).json({ ok: false, error: "Provide either dataUrl or base64 + mimeType." });
        return;
      }
      const bytes = Buffer.from(rawBase64, "base64");
      const meta = await blobStore.putBlob({
        bytes,
        mimeType,
        fileName: body.fileName,
        uploadedBy: req.velumAuth?.actor || "workspace-user"
      });
      res.status(201).json({ ok: true, blob: meta });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to store asset blob." });
    }
  });
  app.get("/api/storage/blobs/:blobId", async (req, res) => {
    const found = await blobStore.getBlob(String(req.params.blobId || ""));
    if (!found) {
      res.status(404).json({ ok: false, error: "Asset blob not found." });
      return;
    }
    res.setHeader("Content-Type", found.meta.mimeType);
    res.setHeader("Content-Length", String(found.bytes.byteLength));
    res.setHeader("ETag", `"${found.meta.sha256}"`);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (found.meta.mimeType === "image/svg+xml") {
      res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
    }
    res.send(found.bytes);
  });
  app.delete("/api/storage/blobs/:blobId", requireWorkspacePermission("manage_security"), async (req, res) => {
    const deleted = await blobStore.deleteBlob(String(req.params.blobId || ""));
    res.json({ ok: true, deleted });
  });
  app.post("/api/ai/diagram", requireAuth("read-write"), async (req, res) => {
    try {
      const { prompt, parameters } = req.body;
      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: "Prompt is required to generate a diagram." });
        return;
      }
      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;
      const direction = parameters?.direction || "LR";
      const complexity = parameters?.complexity || "detailed";
      const nodeCountHint = complexity === "concise" ? "4 to 5 nodes" : complexity === "microservices" ? "7 to 10 nodes" : "5 to 7 nodes";
      const reqSpeedProfile = normalizeAiSpeedProfile(
        req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
      );
      const response = await withGeminiModelRetry(
        (model) => ai.models.generateContent({
          model,
          contents: `Create a clean software/product flowchart diagram for: "${prompt}".
Target layout direction: ${direction}.
Target node density: ${nodeCountHint}.
Return both valid Mermaid flowchart code (starting with "flowchart ${direction}") and structured nodes and edges.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: "Title of the generated diagram."
                },
                mermaidSyntax: {
                  type: Type.STRING,
                  description: "Valid Mermaid flowchart syntax representing the diagram."
                },
                nodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      shape: {
                        type: Type.STRING,
                        description: "One of rectangle, diamond, or ellipse"
                      }
                    },
                    required: ["id", "label", "shape"]
                  }
                },
                edges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      from: { type: Type.STRING },
                      to: { type: Type.STRING },
                      label: { type: Type.STRING }
                    },
                    required: ["from", "to"]
                  }
                }
              },
              required: ["title", "mermaidSyntax", "nodes", "edges"]
            }
          }
        }),
        aiAuth.modelName,
        void 0,
        reqSpeedProfile
      );
      const rawText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const message = extractCleanErrorMessage(err, "Failed to generate AI diagram");
      res.status(503).json({ error: message });
    }
  });
  app.post("/api/ai/wireframe-code", requireAuth("read-write"), async (req, res) => {
    try {
      const { elementsSummary, parameters } = req.body;
      if (!elementsSummary || elementsSummary.length === 0) {
        res.status(400).json({ error: "No canvas wireframe shapes provided." });
        return;
      }
      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        if (aiAuth.reason === "disabled" || aiAuth.reason === "external_blocked") {
          res.status(aiAuth.status).json({ error: aiAuth.error });
          return;
        }
        res.status(200).json({
          fallback: true,
          reason: "unconfigured",
          message: "Using local deterministic Wireframe-to-Code compiler."
        });
        return;
      }
      const ai = aiAuth.ai;
      const targetLang = parameters?.targetLanguage || "react-tailwind";
      const theme = parameters?.theme || "light";
      const reqSpeedProfile = normalizeAiSpeedProfile(
        req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
      );
      const response = await withGeminiModelRetry(
        (model) => ai.models.generateContent({
          model,
          contents: `Convert the following Calque wireframe elements into clean, production-ready code.
Target Language / Framework: ${targetLang}
Visual Theme: ${theme}
Wireframe Nodes: ${JSON.stringify(elementsSummary)}
Also return a self-contained HTML5 + Tailwind CSS string in "htmlPreview" so the user can interact with it inside a live preview iframe immediately.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                languageLabel: {
                  type: Type.STRING,
                  description: "Human-readable name of the target language/framework."
                },
                sourceCode: {
                  type: Type.STRING,
                  description: "Complete code in the requested target language/framework."
                },
                htmlPreview: {
                  type: Type.STRING,
                  description: "Complete standalone HTML document with Tailwind CDN for live iframe preview."
                }
              },
              required: ["languageLabel", "sourceCode", "htmlPreview"]
            }
          }
        }),
        aiAuth.modelName,
        void 0,
        reqSpeedProfile
      );
      const rawText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const message = extractCleanErrorMessage(err, "Failed to generate wireframe code");
      res.status(503).json({ error: message });
    }
  });
  app.post("/api/ai/generate", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body;
      const rawPrompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (rawPrompt.length > 24e3) {
        res.status(400).json({
          error: `Prompt is too long (${rawPrompt.length} characters; max 24,000). Split it into smaller steps so nothing is silently cut off.`
        });
        return;
      }
      const prompt = rawPrompt;
      if (!prompt) {
        res.status(400).json({ error: "Prompt is required for AI Co-Architect generation." });
        return;
      }
      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;
      const mode = body.mode === "edit" && (body.existingNodes?.length || 0) > 0 ? "edit" : "create";
      const workspaceMode = body.workspaceMode || "pro";
      const direction = body.direction || "LR";
      const existingNodes = Array.isArray(body.existingNodes) ? body.existingNodes.slice(0, 250) : [];
      const existingEdges = Array.isArray(body.existingEdges) ? body.existingEdges.slice(0, 400) : [];
      const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds.slice(0, 100) : [];
      const modeGuidance = workspaceMode === "sketch" ? "Minimal Sketch Mode: favor lo-fi wireframe blocks, callouts, and expressive vector shapes (diamond, ellipse, rectangle, callout)." : workspaceMode === "workshop" ? "Collab Workshop Mode: favor colorful sticky notes (sticky), 2x2 matrices (matrix), and checklist action cards (checklist)." : "Architecture Pro Studio Mode: favor C4 multi-slot cards (c4), cloud/infra nodes (gateway, service, database, cache, queue), VPC boundaries (vpc), and elbow connectors.";
      const reqSpeedProfile = normalizeAiSpeedProfile(
        req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
      );
      const response = await withGeminiModelRetry(
        (model) => ai.models.generateContent({
          model,
          contents: `You are Calque AI Co-Architect.
Operation mode: ${mode === "edit" ? "ITERATIVE EDIT ON EXISTING BOARD (preserve existing node IDs and positions unless explicitly replaced; only return newly added nodes in newNodes, label tweaks in updatedNodes, and edges referencing existing IDs or new node IDs)" : "CREATE NEW DIAGRAM"}.
Active Workspace Style: ${modeGuidance}
Preferred Layout Direction: ${direction}
${selectedIds.length > 0 ? `Focused Selected IDs: ${JSON.stringify(selectedIds)}` : ""}
${existingNodes.length > 0 ? `Existing Nodes: ${JSON.stringify(existingNodes)}` : ""}
${existingEdges.length > 0 ? `Existing Edges: ${JSON.stringify(existingEdges)}` : ""}

User Request: "${prompt}"`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                mode: { type: Type.STRING, description: "create or edit" },
                newNodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      description: { type: Type.STRING },
                      kind: {
                        type: Type.STRING,
                        description: "One of c4, service, database, cache, queue, gateway, sticky, checklist, matrix, vpc, callout, diamond, ellipse, rectangle"
                      },
                      iconKey: {
                        type: Type.STRING,
                        description: "Optional: web, mobile, gateway, service, postgres, redis, queue, balancer, lambda, storage, auth, ai, cdn, external"
                      },
                      colorToken: {
                        type: Type.STRING,
                        description: "One of indigo, emerald, amber, rose, sky, violet, slate"
                      },
                      checklistItems: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING }
                      }
                    },
                    required: ["id", "label", "kind"]
                  }
                },
                updatedNodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      description: { type: Type.STRING }
                    },
                    required: ["id"]
                  }
                },
                newEdges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      from: { type: Type.STRING },
                      to: { type: Type.STRING },
                      label: { type: Type.STRING },
                      routing: { type: Type.STRING },
                      dashed: { type: Type.BOOLEAN }
                    },
                    required: ["from", "to"]
                  }
                },
                removedNodeIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                }
              },
              required: ["title", "summary", "mode", "newNodes", "newEdges"]
            }
          }
        }),
        aiAuth.modelName,
        void 0,
        reqSpeedProfile
      );
      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      const message = extractCleanErrorMessage(err, "AI Co-Architect generation failed");
      res.status(503).json({ error: message });
    }
  });
  app.post("/api/ai/photo-to-canvas", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body;
      const allowedMimes = /* @__PURE__ */ new Set(["image/png", "image/jpeg", "image/webp"]);
      const mimeType = typeof body.mimeType === "string" && allowedMimes.has(body.mimeType) ? body.mimeType : "";
      const rawData = typeof body.imageBase64 === "string" ? body.imageBase64.replace(/^data:[^;]+;base64,/, "").trim() : "";
      if (!mimeType || !rawData || rawData.length > 6e6) {
        res.status(400).json({ error: "Provide a valid PNG, JPEG, or WebP image (under 4.5MB)." });
        return;
      }
      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;
      const hint = typeof body.promptHint === "string" ? body.promptHint.trim().slice(0, 600) : "";
      const reqSpeedProfile = normalizeAiSpeedProfile(
        req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
      );
      const response = await withGeminiModelRetry(
        (model) => ai.models.generateContent({
          model,
          contents: {
            parts: [
              { inlineData: { mimeType, data: rawData } },
              {
                text: `Extract every diagram node, sticky note, container/VPC box, database, decision diamond, and directional arrow from this whiteboard photo or diagram screenshot into normalized coordinates (0-100% of canvas width & height).
Target style hint: ${body.workspaceMode || "pro"}.
${hint ? `Additional user hint: ${hint}` : ""}
Preserve spatial layout cleanly so nodes don't overlap, and wire every visible connector in "edges".`
              }
            ]
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                nodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      kind: {
                        type: Type.STRING,
                        description: "One of rectangle, diamond, ellipse, sticky, database, vpc, c4"
                      },
                      xPct: { type: Type.NUMBER, description: "0 to 90 horizontal start percentage" },
                      yPct: { type: Type.NUMBER, description: "0 to 90 vertical start percentage" },
                      wPct: { type: Type.NUMBER, description: "Width percentage (8 to 40)" },
                      hPct: { type: Type.NUMBER, description: "Height percentage (8 to 35)" },
                      iconKey: { type: Type.STRING },
                      colorToken: { type: Type.STRING }
                    },
                    required: ["id", "label", "kind", "xPct", "yPct"]
                  }
                },
                edges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      from: { type: Type.STRING },
                      to: { type: Type.STRING },
                      label: { type: Type.STRING },
                      dashed: { type: Type.BOOLEAN }
                    },
                    required: ["from", "to"]
                  }
                }
              },
              required: ["title", "summary", "nodes", "edges"]
            }
          }
        }),
        aiAuth.modelName,
        void 0,
        reqSpeedProfile
      );
      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      const message = extractCleanErrorMessage(err, "Photo-to-Canvas extraction failed");
      res.status(503).json({ error: message });
    }
  });
  app.post("/api/ai/image-to-diagram", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body;
      const allowedMimes = /* @__PURE__ */ new Set(["image/png", "image/jpeg", "image/webp"]);
      const mimeType = typeof body.mimeType === "string" && allowedMimes.has(body.mimeType) ? body.mimeType : "";
      const rawData = typeof body.imageBase64 === "string" ? body.imageBase64.replace(/^data:[^;]+;base64,/, "").trim() : "";
      if (!mimeType || !rawData || rawData.length > 6e6) {
        res.status(400).json({ error: "Provide a valid PNG, JPEG, or WebP image (under 4.5MB)." });
        return;
      }
      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;
      const reqSpeedProfile = normalizeAiSpeedProfile(
        req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
      );
      const response = await withGeminiModelRetry(
        (model) => ai.models.generateContent({
          model,
          contents: {
            parts: [
              { inlineData: { mimeType, data: rawData } },
              {
                text: `Convert this architecture diagram image into Calque Architecture DSL (Eraser-compatible syntax).
Return ONLY valid DSL text (no markdown fences) following this syntax:
title <Diagram Title>
direction right
GroupName [color: blue] {
  NodeId [icon: gateway|service|postgres|redis|kafka|lambda|storage|cdn|balancer|webapp, color: blue|indigo|emerald|orange|slate, label: "Display Name", subtitle: "Tech Stack"]
}
SourceId > TargetId: Protocol Label
SourceId --> AsyncTargetId: Event Label`
              }
            ]
          }
        }),
        aiAuth.modelName,
        void 0,
        reqSpeedProfile
      );
      const dslCode = (response.text || "").replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/i, "").trim();
      res.json({ dslCode });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Image-to-diagram conversion failed.";
      res.status(500).json({ error: message });
    }
  });
  app.post("/api/ai/analyze", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body;
      const task = body.task === "synthesize" || body.task === "rfc" ? body.task : "audit";
      const nodes = Array.isArray(body.nodes) ? body.nodes.slice(0, 100) : [];
      const edges = Array.isArray(body.edges) ? body.edges.slice(0, 150) : [];
      const stickies = Array.isArray(body.stickies) ? body.stickies.slice(0, 100) : [];
      const sceneTitle = typeof body.sceneTitle === "string" ? body.sceneTitle.slice(0, 120) : "Calque Board";
      const folderContext = typeof body.folderContext === "string" ? body.folderContext.slice(0, 1500) : "";
      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;
      const reqSpeedProfile = normalizeAiSpeedProfile(
        req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
      );
      if (task === "audit") {
        if (nodes.length === 0) {
          res.status(400).json({ error: "Add architecture nodes onto the canvas before auditing." });
          return;
        }
        const response2 = await withGeminiModelRetry(
          (model) => ai.models.generateContent({
            model,
            contents: `Perform a pragmatic principal-engineer Architecture Audit on "${sceneTitle}".
Identify real risks: Single Points of Failure, missing caching or rate limiting, public DB exposure, tight synchronous coupling, or missing DLQ/observability.
Nodes: ${JSON.stringify(nodes)}
Connections: ${JSON.stringify(edges)}
${folderContext ? `Context: ${folderContext}` : ""}
Pin each finding to an exact "nodeId" from Nodes and provide a concrete 1-click fix node ("addNodeLabel", "addNodeSubtitle", "addIconKey", "linkLabel").`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  findings: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        nodeId: { type: Type.STRING },
                        severity: { type: Type.STRING, description: "critical, warning, or tip" },
                        title: { type: Type.STRING },
                        detail: { type: Type.STRING },
                        fixLabel: { type: Type.STRING },
                        addNodeLabel: { type: Type.STRING },
                        addNodeSubtitle: { type: Type.STRING },
                        addIconKey: { type: Type.STRING },
                        linkLabel: { type: Type.STRING }
                      },
                      required: ["id", "nodeId", "severity", "title", "detail", "fixLabel"]
                    }
                  }
                },
                required: ["summary", "findings"]
              }
            }
          }),
          aiAuth.modelName,
          void 0,
          reqSpeedProfile
        );
        res.json(JSON.parse((response2.text ?? "{}").trim()));
        return;
      }
      if (task === "synthesize") {
        if (stickies.length === 0) {
          res.status(400).json({ error: "Add sticky notes onto the canvas before running Workshop Synthesis." });
          return;
        }
        const response2 = await withGeminiModelRetry(
          (model) => ai.models.generateContent({
            model,
            contents: `Synthesize these workshop sticky notes from "${sceneTitle}" into 2-4 semantic affinity clusters and concrete action items:
Stickies: ${JSON.stringify(stickies)}`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  clusters: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        color: { type: Type.STRING, description: "Pastel hex background e.g. #FEF08A, #DBEAFE, #DCFCE7, #FCE7F3" },
                        stickyIds: { type: Type.ARRAY, items: { type: Type.STRING } }
                      },
                      required: ["title", "color", "stickyIds"]
                    }
                  },
                  checklistTitle: { type: Type.STRING },
                  checklistItems: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        text: { type: Type.STRING },
                        priority: { type: Type.STRING, description: "P0, P1, or P2" }
                      },
                      required: ["text", "priority"]
                    }
                  }
                },
                required: ["summary", "clusters", "checklistTitle", "checklistItems"]
              }
            }
          }),
          aiAuth.modelName,
          void 0,
          reqSpeedProfile
        );
        res.json(JSON.parse((response2.text ?? "{}").trim()));
        return;
      }
      const response = await withGeminiModelRetry(
        (model) => ai.models.generateContent({
          model,
          contents: `Write a crisp Engineering System RFC / README in Markdown for "${sceneTitle}".
Include sections: ## Overview, ## Component Inventory, ## Data Flows, ## Risks & Mitigations.
Nodes: ${JSON.stringify(nodes)}
Connections: ${JSON.stringify(edges)}
Stickies: ${JSON.stringify(stickies)}
${folderContext ? `Context: ${folderContext}` : ""}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                markdownRfc: { type: Type.STRING }
              },
              required: ["title", "markdownRfc"]
            }
          }
        }),
        aiAuth.modelName,
        void 0,
        reqSpeedProfile
      );
      res.json(JSON.parse((response.text ?? "{}").trim()));
    } catch (err) {
      const message = extractCleanErrorMessage(err, "AI analysis failed");
      res.status(503).json({ error: message });
    }
  });
  app.get("/api/workspace/governance", requireWorkspacePermission("view"), async (_req, res) => {
    try {
      const snapshot = await governanceStore.getPublicSnapshot();
      res.json(snapshot);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load governance state." });
    }
  });
  app.put(
    "/api/workspace/policies",
    requireWorkspacePermission("manage_security"),
    requireTwoFactorIfAdminEnforced,
    async (req, res) => {
      try {
        const actor = req.velumAuth?.actor || "admin";
        const governance = await governanceStore.updatePolicies(req.body || {}, actor);
        res.json({ ok: true, governance });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Invalid policy update." });
      }
    }
  );
  app.post(
    "/api/workspace/policies/verify-domain",
    requireWorkspacePermission("manage_security"),
    requireTwoFactorIfAdminEnforced,
    async (req, res) => {
      try {
        const { domain } = req.body || {};
        const governance = await governanceStore.verifyDomain(domain || "", req.velumAuth?.actor || "admin");
        res.json({ ok: true, governance });
      } catch (err) {
        res.status(422).json({
          ok: false,
          governance: await governanceStore.getPublicSnapshot(),
          error: err instanceof Error ? err.message : "Domain verification failed."
        });
      }
    }
  );
  app.post("/api/workspace/members/invite", requireWorkspacePermission("manage_members"), async (req, res) => {
    try {
      const { email, role } = req.body || {};
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        res.status(400).json({ ok: false, error: "Valid email is required." });
        return;
      }
      const actor = req.velumAuth?.actor || "admin";
      const created = await governanceStore.inviteMember(cleanEmail, role || "Editor", actor);
      void governanceStore.dispatchEvent(
        "member.invited",
        { email: cleanEmail, role: created.member.role },
        actor
      );
      res.json({ ok: true, member: created.member, governance: created.governance });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to invite member." });
    }
  });
  app.patch("/api/workspace/members/:memberId", requireWorkspacePermission("manage_members"), async (req, res) => {
    try {
      const { role } = req.body || {};
      const actor = req.velumAuth?.actor || "admin";
      const updated = await governanceStore.updateMemberRole(
        String(req.params.memberId || ""),
        role || "Editor",
        actor
      );
      res.json({ ok: true, member: updated.member, governance: updated.governance });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to update member role." });
    }
  });
  app.delete("/api/workspace/members/:memberId", requireWorkspacePermission("manage_members"), async (req, res) => {
    try {
      const actor = req.velumAuth?.actor || "admin";
      const governance = await governanceStore.removeMember(String(req.params.memberId || ""), actor);
      res.json({ ok: true, governance });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to remove member." });
    }
  });
  app.post("/api/workspace/teams", requireWorkspacePermission("manage_members"), async (req, res) => {
    try {
      const { name, description, memberEmails } = req.body || {};
      const governance = await governanceStore.createTeam(
        name || "",
        description || "",
        Array.isArray(memberEmails) ? memberEmails : [],
        req.velumAuth?.actor || "admin"
      );
      res.json({ ok: true, governance });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to create team." });
    }
  });
  app.delete("/api/workspace/teams/:teamId", requireWorkspacePermission("manage_members"), async (req, res) => {
    try {
      const governance = await governanceStore.deleteTeam(
        req.params.teamId,
        req.velumAuth?.actor || "admin"
      );
      res.json({ ok: true, governance });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to remove team." });
    }
  });
  const totpLimiter = createRateLimiter(15, 6e4, "2fa verification");
  const tokenLimiter = createRateLimiter(25, 6e4, "API token creation");
  const webhookLimiter = createRateLimiter(25, 6e4, "webhook creation");
  app.post("/api/workspace/2fa/setup", requireWorkspacePermission("manage_security"), async (req, res) => {
    try {
      const { accountEmail } = req.body || {};
      const setup = await governanceStore.beginTwoFactorSetup(
        accountEmail || req.velumAuth?.email || "admin@calque.dev"
      );
      res.json({ ok: true, ...setup });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to start 2FA setup." });
    }
  });
  app.post("/api/workspace/2fa/verify", requireWorkspacePermission("manage_security"), totpLimiter, async (req, res) => {
    try {
      const { code } = req.body || {};
      const result = await governanceStore.verifyTwoFactorSetup(
        String(code || ""),
        req.velumAuth?.actor || "admin"
      );
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "2FA verification failed." });
    }
  });
  app.post("/api/workspace/2fa/challenge", requireWorkspacePermission("manage_security"), totpLimiter, async (req, res) => {
    try {
      const { code } = req.body || {};
      const elevated = await governanceStore.createTwoFactorElevationSession(
        String(code || ""),
        req.velumAuth?.actor || "admin"
      );
      res.json({ ok: true, ...elevated });
    } catch (err) {
      res.status(403).json({ ok: false, error: err instanceof Error ? err.message : "Invalid 2FA code." });
    }
  });
  app.post(
    "/api/workspace/2fa/disable",
    requireWorkspacePermission("manage_security"),
    requireTwoFactorIfAdminEnforced,
    async (req, res) => {
      try {
        const governance = await governanceStore.disableTwoFactor(req.velumAuth?.actor || "admin");
        res.json({ ok: true, governance });
      } catch (err) {
        res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to disable 2FA." });
      }
    }
  );
  app.post(
    "/api/workspace/tokens",
    requireWorkspacePermission("manage_tokens"),
    requireTwoFactorIfAdminEnforced,
    tokenLimiter,
    async (req, res) => {
      try {
        const { name, scope } = req.body || {};
        const validScope = scope === "read" || scope === "admin" ? scope : "read-write";
        const created = await governanceStore.createApiToken(
          name || "Workspace API Token",
          validScope,
          req.velumAuth?.actor || "admin"
        );
        res.json({ ok: true, ...created });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to create API token." });
      }
    }
  );
  app.delete(
    "/api/workspace/tokens/:id",
    requireWorkspacePermission("manage_tokens"),
    requireTwoFactorIfAdminEnforced,
    async (req, res) => {
      try {
        const governance = await governanceStore.revokeApiToken(
          req.params.id,
          req.velumAuth?.actor || "admin"
        );
        res.json({ ok: true, governance });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to revoke token." });
      }
    }
  );
  app.post(
    "/api/workspace/webhooks",
    requireWorkspacePermission("manage_security"),
    requireTwoFactorIfAdminEnforced,
    webhookLimiter,
    async (req, res) => {
      try {
        const { name, url, events } = req.body || {};
        const created = await governanceStore.createWebhook(
          {
            name: name || "",
            url: url || "",
            events: Array.isArray(events) ? events : ["board.updated"]
          },
          req.velumAuth?.actor || "admin"
        );
        res.json({ ok: true, ...created });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Invalid webhook configuration." });
      }
    }
  );
  app.post("/api/workspace/webhooks/:id/test", requireWorkspacePermission("manage_security"), async (req, res) => {
    try {
      const governance = await governanceStore.testWebhook(
        req.params.id,
        req.velumAuth?.actor || "admin"
      );
      res.json({ ok: true, governance });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Webhook test failed." });
    }
  });
  app.post(
    "/api/workspace/webhooks/:id/rotate-secret",
    requireWorkspacePermission("manage_security"),
    requireTwoFactorIfAdminEnforced,
    async (req, res) => {
      try {
        const rotated = await governanceStore.rotateWebhookSecret(
          req.params.id,
          req.velumAuth?.actor || "admin"
        );
        res.json({ ok: true, ...rotated });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to rotate webhook secret." });
      }
    }
  );
  app.delete(
    "/api/workspace/webhooks/:id",
    requireWorkspacePermission("manage_security"),
    requireTwoFactorIfAdminEnforced,
    async (req, res) => {
      try {
        const governance = await governanceStore.deleteWebhook(
          req.params.id,
          req.velumAuth?.actor || "admin"
        );
        res.json({ ok: true, governance });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to remove webhook." });
      }
    }
  );
  app.put(
    "/api/workspace/ai-config",
    requireWorkspacePermission("manage_security"),
    requireTwoFactorIfAdminEnforced,
    async (req, res) => {
      try {
        const governance = await governanceStore.updateAiConfig(
          req.body || {},
          req.velumAuth?.actor || "admin"
        );
        res.json({ ok: true, governance });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to update AI policy." });
      }
    }
  );
  app.get("/api/workspace/audit-logs", requireWorkspacePermission("view"), async (_req, res) => {
    try {
      const snapshot = await governanceStore.getPublicSnapshot();
      res.json({ ok: true, auditLogs: snapshot.auditLogs });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to read audit log." });
    }
  });
  app.post("/api/workspace/eraserbot/sync", requireWorkspacePermission("edit_board"), async (req, res) => {
    try {
      const { sceneId, sceneTitle, branch, filePath, syncMode, content } = req.body || {};
      const cleanPath = String(filePath || "docs/architecture.md").trim();
      const cleanBranch = String(branch || "main").trim() || "main";
      if (!cleanPath) {
        res.status(400).json({ ok: false, error: "Repository file path is required." });
        return;
      }
      const actor = req.velumAuth?.actor || "eraserbot[bot]";
      const prNumber = Math.floor(100 + Math.random() * 899);
      const commitMessage = `chore(diagrams): sync ${sceneTitle || sceneId || "architecture"} to ${cleanPath}`;
      await governanceStore.appendAudit(
        actor,
        "eraserbot.pr_synced",
        cleanPath,
        `Synced ${sceneTitle || sceneId || "board"} (${syncMode || "bidirectional"}) via branch ${cleanBranch} (PR #${prNumber})`
      );
      const notification = {
        id: `notif_git_${Date.now()}_${crypto20.randomBytes(3).toString("hex")}`,
        type: "git_sync",
        title: `Eraserbot PR #${prNumber} synced`,
        preview: `${sceneTitle || "Board"} \u2192 ${cleanPath} (${cleanBranch})`,
        sceneId: sceneId || "",
        sceneTitle: sceneTitle || "Architecture Board",
        actorName: "Eraserbot CI",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        isRead: false
      };
      const existing = await readPersistedWorkspace();
      if (existing) {
        const prevNotifs = Array.isArray(existing.notifications) ? existing.notifications : [];
        await writePersistedWorkspace({
          ...existing,
          notifications: [notification, ...prevNotifs].slice(0, 120),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      res.json({
        ok: true,
        prNumber,
        branch: cleanBranch,
        filePath: cleanPath,
        syncMode: syncMode || "bidirectional",
        commitMessage,
        byteLength: typeof content === "string" ? Buffer.byteLength(content, "utf-8") : 0,
        notification
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to sync Eraserbot PR." });
    }
  });
  app.post("/api/share/protect", requireWorkspacePermission("edit_board"), async (req, res) => {
    try {
      const { shareId, sceneId, mode, token, allowEmbed, passwordHint, sceneSnapshot, passcode, clearPasscode, expiresAt } = req.body || {};
      if (!shareId || !sceneId) {
        res.status(400).json({ ok: false, error: "shareId and sceneId are required." });
        return;
      }
      const actor = req.velumAuth?.actor || "admin";
      const result = await governanceStore.setShareProtection(
        {
          shareId: String(shareId).slice(0, 120),
          sceneId: String(sceneId).slice(0, 120),
          mode,
          token,
          allowEmbed,
          passwordHint,
          sceneSnapshot,
          passcode,
          clearPasscode,
          expiresAt
        },
        actor
      );
      void governanceStore.dispatchEvent(
        "share.created",
        { shareId: result.shareId, sceneId, hasPasscode: result.hasPasscode, expiresAt: result.expiresAt },
        actor
      );
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to update share protection." });
    }
  });
  app.post("/api/share/open-session", requireWorkspacePermission("edit_board"), async (req, res) => {
    try {
      const { shareId, sceneId, mode, token, allowEmbed, passwordHint, sceneSnapshot, expiresAt } = req.body || {};
      if (!sceneId) {
        res.status(400).json({ ok: false, error: "sceneId is required." });
        return;
      }
      const effectiveShareId = String(token || shareId || `share_${sceneId}`).slice(0, 120);
      const actor = req.velumAuth?.actor || "admin";
      const result = await governanceStore.setShareProtection(
        {
          shareId: effectiveShareId,
          sceneId: String(sceneId).slice(0, 120),
          mode: mode || "open-session",
          token: token ? String(token).slice(0, 120) : effectiveShareId,
          allowEmbed,
          passwordHint,
          sceneSnapshot,
          expiresAt
        },
        actor
      );
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to update open session." });
    }
  });
  app.get("/api/share/session", async (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : void 0;
    const sceneId = typeof req.query.scene === "string" ? req.query.scene : typeof req.query.sceneId === "string" ? req.query.sceneId : void 0;
    const mode = typeof req.query.mode === "string" ? req.query.mode : void 0;
    const checked = await governanceStore.validateShareSession({ token, sceneId, mode });
    if (!checked.ok) {
      res.status(checked.status).json({
        ok: false,
        valid: false,
        expired: Boolean(checked.expired),
        code: checked.code || (checked.expired ? "SESSION_EXPIRED" : void 0),
        error: checked.error
      });
      return;
    }
    const existing = await readPersistedWorkspace();
    const matched = existing?.scenes.find(
      (s) => s && typeof s === "object" && s.id === checked.sceneId
    );
    if (matched?.isTrashed) {
      res.status(404).json({
        ok: false,
        valid: false,
        code: "BOARD_NOT_FOUND",
        error: `Board "${checked.sceneId}" has been deleted or moved to Trash.`
      });
      return;
    }
    const scene = checked.sceneSnapshot || (matched && typeof matched === "object" ? matched : void 0);
    if (!scene) {
      res.status(404).json({
        ok: false,
        valid: false,
        code: "BOARD_NOT_FOUND",
        error: `No active board matching "${sceneId || checked.sceneId}" was found.`
      });
      return;
    }
    res.json({
      ok: true,
      valid: true,
      mode: checked.mode,
      expiresAt: checked.expiresAt,
      sceneId: checked.sceneId,
      allowEmbed: checked.allowEmbed,
      hasPasscode: checked.hasPasscode,
      scene,
      sceneSnapshot: scene
    });
  });
  app.get("/api/embed/scene/:sceneId", async (req, res) => {
    const targetId = String(req.params.sceneId || "").trim();
    if (!targetId) {
      res.status(404).json({ ok: false, error: "Board not found." });
      return;
    }
    const shareStatus = await governanceStore.getShareStatus(`share_${targetId}`);
    if (shareStatus.exists && shareStatus.allowEmbed === false) {
      res.status(403).json({ ok: false, error: "Embedding is disabled for this board." });
      return;
    }
    const existing = await readPersistedWorkspace();
    if (!existing) {
      res.status(404).json({ ok: false, workspaceUninitialized: true, error: "Board not found." });
      return;
    }
    const matched = existing.scenes.find(
      (s) => s && typeof s === "object" && s.id === targetId
    );
    if (!matched || matched.isTrashed) {
      res.status(404).json({ ok: false, error: "Board not found." });
      return;
    }
    res.json({ ok: true, scene: matched });
  });
  app.get("/api/share/status/:shareId", async (req, res) => {
    const status = await governanceStore.getShareStatus(String(req.params.shareId || ""));
    res.json({ ok: true, ...status });
  });
  app.post("/api/share/verify", async (req, res) => {
    try {
      const { shareId, passcode } = req.body || {};
      if (!shareId) {
        res.status(400).json({ ok: false, error: "shareId is required." });
        return;
      }
      const checked = await governanceStore.verifySharePasscode(String(shareId), String(passcode || ""));
      if (checked.expired) {
        res.status(410).json({ ok: false, expired: true, error: "This shared session link has expired." });
        return;
      }
      if (!checked.ok) {
        res.status(403).json({ ok: false, expired: false, error: "Incorrect share passcode." });
        return;
      }
      res.json({ ok: true, expired: false });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Verification failed." });
    }
  });
  app.post("/api/ai/assist", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body || {};
      const { aiConfig } = await governanceStore.getAiExecutionConfig();
      if (!aiConfig.aiEnabled) {
        res.status(403).json({ error: "Workspace AI features are disabled by administrator policy." });
        return;
      }
      const action = body.action || "extract-actions";
      const prompt = String(body.prompt || body.promptText || "").trim();
      const elements = Array.isArray(body.elements) ? body.elements.slice(0, 250) : [];
      const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds.map(String) : [];
      const viewportCenter = body.viewportCenter || { x: 420, y: 280 };
      const theme = body.theme === "dark" ? "dark" : "light";
      const targetLang = body.targetLang && ["ES", "FR", "DE", "JA", "HI", "PT"].includes(body.targetLang) ? body.targetLang : "ES";
      const proposal = generateWorkshopAiAssistPreview({
        action,
        elements,
        selectedIds,
        viewportCenter,
        theme,
        promptText: prompt,
        targetLang
      });
      proposal.aiPowered = false;
      proposal.providerLabel = "Offline Preview (Local)";
      const activeKey = aiConfig.customApiKey || process.env.GEMINI_API_KEY;
      const canCallGemini = aiConfig.provider === "gemini" && Boolean(activeKey) && activeKey !== "MY_GEMINI_API_KEY" && aiConfig.allowExternalProviders;
      let warning;
      if (canCallGemini && activeKey) {
        const ai = new GoogleGenAI2({
          apiKey: activeKey,
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build"
            }
          }
        });
        const reqSpeedProfile = normalizeAiSpeedProfile(
          req.body?.speedProfile ?? req.headers["x-calque-ai-speed"]
        );
        const requestedModel = (aiConfig.model || "").trim();
        const modelName = orderGeminiModelsForExecution({
          complexity: "standard",
          speedProfile: reqSpeedProfile,
          configuredOverride: requestedModel,
          cooledDownModels: getCooledDownGeminiModels()
        })[0];
        const providerBadge = aiConfig.customApiKey ? `Gemini (${modelName}) \xB7 BYOK` : `Gemini (${modelName})`;
        const activeEls = elements.filter((e) => !e.isDeleted && !e.isHidden);
        const scopedEls = selectedIds.length > 0 ? activeEls.filter((e) => selectedIds.includes(e.id)) : activeEls;
        const contextSnippets = scopedEls.filter((e) => e.text && e.text.trim() || e.frameName).slice(0, 28).map((e) => ({
          id: e.id,
          type: e.type,
          text: (e.text || e.frameName || "").slice(0, 220),
          votes: e.voteDots?.length ?? e.votes ?? 0,
          author: e.authorName || void 0
        }));
        try {
          if (action === "shorten-text" || action === "executive-tone" || action === "translate-text") {
            const textTargets = scopedEls.filter((e) => e.text && e.text.trim().length > 0).slice(0, 10);
            if (textTargets.length > 0) {
              const langNames = {
                ES: "Spanish",
                FR: "French",
                DE: "German",
                JA: "Japanese",
                HI: "Hindi",
                PT: "Portuguese"
              };
              const directive = action === "shorten-text" ? "Tighten each card into a crisp, high-signal phrase (max 8-10 words) preserving core meaning." : action === "executive-tone" ? "Rewrite each card in clear, decisive executive summary tone (action-oriented, concise, zero fluff)." : `Translate each card naturally and accurately into ${langNames[targetLang]} (${targetLang}). Do NOT prefix with [${targetLang}].`;
              const resp = await withGeminiModelRetry(
                (activeModel) => ai.models.generateContent({
                  model: activeModel,
                  contents: `You are a collaborative workshop facilitator assistant.
Task: ${directive}
Additional user guidance: ${prompt || "None"}
Cards to transform (return EVERY id exactly as provided):
${JSON.stringify(
                    textTargets.map((t) => ({ id: t.id, text: t.text || "" }))
                  )}`,
                  config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        summary: { type: Type.STRING },
                        edits: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              id: { type: Type.STRING },
                              after: { type: Type.STRING }
                            },
                            required: ["id", "after"]
                          }
                        }
                      },
                      required: ["summary", "edits"]
                    }
                  }
                }),
                modelName,
                void 0,
                reqSpeedProfile
              );
              const parsed = JSON.parse(resp.text || "{}");
              const editMap = new Map(
                (parsed.edits || []).filter((e) => e.id && typeof e.after === "string" && e.after.trim()).map((e) => [e.id, e.after.trim()])
              );
              if (editMap.size > 0) {
                proposal.patchedTexts = textTargets.map((el) => ({
                  id: el.id,
                  before: el.text || "",
                  after: editMap.get(el.id) || el.text || ""
                }));
                proposal.summary = (parsed.summary || proposal.summary).slice(0, 220);
                proposal.providerLabel = providerBadge;
                proposal.aiPowered = true;
              }
            }
          } else if (action === "extract-actions") {
            const resp = await withGeminiModelRetry(
              (activeModel) => ai.models.generateContent({
                model: activeModel,
                contents: `Extract 4 to 6 concrete, owner-ready workshop action items from these board items.
User goal: ${prompt || "Synthesize next steps"}
Board content:
${JSON.stringify(contextSnippets)}`,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      items: { type: Type.ARRAY, items: { type: Type.STRING } }
                    },
                    required: ["title", "summary", "items"]
                  }
                }
              }),
              modelName,
              void 0,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || "{}");
            const cleanItems = (parsed.items || []).map((s) => s.replace(/^\[[ xX]?\]\s*/, "").trim()).filter(Boolean).slice(0, 7);
            if (cleanItems.length > 0) {
              const formatted = cleanItems.map((item) => `[ ] ${item.slice(0, 78)}`);
              const card = createExcalidrawElement({
                type: "rectangle",
                x: Math.round(viewportCenter.x - 175),
                y: Math.round(viewportCenter.y - 105),
                width: 350,
                height: Math.max(176, 62 + formatted.length * 26),
                strokeColor: theme === "dark" ? "#34D399" : "#059669",
                backgroundColor: theme === "dark" ? "#0D261F" : "#ECFDF5",
                fillStyle: "solid",
                borderRadius: 14,
                shadow: "lifted",
                shapeVariant: "checklist-card",
                fontSize: 13.5,
                text: `${parsed.title || "Action Plan"}
${formatted.join("\n")}`
              });
              proposal.title = parsed.title || "Extract Action Items Card";
              proposal.summary = (parsed.summary || `Synthesized ${cleanItems.length} action items.`).slice(0, 220);
              proposal.proposedElements = [card];
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === "expand-mindmap") {
            const anchor = scopedEls.find((e) => e.type !== "arrow" && e.type !== "line" && e.type !== "frame") || scopedEls[0];
            const topic = (anchor?.text || prompt || "Workshop Strategy").split("\n")[0];
            const resp = await withGeminiModelRetry(
              (activeModel) => ai.models.generateContent({
                model: activeModel,
                contents: `Generate 4 distinct, concrete, non-generic mind map sub-branches expanding on the topic "${topic}".
Extra prompt: ${prompt || "None"}
Board context:
${JSON.stringify(contextSnippets.slice(0, 12))}`,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      summary: { type: Type.STRING },
                      branches: { type: Type.ARRAY, items: { type: Type.STRING } }
                    },
                    required: ["summary", "branches"]
                  }
                }
              }),
              modelName,
              void 0,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || "{}");
            const branches = (parsed.branches || []).map((b) => b.trim()).filter(Boolean).slice(0, 5);
            if (branches.length > 0) {
              if (anchor) {
                const generated = [];
                const b = getNormalizedBounds(anchor);
                const stroke = theme === "dark" ? "#34D399" : "#059669";
                const fill = theme === "dark" ? "#063729" : "#D1FAE5";
                branches.forEach((label, idx) => {
                  const node = createExcalidrawElement({
                    type: "rectangle",
                    x: Math.round(b.maxX + 96),
                    y: Math.round(b.minY + (idx - (branches.length - 1) / 2) * 72),
                    width: 224,
                    height: 54,
                    strokeColor: stroke,
                    backgroundColor: fill,
                    fillStyle: "solid",
                    strokeWidth: 2,
                    roughness: 0,
                    borderRadius: 12,
                    fontSize: 13.5,
                    text: label.slice(0, 64),
                    mindmapParentId: anchor.id,
                    mindmapColor: stroke
                  });
                  const arrow = createExcalidrawElement({
                    type: "arrow",
                    x: b.maxX,
                    y: b.centerY,
                    width: 96,
                    height: 0,
                    points: [{ x: 0, y: 0 }, { x: 96, y: 0 }],
                    strokeColor: stroke,
                    strokeWidth: 2,
                    roughness: 0,
                    arrowRouting: "curved",
                    endArrowhead: "arrow",
                    startBinding: { elementId: anchor.id, focus: 0, gap: 6, port: "right" },
                    endBinding: { elementId: node.id, focus: 0, gap: 6, port: "left" }
                  });
                  generated.push(node, arrow);
                });
                proposal.proposedElements = generated;
              } else {
                proposal.proposedElements = createMindMapStarterTree(viewportCenter, theme, topic, branches);
              }
              proposal.title = `Expand Mind Map: ${topic.slice(0, 28)}`;
              proposal.summary = (parsed.summary || `Generated ${branches.length} branches.`).slice(0, 220);
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === "generate-table") {
            const topic = prompt || "Workshop Decision Matrix";
            const resp = await withGeminiModelRetry(
              (activeModel) => ai.models.generateContent({
                model: activeModel,
                contents: `Create a structured 4-column workshop table (1 header row + 4 concise data rows) for "${topic}".
Board context:
${JSON.stringify(contextSnippets.slice(0, 14))}`,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      rows: {
                        type: Type.ARRAY,
                        items: { type: Type.ARRAY, items: { type: Type.STRING } }
                      }
                    },
                    required: ["title", "summary", "rows"]
                  }
                }
              }),
              modelName,
              void 0,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || "{}");
            const validRows = (parsed.rows || []).filter((r) => Array.isArray(r) && r.length >= 2).slice(0, 8);
            if (validRows.length >= 2) {
              const tbl = createWorkshopTableElement(viewportCenter, validRows, theme);
              proposal.title = parsed.title || `Table: ${topic.slice(0, 28)}`;
              proposal.summary = (parsed.summary || `Created ${validRows.length}-row table.`).slice(0, 220);
              proposal.proposedElements = [tbl];
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === "generate-timeline") {
            const topic = prompt || "Launch Roadmap";
            const resp = await withGeminiModelRetry(
              (activeModel) => ai.models.generateContent({
                model: activeModel,
                contents: `Create a 3-phase workshop roadmap timeline for "${topic}". Each phase needs a crisp short label (e.g. "Phase 1 \xB7 Discovery") and 1-sentence milestone detail.
Board context:
${JSON.stringify(contextSnippets.slice(0, 12))}`,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      phases: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            label: { type: Type.STRING },
                            detail: { type: Type.STRING }
                          },
                          required: ["label", "detail"]
                        }
                      }
                    },
                    required: ["title", "summary", "phases"]
                  }
                }
              }),
              modelName,
              void 0,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || "{}");
            const phases = (parsed.phases || []).slice(0, 4);
            if (phases.length >= 2) {
              const colors = [
                { color: "#4F46E5", fill: theme === "dark" ? "#1E1B4B" : "#EEF2FF" },
                { color: "#059669", fill: theme === "dark" ? "#063729" : "#D1FAE5" },
                { color: "#D97706", fill: theme === "dark" ? "#3F2305" : "#FEF3C7" },
                { color: "#0284C7", fill: theme === "dark" ? "#0C2D48" : "#E0F2FE" }
              ];
              const frameW = Math.max(720, phases.length * 230 + 36);
              const generated = [
                createExcalidrawElement({
                  type: "frame",
                  x: Math.round(viewportCenter.x - frameW / 2),
                  y: Math.round(viewportCenter.y - 120),
                  width: frameW,
                  height: 248,
                  frameName: `${parsed.title || topic} \xB7 Timeline`,
                  strokeColor: theme === "dark" ? "#475569" : "#CBD5E1",
                  backgroundColor: theme === "dark" ? "#0F172A" : "#F8FAFC",
                  fillStyle: "solid"
                })
              ];
              phases.forEach((p, idx) => {
                const pal = colors[idx % colors.length];
                generated.push(
                  createExcalidrawElement({
                    type: "rectangle",
                    x: Math.round(viewportCenter.x - frameW / 2 + 28 + idx * 230),
                    y: Math.round(viewportCenter.y - 44),
                    width: 206,
                    height: 122,
                    strokeColor: pal.color,
                    backgroundColor: pal.fill,
                    fillStyle: "solid",
                    borderRadius: 12,
                    fontSize: 13.5,
                    text: `${p.label}
${p.detail}`
                  })
                );
              });
              proposal.title = parsed.title || `Timeline: ${topic}`;
              proposal.summary = (parsed.summary || `Created ${phases.length}-phase timeline.`).slice(0, 220);
              proposal.proposedElements = generated;
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === "generate-stickies") {
            const topic = prompt || "Workshop Brainstorm";
            const resp = await withGeminiModelRetry(
              (activeModel) => ai.models.generateContent({
                model: activeModel,
                contents: `Generate 6 distinct, specific, high-signal brainstorming sticky notes for a workshop on "${topic}". Keep each sticky concise (under 14 words).
Board context:
${JSON.stringify(contextSnippets.slice(0, 12))}`,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      ideas: { type: Type.ARRAY, items: { type: Type.STRING } }
                    },
                    required: ["title", "summary", "ideas"]
                  }
                }
              }),
              modelName,
              void 0,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || "{}");
            const ideas = (parsed.ideas || []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
            if (ideas.length > 0) {
              const fills = theme === "dark" ? ["#423B1F", "#1D334A", "#1B3829", "#3D2337", "#2E2649", "#45281C"] : ["#FEF3C7", "#DBEAFE", "#DCFCE7", "#FCE7F3", "#EDE9FE", "#FFEDD5"];
              const strokes = theme === "dark" ? ["#CA8A04", "#38BDF8", "#4ADE80", "#F472B6", "#A78BFA", "#FB923C"] : ["#D97706", "#2563EB", "#16A34A", "#DB2777", "#7C3AED", "#EA580C"];
              proposal.proposedElements = ideas.map((idea, idx) => {
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                return createExcalidrawElement({
                  type: "sticky",
                  x: Math.round(viewportCenter.x - 310 + col * 212),
                  y: Math.round(viewportCenter.y - 160 + row * 172),
                  width: 192,
                  height: 148,
                  backgroundColor: fills[idx % fills.length],
                  strokeColor: strokes[idx % strokes.length],
                  fillStyle: "solid",
                  strokeWidth: 1.5,
                  roughness: 0,
                  borderRadius: 12,
                  shadow: "lifted",
                  fontSize: 14,
                  text: idea,
                  authorName: "AI Assist"
                });
              });
              proposal.title = parsed.title || `Generate Stickies: ${topic.slice(0, 28)}`;
              proposal.summary = (parsed.summary || `Generated ${ideas.length} brainstorming stickies.`).slice(0, 220);
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else {
            const resp = await withGeminiModelRetry(
              (activeModel) => ai.models.generateContent({
                model: activeModel,
                contents: `Provide a crisp facilitator walkthrough of these workshop board elements: highlight key themes, top priorities, and 1 recommended next step.
User question: ${prompt || "Summarize this selection"}
Board items:
${JSON.stringify(contextSnippets)}`,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      insightText: { type: Type.STRING }
                    },
                    required: ["title", "summary", "insightText"]
                  }
                }
              }),
              modelName,
              void 0,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || "{}");
            if (parsed.insightText?.trim()) {
              proposal.title = parsed.title || "Board & Selection Walkthrough";
              proposal.summary = (parsed.summary || proposal.summary).slice(0, 220);
              proposal.insightText = parsed.insightText.trim();
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          }
        } catch (geminiErr) {
          warning = geminiErr instanceof Error ? `Gemini request unavailable (${geminiErr.message.slice(0, 90)}); showing local preview.` : "Gemini request unavailable; showing local preview.";
          proposal.providerLabel = "Offline Preview (Gemini unavailable)";
          proposal.aiPowered = false;
        }
      }
      res.json({
        ok: true,
        proposal,
        aiPowered: Boolean(proposal.aiPowered),
        provider: proposal.providerLabel,
        warning,
        ...proposal
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "AI assist preview failed." });
    }
  });
  app.get("/api/v1/boards", requireAuth("read"), async (req, res) => {
    const persisted = await readPersistedWorkspace();
    const rawScenes = persisted?.scenes || [];
    const boards = formatMcpBoardList(rawScenes, req.query?.appType);
    res.json({
      ok: true,
      count: boards.length,
      supportedAppTypes: SUPPORTED_SUITE_APP_TYPES,
      boards,
      authKind: req.velumAuth?.kind,
      scope: req.velumAuth?.scope,
      tokenPrefix: req.velumAuth?.tokenPrefix
    });
  });
  app.get("/api/v1/boards/:id/export", requireAuth("read"), async (req, res) => {
    const persisted = await readPersistedWorkspace();
    const rawScenes = persisted?.scenes || [];
    const board = rawScenes.find((s) => s && s.id === req.params.id);
    if (!board) {
      res.status(404).json({ error: "Board not found in workspace store." });
      return;
    }
    res.json({ ok: true, board });
  });
  app.post("/api/v1/boards/:id/comments", requireAuth("read-write"), async (req, res) => {
    const boardId = String(req.params.id || "").trim();
    const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 1e3) : "";
    if (!boardId || !text) {
      res.status(400).json({ ok: false, error: "board id and comment text are required." });
      return;
    }
    const actor = req.velumAuth?.actor || "api-client";
    const thread = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: Number(req.body?.x) || 240,
      y: Number(req.body?.y) || 240,
      resolved: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      messages: [{ id: `msg_${Date.now()}`, author: actor, avatarColor: "#000000", text, timestamp: "Just now" }]
    };
    await yjsRoomStore.getOrLoadRoom(boardId);
    const existingComments = yjsRoomStore.getRoomComments(boardId);
    yjsRoomStore.applyCommentsSnapshot(boardId, [...existingComments, thread]);
    void governanceStore.dispatchEvent(
      "comment.added",
      { boardId, commentId: thread.id, text },
      actor
    );
    res.status(201).json({ ok: true, comment: thread });
  });
  registerPhase1ApiRoutes(app, {
    dataDir,
    requireAuth,
    governanceStore,
    readPersistedWorkspace,
    writePersistedWorkspace
  });
  registerPhase2DiagramRoutes(app, {
    dataDir,
    requireAuth
  });
  registerPhases3to8Routes(app, {
    dataDir,
    requireAuth,
    governanceStore,
    readPersistedWorkspace,
    writePersistedWorkspace
  });
  registerStudioAiRoutes(app, {
    requireAuth,
    aiAssistLimiter,
    aiPipelineLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry,
    withGeminiModelRetry,
    extractCleanErrorMessage
  });
  registerCreativeAiRoutes(app, {
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    extractCleanErrorMessage
  });
  registerWorkspaceAiRoutes(app, {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry,
    extractCleanErrorMessage
  });
  registerSchemaGovernanceRoutes(app, {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    extractCleanErrorMessage
  });
  app.get("/api/suite/apps", (_req, res) => {
    res.json({
      ok: true,
      contractVersion: CALQUE_CONTRACT_VERSION,
      apps: Object.values(CALQUE_APP_MANIFESTS)
    });
  });
  registerSchemaPlatformRoutes(app, {
    dataDir,
    requireAuth
  });
  registerCollabCoreRoutes(app, {
    appId: "hq",
    dataDir,
    requireAuth
  });
  registerTraceRoutes(app, {
    dataDir,
    requireAuth
  });
  registerHuddleRoutes(app, {
    dataDir,
    requireAuth
  });
  app.post("/api/v1/plan/:sceneId/triage", requireAuth("read-write"), async (req, res) => {
    const sceneId = String(req.params.sceneId || "").trim();
    const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 180) : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 2e3) : "";
    if (!sceneId || !title) {
      res.status(400).json({ ok: false, error: "sceneId and item title are required." });
      return;
    }
    const persisted = await readPersistedWorkspace();
    const scenes = Array.isArray(persisted?.scenes) ? [...persisted.scenes] : [];
    const idx = scenes.findIndex((s) => s && s.id === sceneId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: "Plan board not found in workspace store." });
      return;
    }
    const scene = scenes[idx];
    const studioData = scene.studioData && typeof scene.studioData === "object" ? { ...scene.studioData } : {};
    const planRaw = studioData.plan && typeof studioData.plan === "object" ? { ...studioData.plan } : { items: [] };
    const existingItems = Array.isArray(planRaw.items) ? [...planRaw.items] : [];
    let maxNum = 100;
    for (const it of existingItems) {
      const m = /PLN-(\d+)/i.exec(String(it.key || ""));
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    const priorityRaw = String(req.body?.priority || "p1").toLowerCase();
    const priority = ["p0", "p1", "p2", "p3"].includes(priorityRaw) ? priorityRaw : "p1";
    const accountName = typeof req.body?.accountName === "string" ? req.body.accountName.trim().slice(0, 100) : "";
    const arrUsd = Math.max(0, Number(req.body?.arrUsd) || 0);
    const sourceChannel = typeof req.body?.sourceChannel === "string" ? req.body.sourceChannel.trim().slice(0, 80) : "Webhook Intake";
    const newItem = {
      id: `pln_triage_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      key: `PLN-${maxNum + 1}`,
      title,
      description: description || "Submitted via external triage webhook.",
      kind: "task",
      status: "triage",
      priority,
      squadId: typeof req.body?.squadId === "string" ? req.body.squadId : "sq_platform",
      owner: "Unassigned",
      startWeek: 2,
      durationWeeks: 1,
      points: Math.max(1, Math.min(21, Number(req.body?.points) || 3)),
      dependencies: [],
      slaHours: priority === "p0" ? 4 : priority === "p1" ? 24 : 72,
      createdAtIso: (/* @__PURE__ */ new Date()).toISOString(),
      sourceChannel,
      ...accountName ? {
        customerRequests: [
          {
            id: `cr_wh_${Date.now()}`,
            accountName,
            arrUsd,
            quote: description.slice(0, 200) || title,
            submittedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
          }
        ]
      } : {}
    };
    planRaw.items = [...existingItems, newItem];
    studioData.plan = planRaw;
    scenes[idx] = { ...scene, studioData, updatedAt: "Just now" };
    await writePersistedWorkspace({
      ...persisted || { version: 1, folders: [], libraries: [] },
      scenes,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    res.status(201).json({ ok: true, item: newItem });
  });
  app.get("/api/mcp", (_req, res) => {
    res.json({
      protocol: "mcp/1.0",
      server: "calque-workspace-mcp",
      suiteApps: SUPPORTED_SUITE_APP_TYPES.map((id) => ({ id, name: SUITE_APP_LABELS[id] })),
      auth: "Firebase ID token or Workspace API token (read / read-write / admin scopes enforced)",
      tools: [...MCP_TOOL_DEFINITIONS, ...SCHEMA_GOVERNANCE_MCP_TOOLS]
    });
  });
  app.post("/api/mcp", requireAuth("read"), async (req, res) => {
    const { tool, args } = req.body || {};
    const persisted = await readPersistedWorkspace();
    const scenes = persisted?.scenes || [];
    if (tool === "list_boards") {
      res.json({
        ok: true,
        result: formatMcpBoardList(scenes, args?.appType)
      });
      return;
    }
    if (tool === "get_board") {
      const target = scenes.find((s) => s.id === args?.boardId);
      if (!target) {
        res.status(404).json({ error: "Board not found." });
        return;
      }
      res.json({ ok: true, result: target });
      return;
    }
    if (tool === "get_board_summary") {
      const target = scenes.find((s) => s.id === args?.boardId);
      if (!target) {
        res.status(404).json({ error: "Board not found." });
        return;
      }
      res.json({ ok: true, result: summarizeBoardForMcp(target) });
      return;
    }
    if (tool === "create_diagram") {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, "read-write")) {
        res.status(403).json({ error: "read-write or admin scope required for create_diagram." });
        return;
      }
      const title = String(args?.name || args?.title || "New MCP Diagram");
      const appType = args?.appType;
      const code = String(args?.code || "");
      const newScene = createDiagramViaMcp({ title, appType, code });
      scenes.push(newScene);
      await writePersistedWorkspace({
        ...persisted || { version: 1, folders: [], libraries: [] },
        scenes,
        version: persisted?.version || 1,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.json({
        ok: true,
        result: {
          diagramId: newScene.id,
          title: newScene.title,
          appType: newScene.appType,
          url: `/app/${newScene.appType}?scene=${newScene.id}`,
          elementCount: newScene.elements?.length || 0
        }
      });
      return;
    }
    if (tool === "update_diagram") {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, "read-write")) {
        res.status(403).json({ error: "read-write or admin scope required for update_diagram." });
        return;
      }
      const boardId = String(args?.boardId || args?.diagramId || "").trim();
      const targetIdx = scenes.findIndex((s) => s.id === boardId);
      if (targetIdx === -1) {
        res.status(404).json({ error: "Board not found." });
        return;
      }
      const updated = updateDiagramViaMcp(scenes[targetIdx], {
        title: args?.title ? String(args.title) : void 0,
        code: args?.code ? String(args.code) : void 0,
        elements: Array.isArray(args?.elements) ? args.elements : void 0
      });
      scenes[targetIdx] = updated;
      await writePersistedWorkspace({
        ...persisted || { version: 1, folders: [], libraries: [] },
        scenes,
        version: persisted?.version || 1,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.json({ ok: true, result: updated });
      return;
    }
    if (tool === "export_diagram") {
      const boardId = String(args?.boardId || "").trim();
      const target = scenes.find((s) => s.id === boardId);
      if (!target) {
        res.status(404).json({ error: "Board not found." });
        return;
      }
      const format = String(args?.format || "json");
      res.json({
        ok: true,
        result: {
          boardId: target.id,
          title: target.title,
          format,
          exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
          data: target
        }
      });
      return;
    }
    if (tool === "sync_markdown_diagram") {
      const md = String(args?.markdown || "");
      const boardId = String(args?.boardId || "");
      const code = String(args?.code || "");
      const title = String(args?.title || "System Diagram");
      const synced = injectDiagramIntoMarkdown(md, boardId, code, { title });
      res.json({ ok: true, result: { markdown: synced, boardId } });
      return;
    }
    if (tool === "scan_cloud_infra") {
      const provider = String(args?.provider || "aws").toLowerCase();
      const suppliedResources = Array.isArray(args?.resources) ? args.resources : null;
      if (!suppliedResources) {
        res.status(401).json({
          ok: false,
          code: "CLOUD_NOT_CONNECTED",
          error: `Live ${provider.toUpperCase()} discovery is not connected (procedural mock scanner removed). Supply real "resources" inventory JSON or import Terraform/SQL/OpenAPI via POST /api/schema/models/import.`
        });
        return;
      }
      const inventory = {
        provider,
        providerLabel: provider.toUpperCase(),
        scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
        accountOrProjectId: String(args?.accountId || "uploaded-inventory"),
        resources: suppliedResources,
        totalMonthlyCost: suppliedResources.reduce(
          (sum, r) => sum + (Number(r?.estimatedMonthlyCost) || 0),
          0
        ),
        regionCount: new Set(suppliedResources.map((r) => r?.region || "default")).size
      };
      const boardId = String(args?.boardId || "");
      const target = scenes.find((s) => s.id === boardId);
      const drift = target ? detectDriftBetweenInventoryAndDiagram(inventory, target.elements || []) : null;
      res.json({
        ok: true,
        result: {
          inventory,
          drift
        }
      });
      return;
    }
    if (tool === "add_board_comment") {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, "read-write")) {
        res.status(403).json({ error: "read-write or admin scope required for add_board_comment." });
        return;
      }
      const boardId = String(args?.boardId || "").trim();
      const text = String(args?.text || "").trim().slice(0, 1e3);
      if (!boardId || !text) {
        res.status(400).json({ error: "boardId and text are required." });
        return;
      }
      await yjsRoomStore.getOrLoadRoom(boardId);
      const thread = {
        id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        x: Number(args?.x) || 200,
        y: Number(args?.y) || 200,
        resolved: false,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        messages: [{ id: `msg_${Date.now()}`, author: req.velumAuth.actor, avatarColor: "#000000", text, timestamp: "Just now" }]
      };
      yjsRoomStore.applyCommentsSnapshot(boardId, [...yjsRoomStore.getRoomComments(boardId), thread]);
      void governanceStore.dispatchEvent("comment.added", { boardId, commentId: thread.id, text }, req.velumAuth.actor);
      res.json({ ok: true, result: thread });
      return;
    }
    if (tool === "list_models") {
      const gov = await loadServerSchemaGovernance(dataDir);
      const kindFilter = typeof args?.kind === "string" ? args.kind.toLowerCase() : "";
      const regionFilter = typeof args?.region === "string" ? args.region.toLowerCase() : "";
      const items = gov.models.filter((m) => {
        if (kindFilter && m.kind.toLowerCase() !== kindFilter) return false;
        if (regionFilter && m.region.toLowerCase() !== regionFilter) return false;
        return true;
      });
      res.json({ ok: true, result: items });
      return;
    }
    if (tool === "get_model") {
      const gov = await loadServerSchemaGovernance(dataDir);
      const key = slugifyModelKey(String(args?.key || ""));
      const found = gov.models.find((m) => m.key === key);
      if (!found) {
        res.status(404).json({ error: `Model "${key}" not found.` });
        return;
      }
      res.json({ ok: true, result: found });
      return;
    }
    if (tool === "upsert_model") {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, "read-write")) {
        res.status(403).json({ error: "read-write or admin scope required for upsert_model." });
        return;
      }
      const rawName = String(args?.name || "").trim();
      if (!rawName) {
        res.status(400).json({ error: "name is required." });
        return;
      }
      const key = slugifyModelKey(String(args?.key || rawName));
      const gov = await loadServerSchemaGovernance(dataDir);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const idx = gov.models.findIndex((m) => m.key === key);
      const prev = idx >= 0 ? gov.models[idx] : null;
      const nextRec = {
        id: prev?.id || `mdl_${key}`,
        key,
        name: rawName.slice(0, 120),
        kind: String(args?.kind || prev?.kind || "Service"),
        systemGroup: prev?.systemGroup || "MCP Managed",
        description: typeof args?.description === "string" ? args.description.slice(0, 800) : prev?.description || "",
        owner: typeof args?.owner === "string" ? args.owner.slice(0, 100) : prev?.owner || "Unassigned",
        capability: prev?.capability || "",
        criticality: prev?.criticality || "Tier 2",
        lifecycle: prev?.lifecycle || "active",
        environment: prev?.environment || "production",
        region: typeof args?.region === "string" ? args.region.slice(0, 64) : prev?.region || "us-east-1",
        vpcName: typeof args?.vpcName === "string" ? args.vpcName.slice(0, 80) : prev?.vpcName || "primary-vpc",
        subnetTier: String(args?.subnetTier || prev?.subnetTier || "app"),
        database: typeof args?.database === "string" ? args.database.slice(0, 100) : prev?.database || "",
        runtime: typeof args?.runtime === "string" ? args.runtime.slice(0, 100) : prev?.runtime || "",
        slaTarget: prev?.slaTarget || "",
        tags: prev?.tags || [],
        source: prev?.source || "manual",
        sourceRef: `mcp:${req.velumAuth.actor}`,
        lastSyncedAt: now,
        connections: prev?.connections || [],
        linkedElementIds: prev?.linkedElementIds || [],
        customFields: prev?.customFields || {},
        rev: prev ? prev.rev + 1 : 1,
        createdAt: prev?.createdAt || now,
        updatedAt: now
      };
      const nextModels = idx >= 0 ? gov.models.map((m, i) => i === idx ? nextRec : m) : [...gov.models, nextRec];
      await saveServerSchemaGovernance(dataDir, { ...gov, models: nextModels });
      res.json({ ok: true, result: nextRec });
      return;
    }
    if (tool === "list_rules") {
      const gov = await loadServerSchemaGovernance(dataDir);
      res.json({ ok: true, result: gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules() });
      return;
    }
    if (tool === "list_proposals") {
      const gov = await loadServerSchemaGovernance(dataDir);
      res.json({ ok: true, result: gov.proposals });
      return;
    }
    if (tool === "draft_proposal") {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, "read-write")) {
        res.status(403).json({ error: "read-write or admin scope required for draft_proposal." });
        return;
      }
      const title = String(args?.title || "").trim().slice(0, 160);
      if (!title) {
        res.status(400).json({ error: "title is required." });
        return;
      }
      const gov = await loadServerSchemaGovernance(dataDir);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const targetModels = gov.models.map((m) => ({ ...m }));
      const prop = {
        id: `prop_mcp_${Date.now()}`,
        title,
        summary: String(args?.summary || "Drafted via MCP coding agent.").slice(0, 400),
        status: "draft_ready",
        authorType: "mcp_agent",
        authorName: req.velumAuth.actor,
        baseRevision: gov.models.reduce((acc, m) => acc + m.rev, 0),
        planMarkdown: String(args?.planMarkdown || `# ${title}

Drafted via MCP agent.`).slice(0, 2e4),
        appliedRuleCodes: Array.isArray(args?.appliedRuleCodes) ? args.appliedRuleCodes.map(String).slice(0, 20) : [],
        bomDelta: computeProposalBomDelta(gov.models, targetModels),
        targetModels,
        requiredApprovals: 1,
        reviewerDecisions: [],
        latestRunVersion: null,
        createdAt: now,
        updatedAt: now
      };
      await saveServerSchemaGovernance(dataDir, { ...gov, proposals: [prop, ...gov.proposals] });
      res.json({ ok: true, result: prop });
      return;
    }
    if (tool === "get_bill_of_materials") {
      const gov = await loadServerSchemaGovernance(dataDir);
      const proposalId = String(args?.proposalId || "").trim();
      const prop = gov.proposals.find((p) => p.id === proposalId);
      if (!prop) {
        res.status(404).json({ error: "Proposal not found." });
        return;
      }
      res.json({ ok: true, result: prop.bomDelta });
      return;
    }
    if (tool === "run_review_agent") {
      const gov = await loadServerSchemaGovernance(dataDir);
      const proposalId = typeof args?.proposalId === "string" ? args.proposalId.trim() : "";
      const prop = proposalId ? gov.proposals.find((p) => p.id === proposalId) : null;
      const modelsToCheck = prop ? prop.targetModels : gov.models;
      const rulesToCheck = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
      const findings = evaluateGovernanceRules(modelsToCheck, rulesToCheck);
      res.json({
        ok: true,
        result: {
          findings,
          categorySummary: computeReviewCategorySummary(findings, false),
          mustFixCount: findings.filter((f) => f.severity === "must_fix").length,
          optionalCount: findings.filter((f) => f.severity === "optional").length
        }
      });
      return;
    }
    res.status(400).json({ error: "Unsupported MCP tool." });
  });
  app.get("/api/oauth/status", (req, res) => {
    const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
    res.json({
      ok: true,
      providers: getOAuthSessionSummary(sessionId)
    });
  });
  app.get("/api/oauth/:provider/url", (req, res) => {
    const rawProvider = String(req.params.provider || "").toLowerCase();
    if (!isValidOAuthProvider(rawProvider)) {
      res.status(400).json({ ok: false, error: `Unsupported OAuth provider "${rawProvider}".` });
      return;
    }
    const cfg = OAUTH_PROVIDER_CONFIGS[rawProvider];
    const clientId = process.env[cfg.clientIdEnv];
    const clientSecret = process.env[cfg.clientSecretEnv];
    if (!clientId || !clientSecret) {
      res.status(400).json({
        ok: false,
        error: `${cfg.clientIdEnv} and ${cfg.clientSecretEnv} are not configured in Settings > Secrets. You can still use a personal API token below.`
      });
      return;
    }
    const usePkce = rawProvider === "jira" || rawProvider === "confluence";
    const { state, nonce, codeChallenge } = createOAuthState(rawProvider, { withPkce: usePkce });
    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && getAppUrl().startsWith("https://"),
      sameSite: process.env.NODE_ENV === "production" && getAppUrl().startsWith("https://") ? "none" : "lax",
      path: "/auth/callback",
      maxAge: 10 * 60 * 1e3
    });
    const authUrl = new URL(cfg.authorizeUrl);
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", getRedirectUri(cfg.callbackPath));
    authUrl.searchParams.set("response_type", "code");
    if (cfg.scope) {
      authUrl.searchParams.set("scope", cfg.scope);
    }
    authUrl.searchParams.set("state", state);
    if (usePkce && codeChallenge) {
      authUrl.searchParams.set("code_challenge", codeChallenge);
      authUrl.searchParams.set("code_challenge_method", "S256");
    }
    if (cfg.extraAuthParams) {
      Object.entries(cfg.extraAuthParams).forEach(([k, v]) => authUrl.searchParams.set(k, v));
    }
    res.json({ ok: true, provider: rawProvider, url: authUrl.toString() });
  });
  app.get(["/auth/callback/:provider", "/auth/callback/:provider/"], async (req, res) => {
    const rawProvider = String(req.params.provider || "").toLowerCase();
    if (!isValidOAuthProvider(rawProvider)) {
      res.status(400).send("<!doctype html><html><body><p>Unsupported OAuth provider.</p></body></html>");
      return;
    }
    const provider = rawProvider;
    const cfg = OAUTH_PROVIDER_CONFIGS[provider];
    const cookieNonce = typeof req.cookies?.[OAUTH_STATE_COOKIE_NAME] === "string" ? req.cookies[OAUTH_STATE_COOKIE_NAME] : void 0;
    res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/auth/callback"
    });
    const oauthError = typeof req.query.error === "string" ? req.query.error : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : void 0;
    if (oauthError) {
      res.status(400).send(renderOAuthCallbackHtml(false, provider, oauthError));
      return;
    }
    const stateCheck = consumeOAuthState(provider, state, cookieNonce);
    if (!stateCheck.ok || !code) {
      res.status(400).send(renderOAuthCallbackHtml(false, provider, "Invalid or expired OAuth state."));
      return;
    }
    const clientId = process.env[cfg.clientIdEnv];
    const clientSecret = process.env[cfg.clientSecretEnv];
    if (!clientId || !clientSecret) {
      res.status(500).send(renderOAuthCallbackHtml(false, provider, `${cfg.label} OAuth credentials missing.`));
      return;
    }
    try {
      const redirectUri = getRedirectUri(cfg.callbackPath);
      let tokenJson = {};
      if (provider === "github") {
        const resp = await fetch(cfg.tokenUrl, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: redirectUri
          })
        });
        tokenJson = await resp.json().catch(() => ({}));
      } else if (provider === "jira" || provider === "confluence") {
        const resp = await fetch(cfg.tokenUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            grant_type: "authorization_code",
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: redirectUri,
            ...stateCheck.codeVerifier ? { code_verifier: stateCheck.codeVerifier } : {}
          })
        });
        tokenJson = await resp.json().catch(() => ({}));
      } else if (provider === "notion") {
        const basicAuth = Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString("base64");
        const resp = await fetch(cfg.tokenUrl, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: `Basic ${basicAuth}`
          },
          body: JSON.stringify({
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri
          })
        });
        tokenJson = await resp.json().catch(() => ({}));
      } else {
        const bodyParams = new URLSearchParams({
          grant_type: "authorization_code",
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri
        });
        const resp = await fetch(cfg.tokenUrl, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: bodyParams.toString()
        });
        tokenJson = await resp.json().catch(() => ({}));
      }
      const accessToken = typeof tokenJson.access_token === "string" ? tokenJson.access_token : "";
      if (!accessToken) {
        const errMsg = typeof tokenJson.error_description === "string" ? tokenJson.error_description : typeof tokenJson.error === "string" ? tokenJson.error : "Token exchange failed.";
        res.status(400).send(renderOAuthCallbackHtml(false, provider, errMsg));
        return;
      }
      let cloudId;
      let accountLabel;
      if (provider === "jira" || provider === "confluence") {
        try {
          const sitesResp = await fetch("https://api.atlassian.com/oauth/token/accessible-resources", {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/json"
            }
          });
          if (sitesResp.ok) {
            const sites = await sitesResp.json();
            cloudId = sites[0]?.id;
            accountLabel = sites[0]?.name || (provider === "confluence" ? "Confluence Cloud" : "Atlassian Cloud");
          }
        } catch {
        }
      } else if (provider === "notion") {
        accountLabel = typeof tokenJson.workspace_name === "string" && tokenJson.workspace_name ? tokenJson.workspace_name : "Notion Workspace";
      } else if (provider === "github") {
        try {
          const userResp = await fetch("https://api.github.com/user", {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/vnd.github+json",
              "User-Agent": "velum-studio"
            }
          });
          if (userResp.ok) {
            const ghUser = await userResp.json();
            accountLabel = ghUser.login ? `@${ghUser.login}` : "GitHub";
          }
        } catch {
        }
      } else if (provider === "slack") {
        const team = tokenJson.team;
        accountLabel = team?.name || "Slack Workspace";
      }
      const existingSessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
      const sessionId = saveProviderSessionToken(existingSessionId, provider, {
        accessToken,
        refreshToken: typeof tokenJson.refresh_token === "string" ? tokenJson.refresh_token : void 0,
        cloudId,
        accountLabel,
        connectedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      obsTracker.recordOAuthExchange();
      res.cookie(OAUTH_SESSION_COOKIE_NAME, sessionId, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1e3
      });
      res.status(200).send(renderOAuthCallbackHtml(true, provider));
    } catch (err) {
      res.status(500).send(
        renderOAuthCallbackHtml(
          false,
          provider,
          err instanceof Error ? err.message : "OAuth exchange error."
        )
      );
    }
  });
  app.post("/api/oauth/:provider/logout", (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ ok: false, error: "Cross-origin request rejected." });
      return;
    }
    const rawProvider = String(req.params.provider || "").toLowerCase();
    if (!isValidOAuthProvider(rawProvider)) {
      res.status(400).json({ ok: false, error: "Invalid provider." });
      return;
    }
    const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
    removeProviderFromSession(sessionId, rawProvider);
    res.json({ ok: true, providers: getOAuthSessionSummary(sessionId) });
  });
  app.get("/api/integrations/catalog", (req, res) => {
    const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
    const summary = getOAuthSessionSummary(sessionId);
    res.json({
      ok: true,
      integrations: [
        {
          id: "github",
          name: "GitHub",
          category: "Source Control & Eraserbot",
          description: "OAuth repository sync, PR architecture monitors, and HMAC webhook updates.",
          configured: summary.github.configured,
          connected: summary.github.connected,
          accountLabel: summary.github.accountLabel || null,
          requiredEnv: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "GITHUB_WEBHOOK_SECRET"],
          callbackUri: getRedirectUri(OAUTH_PROVIDER_CONFIGS.github.callbackPath),
          syncEndpoint: "/api/integrations/github/sync"
        },
        {
          id: "notion",
          name: "Notion",
          category: "Documentation",
          description: "Push technical RFC docs and live diagram links directly into Notion pages.",
          configured: summary.notion.configured,
          connected: summary.notion.connected,
          accountLabel: summary.notion.accountLabel || null,
          requiredEnv: ["NOTION_CLIENT_ID", "NOTION_CLIENT_SECRET"],
          callbackUri: getRedirectUri(OAUTH_PROVIDER_CONFIGS.notion.callbackPath),
          syncEndpoint: "/api/integrations/notion/sync"
        },
        {
          id: "confluence",
          name: "Confluence",
          category: "Documentation",
          description: "Publish architecture specs and diagram snapshots to Atlassian Confluence Cloud.",
          configured: summary.confluence.configured,
          connected: summary.confluence.connected,
          accountLabel: summary.confluence.accountLabel || null,
          requiredEnv: ["CONFLUENCE_CLIENT_ID", "CONFLUENCE_CLIENT_SECRET"],
          callbackUri: getRedirectUri(OAUTH_PROVIDER_CONFIGS.confluence.callbackPath),
          syncEndpoint: "/api/integrations/confluence/sync"
        },
        {
          id: "vscode",
          name: "VS Code Extension",
          category: "Editor & Local Dev",
          description: "Local extension scaffold in extensions/calque-vscode for .mmd/.calque preview, push/pull, and MCP.",
          configured: true,
          connected: false,
          scaffoldPath: "extensions/calque-vscode",
          requiredEnv: [],
          callbackUri: null,
          syncEndpoint: "/api/diagramming/render"
        }
      ]
    });
  });
  app.post("/api/integrations/github/sync", requireAuth("read-write"), async (req, res) => {
    const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
    const oauthRec = getProviderSessionRecord(sessionId, "github");
    const token = String(req.body?.token || oauthRec?.accessToken || process.env.GITHUB_APP_TOKEN || "").trim();
    const repo = String(req.body?.repo || "").trim();
    const filePath = String(req.body?.path || "docs/architecture.md").trim().replace(/^\/+/, "");
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    const message = String(req.body?.message || "chore(schema): sync architecture doc").trim();
    if (!token) {
      res.status(401).json({
        ok: false,
        code: "NOT_CONNECTED",
        error: "GitHub is not connected. Configure GITHUB_CLIENT_ID/GITHUB_CLIENT_SECRET and connect via OAuth, or pass a GitHub token."
      });
      return;
    }
    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo) || !content) {
      res.status(400).json({ ok: false, error: 'Valid "repo" (owner/name) and non-empty "content" are required.' });
      return;
    }
    try {
      const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}`;
      let existingSha;
      const headRes = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "calque-schema"
        }
      });
      if (headRes.ok) {
        const meta = await headRes.json();
        existingSha = meta.sha;
      }
      const putRes = await fetch(apiUrl, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "calque-schema"
        },
        body: JSON.stringify({
          message,
          content: Buffer.from(content, "utf8").toString("base64"),
          ...existingSha ? { sha: existingSha } : {}
        })
      });
      const json = await putRes.json().catch(() => ({}));
      if (!putRes.ok) {
        res.status(putRes.status).json({ ok: false, error: json.message || `GitHub HTTP ${putRes.status}` });
        return;
      }
      res.json({ ok: true, provider: "github", url: json.content?.html_url || null, path: filePath, repo });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : "GitHub sync failed." });
    }
  });
  app.post("/api/integrations/notion/sync", requireAuth("read-write"), async (req, res) => {
    const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
    const oauthRec = getProviderSessionRecord(sessionId, "notion");
    const token = String(req.body?.token || oauthRec?.accessToken || "").trim();
    const parentPageId = String(req.body?.parentPageId || "").trim();
    const title = String(req.body?.title || "Architecture RFC").trim().slice(0, 200);
    const markdown = typeof req.body?.content === "string" ? req.body.content.slice(0, 2e3) : "";
    if (!token) {
      res.status(401).json({
        ok: false,
        code: "NOT_CONNECTED",
        error: "Notion is not connected. Configure NOTION_CLIENT_ID and NOTION_CLIENT_SECRET and authorize via OAuth."
      });
      return;
    }
    if (!parentPageId) {
      res.status(400).json({ ok: false, error: '"parentPageId" is required to create a Notion page.' });
      return;
    }
    try {
      const resp = await fetch("https://api.notion.com/v1/pages", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Notion-Version": "2022-06-28",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          parent: { page_id: parentPageId },
          properties: {
            title: { title: [{ text: { content: title } }] }
          },
          children: markdown ? [
            {
              object: "block",
              type: "paragraph",
              paragraph: { rich_text: [{ type: "text", text: { content: markdown } }] }
            }
          ] : []
        })
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        res.status(resp.status).json({ ok: false, error: json.message || `Notion HTTP ${resp.status}` });
        return;
      }
      res.json({ ok: true, provider: "notion", pageId: json.id || null, url: json.url || null });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : "Notion sync failed." });
    }
  });
  app.post("/api/integrations/confluence/sync", requireAuth("read-write"), async (req, res) => {
    const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
    const oauthRec = getProviderSessionRecord(sessionId, "confluence");
    const token = String(req.body?.token || oauthRec?.accessToken || "").trim();
    const cloudId = String(req.body?.cloudId || oauthRec?.cloudId || "").trim();
    const spaceId = String(req.body?.spaceId || "").trim();
    const title = String(req.body?.title || "Architecture RFC").trim().slice(0, 200);
    const bodyText = typeof req.body?.content === "string" ? req.body.content : "";
    if (!token || !cloudId) {
      res.status(401).json({
        ok: false,
        code: "NOT_CONNECTED",
        error: "Confluence is not connected. Configure CONFLUENCE_CLIENT_ID and CONFLUENCE_CLIENT_SECRET and authorize via OAuth."
      });
      return;
    }
    if (!spaceId) {
      res.status(400).json({ ok: false, error: '"spaceId" is required to publish a Confluence page.' });
      return;
    }
    try {
      const escapedHtml = bodyText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const resp = await fetch(`https://api.atlassian.com/ex/confluence/${encodeURIComponent(cloudId)}/wiki/api/v2/pages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          spaceId,
          status: "current",
          title,
          body: {
            representation: "storage",
            value: `<pre>${escapedHtml}</pre>`
          }
        })
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        res.status(resp.status).json({ ok: false, error: json.message || `Confluence HTTP ${resp.status}` });
        return;
      }
      const pageUrl = json._links?.base && json._links?.webui ? `${json._links.base}${json._links.webui}` : null;
      res.json({ ok: true, provider: "confluence", pageId: json.id || null, url: pageUrl });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : "Confluence sync failed." });
    }
  });
  app.post("/api/integrations/issues/push", requireAuth("read-write"), async (req, res) => {
    try {
      const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
      if (sessionId && req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
        res.status(403).json({ ok: false, error: "Cross-origin session mutation rejected." });
        return;
      }
      const body = req.body || {};
      const provider = body.provider;
      const config = body.config || {};
      const title = String(body.payload?.title || "").trim();
      const description = String(
        body.payload?.description || "Created from Calque collaborative whiteboard."
      ).trim();
      if (!provider || !title) {
        res.status(400).json({ ok: false, error: "Provider and issue title are required." });
        return;
      }
      if (provider === "github") {
        const oauthRec = getProviderSessionRecord(sessionId, "github");
        const token = String(config.token || oauthRec?.accessToken || "").trim();
        const owner = String(config.owner || "").trim();
        const repo = String(config.repo || "").trim();
        if (!token || !owner || !repo) {
          res.status(400).json({
            ok: false,
            error: "GitHub repo owner, repo name, and either OAuth connection or PAT are required."
          });
          return;
        }
        const ghResp = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/vnd.github+json",
              "Content-Type": "application/json",
              "X-GitHub-Api-Version": "2022-11-28",
              "User-Agent": "velum-studio"
            },
            body: JSON.stringify({
              title,
              body: description,
              labels: Array.isArray(body.payload?.labels) ? body.payload?.labels : ["velum-sticky"]
            })
          }
        );
        if (!ghResp.ok) {
          const txt = await ghResp.text();
          res.status(ghResp.status).json({ ok: false, error: `GitHub error (${ghResp.status}): ${txt.slice(0, 160)}` });
          return;
        }
        const created = await ghResp.json();
        obsTracker.recordIssueSync();
        res.json({
          ok: true,
          issue: {
            provider: "github",
            id: created.id,
            identifier: `#${created.number}`,
            title: created.title,
            url: created.html_url,
            status: created.state || "open"
          }
        });
        return;
      }
      if (provider === "linear") {
        const oauthRec = getProviderSessionRecord(sessionId, "linear");
        const token = String(config.token || oauthRec?.accessToken || "").trim();
        const teamId = String(config.teamId || "").trim();
        if (!token || !teamId) {
          res.status(400).json({
            ok: false,
            error: "Linear Team ID and either OAuth connection or API key are required."
          });
          return;
        }
        const authHeader = oauthRec?.accessToken && !config.token ? `Bearer ${token}` : token;
        const linResp = await fetch("https://api.linear.app/graphql", {
          method: "POST",
          headers: {
            Authorization: authHeader,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            query: `mutation CreateIssue($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id identifier title url state { name } } } }`,
            variables: {
              input: { teamId, title, description }
            }
          })
        });
        if (!linResp.ok) {
          const txt = await linResp.text();
          res.status(linResp.status).json({ ok: false, error: `Linear error (${linResp.status}): ${txt.slice(0, 160)}` });
          return;
        }
        const linJson = await linResp.json();
        if (linJson.errors?.length) {
          res.status(400).json({ ok: false, error: linJson.errors[0].message });
          return;
        }
        const created = linJson.data?.issueCreate?.issue;
        if (!created) {
          res.status(400).json({ ok: false, error: "Linear returned no created issue." });
          return;
        }
        obsTracker.recordIssueSync();
        res.json({
          ok: true,
          issue: {
            provider: "linear",
            id: created.id,
            identifier: created.identifier,
            title: created.title,
            url: created.url,
            status: created.state?.name || "Backlog"
          }
        });
        return;
      }
      if (provider === "jira") {
        const oauthRec = getProviderSessionRecord(sessionId, "jira");
        const projectKey = String(config.projectKey || "").trim().toUpperCase();
        const issueType = String(config.issueType || "Task").trim() || "Task";
        const rawDomain = String(config.domain || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
        const normalizedHost = rawDomain ? rawDomain.includes(".") ? rawDomain : `${rawDomain}.atlassian.net` : "";
        const email = String(config.email || "").trim();
        const apiToken = String(config.apiToken || "").trim();
        if (!projectKey) {
          res.status(400).json({ ok: false, error: "Jira Project Key (e.g. ENG) is required." });
          return;
        }
        let endpoint = "";
        let authHeader = "";
        let browseBase = normalizedHost ? `https://${normalizedHost}` : "";
        if (normalizedHost && email && apiToken) {
          endpoint = `https://${normalizedHost}/rest/api/3/issue`;
          authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;
        } else if (oauthRec?.accessToken && oauthRec.cloudId) {
          endpoint = `https://api.atlassian.com/ex/jira/${encodeURIComponent(oauthRec.cloudId)}/rest/api/3/issue`;
          authHeader = `Bearer ${oauthRec.accessToken}`;
          browseBase = browseBase || `https://atlassian.net`;
        } else {
          res.status(400).json({
            ok: false,
            error: "Connect Atlassian Jira via OAuth OR provide Jira Site Domain, Account Email, and Jira API Token."
          });
          return;
        }
        const jiraResp = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: authHeader,
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            fields: {
              project: { key: projectKey },
              summary: title.slice(0, 250),
              issuetype: { name: issueType },
              description: {
                type: "doc",
                version: 1,
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: description.slice(0, 3e3) }]
                  }
                ]
              }
            }
          })
        });
        if (!jiraResp.ok) {
          const txt = await jiraResp.text();
          res.status(jiraResp.status).json({
            ok: false,
            error: `Jira API error (${jiraResp.status}): ${txt.slice(0, 180)}`
          });
          return;
        }
        const created = await jiraResp.json();
        let issueUrl = `${browseBase}/browse/${created.key}`;
        if (!normalizedHost && created.self) {
          try {
            const selfUrl = new URL(created.self);
            if (selfUrl.hostname.endsWith(".atlassian.net")) {
              issueUrl = `${selfUrl.origin}/browse/${created.key}`;
            }
          } catch {
          }
        }
        obsTracker.recordIssueSync();
        res.json({
          ok: true,
          issue: {
            provider: "jira",
            id: created.id,
            identifier: created.key,
            title,
            url: issueUrl,
            status: "To Do"
          }
        });
        return;
      }
      res.status(400).json({ ok: false, error: "Unsupported issue tracker provider." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Issue push failed." });
    }
  });
  app.post("/api/integrations/issues/pull", requireAuth("read"), async (req, res) => {
    try {
      const sessionId = typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === "string" ? req.cookies[OAUTH_SESSION_COOKIE_NAME] : void 0;
      if (sessionId && req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
        res.status(403).json({ ok: false, error: "Cross-origin session access rejected." });
        return;
      }
      const body = req.body || {};
      const targets = Array.isArray(body.targets) ? body.targets.slice(0, 40) : [];
      const updates = [];
      const ghOAuth = getProviderSessionRecord(sessionId, "github");
      const linOAuth = getProviderSessionRecord(sessionId, "linear");
      const jiraOAuth = getProviderSessionRecord(sessionId, "jira");
      for (const item of targets) {
        const parsed = extractLinkedTrackerTarget(item.url);
        if (!parsed) continue;
        if (parsed.provider === "github" && parsed.owner && parsed.repo && parsed.issueNumber) {
          const token = String(body.github?.token || ghOAuth?.accessToken || "").trim();
          const headers = {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "velum-studio"
          };
          if (token) headers.Authorization = `Bearer ${token}`;
          const resp = await fetch(
            `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/issues/${encodeURIComponent(parsed.issueNumber)}`,
            { headers }
          );
          if (resp.ok) {
            const data = await resp.json();
            updates.push({
              elementId: item.elementId,
              issue: {
                provider: "github",
                id: data.id,
                identifier: `#${data.number}`,
                title: data.title,
                status: data.state === "closed" ? "Closed" : "Open",
                normalizedState: normalizeTrackerStatus(data.state),
                url: data.html_url || parsed.url,
                assignee: data.assignee?.login,
                updatedAt: data.updated_at
              }
            });
          }
        } else if (parsed.provider === "linear") {
          const token = String(body.linear?.token || linOAuth?.accessToken || "").trim();
          if (!token) continue;
          const authHeader = linOAuth?.accessToken && !body.linear?.token ? `Bearer ${token}` : token;
          const resp = await fetch("https://api.linear.app/graphql", {
            method: "POST",
            headers: {
              Authorization: authHeader,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              query: `query GetIssue($id: String!) { issue(id: $id) { id identifier title url updatedAt state { name } assignee { name } } }`,
              variables: { id: parsed.identifier }
            })
          });
          if (resp.ok) {
            const json = await resp.json();
            const iss = json.data?.issue;
            if (iss) {
              const status = iss.state?.name || "Backlog";
              updates.push({
                elementId: item.elementId,
                issue: {
                  provider: "linear",
                  id: iss.id,
                  identifier: iss.identifier,
                  title: iss.title,
                  status,
                  normalizedState: normalizeTrackerStatus(status),
                  url: iss.url,
                  assignee: iss.assignee?.name,
                  updatedAt: iss.updatedAt
                }
              });
            }
          }
        } else if (parsed.provider === "jira") {
          const rawDomain = String(body.jira?.domain || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
          let urlHost = "";
          try {
            urlHost = new URL(parsed.url).hostname;
          } catch {
          }
          const host = rawDomain ? rawDomain.includes(".") ? rawDomain : `${rawDomain}.atlassian.net` : urlHost;
          const email = String(body.jira?.email || "").trim();
          const apiToken = String(body.jira?.apiToken || "").trim();
          let endpoint = "";
          let authHeader = "";
          if (host && email && apiToken) {
            endpoint = `https://${host}/rest/api/3/issue/${encodeURIComponent(parsed.identifier)}`;
            authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;
          } else if (jiraOAuth?.accessToken && jiraOAuth.cloudId) {
            endpoint = `https://api.atlassian.com/ex/jira/${encodeURIComponent(jiraOAuth.cloudId)}/rest/api/3/issue/${encodeURIComponent(parsed.identifier)}`;
            authHeader = `Bearer ${jiraOAuth.accessToken}`;
          } else {
            continue;
          }
          const resp = await fetch(endpoint, {
            headers: {
              Authorization: authHeader,
              Accept: "application/json"
            }
          });
          if (resp.ok) {
            const data = await resp.json();
            const status = data.fields?.status?.name || "Open";
            updates.push({
              elementId: item.elementId,
              issue: {
                provider: "jira",
                id: data.id,
                identifier: data.key,
                title: data.fields?.summary || parsed.identifier,
                status,
                normalizedState: normalizeTrackerStatus(status),
                url: parsed.url,
                assignee: data.fields?.assignee?.displayName,
                updatedAt: data.fields?.updated
              }
            });
          }
        }
      }
      if (updates.length > 0) {
        obsTracker.recordIssueSync();
      }
      res.json({ ok: true, updates });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to pull issue updates." });
    }
  });
  app.post("/api/integrations/connectors/send", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body || {};
      const connector = body.connector === "teams" ? "teams" : body.connector === "slack" ? "slack" : null;
      if (!connector) {
        res.status(400).json({ ok: false, error: 'Connector must be "slack" or "teams".' });
        return;
      }
      const webhookUrl = String(body.webhookUrl || "").trim();
      const safeUrlCheck = isSafeWebhookTargetUrl(webhookUrl);
      if (!safeUrlCheck.ok) {
        res.status(400).json({ ok: false, error: safeUrlCheck.error });
        return;
      }
      const actor = req.velumAuth?.actor || "Calque Facilitator";
      const title = String(body.title || "Calque Board Digest").slice(0, 140);
      const summary = String(body.summary || "Latest board snapshot shared from Calque.").slice(0, 1200);
      const boardUrl = String(body.boardUrl || getRedirectUri("")).slice(0, 500);
      const actionItems = Array.isArray(body.actionItems) ? body.actionItems.map((i) => String(i).slice(0, 180)).slice(0, 8) : [];
      const payload = connector === "slack" ? buildSlackBoardDigestPayload({ title, summary, boardUrl, actionItems, actor }) : buildTeamsAdaptiveCardPayload({ title, summary, boardUrl, actionItems, actor });
      const dispatchResp = await fetch(safeUrlCheck.url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8e3)
      });
      obsTracker.recordConnectorPost();
      await governanceStore.appendAudit(
        actor,
        `connector.${connector}.posted`,
        title,
        `Dispatched ${connector} digest (${dispatchResp.status})`,
        "info"
      );
      if (!dispatchResp.ok) {
        const text = await dispatchResp.text().catch(() => "");
        res.status(502).json({
          ok: false,
          status: dispatchResp.status,
          error: `Upstream ${connector} webhook returned HTTP ${dispatchResp.status}: ${text.slice(0, 140)}`
        });
        return;
      }
      res.json({
        ok: true,
        status: dispatchResp.status,
        message: `Posted "${title}" to ${connector === "slack" ? "Slack" : "Microsoft Teams"}.`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Connector dispatch failed." });
    }
  });
  const { getLiveSession: getDeckLiveSession } = registerDeckLiveRoutes(app, {
    dataDir,
    analyticsResetLimiter,
    broadcastDeckLiveRoom,
    broadcastToRoom
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, error: "API route not found." });
  });
  app.use((err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err;
    if (errObj?.type === "entity.too.large" || errObj?.status === 413) {
      res.status(413).json({ ok: false, error: "Request payload is too large." });
      return;
    }
    if (err instanceof SyntaxError && (errObj?.status === 400 || "body" in err)) {
      res.status(400).json({ ok: false, error: "Malformed JSON request body." });
      return;
    }
    const status = typeof errObj?.statusCode === "number" && errObj.statusCode >= 400 && errObj.statusCode < 600 ? errObj.statusCode : 500;
    console.error(`[server] Unhandled error on ${req.method} ${req.originalUrl}:`, err);
    res.status(status).json({
      ok: false,
      error: status >= 500 ? "Internal server error." : errObj?.message || "Request failed."
    });
  });
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path15.join(__dirname, "dist");
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          if (normalized.includes("/assets/")) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else if (normalized.endsWith("/index.html") || normalized.endsWith("/sw.js") || normalized.endsWith("/registerSW.js") || normalized.endsWith("/manifest.webmanifest")) {
            res.setHeader("Cache-Control", "no-cache");
          } else {
            res.setHeader("Cache-Control", "public, max-age=3600");
          }
        }
      })
    );
    app.get(/^(?!\/api\/|\/ws\/|\/auth\/).*/, (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path15.join(distPath, "index.html"));
    });
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 });
  const deckLiveWss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  const aliveSockets = /* @__PURE__ */ new WeakSet();
  const registerHeartbeat = (ws) => {
    aliveSockets.add(ws);
    ws.on("pong", () => {
      aliveSockets.add(ws);
    });
  };
  const wsHeartbeatTimer = setInterval(() => {
    for (const group of [wss, deckLiveWss]) {
      for (const client of group.clients) {
        if (!aliveSockets.has(client)) {
          client.terminate();
          continue;
        }
        aliveSockets.delete(client);
        try {
          client.ping();
        } catch {
          client.terminate();
        }
      }
    }
  }, 3e4);
  wsHeartbeatTimer.unref?.();
  server.on("upgrade", async (request, socket, head) => {
    const reqUrl = new URL(request.url || "/", "http://localhost");
    if (reqUrl.pathname === "/ws/collab") {
      const queryToken = reqUrl.searchParams.get("token") || void 0;
      const headerToken = request.headers.authorization;
      const rawCred = headerToken || (queryToken ? `Bearer ${queryToken}` : void 0);
      try {
        const authCheck = await authenticateBearerCredential(rawCred, {
          governanceStore,
          sessionSigner
        });
        if (!authCheck.ok) {
          socket.write(
            "HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain; charset=utf-8\r\nConnection: close\r\n\r\nUnauthorized\r\n"
          );
          socket.destroy();
          return;
        }
      } catch {
        socket.write(
          "HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain; charset=utf-8\r\nConnection: close\r\n\r\nUnauthorized\r\n"
        );
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else if (reqUrl.pathname === "/ws/deck-live") {
      deckLiveWss.handleUpgrade(request, socket, head, (ws) => {
        deckLiveWss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });
  deckLiveWss.on("connection", async (ws, req) => {
    registerHeartbeat(ws);
    ws.on("error", () => {
      try {
        ws.close(1009, "WebSocket frame error");
      } catch {
      }
    });
    const reqUrl = new URL(req.url || "/ws/deck-live", "http://localhost");
    const sessionId = String(reqUrl.searchParams.get("sessionId") || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
    if (!sessionId) {
      ws.close(4400, "Missing sessionId");
      return;
    }
    if (!deckLiveWsRooms.has(sessionId)) {
      deckLiveWsRooms.set(sessionId, /* @__PURE__ */ new Set());
    }
    deckLiveWsRooms.get(sessionId).add(ws);
    try {
      const found = await getDeckLiveSession(sessionId);
      if (found && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "deck-live:update", session: found }));
      }
    } catch {
    }
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "deck-live:laser") {
          broadcastDeckLiveRoom(
            sessionId,
            { type: "deck-live:laser", points: Array.isArray(msg.points) ? msg.points.slice(-36) : null },
            ws
          );
        }
      } catch {
      }
    });
    ws.on("close", () => {
      const set = deckLiveWsRooms.get(sessionId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) deckLiveWsRooms.delete(sessionId);
      }
    });
  });
  wss.on("connection", async (ws, req) => {
    registerHeartbeat(ws);
    ws.on("error", () => {
      try {
        ws.close(1009, "Payload too large or socket error");
      } catch {
      }
    });
    const reqUrl = new URL(req.url || "/ws/collab", "http://localhost");
    const queryToken = reqUrl.searchParams.get("token") || void 0;
    const headerToken = req.headers.authorization;
    const rawCred = headerToken || (queryToken ? `Bearer ${queryToken}` : void 0);
    const authCheck = await authenticateBearerCredential(rawCred, {
      governanceStore,
      sessionSigner
    });
    if (!authCheck.ok) {
      ws.close(4401, "Unauthorized: valid Firebase ID token or session credential required.");
      return;
    }
    obsTracker.recordWsConnection();
    let activePeer = null;
    ws.on("message", async (raw) => {
      obsTracker.recordWsMessage();
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "room:join" && msg.roomId && msg.clientId) {
          const roomId = String(msg.roomId).slice(0, 128);
          const clientId = String(msg.clientId).slice(0, 64);
          const persistedRoom = await yjsRoomStore.getOrLoadRoom(roomId);
          if (!collabRooms.has(roomId)) {
            const persistedElements = yjsRoomStore.getRoomElements(roomId);
            const persistedComments = yjsRoomStore.getRoomComments(roomId);
            collabRooms.set(roomId, {
              peers: /* @__PURE__ */ new Map(),
              latestElements: persistedElements.length > 0 ? persistedElements : void 0,
              comments: persistedComments.length > 0 ? persistedComments : void 0,
              chatMessages: roomChatHistory.get(roomId) ? [...roomChatHistory.get(roomId)] : [],
              breakoutState: persistedRoom.meta.breakoutState,
              breakoutPages: persistedRoom.meta.breakoutPages,
              timerState: persistedRoom.meta.timerState,
              spotlightFollowers: /* @__PURE__ */ new Set(),
              raisedHands: /* @__PURE__ */ new Map(),
              updatedAt: persistedRoom.meta.updatedAt || Date.now()
            });
          }
          const room2 = collabRooms.get(roomId);
          activePeer = {
            ws,
            clientId,
            uniqueId: msg.uniqueId ? String(msg.uniqueId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) : void 0,
            roomId,
            name: String(msg.name || authCheck.auth.actor || "Guest").slice(0, 60),
            color: String(msg.color || "#6965db").slice(0, 20),
            x: 0,
            y: 0
          };
          room2.peers.set(clientId, activePeer);
          const yjsElements = yjsRoomStore.getRoomElements(roomId);
          const yjsComments = yjsRoomStore.getRoomComments(roomId);
          ws.send(
            JSON.stringify({
              type: "room:init",
              peers: getRoomRoster(room2).filter((p) => p.clientId !== clientId),
              elements: yjsElements.length > 0 ? yjsElements : room2.latestElements || null,
              comments: yjsComments.length > 0 ? yjsComments : room2.comments || null,
              chatMessages: room2.chatMessages,
              yjsUpdate: yjsElements.length > 0 || yjsComments.length > 0 ? yjsRoomStore.encodeSyncStep2(roomId) : void 0,
              yjsStateVector: yjsRoomStore.encodeStateVector(roomId),
              breakoutState: room2.breakoutState || null,
              breakoutPages: room2.breakoutPages || null,
              timerState: room2.timerState || null,
              spotlightPeerId: room2.spotlightPeerId || null,
              followerCount: room2.spotlightFollowers.size,
              raisedHands: Array.from(room2.raisedHands.values())
            })
          );
          broadcastToRoom(
            roomId,
            {
              type: "user:joined",
              peer: {
                clientId: activePeer.clientId,
                uniqueId: activePeer.uniqueId,
                name: activePeer.name,
                color: activePeer.color,
                x: activePeer.x,
                y: activePeer.y
              }
            },
            clientId
          );
          return;
        }
        if (!activePeer) return;
        const room = collabRooms.get(activePeer.roomId);
        if (!room) return;
        if (msg.type === "room:rename") {
          if (typeof msg.name === "string" && msg.name.trim()) {
            activePeer.name = msg.name.trim().slice(0, 60);
          }
          if (typeof msg.uniqueId === "string" && msg.uniqueId.trim()) {
            activePeer.uniqueId = msg.uniqueId.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
          }
          if (typeof msg.color === "string" && /^#[0-9a-fA-F]{6}$/.test(msg.color)) {
            activePeer.color = msg.color;
          }
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "user:updated",
              peer: {
                clientId: activePeer.clientId,
                uniqueId: activePeer.uniqueId,
                name: activePeer.name,
                color: activePeer.color,
                x: activePeer.x,
                y: activePeer.y
              }
            },
            activePeer.clientId
          );
          return;
        }
        if (msg.type === "yjs:sync-step1" && typeof msg.stateVector === "string") {
          const diffUpdate = yjsRoomStore.encodeSyncStep2(activePeer.roomId, msg.stateVector);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: "yjs:sync-step2",
                update: diffUpdate,
                stateVector: yjsRoomStore.encodeStateVector(activePeer.roomId)
              })
            );
          }
        } else if (msg.type === "yjs:update" && typeof msg.update === "string") {
          yjsRoomStore.applyUpdateBase64(activePeer.roomId, msg.update);
          room.latestElements = yjsRoomStore.getRoomElements(activePeer.roomId);
          room.comments = yjsRoomStore.getRoomComments(activePeer.roomId);
          room.updatedAt = Date.now();
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "yjs:update",
              clientId: activePeer.clientId,
              update: msg.update
            },
            activePeer.clientId
          );
        } else if (msg.type === "cursor:moved") {
          activePeer.x = Number(msg.x) || 0;
          activePeer.y = Number(msg.y) || 0;
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "cursor:moved",
              clientId: activePeer.clientId,
              uniqueId: activePeer.uniqueId,
              name: activePeer.name,
              color: activePeer.color,
              x: activePeer.x,
              y: activePeer.y,
              laserPoint: msg.laserPoint || null,
              selectedIds: Array.isArray(msg.selectedIds) ? msg.selectedIds.slice(0, 50) : []
            },
            activePeer.clientId
          );
        } else if (msg.type === "scene:update" && Array.isArray(msg.elements)) {
          const bounded = msg.elements.slice(0, 400);
          room.latestElements = bounded;
          room.updatedAt = Date.now();
          yjsRoomStore.applyElementsSnapshot(activePeer.roomId, bounded);
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "scene:update",
              clientId: activePeer.clientId,
              elements: room.latestElements
            },
            activePeer.clientId
          );
        } else if (msg.type === "facilitation:timer" && msg.timerState) {
          room.timerState = {
            running: Boolean(msg.timerState.running),
            secondsRemaining: Math.max(0, Math.round(Number(msg.timerState.secondsRemaining) || 0)),
            updatedBy: activePeer.name
          };
          const rec = await yjsRoomStore.getOrLoadRoom(activePeer.roomId);
          rec.meta.timerState = room.timerState;
          yjsRoomStore.scheduleSave(activePeer.roomId);
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "facilitation:timer",
              timerState: room.timerState
            },
            activePeer.clientId
          );
        } else if (msg.type === "comment:sync" && Array.isArray(msg.comments)) {
          const prevCount = Array.isArray(room.comments) ? room.comments.length : 0;
          const nextComments = msg.comments.slice(0, 200);
          room.comments = nextComments;
          room.updatedAt = Date.now();
          yjsRoomStore.applyCommentsSnapshot(activePeer.roomId, nextComments);
          if (nextComments.length > prevCount) {
            void governanceStore.dispatchEvent(
              "comment.added",
              { roomId: activePeer.roomId, commentCount: nextComments.length },
              activePeer.name
            );
          }
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "comment:sync",
              clientId: activePeer.clientId,
              comments: room.comments
            },
            activePeer.clientId
          );
        } else if (msg.type === "facilitation:spotlight") {
          room.spotlightPeerId = msg.active ? activePeer.clientId : null;
          if (!msg.active) {
            room.spotlightFollowers.clear();
          } else {
            room.spotlightFollowers.delete(activePeer.clientId);
          }
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "facilitation:spotlight",
              spotlightPeerId: room.spotlightPeerId,
              followerCount: room.spotlightFollowers.size,
              leaderName: msg.active ? activePeer.name : void 0
            },
            activePeer.clientId
          );
        } else if (msg.type === "facilitation:take-lead") {
          room.spotlightPeerId = activePeer.clientId;
          room.spotlightFollowers.delete(activePeer.clientId);
          broadcastToRoom(activePeer.roomId, {
            type: "facilitation:spotlight",
            spotlightPeerId: room.spotlightPeerId,
            followerCount: room.spotlightFollowers.size,
            leaderName: activePeer.name,
            takenOver: true
          });
        } else if (msg.type === "facilitation:follow-state") {
          if (msg.following && room.spotlightPeerId && room.spotlightPeerId !== activePeer.clientId) {
            room.spotlightFollowers.add(activePeer.clientId);
          } else {
            room.spotlightFollowers.delete(activePeer.clientId);
          }
          broadcastToRoom(activePeer.roomId, {
            type: "facilitation:follower-count",
            followerCount: room.spotlightFollowers.size
          });
        } else if (msg.type === "facilitation:summon") {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "facilitation:summon",
              fromClientId: activePeer.clientId,
              fromName: activePeer.name,
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 0,
              zoom: Number(msg.zoom) || 1,
              pageId: typeof msg.pageId === "string" ? msg.pageId : void 0
            },
            activePeer.clientId
          );
        } else if (msg.type === "breakout:state") {
          room.breakoutState = msg.breakoutState || null;
          room.breakoutPages = Array.isArray(msg.breakoutPages) ? msg.breakoutPages.slice(0, 20) : void 0;
          room.updatedAt = Date.now();
          const rec = await yjsRoomStore.getOrLoadRoom(activePeer.roomId);
          rec.meta.breakoutState = room.breakoutState;
          rec.meta.breakoutPages = room.breakoutPages;
          yjsRoomStore.scheduleSave(activePeer.roomId);
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "breakout:state",
              clientId: activePeer.clientId,
              breakoutState: room.breakoutState,
              breakoutPages: room.breakoutPages
            },
            activePeer.clientId
          );
        } else if (msg.type === "breakout:broadcast" && msg.announcement) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "breakout:broadcast",
              clientId: activePeer.clientId,
              announcement: msg.announcement
            },
            activePeer.clientId
          );
        } else if (msg.type === "rtc:caption" && msg.caption) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "rtc:caption",
              clientId: activePeer.clientId,
              caption: msg.caption
            },
            activePeer.clientId
          );
        } else if (msg.type === "facilitation:raise-hand") {
          if (msg.raised) {
            room.raisedHands.set(activePeer.clientId, {
              clientId: activePeer.clientId,
              name: activePeer.name,
              raisedAt: Date.now()
            });
          } else {
            room.raisedHands.delete(activePeer.clientId);
          }
          broadcastToRoom(activePeer.roomId, {
            type: "facilitation:raise-hand",
            raisedHands: Array.from(room.raisedHands.values())
          });
        } else if (msg.type === "facilitation:emote" && msg.emoji) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "facilitation:emote",
              clientId: activePeer.clientId,
              name: activePeer.name,
              emoji: String(msg.emoji).slice(0, 12)
            },
            activePeer.clientId
          );
        } else if (msg.type === "cursor:chat" && msg.text) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "cursor:chat",
              clientId: activePeer.clientId,
              name: activePeer.name,
              text: String(msg.text).slice(0, 140)
            },
            activePeer.clientId
          );
        } else if (msg.type === "chat:typing") {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: "chat:typing",
              clientId: activePeer.clientId,
              name: activePeer.name,
              typing: Boolean(msg.typing)
            },
            activePeer.clientId
          );
        } else if (msg.type === "chat:send" && msg.message) {
          const rawMsg = msg.message;
          const cleanText = String(rawMsg.text || "").trim().slice(0, 2e3);
          const rawUrl = rawMsg.attachment?.url ? String(rawMsg.attachment.url) : "";
          const safeAttachment = rawUrl && rawUrl.length <= 25e4 && /^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(rawUrl) ? {
            name: String(rawMsg.attachment?.name || "Attachment").slice(0, 80),
            url: rawUrl,
            kind: rawMsg.attachment?.kind === "image" ? "image" : "link"
          } : void 0;
          if (!cleanText && !safeAttachment) return;
          const nextMsg = {
            id: String(rawMsg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 80),
            clientId: activePeer.clientId,
            author: activePeer.name,
            authorColor: activePeer.color,
            uniqueId: activePeer.uniqueId,
            text: cleanText,
            createdAt: Date.now(),
            reactions: {},
            attachment: safeAttachment
          };
          const deduped = room.chatMessages.filter((m) => m.id !== nextMsg.id);
          deduped.push(nextMsg);
          room.chatMessages = deduped.slice(-200);
          roomChatHistory.set(activePeer.roomId, room.chatMessages);
          if (roomChatHistory.size > 200) {
            const oldestKey = roomChatHistory.keys().next().value;
            if (oldestKey) roomChatHistory.delete(oldestKey);
          }
          broadcastToRoom(activePeer.roomId, {
            type: "chat:sync",
            chatMessages: room.chatMessages
          });
        } else if (msg.type === "chat:edit" && msg.messageId && typeof msg.text === "string") {
          const cleanText = String(msg.text).trim().slice(0, 2e3);
          if (!cleanText) return;
          const editorPeer = activePeer;
          room.chatMessages = room.chatMessages.map((m) => {
            if (m.id !== msg.messageId) return m;
            const isOwner = m.clientId === editorPeer.clientId || editorPeer.uniqueId && m.uniqueId === editorPeer.uniqueId;
            if (!isOwner) return m;
            return { ...m, text: cleanText, editedAt: Date.now() };
          });
          roomChatHistory.set(editorPeer.roomId, room.chatMessages);
          broadcastToRoom(editorPeer.roomId, {
            type: "chat:sync",
            chatMessages: room.chatMessages
          });
        } else if (msg.type === "chat:delete" && msg.messageId) {
          const deleterPeer = activePeer;
          room.chatMessages = room.chatMessages.filter((m) => {
            if (m.id !== msg.messageId) return true;
            const isOwner = m.clientId === deleterPeer.clientId || deleterPeer.uniqueId && m.uniqueId === deleterPeer.uniqueId;
            return !isOwner;
          });
          roomChatHistory.set(deleterPeer.roomId, room.chatMessages);
          broadcastToRoom(deleterPeer.roomId, {
            type: "chat:sync",
            chatMessages: room.chatMessages
          });
        } else if (msg.type === "chat:react" && msg.messageId && msg.emoji) {
          const em = String(msg.emoji).slice(0, 12);
          const reactorPeer = activePeer;
          room.chatMessages = room.chatMessages.map((m) => {
            if (m.id !== msg.messageId) return m;
            const prev = { ...m.reactions || {} };
            const actor = reactorPeer.name;
            const list = new Set(Array.isArray(prev[em]) ? prev[em] : []);
            if (list.has(actor)) list.delete(actor);
            else list.add(actor);
            if (list.size === 0) delete prev[em];
            else prev[em] = Array.from(list);
            return { ...m, reactions: prev };
          });
          roomChatHistory.set(reactorPeer.roomId, room.chatMessages);
          broadcastToRoom(reactorPeer.roomId, {
            type: "chat:sync",
            chatMessages: room.chatMessages
          });
        } else if (typeof msg.type === "string" && msg.type.startsWith("rtc:")) {
          const payload = {
            type: msg.type,
            fromClientId: activePeer.clientId,
            fromName: activePeer.name,
            targetClientId: msg.targetClientId,
            sdp: msg.sdp,
            candidate: msg.candidate,
            audioMuted: msg.audioMuted,
            screenSharing: msg.screenSharing
          };
          if (msg.targetClientId && room.peers.has(msg.targetClientId)) {
            const target = room.peers.get(msg.targetClientId);
            if (target && target.ws.readyState === WebSocket.OPEN) {
              target.ws.send(JSON.stringify(payload));
            }
          } else {
            broadcastToRoom(activePeer.roomId, payload, activePeer.clientId);
          }
        }
      } catch {
      }
    });
    ws.on("close", () => {
      if (!activePeer) return;
      const room = collabRooms.get(activePeer.roomId);
      if (!room) return;
      room.peers.delete(activePeer.clientId);
      room.raisedHands.delete(activePeer.clientId);
      const removedFollower = room.spotlightFollowers.delete(activePeer.clientId);
      if (room.spotlightPeerId === activePeer.clientId) {
        room.spotlightPeerId = null;
        room.spotlightFollowers.clear();
        broadcastToRoom(activePeer.roomId, {
          type: "facilitation:spotlight",
          spotlightPeerId: null,
          followerCount: 0
        });
      } else if (removedFollower) {
        broadcastToRoom(activePeer.roomId, {
          type: "facilitation:follower-count",
          followerCount: room.spotlightFollowers.size
        });
      }
      broadcastToRoom(activePeer.roomId, {
        type: "user:left",
        clientId: activePeer.clientId,
        raisedHands: Array.from(room.raisedHands.values())
      });
      if (room.peers.size === 0) {
        void yjsRoomStore.flushRoomNow(activePeer.roomId);
        collabRooms.delete(activePeer.roomId);
      }
    });
  });
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Calque Studio full-stack server (HTTP + WS) running on http://localhost:${PORT}`);
  });
  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] Received ${signal}, flushing state and shutting down...`);
    clearInterval(rateLimitCleanupTimer);
    clearInterval(wsHeartbeatTimer);
    const forceTimer = setTimeout(() => process.exit(1), 5e3);
    forceTimer.unref?.();
    try {
      await yjsRoomStore.flushAllRooms();
    } catch (err) {
      console.error("[server] Error flushing Yjs rooms during shutdown:", err);
    }
    for (const client of wss.clients) client.close(1001, "Server restarting");
    for (const client of deckLiveWss.clients) client.close(1001, "Server restarting");
    wss.close();
    deckLiveWss.close();
    server.close(() => {
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    console.error("[server] Unhandled promise rejection:", reason);
  });
}
startServer();
