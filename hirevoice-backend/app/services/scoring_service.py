import logging
import json
from anthropic import AsyncAnthropic
from app.config import get_settings
from app.database import get_supabase
from app.models.schemas import ScoreBreakdown

logger = logging.getLogger(__name__)


async def score_screening(interview_id: str) -> tuple[float, list[ScoreBreakdown]]:
    """
    Evaluate the screening chat transcript against expected criteria.

    Returns:
        (score_0_to_100, breakdown_list)
    """
    db = get_supabase()
    settings = get_settings()
    client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    # ── Load interview + config ───────────────────────────────────────────
    interview_row = (
        db.table("interviews")
        .select("*, interview_configs(*)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise ValueError(f"Interview {interview_id} not found")

    config = interview_row.data["interview_configs"]

    # ── Load screening questions WITH expected_keywords ───────────────────
    questions_row = (
        db.table("screening_questions")
        .select("*")
        .eq("config_id", config["id"])
        .order("order_index")
        .execute()
    )
    questions = questions_row.data or []

    # ── Load full chat transcript ─────────────────────────────────────────
    messages_row = (
        db.table("chat_messages")
        .select("role, content")
        .eq("interview_id", interview_id)
        .order("created_at")
        .execute()
    )
    transcript = messages_row.data or []

    transcript_text = "\n".join(
        f"[{msg['role'].upper()}]: {msg['content']}" for msg in transcript
    )

    if not questions:
        logger.warning("No screening questions found for config %s", config["id"])
        return 0.0, []

    # ── Build evaluation prompt ───────────────────────────────────────────
    questions_json = json.dumps(
        [
            {
                "id": q["id"],
                "question_text": q["question_text"],
                "expected_keywords": q.get("expected_keywords") or [],
                "weight": q.get("weight", 1.0),
                "order_index": q["order_index"],
            }
            for q in questions
        ],
        ensure_ascii=False,
        indent=2,
    )

    evaluation_prompt = f"""Tu es un évaluateur RH expert. Analyse la transcription d'un entretien de présélection et évalue les réponses du candidat.

## Questions de présélection avec critères d'évaluation
{questions_json}

## Transcription de l'entretien
{transcript_text}

## Instructions d'évaluation
Pour chaque question :
1. Identifie la réponse du candidat dans la transcription
2. Évalue si les mots-clés / thèmes attendus sont couverts
3. Attribue un score de 0 à 100 pour cette question
4. Fournis un feedback court (1-2 phrases)

## Format de réponse (JSON strict, sans markdown)
{{
  "evaluations": [
    {{
      "question_id": "uuid",
      "score": 75,
      "feedback": "Le candidat mentionne X mais omet Y."
    }}
  ]
}}
"""

    logger.info("Scoring screening for interview=%s", interview_id)
    response = await client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=2048,
        messages=[{"role": "user", "content": evaluation_prompt}],
    )

    raw = response.content[0].text.strip()
    # Strip markdown code fences if present
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    evaluation_data = json.loads(raw)

    # ── Compute weighted score ────────────────────────────────────────────
    total_weight = sum(q.get("weight", 1.0) for q in questions)
    weighted_sum = 0.0
    breakdown: list[ScoreBreakdown] = []

    eval_by_id = {e["question_id"]: e for e in evaluation_data.get("evaluations", [])}

    for q in questions:
        qid = q["id"]
        weight = float(q.get("weight", 1.0))
        ev = eval_by_id.get(qid, {})
        raw_score = float(ev.get("score", 0))
        weighted_score = (raw_score * weight) / total_weight if total_weight > 0 else 0

        weighted_sum += weighted_score
        breakdown.append(
            ScoreBreakdown(
                question_id=qid,
                question_text=q["question_text"],
                score=raw_score,
                weight=weight,
                weighted_score=weighted_score,
                feedback=ev.get("feedback"),
            )
        )

    final_score = round(min(100.0, max(0.0, weighted_sum)), 2)
    logger.info("Screening score for interview=%s: %.2f", interview_id, final_score)
    return final_score, breakdown


async def score_voice(interview_id: str, transcript: str) -> float:
    """
    Evaluate the voice interview transcript.

    Criteria weights:
      - Clarté de communication : 30%
      - Enthousiasme             : 25%
      - Pertinence des réponses  : 25%
      - Professionnalisme        : 20%

    Returns:
        score_0_to_100
    """
    db = get_supabase()
    settings = get_settings()
    client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    # Load config for voice_criteria if available
    interview_row = (
        db.table("interviews")
        .select("*, interview_configs(*)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    config = interview_row.data["interview_configs"] if interview_row.data else {}
    voice_criteria = config.get("voice_criteria") if config else None

    criteria_block = ""
    if voice_criteria:
        criteria_block = f"\n## Critères spécifiques au poste\n{json.dumps(voice_criteria, ensure_ascii=False, indent=2)}\n"

    evaluation_prompt = f"""Tu es un évaluateur RH expert spécialisé dans l'évaluation des compétences orales.

Évalue la transcription d'un entretien vocal selon les critères suivants :

## Critères d'évaluation (avec leur poids)
1. **Clarté de communication** (30%) — Expression claire, vocabulaire adapté, structure logique
2. **Enthousiasme** (25%) — Motivation perceptible, énergie positive, engagement
3. **Pertinence des réponses** (25%) — Réponses en lien avec les questions, exemples concrets
4. **Professionnalisme** (20%) — Ton approprié, respect du cadre de l'entretien
{criteria_block}
## Transcription vocale
{transcript}

## Format de réponse (JSON strict, sans markdown)
{{
  "clarte_communication": 80,
  "enthousiasme": 70,
  "pertinence_reponses": 75,
  "professionnalisme": 85,
  "commentaire_global": "Résumé de l'évaluation en 2-3 phrases."
}}
"""

    logger.info("Scoring voice for interview=%s", interview_id)
    response = await client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=512,
        messages=[{"role": "user", "content": evaluation_prompt}],
    )

    raw = response.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    scores = json.loads(raw)

    voice_score = (
        scores.get("clarte_communication", 0) * 0.30
        + scores.get("enthousiasme", 0) * 0.25
        + scores.get("pertinence_reponses", 0) * 0.25
        + scores.get("professionnalisme", 0) * 0.20
    )
    final_score = round(min(100.0, max(0.0, voice_score)), 2)
    logger.info("Voice score for interview=%s: %.2f", interview_id, final_score)
    return final_score


def calculate_total(screening_score: float, voice_score: float) -> float:
    """Weighted average: screening 40%, voice 60%."""
    settings = get_settings()
    total = (
        screening_score * settings.screening_weight
        + voice_score * settings.voice_weight
    )
    return round(min(100.0, max(0.0, total)), 2)


async def generate_report(interview_id: str) -> dict:
    """
    Generate a structured AI report for the recruiter.
    Combines screening breakdown + voice analysis into a decision summary.
    """
    db = get_supabase()
    settings = get_settings()
    client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    # Load interview
    row = (
        db.table("interviews")
        .select("*, interview_configs(*), candidates(*)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not row.data:
        raise ValueError(f"Interview {interview_id} not found")

    iv = row.data
    candidate = iv.get("candidates") or {}
    config = iv.get("interview_configs") or {}
    screening_score = iv.get("screening_score")
    voice_score = iv.get("voice_score")
    score_breakdown = iv.get("score_breakdown") or []
    voice_transcript = iv.get("voice_transcript") or ""
    status = iv.get("status", "screening")

    # Build screening section
    screening_section = ""
    if score_breakdown:
        lines = []
        for b in score_breakdown:
            lines.append(
                f"- {b.get('question_text', '?')} → {b.get('score', 0)}/100"
                f"{' : ' + b['feedback'] if b.get('feedback') else ''}"
            )
        screening_section = "\n".join(lines)
    elif screening_score is not None:
        screening_section = f"Score global : {screening_score}/100"

    # Build voice section
    voice_section = ""
    if voice_transcript:
        voice_section = f"\n## Transcription entretien vocal\n{voice_transcript[:2000]}"

    decision_label = {
        "completed": "retenu",
        "voice": "en cours d'évaluation vocale",
        "rejected": "non retenu",
        "screening": "en cours de screening",
    }.get(status, status)

    prompt = f"""Tu es un agent RH expert. Analyse ce profil candidat et rédige un compte-rendu concis pour le recruteur.

## Candidat
Nom : {candidate.get('full_name', '?')}
Poste : {config.get('job_title', '?')}
Statut : {decision_label}
Score screening : {screening_score}/100 (seuil : 60)
Score vocal : {voice_score}/100 (si disponible)

## Évaluation screening par question
{screening_section or "Non disponible"}
{voice_section}

## Instructions
Génère un rapport JSON avec EXACTEMENT cette structure (sans markdown) :
{{
  "decision": "{decision_label}",
  "summary": "2-3 phrases max pour le recruteur : pourquoi ce profil est retenu/refusé, points forts, points faibles.",
  "screening_highlights": [
    {{"question": "texte court", "score": 0, "verdict": "phrase courte"}}
  ],
  "voice_analysis": {{
    "comment": "1-2 phrases sur la prestation orale (si transcript disponible, sinon null)",
    "strengths": ["point fort 1", "point fort 2"],
    "improvements": ["point faible 1"]
  }},
  "recommendation": "Phrase d'action pour le recruteur (ex: 'Planifier un entretien manager' ou 'Écarter du processus')"
}}
"""

    response = await client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )

    raw = response.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]

    report = json.loads(raw)
    report["candidate_name"] = candidate.get("full_name", "")
    report["screening_score"] = screening_score
    report["voice_score"] = voice_score
    report["status"] = status
    return report
