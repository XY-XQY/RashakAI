import mongoose from 'mongoose'

export async function connectDatabase() {
  const uri = process.env.MONGO_URL
  if (!uri || uri.includes('YOUR_')) {
    console.warn('MongoDB is not configured. Add MONGO_URL to backend/.env.')
    return false
  }

  try {
    await mongoose.connect(uri)
    console.log('MongoDB connected')
    return true
  } catch (error) {
    console.error('MongoDB connection failed:', error.message)
    return false
  }
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1
}
