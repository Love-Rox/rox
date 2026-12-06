/**
 * Remote Emojis Tab Component
 *
 * Content of the "remote" tab on the admin emoji page: lists emojis collected
 * from other servers and lets administrators adopt them as local emojis.
 *
 * @module components/admin/emojis/RemoteEmojisTab
 */

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { Download, Globe } from "lucide-react";
import { getProxiedImageUrl } from "../../../lib/utils/imageProxy";
import { Spinner } from "../../ui/Spinner";
import type { CustomEmoji } from "./types";

/**
 * Props for the RemoteEmojisTab component.
 */
export interface RemoteEmojisTabProps {
  /** Remote emojis collected from other servers */
  remoteEmojis: CustomEmoji[];
  /** Hosts that remote emojis came from */
  remoteHosts: string[];
  /** Whether remote emojis are being loaded */
  isLoadingRemote: boolean;
  /** Host filter ("" for all) */
  filterHost: string;
  setFilterHost: (value: string) => void;
  /** ID of the emoji currently being adopted, if any */
  adoptingEmoji: string | null;
  /** Adopts a remote emoji as a local emoji */
  onAdopt: (emoji: CustomEmoji) => void;
}

/**
 * Remote emoji list with host filter and adopt actions.
 */
export function RemoteEmojisTab({
  remoteEmojis,
  remoteHosts,
  isLoadingRemote,
  filterHost,
  setFilterHost,
  adoptingEmoji,
  onAdopt,
}: RemoteEmojisTabProps) {
  return (
    <>
      <div className="mb-4">
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          <Trans>
            Remote emojis are collected from reactions received from other servers. You can adopt
            them as local emojis to use on your instance.
          </Trans>
        </p>

        {/* Host filter */}
        {remoteHosts.length > 0 && (
          <div className="flex gap-4">
            <select
              value={filterHost}
              onChange={(e) => {
                setFilterHost(e.target.value);
              }}
              className="px-3 py-2 border rounded-md"
            >
              <option value="">{t`All Servers`}</option>
              {remoteHosts.map((host) => (
                <option key={host} value={host}>
                  {host}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {isLoadingRemote ? (
        <div className="flex items-center justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : remoteEmojis.length === 0 ? (
        <div className="text-center py-12">
          <Globe className="w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <p className="text-gray-500 dark:text-gray-400">
            <Trans>No remote emojis collected yet</Trans>
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            <Trans>
              Remote emojis will appear here when users from other servers react with custom emojis
            </Trans>
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500 dark:text-gray-400 bg-(--bg-tertiary)">
                <tr>
                  <th className="px-3 py-2 w-16">
                    <Trans>Image</Trans>
                  </th>
                  <th className="px-3 py-2">
                    <Trans>Name</Trans>
                  </th>
                  <th className="px-3 py-2">
                    <Trans>Host</Trans>
                  </th>
                  <th className="px-3 py-2 w-24 text-right">
                    <Trans>Actions</Trans>
                  </th>
                </tr>
              </thead>
              <tbody>
                {remoteEmojis
                  .filter((emoji) => !filterHost || emoji.host === filterHost)
                  .map((emoji) => (
                    <tr
                      key={emoji.id}
                      className="border-t border-(--border-color) hover:bg-(--bg-secondary) transition-colors"
                    >
                      <td className="px-3 py-2">
                        <img
                          src={getProxiedImageUrl(emoji.url) || ""}
                          alt={`:${emoji.name}:`}
                          className="w-8 h-8 object-contain"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">:{emoji.name}:</td>
                      <td className="px-3 py-2 text-gray-500 dark:text-gray-400 text-xs">
                        {emoji.host}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => onAdopt(emoji)}
                          disabled={adoptingEmoji === emoji.id}
                          className="px-2 py-1 text-xs bg-primary-500 hover:bg-primary-600 text-white rounded inline-flex items-center gap-1 disabled:opacity-50"
                          title={t`Adopt as local emoji`}
                        >
                          {adoptingEmoji === emoji.id ? (
                            <Spinner size="xs" />
                          ) : (
                            <Download className="w-3 h-3" />
                          )}
                          <Trans>Adopt</Trans>
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Stats */}
          <div className="mt-6 pt-4 border-t dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
            <Trans>
              Total: {remoteEmojis.length} remote emojis from {remoteHosts.length} servers
            </Trans>
          </div>
        </>
      )}
    </>
  );
}
