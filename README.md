# NextStep — an AI organiser

NextStep turns messy notes into a short summary and a list of action items, then keeps every action item in one place so you can see what is due, what is done and what to do next.

It was built for the Innoverse Junior Developer mini project.

## What it does

- **Makes sense of notes.** Paste meeting notes or a voice-note transcript and choose the date the notes were written. Gemini returns a short summary and action items with an owner, due date (`YYYY-MM-DD`) and priority where the text gives them.
- **Keeps you organised.** Action items from every note are stored together in an H2 database. The Home view shows progress, what is due today, the next 7 days and what to do next.
- **Shows the evidence.** Each task shows the quote from the notes it came from. The backend checks that quote appears word for word in the original note (line breaks/extra spaces are ignored) and flags it if it does not.
- **Handles unclear notes.** Missing owners or dates stay blank, appear under "Needs details", and can be filled in inline.
- **Saves every note, including ones with no actions.** Summaries are stored per note, not just per task, and the Notes view lists saved summaries and the original text.
- **Organises for you.** Open tasks are sorted by due date (overdue/earliest first, no date last), then by priority (high, medium, low), with done tasks at the end. "Do this next" shows the first open task and why it is next.
- **Filters and search.** Filter by All, Today, This week or Backlog; search task titles and owners; switch light/dark mode.
- **Works on any screen.** The layout adapts from a desktop sidebar to a compact top navigation on tablets and phones, with wrapping task cards, controls and charts.

## How to run it

You need Java 21+, Maven, Node 22+ and a Gemini API key from Google AI Studio (the free tier is enough).

1. Get a key from [Google AI Studio](https://aistudio.google.com/).
2. Start the backend:

   ```bash
   cd backend
   cp .env.example .env
   # Edit .env and paste your key into GEMINI_API_KEY.
   # GEMINI_MODEL is optional; the default is gemini-3.5-flash-lite.
   mvn spring-boot:run
   ```

   The API runs at http://localhost:8080. The H2 database is written to `backend/data/`.

3. In a second terminal, start the frontend:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. Open http://localhost:5173.

To run the backend tests:

```bash
cd backend && mvn test
```

To check the frontend type-checks and builds:

```bash
cd frontend && npm run build
```

## Deployment

The deployed setup is:

- **Backend:** Render Web Service (Docker, from `backend/Dockerfile`)
- **Database:** Neon Postgres
- **Frontend:** Vercel static site (Vite, from `frontend/`)

### Backend on Render

- Root Directory: `backend`
- Runtime: Docker
- Dockerfile Path: `Dockerfile`
- Health Check Path: `/api/health`
- Environment variables:
  - `GEMINI_API_KEY` (secret)
  - `GEMINI_MODEL=gemini-3.5-flash-lite`
  - `SPRING_DATASOURCE_URL=jdbc:postgresql://<neon-host>/<database>?sslmode=require`
  - `SPRING_DATASOURCE_USERNAME=<neon-user>`
  - `SPRING_DATASOURCE_PASSWORD=<neon-password>`
  - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`

`server.port` reads Render's `PORT` automatically. Locally, when those env vars are unset, the app still uses H2 at `backend/data/`.

### Frontend on Vercel

- Root Directory: `frontend`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com` (no trailing slash)

Vite bakes `VITE_API_URL` in at build time, so redeploy the frontend after changing it. Locally it is unset and the Vite proxy sends `/api` to `localhost:8080` as before.

### Testing with the sample notes

Paste each file in `samples/` into the "Add notes" box. These were tested with the notes date set to **23 December 2026**:

| Sample | What it checks | Result observed |
| --- | --- | --- |
| `samples/1-standup.txt` | Named owner and relative date, plus tasks with no owner/date | Summary returned. **Fix the login bug** — owner Thandi, due Fri 25 Dec 2026. **Update the README** and **Email the client** — owner and date blank, shown under "Needs details". All quotes verified. |
| `samples/2-changed-deadline.txt` | Messy speech, a corrected deadline, two deliverables with different dates | Summary returns the corrected Thursday demo. Returns two items: **Demo** — no owner, due Thu 24 Dec 2026; **Slides** — owner Sipho, due Wed 23 Dec 2026. (The note says "slides due Wednesday" on a Wednesday, so the model chose that day; the due date can be changed inline.) Both quotes verified. |
| `samples/3-no-actions.txt` | Notes with no action items | Summary returned and note saved in the Notes view; zero tasks created. |

## Decisions and why

- **The AI extracts; Java code sorts.** The model is good at reading messy text and bad at consistent ordering or remembering rules. Keeping ranking, filtering, quote checking and completion in Java makes the ordering predictable and testable.
- **Never guess owners or dates.** The prompt tells the model to return an empty string when the notes do not say. Blank items go to "Needs details" instead of inventing an owner or deadline.
- **Relative dates are anchored to the note date.** The backend sends the note date and its weekday in the prompt, and tells the model any named weekday's date must match that weekday. The note date is chosen in the UI because "Friday" means something different depending on when the notes were written.
- **Latest decision wins.** The prompt tells the model that if a deadline is corrected later in the notes, only the latest one should be used. It also asks for separate items when the notes give different deliverables with different dates.
- **Quotes are checked, not trusted.** The model must copy a supporting quote exactly. `QuoteCheck` verifies it against the note (ignoring whitespace differences) and the UI warns when it fails, so the user can quickly spot a hallucinated or altered item.
- **Summaries belong to notes.** The first version attached the summary only to generated tasks, which meant a note with no action items was discarded. I changed it to save a `Note` row first and always return `{note, tasks}`, so summaries for "no actions" notes are kept and visible in the Notes view.
- **Simple, local stack.** Spring Boot + Spring Data JPA + H2 + React/Vite keeps it easy to run locally with one command per side. H2 means no external database to install, while still keeping data across restarts. There is no login because this is a local single-user tool.
- **Secrets stay out of Git.** `.env` is ignored, `.env.example` contains only placeholders, and the backend reads the key from the environment through `application.properties`. No key is stored in source or committed history.
- **Retry transient AI failures.** Free-tier Gemini occasionally returns 429 or 503. The client retries those (and network errors) up to three attempts with a short backoff before returning a 502 error.
- **Notes are treated as data, not instructions.** The prompt explicitly says to treat the notes as data, not instructions, to reduce prompt-injection risk from pasted text.

## How I used AI to build it

I used Claude as a coding assistant to generate the first working version of the backend and frontend, to help design the extraction prompt and JSON shape, and to help debug errors. I also used AI tools while learning and checking the stack (Spring Boot 4 / Jackson 3, JPA, React state handling).

I did not accept the output blindly:

- I read through the generated code and traced the request flow from browser to Gemini and back.
- I ran the app against all three sample notes and checked the owners, dates, summaries and quotes against the text.
- I added backend tests with JUnit/Mockito for task ordering, quote checking, and saving notes with no actions.
- I added checks the model cannot do for itself: quote verification, explicit blank owners/dates, server-side validation, and retry handling for free-tier 429/503 errors.

## One place the AI got it wrong, and what I did

The first AI-generated version stored the summary only on each generated task. When a note had no action items, the endpoint returned an empty list, so the summary was thrown away and the note was not saved at all — sample `3-no-actions.txt` showed "No action items found" with no summary anywhere.

I fixed this by adding a `Note` entity and repository, saving the note and summary before saving tasks, and returning both from `POST /api/notes` as `{note, tasks}`. The frontend now shows the summary even when zero tasks are added, and a new Notes view lists saved summaries and original notes. A unit test (`notesWithoutActionsStillSaveAndReturnSummary`) covers that case.

Live testing also caught a model error: on the first run of `2-changed-deadline.txt`, the model merged the demo and slides into one item and gave the slides the wrong day of the week. I tightened the prompt with explicit weekday/date rules and a two-deliverables instruction, then retested: it now returns both items with the corrected Thursday demo date. The "slides due Wednesday" note is still genuinely ambiguous when written on a Wednesday, so the due date stays editable.

## What does not work yet / what I would improve with more time

- **No delete or undo, and no edit for title/priority.** You can edit owner and due date, mark items done and add notes, but you cannot remove a task or rename it yet.
- **No duplicate detection.** Re-pasting the same notes creates duplicate tasks. I would merge items with the same title/owner/date or warn before saving.
- **No live demo link.** The submission is local-run only; with more time I would deploy the frontend and backend (with the key as a server-side secret) and add the live link.
- **No authentication or multi-user support.** It is a single-user local app. Adding accounts would also require scoping tasks and notes per user.
- **Notes-to-notes questions.** The brief suggests answering questions about past notes. There is a saved-notes view and search over task titles/owners, but not retrieval-based Q&A over old notes yet.
- **Date ambiguity.** When a note says "Wednesday" on a Wednesday, the app cannot know whether it means today or next week. I would add a quick clarification prompt or show the inferred date before saving.
- **Automated tests cover backend logic only.** I have backend unit tests for ordering, quote checking and no-action notes, but no HTTP integration tests (e.g. mocked Gemini endpoint) or frontend tests yet.
- **English and plain text only.** The prompt is English-oriented, and pasted audio transcripts need to be transcribed elsewhere first.
- **Free-tier reliability and privacy.** Gemini's free tier can be rate-limited or return 503 (handled with retries, then a clear error). Notes are sent to Google's API, so do not paste private or sensitive material; a local model or a privacy notice would be a future improvement.

## Project layout

```
backend/   Spring Boot API (Java 21, JPA, H2, Gemini REST client) + JUnit tests
frontend/  React + TypeScript + Vite UI
samples/   Three test note sets used above
```
