const nodemailer = require('nodemailer');

// Emails the site owner about a new free-lesson request, sent through the
// owner's own Google Workspace mailbox (no third-party email service).
// Needs two Vercel environment variables:
//   GMAIL_USER          the sending address, e.g. hello@buildkidsfaith.com
//   GMAIL_APP_PASSWORD  a Google "app password" for that account
// Optional: LEAD_NOTIFY_TO (defaults to GMAIL_USER).
// If they're missing, this quietly does nothing.
const SEND_TIMEOUT_MS = 6000;

function oneLine(value) {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

async function notifyNewLead(lead) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return false;

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: pass.replace(/\s+/g, '') },
  });

  const name = oneLine(lead.name);
  const church = oneLine(lead.church);
  const text = [
    'Someone just downloaded the free lesson at buildkidsfaith.com/free-lesson.',
    '',
    `Name:   ${name}`,
    `Church: ${church || '(not given)'}`,
    `Email:  ${oneLine(lead.email)}`,
    `Role:   ${oneLine(lead.role) || '(not given)'}`,
    '',
    'Hit Reply to write to them directly. All requests are saved in Supabase: Table Editor > leads.',
  ].join('\n');

  const send = transporter.sendMail({
    from: `BuildKidsFaith Website <${user}>`,
    to: process.env.LEAD_NOTIFY_TO || user,
    replyTo: oneLine(lead.email),
    subject: `New free lesson request: ${name}${church ? ` (${church})` : ''}`,
    text,
  });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('email timeout')), SEND_TIMEOUT_MS));
  await Promise.race([send, timeout]);
  return true;
}

module.exports = { notifyNewLead };
