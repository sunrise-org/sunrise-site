// GitHub contributor ids and team handles have stable, same-origin build assets.
export function githubAvatarKey(source: string): string | null {
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || url.hostname !== "avatars.githubusercontent.com") return null;
    const userId = /^\/u\/(\d+)\/?$/.exec(url.pathname);
    if (userId) return `id-${userId[1]}`;
    const login = /^\/([a-z\d-]+)\/?$/i.exec(url.pathname);
    return login ? `login-${login[1].toLowerCase()}` : null;
  } catch {
    return null;
  }
}

export function localAvatar(source: string): string {
  const key = githubAvatarKey(source);
  return key ? `/avatars/${key}.webp` : source;
}
