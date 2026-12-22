import { useCallback, useEffect, useMemo, useState } from "react";
import en from "./en";
import ta from "./ta";
import { LanguageContext } from "./context";

const LANGUAGE_STORAGE_KEY = "ecotrack-language";
const dictionaries = { en, ta };

const serverErrorKeys = {
  "Unable to connect to the EcoTrack API. Check that the backend is running.": "common.apiConnectionError",
  "Please fill in all fields.": "errors.requiredAuth",
  "Password must contain at least 6 characters.": "errors.passwordLength",
  "Email already registered.": "errors.emailRegistered",
  "Invalid email or password.": "errors.invalidCredentials",
  "Please enter email and password.": "errors.loginRequired",
  "Login failed.": "errors.loginFailed",
  "This account is not authorized for admin login.": "login.adminRoleRequired",
  "This account is not authorized for citizen login.": "login.citizenRoleRequired",
  "Select a valid login type.": "login.invalidRole",
  "Registration failed.": "errors.registrationFailed",
  "Invalid report ID.": "errors.invalidReportId",
  "Invalid report status.": "errors.invalidReportStatus",
  "Waste report not found.": "errors.reportNotFound",
  "Report is already resolved.": "errors.reportAlreadyResolved",
  "Report changed while being updated. Retry the status update.": "errors.reportChanged",
  "A resolved complaint cannot be moved to another status.": "errors.resolvedStatusChange",
  "Schedule a clearance before setting this status.": "errors.scheduleRequired",
  "Report status is unchanged.": "errors.statusUnchanged",
  "This operation requires MongoDB transaction support. Configure MongoDB as a replica set.": "errors.transactionRequired",
  "Response must contain between 1 and 2000 characters.": "errors.responseLength",
  "Invalid municipality ID.": "errors.invalidMunicipalityId",
  "Municipality not found.": "errors.municipalityNotFound",
  "Only verified municipality records can be assigned.": "errors.verifiedMunicipalityOnly",
  "Message must contain between 1 and 2000 characters.": "errors.messageLength",
  "Assign a verified municipality before recording a message.": "errors.municipalityRequired",
  "A verified municipality must be assigned before recording a message.": "errors.verifiedMunicipalityRequired",
  "Invalid notification ID.": "errors.invalidNotificationId",
  "Notification not found.": "errors.notificationNotFound",
  "Rating must be a whole number from 1 to 5.": "errors.feedbackRating",
  "Select a valid feedback category.": "errors.feedbackCategory",
  "Feedback message must contain between 10 and 2000 characters.": "errors.feedbackLength",
  "Invalid feedback ID.": "errors.invalidFeedbackId",
  "Feedback not found.": "errors.feedbackNotFound",
  "Failed to submit feedback.": "errors.feedbackSubmitFailed",
  "Failed to fetch your feedback.": "errors.feedbackFetchFailed",
  "Failed to fetch all feedback.": "errors.feedbackAdminFetchFailed",
  "Failed to save feedback response.": "errors.feedbackResponseSaveFailed",
  "Unable to load admin dashboard data.": "admin.dashboardLoadFailed",
  "Unable to load reports.": "myReports.reportsLoadFailed",
  "The reports response was not in the expected format.": "myReports.responseFormatError",
  "The API returned an invalid notifications response.": "navbar.invalidNotificationsResponse",
  "Fill in all fields within their maximum lengths (area and landmark 200, type 100, description 5000 characters).": "report.fieldLengths",
  "Description must contain at least 10 characters.": "report.invalidDescription",
  "Please select a waste type.": "report.selectWasteType",
  "Please login before submitting a report.": "report.loginRequired",
  "Unable to connect to the server. Please try again.": "common.networkError",
  "Unable to connect to the municipality service.": "municipality.connectionError",
  "Unable to connect to the location service.": "municipality.connectionError",
  "Unable to update report status.": "admin.statusUpdateFailed",
  "Unable to update municipality assignment.": "admin.municipalityAssignmentFailed",
  "Unable to save municipality communication.": "admin.communicationSaveFailed",
  "Unable to send response.": "admin.responseSendFailed",
  "Failed to submit report.": "common.reportSubmitFailed",
  "Failed to fetch reports.": "errors.reportsFetchFailed",
  "Failed to fetch all reports.": "admin.reportsFetchFailed",
  "Failed to update report status.": "errors.reportStatusFailed",
  "Failed to save admin response.": "errors.responseSaveFailed",
  "Failed to update complaint municipality.": "errors.municipalityUpdateFailed",
  "Failed to save municipality communication.": "errors.communicationSaveFailed",
  "Failed to fetch notifications.": "errors.notificationLoadFailed",
  "Failed to fetch unread notifications.": "errors.unreadCountLoadFailed",
  "Failed to mark notification as read.": "errors.notificationMarkReadFailed",
  "Failed to search local authorities.": "municipality.searchFailed",
  "Failed to fetch municipalities.": "admin.municipalitiesFetchFailed",
  "Please provide a location.": "municipality.locationRequired",
  "Invalid request data.": "common.invalidRequestData",
  "A record with the supplied unique value already exists.": "common.duplicateRecord"
};

const systemNotificationKeys = {
  "Your report has been received and is now Reported.": "navbar.received",
  "Your report status changed to Reported.": "navbar.reported",
  "Your report status changed to In Progress.": "navbar.inProgress",
  "Your report status changed to Collected.": "navbar.collected",
  "An admin has added a response to your report.": "navbar.responseNotification",
  "An admin has responded to your feedback.": "navbar.feedbackResponse"
};

const reportImageErrorKeys = {
  "A report can include up to 5 images.": "report.maxImages",
  "Each image must be 5 MB or smaller.": "report.imageSize",
  "Only JPG, JPEG, PNG, and WEBP images are allowed.": "report.imageType",
  "The uploaded file content does not match a supported image format.": "report.imageContent"
};

const systemMessageKeys = {
  ...systemNotificationKeys,
  "Your waste complaint has been successfully cleared.": "myReports.activityCollected",
  "Complaint status changed to Reported.": "myReports.activityReported",
  "Complaint status changed to In Progress.": "myReports.activityInProgress",
  "Complaint status changed to Collected.": "navbar.collected",
  "Clearance has been scheduled for your complaint.": "myReports.activityScheduled",
  "The administration sent you an update.": "myReports.activityAdminResponse"
};

const statusKeys = {
  Reported: "status.reported",
  "In Progress": "status.inProgress",
  Collected: "status.collected",
  Resolved: "status.collected",
  "Scheduled for Clearance": "status.inProgress"
};

const wasteTypeKeys = {
  Household: "wasteType.household",
  Plastic: "wasteType.plastic",
  Construction: "wasteType.construction",
  Other: "wasteType.other",
  "Medical Waste": "wasteType.medicalWaste",
  "Biomedical Waste": "wasteType.biomedicalWaste",
  "Hazardous Chemical Waste": "wasteType.hazardousChemicalWaste",
  "Toxic Waste": "wasteType.toxicWaste",
  "Electronic Waste": "wasteType.electronicWaste",
  "Sharp or Dangerous Waste": "wasteType.sharpDangerousWaste",
  "Industrial Hazardous Waste": "wasteType.industrialHazardousWaste",
  "Mixed Waste": "wasteType.mixedWaste",
  "General Garbage": "wasteType.generalGarbage",
  "Paper Waste": "wasteType.paperWaste",
  Cardboard: "wasteType.cardboard",
  "Garden Waste": "wasteType.gardenWaste",
  "Other Non-Hazardous Recyclable Waste": "wasteType.nonHazardousRecyclable"
};

const readSavedLanguage = () => {
  const savedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return Object.prototype.hasOwnProperty.call(dictionaries, savedLanguage)
    ? savedLanguage
    : "en";
};

function getValue(dictionary, key) {
  return key.split(".").reduce((value, part) => value?.[part], dictionary);
}

function interpolate(value, params) {
  return value.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? params[name] : match
  );
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readSavedLanguage);

  const setLanguage = useCallback((nextLanguage) => {
    if (!Object.prototype.hasOwnProperty.call(dictionaries, nextLanguage)) return;
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
    setLanguageState(nextLanguage);
  }, []);

  const t = useCallback((key, params = {}) => {
    const value = getValue(dictionaries[language], key) ?? getValue(en, key) ?? key;
    return interpolate(String(value), params);
  }, [language]);

  const translateStatus = useCallback((status) => {
    const key = statusKeys[status];
    return key ? t(key) : status;
  }, [t]);

  const translateWasteType = useCallback((wasteType) => {
    const key = wasteTypeKeys[wasteType];
    return key ? t(key) : wasteType;
  }, [t]);

  const localizeMessage = useCallback((message) => {
    if (!message) return "";
    const key = serverErrorKeys[message];
    if (key) return t(key);
    if (reportImageErrorKeys[message]) return t(reportImageErrorKeys[message]);

    const nonJsonMatch = message.match(/^The API returned a non-JSON response \(HTTP (\d+)\)\. Check the API URL and backend process\.$/);
    if (nonJsonMatch) return t("common.apiNonJsonError", { status: nonJsonMatch[1] });

    const invalidJsonMatch = message.match(/^The API returned invalid JSON \(HTTP (\d+)\)\.$/);
    if (invalidJsonMatch) return t("common.apiInvalidJsonError", { status: invalidJsonMatch[1] });

    const requestMatch = message.match(/^The API request failed \(HTTP (\d+)\)\.$/);
    if (requestMatch) return t("common.apiRequestError", { status: requestMatch[1] });

    return message;
  }, [t]);

  const localizeNotification = useCallback((message) => {
    const key = systemNotificationKeys[message];
    return key ? t(key) : message;
  }, [t]);

  const localizeSystemMessage = useCallback((message) => {
    const key = systemMessageKeys[message];
    return key ? t(key) : message;
  }, [t]);

  useEffect(() => {
    document.documentElement.lang = language === "ta" ? "ta" : "en";
  }, [language]);

  const value = useMemo(() => ({
    language,
    locale: language === "ta" ? "ta-IN" : "en-IN",
    setLanguage,
    t,
    translateStatus,
    translateWasteType,
    localizeMessage,
    localizeNotification,
    localizeSystemMessage
  }), [
    language,
    setLanguage,
    t,
    translateStatus,
    translateWasteType,
    localizeMessage,
    localizeNotification,
    localizeSystemMessage
  ]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

