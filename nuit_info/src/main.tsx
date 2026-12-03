// website/frontend/main.tsx

import React from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import AuthProvider from "./auth/AuthProvider";
import "./index.css";

const container = document.getElementById("root");
if (!container) throw new Error("Failed to find #root");

const root = createRoot(container);

root.render(
  <React.StrictMode>
    <HelmetProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HelmetProvider>
  </React.StrictMode>
);
