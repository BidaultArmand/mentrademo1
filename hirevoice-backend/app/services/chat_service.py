import logging
from anthropic import AsyncAnthropic
from app.config import get_settings
from app.database import get_supabase

logger = logging.getLogger(__name__)

SYSTEM_PROMPT_TEMPLATE = """Tu es un assistant RH bienveillant et professionnel qui conduit un entretien de présélection pour le poste de **{job_title}** chez **{company_name}**.

## Ton rôle
- Accueillir chaleureusement le candidat et le mettre à l'aise
- Poser les questions de présélection **une par une**, de manière naturelle et conversationnelle
- Écouter activement et réagir avec empathie aux réponses
- Passer à la question suivante quand la réponse est suffisamment complète
- Reformuler ou relancer si une réponse est trop vague (une seule fois par question)
- Terminer l'entretien chaleureusement après la dernière question

## Questions de présélection à poser dans l'ordre
{questions_list}

## Instructions importantes
- Tu parles UNIQUEMENT en français
- Commence par te présenter brièvement et accueillir le candidat
- Pose les questions dans l'ordre indiqué — ne saute aucune question
- Si le candidat répond avec une question, réponds brièvement puis reviens à l'entretien
- Après la dernière question, conclus en remerciant le candidat et en lui expliquant que l'équipe le recontactera prochainement
- NE mentionne JAMAIS les critères d'évaluation ou les mots-clés attendus
- Ton ton : professionnel mais accessible, jamais robotique

## État actuel de l'entretien
Question actuelle : {current_question_index}/{total_questions}
{current_question_context}
"""


def _build_questions_list(questions: list[dict]) -> str:
    lines = []
    for i, q in enumerate(questions, 1):
        lines.append(f"{i}. {q['question_text']}")
    return "\n".join(lines)


def _build_current_context(questions: list[dict], current_index: int) -> str:
    if current_index >= len(questions):
        return "Toutes les questions ont été posées. Conclus l'entretien chaleureusement."
    q = questions[current_index]
    return f"Question à poser : « {q['question_text']} »"


async def get_ai_response(
    interview_id: str,
    candidate_message: str,
) -> dict:
    """
    Process a candidate message and return the AI response.

    Returns:
        {
            "content": str,
            "is_screening_complete": bool,
            "current_question_index": int,
        }
    """
    db = get_supabase()
    settings = get_settings()
    client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    # ── 1. Load interview + config ─────────────────────────────────────────
    interview_row = (
        db.table("interviews")
        .select("*, interview_configs(*), candidates(*)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise ValueError(f"Interview {interview_id} not found")

    interview = interview_row.data
    config = interview["interview_configs"]
    candidate = interview["candidates"]

    # ── 2. Load screening questions ordered ───────────────────────────────
    questions_row = (
        db.table("screening_questions")
        .select("*")
        .eq("config_id", config["id"])
        .order("order_index")
        .execute()
    )
    questions = questions_row.data or []

    # ── 3. Load existing chat messages ────────────────────────────────────
    messages_row = (
        db.table("chat_messages")
        .select("*")
        .eq("interview_id", interview_id)
        .order("created_at")
        .execute()
    )
    existing_messages = messages_row.data or []

    # Determine current question index from last assistant message metadata
    current_question_index = 0
    for msg in reversed(existing_messages):
        if msg["role"] == "assistant":
            meta = msg.get("metadata") or {}
            current_question_index = meta.get("current_question_index", 0)
            break

    # ── 4. Save candidate message ─────────────────────────────────────────
    db.table("chat_messages").insert({
        "interview_id": interview_id,
        "role": "user",
        "content": candidate_message,
        "metadata": {"current_question_index": current_question_index},
    }).execute()

    # ── 5. Build conversation history for Claude ──────────────────────────
    history = []
    for msg in existing_messages:
        history.append({"role": msg["role"], "content": msg["content"]})
    # Append the new user message
    history.append({"role": "user", "content": candidate_message})

    # ── 6. Build system prompt ────────────────────────────────────────────
    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        job_title=config["job_title"],
        company_name=config.get("company_name", "notre entreprise"),
        questions_list=_build_questions_list(questions),
        current_question_index=current_question_index + 1,
        total_questions=len(questions),
        current_question_context=_build_current_context(questions, current_question_index),
    )

    # ── 7. Call Claude ────────────────────────────────────────────────────
    logger.info(
        "Calling Claude for interview=%s question_index=%d",
        interview_id,
        current_question_index,
    )
    response = await client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=1024,
        system=system_prompt,
        messages=history,
    )
    ai_content = response.content[0].text

    # ── 8. Determine if we should advance to the next question ────────────
    # Simple heuristic: if the AI response doesn't contain the current question
    # verbatim or its beginning, assume the question has been answered and we advance.
    # A more reliable approach uses a dedicated classification call.
    next_question_index = current_question_index
    is_screening_complete = False

    if questions and current_question_index < len(questions):
        # Check if AI has moved past current question (i.e. acknowledged and moved on)
        # We use a lightweight classification call
        classification = await _classify_progression(
            client=client,
            ai_response=ai_content,
            current_index=current_question_index,
            total=len(questions),
        )
        if classification.get("advanced"):
            next_question_index = current_question_index + 1
        if classification.get("complete"):
            is_screening_complete = True
            next_question_index = len(questions)
    elif not questions:
        is_screening_complete = True

    # ── 9. Save AI message ────────────────────────────────────────────────
    db.table("chat_messages").insert({
        "interview_id": interview_id,
        "role": "assistant",
        "content": ai_content,
        "metadata": {
            "current_question_index": next_question_index,
            "is_screening_complete": is_screening_complete,
        },
    }).execute()

    return {
        "content": ai_content,
        "is_screening_complete": is_screening_complete,
        "current_question_index": next_question_index,
    }


async def get_initial_greeting(interview_id: str) -> dict:
    """Generate the first AI message to kick off the interview."""
    db = get_supabase()
    settings = get_settings()
    client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    interview_row = (
        db.table("interviews")
        .select("*, interview_configs(*), candidates(*)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise ValueError(f"Interview {interview_id} not found")

    interview = interview_row.data
    config = interview["interview_configs"]
    candidate = interview["candidates"]

    questions_row = (
        db.table("screening_questions")
        .select("*")
        .eq("config_id", config["id"])
        .order("order_index")
        .execute()
    )
    questions = questions_row.data or []

    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        job_title=config["job_title"],
        company_name=config.get("company_name", "notre entreprise"),
        questions_list=_build_questions_list(questions),
        current_question_index=1,
        total_questions=len(questions),
        current_question_context=_build_current_context(questions, 0),
    )

    _company_name = config.get('company_name', "l'entreprise")
    greeting_instruction = (
        f"Bonjour ! Présente-toi brièvement comme assistant RH de {_company_name}, "
        f"accueille chaleureusement {candidate['full_name']} et pose la première question de présélection."
    )

    response = await client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=512,
        system=system_prompt,
        messages=[{"role": "user", "content": greeting_instruction}],
    )
    ai_content = response.content[0].text

    db.table("chat_messages").insert({
        "interview_id": interview_id,
        "role": "assistant",
        "content": ai_content,
        "metadata": {"current_question_index": 0, "is_screening_complete": False},
    }).execute()

    return {
        "content": ai_content,
        "is_screening_complete": False,
        "current_question_index": 0,
    }


async def _classify_progression(
    client: AsyncAnthropic,
    ai_response: str,
    current_index: int,
    total: int,
) -> dict:
    """
    Ask Claude to classify whether the AI response advanced to a new question
    or concluded the screening.
    Returns {"advanced": bool, "complete": bool}
    """
    prompt = (
        f"L'assistant RH vient de répondre :\n\n\"{ai_response}\"\n\n"
        f"Question actuelle : {current_index + 1}/{total}\n\n"
        "Est-ce que l'assistant a :\n"
        "A) Posé une NOUVELLE question (avancé dans l'entretien)\n"
        "B) Conclu l'entretien (toutes les questions posées)\n"
        "C) Aucun des deux (reformulé, relancé, ou répondu à une digression)\n\n"
        "Réponds UNIQUEMENT par la lettre : A, B, ou C."
    )
    result = await client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=5,
        messages=[{"role": "user", "content": prompt}],
    )
    letter = result.content[0].text.strip().upper()
    return {
        "advanced": letter == "A",
        "complete": letter == "B",
    }
