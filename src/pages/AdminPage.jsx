import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

const emptySummary = { employers: 0, jobs: 0, reports: 0 };

export default function AdminPage() {
  const { request } = useAuth();
  const [summary, setSummary] = useState(emptySummary);
  const [employers, setEmployers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    setError("");
    try {
      const [nextSummary, nextEmployers, nextJobs, nextReports] = await Promise.all([
        request("/api/admin/summary"),
        request("/api/admin/employers"),
        request("/api/admin/jobs"),
        request("/api/admin/reports"),
      ]);
      setSummary(nextSummary);
      setEmployers(nextEmployers);
      setJobs(nextJobs);
      setReports(nextReports);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { loadData(); }, [loadData]);

  async function update(url, body, successMessage) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await request(url, { method: "PATCH", body });
      setMessage(successMessage);
      await loadData();
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-page page-wrap">
      <PageIntro eyebrow="ESPACE SÉCURISÉ" title="Administration" highlight="de SiaSia." description="Vérifiez les entreprises, modérez les offres et traitez les signalements." />
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="auth-info" role="status">{message}</p>}
      <div className="admin-summary">
        <div><strong>{summary.employers}</strong><span>entreprises à vérifier</span></div>
        <div><strong>{summary.jobs}</strong><span>offres en attente</span></div>
        <div><strong>{summary.reports}</strong><span>signalements à traiter</span></div>
      </div>
      {loading ? <div className="loading-state">Chargement de l'administration…</div> : (
        <div className="admin-sections">
          <section className="admin-section">
            <h2>Vérification des entreprises</h2>
            <p className="settings-help">Confirmez l'existence de l'entreprise avant de lui attribuer le badge vérifié. Les justificatifs doivent être contrôlés en dehors de SiaSia.</p>
            {employers.map((employer) => (
              <article className="admin-card" key={employer.id}>
                <div><h3>{employer.companyName || "Entreprise sans nom"}</h3><p>{employer.fullName} · {employer.email}</p><small>{employer.city || "Ville non renseignée"} · Inscription le {new Date(employer.createdAt).toLocaleDateString("fr-FR")}</small></div>
                <span className={`admin-status admin-status-${employer.status}`}>{employer.status === "verified" ? "Vérifiée" : employer.status === "rejected" ? "Refusée" : "En attente"}</span>
                <div className="admin-actions">
                  {employer.status !== "verified" && <button className="button button-primary" type="button" disabled={saving} onClick={() => update(`/api/admin/employers/${employer.id}/verification`, { status: "verified", note: "Vérification manuelle effectuée par l'administration." }, "Entreprise vérifiée.")}>Vérifier après contrôle</button>}
                  {employer.status !== "rejected" && <button className="button button-outline" type="button" disabled={saving} onClick={() => update(`/api/admin/employers/${employer.id}/verification`, { status: "rejected", note: "Vérification refusée par l'administration." }, "Vérification refusée.")}>Refuser</button>}
                </div>
              </article>
            ))}
            {!employers.length && <p className="admin-empty">Aucune entreprise inscrite.</p>}
          </section>

          <section className="admin-section">
            <h2>Modération des offres</h2>
            {jobs.map((job) => (
              <article className="admin-card" key={job.id}>
                <div><h3>{job.title}</h3><p>{job.company} · {job.location}</p><p>{job.description}</p><small>{job.employerEmail || "Compte recruteur introuvable"} · Entreprise {job.companyStatus === "verified" ? "vérifiée" : "non vérifiée"}</small></div>
                <span className={`admin-status admin-status-${job.status}`}>{job.status === "published" ? "Publiée" : job.status === "rejected" ? "Refusée / retirée" : "En attente"}</span>
                <div className="admin-actions">
                  {job.status === "published" && <Link className="button button-outline" to={`/offres/${job.id}`}>Voir l'offre</Link>}
                  {job.status !== "published" && <button className="button button-primary" type="button" disabled={saving || job.companyStatus !== "verified"} title={job.companyStatus !== "verified" ? "Vérifiez d'abord l'entreprise." : ""} onClick={() => update(`/api/admin/jobs/${job.id}/moderation`, { status: "published" }, "Offre publiée.")}>Approuver</button>}
                  {job.status !== "rejected" && <button className="button button-outline" type="button" disabled={saving} onClick={() => update(`/api/admin/jobs/${job.id}/moderation`, { status: "rejected", note: "Retirée par l'administration." }, "Offre retirée.")}>Refuser / retirer</button>}
                </div>
              </article>
            ))}
            {!jobs.length && <p className="admin-empty">Aucune offre à modérer.</p>}
          </section>

          <section className="admin-section">
            <h2>Signalements d'offres</h2>
            {reports.map((report) => (
              <article className="admin-card" key={report.id}>
                <div><h3>{report.reason} — {report.jobTitle}</h3><p>{report.company}{report.details ? ` · ${report.details}` : ""}</p><small>{report.reporterEmail || "Compte signalant supprimé"} · {new Date(report.createdAt).toLocaleString("fr-FR")}</small></div>
                <div className="admin-actions">
                  {report.jobStatus === "published" && <Link className="button button-outline" to={`/offres/${report.jobId}`}>Voir l'offre</Link>}
                  <button className="button button-primary" type="button" disabled={saving} onClick={() => update(`/api/admin/reports/${report.id}`, { status: "resolved" }, "Signalement traité.")}>Traiter</button>
                  <button className="button button-outline" type="button" disabled={saving} onClick={() => update(`/api/admin/reports/${report.id}`, { status: "dismissed" }, "Signalement classé sans suite.")}>Classer sans suite</button>
                </div>
              </article>
            ))}
            {!reports.length && <p className="admin-empty">Aucun signalement en attente.</p>}
          </section>
        </div>
      )}
    </section>
  );
}
