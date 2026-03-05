import { useState, useEffect, useCallback, useRef } from 'react'
import { ENGINEERS, ENGINEER_IDS, CLIENTS } from '../config'
import { logDailySessions } from '../services/airtable'
import ConfirmModal from './ConfirmModal'

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return { h, m: String(m).padStart(2, '0'), s: String(s).padStart(2, '0') }
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 ml-0.5">
      <path d="M8 5v14l11-7z" />
    </svg>
  )
}
function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  )
}
function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
      <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z" />
    </svg>
  )
}

const STORAGE_KEY = 'dobot_stopwatches'

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    return JSON.parse(raw).map((sw) => ({ ...sw, running: false }))
  } catch {
    return []
  }
}

const _stored = loadFromStorage()
let nextId = _stored.length > 0 ? Math.max(..._stored.map((sw) => sw.id)) + 1 : 1

function StopwatchCard({ sw, onStart, onPause, onReset, onRemove }) {
  const [hovered, setHovered] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const { h, m, s } = formatTime(sw.elapsed)

  return (
    <div
      className="relative bg-gray-800 rounded-2xl px-6 py-5 flex flex-col items-center gap-3 w-44"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {hovered && (
        <button
          onClick={() => onRemove(sw.id)}
          className="absolute top-2 right-2 w-5 h-5 flex items-center justify-center rounded-full bg-gray-700 hover:bg-red-700 text-gray-400 hover:text-white text-xs transition-colors"
        >
          ✕
        </button>
      )}

      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider truncate max-w-full text-center">
        {sw.client}
      </span>

      <div className="flex items-end gap-1 tabular-nums">
        {h > 0 && (
          <>
            <span className="text-3xl font-bold text-white leading-none">{h}</span>
            <span className="text-xs text-gray-500 mb-1">hr</span>
          </>
        )}
        <span className="text-3xl font-bold text-white leading-none">{m}</span>
        <span className="text-xs text-gray-500 mb-1">min</span>
        <span className="text-3xl font-bold text-white leading-none">{s}</span>
        <span className="text-xs text-gray-500 mb-1">sec</span>
      </div>

      <div className="h-2 flex items-center">
        {sw.running && (
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
          </span>
        )}
      </div>

      <div className="flex items-center gap-6">
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setConfirmReset(false)}
              className="text-xs text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => { onReset(sw.id); setConfirmReset(false) }}
              className="text-xs text-red-400 hover:text-red-300 font-medium transition-colors"
            >
              Reset
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmReset(true)}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-700 hover:bg-gray-600 text-gray-400 hover:text-white transition-colors"
            title="Reset to 0"
          >
            <ResetIcon />
          </button>
        )}
        <button
          onClick={() => sw.running ? onPause(sw.id) : onStart(sw.id)}
          className="w-12 h-12 flex items-center justify-center rounded-full bg-purple-600 hover:bg-purple-500 text-white transition-colors"
        >
          {sw.running ? <PauseIcon /> : <PlayIcon />}
        </button>
      </div>
    </div>
  )
}

function AddCard({ availableClients, onAdd }) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState('')

  function handleAdd() {
    if (!selected) return
    onAdd(selected)
    setSelected('')
    setOpen(false)
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-44 min-h-[172px] flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-700 hover:border-blue-500 text-gray-500 hover:text-blue-400 transition-colors gap-2"
      >
        <span className="text-2xl leading-none">+</span>
        <span className="text-xs">Add Client</span>
      </button>
    )
  }

  return (
    <div className="w-44 bg-gray-800 rounded-2xl p-4 flex flex-col gap-3 min-h-[172px] justify-center">
      <select
        autoFocus
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        className="w-full rounded-lg bg-gray-700 border border-gray-600 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
      >
        <option value="">Pick client...</option>
        {availableClients.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      <div className="flex gap-2">
        <button
          onClick={() => { setOpen(false); setSelected('') }}
          className="flex-1 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 text-xs transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleAdd}
          disabled={!selected}
          className="flex-1 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-40 transition-colors"
        >
          Add
        </button>
      </div>
    </div>
  )
}

export default function StopwatchBoard() {
  const [stopwatches, setStopwatches] = useState(() => loadFromStorage())
  const [engineer, setEngineer] = useState('')
  const [removeTarget, setRemoveTarget] = useState(null)
  const [confirmLog, setConfirmLog] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)

  const [pendingSnapshot, setPendingSnapshot] = useState(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stopwatches))
  }, [stopwatches])

  useEffect(() => {
    const hasTime = stopwatches.some((sw) => sw.elapsed > 0)
    if (!hasTime) return
    const handler = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [stopwatches])

  useEffect(() => {
    const interval = setInterval(() => {
      setStopwatches((prev) =>
        prev.map((sw) => sw.running ? { ...sw, elapsed: sw.elapsed + 1 } : sw)
      )
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const addStopwatch = useCallback((client) => {
    setStopwatches((prev) => [...prev, { id: nextId++, client, elapsed: 0, running: false }])
    setResult(null)
  }, [])

  // Exactly one running at a time: target = true, all others = false
  const startSw = useCallback((id) => {
    setStopwatches((prev) => prev.map((sw) => ({ ...sw, running: sw.id === id })))
  }, [])

  const pauseSw = useCallback((id) => {
    setStopwatches((prev) => prev.map((sw) => sw.id === id ? { ...sw, running: false } : sw))
  }, [])

  const resetSw = useCallback((id) => {
    setStopwatches((prev) => prev.map((sw) => sw.id === id ? { ...sw, elapsed: 0, running: false } : sw))
  }, [])

  const doRemove = useCallback(() => {
    setStopwatches((prev) => prev.filter((sw) => sw.id !== removeTarget))
    setRemoveTarget(null)
  }, [removeTarget])

  const refresh = useCallback(() => {
    setStopwatches([])
    setResult(null)
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  function handleEngineerChange(name) {
    setEngineer(name)
    setResult(null)
    setStopwatches((prev) => prev.map((sw) => ({ ...sw, running: false })))
  }

  async function submitSnapshot(snapshot) {
    setSubmitting(true)
    setResult(null)
    const engineerId = ENGINEER_IDS[engineer]
    const res = await logDailySessions(engineerId, snapshot.filter((sw) => sw.elapsed > 0))
    setSubmitting(false)
    setResult(res)
    if (res.success) {
      setPendingSnapshot(null)
      setStopwatches((prev) => prev.map((sw) => ({ ...sw, elapsed: 0, running: false })))
    }
  }

  function handleLog() {
    setConfirmLog(false)

    const captured = stopwatches.map((sw) => ({ ...sw, running: false }))
    setStopwatches(captured)
    setPendingSnapshot(captured)
    submitSnapshot(captured)
  }

  const activeClients = new Set(stopwatches.map((sw) => sw.client))
  const availableClients = CLIENTS.filter((c) => !activeClients.has(c))
  const hasLoggable = stopwatches.some((sw) => sw.elapsed > 0)
  const canLog = engineer && hasLoggable && !submitting

  return (
    <div className="fixed inset-0 bg-gray-900 text-gray-100 flex flex-col overflow-hidden">
      <header className="px-6 py-4 border-b border-gray-800 flex-shrink-0">
        <h1 className="text-lg font-bold tracking-tight">DobotAI Time Tracker</h1>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6 overflow-hidden">
        {stopwatches.length === 0 && (
          <div className="flex flex-col items-center gap-4">
            <p className="text-gray-500 text-sm">No timers yet.</p>
            {availableClients.length > 0 && (
              <AddCard availableClients={availableClients} onAdd={addStopwatch} />
            )}
          </div>
        )}

        {stopwatches.length > 0 && (
          <div
            className="flex flex-wrap justify-center gap-4"
            style={{ maxWidth: 'calc(4 * 11rem + 3 * 1rem)' }}
          >
            {stopwatches.map((sw) => (
              <StopwatchCard
                key={sw.id}
                sw={sw}
                onStart={startSw}
                onPause={pauseSw}
                onReset={resetSw}
                onRemove={setRemoveTarget}
              />
            ))}
            {availableClients.length > 0 && (
              <AddCard availableClients={availableClients} onAdd={addStopwatch} />
            )}
          </div>
        )}

        {result && (
          <div className={`rounded-xl px-4 py-3 text-sm font-medium w-full max-w-md text-center ${result.success ? 'bg-green-900 text-green-200' : 'bg-red-900 text-red-200'}`}>
            {result.success ? 'Logged successfully!' : `Error: ${result.error}`}
            {!result.success && pendingSnapshot && (
              <button onClick={() => submitSnapshot(pendingSnapshot)} className="ml-3 underline">Retry</button>
            )}
          </div>
        )}
      </div>

      <div className="flex-shrink-0 flex justify-center pb-6">
        <div className="flex gap-3 items-center bg-gray-800 rounded-2xl px-4 py-3 shadow-2xl border border-gray-700">
          <select
            value={engineer}
            onChange={(e) => handleEngineerChange(e.target.value)}
            disabled={submitting}
            className="rounded-xl bg-gray-700 border border-gray-600 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none disabled:opacity-50 min-w-[160px]"
          >
            <option value="">Select engineer...</option>
            {ENGINEERS.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>
          <button
            onClick={refresh}
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-300 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Reset
          </button>
          <button
            onClick={() => setConfirmLog(true)}
            disabled={!canLog}
            className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? 'Logging...' : 'Log'}
          </button>
        </div>
      </div>

      {removeTarget !== null && (
        <ConfirmModal
          title="Remove Timer"
          message={`Remove timer for ${stopwatches.find((s) => s.id === removeTarget)?.client}? Time will be lost.`}
          confirmLabel="Remove"
          cancelLabel="Keep"
          onConfirm={doRemove}
          onCancel={() => setRemoveTarget(null)}
        />
      )}

      {confirmLog && (
        <ConfirmModal
          title="Log Sessions"
          message={`Log ${stopwatches.filter((s) => s.elapsed > 0).length} client timer(s) for ${engineer}?`}
          confirmLabel="Log"
          cancelLabel="Cancel"
          onConfirm={handleLog}
          onCancel={() => setConfirmLog(false)}
        />
      )}
    </div>
  )
}
