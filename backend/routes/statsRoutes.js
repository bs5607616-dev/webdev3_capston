import { Router } from 'express';
import { bloodGroupStats, myRequestStats, overview } from '../controllers/statsController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/blood-groups', authorize('hospital', 'admin'), bloodGroupStats);
router.get('/my-requests', authorize('hospital'), myRequestStats);
router.get('/overview', authorize('admin'), overview);

export default router;
