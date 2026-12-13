# JanSahayak
Code Relay 5.0 • IIIT Kottayam • Shivam Kumar and Shubham Kumar

A bilingual, Bihar-focused prototype. Use fictional examples only. The project has no access to government records. Its review tickets stay in this demo.

![Home page](preview.png)

## Run on Windows
1. Install Node.js 22 LTS or 24 with npm and Python 3.12 with pip and venv. Add them to PATH. Extract the ZIP to a writable folder.
2. Double-click start.bat or run py -3 run.py in the extracted project. The first run downloads npm and Python dependencies and creates agent/.env with a random OFFICER_KEY. No paid API or Docker is required.
3. Open http://127.0.0.1:3000 after Next.js starts. Keep the terminal open. Stop with Ctrl+C. On Linux/macOS use python3 run.py.

If the launcher cannot find Python, run the commands below in separate terminals from the project root. Change the sample key for any shared deployment.

**Terminal 1, PowerShell**

    py -3 -m venv .venv
  
    $env:OFFICER_KEY="local-demo"
    .\.venv\Scripts\python.exe -m uvicorn main:app --app-dir agent --reload --host 127.0.0.1 --port 8000

**Terminal 2**

    npm ci
    npm run dev -- -H 127.0.0.1

If the Python service is unavailable check http://127.0.0.1:8000/health and make sure ports 3000 and 8000 are free. Restart both services after env changes.

## Two-minute demo
1. Select Old-age pension. Open Agent steps and inspect the sources. Enter 63 as a sample age. The check covers age only. Follow up with "payment status" to show topic memory.
2. Start a new chat, switch to Hindi and choose the ration example. Check the consent box. Request human review and note the case ID. Open Officer with the key from agent/.env. Start review, resolve, then check My requests. Delete the case to withdraw consent.
3. Ask "seed subsidy" and then "PM-KISAN payment" to show different sources. Ask "pension and ration" to see clarification or "ration fraud" for review.
4. To test offline recovery, load an answer first. In browser developer tools choose Offline, consent and request review. Restore connectivity and click Refresh in My requests. A unique request ID makes retries idempotent. Only ticket drafts work offline while the app is loaded. No offline model or service worker is included.

## Architecture and extension points
- app/page.js holds the responsive client, Hindi/English prompts, browser speech recognition and playback, and the localStorage retry queue. Voice depends on browser, permissions, language packs and HTTPS or localhost. Some browsers process speech externally.
- app/api/agent/route.js is the server-side Node.js proxy. The browser calls only /api/agent. Keep keys out of NEXT_PUBLIC variables.
- agent/engine.py implements the orchestration explicitly. A privacy filter checks common sensitive patterns. BM25 ranks six bilingual records. The optional model plans a route from retrieved excerpts and can select one exact sentence to lead with. Python checks the ID, topic and verbatim sentence, applies task rules, preserves caveats and attaches official links. Stale sources after 180 days or flagged conflicts trigger review. Without a key, local rules and retrieval return curated text. There is no free-form benefit generation, embedding server or background crawler.
- agent/catalog.json contains hand-written source summaries, URLs, tags and translations. For new services add a record, extend TOPICS, aliases and routing rules, add starter text and labels, and write a regression test. Review every source before changing REVIEWED in engine.py. Official pages and rules can change.
- agent/main.py handles FastAPI validation and SQLite. Only topic, request ID, a browser token, status and timestamps persist. The model cannot open or change cases. No free-text complaint or identity documents are sent to an officer. The dashboard demonstrates triage only.
- Run tests from agent using python -m unittest -v in the virtual environment. The tests use temporary SQLite and mock the provider. Run npm run build to check the frontend.

## Enable optional LLM routing
Edit agent/.env after the first launch, keeping OFFICER_KEY. Set LLM_API_KEY, LLM_MODEL and LLM_BASE_URL for your OpenAI-compatible provider. Use its base URL ending in /v1, without /chat/completions. Select a chat model supporting temperature, max_tokens and JSON text. Restart and tick the AI permission checkbox. Agent steps shows model selection or local fallback. The provider receives the question, prior topic and public excerpts. Costs and provider data policies may apply. The input filter is incomplete. Never put real personal details in the demo.

## Hosting a private demo
- Docker Compose option: run docker compose up --build in this folder. Visit http://127.0.0.1:3000. The local Compose officer key defaults to local-demo. Override OFFICER_KEY in a root .env. The agent stays on the internal network and uses a named data volume.
- Two-service option: deploy agent/ as a Python web service. Build with pip install -r requirements.txt and start with python -m uvicorn main:app --host 0.0.0.0 --port $PORT (Linux). Set a strong OFFICER_KEY and separate random SERVICE_KEY. Mount a persistent disk and set DB_PATH to a writable path on it, e.g. /data/cases.db. Use one instance for this SQLite demo.
- Deploy the repository root as a Next.js project (for example on Vercel). Set AGENT_URL to the HTTPS Python origin without a trailing slash and SERVICE_KEY to the same service secret. Do not upload .env files. Redeploy, then check the Python health endpoint and run the demo.
- Keep the demo access-restricted. A shared officer key and browser token are prototype controls. Before public use add authentication, scoped permissions, quotas, retention and deletion policies, consent auditing, secure storage, accessible alternatives and a proper review process. Clearing browser storage loses the case token. Deleting a synced record removes it from this demo database. A queued draft may already be in flight when discarded. Confirm removal in My requests after reconnecting.
- No government API credentials are included. No submission, beneficiary lookup, IVR, SMS, or automated departmental decision is implemented. Only Hindi and English are included. The supplied photograph is in public/field.webp. Confirm publication rights before hosting.
