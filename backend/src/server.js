import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import routes from './routes/index.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'

const app = express()

app.use(cors())
app.use(express.json())

const __dirname = path.dirname(fileURLToPath(import.meta.url))
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

app.use('/api', routes)

// Halaman web hasil "npm run build", disajikan dari server yang sama
const folderWeb = path.join(__dirname, '..', '..', 'frontend', 'dist')

if (fs.existsSync(folderWeb)) {
  app.use(express.static(folderWeb))

  // Alamat halaman seperti /playlist atau /player dikembalikan ke index.html
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next()
    }
    res.sendFile(path.join(folderWeb, 'index.html'))
  })
}

app.use(notFound)
app.use(errorHandler)

const port = process.env.PORT || 3000

// 0.0.0.0 supaya server bisa diakses dari komputer lain di jaringan lokal (PC TV)
app.listen(port, '0.0.0.0', () => {
  console.log(`Server berjalan di http://localhost:${port}`)
})