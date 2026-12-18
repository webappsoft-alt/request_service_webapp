import axios, { type AxiosResponse } from "axios";
import { DocUpload, FileUpload, imageUpload } from "./ApiRoutesFile";
import { extractErrorMessage, getAuthToken } from "./apiFuntions";
import { assertUploadAllowed, fileNameProblem, UPLOAD_LIMITS_MB } from "@/lib/upload-precheck";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

function buildUrl(endpoint: string): string {
  const base = String(API_BASE_URL || "").replace(/\/+$/, "");
  const path = String(endpoint || "").replace(/^\/+/, "");
  if (!base) return `/${path}`;
  return `${base}/${path}`;
}

function getFileExtension(filename: string): string {
  const index = filename.lastIndexOf(".");
  return index >= 0 ? filename.slice(index + 1).toLowerCase() : "";
}

// What /upload-image accepts (the server refuses SVG / BMP / ICO / AVIF / HEIC / TIFF). Was a longer
// list incl. svg / heic / tiff, which then failed on the server.
const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"] as const;

/** Largest file the API accepts (videos / audio); images and PDFs are capped lower. Was 500MB. */
export const ATTACHMENT_MAX_FILE_SIZE = Math.max(...Object.values(UPLOAD_LIMITS_MB)) * 1024 * 1024;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  // Videos
  "video/mp4",
  "video/quicktime",
  // Audio
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/aac",
  "audio/m4a",
  "audio/webm",
  "audio/m4b",
  // Documents
  "application/pdf",
  // Images
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const ALLOWED_ATTACHMENT_EXTENSIONS = [
  "mp4",
  "mov",
  "mp3",
  "wav",
  "ogg",
  "aac",
  "m4a",
  "webm",
  "m4b",
  "pdf",
  "jpeg",
  "jpg",
  "png",
  "webp",
  "gif",
] as const;

export const ATTACHMENT_ACCEPT_ATTRIBUTE = [
  ...ALLOWED_ATTACHMENT_MIME_TYPES,
  ...ALLOWED_ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`),
].join(",");

export function isValidAttachmentFile(file: File): boolean {
  if (file.size > ATTACHMENT_MAX_FILE_SIZE) return false;
  if (ALLOWED_ATTACHMENT_MIME_TYPES.includes(file.type as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number])) {
    return true;
  }
  const ext = getFileExtension(file.name);
  if (ext && ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext as (typeof ALLOWED_ATTACHMENT_EXTENSIONS)[number])) {
    return true;
  }
  return false;
}

export function validateAttachmentFile(file: File): { valid: true } | { valid: false; error: string } {
  const nameError = fileNameProblem(file.name);
  if (nameError) return { valid: false, error: nameError };
  if (file.size > ATTACHMENT_MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the maximum ${ATTACHMENT_MAX_FILE_SIZE / 1024 / 1024}MB size limit.`,
    };
  }
  if (!isValidAttachmentFile(file)) {
    return {
      valid: false,
      error: `"${file.name}" format is not allowed. Supported formats: Videos (MP4, MOV), Audio (MP3, WAV, OGG, AAC, M4A, WEBM, M4B), Documents (PDF), Images (JPEG, PNG, WEBP, GIF).`,
    };
  }
  return { valid: true };
}

function isValidFileType(file: File): boolean {
  const fileExtension = getFileExtension(file.name);
  if (fileExtension && IMAGE_EXTENSIONS.includes(fileExtension as (typeof IMAGE_EXTENSIONS)[number])) {
    return true;
  }
  return file.type.startsWith("image/");
}

/**
 * Auth only — do NOT set Content-Type for FormData.
 * The browser/axios must add multipart boundary automatically.
 */
function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getAuthToken();
  const headers = { ...extra };
  // Strip any Content-Type so multipart boundary is preserved.
  delete headers["Content-Type"];
  delete headers["content-type"];
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export type UploadError = {
  message: string;
};

/** Pull a usable image URL/path from common upload response shapes. */
export function extractUploadedUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const nested =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : null;

  const candidates = [
    root.image,
    root.file,
    root.url,
    root.path,
    root.location,
    root.imageUrl,
    root.fileUrl,
    root.avatarUrl,
    nested?.image,
    nested?.file,
    nested?.url,
    nested?.path,
    nested?.location,
    nested?.imageUrl,
    nested?.fileUrl,
    nested?.avatarUrl,
  ];

  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function toUploadError(error: unknown, fallback: string): UploadError {
  return { message: extractErrorMessage(error) || fallback };
}

/** private: stored privately and returned as a signed API link (room / home photos). Default public. */
export type UploadVisibility = "public" | "private";

export async function uploadFile(
  file: File,
  header2: Record<string, string> = {},
  { visibility = "public" }: { visibility?: UploadVisibility } = {},
): Promise<AxiosResponse> {
  const check = isValidFileType(file);
  if (!check) {
    throw new Error("Invalid file type. Please upload a JPEG, PNG, WEBP or GIF image.");
  }
  // Real type from the bytes, safe name, size cap (the server scans every upload again).
  await assertUploadAllowed(file, ["image"]);

  const formData = new FormData();
  formData.append("image", file);

  try {
    return await axios.post(buildUrl(imageUpload), formData, {
      headers: authHeaders(header2),
      ...(visibility === "private" ? { params: { visibility } } : {}),
    });
  } catch (error) {
    throw toUploadError(error, "Failed to upload image. Try again later.");
  }
}

export async function uploadDoc(
  file: File,
  header2: Record<string, string> = {},
): Promise<AxiosResponse> {
  await assertUploadAllowed(file);
  const formData = new FormData();
  formData.append("file", file);

  try {
    return await axios.post(buildUrl(DocUpload), formData, {
      headers: authHeaders(header2),
    });
  } catch (error) {
    throw toUploadError(error, "Failed to upload document. Try again later.");
  }
}

export async function uploadAnyFile(
  file: File,
  header2: Record<string, string> = {},
  { visibility = "public" }: { visibility?: UploadVisibility } = {},
): Promise<AxiosResponse> {
  const check = validateAttachmentFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }
  await assertUploadAllowed(file);

  const formData = new FormData();
  formData.append("file", file);

  try {
    return await axios.post(buildUrl(FileUpload), formData, {
      headers: authHeaders(header2),
      ...(visibility === "private" ? { params: { visibility } } : {}),
    });
  } catch (error) {
    throw toUploadError(error, "Failed to upload file. Try again later.");
  }
}
