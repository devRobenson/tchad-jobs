import { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../components/AuthLayout.jsx";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

function localLink(url) {
  if (!url) return "";
  const parsed = new URL(url, window.location.origin);
  return `${parsed.pathname}${parsed.search}`;
}

export default function RegisterPage() {
  const { request } = useAuth();
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = Object.fromEntries(new FormData(event.currentTarget).entries());
    formData.adultConfirmed = formData.adultConfirmed === "on";
    formData.termsAccepted = formData.termsAccepted === "on";
    try {
      setResult(await request("/api/auth/register", { method: "POST", body: formData }));
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    const verifyPath = localLink(result.devVerificationUrl);
    return (
      <AuthLayout title="Vérifiez votre boîte e-mail." description={result.message}>
        {result.recoveryCodes?.length > 0 && (
          <section className="recovery-code-panel">
            <h3>Gardez vos codes de secours</h3>
            <p>Ils ne seront affichés qu'une seule fois. Rangez-les dans un endroit privé, séparé de votre téléphone.</p>
            <div className="recovery-code-list">{result.recoveryCodes.map((code) => <code key={code}>{code}</code>)}</div>
          </section>
        )}
        {verifyPath ? (
          <Link className="button button-primary auth-submit" to={verifyPath}>Vérifier mon adresse e-mail <Icon name="arrow" size={17} /></Link>
        ) : <p className="auth-info" role="status">Consultez le message envoyé à votre adresse e-mail avant de vous connecter.</p>}
        <div className="auth-switch"><Link to="/connexion">Retour à la connexion</Link></div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Créez votre compte." description="Un compte personnel pour trouver un emploi ou recruter. Réservé aux personnes de 18 ans et plus.">
      <form className="auth-form auth-form-register" onSubmit={handleSubmit}>
        <div className="auth-field-row">
          <label>Nom complet<input name="fullName" autoComplete="name" placeholder="Ex. Amina Mahamat" required maxLength={100} /></label>
          <label>Profil<select name="role" required defaultValue="candidate"><option value="candidate">Chercheur·se d'emploi</option><option value="employer">Employeur / recruteur</option></select></label>
        </div>
        <label>Adresse e-mail<input name="email" type="email" autoComplete="email" placeholder="vous@exemple.com" required maxLength={254} /></label>
        <div className="auth-field-row">
          <label>Téléphone <span className="optional">(facultatif)</span><input name="phone" type="tel" autoComplete="tel" placeholder="+235 ..." maxLength={25} /></label>
          <label>Date de naissance<input name="birthDate" type="date" autoComplete="bday" required /></label>
        </div>
        <label className="company-field">Nom de l'entreprise <span className="optional">(pour les recruteurs)</span><input name="companyName" placeholder="Nom légal de votre entreprise" maxLength={120} /></label>
        <label>Mot de passe<input name="password" type="password" autoComplete="new-password" placeholder="12 caractères minimum" required minLength={12} maxLength={128} /></label>
        <p className="password-hint">Au moins 12 caractères, avec 3 types de caractères (majuscules, minuscules, chiffres, symboles).</p>
        <label className="checkbox-label"><input name="adultConfirmed" type="checkbox" required /><span>Je confirme avoir au moins 18 ans. Ma date de naissance n'est pas conservée.</span></label>
        <label className="checkbox-label"><input name="termsAccepted" type="checkbox" required /><span>J'accepte les règles d'utilisation et la politique de confidentialité de SiaSia.</span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>{submitting ? "Création du compte…" : "Créer mon compte"} <Icon name="arrow" size={17} /></button>
      </form>
      <div className="auth-switch">Vous avez déjà un compte ? <Link to="/connexion">Se connecter</Link></div>
    </AuthLayout>
  );
}
