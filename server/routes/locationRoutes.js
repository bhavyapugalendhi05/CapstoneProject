const express = require("express");
const router = express.Router();

// Convert GPS coordinates into a readable address
router.get("/reverse", async (req, res) => {
  try {
    const { latitude, longitude } = req.query;

    if (!latitude || !longitude) {
      return res.status(400).json({
        message: "Latitude and longitude are required."
      });
    }

    const lat = Number(latitude);
    const lon = Number(longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 || lat > 90 ||
      lon < -180 || lon > 180
    ) {
      return res.status(400).json({
        message: "Invalid coordinates."
      });
    }

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`,
      {
        headers: {
          "User-Agent": "EcoTrackSmartWasteManagement/1.0"
        }
      }
    );

    if (!response.ok) {
      throw new Error("Location service unavailable.");
    }

    const data = await response.json();

    res.json({
      address: data.address,
      displayName: data.display_name
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to find the address.",
      error: error.message
    });
  }
});

module.exports = router;