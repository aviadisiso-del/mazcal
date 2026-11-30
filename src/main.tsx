import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";

import { router } from "@/app/router";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";

import "@/styles/index.css";

const container = document.getElementById("root");
if (!container) throw new Error("לא נמצא אלמנט #root בעמוד");

createRoot(container).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
);
