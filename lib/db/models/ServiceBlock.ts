import mongoose, { Schema, Document, Model } from 'mongoose';
import type { SupportedCurrency } from '@/lib/db/models/AgencyProfile';

export type ServiceBlockCategory =
  | 'Development'
  | 'Design'
  | 'Marketing'
  | 'AI & Automation'
  | 'Retainer'
  | 'Other';

export interface IServiceBlock extends Document {
  userId: string;
  title: string;
  category: ServiceBlockCategory;
  description: string;
  defaultQuantity: number;
  unitPrice: number;
  currency: SupportedCurrency;
  optional: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const serviceBlockSchema = new Schema<IServiceBlock>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Development', 'Design', 'Marketing', 'AI & Automation', 'Retainer', 'Other'],
      default: 'Other',
    },
    description: { type: String, default: '' },
    defaultQuantity: { type: Number, default: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    currency: {
      type: String,
      enum: ['INR', 'USD', 'EUR', 'GBP'],
      default: 'USD',
    },
    optional: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const ServiceBlock: Model<IServiceBlock> =
  mongoose.models.ServiceBlock ||
  mongoose.model<IServiceBlock>('ServiceBlock', serviceBlockSchema);
