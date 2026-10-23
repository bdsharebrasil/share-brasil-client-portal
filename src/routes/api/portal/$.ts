import { createFileRoute } from "@tanstack/react-router";
import { forward } from "@/lib/server/portal-proxy";

export const Route = createFileRoute("/api/portal/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => forward(request, params._splat ?? ""),
      POST: ({ request, params }) => forward(request, params._splat ?? ""),
      PATCH: ({ request, params }) => forward(request, params._splat ?? ""),
      DELETE: ({ request, params }) => forward(request, params._splat ?? ""),
    },
  },
});
