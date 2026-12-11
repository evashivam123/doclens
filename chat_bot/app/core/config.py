import os
from dataclasses import dataclass
from typing import Optional

from dotenv import load_dotenv

load_dotenv(override=True)


@dataclass(frozen=True)
class Settings:
    mongodb_uri: str = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017/doclens")
    jwt_secret: Optional[str] = os.getenv("JWT_SECRET")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    gemini_api_key: Optional[str] = os.getenv("GEMINI_API_KEY")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")
    gemini_embedding_model: str = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")
    gemini_embedding_dimension: int = int(os.getenv("GEMINI_EMBEDDING_DIMENSION", "3072"))
    imagekit_private_key: Optional[str] = os.getenv("IMAGEKIT_PRIVATE_KEY")
    pinecone_api_key: Optional[str] = os.getenv("PINECONE_API_KEY")
    pinecone_index: Optional[str] = os.getenv("PINECONE_INDEX")
    port: int = int(os.getenv("PORT", "8000"))
    max_pdf_bytes: int = 20 * 1024 * 1024
    max_chunks_per_pdf: int = 2000


settings = Settings()
