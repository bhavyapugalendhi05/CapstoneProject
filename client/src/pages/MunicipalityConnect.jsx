import { useState } from "react";
import "./MunicipalityConnect.css";
import { apiRequest } from "../api";
import { useLanguage } from "../i18n/useLanguage";
function MunicipalityConnect() {
  const { t, localizeMessage } = useLanguage();
  const [location, setLocation] = useState("");
  const [message, setMessage] = useState("");
  const [coordinates, setCoordinates] = useState(null);
  const [address, setAddress] = useState("");
  const [authority, setAuthority] = useState(null);
  
const searchAuthorityByLocation = async (searchLocation) => {
  try {
    setAuthority(null);
    setMessage({ key: "municipality.searching" });

    const data = await apiRequest(
      `https://ecotrack-backend-cq88.onrender.com/api/authorities/search?location=${encodeURIComponent(searchLocation)}`
    );

    if (Array.isArray(data) && data.length === 1) {
      setAuthority(data[0]);
      setMessage({ key: "municipality.found" });
    } else if (Array.isArray(data) && data.length === 0) {
      setMessage({ key: "municipality.noneFound" });
    } else {
      setMessage({ key: "municipality.multipleFound" });
    }
  } catch (error) {
    setMessage(error.message || "Unable to connect to the municipality service.");
  }
};
const getCurrentLocation = () => {
  if (!navigator.geolocation) {
    setMessage({ key: "municipality.geolocationUnsupported" });
    return;
  }

  setMessage({ key: "municipality.detecting" });

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      setCoordinates({ latitude, longitude });
      apiRequest(
  `https://ecotrack-backend-cq88.onrender.com/api/location/reverse?latitude=${latitude}&longitude=${longitude}`
)
  .then(async (data) => {
    if (data.displayName) {
      setAddress(data.displayName);
      const detectedPlace =
  data.address?.town ||
  data.address?.municipality ||
  data.address?.city ||
  data.address?.suburb ||
  "";

setLocation(detectedPlace);
if (detectedPlace) {
  const authorities = await apiRequest(
    `https://ecotrack-backend-cq88.onrender.com/api/authorities/search?location=${encodeURIComponent(detectedPlace)}`
  );

  const verifiedAuthority = authorities.find(
    (item) => item.verified
  );

  if (verifiedAuthority) {
    setAuthority(verifiedAuthority);
    setMessage({ key: "municipality.found" });
  } else {
    setAuthority(null);
    setMessage({ key: "municipality.locationDetectedNoMunicipality" });
  }
}
    
    } else {
      setMessage({ key: "municipality.addressNotFound" });
    }
  })
  .catch((error) => {
    setMessage(error.message || "Unable to connect to the municipality service.");
  })
      setMessage({ key: "municipality.locationDetected" });
    },
    () => {
      setMessage({ key: "municipality.allowLocation" });
    }
  );
};
  return (
    <div className="municipality-page">
      <h1>{t("municipality.title")}</h1>
      <p>{t("municipality.introduction")}</p>

      <input
        type="text"
        placeholder={t("municipality.locationPlaceholder")}
        value={location}
        onChange={(e) => setLocation(e.target.value)}
      />

     <button
  type="button"
  onClick={() => searchAuthorityByLocation(location.trim())}
>
  {t("municipality.search")}
</button>

      <button
  type="button"
  onClick={getCurrentLocation}
>
  {t("municipality.useCurrentLocation")}
</button>
      {message && (
        <p>{typeof message === "string" ? localizeMessage(message) : t(message.key)}</p>
      )}
      {coordinates && (
  <div>
    <h3>{t("municipality.coordinates")}</h3>
    <p>{t("municipality.latitude")}: {coordinates.latitude}</p>
    <p>{t("municipality.longitude")}: {coordinates.longitude}</p>
  </div>
)}
{address && (
  <div>
    <h3>{t("municipality.detectedAddress")}</h3>
    <p>{address}</p>
  </div>
)}
{authority && authority.verified && (
  <div>
    <h2>{t("municipality.details")}</h2>

    <h3>{authority.name}</h3>
    <p>{t("municipality.type")}: {authority.type}</p>
    <p>{t("municipality.district")}: {authority.district}</p>
    <p>{t("municipality.officeAddress")}: {authority.officeAddress}</p>
    <a
  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(authority.officeAddress)}`}
  target="_blank"
  rel="noopener noreferrer"
>
  {t("municipality.directions")}
</a>
    <p>
  {t("municipality.contactNumber")}:{" "}
  {authority.phone ? (
    <a href={`tel:${authority.phone}`}>
      {authority.phone}
    </a>
  ) : (
    t("common.notAvailable")
  )}
</p>
    <p>
  {t("municipality.email")}:{" "}
  {authority.email ? (
    <a href={`mailto:${authority.email}`}>
      {authority.email}
    </a>
  ) : (
    t("common.notAvailable")
  )}
</p>

   {authority.headOfficerName && (
  <p>{t("municipality.headOfficer")}: {authority.headOfficerName}</p>
)}
  </div>
)}
    </div>
  );
}

export default MunicipalityConnect;