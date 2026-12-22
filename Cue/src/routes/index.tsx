import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { EchoApp } from "@/components/echo/echo-app";
import { useEcho } from "@/lib/echo/store";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  useEffect(() => {
    void useEcho.persist.rehydrate();
  }, []);

  return <EchoApp />;
}
