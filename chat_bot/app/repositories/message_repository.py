from datetime import datetime, timedelta, timezone

from app.core.database import Database


class MessageRepository:
    def __init__(self, database: Database):
        self.collection = database.db.chatMessages

    def add_exchange(self, session_id: str, user_id: str, question: str, answer: str) -> None:
        created_at = datetime.now(timezone.utc)
        self.collection.insert_many([
            {"sessionId": session_id, "userId": user_id, "role": "user",
             "content": question, "createdAt": created_at},
            {"sessionId": session_id, "userId": user_id, "role": "assistant",
             "content": answer, "createdAt": created_at + timedelta(milliseconds=1)},
        ])

    def delete_for_session(self, session_id: str, user_id: str) -> None:
        self.collection.delete_many({"sessionId": session_id, "userId": user_id})

    def list_recent(self, session_id: str, user_id: str, limit: int = 12) -> list[dict]:
        messages = list(self.collection.find(
            {"sessionId": session_id, "userId": user_id},
            {"role": 1, "content": 1, "createdAt": 1},
        ).sort("createdAt", -1).limit(limit))
        return list(reversed(messages))
