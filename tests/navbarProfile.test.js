import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

let server;
let Navbar;

before(async () => {
  server = await createServer({
    configFile: false,
    plugins: [react()],
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true },
    appType: "custom",
  });
  ({ default: Navbar } = await server.ssrLoadModule("/src/components/Navbar.jsx"));
});

after(async () => {
  delete globalThis.localStorage;
  await server?.close();
});

const renderNavbar = (user) => {
  globalThis.localStorage = {
    getItem: (key) => key === "user" ? JSON.stringify(user) : null,
  };
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(Navbar))
  );
};

test("navbar shows the signed-in store manager's name and main role", () => {
  const html = renderNavbar({ id: "1", name: "Ravi Patil", role: "STORE_MANAGER" });
  assert.match(html, /Ravi Patil/);
  assert.match(html, /Store Manager/);
  assert.match(html, />RP</);
  assert.doesNotMatch(html, />Super Admin</);
});

test("navbar uses the signed-in admin's name and handles missing identity", () => {
  const admin = renderNavbar({ id: "2", name: "Asha", role: "SUPER_ADMIN" });
  assert.match(admin, />Asha</);
  assert.match(admin, />Super Admin</);
  assert.match(admin, />A</);

  const missing = renderNavbar(null);
  assert.match(missing, />User</);
  assert.match(missing, />Role unavailable</);
  assert.doesNotMatch(missing, />Super Admin</);
});
