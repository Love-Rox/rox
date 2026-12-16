/**
 * Import Results Component
 *
 * Summary counts and per-emoji details of a ZIP bulk import.
 *
 * @module components/admin/emojis/ImportResults
 */

import { Trans } from "@lingui/react/macro";
import type { ImportResult } from "./types";

/**
 * Props for the ImportResults component.
 */
export interface ImportResultsProps {
  /** Result returned by the import endpoint */
  importResult: ImportResult;
}

/**
 * Shows added/skipped/failed counts and a details table for an import.
 */
export function ImportResults({ importResult }: ImportResultsProps) {
  return (
    <div className="p-4 bg-(--bg-tertiary) rounded-lg">
      <h4 className="font-medium mb-3">
        <Trans>Import Results</Trans>
      </h4>
      <div className="flex gap-4 mb-4">
        <div className="text-center px-4 py-2 bg-green-100 dark:bg-green-900/30 rounded">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">
            {importResult.success}
          </div>
          <div className="text-xs text-green-600 dark:text-green-400">
            <Trans>Added</Trans>
          </div>
        </div>
        <div className="text-center px-4 py-2 bg-yellow-100 dark:bg-yellow-900/30 rounded">
          <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
            {importResult.skipped}
          </div>
          <div className="text-xs text-yellow-600 dark:text-yellow-400">
            <Trans>Skipped</Trans>
          </div>
        </div>
        <div className="text-center px-4 py-2 bg-red-100 dark:bg-red-900/30 rounded">
          <div className="text-2xl font-bold text-red-600 dark:text-red-400">
            {importResult.failed}
          </div>
          <div className="text-xs text-red-600 dark:text-red-400">
            <Trans>Failed</Trans>
          </div>
        </div>
      </div>

      {/* Details */}
      {importResult.details.length > 0 && (
        <div className="max-h-48 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500 dark:text-gray-400">
              <tr>
                <th className="pb-2">
                  <Trans>Emoji</Trans>
                </th>
                <th className="pb-2">
                  <Trans>Status</Trans>
                </th>
                <th className="pb-2">
                  <Trans>Reason</Trans>
                </th>
              </tr>
            </thead>
            <tbody>
              {importResult.details.map((detail, index) => (
                <tr key={index} className="border-t dark:border-gray-700">
                  <td className="py-1">:{detail.name}:</td>
                  <td className="py-1">
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        detail.status === "success"
                          ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
                          : detail.status === "skipped"
                            ? "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400"
                            : "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
                      }`}
                    >
                      {detail.status}
                    </span>
                  </td>
                  <td className="py-1 text-gray-500 dark:text-gray-400">{detail.reason || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
