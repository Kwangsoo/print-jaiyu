import {
  ARTWORK_EXTENSIONS,
  ARTWORK_MAX_BYTES,
  ARTWORK_MIME_TYPES,
} from "@/lib/database";

export const ARTWORK_MAX_FILES = 10;

const extensions = new Set<string>(ARTWORK_EXTENSIONS);
const mimeTypes = new Set<string>(ARTWORK_MIME_TYPES);

export function artworkExtension(name: string) {
  const base = name.split(/[/\\]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0) {
    return "";
  }

  return base.slice(dot + 1).toLowerCase();
}

export function validateArtworkMetadata(file: { name: string; size: number; type: string }) {
  const extension = artworkExtension(file.name);
  if (!extensions.has(extension)) {
    return "Use a PDF, PNG, JPG, AI, or EPS file.";
  }

  const type = file.type.toLowerCase();
  if (type && type !== "application/octet-stream" && !mimeTypes.has(type)) {
    return "That file type is not a print-ready PDF, PNG, JPG, AI, or EPS.";
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return "The file is empty.";
  }

  if (file.size > ARTWORK_MAX_BYTES) {
    return "Each file must be 50 MB or smaller.";
  }

  return null;
}

export function artworkObjectName(name: string, index: number) {
  const extension = artworkExtension(name);
  const base = (name.split(/[/\\]/).pop() ?? "artwork").toLowerCase();
  const stem = base
    .slice(0, Math.max(0, base.length - extension.length - 1))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

  return `${String(index + 1).padStart(2, "0")}-${stem || "artwork"}.${extension}`;
}

export function artworkPaths(artworkUrl: string | null) {
  if (!artworkUrl) {
    return [];
  }

  const trimmed = artworkUrl.trim();
  let paths = [trimmed];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        paths = parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
      }
    } catch {
      paths = [trimmed];
    }
  }

  return paths.filter((path) => !path.includes("..") && !path.includes("://") && !path.startsWith("/"));
}

export function artworkFileNames(artworkUrl: string | null) {
  return artworkPaths(artworkUrl).map((path) => path.split(/[/\\]/).pop() || path);
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
