/* Chat Wrapped analysis engine, adapted from the user's uploaded standalone page. */
import JSZip from "jszip";
import { downloadImage, shareImage } from "./chat-wrapped-sharing";

export function mountChatWrapped(stage) {
  const $ = (s) => stage.querySelector(s),
    sl = $("#sl");
  let E = null,
    slides = [],
    i = 0,
    mode = "land",
    swiped = false;
  let closeShare = null;
  let exitAnimation = null;
  const countFrames = new Set();
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fix = (s) => {
    try {
      return decodeURIComponent(escape(s));
    } catch (e) {
      return s;
    }
  };
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
  const yr = (t) => new Date(t).getFullYear(),
    fmt = (n) => n.toLocaleString();
  const hl = (h) => (h % 12 || 12) + (h < 12 ? " AM" : " PM");
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  async function parse(entries) {
    const X = { msg: [] },
      th = {};
    for (const e of entries) {
      const p = e.path.toLowerCase().replace(/\\/g, "/");
      const m = p.match(/messages\/inbox\/([^/]+)\/message_\d+\.json$/);
      if (!m) continue;
      let j;
      try {
        j = JSON.parse(await e.text());
      } catch (x) {
        continue;
      }
      const k = m[1],
        t = (th[k] = th[k] || {
          title: fix(j.title || k),
          ps: (j.participants || []).map((x) => fix(x.name)),
        });
      (j.messages || []).forEach((x) =>
        X.msg.push({
          t: x.timestamp_ms,
          s: fix(x.sender_name || ""),
          k,
          c: fix(x.content || ""),
          r: (x.reactions || []).length,
          sh: x.share ? 1 : 0,
          ca: x.call_duration || 0,
          p: (x.photos || []).length,
          v: (x.videos || []).length,
          au: x.audio_files ? 1 : 0,
        }),
      );
    }
    const c = {};
    Object.values(th).forEach((t) => t.ps.forEach((n) => (c[n] = (c[n] || 0) + 1)));
    X.me = Object.keys(c).sort((a, b) => c[b] - c[a])[0] || "";
    X.th = th;
    X.msg = X.msg.filter((x) => x.t > 0);
    return X;
  }

  function demo() {
    const fr = ["Alex", "Sam", "Jordan", "Riley", "Casey"];
    const T = () => {
      const d = new Date(2026, 0, 1 + Math.floor(Math.random() * 340));
      d.setHours(
        [21, 22, 23, 20, 13, 8, 0, 22][Math.floor(Math.random() * 8)],
        Math.floor(Math.random() * 60),
      );
      return d.getTime();
    };
    const X = { msg: [], me: "You", th: {} };
    fr.forEach((f, k) => {
      X.th["d" + k] = { title: f, ps: ["You", f] };
      const c = Math.floor(900 / Math.pow(k + 1, 1.2));
      for (let n = 0; n < c; n++)
        X.msg.push({ t: T(), s: Math.random() < 0.5 ? "You" : f, k: "d" + k });
    });
    X.th.g0 = { title: "Weekend Plans", ps: ["You", "Alex", "Sam", "Jordan"] };
    for (let n = 0; n < 300; n++)
      X.msg.push({ t: T(), s: ["You", "Alex", "Sam", "Jordan"][n % 4 ? 1 + (n % 3) : 0], k: "g0" });
    X.msg.forEach((m) => {
      m.p = Math.random() < 0.05 ? 1 : 0;
      m.au = Math.random() < 0.03 ? 1 : 0;
      m.c =
        Math.random() < 0.5
          ? "haha that is so true 😂 lets go tomorrow"
          : "okay see you tonight 🔥";
      m.r = Math.random() < 0.1 ? 1 : 0;
      m.sh = Math.random() < 0.08 ? 1 : 0;
    });
    return X;
  }

  const LX = {
    pl: /\b(?:(?:ha){2,}h?|he(?:he)+|lol+|lmao|lmfao|bruh|jk|shut up|idiot|loser|silly|nerd|dying)\b|[😂🤣😭💀😜😝😏🙄]/iu,
    fu: /\b(?:let'?s go|party|tonight|weekend|trip|movie|drinks?|concert|fun|excited|can'?t wait|hyped?|birthday|vibes?|hang ?out|club|beach)\b|[🎉🔥🥳✨🍻🍕🎶🎮]|!{2,}/iu,
    em: /\b(?:love you|miss you|i miss|sorry|proud of you|stress(?:ed)?|anxious|sad|cry(?:ing)?|hurt|struggling|worried|scared|grateful|here for you|means a lot|depressed|lonely|overwhelmed|need to talk|vent|upset|feel(?:ing)?|hug)\b|[❤🥺😢💔🫂😞😔🥹]/iu,
    mu: /\b(?:ok(?:ay)?|k|omw|on my way|where are you|what time|wya|home|work|class|lunch|grocer(?:y|ies)|address|later|tmrw|tomorrow|outside|ready|bus|train|traffic|homework|exam|meeting|busy|free)\b/iu,
  };
  const CAT = [
    ["mu", "Mundane", "📋", "everyday logistics"],
    ["pl", "Playful", "😜", "banter & teasing"],
    ["fu", "Fun", "🎉", "plans & hype"],
    ["em", "Emotional", "💗", "feelings & support"],
  ];
  const day = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / 864e5),
    fdt = (t) =>
      new Date(t).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
  const strk = (ts) => {
    const m = new Map();
    ts.forEach((t) => m.set(day(t), t));
    const d = [...m.keys()].sort((a, b) => a - b);
    let s = 0,
      st = 0,
      b = { len: 0, s: 0, e: 0 };
    d.forEach((v, j) => {
      if (j && v - d[j - 1] === 1) s++;
      else {
        s = 1;
        st = v;
      }
      if (s > b.len) b = { len: s, s: m.get(st), e: m.get(v) };
    });
    b.days = d.length;
    return b;
  };
  const TX = {
    food: /\b(?:pizza|eat|eating|food|dinner|lunch|breakfast|hungry|restaurant|cook(?:ing)?|coffee|brunch|snack|recipe|cafe|sushi|burger|boba)\b/iu,
    music: /\b(?:songs?|music|playlist|concert|album|spotify|singer|band|lyrics|gig)\b/iu,
    shows: /\b(?:movies?|film|show|series|netflix|episode|season|anime|watch(?:ing)?|trailer)\b/iu,
    gaming: /\b(?:games?|gaming|valorant|minecraft|fortnite|ps5|xbox|steam|roblox|ranked)\b/iu,
    study:
      /\b(?:class|exams?|homework|assignment|study(?:ing)?|professor|lecture|uni|school|test|grades?|essay|deadline)\b/iu,
    work: /\b(?:work|job|boss|shift|interview|meeting|office|client|salary|intern(?:ship)?|resume|career)\b/iu,
    fitness: /\b(?:gym|workout|running|lifting|gains|protein|yoga|training|diet)\b/iu,
    travel:
      /\b(?:trip|flight|travel|hotel|airport|vacation|beach|visa|passport|holiday|booking)\b/iu,
    love: /\b(?:crush|dating|boyfriend|girlfriend|bf|gf|relationship|ex|situationship|kiss|cute)\b/iu,
    money: /\b(?:money|paid|rent|bills?|price|cheap|expensive|bought|venmo|bank|broke)\b/iu,
    sports: /\b(?:football|soccer|basketball|match|team|score|nba|nfl|cricket|tennis|league)\b/iu,
    fashion: /\b(?:outfit|dress|shoes|clothes|style|hair|makeup|haircut)\b/iu,
    tech: /\b(?:phone|iphone|laptop|app|code|coding|ai|wifi|computer|android)\b/iu,
  };
  const TN = {
    food: "🍕 Food",
    music: "🎵 Music",
    shows: "🎬 Movies & shows",
    gaming: "🎮 Gaming",
    study: "📚 School & study",
    work: "💼 Work & career",
    fitness: "🏃 Fitness",
    travel: "✈️ Travel",
    love: "💘 Crushes & dating",
    money: "💰 Money",
    sports: "⚽ Sports",
    fashion: "👗 Fashion & looks",
    tech: "💻 Tech",
  };
  function topic(s, A) {
    if (s.r < 40) return null;
    const g = A.g,
      tot = Object.values(s.t).reduce((a, b) => a + b, 0),
      e = Object.entries(s.t)
        .map(([k, v]) => [TN[k], v, v / s.r / ((g.t[k] || 0) / Math.max(g.r, 1) + 0.005)])
        .filter((x) => x[1] >= 8)
        .sort((a, b) => b[2] - a[2]);
    if (!e.length || e[0][2] < 1.8 || e[0][1] / tot < 0.3 || (e[1] && e[0][2] < e[1][2] * 1.25))
      return null;
    return e[0];
  }
  const RL = {
    ro: /\b(?:babe|baby|love you|miss you|goodnight|good night|my love|i love|handsome|gorgeous|date night|kiss(?:es)?)\b|[😘🥰😍💕😚]/iu,
    fa: /\b(?:mom|mum|mama|mommy|dad|papa|aunt|auntie|uncle|grandma|grandpa|sister|brother|sis|come home|did you eat|home soon)\b/iu,
    co: /\b(?:class|assignment|lecture|notes|project|submit|deadline|meeting|shift|boss|office|client|professor|group work|presentation|schedule)\b/iu,
  };
  function rel(s, A) {
    if (s.r < 10 || s.n < 60) return ["Acquaintance", "👋", 0, " (low confidence)"];
    const g = A.g,
      L = (k) => (s.rl[k] || 0) / s.r / ((g.rl[k] || 0) / Math.max(g.r, 1) + 0.005),
      C = (k) => (s.c[k] || 0) / s.r / ((g.c[k] || 0) / Math.max(g.r, 1) + 0.005),
      Ll = s.late / s.n / (g.late / g.n + 0.01);
    const sc = [
      ["Partner or crush", "💘", L("ro") + 0.3 * Ll + 0.3 * C("em")],
      ["Family", "🏠", L("fa") + 0.3 * C("mu")],
      ["Classmate or coworker", "🎒", L("co") + 0.3 * C("mu") - 0.3 * C("pl")],
      ["Close friend", "🫶", C("pl") + 0.3 * C("em") + 0.3 * Ll + (s.n >= 150 ? 0.4 : 0)],
    ].sort((a, b) => b[2] - a[2]);
    return [...sc[0], sc[0][2] >= 1.8 && sc[0][2] >= sc[1][2] * 1.2 ? "" : " (low confidence)"];
  }
  function analyze(y) {
    E.A = E.A || {};
    if (E.A[y]) return E.A[y];
    const S = {},
      me = E.me,
      g = { n: 0, r: 0, c: {}, t: {}, rl: {}, late: 0, md: 0, w: 0, q: 0, au: 0 },
      rp = [];
    E.msg
      .filter((m) => y === "all" || yr(m.t) == y)
      .sort((a, b) => a.t - b.t)
      .forEach((m) => {
        const s = (S[m.k] = S[m.k] || {
            k: m.k,
            n: 0,
            mi: 0,
            r: 0,
            mr: 0,
            late: 0,
            md: 0,
            q: 0,
            w: 0,
            au: 0,
            dbl: 0,
            rpM: [],
            rpT: [],
            c: {},
            mc: {},
            t: {},
            rl: {},
            days: new Map(),
            rx: null,
            pv: null,
          }),
          mi = m.s === me,
          pv = s.pv;
        s.n++;
        g.n++;
        if (mi) s.mi++;
        s.days.set(day(m.t), m.t);
        if (new Date(m.t).getHours() < 4) {
          s.late++;
          g.late++;
        }
        if (m.p || m.v || m.sh) {
          s.md++;
          g.md++;
        }
        if (m.au) {
          s.au++;
          g.au++;
        }
        if (real(m)) {
          const c = m.c,
            w = c.split(/\s+/).length;
          s.r++;
          g.r++;
          if (mi) s.mr++;
          s.w += w;
          g.w += w;
          if (c.includes("?")) {
            s.q++;
            g.q++;
          }
          for (const k in TX)
            if (TX[k].test(c)) {
              s.t[k] = (s.t[k] || 0) + 1;
              g.t[k] = (g.t[k] || 0) + 1;
            }
          for (const k in RL)
            if (RL[k].test(c)) {
              s.rl[k] = (s.rl[k] || 0) + 1;
              g.rl[k] = (g.rl[k] || 0) + 1;
            }
          for (const k in LX)
            if (LX[k].test(c)) {
              s.c[k] = (s.c[k] || 0) + 1;
              g.c[k] = (g.c[k] || 0) + 1;
              if (mi) s.mc[k] = (s.mc[k] || 0) + 1;
            }
        }
        if (pv) {
          const d = m.t - pv.t;
          if (pv.s !== m.s && d < 864e5) {
            (mi ? s.rpM : s.rpT).push(d / 6e4);
            rp.push(d / 6e4);
          } else if (mi && pv.s === m.s && d >= 3e5 && d < 864e5) s.dbl++;
        }
        if (m.r && (!s.rx || m.r > s.rx.r)) s.rx = m;
        s.pv = m;
      });
    return (E.A[y] = { S, g, gm: med(rp) });
  }
  function vibe(s, A) {
    const g = A.g,
      R = (x, t) => x / Math.max(t, 1),
      b = (v, w) => (v + 0.02) / (w + 0.02),
      r = s.r || 1,
      c = [
        [
          "Comedy Club",
          "🎭",
          "Mostly banter and laughs",
          b(R(s.c.pl || 0, r), R(g.c.pl || 0, g.r)),
        ],
        [
          "Deep Talk Society",
          "💭",
          "Real feelings get shared here",
          b(R(s.c.em || 0, r), R(g.c.em || 0, g.r)),
        ],
        [
          "Hype Squad",
          "🎉",
          "Always planning the next thing",
          b(R(s.c.fu || 0, r), R(g.c.fu || 0, g.r)),
        ],
        [
          "Logistics HQ",
          "📋",
          "Where, when, who’s bringing what",
          b(R(s.c.mu || 0, r), R(g.c.mu || 0, g.r)),
        ],
        ["Meme Dealers", "📲", "Reels, photos and links on repeat", b(R(s.md, s.n), R(g.md, g.n))],
        ["Night Shift", "🌙", "Comes alive after midnight", b(R(s.late, s.n), R(g.late, g.n))],
        ["Voice Note Club", "🎙️", "Too much to type", b(R(s.au, s.n), R(g.au, g.n))],
        ["Novelists", "📚", "Long messages, big energy", b(R(s.w, r), R(g.w, g.r))],
        ["Question Machine", "❓", "So many questions", b(R(s.q, s.n), R(g.q, g.n))],
      ],
      sp = med([...s.rpM, ...s.rpT]);
    if (sp != null && A.gm)
      c.push(["Rapid Fire", "⚡", "Replies land in minutes", A.gm / Math.max(sp, 0.5)]);
    c.sort((a, b) => b[3] - a[3]);
    return c[0][3] > 1.2
      ? c.slice(0, 3)
      : [["Easygoing Regulars", "💬", "No strong style, just steady chatting", 1]];
  }
  function cardOf(h) {
    const d = new DOMParser().parseFromString("<body>" + h, "text/html").body,
      q = (a) => d.querySelector(a),
      tx = (e) => (e ? e.textContent.trim() : ""),
      bv = (b) => (b.dataset.n ? fmt(+b.dataset.n) : tx(b)),
      bg = [...d.querySelectorAll(".big")];
    const pr = [...d.querySelectorAll(".pair>div")].map((p) => [
      tx(p.querySelector(".sub")),
      bv(p.querySelector(".big")),
    ]);
    return {
      k: tx(q(".k")),
      t: tx(q("h1,h2")),
      big: bg.length === 1 ? bv(bg[0]) : "",
      sub: tx(q(".sub")),
      rows: [...d.querySelectorAll(".row")]
        .slice(0, 6)
        .map((r) => [tx(r.querySelector("em")), tx(r.querySelector("b"))]),
      tiles: [
        ...pr,
        ...[...d.querySelectorAll(".tile")].map((t) => [
          tx(t.querySelector("span")),
          tx(t.querySelector("b")),
        ]),
      ].slice(0, 6),
      quote: tx(q(".quote")).replace(/^“|”$/g, ""),
    };
  }
  function drawCard(c, g) {
    const W = 1080,
      H = 1920,
      L = 90,
      Wd = 900,
      cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const x = cv.getContext("2d"),
      F = '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      D = F;
    const css = getComputedStyle(stage),
      color = (n) => css.getPropertyValue(n).trim();
    const C = [0, 1, 2].map((n) => color(`--story-${g % 7}-${["a", "b", "c"][n]}`)),
      gr = x.createLinearGradient(300, 0, 780, H);
    C.forEach((q, j) => gr.addColorStop(j / 2, q));
    x.fillStyle = gr;
    x.fillRect(0, 0, W, H);
    x.globalAlpha = 1;
    x.strokeStyle = color("--paper-rule");
    x.lineWidth = 1;
    for (let y = 0; y < H; y += 64) {
      x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke();
    }
    x.save();
    x.translate(W - 170, 175);
    x.rotate(0.16);
    x.fillStyle = color("--note-peach");
    x.fillRect(-60, -50, 120, 100);
    x.fillStyle = color("--tape");
    x.fillRect(-35, -62, 70, 25);
    x.restore();
    const wrap = (s, f, mw, max) => {
      x.font = f;
      const ls = [];
      let l = "";
      s.split(/\s+/).forEach((w) => {
        if (l && x.measureText(l + " " + w).width > mw) {
          ls.push(l);
          l = w;
        } else l = l ? l + " " + w : w;
      });
      if (l) ls.push(l);
      return ls.slice(0, max);
    };
    const cut = (s, f, mw) => {
      x.font = f;
      let t = s;
      while (t.length > 1 && x.measureText(t).width > mw) t = t.slice(0, -1);
      return t === s ? s : t + "…";
    };
    const run = (dr, y0) => {
      let y = 0;
      const T = (s, sz, wt, max, op, st, family = F) => {
        if (!s) return;
        const f = `${st || ""} ${wt} ${sz}px ${family}`;
        wrap(s, f, Wd, max).forEach((l) => {
          if (dr) {
            x.font = f;
            x.globalAlpha = op;
            x.fillStyle = color("--ink");
            x.textAlign = "left";
            x.fillText(l, L, y0 + y + sz);
          }
          y += sz * 1.15;
        });
        y += 20;
      };
      T((c.k || "").toUpperCase(), 34, 700, 2, 0.85);
      T(c.t, 84, 800, 4, 1, "", D);
      if (c.big) {
        let sz = 260;
        x.font = `900 ${sz}px ${D}`;
        while (sz > 80 && x.measureText(c.big).width > Wd) {
          sz -= 10;
          x.font = `900 ${sz}px ${D}`;
        }
        if (dr) {
          x.globalAlpha = 1;
          x.fillStyle = color("--ink");
          x.textAlign = "left";
          x.fillText(c.big, L, y0 + y + sz * 0.9);
        }
        y += sz + 20;
      }
      T(c.sub, 46, 400, 4, 0.9);
      (c.rows || []).forEach((r, j) => {
        if (dr) {
          x.globalAlpha = 1;
          x.fillStyle = color("--ink");
          x.textAlign = "left";
          x.font = `800 44px ${F}`;
          x.fillText(String(j + 1), L, y0 + y + 44);
          x.fillText(cut(r[0], `700 44px ${F}`, 640), L + 60, y0 + y + 44);
          x.textAlign = "right";
          x.fillText(r[1], L + Wd, y0 + y + 44);
        }
        y += 70;
      });
      if (c.tiles && c.tiles.length) {
        const w = (Wd - 24) / 2;
        c.tiles.forEach((t, j) => {
          const tx = L + (j % 2) * (w + 24),
            ty = y + Math.floor(j / 2) * 174;
          if (dr) {
            x.globalAlpha = 1;
            x.fillStyle = color(["--note-yellow", "--note-lilac", "--note-mint", "--note-peach"][j % 4]);
            x.strokeStyle = color("--line");
            x.lineWidth = 3;
            x.beginPath();
            (x.roundRect || x.rect).call(x, tx, y0 + ty, w, 150, 8);
            x.fill();
            x.stroke();
            x.fillStyle = color("--ink");
            x.textAlign = "left";
            x.globalAlpha = 0.72;
            x.font = `400 28px ${F}`;
            x.fillText(cut(t[0], `400 28px ${F}`, w - 40), tx + 22, y0 + ty + 44);
            x.globalAlpha = 1;
            x.font = `800 42px ${D}`;
            x.fillText(cut(t[1], `800 42px ${D}`, w - 40), tx + 22, y0 + ty + 106);
          }
        });
        y += Math.ceil(c.tiles.length / 2) * 174;
      }
      if (c.quote) T("“" + c.quote + "”", 44, 500, 5, 1);
      return y;
    };
    const h = run(false, 0);
    run(true, Math.max(140, (H - 120 - h) / 2));
    x.globalAlpha = 0.7;
    x.fillStyle = color("--ink");
    x.textAlign = "center";
    x.font = `600 32px ${F}`;
    x.fillText("Instagram Chat Wrapped", W / 2, H - 80);
    return cv;
  }
  async function showCard(c, g) {
    closeShare?.();
    const previousFocus = document.activeElement;
    stage.insertAdjacentHTML("beforeend",
      `<div id="ov" role="dialog" aria-modal="true" aria-label="Share your Chat Wrapped"><p class="small" id="share-status" role="status">Preparing your image…</p><button class="btn" id="sv" disabled>Share image</button><button class="btn alt" id="dl" disabled>Download image</button><button class="btn alt" id="cl2">Close</button></div>`);
    const overlay = $("#ov"), status = $("#share-status");
    let url = null;
    const close = () => {
      overlay.remove();
      if (url) URL.revokeObjectURL(url);
      if (closeShare === close) closeShare = null;
      previousFocus?.focus();
    };
    closeShare = close;
    $("#cl2").onclick = close;
    $("#cl2").focus();
    overlay.onkeydown = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const buttons = [...overlay.querySelectorAll("button:not(:disabled)")];
        const next = (buttons.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        e.preventDefault();
        buttons[next].focus();
      }
      e.stopPropagation();
    };
    try {
      await document.fonts.ready;
      if (!overlay.isConnected) return;
      const blob = await new Promise((resolve, reject) => drawCard(c, g).toBlob((b) => b ? resolve(b) : reject(new Error("Empty image")), "image/png"));
      if (!overlay.isConnected) return;
      url = URL.createObjectURL(blob);
      const file = new File([blob], "chat-wrapped.png", { type: "image/png" });
      const image = document.createElement("img");
      image.src = url;
      image.alt = "Your Chat Wrapped share card";
      overlay.prepend(image);
      status.textContent = "Ready to share.";
      const share = $("#sv"), download = $("#dl");
      share.disabled = download.disabled = false;
      share.onclick = async () => {
        share.disabled = true;
        try {
          const result = await shareImage(file);
          status.textContent = result === "shared" ? "Image shared." : result === "cancelled" ? "Sharing cancelled." : "Image downloaded.";
        } catch {
          status.textContent = "Sharing is unavailable. Try Download image, or press and hold the preview to save it.";
        } finally {
          share.disabled = false;
        }
      };
      download.onclick = () => {
        try {
          downloadImage(file);
          status.textContent = "Image downloaded.";
        } catch {
          status.textContent = "Press and hold the preview to save the image, or open the app outside the preview and try again.";
        }
      };
    } catch {
      status.textContent = "Couldn’t prepare the image. Close this window and try sharing again.";
    }
  }
  function build(X, y) {
    const F = (a) => a.filter((x) => y === "all" || yr(x.t) == y);
    const M = F(X.msg),
      mine = M.filter((m) => m.s === X.me),
      out = [],
      label = y === "all" ? "all time" : y;
    const cnt = (a, f) => {
      const m = {};
      a.forEach((x) => {
        const k = f(x);
        if (k) m[k] = (m[k] || 0) + 1;
      });
      return Object.entries(m).sort((a, b) => b[1] - a[1]);
    };
    const rows = (a, u = "") => {
      const m = Math.max(...a.map((x) => x[1]));
      return a
        .map(
          (x, k) =>
            `<div class="row"><span>${k + 1}</span><em>${esc(x[0])}</em><b>${fmt(x[1])}${u}</b><i style="--w:${Math.max(6, (x[1] / m) * 100)}%"></i></div>`,
        )
        .join("");
    };
    const np = (m) => (X.th[m.k] || { ps: [] }).ps.length,
      oth = (m) => {
        const t = X.th[m.k];
        return t.ps.find((n) => n !== X.me) || t.title;
      };
    const dmm = M.filter((m) => np(m) === 2),
      gm = M.filter((m) => np(m) > 2);
    const H = Array(24).fill(0),
      D = Array(7).fill(0);
    mine.forEach((x) => {
      const d = new Date(x.t);
      H[d.getHours()]++;
      D[d.getDay()]++;
    });
    const sk = (a) => {
      const d = [
        ...new Set(
          a.map((x) => Math.floor((x.t - new Date(x.t).getTimezoneOffset() * 6e4) / 864e5)),
        ),
      ].sort((x, y) => x - y);
      let s = 0,
        b = 0;
      d.forEach((v, k) => {
        s = k && v - d[k - 1] === 1 ? s + 1 : 1;
        b = Math.max(b, s);
      });
      return [b, d.length];
    };
    const [, nd] = sk(M);
    const ph = H.indexOf(Math.max(...H)),
      pd = D.indexOf(Math.max(...D));
    const persona =
      ph >= 22 || ph < 4
        ? "Night owl 🦉"
        : ph < 9
          ? "Early bird 🐦"
          : ph < 17
            ? "Daytime texter ☀️"
            : "Evening chatter 🌆";
    const dm = cnt(dmm, oth).slice(0, 5),
      gr = cnt(gm, (m) => X.th[m.k].title).slice(0, 5);
    const N = (v, t) => `<div><div class="big" data-n="${v}">0</div><p class="sub">${t}</p></div>`;

    out.push(
      `<div class="k">Your ${label}</div><h1>A year<br>in messages.</h1><div class="big" data-n="${mine.length}">0</div><p class="sub">messages sent</p><p class="small">Tap to turn the page →</p>`,
    );
    if (M.length)
      out.push(
        `<div class="k">Sent vs received</div><div class="pair">${N(mine.length, "messages sent")}${N(M.length - mine.length, "messages received")}</div><div class="split"><i style="flex:${mine.length || 1};background:var(--ink)"></i><i style="flex:${M.length - mine.length};background:var(--ink-soft)"></i></div><p class="sub">${Math.round((mine.length / M.length) * 100)}% of the conversation was you.</p>`,
      );
    if (dm.length)
      out.push(
        `<div class="k">Your inner circle</div><h2>The people you talk to most</h2>${rows(dm)}`,
      );
    if (dmm.length && dm.length) {
      const pg = {};
      dmm.forEach((m) => {
        const q = y === "all" ? yr(m.t) : new Date(m.t).getMonth();
        (pg[q] = pg[q] || []).push(m);
      });
      Object.keys(pg)
        .sort((a, b) => a - b)
        .forEach((q) => {
          const tp = cnt(pg[q], oth).slice(0, 3);
          out.push(
            `<div class="k">${y === "all" ? q : MONTHS[q]} · most chatted</div><h2>${esc(tp[0][0])} took the top spot.</h2>${rows(tp)}`,
          );
        });
      const bn = dm[0][0],
        bm = dmm.filter((m) => oth(m) === bn);
      out.push(
        `<div class="k">Instagram BFF of the ${y === "all" ? "era" : "year"} goes to…</div><div class="big">${esc(bn)}</div><p class="sub">${fmt(bm.length)} messages together</p>${rows(dm.slice(0, 3))}`,
      );
    }
    if (gr.length)
      out.push(
        `<div class="k">Group chats</div><h2>${esc(gr[0][0])} is your loudest group.</h2>${rows(gr)}`,
      );
    if (mine.length) {
      const mx = Math.max(...H);
      out.push(
        `<div class="k">Your peak chatting hour</div><div class="big">${hl(ph)}</div><h2>${persona}</h2><div class="chart">${H.map((v, h) => `<i class="${h === ph ? "pk" : ""}" style="height:${Math.max(4, (v / mx) * 100)}%"></i>`).join("")}</div><div class="axis"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span></div><p class="sub">Busiest day: ${DAYS[pd]}</p>`,
      );
    }
    const A = analyze(y),
      SS = Object.values(A.S),
      nmk = (k) => {
        const t = X.th[k];
        return t.ps.length === 2 ? t.ps.find((n) => n !== X.me) || t.title : t.title;
      };
    if (mine.length) {
      const s = strk(mine.map((m) => m.t));
      out.push(
        `<div class="k">Chat streak</div><div class="big" data-n="${s.len}">0</div><h2>days in a row you texted.</h2><p class="sub">${fdt(s.s)} → ${fdt(s.e)}</p><div class="tiles">${T2("Days you texted", fmt(s.days))}${T2("Chats you were active in", fmt(SS.filter((c) => c.mi).length))}</div>`,
      );
      const ls = SS.map((c) => [nmk(c.k), strk([...c.days.values()])])
        .sort((a, b) => b[1].len - a[1].len)
        .slice(0, 5);
      out.push(
        `<div class="k">Streak leaders · days in a row</div><h2>${esc(ls[0][0])} has your longest streak.</h2>${rows(ls.map((x) => [x[0], x[1].len]))}<p class="small">${fdt(ls[0][1].s)} → ${fdt(ls[0][1].e)}</p>`,
      );
    }
    const dc = SS.filter((c) => X.th[c.k].ps.length === 2 && c.mr >= 20);
    if (dc.length > 1) {
      const tp = CAT.map(([c, n, e, d]) => [
        n,
        e,
        d,
        dc
          .map((s) => [nmk(s.k), s.mc[c] || 0, (s.mc[c] || 0) / s.mr])
          .filter((x) => x[1] >= 3)
          .sort((a, b) => b[2] - a[2])
          .slice(0, 3),
      ]).filter((x) => x[3].length);
      if (tp.length) {
        out.push(
          `<div class="k">Who you go to for…</div><h2>Your go-to people</h2><div class="tiles">${tp.map((x) => T2(x[1] + " " + x[0], esc(x[3][0][0]))).join("")}</div>`,
        );
        tp.forEach((x) =>
          out.push(
            `<div class="k">${x[1]} ${x[0]} · ${x[2]}</div><h2>You go to ${esc(x[3][0][0])} for ${x[0].toLowerCase()} chats.</h2>${rows(
              x[3].map((z) => [z[0], Math.round(z[2] * 1000) / 10]),
              "%",
            )}`,
          ),
        );
      }
    }
    const top6 = SS.slice()
      .sort((a, b) => b.n - a.n)
      .slice(0, 6);
    if (top6.length)
      out.push(
        `<div class="k">Chat personalities</div><h2>Every chat has a vibe</h2><div class="tiles">${top6
          .map((s) => {
            const p = vibe(s, A)[0];
            return T2(esc(nmk(s.k)), p[1] + " " + p[0]);
          })
          .join("")}</div>`,
      );
    const tpc = SS.slice()
      .sort((a, b) => b.n - a.n)
      .map((c) => [c, topic(c, A)])
      .filter((x) => x[1])
      .slice(0, 6);
    if (tpc.length)
      out.push(
        `<div class="k">Chat topics</div><h2>What your chats are really about</h2><div class="tiles">${tpc.map(([c, t]) => T2(esc(nmk(c.k)), t[0])).join("")}</div>`,
      );
    const fu = SS.filter((c) => X.th[c.k].ps.length === 2),
      fast = (f) =>
        fu
          .filter((c) => c[f].length >= 15)
          .map((c) => [nmk(c.k), med(c[f])])
          .sort((a, b) => a[1] - b[1]);
    const dbT = SS.reduce((q, c) => q + c.dbl, 0),
      dbC = SS.slice().sort((a, b) => b.dbl - a.dbl)[0],
      fT = fast("rpT"),
      fM = fast("rpM"),
      rxm = SS.map((c) => c.rx)
        .filter(Boolean)
        .sort((a, b) => b.r - a.r)[0];
    if (mine.length)
      out.push(
        `<div class="k">Fun stats</div><h2>The little habits</h2><div class="tiles">${T2("Double-text rate", Math.round((dbT / mine.length) * 100) + "%")}${T2("You double-text most", dbC && dbC.dbl ? esc(nmk(dbC.k)) : "—")}${T2("Fastest to reply to you", fT[0] ? esc(fT[0][0]) + " · " + dur(fT[0][1]) : "—")}${T2("You reply fastest to", fM[0] ? esc(fM[0][0]) + " · " + dur(fM[0][1]) : "—")}${T2("Slowest to reply", fT.length > 1 ? esc(fT[fT.length - 1][0]) + " · " + dur(fT[fT.length - 1][1]) : "—")}${T2("Questions you ask", Math.round((mine.filter((m) => (m.c || "").includes("?")).length / mine.length) * 100) + "%")}</div>`,
      );
    if (rxm && real(rxm))
      out.push(
        `<div class="k">Most reacted message</div><div class="big" data-n="${rxm.r}">0</div><p class="sub">reactions · ${esc(rxm.s === X.me ? "you" : rxm.s)}</p><div class="quote">“${esc(rxm.c.slice(0, 200))}”</div>`,
      );
    if (M.length) {
      const NT = new Set(
          Object.values(X.th)
            .flatMap((t) => t.ps)
            .join(" ")
            .toLowerCase()
            .split(/\s+/),
        ),
        wd = {},
        em = {};
      mine.filter(real).forEach((m) => {
        (m.c || "")
          .toLowerCase()
          .replace(/[^\p{L}\p{N}'\s]/gu, " ")
          .split(/\s+/)
          .forEach((w) => {
            if (w.length > 2 && !SW.has(w) && !NT.has(w)) wd[w] = (wd[w] || 0) + 1;
          });
        ((m.c || "").match(/\p{Extended_Pictographic}/gu) || []).forEach(
          (e) => (em[e] = (em[e] || 0) + 1),
        );
      });
      const tw = Object.entries(wd)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5),
        te = Object.entries(em)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);
      const bt = {},
        rp = [];
      M.forEach((m) => (bt[m.k] = bt[m.k] || []).push(m));
      Object.values(bt).forEach((a) => {
        a.sort((x, y) => x.t - y.t);
        for (let n = 1; n < a.length; n++)
          if (a[n].s === X.me && a[n - 1].s !== X.me && a[n].t - a[n - 1].t < 864e5)
            rp.push(a[n].t - a[n - 1].t);
      });
      rp.sort((a, b) => a - b);
      const md = rp.length ? rp[rp.length >> 1] / 6e4 : null;
      const late = mine.filter((m) => new Date(m.t).getHours() < 4).length,
        shr = mine.filter((m) => m.sh).length,
        cl = M.filter((m) => m.ca).length,
        rx = mine.reduce((s, m) => s + (m.r || 0), 0);
      const pc = dm[0]
        ? M.filter((m) => {
            const t = X.th[m.k];
            return t && t.ps.length === 2 && t.ps.find((n) => n !== X.me) === dm[0][0];
          })
        : [];
      const sty =
        md == null
          ? "Your DM style"
          : md < 5
            ? "Lightning replier ⚡"
            : md < 60
              ? "Steady replier 💬"
              : "Slow burner 🐢";
      out.push(
        `<div class="k">How you text</div><h2>${sty}</h2><div class="tiles">${T2("Median reply time", dur(md))}${T2("Reels &amp; posts shared", fmt(shr))}${T2("Sent 12–4 AM", fmt(late))}${T2("Calls", fmt(cl))}${T2("Reactions received", fmt(rx))}${T2("Longest chat streak", (pc.length ? sk(pc)[0] : 0) + " days")}</div>`,
      );
      if (tw.length)
        out.push(
          `<div class="k">Your DM vocabulary</div><h2>Words you said the most</h2>${rows(tw)}${te.length ? `<p class="sub">Favourite emojis: <span style="font-size:1.6rem">${te.map((e) => e[0]).join(" ")}</span></p>` : ""}`,
        );
    }
    out.push(
      `<div class="k">Your ${label} recap</div><h2>That’s a wrap. ${persona.split(" ").pop()}</h2><div class="tiles">${T2("Messages sent", fmt(mine.length))}${T2("Chats", fmt(new Set(M.map((m) => m.k)).size))}${T2("Top DM", dm[0] ? esc(dm[0][0]) : "—")}${T2("Top group", gr[0] ? esc(gr[0][0]) : "—")}${T2("Peak hour", mine.length ? hl(ph) : "—")}${T2("Active days", fmt(nd))}</div><button class="btn" id="xp">Explore your chats</button><button class="btn alt" id="again">Start over</button>`,
    );
    return out;
  }

  function render(direction = 1) {
    exitAnimation?.cancel();
    const previous = sl.querySelector(".slide:not(.leaving)");
    $("#bars").innerHTML = slides.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("");
    sl.innerHTML = `<section class="slide g${i % 7}">${slides[i]}</section><button class="shr" id="shr">Share ↗</button>`;
    const current = sl.querySelector(".slide");
    current.style.setProperty("--travel", `${direction * 42}px`);
    current.style.setProperty("--tilt", `${direction}deg`);
    if (previous && !reducedMotion()) {
      previous.classList.add("leaving");
      previous.setAttribute("aria-hidden", "true");
      previous.inert = true;
      previous.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      sl.prepend(previous);
      exitAnimation = previous.animate([
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: `translateX(${-direction * 60}px) rotate(${-direction * 2}deg) scale(0.97)` },
      ], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" });
      exitAnimation.finished.then(() => previous.remove(), () => previous.remove());
    }
    anim();
    $("#shr").onclick = (e) => {
      e.stopPropagation();
      showCard(cardOf(slides[i]), i);
    };
    const xb = $("#xp");
    if (xb)
      xb.onclick = (e) => {
        e.stopPropagation();
        explore();
      };
    const a = $("#again");
    if (a)
      a.onclick = (e) => {
        e.stopPropagation();
        landing();
      };
  }
  function go(n) {
    if (mode !== "play" || closeShare) return;
    if (n >= slides.length) return;
    const next = Math.max(0, n);
    if (next === i) return;
    const direction = next > i ? 1 : -1;
    i = next;
    render(direction);
  }
  function start(y) {
    Y = y;
    slides = build(E, y);
    i = 0;
    mode = "play";
    render();
  }

  let Y = "all";
  function anim() {
    countFrames.forEach((id) => cancelAnimationFrame(id));
    countFrames.clear();
    stage.querySelectorAll(".slide:not(.leaving) [data-n]").forEach((el) => {
      const n = +el.dataset.n;
      if (reducedMotion()) {
        el.textContent = fmt(n);
        return;
      }
      const t0 = performance.now();
      const frame = (t) => {
        if (!el.isConnected) return;
        const p = Math.min(1, (t - t0) / 650);
        el.textContent = fmt(Math.round(n * (1 - Math.pow(1 - p, 3))));
        if (p < 1) {
          const id = requestAnimationFrame((next) => {
            countFrames.delete(id);
            frame(next);
          });
          countFrames.add(id);
        }
      };
      frame(t0);
    });
  }

  const SW = new Set(
    "the a an and or but to of in on at is it i you me my we he she they this that for with so be are was just not have do no yes im its dont lol ok u ur".split(
      " ",
    ),
  );
  const real = (m) => {
    const c = (m.c || "").trim();
    return (
      !!c &&
      !m.sh &&
      !m.p &&
      !m.v &&
      !m.au &&
      !m.ca &&
      !/sent an attachment|^liked a message|reacted .* to your message|to your message$|unsent a message|named the group|changed the group|left the group|joined the group|^https?:\/\//i.test(
        c,
      )
    );
  };
  const T2 = (a, b) => `<div class="tile"><span class="small">${a}</span><b>${b}</b></div>`;
  const rw = (a) => {
    const m = Math.max(...a.map((x) => x[1]), 1);
    return a
      .map(
        (x, k) =>
          `<div class="row"><span>${k + 1}</span><em>${esc(x[0])}</em><b>${fmt(x[1])}</b><i style="--w:${Math.max(6, (x[1] / m) * 100)}%"></i></div>`,
      )
      .join("");
  };
  const bc = (a, lb) => {
    const mx = Math.max(...a, 1),
      pk = a.indexOf(Math.max(...a));
    return `<div class="chart">${a.map((v, j) => `<i class="${j === pk ? "pk" : ""}" style="height:${Math.max(4, (v / mx) * 100)}%"></i>`).join("")}</div><div class="axis">${lb.map((x) => `<span>${x}</span>`).join("")}</div>`;
  };
  const med = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null);
  const dur = (m) =>
    m == null
      ? "—"
      : m < 1
        ? "<1 min"
        : m < 60
          ? Math.round(m) + " min"
          : m < 1440
            ? (m / 60).toFixed(1) + " hr"
            : (m / 1440).toFixed(1) + " days";
  const tk = (c) =>
    c
      .toLowerCase()
      .replace(/[^\p{L}\p{N}'\s]/gu, " ")
      .split(/\s+/)
      .filter((x) => x);
  const addc = (o, ws, NT) => {
    ws.forEach((x, i) => {
      if (x.length > 2 && !SW.has(x) && !NT.has(x)) {
        o.w[x] = (o.w[x] || 0) + 1;
        o.n++;
      }
      const z = ws[i + 1];
      if (
        z &&
        x.length > 1 &&
        z.length > 1 &&
        !NT.has(x) &&
        !NT.has(z) &&
        !(SW.has(x) && SW.has(z))
      ) {
        const b = x + " " + z;
        o.b[b] = (o.b[b] || 0) + 1;
        o.nb++;
      }
    });
  };
  const gstat = () => {
    if (E.G) return E.G;
    const NT = new Set(
        Object.values(E.th)
          .flatMap((t) => t.ps)
          .join(" ")
          .toLowerCase()
          .split(/\s+/),
      ),
      G = { w: {}, b: {}, n: 0, nb: 0, C: {}, NT };
    E.msg.forEach((m) => {
      if (!real(m)) return;
      const ws = tk(m.c),
        C = (G.C[m.k] = G.C[m.k] || { w: {}, b: {}, n: 0, nb: 0 });
      addc(G, ws, NT);
      addc(C, ws, NT);
    });
    return (E.G = G);
  };
  const sp = (cc, kd, nk, G, Ck, mn) =>
    Object.entries(cc[kd])
      .filter((x) => x[1] >= mn)
      .map(([x, c]) => {
        const go = (G[kd][x] || 0) - (Ck[kd][x] || 0),
          lift = c / Math.max(cc[nk], 1) / ((go + 1) / Math.max(G[nk] - Ck[nk], 1));
        return [x, c, lift];
      })
      .filter((x) => x[2] > 3)
      .sort((a, b) => b[1] * Math.log(b[2]) - a[1] * Math.log(a[2]))
      .slice(0, 5)
      .map((x) => [x[0], x[1]]);
  function chatList() {
    const c = {};
    E.msg.forEach((m) => {
      if (Y === "all" || yr(m.t) == Y) c[m.k] = (c[m.k] || 0) + 1;
    });
    return Object.entries(c)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => {
        const t = E.th[k] || { title: k, ps: [] };
        return {
          k,
          n,
          g: t.ps.length > 2,
          o: t.ps.length === 2 ? t.ps.find((x) => x !== E.me) || t.title : t.title,
        };
      });
  }
  function explore() {
    mode = "explore";
    $("#bars").innerHTML = "";
    const L = chatList(),
      paint = (q) => {
        $("#cl").innerHTML =
          L.filter((c) => c.o.toLowerCase().includes(q))
            .slice(0, 80)
            .map(
              (c) =>
                `<div class="ci" data-k="${esc(c.k)}"><em>${c.g ? "👥 " : ""}${esc(c.o)}</em><b>${fmt(c.n)}</b></div>`,
            )
            .join("") || '<p class="small">No chats found.</p>';
      };
    sl.innerHTML = `<section class="slide xp g4"><div class="k">Chat explorer · ${Y === "all" ? "all time" : Y}</div><h2>Pick a chat to dive into</h2><input id="q" placeholder="Search a name…"><div id="cl" style="display:flex;flex-direction:column;gap:8px"></div><button class="btn alt" id="bk">Back</button></section>`;
    paint("");
    $("#q").oninput = (e) => paint(e.target.value.toLowerCase());
    $("#cl").onclick = (e) => {
      const c = e.target.closest(".ci");
      if (c) detail(c.dataset.k);
    };
    $("#bk").onclick = () => {
      const e = E;
      landing();
      E = e;
      choose();
    };
  }
  function detail(k) {
    const t = E.th[k] || { title: k, ps: [] },
      me = E.me,
      g = t.ps.length > 2,
      M = E.msg.filter((m) => m.k === k && (Y === "all" || yr(m.t) == Y)).sort((a, b) => a.t - b.t),
      W = {},
      H = Array(24).fill(0),
      D = Array(7).fill(0),
      Mo = Array(12).fill(0),
      dd = {};
    const nt = new Set(t.ps.join(" ").toLowerCase().split(/\s+/)),
      nw = () => ({
        n: 0,
        w: 0,
        wd: {},
        em: {},
        rp: [],
        st: 0,
        rx: 0,
        ph: 0,
        vi: 0,
        au: 0,
        sh: 0,
        ca: 0,
      });
    let gap = 0,
      gi = 0;
    M.forEach((m, j) => {
      const w = (W[m.s] = W[m.s] || nw()),
        d = new Date(m.t),
        c = m.c || "";
      w.n++;
      w.rx += m.r || 0;
      w.ph += m.p || 0;
      w.vi += m.v || 0;
      w.au += m.au || 0;
      w.sh += m.sh || 0;
      w.ca += m.ca ? 1 : 0;
      H[d.getHours()]++;
      D[d.getDay()]++;
      Mo[d.getMonth()]++;
      const dk = d.toDateString();
      dd[dk] = (dd[dk] || 0) + 1;
      const ws = (real(m) ? c : "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}'\s]/gu, " ")
        .split(/\s+/)
        .filter((x) => x);
      w.w += ws.length;
      if (ws.length) w.tn = (w.tn || 0) + 1;
      ws.forEach((x) => {
        if (x.length > 2 && !SW.has(x) && !nt.has(x)) w.wd[x] = (w.wd[x] || 0) + 1;
      });
      ((real(m) ? c : "").match(/\p{Extended_Pictographic}/gu) || []).forEach(
        (e) => (w.em[e] = (w.em[e] || 0) + 1),
      );
      if (j) {
        const p = M[j - 1],
          dt = m.t - p.t;
        if (dt > gap) {
          gap = dt;
          gi = j;
        }
        if (dt > 216e5) w.st++;
        else if (p.s !== m.s) w.rp.push(dt / 6e4);
      } else w.st++;
    });
    const days = [
      ...new Set(M.map((m) => Math.floor((m.t - new Date(m.t).getTimezoneOffset() * 6e4) / 864e5))),
    ].sort((a, b) => a - b);
    let s0 = 0,
      bs = 0;
    days.forEach((v, j) => {
      s0 = j && v - days[j - 1] === 1 ? s0 + 1 : 1;
      bs = Math.max(bs, s0);
    });
    const bd = Object.entries(dd).sort((a, b) => b[1] - a[1])[0],
      ss = Object.entries(W).sort((a, b) => b[1].n - a[1].n),
      A = W[me] ? me : (ss[0] || [""])[0],
      B = (ss.find((x) => x[0] !== A) || [""])[0],
      a = W[A] || nw(),
      b = W[B] || nw();
    const ttl = g ? t.title : t.ps.find((n) => n !== me) || t.title,
      nmx = (x) => (x === me ? "You" : x),
      first = M[0],
      last = M[M.length - 1];
    const tp = (o, key) =>
        Object.entries(o[key])
          .sort((x, y) => y[1] - x[1])
          .slice(0, 3)
          .map((x) => esc(x[0]))
          .join(key === "em" ? " " : ", ") || "—",
      avg = (o) => (o.tn ? (o.w / o.tn).toFixed(1) : "—"),
      R = (l, x, y) => `<div class="cr"><b>${x}</b><span>${l}</span><b>${y}</b></div>`;
    const G = gstat(),
      cc = { w: {}, b: {}, n: 0, nb: 0 };
    M.forEach((m) => {
      if (real(m)) addc(cc, tk(m.c), G.NT);
    });
    const Ck = G.C[k] || { w: {}, b: {}, n: 0, nb: 0 },
      ow = sp(cc, "w", "n", G, Ck, 3),
      op = sp(cc, "b", "nb", G, Ck, 2);
    const lng = M.reduce((q, m) => (real(m) && (m.c || "").length > q.c.length ? m : q), {
        c: "",
        s: "",
      }),
      late = M.filter((m) => new Date(m.t).getHours() < 4).length,
      cl = M.filter((m) => m.ca),
      cm = Math.round(cl.reduce((q, m) => q + m.ca, 0) / 60),
      dt = (x) => new Date(x).toDateString();
    const AN = analyze(Y),
      P = AN.S[k] ? vibe(AN.S[k], AN) : null,
      TP = AN.S[k] ? topic(AN.S[k], AN) : null,
      RL2 = !g && AN.S[k] ? rel(AN.S[k], AN) : null;
    sl.innerHTML = `<section class="slide xp g${(k.length + M.length) % 7}"><button class="btn alt" id="bk2">← All chats</button><button class="btn alt" id="shd">Share this chat ↗</button><div class="k">${g ? "Group chat" : "Chat deep dive"} · ${Y === "all" ? "all time" : Y}</div><h2>${esc(ttl)}</h2>${
      P ? `<p class="sub"><b>${P[0][1]} ${P[0][0]}</b></p>` : ""
    }
    ${RL2 ? `<div class="tiles">${T2("Likely relationship", RL2[1] + " " + RL2[0] + RL2[3])}</div><p class="small">A playful guess, not a fact.</p>` : ""}${TP ? `<p class="small">Mostly about: <b>${TP[0]}</b></p>` : ""}<div class="big" data-n="${M.length}">0</div><p class="sub">messages · ${fmt(Object.keys(dd).length)} active days · ${bs}-day streak</p>
  ${g ? rw(ss.slice(0, 6).map((x) => [nmx(x[0]), x[1].n])) : `<div class="split"><i style="flex:${a.n || 1};background:var(--ink)"></i><i style="flex:${b.n || 0};background:var(--ink-soft)"></i></div>`}
  <div class="k">Head to head${g ? " · top two chatters" : ""}</div>${R("", `<u>${esc(nmx(A))}</u>`, `<u>${esc(nmx(B) || "—")}</u>`)}${R("Messages", fmt(a.n), fmt(b.n))}${R("Words per message", avg(a), avg(b))}${R("Median reply", dur(med(a.rp)), dur(med(b.rp)))}${R("Started convos", a.st, b.st)}${R("Photos", a.ph, b.ph)}${R("Videos", a.vi, b.vi)}${R("Voice notes", a.au, b.au)}${R("Reels/links shared", a.sh, b.sh)}${R("Reactions received", a.rx, b.rx)}${R("Top words", tp(a, "wd"), tp(b, "wd"))}${R("Top emojis", tp(a, "em"), tp(b, "em"))}
  ${ow.length || op.length ? `<div class="k">Only said in this chat</div>${ow.length ? rw(ow) : ""}${op.length ? `<p class="small">Phrases</p>${rw(op)}` : ""}` : ""}
  <div class="k">Busiest hours</div>${bc(H, ["12 AM", "6 AM", "12 PM", "6 PM", "11 PM"])}<div class="k">Days of the week</div>${bc(D, [..."SMTWTFS"])}<div class="k">Month by month</div>${bc(Mo, [..."JFMAMJJASOND"])}
  <div class="k">Moments</div><div class="tiles">${T2("Busiest day", bd ? bd[1] + " msgs · " + esc(bd[0]) : "—")}${T2("Longest silence", gi ? dur(gap / 6e4) + " before " + dt(M[gi].t) : "—")}${T2("Sent 12–4 AM", M.length ? Math.round((late / M.length) * 100) + "%" : "—")}${T2("Calls", cl.length + " · " + cm + " min")}${T2("First message", first ? dt(first.t) : "—")}${T2("Last message", last ? dt(last.t) : "—")}</div>
  ${lng.c ? `<p class="small">Longest message (${esc(nmx(lng.s))}):</p><div class="quote">“${esc(lng.c.slice(0, 200))}${lng.c.length > 200 ? "…" : ""}”</div>` : ""}</section>`;
    anim();
    $("#bk2").onclick = explore;
    $("#shd").onclick = () =>
      showCard(cardOf(sl.querySelector("section").innerHTML), k.length + M.length);
  }
  function landing() {
    mode = "land";
    E = null;
    $("#bars").innerHTML = "";
    sl.innerHTML = `<section class="slide cover g0"><div class="k">The conversations worth keeping</div><h1>Chat<br><em>Wrapped.</em></h1><div class="cover-notes" aria-hidden="true"><span>your people</span><span>late nights</span><span>one more reel</span></div><div id="ctl"><label class="btn">Choose export ZIP<input type="file" id="fz" accept=".zip,.json" multiple></label><label class="btn alt">Choose unzipped folder<input type="file" id="fd" webkitdirectory></label><button class="btn alt" id="dm">Try with demo data</button></div><p class="small" id="msg" role="status">Just your chats. Just on your device.</p><details class="export-help"><summary>Where do I get my export?</summary><p>Instagram → Accounts Center → Your information and permissions → Download your information. Choose JSON and include Messages.</p></details></section>`;
    $("#fz").onchange = (e) => load(e.target.files);
    $("#fd").onchange = (e) => load(e.target.files);
    $("#dm").onclick = () => {
      E = demo();
      choose();
    };
  }

  async function load(files) {
    $("#msg").textContent = "Reading your export…";
    try {
      const ents = [];
      for (const f of files) {
        if (/\.zip$/i.test(f.name)) {
          const z = await JSZip.loadAsync(f);
          z.forEach((p, o) => {
            if (!o.dir) ents.push({ path: p, text: () => o.async("string") });
          });
        } else ents.push({ path: f.webkitRelativePath || f.name, text: () => f.text() });
      }
      E = await parse(ents);
      choose();
    } catch (err) {
      $("#msg").textContent = "Couldn’t read that file. Try the unzipped folder instead.";
    }
  }

  function choose() {
    const c = {};
    E.msg
      .filter((m) => m.s === E.me)
      .forEach((x) => {
        const y = yr(x.t);
        c[y] = (c[y] || 0) + 1;
      });
    const ys = Object.keys(c).sort((a, b) => b - a);
    if (!ys.length) {
      $("#msg").textContent =
        "No messages found. Make sure you exported in JSON format and included Messages.";
      return;
    }
    $("#ctl").innerHTML =
      `<select id="ys">${ys.map((y) => `<option value="${y}">${y}</option>`).join("")}<option value="all">All time</option></select><button class="btn" id="go">Show my Chat Wrapped</button><button class="btn alt" id="ex">Explore chats</button>`;
    $("#msg").textContent =
      `${fmt(E.msg.length)} messages · ${fmt(Object.keys(E.th).length)} chats`;
    $("#go").onclick = () => start($("#ys").value);
    $("#ex").onclick = () => {
      Y = $("#ys").value;
      explore();
    };
  }

  stage.addEventListener("click", (e) => {
    if (swiped || mode !== "play" || e.target.closest("button,select,label,#ov")) return;
    const r = stage.getBoundingClientRect();
    go(e.clientX - r.left < r.width * 0.3 ? i - 1 : i + 1);
  });
  let x0 = 0;
  stage.addEventListener(
    "touchstart",
    (e) => {
      x0 = e.touches[0].clientX;
    },
    { passive: true },
  );
  stage.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) {
      swiped = true;
      setTimeout(() => (swiped = false), 350);
      go(dx < 0 ? i + 1 : i - 1);
    }
  });
  const onKeyDown = (e) => {
    if (e.key === "ArrowRight") go(i + 1);
    if (e.key === "ArrowLeft") go(i - 1);
  };
  window.addEventListener("keydown", onKeyDown);
  landing();
  return () => {
    closeShare?.();
    exitAnimation?.cancel();
    countFrames.forEach((id) => cancelAnimationFrame(id));
    window.removeEventListener("keydown", onKeyDown);
  };
}
