import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout.jsx";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function LoginPage() {
  const { request } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await request("/api/auth/login", { method: "POST", body: formData });
      navigate(location.state?.from || "/", { replace: true });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Bon retour." description="Connectez-vous pour accéder à votre espace SiaSia.">
      <form className="auth-form" onSubmit={handleSubmit}>
        {location.state?.message && <p className="auth-info" role="status">{location.state.message}</p>}
        <label>Adresse e-mail<input name="email" type="email" autoComplete="email" placeholder="vous@exemple.com" required maxLength={254} /></label>
        <label>Mot de passe<input name="password" type="password" autoComplete="current-password" placeholder="Votre mot de passe" required maxLength={128} /></label>
        <div className="auth-forgot-row"><span>Accès protégé</span><Link to="/recuperer">Mot de passe oublié ?</Link></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>{submitting ? "Connexion…" : "Se connecter"} <Icon name="arrow" size={17} /></button>
      </form>
      <div className="auth-switch">Nouveau sur SiaSia ? <Link to="/inscription">Créer un compte</Link></div>
    </AuthLayout>
  );
}
