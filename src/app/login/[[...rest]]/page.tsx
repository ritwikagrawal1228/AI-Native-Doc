import { SignIn } from "@clerk/nextjs";
import { LocalSignIn } from "@/components/auth/AuthFeatures";
import { DEMO_USERS, isLocalAuth } from "@/lib/localAuth";
import { AuthFrame, authAppearance } from "../AuthFrame";

export default function LoginPage() {
  if (isLocalAuth()) {
    return (
      <AuthFrame>
        <LocalSignIn people={DEMO_USERS.map(({ key, user }) => ({ key, name: user.name, email: user.email }))} />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame>
      <SignIn appearance={authAppearance} routing="path" path="/login" />
    </AuthFrame>
  );
}
