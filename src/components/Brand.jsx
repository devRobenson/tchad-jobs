import { Link } from "react-router-dom";

export default function Brand() {
  return (
    <Link className="brand" to="/" aria-label="SiaSia, accueil">
      <span className="brand-image"><img src="/logo-tapsia.jpeg" alt="" /></span>
      <span className="brand-name">SiaSia<small>LES TALENTS DU TCHAD</small></span>
    </Link>
  );
}
