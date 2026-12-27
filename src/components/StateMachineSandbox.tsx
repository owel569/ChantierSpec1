import { useState } from 'react';

type SimRole =
  | 'RENTER_B2B'
  | 'OWNER_LESSOR'
  | 'FIELD_DRIVER'
  | 'BACKOFFICE_OPS'
  | 'ADMIN_SECURITY_FINANCE';

type BookingState =
  | 'DRAFT'
  | 'PENDING_OWNER_APPROVAL'
  | 'AWAITING_ESCROW'
  | 'ESCROWED_CONFIRMED'
  | 'IN_TRANSIT_TO_SITE'
  | 'ACTIVE_INSURED'
  | 'PAUSED_OWNER_MAINTENANCE'
  | 'USAGE_BREAKDOWN_REPORTED'
  | 'CHECKOUT_PENDING'
  | 'DISPUTE_PARTIAL_HOLD'
  | 'COMPLETED_RELEASED'
  | 'CANCELLED_REFUNDED';

interface AuditEntry {
  seq: number;
  time: string;
  role: SimRole;
  transition: string;
  result: string;
  escrowAction: string;
}

interface RuleDef {
  from: BookingState;
  to: BookingState;
  label: string;
  allowedRoles: SimRole[];
  escrowAction: string;
  guardLabel?: string;
  check?: (g: Guards) => string | null;
}

interface Guards {
  pspEscrowConfirmed: boolean;
  checkinPhotosCount: number;
  hoursMeterRecorded: boolean;
  checkoutPhotosCount: number;
  hasDisputeReserve: boolean;
  estimatedDisputeEur: number;
  secondaryApproved: boolean;
}

const RULES: RuleDef[] = [
  {
    from: 'DRAFT',
    to: 'PENDING_OWNER_APPROVAL',
    label: 'Soumettre la demande',
    allowedRoles: ['RENTER_B2B'],
    escrowAction: 'Aucune action fonds',
  },
  {
    from: 'PENDING_OWNER_APPROVAL',
    to: 'AWAITING_ESCROW',
    label: 'Accepter la réservation',
    allowedRoles: ['OWNER_LESSOR'],
    escrowAction: 'Verrouillage calendrier (tstzrange)',
  },
  {
    from: 'AWAITING_ESCROW',
    to: 'ESCROWED_CONFIRMED',
    label: 'Confirmer séquestre PSP',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'LOCK_ESCROW (compte cantonné)',
    guardLabel: 'Webhook PSP requis',
    check: (g) => (g.pspEscrowConfirmed ? null : 'PSP_WEBHOOK_REQUIRED'),
  },
  {
    from: 'ESCROWED_CONFIRMED',
    to: 'IN_TRANSIT_TO_SITE',
    label: 'Démarrer transport porte-char',
    allowedRoles: ['FIELD_DRIVER', 'OWNER_LESSOR'],
    escrowAction: 'Suivi e-CMR actif',
  },
  {
    from: 'IN_TRANSIT_TO_SITE',
    to: 'ACTIVE_INSURED',
    label: 'Valider check-in chantier',
    allowedRoles: ['FIELD_DRIVER', 'OWNER_LESSOR', 'RENTER_B2B'],
    escrowAction: 'ACTIVATE_INSURANCE (horodaté)',
    guardLabel: '>= 6 photos + horamètre',
    check: (g) =>
      g.checkinPhotosCount < 6
        ? 'MIN_6_CHECKIN_PHOTOS_REQUIRED'
        : !g.hoursMeterRecorded
          ? 'HOURS_METER_REQUIRED'
          : null,
  },
  {
    from: 'ESCROWED_CONFIRMED',
    to: 'ACTIVE_INSURED',
    label: 'Check-in direct dépôt',
    allowedRoles: ['FIELD_DRIVER', 'OWNER_LESSOR', 'RENTER_B2B'],
    escrowAction: 'ACTIVATE_INSURANCE (horodaté)',
    guardLabel: '>= 6 photos + horamètre',
    check: (g) =>
      g.checkinPhotosCount < 6
        ? 'MIN_6_CHECKIN_PHOTOS_REQUIRED'
        : !g.hoursMeterRecorded
          ? 'HOURS_METER_REQUIRED'
          : null,
  },
  {
    from: 'ACTIVE_INSURED',
    to: 'PAUSED_OWNER_MAINTENANCE',
    label: 'Panne préventive propriétaire',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'FREEZE_DAILY_BILLING_OWNER',
  },
  {
    from: 'PAUSED_OWNER_MAINTENANCE',
    to: 'ACTIVE_INSURED',
    label: 'Reprise après dépannage',
    allowedRoles: ['OWNER_LESSOR', 'BACKOFFICE_OPS'],
    escrowAction: 'Reprise facturation',
  },
  {
    from: 'ACTIVE_INSURED',
    to: 'USAGE_BREAKDOWN_REPORTED',
    label: 'Signaler panne d’usage',
    allowedRoles: ['RENTER_B2B', 'OWNER_LESSOR', 'BACKOFFICE_OPS'],
    escrowAction: 'HOLD_DEPOSIT_USAGE',
  },
  {
    from: 'ACTIVE_INSURED',
    to: 'CHECKOUT_PENDING',
    label: 'Soumettre check-out photo',
    allowedRoles: ['FIELD_DRIVER', 'OWNER_LESSOR', 'RENTER_B2B'],
    escrowAction: 'Comparaison avant/après',
    guardLabel: '>= 6 photos retour',
    check: (g) => (g.checkoutPhotosCount >= 6 ? null : 'MIN_6_CHECKOUT_PHOTOS_REQUIRED'),
  },
  {
    from: 'USAGE_BREAKDOWN_REPORTED',
    to: 'DISPUTE_PARTIAL_HOLD',
    label: 'Ouvrir gel partiel litige',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'PARTIAL_HOLD_RELEASE_BALANCE',
  },
  {
    from: 'CHECKOUT_PENDING',
    to: 'DISPUTE_PARTIAL_HOLD',
    label: 'Émettre une réserve photo',
    allowedRoles: ['OWNER_LESSOR', 'BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'PARTIAL_HOLD_RELEASE_BALANCE',
    guardLabel: 'Preuve réserve requise',
    check: (g) => (g.hasDisputeReserve ? null : 'RESERVE_EVIDENCE_REQUIRED'),
  },
  {
    from: 'CHECKOUT_PENDING',
    to: 'COMPLETED_RELEASED',
    label: 'Clôturer sans réserve',
    allowedRoles: ['OWNER_LESSOR', 'RENTER_B2B', 'BACKOFFICE_OPS'],
    escrowAction: 'FULL_RELEASE_PAYOUTS (J+2)',
    guardLabel: 'Aucune réserve ouverte',
    check: (g) => (!g.hasDisputeReserve ? null : 'OPEN_RESERVE_BLOCKS_FULL_RELEASE'),
  },
  {
    from: 'DISPUTE_PARTIAL_HOLD',
    to: 'COMPLETED_RELEASED',
    label: 'Clôturer après arbitrage',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'FULL_RELEASE_PAYOUTS',
    guardLabel: 'Double val. si > 1 500 €',
    check: (g) =>
      g.estimatedDisputeEur > 1500 && !g.secondaryApproved
        ? 'FOUR_EYES_APPROVAL_REQUIRED_OVER_1500EUR'
        : null,
  },
  {
    from: 'PAUSED_OWNER_MAINTENANCE',
    to: 'CANCELLED_REFUNDED',
    label: 'Annuler & rembourser prorata',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'REFUND_ESCROW',
  },
];

export function StateMachineSandbox() {
  const [state, setState] = useState<BookingState>('AWAITING_ESCROW');
  const [role, setRole] = useState<SimRole>('BACKOFFICE_OPS');
  const [guards, setGuards] = useState<Guards>({
    pspEscrowConfirmed: true,
    checkinPhotosCount: 6,
    hoursMeterRecorded: true,
    checkoutPhotosCount: 6,
    hasDisputeReserve: false,
    estimatedDisputeEur: 2200,
    secondaryApproved: false,
  });
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const candidateRules = RULES.filter((r) => r.from === state);

  const attempt = (rule: RuleDef) => {
    const roleOk = rule.allowedRoles.includes(role);
    const guardErr = rule.check?.(guards) ?? null;
    const now = new Date().toLocaleTimeString('fr-FR');

    if (!roleOk) {
      setAudit((prev) => [
        {
          seq: prev.length + 1,
          time: now,
          role,
          transition: `${rule.from} -> ${rule.to}`,
          result: 'REFUSÉ (ROLE_CANNOT_TRANSITION)',
          escrowAction: 'Aucune mutation',
        },
        ...prev,
      ]);
      return;
    }

    if (guardErr) {
      setAudit((prev) => [
        {
          seq: prev.length + 1,
          time: now,
          role,
          transition: `${rule.from} -> ${rule.to}`,
          result: `REFUSÉ (${guardErr})`,
          escrowAction: 'Aucune mutation',
        },
        ...prev,
      ]);
      return;
    }

    setState(rule.to);
    setAudit((prev) => [
      {
        seq: prev.length + 1,
        time: now,
        role,
        transition: `${rule.from} -> ${rule.to}`,
        result: 'AUTORISÉ',
        escrowAction: rule.escrowAction,
      },
      ...prev,
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-lg border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs text-slate-500">État actuel de la réservation</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900">{state}</div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">Rôle actif :</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as SimRole)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-700 focus:outline-none"
              >
                <option value="RENTER_B2B">RENTER_B2B</option>
                <option value="OWNER_LESSOR">OWNER_LESSOR</option>
                <option value="FIELD_DRIVER">FIELD_DRIVER</option>
                <option value="BACKOFFICE_OPS">BACKOFFICE_OPS</option>
                <option value="ADMIN_SECURITY_FINANCE">ADMIN_SECURITY_FINANCE</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setState('DRAFT');
                  setAudit([]);
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                Réinitialiser
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500">
              Pré-conditions vérifiées côté serveur
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={guards.pspEscrowConfirmed}
                  onChange={(e) =>
                    setGuards((g) => ({ ...g, pspEscrowConfirmed: e.target.checked }))
                  }
                />
                Webhook PSP séquestre confirmé
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={guards.hoursMeterRecorded}
                  onChange={(e) =>
                    setGuards((g) => ({ ...g, hoursMeterRecorded: e.target.checked }))
                  }
                />
                Compteur horaire relevé
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={guards.hasDisputeReserve}
                  onChange={(e) =>
                    setGuards((g) => ({ ...g, hasDisputeReserve: e.target.checked }))
                  }
                />
                Réserve photo ouverte au check-out
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={guards.secondaryApproved}
                  onChange={(e) =>
                    setGuards((g) => ({ ...g, secondaryApproved: e.target.checked }))
                  }
                />
                Double validation (4 yeux &gt; 1 500 €)
              </label>
              <label className="flex items-center justify-between gap-2 text-slate-700">
                <span>Photos check-in :</span>
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={guards.checkinPhotosCount}
                  onChange={(e) =>
                    setGuards((g) => ({ ...g, checkinPhotosCount: Number(e.target.value) || 0 }))
                  }
                  className="w-16 rounded border border-slate-300 px-2 py-1 font-mono text-xs tabular-nums"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-slate-700">
                <span>Montant litige (€) :</span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={guards.estimatedDisputeEur}
                  onChange={(e) =>
                    setGuards((g) => ({ ...g, estimatedDisputeEur: Number(e.target.value) || 0 }))
                  }
                  className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-xs tabular-nums"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold text-slate-500">
              Transitions disponibles depuis <span className="font-mono">{state}</span>
            </h3>
            {candidateRules.length === 0 ? (
              <p className="text-xs text-slate-500">
                État terminal atteint. Cliquez sur « Réinitialiser » pour rejouer un nouveau cycle.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {candidateRules.map((rule) => (
                  <button
                    key={`${rule.from}-${rule.to}`}
                    type="button"
                    onClick={() => attempt(rule)}
                    className="rounded-md border border-slate-200 bg-slate-50 p-3 text-left transition-colors hover:border-slate-900 hover:bg-white"
                  >
                    <div className="text-xs font-semibold text-slate-900">{rule.label}</div>
                    <div className="mt-1 font-mono text-[11px] text-amber-800">→ {rule.to}</div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {rule.escrowAction}
                      {rule.guardLabel ? ` · ${rule.guardLabel}` : ''}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              Journal d’audit WORM simulé
            </h3>
            <p className="text-xs text-slate-500">
              Chaque transition autorisée ou refusée est horodatée et chaînée.
            </p>
          </div>
          {audit.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Testez une transition pour observer le contrôle RBAC, les garde-fous et l’action séquestre.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {audit.map((entry) => (
                <div
                  key={entry.seq}
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-500">
                      #{entry.seq} · {entry.time}
                    </span>
                    <span
                      className={
                        entry.result.startsWith('AUTORISÉ')
                          ? 'font-semibold text-emerald-700'
                          : 'font-semibold text-red-700'
                      }
                    >
                      {entry.result}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-900">{entry.transition}</div>
                  <div className="text-[11px] text-slate-600">
                    {entry.role} · {entry.escrowAction}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
