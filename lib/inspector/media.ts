export type RenderedImage = {
  src: string;
  mimeType: string;
};

export const maxImageSrcLength = 4_000_000;

const imageMime = /^image\/[a-z0-9.+-]+$/i;
const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;

const sniffed = [
  { prefix: "iVBORw0KGgo", mimeType: "image/png" },
  { prefix: "/9j/", mimeType: "image/jpeg" },
  { prefix: "R0lGOD", mimeType: "image/gif" },
  { prefix: "UklGR", mimeType: "image/webp" },
];

export function collectImages(value: unknown) {
  const images: RenderedImage[] = [];
  walk(value, images);
  return images;
}

export function previewJson(value: unknown) {
  return JSON.stringify(redact(value), null, 2);
}

function walk(value: unknown, images: RenderedImage[]) {
  if (typeof value === "string") {
    const image = imageFromText(value);
    if (image) images.push(image);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) walk(item, images);
    return;
  }
  if (!isRecord(value)) return;

  const image = imageFromRecord(value);
  if (image) images.push(image);
  for (const [key, entry] of Object.entries(value)) {
    if (image && (key === "data" || key === "blob")) continue;
    walk(entry, images);
  }
}

function imageFromRecord(record: Record<string, unknown>): RenderedImage | null {
  if (record.type === "image" && typeof record.data === "string" && typeof record.mimeType === "string") {
    return imageFromPayload(record.data, record.mimeType);
  }
  if (typeof record.blob === "string" && typeof record.mimeType === "string") {
    return imageFromPayload(record.blob, record.mimeType);
  }
  return null;
}

function imageFromText(value: string): RenderedImage | null {
  const trimmed = value.trim();
  const dataUrl = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (dataUrl) return imageFromPayload(dataUrl[2] ?? "", dataUrl[1] ?? "");
  if (trimmed.length < 64 || !base64Pattern.test(trimmed)) return null;
  const match = sniffed.find((item) => trimmed.startsWith(item.prefix));
  if (!match) return null;
  return imageFromPayload(trimmed, match.mimeType);
}

function imageFromPayload(data: string, mimeType: string): RenderedImage | null {
  if (!imageMime.test(mimeType)) return null;
  const payload = data.replace(/\s/g, "");
  if (!base64Pattern.test(payload) || payload.length < 16) return null;
  return { src: `data:${mimeType};base64,${payload}`, mimeType };
}

function redact(value: unknown): unknown {
  if (typeof value === "string") return imageFromText(value) ? "[image]" : value;
  if (Array.isArray(value)) return value.map(redact);
  if (!isRecord(value)) return value;
  const image = imageFromRecord(value);
  const next: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    next[key] = image && (key === "data" || key === "blob") ? "[image]" : redact(entry);
  }
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
