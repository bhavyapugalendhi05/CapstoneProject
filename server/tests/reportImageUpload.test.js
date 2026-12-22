const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { randomUUID } = require("crypto");

const originalUploadDirectory = process.env.REPORT_UPLOAD_DIR;
const testUploadDirectory = path.join(os.tmpdir(), `ecotrack-report-images-${randomUUID()}`);
process.env.REPORT_UPLOAD_DIR = testUploadDirectory;

const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Report = require("../models/Report");
const Notification = require("../models/Notification");
const reportRoutes = require("../routes/reportRoutes");

test("authenticated report upload supports images, rejects invalid files, and scopes image reads", async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const originalReportCreate = Report.create;
  const originalReportFindById = Report.findById;
  const originalReportDeleteOne = Report.deleteOne;
  const originalNotificationCreate = Notification.create;
  const secret = "report-image-test-secret";
  const ownerId = "67a123456789012345678901";
  const otherUserId = "67a123456789012345678902";
  const adminId = "67a123456789012345678903";
  const owner = { _id: ownerId, name: "Report Owner", role: "user" };
  const otherUser = { _id: otherUserId, name: "Other User", role: "user" };
  const admin = { _id: adminId, name: "Admin", role: "admin" };
  const users = new Map([[ownerId, owner], [otherUserId, otherUser], [adminId, admin]]);
  const reports = new Map();
  const storedKeys = [];
  let nextReportNumber = 1;

  process.env.JWT_SECRET = secret;
  User.findById = (id) => ({
    async select(projection) {
      assert.equal(projection, "-password");
      return users.get(String(id));
    }
  });
  Report.create = async (record) => {
    const report = {
      ...record,
      _id: `67a1234567890123456789${String(nextReportNumber++).padStart(2, "0")}`
    };
    reports.set(String(report._id), report);
    return report;
  };
  Report.findById = (id) => ({
    async select(projection) {
      assert.equal(projection, "user images");
      return reports.get(String(id)) || null;
    }
  });
  Report.deleteOne = async ({ _id }) => {
    reports.delete(String(_id));
  };
  Notification.create = async () => {};

  const app = express();
  app.use(express.json());
  app.use("/api/reports", reportRoutes);
  const server = app.listen(0, "127.0.0.1");

  const tokenFor = (id) => jwt.sign({ id }, secret);
  const reportForm = (token, files = []) => {
    const form = new FormData();
    form.set("area", "Central area");
    form.set("landmark", "Near the public library");
    form.set("wasteType", "Plastic");
    form.set("description", "Waste is accumulating at this location.");
    files.forEach(({ name, type, content }) => {
      form.append("images", new Blob([content], { type }), name);
    });
    return fetch(`http://127.0.0.1:${server.address().port}/api/reports`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form
    });
  };

  const png = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x00
  ]);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x00]);
  const ownerToken = tokenFor(ownerId);
  const otherToken = tokenFor(otherUserId);
  const adminToken = tokenFor(adminId);

  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.once("listening", resolve);
    });

    const multipleUploadResponse = await reportForm(ownerToken, [
      { name: "location.png", type: "image/png", content: png },
      { name: "detail.jpeg", type: "image/jpeg", content: jpeg },
      {
        name: "third.webp",
        type: "image/webp",
        content: Buffer.from("RIFF\x00\x00\x00\x00WEBP")
      }
    ]);
    assert.equal(multipleUploadResponse.status, 201);
    const multipleUploadData = await multipleUploadResponse.json();
    const uploadedReport = multipleUploadData.report;
    assert.equal(uploadedReport.images.length, 3);
    assert.match(uploadedReport.images[0].storageKey, /^[a-f0-9]{32}\.png$/);
    assert.equal(uploadedReport.images[0].mimeType, "image/png");
    storedKeys.push(...uploadedReport.images.map((image) => image.storageKey));

    const anotherUserImageResponse = await fetch(
      `http://127.0.0.1:${server.address().port}/api/reports/${uploadedReport._id}/images/${uploadedReport.images[0].storageKey}`,
      { headers: { Authorization: `Bearer ${otherToken}` } }
    );
    assert.equal(anotherUserImageResponse.status, 403);

    const ownerImageResponse = await fetch(
      `http://127.0.0.1:${server.address().port}/api/reports/${uploadedReport._id}/images/${uploadedReport.images[0].storageKey}`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(ownerImageResponse.status, 200);
    assert.equal(ownerImageResponse.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await ownerImageResponse.arrayBuffer()), png);

    const adminImageResponse = await fetch(
      `http://127.0.0.1:${server.address().port}/api/reports/${uploadedReport._id}/images/${uploadedReport.images[0].storageKey}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(adminImageResponse.status, 200);

    const noImageResponse = await reportForm(ownerToken);
    assert.equal(noImageResponse.status, 201);
    const noImageData = await noImageResponse.json();
    assert.deepEqual(noImageData.report.images, []);

    const invalidExtensionResponse = await reportForm(ownerToken, [
      { name: "location.gif", type: "image/gif", content: png }
    ]);
    assert.equal(invalidExtensionResponse.status, 400);

    const invalidSignatureResponse = await reportForm(ownerToken, [
      { name: "location.png", type: "image/png", content: Buffer.from("not an image") }
    ]);
    assert.equal(invalidSignatureResponse.status, 400);
    assert.match((await invalidSignatureResponse.json()).message, /content does not match/i);

    const oversizedResponse = await reportForm(ownerToken, [{
      name: "large.png",
      type: "image/png",
      content: Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)])
    }]);
    assert.equal(oversizedResponse.status, 400);
    assert.match((await oversizedResponse.json()).message, /5 MB/i);

    const tooManyResponse = await reportForm(ownerToken, Array.from({ length: 6 }, (_, index) => ({
      name: `location-${index}.png`,
      type: "image/png",
      content: png
    })));
    assert.equal(tooManyResponse.status, 400);
    assert.match((await tooManyResponse.json()).message, /up to 5/i);

    const unauthorizedResponse = await reportForm("", []);
    assert.equal(unauthorizedResponse.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    User.findById = originalFindById;
    Report.create = originalReportCreate;
    Report.findById = originalReportFindById;
    Report.deleteOne = originalReportDeleteOne;
    Notification.create = originalNotificationCreate;
    await Promise.all(
      storedKeys.map((storageKey) =>
        fs.promises.unlink(path.join(testUploadDirectory, storageKey)).catch((error) => {
          if (error.code !== "ENOENT") throw error;
        })
      )
    );
    await fs.promises.rm(testUploadDirectory, { recursive: true, force: true });

    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    if (originalUploadDirectory === undefined) delete process.env.REPORT_UPLOAD_DIR;
    else process.env.REPORT_UPLOAD_DIR = originalUploadDirectory;
  }
});
