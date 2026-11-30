import { Router } from 'express';
import { listUsers, setUserStatus, deleteUser } from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

// Every admin route requires login AND the admin role
router.use(protect, authorize('admin'));

router.get('/users', listUsers);
router.patch('/users/:id/status', setUserStatus);
router.delete('/users/:id', deleteUser);

export default router;
