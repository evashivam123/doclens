# DocLens frontend

Responsive Next.js workspace for signing in, adding PDFs, browsing sessions, and chatting with one selected PDF at a time. Tailwind CSS 4 is loaded through the `@tailwindcss/postcss` PostCSS plugin.

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Start the auth API on port `3001` (the auth API defaults to `3000`, which Next.js also uses):

   ```sh
   PORT=3001 npm --prefix ../auth start
   ```

3. Start the FastAPI chat service on port `8000` using its setup in `../chat_bot/README.md`. Set the same `MONGODB_URI` (including its database path) and `JWT_SECRET` in both backend `.env` files.
4. Install frontend dependencies if needed, then run:

   ```sh
   npm run dev
   ```

The Next.js route handlers proxy requests to the two backend services. The auth token is stored in a secure, HttpOnly, same-site cookie and is never placed in browser storage.
