import nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';
import { db, transaction } from '../lib/db.mjs';

if (process.env.MAIL_ENABLED !== 'true') {
  console.log('Order email delivery is disabled.');
  process.exit(0);
}
const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
const smtpPort = Number(process.env.SMTP_PORT || 587);
if (!SMTP_HOST || !SMTP_FROM || !Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535
  || Boolean(SMTP_USER) !== Boolean(SMTP_PASSWORD)) throw new Error('Configure SMTP before enabling email delivery.');

const mailer = nodemailer.createTransport({
  host: SMTP_HOST, port: smtpPort, secure: smtpPort === 465, requireTLS: smtpPort !== 465,
  ...(SMTP_USER && { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } }),
  connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000,
});

function receipt(body) {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ margin: 54 });
    const chunks = [];
    pdf.on('data', chunk => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);
    pdf.fontSize(20).text('Payment receipt').moveDown();
    pdf.fontSize(11).text(body);
    pdf.end();
  });
}

let delivered = 0;
let failed = 0;
for (let count = 0; count < 25; count++) {
  const mail = transaction(connection => {
    const next = connection.prepare(`SELECT * FROM mail_queue
      WHERE status IN ('queued', 'retry') AND next_attempt <= ?
      ORDER BY created, CASE stage WHEN 'received' THEN 1 WHEN 'admin_new' THEN 2 WHEN 'paid' THEN 3 WHEN 'shipped' THEN 4 ELSE 5 END LIMIT 1`).get(Date.now());
    if (!next) return null;
    connection.prepare("UPDATE mail_queue SET status = 'sending', attempts = attempts + 1 WHERE id = ?").run(next.id);
    return next;
  });
  if (!mail) break;
  try {
    const attachments = mail.stage === 'paid' ? [{ filename: 'payment-receipt.pdf', content: await receipt(mail.body) }] : [];
    await mailer.sendMail({
      from: SMTP_FROM, to: mail.recipient, subject: mail.subject, text: mail.body, attachments,
      messageId: '<' + mail.id + '@' + (new URL(process.env.SITE_URL || 'http://localhost').hostname) + '>',
      disableFileAccess: true, disableUrlAccess: true,
    });
    db().prepare("UPDATE mail_queue SET status = 'sent', error = NULL WHERE id = ?").run(mail.id);
    delivered++;
  } catch (error) {
    const attempts = mail.attempts + 1;
    const unclear = ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET'].includes(error.code);
    db().prepare('UPDATE mail_queue SET status = ?, error = ?, next_attempt = ? WHERE id = ?')
      .run(unclear ? 'review' : attempts >= 4 ? 'failed' : 'retry', String(error.code || 'DELIVERY_ERROR').slice(0, 80), Date.now() + 60_000 * 2 ** attempts, mail.id);
    failed++;
  }
}
mailer.close();
console.log('Order email batch:', delivered, 'sent,', failed, 'require retry or review.');
