class VectorRepository:
    def __init__(self, pinecone_index):
        self.index = pinecone_index

    def upsert_chunks(self, session_id: str, user_id: str, chunks: list[dict]) -> None:
        for offset in range(0, len(chunks), 100):
            vectors = []
            for chunk in chunks[offset:offset + 100]:
                vectors.append({
                    "id": f"{session_id}-{chunk['chunkIndex']}",
                    "values": chunk["embedding"],
                    "metadata": {
                        "sessionId": session_id,
                        "userId": user_id,
                        "text": chunk["text"],
                        "page": chunk["page"],
                        "chunkIndex": chunk["chunkIndex"],
                    },
                })
            self.index.upsert(vectors=vectors, namespace=session_id)

    def find_relevant(self, session_id: str, user_id: str, vector: list[float], top_k: int = 6) -> list[dict]:
        response = self.index.query(
            vector=vector,
            top_k=top_k,
            include_metadata=True,
            namespace=session_id,
            filter={"sessionId": {"$eq": session_id}, "userId": {"$eq": user_id}},
        )
        matches = response.get("matches", []) if isinstance(response, dict) else response.matches
        return [
            {
                "text": match.metadata.get("text", ""),
                "page": match.metadata.get("page"),
                "chunkIndex": match.metadata.get("chunkIndex"),
                "score": match.score,
            }
            for match in matches
        ]

    def delete_session_vectors(self, session_id: str, user_id: str) -> None:
        self.index.delete(
            namespace=session_id,
            filter={"sessionId": {"$eq": session_id}, "userId": {"$eq": user_id}},
        )
