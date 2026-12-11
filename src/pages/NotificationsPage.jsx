import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageIntro from "../components/PageIntro.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function NotificationsPage() {
  const { request } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    setError("");
    try {
      setNotifications(await request("/api/notifications"));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  async function markAsRead(notification) {
    setError("");
    try {
      await request(`/api/notifications/${notification.id}/read`, { method: "PATCH" });
      setNotifications((current) => current.filter((item) => item.id !== notification.id));
      window.dispatchEvent(new Event("siasia:notifications-updated"));
    } catch (readError) {
      setError(readError.message);
    }
  }

  return (
    <section className="notifications-page page-wrap">
      <PageIntro eyebrow="VOTRE ESPACE" title="Vos" highlight="notifications." description="Retrouvez les nouvelles offres et actualités des entreprises que vous suivez." />
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <div className="loading-state">Chargement des notifications…</div> : notifications.length ? (
        <div className="notifications-list">
          {notifications.map((notification) => (
            <article className="notification-card" key={notification.id}>
              <div><h2>{notification.title}</h2><p>{notification.message}</p><small>{new Date(notification.createdAt).toLocaleString("fr-FR")}</small></div>
              <div className="notification-actions">
                {notification.type === "company_job" && <Link className="button button-primary" to={notification.href} onClick={() => markAsRead(notification)}>Ouvrir l'offre</Link>}
                <button className="button button-outline" type="button" onClick={() => markAsRead(notification)}>Marquer comme lue</button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="empty-state"><strong>Vous êtes à jour.</strong><p>Aucune nouvelle notification pour le moment.</p><Link className="button button-outline" to="/offres">Explorer les offres</Link></div>}
    </section>
  );
}
