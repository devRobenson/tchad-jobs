import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

const categories = ["Technologie", "Finance", "Commerce", "ONG & Humanitaire", "Santé", "Éducation", "BTP", "Marketing"];

export default function RecruiterPage({ onSubmit }) {
  const { user, request } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [jobs, setJobs] = useState([]);
  const [jobsError, setJobsError] = useState("");

  useEffect(() => {
    let active = true;
    request("/api/auth/recruiter/jobs")
      .then((result) => { if (active) setJobs(result); })
      .catch((loadError) => { if (active) setJobsError(loadError.message); });
    return () => { active = false; };
  }, [request]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form).entries());
    try {
      const job = await onSubmit(formData);
      setJobs((current) => [job, ...current]);
      form.reset();
      setSuccess("Votre offre a été envoyée à l'équipe pour vérification. Elle sera visible après approbation.");
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-shell">
      <section className="recruiter-banner">
        <div className="page-wrap recruiter-banner-inner">
          <PageIntro eyebrow="ESPACE RECRUTEUR" title="Rencontrez les talents" highlight="qui feront la différence." description="Présentez votre opportunité à des candidats motivés, partout au Tchad." />
          <div className="recruiter-banner-mark"><Icon name="users" size={42} /></div>
        </div>
      </section>
      <section className="recruiter-content page-wrap">
        <div className="recruiter-benefits">
          <span className="eyebrow"><i /> SIMPLE ET RAPIDE</span>
          <h2>Votre prochaine recrue est peut-être déjà ici.</h2>
          <p>Décrivez le poste de <strong>{user.companyName}</strong>. Votre annonce sera vérifiée avant sa publication.</p>
          <div className="benefit-item"><span><Icon name="check" size={18} /></span><div><strong>Une annonce claire</strong><p>Lieu, contrat et rémunération, tout est visible dès le premier regard.</p></div></div>
          <div className="benefit-item"><span><Icon name="check" size={18} /></span><div><strong>Des talents de tout le pays</strong><p>Votre offre est accessible aux candidats dans toutes les régions.</p></div></div>
          <div className="benefit-item"><span><Icon name="check" size={18} /></span><div><strong>Publication après vérification</strong><p>Chaque annonce est contrôlée avant d'être visible aux candidats.</p></div></div>
          {user.companyVerificationStatus !== "verified" && <p className={`verification-notice verification-${user.companyVerificationStatus}`}>{user.companyVerificationStatus === "rejected" ? "La vérification de votre entreprise a été refusée. Contactez l'administration avant de déposer une offre." : "Le compte de votre entreprise est en attente de vérification. Vos offres resteront en attente jusqu'au contrôle de l'entreprise et de chaque annonce."}</p>}
          <Link className="text-link" to="/offres">Consulter les offres publiées <Icon name="arrow" size={16} /></Link>
        </div>
        <div className="form-panel recruiter-form-panel">
          <span className="eyebrow"><i /> DÉPOSER UNE OFFRE</span>
          <h2>Parlez-nous du poste.</h2>
          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="form-row">
              <label>Intitulé du poste<input name="title" placeholder="Ex. Chargé·e de communication" required maxLength={100} /></label>
              <label>Ville ou région<input name="location" placeholder="Ex. N'Djamena" required maxLength={80} /></label>
            </div>
            <div className="form-row">
              <label>Secteur<select name="category" required defaultValue=""><option value="" disabled>Choisir un secteur</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label>Type de contrat<select name="type" required defaultValue=""><option value="" disabled>Choisir un contrat</option><option>CDI</option><option>CDD</option><option>Stage</option><option>Freelance</option></select></label>
            </div>
            <div className="form-row">
              <label>Salaire indicatif <span className="optional">(facultatif)</span><input name="salary" placeholder="Ex. 450 000 FCFA" maxLength={80} /></label>
              <label>Date limite <span className="optional">(facultatif)</span><input name="deadline" type="date" min={new Date().toISOString().slice(0, 10)} /></label>
            </div>
            <label>Description du poste<textarea name="description" rows="5" placeholder="Missions, profil recherché et compétences attendues…" required maxLength={1200} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            {success && <p className="auth-info" role="status">{success}</p>}
            <button className="button button-primary form-submit" type="submit" disabled={submitting}>{submitting ? "Publication en cours…" : "Publier mon offre"} <Icon name="arrow" size={17} /></button>
            <p className="form-disclaimer">Les offres et candidatures sont conservées sur le serveur. Lorsqu'un candidat est retenu, son espace de suivi est actualisé et un e-mail est envoyé si SMTP est configuré.</p>
          </form>
        </div>
      </section>
      <section className="recruiter-applications-cta page-wrap">
        <div><span className="eyebrow"><i /> SUIVI DES CANDIDATURES</span><h2>Les candidatures à vos offres restent privées.</h2><p>Seul le compte recruteur qui a publié l'annonce peut consulter les profils reçus.</p></div>
        <Link className="button button-outline" to="/recruteurs/candidatures">Voir mes candidatures <Icon name="arrow" size={16} /></Link>
      </section>
      <section className="recruiter-jobs page-wrap">
        <span className="eyebrow"><i /> SUIVI DES OFFRES</span>
        <h2>Vos annonces</h2>
        {jobsError && <p className="form-error" role="alert">{jobsError}</p>}
        {jobs.length ? <div className="recruiter-jobs-list">{jobs.map((job) => (
          <article className="recruiter-job-row" key={job.id}>
            <div><strong>{job.title}</strong><small>Déposée le {new Date(job.createdAt).toLocaleDateString("fr-FR")}</small>{job.note && <p>{job.note}</p>}</div>
            <span className={`admin-status admin-status-${job.status}`}>{job.status === "published" ? "Publiée" : job.status === "rejected" ? "Refusée / retirée" : "En attente de validation"}</span>
          </article>
        ))}</div> : <p className="settings-help">Vous n'avez pas encore déposé d'offre.</p>}
      </section>
    </div>
  );
}
