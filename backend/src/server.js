import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import routes from './routes/index.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'
import path from 'path'
import { fileURLToPath } from 'url'

const app = express()

app.use(cors())
app.use(express.json())

const __dirname = path.dirname(fileURLToPath(import.meta.url))
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

app.use('/api', routes)

app.use(notFound)
app.use(errorHandler)

const port = process.env.PORT || 3000

// 0.0.0.0 supaya server bisa diakses dari komputer lain di jaringan lokal (PC TV)
app.listen(port, '0.0.0.0', () => {
  console.log(`Server berjalan di http://localhost:${port}`)
})