import { SignUp } from "@clerk/nextjs";
import { AuthFrame } from "@/app/login/AuthFrame";

export default function SignupPage() {
  return (
    <AuthFrame>
      <SignUp routing="path" path="/signup" />
    </AuthFrame>
  );
}
