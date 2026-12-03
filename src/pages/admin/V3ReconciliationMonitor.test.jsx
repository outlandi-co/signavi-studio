/* @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import V3ReconciliationMonitor from "./V3ReconciliationMonitor"

const response = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => ({ success: true, data })
})

const page = (operations = [], pagination = {}) => ({
  totalRequiringReconciliation: operations.length,
  operations,
  pagination: {
    pageSize: 5,
    hasMore: false,
    nextCursor: null,
    ...pagination
  }
})

describe("V3 Reconciliation Monitor", () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem("adminToken", "test-token-only")
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
    sessionStorage.clear()
  })

  it("displays zero reconciliation cases", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(page()))
    vi.stubGlobal("fetch", fetchMock)

    render(<V3ReconciliationMonitor />)

    expect(await screen.findByText("No reconciliation cases found."))
      .toBeTruthy()

    expect(screen.getByText("0")).toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("pageSize=5"),
      expect.objectContaining({
        method: "GET",
        headers: {
          Authorization: "Bearer test-token-only"
        }
      })
    )
  })

  it("displays an expired-session error on HTTP 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401
      })
    )

    render(<V3ReconciliationMonitor />)

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Your admin session has expired."
    )
  })

  it("supports next and previous cursor pagination", async () => {
    const firstPage = page(
      [{ orderId: "TEST-001", status: "reconciliation_required" }],
      { hasMore: true, nextCursor: "test-cursor-2" }
    )

    const secondPage = page([
      { orderId: "TEST-002", status: "reconciliation_required" }
    ])

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response(firstPage))
      .mockResolvedValueOnce(response(secondPage))
      .mockResolvedValueOnce(response(firstPage))

    vi.stubGlobal("fetch", fetchMock)

    render(<V3ReconciliationMonitor />)

    expect(await screen.findByText("Order: TEST-001")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Next" }))

    expect(await screen.findByText("Order: TEST-002")).toBeTruthy()

    expect(fetchMock.mock.calls[1][0])
      .toContain("cursor=test-cursor-2")

    fireEvent.click(screen.getByRole("button", { name: "Previous" }))

    expect(await screen.findByText("Order: TEST-001")).toBeTruthy()
  })

  it("refreshes reconciliation information", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(page()))
    vi.stubGlobal("fetch", fetchMock)

    render(<V3ReconciliationMonitor />)

    await screen.findByText("No reconciliation cases found.")

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
  })
})