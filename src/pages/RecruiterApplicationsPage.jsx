import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function RecruiterApplicationsPage() {
  const { request } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState("");
  const [deliveryNotice, setDeliveryNotice] = useState("");
  const [messageDrafts, setMessageDrafts] = useState({});

  async function updateStatus(applicationId, status) {
    setUpdating(applicationId);
    setError("");
    try {
      const message = messageDrafts[applicationId] ?? applications.find((application) => application.id === applicationId)?.recruiterMessage ?? "";
      const result = await request(`/api/auth/recruiter/applications/${applicationId}/status`, { method: "PATCH", body: { status, message } });
      setApplications((current) => current.map((application) => application.id === applicationId ? { ...application, status, recruiterMessage: result.recruiterMessage } : application));
      setDeliveryNotice(result.emailNotice || (result.emailSent ? "Le message a été transmis par e-mail au candidat." : ""));
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setUpdating("");
    }
  }

  useEffect(() => {
    let active = true;
    request("/api/auth/recruiter/applications")
      .then((result) => {
        if (active) setApplications(result);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [request]);

  return (
    <section className="applications-page page-wrap">
      <PageIntro eyebrow="ESPACE RECRUTEUR" title="Vos candidatures" highlight="en un seul endroit." description="Consultez les profils des candidats qui ont répondu à vos annonces." />
      {error && <p className="form-error" role="alert">{error}</p>}
      {deliveryNotice && <p className="auth-info" role="status">{deliveryNotice}</p>}
      {loading ? <div className="loading-state">Chargement des candidatures…</div> : applications.length ? (
        <div className="applications-list">
          {applications.map((application) => (
            <article className="application-card" key={application.id}>
              <div className="application-card-heading">
                <div className="candidate-profile-heading">
                  {application.candidatePhoto ? <img className="candidate-avatar" src={application.candidatePhoto} alt="" /> : <span className="candidate-avatar candidate-avatar-initials">{application.candidateName?.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>}
                  <div><span className="eyebrow"><i /> {application.jobTitle}</span><h2>{application.candidateName}</h2></div>
                </div>
                <div className="application-ranking"><strong>{application.matchScore}%</strong><span>Compatibilité</span></div>
              </div>
              {application.candidateSkills && <div className="candidate-skills"><strong>Compétences :</strong> {application.candidateSkills}</div>}
              <div className="application-contact">
                <a href={`mailto:${encodeURIComponent(application.candidateEmail)}`}>{application.candidateEmail}</a>
                {application.candidatePhone && <a href={`tel:${application.candidatePhone.replace(/[^\d+]/g, "")}`}>{application.candidatePhone}</a>}
                {application.candidateCity && <span><Icon name="pin" size={15} />{application.candidateCity}</span>}
              </div>
              {application.candidateHeadline && <p className="candidate-headline">{application.candidateHeadline}</p>}
              {application.message && <p className="application-message">{application.message}</p>}
              <label className="recruiter-message-field">Message au candidat
                <textarea name="recruiterMessage" rows="2" maxLength={1200} value={messageDrafts[application.id] ?? application.recruiterMessage ?? ""} onChange={(event) => setMessageDrafts((current) => ({ ...current, [application.id]: event.target.value }))} placeholder="Ex. Votre dossier nous intéresse. Nous vous contacterons pour un entretien." />
              </label>
              <div className="application-status-row">
                <span>État du suivi</span>
                <select value={application.status || "Reçue"} disabled={updating === application.id} onChange={(event) => updateStatus(application.id, event.target.value)}>
                  {["Reçue", "En étude", "Entretien", "Retenue", "Refusée"].map((status) => <option key={status}>{status}</option>)}
                </select>
                <span className="application-date">{new Date(application.submittedAt).toLocaleDateString("fr-FR")}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state"><span className="empty-icon"><Icon name="users" size={22} /></span><strong>Pas encore de candidature.</strong><p>Les réponses aux offres publiées par votre entreprise apparaîtront ici.</p><Link className="button button-primary" to="/recruteurs">Publier une offre <Icon name="arrow" size={16} /></Link></div>
      )}
    </section>
  );
}
