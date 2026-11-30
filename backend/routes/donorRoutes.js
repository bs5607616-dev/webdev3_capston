import { Router } from 'express';
import { getMyProfile, updateMyProfile, searchDonors } from '../controllers/donorController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/search', authorize('hospital', 'admin'), searchDonors);
router.get('/me', authorize('donor'), getMyProfile);
router.put('/me', authorize('donor'), updateMyProfile);

export default router;
