import io
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import requests
from pypdf import PdfReader

from app.core.errors import ApiError
from app.services.gemini_service import embed_texts


class PdfService:
    def __init__(self, settings, session_repository, vector_repository, gemini_client, message_repository=None):
        self.settings = settings
        self.sessions = session_repository
        self.vectors = vector_repository
        self.gemini = gemini_client
        self.messages = message_repository

    def create_session(self, file_name: str, content_type: str, content: bytes,
                       title: Optional[str], user_id: str) -> dict:
        if content_type != "application/pdf" or not content.startswith(b"%PDF-"):
            raise ApiError(400, "Uploaded file must be a valid PDF")
        if len(content) > self.settings.max_pdf_bytes:
            raise ApiError(413, "PDF exceeds the 20 MB upload limit")
        if not self.settings.imagekit_private_key:
            raise ApiError(503, "ImageKit is not configured")
        if not self.vectors:
            raise ApiError(503, "Pinecone is not configured")
        if not self.gemini:
            raise ApiError(503, "Gemini is not configured")

        session_id = str(uuid.uuid4())
        safe_name = Path(file_name or "document.pdf").name
        session = self.sessions.create({
            "sessionId": session_id,
            "userId": user_id,
            "title": (title or Path(safe_name).stem).strip()[:160] or "PDF session",
            "status": "processing",
        })

        uploaded = None
        try:
            uploaded = self._upload_to_imagekit(session_id, safe_name, content)
            self.sessions.update(session_id, {
                "imageKitUrl": uploaded["url"],
                "imageKitFileId": uploaded["fileId"],
            })
            pages = self._extract_pages(content)
            chunks = self._chunk_pages(pages)
            if not chunks:
                raise ApiError(422, "No readable text found in this PDF; scanned PDFs need OCR")
            if len(chunks) > self.settings.max_chunks_per_pdf:
                raise ApiError(413, "PDF is too large to index (maximum 2,000 text chunks)")

            for offset in range(0, len(chunks), 100):
                batch = chunks[offset:offset + 100]
                embeddings = embed_texts(
                    self.gemini,
                    self.settings,
                    [chunk["text"] for chunk in batch],
                    task_type="RETRIEVAL_DOCUMENT",
                )
                for chunk, embedding in zip(batch, embeddings):
                    chunk["embedding"] = embedding
            self.vectors.upsert_chunks(session_id, user_id, chunks)
            self.sessions.update(session_id, {
                "status": "ready",
                "pageCount": len(pages),
                "chunkCount": len(chunks),
                "indexedAt": datetime.now(timezone.utc),
            })
            return {
                "id": session_id,
                "title": session["title"],
                "status": "ready",
                "imageKitUrl": uploaded["url"],
                "pageCount": len(pages),
                "chunkCount": len(chunks),
                "createdAt": session["createdAt"],
            }
        except Exception as error:
            try:
                self.vectors.delete_session_vectors(session_id, user_id)
            except Exception:
                pass
            failure = {"status": "failed"}
            if uploaded:
                failure.update({"imageKitUrl": uploaded["url"], "imageKitFileId": uploaded["fileId"]})
            if isinstance(error, ApiError):
                failure["failureReason"] = error.message
            else:
                failure["failureReason"] = "PDF processing failed"
            self.sessions.update(session_id, failure)
            raise

    def list_sessions(self, user_id: str) -> list[dict]:
        sessions = self.sessions.list_for_user(user_id)
        return [{
            "id": item["sessionId"],
            "title": item.get("title"),
            "imageKitUrl": item.get("imageKitUrl"),
            "status": item.get("status"),
            "pageCount": item.get("pageCount"),
            "createdAt": item.get("createdAt"),
        } for item in sessions]

    def delete_session(self, session_id: str, user_id: str) -> None:
        if not self.sessions.find_owned(session_id, user_id):
            raise ApiError(404, "PDF session not found")
        if self.vectors:
            self.vectors.delete_session_vectors(session_id, user_id)
        if self.messages:
            self.messages.delete_for_session(session_id, user_id)
        self.sessions.delete_owned(session_id, user_id)

    def _upload_to_imagekit(self, session_id: str, file_name: str, content: bytes) -> dict:
        try:
            response = requests.post(
                "https://upload.imagekit.io/api/v1/files/upload",
                auth=(self.settings.imagekit_private_key, ""),
                data={"fileName": f"{session_id}-{file_name}", "folder": "/doclens/pdfs",
                      "useUniqueFileName": "true"},
                files={"file": (file_name, io.BytesIO(content), "application/pdf")},
                timeout=90,
            )
            response.raise_for_status()
            result = response.json()
            return {"url": result["url"], "fileId": result["fileId"]}
        except requests.RequestException as error:
            raise ApiError(502, "Could not upload PDF to ImageKit") from error

    @staticmethod
    def _extract_pages(content: bytes) -> list[dict]:
        try:
            reader = PdfReader(io.BytesIO(content))
            if reader.is_encrypted:
                raise ApiError(422, "Password-protected PDFs are not supported")
            return [{"page": index + 1, "text": page.extract_text() or ""}
                    for index, page in enumerate(reader.pages)]
        except ApiError:
            raise
        except Exception as error:
            raise ApiError(422, "Could not read the uploaded PDF") from error

    @staticmethod
    def _chunk_pages(pages: list[dict], max_length: int = 1200, overlap: int = 180) -> list[dict]:
        chunks = []
        for page in pages:
            text = " ".join(page["text"].split())
            cursor = 0
            while cursor < len(text):
                end = min(cursor + max_length, len(text))
                if end < len(text):
                    boundary = text.rfind(" ", cursor, end)
                    if boundary > cursor + int(max_length * 0.65):
                        end = boundary
                excerpt = text[cursor:end].strip()
                if excerpt:
                    chunks.append({"page": page["page"], "text": excerpt, "chunkIndex": len(chunks)})
                if end >= len(text):
                    break
                cursor = max(end - overlap, cursor + 1)
        return chunks
