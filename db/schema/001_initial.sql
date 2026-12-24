-- Calque (velumpro) — Production Multi-Tenant PostgreSQL 16+ Schema (001_initial.sql)
-- Strict tenant isolation via org_id + workspace_id composite indexes and Row-Level Security (RLS).
-- Set transaction context before querying tenant tables:
--   SELECT set_config('app.current_org_id', '<org-uuid>', true);

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. Identity, Organizations & Workspaces
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organizations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  plan_tier       TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'pro', 'team', 'enterprise')),
  require_mfa     BOOLEAN NOT NULL DEFAULT FALSE,
  sso_enforced    BOOLEAN NOT NULL DEFAULT FALSE,
  sso_domain      TEXT,
  ai_monthly_cap  INTEGER NOT NULL DEFAULT 100000,
  storage_cap_mb  INTEGER NOT NULL DEFAULT 512,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email             TEXT NOT NULL UNIQUE,
  display_name      TEXT NOT NULL,
  password_hash     TEXT, -- Argon2id hash (nullable for SSO/OAuth-only accounts)
  email_verified_at TIMESTAMPTZ,
  avatar_url        TEXT,
  totp_secret_enc   TEXT, -- AES-256-GCM encrypted (server/security/crypto.ts)
  totp_enabled      BOOLEAN NOT NULL DEFAULT FALSE,
  recovery_hashes   TEXT[] NOT NULL DEFAULT '{}',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS workspaces (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  slug            TEXT NOT NULL,
  name            TEXT NOT NULL,
  visibility      TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'org')),
  settings_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_workspaces_org ON workspaces (org_id);

CREATE TABLE IF NOT EXISTS memberships (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id    UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'commenter', 'viewer')),
  invited_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  accepted_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, workspace_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_memberships_org_user ON memberships (org_id, user_id);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash         TEXT NOT NULL UNIQUE,
  refresh_family_id  UUID NOT NULL,
  user_agent         TEXT,
  ip_address         INET,
  expires_at         TIMESTAMPTZ NOT NULL,
  revoked_at         TIMESTAMPTZ,
  last_seen_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions (user_id) WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------------------
-- 2. Folders, Files, Versions, Comments & Share Links
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS folders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  parent_folder_id UUID REFERENCES folders(id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  context_notes    TEXT NOT NULL DEFAULT '',
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_folders_tenant ON folders (org_id, workspace_id, parent_folder_id);

CREATE TABLE IF NOT EXISTS files (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id        UUID REFERENCES folders(id) ON DELETE SET NULL,
  app_type         TEXT NOT NULL CHECK (app_type IN ('sketch', 'workshop', 'architect', 'plan', 'frame', 'flow', 'atlas', 'deck')),
  title            TEXT NOT NULL,
  visibility       TEXT NOT NULL DEFAULT 'workspace' CHECK (visibility IN ('private', 'workspace', 'public')),
  is_starred       BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived      BOOLEAN NOT NULL DEFAULT FALSE,
  document_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
  yjs_state_key    TEXT, -- Object storage key for compacted CRDT snapshot
  version          INTEGER NOT NULL DEFAULT 1,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_files_tenant_updated ON files (org_id, workspace_id, updated_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS file_versions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_id          UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  version_number   INTEGER NOT NULL,
  label            TEXT,
  snapshot_key     TEXT NOT NULL, -- Object storage key (orgs/{orgId}/snapshots/...)
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (file_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_file_versions_tenant ON file_versions (org_id, workspace_id, file_id);

CREATE TABLE IF NOT EXISTS comments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_id          UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  parent_id        UUID REFERENCES comments(id) ON DELETE CASCADE,
  author_id        UUID REFERENCES users(id) ON DELETE SET NULL,
  anchor_json      JSONB,
  body             TEXT NOT NULL,
  resolved_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_comments_file ON comments (org_id, file_id, created_at);

CREATE TABLE IF NOT EXISTS share_links (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_id          UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  token_hash       TEXT NOT NULL UNIQUE,
  permission       TEXT NOT NULL CHECK (permission IN ('view', 'comment', 'edit')),
  passcode_hash    TEXT,
  expires_at       TIMESTAMPTZ,
  max_views        INTEGER,
  view_count       INTEGER NOT NULL DEFAULT 0,
  revoked_at       TIMESTAMPTZ,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_share_links_tenant ON share_links (org_id, file_id) WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------------------
-- 3. AI Sessions, Usage Ledger, OAuth Connections, API Keys & Webhooks
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_sessions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_id          UUID REFERENCES files(id) ON DELETE SET NULL,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  workflow         TEXT NOT NULL,
  messages_json    JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_sessions_tenant ON ai_sessions (org_id, workspace_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS ai_usage_ledger (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id          UUID REFERENCES users(id) ON DELETE SET NULL,
  provider         TEXT NOT NULL,
  model            TEXT NOT NULL,
  input_tokens     INTEGER NOT NULL DEFAULT 0,
  output_tokens    INTEGER NOT NULL DEFAULT 0,
  cost_micro_usd   BIGINT NOT NULL DEFAULT 0,
  request_id       TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_usage_org_month ON ai_usage_ledger (org_id, created_at DESC);

CREATE TABLE IF NOT EXISTS oauth_connections (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID REFERENCES users(id) ON DELETE SET NULL,
  provider          TEXT NOT NULL CHECK (provider IN ('github', 'linear', 'jira', 'slack', 'google')),
  access_token_enc  TEXT NOT NULL, -- AES-256-GCM encrypted
  refresh_token_enc TEXT,          -- AES-256-GCM encrypted
  scopes            TEXT[] NOT NULL DEFAULT '{}',
  expires_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, workspace_id, provider)
);

CREATE TABLE IF NOT EXISTS api_keys (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  key_prefix       TEXT NOT NULL, -- e.g. cq_live_ab12
  key_hash         TEXT NOT NULL UNIQUE, -- SHA-256
  scopes           TEXT[] NOT NULL DEFAULT '{}',
  expires_at       TIMESTAMPTZ,
  last_used_at     TIMESTAMPTZ,
  revoked_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_api_keys_org ON api_keys (org_id) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS webhooks (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  url              TEXT NOT NULL,
  events           TEXT[] NOT NULL DEFAULT '{}',
  secret_enc       TEXT NOT NULL, -- AES-256-GCM encrypted HMAC signing secret
  enabled          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  webhook_id       UUID NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event_type       TEXT NOT NULL,
  attempt          INTEGER NOT NULL DEFAULT 1,
  http_status      INTEGER,
  latency_ms       INTEGER,
  error_message    TEXT,
  delivered_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_hook ON webhook_deliveries (webhook_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. Billing Subscriptions & Immutable Audit Logs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                   UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  stripe_customer_id       TEXT UNIQUE,
  stripe_subscription_id   TEXT UNIQUE,
  plan_tier                TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'pro', 'team', 'enterprise')),
  status                   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('trialing', 'active', 'past_due', 'canceled', 'incomplete')),
  seats                    INTEGER NOT NULL DEFAULT 1,
  current_period_end       TIMESTAMPTZ,
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  event_id      TEXT PRIMARY KEY,
  event_type    TEXT NOT NULL,
  processed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id     UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  actor_user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_kind       TEXT NOT NULL CHECK (actor_kind IN ('user', 'api_key', 'system', 'share_link')),
  action           TEXT NOT NULL,
  resource_type    TEXT NOT NULL,
  resource_id      TEXT,
  ip_address       INET,
  user_agent       TEXT,
  request_id       TEXT,
  metadata_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created ON audit_logs (org_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 5. Row-Level Security (RLS) Tenant Isolation Defense-in-Depth
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'workspaces', 'memberships', 'folders', 'files', 'file_versions',
    'comments', 'share_links', 'ai_sessions', 'ai_usage_ledger',
    'oauth_connections', 'api_keys', 'webhooks', 'webhook_deliveries',
    'subscriptions', 'audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I;',
      tbl || '_tenant_isolation',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (org_id = current_setting(''app.current_org_id'', true)::uuid) WITH CHECK (org_id = current_setting(''app.current_org_id'', true)::uuid);',
      tbl || '_tenant_isolation',
      tbl
    );
  END LOOP;
END $$;
