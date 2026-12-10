import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";

// The TanStack Start dev-server plugin expects: export default { fetch(req) }
// createStartHandler(defaultStreamHandler) returns a fetch function directly.
export default {
  fetch: createStartHandler(defaultStreamHandler),
};
