import { Router } from 'express'
import healthRoutes from './health.js'
import authRoutes from './auth.js'
import adminRoutes from './admin.js'
import playlistRoutes from './playlist.js'
import kontenRoutes from './konten.js'
import tvRoutes from './tv.js'

const router = Router()

router.use(healthRoutes)
router.use(authRoutes)
router.use(adminRoutes)
router.use(playlistRoutes)
router.use(kontenRoutes)
router.use(tvRoutes)

export default router