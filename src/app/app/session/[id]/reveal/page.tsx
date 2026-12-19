'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useParams } from 'next/navigation'
import { SCORING } from '@/types'
import type { Session, Wine, GrappisteNotes, Tasting, SessionPlayer, Evening } from '@/types'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { useT } from '@/lib/i18n'
import PromoValais from '@/components/PromoValais'
import CreateAccount from '@/components/CreateAccount'

export default function RevealPage() {
  const [session, setSession] = useState<Session | null>(null)
  // Encart promo : « Découvrir » en général ; dans une partie du Valais à l'aveugle, version « Offrir le jeu »
  const [promoMode, setPromoMode] = useState<'wait' | 'decouvrir' | 'offrir'>('wait')
  // Mode « Une bouteille » : enchaîner avec une autre bouteille du même jeu
  const [projectSlug, setProjectSlug] = useState<string | null>(null)
  const [projectWineCount, setProjectWineCount] = useState(0)
  const [nextSession, setNextSession] = useState<{ id: string; name: string; n: number | null } | null>(null)
  const [myTastingsCount, setMyTastingsCount] = useState(0)
  const [wine, setWine] = useState<Wine | null>(null)
  const [notes, setNotes] = useState<GrappisteNotes | null>(null)
  const [tastings, setTastings] = useState<Tasting[]>([])
  const [players, setPlayers] = useState<SessionPlayer[]>([])
  const [myTasting, setMyTasting] = useState<Tasting | null>(null)
  const [activeTab, setActiveTab] = useState<'groupe' | 'aromes' | 'moi' | 'vin'>('groupe')
  const [loading, setLoading] = useState(true)
  const [postRevealScore, setPostRevealScore] = useState<number | null>(null)
  const [postRevealNotesDeg, setPostRevealNotesDeg] = useState('')
  const [postRevealDesign, setPostRevealDesign] = useState<number | null>(null)
  const [postRevealValeur, setPostRevealValeur] = useState<number | null>(null)
  const [postRevealRachete, setPostRevealRachete] = useState<boolean | null>(null)
  const [savingPostReveal, setSavingPostReveal] = useState(false)
  const [postRevealSaved, setPostRevealSaved] = useState(false)
  const [evening, setEvening] = useState<Evening | null>(null)
  const [catalogWineId, setCatalogWineId] = useState<string | null>(null)
  const [alreadyInCave, setAlreadyInCave] = useState(false)
  const [addingToCave, setAddingToCave] = useState(false)
  const [addedToCave, setAddedToCave] = useState(false)
  const eveningChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const SCORE_EMOJIS_R = ['😫','😞','😕','😐','😏','🙂','😊','😋','😁','🤩','😍']
  const SCORE_LABELS_R = ['Imbuvable','Très mauvais','Mauvais','Bof','Correct','Moyen','Bien','Très bien','Excellent','Sublime','Légendaire !']
  const router = useRouter()
  const params = useParams()
  const supabase = createClient()
  const t = useT()
  const sessionId = params.id as string

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      // Fetch session first to know evening_id as early as possible
      const { data: sess } = await supabase
        .from('sessions').select('*').eq('id', sessionId).single()
      setSession(sess)
      if (sess?.project_id) {
        supabase.from('projects').select('template, slug').eq('id', sess.project_id).single()
          .then(({ data: proj }) => { setPromoMode(proj?.template === 'valais_wine' ? 'offrir' : 'decouvrir'); setProjectSlug(proj?.slug ?? null) })
        supabase.from('wines').select('id', { count: 'exact', head: true }).eq('project_id', sess.project_id)
          .then(({ count }) => setProjectWineCount(count ?? 0))
        supabase.from('tastings').select('id', { count: 'exact', head: true }).eq('user_id', user.id).not('submitted_at', 'is', null)
          .then(({ count }) => setMyTastingsCount(count ?? 0))
      } else setPromoMode('decouvrir')

      if (sess?.evening_id) {
        const eveningId = sess.evening_id

        // Subscribe to evening channel immediately — before all other fetches
        // so we don't miss next_session/finale broadcasts while the page loads
        const channel = supabase.channel(`evening:${eveningId}`)
        channel
          .on('broadcast', { event: 'next_session' }, ({ payload }) => {
            router.push(`/app/session/${payload.sessionId}`)
          })
          .on('broadcast', { event: 'finale' }, () => {
            router.push(`/app/evening/${eveningId}/finale`)
          })
          .subscribe()
        eveningChannelRef.current = channel

        // Avant le fallback : une fiche envoyée en retard doit être notée même si la bouteille suivante a démarré
        await supabase.rpc('calculate_session_scores', { p_session_id: sessionId })

        // Fallback: organizer may have already launched next bottle
        // before we finished subscribing (broadcast is ephemeral)
        const { data: nextSess } = await supabase
          .from('sessions')
          .select('id')
          .eq('evening_id', eveningId)
          .gt('order_in_evening', sess.order_in_evening ?? 0)
          .order('order_in_evening', { ascending: true })
          .limit(1)
          .maybeSingle()
        if (nextSess) {
          router.push(`/app/session/${nextSess.id}`)
          return
        }

        const { data: ev } = await supabase.from('evenings').select('*').eq('id', eveningId).single()
        setEvening(ev)
      } else {
        await supabase.rpc('calculate_session_scores', { p_session_id: sessionId })
      }

      if (sess) {
        const { data: w } = await supabase
          .from('wines').select('*').eq('id', sess.wine_id).single()
        setWine(w)

        const { data: n } = await supabase
          .from('grappiste_notes').select('*').eq('wine_id', sess.wine_id).single()
        setNotes(n)

        const { data: t } = await supabase
          .from('tastings').select('*').eq('session_id', sessionId)
        setTastings(t ?? [])

        const myT = t?.find(x => x.user_id === user.id)
        setMyTasting(myT ?? null)
        if (myT) {
          setPostRevealScore(myT.score_perso ?? null)
          setPostRevealNotesDeg(myT.notes_degustation ?? '')
          setPostRevealDesign(myT.design_rating ?? null)
          setPostRevealValeur(myT.valeur_rating ?? null)
          setPostRevealRachete(myT.racheterait ?? null)
        }

        const { data: pl } = await supabase
          .from('session_players').select('*').eq('session_id', sessionId)
          .order('points_session', { ascending: false })
        setPlayers(pl ?? [])

        if (w?.shopify_url) {
          const { data: catalogWine } = await supabase
            .from('catalog_wines').select('id').eq('shopify_url', w.shopify_url).maybeSingle()
          if (catalogWine) {
            setCatalogWineId(catalogWine.id)
            const { data: existingRating } = await supabase
              .from('cave_ratings').select('id').eq('wine_id', catalogWine.id).eq('user_id', user.id).maybeSingle()
            setAlreadyInCave(!!existingRating)
          }
        }
      }
      setLoading(false)
    }
    load()
    return () => {
      if (eveningChannelRef.current) supabase.removeChannel(eveningChannelRef.current)
    }
  }, [])

  const isDirty = myTasting !== null && (
    postRevealScore !== myTasting.score_perso ||
    postRevealNotesDeg !== (myTasting.notes_degustation ?? '') ||
    postRevealDesign !== myTasting.design_rating ||
    postRevealValeur !== myTasting.valeur_rating ||
    postRevealRachete !== myTasting.racheterait
  )

  async function savePostReveal() {
    if (!myTasting) return
    setSavingPostReveal(true)
    const { error } = await supabase.from('tastings').update({
      score_perso: postRevealScore,
      notes_degustation: postRevealNotesDeg.trim() || null,
      design_rating: postRevealDesign,
      valeur_rating: postRevealValeur,
      racheterait: postRevealRachete,
    }).eq('id', myTasting.id)
    setSavingPostReveal(false)
    if (error) {
      alert(`${t('Erreur lors de la sauvegarde :')} ${error.message}`)
      return
    }
    setMyTasting({ ...myTasting, score_perso: postRevealScore, notes_degustation: postRevealNotesDeg.trim() || null, design_rating: postRevealDesign, valeur_rating: postRevealValeur, racheterait: postRevealRachete })
    setPostRevealSaved(true)
    const fromCave = new URLSearchParams(window.location.search).get('from') === 'cave'
    if (fromCave) {
      setTimeout(() => { window.location.href = '/app/cave' }, 1200)
    } else {
      setTimeout(() => setPostRevealSaved(false), 3000)
    }
  }

  async function addToCave() {
    if (!catalogWineId) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    setAddingToCave(true)
    await supabase.from('cave_ratings').upsert({
      wine_id: catalogWineId,
      user_id: user.id,
      stars: postRevealScore,
      notes_degustation: postRevealNotesDeg.trim() || null,
      design_rating: postRevealDesign,
      valeur_rating: postRevealValeur,
      racheterait: postRevealRachete,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'wine_id,user_id' })
    setAddingToCave(false)
    setAddedToCave(true)
    setAlreadyInCave(true)
  }

  function getAromeCounts() {
    const counts: Record<string, number> = {}
    tastings.forEach(t => {
      t.aromes.forEach(a => {
        counts[a] = (counts[a] || 0) + 1
      })
    })
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }

  // Un autre joueur de cette partie lance une nouvelle bouteille du même jeu → proposer de le rejoindre
  useEffect(() => {
    if (!session || session.evening_id || !session.project_id || players.length < 2) return
    let stop = false
    const check = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || stop) return
      const { data: news } = await supabase.from('sessions').select('id, bottle_number, created_at')
        .eq('project_id', session.project_id).is('evening_id', null).neq('status', 'revealed')
        .gt('created_at', session.created_at).order('created_at', { ascending: false }).limit(5)
      if (!news?.length) return
      const { data: sp } = await supabase.from('session_players').select('session_id, user_id, pseudo')
        .in('session_id', news.map((s: { id: string }) => s.id))
      const coIds = new Set(players.map(p => p.user_id).filter(id => id !== user.id))
      for (const s of news) {
        const inside = (sp ?? []).filter((p: { session_id: string }) => p.session_id === s.id)
        if (inside.some((p: { user_id: string }) => p.user_id === user.id)) continue
        const host = inside.find((p: { user_id: string }) => coIds.has(p.user_id))
        if (host) { if (!stop) setNextSession({ id: s.id, name: host.pseudo, n: s.bottle_number }); return }
      }
    }
    check()
    const iv = setInterval(check, 5000)
    return () => { stop = true; clearInterval(iv) }
  }, [session?.id, players.length])

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ color: '#888', fontSize: '14px' }}>{t('Calcul des scores...')}</div>
    </div>
  )

  const accent = '#8d323b'
  const aromeCounts = getAromeCounts()
  const maxArome = aromeCounts[0]?.[1] ?? 1

  const prixAffiche = notes?.prix_exact
    ? `CHF ${notes.prix_exact.toFixed(2)}`
    : notes?.prix_chf
      ? `CHF ${notes.prix_chf}`
      : '—'

  function StarRating({ score, onRate }: { score: number | null, onRate: (s: number) => void }) {
    const stars = score !== null ? score / 2 : 0
    return (
      <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
        {[1,2,3,4,5].map(i => {
          const gradId = `sg-${i}`
          const isFull = stars >= i
          const isHalf = !isFull && stars >= i - 0.5 && stars > 0
          return (
            <div key={i} style={{ position: 'relative', width: '28px', height: '28px' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" style={{ display: 'block' }}>
                <defs>
                  <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="0">
                    <stop offset="50%" stopColor="#f0a000"/>
                    <stop offset="50%" stopColor="#e0e0e0"/>
                  </linearGradient>
                </defs>
                <polygon
                  points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                  fill={isFull ? '#f0a000' : isHalf ? `url(#${gradId})` : '#e0e0e0'}
                />
              </svg>
              {/* Left half → demi-étoile */}
              <div onClick={() => onRate(i * 2 - 1)}
                style={{ position: 'absolute', left: 0, top: 0, width: '50%', height: '100%', cursor: 'pointer' }} />
              {/* Right half → étoile pleine */}
              <div onClick={() => onRate(i * 2)}
                style={{ position: 'absolute', right: 0, top: 0, width: '50%', height: '100%', cursor: 'pointer' }} />
            </div>
          )
        })}
        {score !== null && (
          <span style={{ fontSize: '12px', color: '#888', marginLeft: '6px' }}>{score}/10</span>
        )}
      </div>
    )
  }

  function CompareRow({ label, mine, official, correct, close = false }: { label: string, mine: string | null, official: string | null, correct: boolean, close?: boolean }) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 0', borderBottom: '0.5px solid #f0f0f0' }}>
        <div style={{ fontSize: '12px', color: '#888', minWidth: '70px' }}>{label}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>{mine ? t(mine) : '—'}</div>
          {!correct && official && (
            <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>
              {t('Réponse :')} <span style={{ color: accent, fontWeight: '500' }}>{t(official)}</span>
            </div>
          )}
        </div>
        <div style={{ fontSize: '18px' }}>{mine ? (correct ? '✅' : close ? '🟡' : '❌') : '—'}</div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif', paddingBottom: '2rem' }}>

      {/* Header */}
      <div style={{ background: '#fff', borderBottom: '0.5px solid #e0e0e0', padding: '0 1.5rem' }}>
        <div style={{ maxWidth: '500px', margin: '0 auto', display: 'flex', alignItems: 'center', height: '56px', gap: '12px' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: '16px' }}>🍷</span>
          </div>
          <span style={{ fontWeight: '500', fontSize: '16px', color: '#1a1a1a', flex: 1 }}>
            {t('Révélation — Bouteille #{n}', { n: session?.bottle_number ?? '' })}
          </span>
        </div>
      </div>

      <div style={{ maxWidth: '500px', margin: '0 auto', padding: '1.5rem' }}>

        {/* Vin révélé */}
        <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1.5rem', marginBottom: '1rem', textAlign: 'center' }}>
          <div style={{ fontSize: '12px', color: '#888', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '.05em' }}>
            {t('Vin mystère révélé')}
          </div>
          {notes?.image_url ? (
            <img src={notes.image_url} alt={`${notes.cepage} ${notes.millesime}`}
              style={{ height: '140px', objectFit: 'contain', marginBottom: '12px', borderRadius: '8px' }} />
          ) : (
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>🍾</div>
          )}
          <div style={{ fontSize: '20px', fontWeight: '500', color: '#1a1a1a', marginBottom: '2px' }}>
            {notes?.cepage} {notes?.millesime}
          </div>
          {notes?.cave && (
            <div style={{ fontSize: '13px', color: '#888', marginBottom: '4px' }}>{notes.cave}</div>
          )}
          <div style={{ fontSize: '13px', color: '#888', marginBottom: '12px' }}>{notes?.region && t(notes.region)}</div>
          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {notes?.region && <span style={{ background: '#f5ede8', color: '#712B13', fontSize: '12px', padding: '3px 12px', borderRadius: '12px', fontWeight: '500' }}>📍 {t(notes.region)}</span>}
            {notes?.cepage && <span style={{ background: '#edeaf8', color: '#3C3489', fontSize: '12px', padding: '3px 12px', borderRadius: '12px', fontWeight: '500' }}>🍇 {notes.cepage}</span>}
            {notes?.millesime && <span style={{ background: '#e8f0e8', color: '#27500A', fontSize: '12px', padding: '3px 12px', borderRadius: '12px', fontWeight: '500' }}>📅 {notes.millesime}</span>}
            {notes?.elevage && <span style={{ background: '#f0f0e8', color: '#5a5200', fontSize: '12px', padding: '3px 12px', borderRadius: '12px', fontWeight: '500' }}>🪣 {t(notes.elevage)}</span>}
            {notes?.prix_exact && <span style={{ background: '#f5ede8', color: '#712B13', fontSize: '12px', padding: '3px 12px', borderRadius: '12px', fontWeight: '500' }}>🏷️ CHF {notes.prix_exact.toFixed(2)}</span>}
          </div>
        </div>

        {/* Mon appréciation */}
        {myTasting && (
          <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '10px' }}>
              {t('Ton appréciation')}
            </div>

            <div style={{ background: '#f0f5ff', border: '0.5px solid #d0dcf5', borderRadius: '10px', padding: '10px 12px', marginBottom: '14px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '16px', lineHeight: 1.4, flexShrink: 0 }}>✍️</span>
              <div>
                <div style={{ fontSize: '12px', fontWeight: '500', color: '#3b5bdb', marginBottom: '2px' }}>{t('Donne ton avis au vigneron')}</div>
                <div style={{ fontSize: '11px', color: '#555', lineHeight: 1.4 }}>{t("Les avis sont anonymes. C'est aussi le meilleur moyen de retrouver les vins que tu aimes !")}</div>
              </div>
            </div>

            {/* Note /10 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '10px' }}>
              <span style={{ fontSize: '44px', lineHeight: 1, flexShrink: 0 }}>
                {postRevealScore !== null ? SCORE_EMOJIS_R[postRevealScore] : '🤔'}
              </span>
              <div>
                <StarRating score={postRevealScore} onRate={s => setPostRevealScore(s)} />
                {postRevealScore !== null ? (
                  <div style={{ fontSize: '12px', color: '#888', marginTop: '5px' }}>
                    {postRevealScore}/10 · {t(SCORE_LABELS_R[postRevealScore])}
                  </div>
                ) : (
                  <div style={{ fontSize: '11px', color: '#bbb', marginTop: '5px' }}>{t('Tape sur les étoiles pour noter')}</div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '14px' }}>
              {[0,1,2,3,4,5,6,7,8,9,10].map(n => (
                <button key={n} onClick={() => setPostRevealScore(n)}
                  style={{ width: '30px', height: '30px', borderRadius: '50%', fontSize: '12px', fontWeight: '500', cursor: 'pointer', border: postRevealScore === n ? 'none' : '0.5px solid #e0e0e0', background: postRevealScore === n ? accent : postRevealScore !== null && n < postRevealScore ? '#f5ede8' : '#fff', color: postRevealScore === n ? '#fff' : postRevealScore !== null && n < postRevealScore ? accent : '#666', transition: 'all .1s' }}>
                  {n}
                </button>
              ))}
            </div>

            {/* Notes de dégustation */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '6px' }}>{t('Notes de dégustation')}</label>
              <textarea value={postRevealNotesDeg} onChange={e => setPostRevealNotesDeg(e.target.value)}
                placeholder={t('Robe, arôme, texture, longueur...')}
                style={{ width: '100%', padding: '10px 12px', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', color: '#444', resize: 'none', minHeight: '68px', fontFamily: 'system-ui, sans-serif', boxSizing: 'border-box', outline: 'none' }} />
            </div>

            {/* Design bouteille */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '4px' }}>{t('Design bouteille')}</label>
              <div style={{ display: 'flex', gap: '2px', marginBottom: '3px' }}>
                {[1,2,3,4,5].map(i => (
                  <button key={i} onClick={() => setPostRevealDesign(i)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '20px', padding: '1px', lineHeight: 1, color: (postRevealDesign ?? 0) >= i ? '#f0a000' : '#ddd' }}>★</button>
                ))}
              </div>
              {postRevealDesign && <div style={{ fontSize: '10px', color: '#888' }}>{t(['Moche','Pas très joli','Moyen','Joli','Magnifique'][postRevealDesign - 1])}</div>}
            </div>

            {/* Prix — spectre pas assez cher ↔ trop cher */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '6px' }}>{t('Prix')}</label>
              <div style={{ display: 'flex', gap: '4px', marginBottom: '4px' }}>
                {[1,2,3,4,5].map(i => {
                  const colors = ['#3B82F6','#6EBA70','#27500A','#f0a000','#e53e3e']
                  const isSelected = postRevealValeur === i
                  return (
                    <button key={i} onClick={() => setPostRevealValeur(i)}
                      style={{ flex: 1, height: '28px', borderRadius: '6px', border: 'none', cursor: 'pointer', background: isSelected ? colors[i-1] : '#e8e8e8', transition: 'background .15s' }} />
                  )
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '10px', color: '#888' }}>{t('Pas assez cher')}</span>
                <span style={{ fontSize: '10px', color: postRevealValeur ? '#555' : '#bbb', fontWeight: postRevealValeur ? '500' : '400' }}>
                  {postRevealValeur ? t(['Bradé','Abordable','Juste prix','Cher','Trop cher'][postRevealValeur - 1]) : '—'}
                </span>
                <span style={{ fontSize: '10px', color: '#888' }}>{t('Trop cher')}</span>
              </div>
            </div>

            {/* Tu le rachèterais ? */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '6px' }}>{t('Tu le rachèterais ?')}</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                {([{ v: true, l: '✅ Oui' }, { v: false, l: '❌ Non' }] as const).map(({ v, l }) => (
                  <button key={String(v)} onClick={() => setPostRevealRachete(v)}
                    style={{ flex: 1, padding: '8px', borderRadius: '8px', border: postRevealRachete === v ? `2px solid ${accent}` : '0.5px solid #e0e0e0', background: postRevealRachete === v ? '#fdf5f5' : '#fff', cursor: 'pointer', fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>
                    {l}
                  </button>
                ))}
              </div>
            </div>

            {isDirty && (
              <button onClick={savePostReveal} disabled={savingPostReveal}
                style={{ width: '100%', padding: '10px', background: savingPostReveal ? '#c0a0a0' : accent, color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '500', cursor: savingPostReveal ? 'default' : 'pointer' }}>
                {savingPostReveal ? t('Enregistrement…') : t('✓ Sauvegarder mon appréciation')}
              </button>
            )}
            {postRevealSaved && (
              <div style={{ marginTop: '8px', fontSize: '12px', color: '#27500A', textAlign: 'center' }}>{t('✓ Enregistré !')}</div>
            )}
          </div>
        )}

        {/* Ajouter à la cave à pépites */}
        {catalogWineId && myTasting && (
          <div style={{ background: '#fff', border: `0.5px solid ${alreadyInCave ? '#b8d4b0' : '#e0e0e0'}`, borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: alreadyInCave ? 0 : '12px' }}>
              <span style={{ fontSize: '28px', lineHeight: 1 }}>💎</span>
              <div>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>{t('Ce vin est dans la cave à pépites')}</div>
                <div style={{ fontSize: '12px', color: '#888', marginTop: '2px' }}>
                  {alreadyInCave
                    ? addedToCave ? t('Ajouté avec ta note du jeu !') : t("Tu l'as déjà noté dans ta cave")
                    : t('Enregistre ta note du jeu dans ta cave')}
                </div>
              </div>
            </div>
            {!alreadyInCave && (
              <button onClick={addToCave} disabled={addingToCave}
                style={{ width: '100%', padding: '10px', background: addingToCave ? '#c0a0a0' : '#8d323b', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '500', cursor: addingToCave ? 'default' : 'pointer' }}>
                {addingToCave ? t('Ajout en cours...') : t('💎 Ajouter à ma cave à pépites')}
              </button>
            )}
            {alreadyInCave && addedToCave && (
              <div style={{ fontSize: '13px', color: '#27500A', fontWeight: '500', textAlign: 'center', marginTop: '8px' }}>{t('✓ Ajouté !')}</div>
            )}
          </div>
        )}

        {/* Mon score */}
        {myTasting && (
          <div style={{ background: accent, borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem', color: '#fff' }}>
            <div style={{ fontSize: '12px', opacity: .8, marginBottom: '4px' }}>{t('Ton score')}</div>
            <div style={{ fontSize: '32px', fontWeight: '500' }}>{myTasting.total_points.toLocaleString()} pts</div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '10px', flexWrap: 'wrap' }}>
              {[
                { l: t('Robe'), v: myTasting.pts_robe },
                { l: t('Arômes'), v: myTasting.pts_aromes },
                { l: t('Bouche'), v: myTasting.pts_bouche },
                { l: t('Prix'), v: myTasting.pts_prix },
                { l: t('Millésime'), v: myTasting.pts_millesime },
                { l: t('Cépage'), v: myTasting.pts_cepage },
                { l: t('Région'), v: myTasting.pts_region },
                { l: t('Élevage'), v: myTasting.pts_elevage },
              ].map(({ l, v }) => (
                <div key={l} style={{ fontSize: '12px', opacity: .9 }}>
                  <span style={{ opacity: .7 }}>{l} </span>{v}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', border: '0.5px solid #e0e0e0', borderRadius: '8px', overflow: 'hidden', marginBottom: '1rem' }}>
          {(['groupe', 'aromes', 'moi', 'vin'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{ flex: 1, padding: '9px', background: activeTab === tab ? accent : 'transparent', color: activeTab === tab ? '#fff' : '#888', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: '500' }}>
              {tab === 'groupe' ? t('Groupe') : tab === 'aromes' ? t('Arômes') : tab === 'moi' ? t('Moi') : t('Le vin')}
            </button>
          ))}
        </div>

        {/* TAB GROUPE */}
        {activeTab === 'groupe' && (
          <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Classement')}</div>
            {players.map((p, i) => {
              const tp = tastings.find(x => x.user_id === p.user_id)
              return (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', borderBottom: '0.5px solid #f0f0f0' }}>
                  <div style={{ fontSize: '13px', fontWeight: '500', color: '#888', minWidth: '16px' }}>{i + 1}</div>
                  <PlayerAvatar avatar={p.avatar} pseudo={p.pseudo} size={32} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>
                      {p.pseudo} {i === 0 ? '👑' : ''}
                    </div>
                    <div style={{ fontSize: '11px', color: '#888' }}>
                      {tp?.cepage_guess} · {tp?.region_guess && t(tp.region_guess)}
                    </div>
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: '500', color: accent }}>
                    {p.points_session.toLocaleString()}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* TAB ARÔMES */}
        {activeTab === 'aromes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

            {/* Mes arômes */}
            {myTasting && myTasting.aromes.length > 0 && tastings.filter(ts => ts.aromes?.length).length < 2 && (
              <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem' }}>
                <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Mes arômes')}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {myTasting.aromes.map(a => {
                    const isOfficial = notes?.aromes_officiels?.includes(a)
                    return (
                      <span key={a} style={{
                        fontSize: '12px', padding: '4px 12px', borderRadius: '12px',
                        background: isOfficial ? '#e8f0e8' : '#f5ede8',
                        color: isOfficial ? '#27500A' : '#8d323b',
                        fontWeight: '500',
                        border: isOfficial ? '0.5px solid #c8e6c9' : '0.5px solid #f5c6c6',
                      }}>
                        {t(a)} {isOfficial ? '✓' : ''}
                      </span>
                    )
                  })}
                </div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '8px' }}>
{t('✓ = arôme des grappistes')}
                </div>
              </div>
            )}

            {/* Arômes du groupe */}
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem' }}>
              <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Arômes du groupe')}</div>
              {aromeCounts.map(([arome, count]) => {
                const isOfficial = notes?.aromes_officiels?.includes(arome)
                const isMine = myTasting?.aromes?.includes(arome)
                return (
                  <div key={arome} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <div style={{ fontSize: '12px', color: isMine ? accent : '#444', minWidth: '100px', fontWeight: isMine ? '500' : '400' }}>
                      {t(arome)} {isMine ? '👤' : ''}
                    </div>
                    <div style={{ flex: 1, height: '5px', background: '#f0f0f0', borderRadius: '3px' }}>
                      <div style={{ height: '5px', borderRadius: '3px', background: isOfficial ? '#7a6a1a' : accent, width: `${Math.round(count / maxArome * 100)}%`, transition: 'width .6s' }} />
                    </div>
                    <div style={{ fontSize: '11px', color: '#888', minWidth: '28px' }}>{count}/{players.length}</div>
                    {isOfficial && <span style={{ fontSize: '10px', background: '#faeeda', color: '#633806', padding: '2px 6px', borderRadius: '6px' }}>✓</span>}
                  </div>
                )
              })}
              <div style={{ marginTop: '1rem', fontSize: '12px', color: '#888' }}>
                {t('👤 = ton arôme · ✓ = arôme des grappistes')}
              </div>
            </div>

            {/* Arômes de chaque joueur */}
            {tastings.filter(ts => ts.aromes?.length).length > 1 && (
              <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem' }}>
                <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Les arômes de chacun')}</div>
                {[...tastings].filter(ts => ts.aromes?.length)
                  .sort((a, b) => (a.user_id === myTasting?.user_id ? -1 : b.user_id === myTasting?.user_id ? 1 : 0))
                  .map(ts => {
                    const pl = players.find(p => p.user_id === ts.user_id)
                    const me = ts.user_id === myTasting?.user_id
                    return (
                      <div key={ts.user_id} style={{ marginBottom: '12px' }}>
                        <div style={{ fontSize: '13px', fontWeight: '600', color: me ? accent : '#1a1a1a', marginBottom: '5px' }}>
                          {pl?.pseudo ?? t('Joueur')}{me ? ` (${t('moi')})` : ''}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                          {ts.aromes.map(a => {
                            const isOfficial = notes?.aromes_officiels?.includes(a)
                            return (
                              <span key={a} style={{
                                fontSize: '12px', padding: '3px 10px', borderRadius: '12px', fontWeight: '500',
                                background: isOfficial ? '#e8f0e8' : '#f5f3f0', color: isOfficial ? '#27500A' : '#555',
                                border: isOfficial ? '0.5px solid #c8e6c9' : '0.5px solid #e6e1da',
                              }}>{t(a)}{isOfficial ? ' ✓' : ''}</span>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
              </div>
            )}
          </div>
        )}

        {/* TAB MOI */}
        {activeTab === 'moi' && myTasting && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

            {/* Dégustation */}
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem' }}>
              <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Ta dégustation')}</div>

              <CompareRow
                label={t('Robe')}
                mine={myTasting.robe}
                official={notes?.robe ?? null}
                correct={myTasting.robe === notes?.robe}
              />
              <CompareRow
                label={t('Bouche')}
                mine={myTasting.bouche}
                official={notes?.bouche ?? null}
                correct={myTasting.bouche === notes?.bouche}
                close={myTasting.pts_bouche === SCORING.BOUCHE_CLOSE}
              />

              {/* Arômes */}
              <div style={{ padding: '10px 0', borderBottom: '0.5px solid #f0f0f0' }}>
                <div style={{ fontSize: '12px', color: '#888', marginBottom: '6px' }}>{t('Arômes')}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {myTasting.aromes.map(a => {
                    const isOfficial = notes?.aromes_officiels?.includes(a)
                    return (
                      <span key={a} style={{
                        fontSize: '12px', padding: '4px 10px', borderRadius: '12px',
                        background: isOfficial ? '#e8f0e8' : '#f5f5f5',
                        color: isOfficial ? '#27500A' : '#666',
                        fontWeight: isOfficial ? '500' : '400',
                      }}>
                        {t(a)} {isOfficial ? '✓' : ''}
                      </span>
                    )
                  })}
                </div>
                {notes?.aromes_officiels && (
                  <div style={{ fontSize: '11px', color: '#888', marginTop: '6px' }}>
{t('✓ = arôme des grappistes')}
                  </div>
                )}
              </div>

            </div>

            {/* Devinettes */}
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem' }}>
              <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Tes devinettes')}</div>

              <CompareRow
                label={t('Cépage')}
                mine={myTasting.cepage_guess}
                official={notes?.cepage ?? null}
                correct={myTasting.cepage_guess === notes?.cepage}
              />
              <CompareRow
                label={t('Région')}
                mine={myTasting.region_guess}
                official={notes?.region ?? null}
                correct={myTasting.region_guess === notes?.region}
              />
              <CompareRow
                label={t('Millésime')}
                mine={myTasting.millesime_estime?.toString() ?? null}
                official={notes?.millesime?.toString() ?? null}
                correct={myTasting.millesime_estime === notes?.millesime}
              />
              <CompareRow
                label={t('Élevage')}
                mine={myTasting.elevage_guess}
                official={notes?.elevage ?? null}
                correct={myTasting.elevage_guess === notes?.elevage}
              />
              <CompareRow
                label={t('Prix')}
                mine={myTasting.prix_estime ? `CHF ${myTasting.prix_estime}` : null}
                official={notes?.prix_exact != null ? `CHF ${notes.prix_exact.toFixed(2)}` : (notes?.prix_chf ? `CHF ${notes.prix_chf}` : null)}
                correct={
                  myTasting.prix_estime != null && notes?.prix_exact != null &&
                  Math.abs(parseFloat(myTasting.prix_estime) - notes.prix_exact) < 0.01
                }
              />
            </div>
          </div>
        )}


        {/* TAB MOI — pas de dégustation */}
        {activeTab === 'moi' && !myTasting && (
          <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '2rem', textAlign: 'center' }}>
            <div style={{ fontSize: '13px', color: '#888' }}>{t("Tu n'as pas soumis de dégustation pour cette session.")}</div>
          </div>
        )}

        {/* TAB VIN */}
        {activeTab === 'vin' && notes && (
          <>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem', marginBottom: '1rem' }}>
              {notes.note != null && (<>
                <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Note des grappistes')}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '.75rem' }}>
                  <div style={{ fontSize: '32px', fontWeight: '500', color: accent }}>{notes.note}</div>
                  <div style={{ flex: 1, height: '6px', background: '#f0f0f0', borderRadius: '3px' }}>
                    <div style={{ height: '6px', borderRadius: '3px', background: accent, width: `${notes.note * 10}%` }} />
                  </div>
                  <div style={{ fontSize: '13px', color: '#888' }}>/ 10</div>
                </div>
              </>)}
              <p style={{ fontSize: '13px', color: '#444', lineHeight: 1.6, fontStyle: 'italic', margin: 0 }}>
                "{notes.description}"
              </p>
            </div>

            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem', marginBottom: '1rem' }}>
              <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Prix & commande')}</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <div>
                  <div style={{ fontSize: '22px', fontWeight: '500', color: '#1a1a1a' }}>{prixAffiche}</div>
                  <div style={{ fontSize: '12px', color: '#888' }}>{t('Bouteille 75cl')}</div>
                </div>
                <div style={{ fontSize: '12px', color: '#888', textAlign: 'right' }}>
                  {t('Ton estimation :')}<br />
                  <span style={{ color: '#1a1a1a', fontWeight: '500' }}>{myTasting?.prix_estime ? `CHF ${myTasting.prix_estime}` : '—'}</span>
                </div>
              </div>
              {wine?.shopify_url && (
                <a href={wine.shopify_url} target="_blank" rel="noreferrer"
                  style={{ display: 'block', width: '100%', padding: '13px', background: accent, color: '#fff', borderRadius: '10px', fontSize: '14px', fontWeight: '500', textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }}>
                  {t('Commander sur La Grappe →')}
                </a>
              )}
            </div>
          </>
        )}

        {/* Navigation post-reveal */}
        {session?.evening_id ? (
          <>
            <button onClick={() => router.push(`/app/evening/${session.evening_id}/leaderboard`)}
              style={{ width: '100%', padding: '14px', background: '#6B4FAE', color: '#fff', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '500', cursor: 'pointer', marginTop: '1rem' }}>
              {t('Suite et classement →')}
            </button>
            {session.order_in_evening === (evening?.bottle_order as unknown as string[])?.length && (
              <button onClick={() => router.push('/app/dashboard')}
                style={{ width: '100%', padding: '12px', border: '0.5px solid #e0e0e0', borderRadius: '12px', background: '#fff', color: '#aaa', fontSize: '13px', cursor: 'pointer', marginTop: '8px' }}>
                {t('Retour au dashboard')}
              </button>
            )}
          </>
        ) : (
          <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1rem 1.25rem', marginTop: '1rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }}>{t('Et maintenant ?')}</div>
            {nextSession && (
              <button onClick={() => router.push(`/app/session/${nextSession.id}/join`)}
                style={{ width: '100%', padding: '14px', background: '#27a348', color: '#fff', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '600', cursor: 'pointer', marginBottom: '8px' }}>
                {t('{name} lance la bouteille #{n}', { name: nextSession.name, n: nextSession.n ?? '' })} · {t('Rejoindre →')}
              </button>
            )}
            {projectSlug && projectWineCount > 1 && (
              <>
                <button onClick={() => router.push(`/app/project/${projectSlug}?mode=solo`)}
                  style={{ width: '100%', padding: '14px', background: nextSession ? '#fff' : accent, color: nextSession ? accent : '#fff', border: nextSession ? `1px solid ${accent}` : 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}>
                  {t('🍾 Déguster une autre bouteille')}
                </button>
                {players.length > 1 && (
                  <div style={{ fontSize: '12px', color: '#888', textAlign: 'center', margin: '6px 0 0' }}>
                    {t('Choisis la suivante, puis fais scanner le QR aux autres joueurs')}
                  </div>
                )}
              </>
            )}
            <button onClick={() => router.push('/app/dashboard')}
              style={{ width: '100%', padding: '13px', border: '1px solid #d8d8d8', borderRadius: '12px', background: '#fff', color: '#444', fontSize: '14px', fontWeight: '500', cursor: 'pointer', marginTop: '10px' }}>
              {t("🏠 Retour à l'accueil")}
            </button>
          </div>
        )}

        {myTastingsCount >= 3 && (
          <div style={{ marginTop: '1.25rem' }}>
            <CreateAccount source="revelation" tastingsCount={myTastingsCount} />
          </div>
        )}

        {!session?.evening_id && (
          <div style={{ marginTop: '1.5rem' }}>
            <PromoValais source={promoMode === 'offrir' ? 'revelation-jeu' : 'revelation'} hide={promoMode === 'wait'} offrir={promoMode === 'offrir'} />
          </div>
        )}

      </div>
    </div>
  )
}