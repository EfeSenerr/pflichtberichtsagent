# Pflichtberichtsagent

**AI-assisted reporting obligations for companies in Austria – and AI-assisted review for the authorities.**

Companies spend a lot of time and money working out which reports they owe the state (WiEReG, Firmenbuch, statistics, supply-chain duties …) and filling in forms. The *Pflichtberichtsagent* explains what applies, prefills the forms from documents and registers, and submits them. On the state side, an AI pre-checks every submission and a human case officer makes the decision.

| Company app (`/unternehmen`) | State portal (`/behoerde`) |
|---|---|
| ![Company](docs/screenshots/company-form-prefilled.png) | ![State](docs/screenshots/state-case-donau.png) |

## What's in the demo

**Company side – `/unternehmen`**
- Chat agent (gpt-6-luna / gpt-6.1-sol) that works out applicable reporting duties, with legal citations (RIS excerpts)
- Form prefill from uploaded PDFs (samples in `app/public/samples/`) and mocked registers
- Confirmation + "An Behörde senden"

**State side – `/behoerde`**
- Submission queue, AI review per case (completeness, plausibility, legal basis) with **human in the loop**: approve, send back with a question, reject
- `/behoerde/dashboard`: deregulation dashboard (burden per duty, AI-generated simplification proposals)

## Quick start

```bash
cd app
npm install
npm run dev          # http://localhost:3000
```

That's enough: **without any configuration the app runs fully offline** (canned AI answers, local JSON store, BM25 search). Append `?mock=1` to force canned answers per page.

To use real models:

```bash
az login --tenant <tenant-id>
cp .env.example .env.local     # set AZURE_OPENAI_ENDPOINT (+ optional AI Search / Cosmos)
npm run dev
```

Auth is keyless (Entra ID via `DefaultAzureCredential`). Your account needs *Cognitive Services OpenAI User* on the Foundry resource. See [`app/.env.example`](app/.env.example) for all switches.

> **Network tip:** if model calls time out and the app falls back to mock answers, your network may not route IPv6. Start with `NODE_OPTIONS=--dns-result-order=ipv4first npm run dev`.

## Demo vs. prod mode

| Concern | Demo (default) | Prod (env switch) |
|---|---|---|
| LLM | canned answers if no endpoint | Azure AI Foundry, `AZURE_OPENAI_ENDPOINT` |
| Legal knowledge | in-memory BM25 over `src/data/legal` | Azure AI Search hybrid + semantic (`SEARCH_BACKEND=aisearch`, fill via `POST /api/admin/reindex`) |
| Submissions | `app/.data/*.json` | Azure Cosmos DB serverless (`DATA_BACKEND=cosmos`) |
| Hosting | `npm run dev` | Container Apps (`app/Dockerfile`, standalone Next.js output) |

`GET /api/health` shows which backends are active. Prod hosting is **in progress** – see [BACKLOG.md](BACKLOG.md).

## Repo layout

```
app/                 Next.js 16 app (company + state UI, API routes, agent)
  src/lib/agent/     agent loop + tools
  src/lib/           llm, search (BM25 / AI Search), store (JSON / Cosmos), review
  src/data/          mocked companies, duties, forms, registers, RIS excerpts
  scripts/           fetch-ris.mjs (legal excerpts), make-samples.py (sample PDFs)
docs/
  architecture.md    target architecture for both sides
  diagrams/          Mermaid sources + rendered PNG/SVG
  demo-script.md     click path and prompts for the live demo
  one-pager.md       business case summary
  Kostenmodell_Pflichtberichtsagent.xlsx   cost / ROI model (generator in docs/scripts/)
  screenshots/
BACKLOG.md           open items and prod deployment status
```

## Notes

- **All companies, people and submissions are fictitious.** Legal excerpts come from the public RIS (Rechtsinformationssystem des Bundes).
- `package-lock.json` is intentionally not committed; `npm install` resolves against the public registry.
- No license has been chosen yet – treat this as internal team work until one is added.

## Contributing

Pick something from [BACKLOG.md](BACKLOG.md), work on a branch and open a PR. Run `npx tsc --noEmit` and `npm run lint` in `app/` before pushing.
