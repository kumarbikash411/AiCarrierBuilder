const axios = require('axios');
const prisma = require('../config/db');
const { sendJobAlertEmail } = require('./email.service');

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function buildJobUrl(platform, query, location) {
  const q = encodeURIComponent([query, location].filter(Boolean).join(' '));
  if (platform === 'LinkedIn') return `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(query)}${location ? `&location=${encodeURIComponent(location)}` : ''}`;
  if (platform === 'Indeed') return `https://www.indeed.com/jobs?q=${encodeURIComponent(query)}${location ? `&l=${encodeURIComponent(location)}` : ''}`;
  return `https://www.google.com/search?q=${q}+jobs`;
}

function createSuggestions(resumes, applications) {
  const reviewed = resumes.find((resume) => resume.content?.aiReview?.recommendedRoles?.length);
  const selected = reviewed || resumes.find((resume) => resume.content?.personalInfo?.title || resume.content?.skills?.length);
  const content = selected?.content || {};
  const extracted = content.aiReview?.recommendedRoles || [];
  const skills = [...new Set([
    ...(content.skills || []),
    ...(content.aiReview?.jobSearchKeywords || []),
  ].map(clean).filter(Boolean))].slice(0, 8);
  const title = clean(content.personalInfo?.title);
  const fallbackRoles = [title, ...skills.slice(0, 3).map((skill) => `${skill} Developer`)].filter(Boolean);
  const roles = extracted.length ? extracted : fallbackRoles.map((role) => ({ title: role, reason: 'Suggested from the role and skills in your saved resume.' }));
  const history = applications.map((application) => ({
    role: clean(application.role), company: clean(application.company), status: application.status,
  }));
  const previouslyApplied = history.filter((item) => ['APPLIED', 'INTERVIEWING', 'OFFER', 'REJECTED'].includes(item.status));
  const appliedRoleKeys = new Set(previouslyApplied.map((item) => item.role.toLowerCase()));
  const suggestions = roles
    .filter((role) => role?.title && !appliedRoleKeys.has(clean(role.title).toLowerCase()))
    .slice(0, 5)
    .map((role) => ({
      title: clean(role.title),
      reason: clean(role.reason) || 'Based on the experience and skills in your resume.',
      searchLinks: ['LinkedIn', 'Indeed', 'Google Jobs'].map((platform) => ({
        platform,
        url: buildJobUrl(platform, role.title, content.personalInfo?.location),
      })),
    }));
  const companyPatterns = [...new Set(previouslyApplied.map((item) => item.company).filter(Boolean))].slice(0, 3);
  return {
    suggestions,
    resumeName: selected?.sourceFileName || selected?.title || null,
    applicationCount: applications.length,
    appliedCount: previouslyApplied.length,
    recentApplications: previouslyApplied.slice(0, 5),
    skills,
    historyInsight: companyPatterns.length
      ? `You have applied to ${companyPatterns.join(', ')}. These role searches avoid repeating the exact roles already tracked.`
      : 'Add applications to your tracker to make future suggestions more aware of your job search history.',
  };
}

async function getPersonalizedJobSuggestions(userId) {
  const [resumes, applications] = await Promise.all([
    prisma.resume.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' }, take: 5, select: { title: true, sourceFileName: true, content: true } }),
    prisma.jobApplication.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' }, take: 100, select: { role: true, company: true, status: true } }),
  ]);
  return createSuggestions(resumes, applications);
}

function alertMessage(name, recommendations) {
  const suggestions = recommendations.suggestions.slice(0, 4);
  const lines = suggestions.map((item, index) => `${index + 1}. ${item.title} — ${item.reason}\n${item.searchLinks[0].url}`);
  return `Hi ${clean(name) || 'there'}! AiCarrier found job searches that may fit your resume.\n\n${lines.join('\n\n')}\n\n${recommendations.historyInsight}\nOpen AiCarrier to review and track applications.`.slice(0, 1500);
}

async function sendWhatsAppJobAlert(phone, message) {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM, TWILIO_WHATSAPP_CONTENT_SID } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_FROM || !TWILIO_WHATSAPP_CONTENT_SID) {
    const error = new Error('WhatsApp job alerts need Twilio WhatsApp credentials and an approved message template.');
    error.code = 'WHATSAPP_NOT_CONFIGURED';
    throw error;
  }
  const form = new URLSearchParams({
    To: `whatsapp:${phone}`,
    From: TWILIO_WHATSAPP_FROM.startsWith('whatsapp:') ? TWILIO_WHATSAPP_FROM : `whatsapp:${TWILIO_WHATSAPP_FROM}`,
    ContentSid: TWILIO_WHATSAPP_CONTENT_SID,
    ContentVariables: JSON.stringify({ 1: message }),
  });
  await axios.post(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`, form, {
    auth: { username: TWILIO_ACCOUNT_SID, password: TWILIO_AUTH_TOKEN },
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 15000,
  });
}

async function sendAlertToUser(user, channel, recommendations) {
  if (!recommendations.suggestions.length) {
    const error = new Error('Upload and analyze a resume first to get personalized job suggestions.');
    error.code = 'NO_RECOMMENDATIONS';
    throw error;
  }
  const message = alertMessage(user.name, recommendations);
  const sent = [];
  if (channel === 'email' || channel === 'both') {
    if (!user.email) throw new Error('Add an email address to your account before enabling email alerts.');
    await sendJobAlertEmail(user.email, user.name || 'there', recommendations);
    await prisma.user.update({ where: { id: user.id }, data: { jobAlertsEmailSentAt: new Date() } });
    sent.push('email');
  }
  if (channel === 'whatsapp' || channel === 'both') {
    if (!user.jobAlertsWhatsappPhone) throw new Error('Add a WhatsApp number in international format, such as +14155550123.');
    await sendWhatsAppJobAlert(user.jobAlertsWhatsappPhone, message);
    await prisma.user.update({ where: { id: user.id }, data: { jobAlertsWhatsappSentAt: new Date() } });
    sent.push('WhatsApp');
  }
  return sent;
}

async function sendScheduledJobAlerts() {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const users = await prisma.user.findMany({
    where: {
      OR: [
        { jobAlertsEmail: true, OR: [{ jobAlertsEmailSentAt: null }, { jobAlertsEmailSentAt: { lte: cutoff } }] },
        { jobAlertsWhatsapp: true, OR: [{ jobAlertsWhatsappSentAt: null }, { jobAlertsWhatsappSentAt: { lte: cutoff } }] },
      ],
    },
    select: { id: true, name: true, email: true, jobAlertsEmail: true, jobAlertsWhatsapp: true, jobAlertsWhatsappPhone: true, jobAlertsEmailSentAt: true, jobAlertsWhatsappSentAt: true },
  });
  for (const user of users) {
    try {
      const recommendations = await getPersonalizedJobSuggestions(user.id);
      if (user.jobAlertsEmail && (!user.jobAlertsEmailSentAt || user.jobAlertsEmailSentAt <= cutoff)) {
        try { await sendAlertToUser(user, 'email', recommendations); }
        catch (error) { console.error(`Weekly email alert failed for user ${user.id}:`, error.message); }
      }
      if (user.jobAlertsWhatsapp && (!user.jobAlertsWhatsappSentAt || user.jobAlertsWhatsappSentAt <= cutoff)) {
        try { await sendAlertToUser(user, 'whatsapp', recommendations); }
        catch (error) { console.error(`Weekly WhatsApp alert failed for user ${user.id}:`, error.message); }
      }
    } catch (error) {
      console.error(`Weekly job alert failed for user ${user.id}:`, error.message);
    }
  }
}

module.exports = { getPersonalizedJobSuggestions, sendAlertToUser, sendScheduledJobAlerts };
