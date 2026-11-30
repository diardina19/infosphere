import { Router } from 'express'
import healthRoutes from './health.js'
import authRoutes from './auth.js'

const router = Router()

router.use(healthRoutes)
router.use(authRoutes)

export default router