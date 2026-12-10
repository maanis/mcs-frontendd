import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";

import "./styles.css";
import { App } from "./App";
import { setUnauthorizedHandler } from "@/lib/api/client";
import { endSession } from "@/lib/mcs-store";
import { Toaster } from "@/components/ui/sonner";

/** Caching rules for every query: data is "fresh" for 30s, kept 5 min, refetched when the tab regains focus. */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
});

// expired / logged-out token -> clear everything and go back to login
setUnauthorizedHandler(() => {
  endSession(queryClient);
  toast.error("Your session has expired. Please sign in again.");
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Toaster position="top-right" richColors />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
