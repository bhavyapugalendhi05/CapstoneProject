
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  Lock,
  ArrowRight,
  Leaf,
  ArrowLeft,
  ShieldCheck,
  UserRound
} from "lucide-react";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";
import "./LoginRole.css";

function Login({ role = "user" }) {
  const { t, localizeMessage } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
  e.preventDefault();
  setError("");

  try {
    const data = await apiRequest("https://ecotrack-backend-cq88.onrender.com/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password,
        role
      })
    });

    if (data.user?.role !== role) {
      throw new Error(t("login.roleMismatch"));
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    window.location.href = role === "admin" ? "/admin" : "/report";

  } catch (error) {
    setError(error.message || "Unable to connect to the server. Please try again.");
  }
};

  return (
    <div className="auth-page login-page">
      <div className="auth-decoration decoration-one"></div>
      <div className="auth-decoration decoration-two"></div>
      <div className="auth-wrapper">
        <div className="auth-welcome">
          <div className="login-illustration">
            <img
              src="/eco-city-illustration.svg"
              alt={t("login.illustrationAlt")}
            />
          </div>

          <span className="welcome-tag">
            {role === "admin" ? <ShieldCheck size={15} /> : <Leaf size={15} />}
            {role === "admin" ? t("login.adminWelcomeTag") : t("login.welcomeTag")}
          </span>

          <h1>
            {role === "admin" ? t("login.adminWelcomeHeading") : t("login.welcomeHeading")}
            {" "}<span>EcoTrack</span>
          </h1>

          <p>{role === "admin" ? t("login.adminIntroduction") : t("login.introduction")}</p>
        </div>

        <div className="auth-card">
          <Link to="/login" className="login-back-selection">
            <ArrowLeft size={16} /> {t("login.backToSelection")}
          </Link>
          <h2 className="login-role-title">
            {role === "admin" ? <ShieldCheck size={22} /> : <UserRound size={22} />}
            {role === "admin" ? t("login.adminTitle") : t("login.citizenTitle")}
          </h2>
          <p className="auth-subtitle">
            {role === "admin" ? t("login.adminSubtitle") : t("login.citizenSubtitle")}
          </p>

          <form onSubmit={handleSubmit}>
            <label>{t("login.email")}</label>
            <div className="input-group">
              <Mail size={19} />
              <input
                type="email"
                placeholder={t("login.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <label>{t("login.password")}</label>
            <div className="input-group">
              <Lock size={19} />
              <input
                type="password"
                placeholder={t("login.passwordPlaceholder")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
{error && <p style={{ color: "red", fontSize: "14px" }}>{localizeMessage(error)}</p>}
            <button type="submit" className="auth-button">
              {t("login.submit")} <ArrowRight size={19} />
            </button>
          </form>

          <p className="auth-switch">
            {t("login.noAccount")}
            <Link to="/register"> {t("login.createAccount")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
