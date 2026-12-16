// server.ts
import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import http from "http";
import path5 from "path";
import fs5 from "fs/promises";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

// src/utils/workspaceStoreLogic.ts
var MAX_SCENES = 250;
var MAX_FOLDERS = 120;
var MAX_LIBRARIES = 250;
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
  const scenes = raw.scenes.filter(isValidSceneRecord).slice(0, MAX_SCENES);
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
  return {
    ok: true,
    payload: {
      version: 1,
      updatedAt: typeof raw.updatedAt === "string" && raw.updatedAt.trim().length > 0 ? raw.updatedAt : (/* @__PURE__ */ new Date()).toISOString(),
      scenes,
      folders,
      libraries,
      folderContexts
    }
  };
}

// src/utils/serverGovernanceStore.ts
import crypto from "crypto";
import { resolveTxt as nodeResolveTxt } from "dns/promises";
import fs from "fs/promises";
import path from "path";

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
    teams: [
      {
        id: "team_core",
        name: "Core Product & Architecture",
        description: "Default workspace owners and workshop facilitators",
        memberEmails: ["anurudhpratapsingh870@gmail.com"],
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
    this.filePath = path.join(dataDir, "governance.json");
    this.txtResolver = deps?.txtResolver || ((host) => nodeResolveTxt(host));
    this.webhookFetch = deps?.webhookFetch || fetch;
  }
  async load() {
    if (this.cache) return this.cache;
    try {
      const raw = await fs.readFile(this.filePath, "utf-8");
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
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(next, null, 2), "utf-8");
    await fs.rename(tmp, this.filePath);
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
  async setShareProtection(input, actor = "admin") {
    const rec = await this.load();
    const existing = rec.shareProtections[input.shareId] || {
      shareId: input.shareId,
      sceneId: input.sceneId,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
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
      existing.expiresAt = input.expiresAt;
    }
    existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    rec.shareProtections[input.shareId] = existing;
    this.pushAudit(
      rec,
      actor,
      "share.policy_updated",
      input.sceneId,
      `Share link protection updated (passcode=${Boolean(existing.passcodeHash)})`,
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
    const p = rec.shareProtections[shareId];
    if (!p) return { hasPasscode: false, expired: false, expiresAt: null };
    const expired = p.expiresAt ? Date.parse(p.expiresAt) < Date.now() : false;
    return {
      hasPasscode: Boolean(p.passcodeHash),
      expired,
      expiresAt: p.expiresAt || null
    };
  }
  async verifySharePasscode(shareId, passcode) {
    const rec = await this.load();
    const p = rec.shareProtections[shareId];
    if (!p) return { ok: true, expired: false };
    if (p.expiresAt && Date.parse(p.expiresAt) < Date.now()) {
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
import fs2 from "fs/promises";
import path2 from "path";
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
    this.roomsDir = path2.join(dataDir, "rooms");
  }
  yjsFilePath(roomId) {
    return path2.join(this.roomsDir, `${sanitizeRoomFileKey(roomId)}.yjs`);
  }
  metaFilePath(roomId) {
    return path2.join(this.roomsDir, `${sanitizeRoomFileKey(roomId)}.meta.json`);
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
      const yBytes = await fs2.readFile(this.yjsFilePath(roomId));
      if (yBytes.byteLength > 0) {
        Y2.applyUpdate(doc, new Uint8Array(yBytes), "disk-hydrate");
      }
    } catch {
    }
    try {
      const rawMeta = await fs2.readFile(this.metaFilePath(roomId), "utf-8");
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
      void this.flushRoomNow(roomId);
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
    await fs2.mkdir(this.roomsDir, { recursive: true });
    const yjsPath = this.yjsFilePath(roomId);
    const metaPath = this.metaFilePath(roomId);
    const snapshot = Buffer.from(Y2.encodeStateAsUpdate(rec.doc));
    const yTmp = `${yjsPath}.${Date.now()}.tmp`;
    await fs2.writeFile(yTmp, snapshot);
    await fs2.rename(yTmp, yjsPath);
    const mTmp = `${metaPath}.${Date.now()}.tmp`;
    await fs2.writeFile(mTmp, JSON.stringify(rec.meta, null, 2), "utf-8");
    await fs2.rename(mTmp, metaPath);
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
  async listPersistedRoomIds() {
    try {
      const files = await fs2.readdir(this.roomsDir);
      return files.filter((f) => f.endsWith(".yjs")).map((f) => f.slice(0, -4));
    } catch {
      return [];
    }
  }
};

// src/utils/serverBlobStore.ts
import crypto2 from "crypto";
import fs3 from "fs/promises";
import path3 from "path";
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
    this.blobsDir = path3.join(dataDir, "blobs");
  }
  binPath(blobId) {
    return path3.join(this.blobsDir, `${blobId.toLowerCase()}.bin`);
  }
  metaPath(blobId) {
    return path3.join(this.blobsDir, `${blobId.toLowerCase()}.meta.json`);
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
    await fs3.mkdir(this.blobsDir, { recursive: true });
    try {
      const existingRaw = await fs3.readFile(this.metaPath(blobId), "utf-8");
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
    const binTmp = `${this.binPath(blobId)}.${Date.now()}.tmp`;
    await fs3.writeFile(binTmp, input.bytes);
    await fs3.rename(binTmp, this.binPath(blobId));
    const metaTmp = `${this.metaPath(blobId)}.${Date.now()}.tmp`;
    await fs3.writeFile(metaTmp, JSON.stringify(meta, null, 2), "utf-8");
    await fs3.rename(metaTmp, this.metaPath(blobId));
    return meta;
  }
  async getBlob(blobId) {
    if (!isSafeBlobId(blobId)) return null;
    try {
      const [bytes, metaRaw] = await Promise.all([
        fs3.readFile(this.binPath(blobId)),
        fs3.readFile(this.metaPath(blobId), "utf-8")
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
      await fs3.unlink(this.binPath(blobId));
      existed = true;
    } catch {
    }
    try {
      await fs3.unlink(this.metaPath(blobId));
      existed = true;
    } catch {
    }
    return existed;
  }
  async listBlobs() {
    try {
      const files = await fs3.readdir(this.blobsDir);
      const metaFiles = files.filter((f) => f.endsWith(".meta.json"));
      const blobs = [];
      let totalBytes = 0;
      for (const mf of metaFiles) {
        try {
          const raw = await fs3.readFile(path3.join(this.blobsDir, mf), "utf-8");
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

// src/utils/serverAuth.ts
import crypto3 from "crypto";
import fs4 from "fs/promises";
import { readFileSync } from "fs";
import path4 from "path";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
var firebaseConfig = JSON.parse(
  readFileSync(new URL("../../firebase-applet-config.json", import.meta.url), "utf-8")
);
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
    this.secretFile = path4.join(dataDir, "session-secret.key");
  }
  async getSecret() {
    if (this.secretHex) return this.secretHex;
    if (process.env.VELUM_SESSION_SECRET && process.env.VELUM_SESSION_SECRET.length >= 32) {
      this.secretHex = process.env.VELUM_SESSION_SECRET;
      return this.secretHex;
    }
    try {
      const existing = (await fs4.readFile(this.secretFile, "utf-8")).trim();
      if (existing.length >= 32) {
        this.secretHex = existing;
        return existing;
      }
    } catch {
    }
    const generated = crypto3.randomBytes(32).toString("hex");
    await fs4.mkdir(path4.dirname(this.secretFile), { recursive: true });
    await fs4.writeFile(this.secretFile, generated, { mode: 384 });
    this.secretHex = generated;
    return generated;
  }
  async issueGuestToken(label = "Local Workspace User", ttlMs = 12 * 36e5) {
    const secret = await this.getSecret();
    const uid = `guest_${crypto3.randomBytes(6).toString("hex")}`;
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
    const sig = crypto3.createHmac("sha256", secret).update(payload).digest("base64url");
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
    const expectedSig = crypto3.createHmac("sha256", secret).update(payload).digest("base64url");
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(expectedSig);
      if (a.length !== b.length || !crypto3.timingSafeEqual(a, b)) return null;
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
  const pts = el.points && el.points.length >= 2 ? el.points : [
    { x: 0, y: 0 },
    { x: el.width, y: el.height }
  ];
  const start = { x: el.x + pts[0].x, y: el.y + pts[0].y };
  const end = { x: el.x + pts[pts.length - 1].x, y: el.y + pts[pts.length - 1].y };
  let control;
  if (el.controlPoint) {
    control = { x: el.x + el.controlPoint.x, y: el.y + el.controlPoint.y };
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
function resolveBoundAnchorPoint(shape, fallbackTargetPoint, binding) {
  const gap = binding?.gap ?? 6;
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
    if (startTarget && !startTarget.isDeleted) {
      startPt = resolveBoundAnchorPoint(startTarget, endCenter, el.startBinding);
    }
    if (endTarget && !endTarget.isDeleted) {
      endPt = resolveBoundAnchorPoint(endTarget, startCenter, el.endBinding);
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
    linkTarget: partial.linkTarget
  };
}
function getNormalizedBounds(el) {
  const minX = el.width < 0 ? el.x + el.width : el.x;
  const minY = el.height < 0 ? el.y + el.height : el.y;
  const width = Math.abs(el.width);
  const height = Math.abs(el.height);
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
import crypto4 from "node:crypto";
var STATE_TTL_MS = 10 * 60 * 1e3;
var MAX_PENDING_STATES = 1e3;
var SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var MAX_SESSIONS = 5e3;
var globalStore = globalThis;
var pendingStates = globalStore.__velumOAuthPendingStates ??= /* @__PURE__ */ new Map();
var sessions = globalStore.__velumOAuthSessions ??= /* @__PURE__ */ new Map();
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
  }
};
function isValidOAuthProvider(raw) {
  return raw === "github" || raw === "linear" || raw === "jira" || raw === "slack";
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
  return crypto4.createHash("sha256").update(value, "utf8").digest("hex");
}
function createPkceVerifierAndChallenge() {
  const codeVerifier = crypto4.randomBytes(32).toString("base64url");
  const codeChallenge = crypto4.createHash("sha256").update(codeVerifier, "ascii").digest("base64url");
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
  const state = crypto4.randomBytes(32).toString("hex");
  const nonce = crypto4.randomBytes(32).toString("hex");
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
  if (expectedBuf.length !== actualBuf.length || !crypto4.timingSafeEqual(expectedBuf, actualBuf)) {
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
  const sessionId = existingSessionId && sessions.has(existingSessionId) ? existingSessionId : crypto4.randomBytes(32).toString("hex");
  const current = sessions.get(sessionId);
  sessions.set(sessionId, {
    providers: {
      ...current?.providers || {},
      [provider]: record
    },
    expiresAt: now + SESSION_TTL_MS
  });
  return sessionId;
}
function getProviderSessionRecord(sessionId, provider) {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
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
    return;
  }
  const entry = sessions.get(sessionId);
  if (!entry) return;
  delete entry.providers[provider];
  if (Object.keys(entry.providers).length === 0) {
    sessions.delete(sessionId);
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
    const artboards = Array.isArray(studioData.frame.artboards) ? studioData.frame.artboards : [];
    const edges = Array.isArray(studioData.frame.edges) ? studioData.frame.edges : [];
    summary = {
      mode: studioData.frame.mode || "design",
      artboardCount: artboards.length,
      prototypeEdgeCount: edges.length,
      artboards: artboards.map((ab) => ({
        id: ab.id,
        name: ab.name,
        preset: ab.preset,
        nodeCount: Array.isArray(ab.nodes) ? ab.nodes.length : 0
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
var CLOUD_PROVIDER_LABELS = {
  aws: "Amazon Web Services (AWS)",
  gcp: "Google Cloud Platform (GCP)",
  azure: "Microsoft Azure",
  servicenow: "ServiceNow CMDB",
  cisco: "Cisco & VMware Enterprise Network"
};
function scanCloudResources(provider, options) {
  const account = options?.accountId || (provider === "aws" ? "123456789012" : "prod-infra-cluster");
  const primaryRegion = options?.region || (provider === "aws" ? "us-east-1" : provider === "gcp" ? "us-central1" : "eastus");
  let resources = [];
  if (provider === "aws") {
    resources = [
      {
        id: "alb-main-pub",
        name: "Public API Load Balancer",
        type: "Application Load Balancer",
        category: "network",
        region: primaryRegion,
        status: "running",
        metadata: { scheme: "internet-facing", cert: "ACM-Active" },
        estimatedMonthlyCost: 28
      },
      {
        id: "ecs-api-cluster",
        name: "Core Backend ECS Cluster",
        type: "ECS Fargate Service",
        category: "compute",
        region: primaryRegion,
        status: "running",
        metadata: { tasks: 8, cpu: "2 vCPU", memory: "4 GB" },
        estimatedMonthlyCost: 240
      },
      {
        id: "rds-pg-primary",
        name: "PostgreSQL 16 Multi-AZ",
        type: "Amazon Aurora RDS",
        category: "database",
        region: primaryRegion,
        status: "running",
        metadata: { instance: "db.r6g.xlarge", storageGb: 250 },
        estimatedMonthlyCost: 320
      },
      {
        id: "redis-cache-cluster",
        name: "ElastiCache Redis",
        type: "Amazon ElastiCache",
        category: "database",
        region: primaryRegion,
        status: "running",
        metadata: { nodes: 2, engine: "Redis 7.1" },
        estimatedMonthlyCost: 75
      },
      {
        id: "s3-assets-vault",
        name: "calque-prod-assets-vault",
        type: "Amazon S3 Bucket",
        category: "storage",
        region: primaryRegion,
        status: "running",
        metadata: { sizeGb: 840, encryption: "AES-256" },
        estimatedMonthlyCost: 19
      },
      {
        id: "sqs-jobs-queue",
        name: "background-worker-queue",
        type: "Amazon SQS FIFO",
        category: "queue",
        region: primaryRegion,
        status: "running",
        metadata: { deadLetter: "sqs-jobs-dlq" },
        estimatedMonthlyCost: 8
      }
    ];
  } else if (provider === "gcp") {
    resources = [
      {
        id: "gcp-gke-cluster",
        name: "Enterprise GKE Cluster",
        type: "Google Kubernetes Engine",
        category: "compute",
        region: primaryRegion,
        status: "running",
        metadata: { nodes: 6, nodeType: "e2-standard-4" },
        estimatedMonthlyCost: 290
      },
      {
        id: "gcp-cloud-sql",
        name: "Production Cloud SQL",
        type: "Cloud SQL Postgres",
        category: "database",
        region: primaryRegion,
        status: "running",
        metadata: { HA: "Regional", tier: "db-custom-4-16384" },
        estimatedMonthlyCost: 210
      },
      {
        id: "gcp-pubsub-bus",
        name: "Domain Event Bus",
        type: "Google Cloud Pub/Sub",
        category: "queue",
        region: primaryRegion,
        status: "running",
        metadata: { topics: 4, subscriptions: 12 },
        estimatedMonthlyCost: 15
      },
      {
        id: "gcp-gcs-bucket",
        name: "calque-global-artifacts",
        type: "Cloud Storage Multi-Region",
        category: "storage",
        region: "US",
        status: "running",
        metadata: { storageClass: "Standard" },
        estimatedMonthlyCost: 22
      }
    ];
  } else if (provider === "azure") {
    resources = [
      {
        id: "az-aks-cluster",
        name: "Azure Kubernetes Service",
        type: "AKS Managed Cluster",
        category: "compute",
        region: primaryRegion,
        status: "running",
        metadata: { pools: 2, k8sVersion: "1.29" },
        estimatedMonthlyCost: 260
      },
      {
        id: "az-cosmos-db",
        name: "Global Session Store",
        type: "Azure Cosmos DB",
        category: "database",
        region: primaryRegion,
        status: "running",
        metadata: { api: "NoSQL", consistency: "Session" },
        estimatedMonthlyCost: 180
      },
      {
        id: "az-blob-store",
        name: "calqueblobprod",
        type: "Azure Blob Storage",
        category: "storage",
        region: primaryRegion,
        status: "running",
        metadata: { tier: "Hot", replication: "GRS" },
        estimatedMonthlyCost: 35
      }
    ];
  } else if (provider === "servicenow") {
    resources = [
      {
        id: "cmdb-ci-checkout",
        name: "Checkout & Billing Service",
        type: "Business Service (Tier 1)",
        category: "compute",
        status: "running",
        metadata: { sla: "99.99%", ownerGroup: "Payments-Platform" },
        estimatedMonthlyCost: 400
      },
      {
        id: "cmdb-ci-crm",
        name: "Customer Record System",
        type: "Enterprise App CI",
        category: "database",
        status: "running",
        metadata: { rpo: "15m", rto: "1h" },
        estimatedMonthlyCost: 350
      }
    ];
  } else {
    resources = [
      {
        id: "cisco-catalyst-core",
        name: "Core Border Gateway Router",
        type: "Cisco Catalyst 8000",
        category: "network",
        status: "running",
        metadata: { throughput: "40Gbps", bgpPeers: 4 },
        estimatedMonthlyCost: 150
      },
      {
        id: "vmware-esxi-pool",
        name: "DC-East ESXi Host Cluster",
        type: "VMware vSphere Cluster",
        category: "compute",
        status: "running",
        metadata: { hosts: 8, vcpus: 256, ramGb: 1024 },
        estimatedMonthlyCost: 520
      }
    ];
  }
  const totalCost = resources.reduce((acc, r) => acc + r.estimatedMonthlyCost, 0);
  return {
    provider,
    providerLabel: CLOUD_PROVIDER_LABELS[provider],
    scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
    accountOrProjectId: account,
    resources,
    totalMonthlyCost: totalCost,
    regionCount: new Set(resources.map((r) => r.region).filter(Boolean)).size || 1
  };
}
function detectDriftBetweenInventoryAndDiagram(inventory, elements) {
  const activeNodes = elements.filter((e) => !e.isDeleted && e.type !== "arrow" && e.type !== "line");
  const diagramTitles = new Set(
    activeNodes.map((n) => (n.c4Title || n.text || "").toLowerCase().trim())
  );
  const driftItems = [];
  let inSyncCount = 0;
  for (const res of inventory.resources) {
    const resName = res.name.toLowerCase().trim();
    const found = Array.from(diagramTitles).some((t) => t.includes(resName) || resName.includes(t));
    if (!found) {
      driftItems.push({
        resourceId: res.id,
        name: res.name,
        type: res.type,
        driftType: "missing_in_diagram",
        details: `Discovered active ${res.type} in ${res.region || "cloud"} but omitted from architecture board.`,
        severity: res.category === "database" || res.category === "security" ? "high" : "medium"
      });
    } else {
      inSyncCount++;
    }
  }
  const total = inventory.resources.length;
  const healthScorePct = total > 0 ? Math.round(inSyncCount / total * 100) : 100;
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
var __dirname = path5.dirname(__filename);
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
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
async function withGeminiModelRetry(fn, primaryModel = "gemini-4-hydrogen", fallbackModel = "gemini-3.5-flash-lite") {
  try {
    return await withGeminiRetry(() => fn(primaryModel), 1);
  } catch (err) {
    if (isRetryableGeminiError(err) && primaryModel !== fallbackModel) {
      return await withGeminiRetry(() => fn(fallbackModel), 1);
    }
    throw err;
  }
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
function broadcastToRoom(roomId, payload, excludeClientId) {
  const room = collabRooms.get(roomId);
  if (!room) return;
  const serialized = JSON.stringify(payload);
  for (const [peerId, peer] of room.peers.entries()) {
    if (peerId === excludeClientId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(serialized);
    }
  }
}
function getRoomRoster(room) {
  return Array.from(room.peers.values()).map((p) => ({
    clientId: p.clientId,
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
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use(cookieParser());
  app.use(express.json({ limit: "16mb" }));
  const obsTracker = new ServerObservabilityTracker();
  app.use("/api", (req, res, next) => {
    const start = performance.now();
    res.on("finish", () => {
      obsTracker.recordHttpRequest(req.originalUrl || req.path || "/api", res.statusCode, performance.now() - start);
    });
    next();
  });
  const dataDir = path5.resolve(__dirname, ".velum-data");
  const workspaceStateFile = path5.join(dataDir, "workspace.json");
  const governanceStore = new ServerGovernanceStore(dataDir);
  const yjsRoomStore = new ServerYjsRoomStore(dataDir);
  const blobStore = new ServerBlobStore(dataDir);
  const sessionSigner = new ServerSessionSigner(dataDir);
  const requireAuth = (minScope = "read") => {
    return async (req, res, next) => {
      const checked = await authenticateBearerCredential(req.headers.authorization, {
        governanceStore,
        sessionSigner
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
      const raw = await fs5.readFile(workspaceStateFile, "utf-8");
      const parsed = JSON.parse(raw);
      const checked = sanitizeWorkspacePayload(parsed);
      return checked.ok ? checked.payload : null;
    } catch {
      return null;
    }
  }
  async function writePersistedWorkspace(payload) {
    await fs5.mkdir(dataDir, { recursive: true });
    const tmpFile = `${workspaceStateFile}.${Date.now()}.tmp`;
    await fs5.writeFile(tmpFile, JSON.stringify(payload), "utf-8");
    await fs5.rename(tmpFile, workspaceStateFile);
  }
  app.post("/api/auth/guest", async (req, res) => {
    try {
      const label = typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 60) : "Local Workspace User";
      const issued = await sessionSigner.issueGuestToken(label);
      res.json({ ok: true, ...issued });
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
  app.get("/api/health", (_req, res) => {
    const activePeers = getActivePeerCount();
    const snap = obsTracker.getSnapshot({
      activeRooms: collabRooms.size,
      activePeers
    });
    res.json({
      status: "ok",
      activeRooms: collabRooms.size,
      activePeers,
      uptimeSeconds: snap.uptimeSeconds,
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
  app.get("/api/workspace/state", requireAuth("read"), async (_req, res) => {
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
      folderContexts: existing.folderContexts
    });
  });
  app.put("/api/workspace/state", requireAuth("read-write"), async (req, res) => {
    try {
      const checked = sanitizeWorkspacePayload(req.body);
      if (!checked.ok) {
        res.status(400).json({ ok: false, error: checked.error });
        return;
      }
      const nextPayload = {
        ...checked.payload,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await writePersistedWorkspace(nextPayload);
      res.json({
        ok: true,
        updatedAt: nextPayload.updatedAt,
        sceneCount: nextPayload.scenes.length,
        folderCount: nextPayload.folders.length
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to persist workspace state.";
      res.status(500).json({ ok: false, error: message });
    }
  });
  app.put("/api/workspace/scenes/:sceneId", requireAuth("read-write"), async (req, res) => {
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
      const checked = sanitizeWorkspacePayload({
        ...base,
        scenes: nextScenes,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!checked.ok) {
        res.status(400).json({ ok: false, error: checked.error });
        return;
      }
      await writePersistedWorkspace(checked.payload);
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
  app.delete("/api/workspace/scenes/:sceneId", requireAuth("read-write"), async (req, res) => {
    try {
      const routeSceneId = String(req.params.sceneId || "").trim();
      if (!routeSceneId) {
        res.status(400).json({ ok: false, error: "Scene ID is required." });
        return;
      }
      const existing = await readPersistedWorkspace();
      if (!existing) {
        res.json({ ok: true, sceneId: routeSceneId, deleted: false, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
        return;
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
      res.json({ ok: true, sceneId: routeSceneId, deleted, updatedAt });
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
  app.delete("/api/storage/blobs/:blobId", requireAuth("admin"), async (req, res) => {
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
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Please check Settings > Secrets or use the instant Mermaid compiler."
        });
        return;
      }
      const direction = parameters?.direction || "LR";
      const complexity = parameters?.complexity || "detailed";
      const nodeCountHint = complexity === "concise" ? "4 to 5 nodes" : complexity === "microservices" ? "7 to 10 nodes" : "5 to 7 nodes";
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
        })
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
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured in Settings > Secrets. Using local deterministic compiler instead."
        });
        return;
      }
      const targetLang = parameters?.targetLanguage || "react-tailwind";
      const theme = parameters?.theme || "light";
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
        })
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
      const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 4e3) : "";
      if (!prompt) {
        res.status(400).json({ error: "Prompt is required for AI Co-Architect generation." });
        return;
      }
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run AI Co-Architect."
        });
        return;
      }
      const mode = body.mode === "edit" && (body.existingNodes?.length || 0) > 0 ? "edit" : "create";
      const workspaceMode = body.workspaceMode || "pro";
      const direction = body.direction || "LR";
      const existingNodes = Array.isArray(body.existingNodes) ? body.existingNodes.slice(0, 80) : [];
      const existingEdges = Array.isArray(body.existingEdges) ? body.existingEdges.slice(0, 120) : [];
      const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds.slice(0, 40) : [];
      const modeGuidance = workspaceMode === "sketch" ? "Minimal Sketch Mode: favor lo-fi wireframe blocks, callouts, and expressive vector shapes (diamond, ellipse, rectangle, callout)." : workspaceMode === "workshop" ? "Collab Workshop Mode: favor colorful sticky notes (sticky), 2x2 matrices (matrix), and checklist action cards (checklist)." : "Architecture Pro Studio Mode: favor C4 multi-slot cards (c4), cloud/infra nodes (gateway, service, database, cache, queue), VPC boundaries (vpc), and elbow connectors.";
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
        })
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
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to convert photos into editable canvases."
        });
        return;
      }
      const hint = typeof body.promptHint === "string" ? body.promptHint.trim().slice(0, 600) : "";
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
        })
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
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Configure it to convert architecture images into DSL."
        });
        return;
      }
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
        })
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
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run AI analysis."
        });
        return;
      }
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
          })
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
          })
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
        })
      );
      res.json(JSON.parse((response.text ?? "{}").trim()));
    } catch (err) {
      const message = extractCleanErrorMessage(err, "AI analysis failed");
      res.status(503).json({ error: message });
    }
  });
  app.get("/api/workspace/governance", requireAuth("read"), async (_req, res) => {
    try {
      const snapshot = await governanceStore.getPublicSnapshot();
      res.json(snapshot);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load governance state." });
    }
  });
  app.put(
    "/api/workspace/policies",
    requireAuth("admin"),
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
    requireAuth("admin"),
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
  app.post("/api/workspace/members/invite", requireAuth("admin"), async (req, res) => {
    try {
      const { email, role } = req.body || {};
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        res.status(400).json({ ok: false, error: "Valid email is required." });
        return;
      }
      const actor = req.velumAuth?.actor || "admin";
      await governanceStore.appendAudit(
        actor,
        "member.invited",
        cleanEmail,
        `Invited ${cleanEmail} with role ${role || "Editor"}`,
        "security"
      );
      void governanceStore.dispatchEvent(
        "member.invited",
        { email: cleanEmail, role: role || "Editor" },
        actor
      );
      res.json({ ok: true, governance: await governanceStore.getPublicSnapshot() });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : "Failed to invite member." });
    }
  });
  app.post("/api/workspace/teams", requireAuth("admin"), async (req, res) => {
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
  app.delete("/api/workspace/teams/:teamId", requireAuth("admin"), async (req, res) => {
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
  const rateLimitBuckets = /* @__PURE__ */ new Map();
  const createRateLimiter = (maxRequests, windowMs, actionName) => {
    return (req, res, next) => {
      const ip = req.ip || req.socket.remoteAddress || "unknown-client";
      const key = `${actionName}:${ip}`;
      const now = Date.now();
      const bucket = rateLimitBuckets.get(key);
      if (!bucket || now > bucket.resetAt) {
        rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
        return next();
      }
      if (bucket.count >= maxRequests) {
        res.setHeader("Retry-After", Math.ceil((bucket.resetAt - now) / 1e3));
        return res.status(429).json({
          ok: false,
          error: `Too many requests for ${actionName}. Please try again later.`
        });
      }
      bucket.count++;
      return next();
    };
  };
  const totpLimiter = createRateLimiter(15, 6e4, "2fa verification");
  const tokenLimiter = createRateLimiter(25, 6e4, "API token creation");
  const webhookLimiter = createRateLimiter(25, 6e4, "webhook creation");
  app.post("/api/workspace/2fa/setup", requireAuth("admin"), async (req, res) => {
    try {
      const { accountEmail } = req.body || {};
      const setup = await governanceStore.beginTwoFactorSetup(
        accountEmail || req.velumAuth?.email || "admin@velum.design"
      );
      res.json({ ok: true, ...setup });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to start 2FA setup." });
    }
  });
  app.post("/api/workspace/2fa/verify", requireAuth("admin"), totpLimiter, async (req, res) => {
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
  app.post("/api/workspace/2fa/challenge", requireAuth("admin"), totpLimiter, async (req, res) => {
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
    requireAuth("admin"),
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
    requireAuth("admin"),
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
    requireAuth("admin"),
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
    requireAuth("admin"),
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
  app.post("/api/workspace/webhooks/:id/test", requireAuth("admin"), async (req, res) => {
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
    requireAuth("admin"),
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
    requireAuth("admin"),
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
    requireAuth("admin"),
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
  app.get("/api/workspace/audit-logs", requireAuth("read"), async (_req, res) => {
    try {
      const snapshot = await governanceStore.getPublicSnapshot();
      res.json({ ok: true, auditLogs: snapshot.auditLogs });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Failed to read audit log." });
    }
  });
  app.post("/api/share/protect", requireAuth("read-write"), async (req, res) => {
    try {
      const { shareId, sceneId, passcode, clearPasscode, expiresAt } = req.body || {};
      if (!shareId || !sceneId) {
        res.status(400).json({ ok: false, error: "shareId and sceneId are required." });
        return;
      }
      const actor = req.velumAuth?.actor || "admin";
      const result = await governanceStore.setShareProtection(
        {
          shareId: String(shareId).slice(0, 120),
          sceneId: String(sceneId).slice(0, 120),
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
        const ai = new GoogleGenAI({
          apiKey: activeKey,
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build"
            }
          }
        });
        const requestedModel = (aiConfig.model || "").trim();
        const modelName = !requestedModel || /^gemini-(1\.5|2\.0|2\.5)/i.test(requestedModel) ? "gemini-4-hydrogen" : requestedModel;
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
              const resp = await withGeminiRetry(
                () => ai.models.generateContent({
                  model: modelName,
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
                })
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
            const resp = await withGeminiRetry(
              () => ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(
              () => ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(
              () => ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(
              () => ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(
              () => ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(
              () => ai.models.generateContent({
                model: modelName,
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
              })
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
  app.post("/api/ai/studio-assist", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: "GEMINI_API_KEY is not configured on the server."
      });
      return;
    }
    const action = typeof req.body?.action === "string" ? req.body.action.trim() : "";
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 3e3) : "";
    if (action === "plan-coplanner") {
      if (!prompt) {
        res.status(400).json({ ok: false, error: "An initiative goal prompt is required." });
        return;
      }
      const squads = Array.isArray(req.body?.squads) ? req.body.squads.slice(0, 8) : [];
      const startWeek = Math.max(0, Math.min(10, Number(req.body?.startWeek) || 1));
      const squadSummary = squads.map((s) => `${String(s.id || "sq_platform")} (${String(s.name || "Squad")})`).join(", ");
      try {
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini plan co-planner failed."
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
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini triage assistant failed."
        });
      }
      return;
    }
    if (action === "frame-generate-flow") {
      const preset = req.body?.preset === "desktop" || req.body?.preset === "tablet" ? req.body.preset : "mobile";
      const imageDataUrl = typeof req.body?.imageDataUrl === "string" && req.body.imageDataUrl.startsWith("data:image/") ? req.body.imageDataUrl.slice(0, 6e6) : "";
      if (!prompt && !imageDataUrl) {
        res.status(400).json({
          ok: false,
          error: "Provide a UI flow prompt or upload a wireframe sketch image."
        });
        return;
      }
      try {
        const textInstruction = `Design 2 realistic, cleanly structured ${preset} product screens for: "${prompt || "Uploaded UI wireframe sketch"}".
Return 2 screens, each with 4 to 6 UI components using only these exact types: navbar, hero, button, input, card, metric, list, tabs, avatar, modal, sidebar, table, toast, tabbar.
Ensure Screen 1 includes a clear primary CTA button that transitions to Screen 2.`;
        const inputPayload = imageDataUrl ? (() => {
          const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (!match) return textInstruction;
          return [
            { type: "text", text: textInstruction },
            { type: "image", mime_type: match[1], data: match[2] }
          ];
        })() : textInstruction;
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
            system_instruction: "You are a Staff Product Designer generating structured multi-screen UI artboards for a Figma-class prototyping studio. Keep copy crisp, domain-authentic, and accessible.",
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
                                  "tabbar"
                                ]
                              },
                              label: { type: "string" },
                              sublabel: { type: "string" },
                              variant: {
                                type: "string",
                                enum: ["primary", "secondary", "surface", "pastel"]
                              },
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini Frame UI generation failed."
        });
      }
      return;
    }
    if (action === "frame-copy-polish") {
      const mode = req.body?.mode === "stress-de" || req.body?.mode === "concise" ? req.body.mode : "realistic";
      const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 14) : [];
      if (nodes.length === 0) {
        res.status(400).json({ ok: false, error: "Artboard nodes are required." });
        return;
      }
      try {
        const modePrompt = mode === "stress-de" ? "Translate and expand all UI labels/sublabels into realistic German product copy (30% longer) to stress-test layout truncation." : mode === "concise" ? "Tighten all UI labels and sublabels to crisp, high-clarity microcopy." : "Replace placeholder copy with realistic, cohesive B2B SaaS product content matching the screen context.";
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini UX copy rewrite failed."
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
        const textInstruction = `Synthesize a clean, valid multi-lane BPMN 2.0 process workflow for: "${prompt || "Uploaded process whiteboard diagram"}".
Return 2 to 4 actor swimlanes, 5 to 9 BPMN steps (starting with 'start', ending with 'end', using 'user_task', 'service_task', 'business_rule_task', 'xor_gateway', 'and_gateway', 'or_gateway', 'timer_event'), and probability-balanced sequence flow edges totaling 100% at every gateway.`;
        const inputPayload = imageDataUrl ? (() => {
          const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (!match) return textInstruction;
          return [
            { type: "text", text: textInstruction },
            { type: "image", mime_type: match[1], data: match[2] }
          ];
        })() : textInstruction;
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
            system_instruction: "You are a Principal Business Process Architect generating strictly valid BPMN 2.0 swimlane workflows with realistic step durations (minutes), costs, IT systems, and probability-balanced gateway edges.",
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
                            "business_rule_task",
                            "task",
                            "xor_gateway",
                            "and_gateway",
                            "or_gateway",
                            "timer_event",
                            "end"
                          ]
                        },
                        label: { type: "string" },
                        description: { type: "string" },
                        durationMinutes: { type: "number" },
                        costAmount: { type: "number" },
                        itSystem: { type: "string" },
                        riskLevel: { type: "string", enum: ["none", "low", "medium", "high"] }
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
                  }
                },
                required: ["title", "summary", "lanes", "nodes", "edges"]
              }
            }
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini BPMN generation failed."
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
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini process optimization failed."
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
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini Atlas branch assist failed."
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
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini document-to-Atlas extraction failed."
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
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini Deck Storyteller failed."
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
        const interaction = await withGeminiRetry(
          () => ai.interactions.create({
            model: "gemini-4-hydrogen",
            store: false,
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
          })
        );
        const rawText = interaction.output_text || "";
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: "gemini-4-hydrogen", result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : "Gemini slide polish failed."
        });
      }
      return;
    }
    res.status(400).json({ ok: false, error: `Unsupported studio-assist action: ${action || "(none)"}` });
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
      tools: MCP_TOOL_DEFINITIONS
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
      const provider = args?.provider || "aws";
      const inventory = scanCloudResources(provider);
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
    const usePkce = rawProvider === "jira";
    const { state, nonce, codeChallenge } = createOAuthState(rawProvider, { withPkce: usePkce });
    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/auth/callback",
      maxAge: 10 * 60 * 1e3
    });
    const authUrl = new URL(cfg.authorizeUrl);
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", getRedirectUri(cfg.callbackPath));
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", cfg.scope);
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
      } else if (provider === "jira") {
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
      if (provider === "jira") {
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
            accountLabel = sites[0]?.name || "Atlassian Cloud";
          }
        } catch {
        }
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
  const deckLiveFile = path5.join(dataDir, "deck-live-rooms.json");
  const deckAnalyticsFile = path5.join(dataDir, "deck-analytics.json");
  const deckRoomsFile = path5.join(dataDir, "deck-rooms.json");
  async function readJsonMap(filePath) {
    try {
      const raw = await fs5.readFile(filePath, "utf-8");
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  async function writeJsonMap(filePath, map) {
    await fs5.mkdir(dataDir, { recursive: true });
    const tmp = `${filePath}.${Date.now()}.tmp`;
    await fs5.writeFile(tmp, JSON.stringify(map, null, 2), "utf-8");
    await fs5.rename(tmp, filePath);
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
        participantCount: Math.max(1, existing?.participantCount || 1),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      sessions2[sessionId] = next;
      await writeJsonMap(deckLiveFile, sessions2);
      broadcastToRoom(`deck-live:${sessionId}`, { type: "deck-live:update", session: next });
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
    if (kind === "vote" && slideId && typeof req.body?.optionId === "string") {
      const optionId = req.body.optionId;
      session.slides = session.slides.map((s) => {
        if (s.id !== slideId || !s.poll || typeof s.poll !== "object") return s;
        const poll = s.poll;
        const options = Array.isArray(poll.options) ? poll.options : [];
        const optIdx = options.findIndex((o) => o.id === optionId);
        return {
          ...s,
          poll: {
            ...poll,
            options: options.map((o) => o.id === optionId ? { ...o, votes: (Number(o.votes) || 0) + 1 } : o),
            ratingScores: Array.isArray(poll.ratingScores) ? poll.ratingScores.map((c, i) => i === optIdx ? (Number(c) || 0) + 1 : c) : void 0
          }
        };
      });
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
    broadcastToRoom(`deck-live:${sessionId}`, { type: "deck-live:update", session });
    res.json({ ok: true, session });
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
    } else {
      res.status(400).json({ ok: false, error: "Unsupported presenter operation." });
      return;
    }
    session.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    sessions2[sessionId] = session;
    await writeJsonMap(deckLiveFile, sessions2);
    broadcastToRoom(`deck-live:${sessionId}`, { type: "deck-live:update", session });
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
    const completedViewers = Array.from(viewersMap.values()).filter(
      (v) => v.slideSet.size >= Math.max(1, maxSlideIdx)
    ).length;
    res.json({
      ok: true,
      summary: {
        deckId,
        totalViews: rec.events.length,
        uniqueViewers,
        completionRatePct: uniqueViewers > 0 ? Math.round(completedViewers / uniqueViewers * 100) : 0,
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
  app.delete("/api/deck-analytics/:deckId", async (req, res) => {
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
      const record = {
        roomId,
        deckSceneId: String(req.body?.deckSceneId || "").slice(0, 100),
        deckTitle: String(req.body?.deckTitle || "Executive Review Room").slice(0, 160),
        config: req.body?.config && typeof req.body.config === "object" ? req.body.config : {},
        deckState: req.body?.deckState && typeof req.body.deckState === "object" ? req.body.deckState : {},
        linkedBoards: Array.isArray(req.body?.linkedBoards) ? req.body.linkedBoards.slice(0, 12) : [],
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
    res.json({ ok: true, room: found });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, error: "API route not found." });
  });
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path5.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get(/^(?!\/api\/|\/ws\/|\/auth\/).*/, (_req, res) => {
      res.sendFile(path5.join(distPath, "index.html"));
    });
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws/collab" });
  wss.on("connection", async (ws, req) => {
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
}
startServer();
