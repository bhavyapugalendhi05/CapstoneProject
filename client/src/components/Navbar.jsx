
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Recycle,
  Home,
  FilePlus2,
  ClipboardList,
  MessageSquareText,
  LayoutDashboard,
  LogIn,
  UserPlus,
  LogOut,
  Menu,
  X,
  Bell,
  Globe2,
  ChevronDown,
  Check
} from "lucide-react";

import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";

const API_URL = "https://ecotrack-backend-cq88.onrender.com/api";

const formatNotificationDate = (date, locale) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? null
    : parsedDate.toLocaleString(locale);
};

function Navbar() {
  const {
    language,
    setLanguage,
    locale,
    t,
    localizeMessage,
    localizeNotification
  } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [markingNotificationId, setMarkingNotificationId] = useState("");
  const notificationsRef = useRef(null);
  const languageRef = useRef(null);

  const token = localStorage.getItem("token");
  const isLoggedIn = Boolean(token);
  let isAdmin = false;
  try {
    isAdmin = JSON.parse(localStorage.getItem("user") || "{}").role === "admin";
  } catch {
    isAdmin = false;
  }

  const closeMenu = () => setMenuOpen(false);

  const loadUnreadCount = useCallback(async () => {
    if (!token) return;

    try {
      const data = await apiRequest(`${API_URL}/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUnreadCount(Number.isInteger(data.count) ? data.count : 0);
      setNotificationError("");
    } catch (error) {
      setNotificationError(error.message);
    }
  }, [token]);

  const loadNotifications = useCallback(async () => {
    if (!token) return;

    setNotificationsLoading(true);
    setNotificationError("");
    try {
      const data = await apiRequest(`${API_URL}/notifications`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!Array.isArray(data)) {
        throw new Error("The API returned an invalid notifications response.");
      }
      setNotifications(data);
      setUnreadCount(data.filter((notification) => !notification.isRead).length);
    } catch (error) {
      setNotificationError(error.message);
    } finally {
      setNotificationsLoading(false);
    }
  }, [token]);

  const markNotificationRead = useCallback(async (notificationId) => {
    const notification = notifications.find((item) => item._id === notificationId);
    if (!token || !notification || notification.isRead) return;

    setMarkingNotificationId(notificationId);
    setNotificationError("");
    try {
      await apiRequest(`${API_URL}/notifications/${notificationId}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifications((current) =>
        current.map((item) =>
          item._id === notificationId ? { ...item, isRead: true } : item
        )
      );
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (error) {
      setNotificationError(error.message);
    } finally {
      setMarkingNotificationId("");
    }
  }, [notifications, token]);

  const toggleNotifications = () => {
    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);
    if (nextOpen) {
      loadNotifications();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setNotifications([]);
    setUnreadCount(0);
    setNotificationsOpen(false);
    closeMenu();
    navigate("/login");
  };

  useEffect(() => {
    if (!token) return undefined;

    const initialFetchId = window.setTimeout(loadUnreadCount, 0);
    const intervalId = window.setInterval(loadUnreadCount, 30000);
    window.addEventListener("focus", loadUnreadCount);
    return () => {
      window.clearTimeout(initialFetchId);
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadUnreadCount);
    };
  }, [token, loadUnreadCount]);

  useEffect(() => {
    if (!notificationsOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!notificationsRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [notificationsOpen]);

  useEffect(() => {
    if (!languageOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!languageRef.current?.contains(event.target)) {
        setLanguageOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [languageOpen]);

  const links = [
    { name: t("navbar.home"), path: "/", icon: Home },
    { name: t("navbar.reportWaste"), path: "/report", icon: FilePlus2 },
    { name: t("navbar.myReports"), path: "/my-reports", icon: ClipboardList },
    ...(isLoggedIn ? [{ name: t("navbar.feedback"), path: "/feedback", icon: MessageSquareText }] : []),
    ...(isAdmin ? [{ name: t("navbar.admin"), path: "/admin", icon: LayoutDashboard }] : []),
  ];

  return (
    <>
      <nav
        className={`navbar${menuOpen ? " menu-open" : ""}`}
        aria-label={t("navbar.primaryNavigation")}
      >
        <Link to="/" className="brand" onClick={closeMenu}>
          <div className="brand-icon">
            <Recycle size={25} strokeWidth={2.2} />
          </div>
          <div className="brand-copy">
            <h2>EcoTrack</h2>
            <span>{t("navbar.tagline")}</span>
          </div>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-label={menuOpen ? t("navbar.closeMenu") : t("navbar.openMenu")}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <div className="nav-content" id="primary-navigation">
          <p className="nav-section-label">{t("navbar.workspace")}</p>

          <div className="nav-links">
            {links.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path;

              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={isActive ? "nav-link active" : "nav-link"}
                  aria-current={isActive ? "page" : undefined}
                  onClick={closeMenu}
                >
                  <Icon size={19} strokeWidth={1.9} />
                  <span>{link.name}</span>
                </Link>
              );
            })}
          </div>

          <div className="language-control" ref={languageRef}>
            <button
              type="button"
              className="language-toggle"
              aria-label={t("navbar.language")}
              aria-haspopup="menu"
              aria-expanded={languageOpen}
              onClick={() => setLanguageOpen((isOpen) => !isOpen)}
            >
              <Globe2 size={19} strokeWidth={1.9} />
              <span>{language === "ta" ? "தமிழ்" : t("navbar.english")}</span>
              <ChevronDown size={16} className={languageOpen ? "is-open" : ""} />
            </button>
            {languageOpen && (
              <div className="language-menu" role="menu" aria-label={t("navbar.language")}>
                {["en", "ta"].map((option) => (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={language === option}
                    className={language === option ? "active" : ""}
                    key={option}
                    onClick={() => {
                      setLanguage(option);
                      setLanguageOpen(false);
                    }}
                  >
                    <span>{option === "en" ? t("navbar.english") : t("navbar.tamil")}</span>
                    {language === option && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isLoggedIn && (
            <div className="notifications-control" ref={notificationsRef}>
              <button
                type="button"
                className="notification-toggle"
                aria-expanded={notificationsOpen}
                aria-controls="notification-dropdown"
                onClick={toggleNotifications}
              >
                <Bell size={19} strokeWidth={1.9} />
                <span>{t("navbar.notifications")}</span>
                {unreadCount > 0 && (
                  <span className="notification-count" aria-label={t("navbar.unreadCount", { count: unreadCount })}>
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <section
                  className="notification-dropdown"
                  id="notification-dropdown"
                  aria-label={t("navbar.history")}
                >
                  <div className="notification-dropdown-header">
                    <div>
                      <h2>{t("navbar.notifications")}</h2>
                      <p>{t("navbar.unreadCount", { count: unreadCount })}</p>
                    </div>
                    <button
                      type="button"
                      className="notification-close"
                      aria-label={t("navbar.closeNotifications")}
                      onClick={() => setNotificationsOpen(false)}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {notificationError && (
                    <p className="notification-error" role="alert">
                      {localizeMessage(notificationError)}
                    </p>
                  )}
                  {notificationsLoading ? (
                    <p className="notification-empty" role="status">{t("navbar.loading")}</p>
                  ) : notifications.length === 0 ? (
                    <p className="notification-empty">{t("navbar.empty")}</p>
                  ) : (
                    <div className="notification-list">
                      {notifications.map((notification) => (
                        <article
                          className={`notification-item${notification.isRead ? "" : " unread"}`}
                          key={notification._id}
                        >
                          <div className="notification-item-heading">
                            <strong>
                              {notification.type === "feedback_response"
                                ? t("navbar.feedbackResponse")
                                : notification.type === "response"
                                  ? t("navbar.adminResponse")
                                  : t("navbar.statusUpdate")}
                            </strong>
                            {!notification.isRead && <span>{t("navbar.new")}</span>}
                          </div>
                          <p>{localizeNotification(notification.message)}</p>
                          {notification.report && (
                            <small>
                              {notification.report.wasteType || t("navbar.wasteReport")}
                              {notification.report.area ? ` · ${notification.report.area}` : ""}
                            </small>
                          )}
                          {notification.feedback && (
                            <small>
                              {t(`feedback.categories.${notification.feedback.category}`)}
                            </small>
                          )}
                          <div className="notification-item-footer">
                            <time dateTime={notification.createdAt}>
                              {formatNotificationDate(notification.createdAt, locale) || t("navbar.dateUnavailable")}
                            </time>
                            {!notification.isRead && (
                              <button
                                type="button"
                                disabled={markingNotificationId === notification._id}
                                onClick={() => markNotificationRead(notification._id)}
                              >
                                {markingNotificationId === notification._id
                                  ? t("navbar.saving")
                                  : t("navbar.markAsRead")}
                              </button>
                            )}
                          </div>
                          <Link
                            to={notification.type === "feedback_response" ? "/feedback" : "/my-reports"}
                            className="notification-report-link"
                            onClick={() => {
                              markNotificationRead(notification._id);
                              setNotificationsOpen(false);
                              closeMenu();
                            }}
                          >
                            {notification.type === "feedback_response"
                              ? t("navbar.viewFeedback")
                              : t("navbar.viewReports")}
                          </Link>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          <div className="nav-footer">
            <p className="nav-section-label">{t("navbar.account")}</p>

            {isLoggedIn ? (
              <button
                type="button"
                className="login-link"
                onClick={handleLogout}
              >
                <LogOut size={18} />
                {t("navbar.logout")}
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="login-link"
                  onClick={closeMenu}
                >
                  <LogIn size={18} />
                  {t("navbar.login")}
                </Link>

                <Link
                  to="/register"
                  className="register-link"
                  onClick={closeMenu}
                >
                  <UserPlus size={18} />
                  {t("navbar.signUp")}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {menuOpen && (
        <button
          type="button"
          className="nav-overlay"
          aria-label={t("navbar.closeMenuOverlay")}
          onClick={closeMenu}
        />
      )}
    </>
  );
}

export default Navbar;
