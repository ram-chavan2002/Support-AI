from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "claude-sonnet-5-5"
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 5

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()