import { getStore } from "@netlify/blobs"
import type { Config } from "@netlify/functions"

const SUB_KEY = /^[A-Za-z0-9-]{4,64}\/[A-Za-z0-9-]{4,64}$/
const AUDIO_KEY = /^[A-Za-z0-9-]{4,64}\/[A-Za-z0-9_-]{1,40}$/

function authorised(req: Request): Response | null {
  const expected = Netlify.env.get("TEACHER_PASSWORD")
  if (!expected) return Response.json({ error: "TEACHER_PASSWORD is not set" }, { status: 500 })
  const given = req.headers.get("x-teacher-password") ?? ""
  if (given.length !== expected.length) return Response.json({ error: "Wrong password" }, { status: 401 })
  let diff = 0
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i)
  return diff === 0 ? null : Response.json({ error: "Wrong password" }, { status: 401 })
}

export default async (req: Request) => {
  const denied = authorised(req)
  if (denied) return denied

  const url = new URL(req.url)
  const submissions = getStore({ name: "submissions", consistency: "strong" })
  const audio = getStore({ name: "audio", consistency: "strong" })

  // Play one recording
  if (url.pathname.endsWith("/audio")) {
    const key = url.searchParams.get("key") ?? ""
    if (!AUDIO_KEY.test(key)) return Response.json({ error: "Invalid key" }, { status: 400 })
    const entry = await audio.getWithMetadata(key, { type: "arrayBuffer" })
    if (entry === null) return Response.json({ error: "Not found" }, { status: 404 })
    const type = String((entry.metadata as any)?.contentType || "audio/webm")
    return new Response(entry.data as ArrayBuffer, { headers: { "content-type": type, "cache-control": "private, no-store" } })
  }

  // Delete one submission and its recordings
  if (req.method === "DELETE") {
    const key = url.searchParams.get("key") ?? ""
    if (!SUB_KEY.test(key)) return Response.json({ error: "Invalid key" }, { status: 400 })
    const subId = key.split("/")[1]
    const { blobs } = await audio.list({ prefix: `${subId}/` })
    await Promise.all(blobs.map((b) => audio.delete(b.key)))
    await submissions.delete(key)
    return Response.json({ ok: true })
  }

  // List all submissions, newest first
  const { blobs } = await submissions.list()
  const rows = await Promise.all(blobs.map((b) => submissions.get(b.key, { type: "json" })))
  const list = rows
    .filter(Boolean)
    .sort((a: any, b: any) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
  return Response.json({ submissions: list })
}

export const config: Config = {
  path: ["/api/teacher/submissions", "/api/teacher/audio"],
  method: ["GET", "DELETE"],
}
