import Donor from '../models/Donor.js';
import { eligibilityCutoff } from './eligibility.js';

/**
 * Finds donors who can help with a request:
 *   - same blood group
 *   - same city
 *   - marked available
 *   - eligible by last donation date (never donated, or last donation is older
 *     than DONATION_GAP_DAYS)
 *   - account still active
 * The compound index on Donor { bloodGroup, city, isAvailable, lastDonationDate }
 * serves this query.
 */
export const findMatchingDonors = async (bloodGroup, city) => {
  const donors = await Donor.find({
    bloodGroup,
    city: String(city).trim().toLowerCase(),
    isAvailable: true,
    $or: [{ lastDonationDate: null }, { lastDonationDate: { $lte: eligibilityCutoff() } }],
  }).populate({ path: 'user', select: 'name isActive', match: { isActive: true } });

  // populate() sets `user` to null when the account is inactive
  return donors.filter((donor) => donor.user);
};
