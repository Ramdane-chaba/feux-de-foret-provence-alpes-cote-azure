/**
 * Visuels du parcours de soutenance : un type de visuel par question, choisi pour ce qu'il montre.
 *   Q1 Où        → carte des communes (les communes prioritaires ressortent)
 *   Q2 Quand     → bande des mois et horloge des 24 heures
 *   Q3 Seuil     → grilles de jours (un carré par jour, plein s'il y a eu un feu)
 *   Q4 Budget    → courbe d'arbitrage : jours de renfort contre feux couverts
 *   Q5 Ailleurs  → sucettes par département, et 100 jours du 13 contre 100 jours en France
 *   Indicateurs  → anneaux
 * Aucun chiffre n'est écrit ici : tout arrive par les props.
 */

import { arc } from "d3-shape";
import { interpolateRgb } from "d3-interpolate";
import { scaleLinear, scaleSqrt } from "d3-scale";
import { useMemo } from "react";
import { ContenuInfobulle, useInfobulle } from "../components/Infobulle";
import { COULEURS, MOIS, MOIS_LONGS, NIVEAUX } from "../constantes";
import type { ContoursCommunes } from "../lib/donnees";
import { nombre, pluriel, pourcent } from "../lib/format";
import { useLargeur } from "../lib/hooks";
import type { CommuneCarte, DepartementComparaison, NiveauJours } from "../types/donnees";
import { empriseDe } from "./CarteCommunes";

const BORD = 6;

// --- Q1 : carte des communes prioritaires ---

export function CartePrioritaires({ contours, communes, hauteurMax }: { contours: ContoursCommunes; communes: CommuneCarte[]; hauteurMax: number }): JSX.Element {
  const [ref, largeur] = useLargeur<HTMLDivElement>(640);
  const infobulle = useInfobulle();
  const emprise = useMemo(() => empriseDe(contours), [contours]);
  const hauteur = Math.round(Math.min(largeur / emprise.rapport, hauteurMax));
  const largeurCarte = Math.min(largeur, hauteur * emprise.rapport);
  const parCode = useMemo(() => new Map(communes.map((c) => [c.code, c])), [communes]);
  const maxAutres = Math.max(1, ...communes.filter((c) => !c.prioritaire && !c.est_marseille).map((c) => c.nb_feux));
  const teinte = scaleSqrt().domain([0, maxAutres]).range([0, 1]).clamp(true);
  const gris = interpolateRgb("#18223a", "#5b6b85");
  const total = communes.filter((c) => !c.est_marseille).reduce((s, c) => s + c.nb_feux, 0);

  const traces = useMemo(() => {
    const echelle = Math.min((largeurCarte - 2 * BORD) / emprise.largeur, (hauteur - 2 * BORD) / emprise.hauteur);
    const dx = (largeur - emprise.largeur * echelle) / 2;
    const dy = (hauteur - emprise.hauteur * echelle) / 2;
    const point = ([lon, lat]: number[]): string =>
      `${(dx + (lon! * emprise.kx - emprise.xMin) * echelle).toFixed(1)},${(dy + (emprise.yMax - lat!) * echelle).toFixed(1)}`;
    return contours.features.map((f) => ({
      code: f.properties.code,
      nom: f.properties.nom,
      d: f.geometry.coordinates.map((polygone) => polygone.map((anneau) => `M${anneau.map(point).join("L")}Z`).join("")).join(""),
    }));
  }, [contours, emprise, largeur, largeurCarte, hauteur]);

  return (
    <div ref={ref} className="graphique__zone">
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} width={largeur} height={hauteur} role="img" aria-label="Carte des communes des Bouches-du-Rhône : les communes prioritaires sont en couleur.">
        <defs>
          <pattern id="hachures-bmpm" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#1a2436" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#5b6b85" strokeWidth="2" />
          </pattern>
        </defs>
        {traces.map((t) => {
          const c = parCode.get(t.code);
          const fill = c?.est_marseille ? "url(#hachures-bmpm)" : c?.prioritaire ? COULEURS.accent : gris(teinte(c?.nb_feux ?? 0));
          return (
            <path
              key={t.code}
              className="carte__commune"
              d={t.d}
              fill={fill}
              tabIndex={0}
              {...infobulle.sur(() => (
                <ContenuInfobulle
                  surtitre={c?.est_marseille ? "Défendue par le BMPM" : c?.prioritaire ? "Commune prioritaire" : "Autre commune"}
                  titre={t.nom}
                  valeur={pluriel(c?.nb_feux ?? 0, "feu")}
                  lignes={c && !c.est_marseille ? [{ libelle: "Part des feux hors Marseille", valeur: pourcent(c.nb_feux, total) }] : []}
                />
              ))}
            />
          );
        })}
      </svg>
    </div>
  );
}

// --- Q2 : bande des mois ---

export function BandeMois({ feuxParMois, moisForts }: { feuxParMois: number[]; moisForts: readonly number[] }): JSX.Element {
  const [ref, largeur] = useLargeur<HTMLDivElement>(560);
  const infobulle = useInfobulle();
  const total = feuxParMois.reduce((s, v) => s + v, 0);
  const max = Math.max(1, ...feuxParMois);
  const couleur = interpolateRgb(COULEURS.surfaceHaute, COULEURS.accent);
  const pas = largeur / 12;
  const h = 64;
  const premier = Math.min(...moisForts);
  const dernier = Math.max(...moisForts);
  const partForts = moisForts.reduce((s, m) => s + (feuxParMois[m] ?? 0), 0);
  return (
    <div ref={ref} className="graphique__zone">
      <svg viewBox={`0 0 ${largeur} ${h + 46}`} width={largeur} height={h + 46} role="img" aria-label="Part des feux par mois.">
        {feuxParMois.map((n, m) => {
          const t = n / max;
          return (
            <g key={m} transform={`translate(${m * pas},0)`} {...infobulle.sur(() => <ContenuInfobulle titre={MOIS_LONGS[m]!} valeur={pluriel(n, "feu")} lignes={[{ libelle: "Part de l'année", valeur: pourcent(n, total) }]} />)}>
              <rect x={1.5} y={0} width={pas - 3} height={h} rx={6} fill={couleur(Math.pow(t, 0.7))} />
              <text className="axe__texte" x={pas / 2} y={22} textAnchor="middle" fill={t > 0.45 ? COULEURS.fond : COULEURS.encreSecondaire} style={{ fill: t > 0.45 ? COULEURS.fond : undefined }}>
                {MOIS[m]}
              </text>
              <text className="bande__valeur" x={pas / 2} y={46} textAnchor="middle" style={{ fill: t > 0.45 ? COULEURS.fond : COULEURS.encre }}>
                {pourcent(n, total, 0)}
              </text>
            </g>
          );
        })}
        <path className="accolade" d={`M${premier * pas + 4},${h + 8}v8H${(dernier + 1) * pas - 4}v-8`} />
        <text className="annotation annotation--accent" x={((premier + dernier + 1) / 2) * pas} y={h + 38} textAnchor="middle">
          {pourcent(partForts, total, 0)} des feux de {MOIS_LONGS[premier]} à {MOIS_LONGS[dernier]}
        </text>
      </svg>
    </div>
  );
}

// --- Q2 : horloge des 24 heures ---

export function Horloge({ feuxParHeure, plage, taille }: { feuxParHeure: number[]; plage: [number, number]; taille: number }): JSX.Element {
  const infobulle = useInfobulle();
  const total = feuxParHeure.reduce((s, v) => s + v, 0);
  const dansPlage = feuxParHeure.reduce((s, v, h) => s + (h >= plage[0] && h < plage[1] ? v : 0), 0);
  const max = Math.max(1, ...feuxParHeure);
  const r = taille / 2;
  const r0 = r * 0.3;
  const r1 = r - 42;
  const longueur = scaleSqrt().domain([0, max]).range([r0 + 2, r1]);
  const pasAngle = (2 * Math.PI) / 24;
  const quartier = arc<{ debut: number; fin: number; interieur: number; exterieur: number }>()
    .startAngle((d) => d.debut)
    .endAngle((d) => d.fin)
    .innerRadius((d) => d.interieur)
    .outerRadius((d) => d.exterieur)
    .padAngle(0.012)
    .cornerRadius(2);
  const anneauPlage = quartier({ debut: plage[0] * pasAngle, fin: plage[1] * pasAngle, interieur: r1 + 5, exterieur: r1 + 10 }) ?? "";
  return (
    <svg viewBox={`${-r} ${-r} ${taille} ${taille}`} width={taille} height={taille} role="img" aria-label={`Feux par heure d'alerte : ${pourcent(dansPlage, total)} entre ${plage[0]} h et ${plage[1]} h.`}>
      <circle r={r0 - 4} fill={COULEURS.surfaceHaute} />
      {[0.5, 1].map((k) => (
        <circle key={k} r={longueur(max * k)} fill="none" stroke={COULEURS.grille} strokeDasharray="2 4" />
      ))}
      <path d={anneauPlage} fill={COULEURS.accent} />
      {feuxParHeure.map((n, h) => {
        const dedans = h >= plage[0] && h < plage[1];
        return (
          <path
            key={h}
            d={quartier({ debut: h * pasAngle, fin: (h + 1) * pasAngle, interieur: r0, exterieur: longueur(n) }) ?? ""}
            fill={dedans ? COULEURS.accent : COULEURS.neutre}
            {...infobulle.sur(() => <ContenuInfobulle titre={`${h} h - ${h + 1} h`} valeur={pluriel(n, "feu")} lignes={[{ libelle: "Part des alertes", valeur: pourcent(n, total) }]} />)}
          />
        );
      })}
      {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => {
        const a = h * pasAngle;
        const rr = r - 16;
        return (
          <text key={h} className="axe__texte" x={Math.sin(a) * rr} y={-Math.cos(a) * rr} textAnchor="middle" dominantBaseline="middle">
            {h} h
          </text>
        );
      })}
      <text className="horloge__valeur" y={-2} textAnchor="middle">
        {pourcent(dansPlage, total)}
      </text>
      <text className="axe__texte" y={18} textAnchor="middle">
        {plage[0]} h - {plage[1]} h
      </text>
    </svg>
  );
}

// --- Q3 : grilles de jours ---

export function GrillesJours({ niveaux, hauteurMax }: { niveaux: NiveauJours[]; hauteurMax: number }): JSX.Element {
  const [ref, largeur] = useLargeur<HTMLDivElement>(640);
  const infobulle = useInfobulle();
  const ecart = 28;
  const colonnes = 10;
  const maxJours = Math.max(1, ...niveaux.map((n) => n.jours));
  const lignesMax = Math.ceil(maxJours / colonnes);
  const largeurBloc = (largeur - ecart * (niveaux.length - 1)) / niveaux.length;
  const haut = 74;
  const bas = 46;
  const pas = Math.max(6, Math.min(largeurBloc / colonnes, (hauteurMax - haut - bas) / lignesMax));
  const cote = pas * 0.78;
  const hauteur = haut + lignesMax * pas + bas;
  return (
    <div ref={ref} className="graphique__zone">
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} width={largeur} height={hauteur} role="img" aria-label="Un carré par jour de bulletin, plein si au moins un feu est parti ce jour-là, par niveau annoncé la veille.">
        {niveaux.map((n, i) => {
          const x0 = i * (largeurBloc + ecart) + (largeurBloc - colonnes * pas) / 2;
          const couleur = NIVEAUX[n.niveau].couleur;
          return (
            <g
              key={n.niveau}
              {...infobulle.sur(() => (
                <ContenuInfobulle
                  surtitre={`Niveau ${n.niveau} annoncé la veille`}
                  titre={NIVEAUX[n.niveau].nom}
                  valeur={`${nombre(n.jours_avec_feu)} jours avec feu sur ${nombre(n.jours)}`}
                  lignes={[{ libelle: "Feux partis ces jours-là", valeur: nombre(n.feux) }]}
                />
              ))}
            >
              <text className="grille__pourcent" x={x0} y={40} style={{ fill: couleur }}>
                {pourcent(n.jours_avec_feu, n.jours, 0)}
              </text>
              <text className="axe__texte" x={x0} y={60}>
                des jours avec un feu
              </text>
              {Array.from({ length: n.jours }, (_, j) => {
                const plein = j < n.jours_avec_feu;
                return (
                  <rect
                    key={j}
                    x={x0 + (j % colonnes) * pas}
                    y={haut + Math.floor(j / colonnes) * pas}
                    width={cote}
                    height={cote}
                    rx={cote * 0.18}
                    fill={plein ? couleur : "none"}
                    stroke={plein ? "none" : couleur}
                    strokeOpacity={0.55}
                    strokeWidth={1}
                    className="grille__jour"
                    style={{ animationDelay: `${Math.min(j * 6, 700)}ms` }}
                  />
                );
              })}
              <text className="grille__niveau" x={x0} y={haut + lignesMax * pas + 20}>
                {n.niveau} · {NIVEAUX[n.niveau].nom}
              </text>
              <text className="axe__texte" x={x0} y={haut + lignesMax * pas + 38}>
                {nombre(n.jours_avec_feu)} jours sur {nombre(n.jours)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// --- Q4 : courbe d'arbitrage ---

export interface PointArbitrage {
  cle: string;
  libelle: string;
  jours: number;
  part: number;
  choisi?: boolean;
  /** Point de repère (jamais / tous les jours) : dessiné en discret. */
  repere?: boolean;
  details?: { libelle: string; valeur: string }[];
}

export function CourbeArbitrage({ points, joursMax, hauteur }: { points: PointArbitrage[]; joursMax: number; hauteur: number }): JSX.Element {
  const [ref, largeur] = useLargeur<HTMLDivElement>(640);
  const infobulle = useInfobulle();
  const marge = { haut: 24, droite: 30, bas: 46, gauche: 52 };
  const l = Math.max(10, largeur - marge.gauche - marge.droite);
  const h = hauteur - marge.haut - marge.bas;
  const x = scaleLinear().domain([0, joursMax]).range([0, l]);
  const y = scaleLinear().domain([0, 1]).range([h, 0]);
  const tries = [...points].sort((a, b) => a.jours - b.jours);
  const trace = tries.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.jours)},${y(p.part)}`).join("");
  const aire = `${trace}L${x(tries[tries.length - 1]!.jours)},${h}L${x(tries[0]!.jours)},${h}Z`;
  return (
    <div ref={ref} className="graphique__zone">
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} width={largeur} height={hauteur} role="img" aria-label="Part des feux couverts selon le nombre de jours de renfort, pour chaque seuil.">
        <defs>
          <linearGradient id="aire-arbitrage" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={COULEURS.accent} stopOpacity={0.28} />
            <stop offset="100%" stopColor={COULEURS.accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        <g transform={`translate(${marge.gauche},${marge.haut})`}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t} transform={`translate(0,${y(t)})`}>
              <line className={t === 0 ? "axe__base" : "axe__grille"} x2={l} />
              <text className="axe__texte" x={-10} dy="0.32em" textAnchor="end">
                {pourcent(t, 1, 0)}
              </text>
            </g>
          ))}
          {x.ticks(6).map((t) => (
            <text key={t} className="axe__texte" x={x(t)} y={h + 20} textAnchor="middle">
              {t}
            </text>
          ))}
          <text className="axe__titre" x={l} y={h + 40} textAnchor="end">
            Jours de renfort sur les saisons mesurées →
          </text>
          <text className="axe__titre" x={-marge.gauche + 2} y={-10}>
            Feux couverts ↑
          </text>
          <path d={aire} fill="url(#aire-arbitrage)" />
          <path d={trace} fill="none" stroke={COULEURS.accent} strokeWidth={2.5} strokeLinejoin="round" className="courbe__trace" />
          {tries.map((p) => {
            const cx = x(p.jours);
            const cy = y(p.part);
            const aDroite = cx < l * 0.6;
            return (
              <g key={p.cle} {...infobulle.sur(() => <ContenuInfobulle titre={p.libelle} valeur={`${pourcent(p.part, 1)} des feux couverts`} lignes={[{ libelle: "Jours de renfort", valeur: nombre(p.jours) }, ...(p.details ?? [])]} />)}>
                {p.choisi && <circle cx={cx} cy={cy} r={16} fill={COULEURS.accent} opacity={0.18} />}
                <circle cx={cx} cy={cy} r={p.repere ? 4 : p.choisi ? 8 : 6} fill={p.repere ? COULEURS.fond : p.choisi ? COULEURS.accent : COULEURS.encre} stroke={p.repere ? COULEURS.neutreClair : COULEURS.fond} strokeWidth={2} />
                <text className={p.choisi ? "courbe__libelle courbe__libelle--choisi" : p.repere ? "annotation annotation--discret" : "courbe__libelle"} x={cx + (aDroite ? 14 : -14)} y={cy - (p.repere ? 10 : 14)} textAnchor={aDroite ? "start" : "end"}>
                  {p.libelle}
                </text>
                {!p.repere && (
                  <text className="annotation" x={cx + (aDroite ? 14 : -14)} y={cy + 6} textAnchor={aDroite ? "start" : "end"}>
                    {pourcent(p.part, 1)} · {nombre(p.jours)} jours
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

// --- Q5 : sucettes par département ---

export function Sucettes({ departements, code, seuil }: { departements: DepartementComparaison[]; code: string; seuil: number }): JSX.Element {
  const [ref, largeur] = useLargeur<HTMLDivElement>(520);
  const infobulle = useInfobulle();
  const ligne = 54;
  const gauche = 170;
  const droite = 64;
  const hauteur = departements.length * ligne + 28;
  const x = scaleLinear().domain([0, 1]).range([0, Math.max(10, largeur - gauche - droite)]);
  return (
    <div ref={ref} className="graphique__zone">
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} width={largeur} height={hauteur} role="img" aria-label={`Part des jours de niveau ${seuil} ou plus avec au moins un feu, par département.`}>
        <g transform={`translate(${gauche},8)`}>
          {[0, 0.5, 1].map((t) => (
            <g key={t} transform={`translate(${x(t)},0)`}>
              <line className="axe__grille" y2={departements.length * ligne} />
              <text className="axe__texte" y={departements.length * ligne + 16} textAnchor="middle">
                {pourcent(t, 1, 0)}
              </text>
            </g>
          ))}
          {departements.map((d, i) => {
            const part = d.jours_seuil_avec_feu / d.jours_seuil;
            const nous = d.code_dep === code;
            const cy = i * ligne + ligne / 2;
            const couleur = nous ? COULEURS.accent : COULEURS.neutreClair;
            return (
              <g key={d.code_dep} {...infobulle.sur(() => <ContenuInfobulle titre={d.nom} valeur={`${nombre(d.jours_seuil_avec_feu)} jours avec feu sur ${nombre(d.jours_seuil)}`} lignes={[{ libelle: "Feux ces jours-là", valeur: nombre(d.feux_jours_seuil) }]} />)}>
                <text className={nous ? "sucette__nom sucette__nom--nous" : "sucette__nom"} x={-16} y={cy} dy="0.32em" textAnchor="end">
                  {d.nom}
                </text>
                <line x1={0} x2={x(part)} y1={cy} y2={cy} stroke={couleur} strokeWidth={nous ? 4 : 3} strokeLinecap="round" className="sucette__tige" />
                <circle cx={x(part)} cy={cy} r={nous ? 13 : 10} fill={couleur} />
                <text className="sucette__valeur" x={x(part) + (nous ? 22 : 18)} y={cy} dy="0.32em" style={{ fill: couleur }}>
                  {pourcent(part, 1, 0)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

// --- Q5 : 100 jours ici et ailleurs ---

export function CentJours({ lignes }: { lignes: { libelle: string; part: number; accent: boolean }[] }): JSX.Element {
  const [ref, largeur] = useLargeur<HTMLDivElement>(420);
  const colonnes = 25;
  const pas = Math.min(20, largeur / colonnes);
  const cote = pas * 0.74;
  const hauteurLigne = 4 * pas + 30;
  return (
    <div ref={ref} className="graphique__zone">
      <svg viewBox={`0 0 ${largeur} ${lignes.length * hauteurLigne}`} width={largeur} height={lignes.length * hauteurLigne} role="img" aria-label="Sur 100 jours de bulletin, nombre de jours de danger élevé.">
        {lignes.map((li, i) => {
          const pleins = Math.round(li.part * 100);
          const y0 = i * hauteurLigne;
          const couleur = li.accent ? COULEURS.accent : COULEURS.neutreClair;
          return (
            <g key={li.libelle} transform={`translate(0,${y0})`}>
              <text className="sucette__nom" x={0} y={14}>
                {li.libelle} : <tspan style={{ fill: couleur, fontWeight: 700 }}>{nombre(pleins)} jours sur 100</tspan>
              </text>
              {Array.from({ length: 100 }, (_, j) => (
                <rect key={j} x={(j % colonnes) * pas} y={22 + Math.floor(j / colonnes) * pas} width={cote} height={cote} rx={2} fill={j < pleins ? couleur : COULEURS.surfaceHaute} />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// --- Indicateurs : anneau ---

export function Anneau({ part, taille = 132, libelle }: { part: number; taille?: number; libelle: string }): JSX.Element {
  const r = taille / 2;
  const fond = arc()({ startAngle: 0, endAngle: 2 * Math.PI, innerRadius: r - 13, outerRadius: r - 2 }) ?? "";
  const valeur =
    arc().cornerRadius(6)({ startAngle: 0, endAngle: 2 * Math.PI * Math.max(0, Math.min(1, part)), innerRadius: r - 13, outerRadius: r - 2 }) ?? "";
  return (
    <svg viewBox={`${-r} ${-r} ${taille} ${taille}`} width={taille} height={taille} role="img" aria-label={`${libelle} : ${pourcent(part, 1)}`}>
      <path d={fond} fill={COULEURS.surfaceHaute} />
      <path d={valeur} fill={COULEURS.accent} className="anneau__valeur" />
      <text className="anneau__texte" textAnchor="middle" dominantBaseline="central">
        {pourcent(part, 1)}
      </text>
    </svg>
  );
}
