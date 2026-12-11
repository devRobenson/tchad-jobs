import Brand from "./Brand.jsx";
import SiteFooter from "./SiteFooter.jsx";

export default function AuthLayout({ title, description, children }) {
  return (
    <div className="auth-shell">
      <main className="auth-page">
        <section className="auth-aside">
          <Brand />
          <div className="auth-aside-copy">
            <span className="eyebrow eyebrow-light"><i /> LES TALENTS DU TCHAD</span>
            <h1>Un nouveau chapitre professionnel commence ici.</h1>
            <p>Un espace dédié aux candidats et aux employeurs qui construisent l'avenir du Tchad.</p>
          </div>
        </section>
        <section className="auth-main">
          <div className="auth-card">
            <Brand />
            <div className="auth-heading">
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
            {children}
            <p className="auth-legal">En continuant, vous acceptez les règles de sécurité et de respect de SiaSia.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
