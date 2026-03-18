-- =============================================================================
-- HireVoice - Seed Data (normalized schema)
-- Migration: 002_seed_data.sql
-- =============================================================================

-- ── Company: Darty ────────────────────────────────────────────────────────────
INSERT INTO companies (id, name) VALUES (
    '11111111-1111-1111-1111-111111111111',
    'Darty'
) ON CONFLICT (id) DO NOTHING;

-- ── Interview Config: Conseiller de Vente ─────────────────────────────────────
INSERT INTO interview_configs (id, company_id, company_name, job_title, welcome_message, is_active)
VALUES (
    '22222222-2222-2222-2222-222222222222',
    '11111111-1111-1111-1111-111111111111',
    'Darty',
    'Conseiller de Vente',
    'Bienvenue chez Darty ! Je suis votre assistant RH et je vais vous poser quelques questions pour évaluer votre candidature au poste de Conseiller de Vente.',
    TRUE
) ON CONFLICT (id) DO NOTHING;

-- ── Screening Questions ───────────────────────────────────────────────────────
INSERT INTO screening_questions (config_id, question_text, expected_keywords, weight, order_index) VALUES
(
    '22222222-2222-2222-2222-222222222222',
    'Pouvez-vous me parler de votre expérience dans la vente ou le commerce de détail ? Combien d''années d''expérience avez-vous et dans quels types de boutiques ou rayons avez-vous travaillé ?',
    ARRAY['expérience', 'vente', 'commerce', 'boutique', 'rayon', 'client', 'années', 'retail', 'magasin'],
    25,
    1
),
(
    '22222222-2222-2222-2222-222222222222',
    'Pouvez-vous me donner un exemple concret d''une situation où vous avez dû gérer un client mécontent ou difficile ? Comment avez-vous résolu la situation ?',
    ARRAY['client', 'mécontent', 'difficile', 'résolu', 'écoute', 'solution', 'calme', 'satisfaction'],
    20,
    2
),
(
    '22222222-2222-2222-2222-222222222222',
    'Dans quelle mesure êtes-vous à l''aise avec les produits technologiques comme les smartphones, téléviseurs, ordinateurs ou appareils électroménagers ? Suivez-vous l''actualité tech ?',
    ARRAY['technologie', 'smartphone', 'téléviseur', 'ordinateur', 'électroménager', 'tech', 'produits', 'connaissance'],
    20,
    3
),
(
    '22222222-2222-2222-2222-222222222222',
    'Le poste implique de travailler le samedi et parfois en horaires décalés (9h-20h). Êtes-vous disponible pour ces horaires ? Avez-vous des contraintes particulières à nous signaler ?',
    ARRAY['samedi', 'disponible', 'horaires', 'décalés', 'flexible', 'week-end', 'contrainte'],
    15,
    4
),
(
    '22222222-2222-2222-2222-222222222222',
    'Pourquoi souhaitez-vous rejoindre Darty en particulier ? Qu''est-ce qui vous attire dans ce poste de conseiller de vente chez nous ?',
    ARRAY['Darty', 'motivation', 'passion', 'service', 'client', 'équipe', 'enseigne', 'évoluer'],
    20,
    5
);

-- ── Candidates ────────────────────────────────────────────────────────────────
INSERT INTO candidates (id, email, full_name, phone) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'lucas.martin@email.com', 'Lucas Martin', '+33 6 12 34 56 78'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'camille.bernard@email.com', 'Camille Bernard', '+33 7 98 76 54 32'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'tom.petit@email.com', 'Tom Petit', '+33 6 55 44 33 22')
ON CONFLICT (id) DO NOTHING;

-- ── Interviews ────────────────────────────────────────────────────────────────
INSERT INTO interviews (id, candidate_id, config_id, status, screening_score, voice_score, total_score)
VALUES
    ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'completed', 88, 82, 85),
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'voice',     72, NULL, NULL),
    ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'cccccccc-cccc-cccc-cccc-cccccccccccc', '22222222-2222-2222-2222-222222222222', 'rejected',  38, NULL, NULL)
ON CONFLICT (id) DO NOTHING;
