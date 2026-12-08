import { SignUp } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { AuthFrame, authAppearance } from "@/app/login/AuthFrame";
import { isLocalAuth } from "@/lib/localAuth";

export default function SignupPage() {
  // Demo sign-in has no sign-up: the seeded people are picked on /login.
  if (isLocalAuth()) redirect("/login");
  return (
    <AuthFrame isSignup>
      <SignUp appearance={authAppearance} routing="path" path="/signup" />
    </AuthFrame>
  );
}
