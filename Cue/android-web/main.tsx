import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { EchoApp } from "../src/components/echo/echo-app";
import { useEcho } from "../src/lib/echo/store";
import "../src/styles.css";

function App() {
  const [ready, setReady] = useState(useEcho.persist.hasHydrated());
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    void Promise.resolve()
      .then(() => useEcho.persist.rehydrate())
      .then(() => setReady(true))
      .catch(() => setLoadError(true));
  }, []);

  if (loadError) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <p role="alert" className="max-w-sm text-sm text-destructive">
          Cue could not load its saved messages. Try reopening the app.
        </p>
      </main>
    );
  }
  if (!ready) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <p className="text-sm text-muted-foreground">Loading Cue…</p>
      </main>
    );
  }

  return <EchoApp />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
