// Legacy Google Sign-In and client-side Firestore helpers have been removed.
// All authentication, authorization, admin management, and accounting operations
// now run exclusively through the authenticated server API (/api/*).

export function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}
