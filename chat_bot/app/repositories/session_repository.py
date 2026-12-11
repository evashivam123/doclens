from datetime import datetime, timezone

from app.core.database import Database


class SessionRepository:
    def __init__(self, database: Database):
        self.collection = database.db.pdfSessions

    def create(self, session: dict) -> dict:
        session["createdAt"] = datetime.now(timezone.utc)
        result = self.collection.insert_one(session)
        session["_id"] = result.inserted_id
        return session

    def update(self, session_id: str, values: dict) -> None:
        self.collection.update_one({"sessionId": session_id}, {"$set": values})

    def find_owned(self, session_id: str, user_id: str):
        return self.collection.find_one({"sessionId": session_id, "userId": user_id})

    def delete_owned(self, session_id: str, user_id: str) -> bool:
        result = self.collection.delete_one({"sessionId": session_id, "userId": user_id})
        return result.deleted_count == 1

    def list_for_user(self, user_id: str) -> list[dict]:
        return list(self.collection.find(
            {"userId": user_id},
            {"sessionId": 1, "title": 1, "imageKitUrl": 1, "status": 1,
             "pageCount": 1, "createdAt": 1},
        ).sort("createdAt", -1))
