/* Converts a TikTok JSON export into the Instagram layout the analyzer already reads. */
import JSZip from "jszip";

type Msg = { Date?: string; From?: string; Content?: string };

// Finds a key at any depth, because TikTok has renamed the wrapper sections over time.
function find(obj: any, names: string[]): any {
  if (!obj || typeof obj !== "object") return;
  for (const [k, v] of Object.entries(obj)) {
    if (names.includes(k) && v) return v;
    const hit = find(v, names);
    if (hit !== undefined) return hit;
  }
}

async function readTikTok(files: File[]): Promise<any> {
  for (const f of files) {
    const texts: Array<() => Promise<string>> = [];
    if (/\.zip$/i.test(f.name)) {
      const z = await JSZip.loadAsync(f);
      z.file(/(^|\/)user_data[^/]*\.json$/i).forEach((o) => texts.push(() => o.async("string")));
    } else if (/\.json$/i.test(f.name) && !/^message_\d+\.json$/i.test(f.name)) {
      texts.push(() => f.text());
    }
    for (const text of texts) {
      try {
        const json = JSON.parse(await text());
        if (find(json, ["ChatHistory"])) return json;
      } catch {
        /* not JSON we can use */
      }
    }
  }
  return null;
}

async function toInstagramZip(json: any): Promise<File> {
  const chats = Object.entries(find(json, ["ChatHistory"]) as Record<string, Msg[]>);
  let me: string = find(json, ["userName", "Username"]) || "";
  if (!me) {
    const seen: Record<string, number> = {};
    chats.forEach(([, m]) => new Set(m.map((x) => x.From)).forEach((n) => (seen[n!] = (seen[n!] || 0) + 1)));
    me = Object.keys(seen).sort((a, b) => seen[b] - seen[a])[0] || "You";
  }
  const zip = new JSZip();
  chats.forEach(([heading, msgs], i) => {
    const title = heading.replace(/^Chat History with\s*/i, "").replace(/:+$/, "");
    const names = [...new Set([me, title, ...msgs.map((m) => m.From || "")])].filter(Boolean);
    const messages = msgs.map((m) => {
      const content = m.Content || "";
      const isShare = /^https?:\/\/\S*tiktok\S*$/i.test(content.trim());
      // TikTok dates are UTC, written as "YYYY-MM-DD HH:MM:SS".
      const when = (m.Date || "").replace(" UTC", "").replace(" ", "T") + "Z";
      return {
        sender_name: m.From || "",
        timestamp_ms: Date.parse(when) || 0,
        content,
        share: isShare ? { link: content } : undefined,
      };
    });
    zip.file(
      `messages/inbox/tiktok_${i}/message_1.json`,
      JSON.stringify({ title, participants: names.map((name) => ({ name })), messages }),
    );
  });
  return new File([await zip.generateAsync({ type: "blob" })], "tiktok.zip");
}

/** Intercepts file picks on the stage and swaps a TikTok export for a converted one. */
export function attachTikTok(stage: HTMLElement) {
  const passed = new WeakSet<Event>();
  const onChange = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (passed.has(e) || input.type !== "file" || !input.files?.length) return;
    e.stopPropagation();
    const status = stage.querySelector("#msg");
    if (status) status.textContent = "Reading your export…";
    try {
      const json = await readTikTok([...input.files]);
      if (json) {
        const dt = new DataTransfer();
        dt.items.add(await toInstagramZip(json));
        input.files = dt.files;
      }
    } catch {
      /* fall through: the analyzer shows its own error */
    }
    const again = new Event("change", { bubbles: true });
    passed.add(again);
    input.dispatchEvent(again);
  };
  stage.addEventListener("change", onChange, true);
  return () => stage.removeEventListener("change", onChange, true);
}
