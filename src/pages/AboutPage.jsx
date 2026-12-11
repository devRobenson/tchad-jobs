import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageIntro from "../components/PageIntro.jsx";

export default function AboutPage() {
  return (
    <div className="page-shell">
      <section className="about-banner">
        <div className="page-wrap">
          <PageIntro eyebrow="À PROPOS DE SIASIA" title="Les talents d'ici." highlight="Les opportunités d'ici." description="Une plateforme pensée pour rapprocher les candidats et les employeurs qui contribuent à l'avenir du Tchad." />
        </div>
      </section>
      <section className="about-content page-wrap">
        <article className="about-statement">
          <span className="eyebrow"><i /> NOTRE MISSION</span>
          <h2>Faire de la rencontre entre les talents et les employeurs une première étape, pas un obstacle.</h2>
          <p>SiaSia propose un espace simple pour explorer les offres d'emploi et faire connaître les opportunités professionnelles dans les villes et régions du Tchad.</p>
          <p>Notre ambition : rendre la recherche d'emploi plus accessible et donner de la visibilité aux compétences locales.</p>
          <Link className="button button-primary" to="/offres">Explorer les offres <Icon name="arrow" size={17} /></Link>
        </article>
        <div className="about-values">
          <div className="value-card"><h3>Proche du terrain</h3><p>Des annonces qui parlent aux réalités et aux besoins du marché local.</p></div>
          <div className="value-card"><h3>Ouverte à tous</h3><p>Des opportunités visibles au-delà d'une seule ville ou d'un seul secteur.</p></div>
          <div className="value-card"><h3>Simple à utiliser</h3><p>Une expérience claire pour chercher, découvrir et publier une offre.</p></div>
        </div>
      </section>
      <section className="about-demo page-wrap"><Icon name="spark" size={20} /><p><strong>Des offres publiées par les recruteurs.</strong> Les candidatures sont consultables par l'entreprise qui a publié l'offre. Quand un dossier est retenu, le candidat reçoit un message dans son espace et un e-mail si le serveur de messagerie est configuré.</p></section>
    </div>
  );
}
