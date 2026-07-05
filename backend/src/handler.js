// API Lambda: API Gateway HTTP API (payload v2) with a Cognito JWT
// authorizer in front. The user identity is the JWT `sub` claim.

import { route } from './router.js';
import { dynamoStore } from './store-dynamo.js';
import { upsertReminderSchedule } from './scheduler.js';

export async function handler(event) {
  // Keep-warm ping (from the scheduled EventBridge rule) — just return so the
  // container stays hot and real requests skip the cold-start penalty.
  if (event?.warmup) return { statusCode: 200, body: 'warm' };

  const claims = event.requestContext?.authorizer?.jwt?.claims;
  const user = claims?.sub;
  if (!user) return { statusCode: 401, body: JSON.stringify({ error: 'unauthenticated' }) };

  let body = null;
  if (event.body) {
    try {
      body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body);
    } catch {
      return { statusCode: 400, body: JSON.stringify({ error: 'invalid JSON' }) };
    }
  }

  const out = await route(
    dynamoStore,
    user,
    event.requestContext.http.method,
    event.rawPath,
    body,
    { onReminderSaved: upsertReminderSchedule }
  );

  return {
    statusCode: out.status,
    headers: { 'Content-Type': 'application/json' },
    body: out.body === null ? '' : JSON.stringify(out.body),
  };
}
