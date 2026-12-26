import { useMemo, useState } from 'react';
import {
  Search,
  ArrowUpDown,
  Plus,
  Download,
  RotateCcw,
  ChevronRight,
} from 'lucide-react';
import {
  PhaseRelease,
  PriorityLevel,
  SpecAxis,
  SpecRequirement,
  SpecStatus,
} from '../types/specs';
import { SPEC_AXES } from '../data/btpSpecs';
import { exportSpecsToCsv } from '../utils/exportWorkbook';

interface SpecsMatrixViewProps {
  specs: SpecRequirement[];
  onSelectSpec: (spec: SpecRequirement) => void;
  onUpdateStatus: (id: string, status: SpecStatus) => void;
  onOpenAddModal: () => void;
  onResetFiltersAndData: () => void;
  hasCustomChanges: boolean;
}

type SortField = 'id' | 'priorite' | 'phase' | 'axe' | 'statut' | 'effortEstime';

const PRIORITY_RANK: Record<PriorityLevel, number> = { P0: 0, P1: 1, P2: 2 };
const PHASE_RANK: Record<PhaseRelease, number> = { MVP: 0, V1: 1, V2: 2 };
const EFFORT_RANK: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 0, M: 1, L: 2, XL: 3 };

function priorityLabelClass(p: PriorityLevel): string {
  if (p === 'P0') return 'text-red-700 font-semibold';
  if (p === 'P1') return 'text-amber-700 font-semibold';
  return 'text-slate-600 font-medium';
}

function priorityText(p: PriorityLevel): string {
  if (p === 'P0') return 'P0 · Critique';
  if (p === 'P1') return 'P1 · Haute';
  return 'P2 · Moyenne';
}

function statusTextClass(s: SpecStatus): string {
  if (s === 'Validé') return 'text-emerald-700';
  if (s === 'En développement') return 'text-blue-700';
  if (s === 'À valider') return 'text-amber-700';
  if (s === 'Différé') return 'text-slate-500';
  return 'text-slate-700';
}

export function SpecsMatrixView({
  specs,
  onSelectSpec,
  onUpdateStatus,
  onOpenAddModal,
  onResetFiltersAndData,
  hasCustomChanges,
}: SpecsMatrixViewProps) {
  const [search, setSearch] = useState('');
  const [selectedAxis, setSelectedAxis] = useState<'ALL' | SpecAxis>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<'ALL' | PriorityLevel>('ALL');
  const [selectedPhase, setSelectedPhase] = useState<'ALL' | PhaseRelease>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | SpecStatus>('ALL');
  const [sortField, setSortField] = useState<SortField>('priorite');
  const [sortAsc, setSortAsc] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);

  const filteredSpecs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = specs.filter((s) => {
      if (selectedAxis !== 'ALL' && s.axe !== selectedAxis) return false;
      if (selectedPriority !== 'ALL' && s.priorite !== selectedPriority) return false;
      if (selectedPhase !== 'ALL' && s.phase !== selectedPhase) return false;
      if (selectedStatus !== 'ALL' && s.statut !== selectedStatus) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.titre.toLowerCase().includes(q) ||
        s.module.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.regleMetier.toLowerCase().includes(q) ||
        s.composantsTechniques.toLowerCase().includes(q) ||
        s.acteurs.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'priorite':
          cmp = PRIORITY_RANK[a.priorite] - PRIORITY_RANK[b.priorite];
          if (cmp === 0) cmp = a.id.localeCompare(b.id);
          break;
        case 'phase':
          cmp = PHASE_RANK[a.phase] - PHASE_RANK[b.phase];
          if (cmp === 0) cmp = PRIORITY_RANK[a.priorite] - PRIORITY_RANK[b.priorite];
          break;
        case 'effortEstime':
          cmp = EFFORT_RANK[a.effortEstime] - EFFORT_RANK[b.effortEstime];
          break;
        default:
          cmp = a[sortField].localeCompare(b[sortField]);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [
    specs,
    search,
    selectedAxis,
    selectedPriority,
    selectedPhase,
    selectedStatus,
    sortField,
    sortAsc,
  ]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const p0Count = specs.filter((s) => s.priorite === 'P0').length;
  const mvpCount = specs.filter((s) => s.phase === 'MVP').length;
  const validatedCount = specs.filter((s) => s.statut === 'Validé').length;
  const hasActiveFilters =
    search !== '' ||
    selectedAxis !== 'ALL' ||
    selectedPriority !== 'ALL' ||
    selectedPhase !== 'ALL' ||
    selectedStatus !== 'ALL';

  return (
    <div className="space-y-6">
      {/* Intro & Clean Summary Strip */}
      <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Matrice générale des spécifications
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Référentiel fonctionnel, technique et réglementaire prêt à l’export Excel / CSV pour une marketplace B2B et C2C de transport et location d’engins BTP sans flotte propre. Cliquez sur une ligne pour consulter et éditer ses règles métier, critères d’acceptation et notes.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <div className="text-xs text-slate-500">Exigences</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {specs.length}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <div className="text-xs text-slate-500">Critiques (P0)</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-red-700 tabular-nums">
              {p0Count}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <div className="text-xs text-slate-500">Périmètre MVP</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {mvpCount}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <div className="text-xs text-slate-500">Validées</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
              {validatedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Axis Segmented Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedAxis('ALL')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            selectedAxis === 'ALL'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          Tous les axes ({specs.length})
        </button>
        {SPEC_AXES.map((axis) => {
          const count = specs.filter((s) => s.axe === axis).length;
          const active = selectedAxis === axis;
          return (
            <button
              key={axis}
              type="button"
              onClick={() => setSelectedAxis(axis)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {axis} <span className={active ? 'text-slate-300' : 'text-slate-400'}>({count})</span>
            </button>
          );
        })}
      </div>

      {/* Filter & Action Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par ID, module, règle, API, RGPD..."
              className="w-full rounded-md border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrer par priorité"
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value as 'ALL' | PriorityLevel)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-amber-700 focus:outline-none"
          >
            <option value="ALL">Toutes priorités</option>
            <option value="P0">P0 · Critique</option>
            <option value="P1">P1 · Haute</option>
            <option value="P2">P2 · Moyenne</option>
          </select>

          <select
            aria-label="Filtrer par phase"
            value={selectedPhase}
            onChange={(e) => setSelectedPhase(e.target.value as 'ALL' | PhaseRelease)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-amber-700 focus:outline-none"
          >
            <option value="ALL">Toutes phases</option>
            <option value="MVP">MVP</option>
            <option value="V1">V1</option>
            <option value="V2">V2</option>
          </select>

          <select
            aria-label="Filtrer par statut"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value as 'ALL' | SpecStatus)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-amber-700 focus:outline-none"
          >
            <option value="ALL">Tous statuts</option>
            <option value="À valider">À valider</option>
            <option value="Spécifié">Spécifié</option>
            <option value="En développement">En développement</option>
            <option value="Validé">Validé</option>
            <option value="Différé">Différé</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedAxis('ALL');
                setSelectedPriority('ALL');
                setSelectedPhase('ALL');
                setSelectedStatus('ALL');
              }}
              className="text-xs font-medium text-amber-800 hover:underline whitespace-nowrap shrink-0 px-1"
            >
              Effacer filtres
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasCustomChanges && !confirmReset && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser
            </button>
          )}
          {confirmReset && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetFiltersAndData();
                  setConfirmReset(false);
                }}
                className="rounded-md bg-red-700 px-3 py-2 text-xs font-medium text-white hover:bg-red-800 whitespace-nowrap shrink-0"
              >
                Confirmer
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Annuler
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => exportSpecsToCsv(filteredSpecs, 'vue-filtree')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            CSV filtré ({filteredSpecs.length})
          </button>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter
          </button>
        </div>
      </div>

      {/* High-density Spreadsheet Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-4 pr-2 w-[88px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    ID
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="py-3 px-3 w-[190px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('axe')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Axe & Module
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="py-3 px-3">Spécification & règle métier</th>
                <th className="py-3 px-3 w-[124px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('priorite')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Priorité
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="py-3 px-3 w-[76px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('phase')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Phase
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="py-3 px-3 w-[70px] text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort('effortEstime')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Effort
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="py-3 px-3 w-[160px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('statut')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Statut
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="py-3 pl-2 pr-4 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {filteredSpecs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-800">
                      Aucune exigence ne correspond aux filtres sélectionnés.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Élargissez votre recherche ou réinitialisez les filtres actifs.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredSpecs.map((spec) => (
                  <tr
                    key={spec.id}
                    onClick={() => onSelectSpec(spec)}
                    className="group cursor-pointer transition-colors hover:bg-amber-50/40"
                  >
                    <td className="py-3.5 pl-4 pr-2 align-top font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {spec.id}
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <div className="text-xs font-medium text-slate-800">{spec.axe}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{spec.module}</div>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <div className="font-medium text-slate-900 leading-snug group-hover:text-amber-900">
                        {spec.titre}
                      </div>
                      <div className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {spec.regleMetier}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                        <span>{spec.domaine}</span>
                        <span aria-hidden="true">·</span>
                        <span>{spec.acteurs}</span>
                        {spec.notes && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-amber-800">Note enregistrée</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td
                      className={`py-3.5 px-3 align-top text-xs whitespace-nowrap ${priorityLabelClass(
                        spec.priorite,
                      )}`}
                    >
                      {priorityText(spec.priorite)}
                    </td>
                    <td className="py-3.5 px-3 align-top font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                      {spec.phase}
                    </td>
                    <td className="py-3.5 px-3 align-top text-center font-mono text-xs text-slate-600">
                      {spec.effortEstime}
                    </td>
                    <td
                      className="py-3 px-3 align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`Statut pour ${spec.id}`}
                        value={spec.statut}
                        onChange={(e) =>
                          onUpdateStatus(spec.id, e.target.value as SpecStatus)
                        }
                        className={`w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium focus:border-amber-700 focus:outline-none ${statusTextClass(
                          spec.statut,
                        )}`}
                      >
                        <option value="À valider">À valider</option>
                        <option value="Spécifié">Spécifié</option>
                        <option value="En développement">En développement</option>
                        <option value="Validé">Validé</option>
                        <option value="Différé">Différé</option>
                      </select>
                    </td>
                    <td className="py-3.5 pl-2 pr-4 align-top text-slate-400 group-hover:text-slate-700">
                      <ChevronRight className="h-4 w-4" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-500">
          <span className="tabular-nums">
            {filteredSpecs.length} exigence{filteredSpecs.length > 1 ? 's' : ''} affichée
            {filteredSpecs.length > 1 ? 's' : ''} sur {specs.length}
          </span>
          <span>
            Export CSV optimisé Excel France (UTF-8 BOM, séparateur point-virgule)
          </span>
        </div>
      </div>
    </div>
  );
}
