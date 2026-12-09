/**
 * Parcours de soutenance : une diapo par écran, adressable (#/soutenance/3), qui défile avec les flèches.
 * En mode présentation, les flèches passent d'abord d'une diapo à l'autre, puis aux pages annexes.
 */

import { useCallback, useEffect, useMemo } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Donnees } from "../components/Briques";
import { DIAPOS } from "../components/Diapos";
import { useInfobulle } from "../components/Infobulle";
import { useEtapesPresentation, usePresentation } from "../components/Presentation";
import { tous, useDonnees } from "../lib/donnees";
import { calculer, type DonneesSoutenance } from "../lib/soutenance";

export default function Soutenance(): JSX.Element {
  const { n } = useParams();
  const numero = n === "fin" ? DIAPOS.length : Number(n);
  const valide = Number.isInteger(numero) && numero >= 1 && numero <= DIAPOS.length;
  if (!valide) return <Navigate to="/soutenance/1" replace />;
  return <Parcours numero={numero} />;
}

function Parcours({ numero }: { numero: number }): JSX.Element {
  const naviguer = useNavigate();
  const presentation = usePresentation();
  // Une infobulle ouverte sur la diapo précédente (la carte, par exemple) ne reste pas affichée.
  const { cacher } = useInfobulle();
  useEffect(() => cacher(), [numero, cacher]);
  const etat = tous(
    useDonnees("accueil"),
    useDonnees("recit"),
    useDonnees("seuils"),
    useDonnees("synthese"),
    useDonnees("carte"),
    useDonnees("soutenance"),
  );

  const aller = useCallback((cible: number) => naviguer(`/soutenance/${cible}`), [naviguer]);
  const allerA = useCallback(
    (id: string) => {
      const i = DIAPOS.findIndex((d) => d.id === id);
      if (i >= 0) aller(i + 1);
    },
    [aller],
  );

  // Mode présentation : la diapo consomme la flèche tant qu'il reste une diapo dans cette direction.
  const etapes = useCallback(
    (direction: 1 | -1) => {
      const cible = numero + direction;
      if (cible < 1 || cible > DIAPOS.length) return false;
      aller(cible);
      return true;
    },
    [numero, aller],
  );
  useEtapesPresentation(etapes);

  // Hors mode présentation, les flèches font aussi défiler les diapos.
  useEffect(() => {
    if (presentation.actif) return;
    const touche = (e: KeyboardEvent): void => {
      if ((e.target as HTMLElement).matches("input, select, textarea, button")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        etapes(1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        etapes(-1);
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [presentation.actif, etapes]);

  const diapo = DIAPOS[numero - 1]!;

  return (
    <section className="soutenance">
      <nav className="soutenance__progression" aria-label="Diapos">
        {DIAPOS.map((d, i) => (
          <button
            key={d.id}
            type="button"
            className={`soutenance__point${i + 1 === numero ? " soutenance__point--actif" : ""}${i + 1 < numero ? " soutenance__point--vu" : ""}`}
            onClick={() => aller(i + 1)}
            aria-current={i + 1 === numero ? "step" : undefined}
            title={d.court}
          >
            <span>{d.court}</span>
          </button>
        ))}
      </nav>

      <div key={diapo.id} className={`diapo diapo--${diapo.id}`}>
        <Donnees etat={etat} blocs={3}>
          {(donnees) => <Contenu donnees={donnees} rendu={diapo.rendu} allerA={allerA} />}
        </Donnees>
      </div>

      <div className="soutenance__commandes sans-impression">
        <button type="button" className="bouton bouton--discret" onClick={() => aller(numero - 1)} disabled={numero === 1} aria-label="Diapo précédente">
          ←
        </button>
        <span>
          {numero} / {DIAPOS.length} · {diapo.court}
        </span>
        <button type="button" className="bouton bouton--discret" onClick={() => aller(numero + 1)} disabled={numero === DIAPOS.length} aria-label="Diapo suivante">
          →
        </button>
      </div>
    </section>
  );
}

function Contenu({
  donnees,
  rendu,
  allerA,
}: {
  donnees: readonly [DonneesSoutenance["accueil"], DonneesSoutenance["recit"], DonneesSoutenance["seuils"], DonneesSoutenance["synthese"], DonneesSoutenance["carte"], DonneesSoutenance["soutenance"]];
  rendu: (typeof DIAPOS)[number]["rendu"];
  allerA: (id: string) => void;
}): JSX.Element {
  const d = useMemo<DonneesSoutenance>(() => {
    const [accueil, recit, seuils, synthese, carte, soutenance] = donnees;
    return { accueil, recit, seuils, synthese, carte, soutenance };
  }, [donnees]);
  const c = useMemo(() => calculer(d), [d]);
  return <>{rendu(c, d, allerA)}</>;
}
