import os
from dataclasses import dataclass
from typing import Optional

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    mongodb_uri: str = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017")
    mongodb_db: str = os.getenv("MONGODB_DB", "auth_api")
    jwt_secret: Optional[str] = os.getenv("JWT_SECRET")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    openai_api_key: Optional[str] = os.getenv("OPENAI_API_KEY")
    openai_chat_model: str = os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini")
    openai_embedding_model: str = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small")
    imagekit_private_key: Optional[str] = os.getenv("IMAGEKIT_PRIVATE_KEY")
    pinecone_api_key: Optional[str] = os.getenv("PINECONE_API_KEY")
    pinecone_index: Optional[str] = os.getenv("PINECONE_INDEX")
    port: int = int(os.getenv("PORT", "8000"))
    max_pdf_bytes: int = 20 * 1024 * 1024
    max_chunks_per_pdf: int = 2000


settings = Settings()
