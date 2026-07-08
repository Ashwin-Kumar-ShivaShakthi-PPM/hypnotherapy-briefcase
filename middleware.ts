import {
  convexAuthNextjsMiddleware,
  createRouteMatcher,
  nextjsMiddlewareRedirect,
} from "@convex-dev/auth/nextjs/server";

// Practitioner app + client portal are fully behind login.
const isProtectedRoute = createRouteMatcher([
  "/desk(.*)",
  "/clients(.*)",
  "/calendar(.*)",
  "/settings(.*)",
  "/portal(.*)",
  "/dashboard(.*)", // legacy path — redirected client-side after auth
]);
const isSignInPage = createRouteMatcher([
  "/login",
  "/signup/practitioner",
  "/signup/client",
  "/forgot-password",
]);

export default convexAuthNextjsMiddleware(async (request, { convexAuth }) => {
  const isAuthenticated = await convexAuth.isAuthenticated();

  if (isSignInPage(request) && isAuthenticated) {
    return nextjsMiddlewareRedirect(request, "/handoff");
  }
  if (isProtectedRoute(request) && !isAuthenticated) {
    return nextjsMiddlewareRedirect(request, "/login");
  }
});

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
