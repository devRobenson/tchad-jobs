import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import JobCard from "../components/JobCard.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

const categories = ["Tous les secteurs", "Technologie", "Finance", "ONG", "Santé", "Éducation", "BTP", "Commerce", "Marketing"];
const contracts = ["Tous les contrats", "CDI", "CDD", "Stage", "Freelance"];

function normalized(value) {
  return (value || "").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export default function JobsPage({ jobs, loading, error }) {
  const { user, request } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [location, setLocation] = useState(searchParams.get("ville") || "");
  const [category, setCategory] = useState(searchParams.get("secteur") || categories[0]);
  const [contract, setContract] = useState(searchParams.get("contrat") || contracts[0]);
  const [sort, setSort] = useState("recent");
  const [visibleCount, setVisibleCount] = useState(6);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [savedIds, setSavedIds] = useState(new Set());
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (user.role !== "candidate") return;
    let active = true;
    request("/api/saved-jobs")
      .then((savedJobs) => { if (active) setSavedIds(new Set(savedJobs.map((job) => job.id))); })
      .catch((loadError) => { if (active) setSaveError(loadError.message); });
    return () => { active = false; };
  }, [request, user.role]);

  useEffect(() => {
    const savedScroll = Number(sessionStorage.getItem("siasia:offers-scroll"));
    if (!savedScroll) return;
    requestAnimationFrame(() => window.scrollTo(0, savedScroll));
    sessionStorage.removeItem("siasia:offers-scroll");
  }, []);

  const filteredJobs = useMemo(() => {
    const search = normalized(query.trim());
    const city = normalized(location.trim());
    const result = jobs.filter((job) => {
      const searchable = normalized(`${job.title} ${job.company} ${job.description} ${job.category}`);
      const categoryMatch = category === categories[0] || normalized(job.category).includes(normalized(category));
      return (!search || searchable.includes(search))
        && (!city || normalized(job.location).includes(city))
        && categoryMatch
        && (contract === contracts[0] || job.type === contract);
    });
    return result.sort((left, right) => {
      const leftDate = Date.parse(left.createdAt || "");
      const rightDate = Date.parse(right.createdAt || "");
      return sort === "oldest" ? leftDate - rightDate : rightDate - leftDate;
    });
  }, [jobs, query, location, category, contract, sort]);

  const recommendations = useMemo(() => {
    if (user.role !== "candidate") return [];
    const skills = normalized(user.skills).split(/[,;|]/).map((skill) => skill.trim()).filter(Boolean);
    return jobs.filter((job) => {
      const text = normalized(`${job.title} ${job.category} ${job.description}`);
      return (user.city && normalized(job.location).includes(normalized(user.city)))
        || skills.some((skill) => skill && text.includes(skill));
    }).slice(0, 3);
  }, [jobs, user.city, user.role, user.skills]);

  function updateSearch(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (query.trim()) next.set("q", query.trim());
    if (location.trim()) next.set("ville", location.trim());
    if (category !== categories[0]) next.set("secteur", category);
    if (contract !== contracts[0]) next.set("contrat", contract);
    setSearchParams(next);
  }

  function clearFilters() {
    setQuery("");
    setLocation("");
    setCategory(categories[0]);
    setContract(contracts[0]);
    setSearchParams({});
    setVisibleCount(6);
  }

  async function toggleSaved(jobId) {
    setSaveError("");
    const wasSaved = savedIds.has(jobId);
    try {
      await request(`/api/jobs/${jobId}/save`, { method: wasSaved ? "DELETE" : "PUT" });
      setSavedIds((current) => {
        const next = new Set(current);
        if (wasSaved) next.delete(jobId);
        else next.add(jobId);
        return next;
      });
    } catch (saveErrorValue) {
      setSaveError(saveErrorValue.message);
    }
  }

  return (
    <div className="page-shell offers-shell">
      <section className="jobs-page-banner">
        <div className="page-wrap">
          <PageIntro eyebrow="OPPORTUNITÉS AU TCHAD" title="Trouvez le poste" highlight="qui vous ressemble." description="Explorez les offres publiées par les recruteurs et filtrez selon vos critères." />
        </div>
      </section>
      <section className="offers-filter-wrap" aria-label="Recherche et filtres">
        <div className="page-wrap">
          <button type="button" className="mobile-filter-toggle" aria-expanded={mobileFiltersOpen} onClick={() => setMobileFiltersOpen((open) => !open)}>Recherche et filtres</button>
          <div className={`offers-filter-panel ${mobileFiltersOpen ? "offers-filter-panel-open" : ""}`}>
            <form className="offers-filter-form" onSubmit={updateSearch}>
              <label className="offers-search-input"><Icon name="search" size={18} /><span className="sr-only">Métier ou entreprise</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Métier, entreprise..." /></label>
              <label className="offers-search-input"><Icon name="pin" size={18} /><span className="sr-only">Ville ou région</span><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Ville ou région" /></label>
              <label className="sr-only" htmlFor="offer-sector">Secteur</label>
              <select id="offer-sector" value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select>
              <label className="sr-only" htmlFor="offer-contract">Contrat</label>
              <select id="offer-contract" value={contract} onChange={(event) => setContract(event.target.value)}>{contracts.map((item) => <option key={item}>{item}</option>)}</select>
              <button className="button button-primary" type="submit">Rechercher</button>
            </form>
          </div>
        </div>
      </section>
      <section className="jobs-page-content page-wrap">
        <div className="jobs-toolbar">
          <span><strong>{loading ? "…" : filteredJobs.length}</strong> offre{filteredJobs.length === 1 ? "" : "s"} publiée{filteredJobs.length === 1 ? "" : "s"}</span>
          <label className="offer-sort">Trier par <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="recent">Plus récentes</option><option value="oldest">Plus anciennes</option></select></label>
        </div>
        {saveError && <p className="form-error" role="alert">{saveError}</p>}
        {error ? <div className="empty-state" role="alert"><strong>Les offres ne sont pas disponibles.</strong><p>{error}</p><Link className="button button-outline" to="/">Retour à l'accueil</Link></div> : loading ? <div className="loading-state">Chargement des offres…</div> : filteredJobs.length ? (
          <>
            <div className="jobs-grid">
              {filteredJobs.slice(0, Math.min(3, visibleCount)).map((job) => <JobCard key={job.id} job={job} saved={savedIds.has(job.id)} onToggleSave={user.role === "candidate" ? toggleSaved : undefined} />)}
            </div>
            {user.role === "candidate" && filteredJobs.length > 3 && (
              <aside className="offers-useful-tip"><strong>Préparez votre candidature</strong><p>Un profil à jour et des compétences précises aident les recruteurs à comprendre votre parcours.</p><Link to="/parametres">Compléter mon profil</Link></aside>
            )}
            {visibleCount > 3 && <div className="jobs-grid">{filteredJobs.slice(3, visibleCount).map((job) => <JobCard key={job.id} job={job} saved={savedIds.has(job.id)} onToggleSave={user.role === "candidate" ? toggleSaved : undefined} />)}</div>}
            {visibleCount < filteredJobs.length && <div className="offers-more"><button className="button button-outline" type="button" onClick={() => setVisibleCount((count) => count + 6)}>Voir plus d'offres</button></div>}
            {recommendations.length > 0 && (
              <section className="recommendations-section"><div className="section-heading"><div><span className="eyebrow"><i /> SELON VOTRE PROFIL</span><h2>Recommandées <span>pour vous.</span></h2></div></div><div className="jobs-grid">{recommendations.map((job) => <JobCard key={`recommend-${job.id}`} job={job} />)}</div></section>
            )}
          </>
        ) : (
          <div className="empty-state"><span className="empty-icon"><Icon name="search" size={22} /></span><strong>Aucune offre ne correspond à ces filtres.</strong><p>Modifiez votre recherche ou revenez plus tard pour consulter les nouvelles publications.</p><button className="button button-outline" type="button" onClick={clearFilters}>Effacer les filtres</button></div>
        )}
      </section>
    </div>
  );
}
