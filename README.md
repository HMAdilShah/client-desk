# Client Desk

Shared outreach board for H. M. Adil Hussain and his employee. Both sign in, work the same lead list, and see who needs a follow-up today.

Leads move through a pipeline: To contact, Contacted, Replied, In discussion, Proposal sent, then Won, Lost, No response, or Not a fit. Email, phone, and WhatsApp sit at the top of each lead. A lead with none of those is marked **No direct contact yet**.

## What you need installed

- Node.js 20 or newer
- A Postgres database

## Environment variables

Copy the example file and fill it in:

```bash
cp .env.example .env
```

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `ADMIN_EMAIL` | Email for the first admin (the owner) |
| `ADMIN_PASSWORD` | Password for that admin. At least 8 characters |
| `INGEST_TOKEN` | Secret the daily lead finder and the assistant send as a bearer token |
| `SESSION_SECRET` | Secret used to protect the login cookie. At least 16 characters, different from `INGEST_TOKEN` |

Make the two secrets with:

```bash
openssl rand -base64 32
```

Passwords are stored as bcrypt hashes. The browser session is an httpOnly cookie, so page scripts cannot read it.

## Run it on your machine

1. Create a database and put its URL in `DATABASE_URL`.
2. Install dependencies:

```bash
npm install
```

3. Create the tables:

```bash
npx prisma migrate deploy
```

4. Create the admin and import the spreadsheet:

```bash
npm run seed
```

The seed reads `data/client_outreach_todo.xlsx` (the Leads sheet). It skips leads based in India (the word India or Indian, an Indian city, or a budget in ₹ or INR) and leads whose link is on upwork.com. It prints how many were imported and how many were left out, with the reason for each skipped row. Emails, phones, and WhatsApp numbers found on a row are copied into the contact fields. Running the seed again does not duplicate leads, and it does not change the admin password after the admin exists.

5. Start the app:

```bash
npm run dev
```

Open http://localhost:3000 and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Deploy on Vercel

The app is a Next.js project. Connect this Origin repository to a Vercel project, and use a Postgres database such as Neon from the Vercel marketplace.

### 1. Create the database

In the Vercel project, open the Storage or Marketplace tab and add **Neon Postgres**. Vercel writes `DATABASE_URL` into the project for you.

Neon gives you two URLs. Put the **pooled** URL in `DATABASE_URL` so the app can open lots of short connections. If `prisma migrate deploy` later fails because of the pooler, run that one command with the **direct** URL in `DATABASE_URL` instead, then put the pooled URL back for the running app.

### 2. Set the environment variables

In the Vercel project, go to **Settings → Environment Variables** and add these for Production (and Preview, if you want preview deploys to work):

- `DATABASE_URL` — often already filled in by Neon
- `ADMIN_EMAIL` — the owner's email address
- `ADMIN_PASSWORD` — a long password the owner will type to sign in
- `INGEST_TOKEN` — a long random secret for the daily lead finder
- `SESSION_SECRET` — a different long random secret

Generate `INGEST_TOKEN` and `SESSION_SECRET` with `openssl rand -base64 32`. Do not reuse the admin password for either one.

### 3. Deploy

Push this repository. Vercel builds and deploys it. The `vercel-build` script tries `prisma migrate deploy` before `next build`. If that migrate step fails, the build still continues, and the first admin visit to My Dashboard creates the new tables. The migrations only add tables and columns. They do not delete existing leads, users, or reports. After a merge, confirm the Vercel production deployment finished; the live site keeps the previous build until that deploy succeeds.

### 4. Run the migrations

On your computer, from this project folder, point the command at the production database and create the tables:

```bash
export DATABASE_URL="postgresql://....the production url...."
npx prisma migrate deploy
```

This creates the tables. It does not delete anything if you run it again later.

### 5. Create the admin and import the leads

In the same terminal, export the other variables (use the same values you saved in Vercel) and run the seed:

```bash
export ADMIN_EMAIL="owner@example.com"
export ADMIN_PASSWORD="the password you chose"
export INGEST_TOKEN="the ingest secret"
export SESSION_SECRET="the session secret"
npm run seed
```

The command prints how many leads were imported and which rows were excluded. Sign in on the deployed site with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The admin's name is H. M. Adil Hussain.

### 6. Invite the employee

1. Sign in as the admin.
2. Open **Team**.
3. Enter the employee's name, email, and a password. Leave the role as **Member**.
4. Send them the site address, that email, and that password.

They can view and update leads, log outreach, and move the pipeline. They cannot add or remove people. You can remove them later from the same Team page. The app will not remove the last admin, and you cannot remove yourself.

### 7. Point the daily lead finder at the two API routes

Use the same `INGEST_TOKEN` in the `Authorization` header. Details and curl examples are below.

## Lead finder API

Both routes require:

```http
Authorization: Bearer YOUR_INGEST_TOKEN
```

A missing or wrong token gets `401` and `{ "error": "Unauthorized" }`. There is no login cookie on these routes.

### POST /api/leads/ingest

Send a JSON **array** of leads. The app dedupes on the post URL (trailing slashes and `utm_*` query params are ignored). The first copy is created. Later copies of the same URL are skipped, including duplicates inside one request.

```bash
curl -s -X POST "$APP_URL/api/leads/ingest" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[
    {
      "postUrl": "https://www.reddit.com/r/example/comments/abc/hiring_a_flutter_dev/",
      "clientName": "Example founder",
      "company": "Example Co",
      "location": "Lahore, Pakistan",
      "platform": "Reddit",
      "category": "mobile app",
      "priority": "High",
      "budget": "$2,000",
      "need": "A Flutter app for deliveries and a small admin dashboard",
      "email": "founder@example.com",
      "phone": "+92 300 0000000",
      "whatsapp": "+92 300 0000000",
      "linkedin": "",
      "website": "https://example.com",
      "otherSocials": "X: @example",
      "message": "Hi, I saw your post about the delivery app...",
      "notes": "Posted today",
      "status": "To contact",
      "dateAdded": "2026-12-14",
      "nextFollowUp": "2026-12-17"
    }
  ]'
```

`postUrl` must be an `http` or `https` URL. `clientName`, `platform`, and `category` are required.

Allowed values:

- `platform`: `X`, `Reddit`, `LinkedIn`, `Freelancer`, `website`, `forum`, `other`
- `category`: `mobile app`, `web`, `dashboard`, `design`, `social media`
- `priority`: `High`, `Med`, `Low` (optional, default Med)
- `status`: `To contact`, `Contacted`, `Replied`, `In discussion`, `Proposal sent`, `Won`, `Lost`, `No response`, `Not a fit` (optional, default To contact)
- `dateAdded`, `nextFollowUp`, `contactedOn`: `YYYY-MM-DD` or omit them

A successful call looks like this:

```json
{
  "created": 1,
  "skipped": 0,
  "results": [
    {
      "postUrl": "https://www.reddit.com/r/example/comments/abc/hiring_a_flutter_dev/",
      "result": "created",
      "id": "cm..."
    }
  ]
}
```

A duplicate looks like this:

```json
{
  "created": 0,
  "skipped": 1,
  "results": [
    {
      "postUrl": "https://www.reddit.com/r/example/comments/abc/hiring_a_flutter_dev/",
      "result": "skipped",
      "reason": "Duplicate URL",
      "id": "cm..."
    }
  ]
}
```

Send at most 200 leads at a time. If the body is not a JSON array, the response is `400`.

### GET /api/leads/export

Returns every lead, including status, the contact fields, follow-up date, and the latest activity. The daily finder uses this to see what already happened.

```bash
curl -s "$APP_URL/api/leads/export" \
  -H "Authorization: Bearer $INGEST_TOKEN"
```

```json
{
  "count": 1,
  "leads": [
    {
      "id": "cm...",
      "status": "To contact",
      "priority": "High",
      "category": "Mobile app",
      "platform": "Reddit",
      "clientName": "Example founder",
      "company": "Example Co",
      "location": "Lahore, Pakistan",
      "need": "A Flutter app for deliveries and a small admin dashboard",
      "budget": "$2,000",
      "postUrl": "https://www.reddit.com/r/example/comments/abc/hiring_a_flutter_dev/",
      "email": "founder@example.com",
      "phone": "+92 300 0000000",
      "whatsapp": "+92 300 0000000",
      "linkedin": "",
      "website": "https://example.com",
      "otherSocials": "X: @example",
      "message": "Hi, I saw your post about the delivery app...",
      "notes": "Posted today",
      "dateAdded": "2026-12-14T12:00:00.000Z",
      "contactedOn": null,
      "nextFollowUp": "2026-12-17",
      "lastActivityAt": "2026-12-14T12:00:00.000Z",
      "assignee": null,
      "hasDirectContact": true,
      "lastActivity": {
        "at": "2026-12-14T12:00:00.000Z",
        "kind": "import",
        "body": "Added by the lead finder.",
        "by": null
      }
    }
  ]
}
```

`hasDirectContact` is true when email, phone, or WhatsApp is filled in. `nextFollowUp` is a calendar date. `lastActivity` is the newest timeline entry, or `null`.

## How follow-ups work

Logging an outreach writes a timeline line and suggests the next follow-up three days later. You can change that date before saving. The dashboard's one-click actions do this immediately:

- **Contacted** sets the status to Contacted (unless the lead is already further along), sets contacted-on if it was empty, and sets the follow-up to three days out.
- **Log reply** moves the lead to Replied and sets the follow-up three days out.
- **Snooze 3d** only moves the follow-up.
- **No response** sets that status and clears the follow-up so it leaves the due list.

"Today" and the weekly activity counts use Pakistan time (Asia/Karachi).

## Roles

- **Admin** can do everything, including adding and removing teammates and deleting a lead. The admin also has **My Dashboard**: today's tasks with Mark Done, trade signals, bot-pushed demo website outreach, Marketing Manager outreach stats, repeating daily tasks, developer work reports, Iqra's outreach performance, LinkedIn, and the trading checklist.
- **Member** can view and update leads, log activity, and assign work. A member whose duty is **OUTREACH** (the Marketing Manager) gets a daily outreach TODO queue on Home: email leads and WhatsApp/phone leads that still need contact or a follow-up. A member cannot open Team, My Dashboard, or call the team or founder APIs.

## Founder dashboard

`/founder` is the admin's daily command center. The assistant pushes tasks onto the checklist, and the admin marks each one **Mark Done** for today. Manual **Add task** and **Add repeating task** forms stay hidden behind **+ Add manually**. Tasks are stored in `FounderTodo`. Marking a teammate's report reviewed is stored in `ReportReview`. Demo businesses live in `DemoOutreach` and are pushed by the assistant; the founder does not add them by hand. Repeating daily tasks live in `DailyTaskTemplate`. Suggested trades live in `TradeSignal`. Those tables are added by the founder migrations. Existing `/api/leads/ingest` and `/api/leads/export` routes are unchanged.

Lead outreach execution is the Marketing Manager's job. `/founder` shows **Outreach Stats** only: total leads, done / contacted, remaining, plus email and WhatsApp/phone done vs not done.

Pakistan time (`Asia/Karachi`) decides today. The previous working day skips Sunday. Saturday still counts as a working day.

When My Dashboard loads, it creates today's active repeating tasks if they are not already there, seeds the current Dubai demo outreach items if those demo URLs are missing, and keeps unfinished earlier tasks visible with a carried-over badge. The repeating `outreach-leads` task is now **Review Marketing Manager outreach stats**, so the founder's own list stays on founder work.

Developers such as Azam, Adnan, and Hassan show attendance plus the previous working day and today work-report text. Iqra and other outreach teammates keep the leads-contacted / replies / proposals / won view.

Other AI platforms can use the same ingest token. The paste-ready commands and the Codex prompt are in `FOUNDER-INGEST.md`. `GET /api/founder/snapshot` returns today's todos, outreach, approval work, repeating tasks, and the LinkedIn draft. Ingest can add outreach without a demo URL, mark a todo done, and post a published package URL only after Adil has approved that work on the dashboard.

### GET and POST /api/founder/todos

The assistant can list and push founder tasks with the same bearer token as lead ingest. An admin session cookie still works for the dashboard.

```http
Authorization: Bearer YOUR_INGEST_TOKEN
```

`GET` returns `{ "todos": [ ... ] }` for the owner admin and creates today's repeating tasks if they are missing.

`POST` accepts one task object, an array of tasks, or `{ "tasks": [ ... ] }`. Repeated pushes skip a task that already has the same `routineKey` + `routineDate`, or the same `title` + `dueDate` when those are present. `dueDate` and `routineDate` use `YYYY-MM-DD`. If `dueDate` is omitted, today in Pakistan is used.

```bash
curl -s -X POST "$APP_URL/api/founder/todos" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Send the revised proposal to Acme",
    "detail": "Include the Flutter timeline and the support retainer.",
    "category": "OUTREACH",
    "priority": "HIGH",
    "dueDate": "2026-12-27",
    "routineKey": "acme-proposal",
    "routineDate": "2026-12-27"
  }'
```

A single-object push returns `{ "todo": { ... }, "result": "created" | "skipped", "created": 1, "skipped": 0 }`. An array returns `{ "created", "skipped", "results" }`.

```bash
curl -s -X POST "$APP_URL/api/founder/todos" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[
    { "title": "Review overnight trade notes", "category": "TRADING", "priority": "HIGH", "dueDate": "2026-12-27" },
    { "title": "Call the Dubai salon lead", "category": "OUTREACH", "dueDate": "2026-12-27" }
  ]'
```

### GET and POST /api/founder/daily-tasks

The assistant can list and upsert repeating daily task templates with the same bearer token. `GET` returns `{ "templates": [ ... ] }`. `POST` accepts one object, an array, or `{ "templates": [ ... ] }`. Send optional `key` to upsert the same template on later pushes. If `key` is omitted, an existing template with the same title is updated.

```bash
curl -s "$APP_URL/api/founder/daily-tasks" \
  -H "Authorization: Bearer $INGEST_TOKEN"
```

```bash
curl -s -X POST "$APP_URL/api/founder/daily-tasks" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "review-pipeline",
    "title": "Review the open sales pipeline",
    "detail": "Check overdue follow-ups and proposals waiting on a reply.",
    "category": "OUTREACH",
    "priority": "HIGH",
    "active": true
  }'
```

A single-object upsert returns `{ "template": { ... }, "result": "created" | "updated", "created": 1, "updated": 0 }`. After a create or update, today's instance of an active template is generated if it is not already on the list.

### POST /api/founder/demo-outreach

The daily demo finder can push new demo businesses with the same bearer token as lead ingest. `/founder` has no manual add form; the founder copies the message and marks each card **Mark Reached / Done**.

```http
Authorization: Bearer YOUR_INGEST_TOKEN
```

The route dedupes on `demoUrl`. Send one object, an array, or `{ "items": [ ... ] }`.

### POST /api/founder/trade-signals

The trading bot can push suggested trades with the same bearer token. Send one object or an array. Each item is upserted on `signalKey` (or `symbol-direction-date` when the key is omitted). An existing accepted, rejected, or done status stays unless `forceStatus: true` is sent. The founder accepts, rejects, or marks a trade done from My Dashboard.

```bash
curl -s -X POST "$APP_URL/api/founder/trade-signals" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "signalKey": "ETHUSD-buy-2026-12-23",
    "symbol": "ETHUSD",
    "category": "v3",
    "direction": "Buy",
    "timeframe": "4H",
    "orderType": "limit",
    "entry": "3420",
    "sl": "3360",
    "tp1": "3480",
    "tp2": "3540",
    "risk": "1%"
  }'
```

```bash
curl -s -X POST "$APP_URL/api/founder/demo-outreach" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "businessName": "Example Salon",
    "businessArea": "Deira, Dubai",
    "category": "Salon",
    "demoUrl": "https://example.com/demo/",
    "contactPhone": "+971 50 000 0000",
    "contactEmail": "hello@example.com",
    "outreachMessage": "Hello, I made a starter demo website for you..."
  }'
```

### GET and POST /api/founder/linkedin-post

The daily LinkedIn drafter can upsert today's ready post with the same bearer token. `dateKey` defaults to today's Pakistan date. Optional `imageUrl` accepts an `https://` URL or a `data:image/...` URL. Optional `hashtags` accepts a string such as `"#Flutter #AI #MobileDev"` or an array of tags. `GET` returns `{ "post": ... }` for today, or `?dateKey=YYYY-MM-DD`. Admin session `PATCH` can mark `status: "posted"`, which also checks off today's Daily LinkedIn Post todo. **Copy Post** on `/founder` copies the post body and hashtags together.

```bash
curl -s -X POST "$APP_URL/api/founder/linkedin-post" \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "AI in Flutter delivery this week",
    "content": "On-device models and coding agents are changing how we ship POS and clinic apps...",
    "trendSource": "https://example.com/flutter-ai",
    "imageUrl": "https://example.com/linkedin/flutter-ai.png",
    "hashtags": "#Flutter #AI #MobileDev",
    "competitorAngle": "Studios that still write every screen by hand lose a day on boilerplate."
  }'
```

`hashtags` may also be sent as `["Flutter", "AI", "MobileDev"]`.
