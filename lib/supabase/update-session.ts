import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  isMfaPath,
  isPortalAdminPath,
  isPortalPath,
  isProtectedPortalPath,
  isPublicPortalPath,
  portalDestination,
} from '@/lib/portal/paths'
import { readPortalUser, type PortalUser } from '@/lib/portal/role'
import { getSupabasePublicEnv } from '@/lib/supabase/public-env'

function copySessionCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach(({ name, value }) => {
    to.cookies.set(name, value)
  })

  for (const header of ['cache-control', 'expires', 'pragma']) {
    const value = from.headers.get(header)
    if (value) {
      to.headers.set(header, value)
    }
  }

  return to
}

function redirectWithSession(
  request: NextRequest,
  supabaseResponse: NextResponse,
  pathname: string,
) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  return copySessionCookies(supabaseResponse, NextResponse.redirect(url))
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const env = getSupabasePublicEnv()

  if (!env) {
    if (isProtectedPortalPath(pathname)) {
      const url = request.nextUrl.clone()
      url.pathname = '/portal/login'
      url.search = ''
      return NextResponse.redirect(url)
    }

    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })

        supabaseResponse = NextResponse.next({ request })

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options)
        })

        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value)
        })
      },
    },
  })

  try {
    await supabase.auth.getClaims()
  } catch {
    // A failed refresh must not take the public site down.
  }

  if (!isPortalPath(pathname)) {
    return supabaseResponse
  }

  let user: PortalUser | null = null

  try {
    user = await readPortalUser(supabase)
  } catch {
    user = null
  }

  if (pathname === '/portal/login' && user) {
    return redirectWithSession(
      request,
      supabaseResponse,
      portalDestination(user.role, user.aal),
    )
  }

  if (isPublicPortalPath(pathname)) {
    return supabaseResponse
  }

  if (!user) {
    return redirectWithSession(request, supabaseResponse, '/portal/login')
  }

  if (isMfaPath(pathname)) {
    if (user.role !== 'admin') {
      return redirectWithSession(request, supabaseResponse, '/portal/jobs')
    }

    if (user.aal === 'aal2') {
      return redirectWithSession(request, supabaseResponse, '/portal/admin')
    }

    return supabaseResponse
  }

  if (pathname === '/portal') {
    return redirectWithSession(
      request,
      supabaseResponse,
      portalDestination(user.role, user.aal),
    )
  }

  if (isPortalAdminPath(pathname)) {
    if (user.role !== 'admin') {
      return redirectWithSession(request, supabaseResponse, '/portal/jobs')
    }

    if (user.aal !== 'aal2') {
      return redirectWithSession(request, supabaseResponse, '/portal/mfa')
    }
  }

  return supabaseResponse
}
