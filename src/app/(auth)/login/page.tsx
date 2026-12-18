import { AuthForm } from "@/features/auth/components/AuthForm";
import { AuthGate } from "@/features/auth/components/AuthGate";

export default function LoginPage() {
  return (
    <AuthGate mode="guest">
      <AuthForm mode="login" />
    </AuthGate>
  );
}
