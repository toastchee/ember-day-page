// Writes one EventBridge Scheduler schedule per user when reminder settings
// are saved (per the handoff: "Daily check-in reminder = one schedule per
// user, written when the user saves reminder settings").

import {
  SchedulerClient, CreateScheduleCommand, UpdateScheduleCommand, DeleteScheduleCommand,
} from '@aws-sdk/client-scheduler';

const scheduler = new SchedulerClient({});

const GROUP = process.env.SCHEDULE_GROUP;
const NOTIFY_ARN = process.env.NOTIFY_FN_ARN;
const ROLE_ARN = process.env.SCHEDULER_ROLE_ARN;

// '9:00 pm' -> { hour: 21, minute: 0 }
function parseTime(t) {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(t.trim());
  if (!m) return { hour: 21, minute: 0 };
  let hour = Number(m[1]) % 12;
  if (m[3].toLowerCase() === 'pm') hour += 12;
  return { hour, minute: Number(m[2]) };
}

// dayFlags are Mon..Sun; EventBridge cron day-of-week is 1=Sun..7=Sat.
function cronDays(dayFlags) {
  const ebDow = [2, 3, 4, 5, 6, 7, 1];
  const days = dayFlags.flatMap((on, i) => (on ? [ebDow[i]] : []));
  return days.length ? days.join(',') : null;
}

export async function upsertReminderSchedule(user, reminder) {
  if (!GROUP || !NOTIFY_ARN || !ROLE_ARN) return; // not configured (e.g. local)
  const name = `ember-checkin-${user}`.slice(0, 64);
  const days = cronDays(reminder.dayFlags);

  if (!reminder.on || !days) {
    try {
      await scheduler.send(new DeleteScheduleCommand({ Name: name, GroupName: GROUP }));
    } catch (err) {
      if (err.name !== 'ResourceNotFoundException') throw err;
    }
    return;
  }

  const { hour, minute } = parseTime(reminder.time);
  const input = {
    Name: name,
    GroupName: GROUP,
    ScheduleExpression: `cron(${minute} ${hour} ? * ${days} *)`,
    ScheduleExpressionTimezone: process.env.USER_TIMEZONE || 'America/New_York',
    FlexibleTimeWindow: { Mode: 'OFF' },
    Target: {
      Arn: NOTIFY_ARN,
      RoleArn: ROLE_ARN,
      Input: JSON.stringify({ user, kind: 'daily-checkin' }),
    },
  };
  try {
    await scheduler.send(new CreateScheduleCommand(input));
  } catch (err) {
    if (err.name !== 'ConflictException') throw err;
    await scheduler.send(new UpdateScheduleCommand(input));
  }
}
