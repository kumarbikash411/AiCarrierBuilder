const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

function stub(modulePath, exports) {
  const id = require.resolve(modulePath);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

test('phone OTPs use cryptographic randomness and do not log without explicit dev opt-in', async () => {
  const { generateOtp, sendOtpSms } = require('../src/services/otp.service');
  const originalRandom = Math.random;
  const originalKey = process.env.MSG91_AUTH_KEY;
  const originalEnv = process.env.NODE_ENV;
  const originalOptIn = process.env.DEV_LOG_OTP;
  try {
    Math.random = () => { throw new Error('insecure RNG'); };
    assert.match(generateOtp(), /^\d{6}$/);
    delete process.env.MSG91_AUTH_KEY;
    delete process.env.NODE_ENV;
    delete process.env.DEV_LOG_OTP;
    await assert.rejects(sendOtpSms('+911234567890', '123456'), /not configured/);
  } finally {
    Math.random = originalRandom;
    for (const [key, value] of [['MSG91_AUTH_KEY', originalKey], ['NODE_ENV', originalEnv], ['DEV_LOG_OTP', originalOptIn]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('auth endpoints limit guessing and consume phone codes once', async (t) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret-not-for-production';
  t.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  let otp = { id: 'otp', phone: '+911234567890', code: '123456', consumed: false };
  let existingUser = { id: 'user', phone: otp.phone, passwordHash: null };
  const db = {
    otpCode: {
      findFirst: async ({ where }) => otp && !otp.consumed && otp.phone === where.phone && otp.code === where.code ? { ...otp } : null,
      updateMany: async ({ where }) => {
        if (!otp || otp.consumed || (where.id && where.id !== otp.id) || (where.phone && where.phone !== otp.phone)) return { count: 0 };
        otp.consumed = true;
        return { count: 1 };
      },
      create: async ({ data }) => { otp = { id: 'new-otp', ...data, consumed: false }; return otp; },
    },
    user: {
      findUnique: async ({ where }) => where.phone ? existingUser : null,
      create: async ({ data }) => ({ id: 'new-user', ...data }),
    },
    $transaction: async (fn) => {
      const before = otp && { ...otp };
      let changed = false;
      const tx = {
        ...db,
        otpCode: {
          ...db.otpCode,
          updateMany: async (args) => {
            const result = await db.otpCode.updateMany(args);
            changed = changed || result.count > 0;
            return result;
          },
        },
      };
      try { return await fn(tx); } catch (error) { if (changed) otp = before; throw error; }
    },
  };
  stub('../src/config/db', db);
  stub('../src/services/otp.service', { generateOtp: () => '654321', sendOtpSms: async () => {} });
  stub('../src/services/email.service', { isEmailConfigured: () => true });
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use('/auth', require('../src/routes/auth.routes'));
  app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/auth`;
  const post = (path, body, ip) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `198.51.100.${ip}` }, body: JSON.stringify(body),
  });

  const attempts = await Promise.all([
    post('/otp/verify', { phone: otp.phone, code: '123456' }, 1),
    post('/otp/verify', { phone: otp.phone, code: '123456' }, 2),
  ]);
  assert.deepEqual(attempts.map((response) => response.status).sort(), [200, 401]);

  otp = { id: 'otp2', phone: '+919876543210', code: '123456', consumed: false };
  existingUser = null;
  const invalidReferral = await post('/otp/verify', { phone: otp.phone, code: otp.code, referralCode: 'INVALID' }, 3);
  assert.equal(invalidReferral.status, 400);
  assert.equal(otp.consumed, false);

  for (let i = 0; i < 10; i++) {
    const response = await post('/login', { email: 'TEST@example.com', password: 'bad-password' }, i + 10);
    assert.equal(response.status, 401);
  }
  assert.equal((await post('/login', { email: 'test@example.com', password: 'bad-password' }, 30)).status, 429);

  const phone = '+911111111111';
  for (let i = 0; i < 5; i++) assert.equal((await post('/otp/send', { phone }, i + 40)).status, 200);
  assert.equal((await post('/otp/send', { phone }, 50)).status, 429);

  for (let i = 0; i < 10; i++) assert.equal((await post('/otp/verify', { phone, code: '000000' }, i + 60)).status, 401);
  assert.equal((await post('/otp/verify', { phone, code: '000000' }, 80)).status, 429);

  const email = 'email-login@example.com';
  for (let i = 0; i < 5; i++) assert.equal((await post('/otp/email/send', { email }, i + 90)).status, 200);
  assert.equal((await post('/otp/email/send', { email }, 100)).status, 429);
  for (let i = 0; i < 10; i++) assert.equal((await post('/otp/email/verify', { email, code: '000000' }, i + 110)).status, 401);
  assert.equal((await post('/otp/email/verify', { email, code: '000000' }, 125)).status, 429);
});
