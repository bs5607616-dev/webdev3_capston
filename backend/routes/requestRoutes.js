import { Router } from 'express';
import {
  createRequest,
  getOpenRequestsForDonor,
  getMyRequests,
  getRequest,
  getRequestMatches,
  getRequestResponses,
  cancelRequest,
} from '../controllers/requestController.js';
import { respondToRequest } from '../controllers/responseController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.post('/', authorize('hospital'), createRequest);
router.get('/open', authorize('donor'), getOpenRequestsForDonor); // must come before "/:id"
router.get('/mine', authorize('hospital'), getMyRequests);

router.get('/:id', authorize('hospital', 'admin'), getRequest);
router.get('/:id/matches', authorize('hospital', 'admin'), getRequestMatches);
router.get('/:id/responses', authorize('hospital', 'admin'), getRequestResponses);
router.patch('/:id/cancel', authorize('hospital', 'admin'), cancelRequest);
router.post('/:id/respond', authorize('donor'), respondToRequest);

export default router;
