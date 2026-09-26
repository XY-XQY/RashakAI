import mongoose from 'mongoose'

const scenarioSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  waterLevel: { type: Number, min: 0, max: 10 },
  rainfall: { type: Number, min: 0, max: 300 },
  intensity: { type: Number, min: 1, max: 5 },
  infrastructureDamage: Boolean,
  risk: { type: Number, min: 0, max: 100 },
  affectedPopulation: { type: Number, min: 0 },
}, { timestamps: true })

export default mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema)
