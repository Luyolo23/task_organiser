# Never Guess organiser

## Run it
Needs Java 21+, Maven, Node 22+ and a Gemini API key from Google AI Studio.

1. `cd backend`, copy `.env.example` to `.env`, add your key, then `mvn spring-boot:run`
2. In a second terminal: `cd frontend && npm install && npm run dev`
3. Open http://localhost:5173

Test with the files in `samples/`. Do not paste private notes: this uses a free-tier AI service.

## Decisions
- The AI extracts; Java code sorts, so ordering is predictable.
- Missing owners and dates stay blank and are listed for clarification.
- Each item shows its source quote, and the backend checks the quote exists.

## How I used AI
TODO: in your own words. Claude generated the first version of this code.

## One place the AI got it wrong
TODO: a real example you found, and what you did.

## Limits and next steps
No duplicate detection, delete button, login or automated tests. Summaries are stored per task, so notes without actions are not saved.
