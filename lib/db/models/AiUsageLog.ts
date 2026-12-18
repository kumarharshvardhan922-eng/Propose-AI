import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IAiUsageLog extends Document {
  userId: string;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  estimatedUsd: number;
  latencyMs: number;
  source: 'openai' | 'fallback';
  createdAt: Date;
}

const aiUsageLogSchema = new Schema<IAiUsageLog>(
  {
    userId: { type: String, required: true, index: true },
    modelName: { type: String, required: true },
    promptTokens: { type: Number, required: true, default: 0 },
    completionTokens: { type: Number, required: true, default: 0 },
    estimatedUsd: { type: Number, required: true, default: 0 },
    latencyMs: { type: Number, required: true, default: 0 },
    source: { type: String, enum: ['openai', 'fallback'], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AiUsageLog: Model<IAiUsageLog> =
  mongoose.models.AiUsageLog || mongoose.model<IAiUsageLog>('AiUsageLog', aiUsageLogSchema);
