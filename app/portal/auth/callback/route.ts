import { NextResponse, type NextRequest } from 'next/server'
import { linkPendingInvites } from '@/lib/portal/link-invites'
import { safeRedirectUrl } from '@/lib/portal/safe-next'
import { createClient } from '@/lib/supabase/server'
import { getSupabasePublicEnv } from '@/lib/supabase/public-env'

const EMAIL_OTP_TYPES = [
  'invite',
  'email',
  'signup',
  'magiclink',
  'recovery',
  'email_change',
] as const

type EmailOtpType = (typeof EMAIL_OTP_TYPES)[number]

function isEmailOtpType(value: string): value is EmailOtpType {
  return EMAIL_OTP_TYPES.some((type) => type === value)
}

function callbackPage() {
  return new NextResponse(
    `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Client portal sign-in</title>
    <style>
      body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #fff; color: #000; }
      main { max-width: 40rem; margin: 0 auto; padding: 3rem 1.5rem; }
      .bar { width: 3rem; height: 0.25rem; background: #FF6B35; margin-bottom: 1.5rem; }
      a { color: #FF6B35; }
    </style>
  </head>
  <body>
    <main>
      <div class="bar"></div>
      <h1>Client portal sign-in</h1>
      <p>This page finishes email sign-in. If you were not sent here from a Shico invite, go back to login.</p>
      <p><a href="/portal/login">Return to login</a></p>
    </main>
  </body>
</html>`,
    {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'private, no-store',
      },
    },
  )
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const tokenHash = requestUrl.searchParams.get('token_hash')
  const type = requestUrl.searchParams.get('type')
  const origin = requestUrl.origin
  const nextUrl = safeRedirectUrl(requestUrl.searchParams.get('next'), origin)

  if (!code && !tokenHash) {
    return callbackPage()
  }

  if (!getSupabasePublicEnv()) {
    return NextResponse.redirect(new URL('/portal/login?error=config', origin))
  }

  const supabase = await createClient()
  let exchangeError = true

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    exchangeError = Boolean(error)
  } else if (tokenHash && type && isEmailOtpType(type)) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    })
    exchangeError = Boolean(error)
  }

  if (exchangeError) {
    return NextResponse.redirect(new URL('/portal/login?error=callback', origin))
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user?.id && user.email_confirmed_at) {
      await linkPendingInvites(user.id, user.email)
    }
  } catch {
    // Sign-in succeeded. Linking can be retried on the next visit.
  }

  return NextResponse.redirect(nextUrl)
}
