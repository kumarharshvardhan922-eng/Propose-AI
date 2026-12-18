import { SignUp } from '@clerk/nextjs';

export const dynamic = 'force-dynamic';

export default function SignupPage() {
  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
      <SignUp
        routing="path"
        path="/signup"
        signInUrl="/login"
        forceRedirectUrl="/studio"
      />
    </div>
  );
}
