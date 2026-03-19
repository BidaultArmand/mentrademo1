import jwt
from fastapi import Depends, HTTPException, Header
from app.config import get_settings


def _get_secret() -> str:
    settings = get_settings()
    return settings.jwt_secret or settings.supabase_service_key


async def get_current_candidate(authorization: str = Header(...)) -> str:
    """Extract and verify candidate JWT. Returns candidate_id."""
    try:
        token = authorization.removeprefix("Bearer ").strip()
        payload = jwt.decode(token, _get_secret(), algorithms=["HS256"])
        candidate_id: str = payload["candidate_id"]
        return candidate_id
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expiré")
    except Exception:
        raise HTTPException(status_code=401, detail="Token invalide")
