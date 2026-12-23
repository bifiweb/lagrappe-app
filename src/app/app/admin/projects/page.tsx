'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Project, Profile, ProjectTemplate } from '@/types'
import AdminNav from '@/components/AdminNav'

interface ProjectWithStats extends Project {
  wine_count?: number
  member_count?: number
}

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<ProjectWithStats[]>([])
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [editingProject, setEditingProject] = useState<ProjectWithStats | null>(null)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [activeSection, setActiveSection] = useState<'info' | 'vins' | 'acces'>('info')
  const router = useRouter()
  const supabase = createClient()

  const [projectName, setProjectName] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [projectSlug, setProjectSlug] = useState('')
  const [projectImageUrl, setProjectImageUrl] = useState('')
  const [bottleCount, setBottleCount] = useState(6)
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [accessMode, setAccessMode] = useState<'public' | 'link' | 'restricted'>('public')
  const [guestAccess, setGuestAccess] = useState(false)
  const [template, setTemplate] = useState<ProjectTemplate>('swiss_wine')
  const [cepageName, setCepageName] = useState('')
  const [cepageInfoUrl, setCepageInfoUrl] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const { data: prof } = await supabase
        .from('profiles').select('id, role, display_name, avatar, created_at, notifications_enabled').eq('id', user.id).single()
      if (prof?.role !== 'admin') { router.push('/app/dashboard'); return }

      const { data: projs } = await supabase
        .from('projects').select('*').order('created_at', { ascending: false })

      const projectsWithStats = await Promise.all((projs ?? []).map(async p => {
        const { count: wineCount } = await supabase
          .from('wines').select('*', { count: 'exact', head: true }).eq('project_id', p.id)
        const { count: memberCount } = await supabase
          .from('project_members').select('*', { count: 'exact', head: true }).eq('project_id', p.id)
        return { ...p, wine_count: wineCount ?? 0, member_count: memberCount ?? 0 }
      }))
      setProjects(projectsWithStats)

      // E-mails réservés aux admins : fonction admin_list_profiles (migration 031)
      const { data: allUsers } = await supabase.rpc('admin_list_profiles')
      setUsers(((allUsers ?? []) as any[]).sort((x, y) => (x.email ?? '').localeCompare(y.email ?? '')))

      setLoading(false)
    }
    load()
  }, [])

  function generateSlug(name: string) {
    return name.toLowerCase()
      .replace(/[àáâãäå]/g, 'a').replace(/[èéêë]/g, 'e')
      .replace(/[ìíîï]/g, 'i').replace(/[òóôõö]/g, 'o')
      .replace(/[ùúûü]/g, 'u').replace(/[ç]/g, 'c')
      .replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
  }

  function openEdit(project: ProjectWithStats) {
    setEditingProject(project)
    setProjectName(project.name)
    setProjectDescription(project.description ?? '')
    setProjectSlug(project.slug)
    setProjectImageUrl((project as any).image_url ?? '')
    setSuccess(false)
    setActiveSection('info')

    const mode = (project as any).access_mode ?? 'public'
    setAccessMode(mode as 'public' | 'link' | 'restricted')
    setGuestAccess((project as any).guest_access ?? false)
    setTemplate((project as any).template ?? 'swiss_wine')
    setCepageName((project as any).cepage_name ?? '')
    setCepageInfoUrl((project as any).cepage_info_url ?? '')

    supabase.from('project_members')
      .select('user_id').eq('project_id', project.id)
      .then(({ data }) => {
        setMemberIds(data?.map(m => m.user_id) ?? [])
      })

    supabase.from('wines')
      .select('*', { count: 'exact', head: true }).eq('project_id', project.id)
      .then(({ count }) => setBottleCount(count ?? 6))
  }

  function startCreate() {
    setEditingProject(null)
    setProjectName('')
    setProjectDescription('')
    setProjectSlug('')
    setProjectImageUrl('')
    setBottleCount(6)
    setMemberIds([])
    setAccessMode('public')
    setGuestAccess(false)
    setTemplate('swiss_wine')
    setCepageName('')
    setCepageInfoUrl('')
    setSuccess(false)
    setActiveSection('info')
    setCreating(true)
  }

  async function saveProject() {
    if (!projectName.trim()) return
    setSaving(true)
    setSuccess(false)

    const slug = projectSlug || generateSlug(projectName)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    let projectId = editingProject?.id

    if (editingProject) {
      await supabase.from('projects').update({
        name: projectName,
        description: projectDescription || null,
        slug,
        image_url: projectImageUrl || null,
        access_mode: accessMode,
        guest_access: guestAccess,
        template,
        cepage_name: template === 'cepage' ? (cepageName || null) : null,
        cepage_info_url: template === 'cepage' ? (cepageInfoUrl || null) : null,
      }).eq('id', editingProject.id)
    } else {
      const { data: newProject } = await supabase.from('projects').insert({
        name: projectName,
        description: projectDescription || null,
        slug,
        image_url: projectImageUrl || null,
        created_by: user.id,
        active: true,
        access_mode: accessMode,
        guest_access: guestAccess,
        template,
        cepage_name: template === 'cepage' ? (cepageName || null) : null,
        cepage_info_url: template === 'cepage' ? (cepageInfoUrl || null) : null,
      }).select().single()
      projectId = newProject?.id

      if (projectId) {
        const winesData = Array.from({ length: bottleCount }, (_, i) => ({
          project_id: projectId,
          bottle_number: i + 1,
          type: 'rouge' as const,
          revealed: false,
        }))
        await supabase.from('wines').insert(winesData)
      }
    }

    if (projectId) {
      await supabase.from('project_members').delete().eq('project_id', projectId)
      if (accessMode === 'restricted' && memberIds.length > 0) {
        await supabase.from('project_members').insert(
          memberIds.map(uid => ({ project_id: projectId!, user_id: uid }))
        )
      }
    }

    const { data: projs } = await supabase
      .from('projects').select('*').order('created_at', { ascending: false })
    const projectsWithStats = await Promise.all((projs ?? []).map(async p => {
      const { count: wineCount } = await supabase
        .from('wines').select('*', { count: 'exact', head: true }).eq('project_id', p.id)
      const { count: memberCount } = await supabase
        .from('project_members').select('*', { count: 'exact', head: true }).eq('project_id', p.id)
      return { ...p, wine_count: wineCount ?? 0, member_count: memberCount ?? 0 }
    }))
    setProjects(projectsWithStats)

    setSaving(false)
    setSuccess(true)
    setCreating(false)
    if (!editingProject) setEditingProject(null)
  }

  async function toggleArchive(project: ProjectWithStats) {
    const archived = !project.archived
    const { error } = await supabase.from('projects').update({ archived }).eq('id', project.id)
    if (error) { alert(`Erreur : ${error.message}`); return }
    setProjects(projects.map(p => p.id === project.id ? { ...p, archived } : p))
  }

  async function deleteProject(project: ProjectWithStats) {
    if (!confirm(`Supprimer "${project.name}" ? Cette action est irréversible et supprimera aussi tous les vins associés.`)) return

    await supabase.from('wines').delete().eq('project_id', project.id)
    await supabase.from('project_members').delete().eq('project_id', project.id)
    await supabase.from('projects').delete().eq('id', project.id)

    setProjects(projects.filter(p => p.id !== project.id))
    setEditingProject(null)
    setCreating(false)
  }

  function toggleMember(userId: string) {
    if (memberIds.includes(userId))
      setMemberIds(memberIds.filter(id => id !== userId))
    else
      setMemberIds([...memberIds, userId])
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ color: '#888', fontSize: '14px' }}>Chargement...</div>
    </div>
  )

  const accent = '#8d323b'
  const showForm = creating || editingProject !== null

  function renderProjectCard(project: ProjectWithStats) {
    return (
      <div key={project.id}
        onClick={() => openEdit(project)}
        style={{
          background: '#fff',
          border: editingProject?.id === project.id ? `2px solid ${accent}` : '0.5px solid #e0e0e0',
          borderRadius: '12px', padding: '14px 16px',
          cursor: 'pointer',
        }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {(project as any).image_url ? (
            <img src={(project as any).image_url} alt={project.name}
              style={{ width: '44px', height: '44px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
          ) : (
            <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: '#f5ede8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', flexShrink: 0 }}>
              🍾
            </div>
          )}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '14px', fontWeight: '500', color: '#1a1a1a', marginBottom: '3px' }}>{project.name}</div>
            <div style={{ fontSize: '12px', color: '#888' }}>{project.description ?? 'Pas de description'}</div>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <span style={{ fontSize: '11px', background: '#f5ede8', color: accent, padding: '2px 8px', borderRadius: '6px' }}>
              🍾 {project.wine_count}
            </span>
            {(project as any).access_mode === 'link' ? (
              <span style={{ fontSize: '11px', background: '#faeeda', color: '#633806', padding: '2px 8px', borderRadius: '6px' }}>🔗 Par lien</span>
            ) : (project as any).access_mode === 'restricted' ? (
              <span style={{ fontSize: '11px', background: '#edeaf8', color: '#3C3489', padding: '2px 8px', borderRadius: '6px' }}>👥 {project.member_count}</span>
            ) : (
              <span style={{ fontSize: '11px', background: '#e8f0e8', color: '#27500A', padding: '2px 8px', borderRadius: '6px' }}>🌍 Public</span>
            )}
          </div>
        </div>
        <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between' }}>
          <button onClick={e => { e.stopPropagation(); router.push('/app/admin/wines') }}
            style={{ fontSize: '11px', color: accent, background: 'none', border: 'none', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>
            Gérer les vins →
          </button>
          <button onClick={e => { e.stopPropagation(); toggleArchive(project) }}
            style={{ fontSize: '11px', color: '#888', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            {project.archived ? '↩ Désarchiver' : '📦 Archiver'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#fdf8f5', fontFamily: 'system-ui, sans-serif' }}>

      <div style={{ background: '#fff', borderBottom: '0.5px solid #e0e0e0', padding: '0 1.5rem' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', alignItems: 'center', height: '56px', gap: '12px' }}>
          <button onClick={() => router.push('/app/dashboard')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888', fontSize: '20px', padding: 0 }}>‹</button>
          <span style={{ fontWeight: '500', fontSize: '16px', color: '#1a1a1a', flex: 1 }}>Gestion des projets</span>
          <span style={{ fontSize: '11px', background: '#faeeda', color: '#633806', padding: '3px 10px', borderRadius: '10px', fontWeight: '500' }}>Admin</span>
        </div>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '1.5rem' }}>
        <AdminNav active="/app/admin/projects" />
      </div>
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '0 1.5rem 1.5rem', display: 'grid', gridTemplateColumns: showForm ? '1fr 1.5fr' : '1fr', gap: '1.5rem' }}>

        {/* Liste des projets */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ fontSize: '13px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em' }}>
              {projects.filter(p => !p.archived).length} projet{projects.filter(p => !p.archived).length > 1 ? 's' : ''}
            </div>
            <button onClick={startCreate}
              style={{ padding: '7px 14px', background: accent, color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '500', cursor: 'pointer' }}>
              + Nouveau projet
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {projects.filter(p => !p.archived).map(renderProjectCard)}
          </div>

          {/* Projets archivés : masqués de l'accueil, URL toujours active */}
          {projects.some(p => p.archived) && (
            <div style={{ marginTop: '1.25rem' }}>
              <button onClick={() => setShowArchived(!showArchived)}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: '13px', fontWeight: '500', color: '#888', textTransform: 'uppercase', letterSpacing: '.05em' }}>
                {showArchived ? '▾' : '▸'} 📦 {projects.filter(p => p.archived).length} archivé{projects.filter(p => p.archived).length > 1 ? 's' : ''}
              </button>
              {showArchived && (
                <>
                  <div style={{ fontSize: '11px', color: '#aaa', margin: '6px 0 10px' }}>
                    Masqués de l'accueil — leur lien continue de fonctionner.
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', opacity: 0.7 }}>
                    {projects.filter(p => p.archived).map(renderProjectCard)}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Formulaire */}
        {showForm && (
          <div style={{ background: '#fff', border: '0.5px solid #e0e0e0', borderRadius: '16px', padding: '1.25rem' }}>
            <div style={{ fontSize: '15px', fontWeight: '500', color: '#1a1a1a', marginBottom: '1rem' }}>
              {creating ? '+ Nouveau projet' : `Modifier — ${editingProject?.name}`}
            </div>

            {success && (
              <div style={{ background: '#e8f0e8', color: '#27500A', borderRadius: '8px', padding: '10px 12px', fontSize: '13px', marginBottom: '1rem' }}>
                ✓ Sauvegardé !
              </div>
            )}

            {/* Tabs */}
            <div style={{ display: 'flex', border: '0.5px solid #e0e0e0', borderRadius: '8px', overflow: 'hidden', marginBottom: '1.25rem' }}>
              {(['info', 'vins', 'acces'] as const).map(s => (
                <button key={s} onClick={() => setActiveSection(s)}
                  style={{ flex: 1, padding: '8px', background: activeSection === s ? accent : 'transparent', color: activeSection === s ? '#fff' : '#888', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: '500' }}>
                  {s === 'info' ? 'Infos' : s === 'vins' ? 'Bouteilles' : 'Accès'}
                </button>
              ))}
            </div>

            {/* Section Infos */}
            {activeSection === 'info' && (
              <div>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '4px' }}>Nom du projet *</label>
                  <input value={projectName}
                    onChange={e => {
                      setProjectName(e.target.value)
                      if (!editingProject) setProjectSlug(generateSlug(e.target.value))
                    }}
                    placeholder="ex: Travelise Wine Experience 2026"
                    style={{ width: '100%', padding: '8px 10px', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
                </div>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '4px' }}>Description</label>
                  <textarea value={projectDescription} onChange={e => setProjectDescription(e.target.value)}
                    placeholder="ex: Coffret de 6 vins suisses à déguster à l'aveugle"
                    style={{ width: '100%', padding: '8px 10px', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', outline: 'none', resize: 'none', minHeight: '70px', fontFamily: 'system-ui', boxSizing: 'border-box' }} />
                </div>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '4px' }}>
                    Slug URL <span style={{ fontWeight: '400', color: '#aaa' }}>(généré automatiquement)</span>
                  </label>
                  <input value={projectSlug} onChange={e => setProjectSlug(e.target.value)}
                    placeholder="ex: swiss-wine-challenge-2026"
                    style={{ width: '100%', padding: '8px 10px', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box', fontFamily: 'monospace' }} />
                  <div style={{ fontSize: '11px', color: '#aaa', marginTop: '3px' }}>
                    URL : /app/project/{projectSlug || '...'}
                  </div>
                </div>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '8px' }}>Template de dégustation</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {([
                      { value: 'swiss_wine', emoji: '🇨🇭', label: 'Vin Suisse', desc: 'Toutes les régions suisses disponibles' },
                      { value: 'valais_wine', emoji: '🏔️', label: 'Vin du Valais', desc: 'Régions hors Valais grisées automatiquement' },
                      { value: 'cepage', emoji: '🍇', label: 'Dégustation Cépage', desc: 'Chaque joueur apporte un vin du même cépage' },
                    ] as const).map(({ value, emoji, label, desc }) => (
                      <div key={value} onClick={() => setTemplate(value)}
                        style={{ padding: '10px 12px', borderRadius: '8px', cursor: 'pointer', border: template === value ? `2px solid ${accent}` : '0.5px solid #e0e0e0', background: template === value ? '#fdf5f5' : '#fff' }}>
                        <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>{emoji} {label}</div>
                        <div style={{ fontSize: '12px', color: '#888', marginTop: '2px' }}>{desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {template === 'cepage' && (
                  <>
                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '4px' }}>Nom du cépage *</label>
                      <input value={cepageName} onChange={e => setCepageName(e.target.value)}
                        placeholder="ex: Pinot Noir, Chasselas, Merlot..."
                        style={{ width: '100%', padding: '8px 10px', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
                    </div>
                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '4px' }}>Lien info cépage <span style={{ fontWeight: '400', color: '#aaa' }}>(optionnel)</span></label>
                      <input value={cepageInfoUrl} onChange={e => setCepageInfoUrl(e.target.value)}
                        placeholder="https://fr.wikipedia.org/wiki/Pinot_noir"
                        style={{ width: '100%', padding: '8px 10px', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
                    </div>
                  </>
                )}

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '4px' }}>Image URL</label>
                  <input value={projectImageUrl} onChange={e => setProjectImageUrl(e.target.value)}
                    placeholder="https://cdn.shopify.com/..."
                    style={{ width: '100%', padding: '8px 10px', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
                  {projectImageUrl && (
                    <img src={projectImageUrl} alt="Aperçu"
                      style={{ maxHeight: '80px', marginTop: '8px', borderRadius: '8px', objectFit: 'contain' }} />
                  )}
                </div>
              </div>
            )}

            {/* Section Bouteilles */}
            {activeSection === 'vins' && (
              <div>
                {creating ? (
                  <div>
                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '8px' }}>Nombre de bouteilles</label>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {[1, 2, 3, 4, 5, 6, 9, 12].map(n => (
                          <button key={n} onClick={() => setBottleCount(n)}
                            style={{ width: '44px', height: '44px', borderRadius: '8px', fontSize: '15px', fontWeight: '500', cursor: 'pointer', border: bottleCount === n ? 'none' : '0.5px solid #e0e0e0', background: bottleCount === n ? accent : '#fff', color: bottleCount === n ? '#fff' : '#666' }}>
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div style={{ background: '#f5f5f5', borderRadius: '8px', padding: '10px 12px', fontSize: '12px', color: '#888' }}>
                      💡 {bottleCount} bouteilles seront créées automatiquement.
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontSize: '13px', color: '#888', marginBottom: '12px' }}>
                      Ce projet contient <strong>{editingProject?.wine_count}</strong> bouteille{(editingProject?.wine_count ?? 0) > 1 ? 's' : ''}.
                    </div>
                    <button onClick={() => router.push('/app/admin/wines')}
                      style={{ width: '100%', padding: '10px', background: '#f5f5f5', border: '0.5px solid #e0e0e0', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', color: '#1a1a1a' }}>
                      Configurer les vins →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Section Accès */}
            {activeSection === 'acces' && (
              <div>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '8px' }}>Visibilité</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div onClick={() => setAccessMode('public')}
                      style={{ padding: '10px 12px', borderRadius: '8px', cursor: 'pointer', border: accessMode === 'public' ? `2px solid ${accent}` : '0.5px solid #e0e0e0', background: accessMode === 'public' ? '#fdf5f5' : '#fff' }}>
                      <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>🌍 Public</div>
                      <div style={{ fontSize: '12px', color: '#888', marginTop: '2px' }}>Visible dans le dashboard pour tous les utilisateurs</div>
                    </div>
                    <div onClick={() => setAccessMode('link')}
                      style={{ padding: '10px 12px', borderRadius: '8px', cursor: 'pointer', border: accessMode === 'link' ? `2px solid ${accent}` : '0.5px solid #e0e0e0', background: accessMode === 'link' ? '#fdf5f5' : '#fff' }}>
                      <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>🔗 Par lien</div>
                      <div style={{ fontSize: '12px', color: '#888', marginTop: '2px' }}>Non listé — accessible uniquement via le lien direct (idéal pour QR codes)</div>
                    </div>
                    <div onClick={() => setAccessMode('restricted')}
                      style={{ padding: '10px 12px', borderRadius: '8px', cursor: 'pointer', border: accessMode === 'restricted' ? `2px solid ${accent}` : '0.5px solid #e0e0e0', background: accessMode === 'restricted' ? '#fdf5f5' : '#fff' }}>
                      <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>🔒 Restreint</div>
                      <div style={{ fontSize: '12px', color: '#888', marginTop: '2px' }}>Uniquement les utilisateurs sélectionnés ci-dessous</div>
                    </div>
                  </div>
                </div>

                {/* Toggle accès invités */}
                <div style={{ marginTop: '12px', padding: '12px 14px', border: '0.5px solid #e0e0e0', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>👤 Accès invités</div>
                    <div style={{ fontSize: '12px', color: '#888', marginTop: '2px' }}>Les joueurs peuvent rejoindre sans créer de compte</div>
                  </div>
                  <div onClick={() => setGuestAccess(v => !v)}
                    style={{ width: '44px', height: '24px', borderRadius: '12px', background: guestAccess ? accent : '#ddd', position: 'relative', cursor: 'pointer', transition: 'background .2s', flexShrink: 0 }}>
                    <div style={{ width: '20px', height: '20px', borderRadius: '50%', background: '#fff', position: 'absolute', top: '2px', left: guestAccess ? '22px' : '2px', transition: 'left .2s' }} />
                  </div>
                </div>

                {(accessMode === 'link' || accessMode === 'restricted') && editingProject && (
                  <div style={{ background: '#f5f5f5', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px' }}>
                    <div style={{ fontSize: '12px', color: '#888', marginBottom: '6px' }}>🔗 Lien direct du projet</div>
                    <div style={{ fontSize: '11px', color: accent, fontFamily: 'monospace', wordBreak: 'break-all', marginBottom: '8px' }}>
                      {typeof window !== 'undefined' ? `${window.location.origin}/app/start/${editingProject.slug}` : `/app/start/${editingProject.slug}`}
                    </div>
                    <button onClick={() => navigator.clipboard.writeText(
                      `${window.location.origin}/app/start/${editingProject.slug}`
                    )}
                      style={{ fontSize: '12px', padding: '5px 10px', border: '0.5px solid #e0e0e0', borderRadius: '6px', background: '#fff', cursor: 'pointer', color: '#444' }}>
                      📋 Copier le lien
                    </button>
                  </div>
                )}

                {accessMode === 'restricted' && (
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '500', color: '#666', display: 'block', marginBottom: '8px' }}>
                      Utilisateurs autorisés <span style={{ fontWeight: '400', color: '#aaa' }}>({memberIds.length} sélectionnés)</span>
                    </label>
                    <div style={{ maxHeight: '200px', overflowY: 'auto', border: '0.5px solid #e0e0e0', borderRadius: '8px' }}>
                      {users.filter(u => u.role !== 'admin').map(user => (
                        <div key={user.id}
                          onClick={() => toggleMember(user.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderBottom: '0.5px solid #f0f0f0', cursor: 'pointer', background: memberIds.includes(user.id) ? '#fdf5f5' : '#fff' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#f5ede8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '500', color: accent, flexShrink: 0 }}>
                            {(user.display_name ?? user.email)[0].toUpperCase()}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '13px', fontWeight: '500', color: '#1a1a1a' }}>{user.display_name ?? '—'}</div>
                            <div style={{ fontSize: '11px', color: '#888' }}>{user.email}</div>
                          </div>
                          <div style={{ width: '18px', height: '18px', borderRadius: '4px', border: memberIds.includes(user.id) ? 'none' : '1.5px solid #ddd', background: memberIds.includes(user.id) ? accent : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {memberIds.includes(user.id) && <span style={{ color: '#fff', fontSize: '11px' }}>✓</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bouton supprimer */}
            {editingProject && (
              <div style={{ marginTop: '1rem' }}>
                <button onClick={() => deleteProject(editingProject)}
                  style={{ width: '100%', padding: '10px', border: '0.5px solid #fca5a5', borderRadius: '8px', background: '#fff', color: '#dc2626', fontSize: '13px', cursor: 'pointer' }}>
                  🗑 Supprimer ce projet
                </button>
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <button onClick={() => { setCreating(false); setEditingProject(null) }}
                style={{ flex: 1, padding: '10px', border: '0.5px solid #e0e0e0', borderRadius: '8px', background: '#fff', color: '#888', fontSize: '13px', cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={saveProject} disabled={saving || !projectName.trim()}
                style={{ flex: 2, padding: '10px', border: 'none', borderRadius: '8px', background: saving || !projectName.trim() ? '#c0a0a0' : accent, color: '#fff', fontSize: '13px', fontWeight: '500', cursor: saving || !projectName.trim() ? 'default' : 'pointer' }}>
                {saving ? 'Sauvegarde...' : creating ? 'Créer le projet' : 'Sauvegarder'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}