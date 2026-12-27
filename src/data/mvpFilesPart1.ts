export interface MvpCodeFile {
  path: string;
  category:
    | 'Base de données'
    | 'Auth & RBAC'
    | 'Anti-Bypass & Domaine'
    | 'Routes API (Next.js)'
    | 'UI Terrain & Config';
  language: string;
  p0Refs: string;
  summary: string;
  content: string;
}

export const MVP_FILES_PART_1: MvpCodeFile[] = [
  {
    path: 'db/schema.sql',
    category: 'Base de données',
    language: 'sql',
    p0Refs: 'OP-01 à OP-09, AB-02, AB-04, AB-05, LIT-01 à LIT-03, SUP-02, SEC-01 à SEC-08',
    summary:
      'Schéma PostgreSQL 16 + PostGIS complet : 8 rôles, contraintes d’exclusion anti-surbooking (tstzrange), double-entry ledger séquestre, preuves photo SHA-256 WORM, double validation IBAN 48h, triggers d’immuabilité et index spatiaux.',
    content: `-- ============================================================================
-- ChantierSpec MVP — Schéma PostgreSQL 16 + PostGIS (Exigences P0)
-- Sécurité : chiffrement AES-256-GCM au repos (TDE/KMS + colonnes sensibles),
-- TLS 1.3 en transit, aucune donnée sensible en clair dans les logs d'audit.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. ÉNUMÉRATIONS STRICTES ---------------------------------------------------

CREATE TYPE user_role AS ENUM (
  'VISITOR_PUBLIC',
  'RENTER_B2C',
  'RENTER_B2B',
  'OWNER_LESSOR',
  'CARRIER',
  'FIELD_DRIVER',
  'BACKOFFICE_OPS',
  'ADMIN_SECURITY_FINANCE'
);

CREATE TYPE kyc_status AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED');

CREATE TYPE booking_state AS ENUM (
  'DRAFT',
  'PENDING_OWNER_APPROVAL',
  'AWAITING_ESCROW',
  'ESCROWED_CONFIRMED',
  'IN_TRANSIT_TO_SITE',
  'ACTIVE_INSURED',
  'PAUSED_OWNER_MAINTENANCE',
  'USAGE_BREAKDOWN_REPORTED',
  'CHECKOUT_PENDING',
  'DISPUTE_PARTIAL_HOLD',
  'COMPLETED_RELEASED',
  'CANCELLED_REFUNDED'
);

CREATE TYPE breakdown_origin AS ENUM (
  'OWNER_PREVENTIVE_FAULT',
  'RENTER_USAGE_FAULT',
  'CARRIER_TRANSIT_FAULT',
  'FORCE_MAJEURE'
);

CREATE TYPE evidence_stage AS ENUM (
  'CHECKIN_DEPOT',
  'CHECKIN_SITE',
  'INCIDENT_REPORT',
  'CHECKOUT_SITE',
  'CHECKOUT_DEPOT'
);

CREATE TYPE iban_change_status AS ENUM (
  'PENDING_MFA_AND_OPS',
  'COOLING_DOWN_48H',
  'APPROVED_ACTIVE',
  'REJECTED',
  'CANCELLED_BY_OWNER'
);

-- 2. UTILISATEURS, ENTREPRISES & HABILITATIONS -------------------------------

CREATE TABLE organizations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name        TEXT NOT NULL,
  -- Masqué dans les DTO publics avant statut ESCROWED_CONFIRMED (AB-02)
  siret_encrypted   BYTEA NOT NULL, -- AES-256-GCM via KMS applicatif
  siret_blind_index TEXT NOT NULL UNIQUE, -- HMAC-SHA256 pour dédoublonnage
  kbis_object_key   TEXT,
  kbis_verified_at  TIMESTAMPTZ,
  rc_pro_expires_at DATE,
  kyb_status        kyc_status NOT NULL DEFAULT 'PENDING',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID REFERENCES organizations(id) ON DELETE SET NULL,
  role              user_role NOT NULL,
  email             TEXT NOT NULL UNIQUE,
  password_hash     TEXT, -- Argon2id (nullable pour Magic Link chauffeur)
  phone_encrypted   BYTEA,
  mfa_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret_enc    BYTEA, -- Obligatoire pour BACKOFFICE_OPS & ADMIN_SECURITY_FINANCE
  kyc_status        kyc_status NOT NULL DEFAULT 'PENDING',
  bypass_risk_score INT NOT NULL DEFAULT 0 CHECK (bypass_risk_score BETWEEN 0 AND 100),
  caces_categories  TEXT[] NOT NULL DEFAULT '{}',
  caces_expires_at  DATE,
  is_suspended      BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at     TIMESTAMPTZ,
  anonymized_at     TIMESTAMPTZ, -- RGPD Art. 17
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mfa_critical_roles CHECK (
    role NOT IN ('BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE') OR mfa_enabled = TRUE
  )
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_org ON users(organization_id) WHERE organization_id IS NOT NULL;

-- 3. CHIFFREMENT IBAN, COOLDOWN 48H & DOUBLE VALIDATION (SEC-08) -------------

CREATE TABLE payout_iban_accounts (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES organizations(id),
  iban_encrypted        BYTEA NOT NULL, -- AES-256-GCM
  iban_last4            CHAR(4) NOT NULL,
  iban_fingerprint      TEXT NOT NULL, -- HMAC-SHA256
  holder_verified_name  TEXT NOT NULL,
  status                iban_change_status NOT NULL DEFAULT 'PENDING_MFA_AND_OPS',
  requested_by          UUID NOT NULL REFERENCES users(id),
  mfa_verified_at       TIMESTAMPTZ NOT NULL,
  ops_approved_by       UUID REFERENCES users(id),
  ops_approved_at       TIMESTAMPTZ,
  cooldown_until        TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '48 hours'),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_iban_four_eyes CHECK (
    ops_approved_by IS NULL OR ops_approved_by <> requested_by
  )
);

CREATE INDEX idx_iban_org_status ON payout_iban_accounts(organization_id, status);

-- 4. ENGINS BTP & POSTGIS (FLOUTAGE 5 KM PUBLIC) -----------------------------

CREATE TABLE equipment_listings (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_org_id          UUID NOT NULL REFERENCES organizations(id),
  public_alias          TEXT NOT NULL, -- Ex. "Loueur vérifié · Rhône-Alpes" (anti-bypass)
  category              TEXT NOT NULL, -- mini_pelle, pelle, nacelle, porte_char...
  brand                 TEXT NOT NULL,
  model                 TEXT NOT NULL,
  serial_number_enc     BYTEA NOT NULL, -- Masqué avant séquestre
  weight_tons           NUMERIC(6,2) NOT NULL CHECK (weight_tons > 0),
  daily_rate_cents      BIGINT NOT NULL CHECK (daily_rate_cents > 0),
  deposit_cents         BIGINT NOT NULL CHECK (deposit_cents >= 0),
  requires_caces        TEXT,
  vgp_expires_at        DATE NOT NULL, -- Contrôle VGP obligatoire (OP-03)
  vgp_object_key        TEXT NOT NULL,
  -- Position exacte strictement privée (jamais exposée dans DTO public)
  depot_exact_geog      GEOGRAPHY(POINT, 4326) NOT NULL,
  depot_address_enc     BYTEA NOT NULL,
  -- Centroïde flouté (~5 km) exposé côté public (AB-02)
  depot_public_geog     GEOGRAPHY(POINT, 4326) NOT NULL,
  engine_hours_total    NUMERIC(10,1) NOT NULL DEFAULT 0,
  is_published          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_listings_public_geog ON equipment_listings USING GIST (depot_public_geog);
CREATE INDEX idx_listings_exact_geog  ON equipment_listings USING GIST (depot_exact_geog);
CREATE INDEX idx_listings_cat_pub     ON equipment_listings (category, is_published, daily_rate_cents);

-- 5. RÉSERVATIONS, SÉQUESTRE & CONTRAINTE ANTI-SURBOOKING --------------------

CREATE TABLE bookings (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id            UUID NOT NULL REFERENCES equipment_listings(id),
  renter_user_id        UUID NOT NULL REFERENCES users(id),
  renter_org_id         UUID REFERENCES organizations(id),
  owner_org_id          UUID NOT NULL REFERENCES organizations(id),
  carrier_org_id        UUID REFERENCES organizations(id),
  assigned_driver_id    UUID REFERENCES users(id),
  state                 booking_state NOT NULL DEFAULT 'DRAFT',
  rental_period         TSTZRANGE NOT NULL,
  site_exact_geog       GEOGRAPHY(POINT, 4326) NOT NULL,
  site_address_enc      BYTEA NOT NULL,
  -- Montants figés en centimes EUR (zéro float financier)
  rental_ht_cents       BIGINT NOT NULL CHECK (rental_ht_cents > 0),
  transport_ht_cents    BIGINT NOT NULL DEFAULT 0 CHECK (transport_ht_cents >= 0),
  insurance_cents       BIGINT NOT NULL CHECK (insurance_cents >= 0),
  commission_ht_cents   BIGINT NOT NULL CHECK (commission_ht_cents >= 0),
  vat_cents             BIGINT NOT NULL CHECK (vat_cents >= 0),
  total_ttc_cents       BIGINT NOT NULL CHECK (total_ttc_cents > 0),
  deposit_cents         BIGINT NOT NULL CHECK (deposit_cents >= 0),
  held_dispute_cents    BIGINT NOT NULL DEFAULT 0 CHECK (held_dispute_cents >= 0),
  psp_escrow_ref        TEXT,
  insurance_policy_ref  TEXT,
  checkin_sealed_at     TIMESTAMPTZ,
  checkout_sealed_at    TIMESTAMPTZ,
  hours_start           NUMERIC(10,1),
  hours_end             NUMERIC(10,1),
  version               INT NOT NULL DEFAULT 1, -- Verrouillage optimiste
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_period_valid CHECK (NOT isempty(rental_period) AND lower(rental_period) < upper(rental_period)),
  CONSTRAINT chk_hold_bounded CHECK (held_dispute_cents <= total_ttc_cents + deposit_cents),
  -- Empêche toute double réservation chevauchante sur le même engin (OP-05)
  CONSTRAINT ex_no_double_booking EXCLUDE USING GIST (
    listing_id WITH =,
    rental_period WITH &&
  ) WHERE (
    state IN (
      'AWAITING_ESCROW',
      'ESCROWED_CONFIRMED',
      'IN_TRANSIT_TO_SITE',
      'ACTIVE_INSURED',
      'PAUSED_OWNER_MAINTENANCE',
      'USAGE_BREAKDOWN_REPORTED',
      'CHECKOUT_PENDING',
      'DISPUTE_PARTIAL_HOLD'
    )
  )
);

CREATE INDEX idx_bookings_renter ON bookings(renter_user_id, state);
CREATE INDEX idx_bookings_owner  ON bookings(owner_org_id, state);
CREATE INDEX idx_bookings_driver ON bookings(assigned_driver_id) WHERE assigned_driver_id IS NOT NULL;

-- 6. LEDGER FINANCIER EN PARTIE DOUBLE (SÉQUESTRE & CAUTIONS) ----------------

CREATE TABLE ledger_entries (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id        UUID NOT NULL REFERENCES bookings(id),
  idempotency_key   TEXT NOT NULL UNIQUE,
  debit_account     TEXT NOT NULL,  -- Ex. 'PSP_CLEARING', 'ESCROW_HOLD', 'DEPOSIT_HOLD'
  credit_account    TEXT NOT NULL,  -- Ex. 'OWNER_PAYABLE', 'INSURER_TRUST', 'PLATFORM_FEE'
  amount_cents      BIGINT NOT NULL CHECK (amount_cents > 0),
  currency          CHAR(3) NOT NULL DEFAULT 'EUR',
  reason            TEXT NOT NULL,
  approved_by       UUID REFERENCES users(id),
  secondary_approver UUID REFERENCES users(id), -- 4 yeux obligatoire > 1500 EUR
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_distinct_accounts CHECK (debit_account <> credit_account),
  CONSTRAINT chk_four_eyes_ledger CHECK (
    amount_cents <= 150000
    OR reason NOT LIKE 'DISPUTE_%'
    OR (approved_by IS NOT NULL AND secondary_approver IS NOT NULL AND approved_by <> secondary_approver)
  )
);

CREATE INDEX idx_ledger_booking ON ledger_entries(booking_id);

-- 7. PREUVES PHOTO CHECK-IN / CHECK-OUT (SHA-256 + GPS + NTP) ----------------

CREATE TABLE photo_evidences (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id          UUID NOT NULL REFERENCES bookings(id),
  stage               evidence_stage NOT NULL,
  angle_code          TEXT NOT NULL, -- ANG-01..ANG-06
  captured_by         UUID NOT NULL REFERENCES users(id),
  object_key          TEXT NOT NULL UNIQUE, -- Stockage privé AES-256
  mime_type           TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/webp', 'image/png')),
  byte_size           INT NOT NULL CHECK (byte_size > 0 AND byte_size <= 15728640),
  sha256_client_hex   CHAR(64) NOT NULL,
  sha256_server_hex   CHAR(64) NOT NULL,
  client_captured_at  TIMESTAMPTZ NOT NULL,
  server_sealed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  gps_point           GEOGRAPHY(POINT, 4326) NOT NULL,
  gps_accuracy_m      NUMERIC(6,1) NOT NULL CHECK (gps_accuracy_m <= 500),
  distance_to_site_m  NUMERIC(10,1) NOT NULL,
  mock_location_flag  BOOLEAN NOT NULL DEFAULT FALSE,
  capture_source      TEXT NOT NULL CHECK (capture_source = 'LIVE_CAMERA_STREAM'),
  virus_scan_status   TEXT NOT NULL DEFAULT 'PENDING' CHECK (virus_scan_status IN ('PENDING', 'CLEAN', 'INFECTED')),
  CONSTRAINT chk_hash_match CHECK (sha256_client_hex = sha256_server_hex)
);

CREATE INDEX idx_evidence_booking_stage ON photo_evidences(booking_id, stage);

-- 8. INCIDENTS / PANNES (MAINTENANCE PRÉVENTIVE VS USAGE) --------------------

CREATE TABLE breakdown_incidents (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id          UUID NOT NULL REFERENCES bookings(id),
  reported_by         UUID NOT NULL REFERENCES users(id),
  origin              breakdown_origin NOT NULL,
  billing_frozen_at   TIMESTAMPTZ,
  estimated_cost_cents BIGINT NOT NULL DEFAULT 0 CHECK (estimated_cost_cents >= 0),
  description         TEXT NOT NULL,
  resolution_note     TEXT,
  triaged_by          UUID REFERENCES users(id),
  resolved_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. MESSAGERIE FILTRÉE ANTI-BYPASS ------------------------------------------

CREATE TABLE chat_messages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id        UUID NOT NULL REFERENCES bookings(id),
  sender_id         UUID NOT NULL REFERENCES users(id),
  body_sanitized    TEXT NOT NULL,
  had_bypass_flag   BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_patterns  TEXT[] NOT NULL DEFAULT '{}',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_booking_time ON chat_messages(booking_id, created_at);

-- 10. JOURNAL D'AUDIT IMMUABLE (WORM) ----------------------------------------

CREATE TABLE worm_audit_logs (
  id              BIGSERIAL PRIMARY KEY,
  actor_id        UUID,
  actor_role      user_role,
  action          TEXT NOT NULL,
  resource_type   TEXT NOT NULL,
  resource_id     TEXT NOT NULL,
  ip_hmac         CHAR(64) NOT NULL, -- Pseudonymisé RGPD
  payload_masked  JSONB NOT NULL DEFAULT '{}'::jsonb,
  prev_hash       CHAR(64),
  entry_hash      CHAR(64) NOT NULL, -- Chaînage cryptographique type ledger
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_resource ON worm_audit_logs(resource_type, resource_id, created_at DESC);
CREATE INDEX idx_audit_actor    ON worm_audit_logs(actor_id, created_at DESC);

-- Trigger d'interdiction absolue UPDATE / DELETE (WORM) sur preuves et audit
CREATE OR REPLACE FUNCTION forbid_worm_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'WORM_IMMUTABLE: modification ou suppression interdite sur %', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER trg_worm_audit_immutable
  BEFORE UPDATE OR DELETE ON worm_audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_worm_mutation();

CREATE TRIGGER trg_worm_ledger_immutable
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION forbid_worm_mutation();

CREATE TRIGGER trg_worm_evidence_no_update
  BEFORE UPDATE OR DELETE ON photo_evidences
  FOR EACH ROW EXECUTE FUNCTION forbid_worm_mutation();
`,
  },
  {
    path: '.env.example',
    category: 'UI Terrain & Config',
    language: 'bash',
    p0Refs: 'SEC-01, SEC-02, AB-04, INS-01',
    summary:
      'Variables d’environnement strictement côté serveur (aucun secret préfixé NEXT_PUBLIC_).',
    content: `# Base de données PostgreSQL / PostGIS (TLS obligatoire sslmode=verify-full)
DATABASE_URL=

# Clés de chiffrement & signature serveur (jamais côté client)
KMS_ENVELOPE_KEY_BASE64=
BLIND_INDEX_HMAC_KEY=
AUDIT_IP_HMAC_KEY=
SESSION_JWT_SECRET=

# Stockage objet privé chiffré AES-256-GCM (ex. S3 / GCS UE)
STORAGE_ENDPOINT=
STORAGE_REGION=eu-west-3
STORAGE_BUCKET_PRIVATE=
STORAGE_BUCKET_QUARANTINE=
STORAGE_ACCESS_KEY_ID=
STORAGE_SECRET_ACCESS_KEY=

# Prestataire de paiement séquestre agréé DSP2 (ex. Stripe Connect / Mangopay)
PSP_API_SECRET_KEY=
PSP_WEBHOOK_SIGNING_SECRET=

# Assureur embarqué (API devis + bind/unbind horodaté)
INSURER_API_BASE_URL=
INSURER_API_KEY=

# URL canonique pour validation stricte Origin / CSRF
APP_PUBLIC_ORIGIN=
`,
  },
  {
    path: 'package.json',
    category: 'UI Terrain & Config',
    language: 'json',
    p0Refs: 'Socle Next.js App Router + TypeScript + Zod',
    summary:
      'Manifeste minimal du dépôt cible Next.js App Router + Zod + PostgreSQL + S3 signé.',
    content: `{
  "name": "chantierspec-mvp",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@aws-sdk/client-s3": "^3.700.0",
    "@aws-sdk/s3-request-presigner": "^3.700.0",
    "lucide-react": "^0.469.0",
    "next": "^15.1.0",
    "pg": "^8.13.1",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "@types/pg": "^8.11.10",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.7.2"
  }
}
`,
  },
  {
    path: 'src/lib/auth/rbac.ts',
    category: 'Auth & RBAC',
    language: 'typescript',
    p0Refs: 'SEC-02, SEC-03, RB-01 à RB-14',
    summary:
      'Matrice centrale RBAC + ABAC Deny-by-Default pour les 8 rôles exigés, incluant la séparation des tâches et le contrôle MFA obligatoire sur les rôles critiques.',
    content: `export type UserRole =
  | 'VISITOR_PUBLIC'
  | 'RENTER_B2C'
  | 'RENTER_B2B'
  | 'OWNER_LESSOR'
  | 'CARRIER'
  | 'FIELD_DRIVER'
  | 'BACKOFFICE_OPS'
  | 'ADMIN_SECURITY_FINANCE';

export type Permission =
  | 'listing:read_public'
  | 'listing:manage_own'
  | 'booking:create'
  | 'booking:read_participant'
  | 'booking:approve_owner'
  | 'booking:view_exact_location'
  | 'message:send_filtered'
  | 'evidence:capture_live'
  | 'evidence:read_participant'
  | 'dispute:triage'
  | 'escrow:partial_hold'
  | 'escrow:release_secondary_approval'
  | 'iban:request_change'
  | 'iban:approve_change'
  | 'audit:read_worm'
  | 'rgpd:execute_purge';

export interface AuthSession {
  userId: string;
  role: UserRole;
  organizationId: string | null;
  mfaVerified: boolean;
  kycVerified: boolean;
  isSuspended: boolean;
  sessionIssuedAt: number;
}

export interface ResourceContext {
  ownerOrgId?: string | null;
  renterUserId?: string | null;
  renterOrgId?: string | null;
  carrierOrgId?: string | null;
  assignedDriverId?: string | null;
  bookingState?: string;
  amountCents?: number;
  requestedByUserId?: string;
}

// Politique Deny-by-Default : toute permission absente est refusée.
const ROLE_PERMISSIONS: Readonly<Record<UserRole, ReadonlyArray<Permission>>> = {
  VISITOR_PUBLIC: ['listing:read_public'],
  RENTER_B2C: [
    'listing:read_public',
    'booking:create',
    'booking:read_participant',
    'booking:view_exact_location',
    'message:send_filtered',
    'evidence:capture_live',
    'evidence:read_participant',
  ],
  RENTER_B2B: [
    'listing:read_public',
    'booking:create',
    'booking:read_participant',
    'booking:view_exact_location',
    'message:send_filtered',
    'evidence:capture_live',
    'evidence:read_participant',
    'iban:request_change',
  ],
  OWNER_LESSOR: [
    'listing:read_public',
    'listing:manage_own',
    'booking:read_participant',
    'booking:approve_owner',
    'booking:view_exact_location',
    'message:send_filtered',
    'evidence:capture_live',
    'evidence:read_participant',
    'iban:request_change',
  ],
  CARRIER: [
    'listing:read_public',
    'booking:read_participant',
    'booking:view_exact_location',
    'message:send_filtered',
    'evidence:capture_live',
    'evidence:read_participant',
    'iban:request_change',
  ],
  FIELD_DRIVER: [
    'booking:read_participant',
    'booking:view_exact_location',
    'evidence:capture_live',
    'evidence:read_participant',
  ],
  BACKOFFICE_OPS: [
    'listing:read_public',
    'booking:read_participant',
    'booking:view_exact_location',
    'evidence:read_participant',
    'dispute:triage',
    'escrow:partial_hold',
    'iban:approve_change',
  ],
  ADMIN_SECURITY_FINANCE: [
    'listing:read_public',
    'booking:read_participant',
    'booking:view_exact_location',
    'evidence:read_participant',
    'dispute:triage',
    'escrow:partial_hold',
    'escrow:release_secondary_approval',
    'iban:approve_change',
    'audit:read_worm',
    'rgpd:execute_purge',
  ],
};

const MFA_MANDATORY_ROLES: ReadonlySet<UserRole> = new Set([
  'BACKOFFICE_OPS',
  'ADMIN_SECURITY_FINANCE',
]);

const MFA_MANDATORY_PERMISSIONS: ReadonlySet<Permission> = new Set([
  'iban:request_change',
  'iban:approve_change',
  'escrow:release_secondary_approval',
  'audit:read_worm',
  'rgpd:execute_purge',
]);

const ESCROW_UNLOCKED_STATES: ReadonlySet<string> = new Set([
  'ESCROWED_CONFIRMED',
  'IN_TRANSIT_TO_SITE',
  'ACTIVE_INSURED',
  'PAUSED_OWNER_MAINTENANCE',
  'USAGE_BREAKDOWN_REPORTED',
  'CHECKOUT_PENDING',
  'DISPUTE_PARTIAL_HOLD',
  'COMPLETED_RELEASED',
]);

export function authorize(
  session: AuthSession,
  permission: Permission,
  ctx: ResourceContext = {},
): { allowed: boolean; reason?: string } {
  if (session.isSuspended) {
    return { allowed: false, reason: 'ACCOUNT_SUSPENDED' };
  }

  // 1. RBAC de base
  if (!ROLE_PERMISSIONS[session.role]?.includes(permission)) {
    return { allowed: false, reason: 'ROLE_FORBIDDEN' };
  }

  // 2. MFA obligatoire sur rôles critiques et actions sensibles (SEC-02)
  if (
    (MFA_MANDATORY_ROLES.has(session.role) || MFA_MANDATORY_PERMISSIONS.has(permission)) &&
    !session.mfaVerified
  ) {
    return { allowed: false, reason: 'MFA_REQUIRED' };
  }

  // 3. ABAC — Vérification de propriété / affectation (anti-IDOR)
  const isInternal =
    session.role === 'BACKOFFICE_OPS' || session.role === 'ADMIN_SECURITY_FINANCE';

  if (permission === 'listing:manage_own') {
    if (!session.organizationId || session.organizationId !== ctx.ownerOrgId) {
      return { allowed: false, reason: 'NOT_LISTING_OWNER' };
    }
    if (!session.kycVerified) {
      return { allowed: false, reason: 'KYB_REQUIRED' };
    }
  }

  if (permission === 'booking:approve_owner') {
    if (!session.organizationId || session.organizationId !== ctx.ownerOrgId) {
      return { allowed: false, reason: 'NOT_BOOKING_OWNER' };
    }
  }

  if (
    permission === 'booking:read_participant' ||
    permission === 'evidence:read_participant' ||
    permission === 'message:send_filtered'
  ) {
    if (!isInternal) {
      const isParticipant =
        ctx.renterUserId === session.userId ||
        (session.organizationId !== null &&
          (ctx.ownerOrgId === session.organizationId ||
            ctx.renterOrgId === session.organizationId ||
            ctx.carrierOrgId === session.organizationId)) ||
        ctx.assignedDriverId === session.userId;

      if (!isParticipant) {
        return { allowed: false, reason: 'NOT_TRANSACTION_PARTICIPANT' };
      }
    }
  }

  if (permission === 'evidence:capture_live') {
    const canCapture =
      ctx.renterUserId === session.userId ||
      ctx.assignedDriverId === session.userId ||
      (session.organizationId !== null && ctx.ownerOrgId === session.organizationId);
    if (!canCapture) {
      return { allowed: false, reason: 'CAPTURE_NOT_ASSIGNED' };
    }
  }

  // 4. Anti-bypass : adresses exactes masquées tant que le séquestre n'est pas confirmé
  if (permission === 'booking:view_exact_location' && !isInternal) {
    if (!ctx.bookingState || !ESCROW_UNLOCKED_STATES.has(ctx.bookingState)) {
      return { allowed: false, reason: 'ESCROW_NOT_CONFIRMED' };
    }
  }

  // 5. Séparation des tâches (maker-checker) sur changement d'IBAN et litiges > 1500 EUR
  if (permission === 'iban:approve_change' && ctx.requestedByUserId === session.userId) {
    return { allowed: false, reason: 'FOUR_EYES_SELF_APPROVAL_FORBIDDEN' };
  }

  if (
    permission === 'escrow:release_secondary_approval' &&
    ctx.requestedByUserId === session.userId
  ) {
    return { allowed: false, reason: 'FOUR_EYES_SELF_APPROVAL_FORBIDDEN' };
  }

  return { allowed: true };
}
`,
  },
  {
    path: 'src/lib/auth/middleware.ts',
    category: 'Auth & RBAC',
    language: 'typescript',
    p0Refs: 'SEC-02, SEC-03, SEC-04',
    summary:
      'Garde serveur Next.js App Router vérifiant session JWT signée, en-tête Origin (anti-CSRF), RBAC/ABAC, validation Zod et journalisation des refus d’accès.',
    content: `import { NextRequest, NextResponse } from 'next/server';
import { z, ZodSchema } from 'zod';
import { authorize, AuthSession, Permission, ResourceContext } from './rbac';
import { writeWormAudit } from '../audit/worm-logger';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function verifyCsrfOrigin(req: NextRequest): boolean {
  if (!STATE_CHANGING_METHODS.has(req.method)) return true;
  const origin = req.headers.get('origin');
  const expectedOrigin = process.env.APP_PUBLIC_ORIGIN;
  if (!origin || !expectedOrigin) return false;
  return origin === expectedOrigin;
}

// À remplacer par la vérification cryptographique Ed25519/HS256 de votre IdP/session.
export async function getVerifiedSession(req: NextRequest): Promise<AuthSession | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  // TODO: vérifier signature JWT avec process.env.SESSION_JWT_SECRET + révocation Redis
  throw new Error('Branchez ici le vérificateur JWT/Session signé serveur.');
}

interface GuardOptions<TBody> {
  permission: Permission;
  bodySchema?: ZodSchema<TBody>;
  resolveContext?: (req: NextRequest, body: TBody) => Promise<ResourceContext>;
}

export function withSecureHandler<TBody = unknown>(
  options: GuardOptions<TBody>,
  handler: (args: {
    req: NextRequest;
    session: AuthSession;
    body: TBody;
    context: ResourceContext;
  }) => Promise<NextResponse>,
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    // 1. Protection CSRF Origin stricte sur les mutations
    if (!verifyCsrfOrigin(req)) {
      return NextResponse.json({ error: 'ORIGIN_NOT_ALLOWED' }, { status: 403 });
    }

    // 2. Authentification forte obligatoire (hors visiteur public explicite)
    const session = await getVerifiedSession(req);
    if (!session) {
      if (options.permission !== 'listing:read_public') {
        return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
      }
      return handler({
        req,
        session: {
          userId: 'anonymous',
          role: 'VISITOR_PUBLIC',
          organizationId: null,
          mfaVerified: false,
          kycVerified: false,
          isSuspended: false,
          sessionIssuedAt: Date.now(),
        },
        body: undefined as TBody,
        context: {},
      });
    }

    // 3. Validation stricte du payload (Zod)
    let parsedBody = undefined as TBody;
    if (options.bodySchema) {
      let raw: unknown;
      try {
        raw = await req.json();
      } catch {
        return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 });
      }
      const result = options.bodySchema.safeParse(raw);
      if (!result.success) {
        return NextResponse.json(
          { error: 'VALIDATION_ERROR', details: result.error.flatten().fieldErrors },
          { status: 400 },
        );
      }
      parsedBody = result.data;
    }

    // 4. Chargement du contexte ABAC depuis la base & contrôle RBAC/ABAC
    const context = options.resolveContext
      ? await options.resolveContext(req, parsedBody)
      : {};
    const decision = authorize(session, options.permission, context);

    if (!decision.allowed) {
      await writeWormAudit({
        actorId: session.userId,
        actorRole: session.role,
        action: \`ACCESS_DENIED:\${options.permission}\`,
        resourceType: 'API',
        resourceId: req.nextUrl.pathname,
        rawIp: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '0.0.0.0',
        payloadMasked: { reason: decision.reason },
      });
      return NextResponse.json({ error: decision.reason ?? 'FORBIDDEN' }, { status: 403 });
    }

    return handler({ req, session, body: parsedBody, context });
  };
}

export const uuidParamSchema = z.string().uuid();
`,
  },
  {
    path: 'src/lib/audit/worm-logger.ts',
    category: 'Auth & RBAC',
    language: 'typescript',
    p0Refs: 'SEC-04, SEC-05',
    summary:
      'Logger d’audit immuable (WORM) avec pseudonymisation IP HMAC-SHA256 et chaînage cryptographique des entrées.',
    content: `import crypto from 'node:crypto';
import type { UserRole } from '../auth/rbac';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true },
});

function pseudonymizeIp(rawIp: string): string {
  const key = process.env.AUDIT_IP_HMAC_KEY;
  if (!key) {
    throw new Error('AUDIT_IP_HMAC_KEY manquante côté serveur.');
  }
  return crypto.createHmac('sha256', key).update(rawIp).digest('hex');
}

export interface WormAuditInput {
  actorId: string | null;
  actorRole: UserRole | null;
  action: string;
  resourceType: string;
  resourceId: string;
  rawIp: string;
  payloadMasked: Record<string, unknown>;
}

const REDACTED_KEYS = /password|iban|token|secret|siret|phone|email|card|cvv/i;

function scrubSensitive(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    clean[k] = REDACTED_KEYS.test(k) ? '[REDACTED]' : v;
  }
  return clean;
}

export async function writeWormAudit(input: WormAuditInput): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const prevRes = await client.query<{ entry_hash: string }>(
      'SELECT entry_hash FROM worm_audit_logs ORDER BY id DESC LIMIT 1 FOR UPDATE',
    );
    const prevHash = prevRes.rows[0]?.entry_hash ?? '0'.repeat(64);
    const ipHmac = pseudonymizeIp(input.rawIp);
    const safePayload = scrubSensitive(input.payloadMasked);

    const canonical = JSON.stringify({
      prevHash,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      ipHmac,
      safePayload,
    });

    const entryHash = crypto.createHash('sha256').update(canonical).digest('hex');

    await client.query(
      \`INSERT INTO worm_audit_logs
        (actor_id, actor_role, action, resource_type, resource_id, ip_hmac, payload_masked, prev_hash, entry_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)\`,
      [
        input.actorId === 'anonymous' ? null : input.actorId,
        input.actorRole,
        input.action,
        input.resourceType,
        input.resourceId,
        ipHmac,
        JSON.stringify(safePayload),
        prevHash,
        entryHash,
      ],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
`,
  },
];
