-- =============================================================================
-- HireVoice - Initial Schema (normalized)
-- Migration: 001_initial_schema.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Companies ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS companies (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Interview Configs ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS interview_configs (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id       UUID        NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    company_name     TEXT        NOT NULL,
    job_title        TEXT        NOT NULL,
    welcome_message  TEXT,
    voice_criteria   JSONB,
    is_active        BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Screening Questions ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS screening_questions (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    config_id         UUID        NOT NULL REFERENCES interview_configs(id) ON DELETE CASCADE,
    question_text     TEXT        NOT NULL,
    expected_keywords TEXT[],     -- internal only, never sent to frontend
    weight            NUMERIC     NOT NULL DEFAULT 1.0,
    order_index       INTEGER     NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Candidates ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS candidates (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email       TEXT        NOT NULL UNIQUE,
    full_name   TEXT        NOT NULL,
    phone       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Interviews ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS interviews (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_id      UUID        NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    config_id         UUID        NOT NULL REFERENCES interview_configs(id) ON DELETE CASCADE,
    status            TEXT        NOT NULL DEFAULT 'screening'
                      CHECK (status IN ('screening', 'voice', 'completed', 'rejected')),
    screening_score   NUMERIC,
    voice_score       NUMERIC,
    total_score       NUMERIC,
    score_breakdown   JSONB,
    voice_transcript  TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER interviews_updated_at
    BEFORE UPDATE ON interviews
    FOR EACH ROW EXECUTE PROCEDURE update_updated_at();

-- ── Chat Messages ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_messages (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    interview_id  UUID        NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
    role          TEXT        NOT NULL CHECK (role IN ('user', 'assistant')),
    content       TEXT        NOT NULL,
    metadata      JSONB,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Row Level Security ────────────────────────────────────────────────────────
-- Backend uses service role key which bypasses RLS automatically.
ALTER TABLE companies           ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_configs   ENABLE ROW LEVEL SECURITY;
ALTER TABLE screening_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidates          ENABLE ROW LEVEL SECURITY;
ALTER TABLE interviews          ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages       ENABLE ROW LEVEL SECURITY;
