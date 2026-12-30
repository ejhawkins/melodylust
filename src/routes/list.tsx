import { createFileRoute } from "@tanstack/react-router";
import { SharedList } from "@/components/editorial/SharedList";

const title = "A list shared with you · Melodylust", description = "Songs and clothes from someone’s Want List on Melodylust.";

export const Route = createFileRoute("/list")({
  head: () => ({ meta: [
    { title }, { name: "description", content: description }, { name: "robots", content: "noindex" },
    { property: "og:title", content: title }, { property: "og:description", content: description },
  ] }),
  component: SharedList,
});
