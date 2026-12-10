import { describe, expect, it } from "vitest";
import { validateUrlForSsrfProtection, validateContentType, MAX_RESPONSE_SIZE } from "./ssrf-protection";

describe("validateUrlForSsrfProtection", () => {
  it("allows private IP ranges used by IPTV providers", async () => {
    // These should NOT throw - IPTV providers legitimately run on private networks
    await expect(
      validateUrlForSsrfProtection(new URL("http://192.168.0.10:8080/logo.png"), "image")
    ).resolves.toBeUndefined();
    
    await expect(
      validateUrlForSsrfProtection(new URL("http://10.0.0.5:25461/live/user/pass/1.m3u8"), "stream")
    ).resolves.toBeUndefined();
    
    await expect(
      validateUrlForSsrfProtection(new URL("http://172.16.0.100/subtitle.srt"), "subtitle")
    ).resolves.toBeUndefined();
  });

  it("allows public internet URLs", async () => {
    await expect(
      validateUrlForSsrfProtection(new URL("http://cdn.example.com/logo.png"), "image")
    ).resolves.toBeUndefined();
    
    await expect(
      validateUrlForSsrfProtection(new URL("https://8.8.8.8/test"), "stream")
    ).resolves.toBeUndefined();
  });

  it("blocks localhost/loopback addresses", async () => {
    await expect(
      validateUrlForSsrfProtection(new URL("http://localhost:3000/api/admin"), "image")
    ).rejects.toThrow();
    
    await expect(
      validateUrlForSsrfProtection(new URL("http://127.0.0.1:3000/api/admin"), "image")
    ).rejects.toThrow();
    
    await expect(
      validateUrlForSsrfProtection(new URL("http://127.1.2.3/test"), "stream")
    ).rejects.toThrow();
  });

  it("blocks cloud metadata endpoints", async () => {
    await expect(
      validateUrlForSsrfProtection(new URL("http://169.254.169.254/latest/meta-data/"), "image")
    ).rejects.toThrow();
    
    await expect(
      validateUrlForSsrfProtection(new URL("http://metadata.google.internal/computeMetadata/"), "stream")
    ).rejects.toThrow();
  });

  it("blocks link-local addresses", async () => {
    await expect(
      validateUrlForSsrfProtection(new URL("http://169.254.1.1/test"), "image")
    ).rejects.toThrow();
  });

  it("blocks special reserved addresses", async () => {
    await expect(
      validateUrlForSsrfProtection(new URL("http://0.0.0.0/test"), "image")
    ).rejects.toThrow();
    
    await expect(
      validateUrlForSsrfProtection(new URL("http://255.255.255.255/test"), "image")
    ).rejects.toThrow();
  });

  it("blocks IPv6 loopback", async () => {
    // IPv6 addresses must be wrapped in brackets in URLs
    await expect(
      validateUrlForSsrfProtection(new URL("http://[::1]/test"), "image")
    ).rejects.toThrow();
  });

  it("allows common IPTV provider ports", async () => {
    // Common Xtream Codes ports
    await expect(
      validateUrlForSsrfProtection(new URL("http://192.168.1.100:8080/logo.png"), "image")
    ).resolves.toBeUndefined();
    
    await expect(
      validateUrlForSsrfProtection(new URL("http://10.0.0.1:25461/stream.m3u8"), "stream")
    ).resolves.toBeUndefined();
  });
});

describe("validateContentType", () => {
  it("accepts image content types for image purpose", () => {
    expect(validateContentType("image/png", "image")).toBe(true);
    expect(validateContentType("image/jpeg", "image")).toBe(true);
    expect(validateContentType("image/webp", "image")).toBe(true);
    expect(validateContentType("application/octet-stream", "image")).toBe(true);
  });

  it("rejects non-image types for image purpose", () => {
    expect(validateContentType("text/html", "image")).toBe(false);
    expect(validateContentType("application/json", "image")).toBe(false);
  });

  it("accepts stream content types for stream purpose", () => {
    expect(validateContentType("video/mp4", "stream")).toBe(true);
    expect(validateContentType("audio/mpeg", "stream")).toBe(true);
    expect(validateContentType("application/vnd.apple.mpegurl", "stream")).toBe(true);
    expect(validateContentType("video/mp2t", "stream")).toBe(true);
    expect(validateContentType("application/octet-stream", "stream")).toBe(true);
  });

  it("accepts subtitle content types for subtitle purpose", () => {
    expect(validateContentType("text/vtt", "subtitle")).toBe(true);
    expect(validateContentType("text/plain", "subtitle")).toBe(true);
    expect(validateContentType("application/x-subrip", "subtitle")).toBe(true);
  });

  it("allows missing content-type", () => {
    expect(validateContentType(null, "image")).toBe(true);
    expect(validateContentType(null, "stream")).toBe(true);
    expect(validateContentType(null, "subtitle")).toBe(true);
  });
});

describe("MAX_RESPONSE_SIZE", () => {
  it("defines reasonable size limits", () => {
    expect(MAX_RESPONSE_SIZE.image).toBe(10 * 1024 * 1024); // 10 MB
    expect(MAX_RESPONSE_SIZE.subtitle).toBe(1.5 * 1024 * 1024); // 1.5 MB
  });
});
