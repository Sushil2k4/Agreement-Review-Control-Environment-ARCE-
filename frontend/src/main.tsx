import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/react";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./style.css";
import { applyTheme, type Theme } from "./theme";
try {
  applyTheme((localStorage.getItem("arce-appearance") as Theme) || "dark");
} catch {}
const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
createRoot(document.getElementById("root")!).render(
  publishableKey?.startsWith("pk_") ? (
    <BrowserRouter>
      <ClerkProvider
        publishableKey={publishableKey}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/sign-in"
      >
        <App />
      </ClerkProvider>
    </BrowserRouter>
  ) : (
    <main role="alert">
      Clerk is not configured. Set the publishable key and rebuild the web
      client.
    </main>
  ),
);
