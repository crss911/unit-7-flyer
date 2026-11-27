import { getStore } from "@netlify/blobs"
import type { Config } from "@netlify/functions"

const SUB = /^[A-Za-z0-9-]{4,64}$/
const CLIP = /^[A-Za-z0-9_-]{1,40}$/
const MAX_BYTES = 4 * 1024 * 1024

export default async (req: Request) => {
  const url = new URL(req.url)
  const sub = url.searchParams.get("sub") ?? ""
  const clip = url.searchParams.get("clip") ?? ""
  if (!SUB.test(sub) || !CLIP.test(clip)) {
    return Response.json({ error: "Invalid id" }, { status: 400 })
  }

  const data = await req.arrayBuffer()
  if (data.byteLength === 0) return Response.json({ error: "Empty recording" }, { status: 400 })
  if (data.byteLength > MAX_BYTES) return Response.json({ error: "Recording too long" }, { status: 413 })

  const contentType = (req.headers.get("content-type") || "audio/webm").split(";")[0].slice(0, 40)
  if (!contentType.startsWith("audio/")) {
    return Response.json({ error: "Not an audio file" }, { status: 415 })
  }

  const store = getStore({ name: "audio", consistency: "strong" })
  await store.set(`${sub}/${clip}`, data, { metadata: { contentType } })
  return Response.json({ ok: true })
}

export const config: Config = { path: "/api/audio", method: "POST" }
