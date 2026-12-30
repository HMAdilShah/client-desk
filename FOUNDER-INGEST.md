# Founder ingest commands

## Easy steps

1. Open the other AI platform: Codex, ChatGPT, Claude, Gemini, Groq, or OpenRouter.
2. Copy the private `INGEST_TOKEN` from the Vercel project settings. Do not paste it into a public chat.
3. Paste the prompt at the bottom of this file into that platform.
4. Ask it to read today's dashboard, then do the missing outreach, LinkedIn, or approved package work.
5. Open https://client-desk-ashen.vercel.app/founder and check Approvals first, then today's tasks, then Outreach.
6. You send the messages yourself. You approve any demo or package yourself.

Use these commands from Codex, ChatGPT, Claude, Gemini, Groq, OpenRouter, or any other platform that can run HTTP. They write the same founder dashboard at https://client-desk-ashen.vercel.app/founder.

Keep `INGEST_TOKEN` private. Do not paste it into a public chat, a GitHub file, or a screenshot. Put it only in the platform you are using for this job.

```bash
export APP_URL="https://client-desk-ashen.vercel.app"
export INGEST_TOKEN="paste-the-ingest-token-here"
```

Every call uses:

```http
Authorization: Bearer YOUR_INGEST_TOKEN
Content-Type: application/json
```

## Rules for every platform

- Read the snapshot first. Do not invent contacts, prices, or demo approvals.
- Partnership is the default outreach. A demo URL is added only after Adil approves that named business.
- Do not mark a demo or a package `APPROVED`. Adil does that on the dashboard.
- After Adil approves, build the demo or package, publish it, then post the public URL back.
- Outreach messages are from Adil at Zephyr Solutions. Do not mention AI.
- LinkedIn posts use generic app types only. Do not name client products.
- Do not send broker passwords, client secrets, or private user data.
- Daily target is 10 new outreach people. Follow-ups are extra.
- Mark outreach reached only after Adil says he sent that message.

## 1. Read today's dashboard work

```bash
curl -s "$APP_URL/api/founder/snapshot" \
  -H "Authorization: Bearer $INGEST_TOKEN"
```

This returns today's todos, outreach cards, approval work, repeating tasks, and the LinkedIn draft.

## 2. Post a new todo

```bash
curl -s -X POST "$APP_URL/api/founder/todos" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Send the ready Kaizen partnership note",
    "detail": "Copy the ready message from Outreach and send it in the UK window.",
    "category": "OUTREACH",
    "priority": "HIGH",
    "dueDate": "2026-12-30",
    "dueTime": "14:30",
    "routineKey": "kaizen-send",
    "routineDate": "2026-12-30"
  }'
```

Categories: `TRADING`, `OUTREACH`, `TEAM`, `AGENCY`, `GENERAL`.
Priorities: `HIGH`, `MEDIUM`, `LOW`.
Status: `PENDING`, `IN_PROGRESS`, `DONE`.

## 3. Mark a todo done

Use the todo `id` from the snapshot.

```bash
curl -s -X PATCH "$APP_URL/api/founder/todos/TODO_ID" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "status": "DONE" }'
```

## 4. Post a new outreach person

Do not send `demoUrl`. Leave contact empty if it was not found. Use `"contactStatus": "NOT_FOUND"` in a later patch if needed.

```bash
curl -s -X POST "$APP_URL/api/founder/demo-outreach" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "businessName": "Example Agency",
    "businessArea": "Manchester, UK",
    "category": "Marketing agency",
    "contactEmail": "hello@example.com",
    "outreachMessage": "Hello Example Agency team, this is Adil from Zephyr Solutions. We build Flutter apps and websites white-label for agencies. You can price that work to your client with a 30-40% margin, or we can work on a 15% referral. Would either option be useful?",
    "demoApproval": "NONE"
  }'
```

If a demo or video may help later, send `"demoApproval": "NEEDS_APPROVAL"` and still omit `demoUrl`.

## 5. Update outreach after research or a send

```bash
curl -s "$APP_URL/api/founder/demo-outreach" \
  -H "Authorization: Bearer $INGEST_TOKEN"
```

```bash
curl -s -X PATCH "$APP_URL/api/founder/demo-outreach/OUTREACH_ID" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "contactEmail": "hello@example.com",
    "contactStatus": "FOUND",
    "outreachMessage": "Hello Example Agency team, this is Adil from Zephyr Solutions..."
  }'
```

If no public contact exists:

```bash
curl -s -X PATCH "$APP_URL/api/founder/demo-outreach/OUTREACH_ID" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "contactStatus": "NOT_FOUND" }'
```

After Adil says the message was sent:

```bash
curl -s -X PATCH "$APP_URL/api/founder/demo-outreach/OUTREACH_ID" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "status": "DONE" }'
```

## 6. Post approval work, then publish after Adil says yes

New package or tool work always lands as waiting for approval:

```bash
curl -s -X POST "$APP_URL/api/founder/work" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "whatsapp-booking-kit",
    "title": "Publish the WhatsApp booking Flutter kit",
    "kind": "PACKAGE",
    "detail": "Generic Flutter booking kit. No client name. Publish only after approval.",
    "prompt": "Build a small public Flutter package named whatsapp_booking_kit..."
  }'
```

Read approval status:

```bash
curl -s "$APP_URL/api/founder/work" \
  -H "Authorization: Bearer $INGEST_TOKEN"
```

After Adil approves it on the dashboard and the GitHub URL is live:

```bash
curl -s -X POST "$APP_URL/api/founder/work" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "whatsapp-booking-kit",
    "title": "Publish the WhatsApp booking Flutter kit",
    "resultUrl": "https://github.com/HMAdilShah/whatsapp-booking-kit"
  }'
```

## 7. Post today's LinkedIn draft

```bash
curl -s -X POST "$APP_URL/api/founder/linkedin-post" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "Fixing a late booking flow in a live app",
    "content": "A founder asked for a developer because the booking screen failed after launch. The useful fix was...",
    "hashtags": ["Flutter", "MobileApps", "Startups"]
  }'
```

## Paste this prompt into Codex or another platform

```text
You are helping Adil at Zephyr Solutions fill the founder dashboard at https://client-desk-ashen.vercel.app/founder.

Use APP_URL=https://client-desk-ashen.vercel.app and the private INGEST_TOKEN Adil gives you. Send Authorization: Bearer TOKEN on every call.

1. GET /api/founder/snapshot and read today's todos, outreach, approval work, and LinkedIn draft.
2. Do the missing work for today's task list:
   - Find real public outreach people only. Do not invent a phone, email, or business.
   - Write each outreach message from Adil at Zephyr Solutions. Partnership first: 30-40% agency margin, or 15% referral. Do not mention AI.
   - POST new people to /api/founder/demo-outreach without a demoUrl.
   - If a demo or video may help, set demoApproval to NEEDS_APPROVAL and wait. Do not build or publish a client demo until Adil approves that named business.
   - POST missing todos to /api/founder/todos with category, Pakistan dueTime, and today's dueDate.
   - If today's LinkedIn draft is missing or names a client product, POST a generic problem/fix/checklist post to /api/founder/linkedin-post.
   - For package or tool tasks, POST /api/founder/work with a paste-ready prompt. Leave status waiting for approval.
3. After Adil approves a named demo or package, build it, publish it, then POST the public GitHub or Pages URL back.
4. Mark outreach DONE only after Adil says he sent that message.
5. Return the curl commands you ran and the JSON results. Do not print the ingest token.
```
