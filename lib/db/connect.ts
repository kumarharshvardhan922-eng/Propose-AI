import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const MONGODB_URI = process.env.MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

let cached = global.mongooseCache;

if (!cached) {
  cached = global.mongooseCache = { conn: null, promise: null };
}

export async function connectToDatabase(): Promise<{ isConnected: boolean; usingFallback: boolean }> {
  if (!MONGODB_URI || MONGODB_URI.includes('your_mongodb_uri')) {
    return { isConnected: false, usingFallback: true };
  }

  if (cached!.conn) {
    return { isConnected: true, usingFallback: false };
  }

  if (!cached!.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 2500,
    };

    cached!.promise = mongoose.connect(MONGODB_URI, opts).then((m) => m);
  }

  try {
    cached!.conn = await cached!.promise;
    return { isConnected: true, usingFallback: false };
  } catch (e) {
    console.warn('MongoDB connection error, switching to persistent local file store fallback:', e);
    cached!.promise = null;
    return { isConnected: false, usingFallback: true };
  }
}

// Local File Store Fallback for zero-config persistence
const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'proposals.json');

export interface StoredProposalRecord {
  _id: string;
  userId?: string;
  clientName: string;
  proposalTitle: string;
  projectScope?: string;
  generatedJSON: any;
  pdfUrl?: string;
  theme?: string;
  createdAt: string;
  updatedAt: string;
}

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]), 'utf-8');
  }
}

export const localStore = {
  getAll: (): StoredProposalRecord[] => {
    try {
      ensureDataFile();
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(content || '[]');
    } catch {
      return [];
    }
  },

  getById: (id: string): StoredProposalRecord | null => {
    const all = localStore.getAll();
    return all.find((p) => p._id === id) || null;
  },

  save: (record: Omit<StoredProposalRecord, '_id' | 'createdAt' | 'updatedAt'> & { _id?: string }): StoredProposalRecord => {
    const all = localStore.getAll();
    const now = new Date().toISOString();
    const id = record._id || `prop_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    
    const existingIndex = all.findIndex((p) => p._id === id);
    const newRecord: StoredProposalRecord = {
      ...record,
      _id: id,
      createdAt: existingIndex >= 0 ? all[existingIndex].createdAt : now,
      updatedAt: now,
    };

    if (existingIndex >= 0) {
      all[existingIndex] = newRecord;
    } else {
      all.unshift(newRecord);
    }

    ensureDataFile();
    fs.writeFileSync(DATA_FILE, JSON.stringify(all, null, 2), 'utf-8');
    return newRecord;
  },

  delete: (id: string): boolean => {
    const all = localStore.getAll();
    const filtered = all.filter((p) => p._id !== id);
    if (filtered.length !== all.length) {
      ensureDataFile();
      fs.writeFileSync(DATA_FILE, JSON.stringify(filtered, null, 2), 'utf-8');
      return true;
    }
    return false;
  }
};
