from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from google import genai
from pinecone import Pinecone

from app.api.routes.sessions import router as sessions_router
from app.core.config import settings
from app.core.database import Database
from app.core.errors import ApiError
from app.repositories.message_repository import MessageRepository
from app.repositories.session_repository import SessionRepository
from app.repositories.vector_repository import VectorRepository
from app.services.chat_service import ChatService
from app.services.pdf_service import PdfService


@asynccontextmanager
async def lifespan(app: FastAPI):
    database = Database(settings.mongodb_uri)
    database.initialize()
    gemini_client = genai.Client(api_key=settings.gemini_api_key) if settings.gemini_api_key else None
    pinecone_index = None
    if settings.pinecone_api_key and settings.pinecone_index:
        pinecone_client = Pinecone(api_key=settings.pinecone_api_key)
        index_config = pinecone_client.describe_index(settings.pinecone_index)
        print(f'Chat API using Pinecone index "{settings.pinecone_index}"')
        print(f"Pinecone index configuration: {index_config}")
        print(f"Pinecone index host: {getattr(index_config, 'host', 'unknown')}")
        pinecone_index = pinecone_client.Index(settings.pinecone_index)
    vector_repository = VectorRepository(pinecone_index) if pinecone_index else None
    session_repository = SessionRepository(database)
    message_repository = MessageRepository(database)

    app.state.database = database
    app.state.pdf_service = PdfService(settings, session_repository, vector_repository, gemini_client, message_repository)
    app.state.chat_service = ChatService(
        settings, session_repository, message_repository, vector_repository, gemini_client,
    )
    try:
        yield
    finally:
        database.close()


app = FastAPI(title="DocLens PDF Chat API", version="1.0.0", lifespan=lifespan)
app.include_router(sessions_router)


@app.exception_handler(ApiError)
async def handle_api_error(request: Request, error: ApiError):
    return JSONResponse(status_code=error.status_code, content={"detail": error.message})


@app.get("/health")
def health():
    return {"status": "ok"}
