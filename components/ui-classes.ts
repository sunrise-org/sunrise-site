// The staff UI's shared classes (components/staff/ui.tsx), as plain strings. A "use client" module's capitalised
// exports are wrapped as components for the server render (islands/exports.mjs), so a server-rendered page
// can't take INPUT or CARD from there; it takes these.
const field = "w-full rounded-lg bg-lavender px-3.5 text-[15px] text-foreground placeholder:text-muted outline-none transition-colors focus:bg-lavender focus-visible:ring-2 focus-visible:ring-accent";
export const button = "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
export const inputClass = `${field} h-10`;
export const areaClass = `${field} py-2.5 leading-relaxed`;
export const primaryClass = `${button} h-10 bg-sky-surface px-4 text-sm text-foreground hover:bg-accent/25`;
export const cardClass = "rounded-2xl bg-surface p-5 sm:p-6";
export const linkClass = "text-accent-ink underline decoration-accent/40 underline-offset-4 transition-colors hover:text-foreground";
