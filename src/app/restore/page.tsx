"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CloudDownload, TriangleAlert } from "lucide-react";
import { Nav } from "@/components/nav";
import { Button, Eyebrow } from "@/components/ui";
import { useAppState } from "@/lib/store";
import { restoreFromCloud, startSync } from "@/lib/sync";
import { getToken, setToken, TOKEN_RE } from "@/lib/workspace";

/**
 * /restore#<token>: open your workspace on this device. The token is in the URL fragment, so it never reaches
 * the server in a request line or in logs; it is only sent in the sync header like any other request.
 */
// read once when this page's code loads (the restore link is opened directly), before we clear it from the URL
const linkToken = typeof window === "undefined" ? "" : decodeURIComponent(window.location.hash.slice(1));
const parsedToken = TOKEN_RE.test(linkToken) ? linkToken : null;

export default function Restore() {
  const router = useRouter();
  // undefined while prerendering/hydrating, then the token from the link (or null if malformed)
  const token = useSyncExternalStore(
    () => () => {},
    () => parsedToken,
    () => undefined,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hasLocal = useAppState((s) => Boolean(s.profile) || Object.keys(s.drafts).length > 0);

  useEffect(() => {
    history.replaceState(null, "", "/restore"); // don't leave the secret in the address bar
    return () => startSync(); // leaving the page: resume normal sync for whichever workspace is active
  }, []);

  async function restore() {
    if (!token) return;
    setBusy(true);
    setError("");
    const previous = getToken();
    setToken(token);
    const r = await restoreFromCloud();
    if (r === "ok") {
      startSync();
      router.push("/track");
      return;
    }
    setToken(previous);
    setBusy(false);
    setError(r === "disabled" ? "This deployment has no cloud database, so there is nothing to restore." : "Could not reach the database. Check your connection and try again.");
  }

  const same = token && typeof window !== "undefined" && token === getToken();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[560px] px-5 py-16">
        <Eyebrow>Restore workspace</Eyebrow>
        <h1 className="font-display text-5xl mt-2 leading-none">Pick up where you left off.</h1>
        {token === null ? (
          <p className="text-ink-2 mt-6">This restore link is incomplete. Copy it again from the cloud menu (top right) on the device you used before.</p>
        ) : token === undefined ? null : same ? (
          <>
            <p className="text-ink-2 mt-6">This link is for the workspace already open on this device.</p>
            <Button className="mt-6" onClick={() => router.push("/track")}>
              Go to your outreach
            </Button>
          </>
        ) : (
          <>
            <p className="text-ink-2 mt-6">This loads your profile, drafts, sent emails, pipeline and meetings from the cloud onto this device.</p>
            {hasLocal && (
              <div className="card p-3 px-4 mt-5 flex gap-3 bg-amber-soft border-amber/30">
                <TriangleAlert size={16} className="text-amber shrink-0 mt-0.5" />
                <p className="text-[13px]">
                  This device already has a different workspace, and restoring replaces it here. Its cloud copy is kept, so if you want it back later, first copy its restore link from the cloud menu (top right).
                </p>
              </div>
            )}
            <Button className="mt-6" onClick={restore} disabled={busy}>
              <CloudDownload size={16} /> {busy ? "Restoring…" : "Restore my workspace"}
            </Button>
            {error && <p className="text-[13px] text-red mt-3">{error}</p>}
          </>
        )}
      </main>
    </>
  );
}
