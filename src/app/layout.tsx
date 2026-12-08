import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { LocalAuthProvider } from "@/components/LocalAuthContext";
import { isLocalAuth } from "@/lib/localAuth";
import { ThemeProvider } from "@/theme-provider";
import { themeBootScript } from "@/themes/docs/preference";

export const metadata: Metadata = {
  title: "Docs",
  description: "Write and edit documents together.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-astryx-theme="docs" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        {isLocalAuth() ? (
          <LocalAuthProvider><ThemeProvider>{children}</ThemeProvider></LocalAuthProvider>
        ) : (
        <ClerkProvider
          localization={{ signIn: { start: { title: "Sign in to Docs" } } }}
          appearance={{
            variables: {
              colorPrimary: "var(--color-text-primary)",
              colorPrimaryForeground: "var(--color-on-accent)",
              colorForeground: "var(--color-text-primary)",
              colorBackground: "var(--color-background-card)",
              colorInput: "var(--color-background-surface)",
              colorInputForeground: "var(--color-text-primary)",
              colorMuted: "var(--color-background-muted)",
              colorMutedForeground: "var(--color-text-secondary)",
              colorRing: "var(--focus-outline-color)",
              fontFamily: "var(--font-family-body)",
              fontFamilyButtons: "var(--font-family-body)",
              borderRadius: "var(--radius-element)",
            },
          }}
          signInUrl="/login"
          signUpUrl="/signup"
          signInForceRedirectUrl="/"
          signUpForceRedirectUrl="/"
          afterSignOutUrl="/login"
        >
          <ThemeProvider>{children}</ThemeProvider>
        </ClerkProvider>
        )}
      </body>
    </html>
  );
}
