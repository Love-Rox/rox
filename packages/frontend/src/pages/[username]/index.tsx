import type { PageProps } from "waku/router";
import { UserProfileWrapper } from "../../components/user/UserProfileWrapper";
import { getInstanceOgpMeta } from "../../lib/api/instanceOgp";

/**
 * Parse username parameter to extract username and host
 * Supports formats:
 * - "alice" -> { username: "alice", host: null }
 * - "@alice" -> { username: "alice", host: null }
 * - "@alice@mastodon.social" -> { username: "alice", host: "mastodon.social" }
 */
function parseUserParam(param: string): { username: string; host: string | null } {
  // Remove leading @ if present
  const cleaned = param.startsWith("@") ? param.slice(1) : param;

  // Check for remote user format (username@host)
  const atIndex = cleaned.indexOf("@");
  if (atIndex > 0) {
    return {
      username: cleaned.slice(0, atIndex),
      host: cleaned.slice(atIndex + 1),
    };
  }

  return { username: cleaned, host: null };
}

/**
 * User profile page
 * Dynamic route for displaying user profiles with OGP meta tags
 *
 * @example
 * /alice - Shows alice's profile (local)
 * /@alice - Shows alice's profile (local)
 * /@alice@mastodon.social - Shows alice's profile from mastodon.social (remote)
 */
export default async function UserPage({
  params: { username: usernameParam },
}: PageProps<"/[username]">) {
  if (!usernameParam) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">User not found</h1>
        </div>
      </div>
    );
  }

  const { username, host } = parseUserParam(usernameParam);

  // Instance name / theme color for OGP tags (fetched in parallel; never throws)
  const instanceMetaPromise = getInstanceOgpMeta();

  // Fetch user data for OGP meta tags (Server Component can fetch directly)
  let user: Awaited<
    ReturnType<typeof import("../../lib/api/users").usersApi.getByUsername>
  > | null = null;
  try {
    // Fetch user by username and host
    user = await import("../../lib/api/users").then((m) =>
      m.usersApi.getByUsername(username, host),
    );
  } catch {
    // User not found or fetch failed — continue with fallback OGP tags
  }

  // Generate OGP meta tags if user data is available
  // Use public URL for OGP meta tags (not internal Docker URL)
  const baseUrl = process.env.URL || "https://rox.love-rox.cc";
  const { instanceName, themeColor } = await instanceMetaPromise;

  // Build title - ensure it's never empty
  const displayName = user?.displayName || user?.username || username;
  const userHandle = `@${username}${host ? `@${host}` : ""}`;
  const title = user ? `${displayName} (${userHandle})` : userHandle;
  const fullTitle = `${title} | ${instanceName}`;
  const description = user?.bio || `View ${username}'s profile on Rox`;
  const profileUrl = `${baseUrl}/@${username}${host ? `@${host}` : ""}`;

  // Avatar URL for og:image
  // Normalize to absolute URL - avatarUrl might be relative from remote servers
  let avatarUrl: string | null = null;
  if (user?.avatarUrl) {
    if (user.avatarUrl.startsWith("http://") || user.avatarUrl.startsWith("https://")) {
      avatarUrl = user.avatarUrl;
    } else {
      // Relative URL - resolve against baseUrl
      try {
        avatarUrl = new URL(user.avatarUrl, baseUrl).toString();
      } catch {
        // Invalid URL format - skip og:image
        avatarUrl = null;
      }
    }
  }

  return (
    <>
      {/* OGP Meta Tags with ActivityPub discovery for rich Discord embeds */}
      <meta name="application-name" content="Rox" />
      <meta name="referrer" content="origin" />
      <meta name="theme-color" content={themeColor} />
      <meta name="theme-color-orig" content={themeColor} />
      <meta property="og:site_name" content={instanceName} />
      <meta property="instance_url" content={baseUrl} />
      <meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no" />
      <link rel="icon" href={`${baseUrl}/favicon.png`} type="image/png" />
      {/* ActivityPub alternate link for Discord Mastodon-style embeds (only for local users) */}
      {!host && (
        <link
          rel="alternate"
          href={`${baseUrl}/users/${username}`}
          type="application/activity+json"
        />
      )}
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta property="og:type" content="article" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={profileUrl} />
      {avatarUrl && <meta property="og:image" content={avatarUrl} />}
      <meta property="twitter:card" content="summary" />

      <UserProfileWrapper username={username} host={host} />
    </>
  );
}

/**
 * Waku configuration for user profile page
 * Marks this page as dynamically rendered at request time
 *
 * @returns Configuration object with render mode
 */
export const getConfig = async () => {
  return {
    render: "dynamic",
  } as const;
};
