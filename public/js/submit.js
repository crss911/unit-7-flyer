// Shared "hand in" helper for every assignment page.
// HW.submit({ assignment, title, name, text, clips: [{id,label,blob,secs,takes}], onProgress })
window.HW = {
  async submit({ assignment, title, name, text, clips, onProgress }) {
    const subId = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
    const list = clips || [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (onProgress) onProgress(`Uploading recording ${i + 1}/${list.length}…`);
      const res = await fetch(`/api/audio?sub=${encodeURIComponent(subId)}&clip=${encodeURIComponent(c.id)}`, {
        method: "POST",
        headers: { "content-type": (c.blob.type || "audio/webm").split(";")[0] },
        body: c.blob,
      });
      if (!res.ok) throw new Error("Upload failed (" + res.status + ")");
    }
    if (onProgress) onProgress("Sending your answers…");
    const res = await fetch("/api/submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        assignment, title, name, text, subId,
        clips: list.map((c) => ({ id: c.id, label: c.label, secs: c.secs, takes: c.takes })),
      }),
    });
    if (!res.ok) throw new Error("Submit failed (" + res.status + ")");
    return subId;
  },
};
