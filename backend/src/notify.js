// Reminder notifier: invoked by each user's EventBridge schedule.
// Publishes the daily check-in nudge to SNS ("How was today?" — the app's
// push/email fan-out subscribes to this topic).

import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const sns = new SNSClient({});

export async function handler(event) {
  const user = event?.user;
  if (!user) return;
  await sns.send(new PublishCommand({
    TopicArn: process.env.TOPIC_ARN,
    Subject: 'Ember — daily check-in',
    Message: JSON.stringify({
      user,
      kind: 'daily-checkin',
      title: 'How was today?',
      body: 'The page is waiting — a line or two is plenty.',
      deepLink: 'ember://today/journal',
    }),
    MessageAttributes: {
      user: { DataType: 'String', StringValue: user },
    },
  }));
}
