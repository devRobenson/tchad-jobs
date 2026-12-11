import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { request } = useAuth();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const token = searchParams.get("token") || "";

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const formData = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (formData.password !== formData.confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    setSubmitting(true);
    try {
      await request("/api/auth/reset-password", { method: "POST", body: { token, password: formData.password } });
      navigate("/connexion", { replace: true, state: { message: "Mot de passe modifié. Vous pouvez vous connecter." } });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Choisissez un nouveau mot de passe." description="Le lien de réinitialisation expire après 30 minutes et ne peut être utilisé qu'une seule fois.">
      {!token ? <p className="form-error" role="alert">Le lien de récupération est incomplet ou invalide.</p> : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Nouveau mot de passe<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
          <label>Confirmer le mot de passe<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
          <p className="password-hint">12 caractères minimum, avec au moins trois types de caractères.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary auth-submit" type="submit" disabled={submitting}>{submitting ? "Mise à jour…" : "Enregistrer le mot de passe"}</button>
        </form>
      )}
      <div className="auth-switch"><Link to="/connexion">Retour à la connexion</Link></div>
    </AuthLayout>
  );
}
