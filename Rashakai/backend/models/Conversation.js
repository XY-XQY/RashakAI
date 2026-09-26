import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true, maxlength: 8000 },
  weatherFetchedAt: { type: Date, default: null },
}, { timestamps: true, _id: true })

const conversationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  messages: { type: [messageSchema], default: [] },
  lastCoordinates: {
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
  },
}, { timestamps: true })

export default mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema)
