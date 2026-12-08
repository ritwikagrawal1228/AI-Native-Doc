import { SignIn } from "@clerk/nextjs";
import { AuthFrame } from "../AuthFrame";

export default function LoginPage() {
  return (
    <AuthFrame>
      <SignIn routing="path" path="/login" />
    </AuthFrame>
  );
}
