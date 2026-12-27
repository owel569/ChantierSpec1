export type ViewId =
  | 'matrix'
  | 'flows'
  | 'antibypass'
  | 'risks'
  | 'field'
  | 'security'
  | 'mvp';

export type PriorityLevel = 'P0' | 'P1' | 'P2';

export type PhaseRelease = 'MVP' | 'V1' | 'V2';

export type SpecStatus =
  | 'À valider'
  | 'Spécifié'
  | 'En développement'
  | 'Validé'
  | 'Différé';

export type SpecAxis =
  | 'Flux opérationnels'
  | 'Anti-bypass & Séquestre'
  | 'Risques, Pannes & Litiges'
  | 'Assurance intégrée'
  | 'Support terrain & Vérification'
  | 'Sécurité, RBAC & RGPD';

export type SpecDomain =
  | 'Frontend Web'
  | 'Mobile / PWA Terrain'
  | 'Backend API'
  | 'Paiement / PSP'
  | 'Infra / Sécurité'
  | 'Data / Conformité'
  | 'Back-Office Ops';

export interface SpecRequirement {
  id: string;
  axe: SpecAxis;
  module: string;
  titre: string;
  description: string;
  acteurs: string;
  priorite: PriorityLevel;
  phase: PhaseRelease;
  statut: SpecStatus;
  domaine: SpecDomain;
  regleMetier: string;
  criteresAcceptation: string;
  composantsTechniques: string;
  dependances: string;
  risqueCouvert: string;
  effortEstime: 'S' | 'M' | 'L' | 'XL';
  kpiCible: string;
  notes?: string;
}

export interface OperationalFlowStep {
  ordre: number;
  code: string;
  etape: string;
  acteurPrincipal: string;
  acteursSecondaires: string;
  declencheur: string;
  actionsSysteme: string;
  donneesCollectees: string;
  controlesSecurite: string;
  sortieEtat: string;
  casErreurFallback: string;
  slaCible: string;
}

export interface AntiBypassRule {
  id: string;
  canal: string;
  vecteurContournement: string;
  mecanismeDetection: string;
  actionAutomatique: string;
  sanctionProgressive: string;
  impactUx: string;
  fauxPositifMitigation: string;
  priorite: PriorityLevel;
}

export interface EscrowMilestone {
  id: string;
  phase: string;
  moment: string;
  fluxFinancier: string;
  statutFonds: string;
  conditionDeclenchement: string;
  repartition: string;
  securiteAudit: string;
}

export interface BreakdownProtocolRow {
  id: string;
  typeIncident: string;
  categorie: 'Préventif propriétaire' | 'Utilisation locataire' | 'Transporteur' | 'Force majeure';
  indicateursPreuves: string;
  responsableFinancier: string;
  impactSequestre: string;
  roleAssurance: string;
  slaIntervention: string;
  resolutionType: string;
}

export interface InsuranceCoverageItem {
  id: string;
  garantie: string;
  declenchement: string;
  plafondType: string;
  franchiseStandard: string;
  exclusionsPrincipales: string;
  piecesJustificatives: string;
  activationMode: string;
}

export interface RbacPermissionRow {
  id: string;
  ressource: string;
  action: string;
  perimetre: string;
  visiteur: string;
  locataireB2C: string;
  locataireB2B: string;
  loueur: string;
  chauffeur: string;
  supportTerrain: string;
  moderateurLitiges: string;
  adminDpo: string;
}

export interface SecurityControlRow {
  id: string;
  categorie: 'Chiffrement' | 'Authentification' | 'Infra & Audit' | 'RGPD';
  exigence: string;
  standardReference: string;
  implementationTechnique: string;
  dureeConservationOuRotation: string;
  preuveConformite: string;
  priorite: PriorityLevel;
}

export interface PhotoAngleSpec {
  id: string;
  angle: string;
  zoneCiblee: string;
  elementObligatoire: string;
  resolutionMin: string;
  metadonneesScellees: string;
  usageLitige: string;
}

export interface FieldSupportFeature {
  id: string;
  besoinTerrain: string;
  profilCible: string;
  solutionUx: string;
  modeDegradeHorsLigne: string;
  relaisBackOffice: string;
  mesureSucces: string;
}
