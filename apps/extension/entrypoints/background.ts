import { IDLE_STATE, type Message, type RecorderState } from "@/lib/messages";

const OFFSCREEN_URL = "offscreen.html";
const RETRY_ALARM = "upload-retry";
const ACTIVE: RecorderState["status"][] = ["starting", "recording", "paused", "uploading"];

/** State lives in chrome.storage.session: the service worker sleeps after ~30 s, the state must not (P6.10). */
async function getState(): Promise<RecorderState> {
  const { recorder } = await chrome.storage.session.get("recorder");
  return { ...IDLE_STATE, ...(recorder as Partial<RecorderState> | undefined) };
}

async function setState(patch: Partial<RecorderState>): Promise<RecorderState> {
  const next = { ...(await getState()), ...patch };
  await chrome.storage.session.set({ recorder: next });
  await updateBadge(next);
  return next;
}

async function updateBadge(s: RecorderState) {
  const badge =
    s.status === "recording"
      ? { text: "REC", color: "#ef4444" }
      : s.status === "paused"
        ? { text: "II", color: "#8b9086" }
        : s.status === "uploading"
          ? { text: "↑", color: "#d9ff47" }
          : s.pendingUploads > 0
            ? { text: String(s.pendingUploads), color: "#f59e0b" }
            : { text: "", color: "#000000" };
  await chrome.action.setBadgeText({ text: badge.text });
  await chrome.action.setBadgeBackgroundColor({ color: badge.color });
  if (badge.text === "↑") await chrome.action.setBadgeTextColor?.({ color: "#14180e" });
}

/** One offscreen document at most (P6.2): it records (USER_MEDIA) and builds files from chunks (BLOBS). */
async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] });
  if (contexts.length) return;
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.USER_MEDIA, chrome.offscreen.Reason.BLOBS],
    justification: "Record the meeting tab and microphone, and upload the recording.",
  });
}

async function closeOffscreenIfIdle() {
  const s = await getState();
  if (ACTIVE.includes(s.status)) return;
  const contexts = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] });
  if (contexts.length) await chrome.offscreen.closeDocument().catch(() => {});
}

/** Retry anything waiting to upload (P7.5). */
async function retryUploads() {
  const s = await getState();
  if (ACTIVE.includes(s.status)) return;
  await ensureOffscreen();
  await chrome.runtime.sendMessage({ type: "OFFSCREEN_UPLOAD_PENDING" } satisfies Message).catch(() => {});
}

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    void chrome.alarms.create(RETRY_ALARM, { periodInMinutes: 5 });
  });
  chrome.runtime.onStartup.addListener(() => {
    void chrome.alarms.create(RETRY_ALARM, { periodInMinutes: 5 });
    void retryUploads();
  });
  chrome.alarms.onAlarm.addListener((a) => {
    if (a.name === RETRY_ALARM) void retryUploads();
  });
  self.addEventListener("online", () => void retryUploads());

  chrome.runtime.onMessage.addListener((msg: Message, _sender, sendResponse) => {
    (async () => {
      switch (msg.type) {
        case "GET_STATE":
          return getState();
        case "START": {
          const s = await getState();
          if (ACTIVE.includes(s.status)) return { ok: false, error: "already_recording" };
          await setState({ ...IDLE_STATE, pendingUploads: s.pendingUploads, status: "starting", mode: msg.request.mode, title: msg.request.title });
          await ensureOffscreen();
          await chrome.runtime.sendMessage({ type: "OFFSCREEN_START", request: msg.request } satisfies Message);
          return { ok: true };
        }
        case "PAUSE":
          await chrome.runtime.sendMessage({ type: "OFFSCREEN_PAUSE" } satisfies Message);
          return { ok: true };
        case "RESUME":
          await chrome.runtime.sendMessage({ type: "OFFSCREEN_RESUME" } satisfies Message);
          return { ok: true };
        case "STOP":
          await chrome.runtime.sendMessage({ type: "OFFSCREEN_STOP" } satisfies Message);
          return { ok: true };
        case "UPLOAD_PENDING":
          await retryUploads();
          return { ok: true };
        case "STATE": {
          const next = await setState(msg.patch);
          if (!ACTIVE.includes(next.status)) setTimeout(() => void closeOffscreenIfIdle(), 2000);
          return { ok: true };
        }
        default:
          return undefined;
      }
    })().then(sendResponse, (err) => sendResponse({ ok: false, error: String(err?.message ?? err) }));
    return true;
  });
});
