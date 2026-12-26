import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  PhaseRelease,
  PriorityLevel,
  SpecAxis,
  SpecDomain,
  SpecRequirement,
} from '../types/specs';
import { SPEC_AXES } from '../data/btpSpecs';

interface AddSpecModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (spec: SpecRequirement) => void;
  nextIdSuggestion: string;
}

const DOMAIN_OPTIONS: SpecDomain[] = [
  'Frontend Web',
  'Mobile / PWA Terrain',
  'Backend API',
  'Paiement / PSP',
  'Infra / Sécurité',
  'Data / Conformité',
  'Back-Office Ops',
];

export function AddSpecModal({
  open,
  onClose,
  onAdd,
  nextIdSuggestion,
}: AddSpecModalProps) {
  const [axe, setAxe] = useState<SpecAxis>(SPEC_AXES[0]);
  const [moduleName, setModuleName] = useState('');
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [acteurs, setActeurs] = useState('Locataire B2B, Loueur');
  const [priorite, setPriorite] = useState<PriorityLevel>('P1');
  const [phase, setPhase] = useState<PhaseRelease>('V1');
  const [domaine, setDomaine] = useState<SpecDomain>('Backend API');
  const [effort, setEffort] = useState<'S' | 'M' | 'L' | 'XL'>('M');
  const [regleMetier, setRegleMetier] = useState('');
  const [criteresAcceptation, setCriteresAcceptation] = useState('');
  const [kpiCible, setKpiCible] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titre.trim() || !description.trim()) {
      setError('Veuillez renseigner au minimum le titre et la description.');
      return;
    }

    const newSpec: SpecRequirement = {
      id: nextIdSuggestion,
      axe,
      module: moduleName.trim() || 'Personnalisé',
      titre: titre.trim(),
      description: description.trim(),
      acteurs: acteurs.trim() || 'À préciser',
      priorite,
      phase,
      statut: 'À valider',
      domaine,
      effortEstime: effort,
      regleMetier: regleMetier.trim() || 'À documenter avec l’équipe produit.',
      criteresAcceptation:
        criteresAcceptation.trim() || 'Tests fonctionnels et revue sécurité validés.',
      composantsTechniques: 'À définir lors du cadrage technique',
      dependances: 'Aucune spécifiée',
      risqueCouvert: 'Risque métier spécifique ajouté par le Product Manager',
      kpiCible: kpiCible.trim() || 'À définir',
    };

    onAdd(newSpec);
    setModuleName('');
    setTitre('');
    setDescription('');
    setRegleMetier('');
    setCriteresAcceptation('');
    setKpiCible('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-spec-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="add-spec-title" className="text-base font-semibold text-slate-900">
              Ajouter une exigence au cahier
            </h2>
            <p className="text-xs text-slate-500">
              Identifiant attribué : <span className="font-mono">{nextIdSuggestion}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Axe prioritaire
              </label>
              <select
                value={axe}
                onChange={(e) => setAxe(e.target.value as SpecAxis)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none"
              >
                {SPEC_AXES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Module / Sous-ensemble
              </label>
              <input
                type="text"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                placeholder="ex. Facturation B2B"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Titre de l’exigence *
            </label>
            <input
              type="text"
              required
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="ex. Gestion des bons de commande et numéros de chantier B2B"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Description détaillée *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Précisez le besoin fonctionnel, les cas limites et la valeur ajoutée attendue..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Priorité
              </label>
              <select
                value={priorite}
                onChange={(e) => setPriorite(e.target.value as PriorityLevel)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-amber-700 focus:outline-none"
              >
                <option value="P0">P0 · Critique</option>
                <option value="P1">P1 · Haute</option>
                <option value="P2">P2 · Moyenne</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phase
              </label>
              <select
                value={phase}
                onChange={(e) => setPhase(e.target.value as PhaseRelease)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-amber-700 focus:outline-none"
              >
                <option value="MVP">MVP</option>
                <option value="V1">V1</option>
                <option value="V2">V2</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Effort
              </label>
              <select
                value={effort}
                onChange={(e) => setEffort(e.target.value as 'S' | 'M' | 'L' | 'XL')}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-amber-700 focus:outline-none"
              >
                <option value="S">S</option>
                <option value="M">M</option>
                <option value="L">L</option>
                <option value="XL">XL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Domaine
              </label>
              <select
                value={domaine}
                onChange={(e) => setDomaine(e.target.value as SpecDomain)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-amber-700 focus:outline-none"
              >
                {DOMAIN_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Acteurs concernés
              </label>
              <input
                type="text"
                value={acteurs}
                onChange={(e) => setActeurs(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                KPI cible
              </label>
              <input
                type="text"
                value={kpiCible}
                onChange={(e) => setKpiCible(e.target.value)}
                placeholder="ex. Réduction 20% du délai de paiement"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Règle métier
            </label>
            <input
              type="text"
              value={regleMetier}
              onChange={(e) => setRegleMetier(e.target.value)}
              placeholder="Contrainte bloquante ou logique conditionnelle..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Critères d’acceptation
            </label>
            <input
              type="text"
              value={criteresAcceptation}
              onChange={(e) => setCriteresAcceptation(e.target.value)}
              placeholder="Conditions vérifiables pour validation QA..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Enregistrer l’exigence
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
