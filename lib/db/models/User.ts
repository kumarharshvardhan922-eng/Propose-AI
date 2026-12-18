import mongoose, { Schema, Document, Model } from 'mongoose';
import type { UserPlan } from '@/lib/security/quotas';

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  name: string;
  plan: UserPlan;
  monthlyGenerationsUsed: number;
  quotaResetAt: Date;
  lemonSqueezyCustomerId?: string;
  lemonSqueezySubscriptionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    plan: {
      type: String,
      enum: ['free', 'starter', 'agency', 'scale'],
      default: 'free',
    },
    monthlyGenerationsUsed: { type: Number, default: 0 },
    quotaResetAt: { type: Date, default: () => new Date() },
    lemonSqueezyCustomerId: { type: String, sparse: true },
    lemonSqueezySubscriptionId: { type: String, sparse: true },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', userSchema);
