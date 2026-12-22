
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";;
import {
  Recycle,
  User,
  Mail,
  Lock,
  ArrowRight,
  Leaf
} from "lucide-react";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";

function Register() {
  const { t, localizeMessage } = useLanguage();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
 const handleSubmit = async (e) => {
  e.preventDefault();
  setError("");

  try {
    await apiRequest("https://ecotrack-backend-cq88.onrender.com/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name,
        email,
        password
      })
    });

    alert(t("common.accountCreated"));
    navigate("/login");

  } catch (error) {
    setError(error.message || "Unable to connect to the server. Please try again.");
  }
};
  return (
   <div className="auth-page register-page">
      <div className="auth-decoration decoration-one"></div>
      <div className="auth-decoration decoration-two"></div>

      <div className="auth-wrapper">
        <div className="auth-welcome">
          <div className="welcome-icon">
            <Recycle size={42} />
          </div>

          <span className="welcome-tag">
            <Leaf size={15} /> {t("register.welcomeTag")}
          </span>

          <h1>{t("register.welcomeHeading")} <span>{t("register.welcomeHighlight")}</span></h1>

          <p>{t("register.introduction")}</p>

          <div className="welcome-feature">
            <Leaf size={21} />
            <span>{t("register.feature")}</span>
          </div>
        </div>

        <div className="auth-card">
          <h2>{t("register.title")}</h2>
          <p className="auth-subtitle">
            {t("register.subtitle")}
          </p>

          <form onSubmit={handleSubmit}>
            <label>{t("register.fullName")}</label>
            <div className="input-group">
              <User size={19} />
              <input
                type="text"
                placeholder={t("register.namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <label>{t("register.email")}</label>
            <div className="input-group">
              <Mail size={19} />
              <input
                type="email"
                placeholder={t("register.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <label>{t("register.password")}</label>
            <div className="input-group">
              <Lock size={19} />
              <input
                type="password"
                placeholder={t("register.passwordPlaceholder")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>
{error && <p style={{ color: "red", fontSize: "14px" }}>{localizeMessage(error)}</p>}
            <button type="submit" className="auth-button">
              {t("register.submit")} <ArrowRight size={19} />
            </button>
          </form>

          <p className="auth-switch">
            {t("register.haveAccount")}
            <Link to="/login"> {t("register.signIn")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Register;
