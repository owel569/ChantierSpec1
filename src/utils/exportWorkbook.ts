import * as XLSX from 'xlsx';
import { SpecRequirement } from '../types/specs';
import {
  ANTI_BYPASS_RULES,
  BREAKDOWN_PROTOCOL,
  ESCROW_MILESTONES,
  FIELD_SUPPORT_FEATURES,
  INSURANCE_COVERAGES,
  OPERATIONAL_FLOW_STEPS,
  PHOTO_ANGLE_SPECS,
  RBAC_MATRIX,
  SECURITY_CONTROLS,
} from '../data/domainModules';
import { SPEC_AXES } from '../data/btpSpecs';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = value === undefined || value === null ? '' : String(value);
  const needsQuote = str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r');
  const escaped = str.replace(/"/g, '""');
  return needsQuote ? `"${escaped}"` : escaped;
}

/**
 * Exporte la matrice de spécifications au format CSV compatible Microsoft Excel (UTF-8 avec BOM et séparateur ';').
 */
export function exportSpecsToCsv(specs: SpecRequirement[], suffix = 'complet') {
  const headers = [
    'ID',
    'Axe Prioritaire',
    'Module',
    'Titre',
    'Description',
    'Acteurs',
    'Priorité',
    'Phase',
    'Statut',
    'Domaine Technique',
    'Effort',
    'Règle Métier',
    "Critères d'Acceptation",
    'Composants Techniques',
    'Dépendances',
    'Risque Couvert',
    'KPI Cible',
    'Notes',
  ];

  const rows = specs.map((s) =>
    [
      s.id,
      s.axe,
      s.module,
      s.titre,
      s.description,
      s.acteurs,
      s.priorite,
      s.phase,
      s.statut,
      s.domaine,
      s.effortEstime,
      s.regleMetier,
      s.criteresAcceptation,
      s.composantsTechniques,
      s.dependances,
      s.risqueCouvert,
      s.kpiCible,
      s.notes || '',
    ]
      .map(escapeCsvCell)
      .join(';'),
  );

  const csvContent = `\uFEFF${headers.map(escapeCsvCell).join(';')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `specifications-marketplace-btp-${suffix}-${dateTag}.csv`);
}

function autoFitColumns(rows: Record<string, string | number>[], minW = 14, maxW = 54): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = rows.reduce((acc, row) => {
      const val = row[key] !== undefined ? String(row[key]) : '';
      const firstLineLen = val.split('\n').reduce((m, l) => Math.max(m, l.length), 0);
      return Math.max(acc, firstLineLen);
    }, key.length);
    return { wch: Math.min(maxW, Math.max(minW, Math.ceil(maxLen * 0.92) + 2)) };
  });
}

/**
 * Exporte un classeur Excel multi-onglets (.xlsx) complet prêt pour le dev, le PM et l'audit sécurité.
 */
export function exportFullWorkbookToXlsx(specs: SpecRequirement[]) {
  const wb = XLSX.utils.book_new();

  // 1. Onglet Synthèse
  const summaryRows: Array<Record<string, string | number>> = SPEC_AXES.map((axe) => {
    const subset = specs.filter((s) => s.axe === axe);
    return {
      'Axe Prioritaire': axe,
      'Total Exigences': subset.length,
      'P0 (Critique)': subset.filter((s) => s.priorite === 'P0').length,
      'P1 (Haute)': subset.filter((s) => s.priorite === 'P1').length,
      'P2 (Moyenne)': subset.filter((s) => s.priorite === 'P2').length,
      MVP: subset.filter((s) => s.phase === 'MVP').length,
      V1: subset.filter((s) => s.phase === 'V1').length,
      V2: subset.filter((s) => s.phase === 'V2').length,
      Validées: subset.filter((s) => s.statut === 'Validé').length,
      'À valider': subset.filter((s) => s.statut === 'À valider').length,
    };
  });
  summaryRows.push({
    'Axe Prioritaire': 'TOTAL GÉNÉRAL',
    'Total Exigences': specs.length,
    'P0 (Critique)': specs.filter((s) => s.priorite === 'P0').length,
    'P1 (Haute)': specs.filter((s) => s.priorite === 'P1').length,
    'P2 (Moyenne)': specs.filter((s) => s.priorite === 'P2').length,
    MVP: specs.filter((s) => s.phase === 'MVP').length,
    V1: specs.filter((s) => s.phase === 'V1').length,
    V2: specs.filter((s) => s.phase === 'V2').length,
    Validées: specs.filter((s) => s.statut === 'Validé').length,
    'À valider': specs.filter((s) => s.statut === 'À valider').length,
  });
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = autoFitColumns(summaryRows, 14, 38);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Synthèse');

  // 2. Onglet Master Spécifications
  const specRows = specs.map((s) => ({
    ID: s.id,
    'Axe Prioritaire': s.axe,
    Module: s.module,
    Titre: s.titre,
    Description: s.description,
    Acteurs: s.acteurs,
    Priorité: s.priorite,
    Phase: s.phase,
    Statut: s.statut,
    Domaine: s.domaine,
    Effort: s.effortEstime,
    'Règle Métier': s.regleMetier,
    "Critères d'Acceptation": s.criteresAcceptation,
    'Composants Techniques': s.composantsTechniques,
    Dépendances: s.dependances,
    'Risque Couvert': s.risqueCouvert,
    'KPI Cible': s.kpiCible,
    Notes: s.notes || '',
  }));
  const wsSpecs = XLSX.utils.json_to_sheet(specRows);
  wsSpecs['!cols'] = autoFitColumns(specRows, 12, 48);
  wsSpecs['!autofilter'] = { ref: `A1:R${specRows.length + 1}` };
  XLSX.utils.book_append_sheet(wb, wsSpecs, 'Spécifications');

  // 3. Onglet Flux Opérationnels
  const flowRows = OPERATIONAL_FLOW_STEPS.map((f) => ({
    Ordre: f.ordre,
    Code: f.code,
    Étape: f.etape,
    'Acteur Principal': f.acteurPrincipal,
    'Acteurs Secondaires': f.acteursSecondaires,
    Déclencheur: f.declencheur,
    'Actions Système': f.actionsSysteme,
    'Données Collectées': f.donneesCollectees,
    'Contrôles Sécurité': f.controlesSecurite,
    'État de Sortie': f.sortieEtat,
    'Cas Erreur / Fallback': f.casErreurFallback,
    'SLA Cible': f.slaCible,
  }));
  const wsFlows = XLSX.utils.json_to_sheet(flowRows);
  wsFlows['!cols'] = autoFitColumns(flowRows, 12, 46);
  XLSX.utils.book_append_sheet(wb, wsFlows, 'Flux_Opérationnels');

  // 4. Onglet Anti-Bypass & Séquestre
  const antiBypassRows = ANTI_BYPASS_RULES.map((r) => ({
    ID: r.id,
    Canal: r.canal,
    'Vecteur de Contournement': r.vecteurContournement,
    'Mécanisme de Détection': r.mecanismeDetection,
    'Action Automatique': r.actionAutomatique,
    'Sanction Progressive': r.sanctionProgressive,
    'Impact UX': r.impactUx,
    'Mitigation Faux Positifs': r.fauxPositifMitigation,
    Priorité: r.priorite,
  }));
  const wsAntiBypass = XLSX.utils.json_to_sheet(antiBypassRows);
  wsAntiBypass['!cols'] = autoFitColumns(antiBypassRows, 14, 46);
  XLSX.utils.book_append_sheet(wb, wsAntiBypass, 'Anti_Bypass');

  const escrowRows = ESCROW_MILESTONES.map((e) => ({
    ID: e.id,
    Phase: e.phase,
    Moment: e.moment,
    'Flux Financier': e.fluxFinancier,
    'Statut Fonds': e.statutFonds,
    'Condition de Déclenchement': e.conditionDeclenchement,
    Répartition: e.repartition,
    'Sécurité & Audit': e.securiteAudit,
  }));
  const wsEscrow = XLSX.utils.json_to_sheet(escrowRows);
  wsEscrow['!cols'] = autoFitColumns(escrowRows, 14, 46);
  XLSX.utils.book_append_sheet(wb, wsEscrow, 'Séquestre_PSP');

  // 5. Onglet Risques, Pannes & Assurance
  const breakdownRows = BREAKDOWN_PROTOCOL.map((b) => ({
    ID: b.id,
    'Type Incident': b.typeIncident,
    Catégorie: b.categorie,
    'Indicateurs & Preuves': b.indicateursPreuves,
    'Responsable Financier': b.responsableFinancier,
    'Impact Séquestre': b.impactSequestre,
    'Rôle Assurance': b.roleAssurance,
    'SLA Intervention': b.slaIntervention,
    'Résolution Type': b.resolutionType,
  }));
  const wsBreakdown = XLSX.utils.json_to_sheet(breakdownRows);
  wsBreakdown['!cols'] = autoFitColumns(breakdownRows, 14, 44);
  XLSX.utils.book_append_sheet(wb, wsBreakdown, 'Pannes_Litiges');

  const insuranceRows = INSURANCE_COVERAGES.map((c) => ({
    ID: c.id,
    Garantie: c.garantie,
    Déclenchement: c.declenchement,
    'Plafond Type': c.plafondType,
    'Franchise Standard': c.franchiseStandard,
    'Exclusions Principales': c.exclusionsPrincipales,
    'Pièces Justificatives': c.piecesJustificatives,
    Activation: c.activationMode,
  }));
  const wsIns = XLSX.utils.json_to_sheet(insuranceRows);
  wsIns['!cols'] = autoFitColumns(insuranceRows, 14, 44);
  XLSX.utils.book_append_sheet(wb, wsIns, 'Assurance_Intégrée');

  // 6. Onglet Support Terrain & Caméra
  const photoRows = PHOTO_ANGLE_SPECS.map((p) => ({
    ID: p.id,
    Angle: p.angle,
    'Zone Ciblée': p.zoneCiblee,
    'Élément Obligatoire': p.elementObligatoire,
    'Résolution Min': p.resolutionMin,
    'Métadonnées Scellées': p.metadonneesScellees,
    'Usage Litige': p.usageLitige,
  }));
  const wsPhoto = XLSX.utils.json_to_sheet(photoRows);
  wsPhoto['!cols'] = autoFitColumns(photoRows, 14, 44);
  XLSX.utils.book_append_sheet(wb, wsPhoto, 'Caméra_Preuves');

  const fieldRows = FIELD_SUPPORT_FEATURES.map((f) => ({
    ID: f.id,
    'Besoin Terrain': f.besoinTerrain,
    'Profil Cible': f.profilCible,
    'Solution UX': f.solutionUx,
    'Mode Hors-Ligne': f.modeDegradeHorsLigne,
    'Relais Back-Office': f.relaisBackOffice,
    'Mesure de Succès': f.mesureSucces,
  }));
  const wsField = XLSX.utils.json_to_sheet(fieldRows);
  wsField['!cols'] = autoFitColumns(fieldRows, 14, 44);
  XLSX.utils.book_append_sheet(wb, wsField, 'Support_Terrain');

  // 7. Onglet RBAC
  const rbacRows = RBAC_MATRIX.map((r) => ({
    ID: r.id,
    Ressource: r.ressource,
    Action: r.action,
    Périmètre: r.perimetre,
    Visiteur: r.visiteur,
    'Locataire B2C': r.locataireB2C,
    'Locataire B2B': r.locataireB2B,
    Loueur: r.loueur,
    Chauffeur: r.chauffeur,
    'Support Terrain': r.supportTerrain,
    'Modérateur Litiges': r.moderateurLitiges,
    'Admin / DPO': r.adminDpo,
  }));
  const wsRbac = XLSX.utils.json_to_sheet(rbacRows);
  wsRbac['!cols'] = autoFitColumns(rbacRows, 12, 34);
  XLSX.utils.book_append_sheet(wb, wsRbac, 'Matrice_RBAC');

  // 8. Onglet Sécurité & RGPD
  const secRows = SECURITY_CONTROLS.map((s) => ({
    ID: s.id,
    Catégorie: s.categorie,
    Exigence: s.exigence,
    'Standard / Référence': s.standardReference,
    'Implémentation Technique': s.implementationTechnique,
    'Rotation / Rétention': s.dureeConservationOuRotation,
    'Preuve Conformité': s.preuveConformite,
    Priorité: s.priorite,
  }));
  const wsSec = XLSX.utils.json_to_sheet(secRows);
  wsSec['!cols'] = autoFitColumns(secRows, 14, 46);
  XLSX.utils.book_append_sheet(wb, wsSec, 'Sécurité_RGPD');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Cahier-Specifications-Marketplace-BTP-${dateTag}.xlsx`);
}
