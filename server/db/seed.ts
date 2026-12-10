import 'dotenv/config'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { hashPassword } from 'better-auth/crypto'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL!.replace('file:', '')
const sqlite = new Database(connectionString)
// Separate connection from server/utils/db.ts, so it needs the pragma too —
// otherwise seeded rows can reference records that do not exist.
sqlite.pragma('foreign_keys = ON')
const db = drizzle(sqlite, { schema })

// Verified UTD users that can sign in with email + password. The password comes
// from SEED_USER_PASSWORD rather than this file, because the deploy workflow can
// run the seed against stage/prod too — no environment gets a known password.
const SEED_USER_EMAIL = 'seeded-user@utdallas.edu'
// A second account, not friends with the first, for testing friend requests
// between two real sign-ins. Starts with ADMIN_STARTING_COINS to test the shop.
const SEED_ADMIN_EMAIL = 'seeded-admin@utdallas.edu'
const ADMIN_STARTING_COINS = 1000

const REWARD_RULE_SEEDS = [
  { actionCode: 'QUEST_COMPLETE', coinAmount: 1, enabled: true },
  { actionCode: 'EVENT_PARTICIPATION', coinAmount: 5, enabled: true },
  { actionCode: 'SOCIAL_NUDGE', coinAmount: 5, enabled: false },
  { actionCode: 'VERIFIED_REFERRAL', coinAmount: 30, enabled: true },
  { actionCode: 'LESSON_COMPLETE', coinAmount: 5, enabled: true },
  // Quest tiers — also inserted by migration 0010.
  { actionCode: 'QUEST_EASY', coinAmount: 5, enabled: true },
  { actionCode: 'QUEST_HARD', coinAmount: 15, enabled: true },
  { actionCode: 'WELLNESS_CHALLENGE', coinAmount: 20, enabled: true },
] as const

type RewardActionCode = (typeof REWARD_RULE_SEEDS)[number]['actionCode']

// Starter wellness quests. Fixed ids keep re-seeding idempotent and let the
// content be edited in the database without a duplicate appearing next run.
// `rule` is the tier: easy quests reset daily, hard quests weekly (campus
// Monday 12:00am), and the challenges form the weekly shared-challenge pool.
const QUEST_SEEDS: {
  id: string
  title: string
  description: string
  recurrence: 'daily' | 'weekly' | 'once'
  rule: RewardActionCode
}[] = [
  // Easy — daily, 5 coins.
  {
    id: 'seed-quest-hydration',
    title: 'Hydration check-in',
    description: 'Drink a full glass of water and check in.',
    recurrence: 'daily',
    rule: 'QUEST_EASY',
  },
  {
    id: 'seed-quest-screen-break',
    title: 'Screen-time break',
    description: 'Put your phone away for one hour without checking it.',
    recurrence: 'daily',
    rule: 'QUEST_EASY',
  },
  {
    id: 'seed-quest-stress-check-in',
    title: 'Stress check-in',
    description: 'Pause, take three slow breaths, and notice how you are feeling today.',
    recurrence: 'daily',
    rule: 'QUEST_EASY',
  },

  // Hard — weekly, 15 coins.
  {
    id: 'seed-quest-screen-free-evening',
    title: 'Screen-free evening',
    description: 'Spend one evening this week without recreational screens.',
    recurrence: 'weekly',
    rule: 'QUEST_HARD',
  },
  {
    id: 'seed-quest-active-week',
    title: 'Active week',
    description: 'Get 150 minutes of moderate exercise this week. Brisk walks to class count!',
    recurrence: 'weekly',
    rule: 'QUEST_HARD',
  },
  {
    id: 'seed-quest-outdoor-time',
    title: 'Time outdoors',
    description: 'Spend at least two hours outside in nature this week, phone in your pocket.',
    recurrence: 'weekly',
    rule: 'QUEST_HARD',
  },

  // Wellness challenge pool — one is picked for everyone each week, 20 coins.
  {
    id: 'seed-challenge-sleep-week',
    title: 'Sleep week',
    description: 'Sleep 7–9 hours every night for 7 days in a row.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-digital-sunset',
    title: 'Digital sunset',
    description: 'No screens for the hour before bed, every night this week.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-5k',
    title: 'Go the distance',
    description: 'Walk, jog, or run a full 5K (3.1 miles) in one go.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-10k-steps',
    title: 'Step it up',
    description: 'Hit 10,000 steps on at least 5 days this week.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-meditation',
    title: 'Mindful week',
    description: 'Meditate or do a breathing exercise for 10 minutes every day for 7 days.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-no-sugary-drinks',
    title: 'Sugar-free sips',
    description: 'Go 7 days without soda, energy drinks, or other sugary drinks.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-home-cooking',
    title: 'Home chef',
    description: 'Cook or prepare your own meals for 5 days, with no fast food.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-social-detox',
    title: 'Social media detox',
    description: 'Stay off social media for 3 full days in a row.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-real-conversations',
    title: 'Real conversations',
    description: 'Have a genuine, face-to-face conversation with 5 different people this week.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },
  {
    id: 'seed-challenge-gratitude-journal',
    title: 'Gratitude journal',
    description: 'Write down three things you are grateful for every day for 7 days.',
    recurrence: 'weekly',
    rule: 'WELLNESS_CHALLENGE',
  },

  // One-time quests that back a lesson (lessons.activity_id). They are hidden
  // from the quest list; the lesson pays its own LESSON_COMPLETE reward.
  {
    id: 'seed-quest-intro-lesson',
    title: 'Intro to stress quests',
    description: 'Learn how small daily habits support brain health.',
    recurrence: 'once',
    rule: 'QUEST_COMPLETE',
  },
  {
    id: 'seed-quest-sleep-lesson',
    title: 'Sleep and your brain',
    description: 'Watch the sleep lesson and pass its quiz.',
    recurrence: 'once',
    rule: 'QUEST_COMPLETE',
  },
  {
    id: 'seed-quest-exercise-lesson',
    title: 'Exercise and your brain',
    description: 'Watch the exercise lesson and pass its quiz.',
    recurrence: 'once',
    rule: 'QUEST_COMPLETE',
  },
  {
    id: 'seed-quest-nutrition-lesson',
    title: 'Food and your brain',
    description: 'Watch the nutrition lesson and pass its quiz.',
    recurrence: 'once',
    rule: 'QUEST_COMPLETE',
  },
  {
    id: 'seed-quest-connection-lesson',
    title: 'Connection and wellbeing',
    description: 'Watch the social connection lesson and pass its quiz.',
    recurrence: 'once',
    rule: 'QUEST_COMPLETE',
  },
]

// Placeholder lessons until the client provides real videos. Each question
// lists its options with the correct one first; seedLessons stores the flag.
const LESSON_SEEDS = [
  {
    id: 'seed-lesson-stress',
    activityId: 'seed-quest-intro-lesson',
    title: 'Managing everyday stress',
    description: 'A short guided breathing exercise and why it calms the nervous system.',
    videoUrl: 'https://www.youtube.com/watch?v=inpok4MKVLM',
    questions: [
      [
        'Slow, deep breathing mainly helps by…',
        'Calming the nervous system',
        'Raising heart rate',
        'Increasing caffeine absorption',
      ],
      [
        'A good first step when you feel stressed is to…',
        'Pause and notice how you feel',
        'Ignore it completely',
        'Skip your next meal',
      ],
      [
        'Short daily habits are effective because…',
        'Small actions add up over time',
        'They only work once',
        'They replace sleep',
      ],
      [
        'Which is a healthy stress-relief habit?',
        'A short walk outside',
        'Scrolling until 3am',
        'Skipping water all day',
      ],
      [
        'How often should you check in on your stress?',
        'Regularly, like once a day',
        'Never',
        'Only during finals',
      ],
    ],
  },
  {
    id: 'seed-lesson-sleep',
    activityId: 'seed-quest-sleep-lesson',
    title: 'Sleep and your brain',
    description: 'How sleep supports memory, focus, and mood.',
    videoUrl: 'https://www.youtube.com/watch?v=5MuIMqhT8DM',
    questions: [
      [
        'Sleep helps the brain by…',
        'Consolidating memories',
        'Erasing everything learned',
        'Stopping all activity',
      ],
      ['How much sleep do most young adults need?', '7–9 hours', '3–4 hours', '12–14 hours'],
      [
        'Which habit improves sleep quality?',
        'A consistent bedtime',
        'Screens right before bed',
        'Late-night caffeine',
      ],
      [
        'Pulling an all-nighter before an exam usually…',
        'Hurts recall and focus',
        'Doubles memory',
        'Has no effect',
      ],
      [
        'A good wind-down routine might include…',
        'Dim lights and no screens',
        'An intense workout at midnight',
        'Energy drinks',
      ],
    ],
  },
  {
    id: 'seed-lesson-exercise',
    activityId: 'seed-quest-exercise-lesson',
    title: 'Move your body, boost your brain',
    description: 'How regular exercise improves mood, focus, and memory.',
    videoUrl: 'https://www.youtube.com/watch?v=BHY0FxzoKZE',
    questions: [
      [
        'Regular aerobic exercise is linked to growth in which brain area important for memory?',
        'The hippocampus',
        'The spinal cord',
        'The earlobe',
      ],
      [
        'Right after a workout, many people notice…',
        'Better mood and focus',
        'Worse memory for a week',
        'No change at all, ever',
      ],
      [
        'A common weekly activity goal for adults is about…',
        '150 minutes of moderate activity',
        '10 minutes in total',
        '20 hours',
      ],
      [
        'Which counts as moderate exercise?',
        'A brisk walk to class',
        'Sitting through a lecture',
        'Scrolling on your phone',
      ],
      [
        'Exercise helps with stress because it…',
        'Releases mood-boosting chemicals',
        'Raises stress hormones permanently',
        'Replaces the need for sleep',
      ],
    ],
  },
  {
    id: 'seed-lesson-nutrition',
    activityId: 'seed-quest-nutrition-lesson',
    title: 'Food for thought',
    description: 'What your brain needs from the food and drinks you choose.',
    videoUrl: 'https://www.youtube.com/watch?v=xyQY8a-ng6g',
    questions: [
      [
        "Roughly how much of your body's energy does your brain use?",
        'About 20%',
        'About 1%',
        'About 90%',
      ],
      [
        'Which fats are especially important for brain health?',
        'Omega-3s, like those in fish and walnuts',
        'Trans fats from fried snacks',
        'None, because the brain needs no fat',
      ],
      [
        'Why might a sugary snack leave you tired later?',
        'Blood sugar spikes, then crashes',
        'Sugar has no calories',
        'It takes several days to digest',
      ],
      [
        'Even mild dehydration can…',
        'Hurt focus and mood',
        'Improve memory',
        'Have no effect on the brain',
      ],
      [
        'A brain-friendly breakfast might be…',
        'Oatmeal with fruit and nuts',
        'An energy drink on its own',
        'Skipping it and eating candy at noon',
      ],
    ],
  },
  {
    id: 'seed-lesson-connection',
    activityId: 'seed-quest-connection-lesson',
    title: 'Social connection and wellbeing',
    description: 'Why close relationships are one of the best things for your health.',
    videoUrl: 'https://www.youtube.com/watch?v=8KkKuTCFvzI',
    questions: [
      [
        'In the long-running Harvard study of adult development, what best predicted a happy, healthy life?',
        'Good relationships',
        'Fame',
        'Wealth',
      ],
      [
        'Long-term loneliness is linked to…',
        'Worse physical and mental health',
        'Better sleep',
        'A sharper memory',
      ],
      [
        'What matters more for wellbeing?',
        'The quality of your close relationships',
        'How many followers you have',
        'Never relying on anyone',
      ],
      [
        'An easy way to strengthen a friendship is to…',
        'Check in with a quick message or call',
        'Wait for them to always reach out first',
        'Only talk during exam season',
      ],
      [
        'Feeling connected to others can help you…',
        'Cope better with stress',
        'Need less water',
        'Skip sleep safely',
      ],
    ],
  },
] as const

const DECORATION_SEEDS = [
  { id: 'starter-plant', name: 'Sunny Plant', description: 'A cheerful plant for a cozy corner.', category: 'plant', priceCoins: 10, assetKey: 'decor/plant-sunny' },
  { id: 'starter-lamp', name: 'Reading Lamp', description: 'A warm lamp for your favorite reading spot.', category: 'lighting', priceCoins: 15, assetKey: 'decor/lamp-reading' },
  { id: 'starter-rug', name: 'Cloud Rug', description: 'A soft rug that makes any room feel welcoming.', category: 'floor', priceCoins: 20, assetKey: 'decor/rug-cloud' },
  { id: 'starter-clock', name: 'Wall Clock', description: 'A friendly clock to keep your day on track.', category: 'wall', priceCoins: 12, assetKey: 'decor/clock-wall' },
] as const

function seedRewardRules() {
  for (const rule of REWARD_RULE_SEEDS) {
    db.insert(schema.rewardRules).values(rule).onConflictDoNothing().run()
  }
}

function seedDecorations() {
  for (const decoration of DECORATION_SEEDS) {
    db.insert(schema.decorItems).values(decoration).onConflictDoNothing().run()
  }
}

function seedQuests() {
  const ruleIds = new Map(
    db
      .select({ id: schema.rewardRules.id, actionCode: schema.rewardRules.actionCode })
      .from(schema.rewardRules)
      .all()
      .map((rule) => [rule.actionCode, rule.id])
  )

  for (const { rule, ...quest } of QUEST_SEEDS) {
    const rewardRuleId = ruleIds.get(rule)
    if (!rewardRuleId) {
      throw new Error(`${rule} reward rule is missing; cannot seed quests.`)
    }

    // Existing rows keep any content edits made in the database, but move to
    // their tier's reward rule (quests seeded before tiers all used QUEST_COMPLETE).
    db.insert(schema.activities)
      .values({ ...quest, rewardRuleId, activityType: 'quest', evidenceType: 'self_report' })
      .onConflictDoUpdate({ target: schema.activities.id, set: { rewardRuleId } })
      .run()
  }
}

function seedLessons() {
  LESSON_SEEDS.forEach(({ questions, ...lesson }, lessonIndex) => {
    db.insert(schema.lessons)
      .values({ ...lesson, sortOrder: lessonIndex })
      .onConflictDoNothing()
      .run()

    questions.forEach(([prompt, correct, ...wrong], questionIndex) => {
      // Rotate where the correct option lands so it isn't always first.
      const options: string[] = [...wrong]
      options.splice(questionIndex % (wrong.length + 1), 0, correct)
      const questionId = `${lesson.id}-q${questionIndex + 1}`
      db.insert(schema.quizQuestions)
        .values({ id: questionId, lessonId: lesson.id, prompt, sortOrder: questionIndex })
        .onConflictDoNothing()
        .run()

      options.forEach((label, optionIndex) => {
        db.insert(schema.quizAnswerOptions)
          .values({
            id: `${questionId}-o${optionIndex + 1}`,
            questionId,
            label,
            isCorrect: label === correct,
          })
          .onConflictDoNothing()
          .run()
      })
    })
  })
}

// Matches ensureHouse in server/utils/decorationService.ts (the seed uses its own
// db connection, so it cannot import that module).
function seedHouse(userId: string) {
  db.insert(schema.houses)
    .values({ userId, name: 'My cozy home', baseAssetKey: 'decor/cozy-room' })
    .onConflictDoNothing({ target: schema.houses.userId })
    .run()
}

// Demo classmates for the seeded user, so the friends list starts with one
// friend (with a short message history), one incoming request, and one
// outgoing request. They have no password and cannot sign in. Only seeded
// alongside the seeded user, so environments without SEED_USER_PASSWORD get
// no demo accounts.
const DEMO_FRIEND_SEEDS = [
  { id: 'seed-friend-avery', name: 'Avery Demo', relation: 'friend' },
  { id: 'seed-friend-jordan', name: 'Jordan Demo', relation: 'incoming' },
  { id: 'seed-friend-riley', name: 'Riley Demo', relation: 'outgoing' },
] as const

function seedFriends(userId: string) {
  for (const demo of DEMO_FRIEND_SEEDS) {
    db.insert(schema.user)
      .values({
        id: demo.id,
        name: demo.name,
        email: `${demo.id}@utdallas.edu`,
        emailVerified: true,
      })
      .onConflictDoNothing()
      .run()
    seedHouse(demo.id)

    const fromDemo = demo.relation !== 'outgoing'
    db.insert(schema.friendships)
      .values({
        id: `seed-friendship-${demo.id}`,
        requesterId: fromDemo ? demo.id : userId,
        recipientId: fromDemo ? userId : demo.id,
        pairKey: schema.friendshipPairKey(userId, demo.id),
        status: demo.relation === 'friend' ? 'accepted' : 'pending',
        respondedAt: demo.relation === 'friend' ? new Date() : null,
      })
      .onConflictDoNothing()
      .run()
  }

  // Template ids from shared/utils/friendMessages.ts.
  db.insert(schema.friendMessages)
    .values([
      {
        id: 'seed-message-1',
        friendshipId: 'seed-friendship-seed-friend-avery',
        senderId: 'seed-friend-avery',
        templateId: 'hello',
      },
      {
        id: 'seed-message-2',
        friendshipId: 'seed-friendship-seed-friend-avery',
        senderId: userId,
        templateId: 'thank_you',
      },
    ])
    .onConflictDoNothing()
    .run()
}

/**
 * A verified user that can sign in with `password`, plus their house. Returns
 * the existing user if one already has this email.
 */
async function ensureCredentialUser(
  password: string,
  { email, name, role }: { email: string; name: string; role: 'user' | 'admin' }
) {
  const existingUser = await db.query.user.findFirst({
    where: (user, { eq }) => eq(user.email, email),
  })

  if (existingUser) {
    seedHouse(existingUser.id)
    return existingUser
  }

  // Same shape Better Auth writes on sign-up: the user, plus a 'credential'
  // account holding the password hash, keyed by the user's id.
  const hashed = await hashPassword(password)

  return db.transaction((tx) => {
    const [created] = tx
      .insert(schema.user)
      .values({ email, name, role, emailVerified: true })
      .returning()
      .all()

    tx.insert(schema.account)
      .values({
        accountId: created!.id,
        providerId: 'credential',
        userId: created!.id,
        password: hashed,
      })
      .run()

    seedHouse(created!.id)

    return created!
  })
}

async function seedUsers() {
  const password = process.env.SEED_USER_PASSWORD

  if (!password) {
    console.log('SEED_USER_PASSWORD not set; skipping the seeded users.')
    return
  }

  const seededUser = await ensureCredentialUser(password, {
    email: SEED_USER_EMAIL,
    name: 'Sample Seeded User',
    role: 'user',
  })
  seedFriends(seededUser.id)
  console.log({ user: seededUser })

  // No demo friends: friend requests between the two seeded accounts are what
  // this one is for. The role is only a label until Better Auth's admin plugin
  // is enabled.
  const admin = await ensureCredentialUser(password, {
    email: SEED_ADMIN_EMAIL,
    name: 'Sample Admin',
    role: 'admin',
  })
  // A fixed source_key makes this a one-time grant, however often the seed runs.
  db.insert(schema.coinTransactions)
    .values({
      userId: admin.id,
      amount: ADMIN_STARTING_COINS,
      transactionType: 'activity_reward',
      reason: 'Starting balance (test account)',
      sourceKey: `seed:starting-balance:${admin.id}`,
    })
    .onConflictDoNothing({ target: schema.coinTransactions.sourceKey })
    .run()
  console.log({ admin })
}

async function main() {
  console.log('Start seeding...')

  seedRewardRules()
  seedDecorations()
  seedQuests()
  seedLessons()
  await seedUsers()

  console.log('Seeding finished.')
}

main()
  .then(() => {
    sqlite.close()
  })
  .catch((e) => {
    console.error(e)
    sqlite.close()
    process.exit(1)
  })
