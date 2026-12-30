// Things that leave the phone: links with programs, files and the picture of a streak.

const MAX_LINK = 60000;
const MAX_CONTENT = 1000000;

const toText = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const toBytes = (code) => Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

async function through(bytes, transform) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const parts = [];
  let size = 0;
  for (let step = await reader.read(); !step.done; step = await reader.read()) {
    size += step.value.length;
    if (size > MAX_CONTENT) throw new Error("too large");
    parts.push(step.value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** Everything sits after the # of the link, so it is never sent to a server. */
export async function encode(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  if (!("CompressionStream" in window)) return `a${toText(bytes)}`;
  return `b${toText(await through(bytes, new CompressionStream("deflate-raw")))}`;
}

export async function decode(code) {
  if (!code || code.length > MAX_LINK) throw new Error("bad link");
  const bytes = toBytes(code.slice(1));
  const plain = code[0] === "b" ? await through(bytes, new DecompressionStream("deflate-raw")) : bytes;
  return JSON.parse(new TextDecoder().decode(plain));
}

export async function shareFile(name, type, data) {
  const file = new File([data], name, { type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

/** Opens the phone's share menu, or copies. Returns "shared", "copied", "cancelled" or "failed". */
export async function shareText(text) {
  if (matchMedia("(pointer: coarse)").matches && navigator.share) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (error) {
      if (error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

/** The streak as a tall picture for a story. Same dial as in the app. */
export async function streakPicture({ days, streak, lines }) {
  const [W, H] = [1080, 1920];
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  const family = getComputedStyle(document.body).fontFamily;
  const write = (text, y, size, weight = 500) => {
    ctx.font = `${weight} ${size}px ${family}`;
    const width = ctx.measureText(text).width;
    if (width > W - 160) ctx.font = `${weight} ${Math.floor((size * (W - 160)) / width)}px ${family}`;
    ctx.fillText(text, W / 2, y);
  };
  await Promise.allSettled([400, 500, 600].map((weight) => document.fonts.load(`${weight} 80px ${family}`, "Serieăâîșț")));
  ctx.fillStyle = "#fb6a1f";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ctx.strokeStyle = "#0d0d0d";
  ctx.textAlign = "center";
  const most = Math.max(10, ...days.map((d) => d.minutes));
  const spot = (angle, radius) => [W / 2 + Math.sin(angle) * radius, 800 - Math.cos(angle) * radius];
  days.forEach((day, i) => {
    const angle = (i / days.length) * Math.PI * 2;
    ctx.beginPath();
    if (day.status === "done") {
      for (let n = 0; n < 2 + Math.round((day.minutes / most) * 4); n += 1) {
        const [x, y] = spot(angle, 235 + n * 40);
        ctx.moveTo(x + 12, y);
        ctx.arc(x, y, 12, 0, Math.PI * 2);
      }
      ctx.fill();
    } else {
      ctx.globalAlpha = day.status === "rest" ? 0.35 : 1;
      ctx.lineWidth = day.status === "missed" ? 12 : 5;
      ctx.moveTo(...spot(angle, 235));
      ctx.lineTo(...spot(angle, day.status === "rest" ? 435 : 310));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });
  write(String(streak), 870, 260, 400);
  write("Serie", 940, 46);
  write(lines[0], 1480, 88);
  write(lines[1], 1570, 46);
  write("Zi de zi", 1790, 54, 600);
  return new Promise((resolve) => { canvas.toBlob(resolve, "image/png"); });
}
