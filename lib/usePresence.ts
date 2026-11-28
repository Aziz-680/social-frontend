"use client";

import { useSyncExternalStore } from "react";
import chatService from "@/services/ChatService";

const onlineUsers = new Set<string>();
const subscribedUsers = new Set<string>();
const listeners = new Set<() => void>();
let socketListenersAttached = false;

function notify() {
  for (const listener of listeners) listener();
}

function setPresence(userId: string, isOnline: boolean) {
  const wasOnline = onlineUsers.has(userId);
  if (isOnline) onlineUsers.add(userId);
  else onlineUsers.delete(userId);
  if (wasOnline !== isOnline) notify();
}

function subscribeToPresence(userId: string, listener: () => void) {
  listeners.add(listener);
  if (userId) subscribedUsers.add(userId);

  const socket = chatService.socket;
  if (!socketListenersAttached) {
    socketListenersAttached = true;
    socket.on("presence:update", (payload: { userId?: string; isOnline?: boolean }) => {
      if (payload.userId) setPresence(payload.userId, Boolean(payload.isOnline));
    });
    socket.on("presence:snapshot", (payload: { userIds?: string[]; onlineUserIds?: string[] }) => {
      const online = new Set(payload.onlineUserIds ?? []);
      for (const id of payload.userIds ?? []) setPresence(id, online.has(id));
    });
    socket.on("connect", () => {
      if (subscribedUsers.size) socket.emit("presence:subscribe", { userIds: [...subscribedUsers] });
    });
    socket.on("disconnect", () => {
      if (onlineUsers.size === 0) return;
      onlineUsers.clear();
      notify();
    });
  }

  if (userId && socket.connected) socket.emit("presence:subscribe", { userIds: [userId] });
  return () => listeners.delete(listener);
}

export default function usePresence(userId?: string) {
  return useSyncExternalStore(
    (listener) => subscribeToPresence(userId ?? "", listener),
    () => Boolean(userId && onlineUsers.has(userId)),
    () => false,
  );
}
