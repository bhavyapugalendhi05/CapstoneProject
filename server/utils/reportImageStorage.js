const fs = require("fs");
const path = require("path");
const { randomBytes } = require("crypto");

const reportImageDirectory = path.resolve(
  process.env.REPORT_UPLOAD_DIR || path.resolve(__dirname, "..", "uploads", "reports")
);
const imageExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

const createImageMetadata = (file) => ({
  storageKey: `${randomBytes(16).toString("hex")}${imageExtensions[file.mimetype]}`,
  mimeType: file.mimetype,
  originalName: path.basename(file.originalname).slice(0, 255),
  size: file.size
});

const persistReportImages = async (files, images) => {
  await fs.promises.mkdir(reportImageDirectory, { recursive: true });
  const savedPaths = [];

  try {
    for (let index = 0; index < files.length; index += 1) {
      const imagePath = path.join(reportImageDirectory, images[index].storageKey);
      await fs.promises.writeFile(imagePath, files[index].buffer, { flag: "wx" });
      savedPaths.push(imagePath);
    }
  } catch (error) {
    await Promise.all(savedPaths.map((imagePath) => fs.promises.unlink(imagePath)));
    throw error;
  }
};

const readReportImage = (storageKey) =>
  fs.promises.readFile(path.join(reportImageDirectory, storageKey));

module.exports = {
  createImageMetadata,
  persistReportImages,
  readReportImage
};
