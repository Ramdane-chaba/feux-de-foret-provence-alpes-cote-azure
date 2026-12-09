/**
 * Les diapos du parcours de soutenance : une idée par écran, dans l'ordre du discours
 * (la commande → nos questions → une réponse par question → indicateurs → recommandation).
 * Chaque diapo de réponse suit le même schéma : la question, la réponse en titre, un graphique,
 * puis ce que la réponse change pour la direction. Aucun chiffre n'est écrit ici : tout vient de `calculer`.
 */

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BandeMois, CartePrioritaires, CentJours, CourbeArbitrage, GrillesJours, Horloge, Sucettes, Anneau, type PointArbitrage } from "../charts/Soutenance";
import { COULEURS, MIN_JOURS_COMPARAISON, NIVEAUX } from "../constantes";
import { useContours } from "../lib/donnees";
import { nombre, nombre1, periode, plageHeures, pluriel, pourcent } from "../lib/format";
import { useHauteurDisponible } from "../lib/hooks";
import { bornes, type ChiffresSoutenance, type DonneesSoutenance } from "../lib/soutenance";
import type { Seuil } from "../types/donnees";
import { Legende } from "./Briques";
import { Terme } from "./Glossaire";

export interface Diapo {
  id: string;
  /** Libellé court, dans la barre de progression. */
  court: string;
  rendu: (c: ChiffresSoutenance, d: DonneesSoutenance, aller: (id: string) => void) => ReactNode;
}

// --- Briques ---

function Question({ code, children }: { code: string; children: ReactNode }): JSX.Element {
  return (
    <p className="diapo__question">
      <span className="diapo__code">{code}</span>
      {children}
    </p>
  );
}

function PourVous({ children, titre = "Ce que ça change pour vous" }: { children: ReactNode; titre?: string }): JSX.Element {
  return (
    <aside className="diapo__pour-vous">
      <p className="diapo__pour-vous-titre">{titre}</p>
      {children}
    </aside>
  );
}

function Chiffre({ valeur, libelle, ton = "neutre" }: { valeur: ReactNode; libelle: ReactNode; ton?: "accent" | "neutre" | "alerte" | "bon" }): JSX.Element {
  return (
    <div className={`diapo__chiffre diapo__chiffre--${ton}`}>
      <p className="diapo__chiffre-valeur">{valeur}</p>
      <p className="diapo__chiffre-libelle">{libelle}</p>
    </div>
  );
}

function Graphique({ titre, source, children }: { titre: string; source: string; children: ReactNode }): JSX.Element {
  return (
    <figure className="diapo__graphique">
      <figcaption className="diapo__graphique-titre">{titre}</figcaption>
      {children}
      <p className="diapo__source">{source}</p>
    </figure>
  );
}

const pct = (part: number, decimales: 0 | 1 = 0): string => pourcent(part, 1, decimales);
/** Juin à septembre (janvier = 0). */
const MOIS_ETE = [5, 6, 7, 8] as const;
const hectaresSimples = (ha: number): string => `${Number.isInteger(ha) ? nombre(ha) : nombre1(ha)}\u00a0ha`;

// --- Graphiques (un type de visuel par question, voir charts/Soutenance.tsx) ---

function GraphiqueCarte({ d }: { d: DonneesSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(420, 260, 470);
  const contours = useContours(d.soutenance.departement);
  if (contours.etat === "chargement") return <div className="squelette squelette--grand" style={{ height: hauteur }} />;
  if (contours.etat === "erreur") return <p className="diapo__note">Fond de carte indisponible : relancer l'export web en ligne.</p>;
  return <CartePrioritaires contours={contours.donnees} communes={d.carte.communes} hauteurMax={hauteur} />;
}

function GraphiqueHorloge({ d, c }: { d: DonneesSoutenance; c: ChiffresSoutenance }): JSX.Element {
  const taille = useHauteurDisponible(480, 240, 380);
  return (
    <div className="diapo__centre">
      <Horloge feuxParHeure={d.synthese.feux_par_heure.map((h) => h.nb_feux_couverts)} plage={c.plage} taille={taille} />
    </div>
  );
}

function GraphiqueGrilles({ d }: { d: DonneesSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(330, 300, 470);
  return <GrillesJours niveaux={d.soutenance.par_niveau} hauteurMax={hauteur} />;
}

function GraphiqueArbitrage({ c }: { c: ChiffresSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(430, 260, 400);
  const joursTotal = c.bilanReference.joursBulletin;
  const points: PointArbitrage[] = [
    { cle: "jamais", libelle: "Jamais de renfort", jours: 0, part: 0, repere: true },
    ...c.bilans.map((b) => ({
      cle: String(b.seuil),
      libelle: `Niveau ${b.seuil} ou plus`,
      jours: b.joursRenfort,
      part: b.feuxCouverts / b.feuxPeriode,
      choisi: b.seuil === c.bilanReference.seuil,
      details: [
        { libelle: "Feux manqués", valeur: nombre(b.feuxManques) },
        { libelle: "Jours sans aucun feu", valeur: nombre(b.joursSansFeu) },
      ],
    })),
    { cle: "toujours", libelle: "Renfort tous les jours", jours: joursTotal, part: 1, repere: true },
  ];
  return <CourbeArbitrage points={points} joursMax={joursTotal} hauteur={hauteur} />;
}

// --- Les diapos ---

const QUESTIONS: { code: string; id: string; titre: string; question: string; arbitrage: string }[] = [
  { code: "Q1", id: "ou", titre: "Où ?", question: "Dans quelles communes les feux partent-ils le plus, et sont-ce toujours les mêmes ?", arbitrage: "Arbitrage 1 · où concentrer les moyens" },
  { code: "Q2", id: "quand", titre: "Quand ?", question: "À quels mois et à quelles heures les feux partent-ils ?", arbitrage: "Arbitrage 1 · quand patrouiller" },
  { code: "Q3", id: "seuil", titre: "Quel niveau ?", question: "À chaque niveau de la Météo des forêts, quelle part des jours connaît un feu ?", arbitrage: "Arbitrage 2 · le seuil" },
  { code: "Q4", id: "budget", titre: "Quel budget ?", question: "Pour chaque seuil, combien de jours de renfort, de feux couverts et de feux manqués ?", arbitrage: "Arbitrage 2 · le coût du seuil" },
  { code: "Q5", id: "comparaison", titre: "Et ailleurs ?", question: "À danger égal, le 13 a-t-il plus de feux que PACA et la France ?", arbitrage: "Comparaison demandée" },
];

function libelleSeuil(seuil: Seuil): string {
  return `Niveau ${seuil} ou plus`;
}

export const DIAPOS: Diapo[] = [
  {
    id: "titre",
    court: "Titre",
    rendu: (c) => (
      <div className="diapo__titre-page">
        <p className="surtitre">Réponse à la direction du SDIS 13 · Bouches-du-Rhône</p>
        <h1>
          Saison feux 2027 :<br />
          <em>quels jours renforcer, et où ?</em>
        </h1>
        <p className="chapeau">
          Ce que disent {c.anneeFin - c.anneeDebut + 1} ans de feux de forêt ({c.anneeDebut}-{c.anneeFin}) et {c.saisons.length} saisons de la Météo des forêts
          ({periode(c.saisons)}).
        </p>
        <p className="diapo__equipe">Ramdane Chaba · Ghiles Mekdam · Ouissem Aouimeur — HETIC, UE01</p>
      </div>
    ),
  },
  {
    id: "commande",
    court: "La commande",
    rendu: () => (
      <>
        <p className="surtitre">Votre demande</p>
        <h2 className="diapo__reponse">Deux arbitrages à rendre, avec un budget qui ne couvre pas tout l'été</h2>
        <div className="diapo__deux-colonnes">
          <div className="diapo__pile">
            <div className="diapo__carte diapo__carte--accent">
              <p className="diapo__carte-surtitre">Arbitrage 1</p>
              <p className="diapo__carte-titre">Où concentrer nos moyens humains et financiers pour lutter contre les départs de feu ?</p>
            </div>
            <div className="diapo__carte diapo__carte--accent">
              <p className="diapo__carte-surtitre">Arbitrage 2</p>
              <p className="diapo__carte-titre">À partir de quel niveau de la Météo des forêts déclencher le dispositif renforcé (patrouilles, guet) ?</p>
            </div>
            <div className="diapo__carte">
              <p className="diapo__carte-surtitre">Et en comparaison</p>
              <p className="diapo__carte-titre">Le département face aux autres départements de PACA et au reste du pays.</p>
            </div>
          </div>
          <div className="diapo__pile">
            <p className="diapo__intertitre">Ce qui ne va pas aujourd'hui, selon vos chefs de centre</p>
            <blockquote className="diapo__citation">« L'indice annonce souvent un danger élevé alors qu'aucun feu ne se déclare. »</blockquote>
            <blockquote className="diapo__citation">« Des feux partis des jours où l'indice était au plus bas. »</blockquote>
            <blockquote className="diapo__citation diapo__citation--contrainte">
              « Notre budget ne nous permet pas de renforcer le dispositif sur tout le département pendant tout l'été. »
            </blockquote>
            <p className="diapo__note">Et pour 2027 : « autant de feux de forêt que l'été 2026, voire davantage ».</p>
          </div>
        </div>
      </>
    ),
  },
  {
    id: "questions",
    court: "Nos questions",
    rendu: (_c, _d, aller) => (
      <>
        <p className="surtitre">Ce que nous avons compris</p>
        <h2 className="diapo__reponse">Une décision, cinq questions pour l'éclairer</h2>
        <p className="diapo__decision">
          Où concentrer les moyens du SDIS 13 pendant la saison 2027, et à partir de quel niveau de la Météo des forêts déclencher le dispositif renforcé, sans
          dépasser un budget qui ne permet pas de renforcer partout tout l'été ?
        </p>
        <ol className="diapo__questions">
          {QUESTIONS.map((q) => (
            <li key={q.code}>
              <button type="button" className="diapo__question-carte" onClick={() => aller(q.id)}>
                <span className="diapo__code">{q.code}</span>
                <span className="diapo__question-titre">{q.titre}</span>
                <span className="diapo__question-texte">{q.question}</span>
                <span className="diapo__question-arbitrage">{q.arbitrage}</span>
              </button>
            </li>
          ))}
        </ol>
      </>
    ),
  },
  {
    id: "donnees",
    court: "Nos données",
    rendu: (c) => (
      <>
        <p className="surtitre">Sur quoi reposent nos réponses</p>
        <h2 className="diapo__reponse">Trois sources ouvertes, croisées jour par jour</h2>
        <div className="diapo__sources">
          <div className="diapo__carte">
            <p className="diapo__carte-surtitre">Les feux · BDIFF</p>
            <p className="diapo__carte-titre">Chaque feu de forêt : commune, heure de première alerte, surface brûlée</p>
            <p className="diapo__carte-detail">
              {nombre(c.dep.feux)} feux dans le département de {c.anneeDebut} à {c.anneeFin}, et ceux de toute la région PACA
            </p>
          </div>
          <div className="diapo__carte">
            <p className="diapo__carte-surtitre">Le danger · Météo des forêts</p>
            <p className="diapo__carte-titre">Le niveau de danger (1 à 4) annoncé la veille, pour chaque département</p>
            <p className="diapo__carte-detail">
              Archives ouvertes depuis 2024 seulement : {c.saisons.length} saisons se croisent avec les feux, soit {nombre(c.joursBulletin)} jours de bulletin
            </p>
          </div>
          <div className="diapo__carte">
            <p className="diapo__carte-surtitre">La météo · Météo-France</p>
            <p className="diapo__carte-titre">Pluie, température et humidité relevées chaque jour par les stations du département</p>
            <p className="diapo__carte-detail">Pour comprendre les feux partis les jours de danger faible</p>
          </div>
        </div>
        <ul className="diapo__regles">
          <li>
            Chaque feu est rapproché du niveau <Terme id="niveau-j-1">annoncé la veille</Terme> pour son jour : c'est l'information dont vous disposez pour décider.
          </li>
          <li>
            Marseille, défendue par le <Terme id="bmpm">BMPM</Terme>, est mise à part quand on parle des communes.
          </li>
          <li>Aucune source ouverte ne donne le coût d'une journée de renfort : nous comptons le budget en jours.</li>
        </ul>
      </>
    ),
  },
  {
    id: "ou",
    court: "Q1 Où",
    rendu: (c, d) => {
      const [min, max] = bornes(c.partPrioritairesParAnnee);
      const tete = d.recit.communes_hors_marseille.filter((x) => x.prioritaire).slice(0, 5);
      return (
        <>
          <Question code="Q1 · Où ?">{QUESTIONS[0]!.question}</Question>
          <h2 className="diapo__reponse">
            {c.communesPrioritaires} communes sur {c.communesAvecFeu} concentrent {pourcent(c.feuxPrioritaires, c.feuxHorsMarseille, 0)} des feux
          </h2>
          <div className="diapo__corps">
            <Graphique titre={`Les communes prioritaires, d'après les feux de forêt ${c.anneeDebut}-${c.anneeFin}`} source="Sources : BDIFF ; contours : API Découpage administratif.">
              <GraphiqueCarte d={d} />
              <Legende
                entrees={[
                  { libelle: `${c.communesPrioritaires} communes prioritaires`, couleur: COULEURS.accent },
                  { libelle: "autres communes (plus foncé : moins de feux)", couleur: COULEURS.neutre },
                  { libelle: "Marseille (BMPM)", couleur: COULEURS.surfaceHaute },
                ]}
              />
            </Graphique>
            <div className="diapo__pile">
              <Chiffre valeur={`${pct(min)} à ${pct(max)}`} libelle={`des feux hors Marseille partent dans ces communes chaque année (${c.anneeDebut}-${c.anneeFin})`} ton="accent" />
              <ol className="diapo__classement">
                {tete.map((x, i) => (
                  <li key={x.code_insee}>
                    <span>{i + 1}</span>
                    {x.nom}
                    <strong>{pluriel(x.nb_feux, "feu")}</strong>
                  </li>
                ))}
              </ol>
              <PourVous>
                <p>
                  <strong>Concentrer patrouilles et guet sur ces {c.communesPrioritaires} communes.</strong> Ce sont presque toujours les mêmes d'une année à
                  l'autre : la liste peut être fixée avant l'été.
                </p>
                <p className="diapo__note">La BDIFF situe un feu à la commune, pas au massif.</p>
              </PourVous>
            </div>
          </div>
        </>
      );
    },
  },
  {
    id: "quand",
    court: "Q2 Quand",
    rendu: (c, d) => {
      const i2 = d.synthese.i2;
      return (
        <>
          <Question code="Q2 · Quand ?">{QUESTIONS[1]!.question}</Question>
          <h2 className="diapo__reponse">Les feux partent en été, et surtout l'après-midi</h2>
          <div className="diapo__corps diapo__corps--egal">
            <div className="diapo__pile">
              <Graphique titre={`Part des feux de chaque mois, ${c.anneeDebut}-${c.anneeFin}`} source="Source : BDIFF, tout le département.">
                <BandeMois feuxParMois={c.feuxParMois} moisForts={MOIS_ETE} />
              </Graphique>
              <PourVous>
                <p>
                  <strong>Les jours de renfort, patrouiller de {plageHeures(c.plage[0], c.plage[1])}.</strong> Cette plage de {c.plage[1] - c.plage[0]} heures
                  couvre {pourcent(i2.numerateur, i2.denominateur)} des alertes ; elle reste à caler sur vos plages actuelles.
                </p>
              </PourVous>
            </div>
            <Graphique titre={`Heure de première alerte, jours de niveau ${c.seuilReference} ou plus, ${periode(c.saisons)}`} source="Sources : BDIFF et Météo des forêts. Une part par heure, 0 h en haut.">
              <GraphiqueHorloge d={d} c={c} />
            </Graphique>
          </div>
        </>
      );
    },
  },
  {
    id: "seuil",
    court: "Q3 Seuil",
    rendu: (c, d) => {
      const n = d.soutenance.par_niveau;
      const vert = n.find((x) => x.niveau === 1);
      const hauts = n.filter((x) => x.niveau >= c.seuilReference);
      const joursHauts = hauts.reduce((s, x) => s + x.jours, 0);
      const sansFeuHauts = joursHauts - hauts.reduce((s, x) => s + x.jours_avec_feu, 0);
      return (
        <>
          <Question code="Q3 · Quel niveau ?">{QUESTIONS[2]!.question}</Question>
          <h2 className="diapo__reponse">Plus le niveau annoncé est haut, plus un feu est probable</h2>
          <div className="diapo__corps">
            <Graphique titre={`Les ${nombre(c.joursBulletin)} jours de bulletin ${periode(c.saisons)} : un carré par jour, plein si un feu est parti`} source="Sources : BDIFF et Météo des forêts, niveau annoncé la veille.">
              <GraphiqueGrilles d={d} />
            </Graphique>
            <div className="diapo__pile">
              <p className="diapo__intertitre">Les deux plaintes de vos chefs de centre, vérifiées</p>
              <div className="diapo__carte">
                <p className="diapo__carte-surtitre">« Danger élevé, mais aucun feu »</p>
                <p className="diapo__carte-titre">
                  Rare : {pluriel(sansFeuHauts, "jour")} sans feu sur {nombre(joursHauts)} jours de niveau {c.seuilReference} ou plus.
                </p>
              </div>
              {vert && (
                <div className="diapo__carte diapo__carte--alerte">
                  <p className="diapo__carte-surtitre">« Des feux les jours au plus bas »</p>
                  <p className="diapo__carte-titre">
                    Vrai : {pluriel(vert.feux, "feu")} sur {pluriel(vert.jours_avec_feu, "jour")} de niveau 1.
                  </p>
                </div>
              )}
              <PourVous>
                <p>
                  <strong>L'indice est un bon signal pour déclencher</strong>, mais un niveau bas ne veut pas dire « sans risque ».
                </p>
              </PourVous>
            </div>
          </div>
        </>
      );
    },
  },
  {
    id: "budget",
    court: "Q4 Budget",
    rendu: (c) => {
      const ref = c.bilanReference;
      const [s1, s2] = ref.saisons;
      return (
        <>
          <Question code="Q4 · Quel budget ?">{QUESTIONS[3]!.question}</Question>
          <h2 className="diapo__reponse">
            Au niveau {ref.seuil}, le renfort couvre {pourcent(ref.feuxCouverts, ref.feuxPeriode, 0)} des feux pour {nombre(ref.joursRenfort)} jours en{" "}
            {c.saisons.length} saisons
          </h2>
          <div className="diapo__corps">
            <Graphique titre="Ce que coûte et ce que couvre chaque seuil" source={`Sources : BDIFF et Météo des forêts, ${periode(c.saisons)}. Feux de la période de publication de l'indice.`}>
              <GraphiqueArbitrage c={c} />
            </Graphique>
            <div className="diapo__pile">
              <table className="diapo__tableau">
                <thead>
                  <tr>
                    <th>Seuil</th>
                    {ref.saisons.map((s) => (
                      <th key={s.annee}>{s.annee}</th>
                    ))}
                    <th>
                      <Terme id="feu-manque">Manqués</Terme>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {c.bilans.map((b) => (
                    <tr key={b.seuil} className={b.seuil === ref.seuil ? "diapo__tableau-choisi" : ""}>
                      <th>
                        <span className="diapo__pastille" style={{ background: NIVEAUX[b.seuil].couleur }} /> {libelleSeuil(b.seuil)}
                      </th>
                      {b.saisons.map((s) => (
                        <td key={s.annee}>{pluriel(s.joursRenfort, "jour")}</td>
                      ))}
                      <td>{nombre(b.feuxManques)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PourVous>
                <p>
                  <strong>Chaque niveau de plus économise des jours, mais laisse partir beaucoup plus de feux.</strong> Au même seuil, le nombre de jours change
                  d'une saison à l'autre ({s1 && `${s1.joursRenfort} en ${s1.annee}`}, {s2 && `${s2.joursRenfort} en ${s2.annee}`}) : le budget doit prévoir une
                  réserve.
                </p>
                <p className="diapo__note">
                  {nombre(c.feuxHorsPeriode)} feux sur {nombre(c.feux)} ({pourcent(c.feuxHorsPeriode, c.feux)}) partent hors de la période de l'indice : aucun
                  seuil ne peut les couvrir.
                </p>
              </PourVous>
            </div>
          </div>
        </>
      );
    },
  },
  {
    id: "comparaison",
    court: "Q5 Ailleurs",
    rendu: (c, d) => {
      const tauxGrands = c.autresPaca.map((p) => p.grands_feux / p.feux);
      const comparables = d.soutenance.paca
        .filter((p) => p.jours_seuil >= MIN_JOURS_COMPARAISON)
        .sort((a, b) => b.jours_seuil_avec_feu / b.jours_seuil - a.jours_seuil_avec_feu / a.jours_seuil);
      const exclus = d.soutenance.paca.filter((p) => p.jours_seuil < MIN_JOURS_COMPARAISON);
      const maxExclus = Math.max(0, ...exclus.map((p) => p.jours_seuil));
      const partDep = c.dep.jours_seuil / c.dep.jours_bulletin;
      return (
        <>
          <Question code="Q5 · Et ailleurs ?">{QUESTIONS[4]!.question}</Question>
          <h2 className="diapo__reponse">À danger égal, le département brûle plus souvent que ses voisins</h2>
          <div className="diapo__corps diapo__corps--egal">
            <Graphique titre={`Jours de niveau ${c.seuilReference} ou plus où au moins un feu est parti, ${periode(c.saisons)}`} source="Sources : BDIFF et Météo des forêts.">
              <Sucettes departements={comparables} code={c.dep.code_dep} seuil={c.seuilReference} />
              {exclus.length > 0 && (
                <p className="diapo__note">
                  Les {exclus.length} autres départements de PACA ont eu trop peu de jours de niveau {c.seuilReference} (au plus {maxExclus}) pour être comparés.
                </p>
              )}
              <div className="diapo__chiffres">
                <Chiffre valeur={pourcent(c.dep.feux, c.feuxPaca, 0)} libelle={`des feux de forêt de PACA (${c.anneeDebut}-${c.anneeFin})`} ton="accent" />
                <Chiffre
                  valeur={pourcent(c.dep.grands_feux, c.dep.feux)}
                  libelle={`de feux de plus de ${hectaresSimples(d.soutenance.grand_feu_ha)}, contre ${pct(Math.min(...tauxGrands), 1)} à ${pct(Math.max(...tauxGrands), 1)} ailleurs en PACA`}
                />
              </div>
            </Graphique>
            <div className="diapo__pile">
              <Graphique titre={`Sur 100 jours de bulletin, combien de jours de niveau ${c.seuilReference} ou plus ?`} source={`Source : Météo des forêts, ${periode(c.saisons)}, ${nombre(d.soutenance.france.departements)} départements.`}>
                <CentJours
                  lignes={[
                    { libelle: c.dep.nom, part: partDep, accent: true },
                    { libelle: "Moyenne de la France", part: c.partJoursSeuilFrance, accent: false },
                  ]}
                />
              </Graphique>
              <PourVous>
                <p>
                  <strong>Des feux plus nombreux mais plus petits</strong> : l'enjeu est de les repérer et de les attaquer vite. Avec un danger élevé{" "}
                  {nombre(partDep / c.partJoursSeuilFrance)} fois plus fréquent qu'en France, le renfort ne peut pas y être exceptionnel.
                </p>
              </PourVous>
            </div>
          </div>
        </>
      );
    },
  },
  {
    id: "indicateurs",
    court: "Indicateurs",
    rendu: (c, d) => {
      const { i1, i1_autres, i2 } = d.synthese;
      const ref = c.bilanReference;
      const cartes = [
        {
          code: "I1",
          objectif: "Où · Objectif O1",
          titre: (
            <>
              Part des <Terme id="grand-feu">grands feux</Terme> dans les {c.communesPrioritaires} communes prioritaires
            </>
          ),
          mesure: `feux de plus de ${hectaresSimples(d.synthese.grand_feu_ha)} ÷ feux de ces communes`,
          ratio: i1,
          sens: "à faire baisser",
          gardeFou: `sans la faire monter ailleurs (${pourcent(i1_autres.numerateur, i1_autres.denominateur)} aujourd'hui)`,
        },
        {
          code: "I2",
          objectif: "Quand · Objectif O2",
          titre: <>Part des alertes dans les plages de patrouille</>,
          mesure: `alertes entre ${plageHeures(c.plage[0], c.plage[1])} ÷ alertes des jours de niveau ${c.seuilReference} ou plus`,
          ratio: i2,
          sens: "à faire monter",
          gardeFou: "sans plus d'heures de patrouille qu'en 2026",
        },
        {
          code: "I3",
          objectif: "Quels jours · Objectif O3",
          titre: (
            <>
              Part des feux couverts par le <Terme id="seuil-de-declenchement">seuil</Terme>
            </>
          ),
          mesure: "feux partis un jour de renfort ÷ feux de la période de l'indice",
          ratio: { numerateur: ref.feuxCouverts, denominateur: ref.feuxPeriode },
          sens: "à faire monter",
          gardeFou: `sans dépasser le budget en jours (${nombre(ref.joursRenfort)} jours sur ${c.saisons.length} saisons au niveau ${ref.seuil})`,
        },
      ];
      return (
        <>
          <p className="surtitre">Suivre l'effet de vos décisions</p>
          <h2 className="diapo__reponse">Trois indicateurs, un par décision</h2>
          <div className="diapo__indicateurs">
            {cartes.map((k) => (
              <article key={k.code} className="diapo__indicateur">
                <p className="diapo__carte-surtitre">
                  <span className="diapo__code">{k.code}</span> {k.objectif}
                </p>
                <p className="diapo__indicateur-titre">{k.titre}</p>
                <div className="diapo__indicateur-anneau">
                  <Anneau part={k.ratio.numerateur / Math.max(1, k.ratio.denominateur)} libelle={k.code} />
                </div>
                <p className="diapo__indicateur-detail">
                  {nombre(k.ratio.numerateur)} sur {nombre(k.ratio.denominateur)} en {periode(c.saisons)} · {k.mesure}
                </p>
                <dl className="diapo__seuil-details diapo__seuil-details--empile">
                  <div>
                    <dt>Objectif 2027</dt>
                    <dd>{k.sens}</dd>
                  </div>
                  <div>
                    <dt>Garde-fou</dt>
                    <dd>{k.gardeFou}</dd>
                  </div>
                  <div>
                    <dt>Cible</dt>
                    <dd>à fixer avec vous</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </>
      );
    },
  },
  {
    id: "recommandation",
    court: "Recommandation",
    rendu: (c, d) => {
      const ref = c.bilanReference;
      const [s1, s2] = ref.saisons;
      const i2 = d.synthese.i2;
      return (
        <>
          <p className="surtitre">Notre recommandation pour 2027</p>
          <h2 className="diapo__reponse">Trois décisions</h2>
          <ol className="diapo__recommandations">
            <li>
              <span className="diapo__numero">1</span>
              <div>
                <p className="diapo__reco-titre">Déclencher le dispositif renforcé à partir du niveau {ref.seuil}</p>
                <p>
                  {pourcent(ref.feuxCouverts, ref.feuxPeriode)} des feux couverts pour {nombre(ref.joursRenfort)} jours de renfort en{" "}
                  {c.saisons.length} saisons, et seulement {pourcent(ref.joursSansFeu, ref.joursRenfort)} de jours sans feu. Monter d'un niveau ferait perdre la
                  plupart des feux.
                </p>
              </div>
            </li>
            <li>
              <span className="diapo__numero">2</span>
              <div>
                <p className="diapo__reco-titre">Budgéter en jours de renfort, avec une réserve</p>
                <p>
                  Au même seuil : {s1 && `${s1.joursRenfort} jours en ${s1.annee}`}, {s2 && `${s2.joursRenfort} en ${s2.annee}`}. Prévoir une réserve pour les
                  étés secs, ou un plafond au-delà duquel le seuil remonte.
                </p>
              </div>
            </li>
            <li>
              <span className="diapo__numero">3</span>
              <div>
                <p className="diapo__reco-titre">
                  Concentrer patrouilles et guet sur {c.communesPrioritaires} communes, de {plageHeures(c.plage[0], c.plage[1])}
                </p>
                <p>
                  Elles font {pourcent(c.feuxPrioritaires, c.feuxHorsMarseille, 0)} des feux hors Marseille, et cette plage couvre{" "}
                  {pourcent(i2.numerateur, i2.denominateur)} des alertes des jours de renfort.
                </p>
              </div>
            </li>
          </ol>
          <p className="diapo__note">
            Piste à chiffrer : les jours chauds et secs sous le seuil méritent une vigilance que le niveau seul ne déclenche pas.
          </p>
        </>
      );
    },
  },
  {
    id: "suite",
    court: "Suivre 2027",
    rendu: () => (
      <div className="diapo__titre-page">
        <p className="surtitre">Suivre la saison 2027</p>
        <h2 className="diapo__reponse">Avant, pendant, après l'été</h2>
        <ol className="diapo__etapes">
          <li>
            <span>Avant l'été</span>Valider le seuil, le budget en jours et la liste des communes.
          </li>
          <li>
            <span>Pendant</span>Compter les jours de renfort consommés face au budget.
          </li>
          <li>
            <span>Après</span>Recalculer I1, I2 et I3 avec les feux de 2027, et ajuster.
          </li>
        </ol>
        <h1 className="diapo__merci">Merci. Vos questions ?</h1>
        <p className="diapo__annexes">
          Pour explorer : <Link to="/simulateur">simulateur de seuil</Link> · <Link to="/carte">carte des communes</Link> ·{" "}
          <Link to="/calendrier">calendrier des saisons</Link> · <Link to="/synthese">synthèse imprimable</Link>
        </p>
      </div>
    ),
  },
];
