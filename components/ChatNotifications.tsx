"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import chatService from "@/services/ChatService";
import type { ChatMessage, NotificationItem, User } from "@/lib/types";
import { getUserId, getUserName } from "@/lib/types";

export default function ChatNotifications({ user, active }: { user: User | null; active: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const activeConversationRef = useRef("");

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const handleActiveConversation = (event: Event) => {
      activeConversationRef.current = (event as CustomEvent<string>).detail ?? "";
    };
    window.addEventListener("social:chat-active-conversation", handleActiveConversation);
    return () => window.removeEventListener("social:chat-active-conversation", handleActiveConversation);
  }, []);

  useEffect(() => {
    const socket = chatService.socket;
    if (!active || !user) {
      socket.disconnect();
      return;
    }

    const handleMessage = (message: ChatMessage) => {
      window.dispatchEvent(new CustomEvent("social:chat-inbox-updated", { detail: message }));
      const senderId = getUserId(message.senderId);
      if (senderId !== user._id) socket.emit("chat:delivered", { messageId: message._id });
      if (senderId === user._id || activeConversationRef.current === message.conversationId) return;

      const sender = typeof message.senderId === "object" ? getUserName(message.senderId) : "New message";
      const preview = message.text || message.attachments?.[0]?.name || "Sent an attachment";
      const openChat = () => {
        if (pathnameRef.current.startsWith("/messages")) {
          window.dispatchEvent(new CustomEvent("social:open-chat", { detail: message.conversationId }));
        } else {
          window.sessionStorage.setItem("social:open-chat", message.conversationId);
          router.push("/messages");
        }
      };

      if (document.visibilityState === "hidden" && "Notification" in window && Notification.permission === "granted") {
        const notification = new Notification(sender, { body: preview, tag: `chat-${message.conversationId}` });
        notification.onclick = () => {
          window.focus();
          openChat();
          notification.close();
        };
      } else {
        toast(sender, {
          description: preview,
          duration: 6000,
          action: { label: "Open", onClick: openChat },
        });
      }
    };

    const handleNotification = (notification: NotificationItem) => {
      window.dispatchEvent(new CustomEvent("social:notification-created", { detail: notification }));
      if (notification.type === "friend_request") {
        window.dispatchEvent(new CustomEvent("social:friend-request-received", { detail: notification }));
      }
      if (notification.type === "message") return;

      const actor = typeof notification.actorId === "string" ? "Someone" : getUserName(notification.actorId);
      const message = notification.type === "friend_request"
        ? `${actor} sent you a connection request.`
        : notification.type === "reaction"
        ? `${actor} reacted to your post.`
        : notification.type === "comment"
        ? `${actor} commented on your post.`
        : `${actor} shared your post.`;
      toast(message, {
        duration: 6000,
        action: { label: "View", onClick: () => router.push(notification.type === "friend_request" ? "/friends" : "/feed") },
      });
    };

    socket.on("chat:inbox:new-message", handleMessage);
    socket.on("notification:new", handleNotification);
    if (!socket.connected) socket.connect();

    return () => {
      socket.off("chat:inbox:new-message", handleMessage);
      socket.off("notification:new", handleNotification);
      socket.disconnect();
    };
  }, [active, router, user]);

  return null;
}
