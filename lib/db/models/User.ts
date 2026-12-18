import mongoose, { Schema, Document, Model } from 'mongoose';
import type { UserPlan } from '@/lib/security/quotas';

export interface IUser extends Document {
  userId: string;
  clerkId?: string;
  email: string;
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
    userId: { type: String, required: true, unique: true, index: true },
    clerkId: { type: String, sparse: true, index: true },
    email: { type: String, default: '', lowercase: true, trim: true, index: true },
    name: { type: String, default: '', trim: true },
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
