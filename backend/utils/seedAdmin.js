const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');

async function seedAdmin() {
  await connectDB();
  const email = process.env.SEED_ADMIN_EMAIL || 'admin@lungscope.ai';
  const password = process.env.SEED_ADMIN_PASSWORD || 'Admin@LungScope2026!';
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Admin account already exists for ${email}`);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      fullName: 'LungScope System Administrator',
      email,
      passwordHash,
      role: 'admin',
      accountStatus: 'active',
      consentRecords: [
        { consentType: 'terms_of_service', version: '1.0' },
        { consentType: 'privacy_policy', version: '1.0' },
        { consentType: 'medical_disclaimer', version: '1.0' },
      ],
    });
    console.log(`Created admin account: ${email}`);
  }
  await disconnectDB();
}

seedAdmin().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
