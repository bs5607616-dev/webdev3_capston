import { Router } from 'express';
import { getMyResponses, completeResponse } from '../controllers/responseController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/mine', authorize('donor'), getMyResponses);
router.patch('/:id/complete', authorize('hospital', 'admin'), completeResponse);

export default router;
