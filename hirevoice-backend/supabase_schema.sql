-- HireVoice — Supabase schema reference
-- Run this in the Supabase SQL editor to bootstrap the database.

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- ── Companies ─────────────────────────────────────────────────────────────────
create table if not exists companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);

-- ── Interview Configs ─────────────────────────────────────────────────────────
create table if not exists interview_configs (
  id               uuid primary key default gen_random_uuid(),
  company_id       uuid not null references companies(id) on delete cascade,
  company_name     text not null,
  job_title        text not null,
  welcome_message  text,
  voice_criteria   jsonb,          -- optional custom voice criteria
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

-- ── Screening Questions ───────────────────────────────────────────────────────
create table if not exists screening_questions (
  id                uuid primary key default gen_random_uuid(),
  config_id         uuid not null references interview_configs(id) on delete cascade,
  question_text     text not null,
  expected_keywords text[],        -- internal only, never sent to frontend
  weight            numeric not null default 1.0,
  order_index       integer not null,
  created_at        timestamptz not null default now()
);

-- ── Candidates ────────────────────────────────────────────────────────────────
create table if not exists candidates (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique,
  full_name   text not null,
  phone       text,
  created_at  timestamptz not null default now()
);

-- ── Interviews ────────────────────────────────────────────────────────────────
create table if not exists interviews (
  id                uuid primary key default gen_random_uuid(),
  candidate_id      uuid not null references candidates(id) on delete cascade,
  config_id         uuid not null references interview_configs(id) on delete cascade,
  status            text not null default 'screening'
                      check (status in ('screening', 'voice', 'completed', 'rejected')),
  screening_score   numeric,
  voice_score       numeric,
  total_score       numeric,
  score_breakdown   jsonb,
  voice_transcript  text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger interviews_updated_at
  before update on interviews
  for each row execute procedure update_updated_at();

-- ── Chat Messages ─────────────────────────────────────────────────────────────
create table if not exists chat_messages (
  id            uuid primary key default gen_random_uuid(),
  interview_id  uuid not null references interviews(id) on delete cascade,
  role          text not null check (role in ('user', 'assistant')),
  content       text not null,
  metadata      jsonb,
  created_at    timestamptz not null default now()
);

-- ── Row Level Security (RLS) ──────────────────────────────────────────────────
-- The backend uses the service role key which bypasses RLS.
-- Enable RLS so that direct client access is locked down.
alter table companies         enable row level security;
alter table interview_configs enable row level security;
alter table screening_questions enable row level security;
alter table candidates        enable row level security;
alter table interviews        enable row level security;
alter table chat_messages     enable row level security;

-- Service role bypasses RLS automatically — no policies needed for backend.
-- Add policies here if you want to expose tables via the anon/public key.
