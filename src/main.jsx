import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "./css/roleShell.css";

const renderApp = () => {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
};

if (import.meta.env.DEV && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then(async (registrations) => {
      if (registrations.length === 0) {
        renderApp();
        return;
      }

      const unregistered = await Promise.all(
        registrations.map((registration) => registration.unregister())
      );

      if (unregistered.some(Boolean) && navigator.serviceWorker.controller) {
        window.location.reload();
        return;
      }

      renderApp();
    })
    .catch((error) => {
      console.error("Development service worker cleanup failed:", error);
      renderApp();
    });
} else {
  renderApp();
}