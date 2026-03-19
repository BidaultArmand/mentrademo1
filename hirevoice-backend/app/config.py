from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    supabase_url: str
    supabase_service_key: str
    anthropic_api_key: str
    elevenlabs_api_key: str
    elevenlabs_agent_id: str
    jwt_secret: str = ""  # falls back to supabase_service_key if empty

    # Scoring thresholds
    screening_pass_threshold: int = 60  # minimum score to proceed to voice
    screening_weight: float = 0.4
    voice_weight: float = 0.6

    class Config:
        env_file = ".env"
        case_sensitive = False


@lru_cache
def get_settings() -> Settings:
    return Settings()
