import Request from '../models/Request.js';
import Response from '../models/Response.js';
import Donor from '../models/Donor.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { emitToUser } from '../utils/notify.js';

// POST /api/requests/:id/respond   (donor)   body: { status: "accepted" | "declined", message? }
export const respondToRequest = asyncHandler(async (req, res) => {
  const { status, message } = req.body;
  if (!['accepted', 'declined'].includes(status)) {
    throw new ApiError(400, 'Status must be "accepted" or "declined"');
  }

  const request = await Request.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Blood request not found');
  if (request.status !== 'open') throw new ApiError(409, `This request is already ${request.status}`);

  const donor = await Donor.findOne({ user: req.user._id });
  if (!donor) throw new ApiError(404, 'Donor profile not found');

  if (donor.bloodGroup !== request.bloodGroup || donor.city !== request.city) {
    throw new ApiError(403, 'This request does not match your blood group and city');
  }

  if (status === 'accepted') {
    if (!donor.isAvailable) throw new ApiError(400, 'You are marked as unavailable. Update your profile first.');
    if (!donor.isEligible) {
      throw new ApiError(
        400,
        `You are not eligible to donate yet. Next eligible date: ${donor.nextEligibleDate.toDateString()}`
      );
    }
  }

  let response = await Response.findOne({ request: request._id, donor: req.user._id });
  if (response?.status === 'completed') throw new ApiError(409, 'Your donation for this request is already completed');

  const isNew = !response;
  if (isNew) response = new Response({ request: request._id, donor: req.user._id });
  response.status = status;
  response.message = message;
  response.respondedAt = new Date();
  await response.save();

  // Tell the hospital live (if it is online)
  emitToUser(req.app.get('io'), request.hospital, 'response:new', {
    requestId: request._id,
    donorName: req.user.name,
    bloodGroup: request.bloodGroup,
    status,
  });

  res.status(isNew ? 201 : 200).json({ success: true, response });
});

// GET /api/responses/mine   (donor)
export const getMyResponses = asyncHandler(async (req, res) => {
  const responses = await Response.find({ donor: req.user._id })
    .populate({ path: 'request', populate: { path: 'hospital', select: 'name city' } })
    .sort({ updatedAt: -1 });

  res.json({ success: true, count: responses.length, responses });
});

// PATCH /api/responses/:id/complete   (owner hospital or admin) - confirms a donation happened
export const completeResponse = asyncHandler(async (req, res) => {
  const response = await Response.findById(req.params.id);
  if (!response) throw new ApiError(404, 'Response not found');

  const request = await Request.findById(response.request);
  if (!request) throw new ApiError(404, 'Blood request not found');

  if (req.user.role !== 'admin' && !request.hospital.equals(req.user._id)) {
    throw new ApiError(403, 'You can only manage responses to your own requests');
  }
  if (response.status !== 'accepted') {
    throw new ApiError(409, 'Only accepted responses can be marked as donated');
  }
  if (request.status !== 'open') throw new ApiError(409, `This request is already ${request.status}`);

  response.status = 'completed';
  request.unitsFulfilled += 1;
  if (request.unitsFulfilled >= request.units) request.status = 'fulfilled';

  await response.save();
  await request.save();
  // Starts the donor's waiting period (see eligibility rules)
  await Donor.updateOne({ user: response.donor }, { lastDonationDate: new Date() });

  emitToUser(req.app.get('io'), response.donor, 'donation:completed', {
    requestId: request._id,
    bloodGroup: request.bloodGroup,
  });

  res.json({ success: true, response, request });
});
