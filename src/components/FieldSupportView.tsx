import { FIELD_SUPPORT_FEATURES, PHOTO_ANGLE_SPECS } from '../data/domainModules';

export function FieldSupportView() {
  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Support terrain & vérification d’actualité photo
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Dispositif complet pour rendre le check-in / check-out accessible aux chauffeurs peu technophiles en zone blanche, tout en forçant la capture caméra native horodatée et géolocalisée sans aucun import depuis la galerie.
        </p>
      </div>

      {/* Camera Enforcement Architectural Contract */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Protocole anti-fraude « Caméra native uniquement »
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Garanties cryptographiques et matérielles exigées pour qu’une photo soit recevable lors d’un litige ou d’une déclaration sinistre.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4 border-t border-slate-200 pt-5">
          <div>
            <div className="font-mono text-xs font-semibold text-amber-800">01</div>
            <h3 className="mt-1 text-sm font-semibold text-slate-900">
              Blocage strict galerie
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Utilisation exclusive du flux vidéo caméra en direct (SDK natif ou WebRTC <span className="font-mono">getUserMedia</span>). Aucun <span className="font-mono">&lt;input type=&quot;file&quot;&gt;</span> ni collage presse-papiers autorisé sur les étapes de contrôle.
            </p>
          </div>
          <div>
            <div className="font-mono text-xs font-semibold text-amber-800">02</div>
            <h3 className="mt-1 text-sm font-semibold text-slate-900">
              Horodatage NTP scellé
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Double timestamp : horloge monotone locale (anti-recalage date téléphone hors-ligne) puis horodatage serveur NTP certifié à la réception. Dérive suspecte signalée automatiquement.
            </p>
          </div>
          <div>
            <div className="font-mono text-xs font-semibold text-amber-800">03</div>
            <h3 className="mt-1 text-sm font-semibold text-slate-900">
              Géofencing & anti-mock GPS
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Coordonnées GPS capturées simultanément avec la précision en mètres. Vérification d’écart &lt;= 200 m du dépôt/chantier et détection des flags système de position simulée.
            </p>
          </div>
          <div>
            <div className="font-mono text-xs font-semibold text-amber-800">04</div>
            <h3 className="mt-1 text-sm font-semibold text-slate-900">
              Empreinte SHA-256 WORM
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Calcul d’un hash SHA-256 sur le binaire image à la capture, associé à l’UUID de session, puis stockage en bucket immuable privé (aucune réécriture ou suppression possible).
            </p>
          </div>
        </div>
      </section>

      {/* Mandatory Photo Angles Matrix */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Cahier des prises de vues obligatoires (check-in / check-out)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-20">ID</th>
                <th className="py-3 px-3 w-48">Angle imposé</th>
                <th className="py-3 px-3 w-48">Zone ciblée</th>
                <th className="py-3 px-3">Contrôle obligatoire / cadrage</th>
                <th className="py-3 px-3 w-44">Métadonnées scellées</th>
                <th className="py-3 pl-3 pr-5 w-48">Rôle en litige</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {PHOTO_ANGLE_SPECS.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pl-5 pr-2 align-top font-mono font-semibold text-slate-900">
                    {p.id}
                  </td>
                  <td className="py-3.5 px-3 align-top font-medium text-slate-900">
                    {p.angle}
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      {p.resolutionMin}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 align-top text-slate-700">{p.zoneCiblee}</td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {p.elementObligatoire}
                  </td>
                  <td className="py-3.5 px-3 align-top font-mono text-[11px] leading-relaxed text-slate-600">
                    {p.metadonneesScellees}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 align-top leading-relaxed text-slate-600">
                    {p.usageLitige}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Field Support & Simplified Driver UX Matrix */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Support terrain & ergonomie dédiée chauffeurs non technophiles
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-20">ID</th>
                <th className="py-3 px-3 w-52">Situation / frein terrain</th>
                <th className="py-3 px-3">Solution UX simplifiée</th>
                <th className="py-3 px-3 w-52">Mode hors-ligne (zone blanche)</th>
                <th className="py-3 px-3 w-56">Relais back-office Copilote</th>
                <th className="py-3 pl-3 pr-5 w-40">KPI cible</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {FIELD_SUPPORT_FEATURES.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pl-5 pr-2 align-top font-mono font-semibold text-slate-900">
                    {f.id}
                  </td>
                  <td className="py-3.5 px-3 align-top">
                    <div className="font-medium text-slate-900">{f.besoinTerrain}</div>
                    <div className="mt-1 text-slate-500">{f.profilCible}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {f.solutionUx}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-600">
                    {f.modeDegradeHorsLigne}
                  </td>
                  <td className="py-3.5 px-3 align-top leading-relaxed text-slate-700">
                    {f.relaisBackOffice}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 align-top font-medium text-amber-800">
                    {f.mesureSucces}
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
