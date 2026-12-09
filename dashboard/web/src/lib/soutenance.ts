/**
 * Chiffres du parcours de soutenance, calculés à partir des JSON du pipeline (aucun chiffre écrit à la main).
 * Logique pure, sans React : chaque diapo lit un champ de `ChiffresSoutenance`.
 */

import type { Accueil, Carte, DepartementComparaison, Recit, Seuil, Seuils, Soutenance, Synthese } from "../types/donnees";
import { bilanSeuil, type BilanSeuil } from "./simulateur";

export interface DonneesSoutenance {
  accueil: Accueil;
  recit: Recit;
  seuils: Seuils;
  synthese: Synthese;
  carte: Carte;
  soutenance: Soutenance;
}

export interface PartAnnuelle {
  annee: number;
  part: number;
}

export interface ChiffresSoutenance {
  saisons: number[];
  seuilReference: Seuil;
  anneeDebut: number;
  anneeFin: number;
  joursBulletin: number;
  /** Q1 */
  communesAvecFeu: number;
  communesPrioritaires: number;
  feuxHorsMarseille: number;
  feuxPrioritaires: number;
  partPrioritairesParAnnee: PartAnnuelle[];
  /** Q2 */
  feuxParMois: number[];
  feuxEte: number;
  feuxTotal: number;
  plage: [number, number];
  /** Q4 */
  bilans: BilanSeuil[];
  bilanReference: BilanSeuil;
  feuxHorsPeriode: number;
  feux: number;
  /** Q5 */
  dep: DepartementComparaison;
  autresPaca: DepartementComparaison[];
  feuxPaca: number;
  partJoursSeuilFrance: number;
}

const MOIS_ETE = [5, 6, 7, 8]; // juin à septembre, indices de janvier = 0

export function calculer(d: DonneesSoutenance): ChiffresSoutenance {
  const { synthese, soutenance, carte, seuils } = d;

  // Q1 : part des feux hors Marseille partis dans les communes prioritaires, année par année.
  const horsMarseille = carte.communes.filter((c) => !c.est_marseille);
  const partPrioritairesParAnnee = carte.annees.map((annee, i) => {
    const total = horsMarseille.reduce((s, c) => s + (c.feux_par_annee[i] ?? 0), 0);
    const prio = horsMarseille.filter((c) => c.prioritaire).reduce((s, c) => s + (c.feux_par_annee[i] ?? 0), 0);
    return { annee, part: total === 0 ? 0 : prio / total };
  });

  // Q2 : feux par mois, tout le département, toutes les années de la BDIFF.
  const feuxParMois = Array.from({ length: 12 }, (_, m) => carte.communes.reduce((s, c) => s + (c.feux_par_mois[m] ?? 0), 0));
  const feuxTotal = feuxParMois.reduce((s, v) => s + v, 0);
  const feuxEte = MOIS_ETE.reduce((s, m) => s + (feuxParMois[m] ?? 0), 0);

  // Q4 : un bilan par seuil, budget sans limite (le budget réel est inconnu, D013).
  const bilans = seuils.seuils.map((s) => bilanSeuil(seuils.lignes, "departement", s, Number.POSITIVE_INFINITY));
  const bilanReference = bilans.find((b) => b.seuil === seuils.seuil_reference) ?? bilans[0]!;

  // Q5
  const dep = soutenance.paca.find((p) => p.code_dep === soutenance.departement)!;
  const autresPaca = soutenance.paca.filter((p) => p.code_dep !== soutenance.departement);

  return {
    saisons: soutenance.saisons,
    seuilReference: soutenance.seuil_reference,
    anneeDebut: synthese.historique.annee_debut,
    anneeFin: synthese.historique.annee_fin,
    joursBulletin: d.accueil.jours_bulletin,
    communesAvecFeu: synthese.historique.communes_avec_feu,
    communesPrioritaires: synthese.historique.communes_prioritaires,
    feuxHorsMarseille: synthese.historique.feux_hors_marseille,
    feuxPrioritaires: synthese.historique.feux_prioritaires,
    partPrioritairesParAnnee,
    feuxParMois,
    feuxEte,
    feuxTotal,
    plage: synthese.plage_patrouille,
    bilans,
    bilanReference,
    feuxHorsPeriode: synthese.feux_hors_periode,
    feux: synthese.feux,
    dep,
    autresPaca,
    feuxPaca: soutenance.paca.reduce((s, p) => s + p.feux, 0),
    partJoursSeuilFrance: soutenance.france.jours_bulletin === 0 ? 0 : soutenance.france.jours_seuil / soutenance.france.jours_bulletin,
  };
}

/** Plus petite et plus grande valeur d'une série de parts. */
export function bornes(parts: readonly PartAnnuelle[]): [number, number] {
  const v = parts.map((p) => p.part);
  return [Math.min(...v), Math.max(...v)];
}
