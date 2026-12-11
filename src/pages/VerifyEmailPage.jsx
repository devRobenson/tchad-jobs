import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout.jsx";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { request } = useAuth();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const token = searchParams.get("token") || "";

  async function verifyEmail() {
    setError("");
    setSubmitting(true);
    try {
      await request("/api/auth/verify-email", { method: "POST", body: { token } });
      navigate("/", { replace: true });
    } catch (verifyError) {
      setError(verifyError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Confirmez votre e-mail." description="Cette étape protège votre compte et permet de récupérer l'accès si vous perdez votre téléphone.">
      {!token ? <p className="form-error" role="alert">Le lien de vérification est incomplet ou invalide.</p> : (
        <button className="button button-primary auth-submit" type="button" onClick={verifyEmail} disabled={submitting}>{submitting ? "Vérification…" : "Confirmer mon adresse"} <Icon name="check" size={17} /></button>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="auth-switch"><Link to="/connexion">Retour à la connexion</Link></div>
    </AuthLayout>
  );
}
