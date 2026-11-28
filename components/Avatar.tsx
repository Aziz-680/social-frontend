import type { User } from "@/lib/types";
import usePresence from "@/lib/usePresence";

const avatarColors = ["#7356bf", "#0f8792", "#ce684d", "#3e7d5d", "#bd4e78", "#5476bd", "#ac7a24", "#795548"];

type AvatarProps = {
  user?: Partial<User> | null;
  size?: "small" | "medium" | "large";
  className?: string;
};

export default function Avatar({ user, size = "medium", className = "" }: AvatarProps) {
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}` || "S";
  const nameSeed = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim().toLowerCase();
  const colorIndex = Array.from(nameSeed).reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 0) % avatarColors.length;
  const presence = usePresence(user?._id);
  const customStatusEmoji = presence.ready ? presence.customStatusEmoji : user?.customStatusEmoji;
  const customStatusText = presence.ready ? presence.customStatusText : user?.customStatusText;

  return (
    <span
      className={`avatar avatar-${size} ${className}`}
      style={!user?.profilePicture ? { backgroundColor: avatarColors[colorIndex], color: "#fff" } : undefined}
      aria-hidden="true"
    >
      {user?.profilePicture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.profilePicture} alt="" />
      ) : (
        initials.toUpperCase()
      )}
      {user?._id && <i className={`avatar-status-dot status-${presence.state}`} aria-label={presence.state} title={presence.state === "active" ? "Active" : presence.state === "away" ? "Away" : "Offline"} />}
      {customStatusEmoji && (
        <span className="avatar-custom-status" title={`${customStatusEmoji} ${customStatusText ?? "Custom status"}`}>
          {customStatusEmoji}
        </span>
      )}
    </span>
  );
}
