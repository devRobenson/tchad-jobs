import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function CandidateApplicationsPage() {
  const { request } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    request("/api/auth/candidate/applications")
      .then((result) => { if (active) setApplications(result); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request]);

  return (
    <section className="applications-page page-wrap">
      <PageIntro eyebrow="MON ESPACE CANDIDAT" title="Suivez vos" highlight="candidatures." description="Retrouvez toutes vos demandes et leur avancement." />
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <div className="loading-state">Chargement de vos candidatures…</div> : applications.length ? (
        <div className="applications-list">
          {applications.map((application) => (
            <article className="application-card candidate-application-card" key={application.id}>
              <div className="application-card-heading">
                <div><span className="eyebrow"><i /> {application.company}</span><h2>{application.jobTitle}</h2></div>
                <span className={`status-pill status-${application.status?.toLowerCase().replace(/\s+/g, "-")}`}>{application.status}</span>
              </div>
              <div className="application-contact"><span><Icon name="pin" size={15} />{application.location}</span><span>{application.category} · {application.type}</span><span>Postulé le {new Date(application.submittedAt).toLocaleDateString("fr-FR")}</span></div>
              {application.recruiterMessage && <p className="application-message"><strong>Message de l'entreprise :</strong><br />{application.recruiterMessage}</p>}
              <Link className="text-link" to={`/offres/${application.jobId}`}>Voir l'offre <Icon name="arrow" size={16} /></Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state"><span className="empty-icon"><Icon name="briefcase" size={22} /></span><strong>Aucune candidature pour le moment.</strong><p>Explorez les offres et envoyez votre première candidature.</p><Link className="button button-primary" to="/offres">Voir les offres <Icon name="arrow" size={16} /></Link></div>
      )}
    </section>
  );
}
