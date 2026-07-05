// Nightly roll-over (EventBridge cron → this Lambda), per the handoff:
// materialize recurring tasks and migrate unfinished tasks to the new day.

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoStore } from './store-dynamo.js';
import { newId } from './router.js';

const TABLE = process.env.TABLE_NAME;
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

async function allUsers() {
  const users = new Set();
  let cursor;
  do {
    const page = await ddb.send(new ScanCommand({
      TableName: TABLE,
      ProjectionExpression: 'PK',
      ExclusiveStartKey: cursor,
    }));
    for (const item of page.Items ?? []) users.add(item.PK.replace(/^USER#/, ''));
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  return [...users];
}

export async function handler() {
  const today = new Date().toISOString().slice(0, 10);

  for (const user of await allUsers()) {
    const tasks = await dynamoStore.listTasks(user);

    for (const task of tasks) {
      if (task.date === today) continue;

      if (task.rec) {
        // Recurring → fresh unchecked copy on today's page; drop the stale
        // copy unless it was finished (finished pages keep their history).
        await dynamoStore.putTask(user, {
          ...task, id: newId('t'), date: today, done: false, moved: false, ord: Date.now(),
        });
        if (!task.done) await dynamoStore.deleteTask(user, task.id);
      } else if (!task.done) {
        // Unfinished one-off (including "moved to tomorrow") → carry forward.
        await dynamoStore.putTask(user, { ...task, date: today, moved: false, due: '' });
      }
      // Finished one-offs stay on their day page as history.
    }
  }
}
