import { APP_NAME } from "@aminute/shared";
import { CheckIcon, MicIcon, ZapIcon } from "lucide-react";
import { useState } from "react";
import ReactDOM from "react-dom/client";
import "@/assets/tailwind.css";

/** P5.6: offscreen documents can't ask for the microphone, so it's granted once here. */
function Permission() {
  const [state, setState] = useState<"ask" | "granted" | "denied">("ask");
  const allow = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setState("granted");
    } catch {
      setState("denied");
    }
  };
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden px-6">
      <div className="pointer-events-none absolute top-1/2 left-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(217_255_71/18%),transparent)]" />
      <div className="surface animate-rise relative w-full max-w-md rounded-3xl bg-card/80 p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-lime text-ink">
          <ZapIcon className="size-6 fill-current" />
        </span>
        {state === "granted" ? (
          <>
            <span className="mx-auto mt-6 grid size-14 place-items-center rounded-full bg-lime/15 text-lime">
              <CheckIcon className="size-7" />
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Microphone allowed</h1>
            <p className="mt-2 text-sm text-muted-foreground">You can close this tab and open {APP_NAME} from the toolbar to start recording.</p>
            <button onClick={() => window.close()} className="mt-6 h-11 w-full rounded-full border border-white/12 text-sm font-semibold hover:bg-white/5">
              Close this tab
            </button>
          </>
        ) : (
          <>
            <h1 className="mt-6 text-2xl font-semibold tracking-tight">Allow your microphone</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {APP_NAME} records your voice as &ldquo;Me&rdquo; in online meetings, and the whole room in person. Chrome asks once; the
              recording only runs when you press Start.
            </p>
            {state === "denied" && (
              <p className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">
                The microphone was blocked. Click the icon at the left of the address bar, allow the microphone, then try again.
              </p>
            )}
            <button onClick={allow} className="btn-lime mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold">
              <MicIcon className="size-4" /> Allow microphone
            </button>
          </>
        )}
      </div>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Permission />);
