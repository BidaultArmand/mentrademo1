-- Migration 003: add columns used by the candidate portal
-- Run this in Supabase SQL Editor

ALTER TABLE interviews
    ADD COLUMN IF NOT EXISTS completed_at   TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS chat_summary   TEXT,
    ADD COLUMN IF NOT EXISTS screening_feedback TEXT;
