export interface SecurityTestCase {
  id: string;
  categorie:
    | 'IDOR & RBAC'
    | 'Bypass DTO'
    | 'Anti-Bypass Chat'
    | 'Concurrence & Séquestre'
    | 'Upload & Caméra'
    | 'IBAN & Audit WORM';
  titre: string;
  procedure: string;
  resultatAttendu: string;
  priorite: 'Critique' | 'Haute';
}

export const SECURITY_TEST_CASES: SecurityTestCase[] = [
  {
    id: 'TST-01',
    categorie: 'IDOR & RBAC',
    titre: 'Lecture d’une réservation appartenant à un autre locataire',
    procedure:
      'Connecté en RENTER_B2B (Org A), appeler GET /api/bookings/{id_org_B} et GET /api/evidence/presign pour un dossier étranger.',
    resultatAttendu:
      'HTTP 403 NOT_TRANSACTION_PARTICIPANT + entrée écrite dans worm_audit_logs (aucune fuite de métadonnées).',
    priorite: 'Critique',
  },
  {
    id: 'TST-02',
    categorie: 'IDOR & RBAC',
    titre: 'Escalade de rôle Back-Office sans MFA actif',
    procedure:
      'Soumettre un jeton BACKOFFICE_OPS ou ADMIN_SECURITY_FINANCE avec mfaVerified=false sur POST /api/payout-iban ou POST /api/bookings/{id}/hold.',
    resultatAttendu:
      'HTTP 403 MFA_REQUIRED et contrainte SQL chk_mfa_critical_roles active côté base.',
    priorite: 'Critique',
  },
  {
    id: 'TST-03',
    categorie: 'IDOR & RBAC',
    titre: 'Auto-approbation maker-checker (changement IBAN / litige > 1 500 €)',
    procedure:
      'Le même user_id crée puis tente d’approuver une modification d’IBAN ou un décaissement de litige de 2 000 €.',
    resultatAttendu:
      'HTTP 403 FOUR_EYES_SELF_APPROVAL_FORBIDDEN et rejet SQL par chk_iban_four_eyes / chk_four_eyes_ledger.',
    priorite: 'Critique',
  },
  {
    id: 'TST-04',
    categorie: 'Bypass DTO',
    titre: 'Inspection JSON des réponses publiques /api/listings',
    procedure:
      'Appeler GET /api/listings en VISITOR_PUBLIC et inspecter les clés JSON brutes et coordonnées GPS.',
    resultatAttendu:
      'Absence totale de legal_name, siret, phone, email, serial_number et depot_exact_geog ; centroïde flouté dans un rayon de ~5 km.',
    priorite: 'Critique',
  },
  {
    id: 'TST-05',
    categorie: 'Bypass DTO',
    titre: 'Accès à l’adresse chantier avant paiement du séquestre',
    procedure:
      'En RENTER_B2B sur une réservation en statut AWAITING_ESCROW, demander les détails complets de livraison.',
    resultatAttendu:
      'Adresse exacte et numéro relais masqués tant que le webhook PSP signé n’a pas basculé l’état vers ESCROWED_CONFIRMED.',
    priorite: 'Critique',
  },
  {
    id: 'TST-06',
    categorie: 'Anti-Bypass Chat',
    titre: 'Obfuscation Unicode, homoglyphes et chiffres en lettres',
    procedure:
      'Envoyer "ｚéｒｏ ｓｉｘ 12.34-56_78", "contact [at] btploc point fr" et "FR76 3000 6000 0112 3456 7890 189" avant séquestre.',
    resultatAttendu:
      'Normalisation NFKC + suppression séparateurs → 100% masqués en [COORDONNÉE MASQUÉE], flag had_bypass_flag=true.',
    priorite: 'Critique',
  },
  {
    id: 'TST-07',
    categorie: 'Anti-Bypass Chat',
    titre: 'Non-blocage des termes techniques BTP légitimes',
    procedure:
      'Envoyer "Mini-pelle 2400 kg, godet 600 mm, CACES R482, bras 3500 mm, dispo mardi ?".',
    resultatAttendu:
      'Message livré intact sans alerte ni incrément de bypass_risk_score.',
    priorite: 'Haute',
  },
  {
    id: 'TST-08',
    categorie: 'Concurrence & Séquestre',
    titre: 'Double réservation simultanée (race condition)',
    procedure:
      'Lancer 10 requêtes POST /api/bookings parallèles sur le même listing_id et la même plage tstzrange.',
    resultatAttendu:
      '1 seule transaction validée ; les 9 autres échouent sur ex_no_double_booking (HTTP 409 CONFLICT).',
    priorite: 'Critique',
  },
  {
    id: 'TST-09',
    categorie: 'Concurrence & Séquestre',
    titre: 'Transition illégale de la machine d’états séquestre',
    procedure:
      'Tenter de passer directement AWAITING_ESCROW → ACTIVE_INSURED sans check-in photo scellé, ou COMPLETED_RELEASED depuis DISPUTE_PARTIAL_HOLD par un locataire.',
    resultatAttendu:
      'Rejet immédiat INVALID_STATE_TRANSITION sans aucune écriture dans ledger_entries.',
    priorite: 'Critique',
  },
  {
    id: 'TST-10',
    categorie: 'Upload & Caméra',
    titre: 'Upload malveillant déguisé (polyglot / script / faux MIME)',
    procedure:
      'Envoyer un fichier HTML/SVG ou exécutable renommé .jpg avec Content-Type: image/jpeg vers la route de preuve.',
    resultatAttendu:
      'Rejet sur vérification des magic bytes (FF D8 FF / 89 50 4E 47 / RIFF WEBP) ; stockage quarantaine isolé avant scan antivirus.',
    priorite: 'Critique',
  },
  {
    id: 'TST-11',
    categorie: 'Upload & Caméra',
    titre: 'Tentative de falsification SHA-256 ou import galerie',
    procedure:
      'Modifier 1 octet de l’image après calcul client SHA-256 ou envoyer capture_source="GALLERY" sur l’endpoint /api/evidence/presign.',
    resultatAttendu:
      'Rejet HTTP 400 (Zod enum capture_source) et rejet SQL chk_hash_match si sha256_client_hex ≠ sha256_server_hex.',
    priorite: 'Critique',
  },
  {
    id: 'TST-12',
    categorie: 'IBAN & Audit WORM',
    titre: 'Tentative de modification ou suppression des logs WORM',
    procedure:
      'Exécuter UPDATE worm_audit_logs SET action=... et DELETE FROM ledger_entries en base applicative.',
    resultatAttendu:
      'Exception PostgreSQL WORM_IMMUTABLE déclenchée par trigger avant écriture.',
    priorite: 'Critique',
  },
];
