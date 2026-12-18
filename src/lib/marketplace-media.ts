import { supabase } from "@/integrations/supabase/client";

const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const requirePaymentImage = (file: File, maxBytes: number) => {
  if (!imageTypes[file.type]) throw new Error("Choose a JPG, PNG, or WebP image");
  if (file.size > maxBytes) throw new Error(`The image must be ${Math.floor(maxBytes / (1024 * 1024))} MB or smaller`);
};

export const uploadMarketplacePaymentProof = async (orderId: string, file: File): Promise<string> => {
  requirePaymentImage(file, 8 * 1024 * 1024);
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) throw new Error("This order reference is not valid");
  const path = `orders/${orderId}/${crypto.randomUUID()}.${imageTypes[file.type]}`;
  const { error } = await supabase.storage.from("marketplace-payment-proofs").upload(path, file, {
    cacheControl: "300",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
};

export const getMarketplacePaymentProofUrl = async (path: string): Promise<string | null> => {
  if (!/^orders\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/i.test(path) || path.includes("..")) return null;
  const { data, error } = await supabase.storage.from("marketplace-payment-proofs").createSignedUrl(path, 300);
  return error || !data?.signedUrl ? null : data.signedUrl;
};

export const uploadMarketplaceQrImage = async (file: File): Promise<{ path: string; signedUrl: string }> => {
  requirePaymentImage(file, 5 * 1024 * 1024);
  const path = `payment-qr/${crypto.randomUUID()}.${imageTypes[file.type]}`;
  const { error } = await supabase.storage.from("marketplace-products").upload(path, file, {
    cacheControl: "300",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  const { data, error: signedError } = await supabase.storage.from("marketplace-products").createSignedUrl(path, 300);
  if (signedError || !data?.signedUrl) throw new Error("The QR image uploaded but could not be previewed");
  return { path, signedUrl: data.signedUrl };
};

export const getMarketplaceQrUrl = async (path: string): Promise<string | null> => {
  if (!/^payment-qr\/[A-Za-z0-9._-]+$/.test(path) || path.includes("..")) return null;
  const { data, error } = await supabase.storage.from("marketplace-products").createSignedUrl(path, 300);
  return error || !data?.signedUrl ? null : data.signedUrl;
};