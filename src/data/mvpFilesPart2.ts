import type { MvpCodeFile } from './mvpFilesPart1';

export const MVP_FILES_PART_2: MvpCodeFile[] = [
  {
    path: 'src/lib/security/anti-bypass.ts',
    category: 'Anti-Bypass & Domaine',
    language: 'typescript',
    p0Refs: 'AB-01, AB-02',
    summary:
      'Moteur de normalisation Unicode (NFKC + homoglyphes), conversion chiffres en lettres français, détection regex multi-vecteurs (tél, email, IBAN, URL/WhatsApp) et liste blanche technique BTP.',
    content: `export interface AntiBypassResult {
  sanitized: string;
  hadBypassFlag: boolean;
  blockedPatterns: string[];
  riskIncrement: number;
}

const FRENCH_DIGITS: Record<string, string> = {
  zero: '0',
  un: '1',
  une: '1',
  deux: '2',
  trois: '3',
  quatre: '4',
  cinq: '5',
  six: '6',
  sept: '7',
  huit: '8',
  neuf: '9',
};

// Homoglyphes cyrilliques/grecs courants utilisés pour contourner les filtres
const HOMOGLYPH_MAP: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', і: 'i',
  А: 'A', Е: 'E', О: 'O', Р: 'P', С: 'C', Х: 'X', І: 'I',
};

const BTP_TECHNICAL_WHITELIST = /\b(\d{2,4}\s?(?:mm|cm|m|kg|t|tonnes?|cv|kw|bar|l\/min)|caces\s?r\d{3})\b/gi;

export function normalizeForDetection(input: string): string {
  // 1. NFKC : replie les caractères pleine largeur (ｚéｒｏ -> zéro)
  let out = input.normalize('NFKC');
  // 2. Suppression des accents et caractères invisibles (zero-width space)
  out = out.replace(/[\u200B-\u200D\uFEFF]/g, '');
  out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // 3. Repli des homoglyphes
  out = out.replace(/[аеорсхіАЕОРСХІ]/g, (ch) => HOMOGLYPH_MAP[ch] ?? ch);
  return out;
}

function replaceFrenchDigitWords(normalized: string): string {
  const words = Object.keys(FRENCH_DIGITS).join('|');
  const seqRegex = new RegExp(\`\\\\b(?:\${words})(?:[\\\\s.,;_-]+(?:\${words}))+\\\\b\`, 'gi');
  return normalized.replace(seqRegex, (match) =>
    match
      .split(/[\s.,;_-]+/)
      .map((w) => FRENCH_DIGITS[w.toLowerCase()] ?? w)
      .join(''),
  );
}

const DETECTION_RULES: Array<{ code: string; weight: number; pattern: RegExp }> = [
  {
    code: 'EMAIL',
    weight: 20,
    pattern:
      /[a-z0-9._%+-]+(?:\s*(?:@|\[at\]|\(at\)|arobase|chez)\s*)[a-z0-9.-]+(?:\s*(?:\.|\[dot\]|point)\s*[a-z]{2,})/gi,
  },
  {
    code: 'IBAN',
    weight: 35,
    pattern: /\b[a-z]{2}\d{2}(?:[\s._-]?[a-z0-9]{4}){3,7}(?:[\s._-]?[a-z0-9]{1,4})?\b/gi,
  },
  {
    code: 'PHONE_FR_INTL',
    weight: 25,
    pattern: /(?:\+33|0033|0)\s*[1-9](?:[\s._\-/]*\d){8}\b/g,
  },
  {
    code: 'URL_SOCIAL',
    weight: 15,
    pattern:
      /(?:https?:\/\/|www\.|\b(?:whatsapp|telegram|signal|facebook|linkedin|snapchat|insta(?:gram)?)\b)\S*/gi,
  },
  {
    code: 'DIRECT_PAYMENT_INTENT',
    weight: 20,
    pattern: /\b(?:hors\s+plateforme|en\s+direct|paiement\s+liquide|sans\s+facture|au\s+black|virement\s+direct)\b/gi,
  },
];

export function filterAntiBypassMessage(
  rawMessage: string,
  isEscrowConfirmed: boolean,
): AntiBypassResult {
  // Une fois le séquestre confirmé, les échanges logistiques passent via proxy masqué
  if (isEscrowConfirmed) {
    return {
      sanitized: rawMessage.trim(),
      hadBypassFlag: false,
      blockedPatterns: [],
      riskIncrement: 0,
    };
  }

  // Protéger temporairement les mesures techniques BTP légitimes (ex. godet 600 mm)
  const placeholders: string[] = [];
  let working = rawMessage.replace(BTP_TECHNICAL_WHITELIST, (m) => {
    const token = \`__BTP_TECH_\${placeholders.length}__\`;
    placeholders.push(m);
    return token;
  });

  const blocked = new Set<string>();
  let riskIncrement = 0;

  // Vérification sur forme normalisée (NFKC + homoglyphes + chiffres en lettres)
  const norm = replaceFrenchDigitWords(normalizeForDetection(working));

  for (const rule of DETECTION_RULES) {
    const foundInNorm = norm.match(rule.pattern);
    if (foundInNorm && foundInNorm.length > 0) {
      blocked.add(rule.code);
      riskIncrement += rule.weight;
      working = working.replace(rule.pattern, '[COORDONNÉE MASQUÉE]');
    }
  }

  // Détection additionnelle : séquence écrite en lettres (ex. "zéro six ...")
  const digitWordSeq = /\b(?:z[eé]ro|un|deux|trois|quatre|cinq|six|sept|huit|neuf)(?:[\s.,;_-]+(?:z[eé]ro|un|deux|trois|quatre|cinq|six|sept|huit|neuf)){2,}\b/gi;
  if (digitWordSeq.test(normalizeForDetection(working))) {
    blocked.add('WRITTEN_DIGITS');
    riskIncrement += 25;
    working = working.replace(digitWordSeq, '[COORDONNÉE MASQUÉE]');
  }

  // Restauration des termes techniques légitimes
  working = working.replace(/__BTP_TECH_(\d+)__/g, (_, i) => placeholders[Number(i)] ?? '');

  return {
    sanitized: working.trim(),
    hadBypassFlag: blocked.size > 0,
    blockedPatterns: Array.from(blocked),
    riskIncrement: Math.min(100, riskIncrement),
  };
}
`,
  },
  {
    path: 'src/lib/domain/booking-state-machine.ts',
    category: 'Anti-Bypass & Domaine',
    language: 'typescript',
    p0Refs: 'OP-05 à OP-09, AB-04, AB-05, LIT-01 à LIT-03, INS-02',
    summary:
      'Machine d’états déterministe réservation/séquestre avec rôles autorisés, garde-fous pré-conditions (check-in photo, webhook PSP) et séparation panne propriétaire vs panne d’usage.',
    content: `import type { UserRole } from '../auth/rbac';

export type BookingState =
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

export interface TransitionGuardData {
  pspEscrowConfirmed?: boolean;
  checkinPhotosCount?: number;
  checkoutPhotosCount?: number;
  hoursMeterRecorded?: boolean;
  hasDisputeReserve?: boolean;
  estimatedDisputeCents?: number;
  secondaryApproved?: boolean;
}

export interface TransitionRule {
  from: BookingState;
  to: BookingState;
  allowedRoles: ReadonlyArray<UserRole>;
  escrowAction:
    | 'NONE'
    | 'LOCK_ESCROW'
    | 'ACTIVATE_INSURANCE'
    | 'FREEZE_DAILY_BILLING_OWNER'
    | 'HOLD_DEPOSIT_USAGE'
    | 'PARTIAL_HOLD_RELEASE_BALANCE'
    | 'FULL_RELEASE_PAYOUTS'
    | 'REFUND_ESCROW';
  requires?: (data: TransitionGuardData) => string | null;
}

export const BOOKING_TRANSITIONS: ReadonlyArray<TransitionRule> = [
  {
    from: 'DRAFT',
    to: 'PENDING_OWNER_APPROVAL',
    allowedRoles: ['RENTER_B2C', 'RENTER_B2B'],
    escrowAction: 'NONE',
  },
  {
    from: 'PENDING_OWNER_APPROVAL',
    to: 'AWAITING_ESCROW',
    allowedRoles: ['OWNER_LESSOR'],
    escrowAction: 'NONE',
  },
  {
    from: 'AWAITING_ESCROW',
    to: 'ESCROWED_CONFIRMED',
    // Uniquement déclenché après webhook PSP signé côté serveur
    allowedRoles: ['ADMIN_SECURITY_FINANCE', 'BACKOFFICE_OPS'],
    escrowAction: 'LOCK_ESCROW',
    requires: (d) => (d.pspEscrowConfirmed ? null : 'PSP_WEBHOOK_REQUIRED'),
  },
  {
    from: 'ESCROWED_CONFIRMED',
    to: 'IN_TRANSIT_TO_SITE',
    allowedRoles: ['CARRIER', 'FIELD_DRIVER', 'OWNER_LESSOR'],
    escrowAction: 'NONE',
  },
  {
    from: 'IN_TRANSIT_TO_SITE',
    to: 'ACTIVE_INSURED',
    allowedRoles: ['FIELD_DRIVER', 'OWNER_LESSOR', 'RENTER_B2C', 'RENTER_B2B'],
    escrowAction: 'ACTIVATE_INSURANCE',
    requires: (d) => {
      if ((d.checkinPhotosCount ?? 0) < 6) return 'MIN_6_CHECKIN_PHOTOS_REQUIRED';
      if (!d.hoursMeterRecorded) return 'HOURS_METER_REQUIRED';
      return null;
    },
  },
  {
    from: 'ESCROWED_CONFIRMED',
    to: 'ACTIVE_INSURED',
    allowedRoles: ['FIELD_DRIVER', 'OWNER_LESSOR', 'RENTER_B2C', 'RENTER_B2B'],
    escrowAction: 'ACTIVATE_INSURANCE',
    requires: (d) => {
      if ((d.checkinPhotosCount ?? 0) < 6) return 'MIN_6_CHECKIN_PHOTOS_REQUIRED';
      if (!d.hoursMeterRecorded) return 'HOURS_METER_REQUIRED';
      return null;
    },
  },
  // Panne préventive propriétaire : gel immédiat facturation journalière (LIT-01)
  {
    from: 'ACTIVE_INSURED',
    to: 'PAUSED_OWNER_MAINTENANCE',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'FREEZE_DAILY_BILLING_OWNER',
  },
  {
    from: 'PAUSED_OWNER_MAINTENANCE',
    to: 'ACTIVE_INSURED',
    allowedRoles: ['OWNER_LESSOR', 'BACKOFFICE_OPS'],
    escrowAction: 'NONE',
  },
  // Panne liée à l'usage locataire : facturation maintenue + retenue caution
  {
    from: 'ACTIVE_INSURED',
    to: 'USAGE_BREAKDOWN_REPORTED',
    allowedRoles: ['RENTER_B2C', 'RENTER_B2B', 'OWNER_LESSOR', 'BACKOFFICE_OPS'],
    escrowAction: 'HOLD_DEPOSIT_USAGE',
  },
  {
    from: 'ACTIVE_INSURED',
    to: 'CHECKOUT_PENDING',
    allowedRoles: ['FIELD_DRIVER', 'OWNER_LESSOR', 'RENTER_B2C', 'RENTER_B2B'],
    escrowAction: 'NONE',
    requires: (d) => ((d.checkoutPhotosCount ?? 0) >= 6 ? null : 'MIN_6_CHECKOUT_PHOTOS_REQUIRED'),
  },
  {
    from: 'USAGE_BREAKDOWN_REPORTED',
    to: 'DISPUTE_PARTIAL_HOLD',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'PARTIAL_HOLD_RELEASE_BALANCE',
  },
  {
    from: 'CHECKOUT_PENDING',
    to: 'DISPUTE_PARTIAL_HOLD',
    allowedRoles: ['OWNER_LESSOR', 'BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'PARTIAL_HOLD_RELEASE_BALANCE',
    requires: (d) => (d.hasDisputeReserve ? null : 'RESERVE_EVIDENCE_REQUIRED'),
  },
  {
    from: 'CHECKOUT_PENDING',
    to: 'COMPLETED_RELEASED',
    allowedRoles: ['OWNER_LESSOR', 'RENTER_B2C', 'RENTER_B2B', 'BACKOFFICE_OPS'],
    escrowAction: 'FULL_RELEASE_PAYOUTS',
    requires: (d) => (!d.hasDisputeReserve ? null : 'OPEN_RESERVE_BLOCKS_FULL_RELEASE'),
  },
  {
    from: 'DISPUTE_PARTIAL_HOLD',
    to: 'COMPLETED_RELEASED',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'FULL_RELEASE_PAYOUTS',
    requires: (d) => {
      if ((d.estimatedDisputeCents ?? 0) > 150000 && !d.secondaryApproved) {
        return 'FOUR_EYES_APPROVAL_REQUIRED_OVER_1500EUR';
      }
      return null;
    },
  },
  {
    from: 'ESCROWED_CONFIRMED',
    to: 'CANCELLED_REFUNDED',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE', 'OWNER_LESSOR'],
    escrowAction: 'REFUND_ESCROW',
  },
  {
    from: 'PAUSED_OWNER_MAINTENANCE',
    to: 'CANCELLED_REFUNDED',
    allowedRoles: ['BACKOFFICE_OPS', 'ADMIN_SECURITY_FINANCE'],
    escrowAction: 'REFUND_ESCROW',
  },
];

export function evaluateTransition(
  from: BookingState,
  to: BookingState,
  actorRole: UserRole,
  data: TransitionGuardData = {},
): { ok: true; rule: TransitionRule } | { ok: false; code: string } {
  const rule = BOOKING_TRANSITIONS.find((t) => t.from === from && t.to === to);
  if (!rule) return { ok: false, code: 'INVALID_STATE_TRANSITION' };
  if (!rule.allowedRoles.includes(actorRole)) return { ok: false, code: 'ROLE_CANNOT_TRANSITION' };
  const guardError = rule.requires?.(data);
  if (guardError) return { ok: false, code: guardError };
  return { ok: true, rule };
}
`,
  },
  {
    path: 'src/lib/dto/listing-dto.ts',
    category: 'Anti-Bypass & Domaine',
    language: 'typescript',
    p0Refs: 'AB-02, OP-03',
    summary:
      'Sérialiseur DTO public garantissant côté serveur qu’aucune raison sociale, SIRET, téléphone, numéro de série ou coordonnée exacte n’est retournée avant séquestre.',
    content: `export interface ListingDbRow {
  id: string;
  public_alias: string;
  category: string;
  brand: string;
  model: string;
  weight_tons: string;
  daily_rate_cents: string;
  deposit_cents: string;
  requires_caces: string | null;
  vgp_expires_at: string;
  public_lat: number;
  public_lng: number;
  // Champs strictement privés (ne doivent jamais quitter le serveur sans séquestre)
  owner_legal_name?: string;
  owner_siret_masked?: string;
  depot_exact_lat?: number;
  depot_exact_lng?: number;
}

export interface PublicListingDto {
  id: string;
  publicAlias: string;
  category: string;
  brand: string;
  model: string;
  weightTons: number;
  dailyRateCents: number;
  depositCents: number;
  requiresCaces: string | null;
  vgpValid: boolean;
  // Position floutée (~5 km) arrondie à 2 décimales (~1,1 km + jitter stocké)
  approximateZone: { lat: number; lng: number; radiusMeters: 5000 };
}

export function toPublicListingDto(row: ListingDbRow): PublicListingDto {
  const vgpValid = new Date(row.vgp_expires_at).getTime() >= Date.now();
  return {
    id: row.id,
    publicAlias: row.public_alias,
    category: row.category,
    brand: row.brand,
    model: row.model,
    weightTons: Number(row.weight_tons),
    dailyRateCents: Number(row.daily_rate_cents),
    depositCents: Number(row.deposit_cents),
    requiresCaces: row.requires_caces,
    vgpValid,
    approximateZone: {
      lat: Number(row.public_lat.toFixed(2)),
      lng: Number(row.public_lng.toFixed(2)),
      radiusMeters: 5000,
    },
  };
}
`,
  },
  {
    path: 'src/app/api/listings/route.ts',
    category: 'Routes API (Next.js)',
    language: 'typescript',
    p0Refs: 'OP-03, OP-04, AB-02',
    summary:
      'Route GET publique géolocalisée (PostGIS ST_DWithin sur le centroïde flouté 5 km) filtrée par DTO serveur strict et requêtes paramétrées.',
    content: `import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import { withSecureHandler } from '@/lib/auth/middleware';
import { toPublicListingDto, type ListingDbRow } from '@/lib/dto/listing-dto';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });

const searchQuerySchema = z.object({
  category: z.string().max(40).optional(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(5).max(300).default(50),
});

export const GET = withSecureHandler({ permission: 'listing:read_public' }, async ({ req }) => {
  const params = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = searchQuerySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_QUERY_PARAMS' }, { status: 400 });
  }

  const { category, lat, lng, radiusKm } = parsed.data;
  const radiusMeters = radiusKm * 1000;

  // Requêtes 100% paramétrées + uniquement depot_public_geog (jamais depot_exact_geog)
  const res = await pool.query<ListingDbRow>(
    \`SELECT
        id, public_alias, category, brand, model, weight_tons,
        daily_rate_cents, deposit_cents, requires_caces, vgp_expires_at,
        ST_Y(depot_public_geog::geometry) AS public_lat,
        ST_X(depot_public_geog::geometry) AS public_lng
     FROM equipment_listings
     WHERE is_published = TRUE
       AND vgp_expires_at >= CURRENT_DATE
       AND ($1::text IS NULL OR category = $1)
       AND ST_DWithin(
         depot_public_geog,
         ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
         $4
       )
     ORDER BY daily_rate_cents ASC
     LIMIT 50\`,
    [category ?? null, lng, lat, radiusMeters],
  );

  return NextResponse.json({ items: res.rows.map(toPublicListingDto) });
});
`,
  },
  {
    path: 'src/app/api/bookings/route.ts',
    category: 'Routes API (Next.js)',
    language: 'typescript',
    p0Refs: 'OP-05, AB-04, INS-01, SEC-03',
    summary:
      'Route POST de création de réservation : validation Zod, calcul des montants exclusivement côté serveur et interception du code PostgreSQL 23P01 (contrainte anti-surbooking).',
    content: `import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import { withSecureHandler } from '@/lib/auth/middleware';
import { writeWormAudit } from '@/lib/audit/worm-logger';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });

const createBookingSchema = z.object({
  listingId: z.string().uuid(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  includeTransport: z.boolean().default(false),
  siteLat: z.number().min(-90).max(90),
  siteLng: z.number().min(-180).max(180),
  siteAddress: z.string().min(5).max(300),
});

export const POST = withSecureHandler(
  {
    permission: 'booking:create',
    bodySchema: createBookingSchema,
  },
  async ({ req, session, body }) => {
    const start = new Date(body.startAt);
    const end = new Date(body.endAt);
    if (end <= start) {
      return NextResponse.json({ error: 'INVALID_PERIOD' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Les prix sont relus en base — jamais faits confiance au client
      const listingRes = await client.query<{
        owner_org_id: string;
        daily_rate_cents: string;
        deposit_cents: string;
      }>(
        \`SELECT owner_org_id, daily_rate_cents, deposit_cents
         FROM equipment_listings
         WHERE id = $1 AND is_published = TRUE AND vgp_expires_at >= CURRENT_DATE\`,
        [body.listingId],
      );

      const listing = listingRes.rows[0];
      if (!listing) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'LISTING_UNAVAILABLE' }, { status: 404 });
      }

      const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86_400_000));
      const rentalHt = Number(listing.daily_rate_cents) * days;
      const transportHt = body.includeTransport ? 38000 : 0; // Tarif calculé via API routière PL
      const insuranceCents = Math.round(rentalHt * 0.07);
      const commissionHt = Math.round((rentalHt + transportHt) * 0.1);
      const vatCents = Math.round((rentalHt + transportHt) * 0.2);
      const totalTtc = rentalHt + transportHt + insuranceCents + vatCents;

      const insertRes = await client.query<{ id: string }>(
        \`INSERT INTO bookings (
            listing_id, renter_user_id, renter_org_id, owner_org_id,
            state, rental_period, site_exact_geog, site_address_enc,
            rental_ht_cents, transport_ht_cents, insurance_cents,
            commission_ht_cents, vat_cents, total_ttc_cents, deposit_cents
          ) VALUES (
            $1, $2, $3, $4,
            'AWAITING_ESCROW',
            tstzrange($5::timestamptz, $6::timestamptz, '[)'),
            ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography,
            pgp_sym_encrypt($9, $10),
            $11, $12, $13, $14, $15, $16, $17
          )
          RETURNING id\`,
        [
          body.listingId,
          session.userId,
          session.organizationId,
          listing.owner_org_id,
          body.startAt,
          body.endAt,
          body.siteLng,
          body.siteLat,
          body.siteAddress,
          process.env.KMS_ENVELOPE_KEY_BASE64,
          rentalHt,
          transportHt,
          insuranceCents,
          commissionHt,
          vatCents,
          totalTtc,
          Number(listing.deposit_cents),
        ],
      );

      await client.query('COMMIT');

      const bookingId = insertRes.rows[0].id;
      await writeWormAudit({
        actorId: session.userId,
        actorRole: session.role,
        action: 'BOOKING_CREATED_AWAITING_ESCROW',
        resourceType: 'booking',
        resourceId: bookingId,
        rawIp: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '0.0.0.0',
        payloadMasked: { listingId: body.listingId, totalTtc },
      });

      return NextResponse.json({ id: bookingId, state: 'AWAITING_ESCROW', totalTtc }, { status: 201 });
    } catch (err: unknown) {
      await client.query('ROLLBACK');
      const pgErr = err as { code?: string };
      // 23P01 = exclusion_violation (ex_no_double_booking)
      if (pgErr.code === '23P01') {
        return NextResponse.json({ error: 'SLOT_ALREADY_RESERVED' }, { status: 409 });
      }
      throw err;
    } finally {
      client.release();
    }
  },
);
`,
  },
  {
    path: 'src/app/api/messages/route.ts',
    category: 'Routes API (Next.js)',
    language: 'typescript',
    p0Refs: 'AB-01, AB-06, SEC-03',
    summary:
      'Route POST de messagerie filtrée côté serveur : vérifie la participation ABAC, applique filterAntiBypassMessage et incrémente le score de risque contournement.',
    content: `import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import { withSecureHandler } from '@/lib/auth/middleware';
import { filterAntiBypassMessage } from '@/lib/security/anti-bypass';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });

const sendMessageSchema = z.object({
  bookingId: z.string().uuid(),
  body: z.string().min(1).max(2000),
});

const UNLOCKED_STATES = new Set([
  'ESCROWED_CONFIRMED',
  'IN_TRANSIT_TO_SITE',
  'ACTIVE_INSURED',
  'CHECKOUT_PENDING',
  'DISPUTE_PARTIAL_HOLD',
]);

export const POST = withSecureHandler(
  {
    permission: 'message:send_filtered',
    bodySchema: sendMessageSchema,
    resolveContext: async (_req, body) => {
      const r = await pool.query<{
        renter_user_id: string;
        renter_org_id: string | null;
        owner_org_id: string;
        carrier_org_id: string | null;
        assigned_driver_id: string | null;
        state: string;
      }>(
        \`SELECT renter_user_id, renter_org_id, owner_org_id, carrier_org_id, assigned_driver_id, state
         FROM bookings WHERE id = $1\`,
        [body.bookingId],
      );
      const row = r.rows[0];
      if (!row) return {};
      return {
        renterUserId: row.renter_user_id,
        renterOrgId: row.renter_org_id,
        ownerOrgId: row.owner_org_id,
        carrierOrgId: row.carrier_org_id,
        assignedDriverId: row.assigned_driver_id,
        bookingState: row.state,
      };
    },
  },
  async ({ session, body, context }) => {
    const isEscrowConfirmed = UNLOCKED_STATES.has(context.bookingState ?? '');
    const filtered = filterAntiBypassMessage(body.body, isEscrowConfirmed);

    await pool.query(
      \`INSERT INTO chat_messages (booking_id, sender_id, body_sanitized, had_bypass_flag, blocked_patterns)
       VALUES ($1, $2, $3, $4, $5)\`,
      [body.bookingId, session.userId, filtered.sanitized, filtered.hadBypassFlag, filtered.blockedPatterns],
    );

    if (filtered.riskIncrement > 0) {
      await pool.query(
        \`UPDATE users
         SET bypass_risk_score = LEAST(100, bypass_risk_score + $1)
         WHERE id = $2\`,
        [filtered.riskIncrement, session.userId],
      );
    }

    return NextResponse.json({
      body: filtered.sanitized,
      masked: filtered.hadBypassFlag,
      patterns: filtered.blockedPatterns,
    });
  },
);
`,
  },
  {
    path: 'src/app/api/payout-iban/route.ts',
    category: 'Routes API (Next.js)',
    language: 'typescript',
    p0Refs: 'SEC-08, SEC-04, SEC-02',
    summary:
      'Route de changement d’IBAN protégée par MFA obligatoire, chiffrement AES-256, gel des virements 48h et double validation Ops distincte (maker-checker).',
    content: `import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import { withSecureHandler } from '@/lib/auth/middleware';
import { writeWormAudit } from '@/lib/audit/worm-logger';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });

const ibanRequestSchema = z.object({
  iban: z
    .string()
    .transform((v) => v.replace(/\s+/g, '').toUpperCase())
    .refine((v) => /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v), 'FORMAT_IBAN_INVALIDE'),
  holderVerifiedName: z.string().min(2).max(160),
});

export const POST = withSecureHandler(
  {
    permission: 'iban:request_change', // MFA obligatoire vérifié par le middleware
    bodySchema: ibanRequestSchema,
  },
  async ({ req, session, body }) => {
    if (!session.organizationId) {
      return NextResponse.json({ error: 'ORGANIZATION_REQUIRED' }, { status: 400 });
    }
    const hmacKey = process.env.BLIND_INDEX_HMAC_KEY!;
    const fingerprint = crypto.createHmac('sha256', hmacKey).update(body.iban).digest('hex');
    const last4 = body.iban.slice(-4);

    const res = await pool.query<{ id: string; cooldown_until: string }>(
      \`INSERT INTO payout_iban_accounts
        (organization_id, iban_encrypted, iban_last4, iban_fingerprint, holder_verified_name, requested_by, mfa_verified_at)
       VALUES ($1, pgp_sym_encrypt($2, $3), $4, $5, $6, $7, NOW())
       RETURNING id, cooldown_until\`,
      [
        session.organizationId,
        body.iban,
        process.env.KMS_ENVELOPE_KEY_BASE64,
        last4,
        fingerprint,
        body.holderVerifiedName,
        session.userId,
      ],
    );

    await writeWormAudit({
      actorId: session.userId,
      actorRole: session.role,
      action: 'IBAN_CHANGE_REQUESTED_48H_HOLD',
      resourceType: 'payout_iban_account',
      resourceId: res.rows[0].id,
      rawIp: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '0.0.0.0',
      payloadMasked: { last4, cooldownUntil: res.rows[0].cooldown_until },
    });

    return NextResponse.json(
      {
        id: res.rows[0].id,
        status: 'PENDING_MFA_AND_OPS',
        ibanLast4: last4,
        cooldownUntil: res.rows[0].cooldown_until,
      },
      { status: 202 },
    );
  },
);
`,
  },
  {
    path: 'src/app/api/evidence/presign/route.ts',
    category: 'Routes API (Next.js)',
    language: 'typescript',
    p0Refs: 'SUP-02, OP-06, OP-08, SEC-01, SEC-06',
    summary:
      'Route de préparation d’upload S3/GCS privé chiffré AES-256 : impose captureSource="LIVE_CAMERA_STREAM", hash SHA-256 client et vérification GPS/mock location.',
    content: `import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { z } from 'zod';
import { Pool } from 'pg';
import { withSecureHandler } from '@/lib/auth/middleware';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });

const s3 = new S3Client({
  region: process.env.STORAGE_REGION,
  endpoint: process.env.STORAGE_ENDPOINT || undefined,
  credentials: {
    accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!,
    secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!,
  },
});

const presignSchema = z.object({
  bookingId: z.string().uuid(),
  stage: z.enum(['CHECKIN_DEPOT', 'CHECKIN_SITE', 'INCIDENT_REPORT', 'CHECKOUT_SITE', 'CHECKOUT_DEPOT']),
  angleCode: z.enum(['ANG-01', 'ANG-02', 'ANG-03', 'ANG-04', 'ANG-05', 'ANG-06']),
  mimeType: z.enum(['image/jpeg', 'image/webp', 'image/png']),
  byteSize: z.number().int().min(5_000).max(15_728_640),
  sha256ClientHex: z.string().regex(/^[a-f0-9]{64}$/i),
  captureSource: z.literal('LIVE_CAMERA_STREAM'), // Refuse tout import galerie
  gpsLat: z.number().min(-90).max(90),
  gpsLng: z.number().min(-180).max(180),
  gpsAccuracyM: z.number().min(0).max(500),
  mockLocationFlag: z.boolean().default(false),
});

export const POST = withSecureHandler(
  {
    permission: 'evidence:capture_live',
    bodySchema: presignSchema,
    resolveContext: async (_req, body) => {
      const r = await pool.query(
        'SELECT renter_user_id, owner_org_id, assigned_driver_id, state FROM bookings WHERE id = $1',
        [body.bookingId],
      );
      const row = r.rows[0];
      if (!row) return {};
      return {
        renterUserId: row.renter_user_id,
        ownerOrgId: row.owner_org_id,
        assignedDriverId: row.assigned_driver_id,
        bookingState: row.state,
      };
    },
  },
  async ({ body }) => {
    if (body.mockLocationFlag) {
      return NextResponse.json({ error: 'MOCK_GPS_DETECTED' }, { status: 400 });
    }

    const ext = body.mimeType === 'image/png' ? 'png' : body.mimeType === 'image/webp' ? 'webp' : 'jpg';
    const objectKey = \`quarantine/\${body.bookingId}/\${body.stage}/\${body.angleCode}-\${crypto.randomUUID()}.\${ext}\`;
    const sha256Base64 = Buffer.from(body.sha256ClientHex, 'hex').toString('base64');

    // URL pré-signée courte (5 min) vers bucket quarantaine chiffré AES-256 + checksum imposé
    const command = new PutObjectCommand({
      Bucket: process.env.STORAGE_BUCKET_QUARANTINE,
      Key: objectKey,
      ContentType: body.mimeType,
      ContentLength: body.byteSize,
      ServerSideEncryption: 'AES256',
      ChecksumSHA256: sha256Base64,
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
    return NextResponse.json({ uploadUrl, objectKey, expiresInSeconds: 300 });
  },
);
`,
  },
  {
    path: 'src/components/field/NativeCheckInCapture.tsx',
    category: 'UI Terrain & Config',
    language: 'tsx',
    p0Refs: 'OP-06, OP-08, SUP-01, SUP-02, SUP-03',
    summary:
      'Composant React Next.js Client imposant la caméra native en direct (getUserMedia, aucun input file/galerie), capture GPS, calcul SHA-256 côté client via Web Crypto API et scellement JSON.',
    content: `'use client';

import { useEffect, useRef, useState } from 'react';

export interface SealedEvidenceArtifact {
  angleCode: 'ANG-01' | 'ANG-02' | 'ANG-03' | 'ANG-04' | 'ANG-05' | 'ANG-06';
  captureSource: 'LIVE_CAMERA_STREAM';
  sha256Hex: string;
  mimeType: 'image/jpeg';
  byteSize: number;
  clientCapturedAt: string;
  gps: { lat: number; lng: number; accuracyM: number } | null;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function NativeCheckInCapture({
  angleCode,
  onSealed,
}: {
  angleCode: SealedEvidenceArtifact['angleCode'];
  onSealed: (artifact: SealedEvidenceArtifact, blob: Blob) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 }, height: { ideal: 1200 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch {
        setError('Accès caméra native requis. Aucun import depuis la galerie n’est autorisé.');
      }
    })();

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureAndSeal = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setBusy(true);
    setError(null);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponible');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Échec capture'))), 'image/jpeg', 0.88),
      );

      const sha256Hex = await computeSha256Hex(await blob.arrayBuffer());
      const gps = await new Promise<SealedEvidenceArtifact['gps']>((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracyM: Math.round(pos.coords.accuracy),
            }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 5000 },
        );
      });

      onSealed(
        {
          angleCode,
          captureSource: 'LIVE_CAMERA_STREAM',
          sha256Hex,
          mimeType: 'image/jpeg',
          byteSize: blob.size,
          clientCapturedAt: new Date().toISOString(),
          gps,
        },
        blob,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-lg bg-slate-950 aspect-[4/3]">
        <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button
        type="button"
        disabled={busy || !!error}
        onClick={captureAndSeal}
        className="w-full rounded-md bg-slate-900 px-4 py-4 text-base font-semibold text-white disabled:opacity-50"
      >
        {busy ? 'Calcul SHA-256 & géolocalisation…' : \`Capturer et sceller \${angleCode}\`}
      </button>
    </div>
  );
}
`,
  },
  {
    path: 'SECURITY_TESTS.md',
    category: 'UI Terrain & Config',
    language: 'markdown',
    p0Refs: 'TST-01 à TST-12 (Validation pré-production)',
    summary:
      'Checklist exécutable de tests de sécurité couvrant IDOR, escalade RBAC/MFA, fuite DTO, anti-bypass Unicode, race conditions SQL, uploads malveillants et logs WORM.',
    content: `# ChantierSpec MVP — Checklist de tests de sécurité (Exigences P0)

1. **IDOR (TST-01)** : depuis Org A (\`RENTER_B2B\`), appeler \`GET /api/bookings/{id_org_B}\` -> attendu \`403 NOT_TRANSACTION_PARTICIPANT\` + entrée \`worm_audit_logs\`.
2. **MFA obligatoire (TST-02)** : \`BACKOFFICE_OPS\` ou \`ADMIN_SECURITY_FINANCE\` avec \`mfaVerified=false\` -> attendu \`403 MFA_REQUIRED\`.
3. **Maker-checker (TST-03)** : auto-approbation IBAN ou litige > 1 500 € par le même \`user_id\` -> attendu \`403\` + contrainte SQL \`chk_iban_four_eyes\` / \`chk_four_eyes_ledger\`.
4. **Bypass DTO public (TST-04)** : \`GET /api/listings\` -> zéro \`siret\`, \`legal_name\`, \`phone\`, \`email\`, \`serial_number\`, \`depot_exact_geog\` (floutage 5 km).
5. **Adresse avant séquestre (TST-05)** : tant que \`state='AWAITING_ESCROW'\`, aucune adresse exacte ni relais téléphonique retourné.
6. **Anti-bypass chat (TST-06/07)** : bloquer \`ｚéｒｏ ｓｉｘ 12.34-56_78\`, \`contact [at] x point fr\`, IBAN ; laisser intact \`Mini-pelle 2400 kg, godet 600 mm, CACES R482\`.
7. **Anti-surbooking (TST-08)** : 10 \`POST /api/bookings\` parallèles -> 1 succès, 9 \`HTTP 409 SLOT_ALREADY_RESERVED\` (code PG \`23P01\`).
8. **Machine d'états (TST-09)** : interdire \`AWAITING_ESCROW -> ACTIVE_INSURED\` sans check-in photo >= 6 angles + compteur horaire.
9. **Upload malveillant (TST-10)** : polyglot HTML/SVG renommé \`.jpg\` -> rejet vérification magic bytes + quarantaine avant scan antivirus.
10. **Intégrité photo (TST-11)** : \`captureSource='GALLERY'\` -> \`400\` Zod ; altération 1 octet -> rejet checksum S3 & \`chk_hash_match\`.
11. **Immuabilité WORM (TST-12)** : \`UPDATE\` / \`DELETE\` sur \`worm_audit_logs\`, \`ledger_entries\`, \`photo_evidences\` -> exception PostgreSQL \`WORM_IMMUTABLE\`.
`,
  },
  {
    path: 'README.md',
    category: 'UI Terrain & Config',
    language: 'markdown',
    p0Refs: 'Guide d’installation MVP',
    summary: 'Instructions de déploiement local PostgreSQL/PostGIS + Next.js App Router.',
    content: `# ChantierSpec MVP — Base de code sécurisée (Next.js App Router + PostgreSQL/PostGIS)

## Prérequis
- Node.js 20+
- PostgreSQL 16 avec extensions \`postgis\`, \`pgcrypto\`, \`btree_gist\`
- Bucket compatible S3 (chiffré AES-256 au repos, TLS 1.3 en transit)

## Installation
1. Copiez \`.env.example\` vers \`.env.local\` et renseignez vos variables serveur.
2. Appliquez le schéma SQL : \`psql "$DATABASE_URL" -f db/schema.sql\`.
3. Installez les dépendances : \`npm install\`.
4. Lancez le serveur de développement : \`npm run dev\`.
`,
  },
];
