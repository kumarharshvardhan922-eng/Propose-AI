import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IProposal extends Document {
  userId?: mongoose.Types.ObjectId;
  clientName: string;
  proposalTitle: string;
  projectScope?: string;
  generatedJSON: Record<string, any>;
  pdfUrl?: string;
  theme?: string;
  createdAt: Date;
  updatedAt: Date;
}

const proposalSchema = new Schema<IProposal>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    clientName: { type: String, required: true },
    proposalTitle: { type: String, required: true },
    projectScope: { type: String },
    generatedJSON: { type: Schema.Types.Mixed, required: true },
    pdfUrl: { type: String },
    theme: { type: String, default: 'slate' },
  },
  { timestamps: true }
);

export const Proposal: Model<IProposal> =
  mongoose.models.Proposal || mongoose.model<IProposal>('Proposal', proposalSchema);
