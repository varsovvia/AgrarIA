// Drop video files (.mp4, .webm, .ogg) in src/assets/login-video/
// Restart dev server or rebuild after adding/removing files.
const modules = import.meta.glob(
  "../assets/login-video/*.{mp4,webm,ogg}",
  { query: "?url", import: "default", eager: true }
) as Record<string, string | { default?: string }>;
const keys = Object.keys(modules).sort();
const first = keys.length > 0 ? modules[keys[0]] : undefined;
export const loginVideoSrc: string | undefined =
  typeof first === "string" ? first : first?.default;
