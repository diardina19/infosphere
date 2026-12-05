import { Router } from 'express'
import healthRoutes from './health.js'
import authRoutes from './auth.js'
import playlistRoutes from './playlist.js'
import kontenRoutes from './konten.js'

const router = Router()

router.use(healthRoutes)
router.use(authRoutes)
router.use(playlistRoutes)
router.use(kontenRoutes)

export default router