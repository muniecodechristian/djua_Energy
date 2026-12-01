import nodemailer from 'nodemailer';
import config from '../config/env.config.js';

const createTransport = () => nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.secure,
  requireTLS: !config.smtp.secure,
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 20000,
  auth: {
    user: config.smtp.user,
    pass: config.smtp.password,
  },
});

const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

export const sendCredentialsEmail = async ({ toEmail, toName, role, identifier, password }) => {
  if (!config.smtp.user || !config.smtp.password || !config.smtp.from) {
    throw new Error('Configuration SMTP incomplète: SMTP_USER, SMTP_PASS et SMTP_FROM sont requis');
  }

  const safeName = escapeHtml(toName);
  const safeRole = escapeHtml(role);
  const safeIdentifier = escapeHtml(identifier);
  const safePassword = escapeHtml(password);

  const html = `<!doctype html>
  <html lang="fr">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:32px 12px;background:#f4f6f8;font-family:Arial,sans-serif;color:#1f2937">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr><td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden">
          <tr><td style="background:#111827;padding:26px 34px">
            <table role="presentation" width="100%"><tr>
              <td style="color:#fff;font-size:20px;font-weight:bold">DJUA ENERGY</td>
              <td align="right" style="color:#f59e0b;font-size:11px;font-weight:bold">ESPACE SÉCURISÉ</td>
            </tr></table>
          </td></tr>
          <tr><td style="padding:34px">
            <h1 style="margin:0 0 12px;font-size:24px;color:#111827">Bonjour ${safeName},</h1>
            <p style="margin:0 0 22px;font-size:15px;line-height:24px;color:#4b5563">Votre compte <strong>${safeRole}</strong> sur Djua Energy a été créé.</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px">
              <tr><td style="padding:16px 18px;border-bottom:1px solid #e5e7eb">
                <div style="font-size:11px;color:#6b7280;margin-bottom:6px">ADRESSE OU IDENTIFIANT</div>
                <div style="font-size:16px;font-weight:bold">${safeIdentifier}</div>
              </td></tr>
              <tr><td style="padding:16px 18px">
                <div style="font-size:11px;color:#6b7280;margin-bottom:6px">MOT DE PASSE TEMPORAIRE</div>
                <div style="font-size:18px;font-family:monospace;font-weight:bold">${safePassword}</div>
              </td></tr>
            </table>
            <div style="margin-top:22px;padding:13px 15px;border-left:4px solid #f59e0b;background:#fffbeb;border-radius:5px;font-size:13px;line-height:20px;color:#92400e">
              Changez ce mot de passe après votre première connexion.
            </div>
          </td></tr>
          <tr><td style="padding:20px 34px;border-top:1px solid #e5e7eb;background:#fafafa;font-size:12px;color:#6b7280">
            Djua Energy — Gestion solaire intelligente
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
  </html>`;

  const transport = createTransport();
  const result = await transport.sendMail({
    from: `Djua Energy <${config.smtp.from}>`,
    to: toEmail,
    subject: 'Vos identifiants Djua Energy',
    html,
  });

  console.info('[Brevo SMTP] Email envoyé', {
    recipient: toEmail,
    messageId: result.messageId,
    accepted: result.accepted,
    rejected: result.rejected,
  });

  return result;
};
