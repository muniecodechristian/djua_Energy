/**
 * Service d'envoi d'email via EmailJS.
 *
 * EmailJS est un service côté client : aucun backend n'est nécessaire.
 * Il envoie les identifiants (email + mot de passe par défaut) au
 * propriétaire du compte nouvellement créé par l'admin.
 *
 * ─── Configuration requise ───
 * 1. Créer un compte sur https://www.emailjs.com
 * 2. Ajouter un service email (Gmail, Outlook, etc.)
 * 3. Créer un template avec les variables :
 *      {{to_email}}    — l'email du destinataire
 *      {{to_name}}     — le nom complet du destinataire
 *      {{role}}        — le rôle attribué (Administrateur / Responsable shop)
 *      {{identifier}}  — l'identifiant de connexion
 *      {{password}}    — le mot de passe par défaut
 *
 *    Exemple de template EmailJS :
 *    ─────────────────────────────
 *    Sujet : Bienvenue sur Djua Energy – Vos identifiants de connexion
 *
 *    Bonjour {{to_name}},
 *
 *    Votre compte {{role}} a été créé sur la plateforme Djua Energy.
 *
 *    Voici vos identifiants de connexion :
 *    • Identifiant : {{identifier}}
 *    • Mot de passe : {{password}}
 *
 *    ⚠️ Pour des raisons de sécurité, nous vous recommandons de changer
 *    votre mot de passe dès votre première connexion.
 *
 *    Connexion : https://djua-energy.vercel.app/login
 *
 *    Cordialement,
 *    L'équipe Djua Energy
 *    ─────────────────────────────
 *
 * 4. Remplacer les 3 constantes ci-dessous par vos propres clés EmailJS.
 */

import emailjs from '@emailjs/browser';

const EMAILJS_SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID;
const EMAILJS_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
const EMAILJS_PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

/** Mot de passe par défaut attribué aux comptes créés par l'admin. */
export const DEFAULT_PASSWORD = 'djua2O26';
export const SHOP_TEAM_DEFAULT_PASSWORD = 'djua2026';

/** Labels lisibles pour les rôles */
const ROLE_LABELS = {
  admin: 'Administrateur',
  shop_manager: 'Responsable shop',
};

/**
 * Envoie les identifiants de connexion par email via EmailJS.
 *
 * @param {Object} params
 * @param {string} params.toEmail    — email du destinataire
 * @param {string} params.toName     — nom complet (prénom + nom)
 * @param {string} params.role       — rôle attribué ('admin' | 'shop_manager')
 * @param {string} params.identifier — identifiant de connexion (email/téléphone)
 * @param {string} params.password   — mot de passe par défaut
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export const sendCredentialsEmail = async ({ toEmail, toName, role, identifier, password }) => {
  try {
    console.info('[EmailJS] Préparation de l\'envoi', {
      recipient: toEmail,
      recipientName: toName,
      role,
      serviceConfigured: Boolean(EMAILJS_SERVICE_ID),
      templateConfigured: Boolean(EMAILJS_TEMPLATE_ID),
      publicKeyConfigured: Boolean(EMAILJS_PUBLIC_KEY),
    });

    const missingConfig = [
      ['VITE_EMAILJS_SERVICE_ID', EMAILJS_SERVICE_ID],
      ['VITE_EMAILJS_TEMPLATE_ID', EMAILJS_TEMPLATE_ID],
      ['VITE_EMAILJS_PUBLIC_KEY', EMAILJS_PUBLIC_KEY],
    ].filter(([, value]) => !value || value.startsWith('YOUR_') || value.includes('xxxx'));

    if (missingConfig.length) {
      console.error('[EmailJS] Configuration incomplète', {
        missingVariables: missingConfig.map(([name]) => name),
      });
      return {
        success: false,
        message: `Configuration EmailJS manquante : ${missingConfig.map(([name]) => name).join(', ')}`,
      };
    }

    const templateParams = {
      to_email: toEmail,
      to_name: toName,
      role: ROLE_LABELS[role] || role,
      identifier: identifier,
      password: password,
    };

    const result = await emailjs.send(
      EMAILJS_SERVICE_ID,
      EMAILJS_TEMPLATE_ID,
      templateParams,
      EMAILJS_PUBLIC_KEY,
    );

    console.info('[EmailJS] Envoi réussi', {
      recipient: toEmail,
      resultStatus: result.status,
      providerMessage: result.text,
      templateVariables: ['to_email', 'to_name', 'role', 'identifier', 'password'],
    });
    return { success: true, message: 'Email envoyé avec succès' };
  } catch (error) {
    console.error('[EmailJS] Envoi refusé', {
      recipient: toEmail,
      status: error?.status,
      code: error?.text || error?.code,
      message: error?.message,
      error,
    });
    return {
      success: false,
      message: error?.text || error?.message || 'Échec de l\'envoi de l\'email',
    };
  }
};
