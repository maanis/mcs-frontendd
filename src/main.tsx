import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import "./styles.css";
import { App } from "./App";
import { MCSProvider } from "@/lib/mcs-store";
import { Toaster } from "@/components/ui/sonner";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <MCSProvider>
        <App />
        <Toaster position="top-right" richColors />
      </MCSProvider>
    </BrowserRouter>
  </StrictMode>,
);
