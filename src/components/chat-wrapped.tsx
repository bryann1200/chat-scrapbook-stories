import { useEffect, useRef } from "react";

import { mountChatWrapped } from "@/lib/chat-wrapped-controller";

export function ChatWrapped() {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!stageRef.current) return;
    return mountChatWrapped(stageRef.current);
  }, []);

  return (
    <main className="wrapped-app">
      <div className="stage" id="st" ref={stageRef}>
        <div className="bars" id="bars" aria-hidden="true" />
        <div id="sl" />
      </div>
    </main>
  );
}
