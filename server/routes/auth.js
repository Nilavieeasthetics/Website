import express from 'express';
import { LoginLimiter, protectAdmin } from '../middleware/auth.js';
import {
  GetUser,
  Login,
  logoutAdmin,
  register,
  resetPasswordWithOtp,
  sendResetOtp,
  verifyResetOtp
} from '../controller/auth.js';

const router = express.Router();

router.post('/register', LoginLimiter, register);
router.post('/login', LoginLimiter, Login);
router.post('/forgot-password/send-otp', LoginLimiter, sendResetOtp);
router.post('/forgot-password/verify-otp', LoginLimiter, verifyResetOtp);
router.post('/forgot-password/reset', LoginLimiter, resetPasswordWithOtp);
router.get('/verify', protectAdmin, GetUser);
router.get('/get-user', protectAdmin, GetUser);
router.post('/logout', logoutAdmin);

export default router;
