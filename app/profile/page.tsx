"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import postService from "@/services/PostService";
import userService from "@/services/UserService";
import type { Pagination, Post, User } from "@/lib/types";
import { getErrorMessage } from "@/lib/errors";
import { notifyError, notifySuccess } from "@/lib/notifications";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import PostCard from "@/components/PostCard";

const emptyPagination: Pagination = { totalItems: 0, currentPage: 0, totalPages: 0, limit: 5 };

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [postContent, setPostContent] = useState("");
  const [postPrivacy, setPostPrivacy] = useState<Post["privacy"]>("public");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingExperience, setIsSavingExperience] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isCoverManagerOpen, setIsCoverManagerOpen] = useState(false);
  const [isUpdatingCover, setIsUpdatingCover] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const postImageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    userService
      .getProfile()
      .then((profile) => {
        setUser(profile);
        setFirstName(profile.firstName);
        setLastName(profile.lastName);
      })
      .catch((profileError) => setError(getErrorMessage(profileError, "Your profile couldn't be loaded.")))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (!user?._id) return;
    postService
      .getUserPosts(user._id, 1, 5)
      .then((result) => {
        setPosts(result.posts);
        setPagination(result.pagination);
      })
      .catch((postError) => setError(getErrorMessage(postError, "Your posts couldn't be loaded.")));
  }, [user?._id]);

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const choosePostImage = (file?: File) => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setSelectedImage(file ?? null);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const createPost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!postContent.trim() && !selectedImage) return;

    const formData = new FormData();
    formData.append("content", postContent.trim());
    formData.append("privacy", postPrivacy);
    if (selectedImage) formData.append("image", selectedImage);

    setIsPosting(true);
    try {
      const created = await postService.createPost(formData);
      setPosts((current) => [created, ...current]);
      setPagination((current) => ({
        ...current,
        totalItems: current.totalItems + 1,
        totalPages: Math.ceil((current.totalItems + 1) / current.limit),
        currentPage: Math.max(1, current.currentPage),
      }));
      setPostContent("");
      setPostPrivacy("public");
      choosePostImage();
      if (postImageInputRef.current) postImageInputRef.current.value = "";
      notifySuccess("Your post has been shared.");
    } catch (postError) {
      notifyError(postError, "Your post couldn't be published.");
    } finally {
      setIsPosting(false);
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      const updated = await userService.updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() });
      setUser(updated);
      setIsEditing(false);
      setIsCoverManagerOpen(false);
      notifySuccess("Your profile has been updated.");
    } catch (saveError) {
      notifyError(saveError, "Your profile couldn't be updated.");
    } finally {
      setIsSaving(false);
    }
  };

  const uploadAvatar = async (file?: File) => {
    if (!file) return;
    setIsUploading(true);
    setError("");
    try {
      const updated = await userService.uploadAvatar(file);
      setUser(updated);
      window.dispatchEvent(new CustomEvent("social:profile-updated", { detail: updated }));
      notifySuccess("Your profile photo has been updated.");
    } catch (uploadError) {
      notifyError(uploadError, "Your profile photo couldn't be updated.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeAvatar = async () => {
    setIsUploading(true);
    setError("");
    try {
      const updated = await userService.removeAvatar();
      setUser(updated);
      window.dispatchEvent(new CustomEvent("social:profile-updated", { detail: updated }));
      notifySuccess("Your profile photo has been removed.");
    } catch (removeError) {
      notifyError(removeError, "Your profile photo couldn't be removed.");
    } finally {
      setIsUploading(false);
    }
  };

  const uploadCover = async (file?: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notifyError(new Error("Choose a JPG, PNG, or WebP image."), "This cover image type isn't supported.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notifyError(new Error("Cover images must be 5 MB or smaller."), "This cover image is too large.");
      return;
    }

    setIsUploadingCover(true);
    try {
      const updated = await userService.uploadCover(file);
      setUser(updated);
      window.dispatchEvent(new CustomEvent("social:profile-updated", { detail: updated }));
      notifySuccess("Your cover photo has been added.");
    } catch (uploadError) {
      notifyError(uploadError, "Your cover photo couldn't be uploaded.");
    } finally {
      setIsUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  };

  const selectCover = async (coverPicture: string) => {
    if (!user || user.coverPictures?.[0] === coverPicture) return;
    const coverPictures = [coverPicture, ...(user.coverPictures ?? []).filter((cover) => cover !== coverPicture)];
    setIsUpdatingCover(true);
    try {
      const updated = await userService.updateProfile({ coverPictures });
      setUser(updated);
      window.dispatchEvent(new CustomEvent("social:profile-updated", { detail: updated }));
      notifySuccess("Your profile cover has been changed.");
    } catch (coverError) {
      notifyError(coverError, "Your cover couldn't be changed.");
    } finally {
      setIsUpdatingCover(false);
    }
  };

  const removeCover = async (coverPicture: string) => {
    setIsUpdatingCover(true);
    try {
      const updated = await userService.removeCover(coverPicture);
      setUser(updated);
      window.dispatchEvent(new CustomEvent("social:profile-updated", { detail: updated }));
      notifySuccess("Your cover photo has been removed.");
    } catch (coverError) {
      notifyError(coverError, "Your cover photo couldn't be removed.");
    } finally {
      setIsUpdatingCover(false);
    }
  };

  const addExperience = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setIsSavingExperience(true);
    setError("");
    try {
      const updated = await userService.updateProfile({
        workExperience: [...(user.workExperience ?? []), { title: jobTitle.trim(), company: company.trim() }],
      });
      setUser(updated);
      setJobTitle("");
      setCompany("");
      notifySuccess("Work experience has been added.");
    } catch (experienceError) {
      notifyError(experienceError, "Work experience couldn't be saved.");
    } finally {
      setIsSavingExperience(false);
    }
  };

  const loadMorePosts = async () => {
    if (!user || pagination.currentPage >= pagination.totalPages) return;
    setIsLoading(true);
    try {
      const result = await postService.getUserPosts(user._id, pagination.currentPage + 1, 5);
      setPosts((current) => [...current, ...result.posts]);
      setPagination(result.pagination);
    } catch (postError) {
      notifyError(postError, "More posts couldn't be loaded.");
    } finally {
      setIsLoading(false);
    }
  };

  const updatePost = (updated: Post) => {
    setPosts((current) => current.map((post) => post._id === updated._id ? updated : post));
  };

  const startEditing = () => {
    setFirstName(user?.firstName ?? "");
    setLastName(user?.lastName ?? "");
    setIsEditing(true);
  };

  if (isLoading && !user) {
    return <div className="profile-column"><div className="loading-card">Loading your profile…</div></div>;
  }

  return (
    <div className="profile-column">
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="profile-card">
        <div className={`profile-cover${user?.coverPictures?.[0] ? " has-cover-photo" : ""}`}>
          {user?.coverPictures?.[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.coverPictures[0]} alt="Profile cover" className="cover-photo" />
          ) : (
            <>
              <span className="cover-orbit cover-orbit-one" />
              <span className="cover-orbit cover-orbit-two" />
              <span className="cover-caption">Your network, in one place</span>
            </>
          )}
          {isEditing && (
            <button type="button" className="edit-cover-button" onClick={() => setIsCoverManagerOpen(true)} disabled={isUploadingCover || isUpdatingCover}>
              <Icon name="image" /> Edit cover
            </button>
          )}
        </div>
        <div className="profile-identity">
          <div className="profile-avatar-actions">
            <Avatar user={user} size="large" />
            {isEditing && (
              <div className="profile-photo-controls">
                <button type="button" className="profile-media-action" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
                  <Icon name="image" /> {isUploading ? "Uploading…" : "Change photo"}
                </button>
                {user?.profilePicture && (
                  <button type="button" className="profile-media-action remove" onClick={() => void removeAvatar()} disabled={isUploading}>
                    Remove
                  </button>
                )}
              </div>
            )}
            {isEditing && (
              <input
                ref={fileInputRef}
                className="visually-hidden"
                type="file"
                accept="image/*"
                onChange={(event) => void uploadAvatar(event.target.files?.[0])}
                aria-label="Choose a profile photo"
              />
            )}
          </div>
          <div className="profile-details">
            {isEditing ? (
              <form className="profile-edit-form" onSubmit={saveProfile}>
                <label>
                  First name
                  <input value={firstName} onChange={(event) => setFirstName(event.target.value)} required minLength={2} />
                </label>
                <label>
                  Last name
                  <input value={lastName} onChange={(event) => setLastName(event.target.value)} required minLength={2} />
                </label>
                <div className="profile-edit-actions">
                  <button
                    type="button"
                    className="button button-quiet button-small"
                    onClick={() => {
                      setIsEditing(false);
                      setIsCoverManagerOpen(false);
                      setFirstName(user?.firstName ?? "");
                      setLastName(user?.lastName ?? "");
                    }}
                  >Cancel</button>
                  <button className="button button-primary button-small" disabled={isSaving}>
                    {isSaving ? "Saving…" : "Save profile"}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h1>{user ? `${user.firstName} ${user.lastName}` : "Your profile"}</h1>
                <p>{user?.email}</p>
                <span className="profile-network-note"><Icon name="users" /> A profile for every side of you</span>
              </>
            )}
          </div>
          {!isEditing && (
            <button className="button button-secondary edit-profile-button" onClick={startEditing}>
              Edit profile
            </button>
          )}
        </div>
        <div className="profile-subnav">
          <span className="profile-subnav-active">Posts</span>
        </div>
      </section>

      {isCoverManagerOpen && isEditing && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsCoverManagerOpen(false);
        }}>
          <section className="request-modal cover-manager-modal" role="dialog" aria-modal="true" aria-labelledby="cover-manager-title">
            <div className="modal-heading">
              <div>
                <h2 id="cover-manager-title">Customize your cover</h2>
                <p>Add up to 8 cover photos and choose which one appears on your profile.</p>
              </div>
              <button type="button" className="icon-button" onClick={() => setIsCoverManagerOpen(false)} aria-label="Close cover manager">
                <Icon name="close" />
              </button>
            </div>
            <div className="cover-manager-content">
              {(user?.coverPictures?.length ?? 0) > 0 ? (
                <div className="cover-gallery">
                  {user?.coverPictures?.map((coverPicture, index) => (
                    <article className={`cover-gallery-card${index === 0 ? " active" : ""}`} key={coverPicture}>
                      <button type="button" className="cover-gallery-select" onClick={() => void selectCover(coverPicture)} disabled={isUpdatingCover}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={coverPicture} alt={`Saved cover ${index + 1}`} />
                        <span>{index === 0 ? "Current cover" : "Use this cover"}</span>
                      </button>
                      <button type="button" className="cover-gallery-remove" onClick={() => void removeCover(coverPicture)} disabled={isUpdatingCover} aria-label={`Delete saved cover ${index + 1}`}>
                        <Icon name="close" />
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="cover-manager-empty">
                  <Icon name="image" />
                  <strong>No cover photos yet</strong>
                  <span>Add a wide photo to personalize your profile.</span>
                </div>
              )}
              <input
                ref={coverInputRef}
                className="visually-hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => void uploadCover(event.target.files?.[0])}
                aria-label="Choose a cover photo"
              />
              <button
                type="button"
                className="button button-secondary cover-add-button"
                onClick={() => coverInputRef.current?.click()}
                disabled={isUploadingCover || isUpdatingCover || (user?.coverPictures?.length ?? 0) >= 8}
              >
                <Icon name="plus" /> {isUploadingCover ? "Adding photo…" : "Add cover photo"}
              </button>
            </div>
          </section>
        </div>
      )}

      <section className="experience-section">
        <div className="profile-section-title">
          <div><h2>Work experience</h2><p>Share a little about your professional path.</p></div>
          <Icon name="briefcase" />
        </div>
        {user?.workExperience?.length ? (
          <ul className="experience-list">
            {user.workExperience.map((experience, index) => (
              <li key={`${experience.company}-${index}`}>
                <span className="experience-icon"><Icon name="briefcase" /></span>
                <span>
                  <strong>{experience.title}</strong>
                  <small>{experience.company}</small>
                  {(experience.startDate || experience.endDate) && (
                    <small className="experience-dates">
                      {experience.startDate ? new Date(experience.startDate).getFullYear() : ""}
                      {experience.startDate && experience.endDate ? " – " : ""}
                      {experience.endDate ? new Date(experience.endDate).getFullYear() : "Present"}
                    </small>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="experience-empty">Add a role to show your professional experience.</p>
        )}
        <form className="experience-form" onSubmit={addExperience}>
          <label>
            Role
            <input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} required minLength={2} placeholder="e.g. Product designer" />
          </label>
          <label>
            Company
            <input value={company} onChange={(event) => setCompany(event.target.value)} required minLength={2} placeholder="Company name" />
          </label>
          <button className="button button-secondary button-small" disabled={isSavingExperience}>
            {isSavingExperience ? "Saving…" : "Add experience"}
          </button>
        </form>
      </section>

      <section className="composer-card profile-composer" aria-labelledby="profile-composer-title">
        <h2 className="visually-hidden" id="profile-composer-title">Create a post</h2>
        <div className="composer-top">
          <Avatar user={user} />
          <button className="composer-prompt" type="button" onClick={() => document.getElementById("profile-post-content")?.focus()}>
            Share an update with your network
          </button>
        </div>
        <form onSubmit={createPost}>
          <textarea
            id="profile-post-content"
            value={postContent}
            onChange={(event) => setPostContent(event.target.value)}
            placeholder={`What would you like to share${user?.firstName ? `, ${user.firstName}` : ""}?`}
            rows={3}
            aria-labelledby="profile-composer-title"
          />
          {imagePreview && (
            <div className="image-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagePreview} alt="Selected post preview" />
              <button type="button" className="icon-button" onClick={() => choosePostImage()} aria-label="Remove image">
                <Icon name="close" />
              </button>
            </div>
          )}
          <div className="composer-actions">
            <div className="composer-options">
              <input
                ref={postImageInputRef}
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={(event) => choosePostImage(event.target.files?.[0])}
                aria-label="Choose an image to attach"
              />
              <button type="button" className="composer-image" onClick={() => postImageInputRef.current?.click()}>
                <Icon name="image" /><span>Photo</span>
              </button>
              <label className="privacy-select">
                <Icon name="users" />
                <select aria-label="Who can see this post" value={postPrivacy} onChange={(event) => setPostPrivacy(event.target.value as Post["privacy"])}>
                  <option value="public">Anyone</option>
                  <option value="friends">Connections</option>
                  <option value="only_me">Only me</option>
                </select>
                <Icon name="chevron" />
              </label>
            </div>
            <button className="button button-primary" type="submit" disabled={isPosting || (!postContent.trim() && !selectedImage)}>
              {isPosting ? "Sharing…" : "Share"}
            </button>
          </div>
        </form>
      </section>

      <section className="profile-posts">
        <div className="profile-section-title">
          <div>
            <h2>Your posts</h2>
            <p>Updates you’ve shared with your network.</p>
          </div>
          <Icon name="briefcase" />
        </div>
        {posts.length === 0 && !isLoading ? (
          <div className="empty-feed">
            <span className="empty-feed-icon"><Icon name="image" /></span>
            <h2>Your story starts with a post</h2>
            <p>Share an update and it will live here on your profile.</p>
            <Link className="button button-primary" href="/feed">Write a post</Link>
          </div>
        ) : (
          <div className="post-list">
            {posts.map((post) => (
              <PostCard
                key={post._id}
                post={post}
                currentUser={user}
                onPostUpdate={updatePost}
                onPostDelete={(postId) => setPosts((current) => current.filter((item) => item._id !== postId))}
              />
            ))}
          </div>
        )}
        {pagination.currentPage < pagination.totalPages && (
          <button className="button button-secondary load-more" disabled={isLoading} onClick={() => void loadMorePosts()}>
            {isLoading ? "Loading…" : "Show more posts"}
          </button>
        )}
      </section>
    </div>
  );
}
