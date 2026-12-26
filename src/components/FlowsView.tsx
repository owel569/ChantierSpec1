import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { OPERATIONAL_FLOW_STEPS } from '../data/domainModules';

export function FlowsView() {
  const [selectedCode, setSelectedCode] = useState<string>(OPERATIONAL_FLOW_STEPS[0].code);
  const activeStep =
    OPERATIONAL_FLOW_STEPS.find((s) => s.code === selectedCode) ||
    OPERATIONAL_FLOW_STEPS[0];

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Flux opérationnels bout-en-bout
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Enchaînement complet des 9 étapes critiques du cycle de vie d’une location et d’un transport d’engin BTP : de l’onboarding KYC/KYB jusqu’au déblocage du séquestre, l’évaluation bilatérale et la purge RGPD.
        </p>
      </div>

      {/* Interactive Journey Strip */}
      <div className="overflow-x-auto pb-2">
        <div className="flex items-stretch gap-2 min-w-[920px]">
          {OPERATIONAL_FLOW_STEPS.map((step, idx) => {
            const isActive = step.code === selectedCode;
            return (
              <div key={step.code} className="flex items-center flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedCode(step.code)}
                  className={`flex h-full w-full flex-col justify-between rounded-md border p-3 text-left transition-colors ${
                    isActive
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                  }`}
                >
                  <div
                    className={`font-mono text-[11px] font-medium tabular-nums ${
                      isActive ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    0{step.ordre}
                  </div>
                  <div className="mt-2 text-xs font-semibold leading-snug">
                    {step.etape.split('&')[0].trim()}
                  </div>
                </button>
                {idx < OPERATIONAL_FLOW_STEPS.length - 1 && (
                  <ArrowRight className="mx-1 h-3.5 w-3.5 shrink-0 text-slate-300" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Focused Detail Panel for Selected Step */}
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900">
                {activeStep.code}
              </span>
              <span aria-hidden="true"> · </span>
              Étape {activeStep.ordre} sur {OPERATIONAL_FLOW_STEPS.length}
            </div>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              {activeStep.etape}
            </h2>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">SLA cible</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-amber-800">
              {activeStep.slaCible}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <h3 className="text-xs font-semibold text-slate-500">Acteur principal</h3>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {activeStep.acteurPrincipal}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Secondaires : {activeStep.acteursSecondaires}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-slate-500">Déclencheur</h3>
            <p className="mt-1 text-sm text-slate-800">{activeStep.declencheur}</p>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-slate-500">État de sortie</h3>
            <p className="mt-1 text-sm font-semibold text-emerald-800">
              {activeStep.sortieEtat}
            </p>
          </div>
          <div className="md:col-span-2 lg:col-span-3 border-t border-slate-100 pt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-500">
                Actions système automatisées
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {activeStep.actionsSysteme}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">
                Données collectées / scellées
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {activeStep.donneesCollectees}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">
                Contrôles de sécurité appliqués
              </h3>
              <p className="mt-1.5 font-mono text-xs leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
                {activeStep.controlesSecurite}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">
                Gestion d’erreur & fallback terrain
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 bg-amber-50/50 border border-amber-200/70 rounded-md p-3">
                {activeStep.casErreurFallback}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Full Sequence Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Tableau séquentiel complet (inclus dans l’onglet Flux_Opérationnels de l’export Excel)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-3 pl-5 pr-2 w-16">Code</th>
                <th className="py-3 px-3 w-52">Étape</th>
                <th className="py-3 px-3 w-44">Acteur principal</th>
                <th className="py-3 px-3">Actions système & preuves</th>
                <th className="py-3 px-3 w-52">Fallback / erreur</th>
                <th className="py-3 pl-3 pr-5 w-40">SLA cible</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {OPERATIONAL_FLOW_STEPS.map((s) => (
                <tr
                  key={s.code}
                  onClick={() => setSelectedCode(s.code)}
                  className={`cursor-pointer transition-colors ${
                    s.code === selectedCode ? 'bg-amber-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-3 pl-5 pr-2 align-top font-mono font-semibold text-slate-900 tabular-nums">
                    {s.code}
                  </td>
                  <td className="py-3 px-3 align-top font-medium text-slate-900">
                    {s.ordre}. {s.etape}
                  </td>
                  <td className="py-3 px-3 align-top text-slate-700">{s.acteurPrincipal}</td>
                  <td className="py-3 px-3 align-top leading-relaxed text-slate-600">
                    {s.actionsSysteme}
                  </td>
                  <td className="py-3 px-3 align-top leading-relaxed text-slate-600">
                    {s.casErreurFallback}
                  </td>
                  <td className="py-3 pl-3 pr-5 align-top font-mono text-amber-800">
                    {s.slaCible}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
