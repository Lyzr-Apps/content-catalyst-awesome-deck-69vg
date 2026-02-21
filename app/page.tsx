'use client'

import React, { useState, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import {
  FiHome, FiFileText, FiClock, FiSettings, FiSearch,
  FiTrendingUp, FiTarget, FiTag, FiSend, FiCopy, FiSave,
  FiEdit2, FiRefreshCw, FiChevronLeft, FiMenu, FiCheckCircle,
  FiAlertCircle, FiLoader, FiMail, FiBookOpen, FiX, FiPlus,
  FiChevronRight, FiExternalLink, FiBarChart2, FiHash,
  FiArrowRight, FiEye, FiTrash2, FiZap
} from 'react-icons/fi'

// ─────────────────────────────────────────────────────────
// Agent IDs
// ─────────────────────────────────────────────────────────
const AGENT_IDS = {
  contentStrategyManager: '69998a162654671e44099325',
  socialContentGenerator: '69998a3d12d8a7706134fee4',
  notionPublisher: '69998a592654671e44099329',
  gmailDistribution: '69998a5a07c56565c384ba02',
} as const

// ─────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────
interface TrendingTopic {
  topic: string
  relevance_score: number
  description: string
  source: string
}

interface ContentGap {
  gap: string
  opportunity: string
  competition_level: string
}

interface KeywordInfo {
  keyword: string
  search_volume: string
  difficulty: string
  intent: string
  density_target?: string
}

interface TechnicalSEO {
  meta_title: string
  meta_description: string
  url_slug: string
  schema_markup: string
  internal_links: string[]
}

interface BlogSection {
  heading: string
  content: string
}

interface BlogDraft {
  title: string
  meta_description: string
  introduction: string
  sections: BlogSection[]
  conclusion: string
  word_count: number
}

interface Headline {
  headline: string
  ctr_score: number
  reasoning: string
  emotional_trigger: string
}

interface PlacementStrategy {
  title: string
  headings: string
  introduction: string
  body: string
  conclusion: string
}

interface ContentStrategyData {
  content_brief_summary: string
  trending_topics: TrendingTopic[]
  content_gaps: ContentGap[]
  primary_keyword: KeywordInfo
  secondary_keywords: KeywordInfo[]
  technical_seo: TechnicalSEO
  blog_draft: BlogDraft
  headlines: Headline[]
  placement_strategy: PlacementStrategy
}

interface SocialPost {
  text: string
  hashtags: string[]
  cta: string
  visual_prompt: string
}

interface SocialContentData {
  facebook_post: SocialPost
  threads_post: SocialPost
}

interface ArtifactFile {
  file_url: string
  name?: string
  format_type?: string
}

interface HistoryEntry {
  id: string
  topic: string
  title: string
  date: string
  status: 'Draft' | 'Published' | 'Distributed'
  keywordCount: number
  hasSocial: boolean
  data: ContentStrategyData
  socialData?: SocialContentData
  socialImages?: ArtifactFile[]
}

type Screen = 'dashboard' | 'content-brief' | 'social-preview' | 'history' | 'settings'
type Tab = 'blog' | 'seo' | 'trends'

// ─────────────────────────────────────────────────────────
// Robust JSON parser for agent responses
// ─────────────────────────────────────────────────────────
function parseAgentResponse<T>(result: AIAgentResponse): T | null {
  if (!result || !result.success) return null

  let data: any = result.response?.result

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      const jsonMatch = data.match(/```(?:json)?\s*([\s\S]*?)```/)
      if (jsonMatch) {
        try { data = JSON.parse(jsonMatch[1]) } catch { /* ignore */ }
      }
    }
  }

  if (data?.response?.result && typeof data.response.result === 'object') {
    data = data.response.result
  }

  if (data?.result && typeof data.result === 'object' && !data.blog_draft && !data.facebook_post) {
    data = data.result
  }

  return data as T
}

// ─────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────
export default function ContentFlowPro() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Input form
  const [topic, setTopic] = useState('')
  const [keywords, setKeywords] = useState('')
  const [keywordTags, setKeywordTags] = useState<string[]>([])
  const [audience, setAudience] = useState('General')

  // Content strategy data
  const [contentStrategy, setContentStrategy] = useState<ContentStrategyData | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('blog')
  const [selectedHeadline, setSelectedHeadline] = useState(0)
  const [editableDraft, setEditableDraft] = useState('')

  // Social content data
  const [socialContent, setSocialContent] = useState<SocialContentData | null>(null)
  const [socialImages, setSocialImages] = useState<ArtifactFile[]>([])
  const [editableFbPost, setEditableFbPost] = useState('')
  const [editableThreadsPost, setEditableThreadsPost] = useState('')

  // History
  const [contentHistory, setContentHistory] = useState<HistoryEntry[]>([])
  const [historySearch, setHistorySearch] = useState('')
  const [historyFilter, setHistoryFilter] = useState('All')
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<HistoryEntry | null>(null)

  // Loading states
  const [strategyLoading, setStrategyLoading] = useState(false)
  const [socialLoading, setSocialLoading] = useState(false)
  const [notionLoading, setNotionLoading] = useState(false)
  const [gmailLoading, setGmailLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState('')

  // Status messages
  const [statusMessage, setStatusMessage] = useState('')
  const [statusType, setStatusType] = useState<'success' | 'error' | ''>('')

  // Modals
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [emailRecipient, setEmailRecipient] = useState('')
  const [emailSubject, setEmailSubject] = useState('')
  const [emailMessage, setEmailMessage] = useState('')
  const [showNotionModal, setShowNotionModal] = useState(false)

  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // ─────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────
  const showStatus = useCallback((msg: string, type: 'success' | 'error') => {
    setStatusMessage(msg)
    setStatusType(type)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setStatusMessage('')
      setStatusType('')
    }, 5000)
  }, [])

  const addKeywordTag = useCallback(() => {
    if (keywords.trim()) {
      const newTags = keywords.split(',').map(k => k.trim()).filter(k => k && !keywordTags.includes(k))
      setKeywordTags(prev => [...prev, ...newTags])
      setKeywords('')
    }
  }, [keywords, keywordTags])

  const removeKeywordTag = useCallback((tag: string) => {
    setKeywordTags(prev => prev.filter(t => t !== tag))
  }, [])

  const buildBlogText = (draft: BlogDraft): string => {
    let text = `# ${draft.title}\n\n${draft.introduction}\n\n`
    if (Array.isArray(draft.sections)) {
      draft.sections.forEach(s => {
        text += `## ${s.heading}\n\n${s.content}\n\n`
      })
    }
    text += `## Conclusion\n\n${draft.conclusion}`
    return text
  }

  // ─────────────────────────────────────────────────────────
  // Agent Calls
  // ─────────────────────────────────────────────────────────
  const handleGenerateStrategy = async () => {
    if (!topic.trim()) {
      showStatus('Please enter a topic or niche to generate a content strategy.', 'error')
      return
    }

    setStrategyLoading(true)
    setContentStrategy(null)
    setSocialContent(null)
    setSocialImages([])
    setLoadingStep('Researching trends...')

    const message = `Generate a comprehensive content strategy for the following topic:

Topic/Niche: ${topic}
${keywordTags.length > 0 ? `Focus Keywords: ${keywordTags.join(', ')}` : ''}
Target Audience: ${audience}

Please research current trends, identify optimal keywords with SEO recommendations, and generate a complete blog draft with headline variations.`

    try {
      setTimeout(() => setLoadingStep('Analyzing keywords and SEO...'), 8000)
      setTimeout(() => setLoadingStep('Drafting blog content...'), 18000)
      setTimeout(() => setLoadingStep('Optimizing headlines...'), 28000)
      setTimeout(() => setLoadingStep('Aggregating content brief...'), 38000)

      const result = await callAIAgent(message, AGENT_IDS.contentStrategyManager)
      const data = parseAgentResponse<ContentStrategyData>(result)

      if (data && data.blog_draft) {
        setContentStrategy(data)
        setEditableDraft(buildBlogText(data.blog_draft))
        setSelectedHeadline(0)
        setActiveScreen('content-brief')
        setActiveTab('blog')

        const entry: HistoryEntry = {
          id: Date.now().toString(),
          topic,
          title: data.blog_draft.title || topic,
          date: new Date().toISOString().split('T')[0],
          status: 'Draft',
          keywordCount: (Array.isArray(data.secondary_keywords) ? data.secondary_keywords.length : 0) + 1,
          hasSocial: false,
          data,
        }
        setContentHistory(prev => [entry, ...prev])
        showStatus('Content strategy generated successfully.', 'success')
      } else {
        showStatus('Failed to parse content strategy response. Please try again.', 'error')
      }
    } catch {
      showStatus('Error generating content strategy. Please try again.', 'error')
    } finally {
      setStrategyLoading(false)
      setLoadingStep('')
    }
  }

  const handleGenerateSocial = async () => {
    if (!contentStrategy?.blog_draft) return

    setSocialLoading(true)
    setLoadingStep('Generating social content and visuals...')

    const selectedHL = Array.isArray(contentStrategy.headlines) && contentStrategy.headlines[selectedHeadline]
      ? contentStrategy.headlines[selectedHeadline].headline
      : contentStrategy.blog_draft.title

    const message = `Generate social media content for both Facebook and Threads based on this finalized blog post:

Blog Title: ${selectedHL}
Blog Content: ${editableDraft}

Create a long-form Facebook post (300-500 words) and a long-form Threads post (200-300 words), each with hashtags, CTA, and a detailed visual prompt for AI image generation.`

    try {
      const result = await callAIAgent(message, AGENT_IDS.socialContentGenerator)
      const data = parseAgentResponse<SocialContentData>(result)

      if (data) {
        setSocialContent(data)
        setEditableFbPost(data.facebook_post?.text || '')
        setEditableThreadsPost(data.threads_post?.text || '')

        const images: ArtifactFile[] = []
        if (result.module_outputs?.artifact_files && Array.isArray(result.module_outputs.artifact_files)) {
          images.push(...result.module_outputs.artifact_files)
        }
        setSocialImages(images)

        setContentHistory(prev => prev.map((e, i) => i === 0 ? {
          ...e, hasSocial: true, socialData: data, socialImages: images
        } : e))

        setActiveScreen('social-preview')
        showStatus('Social content and visuals generated successfully.', 'success')
      } else {
        showStatus('Failed to parse social content response.', 'error')
      }
    } catch {
      showStatus('Error generating social content.', 'error')
    } finally {
      setSocialLoading(false)
      setLoadingStep('')
    }
  }

  const handleSaveToNotion = async () => {
    if (!contentStrategy) return

    setNotionLoading(true)
    const selectedHL = Array.isArray(contentStrategy.headlines) && contentStrategy.headlines[selectedHeadline]
      ? contentStrategy.headlines[selectedHeadline].headline
      : contentStrategy.blog_draft?.title || topic

    const message = `Please create a Notion page with the following content package:

Blog Title: ${selectedHL}

Blog Draft:
${editableDraft}

SEO Keywords:
Primary: ${contentStrategy.primary_keyword?.keyword || 'N/A'} (Volume: ${contentStrategy.primary_keyword?.search_volume || 'N/A'})
Secondary: ${Array.isArray(contentStrategy.secondary_keywords) ? contentStrategy.secondary_keywords.map(k => k.keyword).join(', ') : 'N/A'}

Meta Description: ${contentStrategy.technical_seo?.meta_description || contentStrategy.blog_draft?.meta_description || ''}

Technical SEO:
- URL Slug: ${contentStrategy.technical_seo?.url_slug || ''}
- Schema Markup: ${contentStrategy.technical_seo?.schema_markup || ''}

${socialContent ? `Social Content - Facebook: ${editableFbPost}

Social Content - Threads: ${editableThreadsPost}

Visual Prompts:
Facebook: ${socialContent.facebook_post?.visual_prompt || ''}
Threads: ${socialContent.threads_post?.visual_prompt || ''}` : ''}`

    try {
      const result = await callAIAgent(message, AGENT_IDS.notionPublisher)
      if (result.success) {
        const data = parseAgentResponse<{ status: string; notion_page_url: string; message: string }>(result)
        setContentHistory(prev => prev.map((e, i) => i === 0 ? { ...e, status: 'Published' as const } : e))
        showStatus(data?.message || 'Content saved to Notion successfully.', 'success')
      } else {
        showStatus(result.error || 'Failed to save to Notion.', 'error')
      }
    } catch {
      showStatus('Error saving to Notion.', 'error')
    } finally {
      setNotionLoading(false)
      setShowNotionModal(false)
    }
  }

  const handleSendEmail = async () => {
    if (!emailRecipient.trim()) {
      showStatus('Please enter a recipient email address.', 'error')
      return
    }
    if (!contentStrategy) return

    setGmailLoading(true)
    const selectedHL = Array.isArray(contentStrategy.headlines) && contentStrategy.headlines[selectedHeadline]
      ? contentStrategy.headlines[selectedHeadline].headline
      : contentStrategy.blog_draft?.title || topic

    const subject = emailSubject || `Content Brief: ${selectedHL}`
    const body = `${emailMessage ? emailMessage + '\n\n---\n\n' : ''}Content Brief Summary:
${contentStrategy.content_brief_summary || ''}

Blog Title: ${selectedHL}
Primary Keyword: ${contentStrategy.primary_keyword?.keyword || 'N/A'}
Word Count: ${contentStrategy.blog_draft?.word_count || 'N/A'}

Key SEO Recommendations:
${Array.isArray(contentStrategy.secondary_keywords) ? contentStrategy.secondary_keywords.map(k => `- ${k.keyword} (${k.density_target})`).join('\n') : 'N/A'}

${socialContent ? `Social content has been generated for Facebook and Threads.` : 'Social content pending generation.'}`

    const message = `Please send an email with the following details:

To: ${emailRecipient}
Subject: ${subject}
Body: ${body}`

    try {
      const result = await callAIAgent(message, AGENT_IDS.gmailDistribution)
      if (result.success) {
        setContentHistory(prev => prev.map((e, i) => i === 0 ? { ...e, status: 'Distributed' as const } : e))
        showStatus('Email sent successfully.', 'success')
        setShowEmailModal(false)
        setEmailRecipient('')
        setEmailSubject('')
        setEmailMessage('')
      } else {
        showStatus(result.error || 'Failed to send email.', 'error')
      }
    } catch {
      showStatus('Error sending email.', 'error')
    } finally {
      setGmailLoading(false)
    }
  }

  const handleCopyToClipboard = useCallback((text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      showStatus('Copied to clipboard.', 'success')
    }).catch(() => {
      showStatus('Failed to copy to clipboard.', 'error')
    })
  }, [showStatus])

  // ─────────────────────────────────────────────────────────
  // Sidebar Navigation
  // ─────────────────────────────────────────────────────────
  const navItems = [
    { id: 'dashboard' as Screen, label: 'Dashboard', icon: FiHome },
    { id: 'content-brief' as Screen, label: 'Content Strategy', icon: FiFileText },
    { id: 'history' as Screen, label: 'Content History', icon: FiClock },
    { id: 'settings' as Screen, label: 'Settings', icon: FiSettings },
  ]

  // ─────────────────────────────────────────────────────────
  // Filtered History
  // ─────────────────────────────────────────────────────────
  const filteredHistory = contentHistory.filter(entry => {
    const matchesSearch = !historySearch || entry.title.toLowerCase().includes(historySearch.toLowerCase()) || entry.topic.toLowerCase().includes(historySearch.toLowerCase())
    const matchesFilter = historyFilter === 'All' || entry.status === historyFilter
    return matchesSearch && matchesFilter
  })

  // ─────────────────────────────────────────────────────────
  // Status Badge component
  // ─────────────────────────────────────────────────────────
  const StatusBadge = ({ status }: { status: string }) => {
    const colors: Record<string, string> = {
      Draft: 'bg-muted text-muted-foreground',
      Published: 'bg-blue-50 text-blue-700 border-blue-200',
      Distributed: 'bg-green-50 text-green-700 border-green-200',
    }
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium border ${colors[status] || 'bg-muted text-muted-foreground'}`}>
        {status}
      </span>
    )
  }

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden" style={{ letterSpacing: '-0.02em', lineHeight: '1.7' }}>
      {/* ── Sidebar ─────────────────────────────────── */}
      <aside className={`${sidebarCollapsed ? 'w-16' : 'w-64'} bg-sidebar-background border-r border-sidebar-border flex flex-col transition-all duration-200 flex-shrink-0`}>
        {/* Brand */}
        <div className="p-4 border-b border-sidebar-border flex items-center justify-between">
          {!sidebarCollapsed && (
            <div>
              <h1 className="font-serif text-lg font-bold tracking-tight text-sidebar-foreground">ContentFlow</h1>
              <p className="text-xs text-muted-foreground font-sans">Pro</p>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 hover:bg-sidebar-accent text-sidebar-foreground"
          >
            {sidebarCollapsed ? <FiMenu size={18} /> : <FiChevronLeft size={18} />}
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 p-2 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon
            const isActive = activeScreen === item.id || (item.id === 'content-brief' && activeScreen === 'social-preview')
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'content-brief' && !contentStrategy) {
                    setActiveScreen('dashboard')
                  } else {
                    setActiveScreen(item.id)
                  }
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-sans transition-colors ${
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-foreground font-medium'
                    : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
                }`}
              >
                <Icon size={18} />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            )
          })}
        </nav>

        {/* Footer */}
        {!sidebarCollapsed && (
          <div className="p-4 border-t border-sidebar-border">
            <p className="text-xs text-muted-foreground font-sans">ContentFlow Pro v1.0</p>
          </div>
        )}
      </aside>

      {/* ── Main Content ────────────────────────────── */}
      <main className="flex-1 overflow-y-auto">
        {/* Global Status Banner */}
        {statusMessage && (
          <div className={`px-6 py-3 border-b flex items-center gap-2 text-sm font-sans ${
            statusType === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}>
            {statusType === 'success' ? <FiCheckCircle size={16} /> : <FiAlertCircle size={16} />}
            <span>{statusMessage}</span>
            <button onClick={() => { setStatusMessage(''); setStatusType('') }} className="ml-auto">
              <FiX size={14} />
            </button>
          </div>
        )}

        {/* ── DASHBOARD ──────────────────────────────── */}
        {activeScreen === 'dashboard' && (
          <div className="p-8 max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-8">
              <h2 className="font-serif text-3xl font-bold tracking-tight">Content Strategy Dashboard</h2>
              <p className="text-muted-foreground font-sans mt-1">Research trends, optimize keywords, and generate publish-ready content.</p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              {[
                { label: 'Total Posts', value: contentHistory.length, icon: FiFileText },
                { label: 'Avg Keywords', value: contentHistory.length > 0 ? Math.round(contentHistory.reduce((a, b) => a + b.keywordCount, 0) / contentHistory.length) : 0, icon: FiHash },
                { label: 'This Month', value: contentHistory.filter(e => e.date.startsWith(new Date().toISOString().slice(0, 7))).length, icon: FiBarChart2 },
              ].map(stat => (
                <div key={stat.label} className="bg-card border border-border p-5 flex items-center gap-4">
                  <div className="p-2.5 bg-secondary">
                    <stat.icon size={20} className="text-foreground" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold font-serif tracking-tight">{stat.value}</p>
                    <p className="text-xs text-muted-foreground font-sans">{stat.label}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-5 gap-8">
              {/* Input Form — 3 cols */}
              <div className="col-span-3">
                <div className="bg-card border border-border p-6">
                  <h3 className="font-serif text-xl font-bold mb-6 tracking-tight">New Content Strategy</h3>

                  {/* Topic */}
                  <div className="mb-5">
                    <label className="block text-sm font-medium font-sans text-foreground mb-1.5">Topic / Niche</label>
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g., AI prompt engineering for beginners"
                      className="w-full px-4 py-2.5 border border-input bg-background text-foreground placeholder:text-muted-foreground font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  {/* Keywords */}
                  <div className="mb-5">
                    <label className="block text-sm font-medium font-sans text-foreground mb-1.5">Focus Keywords (optional)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={keywords}
                        onChange={(e) => setKeywords(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addKeywordTag())}
                        placeholder="Enter keywords, comma-separated"
                        className="flex-1 px-4 py-2.5 border border-input bg-background text-foreground placeholder:text-muted-foreground font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <button
                        onClick={addKeywordTag}
                        className="px-3 py-2.5 bg-secondary text-secondary-foreground border border-border hover:bg-muted transition-colors"
                      >
                        <FiPlus size={16} />
                      </button>
                    </div>
                    {keywordTags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {keywordTags.map(tag => (
                          <span key={tag} className="inline-flex items-center gap-1 px-2.5 py-1 bg-secondary text-secondary-foreground text-xs font-sans border border-border">
                            <FiTag size={10} />
                            {tag}
                            <button onClick={() => removeKeywordTag(tag)} className="ml-0.5 hover:text-destructive">
                              <FiX size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Audience */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium font-sans text-foreground mb-1.5">Target Audience</label>
                    <select
                      value={audience}
                      onChange={(e) => setAudience(e.target.value)}
                      className="w-full px-4 py-2.5 border border-input bg-background text-foreground font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      {['General', 'Beginners', 'Professionals', 'Enterprise', 'Developers'].map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>

                  {/* Generate Button */}
                  <button
                    onClick={handleGenerateStrategy}
                    disabled={strategyLoading || !topic.trim()}
                    className="w-full py-3 bg-primary text-primary-foreground font-sans font-medium text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-opacity"
                  >
                    {strategyLoading ? (
                      <>
                        <FiLoader size={16} className="animate-spin" />
                        {loadingStep}
                      </>
                    ) : (
                      <>
                        <FiZap size={16} />
                        Generate Content Strategy
                      </>
                    )}
                  </button>

                  {/* Loading skeleton */}
                  {strategyLoading && (
                    <div className="mt-6 space-y-3">
                      <div className="flex items-center gap-3 text-sm text-muted-foreground font-sans">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-accent rounded-full animate-pulse" />
                          <span className="w-2 h-2 bg-accent rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                          <span className="w-2 h-2 bg-accent rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                        </div>
                        <span>{loadingStep}</span>
                      </div>
                      {['Trend Research Agent', 'Keyword & SEO Agent', 'Blog Draft & Headline Agent'].map(agent => (
                        <div key={agent} className="h-10 bg-muted animate-pulse flex items-center px-4">
                          <span className="text-xs text-muted-foreground font-sans">{agent}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Content — 2 cols */}
              <div className="col-span-2">
                <div className="bg-card border border-border p-6">
                  <h3 className="font-serif text-xl font-bold mb-4 tracking-tight">Recent Content</h3>
                  {contentHistory.length === 0 ? (
                    <div className="py-12 text-center">
                      <FiFileText size={32} className="mx-auto text-muted-foreground mb-3" />
                      <p className="text-muted-foreground font-sans text-sm">Enter a topic to generate your first content strategy.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {contentHistory.slice(0, 5).map(entry => (
                        <button
                          key={entry.id}
                          onClick={() => {
                            setContentStrategy(entry.data)
                            setEditableDraft(buildBlogText(entry.data.blog_draft))
                            if (entry.socialData) {
                              setSocialContent(entry.socialData)
                              setEditableFbPost(entry.socialData.facebook_post?.text || '')
                              setEditableThreadsPost(entry.socialData.threads_post?.text || '')
                            }
                            if (entry.socialImages) setSocialImages(entry.socialImages)
                            setActiveScreen('content-brief')
                          }}
                          className="w-full text-left p-3 border border-border hover:bg-muted transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="font-sans text-sm font-medium truncate">{entry.title}</p>
                              <p className="text-xs text-muted-foreground font-sans mt-0.5">{entry.date} &middot; {entry.keywordCount} keywords</p>
                            </div>
                            <StatusBadge status={entry.status} />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── CONTENT BRIEF & REVIEW ─────────────────── */}
        {activeScreen === 'content-brief' && contentStrategy && (
          <div className="p-8 max-w-7xl mx-auto">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground font-sans mb-6">
              <button onClick={() => setActiveScreen('dashboard')} className="hover:text-foreground">Dashboard</button>
              <FiChevronRight size={14} />
              <span className="text-foreground">Content Brief</span>
            </div>

            {/* Summary */}
            {contentStrategy.content_brief_summary && (
              <div className="bg-card border border-border p-5 mb-6">
                <p className="font-sans text-sm text-foreground leading-relaxed">{contentStrategy.content_brief_summary}</p>
              </div>
            )}

            {/* Tabs */}
            <div className="border-b border-border mb-6">
              <div className="flex gap-0">
                {[
                  { id: 'blog' as Tab, label: 'Blog Draft & Headlines', icon: FiEdit2 },
                  { id: 'seo' as Tab, label: 'SEO & Keywords', icon: FiTarget },
                  { id: 'trends' as Tab, label: 'Trend Analysis', icon: FiTrendingUp },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-5 py-3 text-sm font-sans border-b-2 transition-colors ${
                      activeTab === tab.id
                        ? 'border-foreground text-foreground font-medium'
                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-muted'
                    }`}
                  >
                    <tab.icon size={15} />
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content: Blog Draft & Headlines */}
            {activeTab === 'blog' && (
              <div className="grid grid-cols-3 gap-6">
                {/* Blog Draft — 2 cols */}
                <div className="col-span-2 bg-card border border-border p-6">
                  <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Blog Draft</h3>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground font-sans">{contentStrategy.blog_draft?.word_count || 0} words</span>
                    <button
                      onClick={() => handleCopyToClipboard(editableDraft)}
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-sans"
                    >
                      <FiCopy size={12} /> Copy
                    </button>
                  </div>
                  <textarea
                    value={editableDraft}
                    onChange={(e) => setEditableDraft(e.target.value)}
                    className="w-full h-[500px] px-4 py-3 border border-input bg-background text-foreground font-sans text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                {/* Headlines — 1 col */}
                <div className="col-span-1 space-y-4">
                  <div className="bg-card border border-border p-5">
                    <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Headline Options</h3>
                    <div className="space-y-3">
                      {Array.isArray(contentStrategy.headlines) && contentStrategy.headlines.map((hl, idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelectedHeadline(idx)}
                          className={`w-full text-left p-3 border transition-colors ${
                            selectedHeadline === idx
                              ? 'border-foreground bg-secondary'
                              : 'border-border hover:bg-muted'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <p className="font-sans text-sm font-medium flex-1">{hl.headline}</p>
                            <span className={`inline-flex items-center justify-center w-10 h-6 text-xs font-bold ${
                              hl.ctr_score >= 80 ? 'bg-accent text-accent-foreground' :
                              hl.ctr_score >= 60 ? 'bg-yellow-100 text-yellow-800' :
                              'bg-muted text-muted-foreground'
                            }`}>
                              {hl.ctr_score}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground font-sans">{hl.emotional_trigger}</p>
                          {selectedHeadline === idx && (
                            <p className="text-xs text-muted-foreground font-sans mt-2 pt-2 border-t border-border">{hl.reasoning}</p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Meta Description */}
                  {contentStrategy.blog_draft?.meta_description && (
                    <div className="bg-card border border-border p-5">
                      <h4 className="font-serif text-sm font-bold mb-2 tracking-tight">Meta Description</h4>
                      <p className="text-xs text-muted-foreground font-sans leading-relaxed">{contentStrategy.blog_draft.meta_description}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab Content: SEO & Keywords */}
            {activeTab === 'seo' && (
              <div className="space-y-6">
                {/* Primary Keyword */}
                <div className="bg-card border border-border p-6">
                  <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Primary Keyword</h3>
                  <div className="grid grid-cols-4 gap-4">
                    {[
                      { label: 'Keyword', value: contentStrategy.primary_keyword?.keyword },
                      { label: 'Search Volume', value: contentStrategy.primary_keyword?.search_volume },
                      { label: 'Difficulty', value: contentStrategy.primary_keyword?.difficulty },
                      { label: 'Intent', value: contentStrategy.primary_keyword?.intent },
                    ].map(item => (
                      <div key={item.label} className="p-3 bg-secondary">
                        <p className="text-xs text-muted-foreground font-sans mb-1">{item.label}</p>
                        <p className="font-sans text-sm font-medium">{item.value || 'N/A'}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Secondary Keywords */}
                <div className="bg-card border border-border p-6">
                  <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Secondary Keywords</h3>
                  <div className="flex flex-wrap gap-2">
                    {Array.isArray(contentStrategy.secondary_keywords) && contentStrategy.secondary_keywords.map((kw, idx) => (
                      <div key={idx} className="inline-flex items-center gap-2 px-3 py-2 border border-border bg-background">
                        <FiTag size={12} className="text-muted-foreground" />
                        <span className="font-sans text-sm">{kw.keyword}</span>
                        <span className="text-xs text-accent font-medium">{kw.density_target}</span>
                        <span className="text-xs text-muted-foreground">({kw.intent})</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Placement Strategy */}
                {contentStrategy.placement_strategy && (
                  <div className="bg-card border border-border p-6">
                    <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Keyword Placement Strategy</h3>
                    <div className="grid grid-cols-5 gap-4">
                      {Object.entries(contentStrategy.placement_strategy).map(([key, value]) => (
                        <div key={key} className="p-3 border border-border">
                          <p className="text-xs text-muted-foreground font-sans capitalize mb-1">{key}</p>
                          <p className="font-sans text-xs">{value as string}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Technical SEO */}
                <div className="bg-card border border-border p-6">
                  <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Technical SEO</h3>
                  <div className="space-y-3">
                    {[
                      { label: 'Meta Title', value: contentStrategy.technical_seo?.meta_title, icon: FiFileText },
                      { label: 'Meta Description', value: contentStrategy.technical_seo?.meta_description, icon: FiEdit2 },
                      { label: 'URL Slug', value: contentStrategy.technical_seo?.url_slug, icon: FiExternalLink },
                      { label: 'Schema Markup', value: contentStrategy.technical_seo?.schema_markup, icon: FiHash },
                    ].map(item => (
                      <div key={item.label} className="flex items-start gap-3 p-3 bg-secondary">
                        <item.icon size={14} className="text-muted-foreground mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-muted-foreground font-sans">{item.label}</p>
                          <p className="font-sans text-sm mt-0.5">{item.value || 'N/A'}</p>
                        </div>
                        <button onClick={() => handleCopyToClipboard(item.value || '')} className="ml-auto text-muted-foreground hover:text-foreground flex-shrink-0">
                          <FiCopy size={12} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Internal Links */}
                  {Array.isArray(contentStrategy.technical_seo?.internal_links) && contentStrategy.technical_seo.internal_links.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs text-muted-foreground font-sans mb-2">Internal Link Suggestions</p>
                      <div className="space-y-1">
                        {contentStrategy.technical_seo.internal_links.map((link, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-xs font-sans text-foreground">
                            <FiArrowRight size={10} className="text-muted-foreground" />
                            {link}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Competitor Analysis */}
                {Array.isArray((contentStrategy as any).competitor_analysis) && (contentStrategy as any).competitor_analysis.length > 0 && (
                  <div className="bg-card border border-border p-6">
                    <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Competitor Analysis</h3>
                    <div className="grid grid-cols-3 gap-4">
                      {(contentStrategy as any).competitor_analysis.map((comp: any, idx: number) => (
                        <div key={idx} className="p-4 border border-border">
                          <p className="font-sans text-sm font-medium mb-2">{comp.competitor}</p>
                          <p className="text-xs text-muted-foreground font-sans mb-2">{comp.content_strength}</p>
                          <div className="flex flex-wrap gap-1">
                            {Array.isArray(comp.top_keywords) && comp.top_keywords.map((kw: string, ki: number) => (
                              <span key={ki} className="text-xs px-1.5 py-0.5 bg-muted text-muted-foreground">{kw}</span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab Content: Trends */}
            {activeTab === 'trends' && (
              <div className="space-y-6">
                {/* Trending Topics */}
                <div className="bg-card border border-border p-6">
                  <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Trending Topics</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {Array.isArray(contentStrategy.trending_topics) && contentStrategy.trending_topics.map((t, idx) => (
                      <div key={idx} className="p-4 border border-border">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h4 className="font-sans text-sm font-medium">{t.topic}</h4>
                          <span className={`inline-flex items-center px-2 py-0.5 text-xs font-bold ${
                            t.relevance_score >= 8 ? 'bg-accent text-accent-foreground' :
                            t.relevance_score >= 5 ? 'bg-yellow-100 text-yellow-800' :
                            'bg-muted text-muted-foreground'
                          }`}>
                            {t.relevance_score}/10
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground font-sans mb-2">{t.description}</p>
                        <p className="text-xs text-muted-foreground font-sans flex items-center gap-1">
                          <FiExternalLink size={10} /> {t.source}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Content Gaps */}
                <div className="bg-card border border-border p-6">
                  <h3 className="font-serif text-lg font-bold mb-4 tracking-tight">Content Gaps</h3>
                  <div className="space-y-3">
                    {Array.isArray(contentStrategy.content_gaps) && contentStrategy.content_gaps.map((gap, idx) => (
                      <div key={idx} className="p-4 border border-border flex items-start gap-4">
                        <div className="flex-1">
                          <p className="font-sans text-sm font-medium mb-1">{gap.gap}</p>
                          <p className="text-xs text-muted-foreground font-sans">{gap.opportunity}</p>
                        </div>
                        <span className={`inline-flex items-center px-2.5 py-1 text-xs font-medium border ${
                          gap.competition_level?.toLowerCase() === 'low'
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : gap.competition_level?.toLowerCase() === 'high'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-yellow-50 text-yellow-700 border-yellow-200'
                        }`}>
                          {gap.competition_level}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Action Bar */}
            <div className="mt-8 p-4 bg-card border border-border flex items-center gap-3">
              <button
                onClick={handleGenerateSocial}
                disabled={socialLoading}
                className="px-5 py-2.5 bg-primary text-primary-foreground font-sans text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-2"
              >
                {socialLoading ? <FiLoader size={14} className="animate-spin" /> : <FiSend size={14} />}
                {socialLoading ? loadingStep || 'Generating...' : 'Generate Social Content'}
              </button>
              <button
                onClick={() => setShowNotionModal(true)}
                disabled={notionLoading}
                className="px-4 py-2.5 border border-border bg-background text-foreground font-sans text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50"
              >
                <FiBookOpen size={14} />
                Save to Notion
              </button>
              <button
                onClick={() => {
                  const hl = Array.isArray(contentStrategy.headlines) && contentStrategy.headlines[selectedHeadline]
                    ? contentStrategy.headlines[selectedHeadline].headline
                    : contentStrategy.blog_draft?.title || ''
                  setEmailSubject(`Content Brief: ${hl}`)
                  setShowEmailModal(true)
                }}
                disabled={gmailLoading}
                className="px-4 py-2.5 border border-border bg-background text-foreground font-sans text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50"
              >
                <FiMail size={14} />
                Email Brief
              </button>
              {socialContent && (
                <button
                  onClick={() => setActiveScreen('social-preview')}
                  className="ml-auto px-4 py-2.5 border border-border bg-background text-foreground font-sans text-sm hover:bg-muted flex items-center gap-2"
                >
                  <FiEye size={14} />
                  View Social Content
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── SOCIAL CONTENT PREVIEW ─────────────────── */}
        {activeScreen === 'social-preview' && socialContent && (
          <div className="p-8 max-w-7xl mx-auto">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground font-sans mb-6">
              <button onClick={() => setActiveScreen('dashboard')} className="hover:text-foreground">Dashboard</button>
              <FiChevronRight size={14} />
              <button onClick={() => setActiveScreen('content-brief')} className="hover:text-foreground">Content Brief</button>
              <FiChevronRight size={14} />
              <span className="text-foreground">Social Content</span>
            </div>

            <h2 className="font-serif text-2xl font-bold tracking-tight mb-6">Social Content Preview</h2>

            {/* Generated Images */}
            {socialImages.length > 0 && (
              <div className="mb-6 bg-card border border-border p-5">
                <h3 className="font-serif text-lg font-bold mb-3 tracking-tight">Generated Visuals</h3>
                <div className="grid grid-cols-2 gap-4">
                  {socialImages.map((img, idx) => (
                    <div key={idx} className="border border-border overflow-hidden">
                      <img
                        src={img.file_url}
                        alt={img.name || `Generated visual ${idx + 1}`}
                        className="w-full h-64 object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Side by side previews */}
            <div className="grid grid-cols-2 gap-6">
              {/* Facebook */}
              <div className="bg-card border border-border">
                <div className="p-4 border-b border-border flex items-center gap-2">
                  <div className="w-8 h-8 bg-blue-600 flex items-center justify-center text-white font-bold text-xs">f</div>
                  <div>
                    <p className="font-sans text-sm font-bold">Facebook Post</p>
                    <p className="text-xs text-muted-foreground font-sans">Long-form content</p>
                  </div>
                </div>

                {/* Image for FB */}
                {socialImages.length > 0 && (
                  <div className="border-b border-border">
                    <img src={socialImages[0]?.file_url} alt="Facebook visual" className="w-full h-48 object-cover" />
                  </div>
                )}

                <div className="p-4">
                  <textarea
                    value={editableFbPost}
                    onChange={(e) => setEditableFbPost(e.target.value)}
                    className="w-full h-48 px-3 py-2 border border-input bg-background text-foreground font-sans text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  {/* Hashtags */}
                  {socialContent.facebook_post?.hashtags && Array.isArray(socialContent.facebook_post.hashtags) && (
                    <div className="flex flex-wrap gap-1 mt-3">
                      {socialContent.facebook_post.hashtags.map((tag, idx) => (
                        <span key={idx} className="text-xs text-accent font-sans">{tag.startsWith('#') ? tag : `#${tag}`}</span>
                      ))}
                    </div>
                  )}
                  {socialContent.facebook_post?.cta && (
                    <p className="text-xs text-muted-foreground font-sans mt-2 pt-2 border-t border-border">
                      CTA: {socialContent.facebook_post.cta}
                    </p>
                  )}
                </div>

                {/* Visual Prompt */}
                {socialContent.facebook_post?.visual_prompt && (
                  <div className="px-4 pb-4">
                    <details className="text-xs">
                      <summary className="text-muted-foreground font-sans cursor-pointer hover:text-foreground">View Visual Prompt</summary>
                      <p className="mt-2 p-2 bg-secondary font-mono text-xs">{socialContent.facebook_post.visual_prompt}</p>
                    </details>
                  </div>
                )}

                <div className="p-4 border-t border-border flex gap-2">
                  <button onClick={() => handleCopyToClipboard(editableFbPost)} className="px-3 py-1.5 border border-border text-xs font-sans hover:bg-muted flex items-center gap-1">
                    <FiCopy size={12} /> Copy
                  </button>
                </div>
              </div>

              {/* Threads */}
              <div className="bg-card border border-border">
                <div className="p-4 border-b border-border flex items-center gap-2">
                  <div className="w-8 h-8 bg-foreground flex items-center justify-center text-background font-bold text-xs">@</div>
                  <div>
                    <p className="font-sans text-sm font-bold">Threads Post</p>
                    <p className="text-xs text-muted-foreground font-sans">Thread-style content</p>
                  </div>
                </div>

                {/* Image for Threads */}
                {socialImages.length > 1 && (
                  <div className="border-b border-border">
                    <img src={socialImages[1]?.file_url} alt="Threads visual" className="w-full h-48 object-cover" />
                  </div>
                )}

                <div className="p-4">
                  <textarea
                    value={editableThreadsPost}
                    onChange={(e) => setEditableThreadsPost(e.target.value)}
                    className="w-full h-48 px-3 py-2 border border-input bg-background text-foreground font-sans text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  {socialContent.threads_post?.hashtags && Array.isArray(socialContent.threads_post.hashtags) && (
                    <div className="flex flex-wrap gap-1 mt-3">
                      {socialContent.threads_post.hashtags.map((tag, idx) => (
                        <span key={idx} className="text-xs text-accent font-sans">{tag.startsWith('#') ? tag : `#${tag}`}</span>
                      ))}
                    </div>
                  )}
                  {socialContent.threads_post?.cta && (
                    <p className="text-xs text-muted-foreground font-sans mt-2 pt-2 border-t border-border">
                      CTA: {socialContent.threads_post.cta}
                    </p>
                  )}
                </div>

                {socialContent.threads_post?.visual_prompt && (
                  <div className="px-4 pb-4">
                    <details className="text-xs">
                      <summary className="text-muted-foreground font-sans cursor-pointer hover:text-foreground">View Visual Prompt</summary>
                      <p className="mt-2 p-2 bg-secondary font-mono text-xs">{socialContent.threads_post.visual_prompt}</p>
                    </details>
                  </div>
                )}

                <div className="p-4 border-t border-border flex gap-2">
                  <button onClick={() => handleCopyToClipboard(editableThreadsPost)} className="px-3 py-1.5 border border-border text-xs font-sans hover:bg-muted flex items-center gap-1">
                    <FiCopy size={12} /> Copy
                  </button>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="mt-6 p-4 bg-card border border-border flex items-center gap-3">
              <button
                onClick={() => setActiveScreen('content-brief')}
                className="px-4 py-2.5 border border-border bg-background text-foreground font-sans text-sm hover:bg-muted flex items-center gap-2"
              >
                <FiChevronLeft size={14} />
                Back to Brief
              </button>
              <button
                onClick={() => setShowNotionModal(true)}
                disabled={notionLoading}
                className="px-4 py-2.5 border border-border bg-background text-foreground font-sans text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50"
              >
                <FiBookOpen size={14} />
                Save to Notion
              </button>
              <button
                onClick={() => {
                  const hl = contentStrategy && Array.isArray(contentStrategy.headlines) && contentStrategy.headlines[selectedHeadline]
                    ? contentStrategy.headlines[selectedHeadline].headline
                    : contentStrategy?.blog_draft?.title || ''
                  setEmailSubject(`Content Brief: ${hl}`)
                  setShowEmailModal(true)
                }}
                disabled={gmailLoading}
                className="px-4 py-2.5 border border-border bg-background text-foreground font-sans text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50"
              >
                <FiMail size={14} />
                Email Brief
              </button>
            </div>
          </div>
        )}

        {/* ── CONTENT HISTORY ────────────────────────── */}
        {activeScreen === 'history' && (
          <div className="p-8 max-w-7xl mx-auto">
            <h2 className="font-serif text-3xl font-bold tracking-tight mb-6">Content History</h2>

            {/* Filters */}
            <div className="flex gap-3 mb-6">
              <div className="flex-1 relative">
                <FiSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search content..."
                  className="w-full pl-10 pr-4 py-2.5 border border-input bg-background text-foreground placeholder:text-muted-foreground font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
                className="px-4 py-2.5 border border-input bg-background text-foreground font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {['All', 'Draft', 'Published', 'Distributed'].map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            {/* History Table */}
            {filteredHistory.length === 0 ? (
              <div className="py-16 text-center bg-card border border-border">
                <FiClock size={32} className="mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground font-sans text-sm">No content found. Generate your first content strategy from the Dashboard.</p>
              </div>
            ) : (
              <div className="bg-card border border-border">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground font-sans uppercase tracking-wider">Title</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground font-sans uppercase tracking-wider">Date</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground font-sans uppercase tracking-wider">Keywords</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground font-sans uppercase tracking-wider">Social</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground font-sans uppercase tracking-wider">Status</th>
                      <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground font-sans uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map(entry => (
                      <tr key={entry.id} className="border-b border-border last:border-b-0 hover:bg-muted/50 transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-sans text-sm font-medium truncate max-w-xs">{entry.title}</p>
                          <p className="text-xs text-muted-foreground font-sans">{entry.topic}</p>
                        </td>
                        <td className="px-4 py-3 text-sm font-sans text-muted-foreground">{entry.date}</td>
                        <td className="px-4 py-3 text-sm font-sans">{entry.keywordCount}</td>
                        <td className="px-4 py-3">
                          {entry.hasSocial ? (
                            <span className="inline-flex items-center gap-1 text-xs text-green-700 font-sans">
                              <FiCheckCircle size={12} /> Generated
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground font-sans">Pending</span>
                          )}
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={entry.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => {
                                setContentStrategy(entry.data)
                                setEditableDraft(buildBlogText(entry.data.blog_draft))
                                if (entry.socialData) {
                                  setSocialContent(entry.socialData)
                                  setEditableFbPost(entry.socialData.facebook_post?.text || '')
                                  setEditableThreadsPost(entry.socialData.threads_post?.text || '')
                                }
                                if (entry.socialImages) setSocialImages(entry.socialImages)
                                setActiveScreen('content-brief')
                              }}
                              className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="View"
                            >
                              <FiEye size={14} />
                            </button>
                            <button
                              onClick={() => setSelectedHistoryItem(entry)}
                              className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="Details"
                            >
                              <FiFileText size={14} />
                            </button>
                            <button
                              onClick={() => setContentHistory(prev => prev.filter(e => e.id !== entry.id))}
                              className="p-1.5 hover:bg-muted text-muted-foreground hover:text-destructive"
                              title="Delete"
                            >
                              <FiTrash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* History Detail Slide-over */}
            {selectedHistoryItem && (
              <div className="fixed inset-0 z-50 flex justify-end">
                <div className="absolute inset-0 bg-black/30" onClick={() => setSelectedHistoryItem(null)} />
                <div className="relative w-full max-w-lg bg-card border-l border-border h-full overflow-y-auto">
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-serif text-lg font-bold tracking-tight">Content Details</h3>
                      <button onClick={() => setSelectedHistoryItem(null)} className="p-1.5 hover:bg-muted">
                        <FiX size={18} />
                      </button>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-muted-foreground font-sans mb-1">Title</p>
                        <p className="font-sans text-sm font-medium">{selectedHistoryItem.title}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground font-sans mb-1">Topic</p>
                        <p className="font-sans text-sm">{selectedHistoryItem.topic}</p>
                      </div>
                      <div className="flex gap-4">
                        <div>
                          <p className="text-xs text-muted-foreground font-sans mb-1">Date</p>
                          <p className="font-sans text-sm">{selectedHistoryItem.date}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-sans mb-1">Status</p>
                          <StatusBadge status={selectedHistoryItem.status} />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground font-sans mb-1">Summary</p>
                        <p className="font-sans text-sm leading-relaxed">{selectedHistoryItem.data.content_brief_summary}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground font-sans mb-1">Primary Keyword</p>
                        <p className="font-sans text-sm">{selectedHistoryItem.data.primary_keyword?.keyword}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground font-sans mb-1">Word Count</p>
                        <p className="font-sans text-sm">{selectedHistoryItem.data.blog_draft?.word_count}</p>
                      </div>
                      <button
                        onClick={() => {
                          setContentStrategy(selectedHistoryItem.data)
                          setEditableDraft(buildBlogText(selectedHistoryItem.data.blog_draft))
                          setSelectedHistoryItem(null)
                          setActiveScreen('content-brief')
                        }}
                        className="w-full py-2.5 bg-primary text-primary-foreground font-sans text-sm font-medium hover:opacity-90 flex items-center justify-center gap-2"
                      >
                        <FiEye size={14} />
                        Open Full Brief
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── SETTINGS ──────────────────────────────── */}
        {activeScreen === 'settings' && (
          <div className="p-8 max-w-3xl mx-auto">
            <h2 className="font-serif text-3xl font-bold tracking-tight mb-6">Settings</h2>
            <div className="bg-card border border-border p-6 space-y-6">
              <div>
                <h3 className="font-serif text-lg font-bold mb-3 tracking-tight">Agent Configuration</h3>
                <div className="space-y-3">
                  {[
                    { name: 'Content Strategy Manager', id: AGENT_IDS.contentStrategyManager, type: 'Manager' },
                    { name: 'Social Content Generator', id: AGENT_IDS.socialContentGenerator, type: 'Image Output' },
                    { name: 'Notion Publisher', id: AGENT_IDS.notionPublisher, type: 'Notion Integration' },
                    { name: 'Gmail Distribution', id: AGENT_IDS.gmailDistribution, type: 'Gmail Integration' },
                  ].map(agent => (
                    <div key={agent.id} className="flex items-center justify-between p-3 border border-border">
                      <div>
                        <p className="font-sans text-sm font-medium">{agent.name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{agent.id}</p>
                      </div>
                      <span className="text-xs px-2 py-1 bg-secondary text-secondary-foreground font-sans">{agent.type}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold mb-3 tracking-tight">About</h3>
                <p className="font-sans text-sm text-muted-foreground leading-relaxed">
                  ContentFlow Pro is an AI-powered content strategy and distribution hub. It streamlines the entire content lifecycle from trend research and keyword strategy to blog drafting, headline optimization, and social media content generation.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── EMAIL MODAL ──────────────────────────────── */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowEmailModal(false)} />
          <div className="relative w-full max-w-md bg-card border border-border p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-serif text-lg font-bold tracking-tight">Email Content Brief</h3>
              <button onClick={() => setShowEmailModal(false)} className="p-1 hover:bg-muted">
                <FiX size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium font-sans text-foreground mb-1.5">Recipient Email *</label>
                <input
                  type="email"
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  placeholder="team@company.com"
                  className="w-full px-4 py-2.5 border border-input bg-background text-foreground placeholder:text-muted-foreground font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-sm font-medium font-sans text-foreground mb-1.5">Subject</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-4 py-2.5 border border-input bg-background text-foreground font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-sm font-medium font-sans text-foreground mb-1.5">Custom Message (optional)</label>
                <textarea
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  placeholder="Add a personal note..."
                  rows={3}
                  className="w-full px-4 py-2.5 border border-input bg-background text-foreground placeholder:text-muted-foreground font-sans text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <button
                onClick={handleSendEmail}
                disabled={gmailLoading || !emailRecipient.trim()}
                className="w-full py-2.5 bg-primary text-primary-foreground font-sans text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {gmailLoading ? <FiLoader size={14} className="animate-spin" /> : <FiSend size={14} />}
                {gmailLoading ? 'Sending...' : 'Send Email'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── NOTION MODAL ──────────────────────────────── */}
      {showNotionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowNotionModal(false)} />
          <div className="relative w-full max-w-md bg-card border border-border p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-serif text-lg font-bold tracking-tight">Save to Notion</h3>
              <button onClick={() => setShowNotionModal(false)} className="p-1 hover:bg-muted">
                <FiX size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <p className="font-sans text-sm text-muted-foreground">
                This will create a structured Notion page with your complete content package including:
              </p>
              <ul className="space-y-2">
                {[
                  'Blog draft with selected headline',
                  'SEO keywords and density targets',
                  'Technical SEO checklist',
                  'Meta description and URL slug',
                  socialContent ? 'Facebook and Threads social posts' : null,
                  socialContent ? 'Visual content prompts' : null,
                ].filter(Boolean).map((item, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-sm font-sans">
                    <FiCheckCircle size={14} className="text-green-600 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <button
                onClick={handleSaveToNotion}
                disabled={notionLoading}
                className="w-full py-2.5 bg-primary text-primary-foreground font-sans text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {notionLoading ? <FiLoader size={14} className="animate-spin" /> : <FiSave size={14} />}
                {notionLoading ? 'Saving to Notion...' : 'Save to Notion'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
