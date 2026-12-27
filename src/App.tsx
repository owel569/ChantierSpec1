import { useEffect, useMemo, useState } from 'react';
import {
  Table2,
  GitBranch,
  ShieldAlert,
  Scale,
  Smartphone,
  Lock,
  FileSpreadsheet,
  FileDown,
  Menu,
  X,
  Check,
  Code2,
} from 'lucide-react';
import { INITIAL_SPEC_REQUIREMENTS } from './data/btpSpecs';
import { SpecRequirement, SpecStatus, ViewId } from './types/specs';
import { SpecsMatrixView } from './components/SpecsMatrixView';
import { FlowsView } from './components/FlowsView';
import { AntiBypassView } from './components/AntiBypassView';
import { RiskDisputeView } from './components/RiskDisputeView';
import { FieldSupportView } from './components/FieldSupportView';
import { SecurityRbacView } from './components/SecurityRbacView';
import { MvpCodeView } from './components/MvpCodeView';
import { SpecDetailDrawer } from './components/SpecDetailDrawer';
import { AddSpecModal } from './components/AddSpecModal';
import {
  exportFullWorkbookToXlsx,
  exportSpecsToCsv,
} from './utils/exportWorkbook';

const STORAGE_KEY_OVERRIDES = 'chantierspec_overrides_v1';
const STORAGE_KEY_CUSTOM = 'chantierspec_custom_v1';

interface NavItem {
  id: ViewId;
  label: string;
  shortDesc: string;
  icon: typeof Table2;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'matrix',
    label: 'Matrice générale',
    shortDesc: 'Tableau Excel / CSV complet',
    icon: Table2,
  },
  {
    id: 'flows',
    label: 'Flux opérationnels',
    shortDesc: 'Parcours KYC au check-out',
    icon: GitBranch,
  },
  {
    id: 'antibypass',
    label: 'Anti-bypass & Séquestre',
    shortDesc: 'Filtres, PSP & simulateur',
    icon: ShieldAlert,
  },
  {
    id: 'risks',
    label: 'Pannes, Litiges & Assurance',
    shortDesc: 'Arbitrage photo & garanties',
    icon: Scale,
  },
  {
    id: 'field',
    label: 'Support terrain & Caméra',
    shortDesc: 'Mode chauffeur & anti-galerie',
    icon: Smartphone,
  },
  {
    id: 'security',
    label: 'Sécurité, RBAC & RGPD',
    shortDesc: 'Chiffrement, 8 rôles & purges',
    icon: Lock,
  },
  {
    id: 'mvp',
    label: 'Code MVP (28 P0)',
    shortDesc: 'Next.js, PostGIS & ZIP',
    icon: Code2,
  },
];

type OverridesMap = Record<string, Partial<SpecRequirement>>;

function loadOverrides(): OverridesMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OVERRIDES);
    return raw ? (JSON.parse(raw) as OverridesMap) : {};
  } catch {
    return {};
  }
}

function loadCustomSpecs(): SpecRequirement[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM);
    return raw ? (JSON.parse(raw) as SpecRequirement[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('mvp');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [overrides, setOverrides] = useState<OverridesMap>(() => loadOverrides());
  const [customSpecs, setCustomSpecs] = useState<SpecRequirement[]>(() =>
    loadCustomSpecs(),
  );
  const [selectedSpecId, setSelectedSpecId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(overrides));
    } catch {
      // ignore storage quota errors
    }
  }, [overrides]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(customSpecs));
    } catch {
      // ignore storage quota errors
    }
  }, [customSpecs]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const mergedSpecs = useMemo<SpecRequirement[]>(() => {
    const base = INITIAL_SPEC_REQUIREMENTS.map((item) =>
      overrides[item.id] ? { ...item, ...overrides[item.id] } : item,
    );
    const custom = customSpecs.map((item) =>
      overrides[item.id] ? { ...item, ...overrides[item.id] } : item,
    );
    return [...base, ...custom];
  }, [overrides, customSpecs]);

  const selectedSpec = useMemo(
    () => mergedSpecs.find((s) => s.id === selectedSpecId) || null,
    [mergedSpecs, selectedSpecId],
  );

  const isSelectedCustom = useMemo(
    () => customSpecs.some((s) => s.id === selectedSpecId),
    [customSpecs, selectedSpecId],
  );

  const nextIdSuggestion = useMemo(() => {
    const num = customSpecs.length + 1;
    return `CUS-${String(num).padStart(2, '0')}`;
  }, [customSpecs.length]);

  const hasCustomChanges =
    Object.keys(overrides).length > 0 || customSpecs.length > 0;

  const handleUpdateSpec = (id: string, patch: Partial<SpecRequirement>) => {
    setOverrides((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), ...patch },
    }));
  };

  const handleUpdateStatus = (id: string, statut: SpecStatus) => {
    handleUpdateSpec(id, { statut });
    showToast(`Statut de ${id} mis à jour : ${statut}`);
  };

  const handleAddCustomSpec = (spec: SpecRequirement) => {
    setCustomSpecs((prev) => [...prev, spec]);
    showToast(`Exigence ${spec.id} ajoutée au cahier.`);
  };

  const handleDeleteCustomSpec = (id: string) => {
    setCustomSpecs((prev) => prev.filter((s) => s.id !== id));
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    showToast(`Exigence ${id} supprimée.`);
  };

  const handleResetAllData = () => {
    setOverrides({});
    setCustomSpecs([]);
    setSelectedSpecId(null);
    showToast('Référentiel réinitialisé aux valeurs par défaut.');
  };

  const handleExportExcel = () => {
    exportFullWorkbookToXlsx(mergedSpecs);
    showToast('Classeur Excel multi-onglets (.xlsx) téléchargé.');
  };

  const handleExportFullCsv = () => {
    exportSpecsToCsv(mergedSpecs, 'complet');
    showToast('Tableau complet (.csv UTF-8) téléchargé.');
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-slate-200 px-5">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          ChantierSpec
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navigation du cahier">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeView;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  active ? 'text-amber-400' : 'text-slate-400'
                }`}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium leading-tight truncate">
                  {item.label}
                </span>
                <span
                  className={`mt-0.5 block text-[11px] leading-tight truncate ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {item.shortDesc}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500 space-y-1.5">
        <div className="font-medium text-slate-800">Contenu de l’export .xlsx</div>
        <p className="leading-relaxed">
          11 onglets prêts pour le développement : Synthèse, Spécifications, Flux, Anti-Bypass, Séquestre, Pannes, Assurance, Caméra, Terrain, RBAC et RGPD.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-slate-200 bg-white lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/30 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="relative h-full w-[280px] max-w-[85vw] bg-white border-r border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3.5 flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600"
              aria-label="Fermer le menu"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="lg:pl-[264px] flex min-h-screen flex-col">
        {/* Top Bar Contract: Breadcrumb on left + primary export actions on right */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Ouvrir la navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm whitespace-nowrap">
              <span className="hidden text-slate-500 sm:inline">Marketplace BTP</span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {activeNav.label}
              </span>
            </div>
          </div>

          <div className="no-print flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportFullCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exporter</span> CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Exporter Excel
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeView === 'matrix' && (
            <SpecsMatrixView
              specs={mergedSpecs}
              onSelectSpec={(spec) => setSelectedSpecId(spec.id)}
              onUpdateStatus={handleUpdateStatus}
              onOpenAddModal={() => setAddModalOpen(true)}
              onResetFiltersAndData={handleResetAllData}
              hasCustomChanges={hasCustomChanges}
            />
          )}
          {activeView === 'flows' && <FlowsView />}
          {activeView === 'antibypass' && <AntiBypassView />}
          {activeView === 'risks' && <RiskDisputeView />}
          {activeView === 'field' && <FieldSupportView />}
          {activeView === 'security' && <SecurityRbacView />}
          {activeView === 'mvp' && <MvpCodeView />}
        </main>
      </div>

      {/* Specification Detail Editor Drawer */}
      <SpecDetailDrawer
        spec={selectedSpec}
        isCustom={isSelectedCustom}
        onClose={() => setSelectedSpecId(null)}
        onUpdate={handleUpdateSpec}
        onDeleteCustom={handleDeleteCustomSpec}
      />

      {/* Add Custom Requirement Modal */}
      <AddSpecModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddCustomSpec}
        nextIdSuggestion={nextIdSuggestion}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-md border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white"
        >
          <Check className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
