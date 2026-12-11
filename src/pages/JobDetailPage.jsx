import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function JobDetailPage({ jobs, loading, error }) {
  const { jobId } = useParams();
  const { user, request } = useAuth();
  const [reportError, setReportError] = useState("");
  const [reportMessage, setReportMessage] = useState("");
  const [reporting, setReporting] = useState(false);
  const job = jobs.find((item) => item.id === jobId);

  async function submitReport(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setReporting(true);
    setReportError("");
    setReportMessage("");
    const body = Object.fromEntries(new FormData(form).entries());
    try {
      const result = await request(`/api/jobs/${jobId}/reports`, { method: "POST", body });
      setReportMessage(result.message);
      form.reset();
    } catch (submitError) {
      setReportError(submitError.message);
    } finally {
      setReporting(false);
    }
  }

  if (loading) return <div className="page-wrap loading-state page-state">Chargement de l'offre…</div>;
  if (error || !job) {
    return (
      <div className="page-wrap empty-state page-state">
        <strong>{error ? "Cette offre n'est pas disponible." : "Cette offre n'existe pas."}</strong>
        {error && <p>{error}</p>}
        <Link className="button button-primary" to="/offres">Retour aux offres</Link>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="detail-top page-wrap">
        <Link className="back-link" to="/offres">← Toutes les offres</Link>
      </div>
      <section className="job-detail-layout page-wrap">
        <article className="job-detail-main">
          <div className={`company-mark company-mark-large mark-${job.color || "green"}`} aria-hidden="true">{job.initials || job.company.slice(0, 2).toUpperCase()}</div>
          <p className="job-company">{job.company}{job.companyVerified && <span className="verified-badge">Entreprise vérifiée</span>}</p>
          <h1>{job.title}</h1>
          <div className="detail-meta"><span><Icon name="pin" size={17} />{job.location}</span><span><Icon name="briefcase" size={17} />{job.type}</span>{job.createdAt && <span><Icon name="clock" size={17} />{new Date(job.createdAt).toLocaleDateString("fr-FR")}</span>}{job.deadline && <span>Date limite : {new Date(`${job.deadline}T00:00:00`).toLocaleDateString("fr-FR")}</span>}</div>
          <div className="detail-rule" />
          <h2>À propos du poste</h2>
          <p className="job-description">{job.description}</p>
          <div className="detail-note"><Icon name="spark" size={19} /><span><strong>Conseil de sécurité</strong><br />Ne payez jamais pour postuler à une offre.</span></div>
        </article>
        <aside className="job-detail-sidebar">
          <h2>Le poste en bref</h2>
          <div className="detail-fact"><span>Entreprise</span><strong>{job.company}</strong></div>
          <div className="detail-fact"><span>Lieu</span><strong>{job.location}</strong></div>
          <div className="detail-fact"><span>Contrat</span><strong>{job.type}</strong></div>
          <div className="detail-fact"><span>Salaire indicatif</span><strong>{job.salary}</strong></div>
          {user.role === "candidate" ? (
            <>
              <Link className="button button-primary detail-apply" to={`/offres/${job.id}/candidature`}>Postuler à cette offre <Icon name="arrow" size={17} /></Link>
              <p className="detail-disclaimer">Seul l'employeur de cette offre pourra consulter votre profil et votre message.</p>
            </>
          ) : user.role === "employer" ? (
            <Link className="button button-outline detail-apply" to="/recruteurs/candidatures">Gérer les candidatures <Icon name="arrow" size={17} /></Link>
          ) : (
            <Link className="button button-outline detail-apply" to="/admin">Administration <Icon name="arrow" size={17} /></Link>
          )}
          <details className="job-report">
            <summary>Signaler cette offre</summary>
            <form className="form-grid" onSubmit={submitReport}>
              <label>Motif
                <select name="reason" required defaultValue="">
                  <option value="" disabled>Choisir un motif</option>
                  <option>Offre trompeuse</option>
                  <option>Frais demandés</option>
                  <option>Discrimination</option>
                  <option>Autre</option>
                </select>
              </label>
              <label>Précisions <span className="optional">(facultatif)</span><textarea name="details" rows="3" maxLength={1000} /></label>
              {reportError && <p className="form-error" role="alert">{reportError}</p>}
              {reportMessage && <p className="auth-info" role="status">{reportMessage}</p>}
              <button className="button button-outline" type="submit" disabled={reporting}>{reporting ? "Envoi…" : "Envoyer le signalement"}</button>
            </form>
          </details>
        </aside>
      </section>
    </div>
  );
}
