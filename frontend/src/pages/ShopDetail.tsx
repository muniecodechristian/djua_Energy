import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CalendarDays, UserCheck, Users, UserPlus, Mail, Phone, ShieldCheck, ChevronDown, PauseCircle, PlayCircle, Trash2, UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api/axios';
import useAuthStore from '../hooks/Zustand/useAuthStore';
import TeamAccountForm from '../components/TeamAccountForm';
import { TableSkeleton } from '../components/PageSkeleton';
import PageEntrance from '../components/PageEntrance';
import './ShopDetail.css';

const roleLabels = {
  shop_manager: 'Responsable shop',
  technician: 'Technicien',
  commercial: 'Commercial',
  admin: 'Administrateur',
};

function formatDate(value) {
  if (!value) return 'Non renseignée';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Non renseignée' : date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export default function ShopDetail() {
  const { shopId } = useParams();
  const user = useAuthStore(state => state.user);
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showManagerForm, setShowManagerForm] = useState(false);
  const [showExistingManagers, setShowExistingManagers] = useState(false);
  const [managers, setManagers] = useState([]);
  const [selectedManagerId, setSelectedManagerId] = useState('');
  const [isLoadingManagers, setIsLoadingManagers] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [managerAction, setManagerAction] = useState('');

  const loadDetails = async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await api.get(`/api/shops/${shopId}`);
      setData(response.data?.data || null);
    } catch (loadError) {
      setError(loadError.response?.data?.message || 'Impossible de charger les informations de ce shop.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [shopId]);

  const openExistingManagers = async () => {
    setShowExistingManagers(true);
    setIsLoadingManagers(true);
    try {
      const response = await api.get('/auth/team-users');
      setManagers((response.data?.data || []).filter(member =>
        member.role === 'shop_manager' && member.status !== 'suspended'
      ));
    } catch (loadError) {
      toast.error(loadError.response?.data?.message || 'Impossible de charger les responsables existants.');
    } finally {
      setIsLoadingManagers(false);
    }
  };

  const assignExistingManager = async () => {
    if (!selectedManagerId) {
      toast.error('Sélectionnez un responsable existant.');
      return;
    }
    setIsAssigning(true);
    try {
      await api.put(`/api/shops/${shopId}/manager`, { managerId: selectedManagerId });
      toast.success('Responsable assigné au shop.');
      setShowExistingManagers(false);
      setSelectedManagerId('');
      await loadDetails();
    } catch (assignError) {
      toast.error(assignError.response?.data?.message || 'Impossible d’assigner ce responsable.');
    } finally {
      setIsAssigning(false);
    }
  };

  const removeManager = async () => {
    if (!manager) return;
    if (!window.confirm(`Retirer ${manager.prenom} ${manager.nom} comme responsable de ce shop ?`)) return;
    setManagerAction('remove');
    try {
      await api.put(`/api/shops/${shopId}/manager`, { managerId: null });
      toast.success('Responsable retiré du shop.');
      await loadDetails();
    } catch (removeError) {
      toast.error(removeError.response?.data?.message || 'Impossible de retirer ce responsable.');
    } finally {
      setManagerAction('');
    }
  };

  const toggleManagerStatus = async () => {
    if (!manager) return;
    const nextStatus = manager.status === 'suspended' ? 'active' : 'suspended';
    setManagerAction(nextStatus);
    try {
      await api.patch(`/auth/team-users/${manager._id}/status`, { status: nextStatus });
      toast.success(nextStatus === 'suspended' ? 'Responsable suspendu.' : 'Responsable réactivé.');
      await loadDetails();
    } catch (statusError) {
      toast.error(statusError.response?.data?.message || 'Impossible de modifier le statut.');
    } finally {
      setManagerAction('');
    }
  };

  const deleteManager = async () => {
    if (!manager) return;
    if (!window.confirm(`Supprimer définitivement le compte de ${manager.prenom} ${manager.nom} ?\nCette action est destinée aux tests locaux.`)) return;
    setManagerAction('delete');
    try {
      await api.delete(`/auth/team-users/${manager._id}`);
      toast.success('Compte du responsable supprimé.');
      await loadDetails();
    } catch (deleteError) {
      toast.error(deleteError.response?.data?.message || 'Impossible de supprimer ce compte.');
    } finally {
      setManagerAction('');
    }
  };

  if (user?.role !== 'admin' && user?.role !== 'administration') {
    return <Navigate to="/dashboard" replace />;
  }

  if (isLoading) {
    return <PageEntrance className="shop-detail-page"><TableSkeleton /></PageEntrance>;
  }

  if (error) {
    return (
      <PageEntrance className="shop-detail-page">
        <div className="shop-detail-empty" role="alert">
          <h1>Shop indisponible</h1>
          <p>{error}</p>
          <button type="button" className="ops-button" onClick={loadDetails}>Réessayer</button>
        </div>
      </PageEntrance>
    );
  }

  if (!data?.shop) return null;
  const { shop, manager, team, summary } = data;

  return (
    <PageEntrance className="shop-detail-page">
      <header className="shop-detail-heading">
        <div>
          <Link to="/AdministrationSettings" className="shop-detail-back"><ArrowLeft size={15}/> Paramètres</Link>
          <p className="ops-eyebrow">FICHE SHOP</p>
          <h1>{shop.name}</h1>
          <p>{shop.address} · {shop.region}</p>
        </div>
        <span className="shop-detail-status"><span /> Actif</span>
      </header>

      <div className="shop-detail-layout">
        <main className="shop-detail-main">
          <section className="shop-detail-card">
            <header><h2><Building2 size={17}/>Informations générales</h2></header>
            <dl className="shop-detail-info">
              <div><dt>Nom</dt><dd>{shop.name}</dd></div>
              <div><dt>Adresse</dt><dd>{shop.address}</dd></div>
              <div><dt>Région</dt><dd>{shop.region}</dd></div>
              <div><dt>Date de création</dt><dd><CalendarDays size={14}/>{formatDate(shop.createdAt)}</dd></div>
              {shop.createdBy && <div><dt>Créé par</dt><dd>{shop.createdBy.prenom} {shop.createdBy.nom}</dd></div>}
            </dl>
          </section>

          <section className="shop-detail-card">
            <header>
              <h2><Users size={17}/>Équipe du shop</h2>
              <small>{summary.total} membre(s)</small>
            </header>
            {team.length === 0 ? (
              <div className="shop-detail-empty-inline">Aucun membre affecté à ce shop.</div>
            ) : (
              <div className="shop-detail-table">
                {team.map(member => (
                  <div className="shop-detail-member" key={member._id}>
                    <span className="shop-detail-member-avatar">{(member.prenom?.[0] || '') + (member.nom?.[0] || '')}</span>
                    <span className="shop-detail-member-name">
                      <strong>{member.prenom} {member.nom}</strong>
                      <small>{roleLabels[member.role] || member.role}</small>
                      {member.postNom && <small>Post-nom : {member.postNom}</small>}
                      {member.zone && <small>Zone : {member.zone}</small>}
                    </span>
                    <span className="shop-detail-member-contact">
                      {member.identifier && <small><Mail size={12}/>{member.identifier}</small>}
                      {member.whatsapp && <small><Phone size={12}/>{member.whatsapp}</small>}
                      <small><CalendarDays size={12}/>Créé le {formatDate(member.createdAt)}</small>
                    </span>
                    <span className={`shop-detail-member-status ${member.status === 'suspended' ? 'is-suspended' : ''}`}>
                      {member.status === 'suspended' ? 'Suspendu' : 'Actif'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>

        <aside className="shop-detail-side">
          <section className="shop-detail-card">
            <header><h2><ShieldCheck size={17}/>Responsable de shop</h2></header>
            {manager ? (
              <div className="shop-detail-manager">
                <span className="shop-detail-manager-avatar"><UserCheck size={20}/></span>
                <div>
                  <strong>{manager.prenom} {manager.nom}</strong>
                  {manager.postNom && <small>Post-nom : {manager.postNom}</small>}
                  <small><Mail size={12}/>{manager.identifier}</small>
                  {manager.whatsapp && <small><Phone size={12}/>{manager.whatsapp}</small>}
                  {manager.status && <small>Statut : {manager.status === 'active' ? 'Actif' : 'Suspendu'}</small>}
                  <small>Créé le {formatDate(manager.createdAt)}</small>
                </div>
              </div>
            ) : (
              <div className="shop-detail-manager-empty">
                <p>Aucun responsable n’est actuellement assigné à ce shop.</p>
              </div>
            )}

            <div className="shop-detail-manager-actions">
              <button type="button" className="ops-button" onClick={openExistingManagers}>
                <UserCheck size={15}/> Assigner un responsable existant
                <ChevronDown size={13}/>
              </button>
              <button type="button" className="ops-button primary" onClick={() => setShowManagerForm(true)}>
                <UserPlus size={15}/> Ajouter une nouvelle personne
              </button>
            </div>

            {manager && (
              <div className="shop-detail-manager-controls">
                <button type="button" className="shop-detail-danger-button" onClick={removeManager} disabled={Boolean(managerAction)}>
                  <UserMinus size={14}/>
                  {managerAction === 'remove' ? 'Retrait…' : 'Retirer du shop'}
                </button>
                <button type="button" className="shop-detail-warning-button" onClick={toggleManagerStatus} disabled={Boolean(managerAction)}>
                  {manager.status === 'suspended' ? <PlayCircle size={14}/> : <PauseCircle size={14}/>}
                  {managerAction === 'active' || managerAction === 'suspended'
                    ? 'Modification…'
                    : manager.status === 'suspended'
                      ? 'Réactiver le compte'
                      : 'Suspendre le compte'}
                </button>
                <button type="button" className="shop-detail-delete-button" onClick={deleteManager} disabled={Boolean(managerAction)}>
                  <Trash2 size={14}/>
                  {managerAction === 'delete' ? 'Suppression…' : 'Supprimer le compte'}
                </button>
              </div>
            )}

            {showExistingManagers && (
              <div className="shop-detail-existing-manager">
                <label>
                  Responsable disponible
                  <select
                    value={selectedManagerId}
                    onChange={event => setSelectedManagerId(event.target.value)}
                    disabled={isLoadingManagers}
                  >
                    <option value="">Sélectionner un responsable</option>
                    {managers.map(existingManager => (
                      <option key={existingManager._id} value={existingManager._id}>
                        {existingManager.prenom} {existingManager.nom}
                        {existingManager.shopId?.name ? ` — déjà affecté à ${existingManager.shopId.name}` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {isLoadingManagers
                  ? <small>Chargement des responsables…</small>
                  : managers.length === 0
                    ? <small>Aucun responsable shop existant disponible.</small>
                    : null}
                <button
                  type="button"
                  className="ops-button primary"
                  onClick={assignExistingManager}
                  disabled={isAssigning || !selectedManagerId}
                >
                  {isAssigning ? 'Assignation…' : 'Confirmer l’assignation'}
                </button>
              </div>
            )}
          </section>

          <section className="shop-detail-card">
            <header><h2><Users size={17}/>Répartition</h2></header>
            <div className="shop-detail-stats">
              <div><strong>{summary.active}</strong><span>Actifs</span></div>
              <div><strong>{summary.suspended}</strong><span>Suspendus</span></div>
              <div><strong>{summary.technician}</strong><span>Techniciens</span></div>
              <div><strong>{summary.commercial}</strong><span>Commercials</span></div>
            </div>
          </section>
        </aside>
      </div>

      {showManagerForm && (
        <div className="shop-detail-modal-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) setShowManagerForm(false);
        }}>
          <section className="shop-detail-modal" role="dialog" aria-modal="true" aria-label="Ajouter un responsable shop">
            <header>
              <div><p className="ops-eyebrow">NOUVEAU COMPTE</p><h2>Ajouter un responsable</h2></div>
              <button type="button" className="shop-detail-modal-close" onClick={() => setShowManagerForm(false)} aria-label="Fermer">×</button>
            </header>
            <TeamAccountForm
              initialRole="shop_manager"
              allowedRoles={['shop_manager']}
              initialShopId={shopId}
              onCreated={() => {
                setShowManagerForm(false);
                loadDetails();
              }}
            />
          </section>
        </div>
      )}
    </PageEntrance>
  );
}
