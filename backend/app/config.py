from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://lifeassist:lifeassist_secret@localhost:5432/lifeassist"
    secret_key: str = "change-me-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days

    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"
    deepseek_model: str = "deepseek-chat"

    search_api_key: str = ""

    wechat_token: str = ""
    wechat_encoding_aes_key: str = ""
    wechat_corp_id: str = ""

    embedding_model: str = "BAAI/bge-large-zh-v1.5"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
