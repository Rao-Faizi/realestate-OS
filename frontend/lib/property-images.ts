/**
 * Upload property listing photos to Firebase Storage (property_images/).
 * Images are tenant-scoped; Security Rules allow Admin writes only.
 */

import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseStorage } from "./firebase";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function extensionFor(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && ["jpg", "jpeg", "png", "webp", "gif"].includes(fromName)) {
    return fromName === "jpeg" ? "jpg" : fromName;
  }
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/gif") return "gif";
  return "jpg";
}

export function validatePropertyImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.has(file.type)) {
    return "Please upload a JPEG, PNG, or WebP image.";
  }
  if (file.size > MAX_BYTES) {
    return "Image must be under 5 MB.";
  }
  return null;
}

/** Upload to property_images/{tenantId}/{folderId}/… and return the public URL. */
export async function uploadPropertyImage(
  tenantId: string,
  folderId: string,
  file: File
): Promise<string> {
  const validationError = validatePropertyImageFile(file);
  if (validationError) throw new Error(validationError);

  const ext = extensionFor(file);
  const path = `property_images/${tenantId}/${folderId}/${Date.now()}.${ext}`;
  const storageRef = ref(getFirebaseStorage(), path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}
