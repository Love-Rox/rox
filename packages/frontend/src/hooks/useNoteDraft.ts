/**
 * Note composer draft hook.
 *
 * Wraps {@link useDraft} with the note composer's draft UI: the "unsaved draft"
 * banner, the drafts list, and restore/save/load/delete/new actions that
 * write back into the composer fields.
 *
 * @module hooks/useNoteDraft
 */

import { useState, useEffect } from "react";
import type { RefObject } from "react";
import { useAtom } from "jotai";
import { t } from "@lingui/core/macro";
import { addToastAtom } from "../lib/atoms/toast";
import type { NoteVisibility } from "../lib/api/notes";
import { useDraft } from "./useDraft";

/**
 * Composer fields and setters the draft actions read from and write to.
 */
export interface UseNoteDraftOptions {
  text: string;
  cw: string;
  showCw: boolean;
  visibility: NoteVisibility;
  setText: (value: string) => void;
  setCw: (value: string) => void;
  setShowCw: (value: boolean) => void;
  setVisibility: (value: NoteVisibility) => void;
  /** Composer textarea, resized after loading draft content */
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  /** Reply target note ID; the draft banner is not shown for replies */
  replyId?: string;
}

/**
 * Hook to manage drafts in the note composer.
 *
 * @param options - Composer fields, setters, textarea ref, and reply ID
 * @returns Draft list state, banner/list visibility, and draft action handlers
 *
 * @example
 * ```tsx
 * const { showDraftBanner, handleRestoreDraft, clearDraft } = useNoteDraft({ text, cw, ... });
 * ```
 */
export function useNoteDraft({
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
}: UseNoteDraftOptions) {
  const [, addToast] = useAtom(addToastAtom);

  const {
    loadDraft,
    clearDraft,
    hasDraft,
    saveAsNewDraft,
    loadDraftById,
    deleteDraft,
    startNewDraft,
    drafts,
    currentDraftId,
  } = useDraft();
  const [showDraftBanner, setShowDraftBanner] = useState(false);
  const [showDraftList, setShowDraftList] = useState(false);

  // Load draft on mount (only if not replying)
  useEffect(() => {
    if (!replyId && hasDraft) {
      setShowDraftBanner(true);
    }
  }, [replyId, hasDraft]);

  const handleRestoreDraft = () => {
    const draft = loadDraft();
    if (draft) {
      setText(draft.text);
      setCw(draft.cw);
      setShowCw(draft.showCw);
      setVisibility(draft.visibility);
      setShowDraftBanner(false);

      // Auto-resize textarea
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
      }

      addToast({
        type: "success",
        message: t`Draft restored`,
      });
    }
  };

  const handleDiscardDraft = () => {
    clearDraft();
    setShowDraftBanner(false);
    addToast({
      type: "info",
      message: t`Draft discarded`,
    });
  };

  const handleSaveAsNewDraft = () => {
    if (!text.trim() && !cw.trim()) {
      addToast({
        type: "error",
        message: t`Cannot save empty draft`,
      });
      return;
    }

    saveAsNewDraft({ text, cw, showCw, visibility });
    addToast({
      type: "success",
      message: t`Draft saved`,
    });
  };

  const handleLoadDraft = (id: string) => {
    const draft = loadDraftById(id);
    if (draft) {
      setText(draft.text);
      setCw(draft.cw);
      setShowCw(draft.showCw);
      setVisibility(draft.visibility);
      setShowDraftList(false);

      // Auto-resize textarea
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
      }

      addToast({
        type: "success",
        message: t`Draft loaded`,
      });
    }
  };

  const handleDeleteDraft = (id: string) => {
    // React Aria Button stops propagation by default
    deleteDraft(id);
    addToast({
      type: "info",
      message: t`Draft deleted`,
    });
  };

  const handleNewDraft = () => {
    startNewDraft();
    setText("");
    setCw("");
    setShowCw(false);
    setVisibility("public");
    setShowDraftList(false);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  return {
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
  };
}
