import { AuthForm } from "@/features/auth/components/AuthForm";
import { AuthGate } from "@/features/auth/components/AuthGate";

export default function RegisterPage() {
  return (
    <AuthGate mode="guest">
      <AuthForm mode="register" />
    </AuthGate>
  );
}
