import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true, maxlength: 16000 },
  analysis: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true, _id: true })

const locationSchema = new mongoose.Schema({
  id: { type: String, required: true },
  label: { type: String, required: true, maxlength: 380 },
  name: { type: String, required: true, maxlength: 120 },
  admin1: { type: String, default: null, maxlength: 120 },
  admin2: { type: String, default: null, maxlength: 120 },
  country: { type: String, default: null, maxlength: 120 },
  countryCode: { type: String, default: null, maxlength: 2 },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  timezone: { type: String, default: null, maxlength: 80 },
  elevation: { type: Number, default: null },
  population: { type: Number, default: null },
}, { _id: false })

const conversationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  messages: { type: [messageSchema], default: [] },
  selectedLocation: { type: locationSchema, default: null },
}, { timestamps: true })

export default mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema)
