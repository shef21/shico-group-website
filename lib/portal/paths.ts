export function isPublicPortalPath(pathname: string): boolean {
  return (
    pathname === '/portal/login' ||
    pathname === '/portal/privacy' ||
    pathname === '/portal/auth/callback'
  )
}

export function isPortalAdminPath(pathname: string): boolean {
  return pathname === '/portal/admin' || pathname.startsWith('/portal/admin/')
}

export function isMfaPath(pathname: string): boolean {
  return pathname === '/portal/mfa' || pathname.startsWith('/portal/mfa/')
}

export function isPortalPath(pathname: string): boolean {
  return pathname === '/portal' || pathname.startsWith('/portal/')
}

export function isProtectedPortalPath(pathname: string): boolean {
  return isPortalPath(pathname) && !isPublicPortalPath(pathname)
}

export function portalDestination(
  role: 'admin' | 'client',
  aal: 'aal1' | 'aal2',
): string {
  if (role === 'admin') {
    return aal === 'aal2' ? '/portal/admin' : '/portal/mfa'
  }

  return '/portal/jobs'
}
