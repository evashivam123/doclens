from pymongo import ASCENDING, DESCENDING, MongoClient


class Database:
    def __init__(self, uri: str, database_name: str):
        self.client = MongoClient(uri, tz_aware=True)
        self.db = self.client[database_name]

    def initialize(self) -> None:
        self.db.users.create_index([("email", ASCENDING)], unique=True)
        self.db.pdfSessions.create_index([("sessionId", ASCENDING)], unique=True)
        self.db.pdfSessions.create_index([("userId", ASCENDING), ("createdAt", DESCENDING)])
        self.db.chatMessages.create_index([
            ("sessionId", ASCENDING), ("userId", ASCENDING), ("createdAt", DESCENDING),
        ])

    def close(self) -> None:
        self.client.close()
