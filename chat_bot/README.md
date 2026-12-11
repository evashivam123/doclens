# DocLens chat bot API

FastAPI service for PDF upload, per-PDF sessions, vector retrieval, and chat. The auth service remains responsible for signup/login. This service verifies its JWTs and reads the matching user directly from the shared MongoDB `users` collection.

## Setup

Create a virtual environment, install `requirements.txt`, copy `.env.example` to `.env`, and fill in the service credentials. Put the database name in the MongoDB URI path (for example, `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/doclens`) and use the same URI and `JWT_SECRET` in the auth service. This service requests 3,072-dimensional Gemini embeddings and uses a standard Pinecone vector index with the same dimension.

Gemini is used for both answers (`GEMINI_MODEL`) and embeddings (`GEMINI_EMBEDDING_MODEL`). Create the standard vector index (not a document-schema index):

```sh
python create_index.py
```

To isolate Pinecone from the API, run the direct write check after the index is ready:

```sh
python test_pinecone.py
```

After changing embedding providers or indexes, re-upload PDFs so their vectors are written to the new index using the same embedding space as new questions.

At startup, the chat API logs the Pinecone index name it loaded. If you still see the document-schema error, verify that this line says `doclens-gemini`, that this index was created by `python create_index.py`, and that the FastAPI process was restarted after editing `.env`.

Run from `chat_bot/`:

```sh
uvicorn app.main:app --reload --port 8000
```

## Endpoints

All session endpoints require `Authorization: Bearer <auth-token>`.

- `POST /api/sessions` — multipart upload with `file` (PDF) and optional `title`. Creates one session for that PDF, uploads it to ImageKit, extracts and chunks text, embeds it, and stores vectors in a Pinecone namespace named for that session.
- `GET /api/sessions` — list the signed-in user's PDF sessions.
- `POST /api/sessions/{session_id}/chat` — JSON body `{"question":"..."}`. Retrieves only from the selected session namespace and includes only that session's recent MongoDB chat history.
- `GET /api/sessions/{session_id}/messages` — get the selected session's recent chat history.

MongoDB stores session metadata and messages. Pinecone stores PDF chunk vectors and text metadata. Every request verifies the JWT and looks up the user in the existing MongoDB `users` collection. Session ownership is checked before chat/history access; retrieval also filters on both session and user IDs.
