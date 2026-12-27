-- =============================================================================
-- Calque Trace+ & Huddle+ Schema Extension (`002_trace_and_huddle.sql`)
-- Extends `001_initial.sql` with 14 multi-tenant tables + RLS isolation for:
--   - Durable Yjs CRDT snapshots & incremental updates
--   - Collections, immutable versions, and paid share passes
--   - Trace+ private/org shape libraries & AI generation logs
--   - Huddle+ persistent sessions, breakouts, anti-double-vote ballots, polls,
--     async Talktracks, and bi-directional external action items
-- =============================================================================

-- 1. Compacted Yjs CRDT snapshots
CREATE TABLE IF NOT EXISTS yjs_snapshots (
  room_id        TEXT PRIMARY KEY,
  org_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  app_id         TEXT NOT NULL CHECK (app_id IN ('schema', 'sketch', 'workshop', 'frame', 'flow', 'atlas', 'deck', 'plan', 'hq')),
  state_bytea    BYTEA NOT NULL,
  seq            BIGINT NOT NULL DEFAULT 0,
  e2ee_enabled   BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_yjs_snapshots_org_app ON yjs_snapshots (org_id, app_id, updated_at DESC);

-- 2. Append-only Yjs CRDT delta updates
CREATE TABLE IF NOT EXISTS yjs_updates (
  id             BIGSERIAL PRIMARY KEY,
  room_id        TEXT NOT NULL REFERENCES yjs_snapshots(room_id) ON DELETE CASCADE,
  org_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  seq            BIGINT NOT NULL,
  update_bytea   BYTEA NOT NULL,
  actor_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_yjs_updates_room_seq ON yjs_updates (room_id, seq);

-- 3. Named board collections (Trace+ / Huddle+)
CREATE TABLE IF NOT EXISTS board_collections (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workspace_id   UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  app_id         TEXT NOT NULL,
  name           TEXT NOT NULL,
  icon           TEXT,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  is_private     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_board_collections_org_app ON board_collections (org_id, app_id, sort_order);

-- 4. Immutable named board versions
CREATE TABLE IF NOT EXISTS board_versions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  file_id        TEXT NOT NULL,
  rev            INTEGER NOT NULL,
  label          TEXT NOT NULL,
  snapshot_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
  element_count  INTEGER NOT NULL DEFAULT 0,
  author_id      UUID REFERENCES users(id) ON DELETE SET NULL,
  author_label   TEXT NOT NULL DEFAULT 'User',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, file_id, rev)
);
CREATE INDEX IF NOT EXISTS idx_board_versions_file ON board_versions (org_id, file_id, rev DESC);

-- 5. Paid Share Passes (password, domain allowlist, expiry, max uses)
CREATE TABLE IF NOT EXISTS share_passes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  file_id          TEXT NOT NULL,
  token_hash       TEXT NOT NULL UNIQUE,
  token_prefix     TEXT NOT NULL,
  role             TEXT NOT NULL CHECK (role IN ('viewer', 'commenter', 'editor')),
  password_hash    TEXT,
  allowed_domains  TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  expires_at       TIMESTAMPTZ,
  max_uses         INTEGER,
  uses_count       INTEGER NOT NULL DEFAULT 0,
  revoked_at       TIMESTAMPTZ,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_share_passes_file ON share_passes (org_id, file_id);

-- 6. Trace+ private/team/public reusable shape & wireframe libraries
CREATE TABLE IF NOT EXISTS trace_libraries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  scope           TEXT NOT NULL CHECK (scope IN ('personal', 'team', 'public')),
  name            TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  items_jsonb     JSONB NOT NULL DEFAULT '[]'::jsonb,
  installs_count  INTEGER NOT NULL DEFAULT 0,
  created_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trace_libraries_org_scope ON trace_libraries (org_id, scope);

-- 7. Trace+ AI generation audit/history
CREATE TABLE IF NOT EXISTS trace_generations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  file_id         TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('vector', 'react', 'mermaid', 'dsl', 'beautify')),
  input_ref       TEXT,
  output_text     TEXT NOT NULL,
  provider        TEXT NOT NULL DEFAULT 'deterministic',
  tokens_used     INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trace_generations_file ON trace_generations (org_id, file_id, created_at DESC);

-- 8. Huddle+ persistent facilitation sessions
CREATE TABLE IF NOT EXISTS huddle_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  file_id         TEXT NOT NULL,
  host_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  template_id     TEXT,
  title           TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  private_mode    BOOLEAN NOT NULL DEFAULT FALSE,
  timer_ends_at   TIMESTAMPTZ,
  timer_seconds   INTEGER NOT NULL DEFAULT 300,
  agenda_jsonb    JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at        TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_huddle_sessions_file ON huddle_sessions (org_id, file_id, started_at DESC);

-- 9. Huddle+ breakout rooms
CREATE TABLE IF NOT EXISTS huddle_breakouts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  session_id       UUID NOT NULL REFERENCES huddle_sessions(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  target_scene_id  TEXT NOT NULL,
  participant_ids  TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  status           TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closing', 'closed')),
  ends_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_huddle_breakouts_session ON huddle_breakouts (session_id);

-- 10. Huddle+ dot-voting rounds
CREATE TABLE IF NOT EXISTS huddle_votes (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  session_id          UUID NOT NULL REFERENCES huddle_sessions(id) ON DELETE CASCADE,
  round_num           INTEGER NOT NULL DEFAULT 1,
  title               TEXT NOT NULL,
  max_votes_per_user  INTEGER NOT NULL DEFAULT 3 CHECK (max_votes_per_user BETWEEN 1 AND 50),
  anonymous           BOOLEAN NOT NULL DEFAULT TRUE,
  status              TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'revealed', 'closed')),
  closes_at           TIMESTAMPTZ,
  tallies_jsonb       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_huddle_votes_session ON huddle_votes (session_id, round_num DESC);

-- 11. Huddle+ individual ballots (PK prevents duplicate vote per target)
CREATE TABLE IF NOT EXISTS huddle_vote_ballots (
  vote_id            UUID NOT NULL REFERENCES huddle_votes(id) ON DELETE CASCADE,
  org_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  voter_key          TEXT NOT NULL,
  target_element_id  TEXT NOT NULL,
  weight             INTEGER NOT NULL DEFAULT 1 CHECK (weight BETWEEN 1 AND 10),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (vote_id, voter_key, target_element_id)
);

-- 12. Huddle+ live polls & alignment scales
CREATE TABLE IF NOT EXISTS huddle_polls (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  session_id      UUID NOT NULL REFERENCES huddle_sessions(id) ON DELETE CASCADE,
  question        TEXT NOT NULL,
  options_jsonb   JSONB NOT NULL DEFAULT '[]'::jsonb,
  allow_multiple  BOOLEAN NOT NULL DEFAULT FALSE,
  anonymous       BOOLEAN NOT NULL DEFAULT TRUE,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  responses_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_huddle_polls_session ON huddle_polls (session_id);

-- 13. Async Talktrack recordings (audio/video + frame markers + transcript)
CREATE TABLE IF NOT EXISTS talktracks (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  file_id             TEXT NOT NULL,
  author_id           UUID REFERENCES users(id) ON DELETE SET NULL,
  title               TEXT NOT NULL,
  media_storage_key   TEXT NOT NULL,
  mime_type           TEXT NOT NULL DEFAULT 'audio/webm',
  duration_sec        INTEGER NOT NULL DEFAULT 0,
  frame_markers_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
  transcript_jsonb    JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_summary          TEXT,
  visibility          TEXT NOT NULL DEFAULT 'workspace' CHECK (visibility IN ('private', 'workspace', 'public')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_talktracks_file ON talktracks (org_id, file_id, created_at DESC);

-- 14. Extracted decisions & bi-directional synced external tasks
CREATE TABLE IF NOT EXISTS action_items (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  file_id            TEXT NOT NULL,
  source_element_id  TEXT,
  title              TEXT NOT NULL,
  assignee_label     TEXT,
  due_date           DATE,
  priority           TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status             TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done')),
  external_provider  TEXT CHECK (external_provider IN ('plan', 'linear', 'jira', 'github', 'clickup')),
  external_key       TEXT,
  external_url       TEXT,
  sync_status        TEXT NOT NULL DEFAULT 'local' CHECK (sync_status IN ('local', 'synced', 'pending', 'failed')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_action_items_file ON action_items (org_id, file_id, created_at DESC);

-- Enforce strict RLS tenant isolation on all 14 new tables
DO $$
DECLARE
  tbl TEXT;
  new_tables TEXT[] := ARRAY[
    'yjs_snapshots', 'yjs_updates', 'board_collections', 'board_versions',
    'share_passes', 'trace_libraries', 'trace_generations', 'huddle_sessions',
    'huddle_breakouts', 'huddle_votes', 'huddle_vote_ballots', 'huddle_polls',
    'talktracks', 'action_items'
  ];
BEGIN
  FOREACH tbl IN ARRAY new_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', tbl || '_tenant_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (org_id = current_setting(''app.current_org_id'', true)::uuid) WITH CHECK (org_id = current_setting(''app.current_org_id'', true)::uuid);',
      tbl || '_tenant_isolation',
      tbl
    );
  END LOOP;
END $$;
