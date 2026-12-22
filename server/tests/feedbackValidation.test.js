const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Feedback = require("../models/Feedback");
const Notification = require("../models/Notification");
const {
  getMyFeedback,
  respondToFeedback,
  submitFeedback
} = require("../controllers/feedbackController");
const {
  feedbackCategories,
  validateFeedbackInput
} = require("../utils/feedbackValidation");

test("feedback accepts valid ratings, categories, and message lengths", () => {
  assert.equal(
    validateFeedbackInput(5, "Website Experience", "A useful feedback message."),
    null
  );
  assert.equal(
    validateFeedbackInput(1, feedbackCategories[4], "1234567890"),
    null
  );
  assert.equal(
    validateFeedbackInput(4, "Other", "a".repeat(2000)),
    null
  );
});

test("feedback rejects out-of-range or fractional ratings", () => {
  for (const rating of [0, 6, 1.5, "5", null]) {
    assert.match(
      validateFeedbackInput(rating, "Other", "A useful feedback message."),
      /Rating must/
    );
  }
});

test("feedback rejects unknown categories and messages outside the allowed length", () => {
  assert.match(
    validateFeedbackInput(3, "Other service", "A useful feedback message."),
    /category/
  );
  assert.match(validateFeedbackInput(3, "Other", "short"), /10 and 2000/);
  assert.match(
    validateFeedbackInput(3, "Other", "a".repeat(2001)),
    /10 and 2000/
  );
});

test("feedback submission uses the authenticated user instead of a supplied user ID", async () => {
  const userId = new mongoose.Types.ObjectId();
  const suppliedUserId = new mongoose.Types.ObjectId();
  const originalCreate = Feedback.create;
  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
  let createdFeedback;
  Feedback.create = async (record) => {
    createdFeedback = record;
    return { ...record, _id: new mongoose.Types.ObjectId() };
  };

  try {
    await submitFeedback(
      {
        user: { _id: userId },
        body: {
          user: suppliedUserId,
          rating: 5,
          category: "Other",
          message: "A useful feedback message."
        }
      },
      response
    );
    assert.equal(response.statusCode, 201);
    assert.equal(String(createdFeedback.user), String(userId));
    assert.notEqual(String(createdFeedback.user), String(suppliedUserId));
  } finally {
    Feedback.create = originalCreate;
  }
});

test("users can only retrieve feedback matching their authenticated user ID", async () => {
  const userId = new mongoose.Types.ObjectId();
  const originalFind = Feedback.find;
  const expectedFeedback = [{ _id: new mongoose.Types.ObjectId(), user: userId }];
  let queryFilter;
  Feedback.find = (filter) => {
    queryFilter = filter;
    return {
      sort(sort) {
        assert.deepEqual(sort, { createdAt: -1 });
        return Promise.resolve(expectedFeedback);
      }
    };
  };
  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await getMyFeedback({ user: { _id: userId } }, response);
    assert.deepEqual(queryFilter, { user: userId });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, expectedFeedback);
  } finally {
    Feedback.find = originalFind;
  }
});

test("admin responses are saved and create a feedback notification for its owner", async () => {
  const feedbackId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const feedback = {
    _id: feedbackId,
    user: userId,
    status: "Reviewed",
    response: "",
    save: async () => {}
  };
  const originalFindById = Feedback.findById;
  const originalNotificationCreate = Notification.create;
  let notification;
  Feedback.findById = async (id) => {
    assert.equal(String(id), String(feedbackId));
    return feedback;
  };
  Notification.create = async (record) => {
    notification = record;
  };
  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await respondToFeedback(
      {
        params: { id: String(feedbackId) },
        body: { response: "Thank you for sharing your feedback." },
        user: { _id: adminId }
      },
      response
    );
    assert.equal(response.statusCode, 200);
    assert.equal(feedback.status, "Responded");
    assert.equal(feedback.response, "Thank you for sharing your feedback.");
    assert.equal(String(feedback.respondedBy), String(adminId));
    assert.equal(String(notification.user), String(userId));
    assert.equal(String(notification.feedback), String(feedbackId));
    assert.equal(notification.type, "feedback_response");
  } finally {
    Feedback.findById = originalFindById;
    Notification.create = originalNotificationCreate;
  }
});
