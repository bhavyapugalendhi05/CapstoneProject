require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const LocalAuthority = require("./models/LocalAuthority");
const localAuthorities = require("./data/localAuthorities");

const seedAuthorities = async () => {
  try {
    await connectDB();

    for (const authority of localAuthorities) {
      await LocalAuthority.findOneAndUpdate(
        {
          name: authority.name,
          district: authority.district
        },
        authority,
        { upsert: true, new: true, runValidators: true }
      );
    }

    console.log("Local authorities saved successfully!");
  } catch (error) {
    console.error("Error saving authorities:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

seedAuthorities();