import { useState } from 'react';
import { MapPin, UserPlus, Mail } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api/axios';
import useAuthStore from '../hooks/Zustand/useAuthStore';
import { useShopsQuery } from '../hooks/tanstack/useShops';
import { sendCredentialsEmail, DEFAULT_PASSWORD } from '../lib/emailService';

const emptyForm = { nom: '', prenom: '', postNom: '', identifier: '', whatsapp: '', shopId: '' };
const roleLabels = { admin: 'Administrateur', shop_manager: 'Responsable shop', technician: 'Technicien', commercial: 'Commercial' };
const roleDescriptions = { technician: 'Interventions et missions de terrain', commercial: 'Devis et suivi commercial' };

export default function TeamAccountForm({ onCreated, initialRole, allowedRoles, initialShopId = '' }) {
  const user = useAuthStore(state => state.user);
  const role = user?.role === 'administration' ? 'admin' : user?.role;
  const isAdmin = role === 'admin';
  const { data: shops = [], isError: shopsError } = useShopsQuery(isAdmin);
  const [form, setForm] = useState({ ...emptyForm, shopId: initialShopId });
  const availableRoles = allowedRoles || (isAdmin ? ['shop_manager', 'admin'] : ['technician', 'commercial']);
  const [teamRole, setTeamRole] = useState(initialRole || (isAdmin ? 'shop_manager' : 'technician'));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const assignedShop = shops.find(shop => shop._id === form.shopId);
  const assignedZone = isAdmin ? (teamRole === 'admin' ? '' : assignedShop?.region || '') : (user?.zone || '').trim();

  const update = event => setForm(previous => ({ ...previous, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault();
    if (isAdmin && teamRole !== 'admin' && !assignedShop) {
      toast.error('Sélectionnez un shop avant de créer ce compte.');
      return;
    }
    if (!assignedZone && teamRole !== 'admin') {
      toast.error('Votre compte n’a pas de zone attribuée. Contactez un administrateur.');
      return;
    }
    if (['technician', 'commercial'].includes(teamRole) && !form.whatsapp.trim()) {
      toast.error('Le numéro WhatsApp est obligatoire pour les techniciens et commerciaux.');
      return;
    }

    setIsSubmitting(true);
    // Pour les rôles admin et shop_manager créés par un admin, utiliser le mot de passe par défaut
    const useDefaultPassword = isAdmin && ['admin', 'shop_manager'].includes(teamRole);
    const finalPassword = useDefaultPassword ? DEFAULT_PASSWORD : form.password;

    try {
      const response = await api.post('/auth/team-users', {
        nom: form.nom,
        prenom: form.prenom,
        postNom: form.postNom,
        identifier: form.identifier.trim(),
        ...(form.whatsapp.trim() ? { whatsapp: form.whatsapp.trim() } : {}),
        password: finalPassword,
        role: teamRole,
        ...(assignedZone ? { zone: assignedZone } : {}),
        ...(isAdmin && teamRole !== 'admin' ? { shopId: assignedShop._id } : {}),
      });

      toast.success(assignedShop ? `${roleLabels[teamRole]} affecté au shop ${assignedShop.name}.` : 'Compte administrateur créé.');

      // ── Envoi des identifiants par email via EmailJS ──
      if (useDefaultPassword) {
        const identifierValue = form.identifier.trim();
        const toName = `${form.prenom} ${form.nom}`.trim();
        // Déterminer l'email du destinataire : si l'identifiant est un email, l'utiliser directement
        const isEmail = identifierValue.includes('@');

        if (isEmail) {
          toast.loading('Envoi des identifiants par email…', { id: 'email-sending' });
          const emailResult = await sendCredentialsEmail({
            toEmail: identifierValue,
            toName,
            role: teamRole,
            identifier: identifierValue,
            password: finalPassword,
          });

          if (emailResult.success) {
            toast.success('📧 Identifiants envoyés par email avec succès !', { id: 'email-sending' });
          } else {
            toast.error(`Compte créé mais l'email n'a pas pu être envoyé : ${emailResult.message}`, { id: 'email-sending' });
          }
        } else {
          toast.info('⚠️ Compte créé. L\'identifiant n\'est pas un email — les identifiants ne peuvent pas être envoyés automatiquement. Communiquez-les manuellement.', { duration: 8000 });
        }
      }

      onCreated?.(response.data?.data);
      setForm(emptyForm);
    } catch (error) {
      toast.error(error.response?.data?.message || error.response?.data?.error?.message || 'Impossible de créer ce compte.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return <form className="ops-form" onSubmit={submit}>
    <div className="ops-form-row">
      <label>Prénom<input name="prenom" autoComplete="given-name" value={form.prenom} onChange={update} minLength={2} required/></label>
      <label>Nom<input name="nom" autoComplete="family-name" value={form.nom} onChange={update} minLength={2} required/></label>
    </div>
    <label>Post-nom <span>(facultatif)</span><input name="postNom" autoComplete="additional-name" value={form.postNom} onChange={update}/></label>
    {availableRoles.length === 1 ? <label>Fonction<input value={roleLabels[teamRole]} readOnly/></label> : role === 'shop_manager' ? (
      <fieldset className="ops-team-role-picker">
        <legend>Type de compte à créer</legend>
        <div className="ops-team-role-options">
          {availableRoles.map(option => (
            <button
              key={option}
              type="button"
              className="ops-team-role-option"
              aria-pressed={teamRole === option}
              onClick={() => setTeamRole(option)}
            >
              <strong>{roleLabels[option]}</strong>
              <small>{roleDescriptions[option]}</small>
            </button>
          ))}
        </div>
      </fieldset>
    ) : <label>Fonction<select value={teamRole} onChange={event => setTeamRole(event.target.value)}>{availableRoles.map(option => <option key={option} value={option}>{roleLabels[option]}</option>)}</select></label>}
    <label>Numéro WhatsApp <span style={{ color: '#ea580c' }}>*</span><input name="whatsapp" type="tel" autoComplete="tel" placeholder="+243…" value={form.whatsapp} onChange={update} required={['technician', 'commercial'].includes(teamRole)}/><small>Numéro WhatsApp obligatoire pour la coordination de terrain.</small></label>
    <label>Email ou téléphone<input name="identifier" type="text" autoComplete="username" placeholder="nom@exemple.com ou +243…" value={form.identifier} onChange={update} required/><small>L'email servira à envoyer les identifiants de connexion.</small></label>
    {isAdmin && ['admin', 'shop_manager'].includes(teamRole)
      ? <label>Mot de passe par défaut <Mail size={14} className="inline text-orange-500"/><input type="text" value={DEFAULT_PASSWORD} readOnly className="ops-readonly-field"/><small>🔒 Mot de passe par défaut — sera envoyé par email au propriétaire du compte.</small></label>
      : <label>Mot de passe initial<input name="password" type="password" autoComplete="new-password" minLength={8} value={form.password || ''} onChange={event => setForm(prev => ({ ...prev, password: event.target.value }))} required/><small>8 caractères minimum, avec majuscule, minuscule, chiffre et caractère spécial.</small></label>}
    {teamRole !== 'admin' && (isAdmin
      ? <label><span className="inline-flex items-center gap-2"><MapPin size={14}/>Shop d’affectation</span>
        {initialShopId
          ? <input value={assignedShop ? `${assignedShop.name} — ${assignedShop.region}` : 'Chargement du shop…'} readOnly />
          : <select name="shopId" value={form.shopId} onChange={update} required>
              <option value="">Sélectionner un shop</option>
              {shops.map(shop => <option key={shop._id} value={shop._id}>{shop.name} — {shop.region}</option>)}
            </select>}
        {assignedShop && <small>{assignedShop.address}</small>}
        {shopsError
          ? <small role="alert">Impossible de charger les shops. Réessayez ou contactez un administrateur.</small>
          : !shops.length && <small>Créez d’abord un shop dans Paramètres → Shops & équipes.</small>}
      </label>
      : <label><span className="inline-flex items-center gap-2"><MapPin size={14}/>Zone d’affectation</span><input value={user?.zone || ''} readOnly placeholder="Zone du responsable" required/></label>)}
    <div className="ops-inline-actions"><button className="ops-button primary" type="submit" disabled={isSubmitting || (!isAdmin && !assignedZone) || (isAdmin && teamRole !== 'admin' && !assignedShop)}><UserPlus size={16}/>{isSubmitting ? 'Création…' : `Créer ${roleLabels[teamRole].toLowerCase()}`}</button></div>
  </form>;
}