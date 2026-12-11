import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="not-found page-wrap">
      <span>404</span>
      <h1>Cette page n'existe pas.</h1>
      <p>Le lien a peut-être changé. Retrouvez les offres depuis l'accueil.</p>
      <Link className="button button-primary" to="/">Retour à l'accueil</Link>
    </section>
  );
}
