import { SignIn } from "@clerk/nextjs";
import { AuthFrame, authAppearance } from "../AuthFrame";

export default function LoginPage() {
  return (
    <AuthFrame>
      <SignIn appearance={authAppearance} routing="path" path="/login" />
    </AuthFrame>
  );
}
