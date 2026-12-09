/**
 * Les diapos du parcours de soutenance : une idée par écran, dans l'ordre du discours
 * (la commande → nos questions → une réponse par question → indicateurs → recommandation).
 * Chaque diapo de réponse suit le même schéma : la question, la réponse en titre, un graphique,
 * puis ce que la réponse change pour la direction. Aucun chiffre n'est écrit ici : tout vient de `calculer`.
 */

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Barres, type Barre } from "../charts/Barres";
import { COULEURS, MIN_JOURS_COMPARAISON, MOIS, MOIS_LONGS, NIVEAUX } from "../constantes";
import { nombre, nombre1, periode, plageHeures, pluriel, pourcent } from "../lib/format";
import { useHauteurDisponible } from "../lib/hooks";
import { bornes, type ChiffresSoutenance, type DonneesSoutenance } from "../lib/soutenance";
import type { Seuil } from "../types/donnees";
import { ContenuInfobulle } from "./Infobulle";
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
const hectaresSimples = (ha: number): string => `${Number.isInteger(ha) ? nombre(ha) : nombre1(ha)}\u00a0ha`;

// --- Graphiques ---

function GraphiqueCommunes({ d, c }: { d: DonneesSoutenance; c: ChiffresSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(400, 240, 440);
  const communes = d.recit.communes_hors_marseille.slice(0, c.communesPrioritaires + 7);
  const barres: Barre[] = communes.map((commune) => ({
    cle: commune.code_insee,
    etiquette: commune.nom.length > 11 ? `${commune.nom.slice(0, 10)}.` : commune.nom,
    valeur: commune.nb_feux,
    couleur: commune.prioritaire ? COULEURS.accent : COULEURS.neutre,
    infobulle: () => (
      <ContenuInfobulle
        surtitre={commune.prioritaire ? "Commune prioritaire" : "Autre commune"}
        titre={commune.nom}
        valeur={pluriel(commune.nb_feux, "feu")}
        lignes={[{ libelle: "Part des feux hors Marseille", valeur: pourcent(commune.nb_feux, c.feuxHorsMarseille) }]}
      />
    ),
  }));
  return (
    <Barres
      barres={barres}
      hauteur={hauteur}
      largeurEtiquette={74}
      description={`Feux de forêt par commune, ${c.anneeDebut}-${c.anneeFin}, hors Marseille. Les ${c.communesPrioritaires} communes prioritaires sont en orange.`}
      separateur={{ apres: c.communesPrioritaires - 1, avant: `${c.communesPrioritaires} communes prioritaires`, ensuite: "autres communes" }}
    />
  );
}

function GraphiqueMois({ c }: { c: ChiffresSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(580, 160, 300);
  const barres: Barre[] = c.feuxParMois.map((n, m) => ({
    cle: String(m),
    etiquette: MOIS[m]!,
    valeur: n,
    couleur: m >= 5 && m <= 8 ? COULEURS.accent : COULEURS.neutre,
    infobulle: () => <ContenuInfobulle titre={MOIS_LONGS[m]!} valeur={pluriel(n, "feu")} lignes={[{ libelle: "Part de l'année", valeur: pourcent(n, c.feuxTotal) }]} />,
  }));
  return <Barres barres={barres} hauteur={hauteur} largeurEtiquette={34} description={`Feux de forêt par mois, ${c.anneeDebut}-${c.anneeFin}.`} />;
}

function GraphiqueHeures({ d, c }: { d: DonneesSoutenance; c: ChiffresSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(580, 160, 300);
  const [debut, fin] = c.plage;
  const barres: Barre[] = d.synthese.feux_par_heure.map((h) => ({
    cle: String(h.heure),
    etiquette: `${h.heure} h`,
    valeur: h.nb_feux_couverts,
    couleur: h.heure >= debut && h.heure < fin ? COULEURS.accent : COULEURS.neutre,
    infobulle: () => <ContenuInfobulle titre={`${h.heure} h - ${h.heure + 1} h`} valeur={pluriel(h.nb_feux_couverts, "feu")} note={`Jours de niveau ${c.seuilReference} ou plus`} />,
  }));
  return <Barres barres={barres} hauteur={hauteur} largeurEtiquette={34} description={`Feux par heure de première alerte, jours de niveau ${c.seuilReference} ou plus.`} />;
}

function GraphiqueNiveaux({ d }: { d: DonneesSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(400, 240, 420);
  const barres: Barre[] = d.soutenance.par_niveau.map((n) => ({
    cle: String(n.niveau),
    etiquette: `${n.niveau} · ${NIVEAUX[n.niveau].nom}`,
    valeur: (100 * n.jours_avec_feu) / Math.max(1, n.jours),
    couleur: NIVEAUX[n.niveau].couleur,
    etiquetteValeur: pourcent(n.jours_avec_feu, n.jours, 0),
    infobulle: () => (
      <ContenuInfobulle
        surtitre={`Niveau ${n.niveau} prévu la veille`}
        titre={NIVEAUX[n.niveau].nom}
        valeur={`${nombre(n.jours_avec_feu)} jours avec feu sur ${nombre(n.jours)}`}
        lignes={[{ libelle: "Feux partis ces jours-là", valeur: nombre(n.feux) }]}
      />
    ),
  }));
  return <Barres barres={barres} hauteur={hauteur} largeurEtiquette={120} titreY="% des jours avec au moins un feu" description="Part des jours avec au moins un feu, selon le niveau prévu la veille." />;
}

function GraphiqueComparaison({ d, c }: { d: DonneesSoutenance; c: ChiffresSoutenance }): JSX.Element {
  const hauteur = useHauteurDisponible(560, 180, 320);
  const comparables = d.soutenance.paca.filter((p) => p.jours_seuil >= MIN_JOURS_COMPARAISON).sort((a, b) => b.jours_seuil_avec_feu / b.jours_seuil - a.jours_seuil_avec_feu / a.jours_seuil);
  const barres: Barre[] = comparables.map((p) => ({
    cle: p.code_dep,
    etiquette: `${p.nom} (${p.code_dep})`,
    valeur: (100 * p.jours_seuil_avec_feu) / p.jours_seuil,
    couleur: p.code_dep === c.dep.code_dep ? COULEURS.accent : COULEURS.neutre,
    etiquetteValeur: pourcent(p.jours_seuil_avec_feu, p.jours_seuil, 0),
    infobulle: () => (
      <ContenuInfobulle
        titre={p.nom}
        valeur={`${nombre(p.jours_seuil_avec_feu)} jours avec feu sur ${nombre(p.jours_seuil)}`}
        lignes={[{ libelle: "Feux ces jours-là", valeur: nombre(p.feux_jours_seuil) }]}
      />
    ),
  }));
  return <Barres barres={barres} hauteur={hauteur} largeurEtiquette={180} titreY={`% des jours de niveau ${c.seuilReference} ou plus avec au moins un feu`} description="Part des jours de danger élevé avec au moins un feu, par département." />;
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
      return (
        <>
          <Question code="Q1 · Où ?">{QUESTIONS[0]!.question}</Question>
          <h2 className="diapo__reponse">
            {c.communesPrioritaires} communes sur {c.communesAvecFeu} concentrent {pourcent(c.feuxPrioritaires, c.feuxHorsMarseille, 0)} des feux
          </h2>
          <div className="diapo__corps">
            <Graphique titre={`Feux de forêt par commune, ${c.anneeDebut}-${c.anneeFin}, hors Marseille`} source="Source : BDIFF.">
              <GraphiqueCommunes d={d} c={c} />
            </Graphique>
            <div className="diapo__pile">
              <Chiffre valeur={`${pct(min)} à ${pct(max)}`} libelle={`des feux hors Marseille partent dans ces communes, selon les années (${c.anneeDebut}-${c.anneeFin})`} ton="accent" />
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
            <Graphique titre={`Feux de forêt par mois, ${c.anneeDebut}-${c.anneeFin}`} source="Source : BDIFF, tout le département.">
              <GraphiqueMois c={c} />
              <p className="diapo__lecture">
                <strong>{pourcent(c.feuxEte, c.feuxTotal, 0)}</strong> des feux partent de juin à septembre.
              </p>
            </Graphique>
            <Graphique titre={`Feux par heure d'alerte, jours de niveau ${c.seuilReference} ou plus, ${periode(c.saisons)}`} source="Sources : BDIFF et Météo des forêts. Heure de la première alerte.">
              <GraphiqueHeures d={d} c={c} />
              <p className="diapo__lecture">
                <strong>{pourcent(i2.numerateur, i2.denominateur)}</strong> des alertes tombent entre {plageHeures(c.plage[0], c.plage[1])}, soit {c.plage[1] - c.plage[0]} heures sur 24.
              </p>
            </Graphique>
          </div>
          <PourVous>
            <p>
              <strong>Les jours de renfort, patrouiller de {plageHeures(c.plage[0], c.plage[1])}.</strong> C'est la plage qui couvre le plus d'alertes pour le
              moins d'heures ; elle reste à caler sur vos plages actuelles.
            </p>
          </PourVous>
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
            <Graphique titre={`Part des jours avec au moins un feu, selon le niveau annoncé la veille, ${periode(c.saisons)}`} source="Sources : BDIFF et Météo des forêts, Bouches-du-Rhône.">
              <GraphiqueNiveaux d={d} />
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
          <div className="diapo__seuils">
            {c.bilans.map((b) => (
              <div key={b.seuil} className={`diapo__seuil${b.seuil === ref.seuil ? " diapo__seuil--choisi" : ""}`}>
                <p className="diapo__seuil-titre">
                  <span className="diapo__pastille" style={{ background: NIVEAUX[b.seuil].couleur }} />
                  {libelleSeuil(b.seuil)}
                  {b.seuil === ref.seuil && <span className="badge badge--accent">Notre choix</span>}
                </p>
                <p className="diapo__seuil-valeur">{pourcent(b.feuxCouverts, b.feuxPeriode)}</p>
                <p className="diapo__seuil-libelle">des feux couverts</p>
                <dl className="diapo__seuil-details">
                  <div>
                    <dt>
                      <Terme id="jour-de-renfort">Jours de renfort</Terme>
                    </dt>
                    <dd>{b.saisons.map((s) => `${s.joursRenfort} en ${s.annee}`).join(" · ")}</dd>
                  </div>
                  <div>
                    <dt>
                      <Terme id="feu-manque">Feux manqués</Terme>
                    </dt>
                    <dd>{nombre(b.feuxManques)}</dd>
                  </div>
                  <div>
                    <dt>
                      <Terme id="fausse-alerte">Jours sans aucun feu</Terme>
                    </dt>
                    <dd>
                      {nombre(b.joursSansFeu)} sur {nombre(b.joursRenfort)}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
          <PourVous>
            <p>
              <strong>Chaque niveau de plus économise des jours, mais laisse partir beaucoup plus de feux.</strong> Et au même seuil, le nombre de jours change
              d'une saison à l'autre ({s1 && `${s1.joursRenfort} en ${s1.annee}`}, {s2 && `${s2.joursRenfort} en ${s2.annee}`}) : un budget fixe doit prévoir une
              réserve.
            </p>
            <p className="diapo__note">
              {nombre(c.feuxHorsPeriode)} feux sur {nombre(c.feux)} ({pourcent(c.feuxHorsPeriode, c.feux)}) partent hors de la période de publication de l'indice
              : aucun seuil ne peut les couvrir.
            </p>
          </PourVous>
        </>
      );
    },
  },
  {
    id: "comparaison",
    court: "Q5 Ailleurs",
    rendu: (c, d) => {
      const tauxGrands = c.autresPaca.map((p) => p.grands_feux / p.feux);
      const exclus = d.soutenance.paca.filter((p) => p.jours_seuil < MIN_JOURS_COMPARAISON);
      const maxExclus = Math.max(0, ...exclus.map((p) => p.jours_seuil));
      return (
        <>
          <Question code="Q5 · Et ailleurs ?">{QUESTIONS[4]!.question}</Question>
          <h2 className="diapo__reponse">À danger égal, le département brûle plus souvent que ses voisins</h2>
          <div className="diapo__corps">
            <Graphique titre={`Jours de niveau ${c.seuilReference} ou plus avec au moins un feu, ${periode(c.saisons)}`} source="Sources : BDIFF et Météo des forêts.">
              <GraphiqueComparaison d={d} c={c} />
              {exclus.length > 0 && (
                <p className="diapo__note">
                  Les {exclus.length} autres départements de PACA ont eu trop peu de jours de niveau {c.seuilReference} (au plus {maxExclus}) pour être comparés.
                </p>
              )}
            </Graphique>
            <div className="diapo__pile">
              <Chiffre valeur={pourcent(c.dep.feux, c.feuxPaca, 0)} libelle={`des feux de forêt de PACA, ${c.anneeDebut}-${c.anneeFin}`} ton="accent" />
              <Chiffre
                valeur={pourcent(c.dep.grands_feux, c.dep.feux)}
                libelle={`de feux de plus de ${hectaresSimples(d.soutenance.grand_feu_ha)}, contre ${pct(Math.min(...tauxGrands), 1)} à ${pct(Math.max(...tauxGrands), 1)} ailleurs en PACA`}
              />
              <Chiffre
                valeur={pourcent(c.dep.jours_seuil, c.dep.jours_bulletin)}
                libelle={`de jours de niveau ${c.seuilReference} ou plus, contre ${pct(c.partJoursSeuilFrance, 1)} en France`}
                ton="alerte"
              />
            </div>
          </div>
          <PourVous>
            <p>
              <strong>Les feux y sont plus nombreux mais plus petits</strong> : l'enjeu est de les repérer et de les attaquer vite, ce que visent patrouilles et
              guet. Avec un danger élevé {nombre(c.dep.jours_seuil / c.dep.jours_bulletin / c.partJoursSeuilFrance)} fois plus fréquent qu'en France, le renfort ne
              peut pas y être exceptionnel.
            </p>
          </PourVous>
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
                <p className="diapo__indicateur-valeur">{pourcent(k.ratio.numerateur, k.ratio.denominateur)}</p>
                <div className="diapo__jauge" aria-hidden="true">
                  <span style={{ width: `${(100 * k.ratio.numerateur) / Math.max(1, k.ratio.denominateur)}%` }} />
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
    id: "besoins",
    court: "Ce qu'il nous faut",
    rendu: (c) => (
      <>
        <p className="surtitre">Pour aller plus loin</p>
        <h2 className="diapo__reponse">Trois informations que vous seuls détenez</h2>
        <div className="diapo__deux-colonnes">
          <div className="diapo__pile">
            <div className="diapo__carte diapo__carte--accent">
              <p className="diapo__carte-titre">Votre seuil de déclenchement actuel</p>
              <p className="diapo__carte-detail">pour mesurer le point de départ de chaque indicateur</p>
            </div>
            <div className="diapo__carte diapo__carte--accent">
              <p className="diapo__carte-titre">Le budget de la saison et le coût d'une journée de renfort</p>
              <p className="diapo__carte-detail">pour traduire les jours en euros et fixer le plafond de jours</p>
            </div>
            <div className="diapo__carte diapo__carte--accent">
              <p className="diapo__carte-titre">Vos plages et heures de patrouille de l'été 2026</p>
              <p className="diapo__carte-detail">pour fixer la cible de l'indicateur I2</p>
            </div>
          </div>
          <div className="diapo__pile">
            <p className="diapo__intertitre">Les limites de nos chiffres</p>
            <ul className="diapo__regles">
              <li>
                {c.saisons.length} saisons seulement ({nombre(c.joursBulletin)} jours) : une année particulière peut peser lourd.
              </li>
              <li>
                {pourcent(c.feuxHorsPeriode, c.feux)} des feux partent hors de la période de l'indice.
              </li>
              <li>L'heure connue est celle de la première alerte, pas du départ du feu.</li>
              <li>Le lieu est la commune, pas le massif.</li>
              <li>Nous mesurons une règle de seuil, pas les jours où vous avez réellement renforcé.</li>
            </ul>
          </div>
        </div>
      </>
    ),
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
