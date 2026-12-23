'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Profile, Project } from '@/types'
import { avatarUrl } from '@/lib/gameCharacters'
import PushBanner from '@/components/PushBanner'
import PromoValais from '@/components/PromoValais'
import BottleIcon from '@/components/BottleIcon'
import CreateAccount from '@/components/CreateAccount'
import { useT, LangSwitch } from '@/lib/i18n'

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  // Jeux auxquels le joueur a déjà participé et qui ont encore des bouteilles à déguster
  type MyGame = { id: string; name: string; slug: string; image: string | null; template: string | null
    wines: { id: string; type: string; bottle_number: number; done: boolean }[]; href: string; live: boolean }
  const [myGames, setMyGames] = useState<MyGame[]>([])
  const [tastingsCount, setTastingsCount] = useState(0)

  // ✕ sur une carte : jeu masqué de l'accueil (sur ce téléphone) ; il revient si on y rejoue ensuite
  const HIDE_KEY = 'hidden_games'
  function hideGame(id: string) {
    try {
      const h = JSON.parse(localStorage.getItem(HIDE_KEY) ?? '{}')
      h[id] = new Date().toISOString(); localStorage.setItem(HIDE_KEY, JSON.stringify(h))
    } catch {}
    setMyGames(gs => gs.filter(g => g.id !== id))
  }
  const router = useRouter()
  const supabase = createClient()
  const t = useT()

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const { data: prof } = await supabase
        .from('profiles').select('id, role, display_name, avatar, created_at, notifications_enabled').eq('id', user.id).single()
      // L'e-mail n'est plus lisible dans profiles (migration 032) : on prend celui du compte connecté
      setProfile(prof ? { ...prof, email: user.email ?? '' } : prof)

      const { count: nT } = await supabase.from('tastings').select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).not('submitted_at', 'is', null)
      setTastingsCount(nT ?? 0)

      if (prof?.role === 'admin') {
        // Admin voit tous les projets actifs non archivés
        const { data: proj } = await supabase
          .from('projects').select('*').eq('active', true).eq('archived', false).order('created_at')
        setProjects(proj ?? [])
      } else {
        // Utilise la fonction SQL qui gère la visibilité
        const { data: proj } = await supabase
          .rpc('get_visible_projects', { p_user_id: user.id })
        setProjects(proj ?? [])
      }

      // Mes jeux en cours : à partir des parties où ce joueur était inscrit
      try {
        const { data: mine } = await supabase.from('session_players').select('session_id').eq('user_id', user.id)
        const sids = Array.from(new Set((mine ?? []).map((m: { session_id: string }) => m.session_id).filter(Boolean)))
        if (sids.length) {
          const { data: sess } = await supabase.from('sessions')
            .select('id, project_id, wine_id, status, evening_id, created_at').in('id', sids)
            .order('created_at', { ascending: false })
          const pids = Array.from(new Set((sess ?? []).map((s: any) => s.project_id).filter(Boolean))) as string[]
          if (pids.length) {
            const [{ data: projs }, { data: ws }] = await Promise.all([
              supabase.from('projects').select('id, name, slug, image_url, template').in('id', pids),
              supabase.from('wines').select('id, project_id, type, bottle_number').in('project_id', pids).order('bottle_number'),
            ])
            const recent = Date.now() - 3 * 864e5
            let hiddenGames: Record<string, string> = {}
            try { hiddenGames = JSON.parse(localStorage.getItem(HIDE_KEY) ?? '{}') } catch {}
            const games: MyGame[] = []
            for (const pr of (projs ?? []) as any[]) {
              if (pr.template === 'cepage') continue
              const ps = (sess ?? []).filter((s: any) => s.project_id === pr.id)
              const done = new Set(ps.filter((s: any) => s.status === 'revealed').map((s: any) => s.wine_id))
              const pw = ((ws ?? []) as any[]).filter(w => w.project_id === pr.id)
                .map(w => ({ id: w.id, type: w.type, bottle_number: w.bottle_number, done: done.has(w.id) }))
              if (!pw.length || pw.every(w => w.done)) continue
              const last: any = ps[0]
              if (hiddenGames[pr.id] && last && new Date(last.created_at) <= new Date(hiddenGames[pr.id])) continue
              const live = !!last && last.status !== 'revealed' && new Date(last.created_at).getTime() > recent
              games.push({
                id: pr.id, name: pr.name, slug: pr.slug, image: pr.image_url, template: pr.template, wines: pw, live,
                href: live ? `/app/session/${last.id}` : `/app/project/${pr.slug}${last && !last.evening_id ? '?mode=solo' : ''}`,
              })
            }
            setMyGames(games)
          }
        }
      } catch {}

      setLoading(false)
    }
    load()
  }, [])

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ color: '#888', fontSize: '14px' }}>{t('Chargement...')}</div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif' }}>

      {/* Header */}
      <div style={{ background: '#fff', borderBottom: '0.5px solid #e0e0e0', padding: '0 1.5rem' }}>
        <div style={{ maxWidth: '600px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '56px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#fff', border: '0.5px solid #e0e0e0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img
                src="https://cdn.shopify.com/s/files/1/0383/1660/5571/files/La-grappe-logo-fond-blanc.png?v=1718613636"
                alt="La Grappe"
                style={{ width: '22px', height: '22px', objectFit: 'contain' }}
              />
            </div>
            <span style={{ fontWeight: '500', fontSize: '16px', color: '#1a1a1a' }}>{t('La grAPP')}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <LangSwitch />
            {profile?.role === 'admin' && (
              <span style={{ fontSize: '11px', background: '#faeeda', color: '#633806', padding: '3px 10px', borderRadius: '10px', fontWeight: '500' }}>
                {t('Admin')}
              </span>
            )}
            {(() => {
              return (
                <button onClick={() => router.push('/app/profile')}
                  title={t('Mon profil')}
                  style={{ position: 'relative', width: '36px', height: '36px', padding: 0, border: 'none', background: 'none', cursor: 'pointer', flexShrink: 0 }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: profile?.avatar ? '#f5ede8' : '#8d323b', border: profile?.avatar ? '2px solid #8d323b' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: '600', color: '#fff', overflow: 'hidden' }}>
                    {profile?.avatar
                      ? <img src={avatarUrl(profile.avatar)} width={36} height={36} alt="" style={{ objectFit: 'cover', display: 'block' }} />
                      : (profile?.display_name || profile?.email || '?').charAt(0).toUpperCase()
                    }
                  </div>
                </button>
              )
            })()}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '2rem 1.5rem' }}>

        <PushBanner />

        {/* Mes jeux en cours */}
        {myGames.length > 0 && (
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '12px', color: '#888', marginBottom: '10px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '.04em' }}>
              {t('Tes jeux en cours')}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {myGames.map(g => {
                const nDone = g.wines.filter(w => w.done).length
                return (
                  <div key={g.id} onClick={() => router.push(g.href)}
                    style={{ position: 'relative', background: '#fff', border: '1px solid #8d323b', borderRadius: '16px', padding: '1rem 1.1rem', cursor: 'pointer', boxShadow: '0 4px 14px rgba(94,31,39,.10)' }}>
                    <button onClick={e => { e.stopPropagation(); hideGame(g.id) }} aria-label={t('Masquer ce jeu')} title={t('Masquer ce jeu')}
                      style={{ position: 'absolute', top: '-9px', right: '-9px', width: '24px', height: '24px', borderRadius: '50%', border: '1px solid #e0e0e0', background: '#fff', color: '#999', fontSize: '12px', cursor: 'pointer', lineHeight: '22px', padding: 0, boxShadow: '0 1px 4px rgba(0,0,0,.08)' }}>✕</button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {g.image
                        ? <img src={g.image} alt="" style={{ width: '44px', height: '44px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0 }} />
                        : <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#f5ede8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><BottleIcon type="rouge" size={30} /></div>}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: '600', fontSize: '15px', color: '#1a1a1a', marginBottom: '2px' }}>{g.name}</div>
                        <div style={{ fontSize: '12px', color: '#888' }}>
                          {g.live ? t('Partie en cours') : t('{n}/{total} bouteilles dégustées', { n: nDone, total: g.wines.length })}
                        </div>
                      </div>
                      <span style={{ background: '#8d323b', color: '#fff', borderRadius: '10px', padding: '8px 12px', fontSize: '13px', fontWeight: '600', whiteSpace: 'nowrap' }}>
                        {g.live ? t('Reprendre →') : t('Continuer →')}
                      </span>
                    </div>
                    {g.wines.length > 1 && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', paddingLeft: '56px' }}>
                        {g.wines.map(w => (
                          <span key={w.id} title={`#${w.bottle_number}`} style={{ position: 'relative', opacity: w.done ? 1 : 0.35 }}>
                            <BottleIcon type={w.type} size={26} />
                            {w.done && <span style={{ position: 'absolute', right: '-7px', top: '-4px', fontSize: '10px', color: '#27a348', fontWeight: 700 }}>✓</span>}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {tastingsCount >= 3 && <CreateAccount source="accueil" tastingsCount={tastingsCount} />}

        {/* Promo : inutile pour qui joue déjà au Valais à l'aveugle */}
        <PromoValais source="dashboard" hide={myGames.some(g => g.template === 'valais_wine')} />

        {/* Salutation */}
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '22px', fontWeight: '500', color: '#1a1a1a', margin: '0 0 4px' }}>
            {t('Bonjour {nom} 👋', { nom: profile?.display_name ?? profile?.email?.split('@')[0] ?? '' })}
          </h1>
          <p style={{ fontSize: '14px', color: '#888', margin: '0 0 12px' }}>
            {t('Choisis un projet pour commencer à déguster')}
          </p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => router.push('/app/cave')}
              style={{ padding: '8px 14px', border: '0.5px solid #e0e0e0', borderRadius: '8px', background: '#fff', fontSize: '13px', color: '#444', cursor: 'pointer' }}>
              {t('🍷 Ma cave')}
            </button>
          </div>
        </div>

        {/* Projets */}
        {projects.length === 0 && myGames.length > 0 ? null : projects.length === 0 ? (
          <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '2rem', textAlign: 'center' }}>
            <div style={{ fontSize: '32px', marginBottom: '1rem' }}>🍾</div>
            <p style={{ color: '#888', fontSize: '14px', margin: '0 0 1rem' }}>
              {t("Aucun projet disponible pour l'instant.")}
            </p>
            {profile?.role === 'admin' && (
              <button onClick={() => router.push('/app/admin/projects')}
                style={{ padding: '10px 20px', background: '#8d323b', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer' }}>
                {t('Créer un projet →')}
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {projects.map(project => (
              <div key={project.id}
                onClick={() => router.push(`/app/project/${project.slug}`)}
                style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1.25rem', cursor: 'pointer' }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = '#8d323b')}
                onMouseLeave={e => (e.currentTarget.style.borderColor = '#e0e0e0')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  {(project as any).image_url ? (
                    <img src={(project as any).image_url} alt={project.name}
                      style={{ width: '48px', height: '48px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0 }} />
                  ) : (
                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f5ede8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', flexShrink: 0 }}>
                      🍾
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '500', fontSize: '15px', color: '#1a1a1a', marginBottom: '3px' }}>
                      {project.name}
                    </div>
                    {project.description && (
                      <div style={{ fontSize: '13px', color: '#888' }}>
                        {project.description}
                      </div>
                    )}
                  </div>
                  <div style={{ color: '#ccc', fontSize: '18px' }}>›</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Admin */}
        {profile?.role === 'admin' && (
          <div style={{ marginTop: '2rem' }}>
            <div style={{ fontSize: '12px', color: '#888', marginBottom: '10px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '.04em' }}>
              {t('Administration')}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {[
                { emoji: '🎮', label: 'Sessions', sub: 'Vue globale', href: '/app/admin' },
                { emoji: '📋', label: 'Feedbacks', sub: 'Avis clients', href: '/app/admin/feedbacks' },
                { emoji: '📁', label: 'Projets', sub: 'Gérer', href: '/app/admin/projects' },
                { emoji: '🍷', label: 'Vins', sub: 'Notes grappistes', href: '/app/admin/wines' },
                { emoji: '💎', label: 'Cave à pépites', sub: 'Catalogue', href: '/app/admin/catalog' },
                { emoji: '🔔', label: 'Notifications', sub: 'Push', href: '/app/admin/notifications' },
              ].map(({ emoji, label, sub, href }) => (
                <button key={label} onClick={() => router.push(href)}
                  style={{
                    padding: '14px 12px', borderRadius: '14px', border: '0.5px solid #e0e0e0',
                    background: '#fff', cursor: 'pointer', textAlign: 'left',
                    display: 'flex', flexDirection: 'column', gap: '4px',
                  }}>
                  <span style={{ fontSize: '22px', lineHeight: 1 }}>{emoji}</span>
                  <span style={{ fontSize: '13px', fontWeight: '600', color: '#1a1a1a' }}>{label}</span>
                  <span style={{ fontSize: '11px', color: '#888' }}>{sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}