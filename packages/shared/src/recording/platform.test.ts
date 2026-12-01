import { describe, expect, it } from "vitest";
import { platformFromUrl } from "./platform";

describe("platformFromUrl (P6.15)", () => {
  it.each([
    ["https://meet.google.com/abc-defg-hij", "google_meet", "meet.google.com"],
    ["https://us05web.zoom.us/wc/123", "zoom", "us05web.zoom.us"],
    ["https://teams.microsoft.com/v2/", "teams", "teams.microsoft.com"],
    ["https://teams.live.com/meet/1", "teams", "teams.live.com"],
    ["https://acme.webex.com/meet/x", "webex", "acme.webex.com"],
    ["https://whereby.com/room?secret=1", "other", "whereby.com"],
  ])("%s", (url, platform, host) => {
    expect(platformFromUrl(url)).toEqual({ platform, sourceHost: host });
  });

  it("rejects browser pages and junk", () => {
    expect(platformFromUrl("chrome://extensions")).toBeNull();
    expect(platformFromUrl("not a url")).toBeNull();
    expect(platformFromUrl("https://notzoom.us.evil.com/")?.platform).toBe("other");
  });
});
