const feedbackCategories = [
  "Website Experience",
  "Waste Collection",
  "Admin Support",
  "Municipality Service",
  "Other"
];

const validateFeedbackInput = (rating, category, message) => {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return "Rating must be a whole number from 1 to 5.";
  }
  if (!feedbackCategories.includes(category)) {
    return "Select a valid feedback category.";
  }
  if (typeof message !== "string" || message.length < 10 || message.length > 2000) {
    return "Feedback message must contain between 10 and 2000 characters.";
  }

  return null;
};

module.exports = {
  feedbackCategories,
  validateFeedbackInput
};
