import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import JobCard from "../components/JobCard.jsx";

export default function HomePage({ jobs, loading, error }) {
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const navigate = useNavigate();
  const featuredJobs = jobs.slice(0, 6);

  function handleSearch(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (location.trim()) params.set("ville", location.trim());
    const search = params.toString();
    navigate(`/offres${search ? `?${search}` : ""}`);
  }

  return (
    <>
      <section className="hero hero-full-background">
        <div className="hero-inner">
          <div className="hero-copy">
            <div className="hero-kicker hero-reveal-one"><span />L'EMPLOI QUI FAIT GRANDIR LE TCHAD</div>
            <h1 className="hero-reveal-two">Le talent est partout. <span>Les opportunités aussi.</span></h1>
            <p className="hero-description">
              SiaSia rapproche les chercheurs d'emploi et les entreprises qui font avancer le Tchad.
              Trouvez le poste qui vous correspond.
            </p>
            <form className="search-panel" onSubmit={handleSearch}>
              <label className="search-field">
                <Icon name="search" size={20} />
                <span className="sr-only">Métier ou entreprise</span>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Métier, entreprise..." />
              </label>
              <span className="search-divider" />
              <label className="search-field">
                <Icon name="pin" size={20} />
                <span className="sr-only">Ville ou région</span>
                <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Ville ou région" />
              </label>
              <button className="button button-primary search-submit" type="submit"><Icon name="search" size={17} />Trouver un emploi</button>
            </form>
            <div className="hero-quick-links">
              <span>Recherches populaires</span>
              <Link to="/offres?q=Technologie">Technologie</Link>
              <Link to="/offres?q=Finance">Finance</Link>
              <Link to="/offres?q=ONG">ONG</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="home-proof" aria-label="À propos de SiaSia">
        <p>UNE PLATEFORME PENSÉE POUR LE TCHAD</p>
        <div><span><Icon name="users" size={18} /> Talents locaux</span><span><Icon name="briefcase" size={18} /> Employeurs engagés</span><span><Icon name="pin" size={18} /> Toutes les régions</span></div>
      </section>

      <section className="home-categories section-wrap" aria-labelledby="categories-title">
        <div className="section-heading"><div><span className="eyebrow"><i /> EXPLORER</span><h2 id="categories-title">Par <span>secteur.</span></h2></div></div>
        <div className="category-tiles">
          {["Technologie","Finance","ONG","Santé","Éducation","BTP"].map((category) => (
            <Link className="category-tile" key={category} to={`/offres?q=${encodeURIComponent(category)}`}><strong>{category}</strong><Icon name="arrow" size={17} /></Link>
          ))}
        </div>
      </section>

      <section className="home-jobs section-wrap">
        <div className="section-heading">
          <div>
            <span className="eyebrow"><i /> À LA UNE</span>
            <h2>Des opportunités <span>à saisir.</span></h2>
            <p>Découvrez les postes récemment publiés sur SiaSia.</p>
          </div>
          <Link className="button button-outline" to="/offres">Explorer les offres <Icon name="arrow" size={17} /></Link>
        </div>
        {error ? <div className="inline-alert" role="alert">{error} <Link to="/offres">Réessayer</Link></div> : null}
        {loading ? <div className="loading-state">Chargement des offres…</div> : (
          <div className="jobs-grid">
            {featuredJobs.map((job) => <JobCard key={job.id} job={job} />)}
            {!featuredJobs.length && !error && <p className="empty-copy">Aucune offre n'est publiée pour le moment.</p>}
          </div>
        )}
      </section>

      <section className="how-it-works section-wrap" aria-labelledby="how-title">
        <div className="section-heading"><div><span className="eyebrow"><i /> SIMPLE</span><h2 id="how-title">Comment ça <span>marche.</span></h2></div></div>
        <div className="steps-grid">
          <article><span>1</span><h3>Créer son profil</h3><p>Présentez votre parcours et vos compétences.</p></article>
          <article><span>2</span><h3>Trouver une offre</h3><p>Filtrez les opportunités selon vos objectifs.</p></article>
          <article><span>3</span><h3>Postuler</h3><p>Envoyez votre candidature depuis la même plateforme.</p></article>
        </div>
      </section>

      <section className="safety-faq section-wrap">
        <article className="security-notice"><Icon name="check" size={24} /><div><strong>Conseil de sécurité</strong><p>Ne payez jamais pour postuler à une offre.</p></div></article>
        <div className="faq-short">
          <h2>Questions fréquentes</h2>
          <details><summary>SiaSia est-il gratuit pour les candidats ?</summary><p>La consultation des offres et les candidatures sont disponibles depuis votre compte.</p></details>
          <details><summary>Comment publier une offre ?</summary><p>Connectez-vous avec un compte recruteur puis utilisez « Publier une offre ».</p></details>
        </div>
      </section>

      <section className="home-cta">
        <div className="cta-pattern" aria-hidden="true"><i /><i /><i /><i /></div>
        <div className="home-cta-copy">
          <span className="eyebrow eyebrow-light"><i /> VOUS RECRUTEZ ?</span>
          <h2>Les talents que vous cherchez sont déjà là.</h2>
          <p>Présentez vos opportunités aux professionnels qui construisent l'avenir du Tchad.</p>
        </div>
        <Link className="button button-cream" to="/recruteurs">Publier une offre <Icon name="arrow" size={17} /></Link>
      </section>
      <section className="home-about section-wrap">
        <div><span className="eyebrow"><i /> NOTRE CONVICTION</span><h2>Le bon talent peut venir de <span>tout le Tchad.</span></h2></div>
        <p>SiaSia crée un espace de rencontre simple entre les ambitions des candidats et les besoins des employeurs, à N'Djamena comme dans toutes les régions.</p>
        <Link className="text-link" to="/a-propos">Découvrir notre mission <Icon name="arrow" size={16} /></Link>
      </section>
    </>
  );
}
