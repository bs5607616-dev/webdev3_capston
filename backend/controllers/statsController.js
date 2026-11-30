import Donor from '../models/Donor.js';
import Request from '../models/Request.js';
import Response from '../models/Response.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { BLOOD_GROUPS } from '../utils/constants.js';
import { eligibilityCutoff } from '../utils/eligibility.js';

// GET /api/stats/blood-groups   (hospital, admin)
// Stock (available donor pool) and request statistics per blood group.
export const bloodGroupStats = asyncHandler(async (_req, res) => {
  const cutoff = eligibilityCutoff();

  const [requestStats, donorStats] = await Promise.all([
    // AGGREGATION 1: requests grouped by blood group
    Request.aggregate([
      {
        $group: {
          _id: '$bloodGroup',
          totalRequests: { $sum: 1 },
          openRequests: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
          fulfilledRequests: { $sum: { $cond: [{ $eq: ['$status', 'fulfilled'] }, 1, 0] } },
          unitsRequested: { $sum: '$units' },
          unitsFulfilled: { $sum: '$unitsFulfilled' },
          // units still needed on requests that are open
          unitsPending: {
            $sum: { $cond: [{ $eq: ['$status', 'open'] }, { $subtract: ['$units', '$unitsFulfilled'] }, 0] },
          },
        },
      },
    ]),
    // AGGREGATION 2: donor pool grouped by blood group
    Donor.aggregate([
      {
        $group: {
          _id: '$bloodGroup',
          registeredDonors: { $sum: 1 },
          availableDonors: {
            $sum: {
              $cond: [
                {
                  $and: [
                    '$isAvailable',
                    { $lte: [{ $ifNull: ['$lastDonationDate', new Date(0)] }, cutoff] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const requestsByGroup = new Map(requestStats.map((row) => [row._id, row]));
  const donorsByGroup = new Map(donorStats.map((row) => [row._id, row]));

  // Merge both results so every blood group appears, even with zero data
  const stats = BLOOD_GROUPS.map((group) => {
    const r = requestsByGroup.get(group) || {};
    const d = donorsByGroup.get(group) || {};
    const unitsPending = r.unitsPending || 0;
    const availableDonors = d.availableDonors || 0;
    return {
      bloodGroup: group,
      registeredDonors: d.registeredDonors || 0,
      availableDonors,
      totalRequests: r.totalRequests || 0,
      openRequests: r.openRequests || 0,
      fulfilledRequests: r.fulfilledRequests || 0,
      unitsRequested: r.unitsRequested || 0,
      unitsFulfilled: r.unitsFulfilled || 0,
      unitsPending,
      shortage: Math.max(0, unitsPending - availableDonors),
    };
  });

  res.json({ success: true, stats });
});

// GET /api/stats/my-requests   (hospital)
// Each of the hospital's requests with response counts, using $lookup.
export const myRequestStats = asyncHandler(async (req, res) => {
  const countByStatus = (status) => ({
    $size: {
      $filter: { input: '$responses', as: 'r', cond: { $eq: ['$$r.status', status] } },
    },
  });

  const requests = await Request.aggregate([
    { $match: { hospital: req.user._id } },
    // AGGREGATION 3: join responses to each request
    {
      $lookup: {
        from: Response.collection.name,
        localField: '_id',
        foreignField: 'request',
        as: 'responses',
      },
    },
    {
      $project: {
        patientName: 1,
        bloodGroup: 1,
        units: 1,
        unitsFulfilled: 1,
        urgency: 1,
        status: 1,
        city: 1,
        createdAt: 1,
        accepted: countByStatus('accepted'),
        declined: countByStatus('declined'),
        completed: countByStatus('completed'),
      },
    },
    { $sort: { createdAt: -1 } },
  ]);

  res.json({ success: true, count: requests.length, requests });
});

// GET /api/stats/overview   (admin)
export const overview = asyncHandler(async (_req, res) => {
  const [usersByRole, requestsByStatus, responsesByStatus] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Request.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Response.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const toMap = (rows) => Object.fromEntries(rows.map((row) => [row._id, row.count]));

  res.json({
    success: true,
    users: toMap(usersByRole),
    requests: toMap(requestsByStatus),
    responses: toMap(responsesByStatus),
  });
});
