# System Architecture & Multi-Agent Workflow

## Overview

The Lost & Found Detective separates presentation (Next.js App Router + React 19), API validation & security boundaries (`src/app/api/*`), and the 7-agent investigation engine (`src/lib/agents/*`).

```
Report Submitted (Lost / Found)
  ├──► Agent 1: Image Intelligence (Gemini Multimodal / Deterministic Fallback)
  ├──► Agent 2: Description Analysis (Tokenization, Synonyms, Attributes)
  ├──► Agent 3: Location & Time (Zone Adjacency & Time Window Plausibility)
  ├──► Agent 4: Match Detection (Weighted 5-Signal Scoring + Candidate Banding)
  ├──► Agent 5: Ownership Verification (Private Q&A Generation & Fraud Flagging)
  ├──► Agent 6: Notification Agent (Deduplicated User & Admin Alerts)
  └──► Agent 7: Recovery Coordinator (11-State Machine & Handover Codes)
```

## Investigation State Machine

`SUBMITTED` → `ANALYSING` → `CANDIDATES_FOUND` → `MATCH_PENDING` → `VERIFICATION_PENDING` → `VERIFIED` → `ADMIN_REVIEW` → `RECOVERY_SCHEDULED` → `RECOVERED` → `CLOSED` (with `REJECTED` branch for failed/disputed claims).

## Gemini vs. Deterministic Fallback

- Every `AgentTimelineEvent` and `MatchRecord` explicitly records `mode: "gemini" | "deterministic_fallback"`.
- When `GEMINI_API_KEY` is absent or a request times out, the system transparently falls back to deterministic logic and surfaces `Deterministic Fallback` badges in the UI—never impersonating real API calls.

## Known Limitations & Future Improvements

- In Demo Mode, data persists locally in `.data/db.json`; production deployments should connect the Firestore adapter for multi-instance horizontal scaling.
- Adding vector embeddings (e.g., `text-embedding-004`) via Firestore Vector Search would further improve semantic recall at 10,000+ campus reports.
- Automated Playwright browser E2E tests can be added on top of the existing Vitest unit/integration suite.
