"use client";

import { useSyncExternalStore } from "react";
import chatService from "@/services/ChatService";

export type PresenceState = "active" | "away" | "offline";
export type PresenceSnapshot = {
  state: PresenceState;
  customStatusText: string;
  customStatusEmoji: string;
  ready: boolean;
};

const offlinePresence: PresenceSnapshot = { state: "offline", customStatusText: "", customStatusEmoji: "", ready: false };
const presenceByUser = new Map<string, PresenceSnapshot>();
const subscribedUsers = new Set<string>();
const listeners = new Set<() => void>();
let socketListenersAttached = false;

function notify() {
  for (const listener of listeners) listener();
}

function setPresence(userId: string, update: Partial<PresenceSnapshot>) {
  const previous = presenceByUser.get(userId) ?? offlinePresence;
  const next = { ...previous, ready: true, ...update };
  if (
    previous.state === next.state &&
    previous.customStatusText === next.customStatusText &&
    previous.customStatusEmoji === next.customStatusEmoji &&
    previous.ready === next.ready
  ) return;
  presenceByUser.set(userId, next);
  notify();
}

function subscribeToPresence(userId: string, listener: () => void) {
  listeners.add(listener);
  if (userId) subscribedUsers.add(userId);

  const socket = chatService.socket;
  if (!socketListenersAttached) {
    socketListenersAttached = true;
    socket.on("presence:update", (payload: {
      userId?: string;
      status?: PresenceState;
      customStatusText?: string;
      customStatusEmoji?: string;
    }) => {
      if (!payload.userId) return;
      setPresence(payload.userId, {
        ...(payload.status ? { state: payload.status } : {}),
        ...(payload.customStatusText !== undefined ? { customStatusText: payload.customStatusText } : {}),
        ...(payload.customStatusEmoji !== undefined ? { customStatusEmoji: payload.customStatusEmoji } : {}),
      });
    });
    socket.on("presence:snapshot", (payload: {
      userIds?: string[];
      statuses?: Record<string, PresenceState>;
      customStatuses?: Record<string, { text?: string; emoji?: string }>;
    }) => {
      for (const id of payload.userIds ?? []) {
        const custom = payload.customStatuses?.[id];
        setPresence(id, {
          state: payload.statuses?.[id] ?? "offline",
          customStatusText: custom?.text ?? "",
          customStatusEmoji: custom?.emoji ?? "",
        });
      }
    });
    socket.on("connect", () => {
      if (subscribedUsers.size) socket.emit("presence:subscribe", { userIds: [...subscribedUsers] });
    });
    socket.on("disconnect", () => {
      if (presenceByUser.size === 0) return;
      for (const [id, presence] of presenceByUser) {
        presenceByUser.set(id, { ...presence, state: "offline" });
      }
      notify();
    });
  }

  if (userId && socket.connected) socket.emit("presence:subscribe", { userIds: [userId] });
  return () => listeners.delete(listener);
}

export default function usePresence(userId?: string) {
  return useSyncExternalStore(
    (listener) => subscribeToPresence(userId ?? "", listener),
    () => userId ? presenceByUser.get(userId) ?? offlinePresence : offlinePresence,
    () => offlinePresence,
  );
}
