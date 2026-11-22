import { artworkExtension } from "@/lib/artwork";

export type SignedArtworkUpload = {
  path: string;
  signedUrl: string;
};

const printMimeByExtension: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  ai: "application/illustrator",
  eps: "application/postscript",
};

export function uploadArtworkFile(
  upload: SignedArtworkUpload,
  file: File,
  onProgress: (loaded: number, total: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    let signedUrl: URL;
    try {
      signedUrl = new URL(upload.signedUrl);
    } catch {
      reject(new Error("The upload link was not valid."));
      return;
    }

    const origin = projectOrigin();
    if (
      !origin ||
      signedUrl.protocol !== "https:" ||
      signedUrl.origin !== origin ||
      !signedUrl.pathname.includes("/storage/v1/object/upload/sign/")
    ) {
      reject(new Error("The upload link was not valid."));
      return;
    }

    const uploadFile = fileWithPrintType(file);
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", uploadFile, uploadFile.name);

    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl.toString());
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded, event.total);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }

      reject(new Error(uploadFailureMessage(xhr.status)));
    };
    xhr.onerror = () => reject(new Error("The upload was interrupted."));
    xhr.send(body);
  });
}

function projectOrigin() {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) {
    return null;
  }

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function fileWithPrintType(file: File) {
  const type = file.type.toLowerCase();
  if (type && type !== "application/octet-stream") {
    return file;
  }

  const mime = printMimeByExtension[artworkExtension(file.name)];
  return mime ? new File([file], file.name, { type: mime }) : file;
}

function uploadFailureMessage(status: number) {
  if (status === 413) {
    return "A file is larger than the storage limit.";
  }

  if (status === 415) {
    return "Storage rejected the file type.";
  }

  return "The artwork upload failed.";
}
