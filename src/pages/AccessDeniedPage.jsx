import { Link } from "react-router-dom";

export default function AccessDeniedPage() {
  return (
    <section className="not-found page-wrap">
      <span>403</span>
      <h1>Cette section est réservée aux recruteurs.</h1>
      <p>Votre compte n'a pas le rôle nécessaire pour consulter cette page.</p>
      <Link className="button button-primary" to="/">Retour à l'accueil</Link>
    </section>
  );
}
