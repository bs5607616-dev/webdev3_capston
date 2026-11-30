import Request from '../models/Request.js';
import Response from '../models/Response.js';
import Donor from '../models/Donor.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { findMatchingDonors } from '../utils/matching.js';
import { emitToUser, isOnline } from '../utils/notify.js';

// Loads a request and checks that the caller is the owning hospital (or an admin)
const loadOwnedRequest = async (req) => {
  const request = await Request.findById(req.params.id).populate('hospital', 'name phone city');
  if (!request) throw new ApiError(404, 'Blood request not found');

  const isOwner = request.hospital && request.hospital._id.equals(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only manage your own blood requests');
  }
  return request;
};

// POST /api/requests   (hospital)
export const createRequest = asyncHandler(async (req, res) => {
  const { patientName, bloodGroup, units, urgency, city, neededBy, notes } = req.body;

  if (neededBy && new Date(neededBy) < new Date()) {
    throw new ApiError(400, 'Needed-by date must be in the future');
  }

  const request = await Request.create({
    hospital: req.user._id,
    patientName,
    bloodGroup,
    units,
    urgency,
    city: city || req.user.city,
    neededBy: neededBy || undefined,
    notes,
  });

  // 1) Matching query: same group + same city + eligible by last donation date
  const donors = await findMatchingDonors(request.bloodGroup, request.city);

  // 2) Live alert, delivered only to matching donors who are online right now
  const io = req.app.get('io');
  const alert = {
    requestId: request._id,
    hospitalName: req.user.name,
    bloodGroup: request.bloodGroup,
    units: request.units,
    urgency: request.urgency,
    city: request.city,
    neededBy: request.neededBy,
    createdAt: request.createdAt,
  };
  const notifiedOnline = donors.filter((donor) => emitToUser(io, donor.user._id, 'request:new', alert)).length;

  res.status(201).json({ success: true, request, matchedDonors: donors.length, notifiedOnline });
});

// GET /api/requests/open   (donor) - open requests that match the donor's group and city
export const getOpenRequestsForDonor = asyncHandler(async (req, res) => {
  const donor = await Donor.findOne({ user: req.user._id });
  if (!donor) throw new ApiError(404, 'Donor profile not found');

  const requests = await Request.find({ status: 'open', bloodGroup: donor.bloodGroup, city: donor.city })
    .populate('hospital', 'name phone city')
    .sort({ createdAt: -1 })
    .lean();

  const responses = await Response.find({
    donor: req.user._id,
    request: { $in: requests.map((r) => r._id) },
  }).lean();
  const responseByRequest = new Map(responses.map((r) => [String(r.request), r.status]));

  res.json({
    success: true,
    eligible: donor.isEligible,
    available: donor.isAvailable,
    nextEligibleDate: donor.nextEligibleDate,
    requests: requests.map((r) => ({ ...r, myResponse: responseByRequest.get(String(r._id)) || null })),
  });
});

// GET /api/requests/mine   (hospital)
export const getMyRequests = asyncHandler(async (req, res) => {
  const requests = await Request.find({ hospital: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, count: requests.length, requests });
});

// GET /api/requests/:id   (owner hospital or admin)
export const getRequest = asyncHandler(async (req, res) => {
  const request = await loadOwnedRequest(req);
  res.json({ success: true, request });
});

// GET /api/requests/:id/matches   (owner hospital or admin)
export const getRequestMatches = asyncHandler(async (req, res) => {
  const request = await loadOwnedRequest(req);
  const donors = await findMatchingDonors(request.bloodGroup, request.city);
  const io = req.app.get('io');

  res.json({
    success: true,
    count: donors.length,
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

// GET /api/requests/:id/responses   (owner hospital or admin)
export const getRequestResponses = asyncHandler(async (req, res) => {
  const request = await loadOwnedRequest(req);
  const responses = await Response.find({ request: request._id })
    .populate('donor', 'name phone')
    .sort({ updatedAt: -1 })
    .lean();

  res.json({
    success: true,
    count: responses.length,
    responses: responses.map((r) => ({
      ...r,
      // Donors who declined keep their contact details private
      donor: r.status === 'declined' && r.donor ? { _id: r.donor._id, name: r.donor.name } : r.donor,
    })),
  });
});

// PATCH /api/requests/:id/cancel   (owner hospital or admin)
export const cancelRequest = asyncHandler(async (req, res) => {
  const request = await loadOwnedRequest(req);
  if (request.status !== 'open') throw new ApiError(409, `Request is already ${request.status}`);

  request.status = 'cancelled';
  await request.save();
  res.json({ success: true, request });
});
