import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";

import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./styles.css";

const queryClient = new QueryClient();
const ROUTER_BASENAME = "/ha";

function normalizePathForBasename() {
  const { pathname, search, hash } = window.location;

  if (pathname === ROUTER_BASENAME || pathname.startsWith(`${ROUTER_BASENAME}/`)) {
    return;
  }

  const normalizedPath = pathname === "/" ? `${ROUTER_BASENAME}/` : `${ROUTER_BASENAME}${pathname}`;
  window.history.replaceState(null, "", `${normalizedPath}${search}${hash}`);
}

normalizePathForBasename();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter basename={ROUTER_BASENAME}>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
