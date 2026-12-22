# Runa

Runa is a React app that runs as a local Electron desktop app and as an installable phone PWA. The PWA uses a Supabase account and database to keep a user's calendar, journals, tasks, categories, and chats synced across devices. Row-level security policies in the SQL migration scope data to the signed-in user.

## Set up the cloud app

1. Create a Supabase project.
2. Run [`supabase/migrations/202612100001_initial_schema.sql`](supabase/migrations/202612100001_initial_schema.sql) in the project's SQL Editor.
3. In Supabase Auth, set the Site URL to the deployed app URL and add that URL to the allowed redirect URLs. Enable email sign-up for your first account.
4. Deploy the `chat-completion` Edge Function and set its server-side Gemini and Groq secrets. Gemini handles chat by default; Groq takes over when Gemini quota or rate limits are exhausted. Optionally set `GEMINI_MODEL` and `GROQ_MODEL` to choose model names; defaults are `gemini-3.5-flash-lite` and `openai/gpt-oss-20b`.

   ```sh
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_KEY GROQ_API_KEY=YOUR_GROQ_KEY GEMINI_MODEL=gemini-3.5-flash-lite GROQ_MODEL=openai/gpt-oss-20b
   supabase functions deploy chat-completion
   ```

5. Push the repository to GitHub. Add the repository Actions secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project's API settings. The anon/publishable key is visible in browser builds; the database is protected by the migration's row-level security policies. Never put a Groq key in a `VITE_` variable.
6. In the GitHub repository settings, enable Pages with **GitHub Actions** as the source. Push to `main` or `development` to deploy.
7. Open the Pages URL on your phone, create/sign in to your Runa account, and add it to the Home Screen (iPhone: Safari Share → Add to Home Screen; Android: browser menu → Install app/Add to Home Screen).

After creating your first account, disable public sign-ups in Supabase Auth if you want the app to be private to that account.

## Bring over desktop data

Desktop SQLite data stays local until you import it. To move it into the cloud account:

1. Copy `.env.example` to `.env` and add the same Supabase URL and anon key used by the deployed app.
2. Restart the desktop app with `npm run dev` and sign in to the same account.
3. Choose **Import desktop data** in the top-right corner. Import is allowed only when the cloud account has no existing calendar, journal, task, or chat data. The import can be retried if a network interruption occurs.

Once imported, use the same Runa account on the phone and desktop. If you run the desktop app without Supabase settings, it continues to use its local SQLite database.

## Desktop development

```sh
npm install
```

For the local desktop chat, set `GEMINI_API_KEY`, `GROQ_API_KEY`, `GEMINI_MODEL`, and `GROQ_MODEL` in `.env` (keys stay in Electron's main process). Gemini is primary, with Groq used when Gemini quota is exhausted. Then run:

```sh
npm run dev
```

## Checks

```sh
npm run build
npm run typecheck
npm test
```

The service worker caches the app shell for offline startup. Account data and AI chat require an internet connection.
