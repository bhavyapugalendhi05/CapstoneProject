import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  CheckCircle,
  ChevronRight,
  ClipboardList,
  Clock3,
  Images,
  ShieldAlert,
  Mail,
  MapPin,
  MessageSquare,
  MessageSquareText,
  Phone,
  Recycle,
  Send,
  ShieldCheck,
  UserRound,
  X
} from "lucide-react";
import { apiRequest } from "../api";
import "./AdminDashboard.css";
import { useLanguage } from "../i18n/useLanguage";
import FeedbackManagement from "./FeedbackManagement";
import ReportImageGallery from "../components/ReportImageGallery";
import ReportStatusPieChart from "../components/ReportStatusPieChart";

const API_URL = "https://ecotrack-backend-cq88.onrender.com/api";
const categories = ["Reported", "In Progress", "Collected"];

const displayStatus = (status) => {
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

function AdminDashboard() {
  const { t, locale, translateStatus, translateWasteType, localizeMessage } = useLanguage();
  const [reports, setReports] = useState([]);
  const [authorities, setAuthorities] = useState([]);
  const [activeView, setActiveView] = useState("Reported");
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [composeReportId, setComposeReportId] = useState("");
  const [messageDraft, setMessageDraft] = useState("");
  const [responseDraft, setResponseDraft] = useState("");
  const [responseFeedback, setResponseFeedback] = useState(null);
  const [includeComplaintDetails, setIncludeComplaintDetails] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [sendingResponse, setSendingResponse] = useState(false);

  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setError("");
        const headers = { Authorization: `Bearer ${token}` };
        const [reportData, authorityData] = await Promise.all([
          apiRequest(`${API_URL}/reports/admin/all`, { headers }),
          apiRequest(`${API_URL}/authorities/admin`, { headers })
        ]);
        setReports(reportData);
        setAuthorities(authorityData.filter((authority) => authority.verified));
      } catch (requestError) {
        setError(requestError.message || "Unable to load admin dashboard data.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [token]);

  const counts = useMemo(() => {
    return categories.reduce((result, name) => {
      result[name] = reports.filter(
        (report) => displayStatus(report.status) === name
      ).length;
      return result;
    }, {});
  }, [reports]);

  const visibleReports = reports.filter(
    (report) => displayStatus(report.status) === activeView
  );
  const overdueCount = reports.filter((report) => report.isOverdue).length;
  const selectedReport = reports.find(
    (report) => report._id === selectedReportId
  );
  const allMessages = useMemo(
    () =>
      reports
        .flatMap((report) =>
          (report.municipalityMessages || []).map((record) => ({ report, record }))
        )
        .sort(
          (left, right) =>
            new Date(right.record.createdAt).getTime() -
            new Date(left.record.createdAt).getTime()
        ),
    [reports]
  );

  const updateReport = (reportId, updatedReport) => {
    setReports((currentReports) =>
      currentReports.map((report) =>
        report._id === reportId ? { ...report, ...updatedReport } : report
      )
    );
  };

  const handleStatusChange = async (report, nextStatus) => {
    setUpdatingId(report._id);
    setActionError("");
    setSuccess("");

    try {
      const data = await apiRequest(
        `${API_URL}/reports/admin/${report._id}/status`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ status: nextStatus })
        }
      );
      updateReport(report._id, {
        status: data.report.status,
        completedAt: data.report.completedAt,
        isOverdue: data.report.status === "Resolved" ? false : report.isOverdue,
        daysPending: data.report.status === "Resolved" ? null : report.daysPending
      });
      setSuccess({ key: "admin.statusUpdated", status: nextStatus });
    } catch (requestError) {
      setActionError(requestError.message || "Unable to update report status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleMunicipalityChange = async (report, municipalityId) => {
    setActionError("");
    setSuccess("");
    try {
      await apiRequest(`${API_URL}/reports/admin/${report._id}/municipality`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ municipalityId: municipalityId || null })
      });
      const municipality =
        authorities.find((authority) => authority._id === municipalityId) || null;
      updateReport(report._id, { municipality });
      setSuccess(
        municipality
          ? { key: "admin.municipalityAssigned", name: municipality.name }
          : { key: "admin.municipalityAssignmentRemoved" }
      );
    } catch (requestError) {
      setActionError(requestError.message || "Unable to update municipality assignment.");
    }
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (!selectedReport || !messageDraft.trim()) return;

    setSendingMessage(true);
    setActionError("");
    setSuccess("");
    try {
      const data = await apiRequest(
        `${API_URL}/reports/admin/${selectedReport._id}/municipality-messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            message: messageDraft,
            includeComplaintDetails
          })
        }
      );
      updateReport(selectedReport._id, {
        municipalityMessages: [
          ...(selectedReport.municipalityMessages || []),
          data.messageRecord
        ]
      });
      setMessageDraft("");
      setSuccess(t("admin.communicationSaved"));
    } catch (requestError) {
      setActionError(requestError.message || "Unable to save municipality communication.");
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSendResponse = async (event) => {
    event.preventDefault();
    if (!selectedReport || !responseDraft.trim()) return;

    setSendingResponse(true);
    setResponseFeedback(null);
    try {
      const data = await apiRequest(
        `${API_URL}/reports/admin/${selectedReport._id}/responses`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ message: responseDraft })
        }
      );
      updateReport(selectedReport._id, {
        responses: data.report.responses,
        activity: data.report.activity
      });
      setResponseDraft("");
      setResponseFeedback({
        type: "success",
        key: "admin.responseSent"
      });
    } catch (requestError) {
      setResponseFeedback({
        type: "error",
        message: requestError.message || "Unable to send response."
      });
    } finally {
      setSendingResponse(false);
    }
  };

  const openReport = (reportId) => {
    setSelectedReportId(reportId);
    setMessageDraft("");
    setResponseDraft("");
    setResponseFeedback(null);
    setActionError("");
    setSuccess("");
  };

  const closeReport = () => {
    setSelectedReportId(null);
    setResponseDraft("");
    setResponseFeedback(null);
    setActionError("");
    setSuccess("");
  };

  const getMunicipalityId = (municipality) =>
    typeof municipality === "string" ? municipality : municipality?._id || "";
  const reportsWithMunicipality = reports.filter((report) => {
    const municipality =
      typeof report.municipality === "object"
        ? report.municipality
        : authorities.find(
            (authority) =>
              authority._id === getMunicipalityId(report.municipality)
          );
    return municipality?.verified;
  });

  return (
    <main className="admin-dashboard">
      <aside className="admin-status-sidebar" aria-label={t("admin.dashboardSections")}>
        <div className="admin-brand">
          <span className="admin-brand-icon"><Recycle size={21} /></span>
          <span className="admin-brand-copy">
            <strong>EcoTrack</strong>
            <small>{t("admin.admin")}</small>
          </span>
        </div>
        <p className="admin-sidebar-title">{t("admin.reportManagement")}</p>
        <nav className="admin-sidebar-nav" aria-label={t("admin.reportManagementNav")}>
          {categories.map((name) => {
            const Icon =
              name === "Reported"
                ? AlertCircle
                : name === "In Progress"
                  ? Clock3
                  : CheckCircle;
            return (
              <button
                type="button"
                key={name}
                className={`admin-category${activeView === name ? " active" : ""}`}
                onClick={() => setActiveView(name)}
                aria-current={activeView === name ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{translateStatus(name)}</span>
                <span className="admin-category-count">{counts[name] || 0}</span>
              </button>
            );
          })}
        </nav>
        <p className="admin-sidebar-title admin-operations-title">{t("admin.operations")}</p>
        <nav className="admin-sidebar-nav" aria-label={t("admin.municipalityOperations")}>
          <button
            type="button"
            className={`admin-category${activeView === "Municipality" ? " active" : ""}`}
            onClick={() => setActiveView("Municipality")}
            aria-current={activeView === "Municipality" ? "page" : undefined}
          >
            <Building2 size={18} />
            <span>{t("admin.municipality")}</span>
            <span className="admin-category-count">{authorities.length}</span>
          </button>
          <button
            type="button"
            className={`admin-category${activeView === "Messages" ? " active" : ""}`}
            onClick={() => setActiveView("Messages")}
            aria-current={activeView === "Messages" ? "page" : undefined}
          >
            <MessageSquareText size={18} />
            <span>{t("admin.messages")}</span>
            <span className="admin-category-count">{allMessages.length}</span>
          </button>
          <button
            type="button"
            className={`admin-category${activeView === "Feedback" ? " active" : ""}`}
            onClick={() => setActiveView("Feedback")}
            aria-current={activeView === "Feedback" ? "page" : undefined}
          >
            <MessageSquare size={18} />
            <span>{t("feedback.adminNav")}</span>
          </button>
        </nav>
        <div className="admin-sidebar-note">
          <ShieldCheck size={17} />
          {t("admin.verifiedRecordsNote")}
        </div>
      </aside>

      <div className="admin-main-content">
        <header className="admin-dashboard-header">
          <div>
            <span className="admin-eyebrow">
              <ShieldCheck size={15} /> {t("admin.administration")}
            </span>
            <h1>
              {categories.includes(activeView)
                ? t("admin.reportsTitle", { status: translateStatus(activeView) })
                : activeView === "Municipality"
                  ? t("admin.municipality")
                  : activeView === "Feedback"
                    ? t("feedback.adminTitle")
                    : t("admin.municipalityMessages")}
            </h1>
            <p>
              {activeView === "Messages"
                ? t("admin.messagesDescription")
                : activeView === "Municipality"
                  ? t("admin.municipalityDescription")
                  : activeView === "Feedback"
                    ? t("feedback.adminIntro")
                    : t("admin.reportsDescription")}
            </p>
          </div>
          {activeView !== "Feedback" && <div className="admin-total">
            <ClipboardList size={19} />
            <span>{t("admin.totalReports", { count: reports.length })}</span>
          </div>}
        </header>

        {error && <p className="admin-alert error" role="alert">{localizeMessage(error)}</p>}
        {success && (
          <p className="admin-alert success" role="status">
            {t(success.key, {
              status: success.status ? translateStatus(success.status) : "",
              name: success.name || ""
            })}
          </p>
        )}
        {actionError && <p className="admin-alert error" role="alert">{localizeMessage(actionError)}</p>}

        {categories.includes(activeView) && (
          <>
          <ReportStatusPieChart
            counts={counts}
            onSelectStatus={setActiveView}
          />

          <div className="admin-priority-safety-note" role="note">
            <ShieldAlert size={18} />
            <span>{t("admin.prioritySafetyNote")}</span>
          </div>

          {overdueCount > 0 && (
            <div className="admin-overdue-summary" role="status">
              <Clock3 size={18} />
              <strong>{t("admin.overdueReportsCount", { count: overdueCount })}</strong>
              <span>{t("admin.overdueSummaryHint")}</span>
            </div>
          )}

          <section className="admin-report-section" aria-live="polite">
            <div className="admin-section-heading">
              <div>
                <p className="admin-section-kicker">{t("admin.wasteManagement")}</p>
                <h2>{t("admin.reportsTitle", { status: translateStatus(activeView) })}</h2>
              </div>
              <span>{t("admin.reportCount", { count: visibleReports.length })}</span>
            </div>

            {loading ? (
              <div className="admin-empty-state">{t("admin.loadingReports")}</div>
            ) : visibleReports.length === 0 ? (
              <div className="admin-empty-state">
                <ClipboardList size={30} />
                <strong>{t("admin.noReports", { status: translateStatus(activeView) })}</strong>
                <span>{t("admin.categoryEmpty")}</span>
              </div>
            ) : (
              <div className="admin-report-list">
                {visibleReports.map((report) => {
                  const municipality =
                    typeof report.municipality === "object"
                      ? report.municipality
                      : authorities.find(
                          (authority) =>
                            authority._id === getMunicipalityId(report.municipality)
                        );
                  return (
                    <button
                      type="button"
                      className="admin-report-card"
                      key={report._id}
                      onClick={() => openReport(report._id)}
                    >
                      <span className="report-card-topline">
                        <span className="report-id">
                          {t("admin.reportId", { id: report._id.slice(-6).toUpperCase() })}
                        </span>
                        <span className="admin-report-card-labels">
                          <span className={`admin-priority-badge ${String(report.priority || "Medium").toLowerCase()}`}>
                            {t("admin.priorityLevels." + (report.priority || "Medium"))}
                          </span>
                          {report.isOverdue && (
                            <span className="admin-overdue-badge">
                              <Clock3 size={13} />
                              {t("admin.overdueDays", { count: report.daysPending })}
                            </span>
                          )}
                          <span
                            className={`admin-status-pill ${displayStatus(report.status)
                              .toLowerCase()
                              .replace(" ", "-")}`}
                          >
                            {translateStatus(displayStatus(report.status))}
                          </span>
                        </span>
                      </span>
                      <span className="report-card-main">
                        <span>
                          <strong>{translateWasteType(report.wasteType)} {t("wasteType.wasteSuffix")}</strong>
                          <small>
                            <UserRound size={14} /> {report.user?.name || t("admin.userDetailsUnavailable")}
                            {report.user?.email ? ` · ${report.user.email}` : ""}
                          </small>
                        </span>
                        <ChevronRight size={19} />
                      </span>
                      <span className="report-card-location">
                        <MapPin size={15} />
                        {report.area} · {report.landmark}
                      </span>
                      <span className="report-card-description">{report.description}</span>
                      <span className="report-card-priority-reason">
                        <ShieldAlert size={14} />
                        {t(`admin.priorityReasons.${report.priorityReasonCode || "unclassified"}`)}
                      </span>
                      <span className="report-card-footer">
                        <span><CalendarDays size={14} /> {formatDate(report.createdAt, locale) || t("common.dateUnavailable")}</span>
                        <span>
                          <MessageSquareText size={14} />
                          {municipality?.verified
                            ? municipality.name
                            : municipality
                              ? t("admin.verificationNeeded")
                              : t("admin.noMunicipalityAssigned")}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
          </>
        )}

        {activeView === "Municipality" && (
          <section className="admin-report-section admin-directory-section">
            <div className="admin-section-heading">
              <div>
                <p className="admin-section-kicker">{t("admin.verifiedDatabase")}</p>
                <h2>{t("admin.municipalities")}</h2>
              </div>
              <span>{t("admin.verifiedCount", { count: authorities.length })}</span>
            </div>
            {loading ? (
              <div className="admin-empty-state">{t("admin.loadingMunicipalities")}</div>
            ) : authorities.length === 0 ? (
              <div className="admin-empty-state">
                <Building2 size={30} />
                <strong>{t("admin.noVerifiedMunicipalities")}</strong>
                <span>{t("admin.onlyVerifiedRecords")}</span>
              </div>
            ) : (
              <div className="admin-municipality-list">
                {authorities.map((authority) => {
                  const assignedReport = reports.find(
                    (report) =>
                      getMunicipalityId(report.municipality) === authority._id
                  );
                  return (
                    <article className="admin-municipality-card" key={authority._id}>
                      <div className="admin-municipality-card-heading">
                        <span className="admin-municipality-icon"><Building2 size={19} /></span>
                        <div>
                          <h3>{authority.name}</h3>
                          <p>{authority.type} · {authority.district}{authority.state ? `, ${authority.state}` : ""}</p>
                        </div>
                        <span className="municipality-verified"><ShieldCheck size={14} /> {t("admin.verified")}</span>
                      </div>
                      <dl className="admin-municipality-details">
                        <div><dt>{t("admin.officeAddress")}</dt><dd>{authority.officeAddress || t("common.notAvailable")}</dd></div>
                        <div><dt>{t("admin.contactPerson")}</dt><dd>{authority.headOfficerName || t("common.notAvailable")}{authority.headOfficerDesignation ? ` · ${authority.headOfficerDesignation}` : ""}</dd></div>
                        <div><dt>{t("admin.phone")}</dt><dd>{authority.phone || t("common.notAvailable")}</dd></div>
                        <div><dt>{t("admin.email")}</dt><dd>{authority.email || t("common.notAvailable")}</dd></div>
                        <div className="municipality-areas"><dt>{t("admin.areasCovered")}</dt><dd>{authority.coveredAreas?.length ? authority.coveredAreas.join(", ") : t("common.notAvailable")}</dd></div>
                        {authority.verificationSource && (
                          <div className="municipality-source"><dt>{t("admin.verificationSource")}</dt><dd>{authority.verificationSource}</dd></div>
                        )}
                      </dl>
                      <button
                        type="button"
                        className="admin-view-assigned"
                        disabled={!assignedReport}
                        onClick={() => {
                          if (!assignedReport) return;
                          setActiveView(displayStatus(assignedReport.status));
                          openReport(assignedReport._id);
                        }}
                      >
                        {assignedReport ? t("admin.viewAssignedReport") : t("admin.noReportAssigned")}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeView === "Messages" && (
          <section className="admin-report-section admin-messages-section">
            <div className="admin-section-heading">
              <div>
                <p className="admin-section-kicker">{t("admin.communicationLog")}</p>
                <h2>{t("admin.municipalityMessages")}</h2>
              </div>
              <span>{t("admin.savedCount", { count: allMessages.length })}</span>
            </div>
            <div className="admin-compose-launcher">
              <div>
                <strong>{t("admin.composeMessage")}</strong>
                <p>{t("admin.chooseReport")}</p>
              </div>
              <div className="admin-compose-controls">
                <select
                  aria-label={t("admin.selectReportToCompose")}
                  value={composeReportId}
                  onChange={(event) => setComposeReportId(event.target.value)}
                >
                  <option value="">{t("admin.selectReport")}</option>
                  {reportsWithMunicipality.map((report) => (
                    <option key={report._id} value={report._id}>
                      #{report._id.slice(-6).toUpperCase()} · {report.area}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="admin-send-button"
                  disabled={!composeReportId}
                  onClick={() => openReport(composeReportId)}
                >
                  <MessageSquareText size={16} /> {t("admin.compose")}
                </button>
              </div>
            </div>
            {loading ? (
              <div className="admin-empty-state">{t("admin.loadingMessages")}</div>
            ) : allMessages.length === 0 ? (
              <div className="admin-empty-state">
                <MessageSquareText size={30} />
                <strong>{t("admin.noMessagesYet")}</strong>
                <span>{t("admin.savedHistoryEmpty")}</span>
              </div>
            ) : (
              <div className="admin-message-list">
                {allMessages.map(({ report, record }) => {
                  const recipient =
                    typeof record.municipality === "object"
                      ? record.municipality
                      : authorities.find(
                          (authority) =>
                            authority._id === getMunicipalityId(record.municipality)
                        );
                  return (
                    <article className="admin-message-card" key={`${report._id}-${record._id}`}>
                      <div className="admin-message-card-heading">
                        <div>
                          <span className="report-id">{t("admin.reportId", { id: report._id.slice(-6).toUpperCase() })}</span>
                          <h3>{recipient?.name || t("admin.municipalityRecord")}</h3>
                          <p>{report.area} · {report.landmark}</p>
                        </div>
                        <time>{formatDate(record.createdAt, locale) || t("common.dateUnavailable")}</time>
                      </div>
                      <p className="admin-message-copy">{record.message}</p>
                      {record.complaintDetails && (
                        <details>
                          <summary>{t("admin.complaintDetailsIncluded")}</summary>
                          <pre>{record.complaintDetails}</pre>
                        </details>
                      )}
                      <div className="admin-message-card-footer">
                        <span className="delivery-status"><Check size={14} /> {t("admin.savedNotDelivered")}</span>
                        <button type="button" onClick={() => openReport(report._id)}>
                          {t("admin.openReport")} <ChevronRight size={15} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeView === "Feedback" && <FeedbackManagement />}
      </div>

      {selectedReport && (
        <div className="admin-modal-backdrop">
          <section
            className="admin-report-detail"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-detail-title"
          >
            <div className="admin-detail-header">
              <button type="button" className="admin-back-button" onClick={closeReport}>
                <ArrowLeft size={17} /> {t("admin.backToReports")}
              </button>
              <button
                type="button"
                className="admin-close-button"
                aria-label={t("admin.closeDetails")}
                onClick={closeReport}
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-detail-title-row">
              <div>
                <span className="report-id">
                  {t("admin.reportId", { id: selectedReport._id.slice(-6).toUpperCase() })}
                </span>
                <h2 id="admin-detail-title">{t("admin.reportDetails")}</h2>
              </div>
              <span
                className={`admin-status-pill ${displayStatus(selectedReport.status)
                  .toLowerCase()
                  .replace(" ", "-")}`}
              >
                {translateStatus(displayStatus(selectedReport.status))}
              </span>
            </div>

            <div className="admin-detail-grid">
              <article className="admin-detail-card">
                <h3><ClipboardList size={17} /> {t("admin.complaint")}</h3>
                <dl>
                  <div><dt>{t("admin.wasteType")}</dt><dd>{translateWasteType(selectedReport.wasteType)}</dd></div>
                  <div>
                    <dt>{t("admin.priority")}</dt>
                    <dd>
                      <span className={`admin-priority-badge ${String(selectedReport.priority || "Medium").toLowerCase()}`}>
                        {t("admin.priorityLevels." + (selectedReport.priority || "Medium"))}
                      </span>
                    </dd>
                  </div>
                  <div className="detail-description">
                    <dt>{t("admin.priorityReason")}</dt>
                    <dd>{t(`admin.priorityReasons.${selectedReport.priorityReasonCode || "unclassified"}`)}</dd>
                  </div>
                  <div>
                    <dt>{t("admin.overdueStatus")}</dt>
                    <dd>
                      {selectedReport.isOverdue
                        ? t("admin.overdueDays", { count: selectedReport.daysPending })
                        : t("admin.notOverdue")}
                    </dd>
                  </div>
                  <div><dt>{t("admin.area")}</dt><dd>{selectedReport.area}</dd></div>
                  <div><dt>{t("admin.landmark")}</dt><dd>{selectedReport.landmark}</dd></div>
                  <div><dt>{t("admin.reported")}</dt><dd>{formatDate(selectedReport.createdAt, locale) || t("common.dateUnavailable")}</dd></div>
                  <div className="detail-description"><dt>{t("admin.description")}</dt><dd>{selectedReport.description}</dd></div>
                </dl>
              </article>
              <article className="admin-detail-card admin-report-images-card">
                <h3><Images size={17} /> {t("admin.reportImages")}</h3>
                <ReportImageGallery
                  reportId={selectedReport._id}
                  images={selectedReport.images || []}
                  emptyMessage={t("admin.noReportImages")}
                />
              </article>
              <article className="admin-detail-card">
                <h3><UserRound size={17} /> {t("admin.reportedBy")}</h3>
                <p className="admin-user-name">{selectedReport.user?.name || t("admin.userDetailsUnavailable")}</p>
                {selectedReport.user?.email ? (
                  <a href={`mailto:${selectedReport.user.email}`}>{selectedReport.user.email}</a>
                ) : <p>{t("admin.emailUnavailable")}</p>}
                <label className="admin-field-label" htmlFor="report-status">{t("admin.currentStatus")}</label>
                <select
                  id="report-status"
                  value={displayStatus(selectedReport.status)}
                  disabled={updatingId === selectedReport._id}
                  onChange={(event) => handleStatusChange(selectedReport, event.target.value)}
                >
                  {categories.map((status) => <option key={status} value={status}>{translateStatus(status)}</option>)}
                </select>
                {updatingId === selectedReport._id && <small>{t("admin.updatingStatus")}</small>}
              </article>
            </div>

            <article className="admin-detail-card municipality-card">
              <div className="admin-card-heading">
                <div>
                  <h3><MapPin size={17} /> {t("admin.municipalityDetails")}</h3>
                  <p>{t("admin.chooseVerifiedRecords")}</p>
                </div>
                <select
                  aria-label={t("admin.assignMunicipality")}
                  value={getMunicipalityId(selectedReport.municipality)}
                  onChange={(event) =>
                    handleMunicipalityChange(selectedReport, event.target.value)
                  }
                >
                  <option value="">{t("admin.unassigned")}</option>
                  {authorities.map((authority) => (
                    <option key={authority._id} value={authority._id}>
                      {authority.name} · {authority.district}
                    </option>
                  ))}
                </select>
              </div>
              {selectedReport.municipality && !selectedReport.municipality.verified ? (
                <p className="admin-unverified">
                  {t("admin.unverifiedRecord")}
                </p>
              ) : selectedReport.municipality?.verified ? (
                <div className="municipality-details-grid">
                  <div><span>{t("admin.municipality")}</span><strong>{selectedReport.municipality.name}</strong></div>
                  <div><span>{t("admin.authorityType")}</span><strong>{selectedReport.municipality.type || t("common.notAvailable")}</strong></div>
                  <div><span>{t("admin.districtState")}</span><strong>{[selectedReport.municipality.district, selectedReport.municipality.state].filter(Boolean).join(", ") || t("common.notAvailable")}</strong></div>
                  <div><span>{t("admin.officeAddress")}</span><strong>{selectedReport.municipality.officeAddress || t("common.notAvailable")}</strong></div>
                  <div><span>{t("admin.contactPerson")}</span><strong>{selectedReport.municipality.headOfficerName ? `${selectedReport.municipality.headOfficerName}${selectedReport.municipality.headOfficerDesignation ? ` · ${selectedReport.municipality.headOfficerDesignation}` : ""}` : t("common.notAvailable")}</strong></div>
                  <div>
                    <span>{t("admin.contactNumber")}</span>
                    <strong>
                      {selectedReport.municipality.phone
                        ? <a href={`tel:${selectedReport.municipality.phone}`}><Phone size={14} /> {selectedReport.municipality.phone}</a>
                        : t("common.notAvailable")}
                    </strong>
                  </div>
                  <div>
                    <span>{t("admin.emailAddress")}</span>
                    <strong>
                      {selectedReport.municipality.email
                        ? <a href={`mailto:${selectedReport.municipality.email}`}><Mail size={14} /> {selectedReport.municipality.email}</a>
                        : t("common.notAvailable")}
                    </strong>
                  </div>
                  <div><span>{t("admin.areasCovered")}</span><strong>{selectedReport.municipality.coveredAreas?.length ? selectedReport.municipality.coveredAreas.join(", ") : t("common.notAvailable")}</strong></div>
                  <p className="municipality-verification"><ShieldCheck size={15} /> {t("admin.verifiedRecord")}{selectedReport.municipality.verificationSource ? ` · ${selectedReport.municipality.verificationSource}` : ""}</p>
                </div>
              ) : (
                <p className="admin-unverified">
                  {t("admin.noVerifiedAssigned")}
                </p>
              )}
            </article>

            <article className="admin-detail-card admin-response-card">
              <div className="communication-heading">
                <div>
                  <h3><MessageSquareText size={17} /> {t("admin.adminResponse")}</h3>
                  <p>{t("admin.responseDescription")}</p>
                </div>
              </div>
              {responseFeedback && (
                <p
                  className={`admin-alert ${responseFeedback.type}`}
                  role={responseFeedback.type === "error" ? "alert" : "status"}
                >
                  {responseFeedback.key
                    ? t(responseFeedback.key)
                    : localizeMessage(responseFeedback.message)}
                </p>
              )}
              <form className="admin-response-form" onSubmit={handleSendResponse}>
                <label htmlFor="admin-response-message">{t("admin.response")}</label>
                <textarea
                  id="admin-response-message"
                  value={responseDraft}
                  onChange={(event) => setResponseDraft(event.target.value)}
                  maxLength={2000}
                  placeholder={t("admin.responsePlaceholder")}
                  required
                />
                <button
                  type="submit"
                  className="admin-send-button"
                  disabled={sendingResponse || !responseDraft.trim()}
                >
                  <Send size={16} />
                  {sendingResponse ? t("admin.sending") : t("admin.sendResponse")}
                </button>
              </form>

              <div className="admin-response-history">
                <h4>{t("admin.responseHistory")}</h4>
                {selectedReport.responses?.length ? (
                  [...selectedReport.responses].reverse().map((response, index) => (
                    <article
                      className="admin-response-record"
                      key={response._id || `${response.createdAt}-${index}`}
                    >
                      <div className="admin-response-meta">
                        <strong>{t("navbar.adminResponse")}</strong>
                        <time>{formatDate(response.createdAt, locale) || t("common.dateUnavailable")}</time>
                      </div>
                      <p>{response.message}</p>
                    </article>
                  ))
                ) : (
                  <p className="no-message-history">{t("admin.noResponses")}</p>
                )}
              </div>
            </article>

            <article className="admin-detail-card communication-card">
              <div className="communication-heading">
                <div>
                  <h3><MessageSquareText size={17} /> {t("admin.municipalityCommunication")}</h3>
                  <p>{t("admin.communicationDescription")}</p>
                </div>
              </div>
              <div className="delivery-notice">
                <AlertCircle size={17} />
                {t("admin.externalDeliveryNotice")}
              </div>
              <form className="municipality-message-form" onSubmit={handleSendMessage}>
                <label htmlFor="municipality-message">{t("admin.message")}</label>
                <textarea
                  id="municipality-message"
                  value={messageDraft}
                  onChange={(event) => setMessageDraft(event.target.value)}
                  maxLength={2000}
                  placeholder={t("admin.messagePlaceholder")}
                  required
                />
                <label className="complaint-inclusion">
                  <input
                    type="checkbox"
                    checked={includeComplaintDetails}
                    onChange={(event) => setIncludeComplaintDetails(event.target.checked)}
                  />
                  {t("admin.includeComplaintDetails")}
                </label>
                <button
                  type="submit"
                  className="admin-send-button"
                  disabled={
                    sendingMessage ||
                    !messageDraft.trim() ||
                    !selectedReport.municipality?.verified
                  }
                >
                  <Send size={16} />
                  {sendingMessage ? t("admin.saving") : t("admin.saveCommunication")}
                </button>
              </form>

              <div className="municipality-message-history">
                <h4>{t("admin.messageHistory")}</h4>
                {selectedReport.municipalityMessages?.length ? (
                  [...selectedReport.municipalityMessages]
                    .reverse()
                    .map((record) => (
                      <div className="municipality-message-record" key={record._id}>
                        <div className="message-record-meta">
                          <span>{record.municipality?.name || selectedReport.municipality?.name || t("admin.assignedMunicipality")}</span>
                          <time>{formatDate(record.createdAt, locale) || t("common.dateUnavailable")}</time>
                        </div>
                        <p>{record.message}</p>
                        {record.complaintDetails && (
                          <details>
                            <summary>{t("admin.includedComplaintDetails")}</summary>
                            <pre>{record.complaintDetails}</pre>
                          </details>
                        )}
                        <span className="delivery-status"><Check size={14} /> {t("admin.savedNotDelivered")}</span>
                      </div>
                    ))
                ) : (
                  <p className="no-message-history">{t("admin.noMessagesForReport")}</p>
                )}
              </div>
            </article>
          </section>
        </div>
      )}
    </main>
  );
}

export default AdminDashboard;
