import { Link } from "react-router-dom";
import Brand from "./Brand.jsx";

export default function SiteFooter({ employer = false, admin = false }) {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-about">
          <Brand />
          <p>Les talents d'ici,<br />les opportunités d'ici.</p>
        </div>
        <div className="footer-column">
          <strong>Découvrir</strong>
          <Link to="/offres">Toutes les offres</Link>
          <Link to="/a-propos">À propos de SiaSia</Link>
          <Link to="/legal/confidentialite">Confidentialité</Link>
          <Link to="/legal/conditions">Conditions d'utilisation</Link>
        </div>
        <div className="footer-column">
          <strong>{admin ? "Administration" : employer ? "Employeurs" : "Candidats"}</strong>
          {admin ? (
            <Link to="/admin">Modérer la plateforme</Link>
          ) : employer ? (
            <>
              <Link to="/recruteurs">Publier une offre</Link>
              <Link to="/recruteurs/candidatures">Gérer les candidatures</Link>
            </>
          ) : (
            <>
              <Link to="/mes-candidatures">Mes candidatures</Link>
              <Link to="/parametres">Compétences & profil</Link>
            </>
          )}
        </div>
        <div className="footer-location"><span className="flag"><i /><i /><i /></span><span>Imaginé au Tchad</span></div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} SiaSia. Tous droits réservés.</span>
        <span>Contact : auprès de l'administrateur</span>
      </div>
    </footer>
  );
}
