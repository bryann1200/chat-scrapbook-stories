import { createFileRoute } from "@tanstack/react-router";

import { ChatWrapped } from "@/components/chat-wrapped";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Chat Wrapped — Your Instagram chats, remixed" },
      {
        name: "description",
        content:
          "Turn your Instagram message export into a private, story-style recap of your DMs, group chats, streaks, and chatting habits.",
      },
      { property: "og:title", content: "Chat Wrapped — Your Instagram chats, remixed" },
      {
        property: "og:description",
        content:
          "Explore your Instagram chat history through beautiful, private, shareable stories. Your data never leaves your device.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <ChatWrapped />;
}
