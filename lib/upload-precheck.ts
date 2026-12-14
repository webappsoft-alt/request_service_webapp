/**
 * Browser-side pre-check before any upload leaves the website / portals. The backend scanner
 * (request-service-backend/src/utils/uploadInspection.js) is the real gate — this gives a clear
 * message straight away instead of a failed request:
 *   - names with control characters, path parts or a blocked type in ANY dotted part
 *     ("photo.php.jpg", "invoice.exe.pdf")
 *   - the real type from the file's first bytes (a renamed .exe / .html / .svg is refused)
 *   - per-type size caps (same defaults as the backend)
 */

export type UploadKind = "image" | "pdf" | "audio" | "video";

export const UPLOAD_LIMITS_MB: Record<UploadKind, number> = {
  image: 25,
  pdf: 25,
  audio: 50,
  video: 50,
};

const BLOCKED_EXTENSIONS = new Set([
  "svg", "svgz", "html", "htm", "xhtml", "xht", "shtml", "xml", "xsl", "xslt", "mht", "mhtml", "hta",
  "php", "php3", "php4", "php5", "php7", "phtml", "phar", "phps", "pht", "jsp", "jspx", "jsf",
  "asp", "aspx", "asa", "ashx", "asmx", "cfm", "cfml", "cgi", "pl", "py", "pyc", "pyw", "rb", "erb",
  "war", "htaccess", "js", "mjs", "cjs", "jse", "vbs", "vbe", "vb", "vba", "wsf", "wsh", "wsc", "sh",
  "bash", "zsh", "ps1", "psm1", "ps1xml", "bat", "cmd", "exe", "dll", "com", "msi", "scr", "pif", "cpl",
  "msc", "jar", "apk", "app", "dmg", "deb", "rpm", "iso", "dylib", "elf", "lnk", "reg", "scf", "swf",
  "xap", "docm", "xlsm", "pptm", "dotm", "xlam",
]);

const KIND_LABEL: Record<UploadKind, string> = {
  image: "image",
  pdf: "PDF",
  audio: "audio",
  video: "video",
};

const KIND_LABEL_PLURAL: Record<UploadKind, string> = {
  image: "Images",
  pdf: "PDFs",
  audio: "Audio files",
  video: "Videos",
};

/** Why a file name is refused, or null. */
export function fileNameProblem(name = ""): string | null {
  const value = String(name || "");
  if (!value.trim()) return null;
  if (value.length > 255) return "The file name is too long. Rename the file and try again.";
  if (
    /[\x00-\x1f\x7f]/.test(value) ||
    /[\\/]/.test(value) ||
    value.includes("..") ||
    /%(?:00|2e|2f|5c)/i.test(value)
  ) {
    return "The file name has characters that aren’t allowed. Rename the file and try again.";
  }
  const parts = value.toLowerCase().split(".").slice(1);
  if (parts.some((part) => BLOCKED_EXTENSIONS.has(part.trim()))) {
    return "This file type isn’t allowed. Upload a JPEG, PNG, WEBP or GIF image, a PDF, or an audio / video file.";
  }
  return null;
}

type Sniffed = { kind: UploadKind | "executable"; mime: string };

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}

/** The real type from the file's first bytes (never its name or the browser's guess). */
export async function sniffFileType(file: Blob): Promise<Sniffed | null> {
  const b = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  if (b.length < 4) return null;
  if (b[0] === 0x4d && b[1] === 0x5a) return { kind: "executable", mime: "application/x-msdownload" };
  if (b[0] === 0x7f && ascii(b, 1, 4) === "ELF") return { kind: "executable", mime: "application/x-elf" };
  const be32 = ((b[0] << 24) >>> 0) + (b[1] << 16) + (b[2] << 8) + b[3];
  if ([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe].includes(be32)) {
    return { kind: "executable", mime: "application/x-mach-binary" };
  }
  if (b[0] === 0x23 && b[1] === 0x21) return { kind: "executable", mime: "text/x-shellscript" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: "image", mime: "image/jpeg" };
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG") return { kind: "image", mime: "image/png" };
  if (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a") return { kind: "image", mime: "image/gif" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return { kind: "image", mime: "image/webp" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WAVE") return { kind: "audio", mime: "audio/wav" };
  const head = ascii(b, 0, b.length);
  const pdfAt = head.indexOf("%PDF-");
  if (pdfAt !== -1 && !/[<>]|#!/.test(head.slice(0, pdfAt))) return { kind: "pdf", mime: "application/pdf" };
  if (["ftyp", "moov", "mdat", "wide", "free", "skip", "pnot"].includes(ascii(b, 4, 8))) {
    const brand = ascii(b, 8, 12);
    return brand.startsWith("M4A") || brand.startsWith("M4B")
      ? { kind: "audio", mime: "audio/mp4" }
      : { kind: "video", mime: "video/mp4" };
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: "audio", mime: "audio/webm" };
  if (ascii(b, 0, 4) === "OggS") return { kind: "audio", mime: "audio/ogg" };
  if (ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) {
    return { kind: "audio", mime: "audio/mpeg" };
  }
  return null;
}

export type UploadPrecheck =
  | { ok: true; kind: UploadKind; mime: string }
  | { ok: false; error: string };

function joinKinds(kinds: UploadKind[]): string {
  const labels = kinds.map((kind) => KIND_LABEL[kind]);
  return labels.length > 1 ? `${labels.slice(0, -1).join(", ")} or ${labels.at(-1)}` : labels[0] || "";
}

export async function precheckUpload(
  file: Blob & { name?: string },
  allow: UploadKind[] = ["image", "pdf", "audio", "video"],
): Promise<UploadPrecheck> {
  const name = file.name || "";
  const nameError = fileNameProblem(name);
  if (nameError) return { ok: false, error: nameError };
  let detected: Sniffed | null;
  try {
    detected = await sniffFileType(file);
  } catch {
    return { ok: false, error: `Couldn’t read “${name || "this file"}”. Try again.` };
  }
  if (!detected || detected.kind === "executable" || !allow.includes(detected.kind)) {
    return {
      ok: false,
      error: `“${name || "This file"}” isn’t a real ${joinKinds(allow)} file, so it can’t be uploaded.`,
    };
  }
  const capMb = UPLOAD_LIMITS_MB[detected.kind];
  if (file.size > capMb * 1024 * 1024) {
    return {
      ok: false,
      error: `“${name}” is too large. ${KIND_LABEL_PLURAL[detected.kind]} can be up to ${capMb} MB.`,
    };
  }
  return { ok: true, kind: detected.kind, mime: detected.mime };
}

/** Throws an Error with the user-facing message when the file must not be uploaded. */
export async function assertUploadAllowed(
  file: Blob & { name?: string },
  allow?: UploadKind[],
): Promise<{ kind: UploadKind; mime: string }> {
  const result = await precheckUpload(file, allow);
  if (!result.ok) throw new Error(result.error);
  return { kind: result.kind, mime: result.mime };
}
