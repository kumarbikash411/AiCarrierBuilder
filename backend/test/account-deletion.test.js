const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');

const databaseUrl = process.env.ACCOUNT_DELETION_TEST_DATABASE_URL;

test('account deletion removes only the authenticated account and revokes its token', { skip: !databaseUrl }, async (t) => {
  const database = new URL(databaseUrl).pathname.slice(1);
  assert.match(database, /(?:^|_)test(?:_|$)/, 'Use a dedicated test database');
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = 'account-deletion-test-secret';
  const prisma = require('../src/config/db');
  let failDeletion = false;
  prisma.$use(async (params, next) => {
    if (failDeletion && params.model === 'Resume' && params.action === 'deleteMany') {
      throw new Error('Simulated deletion failure');
    }
    return next(params);
  });
  const app = express();
  app.use(express.json());
  app.use('/auth', require('../src/routes/auth.routes'));
  app.get('/protected', require('../src/middleware/auth').requireAuth, (req, res) => res.json({ ok: true }));
  app.use((err, req, res, next) => res.status(500).json({ error: 'Internal server error' }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const suffix = crypto.randomUUID();
  const email = `delete-${suffix}@example.com`;
  const survivorEmail = `survivor-${suffix}@example.com`;
  let victim;
  let survivor;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    const ids = [victim?.id, survivor?.id].filter(Boolean);
    await prisma.otpCode.deleteMany({ where: { email: { in: [email, survivorEmail] } } });
    await prisma.referralReward.deleteMany({ where: { OR: [{ referrerId: { in: ids } }, { referredUserId: { in: ids } }] } });
    await prisma.user.updateMany({ where: { referredById: { in: ids } }, data: { referredById: null } });
    await prisma.jobApplication.deleteMany({ where: { userId: { in: ids } } });
    await prisma.resume.deleteMany({ where: { userId: { in: ids } } });
    await prisma.subscription.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });
  victim = await prisma.user.create({ data: { email } });
  survivor = await prisma.user.create({ data: { email: survivorEmail, referredById: victim.id } });
  await prisma.resume.create({ data: { userId: victim.id, content: {}, sourceFile: Buffer.from('resume') } });
  await prisma.jobApplication.create({ data: { userId: victim.id, company: 'Test', role: 'Test' } });
  await prisma.referralReward.create({ data: { referrerId: victim.id, referredUserId: survivor.id } });
  await prisma.otpCode.create({ data: { email, code: '123456', expiresAt: new Date(Date.now() + 60000) } });
  await prisma.subscription.create({ data: { userId: victim.id, status: 'ACTIVE', razorpaySubscriptionId: 'external-test' } });
  const base = `http://127.0.0.1:${server.address().port}`;
  const token = jwt.sign({ userId: victim.id }, process.env.JWT_SECRET);
  const request = (path, method, bearer = token) => fetch(base + path, {
    method, headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
  });

  assert.equal((await request('/auth/me', 'DELETE', '')).status, 401);
  assert.equal((await request('/auth/me', 'DELETE')).status, 409);
  assert.ok(await prisma.user.findUnique({ where: { id: victim.id } }));
  await prisma.subscription.update({ where: { userId: victim.id }, data: { status: 'CANCELLED' } });
  failDeletion = true;
  assert.equal((await request('/auth/me', 'DELETE')).status, 500);
  failDeletion = false;
  assert.equal(await prisma.otpCode.count({ where: { email } }), 1);
  assert.equal(await prisma.jobApplication.count({ where: { userId: victim.id } }), 1);
  assert.equal(await prisma.referralReward.count({ where: { referrerId: victim.id } }), 1);
  assert.equal((await request('/auth/me', 'DELETE')).status, 200);
  assert.equal(await prisma.user.findUnique({ where: { id: victim.id } }), null);
  assert.equal(await prisma.resume.count({ where: { userId: victim.id } }), 0);
  assert.equal(await prisma.jobApplication.count({ where: { userId: victim.id } }), 0);
  assert.equal(await prisma.otpCode.count({ where: { email } }), 0);
  assert.equal(await prisma.subscription.count({ where: { userId: victim.id } }), 0);
  assert.equal(await prisma.referralReward.count({ where: { referrerId: victim.id } }), 0);
  assert.equal((await prisma.user.findUnique({ where: { id: survivor.id } })).referredById, null);
  assert.equal((await request('/protected', 'GET')).status, 401);
  assert.equal((await request('/auth/me', 'DELETE')).status, 401);
});
