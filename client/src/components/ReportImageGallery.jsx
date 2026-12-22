import { useEffect, useState } from "react";
import { Image, X } from "lucide-react";
import { useLanguage } from "../i18n/useLanguage";
import "./ReportImageGallery.css";

const API_URL = "https://ecotrack-backend-cq88.onrender.com/api";

function ReportImageGallery({ reportId, images = [], emptyMessage }) {
  const { t, localizeMessage } = useLanguage();
  const [gallery, setGallery] = useState([]);
  const [loading, setLoading] = useState(Boolean(images.length));
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const storageKeys = images.map((image) => image.storageKey).join("|");

  useEffect(() => {
    let active = true;
    const objectUrls = [];

    const loadImages = async () => {
      if (!storageKeys) {
        setGallery([]);
        setLoading(false);
        setError("");
        return;
      }

      setLoading(true);
      setError("");
      const token = localStorage.getItem("token");
      const records = await Promise.all(
        storageKeys.split("|").map(async (storageKey) => {
          try {
            const response = await fetch(
              `${API_URL}/reports/${encodeURIComponent(reportId)}/images/${encodeURIComponent(storageKey)}`,
              { headers: token ? { Authorization: `Bearer ${token}` } : {} }
            );
            if (!response.ok) {
              let message = `Unable to load report image (HTTP ${response.status}).`;
              try {
                const data = await response.json();
                message = data.message || message;
              } catch {
                // Preserve the HTTP error when the API did not return JSON.
              }
              throw new Error(message);
            }

            const url = URL.createObjectURL(await response.blob());
            objectUrls.push(url);
            return { storageKey, url, error: "" };
          } catch (requestError) {
            return {
              storageKey,
              url: "",
              error: requestError.message || t("myReports.imageLoadFailed")
            };
          }
        })
      );

      if (active) {
        setGallery(records);
        setError(records.some((record) => record.error) ? localizeMessage(
          records.find((record) => record.error)?.error
        ) : "");
        setLoading(false);
      } else {
        objectUrls.forEach((url) => URL.revokeObjectURL(url));
      }
    };

    loadImages();
    return () => {
      active = false;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [reportId, storageKeys, t, localizeMessage]);

  useEffect(() => {
    if (!selectedImage) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedImage(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [selectedImage]);

  if (!images.length) {
    return (
      <div className="report-image-empty">
        <Image size={16} />
        <span>{emptyMessage || t("myReports.noImages")}</span>
      </div>
    );
  }

  return (
    <div className="report-image-gallery">
      {loading && <p className="report-image-status" role="status">{t("myReports.imagesLoading")}</p>}
      {error && <p className="report-image-status error" role="alert">{error}</p>}
      <div className="report-image-gallery-grid">
        {gallery.map((image, index) => (
          image.url ? (
            <button
              type="button"
              className="report-image-thumbnail"
              key={image.storageKey}
              onClick={() => setSelectedImage(image)}
              aria-label={t("myReports.viewImage", { index: index + 1 })}
            >
              <img src={image.url} alt={t("myReports.wasteImage", { index: index + 1 })} />
            </button>
          ) : image.error ? (
            <div className="report-image-unavailable" key={image.storageKey} role="img">
              <Image size={18} />
              <span>{t("myReports.imageUnavailable")}</span>
            </div>
          ) : null
        ))}
      </div>

      {selectedImage && (
        <div
          className="report-image-lightbox"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedImage(null);
          }}
        >
          <section
            className="report-image-lightbox-content"
            role="dialog"
            aria-modal="true"
            aria-label={t("myReports.imagePreview")}
          >
            <button
              type="button"
              className="report-image-lightbox-close"
              onClick={() => setSelectedImage(null)}
              aria-label={t("myReports.closeImage")}
            >
              <X size={20} />
            </button>
            <img src={selectedImage.url} alt={t("myReports.imagePreview")} />
          </section>
        </div>
      )}
    </div>
  );
}

export default ReportImageGallery;
