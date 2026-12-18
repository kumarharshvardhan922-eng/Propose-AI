export interface MappedRegisterError {
  status: number;
  error: string;
  code:
    | 'EMAIL_EXISTS'
    | 'DB_INDEX_CONFLICT'
    | 'DB_CONNECTION_ERROR'
    | 'AUTH_CONFIG_ERROR'
    | 'REGISTER_ERROR';
}

export class AuthConfigError extends Error {
  code = 'AUTH_CONFIG_ERROR';
  constructor(message = 'Server auth configuration missing.') {
    super(message);
    this.name = 'AuthConfigError';
  }
}

export function mapRegisterError(err: unknown): MappedRegisterError {
  const e = err as {
    name?: string;
    code?: string | number;
    message?: string;
    keyPattern?: Record<string, unknown>;
  };

  if (e?.code === 'AUTH_CONFIG_ERROR' || e?.name === 'AuthConfigError') {
    return {
      status: 500,
      error: 'Server auth configuration missing.',
      code: 'AUTH_CONFIG_ERROR',
    };
  }

  if (
    e?.code === 'DB_CONNECTION_ERROR' ||
    e?.name === 'DatabaseConnectionError' ||
    e?.name === 'MongooseServerSelectionError' ||
    e?.name === 'MongoNetworkError'
  ) {
    return {
      status: 503,
      error: 'Database connection failed. Check MongoDB Atlas status & IP whitelist.',
      code: 'DB_CONNECTION_ERROR',
    };
  }

  if (e?.code === 11000) {
    const isEmailCollision =
      Boolean(e?.keyPattern && 'email' in e.keyPattern) ||
      Boolean(e?.message && e.message.toLowerCase().includes('email'));

    if (isEmailCollision) {
      return {
        status: 409,
        error: 'An account with this email already exists.',
        code: 'EMAIL_EXISTS',
      };
    }

    return {
      status: 500,
      error: 'Account storage index conflict. Please retry or contact support.',
      code: 'DB_INDEX_CONFLICT',
    };
  }

  return {
    status: 500,
    error: 'Unable to create account.',
    code: 'REGISTER_ERROR',
  };
}
