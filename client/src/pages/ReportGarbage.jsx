
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Recycle,
  MapPin,
  Navigation,
  FileText,
  Trash2,
  Send,
  Home,
  Package,
  HardHat,
  CircleHelp,
  ImagePlus,
  X,
  Biohazard,
  Monitor,
  AlertTriangle,
  Factory,
  Boxes,
  Leaf
} from "lucide-react";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";
import "./ReportGarbage.css";

function ReportGarbage() {
  const { t, translateWasteType, localizeMessage } = useLanguage();
  const navigate = useNavigate();
  const [area, setArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [description, setDescription] = useState("");
  const [wasteType, setWasteType] = useState("");
  const [error, setError] = useState("");
  const [images, setImages] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const imagesRef = useRef(images);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => () => {
    imagesRef.current.forEach((image) => URL.revokeObjectURL(image.preview));
  }, []);

  const wasteOptions = [
    { name: "Medical Waste", icon: Biohazard },
    { name: "Biomedical Waste", icon: Biohazard },
    { name: "Hazardous Chemical Waste", icon: Biohazard },
    { name: "Toxic Waste", icon: Biohazard },
    { name: "Electronic Waste", icon: Monitor },
    { name: "Sharp or Dangerous Waste", icon: AlertTriangle },
    { name: "Industrial Hazardous Waste", icon: Factory },
    { name: "Mixed Waste", icon: Trash2 },
    { name: "General Garbage", icon: Trash2 },
    { name: "Household", icon: Home },
    { name: "Plastic", icon: Package },
    { name: "Paper Waste", icon: FileText },
    { name: "Cardboard", icon: Boxes },
    { name: "Garden Waste", icon: Leaf },
    { name: "Other Non-Hazardous Recyclable Waste", icon: Recycle },
    { name: "Construction", icon: HardHat },
    { name: "Other", icon: CircleHelp }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!wasteType) {
      setError("Please select a waste type.");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      setError("Please login before submitting a report.");
      navigate("/login");
      return;
    }

    const formData = new FormData();
    formData.append("area", area);
    formData.append("landmark", landmark);
    formData.append("wasteType", wasteType);
    formData.append("description", description);
    images.forEach(({ file }) => formData.append("images", file));

    setSubmitting(true);
    try {
      await apiRequest("https://ecotrack-backend-cq88.onrender.com/api/reports", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      images.forEach((image) => URL.revokeObjectURL(image.preview));
      setImages([]);
      alert(t("common.reportSubmitted"));
      navigate("/my-reports");
    } catch (requestError) {
      setError(requestError.message || "Unable to connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleImageSelection = (event) => {
    setError("");
    const selectedFiles = Array.from(event.target.files || []);
    event.target.value = "";

    if (images.length + selectedFiles.length > 5) {
      setError("A report can include up to 5 images.");
      return;
    }

    const allowedImage = /\.(jpe?g|png|webp)$/i;
    const invalidFile = selectedFiles.find(
      (file) => !allowedImage.test(file.name)
    );
    if (invalidFile) {
      setError("Only JPG, JPEG, PNG, and WEBP images are allowed.");
      return;
    }

    const oversizedFile = selectedFiles.find((file) => file.size > 5 * 1024 * 1024);
    if (oversizedFile) {
      setError("Each image must be 5 MB or smaller.");
      return;
    }

    setImages((current) => [
      ...current,
      ...selectedFiles.map((file) => ({
        file,
        preview: URL.createObjectURL(file)
      }))
    ]);
  };

  const removeImage = (indexToRemove) => {
    setImages((current) => {
      const removedImage = current[indexToRemove];
      URL.revokeObjectURL(removedImage.preview);
      return current.filter((_, index) => index !== indexToRemove);
    });
  };

  return (
    <div className="report-page report-background">
      <div className="report-heading">
        <div className="report-heading-icon">
          <Recycle size={34} />
        </div>

        <span className="welcome-tag">{t("report.welcomeTag")}</span>
        <h1>{t("report.headingFirst")} <span>{t("report.headingHighlight")}</span></h1>
        <p>{t("report.introduction")}</p>
      </div>

      <div className="report-form-card">
        <div className="form-title">
          <div>
            <h2>{t("report.formTitle")}</h2>
            <p>{t("report.formDescription")}</p>
          </div>
          <FileText size={30} />
        </div>

        <form onSubmit={handleSubmit}>
          <label>{t("report.area")}</label>
          <div className="input-group">
            <MapPin size={19} />
            <input
              type="text"
              placeholder={t("report.areaPlaceholder")}
              value={area}
              onChange={(event) => setArea(event.target.value)}
              required
            />
          </div>

          <label>{t("report.landmark")}</label>
          <div className="input-group">
            <Navigation size={19} />
            <input
              type="text"
              placeholder={t("report.landmarkPlaceholder")}
              value={landmark}
              onChange={(event) => setLandmark(event.target.value)}
              required
            />
          </div>

          <label>{t("report.wasteType")}</label>
          <div className="waste-options">
            {wasteOptions.map((option) => {
              const Icon = option.icon;

              return (
                <button
                  type="button"
                  key={option.name}
                  className={
                    wasteType === option.name
                      ? "waste-option selected"
                      : "waste-option"
                  }
                  onClick={() => setWasteType(option.name)}
                >
                  <Icon size={23} />
                  <span>{translateWasteType(option.name)}</span>
                </button>
              );
            })}
          </div>

          <input type="hidden" value={wasteType} required />

          <label>{t("report.description")}</label>
          <div className="description-group">
            <Trash2 size={19} />
            <textarea
              placeholder={t("report.descriptionPlaceholder")}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              minLength={10}
              required
            />
          </div>

          <section className="report-image-upload" aria-labelledby="report-image-title">
            <div className="report-image-upload-heading">
              <span className="report-image-upload-icon"><ImagePlus size={19} /></span>
              <div>
                <h3 id="report-image-title">{t("report.imageUpload")}</h3>
                <p>{t("report.imageUploadHint")}</p>
              </div>
            </div>
            <label className={`report-image-picker${images.length >= 5 || submitting ? " disabled" : ""}`}>
              <ImagePlus size={19} />
              <span>{t("report.chooseImages")}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                multiple
                onChange={handleImageSelection}
                disabled={images.length >= 5 || submitting}
              />
            </label>
            <p className="report-image-rules">{t("report.imageRules", { count: images.length })}</p>
            {images.length > 0 && (
              <div className="report-image-previews">
                {images.map((image, index) => (
                  <div className="report-image-preview" key={`${image.file.name}-${image.file.lastModified}-${index}`}>
                    <img src={image.preview} alt={t("report.imagePreview", { index: index + 1 })} />
                    <button
                      type="button"
                      aria-label={t("report.removeImage", { name: image.file.name })}
                      onClick={() => removeImage(index)}
                      disabled={submitting}
                    >
                      <X size={15} />
                    </button>
                    <span title={image.file.name}>{image.file.name}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {error && (
            <p className="report-submit-error" role="alert">
              {localizeMessage(error)}
            </p>
          )}
          <button type="submit" className="auth-button" disabled={submitting}>
            {submitting ? t("report.submitting") : t("report.submit")} <Send size={19} />
          </button>
        </form>
      </div>
    </div>
  );
}

export default ReportGarbage;
