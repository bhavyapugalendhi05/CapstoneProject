import { useState, useEffect, useCallback } from "react";
import {
  AlertCircle,
  ClipboardList,
  MapPin,
  CalendarDays,
  Trash2,
  Pencil,
  Recycle,
  Clock,
  CheckCircle,
  MessageSquareText,
  RefreshCw
} from "lucide-react";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";
import ReportImageGallery from "../components/ReportImageGallery";

const normalizeStatus = (status) => {
  if (status === "Resolved") return "Collected";
  if (status === "Scheduled for Clearance") return "In Progress";
  return status;
};

const formatDate = (date, locale) => {
  if (!date) return null;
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

const getLatestAdminUpdate = (report) => {
  const responses = (report.responses || []).map((response) => ({
    type: "Admin response",
    message: response.message,
    createdAt: response.createdAt
  }));
  const updates = (report.activity || [])
    .filter((activity) =>
      ["status", "scheduled", "completed"].includes(activity.type)
    )
    .map((activity) => ({
      type: activity.type === "scheduled" ? "Collection scheduled" : "Status update",
      message: activity.message,
      createdAt: activity.createdAt
    }));

  return [...responses, ...updates]
    .filter((update) => update.message && update.createdAt)
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() -
        new Date(left.createdAt).getTime()
    )[0] || null;
};

function MyReports() {
  const {
    t,
    locale,
    translateStatus,
    translateWasteType,
    localizeMessage,
    localizeSystemMessage
  } = useLanguage();
  const [filter, setFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [editingReport, setEditingReport] = useState(null);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const requestReports = useCallback(async () => {
    const token = localStorage.getItem("token");
    const data = await apiRequest(
      "https://ecotrack-backend-cq88.onrender.com/api/reports/my-reports",
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      }
    );

    if (!Array.isArray(data)) {
      throw new Error("The reports response was not in the expected format.");
    }

    return data.map((report) => ({
      id: report._id,
      area: report.area,
      landmark: report.landmark,
      type: report.wasteType,
      description: report.description,
      date: report.createdAt,
      status: normalizeStatus(report.status),
      latestUpdate: getLatestAdminUpdate(report),
      images: report.images || []
    }));
  }, []);

  const refreshReports = useCallback(async () => {
    setError("");
    setRefreshing(true);
    try {
      setReports(await requestReports());
    } catch (requestError) {
      setError(requestError.message || "Unable to load reports.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [requestReports]);

  useEffect(() => {
    let active = true;
    const loadReports = async () => {
      try {
        const latestReports = await requestReports();
        if (active) {
          setError("");
          setReports(latestReports);
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message || "Unable to load reports.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadReports();
    window.addEventListener("focus", refreshReports);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshReports);
    };
  }, [requestReports, refreshReports]);

  const filteredReports = reports.filter((report) => {
    const matchesStatus = filter === "All" || report.status === filter;
    const normalizedSearch = searchTerm.toLowerCase();
    const matchesSearch = [
      report.area,
      report.landmark,
      report.type,
      report.description
    ].some((value) => (value || "").toLowerCase().includes(normalizedSearch));

    return matchesStatus && matchesSearch;
  });
  const pendingCount = reports.filter(
    (report) => report.status === "Reported" || report.status === "In Progress"
  ).length;

  const collectedCount = reports.filter(
    (report) => report.status === "Collected"
  ).length;
  const handleDelete = (id) => {
    const confirmDelete = window.confirm(
      t("myReports.deleteConfirmation")
    );

    if (confirmDelete) {
      setReports((currentReports) =>
        currentReports.filter((report) => report.id !== id)
      );
    }
  };

  const handleEdit = (report) => {
    setEditingReport({ ...report });
  };

  const handleUpdate = (e) => {
    e.preventDefault();

    setReports((currentReports) =>
      currentReports.map((report) =>
        report.id === editingReport.id ? editingReport : report
      )
    );

    setEditingReport(null);
  };

return  (
    <div className="my-reports-page my-reports-background">
      <div className="my-reports-heading">
        <div>
          <span className="welcome-tag">
            <Recycle size={15} /> {t("myReports.welcomeTag")}
          </span>
          <h1>{t("myReports.titleFirst")} <span>{t("myReports.titleHighlight")}</span></h1>
          <p>{t("myReports.introduction")}</p>
        </div>

        <div className="my-reports-icon">
          <ClipboardList size={35} />
        </div>
      </div>

      <div className="reports-summary">
        <div className="summary-card">
          <ClipboardList size={25} />
          <div>
            <h3>{reports.length}</h3>
            <p>{t("myReports.totalReports")}</p>
          </div>
        </div>

        <div className="summary-card">
          <Clock size={25} />
          <div>
           <h3>{pendingCount}</h3>
<p>{t("myReports.pending")}</p>
          </div>
        </div>

        <div className="summary-card">
          <CheckCircle size={25} />
          <div>
          <h3>{collectedCount}</h3>
<p>{t("myReports.collected")}</p>
          </div>
        </div>
      </div>
      {error && (
        <div className="my-reports-error" role="alert">
          <AlertCircle size={17} />
          <span>{localizeMessage(error)}</span>
          <button type="button" onClick={refreshReports} disabled={refreshing}>
            {t("common.retry")}
          </button>
        </div>
      )}
      {editingReport && (
  <form onSubmit={handleUpdate} className="edit-form">
    <h3>{t("myReports.editReport")}</h3>

    <label>{t("myReports.area")}</label>
    <input
      type="text"
      value={editingReport.area}
      onChange={(e) =>
        setEditingReport({ ...editingReport, area: e.target.value })
      }
      required
    />
    <label>{t("myReports.wasteType")}</label>
<select
  value={editingReport.type}
  onChange={(e) =>
    setEditingReport({ ...editingReport, type: e.target.value })
  }
>
  <option value="Household">{translateWasteType("Household")}</option>
  <option value="Plastic">{translateWasteType("Plastic")}</option>
  <option value="Construction">{translateWasteType("Construction")}</option>
  <option value="Other">{translateWasteType("Other")}</option>
</select>

    <label>{t("myReports.landmark")}</label>
    <input
      type="text"
      value={editingReport.landmark}
      onChange={(e) =>
        setEditingReport({ ...editingReport, landmark: e.target.value })
      }
      required
    />

    <button type="submit">{t("myReports.updateReport")}</button>

    <button
  type="button"
  onClick={() => {
    const confirmCancel = window.confirm(
      t("myReports.cancelConfirmation")
    );

    if (confirmCancel) {
      setEditingReport(null);
    }
  }}
>
  {t("myReports.cancel")}
</button>
  </form>
)}

<div className="report-search">
  <input
    type="text"
    placeholder={t("myReports.searchPlaceholder")}
    value={searchTerm}
    onChange={(e) => setSearchTerm(e.target.value)}
  />

  <button
    type="button"
    className="clear-search-btn"
    onClick={() => setSearchTerm("")}
  >
    {t("myReports.clearSearch")}
  </button>
</div>

<div className="report-filters">
  {["All", "Reported", "In Progress", "Collected"].map((status) => (
    <button
      key={status}
      type="button"
      className={`filter-btn ${status.toLowerCase().replace(" ", "-")} ${
        filter === status ? "active" : ""
      }`}
      onClick={() => setFilter(status)}
    >
      {status === "All" ? t("status.all") : translateStatus(status)}
    </button>
  ))}
</div>

      <div className="reports-list-heading">
        <h2>{t("myReports.recentReports")}</h2>
        <div className="reports-list-actions">
          <span>{t("myReports.reportCount", { visible: filteredReports.length, total: reports.length })}</span>
          <button
            type="button"
            className="my-reports-refresh"
            onClick={refreshReports}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? "is-refreshing" : ""} />
            {refreshing ? t("myReports.refreshing") : t("myReports.refresh")}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="my-reports-state" role="status">
          <RefreshCw size={20} className="is-refreshing" />
          {t("myReports.loading")}
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="my-reports-state">
          <ClipboardList size={28} />
          <strong>
            {reports.length === 0
              ? t("myReports.noReports")
              : t("myReports.noMatches")}
          </strong>
          <span>{t("myReports.latestUpdatesHint")}</span>
        </div>
      ) : (
        <div className="reports-grid">
          {filteredReports.map((report) => (
          <div className="user-report-card" key={report.id}>
            <div className="user-report-top">
              <div className="report-type-icon">
                <Trash2 size={23} />
              </div>

              <span className={`status-badge ${report.status.toLowerCase().replace(" ", "-")}`}>
                {translateStatus(report.status)}
              </span>
            </div>

            <h3>{translateWasteType(report.type)} {t("myReports.wasteSuffix")}</h3>

            <p className="report-location">
              <MapPin size={16} /> {report.area}
            </p>

            <p className="report-landmark">
              {report.landmark}
            </p>

            <p className="my-report-description">
              {report.description || t("common.noDescription")}
            </p>

            <ReportImageGallery
              reportId={report.id}
              images={report.images}
              emptyMessage={t("myReports.noImages")}
            />

            <div className="report-date">
              <CalendarDays size={16} />
              <span>{t("myReports.submitted", { date: formatDate(report.date, locale) || t("common.dateUnavailable") })}</span>
            </div>

            <div className="my-report-update">
              <div className="my-report-update-heading">
                <MessageSquareText size={16} />
                <strong>{t("myReports.latestAdminUpdate")}</strong>
              </div>
              {report.latestUpdate ? (
                <>
                  <p>{localizeSystemMessage(report.latestUpdate.message)}</p>
                  <time>{formatDate(report.latestUpdate.createdAt, locale) || t("common.dateUnavailable")}</time>
                </>
              ) : (
                <p className="my-report-no-update">{t("myReports.noUpdates")}</p>
              )}
            </div>

            {report.status === "Reported" && (
              <div className="report-actions">
  <button type="button" onClick={() => handleEdit(report)}>
    <Pencil size={16} /> {t("myReports.edit")}
  </button>

  <button type="button" onClick={() => handleDelete(report.id)}>
    <Trash2 size={16} /> {t("myReports.delete")}
  </button>
</div>
            )}
          </div>
          ))}
        </div>
      )}
    </div>
  );

}
export default MyReports;
