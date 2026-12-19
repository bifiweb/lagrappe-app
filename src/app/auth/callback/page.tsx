'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { useT } from '@/lib/i18n'

function CallbackHandler() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()
  const t = useT()

  useEffect(() => {
    async function handle() {
      const code = searchParams.get('code')
      const redirect = searchParams.get('redirect') ?? '/app/dashboard'

      // Erreur renvoyée par Supabase (ex. compte Google déjà utilisé lors d'un rattachement) :
      // on la transmet à la page d'origine au lieu de l'ignorer
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const err = searchParams.get('error_code') ?? hash.get('error_code') ?? searchParams.get('error') ?? hash.get('error')
      if (err) {
        router.replace(`${redirect}${redirect.includes('?') ? '&' : '?'}link_error=${encodeURIComponent(err)}`)
        return
      }

      if (code) {
        await supabase.auth.exchangeCodeForSession(code)
      }

      router.replace(redirect)
    }
    handle()
  }, [])

  return (
    <div style={{
      minHeight: '100vh', background: '#fdf8f5',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'system-ui, sans-serif',
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '32px', marginBottom: '1rem' }}>🍷</div>
        <div style={{ fontSize: '15px', color: '#888' }}>{t('Connexion en cours...')}</div>
      </div>
    </div>
  )
}

export default function CallbackPage() {
  return (
    <Suspense>
      <CallbackHandler />
    </Suspense>
  )
}
