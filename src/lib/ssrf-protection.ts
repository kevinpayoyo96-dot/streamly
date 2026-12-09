import { isIP } from "node:net";
import { promisify } from "node:util";
import dns from "node:dns";

const dnsLookup = promisify(dns.lookup);

/**
 * SSRF protection: block private/loopback/link-local/cloud-metadata IPs.
 * 
 * This prevents the proxy routes from being used to scan internal networks
 * or access cloud metadata endpoints (AWS, GCP, Azure).
 */

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "169.254.169.254", // AWS/GCP/Azure metadata
]);

/**
 * Check if an IP address is in a private, loopback, link-local, or cloud metadata range.
 */
function isPrivateOrReservedIP(ip: string): boolean {
  const type = isIP(ip);
  if (type === 0) return false;

  if (type === 4) {
    // IPv4 private/reserved ranges
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4) return true;
    const [a, b, c] = parts;

    // Loopback: 127.0.0.0/8
    if (a === 127) return true;
    // Private: 10.0.0.0/8
    if (a === 10) return true;
    // Private: 172.16.0.0/12
    if (a === 172 && b >= 16 && b <= 31) return true;
    // Private: 192.168.0.0/16
    if (a === 192 && b === 168) return true;
    // Link-local: 169.254.0.0/16 (AWS/GCP/Azure metadata)
    if (a === 169 && b === 254) return true;
    // Broadcast: 255.255.255.255
    if (a === 255 && b === 255 && c === 255) return true;
    // This network: 0.0.0.0/8
    if (a === 0) return true;

    return false;
  }

  if (type === 6) {
    // IPv6 loopback: ::1
    if (ip === "::1") return true;
    // IPv6 link-local: fe80::/10
    if (ip.startsWith("fe80:")) return true;
    // IPv6 unique local: fc00::/7
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true;
    // IPv6 unspecified: ::
    if (ip === "::") return true;

    return false;
  }

  return false;
}

/**
 * Validate that a URL is safe to fetch (not pointing to private networks or metadata endpoints).
 * This performs DNS resolution to check the actual IP address.
 * 
 * @throws Error if the URL is blocked
 */
export async function validateUrlForSsrfProtection(
  url: URL,
  purpose: "image" | "stream" | "subtitle"
): Promise<void> {
  const hostname = url.hostname.toLowerCase();

  // Check blocked hostnames
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new Error("Blocked hostname");
  }

  // Check if hostname is already an IP
  if (isIP(hostname)) {
    if (isPrivateOrReservedIP(hostname)) {
      throw new Error("Private/reserved IP address not allowed");
    }
    return;
  }

  // Resolve hostname to IP and check
  try {
    const resolved = await dnsLookup(hostname);
    if (isPrivateOrReservedIP(resolved.address)) {
      throw new Error("Hostname resolves to private/reserved IP");
    }
  } catch (err) {
    // DNS lookup failed - could be network error or invalid hostname
    if (err instanceof Error && err.message.includes("private")) {
      throw err;
    }
    // Allow DNS resolution failures to propagate as network errors during fetch
  }
}

/**
 * Check if a content-type is acceptable for the given purpose.
 * This prevents serving unexpected content types (e.g., HTML when expecting images).
 */
export function validateContentType(
  contentType: string | null,
  purpose: "image" | "stream" | "subtitle"
): boolean {
  if (!contentType) return true; // Allow missing content-type (some CDNs omit it)

  const ct = contentType.toLowerCase();

  if (purpose === "image") {
    return /^image\//i.test(ct) || ct.includes("octet-stream");
  }

  if (purpose === "stream") {
    // Allow video, audio, HLS manifests, MPEG-TS
    return (
      /^(video|audio)\//i.test(ct) ||
      /mpegurl/i.test(ct) ||
      /m3u/i.test(ct) ||
      /mp2t/i.test(ct) ||
      ct.includes("octet-stream")
    );
  }

  if (purpose === "subtitle") {
    return (
      /^text\//i.test(ct) ||
      /subrip/i.test(ct) ||
      /vtt/i.test(ct) ||
      ct.includes("octet-stream")
    );
  }

  return false;
}

/**
 * Maximum response sizes to prevent memory exhaustion.
 */
export const MAX_RESPONSE_SIZE = {
  image: 10 * 1024 * 1024, // 10 MB
  subtitle: 1.5 * 1024 * 1024, // 1.5 MB
  // Stream responses are streamed, so we don't enforce a total size limit
} as const;
