import { useState } from 'react';
import { BREAKDOWN_PROTOCOL, INSURANCE_COVERAGES } from '../data/domainModules';

type FaultAnswer = 'yes' | 'no' | null;

export function RiskDisputeView() {
  const [hasExternalShock, setHasExternalShock] = useState<FaultAnswer>(null);
  const [isMaintenanceLate, setIsMaintenanceLate] = useState<FaultAnswer>(null);
  const [duringTransport, setDuringTransport] = useState<FaultAnswer>(null);

  const getDecision = () => {
    if (duringTransport === 'yes') {
      return {
        label: 'Responsabilité Transporteur (CMR / Ad Valorem)',
        detail:
          'Gel de la prestation transport et comparaison des photos d’enlèvement dépôt vs déchargement chantier. Activation de la RC Transporteur et de la couverture Ad Valorem si souscrite.',
      };
    }
    if (hasExternalShock === 'yes') {
      return {
        label: 'Dommage d’utilisation / Sinistre chantier (Locataire + Assurance)',
        detail:
          'Maintien du contrat, gel ciblé de la franchise sur la caution séquestrée, génération du dossier comparatif photo check-in/out SHA-256 et déclaration Bris de machine sous 5 jours ouvrés.',
      };
    }
    if (isMaintenanceLate === 'yes' || (hasExternalShock === 'no' && duringTransport === 'no')) {
      return {
        label: 'Panne préventive / Usure interne (Propriétaire)',
        detail:
          'Suspension immédiate de la facturation journalière à l’heure du signalement. Obligation SLA propriétaire : dépannage < 4h ou engin de substitution < 24h. Avoir locataire prorata temporis sur le séquestre.',
      };
    }
    return null;
  };

  const decision = getDecision();

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Gestion des risques, pannes, litiges & assurance intégrée
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Protocole objectif distinguant la maintenance préventive propriétaire des pannes d’utilisation locataire, appuyé sur les preuves photo scellées check-in / check-out et la couverture d’assurance propre à la plateforme.
        </p>
      </div>

      {/* Interactive Arbitration Decision Helper */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Arbre de pré-qualification rapide d’une panne
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Simulateur d’orientation pour les agents Support Terrain et Modérateurs Litiges (avant éventuelle contre-expertise).
            </p>
          </div>
          {(hasExternalShock !== null || isMaintenanceLate !== null || duringTransport !== null) && (
            <button
              type="button"
              onClick={() => {
                setDuringTransport(null);
                setHasExternalShock(null);
                setIsMaintenanceLate(null);
              }}
              className="text-xs font-medium text-amber-800 hover:underline whitespace-nowrap"
            >
              Réinitialiser le diagnostic
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-800">
              1. L’incident a-t-il eu lieu entre l’enlèvement et le déchargement porte-char ?
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDuringTransport('yes')}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                  duringTransport === 'yes'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Oui
              </button>
              <button
                type="button"
                onClick={() => setDuringTransport('no')}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                  duringTransport === 'no'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Non
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-800">
              2. Les photos check-in / check-out montrent-elles un choc, bris ou erreur d’usage ?
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setHasExternalShock('yes')}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                  hasExternalShock === 'yes'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Oui
              </button>
              <button
                type="button"
                onClick={() => setHasExternalShock('no')}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                  hasExternalShock === 'no'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Non
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-800">
              3. La révision constructeur ou la VGP de l’engin est-elle en retard / absente ?
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsMaintenanceLate('yes')}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                  isMaintenanceLate === 'yes'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Oui
              </button>
              <button
                type="button"
                onClick={() => setIsMaintenanceLate('no')}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                  isMaintenanceLate === 'no'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Non
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 px-4 py-3.5">
          {decision ? (
            <div>
              <div className="text-xs font-semibold text-amber-800">Orientation recommandée</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">{decision.label}</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">{decision.detail}</p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Répondez aux questions ci-dessus pour afficher le protocole d’arbitrage séquestre et assurance correspondant.
            </p>
          )}
        </div>
      </section>

      {/* Breakdown Arbitration Table */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Matrice de qualification des pannes & résolution photo
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-20">ID</th>
                <th className="py-3 px-3 w-48">Type d’incident</th>
                <th className="py-3 px-3 w-36">Catégorie</th>
                <th className="py-3 px-3">Preuves déterminantes (Check-in/out)</th>
                <th className="py-3 px-3 w-44">Payeur / Assurance</th>
                <th className="py-3 px-3 w-48">Impact séquestre</th>
                <th className="py-3 pl-3 pr-5 w-44">SLA & résolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {BREAKDOWN_PROTOCOL.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pl-5 pr-2 align-top font-mono font-semibold text-slate-900">
                    {row.id}
                  </td>
                  <td className="py-3.5 px-3 align-top font-medium text-slate-900">
                    {row.typeIncident}
                  </td>
                  <td className="py-3.5 px-3 align-top text-xs font-medium text-slate-700">
                    {row.categorie}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-600">
                    {row.indicateursPreuves}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed">
                    <div className="font-medium text-slate-900">{row.responsableFinancier}</div>
                    <div className="mt-1 text-slate-500">{row.roleAssurance}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {row.impactSequestre}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 align-top leading-relaxed text-slate-600">
                    <div className="font-mono text-[11px] font-medium text-amber-800">
                      {row.slaIntervention}
                    </div>
                    <div className="mt-1">{row.resolutionType}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Integrated Insurance Matrix */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Architecture de l’assurance intégrée plateforme (embedded insurance)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-20">ID</th>
                <th className="py-3 px-3 w-52">Garantie</th>
                <th className="py-3 px-3 w-48">Plafond & franchise</th>
                <th className="py-3 px-3">Exclusions majeures</th>
                <th className="py-3 px-3">Pièces exigées en sinistre</th>
                <th className="py-3 pl-3 pr-5 w-44">Activation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {INSURANCE_COVERAGES.map((cov) => (
                <tr key={cov.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pl-5 pr-2 align-top font-mono font-semibold text-slate-900">
                    {cov.id}
                  </td>
                  <td className="py-3.5 px-3 align-top">
                    <div className="font-medium text-slate-900">{cov.garantie}</div>
                    <div className="mt-1 text-slate-500">{cov.declenchement}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed">
                    <div className="text-slate-900">{cov.plafondType}</div>
                    <div className="mt-1 text-slate-600">Franchise : {cov.franchiseStandard}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-600">
                    {cov.exclusionsPrincipales}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {cov.piecesJustificatives}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 align-top font-medium text-emerald-800">
                    {cov.activationMode}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
