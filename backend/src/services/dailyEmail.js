const prisma = require('../config/db');
const { isEmailConfigured, sendDailyPromoEmail } = require('./email.service');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TZ = process.env.DAILY_EMAIL_TZ || 'Asia/Kolkata';
const HOURS = (process.env.DAILY_EMAIL_HOURS || '11,20').split(',').map(Number); // 11:00 and 20:00
const MIN_GAP_MS = 6 * 60 * 60 * 1000; // never email a user twice within 6h (covers restarts/redeploys)
let running = false;

function localHour() {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
}

async function runIfDue() {
  if (running || !HOURS.includes(localHour()) || !isEmailConfigured()) return;
  running = true;
  try {
    const limit = Number(process.env.DAILY_EMAIL_LIMIT) || 5000;
    const users = await prisma.user.findMany({
      where: {
        email: { not: null },
        OR: [{ dailyEmailSentAt: null }, { dailyEmailSentAt: { lt: new Date(Date.now() - MIN_GAP_MS) } }],
      },
      take: limit,
      orderBy: { createdAt: 'asc' },
    });
    if (!users.length) return;
    console.log(`[daily-email] sending to ${users.length} users`);
    let sent = 0;
    let failed = 0;
    for (const user of users) {
      try {
        await sendDailyPromoEmail(user.email, user.name || 'there');
        await prisma.user.update({ where: { id: user.id }, data: { dailyEmailSentAt: new Date() } });
        sent += 1;
      } catch (err) {
        failed += 1;
        console.error(`[daily-email] failed for user ${user.id}: ${err.message}`);
        if (/quota|limit|too many/i.test(err.message)) break;
      }
      await sleep(Number(process.env.DAILY_EMAIL_DELAY_MS) || 300);
    }
    console.log(`[daily-email] done sent=${sent} failed=${failed}`);
  } finally {
    running = false;
  }
}

// Enabled with DAILY_EMAIL_ENABLED=true. Checks every minute; sends during the 11:00 and 20:00 hours (DAILY_EMAIL_TZ, default Asia/Kolkata).
function start() {
  if (process.env.DAILY_EMAIL_ENABLED !== 'true') return;
  console.log(`[daily-email] enabled for hours ${HOURS.join(',')} ${TZ}`);
  setInterval(() => runIfDue().catch((err) => console.error('[daily-email] error:', err.message)), 60 * 1000).unref();
}

module.exports = { start };
