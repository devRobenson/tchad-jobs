import { useNavigate } from "react-router-dom";
import Icon from "./Icon.jsx";

export default function JobCard({ job, saved = false, onToggleSave }) {
  const navigate = useNavigate();
  const isNew = job.createdAt && Date.now() - new Date(job.createdAt).getTime() < 3 * 24 * 60 * 60 * 1000;

  function openJob() {
    if (window.location.pathname === "/offres") {
      sessionStorage.setItem("siasia:offers-scroll", String(window.scrollY));
    }
    navigate(`/offres/${job.id}`);
  }

  return (
    <article className="job-card job-card-interactive" onClick={openJob} onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openJob();
      }
    }} role="link" tabIndex={0} aria-label={`${job.title}, ${job.company}, ${job.location}`}>
      <div className="job-card-topline">
        <div className={`company-mark mark-${job.color || "green"}`} aria-hidden="true">
          {job.initials || job.company.slice(0, 2).toUpperCase()}
        </div>
        <div className="job-badges">
          {isNew && <span className="job-new-badge">Nouveau</span>}
          {onToggleSave && <button className={`job-save-button ${saved ? "job-saved" : ""}`} type="button" onClick={(event) => { event.stopPropagation(); onToggleSave(job.id); }} aria-pressed={saved}>{saved ? "Sauvegardée" : "Sauvegarder"}</button>}
        </div>
      </div>
      <div className="job-card-content">
        <div className="job-card-company">{job.company}{job.companyVerified && <span className="verified-badge">Vérifiée</span>}</div>
        <h3>{job.title}</h3>
        <div className="job-meta">
          <span><Icon name="pin" size={15} />{job.location}</span>
          <span><Icon name="briefcase" size={15} />{job.type}</span>
        </div>
        <div className="job-card-bottom">
          <div>
            <strong>{job.salary}</strong>
            {job.createdAt && <span>Publié le {new Date(job.createdAt).toLocaleDateString("fr-FR")}</span>}
            {job.deadline && <span>Date limite : {new Date(`${job.deadline}T00:00:00`).toLocaleDateString("fr-FR")}</span>}
          </div>
          <span className="apply-arrow" aria-hidden="true"><Icon name="arrow" size={18} /></span>
        </div>
      </div>
    </article>
  );
}
