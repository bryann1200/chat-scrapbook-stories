import { useEffect, useRef } from "react";

import { mountChatWrapped } from "@/lib/chat-wrapped-controller";
import { attachTikTok } from "@/lib/tiktok-adapter";

export function ChatWrapped() {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!stageRef.current) return;
    const detach = attachTikTok(stageRef.current);
    const unmount = mountChatWrapped(stageRef.current);
    return () => {
      detach();
      unmount();
    };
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
