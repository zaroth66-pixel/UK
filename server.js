/**
 * UK Visa Application Portal — Backend Server
 * Node.js + Express + Nodemailer (Gmail SMTP)
 *
 * Run:  node server.js
 * URL:  http://localhost:3000
 */

const express  = require('express');
const nodemailer = require('nodemailer');
const fs       = require('fs');
const path     = require('path');
const crypto   = require('crypto');

const app  = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// ─── File-based "database" ────────────────────────────────────────────────────
const DATA_DIR   = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const APPS_FILE  = path.join(DATA_DIR, 'applications.json');
const CFG_FILE   = path.join(DATA_DIR, 'config.json');

function readJSON(file, fallback = []) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return fallback; }
}
function writeJSON(file, data) {
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error(`⚠️  Failed to write ${file}:`, err.message);
  }
}

// Seed admin account on first run (wrapped in try-catch)
function seedAdmin() {
  try {
    // Ensure data directory exists
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const users = readJSON(USERS_FILE, []);
    if (!users.find(u => u.email === 'admin@ukvi.gov.uk')) {
      users.push({
        id: 'admin',
        name: 'Administrator',
        email: 'admin@ukvi.gov.uk',
        password: hashPwd('admin123'),
        nationality: 'British',
        dob: '1980-01-01',
        isAdmin: true,
        createdAt: new Date().toISOString()
      });
      writeJSON(USERS_FILE, users);
      console.log('✅ Admin account seeded: admin@ukvi.gov.uk / admin123');
    }
  } catch (err) {
    console.error('⚠️  seedAdmin error:', err.message);
    // Don't crash the server if seeding fails
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function hashPwd(pwd) {
  return crypto.createHash('sha256').update(pwd + 'ukvi_salt_2024').digest('hex');
}
function genId(prefix = 'UKVI') {
  return prefix + '-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
}

// ─── Gmail SMTP transporter ───────────────────────────────────────────────────
function getTransporter() {
  const cfg = readJSON(CFG_FILE, {});
  if (!cfg.smtpUser || !cfg.smtpPass) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass }
  });
}

async function sendEmail(to, subject, html) {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn('⚠️  SMTP not configured — email skipped. Set SMTP in Admin panel.');
    return { ok: false, reason: 'SMTP not configured' };
  }
  const cfg = readJSON(CFG_FILE, {});
  try {
    await transporter.sendMail({ from: `"UK Visas & Immigration" <${cfg.smtpUser}>`, to, subject, html });
    console.log(`📧 Email sent → ${to}`);
    return { ok: true };
  } catch (err) {
    console.error('❌ Email error:', err.message);
    return { ok: false, reason: err.message };
  }
}

// ─── Email templates ──────────────────────────────────────────────────────────
const VISA_LABELS = {
  'visit-standard': 'Visit Visa (Standard)',
  'visit-priority':  'Visit Visa (Priority)',
  'skilled-worker':  'Skilled Worker Visa',
  'student':         'Student Visa',
  'family':          'Family Visa',
  'business':        'Business Visitor Visa'
};

function emailApproved(app) {
  return {
    subject: `✅ UK Visa Approved — Reference ${app.id}`,
    html: `
<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  body{font-family:Arial,sans-serif;background:#f4f4f4;margin:0;padding:20px}
  .wrap{max-width:600px;margin:0 auto;background:white;border-radius:8px;overflow:hidden;border:1px solid #ddd}
  .header{background:#0a1628;padding:24px 32px;color:white}
  .header h1{margin:0;font-size:22px;color:#c9a84c;letter-spacing:1px}
  .header p{margin:4px 0 0;font-size:13px;color:#a0aec0}
  .gold-bar{height:4px;background:linear-gradient(90deg,#c9a84c,#f0d080,#c9a84c)}
  .body{padding:32px}
  .badge{display:inline-block;background:#dcfce7;color:#166534;padding:6px 16px;border-radius:20px;font-weight:bold;font-size:14px;margin-bottom:20px}
  .detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#f8f6f0;border-radius:8px;padding:20px;margin:20px 0}
  .detail-item label{display:block;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;margin-bottom:3px}
  .detail-item span{font-size:14px;font-weight:bold;color:#0a1628}
  .footer{background:#f8f8f8;padding:16px 32px;font-size:12px;color:#6b7280;border-top:1px solid #eee}
  .cta{display:inline-block;background:#c9a84c;color:#0a1628;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold;margin-top:16px}
</style></head><body>
<div class="wrap">
  <div class="header"><h1>♔ UK Visas &amp; Immigration</h1><p>His Majesty's Home Office</p></div>
  <div class="gold-bar"></div>
  <div class="body">
    <p style="color:#6b7280;font-size:14px">Dear <strong>${app.firstName} ${app.lastName}</strong>,</p>
    <div class="badge">✅ VISA APPLICATION APPROVED</div>
    <p style="font-size:15px;color:#374151;line-height:1.7">
      We are pleased to inform you that your application for a <strong>${VISA_LABELS[app.visaType] || app.visaType}</strong> 
      to enter the United Kingdom has been <strong>approved</strong>.
    </p>
    <div class="detail-grid">
      <div class="detail-item"><label>Reference number</label><span>${app.id}</span></div>
      <div class="detail-item"><label>Visa category</label><span>${VISA_LABELS[app.visaType] || app.visaType}</span></div>
      <div class="detail-item"><label>Approval date</label><span>${new Date().toLocaleDateString('en-GB', {day:'numeric',month:'long',year:'numeric'})}</span></div>
      <div class="detail-item"><label>Nationality</label><span>${app.nationality}</span></div>
      <div class="detail-item"><label>Intended arrival</label><span>${app.arrivalDate}</span></div>
      <div class="detail-item"><label>Intended departure</label><span>${app.departureDate}</span></div>
    </div>
    <p style="font-size:14px;color:#374151;line-height:1.7">
      Please log in to the portal to download your official <strong>Visa Approval Certificate</strong>, 
      which you should present at the UK port of entry alongside your valid passport.
    </p>
    <p style="font-size:13px;color:#6b7280;margin-top:20px;line-height:1.7">
      Please ensure your passport remains valid for the duration of your intended stay. 
      If you have any queries, contact UK Visas &amp; Immigration.
    </p>
  </div>
  <div class="footer">
    This is an automated notification from UK Visas &amp; Immigration. Reference: ${app.id}<br>
    © ${new Date().getFullYear()} His Majesty's Government — Home Office
  </div>
</div></body></html>`
  };
}

function emailRejected(app) {
  return {
    subject: `UK Visa Application Outcome — Reference ${app.id}`,
    html: `
<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  body{font-family:Arial,sans-serif;background:#f4f4f4;margin:0;padding:20px}
  .wrap{max-width:600px;margin:0 auto;background:white;border-radius:8px;overflow:hidden;border:1px solid #ddd}
  .header{background:#0a1628;padding:24px 32px;color:white}
  .header h1{margin:0;font-size:22px;color:#c9a84c;letter-spacing:1px}
  .header p{margin:4px 0 0;font-size:13px;color:#a0aec0}
  .gold-bar{height:4px;background:linear-gradient(90deg,#c9a84c,#f0d080,#c9a84c)}
  .body{padding:32px}
  .badge{display:inline-block;background:#fee2e2;color:#991b1b;padding:6px 16px;border-radius:20px;font-weight:bold;font-size:14px;margin-bottom:20px}
  .info-box{background:#f8f6f0;border-left:4px solid #c9a84c;border-radius:4px;padding:16px;margin:20px 0;font-size:14px;color:#374151;line-height:1.7}
  .footer{background:#f8f8f8;padding:16px 32px;font-size:12px;color:#6b7280;border-top:1px solid #eee}
</style></head><body>
<div class="wrap">
  <div class="header"><h1>♔ UK Visas &amp; Immigration</h1><p>His Majesty's Home Office</p></div>
  <div class="gold-bar"></div>
  <div class="body">
    <p style="color:#6b7280;font-size:14px">Dear <strong>${app.firstName} ${app.lastName}</strong>,</p>
    <div class="badge">APPLICATION UNSUCCESSFUL</div>
    <p style="font-size:15px;color:#374151;line-height:1.7">
      We regret to inform you that your application for a <strong>${VISA_LABELS[app.visaType] || app.visaType}</strong> 
      has been <strong>unsuccessful</strong> at this time.
    </p>
    <p style="font-size:14px;color:#6b7280">Reference: <strong>${app.id}</strong> &nbsp;·&nbsp; Decision date: <strong>${new Date().toLocaleDateString('en-GB')}</strong></p>
    <div class="info-box">
      <strong>What happens next?</strong><br>
      You may reapply after 28 days. Before reapplying, please review your supporting documents 
      and ensure all information is accurate and complete. If you believe this decision is incorrect, 
      you may request an administrative review.
    </div>
    <p style="font-size:13px;color:#6b7280;line-height:1.7">
      For further information, visit the UK Visas &amp; Immigration website or contact your nearest 
      Visa Application Centre.
    </p>
  </div>
  <div class="footer">
    This is an automated notification from UK Visas &amp; Immigration. Reference: ${app.id}<br>
    © ${new Date().getFullYear()} His Majesty's Government — Home Office
  </div>
</div></body></html>`
  };
}

function emailConfirmation(app) {
  return {
    subject: `Application Received — Reference ${app.id}`,
    html: `
<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  body{font-family:Arial,sans-serif;background:#f4f4f4;margin:0;padding:20px}
  .wrap{max-width:600px;margin:0 auto;background:white;border-radius:8px;overflow:hidden;border:1px solid #ddd}
  .header{background:#0a1628;padding:24px 32px;color:white}
  .header h1{margin:0;font-size:22px;color:#c9a84c;letter-spacing:1px}
  .header p{margin:4px 0 0;font-size:13px;color:#a0aec0}
  .gold-bar{height:4px;background:linear-gradient(90deg,#c9a84c,#f0d080,#c9a84c)}
  .body{padding:32px}
  .ref-box{background:#f8f6f0;border:2px solid #c9a84c;border-radius:8px;padding:20px;text-align:center;margin:20px 0}
  .ref-num{font-size:22px;font-weight:bold;color:#0a1628;letter-spacing:2px;font-family:monospace}
  .footer{background:#f8f8f8;padding:16px 32px;font-size:12px;color:#6b7280;border-top:1px solid #eee}
</style></head><body>
<div class="wrap">
  <div class="header"><h1>♔ UK Visas &amp; Immigration</h1><p>His Majesty's Home Office</p></div>
  <div class="gold-bar"></div>
  <div class="body">
    <p style="color:#6b7280;font-size:14px">Dear <strong>${app.firstName} ${app.lastName}</strong>,</p>
    <p style="font-size:15px;color:#374151;line-height:1.7">
      Thank you for submitting your <strong>${VISA_LABELS[app.visaType] || app.visaType}</strong> application. 
      We have received it and it is now under review.
    </p>
    <div class="ref-box">
      <p style="margin:0 0 6px;font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:2px">Your reference number</p>
      <div class="ref-num">${app.id}</div>
      <p style="margin:8px 0 0;font-size:12px;color:#6b7280">Keep this safe — you will need it to track your application</p>
    </div>
    <p style="font-size:14px;color:#374151;line-height:1.7">
      We will notify you by email once a decision has been made. 
      You can also log in to the portal to check your application status at any time.
    </p>
  </div>
  <div class="footer">
    This is an automated confirmation from UK Visas &amp; Immigration.<br>
    © ${new Date().getFullYear()} His Majesty's Government — Home Office
  </div>
</div></body></html>`
  };
}

// ─── AUTH routes ──────────────────────────────────────────────────────────────
app.post('/api/register', async (req, res) => {
  const { name, email, password, nationality, dob } = req.body;
  if (!name || !email || !password || !nationality || !dob)
    return res.status(400).json({ error: 'All fields required' });

  const users = readJSON(USERS_FILE);
  if (users.find(u => u.email === email))
    return res.status(409).json({ error: 'Email already registered' });

  const user = {
    id: genId('USR'),
    name, email,
    password: hashPwd(password),
    nationality, dob,
    isAdmin: false,
    createdAt: new Date().toISOString()
  };
  users.push(user);
  writeJSON(USERS_FILE, users);

  const { password: _, ...safe } = user;
  res.json({ ok: true, user: safe });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.email === email && u.password === hashPwd(password));
  if (!user) return res.status(401).json({ error: 'Invalid email or password' });
  const { password: _, ...safe } = user;
  res.json({ ok: true, user: safe });
});

// ─── SMTP CONFIG routes ───────────────────────────────────────────────────────
app.post('/api/admin/smtp', (req, res) => {
  const { smtpUser, smtpPass } = req.body;
  if (!smtpUser || !smtpPass) return res.status(400).json({ error: 'Missing credentials' });
  const cfg = readJSON(CFG_FILE, {});
  cfg.smtpUser = smtpUser;
  cfg.smtpPass = smtpPass;
  writeJSON(CFG_FILE, cfg);
  res.json({ ok: true });
});

app.get('/api/admin/smtp', (req, res) => {
  const cfg = readJSON(CFG_FILE, {});
  res.json({ smtpUser: cfg.smtpUser || '', configured: !!(cfg.smtpUser && cfg.smtpPass) });
});

// Test SMTP connection
app.post('/api/admin/smtp/test', async (req, res) => {
  const transporter = getTransporter();
  if (!transporter) return res.status(400).json({ error: 'SMTP not configured' });
  try {
    await transporter.verify();
    res.json({ ok: true, message: 'SMTP connection successful' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── APPLICATIONS routes ──────────────────────────────────────────────────────
app.post('/api/applications', async (req, res) => {
  const data = req.body;
  if (!data.email || !data.visaType || !data.firstName)
    return res.status(400).json({ error: 'Missing required fields' });

  const app_data = {
    id: genId('UKVI'),
    ...data,
    status: 'pending',
    submittedAt: new Date().toISOString()
  };

  const apps = readJSON(APPS_FILE);
  apps.push(app_data);
  writeJSON(APPS_FILE, apps);

  // Send confirmation email (non-blocking)
  const tpl = emailConfirmation(app_data);
  sendEmail(app_data.email, tpl.subject, tpl.html).catch(console.error);

  res.json({ ok: true, application: app_data });
});

// Get applications for a specific user email
app.get('/api/applications', (req, res) => {
  const { email, all } = req.query;
  const apps = readJSON(APPS_FILE);
  if (all === 'true') return res.json(apps); // admin use
  if (!email) return res.status(400).json({ error: 'email required' });
  res.json(apps.filter(a => a.email === email));
});

// Get single application
app.get('/api/applications/:id', (req, res) => {
  const apps = readJSON(APPS_FILE);
  const app = apps.find(a => a.id === req.params.id);
  if (!app) return res.status(404).json({ error: 'Not found' });
  res.json(app);
});

// Admin: update application status
app.patch('/api/applications/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'approved', 'rejected'].includes(status))
    return res.status(400).json({ error: 'Invalid status' });

  const apps = readJSON(APPS_FILE);
  const idx = apps.findIndex(a => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  apps[idx].status = status;
  apps[idx].decidedAt = new Date().toISOString();
  writeJSON(APPS_FILE, apps);

  // Send decision email
  let emailResult = { ok: false, reason: 'Status is pending' };
  if (status === 'approved') {
    const tpl = emailApproved(apps[idx]);
    emailResult = await sendEmail(apps[idx].email, tpl.subject, tpl.html);
  } else if (status === 'rejected') {
    const tpl = emailRejected(apps[idx]);
    emailResult = await sendEmail(apps[idx].email, tpl.subject, tpl.html);
  }

  res.json({ ok: true, application: apps[idx], emailResult });
});

// Admin: delete application
app.delete('/api/applications/:id', (req, res) => {
  let apps = readJSON(APPS_FILE);
  const before = apps.length;
  apps = apps.filter(a => a.id !== req.params.id);
  if (apps.length === before) return res.status(404).json({ error: 'Not found' });
  writeJSON(APPS_FILE, apps);
  res.json({ ok: true });
});

// ─── Health check endpoint ────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Static files (after all API routes) ──────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ─── Serve frontend for all other routes ──────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Start ────────────────────────────────────────────────────────────────────
seedAdmin();

const server = app.listen(PORT, HOST, () => {
  console.log(`\n🇬🇧  UK Visa Portal running on ${HOST}:${PORT}`);
  console.log(`📋  Admin login: admin@ukvi.gov.uk  /  admin123`);
  console.log(`⚙️   Configure Gmail SMTP in the Admin panel after logging in.\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

