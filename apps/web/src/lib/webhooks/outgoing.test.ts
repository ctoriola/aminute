import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { isAllowedWebhookUrl, sendOutgoingWebhook, signBody, SIGNATURE_HEADER } from "./outgoing";

describe("outgoing webhook", () => {
  it("allows public https URLs only", () => {
    expect(isAllowedWebhookUrl("https://n8n.example.com/webhook/abc")).toBe(true);
    expect(isAllowedWebhookUrl("http://n8n.example.com/webhook")).toBe(false);
    expect(isAllowedWebhookUrl("https://localhost/hook")).toBe(false);
    expect(isAllowedWebhookUrl("https://10.0.0.5/hook")).toBe(false);
    expect(isAllowedWebhookUrl("https://169.254.169.254/latest")).toBe(false);
    expect(isAllowedWebhookUrl("https://[::1]/x")).toBe(false);
  });

  it("signs the exact body so the receiver can verify it", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    const payload = { event: "meeting.ready" as const, sent_at: "2026-12-01T10:00:00Z", meeting: { id: "m1" }, output: {}, action_items: [] };
    await sendOutgoingWebhook("https://n8n.example.com/webhook/abc", "s3cret", payload, fetchImpl);
    const [, init] = fetchImpl.mock.calls[0]!;
    const sig = init.headers[SIGNATURE_HEADER];
    expect(sig).toBe(`sha256=${createHmac("sha256", "s3cret").update(init.body).digest("hex")}`);
    expect(signBody(init.body, "s3cret")).toBe(sig);
    expect(JSON.parse(init.body)).toEqual(payload);
  });

  it("throws on a non-2xx answer", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
    const payload = { event: "meeting.ready" as const, sent_at: "", meeting: {}, output: {}, action_items: [] };
    await expect(sendOutgoingWebhook("https://h.example.com/x", "k", payload, fetchImpl)).rejects.toThrow("webhook_http_500");
  });
});
