import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  Leaf,
  MapPin,
  Recycle,
  ShieldCheck,
  Truck
} from "lucide-react";
import "./Home.css";
import { useLanguage } from "../i18n/useLanguage";

const features = [
  {
    icon: FilePlus2,
    titleKey: "home.reportTitle",
    descriptionKey: "home.reportDescription",
    link: "/report",
    labelKey: "home.submitReport"
  },
  {
    icon: ClipboardCheck,
    titleKey: "home.trackTitle",
    descriptionKey: "home.trackDescription",
    link: "/my-reports",
    labelKey: "home.viewStatus"
  },
  {
    icon: ShieldCheck,
    titleKey: "home.adminTitle",
    descriptionKey: "home.adminDescription",
    link: "/admin",
    labelKey: "home.adminWorkspace",
    adminOnly: true
  }
];

const steps = [
  {
    number: "01",
    icon: MapPin,
    titleKey: "home.pinpoint",
    descriptionKey: "home.pinpointDescription"
  },
  {
    number: "02",
    icon: FilePlus2,
    titleKey: "home.send",
    descriptionKey: "home.sendDescription"
  },
  {
    number: "03",
    icon: Truck,
    titleKey: "home.follow",
    descriptionKey: "home.followDescription"
  },
  {
    number: "04",
    icon: CheckCircle2,
    titleKey: "home.outcome",
    descriptionKey: "home.outcomeDescription"
  }
];

function Home() {
  const { t } = useLanguage();
  let isAdmin = false;
  try {
    isAdmin = JSON.parse(localStorage.getItem("user") || "{}").role === "admin";
  } catch {
    isAdmin = false;
  }

  return (
    <main className="home-page">
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero-copy">
          <span className="home-eyebrow">
            <Leaf size={15} />
            {t("home.eyebrow")}
          </span>
          <h1 id="home-hero-title">
            {t("home.titleFirst")}
            <br />
            <span>{t("home.titleSecond")}</span>
          </h1>
          <p>
            {t("home.description")}
          </p>
          <div className="home-hero-actions">
            <Link to="/register" className="home-button home-button-primary">
              {t("home.getStarted")} <ArrowRight size={17} />
            </Link>
            <Link to="/login" className="home-button home-button-secondary">
              {t("home.login")}
            </Link>
          </div>
          <a className="home-scroll-link" href="#about-ecotrack">
            {t("home.discover")} <ArrowDown size={15} />
          </a>
        </div>

        <div className="home-hero-visual">
          <img
            src="/eco-city-illustration.svg"
            alt={t("home.heroAlt")}
          />
        </div>
      </section>

      <section className="home-about" id="about-ecotrack">
        <div className="home-section-heading">
          <span className="home-eyebrow">{t("home.about")}</span>
          <h2>{t("home.aboutHeading")}</h2>
        </div>
        <div className="home-about-copy">
          <p>
            {t("home.aboutFirst")}
          </p>
          <p>
            {t("home.aboutSecond")}
          </p>
          <div className="home-about-points">
            <span><CheckCircle2 size={17} /> {t("home.communityReporting")}</span>
            <span><CheckCircle2 size={17} /> {t("home.clearUpdates")}</span>
          </div>
        </div>
      </section>

      <section className="home-features" id="features">
        <div className="home-section-heading home-section-heading-centered">
          <span className="home-eyebrow">{t("home.platform")}</span>
          <h2>{t("home.featuresHeading")}</h2>
          <p>{t("home.featuresIntro")}</p>
        </div>
        <div className="home-feature-grid">
          {features
            .filter((feature) => !feature.adminOnly || isAdmin)
            .map(({ icon: Icon, titleKey, descriptionKey, link, labelKey }) => (
              <article className="home-feature-card" key={titleKey}>
                <div className="home-feature-icon"><Icon size={21} /></div>
                <h3>{t(titleKey)}</h3>
                <p>{t(descriptionKey)}</p>
                <Link to={link} aria-label={t(labelKey)}>
                  {t("home.explore")} <ArrowRight size={15} />
                </Link>
              </article>
            ))}
        </div>
      </section>

      <section className="home-process" id="how-it-works">
        <div className="home-section-heading home-section-heading-centered">
          <span className="home-eyebrow">{t("home.howItWorks")}</span>
          <h2>{t("home.processHeading")}</h2>
          <p>{t("home.processIntro")}</p>
        </div>
        <div className="home-steps">
          {steps.map(({ number, icon: Icon, titleKey, descriptionKey }) => (
            <article className="home-step" key={number}>
              <div className="home-step-top">
                <span className="home-step-icon"><Icon size={19} /></span>
                <span className="home-step-number">{number}</span>
              </div>
              <h3>{t(titleKey)}</h3>
              <p>{t(descriptionKey)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-cta">
        <div className="home-cta-icon"><Leaf size={22} /></div>
        <div>
          <span className="home-eyebrow">{t("home.makeCommunityCount")}</span>
          <h2>{t("home.ctaHeading")}</h2>
          <p>{t("home.ctaDescription")}</p>
        </div>
        <div className="home-cta-actions">
          <Link to="/register" className="home-button home-button-light">
            {t("home.signUp")} <ArrowRight size={17} />
          </Link>
          <Link to="/login" className="home-cta-login">{t("home.memberLogin")}</Link>
        </div>
      </section>

      <footer className="home-footer">
        <Link to="/" className="home-footer-brand">
          <span><Recycle size={18} /></span>
          <strong>EcoTrack</strong>
        </Link>
        <p>{t("home.footerTagline")}</p>
        <span className="home-footer-copyright">
          <Leaf size={14} /> {t("home.footerCopyright")}
        </span>
      </footer>
    </main>
  );
}

export default Home;
