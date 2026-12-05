import { Router } from 'express'
import healthRoutes from './health.js'
import authRoutes from './auth.js'
import adminRoutes from './admin.js'
import playlistRoutes from './playlist.js'
import kontenRoutes from './konten.js'
import tvRoutes from './tv.js'
import playbackRoutes from './playback.js'
import playerRoutes from './player.js'
import riwayatRoutes from './riwayat.js'

const router = Router()

router.use(healthRoutes)
router.use(authRoutes)
router.use(adminRoutes)
router.use(playlistRoutes)
router.use(kontenRoutes)
router.use(tvRoutes)
router.use(playbackRoutes)
router.use(playerRoutes)
router.use(riwayatRoutes)

export default router