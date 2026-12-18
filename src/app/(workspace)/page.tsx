import { ChatInterface } from "@/features/chat/ChatInterface";
import { AuthGate } from "@/features/auth/components/AuthGate";

export default function HomePage() {
  return (
    <AuthGate>
      <ChatInterface />
    </AuthGate>
  );
}
