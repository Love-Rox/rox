/**
 * Recipient selection for direct-visibility notes in the note composer.
 *
 * @module components/note/NoteComposerRecipientPicker
 */

import type { RefObject } from "react";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { X, Mail, UserPlus, Search } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { Spinner } from "../ui/Spinner";
import type { User } from "../../lib/api/users";

/**
 * Props for the NoteComposerRecipientPicker component.
 */
export interface NoteComposerRecipientPickerProps {
  /** Selected recipients */
  dmRecipients: User[];
  /** Removes a selected recipient */
  removeRecipient: (userId: string) => void;
  /** Adds a recipient from the search results */
  addRecipient: (user: User) => void;
  /** Whether the search input is shown */
  showRecipientSearch: boolean;
  setShowRecipientSearch: (value: boolean) => void;
  /** Current search query */
  recipientSearchQuery: string;
  setRecipientSearchQuery: (value: string) => void;
  /** Users matching the search query */
  recipientSearchResults: User[];
  /** Whether a search is in progress */
  isSearchingRecipients: boolean;
  /** Search input element, focused when opening the search */
  recipientSearchRef: RefObject<HTMLInputElement | null>;
}

/**
 * Recipient selection for direct-visibility notes in the note composer.
 */
export function NoteComposerRecipientPicker({
  dmRecipients,
  removeRecipient,
  addRecipient,
  showRecipientSearch,
  setShowRecipientSearch,
  recipientSearchQuery,
  setRecipientSearchQuery,
  recipientSearchResults,
  isSearchingRecipients,
  recipientSearchRef,
}: NoteComposerRecipientPickerProps) {
  return (
    <div className="space-y-2 p-3 rounded-md bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
      <div className="flex items-center gap-2 text-sm font-medium text-blue-900 dark:text-blue-100">
        <Mail className="w-4 h-4" />
        <Trans>Direct Message Recipients</Trans>
      </div>

      {/* Selected recipients */}
      {dmRecipients.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {dmRecipients.map((recipient) => (
            <div
              key={recipient.id}
              className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-white dark:bg-gray-800 border border-blue-300 dark:border-blue-700 text-sm"
            >
              <Avatar
                src={recipient.avatarUrl}
                alt={recipient.name || recipient.username}
                fallback={recipient.username.slice(0, 2).toUpperCase()}
                size="sm"
                className="w-5! h-5!"
              />
              <span className="text-gray-900 dark:text-gray-100">@{recipient.username}</span>
              <button
                type="button"
                onClick={() => removeRecipient(recipient.id)}
                className="p-0.5 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
                aria-label={t`Remove ${recipient.username}`}
              >
                <X className="w-3 h-3 text-gray-500" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Recipient search input */}
      {showRecipientSearch && (
        <div className="relative">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              ref={recipientSearchRef}
              type="text"
              value={recipientSearchQuery}
              onChange={(e) => setRecipientSearchQuery(e.target.value)}
              placeholder={t`Search users...`}
              className="w-full pl-9 pr-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          {/* Search results dropdown */}
          {(recipientSearchResults.length > 0 || isSearchingRecipients) && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg overflow-hidden z-50 max-h-48 overflow-y-auto">
              {isSearchingRecipients ? (
                <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
                  <Spinner size="xs" />
                  <Trans>Searching...</Trans>
                </div>
              ) : (
                recipientSearchResults.map((user) => (
                  <div
                    key={user.id}
                    onClick={() => addRecipient(user)}
                    onKeyDown={(e) => e.key === "Enter" && addRecipient(user)}
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700"
                    role="button"
                    tabIndex={0}
                  >
                    <Avatar
                      src={user.avatarUrl}
                      alt={user.name || user.username}
                      fallback={user.username.slice(0, 2).toUpperCase()}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                        {user.name || user.username}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        @{user.username}
                        {user.host && `@${user.host}`}
                      </div>
                    </div>
                    <UserPlus className="w-4 h-4 text-gray-400" />
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Add recipient button */}
      {!showRecipientSearch && (
        <button
          type="button"
          onClick={() => {
            setShowRecipientSearch(true);
            setTimeout(() => recipientSearchRef.current?.focus(), 0);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-800/30 rounded-md transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <Trans>Add recipient</Trans>
        </button>
      )}
    </div>
  );
}
