import os
from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "TalentIQ HR Knowledge Copilot"
    API_V1_STR: str = "/api"
    
    # CORS Origins
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]
    
    # External API Keys (Optional, default to Mock/Sandbox Mode if missing)
    OPENAI_API_KEY: str = ""
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    CLERK_SECRET_KEY: str = ""
    
    # JWT & Security Configuration
    JWT_SECRET_KEY: str = "talentiq_secret_key_2026_super_secure_for_sandbox"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    
    # ChromaDB Configuration
    CHROMA_PERSIST_DIRECTORY: str = "talentiq_chroma"
    
    # LLM Settings
    OPENAI_MODEL: str = "gpt-4o-mini"
    
    @property
    def is_mock_mode(self) -> bool:
        # If any major API keys are missing, run in a fully functional mock/sandbox mode
        return not (self.OPENAI_API_KEY and self.SUPABASE_URL and self.SUPABASE_KEY)

    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
