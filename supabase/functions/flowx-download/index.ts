import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { canDownloadFlowXAsset, type FlowXAsset } from "../_shared/entitlement.ts";

const BUCKET = "flowx-downloads";
const MAX_FILE_BYTES = 50 * 1024 * 1024;

const WINDOWS_SOURCES: Record<string, { fileName: string; sha256: string }> = {
  "https://github.com/MahammadHafeezJamadar/FlowX_/releases/download/v1.0.2/FlowX_S_Updated.zip": {
    fileName: "FlowX_S_Updated.zip",
    sha256: "826ddcff8ab5f817d8b3aca1191968778b8df4941339283faf277fe1ff07d611",
  },
};

const EXTENSION_SOURCES = {
  private: {
    fileName: "Flow_Ultra.zip",
    sourceUrl: "https://github.com/MahammadHafeezJamadar/FlowX_/releases/download/Extensions/Flow_Ultra.zip",
    sha256: "93976278d104d11cdcbbccb23fbfd74e64853976513abdad31d3bc0243f66c20",
  },
  shared: {
    fileName: "FlowX_Extension._.Shared.zip",
    sourceUrl: "https://github.com/MahammadHafeezJamadar/FlowX_/releases/download/Extensions/FlowX_Extension._.Shared.zip",
    sha256: "b517611066dc4f65e98d66f26e5f2ffb8156acf84d563671555f8a00350f13d7",
  },
} as const;

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function parseConfiguredUrl(value: string | null): string {
  if (!value) return "";
  const clean = value.trim();
  try {
    const parsed: unknown = JSON.parse(clean);
    if (typeof parsed === "string") return parsed.trim();
    if (parsed && typeof parsed === "object" && "url" in parsed && typeof parsed.url === "string") {
      return parsed.url.trim();
    }
  } catch {
    // The existing setting is also allowed to be a plain URL.
  }
  return clean.replace(/^["'`]+|["'`]+$/g, "").trim();
}

async function sha256(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    let requestBody: unknown;
    try {
      requestBody = await req.json();
    } catch {
      return jsonResponse({ error: "Choose a valid download" }, 400);
    }
    const assetValue = requestBody && typeof requestBody === "object" && "asset" in requestBody
      ? requestBody.asset
      : null;
    if (assetValue !== "windows" && assetValue !== "extension") {
      return jsonResponse({ error: "Choose a valid download" }, 400);
    }
    const asset = assetValue as FlowXAsset;

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = req.headers.get("Authorization");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !authorization) {
      return jsonResponse({ error: "Sign in to download this package" }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Sign in to download this package" }, 401);

    const { data: profile, error: profileError } = await userClient
      .from("profiles")
      .select("plan, subscription_active, expiry_date, name, mobile_number, city")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError || !profile) return jsonResponse({ error: "Download access could not be verified" }, 403);
    if (!canDownloadFlowXAsset(profile, asset)) {
      return jsonResponse({ error: "An active eligible plan and complete profile are required" }, 403);
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: setting, error: settingError } = await serviceClient
      .from("global_settings")
      .select("value")
      .eq("key", "flowx_windows_url")
      .maybeSingle();
    const configuredUrl = parseConfiguredUrl(setting?.value ?? null);
    const pinnedWindows = WINDOWS_SOURCES[configuredUrl];
    if (settingError || !pinnedWindows) {
      return jsonResponse({ error: "The Windows package is not configured for secure delivery" }, 503);
    }

    const windowsPackage = { ...pinnedWindows, sourceUrl: configuredUrl, folder: "windows" };
    const privatePackage = { ...EXTENSION_SOURCES.private, folder: "private" };
    const sharedPackage = { ...EXTENSION_SOURCES.shared, folder: "shared" };
    const plan = profile.plan?.trim().toLowerCase();
    const packageInfo = asset === "windows"
      ? windowsPackage
      : plan === "private"
        ? privatePackage
        : sharedPackage;

    // Cache every fixed, integrity-pinned package before old public release links are retired.
    for (const candidate of [windowsPackage, privatePackage, sharedPackage]) {
      const candidatePath = `${candidate.folder}/${candidate.fileName}`;
      const { data: objects, error: listError } = await serviceClient.storage
        .from(BUCKET)
        .list(candidate.folder, { limit: 20, search: candidate.fileName });
      if (listError) {
        console.error("FlowX package lookup failed");
        return jsonResponse({ error: "The package is temporarily unavailable" }, 503);
      }
      if ((objects ?? []).some((object) => object.name === candidate.fileName)) continue;

      let sourceResponse: Response;
      try {
        sourceResponse = await fetch(candidate.sourceUrl);
      } catch {
        return jsonResponse({ error: "The package is temporarily unavailable" }, 503);
      }
      if (!sourceResponse.ok) return jsonResponse({ error: "The package is temporarily unavailable" }, 503);

      const declaredLength = Number(sourceResponse.headers.get("content-length") ?? 0);
      if (declaredLength > MAX_FILE_BYTES) return jsonResponse({ error: "The package exceeds the download limit" }, 413);
      const bytes = await sourceResponse.arrayBuffer();
      if (bytes.byteLength < 4 || bytes.byteLength > MAX_FILE_BYTES) {
        return jsonResponse({ error: "The package is invalid or too large" }, 413);
      }
      const signature = new Uint8Array(bytes, 0, 2);
      if (signature[0] !== 0x50 || signature[1] !== 0x4b || await sha256(bytes) !== candidate.sha256) {
        console.error("FlowX package integrity check failed");
        return jsonResponse({ error: "The package failed its integrity check" }, 502);
      }

      const { error: uploadError } = await serviceClient.storage.from(BUCKET).upload(
        candidatePath,
        bytes,
        { contentType: "application/zip", upsert: true, cacheControl: "0" },
      );
      if (uploadError) {
        console.error("FlowX package storage failed");
        return jsonResponse({ error: "The package is temporarily unavailable" }, 503);
      }
    }

    const objectPath = `${packageInfo.folder}/${packageInfo.fileName}`;

    const { data: signed, error: signedError } = await serviceClient.storage
      .from(BUCKET)
      .createSignedUrl(objectPath, 60, { download: packageInfo.fileName });
    if (signedError || !signed?.signedUrl) {
      console.error("FlowX download link creation failed");
      return jsonResponse({ error: "The package is temporarily unavailable" }, 503);
    }

    return jsonResponse({ signedUrl: signed.signedUrl, fileName: packageInfo.fileName });
  } catch (error) {
    console.error("FlowX download request failed", error);
    return jsonResponse({ error: "The download could not be prepared" }, 500);
  }
});