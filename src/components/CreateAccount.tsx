'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useT } from '@/lib/i18n'

// Encart « Crée ton compte » pour les joueurs invités (compte anonyme Supabase).
// L'adresse e-mail est rattachée au compte invité existant (updateUser) : même identifiant,
// donc toutes ses dégustations, sa cave et ses jeux en cours sont conservés.
// dismissible : le ✕ le masque 7 jours (accueil, révélation) ; sur le profil il reste affiché.
const KEY = 'create_account_dismissed'

export default function CreateAccount({ source, dismissible = true, tastingsCount }: {
  source: string; dismissible?: boolean; tastingsCount?: number
}) {
  const t = useT()
  const supabase = createClient()
  const [anon, setAnon] = useState(false)
  const [hidden, setHidden] = useState(true)
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'exists' | 'error' | 'google_exists'>('idle')
  const [showEmail, setShowEmail] = useState(false)

  useEffect(() => {
    // Retour de Google avec une erreur (cf. /auth/callback)
    const sp = new URLSearchParams(window.location.search)
    const le = sp.get('link_error')
    if (le) {
      setState(/already|exists|linked/i.test(le) ? 'google_exists' : 'error')
      setShowEmail(true)
      sp.delete('link_error')
      window.history.replaceState(null, '', window.location.pathname + (sp.toString() ? `?${sp}` : ''))
    }
    supabase.auth.getUser().then(({ data: { user } }) => {
      setAnon(!!user?.is_anonymous)
      let dismissed = false
      try { dismissed = dismissible && Number(localStorage.getItem(KEY) ?? 0) > Date.now() - 7 * 864e5 } catch {}
      setHidden(dismissed && !le)
    })
  }, [])

  if (!anon || hidden) return null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.includes('@')) return
    setState('sending')
    const next = window.location.pathname
    const { error } = await supabase.auth.updateUser(
      { email: email.trim() },
      { emailRedirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(next)}` },
    )
    if (!error) { setState('sent'); return }
    setState(/already|registered|exists/i.test(error.message) ? 'exists' : 'error')
  }

  // Google : rattache l'identité Google au compte invité (même identifiant, rien n'est perdu).
  // Nécessite « Allow manual linking » dans Supabase (Authentication → Sign In / Providers).
  async function google() {
    setState('sending')
    const next = window.location.pathname
    const { error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(next)}` },
    })
    if (!error) return // redirection vers Google
    if (/already|exists|linked/i.test(error.message)) { setState('google_exists'); return }
    setShowEmail(true); setState('error')
  }

  const close = () => { try { localStorage.setItem(KEY, String(Date.now())) } catch {}; setHidden(true) }

  return (
    <div data-source={source} style={{ position: 'relative', background: '#fff', border: '1px solid #e8d5cf', borderRadius: '16px', padding: '1.1rem 1.25rem', marginBottom: '1.25rem' }}>
      {dismissible && state !== 'sent' && (
        <button onClick={close} aria-label={t('Fermer')}
          style={{ position: 'absolute', top: '8px', right: '10px', border: 'none', background: 'none', color: '#bbb', fontSize: '16px', cursor: 'pointer' }}>✕</button>
      )}
      {state === 'sent' ? (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '28px', marginBottom: '6px' }}>📬</div>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#1a1a1a', marginBottom: '4px' }}>{t('Regarde tes e-mails !')}</div>
          <div style={{ fontSize: '13px', color: '#666', lineHeight: 1.5 }}>
            {t('Clique sur le lien reçu à {email} pour confirmer ton compte. Tes dégustations restent là.', { email })}
          </div>
        </div>
      ) : (
        <>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#1a1a1a', marginBottom: '4px', paddingRight: '18px' }}>
            {tastingsCount && tastingsCount >= 3
              ? t('🍷 Déjà {n} vins dégustés ! Garde-les', { n: tastingsCount })
              : t('🍷 Garde tes dégustations')}
          </div>
          <div style={{ fontSize: '13px', color: '#666', lineHeight: 1.5, marginBottom: '10px' }}>
            {t("Tu joues en invité : tout est enregistré sur ce téléphone seulement. Crée ton compte pour retrouver ta cave, tes notes et tes jeux en cours partout, même après avoir changé d'appareil. Sans mot de passe.")}
          </div>
          <button onClick={google} disabled={state === 'sending'}
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '11px', background: '#fff', color: '#1a1a1a', border: '1px solid #d8d8d8', borderRadius: '10px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            {t('Continuer avec Google')}
          </button>
          {state === 'google_exists' && (
            <div style={{ fontSize: '12px', color: '#a33', marginTop: '8px', lineHeight: 1.5 }}>
              {t("Ce compte Google a déjà un compte La grAPP. Choisis un autre compte Google ou utilise ton e-mail ci-dessous. Tu peux aussi te connecter avec ce compte depuis l'écran de connexion, mais les dégustations faites en invité ne seront pas reprises.")}
            </div>
          )}
          {!showEmail ? (
            <button onClick={() => setShowEmail(true)}
              style={{ display: 'block', margin: '10px auto 0', border: 'none', background: 'none', color: '#888', fontSize: '13px', textDecoration: 'underline', cursor: 'pointer' }}>
              {t('ou avec mon e-mail')}
            </button>
          ) : (
          <form onSubmit={submit} style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={t('ton@email.com')}
              style={{ flex: 1, minWidth: 0, padding: '10px 12px', border: '0.5px solid #d8d8d8', borderRadius: '10px', fontSize: '14px', outline: 'none' }} />
            <button type="submit" disabled={state === 'sending'}
              style={{ padding: '10px 14px', background: '#8d323b', color: '#fff', border: 'none', borderRadius: '10px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {state === 'sending' ? '…' : t('Créer mon compte')}
            </button>
          </form>
          )}
          {state === 'exists' && (
            <div style={{ fontSize: '12px', color: '#a33', marginTop: '8px', lineHeight: 1.5 }}>
              {t("Un compte existe déjà avec cette adresse. Connecte-toi avec ce compte depuis l'écran de connexion (les dégustations faites en invité ne seront pas reprises).")}
            </div>
          )}
          {state === 'error' && (
            <div style={{ fontSize: '12px', color: '#a33', marginTop: '8px' }}>{t("Oups, l'envoi n'a pas fonctionné. Réessaie dans un instant.")}</div>
          )}
        </>
      )}
    </div>
  )
}
