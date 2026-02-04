import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/app.css";

// Silence noisy console output in production for performance and cleaner UX
if (import.meta?.env?.MODE === 'production') {
  const noop = () => {};
  console.log = noop;
  console.debug = noop;
  console.info = noop;
  // Keep warnings and errors visible
}

const root = createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
