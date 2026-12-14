const nodemailer = require('nodemailer');
const env = require('../config/env');

const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT) || 587,
      secure: env.SMTP_SECURE === 'true',
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Never awaited by request handlers: a mail outage must not fail a registration or application.
function send(to, subject, lines) {
  if (!transport) {
    console.log(`\n[email not sent: SMTP_HOST is empty]\nTo: ${to}\nSubject: ${subject}\n${lines.join('\n')}\n`);
    return;
  }
  transport.sendMail({
    from: env.MAIL_FROM,
    to,
    subject,
    text: lines.join('\n\n'),
    html: lines.map((l) => `<p>${escapeHtml(l)}</p>`).join(''),
  }).catch((err) => console.error(`Email to ${to} failed: ${err.message}`));
}

module.exports = {
  welcome: (user) => send(user.email, 'Your account is ready', [
    `Hi ${user.name},`, `You have registered as ${user.role === 'employer' ? 'an employer' : 'a candidate'}.`, `Log in: ${env.CLIENT_URL}/login`]),
  applicationReceived: (to, name, job, company) => send(to, `Application sent: ${job}`, [
    `Hi ${name},`, `Your application for ${job} at ${company} has been received.`, `Track it: ${env.CLIENT_URL}/candidate/applications`]),
  newApplicant: (to, candidate, job, id) => send(to, `New applicant for ${job}`, [
    `${candidate} applied for ${job}.`, `Review: ${env.CLIENT_URL}/employer/applications/${id}`]),
  statusChanged: (to, name, job, status) => send(to, `Application update: ${job}`, [
    `Hi ${name},`, `Your application for ${job} is now marked "${status}".`, `Details: ${env.CLIENT_URL}/candidate/applications`]),
};
