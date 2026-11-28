const express = require('express');
const { z } = require('zod');
const prisma = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { getPersonalizedJobSuggestions, sendAlertToUser } = require('../services/jobAlerts.service');
const { isEmailConfigured } = require('../services/email.service');

const router = express.Router();
router.use(requireAuth);

const alertPreferenceSchema = z.object({
  email: z.boolean(),
  whatsapp: z.boolean(),
  whatsappPhone: z.union([z.string().trim().regex(/^\+[1-9]\d{7,14}$/), z.literal('')]).optional(),
});

router.get('/alerts', async (req, res, next) => {
  try {
    const [user, recommendations] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.userId }, select: { email: true, jobAlertsEmail: true, jobAlertsWhatsapp: true, jobAlertsWhatsappPhone: true, jobAlertsEmailSentAt: true, jobAlertsWhatsappSentAt: true } }),
      getPersonalizedJobSuggestions(req.userId),
    ]);
    res.json({
      preferences: {
        email: user.jobAlertsEmail, whatsapp: user.jobAlertsWhatsapp,
        whatsappPhone: user.jobAlertsWhatsappPhone || '', emailLastSentAt: user.jobAlertsEmailSentAt, whatsappLastSentAt: user.jobAlertsWhatsappSentAt,
      },
      available: {
        email: Boolean(user.email && isEmailConfigured()),
        whatsapp: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM && process.env.TWILIO_WHATSAPP_CONTENT_SID),
      },
      recommendations,
    });
  } catch (err) { next(err); }
});

router.put('/alerts', async (req, res, next) => {
  try {
    const parsed = alertPreferenceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter a WhatsApp number with country code, for example +14155550123.' });
    const { email, whatsapp, whatsappPhone } = parsed.data;
    const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { id: true, email: true } });
    if (email && !user.email) return res.status(400).json({ error: 'Add an email address to your account before enabling email alerts.' });
    if (email && !isEmailConfigured()) return res.status(503).json({ error: 'Email alerts are not configured on the server yet.' });
    if (whatsapp && !whatsappPhone) return res.status(400).json({ error: 'Enter a WhatsApp number in international format before enabling WhatsApp alerts.' });
    if (whatsapp && !(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM && process.env.TWILIO_WHATSAPP_CONTENT_SID)) {
      return res.status(503).json({ error: 'WhatsApp alerts need Twilio WhatsApp credentials and an approved message template on the server.' });
    }
    const updated = await prisma.user.update({
      where: { id: req.userId },
      data: { jobAlertsEmail: email, jobAlertsWhatsapp: whatsapp, jobAlertsWhatsappPhone: whatsappPhone || null },
      select: { jobAlertsEmail: true, jobAlertsWhatsapp: true, jobAlertsWhatsappPhone: true },
    });
    res.json({ preferences: { email: updated.jobAlertsEmail, whatsapp: updated.jobAlertsWhatsapp, whatsappPhone: updated.jobAlertsWhatsappPhone || '' } });
  } catch (err) { next(err); }
});

router.post('/alerts/send', async (req, res, next) => {
  try {
    const parsed = z.object({ channel: z.enum(['email', 'whatsapp', 'both']) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Choose email, WhatsApp, or both.' });
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, name: true, email: true, jobAlertsEmail: true, jobAlertsWhatsapp: true, jobAlertsWhatsappPhone: true },
    });
    const channel = parsed.data.channel;
    if ((channel === 'email' || channel === 'both') && !user.jobAlertsEmail) return res.status(403).json({ error: 'Enable email job alerts first.' });
    if ((channel === 'whatsapp' || channel === 'both') && !user.jobAlertsWhatsapp) return res.status(403).json({ error: 'Enable WhatsApp job alerts first.' });
    const recommendations = await getPersonalizedJobSuggestions(req.userId);
    const channels = channel === 'both' ? ['email', 'whatsapp'] : [channel];
    const sent = [];
    const failed = [];
    for (const selectedChannel of channels) {
      try { sent.push(...await sendAlertToUser(user, selectedChannel, recommendations)); }
      catch (error) { failed.push(`${selectedChannel}: ${error.message}`); }
    }
    if (!sent.length) return res.status(503).json({ error: failed.join(' ') || 'Could not send job suggestions.' });
    res.json({ ok: true, sent, failed, message: `Personalized job suggestions sent by ${sent.join(' and ')}.${failed.length ? ` Some delivery failed: ${failed.join(' ')}` : ''}` });
  } catch (err) {
    if (['EMAIL_NOT_CONFIGURED', 'WHATSAPP_NOT_CONFIGURED', 'NO_RECOMMENDATIONS'].includes(err.code)) return res.status(503).json({ error: err.message });
    if (err.response?.data?.message) return res.status(502).json({ error: `Message provider rejected the request: ${err.response.data.message}` });
    if (err.message?.startsWith('Add an')) return res.status(400).json({ error: err.message });
    next(err);
  }
});

const statusValues = ['SAVED', 'APPLIED', 'INTERVIEWING', 'OFFER', 'REJECTED'];
const createSchema = z.object({
  company: z.string().trim().min(1).max(120),
  role: z.string().trim().min(1).max(120),
  location: z.string().trim().max(120).optional().nullable(),
  applicationUrl: z.string().trim().url().max(2000).optional().or(z.literal('')).nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  submittedResumeId: z.string().uuid().optional().nullable(),
  followUpAt: z.string().datetime().optional().nullable(),
});
const updateSchema = createSchema.partial().extend({
  status: z.enum(statusValues).optional(),
  appliedAt: z.string().datetime().nullable().optional(),
});

async function ownedApplication(id, userId) {
  return prisma.jobApplication.findFirst({ where: { id, userId } });
}

router.get('/', async (req, res, next) => {
  try {
    const applications = await prisma.jobApplication.findMany({
      where: { userId: req.userId },
      orderBy: [{ updatedAt: 'desc' }],
    });
    res.json(applications);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter a company and role, and use a valid application link.' });
    const data = parsed.data;
    if (data.submittedResumeId) {
      const resume = await prisma.resume.findFirst({ where: { id: data.submittedResumeId, userId: req.userId } });
      if (!resume) return res.status(400).json({ error: 'Selected resume was not found.' });
    }
    const application = await prisma.jobApplication.create({
      data: {
        ...data,
        applicationUrl: data.applicationUrl || null,
        followUpAt: data.followUpAt ? new Date(data.followUpAt) : null,
        userId: req.userId,
      },
    });
    res.status(201).json(application);
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!(await ownedApplication(req.params.id, req.userId))) return res.status(404).json({ error: 'Application not found.' });
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid application details.' });
    const data = parsed.data;
    if (data.submittedResumeId) {
      const resume = await prisma.resume.findFirst({ where: { id: data.submittedResumeId, userId: req.userId } });
      if (!resume) return res.status(400).json({ error: 'Selected resume was not found.' });
    }
    const updateData = { ...data };
    // Do not erase optional fields when a caller only changes the status.
    if (Object.prototype.hasOwnProperty.call(data, 'applicationUrl')) {
      updateData.applicationUrl = data.applicationUrl || null;
    }
    if (Object.prototype.hasOwnProperty.call(data, 'appliedAt')) {
      updateData.appliedAt = data.appliedAt ? new Date(data.appliedAt) : null;
    }
    if (Object.prototype.hasOwnProperty.call(data, 'followUpAt')) {
      updateData.followUpAt = data.followUpAt ? new Date(data.followUpAt) : null;
    }
    const application = await prisma.jobApplication.update({
      where: { id: req.params.id },
      data: updateData,
    });
    res.json(application);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!(await ownedApplication(req.params.id, req.userId))) return res.status(404).json({ error: 'Application not found.' });
    await prisma.jobApplication.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

module.exports = router;
