#!/usr/bin/env node
/**
 * Temporary Demo Seeder & Cleanup Helper for Real-App Showcase Videos.
 *
 * Usage:
 *   node scripts/video/demo-seed.mjs seed <email>
 *   node scripts/video/demo-seed.mjs reset-today <email>
 *   node scripts/video/demo-seed.mjs cleanup <email>
 */
import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import { neon } from '@neondatabase/serverless';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL in .env.local');
  process.exit(1);
}

const sql = neon(DATABASE_URL);
const [, , command, emailArg] = process.argv;

if (!command || !emailArg) {
  console.error('Usage: node scripts/video/demo-seed.mjs <seed|reset-today|cleanup> <email>');
  process.exit(1);
}

const email = emailArg.trim().toLowerCase();

/** Same convention as src/lib/date-utils.ts toStoredDay(): 10:00 UTC so every TZ sees the same day. */
function storedDayOffset(offsetDays) {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays, 10, 0, 0, 0));
  return d;
}

function dayKeyOffset(offsetDays) {
  return storedDayOffset(offsetDays).toISOString().slice(0, 10);
}

async function seed() {
  const authRows = await sql`
    SELECT id, name, email, image
    FROM neon_auth."user"
    WHERE lower(email) = ${email}
    LIMIT 1
  `;
  if (authRows.length === 0) {
    throw new Error(`No user found in neon_auth.user for email: ${email}`);
  }
  const authUser = authRows[0];
  const userId = authUser.id;
  const nowYear = new Date().getUTCFullYear();
  const reviewYear = nowYear - 1;
  const planYear = nowYear;

  // Ensure row exists in public.users and write rich settings
  const vacFrom = dayKeyOffset(28);
  const vacTo = dayKeyOffset(32);
  const settings = {
    dayStartsAt: 4,
    finishFrom: 19,
    view: 'days',
    showStreaks: true,
    showLapses: true,
    goalOnCard: false,
    showWords: true,
    keptLast: false,
    celebrate: true,
    sounds: true,
    tones: {
      kept: 'chime',
      takenBack: 'soft',
      dayDone: 'chord',
      timerDone: 'bell',
    },
    daysOff: [{ from: vacFrom, to: vacTo, name: 'Mountain reset' }],
    wheelPreset: 'spark',
    questLengths: true,
  };

  await sql`
    INSERT INTO users (id, name, email, image, settings, "createdAt", "updatedAt")
    VALUES (${userId}, ${authUser.name || 'Alex'}, ${authUser.email}, ${authUser.image || null}, ${JSON.stringify(settings)}::json, now(), now())
    ON CONFLICT (id) DO UPDATE
    SET settings = ${JSON.stringify(settings)}::json, "updatedAt" = now()
  `;

  // Clear any prior demo rows for this user id
  await sql`DELETE FROM "promiseNote" WHERE "userId" = ${userId}`;
  await sql`DELETE FROM "promiseAmount" WHERE "userId" = ${userId}`;
  await sql`DELETE FROM "promiseLog" WHERE "userId" = ${userId}`;
  await sql`DELETE FROM "dailyLog" WHERE "userId" = ${userId}`;
  await sql`DELETE FROM "weeklyReview" WHERE "userId" = ${userId}`;
  await sql`DELETE FROM "monthlyReview" WHERE "userId" = ${userId}`;
  await sql`DELETE FROM sprint WHERE "userId" = ${userId}`;
  await sql`DELETE FROM planning WHERE "userId" = ${userId}`;
  await sql`DELETE FROM "yearlyReview" WHERE "userId" = ${userId}`;

  // 1. Yearly Review (2026)
  const ratingsPrev = {
    body: 5, mind: 6, soul: 6, romance: 7, family: 8,
    friends: 7, mission: 6, money: 7, growth: 6, joy: 5,
  };
  const wheelWins = {
    body: 'Consistent morning walks in autumn felt effortless.',
    mind: 'Read 14 books before sleep.',
    mission: 'Shipped two projects I actually cared about.',
    family: 'Called parents every Sunday evening.',
  };
  const wheelGaps = {
    body: 'Too many weeks of late-night screen scrolling.',
    joy: 'Barely left open afternoons without a plan.',
    growth: 'Started writing three times, stopped after a week.',
  };

  await sql`
    INSERT INTO "yearlyReview" (id, "userId", year, status, "currentStep", "wheelRatings", "wheelWins", "wheelGaps", wins, "otherDetails", "completedAt", "createdAt", "updatedAt")
    VALUES (
      ${crypto.randomUUID()}, ${userId}, ${reviewYear}, 'completed', 3,
      ${JSON.stringify(ratingsPrev)}::json,
      ${JSON.stringify(wheelWins)}::json,
      ${JSON.stringify(wheelGaps)}::json,
      ${JSON.stringify(['Kept Sunday calls all year', 'Finished two meaningful launches', 'Cut mindless news checking'])}::json,
      'Small promises kept daily beat ambitious resolutions every time.',
      now(), now(), now()
    )
  `;

  // 2. Yearly Plan (2027)
  const targetRatings = {
    body: 8, mind: 8, soul: 7, romance: 8, family: 9,
    friends: 8, mission: 9, money: 8, growth: 8, joy: 8,
  };
  const goal1Id = crypto.randomUUID();
  const goal2Id = crypto.randomUUID();
  const goal3Id = crypto.randomUUID();
  const annualGoals = [
    {
      id: goal1Id,
      text: 'Move outside every morning before screens',
      category: 'body',
      whyMatters: 'Energy sets the ceiling for everything else I build.',
      definitionOfDone: 'Walk or run at least 20 minutes on 200+ mornings.',
    },
    {
      id: goal2Id,
      text: 'Write and publish one clear essay a month',
      category: 'growth',
      whyMatters: 'Writing sharpens how I think and what I notice.',
      definitionOfDone: '250 words daily, 12 published essays by December.',
    },
    {
      id: goal3Id,
      text: 'Protect quiet evenings and deep sleep',
      category: 'mind',
      whyMatters: 'Calm mornings begin the night before.',
      definitionOfDone: 'Phone charges in the kitchen at least 6 nights a week.',
    },
  ];
  const futureIdentity = 'I am someone who keeps small daily promises, finishes deep work before noon, and protects energy with honest data.';

  await sql`
    INSERT INTO planning (
      id, "userId", year, "currentModule", "currentStep", "currentGoalIndex", status,
      "wheelOfLife", "targetWheelOfLife", "futureIdentity",
      goals, "annualGoalIds", "annualGoals", "antiGoals", "commitmentStatement",
      "completedAt", "createdAt", "updatedAt"
    )
    VALUES (
      ${crypto.randomUUID()}, ${userId}, ${planYear}, 3, 8, 0, 'completed',
      ${JSON.stringify(ratingsPrev)}::json,
      ${JSON.stringify(targetRatings)}::json,
      ${futureIdentity},
      ${JSON.stringify(annualGoals)}::json,
      ${JSON.stringify([goal1Id, goal2Id, goal3Id])}::json,
      ${JSON.stringify(annualGoals)}::json,
      ${JSON.stringify(['I refuse to stack five new habits at once.', 'I refuse to mistake busyness for progress.'])}::json,
      'Fewer promises, recorded honestly, every single day.',
      now(), now(), now()
    )
  `;

  // 3. Past Completed Experiment ("Morning Anchor", ended 30 days ago)
  const pastSprintId = crypto.randomUUID();
  const pastStart = storedDayOffset(-58);
  const pastEnd = storedDayOffset(-30);
  const pastEndedOn = dayKeyOffset(-30);
  const pastGoalId = crypto.randomUUID();
  const pastPromiseId = crypto.randomUUID();

  await sql`
    INSERT INTO sprint (id, "userId", name, "startDate", "endDate", active, decision, "decisionNote", "endedOn", question, "betDays", "createdAt", "updatedAt")
    VALUES (
      ${pastSprintId}, ${userId}, 'Morning Anchor', ${pastStart.toISOString()}, ${pastEnd.toISOString()}, false,
      'persist', 'Walking before screens worked 86% of days — keeping it and adding daily writing.',
      ${pastEndedOn}, 'Can a 15-minute walk before coffee stabilize my morning energy?', 21,
      now(), now()
    )
  `;
  await sql`
    INSERT INTO "sprintGoal" (id, "sprintId", "goalId", "goalText", "sortOrder", "createdAt")
    VALUES (${pastGoalId}, ${pastSprintId}, ${goal1Id}, ${annualGoals[0].text}, 0, now())
  `;
  await sql`
    INSERT INTO promise (id, "sprintId", "sprintGoalId", text, type, "scheduleDays", kind, cue, "groupName", color, icon, "sortOrder", "createdAt", "updatedAt")
    VALUES (
      ${pastPromiseId}, ${pastSprintId}, ${pastGoalId}, 'Walk outside 20 min', 'daily',
      ARRAY[0,1,2,3,4,5,6]::integer[], 'do', 'After first glass of water', 'Morning', 'green', 'walk', 0, now(), now()
    )
  `;

  // Seed a few historical logs for the completed experiment so its metrics look real
  for (let offset = -56; offset <= -31; offset++) {
    const dt = storedDayOffset(offset);
    const kept = (Math.abs(offset) % 7) !== 3; // ~85%
    await sql`
      INSERT INTO "promiseLog" (id, "userId", "promiseId", date, completed, "createdAt")
      VALUES (${crypto.randomUUID()}, ${userId}, ${pastPromiseId}, ${dt.toISOString()}, ${kept}, now())
    `;
  }

  // 4. Active Experiment ("Quiet Mornings", 21 days ago -> 7 days from now = 28-day experiment)
  const activeSprintId = crypto.randomUUID();
  const activeStart = storedDayOffset(-21);
  const activeEnd = storedDayOffset(7);
  const sg1 = crypto.randomUUID();
  const sg2 = crypto.randomUUID();
  const sg3 = crypto.randomUUID();

  await sql`
    INSERT INTO sprint (id, "userId", name, "startDate", "endDate", active, question, "betDays", "createdAt", "updatedAt")
    VALUES (
      ${activeSprintId}, ${userId}, 'Quiet Mornings', ${activeStart.toISOString()}, ${activeEnd.toISOString()}, true,
      'Does 20 min outside before screens double my morning focus?', 22,
      now(), now()
    )
  `;

  await sql`
    INSERT INTO "sprintGoal" (id, "sprintId", "goalId", "goalText", "sortOrder", "createdAt") VALUES
      (${sg1}, ${activeSprintId}, ${goal1Id}, ${annualGoals[0].text}, 0, now()),
      (${sg2}, ${activeSprintId}, ${goal2Id}, ${annualGoals[1].text}, 1, now()),
      (${sg3}, ${activeSprintId}, ${goal3Id}, ${annualGoals[2].text}, 2, now())
  `;

  const p1 = crypto.randomUUID();
  const p2 = crypto.randomUUID();
  const p3 = crypto.randomUUID();

  await sql`
    INSERT INTO promise (id, "sprintId", "sprintGoalId", text, type, "scheduleDays", kind, cue, "groupName", color, icon, "seriesId", "sortOrder", "createdAt", "updatedAt") VALUES
      (${p1}, ${activeSprintId}, ${sg1}, 'Walk outside 20 min', 'daily', ARRAY[0,1,2,3,4,5,6]::integer[], 'do', 'After first glass of water', 'Morning', 'green', 'walk', ${pastPromiseId}, 0, now(), now()),
      (${p2}, ${activeSprintId}, ${sg2}, 'Write 250 words', 'daily', ARRAY[0,1,2,3,4,5,6]::integer[], 'do', 'Before opening Slack', 'Morning', 'blue', 'pen', NULL, 1, now(), now()),
      (${p3}, ${activeSprintId}, ${sg3}, 'Phone in kitchen by 10 PM', 'daily', ARRAY[0,1,2,3,4,5,6]::integer[], 'do', 'Before brushing teeth', 'Evening', 'violet', 'phone', NULL, 2, now(), now())
  `;

  // 21 days of rich dailyLog + promiseLog + promiseNote (offsets -21 .. -1)
  const wins = [
    'Finished deep work before noon.',
    'Crisp walk along the park loop.',
    'Wrote 340 words in one sitting.',
    'Quiet evening with a book.',
    'Zero doomscrolling before bed.',
    'Clear head all afternoon.',
    'Shipped the draft ahead of schedule.',
  ];
  const proofs = [
    '2.1 km walk · 310 words drafted',
    'Drafted outline before checking email',
    'Phone stayed on kitchen counter overnight',
    'Morning walk at 7:15 AM, 45 min focus block',
    'Wrote 285 words on the yearly essay',
    'Hit 3/3 promises before 8 PM',
    'Slept 7.5h, calm start to the morning',
  ];

  // Deterministic pattern so the grid looks realistic (~85% kept, varied energy 2..5)
  const keptMap = {
    '-21': [true, true, true],
    '-20': [true, true, false],
    '-19': [true, true, true],
    '-18': [true, false, true],
    '-17': [true, true, true],
    '-16': [true, true, true],
    '-15': [false, true, true],
    '-14': [true, true, true],
    '-13': [true, true, true],
    '-12': [true, false, false], // late night day (energy 2)
    '-11': [true, true, true],
    '-10': [true, true, true],
    '-9': [true, true, true],
    '-8': [true, true, false],
    '-7': [true, true, true],
    '-6': [true, true, true],
    '-5': [true, true, true],
    '-4': [true, false, true],
    '-3': [true, true, true],
    '-2': [true, true, true],
    '-1': [true, true, true],
  };

  for (let offset = -21; offset <= -1; offset++) {
    const dt = storedDayOffset(offset);
    const [k1, k2, k3] = keptMap[String(offset)] || [true, true, true];
    const isLowDay = offset === -12;
    const energy = isLowDay ? 2 : (k1 && k2 && k3 ? (offset % 2 === 0 ? 5 : 4) : 3);
    const blocker = isLowDay ? 'Late night' : (!k2 ? 'Meetings' : null);
    const win = wins[Math.abs(offset) % wins.length];
    const proof = proofs[Math.abs(offset) % proofs.length];
    const logId = crypto.randomUUID();

    await sql`
      INSERT INTO "dailyLog" (id, "userId", "sprintId", date, energy, "mainGoalId", "blockerTag", win, proof, noticed, "createdAt", "updatedAt")
      VALUES (
        ${logId}, ${userId}, ${activeSprintId}, ${dt.toISOString()}, ${energy}, ${goal1Id},
        ${blocker}, ${win}, ${proof},
        ${isLowDay ? 'Late dinners directly hurt next-morning writing.' : null},
        now(), now()
      )
    `;

    await sql`
      INSERT INTO "promiseLog" (id, "userId", "promiseId", date, "dailyLogId", completed, "createdAt") VALUES
        (${crypto.randomUUID()}, ${userId}, ${p1}, ${dt.toISOString()}, ${logId}, ${k1}, now()),
        (${crypto.randomUUID()}, ${userId}, ${p2}, ${dt.toISOString()}, ${logId}, ${k2}, now()),
        (${crypto.randomUUID()}, ${userId}, ${p3}, ${dt.toISOString()}, ${logId}, ${k3}, now())
    `;

    if (offset === -1) {
      await sql`
        INSERT INTO "promiseNote" (id, "userId", "promiseId", date, text, "createdAt", "updatedAt")
        VALUES (${crypto.randomUUID()}, ${userId}, ${p2}, ${dt.toISOString()}, 'Drafted the opening section without editing.', now(), now())
      `;
    }
  }

  // For TODAY (offset 0): seed ONLY promise #1 (Walk outside 20 min) as kept -> 1/3!
  const todayDt = storedDayOffset(0);
  const todayLogId = crypto.randomUUID();
  await sql`
    INSERT INTO "dailyLog" (id, "userId", "sprintId", date, energy, "mainGoalId", win, "createdAt", "updatedAt")
    VALUES (${todayLogId}, ${userId}, ${activeSprintId}, ${todayDt.toISOString()}, NULL, ${goal1Id}, NULL, now(), now())
  `;
  await sql`
    INSERT INTO "promiseLog" (id, "userId", "promiseId", date, "dailyLogId", completed, "createdAt")
    VALUES (${crypto.randomUUID()}, ${userId}, ${p1}, ${todayDt.toISOString()}, ${todayLogId}, true, now())
  `;

  console.log(JSON.stringify({ ok: true, userId, email, promises: { p1, p2, p3 }, activeSprintId }));
}

async function resetToday() {
  const userRows = await sql`SELECT id FROM users WHERE lower(email) = ${email} LIMIT 1`;
  if (userRows.length === 0) throw new Error(`No user found for ${email}`);
  const userId = userRows[0].id;
  const todayDt = storedDayOffset(0);
  const todayIso = todayDt.toISOString();

  // Remove today's promise logs & clear dailyLog fields, then keep only the first promise ("Walk outside 20 min")
  await sql`DELETE FROM "promiseLog" WHERE "userId" = ${userId} AND date = ${todayIso}`;
  await sql`
    UPDATE "dailyLog"
    SET energy = NULL, win = NULL, proof = NULL, "blockerTag" = NULL, noticed = NULL, "updatedAt" = now()
    WHERE "userId" = ${userId} AND date = ${todayIso}
  `;
  const [p1Row] = await sql`
    SELECT p.id, s.id AS "sprintId"
    FROM promise p
    JOIN sprint s ON s.id = p."sprintId"
    WHERE s."userId" = ${userId} AND s.active = true AND p."sortOrder" = 0
    LIMIT 1
  `;
  const [logRow] = await sql`
    SELECT id FROM "dailyLog" WHERE "userId" = ${userId} AND date = ${todayIso} LIMIT 1
  `;
  if (p1Row) {
    await sql`
      INSERT INTO "promiseLog" (id, "userId", "promiseId", date, "dailyLogId", completed, "createdAt")
      VALUES (${crypto.randomUUID()}, ${userId}, ${p1Row.id}, ${todayIso}, ${logRow?.id || null}, true, now())
    `;
  }
  console.log(JSON.stringify({ ok: true, resetToday: todayIso }));
}

async function cleanup() {
  const authRows = await sql`SELECT id, email FROM neon_auth."user" WHERE lower(email) = ${email}`;
  const appRows = await sql`SELECT id, email FROM users WHERE lower(email) = ${email}`;
  const ids = [...new Set([...authRows.map((r) => r.id), ...appRows.map((r) => r.id)])];

  const deleteOpt = async (fn) => {
    try {
      await fn();
    } catch (err) {
      if (err?.code !== '42P01') throw err;
    }
  };

  for (const userId of ids) {
    await deleteOpt(() => sql`DELETE FROM feedback WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "promiseNote" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "promiseAmount" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "promiseLog" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "habitDay" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM feeling WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "dailyLog" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "weeklyReview" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "monthlyReview" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM sprint WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM planning WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "yearlyReview" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "auditLog" WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM "rateLimit" WHERE key LIKE ${'%:' + userId}`);
    await deleteOpt(() => sql`DELETE FROM neon_auth.verification WHERE value = ${userId} OR lower(identifier) = ${email}`);
    await deleteOpt(() => sql`DELETE FROM neon_auth.session WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM neon_auth.account WHERE "userId" = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM users WHERE id = ${userId}`);
    await deleteOpt(() => sql`DELETE FROM neon_auth."user" WHERE id = ${userId}`);
  }

  console.log(JSON.stringify({ ok: true, cleaned: ids.length, email }));
}

try {
  if (command === 'seed') await seed();
  else if (command === 'reset-today') await resetToday();
  else if (command === 'cleanup') await cleanup();
  else throw new Error(`Unknown command: ${command}`);
} catch (err) {
  console.error('demo-seed error:', err);
  process.exit(1);
}
