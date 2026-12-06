/**
 * Import Tab Component
 *
 * Content of the "import" tab on the admin emoji page: ZIP format help,
 * drag-and-drop upload area, and import results.
 *
 * @module components/admin/emojis/ImportTab
 */

import { Trans } from "@lingui/react/macro";
import { Archive } from "lucide-react";
import { Spinner } from "../../ui/Spinner";
import { ImportResults } from "./ImportResults";
import type { ImportResult } from "./types";

/**
 * Props for the ImportTab component.
 */
export interface ImportTabProps {
  /** Whether an import is in progress */
  isImporting: boolean;
  /** Whether a file is being dragged over the drop area */
  isDragging: boolean;
  /** Result of the last import, if any */
  importResult: ImportResult | null;
  /** Handler for the ZIP file input */
  onZipImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDragOver: (e: React.DragEvent<HTMLLabelElement>) => void;
  onDragLeave: (e: React.DragEvent<HTMLLabelElement>) => void;
  onDrop: (e: React.DragEvent<HTMLLabelElement>) => void;
}

/**
 * ZIP bulk import view for custom emojis.
 */
export function ImportTab({
  isImporting,
  isDragging,
  importResult,
  onZipImport,
  onDragOver,
  onDragLeave,
  onDrop,
}: ImportTabProps) {
  return (
    <>
      <div className="mb-6">
        <h3 className="font-semibold mb-2">
          <Trans>Bulk Import Emojis</Trans>
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          <Trans>
            Upload a ZIP file containing emoji images. You can optionally include a meta.json file
            to specify emoji names, categories, and other metadata.
          </Trans>
        </p>

        {/* ZIP format info */}
        <div className="p-4 bg-(--bg-tertiary) rounded-lg mb-4">
          <h4 className="font-medium text-sm mb-2">
            <Trans>ZIP Format</Trans>
          </h4>
          <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1 list-disc list-inside">
            <li>
              <Trans>Supported formats: PNG, GIF, WebP, APNG</Trans>
            </li>
            <li>
              <Trans>Maximum file size per emoji: 256KB</Trans>
            </li>
            <li>
              <Trans>Maximum ZIP size: 50MB</Trans>
            </li>
            <li>
              <Trans>Emoji names are derived from filenames if no meta.json is provided</Trans>
            </li>
          </ul>

          <div className="mt-3 p-3 bg-white dark:bg-gray-800 rounded border dark:border-gray-600">
            <p className="text-xs font-mono text-gray-600 dark:text-gray-400 mb-1">
              meta.json (optional):
            </p>
            <pre className="text-xs font-mono text-gray-500 dark:text-gray-500 overflow-x-auto">
              {`[
  {
    "name": "emoji_name",
    "file": "emoji_name.png",
    "category": "reactions",
    "aliases": ["alias1", "alias2"],
    "license": "CC BY 4.0",
    "isSensitive": false
  }
]`}
            </pre>
          </div>
        </div>

        {/* Upload area */}
        <label
          className={`flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${
            isDragging
              ? "border-primary-500 bg-primary-50 dark:bg-primary-900/30"
              : "hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/30"
          }`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <input
            type="file"
            accept=".zip"
            onChange={onZipImport}
            className="hidden"
            disabled={isImporting}
          />
          {isImporting ? (
            <>
              <Spinner size="lg" />
              <span className="text-sm text-gray-500 dark:text-gray-400">
                <Trans>Importing emojis...</Trans>
              </span>
            </>
          ) : isDragging ? (
            <>
              <Archive className="w-12 h-12 text-primary-500" />
              <span className="text-sm text-primary-500 font-medium">
                <Trans>Drop ZIP file here</Trans>
              </span>
            </>
          ) : (
            <>
              <Archive className="w-12 h-12 text-gray-400 dark:text-gray-500" />
              <span className="text-sm text-gray-500 dark:text-gray-400">
                <Trans>Click to select a ZIP file or drag and drop</Trans>
              </span>
            </>
          )}
        </label>
      </div>

      {/* Import results */}
      {importResult && <ImportResults importResult={importResult} />}
    </>
  );
}
