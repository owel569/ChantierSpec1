import { useMemo, useState } from 'react';
import { ANTI_BYPASS_RULES, ESCROW_MILESTONES } from '../data/domainModules';

const WORD_DIGIT_PATTERNS =
  /\b(z[eé]ro|un|deux|trois|quatre|cinq|six|sept|huit|neuf)\s+(z[eé]ro|un|deux|trois|quatre|cinq|six|sept|huit|neuf)/gi;

function analyzeAntiBypassMessage(input: string) {
  const hits: { type: string; match: string }[] = [];
  let sanitized = input;

  const rules: { type: string; regex: RegExp }[] = [
    {
      type: 'Email',
      regex: /[a-zA-Z0-9._%+-]+(?:\s*(?:@|\[at\]|\(at\)|arobase)\s*)[a-zA-Z0-9.-]+(?:\s*(?:\.|point)\s*[a-zA-Z]{2,})/gi,
    },
    {
      type: 'IBAN',
      regex: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/gi,
    },
    {
      type: 'Téléphone',
      regex: /(?:\+33|0033|0)\s?[1-9](?:[\s.\-_/]*\d){8}\b/g,
    },
    {
      type: 'URL / Réseau',
      regex: /(?:https?:\/\/|www\.|\bwhatsapp\b|\btelegram\b|\blinkedin\b|\bfacebook\b)\S*/gi,
    },
    {
      type: 'Chiffres en lettres',
      regex: WORD_DIGIT_PATTERNS,
    },
  ];

  for (const r of rules) {
    const matches = sanitized.match(r.regex);
    if (matches) {
      matches.forEach((m) => hits.push({ type: r.type, match: m.trim() }));
      sanitized = sanitized.replace(r.regex, '[COORDONNÉE MASQUÉE]');
    }
  }

  return { hits, sanitized };
}

function formatEur(val: number) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(val);
}

export function AntiBypassView() {
  // Interactive escrow simulator state
  const [dailyRate, setDailyRate] = useState(420);
  const [days, setDays] = useState(5);
  const [transportHt, setTransportHt] = useState(380);
  const [commissionPct, setCommissionPct] = useState(10);
  const [insurancePct, setInsurancePct] = useState(7);
  const [depositAmount, setDepositAmount] = useState(2500);
  const [claimAmount, setClaimAmount] = useState(0);

  // Interactive message filter tester state
  const [sampleMessage, setSampleMessage] = useState(
    'Bonjour, la pelle 8T est dispo lundi. Appelez-moi au 06 12 34 56 78 ou envoyez un mail à contact arobase loueur-btp point fr pour faire en direct.',
  );

  const calc = useMemo(() => {
    const rentalHt = dailyRate * days;
    const insuranceHt = rentalHt * (insurancePct / 100);
    const commissionOwnerHt = rentalHt * (commissionPct / 100);
    const commissionTransportHt = transportHt * (commissionPct / 100);
    const totalHt = rentalHt + transportHt + insuranceHt;
    const vat = (rentalHt + transportHt) * 0.2; // prime d'assurance exonérée TVA (taxe assurance incluse)
    const totalTtc = totalHt + vat;
    const netOwner = rentalHt - commissionOwnerHt;
    const netCarrier = transportHt - commissionTransportHt;
    const platformRevenue = commissionOwnerHt + commissionTransportHt;
    const boundedClaim = Math.min(Math.max(0, claimAmount), depositAmount);
    const depositReleased = depositAmount - boundedClaim;

    return {
      rentalHt,
      insuranceHt,
      totalHt,
      vat,
      totalTtc,
      netOwner,
      netCarrier,
      platformRevenue,
      boundedClaim,
      depositReleased,
    };
  }, [dailyRate, days, transportHt, commissionPct, insurancePct, depositAmount, claimAmount]);

  const filterResult = useMemo(() => analyzeAntiBypassMessage(sampleMessage), [sampleMessage]);

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Mécanismes anti-bypass & architecture séquestre
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Logiques de blocage des échanges hors plateforme avant acompte, masquage serveur des identités et intégration d’un séquestre financier cantonné (PSP agréé DSP2) garantissant le paiement des loueurs et transporteurs.
        </p>
      </div>

      {/* Anti-bypass rules matrix */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Règles de détection et blocage des contournements
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-20">ID</th>
                <th className="py-3 px-3 w-40">Canal</th>
                <th className="py-3 px-3 w-56">Vecteur de contournement</th>
                <th className="py-3 px-3">Détection & action automatique</th>
                <th className="py-3 px-3 w-52">Sanction progressive</th>
                <th className="py-3 pl-3 pr-5 w-48">Mitigation faux positifs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {ANTI_BYPASS_RULES.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pl-5 pr-2 align-top font-mono font-semibold text-slate-900">
                    {rule.id}
                  </td>
                  <td className="py-3.5 px-3 align-top font-medium text-slate-900">
                    {rule.canal}
                    <div
                      className={`mt-1 text-[11px] font-medium ${
                        rule.priorite === 'P0' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {rule.priorite} · {rule.priorite === 'P0' ? 'Critique' : 'Haute'}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-600">
                    {rule.vecteurContournement}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-800">
                    <div>{rule.mecanismeDetection}</div>
                    <div className="mt-1.5 text-slate-600">
                      <span className="font-medium text-slate-800">Action :</span>{' '}
                      {rule.actionAutomatique}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-600">
                    {rule.sanctionProgressive}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 align-top leading-relaxed text-slate-600">
                    {rule.fauxPositifMitigation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two interactive validation sandboxes side-by-side */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 items-stretch">
        {/* Sandbox 1: Live Message Anti-bypass Tester */}
        <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-200 pb-3.5">
            <h2 className="text-base font-semibold text-slate-900">
              Banc de test · Filtre de messagerie pré-réservation
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Testez en direct le masquage côté serveur appliqué avant le paiement du séquestre (téléphone, email obfusqué, IBAN, WhatsApp, chiffres en lettres).
            </p>
          </div>
          <div className="mt-4 flex-1 space-y-4">
            <div>
              <label
                htmlFor="bypass-input"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Message brut saisi par un utilisateur
              </label>
              <textarea
                id="bypass-input"
                rows={4}
                value={sampleMessage}
                onChange={(e) => setSampleMessage(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-amber-700 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Sortie transmise au destinataire
                </span>
                <span
                  className={`font-medium ${
                    filterResult.hits.length > 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {filterResult.hits.length > 0
                    ? `${filterResult.hits.length} motif${filterResult.hits.length > 1 ? 's' : ''} bloqué${filterResult.hits.length > 1 ? 's' : ''}`
                    : 'Aucun contournement détecté'}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-900">
                {filterResult.sanitized || '—'}
              </p>
              {filterResult.hits.length > 0 && (
                <div className="border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                  Éléments interceptés :{' '}
                  {filterResult.hits.map((h, i) => (
                    <span key={`${h.type}-${i}`}>
                      {i > 0 && ' · '}
                      <span className="font-medium text-slate-800">{h.type}</span>{' '}
                      <span className="font-mono text-[11px] text-red-700">({h.match})</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setSampleMessage(
                    'Ok pour la mini-pelle 2,5T avec godet de 600. Mon tel est zéro six douze trente-quatre, virement sur FR76 3000 6000 0112 3456 7890 189.',
                  )
                }
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Tester IBAN + lettres
              </button>
              <button
                type="button"
                onClick={() =>
                  setSampleMessage(
                    'Bonjour, quelle est la largeur de voie de votre mini-pelle 2400 kg ? Avez-vous un godet de 600 mm et le CACES R482 requis ?',
                  )
                }
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Tester message technique légitime
              </button>
            </div>
          </div>
        </section>

        {/* Sandbox 2: Interactive Escrow Simulator */}
        <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-200 pb-3.5">
            <h2 className="text-base font-semibold text-slate-900">
              Simulateur · Ventilation séquestre & retenue caution
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Paramétrez une transaction type pour visualiser l’exactitude des flux cantonnés PSP, des commissions, de la prime d’assurance et d’un gel partiel litige.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Tarif engin HT / jour</span>
              <input
                type="number"
                min={0}
                value={dailyRate}
                onChange={(e) => setDailyRate(Number(e.target.value) || 0)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Durée (jours)</span>
              <input
                type="number"
                min={1}
                max={365}
                value={days}
                onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Transport porte-char HT</span>
              <input
                type="number"
                min={0}
                value={transportHt}
                onChange={(e) => setTransportHt(Number(e.target.value) || 0)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Commission (%)</span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={commissionPct}
                onChange={(e) => setCommissionPct(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Prime assurance (%)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={insurancePct}
                onChange={(e) => setInsurancePct(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Retenue litige (€)</span>
              <input
                type="number"
                min={0}
                max={depositAmount}
                value={claimAmount}
                onChange={(e) => setClaimAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 flex-1 border-t border-slate-200 pt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">
                Location engin ({days} j × {formatEur(dailyRate)})
              </span>
              <span className="font-mono text-slate-900 tabular-nums">
                {formatEur(calc.rentalHt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Transport porte-char HT</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {formatEur(transportHt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Prime assurance plateforme (isolée)</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {formatEur(calc.insuranceHt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">TVA 20% (location + transport)</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {formatEur(calc.vat)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span>Total séquestré au départ</span>
              <span className="font-mono tabular-nums">{formatEur(calc.totalTtc)}</span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 border-t border-slate-200 pt-3">
              <div>
                <div className="text-[11px] text-slate-500">Net loueur (J+2)</div>
                <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatEur(calc.netOwner)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Net transporteur</div>
                <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatEur(calc.netCarrier)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Revenu plateforme</div>
                <div className="font-mono text-sm font-semibold text-amber-800 tabular-nums">
                  {formatEur(calc.platformRevenue)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Caution bloquée :</span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  aria-label="Montant de la caution"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 rounded border border-slate-200 px-2 py-0.5 font-mono text-xs text-slate-900 tabular-nums"
                />
              </div>
              <span className="font-mono text-xs text-slate-700 tabular-nums">
                Capturée : <strong className="text-red-700">{formatEur(calc.boundedClaim)}</strong> · Restituée :{' '}
                <strong className="text-emerald-700">{formatEur(calc.depositReleased)}</strong>
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Escrow Lifecycle Table */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Jalons financiers du compte de cantonnement (PSP agréé DSP2)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-44">Phase</th>
                <th className="py-3 px-3 w-40">Statut fonds</th>
                <th className="py-3 px-3">Flux financier</th>
                <th className="py-3 px-3">Condition de déclenchement</th>
                <th className="py-3 pl-3 pr-5 w-56">Sécurité & audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {ESCROW_MILESTONES.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pl-5 pr-2 align-top">
                    <div className="font-medium text-slate-900">{e.phase}</div>
                    <div className="mt-0.5 text-slate-500">{e.moment}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top font-mono text-[11px] font-semibold text-amber-800">
                    {e.statutFonds}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {e.fluxFinancier}
                    <div className="mt-1 text-slate-500">{e.repartition}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {e.conditionDeclenchement}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 align-top font-mono text-[11px] leading-relaxed text-slate-600">
                    {e.securiteAudit}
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
