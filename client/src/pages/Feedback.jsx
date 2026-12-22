import { useCallback, useEffect, useState } from "react";
import { CalendarDays, MessageSquareText, Send, Star } from "lucide-react";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";
import "./Feedback.css";

const API_URL = "https://ecotrack-backend-cq88.onrender.com/api";
const categories = [
  "Website Experience",
  "Waste Collection",
  "Admin Support",
  "Municipality Service",
  "Other"
];

const formatDate = (date, locale) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? null
    : parsedDate.toLocaleString(locale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
};

function Feedback() {
  const { t, locale, localizeMessage } = useLanguage();
  const [feedback, setFeedback] = useState([]);
  const [rating, setRating] = useState(0);
  const [category, setCategory] = useState(categories[0]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadFeedback = useCallback(async () => {
    const token = localStorage.getItem("token");
    const data = await apiRequest(`${API_URL}/feedback/mine`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!Array.isArray(data)) {
      throw new Error(t("feedback.responseFormatError"));
    }
    return data;
  }, [t]);

  useEffect(() => {
    let active = true;
    loadFeedback()
      .then((data) => {
        if (active) setFeedback(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || t("feedback.loadFailed"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadFeedback, t]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const data = await apiRequest(`${API_URL}/feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ rating, category, message })
      });
      setFeedback((current) => [data.feedback, ...current]);
      setRating(0);
      setCategory(categories[0]);
      setMessage("");
      setSuccess(t("feedback.submitted"));
    } catch (requestError) {
      setError(requestError.message || t("feedback.submitFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="feedback-page">
      <header className="feedback-page-heading">
        <span className="feedback-eyebrow"><MessageSquareText size={16} /> {t("feedback.eyebrow")}</span>
        <h1>{t("feedback.title")}</h1>
        <p>{t("feedback.intro")}</p>
      </header>

      <section className="feedback-layout">
        <form className="feedback-form-card" onSubmit={handleSubmit}>
          <div className="feedback-card-heading">
            <span className="feedback-icon"><MessageSquareText size={20} /></span>
            <div>
              <h2>{t("feedback.formTitle")}</h2>
              <p>{t("feedback.formIntro")}</p>
            </div>
          </div>

          {error && <p className="feedback-alert error" role="alert">{localizeMessage(error)}</p>}
          {success && <p className="feedback-alert success" role="status">{success}</p>}

          <fieldset className="feedback-rating-field">
            <legend>{t("feedback.rating")}</legend>
            <div className="feedback-star-picker" role="radiogroup" aria-label={t("feedback.rating")}>
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  type="button"
                  key={value}
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={t("feedback.starCount", { count: value })}
                  className={value <= rating ? "selected" : ""}
                  onClick={() => setRating(value)}
                >
                  <Star size={30} fill={value <= rating ? "currentColor" : "none"} />
                </button>
              ))}
              <span>{rating ? t("feedback.starCount", { count: rating }) : t("feedback.chooseRating")}</span>
            </div>
          </fieldset>

          <label className="feedback-field">
            <span>{t("feedback.category")}</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((option) => (
                <option key={option} value={option}>{t(`feedback.categories.${option}`)}</option>
              ))}
            </select>
          </label>

          <label className="feedback-field">
            <span>{t("feedback.message")}</span>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              minLength={10}
              maxLength={2000}
              placeholder={t("feedback.messagePlaceholder")}
              required
            />
            <small>{t("feedback.characterCount", { count: message.length })}</small>
          </label>

          <button
            type="submit"
            className="feedback-submit-button"
            disabled={submitting || rating < 1 || message.trim().length < 10}
          >
            <Send size={17} />
            {submitting ? t("feedback.submitting") : t("feedback.submit")}
          </button>
        </form>

        <section className="feedback-history" aria-labelledby="feedback-history-title">
          <div className="feedback-history-heading">
            <div>
              <span className="feedback-eyebrow">{t("feedback.historyEyebrow")}</span>
              <h2 id="feedback-history-title">{t("feedback.historyTitle")}</h2>
            </div>
            <span className="feedback-total">{feedback.length}</span>
          </div>

          {loading ? (
            <p className="feedback-state" role="status">{t("feedback.loading")}</p>
          ) : error && feedback.length === 0 ? (
            <p className="feedback-state feedback-state-error" role="alert">{localizeMessage(error)}</p>
          ) : feedback.length === 0 ? (
            <div className="feedback-state">
              <MessageSquareText size={30} />
              <strong>{t("feedback.emptyTitle")}</strong>
              <span>{t("feedback.emptyDescription")}</span>
            </div>
          ) : (
            <div className="feedback-list">
              {feedback.map((item) => (
                <article className="feedback-entry" key={item._id}>
                  <div className="feedback-entry-top">
                    <span className="feedback-category-pill">{t(`feedback.categories.${item.category}`)}</span>
                    <span className={`feedback-status-pill ${item.status.toLowerCase()}`}>
                      {t(`feedback.status.${item.status}`)}
                    </span>
                  </div>
                  <div className="feedback-entry-meta">
                    <span className="feedback-stars" aria-label={t("feedback.starCount", { count: item.rating })}>
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star
                          key={index}
                          size={15}
                          fill={index < item.rating ? "currentColor" : "none"}
                        />
                      ))}
                    </span>
                    <time dateTime={item.createdAt}>
                      <CalendarDays size={14} /> {formatDate(item.createdAt, locale) || t("navbar.dateUnavailable")}
                    </time>
                  </div>
                  <p className="feedback-entry-message">{item.message}</p>
                  {item.response && (
                    <div className="feedback-admin-response">
                      <strong>{t("feedback.adminResponse")}</strong>
                      <p>{item.response}</p>
                      {item.respondedAt && (
                        <time dateTime={item.respondedAt}>
                          {formatDate(item.respondedAt, locale) || t("navbar.dateUnavailable")}
                        </time>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

export default Feedback;
