'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useParams } from 'next/navigation'
import { WINE_CONTENT, MAX_AROMES, ELEVAGE_OPTIONS, cepagesPourTemplate } from '@/types'
import { getAromeIcon } from '@/lib/arome-icons'
import { getAccordIcon } from '@/lib/accord-icons'
import { CEPAGE_INFO, rankCepages } from '@/lib/cepage-info'
import type { Session, Wine } from '@/types'
import { useT } from '@/lib/i18n'


const ROBE_COLORS: Record<string, string> = {
  'Violacée':        '#6B2D8B',
  'Rouge pâle':      '#C0504D',
  'Rouge dense':     '#8B1A1A',
  'Tuilée':          '#B5651D',
  'Jaune pâle':      '#F0E68C',
  'Or / Paille':     '#D4B96A',
  'Ambrée':          '#C68642',
  'Rosée':           '#FFB7C5',
  'Rose pâle':       '#FFD1DC',
  'Rose saumon':     '#FF9B8A',
  'Rose vif':        '#FF6B8A',
  'Rose orangé':     '#FF8C69',
  'Blanc de blancs': '#F0EDD0',
}

const SCORE_EMOJIS = ['😫','😞','😕','😐','😏','🙂','😊','😋','😁','🤩','😍']
const SCORE_LABELS = ['Imbuvable','Très mauvais','Mauvais','Bof','Correct','Moyen','Bien','Très bien','Excellent','Sublime','Légendaire !']


function HintBanner({ used, onUse }: { used: number, onUse: () => void }) {
  const t = useT()
  if (used >= 2) return null
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', background: '#fffbf0', border: '1px solid #f0d080', borderRadius: '10px', marginBottom: '12px' }}>
      <span style={{ fontSize: '18px' }}>💡</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '12px', fontWeight: '600', color: '#7a5000' }}>
          {t('Aide disponible')} {used > 0 ? t('({n}/2 utilisée)', { n: used }) : ''}
        </div>
        <div style={{ fontSize: '11px', color: '#a07820', lineHeight: 1.3 }}>
          {t('Élimine ~1/3 des mauvaises réponses · coûte')} <strong>{t('300 pts')}</strong>
        </div>
      </div>
      <button onClick={onUse} style={{ padding: '6px 14px', background: '#f0a000', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap' }}>
        {t('Utiliser')}
      </button>
    </div>
  )
}

function haptic(duration = 8) {
  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(duration)
  }
}

function WineGlass({ color, size = 48, animate = false }: { color: string, size?: number, animate?: boolean }) {
  const [filled, setFilled] = useState(false)
  const safeId = color.replace('#', '').replace(/[^a-zA-Z0-9]/g, '')

  useEffect(() => {
    if (animate) {
      setFilled(false)
      const t = setTimeout(() => setFilled(true), 50)
      return () => clearTimeout(t)
    } else {
      setFilled(true)
    }
  }, [animate, color])

  return (
    <svg width={size} height={size * 1.4} viewBox="0 0 48 67" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id={`gc-${safeId}-${size}`}>
          <path d="M8 4 C8 4 4 20 4 28 C4 38 13 46 24 46 C35 46 44 38 44 28 C44 20 40 4 40 4 Z" />
        </clipPath>
      </defs>
      {/* Fond verre */}
      <path d="M8 4 C8 4 4 20 4 28 C4 38 13 46 24 46 C35 46 44 38 44 28 C44 20 40 4 40 4 Z" fill="white" stroke="#e0e0e0" strokeWidth="1.5"/>
      {/* Vin animé */}
      <g clipPath={`url(#gc-${safeId}-${size})`}>
        <rect
          x="0" y="0" width="48" height="48"
          fill={color}
          opacity="0.85"
          style={{
            transform: filled ? 'translateY(20px)' : 'translateY(50px)',
            transition: animate ? 'transform .6s cubic-bezier(0.34, 1.56, 0.64, 1)' : 'none',
          }}
        />
      </g>
      {/* Contour verre par dessus */}
      <path d="M8 4 C8 4 4 20 4 28 C4 38 13 46 24 46 C35 46 44 38 44 28 C44 20 40 4 40 4 Z" fill="none" stroke="#d0d0d0" strokeWidth="1"/>
      {/* Pied */}
      <line x1="24" y1="46" x2="24" y2="60" stroke="#d0d0d0" strokeWidth="1.5"/>
      <line x1="14" y1="60" x2="34" y2="60" stroke="#d0d0d0" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  )
}

export default function TastingPage() {
  const [session, setSession] = useState<Session | null>(null)
  const [wine, setWine] = useState<Wine | null>(null)
  const [projectTemplate, setProjectTemplate] = useState<string>('swiss_wine')
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [animating, setAnimating] = useState(false)
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('left')
  const [gifOpenStep, setGifOpenStep] = useState<number | null>(null)
  const [showBareme, setShowBareme] = useState(false)

  const [robe, setRobe] = useState<string | null>(null)
  const [nezIntensite, setNezIntensite] = useState(3)
  const [aromes, setAromes] = useState<string[]>([])
  const [boucheIndex, setBoucheIndex] = useState(2)
  const [accords, setAccords] = useState<string[]>([])
  const [prix, setPrix] = useState('')
  const [millesime, setMillesime] = useState('')
  const [cepage, setCepage] = useState<string | null>(null)
  const [region, setRegion] = useState<string | null>(null)
  const [scorePerso, setScorePerso] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [elevage, setElevage] = useState<string | null>(null)

  // Système d'aide
  const [hintsUsed, setHintsUsed] = useState(0)
  const [hintCounts, setHintCounts] = useState({ aromes: 0, cepage: 0, region: 0 })
  const [eliminatedAromes, setEliminatedAromes] = useState<string[]>([])
  const [eliminatedCepages, setEliminatedCepages] = useState<string[]>([])
  const [eliminatedRegions, setEliminatedRegions] = useState<string[]>([])
  const [revealedWhileTasting, setRevealedWhileTasting] = useState(false)

  const router = useRouter()
  const params = useParams()
  const supabase = createClient()
  const sessionId = params.id as string
  const t = useT()
  const DRAFT_KEY = `tasting_draft_${sessionId}`
  const [draftUser, setDraftUser] = useState<string | null>(null)

  const steps = ['Vue', 'Nez', 'Bouche', 'Accords', 'Notes', 'Devinette'].map(s => t(s))
  const stepIcons = ['👁️', '👃', '👄', '🍴', '📝', '🔮']

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }
      const { data: sess } = await supabase.from('sessions').select('*').eq('id', sessionId).single()
      setSession(sess)
      if (sess) {
        if (sess.wine_id) {
          const { data: w } = await supabase.from('wines').select('*').eq('id', sess.wine_id).single()
          setWine(w)
        }
        if (sess.project_id) {
          const { data: proj } = await supabase.from('projects').select('template').eq('id', sess.project_id).single()
          if (proj?.template) setProjectTemplate(proj.template)
          // Pré-sélectionner Valais pour le template valais_wine
          if (proj?.template === 'valais_wine') setRegion('Valais')
        }
      }
      // Déjà soumise (retour arrière, lien rouvert) → salle d'attente
      const { data: mine } = await supabase.from('tastings').select('submitted_at')
        .eq('session_id', sessionId).eq('user_id', user.id).maybeSingle()
      if (mine?.submitted_at) { router.replace(`/app/session/${sessionId}/waiting`); return }

      // Brouillon local : on reprend là où le joueur en était (rafraîchissement, appli fermée…)
      try {
        const raw = localStorage.getItem(DRAFT_KEY)
        if (raw) {
          const d = JSON.parse(raw)
          if (d.user === user.id) {
            setStep(d.step ?? 0); setRobe(d.robe ?? null); setNezIntensite(d.nezIntensite ?? 3)
            setAromes(d.aromes ?? []); setBoucheIndex(d.boucheIndex ?? 2); setAccords(d.accords ?? [])
            setPrix(d.prix ?? ''); setMillesime(d.millesime ?? ''); setCepage(d.cepage ?? null)
            if (d.region) setRegion(d.region)
            setScorePerso(d.scorePerso ?? null); setNotes(d.notes ?? ''); setElevage(d.elevage ?? null)
            setHintsUsed(d.hintsUsed ?? 0); setHintCounts(d.hintCounts ?? { aromes: 0, cepage: 0, region: 0 })
            setEliminatedAromes(d.eliminatedAromes ?? []); setEliminatedCepages(d.eliminatedCepages ?? [])
            setEliminatedRegions(d.eliminatedRegions ?? [])
          }
        }
      } catch {}
      setDraftUser(user.id)
      setLoading(false)
    }
    load()
  }, [])

  // Sauvegarde du brouillon à chaque changement
  useEffect(() => {
    if (!draftUser) return
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        user: draftUser, step, robe, nezIntensite, aromes, boucheIndex, accords, prix, millesime,
        cepage, region, scorePerso, notes, elevage, hintsUsed, hintCounts,
        eliminatedAromes, eliminatedCepages, eliminatedRegions,
      }))
    } catch {}
  }, [draftUser, step, robe, nezIntensite, aromes, boucheIndex, accords, prix, millesime, cepage, region,
      scorePerso, notes, elevage, hintsUsed, hintCounts, eliminatedAromes, eliminatedCepages, eliminatedRegions])

  // Nouvelle étape : repartir du haut (sinon on garde le scroll de l'étape précédente,
  // visible surtout de Nez → Bouche, deux écrans longs)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [step])

  // Révélation forcée pendant que ce joueur remplit encore sa fiche
  useEffect(() => {
    if (!sessionId) return
    const interval = setInterval(async () => {
      const { data: sess } = await supabase
        .from('sessions').select('status').eq('id', sessionId).single()
      if (sess?.status === 'revealed') {
        clearInterval(interval)
        setRevealedWhileTasting(true)
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [sessionId])

  function toggleArome(a: string) {
    haptic()
    if (aromes.includes(a)) setAromes(aromes.filter(x => x !== a))
    else if (aromes.length < MAX_AROMES) setAromes([...aromes, a])
  }

  function goStep(n: number) {
    setSlideDirection(n > step ? 'left' : 'right')
    setAnimating(true)
    setGifOpenStep(null)
    haptic()
    setTimeout(() => {
      setStep(n)
      setAnimating(false)
    }, 200)
  }

  async function useHint(section: 'aromes' | 'cepage' | 'region') {
    if (hintCounts[section] >= 2 || !wine) return
    haptic(20)

    const eliminated: string[] = section === 'aromes' ? eliminatedAromes
      : section === 'cepage' ? eliminatedCepages
      : eliminatedRegions

    const wineContent = WINE_CONTENT[wine.type]
    const allOptions: string[] = section === 'aromes' ? wineContent.aromes
      : section === 'cepage' ? cepagesPourTemplate(wineContent.cepages, projectTemplate)
      : wineContent.regions

    const alreadyExcluded = section === 'aromes'
      ? [...eliminated, ...aromes]
      : eliminated

    const { data: newEliminated } = await supabase.rpc('get_hint', {
      p_wine_id: wine.id,
      p_section: section,
      p_all_options: allOptions,
      p_already_eliminated: alreadyExcluded,
    })

    if (!newEliminated) return

    if (section === 'aromes') setEliminatedAromes(prev => [...prev, ...newEliminated])
    else if (section === 'cepage') setEliminatedCepages(prev => [...prev, ...newEliminated])
    else setEliminatedRegions(prev => [...prev, ...newEliminated])

    setHintCounts(prev => ({ ...prev, [section]: prev[section] + 1 }))
    setHintsUsed(prev => prev + 1)
  }

  async function submitTasting() {
    haptic(50)
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('tastings').upsert({
      session_id: sessionId,
      user_id: user.id,
      robe,
      nez_intensite: nezIntensite,
      aromes,
      bouche: WINE_CONTENT[wine!.type].bouche[boucheIndex],
      accords,
      prix_estime: prix.trim() || null,
      millesime_estime: millesime ? parseInt(millesime) : null,
      cepage_guess: cepage,
      region_guess: region,
      score_perso: scorePerso,
      notes_libres: notes,
      elevage_guess: elevage,
      hints_used: hintsUsed,
      submitted_at: new Date().toISOString(),
    }, { onConflict: 'session_id,user_id' })
    await supabase.from('session_players')
      .update({ tasting_done: true })
      .eq('session_id', sessionId)
      .eq('user_id', user.id)
    try { localStorage.removeItem(DRAFT_KEY) } catch {}
    router.push(`/app/session/${sessionId}/waiting`)
    setSaving(false)
  }

  if (loading || !wine) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ color: '#888', fontSize: '14px' }}>{t('Chargement...')}</div>
    </div>
  )

  const content = WINE_CONTENT[wine.type]
  const accent = wine.type === 'rouge' ? '#8d323b' : '#7a6a1a'
  const bg = wine.type === 'rouge' ? '#f5ede8' : '#f5f3e0'

  // Validation par étape — tous les champs obligatoires
  const stepValid = (() => {
    if (step === 0) return robe !== null
    if (step === 1) return aromes.length > 0
    if (step === 3) return accords.length > 0
    if (step === 4) return scorePerso !== null
    if (step === 5) return cepage !== null && region !== null && millesime.trim() !== '' && prix.trim() !== '' && elevage !== null
    return true
  })()

  const stepMissing = (() => {
    if (step === 0 && !robe) return t('Sélectionne une robe pour continuer')
    if (step === 1 && aromes.length === 0) return t('Sélectionne au moins un arôme')
    if (step === 3 && accords.length === 0) return t('Choisis au moins un accord mets-vin')
    if (step === 4 && scorePerso === null) return t('Donne une note pour continuer')
    if (step === 5) {
      const missing: string[] = []
      if (!cepage) missing.push(t('cépage'))
      if (!region) missing.push(t('région'))
      if (!millesime.trim()) missing.push(t('millésime'))
      if (!prix.trim()) missing.push(t('prix'))
      if (!elevage) missing.push(t('élevage'))
      if (missing.length > 0) return t('Il manque : {liste}', { liste: missing.join(', ') })
    }
    return null
  })()

  return (
    <div style={{ minHeight: '100vh', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif' }}>

      {revealedWhileTasting && (
        <div style={{ background: '#faeeda', borderBottom: '0.5px solid #e0c080', padding: '10px 1.5rem', textAlign: 'center', fontSize: '13px', color: '#633806' }}>
          {t('🍾 Le vin a été révélé ! Envoie vite ta fiche pour marquer tes points.')}
        </div>
      )}

      {/* Header */}
      <div style={{ background: '#fff', borderBottom: '0.5px solid #e0e0e0', padding: '0 1.5rem' }}>
        <div style={{ maxWidth: '500px', margin: '0 auto', display: 'flex', alignItems: 'center', height: '56px', gap: '12px' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: '16px' }}>🍷</span>
          </div>
          <span style={{ fontWeight: '500', fontSize: '16px', color: '#1a1a1a', flex: 1 }}>{t('Bouteille #{n}', { n: session?.bottle_number ?? '' })}</span>
          <button onClick={() => setShowBareme(v => !v)}
            title={t('Barème des points')}
            style={{ background: showBareme ? accent : '#f5f5f5', border: 'none', borderRadius: '8px', padding: '4px 10px', fontSize: '12px', color: showBareme ? '#fff' : '#888', cursor: 'pointer', fontWeight: '500' }}>
            📊
          </button>
          <span style={{ fontSize: '13px', color: '#888' }}>{step + 1} / {steps.length}</span>
        </div>
        <div style={{ maxWidth: '500px', margin: '0 auto', display: 'flex', gap: '4px', paddingBottom: '12px' }}>
          {steps.map((s, i) => (
            <div key={i} onClick={() => i < step && goStep(i)}
              style={{ flex: 1, height: '3px', borderRadius: '2px', background: i <= step ? accent : '#e0e0e0', transition: 'background .3s', cursor: i < step ? 'pointer' : 'default' }}
              title={i < step ? t('Retour à {etape}', { etape: s }) : s} />
          ))}
        </div>
      </div>

      {/* Barème des points */}
      {showBareme && (
        <div style={{ maxWidth: '500px', margin: '0 auto', padding: '0 1.5rem' }}>
          <div style={{ background: '#fff', border: `0.5px solid ${accent}30`, borderRadius: '12px', padding: '1rem', margin: '12px 0 0' }}>
            <div style={{ fontSize: '12px', fontWeight: '600', color: accent, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '.04em' }}>{t('📊 Barème des points')}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
              {[
                { icon: '👁️', label: t('Robe'), detail: t('500 pts si juste · 200 pts sinon') },
                { icon: '👃', label: t('Arômes'), detail: t("jusqu'à 1 000 pts si les autres joueurs l'ont aussi · +200 si arôme des grappistes") },
                { icon: '👄', label: t('Bouche'), detail: t('500 pts si juste · 350 pts si à côté · 200 pts sinon') },
                { icon: '🍇', label: t('Cépage'), detail: t('1 500 pts si juste · 300 pts sinon') },
                { icon: '📍', label: t('Région'), detail: t('500 pts si juste · 100 pts sinon') },
                { icon: '📅', label: t('Millésime'), detail: t("500 pts si exact · −50 pts par année d'écart") },
                { icon: '🪣', label: t('Élevage'), detail: t('500 pts si juste · 100 pts sinon') },
                { icon: '💰', label: t('Prix'), detail: t("500 pts si exact · −50 pts par CHF d'écart") },
                { icon: '💡', label: t('Aide'), detail: t('−300 pts par aide utilisée') },
              ].map(({ icon, label, detail }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                  <span style={{ fontSize: '13px', flexShrink: 0 }}>{icon}</span>
                  <span style={{ fontWeight: '500', color: '#1a1a1a', minWidth: '70px' }}>{label}</span>
                  <span style={{ color: '#666' }}>{detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Recap étapes précédentes */}
      {step > 0 && (
        <div style={{ maxWidth: '500px', margin: '0 auto', padding: '0.75rem 1.5rem 0' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {step > 0 && robe && (
              <span onClick={() => goStep(0)} style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 10px', borderRadius: '10px', background: '#fff', border: '0.5px solid #e0e0e0', color: '#666', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <svg width="10" height="14" viewBox="0 0 48 67" fill="none">
                  <path d="M8 4 C8 4 4 20 4 28 C4 38 13 46 24 46 C35 46 44 38 44 28 C44 20 40 4 40 4 Z" fill="white" stroke="#e0e0e0" strokeWidth="3"/>
                  <path d="M7 28 C7 28 6 32 7 35 C9 41 16 46 24 46 C32 46 39 41 41 35 C42 32 41 28 41 28 Z" fill={ROBE_COLORS[robe] ?? '#ccc'}/>
                  <line x1="24" y1="46" x2="24" y2="60" stroke="#e0e0e0" strokeWidth="4"/>
                  <line x1="14" y1="60" x2="34" y2="60" stroke="#e0e0e0" strokeWidth="4" strokeLinecap="round"/>
                </svg>
                {robe}
              </span>
            )}
            {step > 1 && aromes.length > 0 && (
              <span onClick={() => goStep(1)} style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 10px', borderRadius: '10px', background: '#fff', border: '0.5px solid #e0e0e0', color: '#666' }}>
                👃 {aromes.length > 1 ? t('{n} arômes', { n: aromes.length }) : t('{n} arôme', { n: aromes.length })}
              </span>
            )}
            {step > 2 && (
              <span onClick={() => goStep(2)} style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 10px', borderRadius: '10px', background: '#fff', border: '0.5px solid #e0e0e0', color: '#666' }}>
                👄 {t(content.bouche[boucheIndex])}
              </span>
            )}
            {step > 3 && accords.length > 0 && (
              <span onClick={() => goStep(3)} style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 10px', borderRadius: '10px', background: '#fff', border: '0.5px solid #e0e0e0', color: '#666', display: 'flex', alignItems: 'center', gap: '4px' }}>
                {getAccordIcon(accords[0])
                  ? <img src={getAccordIcon(accords[0])!} alt={accords[0]} style={{ width: '14px', height: '14px', objectFit: 'contain' }} />
                  : '🍴'}
                {t(accords[0])}{accords.length > 1 ? ` +${accords.length - 1}` : ''}
              </span>
            )}
            {step > 4 && scorePerso !== null && (
              <span onClick={() => goStep(4)} style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 10px', borderRadius: '10px', background: '#fff', border: '0.5px solid #e0e0e0', color: '#666' }}>
                {SCORE_EMOJIS[scorePerso]} {scorePerso}/10
              </span>
            )}
          </div>
        </div>
      )}

      <div style={{
        maxWidth: '500px', margin: '0 auto', padding: `1.5rem 1.5rem ${6 + (hintsUsed > 0 ? 2.5 : 0) + (stepMissing ? 2.5 : 0)}rem`,
        opacity: animating ? 0 : 1,
        transform: animating ? `translateX(${slideDirection === 'left' ? '30px' : '-30px'})` : 'translateX(0)',
        transition: 'opacity .2s ease, transform .2s ease',
      }}>

        {/* En-tête étape */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            {stepIcons[step]}
          </div>
          <div>
            <div style={{ fontWeight: '500', fontSize: '18px', color: '#1a1a1a' }}>{steps[step]}</div>
            <div style={{ fontSize: '12px', color: '#888' }}>
              {step === 0 && t('Observe la couleur du vin')}
              {step === 1 && t('Fais tourner le verre et inspire')}
              {step === 2 && t('Garde le vin quelques secondes')}
              {step === 3 && t('Avec quoi tu boirais ce vin ?')}
              {step === 4 && t('Ton ressenti sans filtre')}
              {step === 5 && t('Montre ce que tu as dans le ventre !')}
            </div>
          </div>
        </div>

        {/* ÉTAPE 0 : VUE */}
        {step === 0 && (
          <>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '12px', overflow: 'hidden', marginBottom: '1rem' }}>
              {gifOpenStep === 0 && (
                <img src="/gif-vue.gif" alt="" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} style={{ width: '100%', display: 'block' }} />
              )}
              <div style={{ padding: '1rem' }}>
                <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#555', lineHeight: 1.6 }}>
                  {t("Un simple coup d'œil peut déjà te révéler plein d'indices : l'âge du vin, sa douceur ou même le type de cépage.")}
                </p>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ background: '#fffbf0', border: '0.5px solid #f0d080', borderRadius: '8px', padding: '8px 12px', fontSize: '12px', color: '#7a5000', lineHeight: 1.5, flex: 1 }}>
                    💡 <strong>{t('Astuce de pro :')}</strong> {t('éclaire bien la pièce, place une feuille blanche derrière ton verre et incline-le légèrement… magie garantie ! ✨')}
                  </div>
                  <button onClick={() => setGifOpenStep(gifOpenStep === 0 ? null : 0)}
                    style={{ flexShrink: 0, padding: '6px 10px', background: gifOpenStep === 0 ? '#f0f0f0' : '#f5ede8', border: 'none', borderRadius: '8px', fontSize: '11px', color: gifOpenStep === 0 ? '#888' : accent, cursor: 'pointer', fontWeight: '500', whiteSpace: 'nowrap' }}>
                    {gifOpenStep === 0 ? t('✕ Fermer') : t('▶ Voir')}
                  </button>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>{t('Un mot sur la robe ?')}</div>
              <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t('500 pts si juste · 200 pts sinon')}</div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', marginBottom: '1.25rem' }}>
              {content.robes.map(r => {
                const selected = robe === r
                const robeColor = ROBE_COLORS[r] ?? '#ccc'
                return (
                  <div key={r} onClick={() => { setRobe(r); haptic() }}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', cursor: 'pointer', padding: '10px', borderRadius: '12px', border: selected ? `2px solid ${accent}` : '0.5px solid #e0e0e0', background: selected ? '#fdf5f5' : '#fff', transition: 'all .15s ease', transform: selected ? 'scale(1.05)' : 'scale(1)', minWidth: '72px' }}>
                    <WineGlass color={robeColor} size={36} animate={selected} />
                    <span style={{ fontSize: '11px', fontWeight: selected ? '500' : '400', color: selected ? accent : '#666', textAlign: 'center', lineHeight: 1.2 }}>
                      {t(r)}
                    </span>
                  </div>
                )
              })}
            </div>
            {robe && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', background: '#fff', border: `0.5px solid ${accent}30`, borderRadius: '12px' }}>
                <WineGlass color={ROBE_COLORS[robe] ?? '#ccc'} size={28} />
                <div>
                  <div style={{ fontSize: '12px', color: '#888' }}>{t('Robe sélectionnée')}</div>
                  <div style={{ fontSize: '14px', fontWeight: '500', color: accent }}>{t(robe)}</div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ÉTAPE 1 : NEZ */}
        {step === 1 && (
          <>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '12px', overflow: 'hidden', marginBottom: '1rem' }}>
              {gifOpenStep === 1 && (
                <img src="/gif-nez.gif" alt="" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} style={{ width: '100%', display: 'block' }} />
              )}
              <div style={{ padding: '1rem' }}>
                <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#555', lineHeight: 1.6 }}>
                  {t("C'est ton nez qui va révéler toute la palette d'arômes du vin.")}
                </p>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ background: '#fffbf0', border: '0.5px solid #f0d080', borderRadius: '8px', padding: '8px 12px', fontSize: '12px', color: '#7a5000', lineHeight: 1.5, flex: 1 }}>
                    💡 <strong>{t('Astuce :')}</strong> {t('sens ton verre une première fois. Puis, fais-le tournoyer pour libérer ses arômes et sens-le à nouveau. Ce sont les fameux')} <strong>{t('1er et 2ème nez')}</strong>.
                  </div>
                  <button onClick={() => setGifOpenStep(gifOpenStep === 1 ? null : 1)}
                    style={{ flexShrink: 0, padding: '6px 10px', background: gifOpenStep === 1 ? '#f0f0f0' : '#f5ede8', border: 'none', borderRadius: '8px', fontSize: '11px', color: gifOpenStep === 1 ? '#888' : accent, cursor: 'pointer', fontWeight: '500', whiteSpace: 'nowrap' }}>
                    {gifOpenStep === 1 ? t('✕ Fermer') : t('▶ Voir')}
                  </button>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a', marginBottom: '10px' }}>{t('Intensité du nez')}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '12px', color: '#888' }}>{t('Discret')}</span>
                <input type="range" min={1} max={5} value={nezIntensite} onChange={e => setNezIntensite(Number(e.target.value))} style={{ flex: 1, accentColor: accent }} />
                <span style={{ fontSize: '12px', color: '#888' }}>{t('Expressif')}</span>
              </div>
              <div style={{ textAlign: 'center', fontSize: '13px', color: accent, marginTop: '6px', fontWeight: '500' }}>
                {t(['', 'Très discret', 'Discret', 'Moyen', 'Expressif', 'Très expressif'][nezIntensite])}
              </div>
            </div>
            <div>
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>
                  {t('Arômes perçus')} <span style={{ fontWeight: '400', color: '#888' }}>{t('(max {max}, tu en as {n})', { max: MAX_AROMES, n: aromes.length })}</span>
                </div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t("Jusqu'à 1 000 pts par arôme selon la part des autres joueurs qui l'ont aussi trouvé · +200 pts si arôme des grappistes")}</div>
              </div>
              <HintBanner used={hintCounts.aromes} onUse={() => useHint('aromes')} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {content.aromes.map(a => {
                  const selected = aromes.includes(a)
                  const eliminated = eliminatedAromes.includes(a)
                  const disabled = eliminated || (!selected && aromes.length >= MAX_AROMES)
                  const icon = getAromeIcon(a)
                  return (
                    <button key={a} onClick={() => !eliminated && toggleArome(a)}
                      style={{
                        padding: '7px 12px', borderRadius: '20px', fontSize: '12px',
                        cursor: disabled ? 'default' : 'pointer',
                        border: selected ? 'none' : '0.5px solid #e0e0e0',
                        background: eliminated ? '#f5f5f5' : selected ? accent : '#fff',
                        color: eliminated ? '#ccc' : selected ? '#fff' : '#444',
                        opacity: (!eliminated && !selected && aromes.length >= MAX_AROMES) ? 0.35 : 1,
                        display: 'flex', alignItems: 'center', gap: '6px',
                        transition: 'transform .15s ease, box-shadow .15s ease',
                        transform: selected ? 'scale(1.05)' : 'scale(1)',
                        boxShadow: selected ? `0 2px 8px ${accent}40` : 'none',
                        textDecoration: eliminated ? 'line-through' : 'none',
                      }}>
                      {icon && (
                        <img src={icon} alt={a} style={{ width: '20px', height: '20px', objectFit: 'contain', filter: eliminated ? 'grayscale(1) opacity(0.3)' : selected ? 'brightness(0) invert(1)' : 'none', transition: 'filter .15s ease' }} />
                      )}
                      {t(a)}
                    </button>
                  )
                })}
              </div>
              {aromes.length > 0 && (
                <div style={{ marginTop: '12px', padding: '10px 14px', background: '#fff', border: `0.5px solid ${accent}30`, borderRadius: '12px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', color: '#888', width: '100%', marginBottom: '2px' }}>{t('Tes arômes :')}</span>
                  {aromes.map(a => {
                    const icon = getAromeIcon(a)
                    return (
                      <span key={a} style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px', background: '#f5ede8', color: accent, padding: '4px 10px', borderRadius: '10px', fontWeight: '500' }}>
                        {icon && <img src={icon} alt={a} style={{ width: '16px', height: '16px', objectFit: 'contain' }} />}
                        {t(a)}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* ÉTAPE 2 : BOUCHE */}
        {step === 2 && (
          <>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '12px', overflow: 'hidden', marginBottom: '1.25rem' }}>
              {gifOpenStep === 2 && (
                <img src="/gif-bouche.gif" alt="" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} style={{ width: '100%', display: 'block' }} />
              )}
              <div style={{ padding: '1rem' }}>
                <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#555', lineHeight: 1.6 }}>
                  {t("C'est ici que tout s'anime : les saveurs (sucré, salé, acide, amer), mais aussi les sensations tactiles (alcool, fraîcheur, bulles, tanins). Après avoir avalé ou recraché, mesure la")} <strong>{t('persistance')}</strong>{t(' : combien de temps le vin reste présent après la gorgée ? ⏳')}
                </p>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ background: '#fffbf0', border: '0.5px solid #f0d080', borderRadius: '8px', padding: '8px 12px', fontSize: '12px', color: '#7a5000', lineHeight: 1.5, flex: 1 }}>
                    💡 <strong>{t('Astuce :')}</strong> {t("teste la rétro-olfaction ! Aspire légèrement de l'air avec le vin en bouche… et laisse exploser les arômes. 🚀")}
                  </div>
                  <button onClick={() => setGifOpenStep(gifOpenStep === 2 ? null : 2)}
                    style={{ flexShrink: 0, padding: '6px 10px', background: gifOpenStep === 2 ? '#f0f0f0' : '#f5ede8', border: 'none', borderRadius: '8px', fontSize: '11px', color: gifOpenStep === 2 ? '#888' : accent, cursor: 'pointer', fontWeight: '500', whiteSpace: 'nowrap' }}>
                    {gifOpenStep === 2 ? t('✕ Fermer') : t('▶ Voir')}
                  </button>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>{t('Structure en bouche')}</div>
              <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t('500 pts si juste · 350 pts si à côté · 200 pts sinon')}</div>
            </div>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                {content.bouche.map((opt, i) => (
                  <div key={i} style={{ textAlign: i === 0 ? 'left' : i === content.bouche.length - 1 ? 'right' : 'center', flex: 1 }}>
                    <div style={{ fontSize: '11px', color: boucheIndex === i ? accent : '#aaa', fontWeight: boucheIndex === i ? '500' : '400', transition: 'color .2s' }}>
                      {t(opt).split(',')[0]}
                    </div>
                  </div>
                ))}
              </div>
              <input type="range" min={0} max={content.bouche.length - 1} step={1} value={boucheIndex}
                onChange={e => { setBoucheIndex(Number(e.target.value)); haptic() }}
                style={{ width: '100%', accentColor: accent, height: '6px' }} />
              <div style={{ textAlign: 'center', fontSize: '15px', fontWeight: '500', color: accent, marginTop: '12px', transition: 'all .2s' }}>
                {t(content.bouche[boucheIndex])}
              </div>
            </div>

            <div style={{ marginTop: '1.5rem' }}>
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>
                  {t('Arômes en bouche')} <span style={{ fontWeight: '400', color: '#888' }}>{t('(max {max}, tu en as {n})', { max: MAX_AROMES, n: aromes.length })}</span>
                </div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t('Confirme, ajoute ou retire des arômes détectés au nez')}</div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {content.aromes.map(a => {
                  const selected = aromes.includes(a)
                  const eliminated = eliminatedAromes.includes(a)
                  const disabled = eliminated || (!selected && aromes.length >= MAX_AROMES)
                  const icon = getAromeIcon(a)
                  return (
                    <button key={a} onClick={() => !eliminated && toggleArome(a)}
                      style={{
                        padding: '7px 12px', borderRadius: '20px', fontSize: '12px',
                        cursor: disabled ? 'default' : 'pointer',
                        border: selected ? 'none' : '0.5px solid #e0e0e0',
                        background: eliminated ? '#f5f5f5' : selected ? accent : '#fff',
                        color: eliminated ? '#ccc' : selected ? '#fff' : '#444',
                        opacity: (!eliminated && !selected && aromes.length >= MAX_AROMES) ? 0.35 : 1,
                        display: 'flex', alignItems: 'center', gap: '6px',
                        transition: 'transform .15s ease, box-shadow .15s ease',
                        transform: selected ? 'scale(1.05)' : 'scale(1)',
                        boxShadow: selected ? `0 2px 8px ${accent}40` : 'none',
                        textDecoration: eliminated ? 'line-through' : 'none',
                      }}>
                      {icon && (
                        <img src={icon} alt={a} style={{ width: '20px', height: '20px', objectFit: 'contain', filter: eliminated ? 'grayscale(1) opacity(0.3)' : selected ? 'brightness(0) invert(1)' : 'none', transition: 'filter .15s ease' }} />
                      )}
                      {t(a)}
                    </button>
                  )
                })}
              </div>
              {aromes.length > 0 && (
                <div style={{ marginTop: '12px', padding: '10px 14px', background: '#fff', border: `0.5px solid ${accent}30`, borderRadius: '12px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', color: '#888', width: '100%', marginBottom: '2px' }}>{t('Tes arômes :')}</span>
                  {aromes.map(a => {
                    const icon = getAromeIcon(a)
                    return (
                      <span key={a} style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px', background: '#f5ede8', color: accent, padding: '4px 10px', borderRadius: '10px', fontWeight: '500' }}>
                        {icon && <img src={icon} alt={a} style={{ width: '16px', height: '16px', objectFit: 'contain' }} />}
                        {t(a)}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* ÉTAPE 3 : ACCORDS */}
        {step === 3 && (
          <>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '12px', padding: '1rem', marginBottom: '1rem', fontSize: '13px', color: '#666', lineHeight: 1.5 }}>
              {t('💡 Quel plat mettrait ce vin en valeur ? Fais confiance à ton instinct !')}
            </div>
            <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a', marginBottom: '12px' }}>
              {t('Accord idéal')} <span style={{ fontWeight: '400', color: '#888' }}>{t('(plusieurs choix possibles)')}</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
              {content.accords.map(a => {
                const selected = accords.includes(a)
                const icon = getAccordIcon(a)
                return (
                  <div key={a} onClick={() => { setAccords(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]); haptic() }}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', cursor: 'pointer', padding: '10px 12px', borderRadius: '12px', border: selected ? `2px solid ${accent}` : '0.5px solid #e0e0e0', background: selected ? '#fdf5f5' : '#fff', transition: 'all .15s ease', transform: selected ? 'scale(1.05)' : 'scale(1)', minWidth: '72px', boxShadow: selected ? `0 2px 8px ${accent}30` : 'none' }}>
                    {icon ? (
                      <img src={icon} alt={a} style={{ width: '40px', height: '40px', objectFit: 'contain', filter: selected ? `drop-shadow(0 0 4px ${accent}60)` : 'none', transition: 'filter .15s' }} />
                    ) : (
                      <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>🍽</div>
                    )}
                    <span style={{ fontSize: '11px', fontWeight: selected ? '500' : '400', color: selected ? accent : '#666', textAlign: 'center', lineHeight: 1.2, maxWidth: '72px' }}>
                      {t(a)}
                    </span>
                  </div>
                )
              })}
            </div>
            {accords.length > 0 && (
              <div style={{ marginTop: '14px', padding: '10px 14px', background: '#fff', border: `0.5px solid ${accent}30`, borderRadius: '12px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: '#888', width: '100%', marginBottom: '2px' }}>{t('Tes accords :')}</span>
                {accords.map(a => (
                  <span key={a} style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px', background: '#f5ede8', color: accent, padding: '4px 10px', borderRadius: '10px', fontWeight: '500' }}>
                    {getAccordIcon(a) && <img src={getAccordIcon(a)!} alt={a} style={{ width: '16px', height: '16px', objectFit: 'contain' }} />}
                    {t(a)}
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        {/* ÉTAPE 4 : NOTES PERSO */}
        {step === 4 && (
          <>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
              <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a', marginBottom: '12px' }}>{t('Top ou flop ?')}</div>
              <div style={{ fontSize: '48px', textAlign: 'center', marginBottom: '12px', lineHeight: 1 }}>
                {scorePerso !== null ? SCORE_EMOJIS[scorePerso] : '🤔'}
              </div>
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                {[0,1,2,3,4,5,6,7,8,9,10].map(n => (
                  <button key={n} onClick={() => { setScorePerso(n); haptic(12) }}
                    style={{ width: '38px', height: '38px', borderRadius: '50%', fontSize: '13px', fontWeight: '500', cursor: 'pointer', border: scorePerso !== null && n <= scorePerso ? 'none' : '0.5px solid #e0e0e0', background: scorePerso === n ? accent : scorePerso !== null && n < scorePerso ? '#f5ede8' : '#fff', color: scorePerso === n ? '#fff' : scorePerso !== null && n < scorePerso ? accent : '#666', transition: 'all .15s ease', transform: scorePerso === n ? 'scale(1.15)' : 'scale(1)' }}>
                    {n}
                  </button>
                ))}
              </div>
              {scorePerso !== null && (
                <div style={{ textAlign: 'center', fontSize: '13px', color: '#888', marginTop: '10px' }}>
                  {t(SCORE_LABELS[scorePerso])}
                </div>
              )}
            </div>
            <div style={{ background: '#fffbf0', border: '0.5px solid #f0d080', borderRadius: '12px', padding: '12px 14px', fontSize: '12px', color: '#7a5000', lineHeight: 1.5 }}>
              {t('💡 Tu pourras ajouter ton commentaire de dégustation une fois le vin révélé — quand tu sauras ce que tu avais dans le verre !')}
            </div>
          </>
        )}

        {/* ÉTAPE 5 : DEVINETTE */}
        {step === 5 && (
          <>
            <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '12px', padding: '1rem', marginBottom: '1rem', fontSize: '13px', color: '#666' }}>
              {t("💡 Pas de panique — c'est une intuition, pas un examen. Même les pros se plantent !")}
            </div>
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>{t('🍇 Cépage ?')}</div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t('1 500 pts si juste · 300 pts sinon')}</div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>{t('Classés du plus proche au plus éloigné de ta dégustation')}</div>
              </div>
              <HintBanner used={hintCounts.cepage} onUse={() => useHint('cepage')} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                {rankCepages(cepagesPourTemplate(content.cepages, projectTemplate), { type: wine.type, robe, aromes, boucheIndex }).map(c => {
                  const eliminated = eliminatedCepages.includes(c)
                  return (
                    <button key={c} onClick={() => { if (!eliminated) { setCepage(c); haptic() } }}
                      style={{ padding: '8px 14px', borderRadius: '20px', border: cepage === c ? 'none' : '0.5px solid #e0e0e0', background: eliminated ? '#f5f5f5' : cepage === c ? accent : '#fff', color: eliminated ? '#ccc' : cepage === c ? '#fff' : '#666', fontSize: '13px', cursor: eliminated ? 'default' : 'pointer', transition: 'all .15s', transform: cepage === c ? 'scale(1.05)' : 'scale(1)', textDecoration: eliminated ? 'line-through' : 'none' }}>
                      {t(c)}
                    </button>
                  )
                })}
              </div>
              {cepage && CEPAGE_INFO[cepage] && (
                <div style={{ background: bg, border: `0.5px solid ${accent}30`, borderRadius: '12px', padding: '12px 14px' }}>
                  <div style={{ fontSize: '12px', fontWeight: '600', color: accent, marginBottom: '8px' }}>📚 {cepage} — {t('indices')}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', color: '#444' }}>
                    <div><span style={{ color: '#888', fontWeight: '500' }}>{t('Robe ·')} </span>{t(CEPAGE_INFO[cepage].robe)}</div>
                    <div><span style={{ color: '#888', fontWeight: '500' }}>{t('Nez ·')} </span>{t(CEPAGE_INFO[cepage].nez)}</div>
                    <div><span style={{ color: '#888', fontWeight: '500' }}>{t('Bouche ·')} </span>{t(CEPAGE_INFO[cepage].bouche)}</div>
                  </div>
                </div>
              )}
            </div>
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>{t('📍 Région ?')}</div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t('500 pts si juste · 100 pts sinon')}</div>
              </div>
              <HintBanner used={hintCounts.region} onUse={() => useHint('region')} />
              {projectTemplate === 'valais_wine' && (
                <div style={{ background: '#faeeda', border: '0.5px solid #d0a070', borderRadius: '8px', padding: '8px 12px', marginBottom: '10px', fontSize: '12px', color: '#633806' }}>
                  {t('🏔️ Template Vin du Valais — seule la région Valais est disponible')}
                </div>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {content.regions.map(r => {
                  const eliminated = eliminatedRegions.includes(r)
                  const lockedOut = projectTemplate === 'valais_wine' && r !== 'Valais'
                  return (
                    <button key={r} onClick={() => { if (!eliminated && !lockedOut) { setRegion(r); haptic() } }}
                      style={{ padding: '8px 14px', borderRadius: '20px', border: region === r ? 'none' : '0.5px solid #e0e0e0', background: eliminated || lockedOut ? '#f5f5f5' : region === r ? accent : '#fff', color: eliminated || lockedOut ? '#ccc' : region === r ? '#fff' : '#666', fontSize: '13px', cursor: eliminated || lockedOut ? 'default' : 'pointer', transition: 'all .15s', transform: region === r ? 'scale(1.05)' : 'scale(1)', textDecoration: eliminated ? 'line-through' : lockedOut ? 'none' : 'none', opacity: lockedOut ? 0.4 : 1 }}>
                      {t(r)}
                    </button>
                  )
                })}
              </div>
            </div>
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>{t('📅 Millésime ?')}</div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t("500 pts si exact · −50 pts par année d'écart")}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', border: '0.5px solid #e0e0e0', borderRadius: '8px', overflow: 'hidden' }}>
                <button onClick={() => { setMillesime(m => m === '' ? '2025' : String(Math.max(1990, parseInt(m) - 1))); haptic() }}
                  style={{ padding: '10px 18px', background: '#f5f5f5', border: 'none', borderRight: '0.5px solid #e0e0e0', fontSize: '18px', cursor: 'pointer', color: '#666', lineHeight: 1 }}>−</button>
                <input type="text" inputMode="numeric" value={millesime}
                  onChange={e => { const v = e.target.value.replace(/[^0-9]/g, ''); setMillesime(v) }}
                  placeholder="—"
                  style={{ flex: 1, border: 'none', textAlign: 'center', fontSize: '16px', fontWeight: '500', color: '#1a1a1a', outline: 'none', padding: '10px 8px', background: '#fff' }} />
                <button onClick={() => { setMillesime(m => m === '' ? '2025' : String(Math.min(2025, parseInt(m) + 1))); haptic() }}
                  style={{ padding: '10px 18px', background: '#f5f5f5', border: 'none', borderLeft: '0.5px solid #e0e0e0', fontSize: '18px', cursor: 'pointer', color: '#666', lineHeight: 1 }}>+</button>
              </div>
            </div>
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a' }}>{t('🪣 Élevage ?')}</div>
                <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>{t('500 pts si juste · 100 pts sinon')}</div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {ELEVAGE_OPTIONS.map(e => (
                  <button key={e} onClick={() => { setElevage(e); haptic() }}
                    style={{
                      padding: '8px 14px', borderRadius: '20px',
                      border: elevage === e ? 'none' : '0.5px solid #e0e0e0',
                      background: elevage === e ? accent : '#fff',
                      color: elevage === e ? '#fff' : '#666',
                      fontSize: '13px', cursor: 'pointer',
                      transition: 'all .15s',
                      transform: elevage === e ? 'scale(1.05)' : 'scale(1)',
                    }}>
                    {t(e)}
                  </button>
                ))}
              </div>
            </div>


            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a', marginBottom: '6px' }}>{t('💰 Prix estimé ?')}</div>
              <div style={{ fontSize: '12px', color: '#888', marginBottom: '10px' }}>
                {t("500 pts si exact · −50 pts par CHF d'écart")}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', border: '0.5px solid #e0e0e0', borderRadius: '8px', overflow: 'hidden' }}>
                <button onClick={() => { setPrix(p => p === '' ? '24.5' : String(Math.max(0.5, Math.round((parseFloat(p) - 0.5) * 2) / 2))); haptic() }}
                  style={{ padding: '10px 18px', background: '#f5f5f5', border: 'none', borderRight: '0.5px solid #e0e0e0', fontSize: '18px', cursor: 'pointer', color: '#666', lineHeight: 1 }}>−</button>
                <input type="text" inputMode="decimal" value={prix}
                  onChange={e => { const v = e.target.value.replace(/[^0-9.]/g, ''); setPrix(v) }}
                  placeholder="—"
                  style={{ flex: 1, border: 'none', textAlign: 'center', fontSize: '16px', fontWeight: '500', color: '#1a1a1a', outline: 'none', padding: '10px 8px', background: '#fff' }} />
                <button onClick={() => { setPrix(p => p === '' ? '25' : String(Math.round((parseFloat(p) + 0.5) * 2) / 2)); haptic() }}
                  style={{ padding: '10px 18px', background: '#f5f5f5', border: 'none', borderLeft: '0.5px solid #e0e0e0', fontSize: '18px', cursor: 'pointer', color: '#666', lineHeight: 1 }}>+</button>
              </div>
            </div>
          </>
        )}

      </div>

      {/* Navigation */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#fff', borderTop: '0.5px solid #e0e0e0', padding: '1rem 1.5rem' }}>
        {hintsUsed > 0 && (
          <div style={{ maxWidth: '500px', margin: '0 auto 8px', textAlign: 'center', fontSize: '11px', color: '#8a6000', background: '#fffbf0', borderRadius: '8px', padding: '4px 0' }}>
            💡 {hintsUsed > 1 ? t('{n} aides utilisées', { n: hintsUsed }) : t('{n} aide utilisée', { n: hintsUsed })} — {t('malus : −{pts} pts', { pts: hintsUsed * 300 })}
          </div>
        )}
        {stepMissing && (
          <div style={{ maxWidth: '500px', margin: '0 auto 8px', textAlign: 'center', fontSize: '12px', color: '#c05020', background: '#fff5f0', border: '0.5px solid #f0c0a0', borderRadius: '8px', padding: '6px 0' }}>
            ⚠️ {stepMissing}
          </div>
        )}
        <div style={{ maxWidth: '500px', margin: '0 auto', display: 'flex', gap: '10px' }}>
          {step > 0 && (
            <button onClick={() => goStep(step - 1)}
              style={{ flex: 1, padding: '12px', border: '0.5px solid #e0e0e0', borderRadius: '10px', background: '#fff', color: '#666', fontSize: '14px', cursor: 'pointer' }}>
              {t('← Retour')}
            </button>
          )}
          {step < steps.length - 1 ? (
            <button onClick={() => { if (stepValid) goStep(step + 1) }}
              disabled={!stepValid}
              style={{ flex: 2, padding: '12px', border: 'none', borderRadius: '10px', background: stepValid ? accent : '#d0c0c0', color: '#fff', fontSize: '14px', fontWeight: '500', cursor: stepValid ? 'pointer' : 'default', transition: 'background .2s' }}>
              {t('Continuer →')}
            </button>
          ) : (
            <button onClick={submitTasting} disabled={!stepValid || saving}
              style={{ flex: 2, padding: '12px', border: 'none', borderRadius: '10px', background: (!stepValid || saving) ? '#c0a0a0' : accent, color: '#fff', fontSize: '14px', fontWeight: '500', cursor: (!stepValid || saving) ? 'default' : 'pointer', transition: 'background .2s' }}>
              {saving ? t('Envoi...') : t('Soumettre ma dégustation 🍷')}
            </button>
          )}
        </div>
      </div>

    </div>
  )
}