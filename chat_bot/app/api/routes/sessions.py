from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from pydantic import BaseModel

from app.core.security import get_current_user

router = APIRouter(prefix="/api/sessions", tags=["PDF sessions"])


class ChatRequest(BaseModel):
    question: str


@router.post("")
def upload_pdf(
    request: Request,
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
    user: dict = Depends(get_current_user),
):
    content = file.file.read()
    session = request.app.state.pdf_service.create_session(
        file_name=file.filename or "document.pdf",
        content_type=file.content_type or "",
        content=content,
        title=title,
        user_id=user["id"],
    )
    return {"session": session}


@router.get("")
def list_sessions(request: Request, user: dict = Depends(get_current_user)):
    return {"sessions": request.app.state.pdf_service.list_sessions(user["id"])}


@router.delete("/{session_id}")
def delete_session(session_id: str, request: Request, user: dict = Depends(get_current_user)):
    request.app.state.pdf_service.delete_session(session_id, user["id"])
    return {"deleted": True, "sessionId": session_id}


@router.post("/{session_id}/chat")
def ask_question(
    session_id: str,
    body: ChatRequest,
    request: Request,
    user: dict = Depends(get_current_user),
):
    return request.app.state.chat_service.ask(session_id, user["id"], body.question)


@router.get("/{session_id}/messages")
def get_messages(
    session_id: str,
    request: Request,
    user: dict = Depends(get_current_user),
):
    return {"messages": request.app.state.chat_service.get_messages(session_id, user["id"])}
