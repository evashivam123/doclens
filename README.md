# DocLens

DocLens is a PDF question and answer app made up of three services:

| Service | Folder | Local address | Purpose |
| --- | --- | --- | --- |
| Auth API | `auth/` | `http://localhost:3001` | Signup, login, and JWT authentication |
| PDF chat API | `chat_bot/` | `http://localhost:8000` | PDF uploads, per-PDF chat, Gemini, MongoDB, and Pinecone |
| Web app | `frontend/` | `http://localhost:3000` | Next.js UI styled with Tailwind CSS 4 |

## Requirements

- Node.js and npm
- Python 3.9 or newer
- A MongoDB database, local or Atlas
- API credentials for Gemini, Pinecone, and ImageKit

## Configure environment files

Run these commands from the repository root:

```sh
cp auth/.env.example auth/.env
cp chat_bot/.env.example chat_bot/.env
cp frontend/.env.example frontend/.env.local
```

Fill in the values in those files. Do not commit `.env` files or share their secrets.

### MongoDB and authentication

Set `MONGODB_URI` in **both** `auth/.env` and `chat_bot/.env` to the same connection string, including the database name in its path. For MongoDB Atlas, it should look like:

```text
mongodb+srv://<username>:<password>@<cluster-host>/doclens
```

The database name comes from the URI path (`/doclens`); there is no separate database-name setting. Set the same long, random `JWT_SECRET` in both backend environment files so the chat API can validate tokens issued by the auth API.

Set `PORT=3001` in `auth/.env`. The frontend uses port 3000 by default, so the auth API must use a different port.

### Gemini, Pinecone, and ImageKit

In `chat_bot/.env`, configure:

- `GEMINI_API_KEY` and `GEMINI_MODEL` for chat responses.
- `GEMINI_EMBEDDING_MODEL=gemini-embedding-001` and `GEMINI_EMBEDDING_DIMENSION=3072` for PDF embeddings.
- `PINECONE_API_KEY` and `PINECONE_INDEX=doclens-raw-vectors`.
- `IMAGEKIT_PRIVATE_KEY` for server-side PDF uploads. The current API does not need the ImageKit public key.

The Pinecone index must be a standard dense vector index with 3072 dimensions and cosine metric, not a document-schema index. Once the `chat_bot/.env` values are set, create or verify it from the `chat_bot/` directory:

```sh
cd chat_bot
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python create_index.py
```

The index script is safe to run again for the configured index. It waits until the index is ready. You can optionally check a direct vector write with:

```sh
python test_pinecone.py
```

The smoke test writes one small vector to the `test` namespace.

## Install dependencies

For the auth API:

```sh
cd auth
npm install
```

For the frontend:

```sh
cd frontend
npm install
```

The frontend already has Tailwind CSS 4 configured through `postcss.config.mjs` and `app/globals.css`.

## Run all three services

From the repository root, run this command to start all three services together (the auth and frontend dependencies must be installed, and `chat_bot/.venv` must be set up):

```sh
(cd auth && PORT=3001 npm run dev) & (cd chat_bot && .venv/bin/uvicorn app.main:app --reload --port 8000) & (cd frontend && npm run dev) & wait
```

Press `Ctrl+C` to stop the services. You can also start them separately in their own terminals:

**Terminal 1 — auth API**

```sh
cd auth
npm run dev
```

It listens on port 3001 using `PORT=3001` in `auth/.env`.

**Terminal 2 — PDF chat API**

```sh
cd chat_bot
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

At startup, the API logs the Pinecone index name and configuration. Confirm it reports `doclens-raw-vectors`.

**Terminal 3 — Next.js frontend**

```sh
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, upload a PDF, and start chatting. Each PDF has a separate session, conversation history, and Pinecone namespace.

## Troubleshooting

- **“Account no longer exists” or authenticated user missing:** check that both backend services use the same `MONGODB_URI` (including `/doclens`) and restart them.
- **JWT/authentication errors:** make sure `JWT_SECRET` matches in both backend `.env` files, then restart both APIs.
- **Pinecone document-schema write error:** verify the chat API startup log names `doclens-raw-vectors`; ensure that index is a standard 3072-dimensional dense vector index; then restart the API.
- **Missing credentials or provider errors:** check the required Gemini, Pinecone, and ImageKit settings in `chat_bot/.env` and restart the chat API.
- **Frontend cannot reach an API:** check `AUTH_API_URL` and `CHAT_API_URL` in `frontend/.env.local`, along with the ports above.

## API endpoints

Auth API:

- `POST /api/auth/signup`
- `POST /api/auth/login`

PDF chat API (authenticated):

- `POST /api/sessions` — upload a PDF and create its session.
- `GET /api/sessions` — list the signed-in user's sessions.
- `DELETE /api/sessions/{session_id}` — delete a session, its messages, and its vectors.
- `GET /api/sessions/{session_id}/messages` — load that session's chat history.
- `POST /api/sessions/{session_id}/chat` — ask a question using that PDF and its session history.
- `GET /health` — chat API health check.
