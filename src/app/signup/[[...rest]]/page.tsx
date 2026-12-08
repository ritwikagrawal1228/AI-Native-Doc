import { SignUp } from "@clerk/nextjs";
import { AuthFrame, authAppearance } from "@/app/login/AuthFrame";

export default function SignupPage() {
  return (
    <AuthFrame isSignup>
      <SignUp appearance={authAppearance} routing="path" path="/signup" />
    </AuthFrame>
  );
}
