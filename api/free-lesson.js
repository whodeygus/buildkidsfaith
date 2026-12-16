const { getSupabaseAdmin } = require('./_supabaseAdmin');
const { notifyNewLead } = require('./_notify');

// Saves a free-sample-lesson request (name, church, email) to the leads table.
// The download links are shown on the page either way: a database hiccup
// should never stop a pastor from getting the lesson.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  // Honeypot: real visitors never see or fill this field; bots usually do.
  if (clean(body.website, 200)) {
    res.status(200).json({ ok: true });
    return;
  }

  const name = clean(body.name, 120);
  const church = clean(body.church, 200);
  const email = clean(body.email, 254).toLowerCase();
  const role = clean(body.role, 80);

  if (!name || !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please enter your name and a valid email.' });
    return;
  }

  // Email the owner first, so a database problem never costs them the lead.
  // Must finish before responding: Vercel may stop the function afterward.
  try {
    await notifyNewLead({ name, church, email, role });
  } catch (err) {
    console.error('free-lesson: notification email failed', err);
  }

  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('leads')
      .insert({ name, church: church || null, email, role: role || null, source: 'free-lesson' });
    if (error) {
      console.error('free-lesson: lead insert failed', error);
      res.status(200).json({ ok: true, saved: false });
      return;
    }
  } catch (err) {
    console.error('free-lesson: lead insert threw', err);
    res.status(200).json({ ok: true, saved: false });
    return;
  }

  res.status(200).json({ ok: true, saved: true });
};
