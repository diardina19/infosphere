
import multer from 'multer'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const FOLDER_UPLOAD = path.join(__dirname, '..', 'uploads')

const TIPE_VIDEO = [
  'video/mp4',
  'video/webm',
  'application/octet-stream'
]

const BATAS_UKURAN = 700 * 1024 * 1024 // 700 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, FOLDER_UPLOAD),

  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: BATAS_UKURAN },

  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()

    console.log('Nama file:', file.originalname)
    console.log('MIME type:', file.mimetype)

    if (!['.mp4', '.webm'].includes(ext)) {
      return cb(new Error('FORMAT_TIDAK_DIDUKUNG'))
    }

    if (!TIPE_VIDEO.includes(file.mimetype)) {
      return cb(new Error('FORMAT_TIDAK_DIDUKUNG'))
    }

    cb(null, true)
  },
}).single('video')

export function uploadVideo(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next()

    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        pesan: 'Ukuran video maksimal 700 MB.'
      })
    }

    if (err.message === 'FORMAT_TIDAK_DIDUKUNG') {
      return res.status(400).json({
        pesan: 'Format video harus MP4 atau WebM.'
      })
    }

    console.error(err)

    res.status(500).json({
      pesan: 'Gagal mengunggah video.'
    })
  })
}
