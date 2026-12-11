import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import Brand from "./Brand.jsx";
import Icon from "./Icon.jsx";
import SiteFooter from "./SiteFooter.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function SiteLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [notificationCount, setNotificationCount] = useState(0);
  const [notificationError, setNotificationError] = useState("");
  const { user, request } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === "/";
  const isOffers = location.pathname === "/offres";
  const isAbout = location.pathname === "/a-propos";
  const employer = user?.role === "employer";
  const admin = user?.role === "admin";
  const links = [
    { to: "/", label: "Accueil", end: true },
    { to: "/offres", label: "Offres d'emploi" },
    { to: "/a-propos", label: "À propos" },
    { to: "/notifications", label: notificationCount ? `Notifications (${notificationCount})` : "Notifications" },
    ...(employer ? [
      { to: "/recruteurs", label: "Publier une offre" },
    ] : []),
    ...(admin ? [{ to: "/admin", label: "Administration" }] : []),
  ];

  async function logout() {
    setLogoutError("");
    try {
      await request("/api/auth/logout", { method: "POST" });
      navigate("/connexion", { replace: true });
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  useEffect(() => {
    let active = true;
    const refreshNotifications = () => request("/api/notifications")
      .then((notifications) => {
        if (active) {
          setNotificationCount(notifications.length);
          setNotificationError("");
        }
      })
      .catch((error) => {
        if (active) setNotificationError(error.message);
      });
    refreshNotifications();
    window.addEventListener("siasia:notifications-updated", refreshNotifications);
    return () => {
      active = false;
      window.removeEventListener("siasia:notifications-updated", refreshNotifications);
    };
  }, [request, user?.id, location.pathname]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return undefined;

    const targets = document.querySelectorAll("main section:not(.hero), main article, main .form-panel");
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("scroll-reveal-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });

    targets.forEach((target) => {
      target.classList.add("scroll-reveal");
      observer.observe(target);
    });

    return () => observer.disconnect();
  }, [location.pathname]);

  return (
    <div className={`app-shell ${isHome ? "home-shell" : ""} ${isOffers ? "offers-route-shell" : ""} ${isAbout ? "about-route-shell" : ""}`}>
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <button
            className="menu-toggle"
            type="button"
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <nav className={`main-nav ${menuOpen ? "main-nav-open" : ""}`} aria-label="Navigation principale">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) => isActive ? "nav-link nav-link-active" : "nav-link"}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-account">
            <button className="header-profile-button" type="button" aria-expanded={profileMenuOpen} aria-label="Ouvrir le menu du compte" onClick={() => setProfileMenuOpen((open) => !open)}>
              {user?.photoPath ? <img className="header-avatar" src={user.photoPath} alt="" /> : <span className="header-avatar header-avatar-initials" aria-hidden="true">{user?.fullName?.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>}
            </button>
            {profileMenuOpen && (
              <div className="profile-menu">
                <Link to="/parametres" onClick={() => setProfileMenuOpen(false)}>{admin ? "Compte administrateur" : "Mon profil"}</Link>
                {admin ? <Link to="/admin" onClick={() => setProfileMenuOpen(false)}>Administration</Link> : employer ? <Link to="/recruteurs/candidatures" onClick={() => setProfileMenuOpen(false)}>Candidatures reçues</Link> : <Link to="/mes-candidatures" onClick={() => setProfileMenuOpen(false)}>Mes candidatures</Link>}
                <button type="button" onClick={logout}>Déconnexion</button>
              </div>
            )}
          </div>
        </div>
        {logoutError && <p className="header-error" role="alert">{logoutError}</p>}
        {notificationError && <p className="header-error" role="alert">Notifications : {notificationError}</p>}
      </header>
      {isHome && <div className="site-background" aria-hidden="true"><span className="site-background-photo" /><span className="site-background-veil" /></div>}
      <main id="contenu">{children}</main>
      <SiteFooter employer={employer} admin={admin} />
    </div>
  );
}
