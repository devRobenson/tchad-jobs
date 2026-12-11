import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext.jsx";
import SiteLayout from "./components/SiteLayout.jsx";
import AboutPage from "./pages/AboutPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import AccessDeniedPage from "./pages/AccessDeniedPage.jsx";
import ApplicationPage from "./pages/ApplicationPage.jsx";
import CandidateApplicationsPage from "./pages/CandidateApplicationsPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import JobDetailPage from "./pages/JobDetailPage.jsx";
import JobsPage from "./pages/JobsPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import LegalPage from "./pages/LegalPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import RecruiterApplicationsPage from "./pages/RecruiterApplicationsPage.jsx";
import RecruiterPage from "./pages/RecruiterPage.jsx";
import RecoveryPage from "./pages/RecoveryPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ResetPasswordPage from "./pages/ResetPasswordPage.jsx";
import VerifyEmailPage from "./pages/VerifyEmailPage.jsx";

function AuthLoading() {
  return <main className="auth-loading" aria-live="polite">Vérification sécurisée de votre session…</main>;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <AuthLoading />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function ProtectedApplication() {
  const { user, loading, request } = useAuth();
  const location = useLocation();
  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState("");

  useEffect(() => {
    if (user) document.documentElement.dataset.theme = user.theme || "light";
  }, [user?.theme]);

  async function loadJobs() {
    setJobsLoading(true);
    setJobsError("");
    try {
      const result = await request("/api/jobs");
      setJobs(result);
    } catch (error) {
      setJobsError(error.message);
    } finally {
      setJobsLoading(false);
    }
  }

  useEffect(() => {
    if (user) loadJobs();
  }, [user?.id]);

  async function submitApplication(jobId, formData) {
    return request(`/api/jobs/${jobId}/applications`, { method: "POST", body: formData });
  }

  async function publishJob(formData) {
    const job = await request("/api/jobs", { method: "POST", body: formData });
    return job;
  }

  if (loading) return <AuthLoading />;
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname }} />;

  const employer = user.role === "employer";
  const admin = user.role === "admin";
  return (
    <SiteLayout>
      <Routes>
        <Route path="/" element={<HomePage jobs={jobs} loading={jobsLoading} error={jobsError} />} />
        <Route path="/offres" element={<JobsPage jobs={jobs} loading={jobsLoading} error={jobsError} />} />
        <Route path="/offres/:jobId" element={<JobDetailPage jobs={jobs} loading={jobsLoading} error={jobsError} />} />
        <Route path="/offres/:jobId/candidature" element={<ApplicationPage jobs={jobs} loading={jobsLoading} onSubmit={submitApplication} />} />
        <Route path="/mes-candidatures" element={user.role === "candidate" ? <CandidateApplicationsPage /> : <AccessDeniedPage />} />
        <Route path="/recruteurs" element={employer ? <RecruiterPage onSubmit={publishJob} /> : <AccessDeniedPage />} />
        <Route path="/recruteurs/candidatures" element={employer ? <RecruiterApplicationsPage /> : <AccessDeniedPage />} />
        <Route path="/admin" element={admin ? <AdminPage /> : <AccessDeniedPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/parametres" element={<ProfilePage />} />
        <Route path="/a-propos" element={<AboutPage />} />
        <Route path="/legal/:policy" element={<LegalPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </SiteLayout>
  );
}

function ApplicationRoutes() {
  return (
    <Routes>
      <Route path="/connexion" element={<GuestRoute><LoginPage /></GuestRoute>} />
      <Route path="/inscription" element={<GuestRoute><RegisterPage /></GuestRoute>} />
      <Route path="/recuperer" element={<GuestRoute><RecoveryPage /></GuestRoute>} />
      <Route path="/reinitialiser" element={<GuestRoute><ResetPasswordPage /></GuestRoute>} />
      <Route path="/verifier-email" element={<GuestRoute><VerifyEmailPage /></GuestRoute>} />
      <Route path="/*" element={<ProtectedApplication />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ApplicationRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
