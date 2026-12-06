/**
 * Visibility selector (public/home/followers/direct) for the note composer.
 *
 * @module components/note/NoteComposerVisibilitySelect
 */

import type { ReactNode } from "react";
import { Trans } from "@lingui/react/macro";
import { Globe, Home as HomeIcon, Lock, Mail, ChevronDown } from "lucide-react";
import { Select, Button as RACButton, Popover, ListBox, ListBoxItem } from "react-aria-components";
import { getModalContainer } from "../../lib/utils/modalContainer";
import type { NoteVisibility } from "../../lib/api/notes";

/**
 * Props for the NoteComposerVisibilitySelect component.
 */
export interface NoteComposerVisibilitySelectProps {
  /** Selected visibility */
  visibility: NoteVisibility;
  /** Changes the selected visibility */
  setVisibility: (value: NoteVisibility) => void;
  /** Whether a submit is in progress (disables the selector) */
  isSubmitting: boolean;
}

/**
 * Visibility selector (public/home/followers/direct) for the note composer.
 */
export function NoteComposerVisibilitySelect({
  visibility,
  setVisibility,
  isSubmitting,
}: NoteComposerVisibilitySelectProps) {
  const visibilityOptions: { value: NoteVisibility; label: ReactNode; icon: ReactNode }[] = [
    { value: "public", label: <Trans>Public</Trans>, icon: <Globe className="w-4 h-4" /> },
    { value: "home", label: <Trans>Home</Trans>, icon: <HomeIcon className="w-4 h-4" /> },
    { value: "followers", label: <Trans>Followers</Trans>, icon: <Lock className="w-4 h-4" /> },
    { value: "direct", label: <Trans>Direct</Trans>, icon: <Mail className="w-4 h-4" /> },
  ];

  return (
    <Select
      selectedKey={visibility}
      onSelectionChange={(key) => setVisibility(key as NoteVisibility)}
      isDisabled={isSubmitting}
    >
      <RACButton className="flex items-center gap-1 px-2 py-1 rounded-md border border-gray-300 dark:border-gray-600 text-sm hover:border-gray-400 dark:hover:border-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed bg-white dark:bg-gray-800">
        {visibilityOptions.find((opt) => opt.value === visibility)?.icon}
        <span className="text-sm text-gray-900 dark:text-gray-100">
          {visibilityOptions.find((opt) => opt.value === visibility)?.label}
        </span>
        <ChevronDown className="w-3 h-3 text-gray-500 dark:text-gray-400 ml-1" />
      </RACButton>
      <Popover
        UNSTABLE_portalContainer={getModalContainer()}
        className="mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg overflow-hidden min-w-35"
      >
        <ListBox className="outline-none py-1">
          {visibilityOptions.map((option) => (
            <ListBoxItem
              key={option.value}
              id={option.value}
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 focus:bg-gray-100 dark:focus:bg-gray-700 focus:outline-none data-selected:bg-primary-50 dark:data-selected:bg-primary-900/30 data-selected:text-primary-900 dark:data-selected:text-primary-100"
            >
              {option.icon}
              <span>{option.label}</span>
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}
