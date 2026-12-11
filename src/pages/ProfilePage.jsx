import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function ProfilePage() {
  const { user, request } = useAuth();
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoMessage, setPhotoMessage] = useState("");
  const [subscriptions, setSubscriptions] = useState([]);
  const [companyName, setCompanyName] = useState("");
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [noteMessage, setNoteMessage] = useState("");
  const [activeTab, setActiveTab] = useState("informations");
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState((user.skills || "").split(",").map((item) => item.trim()).filter(Boolean));
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const completionFields = [user.fullName, user.email, user.phone, user.city, user.headline || user.companyName, user.bio, user.photoPath, (user.skills || "")];
  const completion = Math.round((completionFields.filter((value) => Boolean(value?.toString().trim())).length / completionFields.length) * 100);
  const passwordCategoryCount = [
    /[a-z]/.test(newPassword),
    /[A-Z]/.test(newPassword),
    /\d/.test(newPassword),
    /[^a-zA-Z0-9]/.test(newPassword),
  ].filter(Boolean).length;

  useEffect(() => {
    document.documentElement.dataset.theme = user.theme || "light";
  }, [user.theme]);

  useEffect(() => {
    if (user.role === "candidate") {
      request("/api/auth/subscriptions").then(setSubscriptions).catch((loadError) => setError(loadError.message));
      request("/api/jobs").then((jobs) => {
        setCompanySuggestions([...new Set(jobs.map((job) => job.company))].sort((a, b) => a.localeCompare(b)));
      }).catch((loadError) => setError(loadError.message));
    } else if (user.role === "employer") {
      request("/api/auth/company/notes").then(setNotes).catch((loadError) => setError(loadError.message));
    }
  }, [request, user.role]);

  async function uploadPhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setSaving(true);
    setPhotoMessage("");
    setError("");
    const form = new FormData();
    form.append("photo", file);
    try {
      await request("/api/auth/profile/photo", { method: "POST", body: form });
      setPhotoMessage("Votre photo de profil a été mise à jour.");
    } catch (photoError) {
      setError(photoError.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setProfileMessage("");
    const formData = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (user.role !== "employer") formData.skills = skills.join(", ");
    formData.privacyProfile = event.currentTarget.elements.privacyProfile.checked;
    formData.notificationsEnabled = event.currentTarget.elements.notificationsEnabled.checked;
    try {
      await request("/api/auth/profile", { method: "PATCH", body: formData });
      setProfileMessage("Votre profil a été mis à jour.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setPasswordMessage("");
    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form).entries());
    if (formData.newPassword !== formData.confirmPassword) {
      setError("Les nouveaux mots de passe ne correspondent pas.");
      setSaving(false);
      return;
    }

    try {
      const result = await request("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: formData.currentPassword, newPassword: formData.newPassword },
      });
      setPasswordMessage(result.message);
      form.reset();
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccount(event) {
    event.preventDefault();
    if (!window.confirm("Cette action supprimera définitivement votre compte, vos candidatures, vos abonnements et vos données associées.")) return;
    setSaving(true);
    setError("");
    try {
      await request("/api/auth/account", {
        method: "DELETE",
        body: { password: new FormData(event.currentTarget).get("password") },
      });
      window.location.assign("/connexion");
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setSaving(false);
    }
  }

  async function refreshRecoveryCodes(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setRecoveryCodes([]);
    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form).entries());
    try {
      const result = await request("/api/auth/recovery-codes", { method: "POST", body: formData });
      setRecoveryCodes(result.recoveryCodes);
      form.reset();
    } catch (codeError) {
      setError(codeError.message);
    } finally {
      setSaving(false);
    }
  }

  async function subscribeToCompany(event) {
    event.preventDefault();
    if (!companyName.trim()) return;
    setSaving(true);
    setError("");
    try {
      await request("/api/auth/subscriptions", { method: "POST", body: { companyName: companyName.trim() } });
      setSubscriptions((current) => [...current, { companyName: companyName.trim() }].sort((a, b) => a.companyName.localeCompare(b.companyName)));
      setCompanyName("");
    } catch (subscriptionError) {
      setError(subscriptionError.message);
    } finally {
      setSaving(false);
    }
  }

  async function unsubscribe(companyNameToRemove) {
    setSaving(true);
    setError("");
    try {
      await request(`/api/auth/subscriptions/${encodeURIComponent(companyNameToRemove)}`, { method: "DELETE" });
      setSubscriptions((current) => current.filter((item) => item.companyName !== companyNameToRemove));
    } catch (subscriptionError) {
      setError(subscriptionError.message);
    } finally {
      setSaving(false);
    }
  }

  async function publishNote(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNoteMessage("");
    const formData = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const note = await request("/api/auth/company/notes", { method: "POST", body: formData });
      setNotes((current) => [note, ...current]);
      event.currentTarget.reset();
      setNoteMessage("Votre note entreprise a été publiée.");
    } catch (noteError) {
      setError(noteError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="settings-page page-wrap" data-active-tab={activeTab}>
      <section className="profile-summary-card">
        <div className="profile-summary-user">
          {user.photoPath ? <img src={user.photoPath} alt="" /> : <span>{user.fullName?.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>}
          <div><h1>{user.fullName}</h1><p>{user.role === "admin" ? "Administration SiaSia" : user.role === "employer" ? user.companyName : user.headline || "Intitulé professionnel non renseigné"}</p><small>{user.emailVerified ? "E-mail vérifié" : "E-mail non vérifié"} · {user.email}</small></div>
        </div>
        <div className="profile-completion"><div><strong>Profil complété à {completion} %</strong><span>{completion < 100 ? "Prochaine étape : renseigner les champs manquants." : "Votre profil est complet."}</span></div><progress max="100" value={completion} /></div>
      </section>
      {user.role === "employer" && <p className={`verification-notice verification-${user.companyVerificationStatus}`}>{user.companyVerificationStatus === "verified" ? "Votre entreprise est vérifiée : vos actualités peuvent être publiées." : user.companyVerificationStatus === "rejected" ? "La vérification de votre entreprise a été refusée. Contactez l'administration pour en savoir plus." : "Votre entreprise est en attente de vérification. Les offres et actualités ne seront visibles qu'après validation."}</p>}
      <nav className="profile-tabs" aria-label="Paramètres du profil">
        {[["informations","Informations"],["securite","Sécurité"],["abonnements","Abonnements"],["preferences","Préférences"]].map(([id,label]) => <button type="button" key={id} className={activeTab === id ? "active" : ""} onClick={() => setActiveTab(id)}>{label}</button>)}
      </nav>
      {error && <p className="form-error settings-error" role="alert">{error}</p>}
      <div className="settings-grid" data-active-tab={activeTab}>
        <section className="settings-card" data-profile-tab="informations preferences">
          <div className="settings-card-heading"><span className="eyebrow"><i /> PROFIL</span><span className="role-badge">{user.role === "admin" ? "Administrateur" : user.role === "employer" ? "Recruteur" : "Candidat"}</span></div>
          <div className="profile-photo-row">
            <label className="profile-photo" aria-label="Changer ma photo">
              {user.photoPath ? <img src={user.photoPath} alt={`Photo de ${user.fullName}`} /> : <span>{user.fullName?.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPhoto} />
              <b>Changer</b>
            </label>
            <div><strong>{user.fullName}</strong><p>Photo visible uniquement selon vos réglages de confidentialité.</p></div>
          </div>
          {photoMessage && <p className="auth-info" role="status">{photoMessage}</p>}
          <p className="settings-account-email">{user.email} · {user.emailVerified ? "e-mail vérifié" : "e-mail non vérifié"}</p>
          <p className="settings-age-note">Compte réservé aux 18 ans et plus. Votre date de naissance n'est pas conservée.</p>
          <form id="profile-form" className="form-grid" onSubmit={saveProfile}>
            <label>Nom complet<input name="fullName" defaultValue={user.fullName} required maxLength={100} /></label>
            <label>E-mail du compte<input value={user.email} readOnly aria-readonly="true" /></label>
            <div className="form-row">
              <label>Téléphone<input name="phone" type="tel" defaultValue={user.phone} placeholder="+235 ..." maxLength={25} /></label>
              <label>Ville ou région<input name="city" defaultValue={user.city} placeholder="Ex. N'Djamena" maxLength={80} /></label>
            </div>
            {user.role === "employer" ? (
              <label>Entreprise<input name="companyName" defaultValue={user.companyName} required maxLength={120} /></label>
            ) : (
              <>
                <label>Intitulé professionnel<input name="headline" defaultValue={user.headline} placeholder="Ex. Développeuse web" maxLength={120} /></label>
                <fieldset className="skill-field"><legend>Compétences</legend>
                  <div className="skill-chips">{skills.map((skill) => <span key={skill}>{skill}<button type="button" aria-label={`Supprimer ${skill}`} onClick={() => setSkills((current) => current.filter((item) => item !== skill))}>×</button></span>)}</div>
                  <input value={skillInput} maxLength={60} placeholder="Saisissez une compétence puis Entrée" onChange={(event) => setSkillInput(event.target.value)} onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === ",") {
                      event.preventDefault();
                      const nextSkill = skillInput.trim().replace(/,$/, "");
                      if (nextSkill && !skills.some((item) => item.toLocaleLowerCase("fr") === nextSkill.toLocaleLowerCase("fr"))) setSkills((current) => [...current, nextSkill]);
                      setSkillInput("");
                    }
                  }} />
                </fieldset>
              </>
            )}
            <label>Présentation <span className="optional">(facultatif)</span><textarea name="bio" defaultValue={user.bio} rows="4" placeholder="Présentez brièvement votre expérience…" maxLength={700} /></label>
            <div className="form-row">
              <label>Thème de l'application
                <select name="theme" defaultValue={user.theme || "light"}>
                  <option value="light">Clair</option>
                  <option value="dark">Sombre</option>
                  <option value="contrast">Contraste élevé</option>
                </select>
              </label>
            </div>
            <label className="checkbox-label"><input name="privacyProfile" type="checkbox" defaultChecked={user.privacyProfile !== false} />Afficher mon profil aux recruteurs ayant une offre correspondante</label>
            <label className="checkbox-label"><input name="notificationsEnabled" type="checkbox" defaultChecked={user.notificationsEnabled !== false} />Recevoir les notifications de recrutement et les nouvelles publications</label>
            {profileMessage && <p className="auth-info" role="status">{profileMessage}</p>}
            <button className="button button-primary form-submit" type="submit" disabled={saving}>Enregistrer mon profil</button>
          </form>
        </section>

        <div className="settings-security">
          <section className="settings-card" data-profile-tab="securite">
            <span className="eyebrow"><i /> SÉCURITÉ</span>
            <h2>Changer le mot de passe</h2>
            <form className="form-grid" onSubmit={changePassword}>
              <label>Mot de passe actuel<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} /></label>
              <label>Nouveau mot de passe
                <div className="password-control"><input name="newPassword" type={showPassword ? "text" : "password"} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" required minLength={12} maxLength={128} /><button type="button" onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? "Masquer" : "Afficher"}</button></div>
              </label>
              <label>Confirmer le nouveau mot de passe<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
              <div className="password-criteria">
                <span className={newPassword.length >= 12 ? "valid" : ""}>12 caractères</span>
                <span className={/[a-z]/.test(newPassword) ? "valid" : ""}>Minuscules</span>
                <span className={/[A-Z]/.test(newPassword) ? "valid" : ""}>Majuscules</span>
                <span className={/\d/.test(newPassword) ? "valid" : ""}>Chiffres</span>
                <span className={/[^a-zA-Z0-9]/.test(newPassword) ? "valid" : ""}>Symboles</span>
                <span className={passwordCategoryCount >= 3 ? "valid" : ""}>Au moins 3 critères</span>
              </div>
              <p className="password-hint">12 caractères minimum et au moins trois types de caractères. Les autres sessions seront fermées.</p>
              {passwordMessage && <p className="auth-info" role="status">{passwordMessage}</p>}
              <button className="button button-outline form-submit" type="submit" disabled={saving}>Mettre à jour</button>
            </form>
          </section>
          <section className="settings-card" data-profile-tab="securite">
            <span className="eyebrow"><i /> RÉCUPÉRATION</span>
            <h2>Codes de secours</h2>
            <p className="settings-help">Si vous perdez l'accès à votre téléphone et à votre e-mail, un code inutilisé permet de réinitialiser votre mot de passe.</p>
            <form className="recovery-refresh-form" onSubmit={refreshRecoveryCodes}>
              <label>Confirmez votre mot de passe<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
              <button className="button button-outline" type="submit" disabled={saving}>Générer de nouveaux codes</button>
            </form>
            {recoveryCodes.length > 0 && <div className="recovery-code-panel"><p>Conservez ces nouveaux codes en lieu sûr. Les anciens ne fonctionnent plus.</p><div className="recovery-code-list">{recoveryCodes.map((code) => <code key={code}>{code}</code>)}</div></div>}
          </section>
          {user.role === "candidate" ? (
            <section className="settings-card" data-profile-tab="abonnements">
              <span className="eyebrow"><i /> ABONNEMENTS</span>
              <h2>Suivre des entreprises</h2>
              <p className="settings-help">Recevez des informations lorsqu'une entreprise suivie publie une offre ou une actualité.</p>
              <form className="subscription-form" onSubmit={subscribeToCompany}>
                <input list="company-suggestions" value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="Rechercher une entreprise" maxLength={120} />
                <datalist id="company-suggestions">{companySuggestions.filter((name) => name.toLocaleLowerCase("fr").includes(companyName.toLocaleLowerCase("fr"))).slice(0, 6).map((name) => <option key={name} value={name} />)}</datalist>
                <button className="button button-outline" type="submit" disabled={saving}>S'abonner</button>
              </form>
              <div className="subscription-list">
                {subscriptions.map((subscription) => (
                  <div key={subscription.companyName}><strong>{subscription.companyName}</strong><button type="button" onClick={() => unsubscribe(subscription.companyName)}>Se désabonner</button></div>
                ))}
                {!subscriptions.length && <p className="settings-help">Aucun abonnement pour le moment.</p>}
              </div>
            </section>
          ) : user.role === "employer" ? (
            <section className="settings-card" data-profile-tab="preferences">
              <span className="eyebrow"><i /> NOTES ENTREPRISE</span>
              <h2>Partager une information</h2>
              <form className="form-grid" onSubmit={publishNote}>
                <label>Titre<input name="title" required maxLength={120} placeholder="Ex. Recrutements du trimestre" /></label>
                <label>Information<textarea name="content" required rows="4" maxLength={1500} placeholder="Annoncez une actualité ou une nouvelle opportunité…" /></label>
                {noteMessage && <p className="auth-info" role="status">{noteMessage}</p>}
                <button className="button button-outline form-submit" type="submit" disabled={saving || user.companyVerificationStatus !== "verified"}>Publier la note</button>
              </form>
              <div className="company-notes-list">{notes.map((note) => <article key={note.id}><strong>{note.title}</strong><p>{note.content}</p></article>)}</div>
            </section>
          ) : null}
          <section className="settings-card" data-profile-tab="preferences">
            <span className="eyebrow"><i /> AIDE & CONFIDENTIALITÉ</span>
            <h2>Centre d'assistance</h2>
            <details><summary>Comment postuler à une offre ?</summary><p>Ouvrez une offre, cliquez sur « Postuler », puis ajoutez votre message de motivation. Suivez l'avancement depuis « Mes candidatures ».</p></details>
            <details><summary>Comment protéger mon compte ?</summary><p>Utilisez un mot de passe unique d'au moins 12 caractères, conservez vos codes de secours hors ligne et ne partagez jamais vos identifiants.</p></details>
            <details><summary>Confidentialité des données</summary><p>SiaSia conserve votre profil, vos candidatures et vos préférences sur la base locale. Votre profil est accessible aux recruteurs uniquement dans le cadre des candidatures que vous envoyez. Vos données ne sont pas vendues ni utilisées pour des publicités tierces. Vous pouvez retirer vos abonnements ou supprimer définitivement votre compte depuis cette page.</p></details>
          </section>
          {user.role !== "admin" && <section className="settings-card danger-zone" data-profile-tab="securite">
            <span className="eyebrow"><i /> ZONE DE SUPPRESSION</span>
            <h2>Supprimer mon compte</h2>
            <p className="settings-help">Cette opération est définitive. Le profil, les candidatures, les abonnements et les données d'entreprise associés seront supprimés.</p>
            <form className="recovery-refresh-form" onSubmit={deleteAccount}>
              <label>Mot de passe actuel<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
              <button className="button button-danger" type="submit" disabled={saving}>Supprimer définitivement</button>
            </form>
          </section>}
          {user.role === "employer" && <Link className="button button-primary settings-applications-link" data-profile-tab="securite" to="/recruteurs/candidatures">Gérer les candidatures <Icon name="arrow" size={16} /></Link>}
        </div>
      </div>
      <div className="profile-save-bar"><span role={error ? "alert" : "status"}>{error || profileMessage || "Vos modifications ne sont enregistrées qu'après validation."}</span><button className="button button-primary" type="button" disabled={saving} onClick={() => document.getElementById("profile-form")?.requestSubmit()}>{saving ? "Enregistrement…" : "Enregistrer"}</button></div>
    </div>
  );
}
