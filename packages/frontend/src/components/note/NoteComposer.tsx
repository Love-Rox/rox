"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { Image as ImageIcon, Eye, Save, HardDrive } from "lucide-react";
import { NOTE_TEXT_MAX_LENGTH } from "shared";
import { MfmRenderer } from "../mfm/MfmRenderer";
import { Button } from "../ui/Button";
import { Card, CardContent } from "../ui/Card";
import { Avatar } from "../ui/Avatar";
import { ProgressBar } from "../ui/ProgressBar";
import { Spinner } from "../ui/Spinner";
import { InlineError } from "../ui/ErrorMessage";
import { EmojiPicker } from "../ui/EmojiPicker";
import { useAtom, useAtomValue } from "jotai";
import { currentUserAtom, tokenAtom } from "../../lib/atoms/auth";
import { addToastAtom } from "../../lib/atoms/toast";
import { notificationSoundAtom, notificationVolumeAtom } from "../../lib/atoms/uiSettings";
import { notesApi } from "../../lib/api/notes";
import { playPostSound } from "../../lib/utils/notificationSound";
import type { NoteVisibility } from "../../lib/api/notes";
import { uploadFile } from "../../lib/api/drive";
import { useNoteDraft } from "../../hooks/useNoteDraft";
import { useNoteAttachments } from "../../hooks/useNoteAttachments";
import { useDmRecipients } from "../../hooks/useDmRecipients";
import { useMentionSuggestions } from "../../hooks/useMentionSuggestions";
import { useEmojiSuggestions } from "../../hooks/useEmojiSuggestions";
import { scheduledNotesApi } from "../../lib/api/scheduled-notes";
import { DrivePickerDialog } from "../drive/DrivePickerDialog";
import { NoteComposerAttachments } from "./NoteComposerAttachments";
import { NoteComposerDrafts } from "./NoteComposerDrafts";
import { NoteComposerSchedulePicker } from "./NoteComposerSchedulePicker";
import { NoteComposerDraftBanner } from "./NoteComposerDraftBanner";
import { NoteComposerRecipientPicker } from "./NoteComposerRecipientPicker";
import { NoteComposerCharCounter } from "./NoteComposerCharCounter";
import { NoteComposerMentionSuggestions } from "./NoteComposerMentionSuggestions";
import { NoteComposerEmojiSuggestions } from "./NoteComposerEmojiSuggestions";
import { NoteComposerVisibilitySelect } from "./NoteComposerVisibilitySelect";

export interface NoteComposerProps {
  /**
   * Callback when a note is successfully created
   */
  onNoteCreated?: () => void;
  /**
   * Initial text content for reply
   */
  replyTo?: string;
  /**
   * Reply target note ID
   */
  replyId?: string;
  /**
   * Initial visibility setting (e.g., "direct" for DM mode)
   */
  initialVisibility?: NoteVisibility;
  /**
   * Auto-focus the text input when component mounts
   */
  autoFocus?: boolean;
}

/**
 * Component for composing and posting new notes
 *
 * Features:
 * - Text input with auto-resize textarea
 * - File attachments (images)
 * - Content Warning (CW) toggle
 * - Visibility selector (public/home/followers/direct)
 * - Character counter
 * - Draft auto-save and recovery
 * - Submit with loading state
 */
export function NoteComposer({
  onNoteCreated,
  replyTo,
  replyId,
  initialVisibility,
  autoFocus,
}: NoteComposerProps) {
  const [currentUser] = useAtom(currentUserAtom);
  const [token] = useAtom(tokenAtom);
  const [, addToast] = useAtom(addToastAtom);
  const notificationSound = useAtomValue(notificationSoundAtom);
  const notificationVolume = useAtomValue(notificationVolumeAtom);
  const [text, setText] = useState("");
  const [cw, setCw] = useState("");
  const [showCw, setShowCw] = useState(false);
  const [visibility, setVisibility] = useState<NoteVisibility>(
    initialVisibility === "specified" ? "direct" : initialVisibility || "public",
  );
  const {
    files,
    setFiles,
    driveFiles,
    setDriveFiles,
    totalFileCount,
    handleFileSelect,
    removeFile,
    removeDriveFile,
    handleDriveFilesSelect,
    handleDragOver,
    handleDrop,
  } = useNoteAttachments();
  const [showDrivePicker, setShowDrivePicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const handleSubmitRef = useRef<() => void>(() => {});

  // Scheduled post state
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);

  // Mention suggestions
  const {
    suggestions: mentionSuggestions,
    isLoading: isMentionLoading,
    selectedIndex: mentionSelectedIndex,
    showSuggestions: showMentionSuggestions,
    handleTextChange: handleMentionTextChange,
    handleKeyDown: handleMentionKeyDown,
    selectSuggestion: selectMentionSuggestion,
    closeSuggestions: closeMentionSuggestions,
  } = useMentionSuggestions();

  // Emoji suggestions
  const {
    suggestions: emojiSuggestions,
    isLoading: isEmojiLoading,
    selectedIndex: emojiSelectedIndex,
    showSuggestions: showEmojiSuggestions,
    handleTextChange: handleEmojiTextChange,
    handleKeyDown: handleEmojiKeyDown,
    selectSuggestion: selectEmojiSuggestion,
    closeSuggestions: closeEmojiSuggestions,
  } = useEmojiSuggestions();

  // Draft management
  const {
    clearDraft,
    drafts,
    currentDraftId,
    showDraftBanner,
    showDraftList,
    setShowDraftList,
    handleRestoreDraft,
    handleDiscardDraft,
    handleSaveAsNewDraft,
    handleLoadDraft,
    handleDeleteDraft,
    handleNewDraft,
  } = useNoteDraft({
    text,
    cw,
    showCw,
    visibility,
    setText,
    setCw,
    setShowCw,
    setVisibility,
    textareaRef,
    replyId,
  });

  // Auto-focus textarea when requested
  useEffect(() => {
    if (!autoFocus) return;
    // Use setTimeout to ensure modal animation completes
    const timeoutId = setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
    return () => clearTimeout(timeoutId);
  }, [autoFocus]);

  // DM recipient selection
  const {
    dmRecipients,
    setDmRecipients,
    showRecipientSearch,
    setShowRecipientSearch,
    recipientSearchQuery,
    setRecipientSearchQuery,
    recipientSearchResults,
    isSearchingRecipients,
    recipientSearchRef,
    addRecipient,
    removeRecipient,
  } = useDmRecipients(currentUser?.id, visibility);

  const maxLength = NOTE_TEXT_MAX_LENGTH;

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    const cursorPosition = e.target.selectionStart;
    setText(newText);
    // Auto-resize textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
    // Trigger mention detection
    handleMentionTextChange(newText, cursorPosition);
    // Trigger emoji detection
    handleEmojiTextChange(newText, cursorPosition);
  };

  // Handle keyboard events for suggestions (mentions and emojis)
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Cmd+Enter (Mac) or Ctrl+Enter (Windows/Linux) to submit
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        // Only submit if not already submitting and content is valid
        if (
          !isSubmitting &&
          !isUploading &&
          (text.trim() || totalFileCount > 0) &&
          text.length <= maxLength
        ) {
          handleSubmitRef.current();
        }
        return;
      }

      // Check if mention suggestions should handle this event
      if (handleMentionKeyDown(e)) {
        e.preventDefault();
        // If Enter or Tab was pressed, select the current suggestion
        if (e.key === "Enter" || e.key === "Tab") {
          const suggestion = mentionSuggestions[mentionSelectedIndex];
          if (suggestion) {
            const newText = selectMentionSuggestion(suggestion);
            setText(newText);
            // Update cursor position after the inserted mention
            setTimeout(() => {
              if (textareaRef.current) {
                textareaRef.current.focus();
              }
            }, 0);
          }
        }
        return;
      }

      // Check if emoji suggestions should handle this event
      if (handleEmojiKeyDown(e)) {
        e.preventDefault();
        // If Enter or Tab was pressed, select the current suggestion
        if (e.key === "Enter" || e.key === "Tab") {
          const suggestion = emojiSuggestions[emojiSelectedIndex];
          if (suggestion) {
            const newText = selectEmojiSuggestion(suggestion);
            setText(newText);
            // Update cursor position after the inserted emoji
            setTimeout(() => {
              if (textareaRef.current) {
                textareaRef.current.focus();
              }
            }, 0);
          }
        }
      }
    },
    [
      handleMentionKeyDown,
      mentionSuggestions,
      mentionSelectedIndex,
      selectMentionSuggestion,
      handleEmojiKeyDown,
      emojiSuggestions,
      emojiSelectedIndex,
      selectEmojiSuggestion,
      isSubmitting,
      isUploading,
      text,
      totalFileCount,
      maxLength,
    ],
  );

  // Handle clicking on a mention suggestion
  const handleMentionClick = useCallback(
    (index: number) => {
      const suggestion = mentionSuggestions[index];
      if (suggestion) {
        const newText = selectMentionSuggestion(suggestion);
        setText(newText);
        // Focus back on textarea
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
          }
        }, 0);
      }
    },
    [mentionSuggestions, selectMentionSuggestion],
  );

  // Handle clicking on an emoji suggestion
  const handleEmojiClick = useCallback(
    (index: number) => {
      const suggestion = emojiSuggestions[index];
      if (suggestion) {
        const newText = selectEmojiSuggestion(suggestion);
        setText(newText);
        // Focus back on textarea
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
          }
        }, 0);
      }
    },
    [emojiSuggestions, selectEmojiSuggestion],
  );

  const handleEmojiSelect = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newText = text.substring(0, start) + emoji + text.substring(end);

    setText(newText);

    // Move cursor after the emoji
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  const handleSubmit = async (scheduleDate?: string) => {
    if (!text.trim() && totalFileCount === 0) {
      setError(t`Please enter text or attach files`);
      return;
    }

    if (text.length > maxLength) {
      setError(t`Text exceeds ${maxLength} characters`);
      return;
    }

    if (!token) {
      setError(t`Authentication required`);
      return;
    }

    // Validate DM recipients for direct visibility
    if (visibility === "direct" && dmRecipients.length === 0) {
      setError(t`Please select at least one recipient for direct message`);
      return;
    }

    // Validate scheduled date is in the future
    if (scheduleDate) {
      const scheduledTime = new Date(scheduleDate).getTime();
      if (scheduledTime <= Date.now()) {
        setError(t`Scheduled time must be in the future`);
        return;
      }
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Start with already-uploaded drive file IDs
      const fileIds: string[] = driveFiles.map((f) => f.id);

      // Upload new files and get their IDs
      if (files.length > 0) {
        setIsUploading(true);
        setUploadProgress(0);

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          if (!file) continue;

          try {
            const uploadedFile = await uploadFile({ file }, token);
            fileIds.push(uploadedFile.id);

            // Update progress
            setUploadProgress(Math.round(((i + 1) / files.length) * 100));
          } catch (uploadError) {
            console.error("Failed to upload file:", uploadError);
            throw new Error(t`Failed to upload ${file.name}`);
          }
        }

        setIsUploading(false);
        setUploadProgress(0);
      }

      // Prepare visibleUserIds for DMs
      const visibleUserIds = visibility === "direct" ? dmRecipients.map((r) => r.id) : undefined;

      if (scheduleDate) {
        // Create scheduled note
        await scheduledNotesApi.create({
          text: text.trim(),
          cw: showCw && cw.trim() ? cw.trim() : undefined,
          visibility,
          fileIds: fileIds.length > 0 ? fileIds : undefined,
          replyId,
          scheduledAt: scheduleDate,
          visibleUserIds,
        });

        addToast({
          type: "success",
          message: t`Note scheduled successfully`,
        });
      } else {
        // Create note immediately
        await notesApi.createNote({
          text: text.trim(),
          cw: showCw && cw.trim() ? cw.trim() : undefined,
          visibility,
          fileIds: fileIds.length > 0 ? fileIds : undefined,
          replyId,
          visibleUserIds,
        });

        // Play success sound
        playPostSound(notificationSound, notificationVolume);

        addToast({
          type: "success",
          message: t`Note posted successfully`,
        });
      }

      // Reset form
      setText("");
      setCw("");
      setShowCw(false);
      setVisibility("public");
      setFiles([]);
      setDriveFiles([]);
      setScheduledAt(null);
      setShowSchedulePicker(false);
      setDmRecipients([]);
      setShowRecipientSearch(false);
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }

      // Clear draft
      clearDraft();

      onNoteCreated?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to create note";
      setError(errorMessage);

      // Show error toast
      addToast({
        type: "error",
        message: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
      setIsUploading(false);
    }
  };

  // Keep ref updated for use in handleKeyDown (which is defined before handleSubmit)
  handleSubmitRef.current = () => handleSubmit();

  const handleScheduleSubmit = () => {
    if (scheduledAt) {
      handleSubmit(scheduledAt);
    }
  };

  if (!currentUser) {
    return null;
  }

  const userInitials = currentUser.name
    ? currentUser.name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : currentUser.username.slice(0, 2).toUpperCase();

  return (
    <Card className="mb-6">
      <CardContent className="p-4">
        {/* Draft banner */}
        {showDraftBanner && !replyId && (
          <NoteComposerDraftBanner onRestore={handleRestoreDraft} onDiscard={handleDiscardDraft} />
        )}

        <div className="flex gap-3">
          <Avatar
            src={currentUser.avatarUrl}
            alt={currentUser.name || currentUser.username}
            fallback={userInitials}
            size="md"
          />

          <div className="flex-1 space-y-3">
            {/* Reply indicator */}
            {replyTo && (
              <div className="text-sm text-gray-600 dark:text-gray-400">
                <Trans>Replying to</Trans>{" "}
                <span className="text-primary-600 dark:text-primary-400 font-medium">
                  {replyTo}
                </span>
              </div>
            )}

            {/* DM Recipient Selection - shown when visibility is "direct" */}
            {visibility === "direct" && (
              <NoteComposerRecipientPicker
                dmRecipients={dmRecipients}
                removeRecipient={removeRecipient}
                addRecipient={addRecipient}
                showRecipientSearch={showRecipientSearch}
                setShowRecipientSearch={setShowRecipientSearch}
                recipientSearchQuery={recipientSearchQuery}
                setRecipientSearchQuery={setRecipientSearchQuery}
                recipientSearchResults={recipientSearchResults}
                isSearchingRecipients={isSearchingRecipients}
                recipientSearchRef={recipientSearchRef}
              />
            )}

            {/* Content Warning */}
            {showCw && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={cw}
                  onChange={(e) => setCw(e.target.value)}
                  placeholder="Content Warning"
                  className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            )}

            {/* Main textarea with character counter bar */}
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={text}
                onChange={handleTextChange}
                onKeyDown={handleKeyDown}
                onBlur={() => {
                  // Delay closing to allow click on suggestions
                  setTimeout(() => {
                    closeMentionSuggestions();
                    closeEmojiSuggestions();
                  }, 150);
                }}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                placeholder={replyTo ? `Reply to ${replyTo}` : "What's happening?"}
                className="w-full min-h-25 resize-none rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 px-3 py-2 pr-16 focus:outline-none focus:ring-2 focus:ring-primary-500"
                disabled={isSubmitting}
              />
              {/* Character counter - fixed position in textarea corner */}
              <NoteComposerCharCounter textLength={text.length} maxLength={maxLength} />

              {/* Mention suggestions popup */}
              {showMentionSuggestions && (
                <NoteComposerMentionSuggestions
                  isMentionLoading={isMentionLoading}
                  mentionSuggestions={mentionSuggestions}
                  mentionSelectedIndex={mentionSelectedIndex}
                  handleMentionClick={handleMentionClick}
                />
              )}

              {/* Emoji suggestions popup */}
              {showEmojiSuggestions && !showMentionSuggestions && (
                <NoteComposerEmojiSuggestions
                  isEmojiLoading={isEmojiLoading}
                  emojiSuggestions={emojiSuggestions}
                  emojiSelectedIndex={emojiSelectedIndex}
                  handleEmojiClick={handleEmojiClick}
                />
              )}
            </div>

            {/* MFM Preview */}
            {showPreview && text.trim() && (
              <div className="rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-3">
                <div className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium">
                  <Trans>Preview</Trans>
                </div>
                <div className="text-gray-900 dark:text-gray-100 whitespace-pre-wrap wrap-break-word">
                  <MfmRenderer text={text} />
                </div>
              </div>
            )}

            {/* File previews (new uploads + drive files) */}
            <NoteComposerAttachments
              files={files}
              driveFiles={driveFiles}
              onRemoveFile={removeFile}
              onRemoveDriveFile={removeDriveFile}
            />

            {/* Upload progress bar */}
            {isUploading && uploadProgress > 0 && (
              <div className="space-y-1">
                <ProgressBar value={uploadProgress} showPercent size="md" />
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  <Trans>Uploading files...</Trans> {uploadProgress}%
                </p>
              </div>
            )}

            {/* Error message */}
            {error && <InlineError message={error} />}

            {/* Toolbar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 sm:gap-2 flex-wrap flex-1 min-w-0">
                {/* File upload button */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting || totalFileCount >= 4}
                  className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  type="button"
                  title={t`Add images`}
                  aria-label={t`Add images`}
                >
                  <ImageIcon className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />

                {/* Drive picker button */}
                <button
                  onClick={() => setShowDrivePicker(true)}
                  disabled={isSubmitting || totalFileCount >= 4}
                  className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  type="button"
                  title={t`Select from drive`}
                  aria-label={t`Select from drive`}
                >
                  <HardDrive className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>

                {/* CW toggle button */}
                <button
                  onClick={() => setShowCw(!showCw)}
                  disabled={isSubmitting}
                  className={`p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 ${
                    showCw
                      ? "bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400"
                      : "text-gray-600 dark:text-gray-400"
                  }`}
                  type="button"
                  title="Content Warning"
                  aria-label="Toggle content warning"
                  aria-pressed={showCw}
                >
                  CW
                </button>

                {/* Emoji picker */}
                <EmojiPicker onEmojiSelect={handleEmojiSelect} isDisabled={isSubmitting} />

                {/* MFM Preview toggle */}
                <button
                  onClick={() => setShowPreview(!showPreview)}
                  disabled={isSubmitting}
                  className={`p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 ${
                    showPreview
                      ? "bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400"
                      : "text-gray-600 dark:text-gray-400"
                  }`}
                  type="button"
                  title="Preview MFM"
                  aria-label="Toggle MFM preview"
                  aria-pressed={showPreview}
                >
                  <Eye className="w-5 h-5" />
                </button>

                {/* Save draft button */}
                <button
                  onClick={handleSaveAsNewDraft}
                  disabled={isSubmitting || (!text.trim() && !cw.trim())}
                  className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-600 dark:text-gray-400"
                  type="button"
                  title={t`Save draft`}
                  aria-label={t`Save draft`}
                >
                  <Save className="w-5 h-5" />
                </button>

                {/* Drafts list button */}
                <NoteComposerDrafts
                  drafts={drafts}
                  currentDraftId={currentDraftId}
                  isOpen={showDraftList}
                  isDisabled={isSubmitting}
                  onToggle={() => setShowDraftList(!showDraftList)}
                  onLoadDraft={handleLoadDraft}
                  onDeleteDraft={handleDeleteDraft}
                  onNewDraft={handleNewDraft}
                />

                {/* Visibility selector */}
                <NoteComposerVisibilitySelect
                  visibility={visibility}
                  setVisibility={setVisibility}
                  isSubmitting={isSubmitting}
                />

                {/* Schedule post button (not available for replies) */}
                {!replyId && (
                  <NoteComposerSchedulePicker
                    scheduledAt={scheduledAt}
                    isOpen={showSchedulePicker}
                    isDisabled={isSubmitting}
                    isSubmitDisabled={
                      isSubmitting ||
                      isUploading ||
                      (!text.trim() && totalFileCount === 0) ||
                      text.length > maxLength
                    }
                    onToggle={() => setShowSchedulePicker(!showSchedulePicker)}
                    onScheduledAtChange={setScheduledAt}
                    onScheduleSubmit={handleScheduleSubmit}
                    onCancel={() => {
                      setScheduledAt(null);
                      setShowSchedulePicker(false);
                    }}
                  />
                )}
              </div>

              {/* Submit button with shortcut hint */}
              <div className="flex flex-col items-end gap-1">
                <Button
                  onPress={() => handleSubmit()}
                  isDisabled={
                    isSubmitting ||
                    isUploading ||
                    (!text.trim() && totalFileCount === 0) ||
                    text.length > maxLength
                  }
                  variant="primary"
                  size="sm"
                  className="min-w-18 shrink-0"
                >
                  <span className="flex items-center justify-center gap-2 whitespace-nowrap">
                    {(isUploading || isSubmitting) && <Spinner size="xs" variant="white" />}
                    {isUploading ? (
                      <Trans>Uploading...</Trans>
                    ) : isSubmitting ? (
                      <Trans>Posting...</Trans>
                    ) : replyId ? (
                      <Trans>Reply</Trans>
                    ) : (
                      <Trans>Post</Trans>
                    )}
                  </span>
                </Button>
                <span className="text-xs text-muted-foreground">
                  {typeof navigator !== "undefined" &&
                  /Mac|iPhone|iPad|iPod/.test(navigator.platform)
                    ? "⌘↵"
                    : "Ctrl+Enter"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>

      {/* Drive Picker Dialog */}
      <DrivePickerDialog
        isOpen={showDrivePicker}
        onClose={() => setShowDrivePicker(false)}
        onSelect={handleDriveFilesSelect}
        maxFiles={4}
        currentFileCount={totalFileCount}
        fileTypes={["image"]}
      />
    </Card>
  );
}
