import { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Download,
  FolderArchive,
  Code2,
  Camera,
  Workflow,
  ShieldCheck,
} from 'lucide-react';
import {
  ALL_MVP_FILES,
  downloadMvpZipArchive,
  downloadSingleCodeFile,
} from '../utils/exportMvpZip';
import { SECURITY_TEST_CASES } from '../data/securityChecklist';
import { NativeCheckInDemo } from './NativeCheckInDemo';
import { StateMachineSandbox } from './StateMachineSandbox';

type MvpTab = 'code' | 'statemachine' | 'camera' | 'tests';
const STORAGE_SEC_TESTS = 'chantierspec_sec_tests_v1';

export function MvpCodeView() {
  const [tab, setTab] = useState<MvpTab>('code');
  const [selectedPath, setSelectedPath] = useState<string>(ALL_MVP_FILES[0].path);
  const [copied, setCopied] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [checkedTests, setCheckedTests] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SEC_TESTS);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SEC_TESTS, JSON.stringify(checkedTests));
    } catch {
      // ignore storage errors
    }
  }, [checkedTests]);

  const activeFile =
    ALL_MVP_FILES.find((f) => f.path === selectedPath) || ALL_MVP_FILES[0];

  const categories = Array.from(new Set(ALL_MVP_FILES.map((f) => f.category)));

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadZip = async () => {
    setZipBusy(true);
    try {
      await downloadMvpZipArchive();
    } finally {
      setZipBusy(false);
    }
  };

  const doneTestCount = Object.values(checkedTests).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Base de code MVP sécurisée (focus 28 exigences P0)
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Dépôt de référence prêt à l’emploi : Next.js App Router + TypeScript + Zod, schéma SQL PostgreSQL/PostGIS anti-surbooking, middleware RBAC/ABAC (8 rôles), anti-bypass Unicode, machine d’états séquestre, capture caméra native SHA-256 et checklist de tests de sécurité.
          </p>
        </div>
        <button
          type="button"
          disabled={zipBusy}
          onClick={handleDownloadZip}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <FolderArchive className="h-4 w-4" />
          {zipBusy ? 'Génération ZIP…' : 'Télécharger le repo MVP (.zip)'}
        </button>
      </div>

      {/* Segmented Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'code', label: `Code source (${ALL_MVP_FILES.length} fichiers)`, icon: Code2 },
            { id: 'statemachine', label: 'Machine d’états séquestre', icon: Workflow },
            { id: 'camera', label: 'Caméra native & SHA-256', icon: Camera },
            {
              id: 'tests',
              label: `Tests sécurité (${doneTestCount}/${SECURITY_TEST_CASES.length})`,
              icon: ShieldCheck,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'code' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* File Tree */}
          <aside className="lg:col-span-4 xl:col-span-3 rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-700">
              Arborescence Next.js / PostGIS
            </div>
            <div className="max-h-[680px] overflow-y-auto p-2 space-y-4">
              {categories.map((cat) => (
                <div key={cat}>
                  <div className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
                    {cat}
                  </div>
                  <div className="space-y-0.5">
                    {ALL_MVP_FILES.filter((f) => f.category === cat).map((file) => {
                      const active = file.path === selectedPath;
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`w-full rounded px-2.5 py-1.5 text-left font-mono text-[11px] transition-colors truncate ${
                            active
                              ? 'bg-amber-100/80 font-semibold text-slate-900'
                              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                          title={file.path}
                        >
                          {file.path}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* Code Viewer */}
          <section className="lg:col-span-8 xl:col-span-9 rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-slate-900 break-all">
                    {activeFile.path}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-500">{activeFile.p0Refs}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {activeFile.summary}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      Copié
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copier
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => downloadSingleCodeFile(activeFile)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Fichier
                </button>
              </div>
            </div>
            <div className="max-h-[620px] overflow-auto bg-slate-950 p-5">
              <pre className="font-mono text-xs leading-relaxed text-slate-100 whitespace-pre">
                <code>{activeFile.content}</code>
              </pre>
            </div>
          </section>
        </div>
      )}

      {tab === 'statemachine' && <StateMachineSandbox />}

      {tab === 'camera' && <NativeCheckInDemo />}

      {tab === 'tests' && (
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Checklist de tests de sécurité pré-production (IDOR, DTO, uploads, WORM)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Cochez les scénarios exécutés lors de votre recette ; la progression est sauvegardée localement.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
              {doneTestCount} / {SECURITY_TEST_CASES.length} validés
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-2 w-12">OK</th>
                  <th className="py-3 px-2 w-20">ID</th>
                  <th className="py-3 px-3 w-40">Catégorie</th>
                  <th className="py-3 px-3">Scénario & procédure de test</th>
                  <th className="py-3 pl-3 pr-5 w-72">Résultat attendu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {SECURITY_TEST_CASES.map((tc) => {
                  const checked = !!checkedTests[tc.id];
                  return (
                    <tr
                      key={tc.id}
                      onClick={() =>
                        setCheckedTests((prev) => ({ ...prev, [tc.id]: !prev[tc.id] }))
                      }
                      className={`cursor-pointer transition-colors ${
                        checked ? 'bg-emerald-50/40' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td
                        className="py-3.5 pl-5 pr-2 align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedTests((prev) => ({ ...prev, [tc.id]: !prev[tc.id] }))
                          }
                          aria-label={`Valider ${tc.id}`}
                        />
                      </td>
                      <td className="py-3.5 px-2 align-top font-mono font-semibold text-slate-900">
                        {tc.id}
                      </td>
                      <td className="py-3.5 px-3 align-top">
                        <div className="font-medium text-slate-800">{tc.categorie}</div>
                        <div
                          className={`mt-0.5 text-[11px] font-medium ${
                            tc.priorite === 'Critique' ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {tc.priorite}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-top">
                        <div className="font-medium text-slate-900">{tc.titre}</div>
                        <div className="mt-1 leading-relaxed text-slate-600">{tc.procedure}</div>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 align-top leading-relaxed text-slate-800">
                        {tc.resultatAttendu}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
