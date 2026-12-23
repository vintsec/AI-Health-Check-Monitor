# AI Provider API Health Monitor

Clean dark-mode developer console dashboard for monitoring multi-provider LLM API health, status codes, latencies, and error diagnostics with server-side routing.

Repository: [https://github.com/vintsec/AI-Health-Check-Monitor](https://github.com/vintsec/AI-Health-Check-Monitor)

---

## Implemented Features
- **Dark-Mode Developer Console Aesthetic:** Built with slate/zinc surfaces, status pills, and crisp monospace fonts for technical values.
- **Top KPI Summary Row:** Real-time statistics tracking Total APIs Tested, Working Fine, Failing, and Fastest / Average Latency.
- **Controls & Filtering:** Instant search filtering by API Name or Model, quick filter tabs (`All`, `Working: Yes`, `Working: No`), and sorting by Latency, Name, or HTTP Status.
- **Response Diagnostics:** Automated parsing and human-readable summarization of error bodies, extracting message fields from JSON strings and safely handling HTML error pages.
- **Raw Response Inspector Modal:** Inspect full formatted JSON/HTML responses with a one-click copy-to-clipboard action.
- **Load New JSON Modal:** Dynamically paste and render custom telemetry payloads or sample datasets.
- **Live API Check Route:** Backend proxy (`POST /api/check-health`) that pings live provider endpoints using secure environment keys.

---

## Tech Stack & Dependencies
- **Frontend & UI:** React (`^19.0.1`), React DOM (`^19.0.1`), Lucide React (`^0.546.0`), Motion (`^12.23.24`)
- **Styling:** Tailwind CSS (`^4.3.3`), `@tailwindcss/vite` (`^4.3.3`)
- **Backend & Build:** Express (`^4.21.2`), Vite (`^8.3.0`), Tsx (`^4.21.0`), Dotenv (`^17.2.3`)
- **AI SDK:** `@google/genai` (`^2.4.0`)
- **Language:** TypeScript (`^7.0.2`)

---

## Architecture & Folder Structure
- **Frontend SPA (`src/`)**:
  - `src/App.tsx`: Main dashboard UI, KPI summary cards, filter/sort controls, and modals.
  - `src/main.tsx`: React root initialization.
  - `src/index.css`: Tailwind global CSS imports.
- **Backend Server (`server.ts`)**:
  - Express server running Vite middleware in development.
  - Exposes `POST /api/check-health` for server-side multi-provider health checks.
- **Project Configuration**:
  - `package.json`: Scripts, dependencies, and project metadata.
  - `vite.config.ts`: Vite build and bundling configuration.
  - `tsconfig.json`: TypeScript compiler options.
  - `index.html`: Entry point HTML with meta tags.
  - `metadata.json`: Application metadata and capabilities.

---

## AI & Multi-Provider Routing
- **Google AI Studio (Gemini):** Uses the `@google/genai` SDK with `gemini-3.5-flash-lite` for live health testing.
- **Multi-Provider Proxy:** Server-side routing tests Groq (`llama-3.1-8b-instant`), OpenRouter (`openrouter/free`), and other endpoints, classifying HTTP status codes (`200`, `402`, `404`, `405`, `500`) and safely parsing error responses.

---

## Configuration & Runtime Secrets
Configure the following environment variables in your server environment or `.env` file (never commit actual secret keys):
- `GROQ_API_KEY`: API key for Groq endpoints.
- `OPENROUTER_API_KEY`: API key for OpenRouter routing.
- `GEMINI_API_KEY`: API key for Google AI Studio Gemini.
- `NVIDIA_API_KEY`: Optional API key for NVIDIA NIM.
- `MISTRAL_API_KEY`: Optional API key for Mistral AI.
- `APP_URL`: Base application URL.
- `PORT`: Server port (default `3000`).

---

## Available Scripts
- `npm run dev`: Starts the development server with Express and Vite middleware (`tsx server.ts`).
- `npm run build`: Builds the production bundle (`vite build`).
- `npm run preview`: Previews the production build locally (`vite preview`).
- `npm run clean`: Cleans build artifacts (`rm -rf dist server.js`).
- `npm run lint`: Validates TypeScript type definitions (`tsc --noEmit`).
