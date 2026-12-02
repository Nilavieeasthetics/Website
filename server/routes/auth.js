import express from 'express';
import { LoginLimiter, protectAdmin } from '../middleware/auth.js';
import { GetUser, Login, logoutAdmin } from '../controller/auth.js';

const router = express.Router();

router.post('/login', LoginLimiter, Login);
router.get('/verify', protectAdmin, GetUser);
router.post('/logout', logoutAdmin);

export default router;
