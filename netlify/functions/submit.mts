import { getStore } from "@netlify/blobs"
import type { Config } from "@netlify/functions"

const ID = /^[A-Za-z0-9-]{4,64}$/

export default async (req: Request) => {
  let body: any
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const assignment = String(body?.assignment ?? "")
  const subId = String(body?.subId ?? "")
  const name = String(body?.name ?? "").trim()
  if (!ID.test(assignment) || !ID.test(subId)) {
    return Response.json({ error: "Invalid assignment or submission id" }, { status: 400 })
  }
  if (!name || name.length > 80) {
    return Response.json({ error: "Name is required" }, { status: 400 })
  }

  const clips = Array.isArray(body.clips)
    ? body.clips.slice(0, 40).map((c: any) => ({
        id: String(c?.id ?? "").slice(0, 40),
        label: String(c?.label ?? "").slice(0, 80),
        secs: Number(c?.secs) || 0,
        takes: Number(c?.takes) || 1,
      }))
    : []

  const record = {
    assignment,
    subId,
    name,
    title: String(body.title ?? "").slice(0, 200),
    text: String(body.text ?? "").slice(0, 20000),
    clips,
    submittedAt: new Date().toISOString(),
  }

  const store = getStore({ name: "submissions", consistency: "strong" })
  await store.setJSON(`${assignment}/${subId}`, record)
  return Response.json({ ok: true })
}

export const config: Config = { path: "/api/submit", method: "POST" }
