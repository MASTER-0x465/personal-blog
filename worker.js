import { onRequest } from "./functions/api/space.js";

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === "/api/space") {
      return onRequest({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
