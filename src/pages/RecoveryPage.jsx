import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout.jsx";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function RecoveryPage() {
  const { request } = useAuth();
  const navigate = useNavigate();
  const [emailResult, setEmailResult] = useState(null);
  const [codeResult, setCodeResult] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function requestReset(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      setEmailResult(await request("/api/auth/forgot-password", { method: "POST", body: formData }));
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function recoverWithCode(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const result = await request("/api/auth/recover-with-code", { method: "POST", body: formData });
      setCodeResult(result.message);
      window.setTimeout(() => navigate("/connexion", { replace: true }), 1400);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  const resetPath = emailResult?.devResetUrl
    ? `${new URL(emailResult.devResetUrl, window.location.origin).pathname}${new URL(emailResult.devResetUrl, window.location.origin).search}`
    : "";

  return (
    <AuthLayout title="Récupérez votre compte." description="Vous avez perdu votre téléphone ? Votre adresse e-mail vérifiée ou un code de secours permet de retrouver l'accès.">
      <form className="auth-form" onSubmit={requestReset}>
        <h3 className="auth-subheading">Recevoir un lien par e-mail</h3>
        <label>Adresse e-mail du compte<input name="email" type="email" autoComplete="email" placeholder="vous@exemple.com" required maxLength={254} /></label>
        <button className="button button-outline auth-submit" type="submit" disabled={submitting}>{submitting ? "Envoi…" : "Envoyer les instructions"} <Icon name="arrow" size={17} /></button>
        {emailResult && <div className="auth-info" role="status"><p>{emailResult.message}</p>{resetPath && <Link to={resetPath}>Continuer avec le lien de démonstration</Link>}</div>}
      </form>
      <div className="auth-separator"><span>OU UTILISER UN CODE DE SECOURS</span></div>
      <form className="auth-form" onSubmit={recoverWithCode}>
        <label>Adresse e-mail<input name="email" type="email" autoComplete="email" placeholder="vous@exemple.com" required maxLength={254} /></label>
        <label>Code de secours<input name="code" autoComplete="off" placeholder="XXXXXX-XXXXXX-XXXXXX" required maxLength={40} /></label>
        <label>Nouveau mot de passe<input name="password" type="password" autoComplete="new-password" placeholder="12 caractères minimum" required minLength={12} maxLength={128} /></label>
        <p className="password-hint">Un code ne peut être utilisé qu'une seule fois.</p>
        {codeResult && <p className="auth-info" role="status">{codeResult}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>Réinitialiser le mot de passe <Icon name="arrow" size={17} /></button>
      </form>
      <div className="auth-switch"><Link to="/connexion">Retour à la connexion</Link></div>
    </AuthLayout>
  );
}
