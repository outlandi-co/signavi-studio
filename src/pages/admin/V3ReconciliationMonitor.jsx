import { useCallback, useEffect, useState } from "react"

const ENDPOINT =
  "https://signavi-backend.onrender.com/api/notifications/v3/reconciliation"

const PAGE_SIZE = 5

export default function V3ReconciliationMonitor() {
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [cursor, setCursor] = useState(null)
  const [history, setHistory] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)

  const load = useCallback(async (signal) => {
    try {
      const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken")

      if (!token) {
        throw new Error("Administrator login required.")
      }

      const url = new URL(ENDPOINT)
      url.searchParams.set("pageSize", String(PAGE_SIZE))

      if (cursor) {
        url.searchParams.set("cursor", cursor)
      }

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`
        },
        signal
      })

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Your admin session has expired.")
        }

        if (response.status === 403) {
          throw new Error("Administrator access is required.")
        }

        throw new Error(`Monitor request failed (${response.status}).`)
      }

      const payload = await response.json()

      if (
        payload?.success !== true ||
        !Array.isArray(payload?.data?.operations) ||
        !payload?.data?.pagination
      ) {
        throw new Error("Unexpected monitor response.")
      }

      if (!signal.aborted) {
        setError("")
        setResult(payload.data)
      }
    } catch (err) {
      if (!signal.aborted) {
        setResult(null)
        setError(err.message || "Unable to load reconciliation data.")
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false)
      }
    }
  }, [cursor])

  useEffect(() => {
    const controller = new AbortController()

    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        return load(controller.signal)
      }
    })

    return () => controller.abort()
  }, [load, refreshKey])

  const nextPage = () => {
    const next = result?.pagination?.nextCursor

    if (!next) return

    setLoading(true)
    setError("")
    setHistory(previous => [...previous, cursor])
    setCursor(next)
  }

  const previousPage = () => {
    if (history.length === 0) return

    setLoading(true)
    setError("")
    setCursor(history[history.length - 1])
    setHistory(previous => previous.slice(0, -1))
  }

  const refresh = () => {
    setLoading(true)
    setError("")
    setCursor(null)
    setHistory([])
    setRefreshKey(previous => previous + 1)
  }

  const operations = result?.operations || []
  const total = result?.totalRequiringReconciliation

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-cyan-400">
              SIGNAVI ADMIN
            </p>
            <h1 className="text-2xl font-bold">
              V3 Reconciliation Monitor
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Read-only production reconciliation monitoring
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="rounded-lg bg-cyan-600 px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            Refresh
          </button>
        </header>

        {error && (
          <div role="alert" className="rounded-lg border border-red-700 p-4 text-red-300">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
          <p className="text-sm text-slate-400">
            Production operations requiring reconciliation
          </p>
          <p className="mt-2 text-4xl font-bold">
            {loading ? "..." : error ? "Unavailable" : total}
          </p>
        </section>

        <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
          <h2 className="mb-4 text-lg font-semibold">
            Reconciliation Cases
          </h2>

          {loading ? (
            <p role="status">Loading reconciliation data...</p>
          ) : error ? (
            <p>Unable to display cases.</p>
          ) : operations.length === 0 ? (
            <p className="text-emerald-400">
              No reconciliation cases found.
            </p>
          ) : (
            <div className="space-y-3">
              {operations.map((operation, index) => (
                <article
                  key={operation._id || operation.orderId || index}
                  className="rounded-lg border border-slate-700 p-4"
                >
                  <p className="font-medium break-all">
                    Order: {operation.orderId || "Unknown"}
                  </p>
                  <p className="text-sm text-amber-300">
                    Status: {operation.status || "Unknown"}
                  </p>
                  <p className="text-sm text-slate-400">
                    Updated: {operation.updatedAt
                      ? new Date(operation.updatedAt).toLocaleString()
                      : "Unknown"}
                  </p>
                </article>
              ))}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={previousPage}
              disabled={loading || history.length === 0}
              className="rounded-lg border border-slate-600 px-4 py-2 disabled:opacity-40"
            >
              Previous
            </button>

            <span className="text-sm text-slate-400">
              Page {history.length + 1}
            </span>

            <button
              type="button"
              onClick={nextPage}
              disabled={loading || !result?.pagination?.hasMore ||
                !result?.pagination?.nextCursor}
              className="rounded-lg border border-slate-600 px-4 py-2 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}
