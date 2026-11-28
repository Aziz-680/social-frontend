"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, FocusEvent } from "react";
import Link from "next/link";
import type { User } from "@/lib/types";
import userService from "@/services/UserService";
import chatService from "@/services/ChatService";
import { notifyError, notifySuccess } from "@/lib/notifications";
import Avatar from "./Avatar";
import Icon from "./Icon";

const QUICK_STATUSES = [
  { emoji: "🔕", label: "Do not disturb", text: "Do not disturb" },
  { emoji: "📅", label: "In a meeting", text: "In a meeting" },
  { emoji: "🎯", label: "Focusing", text: "Focusing" },
  { emoji: "🍽️", label: "At lunch", text: "At lunch" },
  { emoji: "🏠", label: "Working remotely", text: "Working remotely" },
  { emoji: "🌴", label: "On vacation", text: "On vacation" },
];

const STATUS_EMOJIS = ["😀", "👋", "🔕", "📅", "🎯", "🍽️", "🏠", "🌴", "☕", "🚗", "💻", "📞", "❤️", "🎉", "🧠", "✨"];

type AccountPresenceMenuProps = { user: User };

export default function AccountPresenceMenu({ user }: AccountPresenceMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showStatusOptions, setShowStatusOptions] = useState(false);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [customStatusText, setCustomStatusText] = useState(user.customStatusText ?? "");
  const [customStatusEmoji, setCustomStatusEmoji] = useState(user.customStatusEmoji ?? "");
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const availability = user.status === "away" ? "away" : "active";

  const openMenu = () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
    setIsOpen(true);
  };

  const scheduleClose = () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
      setShowStatusOptions(false);
      setIsEmojiPickerOpen(false);
      closeTimerRef.current = null;
    }, 240);
  };

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);

  const saveProfileChanges = async (changes: { status?: string; customStatusText?: string; customStatusEmoji?: string }, successMessage: string) => {
    setIsSaving(true);
    try {
      const updated = await userService.updateProfile(changes);
      window.dispatchEvent(new CustomEvent("social:profile-updated", { detail: updated }));
      if (changes.status && chatService.socket.connected) {
        chatService.socket.emit("presence:set-availability", { status: changes.status });
      }
      setCustomStatusText(updated.customStatusText ?? "");
      setCustomStatusEmoji(updated.customStatusEmoji ?? "");
      notifySuccess(successMessage);
    } catch (error) {
      notifyError(error, "Your status couldn't be updated.");
    } finally {
      setIsSaving(false);
    }
  };

  const selectAvailability = (status: "active" | "away") => {
    if (status === availability || isSaving) return;
    void saveProfileChanges({ status }, status === "active" ? "You are active." : "You are away.");
  };

  const saveCustomStatus = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = customStatusText.trim();
    if (!text || isSaving) return;
    void saveProfileChanges({ customStatusText: text, customStatusEmoji }, "Your custom status has been updated.");
  };

  const clearCustomStatus = () => {
    if (isSaving) return;
    setCustomStatusText("");
    setCustomStatusEmoji("");
    void saveProfileChanges({ customStatusText: "", customStatusEmoji: "" }, "Your custom status has been cleared.");
  };

  const chooseQuickStatus = (text: string, emoji: string) => {
    setCustomStatusText(text);
    setCustomStatusEmoji(emoji);
    void saveProfileChanges({ customStatusText: text, customStatusEmoji: emoji }, "Your custom status has been updated.");
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!menuRef.current?.contains(event.relatedTarget as Node | null)) {
      setIsOpen(false);
      setShowStatusOptions(false);
      setIsEmojiPickerOpen(false);
    }
  };

  return (
    <div
      className="account-presence-menu"
      ref={menuRef}
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setIsOpen(false);
          setShowStatusOptions(false);
          setIsEmojiPickerOpen(false);
        }
      }}
      onFocusCapture={openMenu}
      onBlurCapture={handleBlur}
    >
      <button
        type="button"
        className="account-presence-trigger"
        aria-label={`Open account menu for ${user.firstName}`}
        aria-expanded={isOpen}
        onClick={openMenu}
      >
        <Avatar user={user} size="small" />
        <span>{user.firstName}</span>
        <Icon name="chevron" />
      </button>

      {isOpen && (
        <section className="account-presence-popover" aria-label="Account menu" onMouseEnter={openMenu} onMouseLeave={scheduleClose}>
          {!showStatusOptions ? (
            <div className="account-presence-actions">
              <div className="account-presence-summary">
                <Avatar user={user} size="medium" />
                <span>
                  <strong>{user.firstName} {user.lastName}</strong>
                  <small>{user.customStatusEmoji} {user.customStatusText || (availability === "away" ? "Away" : "Active")}</small>
                </span>
              </div>
              <Link href="/profile" onClick={() => setIsOpen(false)}>
                <Icon name="user" /> View profile
              </Link>
              <button type="button" onClick={() => setShowStatusOptions(true)}>
                <Icon name="sun" /> Change status
              </button>
            </div>
          ) : (
            <div className="account-status-editor">
              <div className="account-status-editor-heading">
                <button type="button" onClick={() => setShowStatusOptions(false)} aria-label="Back to account menu">
                  <Icon name="back" />
                </button>
                <strong>Set your status</strong>
              </div>

              <div className="account-availability-options" aria-label="Availability">
                <button type="button" className={availability === "active" ? "selected" : ""} onClick={() => selectAvailability("active")} disabled={isSaving}>
                  <i className="status-dot status-active" /> Active
                </button>
                <button type="button" className={availability === "away" ? "selected" : ""} onClick={() => selectAvailability("away")} disabled={isSaving}>
                  <i className="status-dot status-away" /> Away
                </button>
              </div>

              <p className="account-status-section-label">Quick status</p>
              <div className="quick-status-grid">
                {QUICK_STATUSES.map((status) => (
                  <button type="button" key={status.text} onClick={() => chooseQuickStatus(status.text, status.emoji)} disabled={isSaving}>
                    <span>{status.emoji}</span>{status.label}
                  </button>
                ))}
              </div>

              <form className="custom-status-form" onSubmit={saveCustomStatus}>
                <label htmlFor="custom-status-text">Custom status</label>
                <div className="custom-status-input-row">
                  <div className="custom-status-emoji-control">
                    <button type="button" onClick={() => setIsEmojiPickerOpen((open) => !open)} aria-label="Choose a status emoji" aria-expanded={isEmojiPickerOpen}>
                      {customStatusEmoji || "☺️"}
                    </button>
                    {isEmojiPickerOpen && (
                      <div className="custom-status-emoji-picker" role="group" aria-label="Choose an emoji">
                        {STATUS_EMOJIS.map((emoji) => (
                          <button key={emoji} type="button" onClick={() => { setCustomStatusEmoji(emoji); setIsEmojiPickerOpen(false); }} aria-label={`Use ${emoji}`}>
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <input
                    id="custom-status-text"
                    value={customStatusText}
                    onChange={(event) => setCustomStatusText(event.target.value.slice(0, 80))}
                    maxLength={80}
                    placeholder="What’s your status?"
                  />
                </div>
                <div className="custom-status-form-actions">
                  {(user.customStatusText || user.customStatusEmoji) && (
                    <button type="button" className="account-status-clear" onClick={clearCustomStatus} disabled={isSaving}>Clear</button>
                  )}
                  <button type="submit" className="button button-primary button-small" disabled={isSaving || !customStatusText.trim()}>
                    {isSaving ? "Saving…" : "Save"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
