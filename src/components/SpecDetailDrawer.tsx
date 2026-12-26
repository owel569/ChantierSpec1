import { X, Trash2 } from 'lucide-react';
import {
  PhaseRelease,
  PriorityLevel,
  SpecRequirement,
  SpecStatus,
} from '../types/specs';

interface SpecDetailDrawerProps {
  spec: SpecRequirement | null;
  isCustom: boolean;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<SpecRequirement>) => void;
  onDeleteCustom: (id: string) => void;
}

const STATUS_OPTIONS: SpecStatus[] = [
  'À valider',
  'Spécifié',
  'En développement',
  'Validé',
  'Différé',
];

const PRIORITY_OPTIONS: PriorityLevel[] = ['P0', 'P1', 'P2'];
const PHASE_OPTIONS: PhaseRelease[] = ['MVP', 'V1', 'V2'];

export function SpecDetailDrawer({
  spec,
  isCustom,
  onClose,
  onUpdate,
  onDeleteCustom,
}: SpecDetailDrawerProps) {
  if (!spec) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/25 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-spec-title"
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-white border-l border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {spec.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>{spec.axe}</span>
              <span aria-hidden="true">·</span>
              <span>{spec.module}</span>
            </div>
            <h2
              id="drawer-spec-title"
              className="mt-1.5 text-lg font-semibold leading-snug text-slate-900"
            >
              {spec.titre}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            aria-label="Fermer le panneau"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Quick editable controls */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-b border-slate-200 pb-6">
            <div>
              <label
                htmlFor="spec-status"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Statut de validation
              </label>
              <select
                id="spec-status"
                value={spec.statut}
                onChange={(e) =>
                  onUpdate(spec.id, { statut: e.target.value as SpecStatus })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-amber-700 focus:outline-none"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="spec-priority"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Priorité
              </label>
              <select
                id="spec-priority"
                value={spec.priorite}
                onChange={(e) =>
                  onUpdate(spec.id, { priorite: e.target.value as PriorityLevel })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-amber-700 focus:outline-none"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt} {opt === 'P0' ? '· Critique' : opt === 'P1' ? '· Haute' : '· Moyenne'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="spec-phase"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Phase cible
              </label>
              <select
                id="spec-phase"
                value={spec.phase}
                onChange={(e) =>
                  onUpdate(spec.id, { phase: e.target.value as PhaseRelease })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-amber-700 focus:outline-none"
              >
                {PHASE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500">Description fonctionnelle</h3>
            <p className="text-sm leading-relaxed text-slate-800">{spec.description}</p>
          </section>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 border-t border-slate-200 pt-5">
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">Acteurs concernés</h3>
              <p className="text-sm text-slate-800">{spec.acteurs}</p>
            </section>
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">
                Domaine & effort estimé
              </h3>
              <p className="text-sm text-slate-800">
                {spec.domaine} · Taille <span className="font-mono font-medium">{spec.effortEstime}</span>
              </p>
            </section>
          </div>

          <section className="space-y-2 border-t border-slate-200 pt-5">
            <h3 className="text-xs font-semibold text-slate-500">Règle métier impérative</h3>
            <p className="text-sm leading-relaxed text-slate-900 bg-slate-50 border border-slate-200 rounded-md p-3.5">
              {spec.regleMetier}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500">
              Critères d’acceptation (QA / Dev)
            </h3>
            <p className="text-sm leading-relaxed text-slate-800">
              {spec.criteresAcceptation}
            </p>
          </section>

          <section className="space-y-2 border-t border-slate-200 pt-5">
            <h3 className="text-xs font-semibold text-slate-500">
              Architecture & composants techniques
            </h3>
            <p className="font-mono text-xs leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3.5">
              {spec.composantsTechniques}
            </p>
          </section>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 border-t border-slate-200 pt-5">
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">Risque couvert</h3>
              <p className="text-sm text-slate-800">{spec.risqueCouvert}</p>
            </section>
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">Dépendances</h3>
              <p className="font-mono text-xs text-slate-700">{spec.dependances}</p>
            </section>
          </div>

          <section className="space-y-1.5 border-t border-slate-200 pt-5">
            <h3 className="text-xs font-semibold text-slate-500">KPI / Indicateur cible</h3>
            <p className="text-sm font-medium text-amber-800">{spec.kpiCible}</p>
          </section>

          <section className="space-y-2 border-t border-slate-200 pt-5">
            <label
              htmlFor="spec-notes"
              className="block text-xs font-semibold text-slate-500"
            >
              Notes d’architecture / commentaires (inclus dans l’export Excel & CSV)
            </label>
            <textarea
              id="spec-notes"
              rows={4}
              value={spec.notes || ''}
              onChange={(e) => onUpdate(spec.id, { notes: e.target.value })}
              placeholder="Ajoutez une décision produit, un arbitrage prestataire (PSP, assureur, KYC) ou une contrainte technique..."
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
            />
          </section>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
          {isCustom ? (
            <button
              type="button"
              onClick={() => {
                onDeleteCustom(spec.id);
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Supprimer l’exigence
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Modifications sauvegardées localement
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
