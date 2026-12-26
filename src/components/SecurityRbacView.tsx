import { useState } from 'react';
import { RBAC_MATRIX, SECURITY_CONTROLS } from '../data/domainModules';

function permClass(val: string): string {
  const lower = val.toLowerCase();
  if (lower === 'non') return 'text-slate-400';
  if (lower.startsWith('oui') || lower === 'propre' || lower.includes('audit')) {
    return 'text-emerald-800 font-semibold';
  }
  return 'text-amber-800 font-medium';
}

export function SecurityRbacView() {
  const [catFilter, setCatFilter] = useState<'ALL' | 'Chiffrement' | 'Authentification' | 'Infra & Audit' | 'RGPD'>('ALL');
  const [rbacSearch, setRbacSearch] = useState('');

  const filteredControls =
    catFilter === 'ALL'
      ? SECURITY_CONTROLS
      : SECURITY_CONTROLS.filter((c) => c.categorie === catFilter);

  const filteredRbac = RBAC_MATRIX.filter((r) => {
    const q = rbacSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      r.ressource.toLowerCase().includes(q) ||
      r.action.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sécurité maximale, matrice RBAC & conformité RGPD
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Socle de sécurité par défaut : chiffrement au repos et en transit (AES-256-GCM / TLS 1.3), séparation stricte des privilèges (8 rôles RBAC + ABAC Deny-by-Default), journalisation immuable WORM et gouvernance RGPD opérationnelle.
        </p>
      </div>

      {/* RBAC Permissions Matrix */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Matrice des rôles et permissions strictes (RBAC + ABAC serveur)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Principe Deny-by-Default. * Aide terrain limitée (aucun upload galerie) · * Purge RGPD uniquement à échéance légale.
            </p>
          </div>
          <input
            type="text"
            value={rbacSearch}
            onChange={(e) => setRbacSearch(e.target.value)}
            placeholder="Filtrer une ressource..."
            className="w-full sm:w-56 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-4 pr-2 w-16">ID</th>
                <th className="py-3 px-2.5 w-44">Ressource</th>
                <th className="py-3 px-2.5 w-52">Action / Périmètre</th>
                <th className="py-3 px-2 text-center w-20">Visiteur</th>
                <th className="py-3 px-2 text-center w-24">Loc. B2C</th>
                <th className="py-3 px-2 text-center w-24">Loc. B2B</th>
                <th className="py-3 px-2 text-center w-24">Loueur</th>
                <th className="py-3 px-2 text-center w-24">Chauffeur</th>
                <th className="py-3 px-2 text-center w-24">Support</th>
                <th className="py-3 px-2 text-center w-28">Litiges</th>
                <th className="py-3 pl-2 pr-4 text-center w-28">Admin / DPO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {filteredRbac.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pl-4 pr-2 align-top font-mono font-semibold text-slate-900">
                    {row.id}
                  </td>
                  <td className="py-3 px-2.5 align-top font-medium text-slate-900">
                    {row.ressource}
                  </td>
                  <td className="py-3 px-2.5 align-top">
                    <div className="text-slate-800">{row.action}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{row.perimetre}</div>
                  </td>
                  <td className={`py-3 px-2 text-center align-top ${permClass(row.visiteur)}`}>
                    {row.visiteur}
                  </td>
                  <td className={`py-3 px-2 text-center align-top ${permClass(row.locataireB2C)}`}>
                    {row.locataireB2C}
                  </td>
                  <td className={`py-3 px-2 text-center align-top ${permClass(row.locataireB2B)}`}>
                    {row.locataireB2B}
                  </td>
                  <td className={`py-3 px-2 text-center align-top ${permClass(row.loueur)}`}>
                    {row.loueur}
                  </td>
                  <td className={`py-3 px-2 text-center align-top ${permClass(row.chauffeur)}`}>
                    {row.chauffeur}
                  </td>
                  <td className={`py-3 px-2 text-center align-top ${permClass(row.supportTerrain)}`}>
                    {row.supportTerrain}
                  </td>
                  <td className={`py-3 px-2 text-center align-top ${permClass(row.moderateurLitiges)}`}>
                    {row.moderateurLitiges}
                  </td>
                  <td className={`py-3 pl-2 pr-4 text-center align-top ${permClass(row.adminDpo)}`}>
                    {row.adminDpo}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Encryption & GDPR Compliance Table */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Exigences de chiffrement, infrastructure & conformité RGPD
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'Chiffrement', 'Authentification', 'Infra & Audit', 'RGPD'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    catFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {cat === 'ALL' ? 'Tout' : cat}
                </button>
              ),
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-20">ID</th>
                <th className="py-3 px-3 w-36">Catégorie</th>
                <th className="py-3 px-3 w-52">Exigence & norme</th>
                <th className="py-3 px-3">Implémentation technique attendue</th>
                <th className="py-3 px-3 w-48">Rotation / Rétention</th>
                <th className="py-3 pl-3 pr-5 w-48">Preuve de conformité</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {filteredControls.map((ctrl) => (
                <tr key={ctrl.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pl-5 pr-2 align-top font-mono font-semibold text-slate-900">
                    {ctrl.id}
                  </td>
                  <td className="py-3.5 px-3 align-top font-medium text-slate-700">
                    {ctrl.categorie}
                    <div className="mt-1 text-[11px] font-semibold text-red-700">
                      {ctrl.priorite} · Critique
                    </div>
                  </td>
                  <td className="py-3.5 px-3 align-top">
                    <div className="font-medium text-slate-900">{ctrl.exigence}</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      {ctrl.standardReference}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {ctrl.implementationTechnique}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-600">
                    {ctrl.dureeConservationOuRotation}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 align-top leading-relaxed text-slate-600">
                    {ctrl.preuveConformite}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* RGPD Data Retention Summary Strip */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">
          Calendrier synthétique de conservation RGPD (Art. 5.1.e & obligations légales)
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5 border-t border-slate-200 pt-4 text-xs">
          <div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              30 jours
            </div>
            <div className="mt-1 font-medium text-slate-800">Pièces KYC rejetées</div>
            <div className="mt-0.5 text-slate-500">Suppression définitive auto</div>
          </div>
          <div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              6 mois
            </div>
            <div className="mt-1 font-medium text-slate-800">GPS fin hors litige</div>
            <div className="mt-0.5 text-slate-500">Anonymisation commune/km</div>
          </div>
          <div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              3 ans
            </div>
            <div className="mt-1 font-medium text-slate-800">Comptes inactifs</div>
            <div className="mt-0.5 text-slate-500">Relance puis anonymisation</div>
          </div>
          <div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              5 ans
            </div>
            <div className="mt-1 font-medium text-slate-800">Contrats & preuves litige</div>
            <div className="mt-0.5 text-slate-500">Archivage WORM intermédiaire</div>
          </div>
          <div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              10 ans
            </div>
            <div className="mt-1 font-medium text-slate-800">Factures & ledger</div>
            <div className="mt-0.5 text-slate-500">Code de commerce Art. L123-22</div>
          </div>
        </div>
      </section>
    </div>
  );
}
