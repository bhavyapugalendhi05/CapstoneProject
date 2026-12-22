const express = require("express");
const router = express.Router();
const {
  createVehicle,
  createWorker,
  getVehicles,
  getWorkers,
  updateVehicle,
  updateWorker
} = require("../controllers/resourceController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);

router.get("/workers", getWorkers);
router.post("/workers", createWorker);
router.put("/workers/:id", updateWorker);

router.get("/vehicles", getVehicles);
router.post("/vehicles", createVehicle);
router.put("/vehicles/:id", updateVehicle);

module.exports = router;
