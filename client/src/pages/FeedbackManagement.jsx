import { useEffect, useState } from "react";
import { CalendarDays, MessageSquareText, Send, Star, UserRound } from "lucide-react";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";

const API_URL = "https://ecotrack-backend-cq88.onrender.com/api";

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

function FeedbackManagement() {
  const { t, locale, localizeMessage } = useLanguage();
  const [feedback, setFeedback] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let active = true;
    const loadFeedback = async () => {
      try {
        const token = localStorage.getItem("token");
        const data = await apiRequest(`${API_URL}/feedback/admin/all`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!Array.isArray(data)) {
          throw new Error(t("feedback.responseFormatError"));
        }
        if (active) setFeedback(data);
      } catch (requestError) {
        if (active) setError(requestError.message || t("feedback.adminLoadFailed"));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadFeedback();
    return () => {
      active = false;
    };
  }, [t]);

  const sendResponse = async (event, item) => {
    event.preventDefault();
    const response = (drafts[item._id] || "").trim();
    if (!response) return;

    setSavingId(item._id);
    setActionError("");
    setSuccess("");
    try {
      const token = localStorage.getItem("token");
      const data = await apiRequest(
        `${API_URL}/feedback/admin/${item._id}/response`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ response })
        }
      );
      setFeedback((current) =>
        current.map((record) =>
          record._id === item._id ? { ...record, ...data.feedback, user: item.user } : record
        )
      );
      setDrafts((current) => ({ ...current, [item._id]: "" }));
      setSuccess(t("feedback.responseSaved", { name: item.user?.name || t("feedback.unknownUser") }));
    } catch (requestError) {
      setActionError(requestError.message || t("feedback.responseFailed"));
    } finally {
      setSavingId("");
    }
  };

  return (
    <section className="admin-report-section feedback-admin-section">
      <div className="admin-section-heading">
        <div>
          <p className="admin-section-kicker">{t("feedback.adminEyebrow")}</p>
          <h2>{t("feedback.adminTitle")}</h2>
        </div>
        <span>{t("feedback.adminCount", { count: feedback.length })}</span>
      </div>

      {error && <p className="feedback-alert error" role="alert">{localizeMessage(error)}</p>}
      {actionError && <p className="feedback-alert error" role="alert">{localizeMessage(actionError)}</p>}
      {success && <p className="feedback-alert success" role="status">{success}</p>}

      {loading ? (
        <p className="feedback-state" role="status">{t("feedback.loading")}</p>
      ) : error ? null : feedback.length === 0 ? (
        <div className="feedback-state">
          <MessageSquareText size={30} />
          <strong>{t("feedback.emptyTitle")}</strong>
          <span>{t("feedback.adminEmptyDescription")}</span>
        </div>
      ) : (
        <div className="feedback-list">
          {feedback.map((item) => (
            <article className="feedback-entry feedback-admin-entry" key={item._id}>
              <div className="feedback-entry-top">
                <span className="feedback-category-pill">{t(`feedback.categories.${item.category}`)}</span>
                <span className={`feedback-status-pill ${item.status.toLowerCase()}`}>
                  {t(`feedback.status.${item.status}`)}
                </span>
              </div>
              <div className="feedback-admin-author">
                <UserRound size={16} />
                <strong>{item.user?.name || t("feedback.unknownUser")}</strong>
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
                  <strong>{t("feedback.previousResponse")}</strong>
                  <p>{item.response}</p>
                  {item.respondedAt && (
                    <time dateTime={item.respondedAt}>
                      {formatDate(item.respondedAt, locale) || t("navbar.dateUnavailable")}
                    </time>
                  )}
                </div>
              )}

              <form className="feedback-admin-reply" onSubmit={(event) => sendResponse(event, item)}>
                <label htmlFor={`feedback-response-${item._id}`}>{t("feedback.responseLabel")}</label>
                <textarea
                  id={`feedback-response-${item._id}`}
                  value={drafts[item._id] || ""}
                  onChange={(event) =>
                    setDrafts((current) => ({ ...current, [item._id]: event.target.value }))
                  }
                  maxLength={2000}
                  placeholder={t("feedback.responsePlaceholder")}
                  required
                />
                <button
                  type="submit"
                  className="feedback-submit-button"
                  disabled={savingId === item._id || !(drafts[item._id] || "").trim()}
                >
                  <Send size={16} />
                  {savingId === item._id ? t("feedback.sending") : t("feedback.sendResponse")}
                </button>
              </form>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default FeedbackManagement;
