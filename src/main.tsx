import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";

import { router } from "@/app/router";
import { ConfirmProvider } from "@/components/ui/Confirm";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthProvider } from "@/lib/auth";
import { SyncProvider } from "@/lib/sync/SyncProvider";
import { ThemeProvider } from "@/lib/theme";

import "@/styles/index.css";

const container = document.getElementById("root");
if (!container) throw new Error("לא נמצא אלמנט #root בעמוד");

createRoot(container).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <SyncProvider>
          <ToastProvider>
            <ConfirmProvider>
              <RouterProvider router={router} />
            </ConfirmProvider>
          </ToastProvider>
        </SyncProvider>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
);
