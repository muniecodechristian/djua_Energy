import axios from 'axios';
import config from '../config/env.config.js';

const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

export const sendCredentialsEmail = async ({ toEmail, toName, role, identifier, password }) => {
  if (!config.brevo.apiKey || !config.brevo.senderEmail) {
    throw new Error('Configuration Brevo incomplète: BREVO_API_KEY et BREVO_SENDER_EMAIL sont requis');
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

  const response = await axios.post('https://api.brevo.com/v3/smtp/email', {
    sender: {
      name: 'Djua Energy',
      email: config.brevo.senderEmail,
    },
    to: [{ email: toEmail, name: toName }],
    subject: 'Vos identifiants Djua Energy',
    htmlContent: html,
    textContent: `Bonjour ${toName},\n\nVotre compte ${role} sur Djua Energy a été créé.\nIdentifiant: ${identifier}\nMot de passe temporaire: ${password}\n\nChangez ce mot de passe après votre première connexion.`,
  }, {
    headers: {
      'api-key': config.brevo.apiKey,
      accept: 'application/json',
      'content-type': 'application/json',
    },
    timeout: 15000,
  });
  const result = response.data;

  console.info('[Brevo API] Email envoyé', {
    recipient: toEmail,
    messageId: result.messageId,
  });

  return result;
};
