import config from '../config/env.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Donors whose last donation is on/before this date may donate again. */
export const eligibilityCutoff = (now = new Date()) =>
  new Date(now.getTime() - config.donationGapDays * DAY_MS);

export const isEligible = (lastDonationDate, now = new Date()) =>
  !lastDonationDate || new Date(lastDonationDate) <= eligibilityCutoff(now);

export const nextEligibleDate = (lastDonationDate) =>
  lastDonationDate
    ? new Date(new Date(lastDonationDate).getTime() + config.donationGapDays * DAY_MS)
    : null;
