# Ember backend

Serverless backend for the Ember day-page app, following the handoff's AWS notes, plus a zero-dependency local dev API so the frontend runs end-to-end without an AWS account.

```
backend/
  src/        Lambda code (shared with local dev)
    router.js        route logic (shared: Lambda + local server)
    store-dynamo.js  DynamoDB single-table store
    handler.js       API Lambda (API Gateway HTTP API + Cognito JWT)
    scheduler.js     per-user EventBridge check-in schedules
    notify.js        reminder notifier → SNS
    rollover.js      nightly roll-over (recurring + carry-forward)
  local/      local dev API (no dependencies)
    server.js        http://localhost:8787, JSON-file persistence (db.json)
    seed.js          the design's Friday · July 4 seed data
  infra/      CDK app (one stack)
  ci/         sample GitHub Actions deploy workflow
```

## Local development

```sh
node backend/local/server.js        # API on :8787 (or: npm run dev in backend/)
npm run dev                         # in ember-app/ — Vite proxies /api → :8787
```

Auth is faked locally: the frontend sends an `x-user` header (the email typed at onboarding, default `demo`); each user gets their own seeded data in `local/db.json`. Delete `db.json` to reset. In the cloud the Cognito JWT `sub` claim plays this role — same routes, same code path through `src/router.js`.

## API

All routes require auth (JWT in the cloud, `x-user` locally).

| Route | Purpose |
| --- | --- |
| `GET /api/bootstrap/:date` | tasks + projects + reminder + day note in one call |
| `POST /api/tasks` · `PATCH/DELETE /api/tasks/:id` | task CRUD |
| `GET /api/projects` · `PUT /api/projects/:id` | project shelves |
| `GET/PUT /api/reminder` | daily check-in settings (PUT also (re)writes the user's EventBridge schedule in the cloud) |
| `GET/PUT /api/note/:date` | the day's words |
| `POST /api/photos` | pre-signed S3 upload/view URLs (day-note photos) |

## Cloud architecture (CDK stack `EmberStack`)

- **DynamoDB** single table — `PK USER#<sub>`, `SK TASK#<id> | PROJECT#<id> | NOTE#<date> | REMINDER`; GSI1 on due date for "due today".
- **Cognito** user pool (email sign-in; Apple/Google federation slots in via `UserPoolIdentityProvider*` once provider credentials exist).
- **API Gateway HTTP API** with Cognito JWT authorizer → **API Lambda** → DynamoDB.
- **EventBridge**: nightly cron → roll-over Lambda (materialize recurring tasks, carry unfinished ones forward); one Scheduler schedule per user for the daily check-in, written when reminder settings are saved → notifier Lambda → **SNS** topic ("How was today?" fan-out to push/email).
- **S3**: private photos bucket (pre-signed URLs only) and private site bucket behind **CloudFront** (OAC).

## Deploy

Requires Node 18+ and AWS credentials. Nothing has been deployed; this is ready-to-deploy code.

```sh
cd backend/infra
npm install
npx cdk bootstrap        # once per account/region
npx cdk deploy
```

Then build and upload the frontend (see `ci/deploy.yml` for the GitHub Actions version):

```sh
cd ember-app && npm run build
aws s3 sync dist "s3://<SiteBucket output>"
aws cloudfront create-invalidation --distribution-id <id> --paths '/*'
```

Frontend auth is wired: when built with `VITE_API_URL`, the app uses Cognito SRP sign-in (`amazon-cognito-identity-js`) at the onboarding sign-in step — sign-up sends an email verification code, sign-in issues the JWT sent as the `Authorization` header. A fresh account gets the design's seed day page materialized through the API on first bootstrap. To test the deployed cloud path from a local dev server: `npx vite --mode cloud` in `ember-app/` (reads `.env.cloud`).

Note: API Gateway answers CORS preflights itself; the `/api/{proxy+}` route deliberately registers explicit methods without OPTIONS, because an ANY route with a JWT authorizer would 401 the preflight.
