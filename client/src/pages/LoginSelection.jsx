import { ArrowRight, Leaf, ShieldCheck, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../i18n/useLanguage";
import "./LoginSelection.css";

function LoginSelection() {
  const { t } = useLanguage();

  return (
    <main className="login-selection-page">
      <header className="login-selection-heading">
        <span className="login-selection-brand"><Leaf size={17} /> EcoTrack</span>
        <span className="welcome-tag">{t("loginSelection.eyebrow")}</span>
        <h1>{t("loginSelection.title")}</h1>
        <p>{t("loginSelection.intro")}</p>
      </header>

      <div className="login-selection-options">
        <Link to="/login/citizen" className="login-selection-card citizen">
          <span className="login-selection-icon"><UserRound size={25} /></span>
          <span className="login-selection-card-copy">
            <strong>{t("loginSelection.citizenTitle")}</strong>
            <small>{t("loginSelection.citizenDescription")}</small>
          </span>
          <ArrowRight size={19} />
        </Link>
        <Link to="/login/admin" className="login-selection-card admin">
          <span className="login-selection-icon"><ShieldCheck size={25} /></span>
          <span className="login-selection-card-copy">
            <strong>{t("loginSelection.adminTitle")}</strong>
            <small>{t("loginSelection.adminDescription")}</small>
          </span>
          <ArrowRight size={19} />
        </Link>
      </div>

      <Link to="/" className="login-selection-back">
        {t("loginSelection.backHome")}
      </Link>
    </main>
  );
}

export default LoginSelection;
