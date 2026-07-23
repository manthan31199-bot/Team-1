import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  redirect,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { UserProvider, useUser } from "~/contexts/UserContext";
import { PetProvider } from "~/contexts/PetContext";

import appCss from "~/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { title: "PetPal — Your Pet's Life, Organized" },
      {
        name: "description",
        content:
          "PetPal is the all-in-one pet CRM for tracking health, medications, daily care, and more.",
      },
      { name: "theme-color", content: "#4a7c59" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      {
        rel: "icon",
        href: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🐾</text></svg>",
      },
    ],
  }),
  beforeLoad: ({ location }) => {
    // Client-side only: redirect unauthenticated users to /login
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("token");
      const isAuthPage =
        location.pathname === "/login" || location.pathname === "/signup";
      if (!token && !isAuthPage) {
        throw redirect({ to: "/login" });
      }
      // If logged in and on an auth page, redirect to home
      if (token && isAuthPage) {
        throw redirect({ to: "/" });
      }
    }
  },
  notFoundComponent: () => <div>Page not found</div>,
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <UserProvider>
        <PetProvider>
          <AuthGate>
            <Outlet />
          </AuthGate>
        </PetProvider>
      </UserProvider>
    </RootDocument>
  );
}

/** Redirect to /login if token validation fails after mount */
function AuthGate({ children }: { children: ReactNode }) {
  const { loading, userId } = useUser();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (loading) return;

    const pathname = window.location.pathname;
    const isAuthPage = pathname === "/login" || pathname === "/signup";

    if (!userId && !isAuthPage) {
      // Token was invalid — redirect to login
      window.location.href = "/login";
    }
  }, [loading, userId]);

  // Show nothing while validating token (prevents flash of unauthenticated content)
  if (loading) {
    return (
      <div className="min-h-dvh bg-bg-app flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  // Don't render protected content if not authenticated (will redirect via useEffect)
  const pathname =
    typeof window !== "undefined" ? window.location.pathname : "";
  const isAuthPage = pathname === "/login" || pathname === "/signup";
  if (!userId && !isAuthPage) {
    return (
      <div className="min-h-dvh bg-bg-app flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return <>{children}</>;
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
