// DynamoDB single-table store, per the handoff notes:
//   PK USER#<sub> · SK TASK#<id> | PROJECT#<id> | NOTE#<date> | REMINDER
//   GSI1 (due-today lookups): GSI1PK USER#<sub>#DUE, GSI1SK <due>
// The AWS SDK v3 is provided by the Node.js Lambda runtime.

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient, QueryCommand, GetCommand, PutCommand, DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const TABLE = process.env.TABLE_NAME;
const PHOTOS_BUCKET = process.env.PHOTOS_BUCKET;

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});

const pk = (u) => `USER#${u}`;

async function queryPrefix(user, prefix) {
  const items = [];
  let cursor;
  do {
    const page = await ddb.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :p AND begins_with(SK, :s)',
      ExpressionAttributeValues: { ':p': pk(user), ':s': prefix },
      ExclusiveStartKey: cursor,
    }));
    items.push(...(page.Items ?? []));
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  return items;
}

const strip = ({ PK, SK, GSI1PK, GSI1SK, ...rest }) => rest;

export const dynamoStore = {
  async listTasks(user) {
    return (await queryPrefix(user, 'TASK#')).map(strip);
  },
  async getTask(user, id) {
    const out = await ddb.send(new GetCommand({ TableName: TABLE, Key: { PK: pk(user), SK: `TASK#${id}` } }));
    return out.Item ? strip(out.Item) : null;
  },
  async putTask(user, task) {
    const item = { PK: pk(user), SK: `TASK#${task.id}`, ...task };
    if (task.due) {
      item.GSI1PK = `${pk(user)}#DUE`;
      item.GSI1SK = task.due;
    }
    await ddb.send(new PutCommand({ TableName: TABLE, Item: item }));
  },
  async deleteTask(user, id) {
    await ddb.send(new DeleteCommand({ TableName: TABLE, Key: { PK: pk(user), SK: `TASK#${id}` } }));
  },
  async listProjects(user) {
    return (await queryPrefix(user, 'PROJECT#')).map(strip);
  },
  async putProject(user, project) {
    await ddb.send(new PutCommand({
      TableName: TABLE,
      Item: { PK: pk(user), SK: `PROJECT#${project.id}`, ...project },
    }));
  },
  async getReminder(user) {
    const out = await ddb.send(new GetCommand({ TableName: TABLE, Key: { PK: pk(user), SK: 'REMINDER' } }));
    return out.Item ? strip(out.Item).reminder : null;
  },
  async putReminder(user, reminder) {
    await ddb.send(new PutCommand({ TableName: TABLE, Item: { PK: pk(user), SK: 'REMINDER', reminder } }));
  },
  async getNote(user, date) {
    const out = await ddb.send(new GetCommand({ TableName: TABLE, Key: { PK: pk(user), SK: `NOTE#${date}` } }));
    return out.Item ? strip(out.Item).text : '';
  },
  async putNote(user, date, text) {
    await ddb.send(new PutCommand({ TableName: TABLE, Item: { PK: pk(user), SK: `NOTE#${date}`, text } }));
  },
  async presignPhotoUpload(user, contentType) {
    const key = `photos/${user}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({ Bucket: PHOTOS_BUCKET, Key: key, ContentType: contentType }),
      { expiresIn: 300 }
    );
    return { uploadUrl, key, contentType };
  },
  async presignPhotoView(user, key) {
    return getSignedUrl(s3, new GetObjectCommand({ Bucket: PHOTOS_BUCKET, Key: key }), { expiresIn: 3600 });
  },
  async deletePhoto(user, key) {
    await s3.send(new DeleteObjectCommand({ Bucket: PHOTOS_BUCKET, Key: key }));
  },
};
