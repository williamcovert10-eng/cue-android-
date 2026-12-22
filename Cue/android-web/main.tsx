import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { EchoApp } from "../src/components/echo/echo-app";
import { useEcho } from "../src/lib/echo/store";
import "../src/styles.css";

function App() {
  useEffect(() => {
    void useEcho.persist.rehydrate();
  }, []);

  return <EchoApp />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
