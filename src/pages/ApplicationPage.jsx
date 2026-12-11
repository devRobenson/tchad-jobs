import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function ApplicationPage({ jobs, loading, onSubmit }) {
  const { jobId } = useParams();
  const { user } = useAuth();
  const job = jobs.find((item) => item.id === jobId);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form).entries());
    try {
      await onSubmit(jobId, formData);
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="page-wrap loading-state page-state">Chargement de l'offre…</div>;
  if (!job) return <div className="page-wrap empty-state page-state"><strong>Cette offre n'est pas disponible.</strong><Link className="button button-primary" to="/offres">Retour aux offres</Link></div>;
  if (user.role !== "candidate") return <div className="page-wrap empty-state page-state"><strong>La candidature est réservée aux comptes candidats.</strong><Link className="button button-primary" to="/recruteurs">Accéder à votre espace recruteur</Link></div>;

  if (submitted) {
    return (
      <section className="form-page page-wrap">
        <div className="success-panel">
          <span className="success-icon"><Icon name="check" size={26} /></span>
          <span className="eyebrow"><i /> CANDIDATURE ENREGISTRÉE</span>
          <h1>Merci pour votre candidature.</h1>
          <p>Votre candidature pour <strong>{job.title}</strong> a été enregistrée sur SiaSia et est visible dans l'espace recruteur de l'entreprise.</p>
          <Link className="button button-primary" to="/offres">Découvrir d'autres offres <Icon name="arrow" size={17} /></Link>
        </div>
      </section>
    );
  }

  return (
    <section className="form-page page-wrap">
      <Link className="back-link" to={`/offres/${job.id}`}>← Retour à l'offre</Link>
      <div className="form-panel">
        <PageIntro eyebrow="CANDIDATURE" title="Faites le premier" highlight="pas." description={`Vous postulez à « ${job.title} » chez ${job.company}.`} />
        <div className="candidate-summary"><strong>{user.fullName}</strong><span>{user.email}{user.phone ? ` · ${user.phone}` : ""}</span><Link to="/parametres">Modifier mon profil</Link></div>
        <form className="form-grid" onSubmit={handleSubmit}>
          <label>Message de motivation <span className="optional">(facultatif)</span><textarea name="message" rows="5" placeholder="Présentez brièvement votre parcours et votre motivation…" maxLength={1200} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary form-submit" type="submit" disabled={submitting}>{submitting ? "Envoi en cours…" : "Envoyer ma candidature"} <Icon name="arrow" size={17} /></button>
          <p className="form-disclaimer">Votre candidature et vos coordonnées sont accessibles au recruteur propriétaire de l'offre dans son espace SiaSia.</p>
        </form>
      </div>
    </section>
  );
}
