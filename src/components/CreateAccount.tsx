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
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'exists' | 'error'>('idle')

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setAnon(!!user?.is_anonymous)
      let dismissed = false
      try { dismissed = dismissible && Number(localStorage.getItem(KEY) ?? 0) > Date.now() - 7 * 864e5 } catch {}
      setHidden(dismissed)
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
            {t("Tu joues en invité : tout est enregistré sur ce téléphone seulement. Ajoute ton e-mail pour retrouver ta cave, tes notes et tes jeux en cours partout, même après avoir changé d'appareil. Sans mot de passe.")}
          </div>
          <form onSubmit={submit} style={{ display: 'flex', gap: '8px' }}>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={t('ton@email.com')}
              style={{ flex: 1, minWidth: 0, padding: '10px 12px', border: '0.5px solid #d8d8d8', borderRadius: '10px', fontSize: '14px', outline: 'none' }} />
            <button type="submit" disabled={state === 'sending'}
              style={{ padding: '10px 14px', background: '#8d323b', color: '#fff', border: 'none', borderRadius: '10px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {state === 'sending' ? '…' : t('Créer mon compte')}
            </button>
          </form>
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
