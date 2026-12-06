/**
 * Direct message recipients hook.
 *
 * Manages recipient selection for direct-visibility notes in the note composer:
 * selected recipients, debounced user search (local or `user@host` remote
 * lookup), and auto-opening the picker when switching to direct visibility.
 *
 * @module hooks/useDmRecipients
 */

import { useState, useRef, useEffect } from "react";
import type { NoteVisibility } from "../lib/api/notes";
import { usersApi, type User } from "../lib/api/users";

/**
 * Hook to manage DM recipient selection and search.
 *
 * @param currentUserId - ID of the signed-in user, excluded from search results
 * @param visibility - Current note visibility; the picker auto-opens for "direct"
 * @returns Recipient state, setters, and add/remove handlers
 *
 * @example
 * ```tsx
 * const { dmRecipients, addRecipient, removeRecipient } = useDmRecipients(currentUser?.id, visibility);
 * ```
 */
export function useDmRecipients(currentUserId: string | undefined, visibility: NoteVisibility) {
  const [dmRecipients, setDmRecipients] = useState<User[]>([]);
  const [showRecipientSearch, setShowRecipientSearch] = useState(false);
  const [recipientSearchQuery, setRecipientSearchQuery] = useState("");
  const [recipientSearchResults, setRecipientSearchResults] = useState<User[]>([]);
  const [isSearchingRecipients, setIsSearchingRecipients] = useState(false);
  const recipientSearchRef = useRef<HTMLInputElement>(null);

  // Search for DM recipients
  useEffect(() => {
    if (!recipientSearchQuery.trim()) {
      setRecipientSearchResults([]);
      return;
    }

    const searchTimeout = setTimeout(async () => {
      setIsSearchingRecipients(true);
      try {
        const query = recipientSearchQuery.trim();
        let results: User[] = [];

        // Check if query looks like a remote user (user@host format)
        const remoteUserMatch = query.match(/^@?([^@\s]+)@([^@\s]+)$/);
        if (remoteUserMatch && remoteUserMatch[1] && remoteUserMatch[2]) {
          // Try to resolve remote user
          const username = remoteUserMatch[1];
          const host = remoteUserMatch[2];
          try {
            const remoteUser = await usersApi.getByUsername(username, host);
            if (remoteUser) {
              results = [remoteUser];
            }
          } catch {
            // Remote user not found, fall back to local search
            results = await usersApi.search(query, { limit: 10 });
          }
        } else {
          // Regular local search
          results = await usersApi.search(query, { limit: 10 });
        }

        // Filter out already selected recipients and current user
        setRecipientSearchResults(
          results.filter((u) => u.id !== currentUserId && !dmRecipients.some((r) => r.id === u.id)),
        );
      } catch (err) {
        console.error("Failed to search users:", err);
      } finally {
        setIsSearchingRecipients(false);
      }
    }, 300);

    return () => clearTimeout(searchTimeout);
  }, [recipientSearchQuery, currentUserId, dmRecipients]);

  // Auto-show recipient picker when switching to direct visibility
  useEffect(() => {
    if (visibility === "direct" && dmRecipients.length === 0) {
      setShowRecipientSearch(true);
    }
  }, [visibility, dmRecipients.length]);

  const addRecipient = (user: User) => {
    setDmRecipients((prev) => [...prev, user]);
    setRecipientSearchQuery("");
    setRecipientSearchResults([]);
  };

  const removeRecipient = (userId: string) => {
    setDmRecipients((prev) => prev.filter((r) => r.id !== userId));
  };

  return {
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
  };
}
