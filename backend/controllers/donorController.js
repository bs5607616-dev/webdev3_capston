import Donor from '../models/Donor.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { BLOOD_GROUPS } from '../utils/constants.js';
import { findMatchingDonors } from '../utils/matching.js';
import { isOnline } from '../utils/notify.js';

const getOwnProfile = async (userId) => {
  const donor = await Donor.findOne({ user: userId });
  if (!donor) throw new ApiError(404, 'Donor profile not found');
  return donor;
};

// GET /api/donors/me   (donor)
export const getMyProfile = asyncHandler(async (req, res) => {
  const donor = await getOwnProfile(req.user._id);
  res.json({ success: true, donor });
});

// PUT /api/donors/me   (donor)
export const updateMyProfile = asyncHandler(async (req, res) => {
  const donor = await getOwnProfile(req.user._id);

  // Whitelist: only these fields may be changed by the donor
  for (const field of ['bloodGroup', 'city', 'lastDonationDate', 'isAvailable']) {
    if (req.body[field] !== undefined) {
      donor[field] = req.body[field] === '' ? undefined : req.body[field];
    }
  }

  await donor.save(); // schema validators run here
  res.json({ success: true, donor });
});

// GET /api/donors/search?bloodGroup=O+&city=Delhi   (hospital, admin)
export const searchDonors = asyncHandler(async (req, res) => {
  const { bloodGroup, city } = req.query;

  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    throw new ApiError(400, `bloodGroup is required and must be one of ${BLOOD_GROUPS.join(', ')}`);
  }
  if (typeof city !== 'string' || !city.trim()) throw new ApiError(400, 'city is required');

  const io = req.app.get('io');
  const donors = await findMatchingDonors(bloodGroup, city);

  res.json({
    success: true,
    count: donors.length,
    // Contact details are intentionally not exposed until a donor accepts a request
    donors: donors.map((donor) => ({
      id: donor._id,
      name: donor.user.name,
      bloodGroup: donor.bloodGroup,
      city: donor.city,
      lastDonationDate: donor.lastDonationDate,
      online: isOnline(io, donor.user._id),
    })),
  });
});
