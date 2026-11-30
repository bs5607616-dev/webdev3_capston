import mongoose from 'mongoose';
import config from '../config/env.js';
import User from '../models/User.js';

// Admin accounts cannot be created through the public API, so create one here:
//   npm run seed:admin
const run = async () => {
  await mongoose.connect(config.mongoUri);

  const email = (process.env.ADMIN_EMAIL || 'admin@lifelink.local').toLowerCase();
  const existing = await User.findOne({ email });

  if (existing) {
    console.log(`Admin already exists: ${email}`);
  } else {
    await User.create({
      name: process.env.ADMIN_NAME || 'LifeLink Admin',
      email,
      password: process.env.ADMIN_PASSWORD || 'Admin@12345',
      role: 'admin',
    });
    console.log(`Admin created: ${email}`);
  }

  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
