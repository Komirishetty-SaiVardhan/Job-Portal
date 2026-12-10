import dotenv from "dotenv";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import User from "../models/User.js";
import { connectDB } from "../config/db.js";

dotenv.config();

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "Platform Admin";

  if (!email || !password) {
    console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD in environment before running seedAdmin.");
    process.exit(1);
  }

  if (password.length < 8) {
    console.error("ADMIN_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ email });
  const hashedPassword = await bcrypt.hash(password, 12);

  if (existing) {
    existing.role = "admin";
    existing.isActive = true;
    existing.verificationStatus = "approved";
    existing.password = hashedPassword;
    await existing.save();
    console.log(`Updated existing admin account: ${email}`);
  } else {
    await User.create({
      name,
      email,
      password: hashedPassword,
      role: "admin",
      isActive: true,
      verificationStatus: "approved",
    });
    console.log(`Created admin account: ${email}`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error("Failed to seed admin:", err.message);
  process.exit(1);
});
