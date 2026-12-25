import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  Bell,
  Check,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Coffee,
  History,
  Keyboard,
  LogOut,
  Moon,
  NotebookText,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Settings,
  SkipForward,
  Sun,
  ListTodo,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, setAuthPersistence, supabase } from './lib/supabase'

type Mode = 'focus' | 'short' | 'long' | 'stopwatch'
type Theme = 'dark' | 'light'

interface FocusCategory {
  id: string
  name: string
  color: string
}

interface SettingsState {
  focus: number
  short: number
  long: number
  focusSeconds: number
  shortSeconds: number
  longSeconds: number
  sound: boolean
  soundVolume: number
  soundName: 'bowl' | 'bell' | 'chime' | 'glass' | 'drift' | 'wood' | 'digital' | 'custom'
  soundData: string
  ambientEnabled: boolean
  ambientName: 'rain' | 'forest' | 'ocean' | 'fan' | 'cafe'
  ambientVolume: number
  background: 'gradient' | 'sunset' | 'forest' | 'ocean' | 'midnight'
  notifications: boolean
  theme: Theme
  dailyGoal: number
  autoStart: boolean
  tasksWidget: boolean
  notesWidget: boolean
  categories: FocusCategory[]
  weeklyGoal: number
  studyPreset: 'custom' | 'pomodoro' | 'exam' | 'deep'
  deepWork: boolean
  startLogin: boolean
  restoreSession: boolean
  dnd: boolean
}

const defaults: SettingsState = {
  focus: 25,
  short: 5,
  long: 15,
  focusSeconds: 0,
  shortSeconds: 0,
  longSeconds: 0,
  sound: true,
  soundVolume: 80,
  soundName: 'chime',
  soundData: '',
  ambientEnabled: false,
  ambientName: 'rain',
  ambientVolume: 35,
  background: 'gradient',
  notifications: true,
  theme: 'light',
  dailyGoal: 4,
  autoStart: true,
  tasksWidget: false,
  notesWidget: false,
  weeklyGoal: 20,
  studyPreset: 'pomodoro',
  deepWork: false,
  startLogin: false,
  restoreSession: false,
  dnd: false,
  categories: [
    { id: 'work', name: 'Work', color: '#ef7754' },
    { id: 'study', name: 'Study', color: '#78a58a' },
    { id: 'personal', name: 'Personal', color: '#7d8fc7' },
  ],
}

function readSettings(): SettingsState {
  try {
    const rawSaved = localStorage.getItem('pomofree-settings')
    const parsedSaved = rawSaved ? JSON.parse(rawSaved) as Partial<SettingsState> : {}
    if (rawSaved && !localStorage.getItem('pomofree-v104-defaults-migrated')) {
      parsedSaved.restoreSession = false
      parsedSaved.soundName = 'chime'
      localStorage.setItem('pomofree-v104-defaults-migrated', 'true')
    }
    if (rawSaved && !localStorage.getItem('pomofree-v103-defaults-migrated')) {
      parsedSaved.dailyGoal = 4
      parsedSaved.autoStart = true
      localStorage.setItem('pomofree-v103-defaults-migrated', 'true')
    }
    if (rawSaved && !localStorage.getItem('pomofree-bell-default-migrated')) {
      if (!parsedSaved.soundName || parsedSaved.soundName === ('soft' as string)) parsedSaved.soundName = 'glass'
      localStorage.setItem('pomofree-bell-default-migrated', 'true')
    }
    const saved = { ...defaults, ...parsedSaved } as SettingsState
    if (!['bowl', 'bell', 'chime', 'glass', 'drift', 'wood', 'digital', 'custom'].includes(saved.soundName)) saved.soundName = 'glass'
    saved.soundVolume = Math.max(0, Math.min(100, Number(saved.soundVolume) || 0))
    saved.ambientVolume = Math.max(0, Math.min(100, Number(saved.ambientVolume) || 0))
    if (!['rain', 'forest', 'ocean', 'fan', 'cafe'].includes(saved.ambientName)) saved.ambientName = 'rain'
    if (!['gradient', 'sunset', 'forest', 'ocean', 'midnight'].includes(saved.background)) saved.background = 'gradient'
    if (!Array.isArray(saved.categories) || saved.categories.length === 0) saved.categories = defaults.categories
    return saved
  } catch {
    return defaults
  }
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

function formatStopwatch(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  return hours > 0
    ? `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    : `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return seconds > 0
    ? `${minutes} min ${seconds.toString().padStart(2, '0')} sec`
    : `${minutes} min`
}

function formatFocusedDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`
  return `${minutes}m`
}

const breakSuggestions = [
  'Stand up and look at something far away for 20 seconds.',
  'Drink a glass of water.',
  'Do a slow shoulder and neck stretch.',
  'Take 5 slow breaths and relax your jaw.',
  'Walk around for a minute without checking your phone.',
]

function getModeDuration(settings: SettingsState, mode: Mode) {
  if (mode === 'stopwatch') return 0
  const secondsKey = `${mode}Seconds` as 'focusSeconds' | 'shortSeconds' | 'longSeconds'
  return settings[mode] * 60 + settings[secondsKey]
}

function getSessionDurationSeconds(item: PomodoroSession) {
  return item.durationSeconds ?? item.duration * 60
}

interface PomodoroSession {
  date: string
  completedAt: string
  syncId?: string
  startedAt?: string
  duration: number
  durationSeconds?: number
  task: string
  kind: Mode
  status?: 'complete' | 'partial' | 'live'
  categoryId?: string
}

interface PomodoroTask {
  id: string
  text: string
  completed: boolean
  categoryId?: string
  starred?: boolean
  dueDate?: string
}

interface RemotePomodoroSession {
  id: string
  sync_id: string | null
  kind: Mode
  task: string
  started_at: string
  completed_at: string
  duration_seconds: number
  status: PomodoroSession['status']
  category_id: string | null
}

function readSessions(): PomodoroSession[] {
  try {
    const saved = JSON.parse(localStorage.getItem('pomofree-sessions') || '[]') as PomodoroSession[]
    return saved.map((item) => ({
      ...item,
      status: item.status || 'complete',
      durationSeconds: item.durationSeconds ?? item.duration * 60,
      startedAt: item.startedAt || new Date(new Date(item.completedAt).getTime() - (item.durationSeconds ?? item.duration * 60) * 1000).toISOString(),
    }))
  } catch {
    return []
  }
}

function readTasks(): PomodoroTask[] {
  try {
    return JSON.parse(localStorage.getItem('pomofree-tasks') || '[]') as PomodoroTask[]
  } catch {
    return []
  }
}

function normalizeUsername(value: string) {
  return value.trim().toLowerCase()
}

function usernameIsValid(value: string) {
  return /^[a-z0-9_-]{3,30}$/.test(normalizeUsername(value))
}

function usernameAuthEmail(value: string) {
  return `${normalizeUsername(value)}@users.pomofree.local`
}

const reservedUsernames = new Set([
  'admin',
  'administrator',
  'support',
  'pomofree',
  'root',
  'system',
  'moderator',
  'anonymous',
])

function readSyncTombstones(): string[] {
  try {
    return JSON.parse(localStorage.getItem('pomofree-sync-tombstones') || '[]') as string[]
  } catch {
    return []
  }
}

function writeSyncTombstones(ids: string[]) {
  localStorage.setItem('pomofree-sync-tombstones', JSON.stringify(ids))
}

function getNotificationStatus() {
  if (window.pomofreeDesktop?.isDesktop) {
    return 'Desktop notifications active'
  }
  if (!('Notification' in window)) return 'Notifications unavailable'
  if (Notification.permission === 'granted') return 'Notifications active'
  if (Notification.permission === 'denied') return 'Notifications blocked'
  return 'Enable notifications'
}

async function showCompletionNotification(mode: Mode) {
  const title = mode === 'focus' ? 'Focus session complete' : 'Break complete'
  const body = mode === 'focus' ? 'Time for a well-earned break.' : 'Ready to focus again?'

  if (window.pomofreeDesktop?.isDesktop) {
    await window.pomofreeDesktop.showNotification(title, body)
    return
  }

  if (!('Notification' in window) || Notification.permission !== 'granted') return

  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    icon: `${import.meta.env.BASE_URL}pomofree.svg`,
    badge: `${import.meta.env.BASE_URL}pomofree.svg`,
    tag: 'pomofree-complete',
  }

  if ('vibrate' in navigator) options.vibrate = [120, 80, 120]

  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.ready
    await registration.showNotification(title, options)
    return
  }

  new Notification(title, options)
}

function getFocusStreak(sessions: PomodoroSession[]) {
  const dates = new Set(sessions.map((item) => item.date))
  let streak = 0
  const cursor = new Date()

  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

let bellAudio: HTMLAudioElement | null = null
let bellAudioSource = ''
let synthAudioContext: AudioContext | null = null
let ambientSource: AudioBufferSourceNode | null = null
let ambientGain: GainNode | null = null
let ambientFilter: BiquadFilterNode | null = null
let ambientMedia: HTMLAudioElement | null = null

function getSynthAudioContext() {
  if (!synthAudioContext) {
    const AudioContextConstructor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextConstructor) return null
    synthAudioContext = new AudioContextConstructor()
  }
  if (synthAudioContext.state === 'suspended') void synthAudioContext.resume()
  return synthAudioContext
}

function getSoundVolume(settings: SettingsState) {
  return Math.max(0, Math.min(1, settings.soundVolume / 100))
}

function stopAmbient() {
  if (ambientMedia) {
    ambientMedia.pause()
    ambientMedia.currentTime = 0
  }
  ambientMedia = null
  if (ambientSource) {
    try {
      ambientSource.stop()
    } catch {
      // The source may already be stopped.
    }
  }
  ambientSource?.disconnect()
  ambientGain?.disconnect()
  ambientFilter?.disconnect()
  ambientSource = null
  ambientGain = null
  ambientFilter = null
}

function updateAmbient(settings: SettingsState) {
  stopAmbient()
  if (!settings.ambientEnabled || settings.ambientVolume <= 0) return

  const naturalSounds: Partial<Record<SettingsState['ambientName'], string>> = {
    rain: 'rain.wav',
    forest: 'forest.wav',
    ocean: 'ocean.wav',
  }
  const naturalFile = naturalSounds[settings.ambientName]
  if (naturalFile) {
    const media = new Audio(`${import.meta.env.BASE_URL}${naturalFile}`)
    media.loop = true
    media.preload = 'auto'
    media.volume = Math.max(0, Math.min(1, settings.ambientVolume / 100))
    ambientMedia = media
    void media.play().catch(() => {
      // Safari may defer ambient playback until the next user gesture.
    })
    return
  }

  const context = getSynthAudioContext()
  if (!context) return
  if (context.state === 'suspended') void context.resume()

  const seconds = 3
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate)
  const channel = buffer.getChannelData(0)
  let brown = 0
  for (let index = 0; index < channel.length; index += 1) {
    const white = Math.random() * 2 - 1
    brown = (brown + 0.02 * white) / 1.02
    const shaped = settings.ambientName === 'fan' ? brown * 3.5 : white * 0.55 + brown * 1.8
    channel[index] = shaped
  }

  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true

  const filter = context.createBiquadFilter()
  if (settings.ambientName === 'rain') {
    filter.type = 'highpass'
    filter.frequency.value = 1600
  } else if (settings.ambientName === 'ocean') {
    filter.type = 'bandpass'
    filter.frequency.value = 700
    filter.Q.value = 0.7
  } else if (settings.ambientName === 'cafe') {
    filter.type = 'lowpass'
    filter.frequency.value = 2600
  } else {
    filter.type = 'lowpass'
    filter.frequency.value = 900
  }

  const gain = context.createGain()
  gain.gain.value = Math.max(0, Math.min(0.35, settings.ambientVolume / 100 * 0.18))
  source.connect(filter)
  filter.connect(gain)
  gain.connect(context.destination)
  source.start()

  ambientSource = source
  ambientGain = gain
  ambientFilter = filter
}

function getBellAudioSource(settings: SettingsState) {
  if (settings.soundName === 'custom' && settings.soundData) return settings.soundData
  if (settings.soundName === 'bell') return `${import.meta.env.BASE_URL}timer-complete.mp3`
  return null
}

async function prepareBellAudio(settings: SettingsState) {
  if (!settings.sound) return
  if (!['bell', 'custom'].includes(settings.soundName)) {
    void getSynthAudioContext()?.resume()
    return
  }
  const source = getBellAudioSource(settings)
  if (!source) return
  if (!bellAudio || bellAudioSource !== source) {
    bellAudio?.pause()
    bellAudio = new Audio(source)
    bellAudioSource = source
  }
  bellAudio.preload = 'auto'
  bellAudio.volume = getSoundVolume(settings)
  bellAudio.load()
  try {
    await bellAudio.play()
    bellAudio.pause()
    bellAudio.currentTime = 0
  } catch {
    // The browser may require another direct user gesture before media playback.
  }
}

async function playBell(settings: SettingsState) {
  const source = getBellAudioSource(settings)
  if (source) {
    if (!bellAudio || bellAudioSource !== source) {
      bellAudio?.pause()
      bellAudio = new Audio(source)
      bellAudioSource = source
    }
    bellAudio.preload = 'auto'
    bellAudio.volume = getSoundVolume(settings)
    bellAudio.currentTime = 0
    try {
      await bellAudio.play()
    } catch {
      // Media playback can remain blocked by Safari in background tabs.
    }
    return
  }

  if (getSoundVolume(settings) <= 0) return
  const context = getSynthAudioContext()
  if (!context) return
  const now = context.currentTime
  if (settings.soundName === 'bowl') {
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.13 * getSoundVolume(settings), now + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2)
    gain.connect(context.destination)
    ;[174, 261.63, 348.83, 523.25].forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(frequency * (1 + index * 0.0015), now)
      oscillator.detune.setValueAtTime(index % 2 === 0 ? -3 : 3, now)
      oscillator.connect(gain)
      oscillator.start(now)
      oscillator.stop(now + 3.25)
    })
    return
  }

  const profiles: Record<'chime' | 'glass' | 'drift' | 'wood' | 'digital', number[][]> = {
    chime: [[523.25, 659.25, 783.99]],
    glass: [[880, 1174.66, 1318.51], [659.25, 880]],
    drift: [[392, 523.25], [493.88, 587.33]],
    wood: [[440, 587.33, 659.25]],
    digital: [[880, 987.77], [659.25, 880]],
  }
  const profile = profiles[settings.soundName as 'chime' | 'glass' | 'drift' | 'wood' | 'digital'] ?? profiles.glass

  profile.forEach((notes, voiceIndex) => {
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, now + voiceIndex * 0.04)
    gain.gain.exponentialRampToValueAtTime(
      (settings.soundName === 'digital' ? 0.09 : settings.soundName === 'wood' ? 0.14 : 0.11)
        * getSoundVolume(settings) / (voiceIndex + 1),
      now + 0.035 + voiceIndex * 0.04,
    )
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25)
    gain.connect(context.destination)

    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      oscillator.type = settings.soundName === 'digital'
        ? 'square'
        : settings.soundName === 'wood'
          ? 'triangle'
          : 'sine'
      oscillator.frequency.setValueAtTime(frequency, now + voiceIndex * 0.04 + index * 0.16)
      oscillator.detune.setValueAtTime(index % 2 === 0 ? -2 : 2, now)
      oscillator.connect(gain)
      oscillator.start(now + voiceIndex * 0.04)
      oscillator.stop(now + 1.28)
    })
  })
}

function App() {
  const [settings, setSettings] = useState<SettingsState>(readSettings)
  const [mode, setMode] = useState<Mode>('focus')
  const [remaining, setRemaining] = useState(settings.focus * 60 + settings.focusSeconds)
  const [running, setRunning] = useState(false)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [stopwatchStartedAt, setStopwatchStartedAt] = useState<number | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimeoutRef = useRef<number | null>(null)
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null)
  const [sessionDraft, setSessionDraft] = useState<PomodoroSession | null>(null)
  const [resetArmed, setResetArmed] = useState(false)
  const resetTimerRef = useRef<number | null>(null)
  useEffect(() => {
    if (!settings.restoreSession) return
    try {
      const saved = JSON.parse(localStorage.getItem('pomofree-live-timer') || 'null') as {
        endAt?: number
        startedAt?: number
        mode: Mode
      } | null
      if (!saved) return
      setMode(saved.mode)
      if (saved.mode === 'stopwatch' && saved.startedAt) {
        setRemaining(Math.max(0, Math.floor((Date.now() - saved.startedAt) / 1000)))
        setStopwatchStartedAt(saved.startedAt)
        setRunning(true)
        return
      }
      if (!saved.endAt || saved.endAt <= Date.now()) return
      setRemaining(Math.max(0, Math.ceil((saved.endAt - Date.now()) / 1000)))
      setEndAt(saved.endAt)
      setRunning(true)
    } catch {
      // Ignore malformed local timer state.
    }
  }, [])

  useEffect(() => {
    if (running && mode === 'stopwatch' && stopwatchStartedAt) {
      localStorage.setItem('pomofree-live-timer', JSON.stringify({ startedAt: stopwatchStartedAt, mode }))
    } else if (running && endAt) {
      localStorage.setItem('pomofree-live-timer', JSON.stringify({ endAt, mode }))
    } else {
      localStorage.removeItem('pomofree-live-timer')
    }
  }, [running, endAt, mode, stopwatchStartedAt])
  const [session, setSession] = useState<Session | null>(null)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const [syncError, setSyncError] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [accountAction, setAccountAction] = useState<'none' | 'password' | 'delete'>('none')
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle')
  const [staySignedIn, setStaySignedIn] = useState(
    () => localStorage.getItem('pomofree-stay-signed-in') !== 'false',
  )
  const [authMessage, setAuthMessage] = useState('')
  const [task, setTask] = useState(() => localStorage.getItem('pomofree-task') || '')
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    () => localStorage.getItem('pomofree-category') || 'work',
  )
  const [notes, setNotes] = useState(() => localStorage.getItem('pomofree-notes') || '')
  const [notesTitle, setNotesTitle] = useState(() => localStorage.getItem('pomofree-notes-title') || 'Quick note')
  const [notesSavedAt, setNotesSavedAt] = useState('')
  const [tasks, setTasks] = useState<PomodoroTask[]>(readTasks)
  const [newTask, setNewTask] = useState('')
  const [newTaskDue, setNewTaskDue] = useState(() => new Date().toISOString().slice(0, 10))
  const [sessions, setSessions] = useState<PomodoroSession[]>(readSessions)
  const [liveSessionId, setLiveSessionId] = useState<string | null>(() =>
    readSessions().find((item) => item.status === 'live')?.completedAt || null,
  )
  const [completedToday, setCompletedToday] = useState(() => {
    const saved = readSessions()
    const today = new Date().toISOString().slice(0, 10)
    return saved.filter((item) => item.date === today && item.status !== 'partial').length
  })
  const completionHandled = useRef(false)

  useEffect(() => {
    if (!window.pomofreeDesktop) return
    window.pomofreeDesktop.onTimerAction((action) => {
      if (action === 'toggle') toggleTimer()
      if (action === 'reset') resetTimer()
    })
  }, [toggleTimer, resetTimer])

  const duration = getModeDuration(settings, mode)
  const progress = duration > 0 ? ((duration - remaining) / duration) * 100 : 0
  const accent = mode === 'short' || mode === 'long' ? '#78a58a' : '#ef7754'
  const focusStreak = getFocusStreak(sessions)
  const weekStart = new Date()
  weekStart.setDate(weekStart.getDate() - 6)
  const weekStartKey = weekStart.toISOString().slice(0, 10)
  const weekSessions = sessions.filter((item) =>
    item.status === 'complete' && item.kind === 'focus' && item.date >= weekStartKey,
  )
  const weekHeatmap = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart)
    day.setDate(day.getDate() + index)
    const key = day.toISOString().slice(0, 10)
    return weekSessions.filter((item) => item.date === key).length
  })
  const weekHours = weekSessions.reduce((total, item) =>
    total + ((item.durationSeconds ?? item.duration * 60) / 3600),
  0)
  const todayKey = new Date().toISOString().slice(0, 10)
  const studySessions = sessions.filter((item) =>
    item.status !== 'live'
    && (item.kind === 'focus' || item.kind === 'stopwatch'),
  )
  const todaySeconds = studySessions
    .filter((item) => item.date === todayKey)
    .reduce((total, item) => total + getSessionDurationSeconds(item), 0)
  const weekSeconds = studySessions
    .filter((item) => item.date >= weekStartKey)
    .reduce((total, item) => total + getSessionDurationSeconds(item), 0)
  const historyDayStats = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart)
    day.setDate(day.getDate() + index)
    const key = day.toISOString().slice(0, 10)
    const items = studySessions.filter((item) => item.date === key)
    return {
      key,
      label: day.toLocaleDateString(undefined, { weekday: 'short' }),
      seconds: items.reduce((total, item) => total + getSessionDurationSeconds(item), 0),
      sessions: items.length,
    }
  })
  const categoryStats = settings.categories.map((category) => ({
    ...category,
    sessions: weekSessions.filter((item) => item.categoryId === category.id).length,
  })).sort((a, b) => b.sessions - a.sessions)
  const ringStyle = {
    '--progress': `${progress * 3.6}deg`,
    '--accent': accent,
  } as CSSProperties

  const changeMode = useCallback((nextMode: Mode) => {
    if ((mode === 'focus' || mode === 'stopwatch') && nextMode !== mode) recordInterruptedSession()
    if (window.pomofreeDesktop) void window.pomofreeDesktop.setDnd(false)
    haptic(6)
    setMode(nextMode)
    setRunning(false)
    setEndAt(null)
    setStopwatchStartedAt(null)
    setRemaining(nextMode === 'stopwatch' ? 0 : getModeDuration(settings, nextMode))
  }, [settings, mode, liveSessionId, sessions, task, remaining, duration])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    document.body.dataset.background = settings.background
    localStorage.setItem('pomofree-settings', JSON.stringify(settings))
  }, [settings])

  useEffect(() => {
    updateAmbient(settings)
    return () => stopAmbient()
  }, [settings.ambientEnabled, settings.ambientName, settings.ambientVolume])

  useEffect(() => {
    if (!window.pomofreeDesktop) return
    const controller = new AbortController()
    fetch('https://api.github.com/repos/ruben-codes0/pomofree/releases/latest', {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((response) => response.ok ? response.json() : null)
      .then((release: { tag_name?: string } | null) => {
        if (!release?.tag_name) return
        const latest = release.tag_name.replace(/^v/, '')
        const current = import.meta.env.VITE_APP_VERSION
        if (latest !== current) showFeedback(`Update available: v${latest}`)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!window.pomofreeDesktop) return
    void window.pomofreeDesktop.setLoginStart(settings.startLogin)
  }, [])

  useEffect(() => {
    if (!window.pomofreeDesktop) return
    void window.pomofreeDesktop.setDnd(settings.dnd && running && (mode === 'focus' || mode === 'stopwatch'))
  }, [settings.dnd, running, mode])

  useEffect(() => {
    document.body.classList.toggle('deep-work', settings.deepWork && running && (mode === 'focus' || mode === 'stopwatch'))
  }, [settings.deepWork, running, mode])

  useEffect(() => {
    localStorage.setItem('pomofree-task', task)
  }, [task])

  useEffect(() => {
    localStorage.setItem('pomofree-notes', notes)
    localStorage.setItem('pomofree-notes-title', notesTitle)
    setNotesSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
  }, [notes, notesTitle])

  useEffect(() => {
    localStorage.setItem('pomofree-tasks', JSON.stringify(tasks))
  }, [tasks])
  useEffect(() => {
    localStorage.setItem('pomofree-category', selectedCategoryId)
  }, [selectedCategoryId])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session && supabase) {
      void syncSessions(session)
    } else {
      setSyncStatus('idle')
    }
  }, [session])

  useEffect(() => {
    document.title = running
      ? `${mode === 'stopwatch' ? formatStopwatch(remaining) : formatTime(remaining)} · Pomofree`
      : 'Pomofree'
  }, [remaining, running, mode])


  useEffect(() => {
    if (authMode !== 'signup') {
      setUsernameStatus('idle')
      return
    }

    const normalizedUsername = normalizeUsername(username)
    if (!normalizedUsername) {
      setUsernameStatus('idle')
      return
    }
    if (
      !usernameIsValid(normalizedUsername)
      || reservedUsernames.has(normalizedUsername)
    ) {
      setUsernameStatus('invalid')
      return
    }
    if (!supabase) {
      setUsernameStatus('idle')
      return
    }
    const supabaseClient = supabase

    setUsernameStatus('checking')
    const timeout = window.setTimeout(() => {
      void supabaseClient
        .from('pomofree_profiles')
        .select('username')
        .eq('username', normalizedUsername)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) {
            setUsernameStatus('idle')
            return
          }
          setUsernameStatus(data ? 'taken' : 'available')
        })
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [username, authMode])

  useEffect(() => {
    if (!running || !endAt) return
    const tick = () => setRemaining(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)))
    const interval = window.setInterval(tick, 500)
    return () => window.clearInterval(interval)
  }, [running, endAt])

  useEffect(() => {
    if (!running || mode !== 'stopwatch' || stopwatchStartedAt === null) return
    const tick = () => setRemaining(Math.max(0, Math.floor((Date.now() - stopwatchStartedAt) / 1000)))
    tick()
    const interval = window.setInterval(tick, 500)
    return () => window.clearInterval(interval)
  }, [running, mode, stopwatchStartedAt])

  useEffect(() => {
    if (!running || !liveSessionId) return
    const updateLive = () => {
      setSessions((current) => {
        const next = current.map((item) => {
          if (item.completedAt !== liveSessionId) return item
          const elapsedSeconds = Math.max(0, Math.floor((Date.now() - new Date(item.startedAt || item.completedAt).getTime()) / 1000))
          return { ...item, duration: Math.floor(elapsedSeconds / 60), durationSeconds: elapsedSeconds }
        })
        localStorage.setItem('pomofree-sessions', JSON.stringify(next))
        return next
      })
    }
    updateLive()
    const interval = window.setInterval(updateLive, 5000)
    return () => window.clearInterval(interval)
  }, [running, liveSessionId])

  useEffect(() => {
    if (mode === 'stopwatch' || remaining !== 0 || !running || completionHandled.current) return
    completionHandled.current = true
    setRunning(false)
    setEndAt(null)

    if (mode === 'focus') {
      const date = new Date().toISOString()
      const today = date.slice(0, 10)
      const nextSession: PomodoroSession = {
        date: today,
        completedAt: date,
        startedAt: new Date(Date.now() - getModeDuration(settings, 'focus') * 1000).toISOString(),
        duration: settings.focus,
        durationSeconds: getModeDuration(settings, 'focus'),
        task,
        kind: 'focus',
        status: 'complete',
        categoryId: selectedCategoryId,
      }
      const next = [...sessions, nextSession]
      const nextWithoutLive = next.filter((item) => item.status !== 'live')
      const withCompleted = [...nextWithoutLive, nextSession]
      saveSessions(withCompleted)
      setLiveSessionId(null)
    }

    if (settings.sound) void playBell(settings)
    if (settings.notifications) {
      void (async () => {
        if (window.pomofreeDesktop) {
          await window.pomofreeDesktop.setDnd(false)
        }
        await showCompletionNotification(mode)
      })()
    } else if (window.pomofreeDesktop) {
      void window.pomofreeDesktop.setDnd(false)
    }

    window.setTimeout(() => {
      let nextMode: Mode = 'focus'
      if (mode === 'focus') {
        const nextCount = completedToday + 1
        nextMode = nextCount % 4 === 0 ? 'long' : 'short'
      }
      setMode(nextMode)
      setRemaining(getModeDuration(settings, nextMode))
      setRunning(settings.autoStart)
      setEndAt(settings.autoStart ? Date.now() + getModeDuration(settings, nextMode) * 1000 : null)
      completionHandled.current = false
    }, 650)
  }, [remaining, running, mode, settings, session, task, completedToday, sessions, changeMode])

  function toggleTimer() {
    if (running) {
      if (window.pomofreeDesktop) void window.pomofreeDesktop.setDnd(false)
      haptic(8)
      showFeedback('Timer paused')
      if (mode === 'stopwatch') {
        setStopwatchStartedAt(null)
        if (liveSessionId) {
          const adjustedStartedAt = new Date(Date.now() - remaining * 1000).toISOString()
          setSessions((current) => current.map((item) =>
            item.completedAt === liveSessionId
              ? { ...item, startedAt: adjustedStartedAt, duration: Math.floor(remaining / 60), durationSeconds: remaining }
              : item,
          ))
        }
      }
      setRunning(false)
      setEndAt(null)
      return
    }
    void prepareBellAudio(settings)
    if (mode === 'stopwatch') {
      const startedAt = Date.now() - remaining * 1000
      setStopwatchStartedAt(startedAt)
      if (remaining === 0) {
        const liveStartedAt = new Date().toISOString()
        const live: PomodoroSession = {
          date: liveStartedAt.slice(0, 10),
          completedAt: liveStartedAt,
          startedAt: liveStartedAt,
          duration: 0,
          task,
          kind: 'stopwatch',
          status: 'live',
          categoryId: selectedCategoryId,
        }
        const next = [...sessions.filter((item) => item.status !== 'live'), live]
        saveSessions(next)
        setLiveSessionId(liveStartedAt)
      }
      setRunning(true)
      haptic(12)
      showFeedback('Stopwatch started')
      return
    }
    const seconds = remaining <= 0 ? duration : remaining
    if (remaining <= 0) setRemaining(duration)
    if (mode === 'focus') {
      const existingLive = liveSessionId
        ? sessions.find((item) => item.completedAt === liveSessionId && item.status === 'live')
        : undefined
      if (!existingLive) {
        const startedAt = new Date().toISOString()
        const live: PomodoroSession = {
          date: startedAt.slice(0, 10),
          completedAt: startedAt,
          startedAt,
          duration: 0,
          task,
          kind: 'focus',
          status: 'live',
          categoryId: selectedCategoryId,
        }
        const next = [...sessions, live]
        saveSessions(next)
        setLiveSessionId(startedAt)
      }
    }
    setEndAt(Date.now() + seconds * 1000)
    setRunning(true)
    haptic(12)
    showFeedback(mode === 'focus' ? 'Focus started' : 'Break started')
  }

  function resetTimer() {
    recordInterruptedSession()
    if (window.pomofreeDesktop) void window.pomofreeDesktop.setDnd(false)
    haptic(8)
    showFeedback('Timer reset')
    setRunning(false)
    setEndAt(null)
    setStopwatchStartedAt(null)
    setRemaining(mode === 'stopwatch' ? 0 : duration)
  }

  function skipInterval() {
    recordInterruptedSession()
    if (window.pomofreeDesktop) void window.pomofreeDesktop.setDnd(false)
    haptic([8, 40, 8])
    showFeedback('Interval skipped')
    if (settings.sound) void playBell(settings)
    const nextMode: Mode = mode === 'focus' ? 'short' : 'focus'
    setMode(nextMode)
    setRemaining(getModeDuration(settings, nextMode))
    setRunning(settings.autoStart)
    setEndAt(settings.autoStart ? Date.now() + getModeDuration(settings, nextMode) * 1000 : null)
  }

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement
      if (target.matches('input, textarea, select') || event.metaKey || event.ctrlKey || event.altKey) return

      if (event.code === 'Space') {
        event.preventDefault()
        if (running) {
          if (window.pomofreeDesktop) void window.pomofreeDesktop.setDnd(false)
          setRunning(false)
          setEndAt(null)
        } else {
          void prepareBellAudio(settings)
          const seconds = remaining <= 0 ? duration : remaining
          setEndAt(Date.now() + seconds * 1000)
          setRunning(true)
        }
      } else if (event.key.toLowerCase() === 'r') {
        if (window.pomofreeDesktop) void window.pomofreeDesktop.setDnd(false)
        setRunning(false)
        setEndAt(null)
        setStopwatchStartedAt(null)
        setRemaining(mode === 'stopwatch' ? 0 : duration)
      } else if (event.key.toLowerCase() === 's') {
        skipInterval()
      } else if (event.key === '1') {
        changeMode('focus')
      } else if (event.key === '2') {
        changeMode('short')
      } else if (event.key === '3') {
        changeMode('long')
      } else if (event.key === '4') {
        changeMode('stopwatch')
      }
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [running, remaining, duration, mode, settings, changeMode])

  async function requestNotifications() {
    if (window.pomofreeDesktop?.isDesktop) {
      setSettings((current) => ({
        ...current,
        notifications: true,
      }))
      return
    }
    if (!('Notification' in window)) return
    const permission = await Notification.requestPermission()
    setSettings((current) => ({
      ...current,
      notifications: permission === 'granted',
    }))
  }

  async function submitPasswordAuth(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return

    setAuthPersistence(staySignedIn)
    setAuthMessage('')

    const normalizedUsername = normalizeUsername(username)
    if (!usernameIsValid(normalizedUsername)) {
      setAuthMessage('Username must contain 3-30 letters, numbers, underscores or hyphens.')
      return
    }
    if (reservedUsernames.has(normalizedUsername)) {
      setAuthMessage('This username is reserved.')
      return
    }
    if (authMode === 'signup' && usernameStatus === 'taken') {
      setAuthMessage('This username is already in use.')
      return
    }
    if (authMode === 'signup' && usernameStatus === 'checking') {
      setAuthMessage('Checking username availability...')
      return
    }
    if (password.length < 6) {
      setAuthMessage('Password must contain at least 6 characters.')
      return
    }

    const authEmail = usernameAuthEmail(normalizedUsername)

    if (authMode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email: authEmail,
        password,
        options: {
          data: { username: normalizedUsername, full_name: normalizedUsername },
        },
      })
      if (error) {
        setAuthMessage(error.message)
      } else if (data.session) {
        const { error: profileError } = await supabase
          .from('pomofree_profiles')
          .insert({
            id: data.session.user.id,
            username: normalizedUsername,
          })
        if (profileError) {
          setAuthMessage(profileError.message)
          return
        }
        setPassword('')
        setAuthMessage('Account created.')
      } else {
        setAuthMessage('Account created.')
      }
      return
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password,
    })
    if (error) {
      setAuthMessage(error.message)
    } else {
      setPassword('')
      setAuthMessage('Signed in.')
    }
  }

  async function signOut() {
    await supabase?.auth.signOut()
  }

  async function changePassword() {
    if (!supabase) return
    if (newPassword.length < 6) {
      setAuthMessage('New password must contain at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setAuthMessage('Passwords do not match.')
      return
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      setAuthMessage(error.message)
      return
    }

    setNewPassword('')
    setConfirmPassword('')
    setAccountAction('none')
    setAuthMessage('Password changed.')
  }

  async function deleteAccount() {
    if (!supabase) return
    if (deleteConfirm !== 'DELETE') {
      setAuthMessage('Type DELETE to confirm account deletion.')
      return
    }

    const { error } = await supabase.rpc('delete_current_user')
    if (error) {
      setAuthMessage(error.message)
      return
    }

    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('pomofree-')) localStorage.removeItem(key)
    })
    Object.keys(sessionStorage).forEach((key) => {
      if (key.startsWith('pomofree-') || key.startsWith('sb-')) sessionStorage.removeItem(key)
    })
    setDeleteConfirm('')
    setAccountAction('none')
    setSessions([])
    setTask('')
    setTasks([])
    setNotes('')
    setCompletedToday(0)
    setAuthMessage('Account deleted.')
    await supabase.auth.signOut()
  }

  async function syncSessions(authSession: Session) {
    if (!supabase) return
    setSyncStatus('syncing')
    setSyncError('')

    try {
      const { data, error } = await supabase
        .from('pomodoro_sessions')
        .select('id,sync_id,kind,task,started_at,completed_at,duration_seconds,status,category_id')
        .eq('user_id', authSession.user.id)

      if (error) {
        setSyncError(`${error.message} (${error.code || 'Supabase error'})`)
        throw error
      }

      const tombstones = readSyncTombstones()
      const remote = (data || []) as RemotePomodoroSession[]
      const remoteSessions = remote.map((item) => {
        const syncId = item.sync_id || item.completed_at
        return {
          date: item.completed_at.slice(0, 10),
          completedAt: item.completed_at,
          syncId,
          startedAt: item.started_at,
          duration: Math.max(1, Math.round(item.duration_seconds / 60)),
          durationSeconds: item.duration_seconds,
          task: item.task || '',
          kind: item.kind,
          status: item.status || 'complete',
          categoryId: item.category_id || undefined,
        } satisfies PomodoroSession
      })

      const remoteKey = (item: PomodoroSession) => item.syncId || item.completedAt
      const remoteByKey = new Map(remoteSessions.map((item) => [remoteKey(item), item]))
      const local = readSessions().map((item) => ({
        ...item,
        syncId: item.syncId || item.completedAt,
        status: item.status || 'complete',
      }))
      const localByKey = new Map(local.map((item) => [remoteKey(item), item]))
      const mergedByKey = new Map<string, PomodoroSession>()

      remoteByKey.forEach((item, key) => {
        if (!tombstones.includes(key)) mergedByKey.set(key, item)
      })
      localByKey.forEach((item, key) => {
        if (!tombstones.includes(key)) mergedByKey.set(key, item)
      })

      const merged = [...mergedByKey.values()].sort((a, b) =>
        new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
      )
      saveSessions(merged)

      for (const item of remote) {
        if (!item.sync_id) {
          const syncId = item.completed_at
          await supabase
            .from('pomodoro_sessions')
            .update({ sync_id: syncId })
            .eq('id', item.id)
        }
      }

      const rows = merged
        .filter((item) => item.status !== 'live')
        .map((item) => ({
          user_id: authSession.user.id,
          sync_id: item.syncId || item.completedAt,
          kind: item.kind,
          task: item.task || '',
          started_at: item.startedAt || new Date(new Date(item.completedAt).getTime() - getSessionDurationSeconds(item) * 1000).toISOString(),
          completed_at: item.completedAt,
          duration_seconds: Math.max(1, getSessionDurationSeconds(item)),
          status: item.status || 'complete',
          category_id: item.categoryId || null,
        }))

      if (rows.length > 0) {
        const { error: upsertError } = await supabase
          .from('pomodoro_sessions')
          .upsert(rows, { onConflict: 'user_id,sync_id' })
        if (upsertError) throw upsertError
      }

      if (tombstones.length > 0) {
        const { error: deleteError } = await supabase
          .from('pomodoro_sessions')
          .delete()
          .eq('user_id', authSession.user.id)
          .in('sync_id', tombstones)
        if (deleteError) throw deleteError
        writeSyncTombstones([])
      }

      setSyncStatus('synced')
    } catch (error) {
      if (error instanceof Error && !syncError) {
        setSyncError(error.message)
      }
      setSyncStatus('error')
    }
  }

  async function pushSessions(next: PomodoroSession[]) {
    if (!session || !supabase) return
    const rows = next
      .filter((item) => item.status !== 'live')
      .map((item) => ({
        user_id: session.user.id,
        sync_id: item.syncId || item.completedAt,
        kind: item.kind,
        task: item.task || '',
        started_at: item.startedAt || new Date(new Date(item.completedAt).getTime() - getSessionDurationSeconds(item) * 1000).toISOString(),
        completed_at: item.completedAt,
        duration_seconds: Math.max(1, getSessionDurationSeconds(item)),
        status: item.status || 'complete',
        category_id: item.categoryId || null,
      }))

    if (rows.length > 0) {
      const { error } = await supabase
        .from('pomodoro_sessions')
        .upsert(rows, { onConflict: 'user_id,sync_id' })
      if (error) {
        setSyncError(`${error.message} (${error.code || 'Supabase error'})`)
        setSyncStatus('error')
      } else {
        setSyncError('')
        setSyncStatus('synced')
      }
    } else {
      setSyncStatus('synced')
    }
  }

  function saveSessions(next: PomodoroSession[]) {
    const normalized = next.map((item) => ({
      ...item,
      syncId: item.syncId || item.completedAt,
      status: item.status || 'complete',
    }))
    const nextIds = new Set(normalized.map((item) => item.syncId || item.completedAt))
    const removedIds = sessions
      .filter((item) => item.status !== 'live')
      .map((item) => item.syncId || item.completedAt)
      .filter((id) => !nextIds.has(id))

    if (removedIds.length > 0) {
      const tombstones = [...new Set([...readSyncTombstones(), ...removedIds])]
      writeSyncTombstones(tombstones)
      if (session && supabase) {
        void supabase
          .from('pomodoro_sessions')
          .delete()
          .eq('user_id', session.user.id)
          .in('sync_id', removedIds)
          .then(({ error }) => {
            if (error) setSyncStatus('error')
            else writeSyncTombstones(readSyncTombstones().filter((id) => !removedIds.includes(id)))
          })
      }
    }

    localStorage.setItem('pomofree-sessions', JSON.stringify(normalized))
    setSessions(normalized)
    const today = new Date().toISOString().slice(0, 10)
    setCompletedToday(normalized.filter((item) =>
      item.date === today && item.status !== 'partial' && item.status !== 'live',
    ).length)
    if (session && supabase) {
      setSyncStatus('syncing')
      void pushSessions(normalized)
    }
  }

  function recordInterruptedSession() {
    if (mode !== 'focus' && mode !== 'stopwatch') return
    const live = liveSessionId
      ? sessions.find((item) => item.completedAt === liveSessionId && item.status === 'live')
      : undefined
    if (!live) return
    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - new Date(live.startedAt || live.completedAt).getTime()) / 1000))
    const elapsedMinutes = Math.floor(elapsedSeconds / 60)
    const completedAt = new Date().toISOString()
    if (elapsedSeconds < 1) {
      saveSessions(sessions.filter((item) => item.completedAt !== live.completedAt))
    } else {
      const nextSession: PomodoroSession = {
        date: completedAt.slice(0, 10),
        completedAt,
        startedAt: live.startedAt,
        duration: Math.max(1, elapsedMinutes),
        durationSeconds: elapsedSeconds,
        task: live.task || task,
        kind: live.kind === 'stopwatch' ? 'stopwatch' : 'focus',
        status: 'partial',
        categoryId: live.categoryId || selectedCategoryId,
      }
      saveSessions([
        ...sessions.filter((item) => item.completedAt !== live.completedAt),
        nextSession,
      ])
    }
    setLiveSessionId(null)
  }

  function beginEditSession(item: PomodoroSession) {
    setEditingSessionId(item.completedAt)
    setSessionDraft({
      ...item,
      completedAt: new Date(item.completedAt).toISOString().slice(0, 16),
    })
  }

  function saveEditedSession() {
    if (!sessionDraft || !editingSessionId) return
    const completedAt = new Date(sessionDraft.completedAt).toISOString()
    const duration = Math.max(1, Math.min(180, Number(sessionDraft.duration) || 1))
    const seconds = Math.max(0, Math.min(59, Number(sessionDraft.durationSeconds ? sessionDraft.durationSeconds % 60 : 0)))
    const durationSeconds = duration * 60 + seconds
    const updated: PomodoroSession = {
      ...sessionDraft,
      completedAt,
      startedAt: new Date(new Date(completedAt).getTime() - durationSeconds * 1000).toISOString(),
      date: completedAt.slice(0, 10),
      duration,
      durationSeconds,
    }
    saveSessions(editingSessionId === 'new'
      ? [...sessions, updated]
      : sessions.map((item) => item.completedAt === editingSessionId ? updated : item),
    )
    setEditingSessionId(null)
    setSessionDraft(null)
  }

  function haptic(pattern: number | number[] = 12) {
    if ('vibrate' in navigator) navigator.vibrate(pattern)
  }

  function showFeedback(message: string) {
    setToast(message)
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current)
    toastTimeoutRef.current = window.setTimeout(() => setToast(''), 1800)
  }

  function exportData() {
    const payload = {
      version: import.meta.env.VITE_APP_VERSION,
      exportedAt: new Date().toISOString(),
      settings,
      sessions,
      tasks,
      notes,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `pomofree-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    showFeedback('Backup exported')
  }

  async function importData(file: File) {
    try {
      const payload = JSON.parse(await file.text()) as {
        settings?: SettingsState
        sessions?: PomodoroSession[]
        tasks?: typeof tasks
        notes?: string
      }
      if (payload.settings) setSettings({ ...defaults, ...payload.settings })
      if (Array.isArray(payload.sessions)) {
        setSessions(payload.sessions)
        saveSessions(payload.sessions)
      }
      if (Array.isArray(payload.tasks)) {
        setTasks(payload.tasks)
        localStorage.setItem('pomofree-tasks', JSON.stringify(payload.tasks))
      }
      if (typeof payload.notes === 'string') setNotes(payload.notes)
      showFeedback('Backup imported')
    } catch {
      window.alert('The selected backup file is not valid.')
    }
  }

  function resetAllLocalData() {
    const remoteIds = sessions
      .filter((item) => item.status !== 'live')
      .map((item) => item.syncId || item.completedAt)
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('pomofree-')) localStorage.removeItem(key)
    })
    if (session && supabase && remoteIds.length > 0) {
      void supabase
        .from('pomodoro_sessions')
        .delete()
        .eq('user_id', session.user.id)
        .in('sync_id', remoteIds)
        .then(({ error }) => setSyncStatus(error ? 'error' : 'synced'))
    }
    setSettings(defaults)
    setTask('')
    setNotes('')
    setNotesTitle('Quick note')
    setTasks([])
    setSessions([])
    setCompletedToday(0)
    setMode('focus')
    setRemaining(getModeDuration(defaults, 'focus'))
    setRunning(false)
    setEndAt(null)
    setResetArmed(false)
    setResetConfirmOpen(false)
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current)
    haptic([20, 40, 20])
    showFeedback('All local data reset')
  }

  function handleResetTap() {
    haptic(8)
    setResetConfirmOpen(true)
    setResetArmed(false)
  }

  function handleConfirmResetTap() {
    haptic(resetArmed ? [20, 40, 20] : 10)
    if (!resetArmed) {
      setResetArmed(true)
      resetTimerRef.current = window.setTimeout(() => setResetArmed(false), 3000)
      return
    }
    resetAllLocalData()
  }

  async function uploadCustomSound(file: File) {
    if (file.size > 1024 * 1024) {
      window.alert('Please choose an audio file smaller than 1 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setSettings((current) => ({
        ...current,
        sound: true,
        soundName: 'custom',
        soundData: String(reader.result || ''),
      }))
    }
    reader.readAsDataURL(file)
  }

  function addTask() {
    const text = newTask.trim()
    if (!text) return
    setTasks((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        text,
        completed: false,
        categoryId: selectedCategoryId,
        dueDate: newTaskDue || undefined,
      },
    ])
    setNewTask('')
    setNewTaskDue(new Date().toISOString().slice(0, 10))
  }

  function toggleTask(id: string) {
    setTasks((current) => current.map((item) =>
      item.id === id ? { ...item, completed: !item.completed } : item,
    ))
  }

  function removeTask(id: string) {
    setTasks((current) => current.filter((item) => item.id !== id))
  }

  function toggleTaskStar(id: string) {
    setTasks((current) => current.map((item) =>
      item.id === id ? { ...item, starred: !item.starred } : item,
    ))
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => changeMode('focus')} aria-label="Go to focus timer">
          <span className="brand-mark"><span /></span>
          <span>pomofree</span>
        </button>
        <nav className="header-actions" aria-label="Application actions">
          <button className="icon-button" aria-label="Open session history" title="Session history" onClick={() => setHistoryOpen(true)}>
            <History size={18} />
          </button>
          <button
            className="icon-button"
            aria-label={settings.theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
            title={settings.theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
            onClick={() => setSettings((current) => ({
              ...current,
              theme: current.theme === 'dark' ? 'light' : 'dark',
            }))}
          >
            {settings.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="icon-button" aria-label="Open settings" title="Settings" onClick={() => setSettingsOpen(true)}>
            <Settings size={18} />
          </button>
          <button className="icon-button" aria-label="Open account" title="Account" onClick={() => setAccountOpen(true)}>
            <CircleUserRound size={18} />
          </button>
        </nav>
      </header>

      {settings.tasksWidget && (
        <aside className="productivity-widget tasks-widget" aria-label="Tasks widget">
          <div className="widget-heading">
            <span><ListTodo size={15} /> Tasks</span>
            <span className="widget-status">{tasks.filter((item) => !item.completed).length} remaining</span>
          </div>
          <div className="task-list">
            {tasks.filter((item) => !item.completed).sort((a, b) => {
              if (a.starred !== b.starred) return a.starred ? -1 : 1
              return (a.dueDate || '9999').localeCompare(b.dueDate || '9999')
            }).map((item) => (
              <div className={`task-list-item${item.completed ? ' completed' : ''}${item.starred ? ' starred' : ''}`} key={item.id}>
                <button className="task-check" onClick={() => toggleTask(item.id)} aria-label={`Complete ${item.text}`}>
                  {item.completed && <Check size={12} />}
                </button>
                <button className="task-name" onClick={() => setTask(item.text)} title="Use as current task">
                  <span>{item.text}</span>
                  {item.dueDate && <small>{new Date(`${item.dueDate}T12:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric' })}</small>}
                </button>
                <button className="task-star" onClick={() => toggleTaskStar(item.id)} aria-label={item.starred ? 'Remove priority' : 'Prioritize task'}>
                  {item.starred ? '★' : '☆'}
                </button>
                <button className="task-remove" onClick={() => removeTask(item.id)} aria-label={`Remove ${item.text}`}>
                  <X size={13} />
                </button>
              </div>
            ))}
            {tasks.some((item) => item.completed) && (
              <details className="completed-task-group">
                <summary>Completed ({tasks.filter((item) => item.completed).length})</summary>
                {tasks.filter((item) => item.completed).map((item) => (
                  <div className="task-list-item completed" key={item.id}>
                    <button className="task-check" onClick={() => toggleTask(item.id)} aria-label={`Restore ${item.text}`}><Check size={12} /></button>
                    <button className="task-name" onClick={() => setTask(item.text)}><span>{item.text}</span></button>
                    <button className="task-remove" onClick={() => removeTask(item.id)} aria-label={`Remove ${item.text}`}><X size={13} /></button>
                  </div>
                ))}
              </details>
            )}
          </div>
          <form className="add-task-form" onSubmit={(event) => {
            event.preventDefault()
            addTask()
          }}>
            <input
              value={newTask}
              onChange={(event) => setNewTask(event.target.value)}
              placeholder="Add a task"
              aria-label="New task"
            />
            <input
              className="task-due-input"
              type="date"
              value={newTaskDue}
              onChange={(event) => setNewTaskDue(event.target.value)}
              aria-label="Due date"
              title="Due date"
            />
            <button type="submit" aria-label="Add task"><Plus size={15} /></button>
          </form>
        </aside>
      )}

      {settings.notesWidget && (
        <aside className="productivity-widget notes-widget" aria-label="Notes widget">
          <div className="widget-heading">
            <span><NotebookText size={15} /> Notes</span>
            <span className="widget-status">{notesSavedAt ? `Saved ${notesSavedAt}` : 'Saved locally'}</span>
          </div>
          <input
            className="note-title"
            value={notesTitle}
            onChange={(event) => setNotesTitle(event.target.value)}
            aria-label="Note title"
            placeholder="Note title"
          />
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Quick thoughts..."
            maxLength={1200}
          />
          <div className="note-footer">
            <span>{notes.trim() ? notes.trim().split(/\s+/).length : 0} words</span>
            <button type="button" onClick={() => { setNotesTitle('Quick note'); setNotes('') }}>Clear</button>
          </div>
        </aside>
      )}

      <section className="workspace">
        <div className="mode-switch" role="tablist" aria-label="Timer mode">
          {([
            ['focus', 'Focus'],
            ['short', 'Short break'],
            ['long', 'Long break'],
            ['stopwatch', 'Stopwatch'],
          ] as [Mode, string][]).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={mode === key} className={mode === key ? 'active' : ''} onClick={() => changeMode(key)}>
              {label}
            </button>
          ))}
        </div>

        <div className="timer-stage">
          <div className="timer-ring" style={ringStyle}>
            <div className="timer-inner">
              <span className="timer-mode">
                {mode === 'short' || mode === 'long' ? <Coffee size={15} /> : <Clock3 size={15} />}
                {mode === 'focus'
                  ? 'FOCUS'
                  : mode === 'short'
                    ? 'SHORT BREAK'
                    : mode === 'long'
                      ? 'LONG BREAK'
                      : 'STOPWATCH'}
              </span>
              <time className="timer-value">
                {mode === 'stopwatch' ? formatStopwatch(remaining) : formatTime(remaining)}
              </time>
            </div>
          </div>

          <div className="timer-controls">
            <button className="control-secondary" onClick={resetTimer} aria-label="Reset timer"><RotateCcw size={20} /></button>
            <button className="control-primary" onClick={toggleTimer} aria-label={running ? 'Pause timer' : 'Start timer'}>
              {running ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
            </button>
            <button className="control-secondary" onClick={skipInterval} aria-label="Skip interval">
              <SkipForward size={20} />
            </button>
          </div>
        </div>

        <label className="task-field">
          <span>Current task</span>
          <div>
            <input value={task} onChange={(event) => setTask(event.target.value)} placeholder="What are you working on?" />
            {task && <Check size={17} />}
          </div>
          <div className="category-select-row">
            <span
              className="category-dot"
              style={{
                '--category-color':
                  settings.categories.find((category) => category.id === selectedCategoryId)?.color ||
                  settings.categories[0]?.color ||
                  '#ef7754',
              } as CSSProperties}
            />
            <select
              aria-label="Focus category"
              value={selectedCategoryId}
              onChange={(event) => {
                const category = settings.categories.find((item) => item.id === event.target.value)
                setSelectedCategoryId(event.target.value)
                haptic(6)
                showFeedback(`${category?.name || 'Category'} selected`)
              }}
            >
              {settings.categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
        </label>
        <div className="shortcut-hints" aria-label="Keyboard shortcuts">
          <Keyboard size={14} />
          <span><kbd>Space</kbd> Start / pause</span>
          <span><kbd>S</kbd> Skip</span>
          <span><kbd>R</kbd> Reset</span>
        </div>
        {(mode === 'short' || mode === 'long') && (
          <div className="break-suggestion" role="status">
            <Coffee size={16} />
            <span>{breakSuggestions[completedToday % breakSuggestions.length]}</span>
          </div>
        )}
      </section>

      <aside className="stats-panel">
        <div className="stats-heading">
          <button className="history-link" onClick={() => setHistoryOpen(true)}>
            <History size={14} /> Today
          </button>
          <span>{completedToday} session{completedToday === 1 ? '' : 's'}</span>
        </div>
        <div className="session-dots" aria-label={`${completedToday} completed sessions today`}>
          {Array.from({ length: settings.dailyGoal }, (_, index) => (
            <span key={index} className={index < completedToday ? 'done' : ''} />
          ))}
        </div>
        <div className="week-heatmap" aria-label="Focus activity for the last seven days">
          {weekHeatmap.map((count, index) => (
            <span
              key={index}
              className={count > 0 ? 'active' : ''}
              style={{ '--heat-level': Math.min(count, 4) } as CSSProperties}
              title={`${count} session${count === 1 ? '' : 's'}`}
            />
          ))}
        </div>
        <div className="goal-row">
          <span>Daily goal</span>
          <span>{Math.min(completedToday, settings.dailyGoal)} / {settings.dailyGoal}</span>
        </div>
        <div className="streak-row">
          <span>Focus streak</span>
          <strong>{focusStreak} day{focusStreak === 1 ? '' : 's'}</strong>
        </div>
        <div className="category-breakdown">
          {categoryStats.map((category) => (
            <div key={category.id}>
              <span><i style={{ background: category.color }} />{category.name}</span>
              <strong>{category.sessions}</strong>
            </div>
          ))}
        </div>
        <button className="history-mobile-link" onClick={() => setHistoryOpen(true)}>
          <History size={14} /> Session history
        </button>
      </aside>

      {settingsOpen && (
        <div className="overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSettingsOpen(false)
        }}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Timer settings">
            <div className="drawer-header">
              <h2>Settings</h2>
              <button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18} /></button>
            </div>
            <section className="settings-section">
              <h3>Timer</h3>
              {([
                ['focus', 'Focus'],
                ['short', 'Short break'],
                ['long', 'Long break'],
              ] as [keyof Pick<SettingsState, 'focus' | 'short' | 'long'>, string][]).map(([key, label]) => (
                <label className="number-setting" key={key}>
                  <span>{label}</span>
                  <div>
                    <input
                      type="number"
                      min="1"
                      max="180"
                      value={settings[key]}
                      onChange={(event) => {
                        const value = Math.max(1, Math.min(180, Number(event.target.value) || 1))
                        setSettings((current) => ({ ...current, [key]: value }))
                        if (mode === key) setRemaining(value * 60 + settings[`${key}Seconds` as 'focusSeconds' | 'shortSeconds' | 'longSeconds'] )
                      }}
                    />
                    <span>min</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={settings[`${key}Seconds` as 'focusSeconds' | 'shortSeconds' | 'longSeconds']}
                      onChange={(event) => {
                        const secondsKey = `${key}Seconds` as 'focusSeconds' | 'shortSeconds' | 'longSeconds'
                        const value = Math.max(0, Math.min(59, Number(event.target.value) || 0))
                        setSettings((current) => ({ ...current, [secondsKey]: value }))
                        if (mode === key) setRemaining(settings[key] * 60 + value)
                      }}
                    />
                    <span>sec</span>
                  </div>
                </label>
              ))}
            </section>
            <section className="settings-section">
              <h3>Preferences</h3>
              <label className="number-setting">
                <span>Daily goal</span>
                <div>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={settings.dailyGoal}
                    onChange={(event) => setSettings((current) => ({
                      ...current,
                      dailyGoal: Math.max(1, Math.min(24, Number(event.target.value) || 1)),
                    }))}
                  />
                  <span>sessions</span>
                </div>
              </label>
              <label className="toggle-setting">
                <span><Volume2 size={17} /> Sound</span>
                <span className="toggle-control">
                  <input type="checkbox" checked={settings.sound} onChange={(event) => setSettings((current) => ({ ...current, sound: event.target.checked }))} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              <label className="toggle-setting">
                <span><Clock3 size={17} /> Auto-start next interval</span>
                <span className="toggle-control">
                  <input type="checkbox" checked={settings.autoStart} onChange={(event) => setSettings((current) => ({ ...current, autoStart: event.target.checked }))} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              <label className="toggle-setting">
                <span><ListTodo size={17} /> Tasks widget</span>
                <span className="toggle-control">
                  <input type="checkbox" checked={settings.tasksWidget} onChange={(event) => setSettings((current) => ({ ...current, tasksWidget: event.target.checked }))} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              <label className="toggle-setting">
                <span><NotebookText size={17} /> Notes widget</span>
                <span className="toggle-control">
                  <input type="checkbox" checked={settings.notesWidget} onChange={(event) => setSettings((current) => ({ ...current, notesWidget: event.target.checked }))} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              <div className="sound-picker">
                <span>Timer sound</span>
                <select
                  value={settings.soundName}
                  onChange={(event) => {
                    const next = {
                      ...settings,
                      soundName: event.target.value as SettingsState['soundName'],
                    }
                    setSettings(next)
                    void playBell(next)
                  }}
                >
                  <option value="chime">Quiet Chime</option>
                  <option value="bell">Warm Bell</option>
                  <option value="glass">Soft Arrival</option>
                  <option value="drift">Calm Drift</option>
                  <option value="bowl">Singing Bowl</option>
                  <option value="wood">Soft Wood</option>
                  <option value="digital">Digital Beep</option>
                  {settings.soundName === 'custom' && <option value="custom">Custom sound</option>}
                </select>
              </div>
              <label className="volume-setting">
                <span>
                  <Volume2 size={17} />
                  Volume
                </span>
                <div className="volume-control">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={settings.soundVolume}
                    aria-label="Timer sound volume"
                    onChange={(event) => {
                      const soundVolume = Math.max(0, Math.min(100, Number(event.target.value) || 0))
                      setSettings((current) => ({ ...current, soundVolume }))
                    }}
                    onPointerUp={(event) => void playBell({
                      ...settings,
                      soundVolume: Number(event.currentTarget.value),
                    })}
                    onKeyUp={(event) => {
                      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
                        void playBell({
                          ...settings,
                          soundVolume: Number(event.currentTarget.value),
                        })
                      }
                    }}
                  />
                  <span>{settings.soundVolume}%</span>
                </div>
              </label>
              <label className="toggle-setting">
                <span><Volume2 size={17} /> Ambient sound</span>
                <span className="toggle-control">
                  <input
                    type="checkbox"
                    checked={settings.ambientEnabled}
                    onChange={(event) => setSettings((current) => ({
                      ...current,
                      ambientEnabled: event.target.checked,
                    }))}
                  />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              {settings.ambientEnabled && (
                <>
                  <div className="sound-picker">
                    <span>Ambient type</span>
                    <select
                      value={settings.ambientName}
                      onChange={(event) => setSettings((current) => ({
                        ...current,
                        ambientName: event.target.value as SettingsState['ambientName'],
                      }))}
                    >
                      <option value="rain">Soft Rain</option>
                      <option value="forest">Forest</option>
                      <option value="ocean">Ocean Waves</option>
                      <option value="fan">White Fan</option>
                      <option value="cafe">Cafe Hum</option>
                    </select>
                  </div>
                  <label className="volume-setting">
                    <span><Volume2 size={17} /> Ambient volume</span>
                    <div className="volume-control">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={settings.ambientVolume}
                        aria-label="Ambient sound volume"
                        onChange={(event) => setSettings((current) => ({
                          ...current,
                          ambientVolume: Math.max(0, Math.min(100, Number(event.target.value) || 0)),
                        }))}
                      />
                      <span>{settings.ambientVolume}%</span>
                    </div>
                  </label>
                </>
              )}
              <div className="sound-actions">
                <label className="upload-button">
                  <Upload size={16} /> Upload MP3
                  <input
                    type="file"
                    accept=".mp3,audio/mpeg,audio/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void uploadCustomSound(file)
                    }}
                  />
                </label>
                <button
                  className="preview-button"
                  type="button"
                  disabled={!settings.sound}
                  onClick={() => void playBell(settings)}
                >
                  Preview
                </button>
              </div>
              <label className="toggle-setting">
                <span><Bell size={17} /> Notifications at interval end</span>
                <span className="toggle-control">
                  <input
                    type="checkbox"
                    checked={settings.notifications}
                    onChange={(event) => {
                      if (event.target.checked) void requestNotifications()
                      else setSettings((current) => ({ ...current, notifications: false }))
                    }}
                  />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              <button className="notification-setting" onClick={() => {
                void requestNotifications()
              }}>
                <span>
                  <Bell size={17} />
                  <span className="notification-status">
                    <strong>Desktop & mobile notifications</strong>
                    <small>{getNotificationStatus()}</small>
                  </span>
                </span>
                <ChevronRight size={17} />
              </button>
              <div className="sound-picker">
                <span>Background</span>
                <select
                  value={settings.background}
                  onChange={(event) => setSettings((current) => ({
                    ...current,
                    background: event.target.value as SettingsState['background'],
                  }))}
                >
                  <option value="gradient">Soft Gradient</option>
                  <option value="sunset">Warm Sunset</option>
                  <option value="forest">Forest</option>
                  <option value="ocean">Ocean Night</option>
                  <option value="midnight">Midnight</option>
                </select>
              </div>
            </section>
            <section className="settings-section">
              <h3>Study mode</h3>
              <div className="sound-picker">
                <span>Preset</span>
                <select
                  value={settings.studyPreset}
                  onChange={(event) => {
                    const studyPreset = event.target.value as SettingsState['studyPreset']
                    setSettings((current) => {
                      if (studyPreset === 'exam') return { ...current, studyPreset, focus: 45, short: 10, long: 20, dailyGoal: 4, autoStart: true }
                      if (studyPreset === 'deep') return { ...current, studyPreset, focus: 90, short: 15, long: 30, dailyGoal: 3, autoStart: true, deepWork: true }
                      if (studyPreset === 'pomodoro') return { ...current, studyPreset, focus: 25, short: 5, long: 15, dailyGoal: 4, autoStart: true }
                      return { ...current, studyPreset }
                    })
                  }}
                >
                  <option value="pomodoro">Classic Pomodoro</option>
                  <option value="deep">Deep Study - 90 min</option>
                  <option value="exam">Exam Review - 45 min</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <label className="number-setting">
                <span>Weekly goal</span>
                <div>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={settings.weeklyGoal}
                    onChange={(event) => setSettings((current) => ({
                      ...current,
                      weeklyGoal: Math.max(1, Math.min(100, Number(event.target.value) || 1)),
                    }))}
                  />
                  <span>sessions</span>
                </div>
              </label>
              <div className="study-progress">
                <div><strong>{weekSessions.length}</strong><span>sessions / 7 days</span></div>
                <div><strong>{weekHours.toFixed(1)}h</strong><span>focused</span></div>
                <div><strong>{focusStreak}</strong><span>day streak</span></div>
              </div>
              <label className="toggle-setting">
                <span><Clock3 size={17} /> Deep Work mode</span>
                <span className="toggle-control">
                  <input type="checkbox" checked={settings.deepWork} onChange={(event) => setSettings((current) => ({ ...current, deepWork: event.target.checked }))} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              <label className="toggle-setting">
                <span><Moon size={17} /> Do Not Disturb</span>
                <span className="toggle-control">
                  <input type="checkbox" checked={settings.dnd} onChange={(event) => setSettings((current) => ({ ...current, dnd: event.target.checked }))} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
            </section>
            <section className="settings-section">
              <h3>Desktop</h3>
              <label className="toggle-setting">
                <span><Clock3 size={17} /> Start Pomofree at login</span>
                <span className="toggle-control">
                  <input
                    type="checkbox"
                    checked={settings.startLogin}
                    onChange={(event) => {
                      const startLogin = event.target.checked
                      setSettings((current) => ({ ...current, startLogin }))
                      void window.pomofreeDesktop?.setLoginStart(startLogin)
                    }}
                  />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
              <label className="toggle-setting">
                <span><RotateCcw size={17} /> Restore timer after restart</span>
                <span className="toggle-control">
                  <input type="checkbox" checked={settings.restoreSession} onChange={(event) => setSettings((current) => ({ ...current, restoreSession: event.target.checked }))} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                </span>
              </label>
            </section>
            <section className="settings-section category-settings">
              <h3>Focus categories</h3>
              <div className="category-editor">
                {settings.categories.map((category) => (
                  <div className="category-editor-row" key={category.id}>
                    <input
                      type="color"
                      value={category.color}
                      aria-label={`${category.name} color`}
                      onChange={(event) => setSettings((current) => ({
                        ...current,
                        categories: current.categories.map((item) =>
                          item.id === category.id ? { ...item, color: event.target.value } : item,
                        ),
                      }))}
                    />
                    <input
                      type="text"
                      value={category.name}
                      aria-label="Category name"
                      onChange={(event) => setSettings((current) => ({
                        ...current,
                        categories: current.categories.map((item) =>
                          item.id === category.id ? { ...item, name: event.target.value } : item,
                        ),
                      }))}
                    />
                    {settings.categories.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove ${category.name}`}
                        onClick={() => {
                          setSettings((current) => ({
                            ...current,
                            categories: current.categories.filter((item) => item.id !== category.id),
                          }))
                          haptic(8)
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="add-category-button"
                onClick={() => {
                  const id = crypto.randomUUID()
                  setSettings((current) => ({
                    ...current,
                    categories: [...current.categories, { id, name: 'New category', color: '#b8a58a' }],
                  }))
                  haptic(8)
                }}
              >
                <Plus size={15} /> Add category
              </button>
            </section>
            <section className="settings-section data-section">
              <h3>Local data</h3>
              <button
                className={`reset-data-button${resetArmed ? ' armed' : ''}`}
                onClick={handleResetTap}
                aria-label={resetArmed ? 'Confirm reset by tapping again' : 'Arm reset all local data'}
              >
                <Trash2 size={17} />
                {resetArmed ? 'Tap again within 3 seconds to reset' : 'Reset all local data'}
              </button>
              <div className="backup-actions">
                <button type="button" onClick={exportData}>Export backup</button>
                <label>
                  Import backup
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void importData(file)
                      event.target.value = ''
                    }}
                  />
                </label>
              </div>
            </section>
            <div className="app-version" aria-label={`Pomofree version ${import.meta.env.VITE_APP_VERSION}`}>
              Pomofree <span>v{import.meta.env.VITE_APP_VERSION}</span>
            </div>
          </aside>
        </div>
      )}

      {historyOpen && (
        <div className="overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setHistoryOpen(false)
        }}>
          <aside className="drawer history-drawer" role="dialog" aria-modal="true" aria-label="Session history">
            <div className="drawer-header">
              <h2>Session history</h2>
              <div className="history-header-actions">
                <button className="icon-button" onClick={() => {
                  const now = new Date()
                  const draft: PomodoroSession = {
                    date: now.toISOString().slice(0, 10),
                    completedAt: now.toISOString().slice(0, 16),
                    startedAt: now.toISOString(),
                    duration: settings.focus,
                    durationSeconds: getModeDuration(settings, 'focus'),
                    task,
                    kind: 'focus',
                    status: 'complete',
                  }
                  setEditingSessionId('new')
                  setSessionDraft(draft)
                }} aria-label="Add session"><Plus size={18} /></button>
                <button className="icon-button" onClick={() => setHistoryOpen(false)} aria-label="Close history"><X size={18} /></button>
              </div>
            </div>
            <div className="history-summary">
              <div className="history-stat-grid">
                <div>
                  <strong>{formatFocusedDuration(todaySeconds)}</strong>
                  <span>Today</span>
                </div>
                <div>
                  <strong>{formatFocusedDuration(weekSeconds)}</strong>
                  <span>7 days</span>
                </div>
                <div>
                  <strong>{studySessions.length}</strong>
                  <span>Sessions</span>
                </div>
              </div>
            </div>
            <div className="history-days" aria-label="Study time for the last seven days">
              {historyDayStats.map((day) => {
                const maxSeconds = Math.max(...historyDayStats.map((item) => item.seconds), 1)
                return (
                  <div className="history-day" key={day.key}>
                    <span>{day.label}</span>
                    <div className="history-day-bar" aria-hidden="true">
                      <span style={{ width: `${day.seconds > 0 ? Math.max(8, day.seconds / maxSeconds * 100) : 0}%` }} />
                    </div>
                    <strong>{formatFocusedDuration(day.seconds)}</strong>
                    <small>{day.sessions} session{day.sessions === 1 ? '' : 's'}</small>
                  </div>
                )
              })}
            </div>
            <div className="history-list">
              {editingSessionId === 'new' && sessionDraft && (
                <article className="history-item editing">
                  <div className="history-edit-grid">
                    <label>Task
                      <input value={sessionDraft.task} onChange={(event) => setSessionDraft({ ...sessionDraft, task: event.target.value })} />
                    </label>
                    <label>Duration
                      <div>
                        <input type="number" min="1" max="180" value={sessionDraft.duration} onChange={(event) => setSessionDraft({
                          ...sessionDraft,
                          duration: Math.max(1, Number(event.target.value) || 1),
                        })} />
                        <input type="number" min="0" max="59" value={sessionDraft.durationSeconds ? sessionDraft.durationSeconds % 60 : 0} onChange={(event) => setSessionDraft({
                          ...sessionDraft,
                          durationSeconds: sessionDraft.duration * 60 + Math.max(0, Math.min(59, Number(event.target.value) || 0)),
                        })} />
                      </div>
                      <span>min / sec</span>
                    </label>
                    <label>Date and time
                      <input type="datetime-local" value={sessionDraft.completedAt} onChange={(event) => setSessionDraft({
                        ...sessionDraft,
                        completedAt: event.target.value,
                      })} />
                    </label>
                    <label>Status
                      <select value={sessionDraft.status || 'complete'} onChange={(event) => setSessionDraft({
                        ...sessionDraft,
                        status: event.target.value as 'complete' | 'partial',
                      })}>
                        <option value="complete">Completed</option>
                        <option value="partial">Partial</option>
                      </select>
                    </label>
                  </div>
                  <div className="history-edit-actions">
                    <button className="history-save" onClick={saveEditedSession}><Check size={14} /> Save</button>
                    <button className="history-cancel" onClick={() => {
                      setEditingSessionId(null)
                      setSessionDraft(null)
                    }}>Cancel</button>
                  </div>
                </article>
              )}
              {sessions.length === 0 ? (
                <div className="history-empty">
                  <Clock3 size={24} />
                  <strong>No sessions yet</strong>
                  <p>Completed and partial study sessions will appear here.</p>
                </div>
              ) : (
                [...sessions].reverse().map((item, index) => {
                  const editing = editingSessionId === item.completedAt
                  if (editing && sessionDraft) {
                    return (
                      <article className="history-item editing" key={`${item.completedAt}-${index}`}>
                        <div className="history-edit-grid">
                          <label>
                            Task
                            <input
                              value={sessionDraft.task}
                              onChange={(event) => setSessionDraft({ ...sessionDraft, task: event.target.value })}
                            />
                          </label>
                          <label>
                            Duration
                            <div>
                              <input
                                type="number"
                                min="1"
                                max="180"
                                value={sessionDraft.duration}
                                onChange={(event) => setSessionDraft({
                                  ...sessionDraft,
                                  duration: Math.max(1, Number(event.target.value) || 1),
                                })}
                              />
                              <input
                                type="number"
                                min="0"
                                max="59"
                                value={sessionDraft.durationSeconds ? sessionDraft.durationSeconds % 60 : 0}
                                onChange={(event) => setSessionDraft({
                                  ...sessionDraft,
                                  durationSeconds: sessionDraft.duration * 60 + Math.max(0, Math.min(59, Number(event.target.value) || 0)),
                                })}
                              />
                            </div>
                            <span>min / sec</span>
                          </label>
                          <label>
                            Date and time
                            <input
                              type="datetime-local"
                              value={sessionDraft.completedAt}
                              onChange={(event) => setSessionDraft({
                                ...sessionDraft,
                                completedAt: event.target.value,
                              })}
                            />
                          </label>
                          <label>
                            Status
                            <select
                              value={sessionDraft.status || 'complete'}
                              onChange={(event) => setSessionDraft({
                                ...sessionDraft,
                                status: event.target.value as 'complete' | 'partial',
                              })}
                            >
                              <option value="complete">Completed</option>
                              <option value="partial">Partial</option>
                            </select>
                          </label>
                        </div>
                        <div className="history-edit-actions">
                          <button className="history-save" onClick={saveEditedSession}><Check size={14} /> Save</button>
                          <button className="history-cancel" onClick={() => {
                            setEditingSessionId(null)
                            setSessionDraft(null)
                          }}>Cancel</button>
                        </div>
                      </article>
                    )
                  }
                  return (
                    <article className="history-item" key={`${item.completedAt}-${index}`}>
                      <span className={`history-dot ${item.status === 'partial' ? 'partial' : ''}`} />
                      <div>
                        <strong>{item.task || 'Study session'}</strong>
                        <p>{item.status === 'partial' ? 'Partial' : 'Completed'} · {formatDuration(getSessionDurationSeconds(item))} · {new Intl.DateTimeFormat(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        }).format(new Date(item.completedAt))}</p>
                      </div>
                      <div className="history-actions">
                        <button onClick={() => beginEditSession(item)} aria-label={`Edit ${item.task || 'session'}`}><Pencil size={14} /></button>
                        <button onClick={() => {
                          saveSessions(sessions.filter((candidate) => candidate.completedAt !== item.completedAt))
                        }} aria-label={`Delete ${item.task || 'session'}`}><Trash2 size={14} /></button>
                      </div>
                    </article>
                  )
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {resetConfirmOpen && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            setResetConfirmOpen(false)
            setResetArmed(false)
          }
        }}>
          <div className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="reset-title">
            <div className="confirm-icon"><Trash2 size={21} /></div>
            <h2 id="reset-title">Reset all local data?</h2>
            <p>This removes session history, tasks, notes, settings and theme preferences. This cannot be undone.</p>
            <div className="confirm-actions">
              <button className="cancel-button" onClick={() => {
                haptic(6)
                setResetConfirmOpen(false)
                setResetArmed(false)
              }}>Cancel</button>
              <button
                className={`confirm-button${resetArmed ? ' armed' : ''}`}
                onClick={handleConfirmResetTap}
              >
                {resetArmed ? 'Confirm reset again' : 'Confirm reset'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="app-toast" role="status" aria-live="polite">
          <Check size={15} />
          <span>{toast}</span>
        </div>
      )}

      {accountOpen && (
        <div className="overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAccountOpen(false)
        }}>
          <aside className="drawer account-drawer" role="dialog" aria-modal="true" aria-label="Account">
            <div className="drawer-header">
              <h2>Account</h2>
              <button className="icon-button" onClick={() => setAccountOpen(false)} aria-label="Close account"><X size={18} /></button>
            </div>
            {session ? (
              <section className="account-content">
                <div className="account-avatar">
                  {(session.user.user_metadata?.username || session.user.user_metadata?.full_name || 'U')[0].toUpperCase()}
                </div>
                <strong>
                  {session.user.user_metadata?.username || session.user.user_metadata?.full_name || 'User'}
                </strong>
                <p className="auth-message">
                  {syncStatus === 'syncing' && 'Syncing Pomodoro sessions...'}
                  {syncStatus === 'synced' && 'Pomodoro sessions synced'}
                  {syncStatus === 'error' && (syncError || 'Cloud sync failed. Check the Supabase migration and connection.')}
                  {syncStatus === 'idle' && 'Cloud sync ready'}
                </p>
                <button
                  className="email-button"
                  type="button"
                  onClick={() => void syncSessions(session)}
                >
                  Sync now
                </button>
                <div className="account-actions">
                  <button
                    className="account-action-button"
                    type="button"
                    onClick={() => {
                      setAccountAction(accountAction === 'password' ? 'none' : 'password')
                      setAuthMessage('')
                    }}
                  >
                    Change password
                  </button>
                  <button
                    className="account-action-button danger"
                    type="button"
                    onClick={() => {
                      setAccountAction(accountAction === 'delete' ? 'none' : 'delete')
                      setAuthMessage('')
                    }}
                  >
                    Delete account
                  </button>
                </div>
                {accountAction === 'password' && (
                  <form className="account-security-form" onSubmit={(event) => {
                    event.preventDefault()
                    void changePassword()
                  }}>
                    <label htmlFor="new-password">New password</label>
                    <input
                      id="new-password"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      autoComplete="new-password"
                    />
                    <label htmlFor="confirm-password">Confirm new password</label>
                    <input
                      id="confirm-password"
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      autoComplete="new-password"
                    />
                    <button className="email-button" type="submit">Update password</button>
                  </form>
                )}
                {accountAction === 'delete' && (
                  <form className="account-security-form" onSubmit={(event) => {
                    event.preventDefault()
                    void deleteAccount()
                  }}>
                    <p className="delete-warning">
                      This permanently deletes the account, profile and cloud sessions.
                    </p>
                    <label htmlFor="delete-confirm">Type DELETE to confirm</label>
                    <input
                      id="delete-confirm"
                      type="text"
                      required
                      value={deleteConfirm}
                      onChange={(event) => setDeleteConfirm(event.target.value)}
                      placeholder="DELETE"
                    />
                    <button className="delete-account-button" type="submit">Delete permanently</button>
                  </form>
                )}
                {authMessage && <p className="auth-message">{authMessage}</p>}
                <a className="privacy-link" href={`${import.meta.env.BASE_URL}privacy.html`}>
                  Privacy policy
                </a>
                <button className="signout-button" onClick={() => void signOut()}><LogOut size={17} /> Sign out</button>
              </section>
            ) : (
              <section className="account-content">
                {!isSupabaseConfigured ? (
                  <div className="setup-note upcoming-account">
                    <strong>Cloud connection is not configured</strong>
                    <p>Add the Supabase URL and public key to <code>.env.local</code>, then restart the app.</p>
                  </div>
                ) : (
                  <>
                    <div className="auth-mode-switch" role="tablist" aria-label="Account action">
                      <button
                        type="button"
                        className={authMode === 'signin' ? 'active' : ''}
                        onClick={() => {
                          setAuthMode('signin')
                          setAuthMessage('')
                        }}
                      >
                        Sign in
                      </button>
                      <button
                        type="button"
                        className={authMode === 'signup' ? 'active' : ''}
                        onClick={() => {
                          setAuthMode('signup')
                          setAuthMessage('')
                        }}
                      >
                        Create account
                      </button>
                    </div>
                    <form onSubmit={submitPasswordAuth}>
                      <label htmlFor="username">Username</label>
                      <input
                        id="username"
                        type="text"
                        required
                        minLength={3}
                        maxLength={30}
                        pattern="[A-Za-z0-9_-]{3,30}"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        placeholder="your_username"
                        autoComplete="username"
                      />
                      {authMode === 'signup' && usernameStatus !== 'idle' && (
                        <p className={`username-status ${usernameStatus}`} role="status">
                          {usernameStatus === 'checking' && 'Checking availability...'}
                          {usernameStatus === 'available' && 'Username is available'}
                          {usernameStatus === 'taken' && 'Username is already taken'}
                          {usernameStatus === 'invalid' && 'Use 3-30 letters, numbers, underscores or hyphens'}
                        </p>
                      )}
                      <label htmlFor="password">Password</label>
                      <input
                        id="password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="At least 6 characters"
                        autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                      />
                      <label className="stay-signed-in">
                        <input
                          type="checkbox"
                          checked={staySignedIn}
                          onChange={(event) => {
                            const next = event.target.checked
                            setStaySignedIn(next)
                            setAuthPersistence(next)
                          }}
                        />
                        <span>Stay signed in</span>
                      </label>
                      <button className="email-button" type="submit">
                        {authMode === 'signin' ? 'Sign in' : 'Create account'}
                      </button>
                    </form>
                    {authMessage && <p className="auth-message">{authMessage}</p>}
                  </>
                )}
              </section>
            )}
          </aside>
        </div>
      )}
    </main>
  )
}

export default App
