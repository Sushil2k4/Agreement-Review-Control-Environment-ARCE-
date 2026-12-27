import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/react";
import { BrowserRouter } from "react-router-dom";
import App, { RoutesView } from "./App";
import { demoMode } from "./api";
import { DemoSession } from "./Session";
import { Entry } from "./Gate";
import "./style.css";
import { applyTheme, useTheme, type Theme } from "./theme";
try {
  applyTheme((localStorage.getItem("arce-appearance") as Theme) || "dark");
} catch {}
const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
createRoot(document.getElementById("root")!).render(
  demoMode ? (
    <BrowserRouter basename="/demo">
      <DemoSession>
        <RoutesView />
      </DemoSession>
    </BrowserRouter>
  ) : import.meta.env.MODE === "portfolio" ? (
    <Entry />
  ) : publishableKey?.startsWith("pk_") ? (
    <BrowserRouter>
      <IdentityProvider />
    </BrowserRouter>
  ) : (
    <main role="alert">
      Clerk is not configured. Set the publishable key and rebuild the web
      client.
    </main>
  ),
);

function IdentityProvider() {
  const dark = useTheme() === "dark";
  return (
    <ClerkProvider
      telemetry={{ disabled: true }}
      localization={{
        signIn: {
          start: {
            title: "Sign In to Workspace",
            titleCombined: "Sign In to Workspace",
          },
        },
        signUp: {
          start: {
            title: "Create your ARCE account",
            titleCombined: "Create your ARCE account",
          },
        },
      }}
      appearance={{
        variables: {
          fontFamily: "Manrope Variable, sans-serif",
          colorPrimary: dark ? "#efbd84" : "#834416",
          colorBackground: dark ? "#1a1a1e" : "#fffefa",
          colorForeground: dark ? "#f6f2ee" : "#242126",
          colorMutedForeground: dark ? "#c3bdb8" : "#655f5a",
          colorInput: dark ? "#121215" : "#fff",
          colorInputForeground: dark ? "#fff" : "#242126",
          colorPrimaryForeground: dark ? "#261705" : "#fff",
          borderRadius: "0.65rem",
        },
      }}
      publishableKey={publishableKey}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      afterSignOutUrl="/sign-in"
    >
      <App />
    </ClerkProvider>
  );
}
