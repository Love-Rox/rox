/**
 * Remaining-character counter with a circular progress indicator for the note composer.
 *
 * @module components/note/NoteComposerCharCounter
 */

/**
 * Props for the NoteComposerCharCounter component.
 */
export interface NoteComposerCharCounterProps {
  /** Current text length */
  textLength: number;
  /** Maximum allowed text length */
  maxLength: number;
}

/**
 * Remaining-character counter with a circular progress indicator for the note composer.
 */
export function NoteComposerCharCounter({ textLength, maxLength }: NoteComposerCharCounterProps) {
  const remainingChars = maxLength - textLength;

  return (
    <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
      <span
        className={`text-xs font-medium tabular-nums transition-colors ${
          remainingChars < 0
            ? "text-red-500"
            : remainingChars < 100
              ? "text-yellow-600 dark:text-yellow-400"
              : "text-gray-400 dark:text-gray-500"
        }`}
      >
        {remainingChars}
      </span>
      {/* Small circular indicator */}
      <svg className="w-4 h-4 -rotate-90" viewBox="0 0 16 16">
        <circle
          cx="8"
          cy="8"
          r="6"
          fill="none"
          strokeWidth="2"
          className="text-gray-200 dark:text-gray-600"
          stroke="currentColor"
        />
        <circle
          cx="8"
          cy="8"
          r="6"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${Math.min(Math.max((textLength / maxLength) * 37.7, 0), 37.7)} 37.7`}
          className={`transition-all duration-150 ${
            remainingChars < 0
              ? "text-red-500"
              : remainingChars < 100
                ? "text-yellow-500"
                : "text-green-500"
          }`}
          stroke="currentColor"
        />
      </svg>
    </div>
  );
}
