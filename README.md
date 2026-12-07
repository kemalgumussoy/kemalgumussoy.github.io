# MK-Held — İELEV B1 Sprach-Trainer

Original "MK-Held" front-end (unchanged), with **real Google Sign-In** restricted to
**@ielev.k12.tr** accounts and a **Gemini backend** running as Vercel serverless functions.
No registration, no passwords. The Gemini API key and the session secret live only in
Vercel environment variables and never reach the browser.

## How it works

- `index.html` shows a Google Sign-In button. The browser receives a signed Google ID
  token and posts it to `/api/auth/google`.
- `/api/auth/google` verifies the token, enforces the `@ielev.k12.tr` domain, and sets a
  signed, HttpOnly session cookie. Only then does the app load.
- `/api/gemini/*` (chat, generate-vocab, presentation-feedback, analyze-document, tts)
  require that session cookie and call Gemini with the server-side key.

## Required environment variables (set in Vercel → Project → Settings → Environment Variables)

| Name | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID` | `934745410729-etv5ilf7mgft2p4nv55tp3ltqpikuur8.apps.googleusercontent.com` |
| `GEMINI_API_KEY` | your Gemini API key (from Google AI Studio → API keys) |
| `SESSION_SECRET` | a long random string (see below) |
| `GEMINI_MODEL` | *(optional)* defaults to `gemini-2.5-flash` |

## Deploy (all from the browser — iPad friendly)

1. **Vercel → Add New → Project → Import** this Git repository.
2. Framework preset: **Other** (no build step). Leave build/output empty.
3. Add the environment variables above, then **Deploy**.
4. Copy your production URL, e.g. `https://mk-held.vercel.app`.

## Google Cloud Console (one-time)

1. **APIs & Services → Credentials →** your OAuth client → **Authorized JavaScript origins**:
   add your exact Vercel URL (e.g. `https://mk-held.vercel.app`). No redirect URI is needed
   for this sign-in flow.
2. **OAuth consent screen / Audience:** set **User type = Internal** so every @ielev.k12.tr
   account can sign in and no one else. (If you are not a Workspace admin and must use
   *External*, add the testers or publish the app.)
3. Enable the **Generative Language API** for the project that owns your `GEMINI_API_KEY`
   (or create the key in Google AI Studio).

After the origin is saved, open the Vercel URL and sign in with an @ielev.k12.tr account.
