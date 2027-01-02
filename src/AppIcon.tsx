import type { ReactNode } from "react";
import type { AppId } from "./Apps";
// Every app is a key on the same board, with one plain symbol printed on it.
const marks: Record<AppId | "github" | "linkedin", ReactNode> = {
  film: <path fill="currentColor" d="M23 15v34l27-17z" />,
  work: <path d="M13 21a3 3 0 0 1 3-3h10l5 6h17a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3zM13 31h38" />,
  about: <path d="M32 32a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15 50c2-15 32-15 34 0" />,
  journey: <path d="M17 50V14M17 17h28l-7 9 7 9H17" />,
  skills: <path d="m15 20 12 12-12 12M32 45h17" />,
  contact: <path d="M12 18h40v28H12zM13 20l19 15 19-15" />,
  resume: <path d="M19 11h18l10 10v32H19zM37 11v10h10M26 30h14M26 37h14M26 44h8" />,
  settings: <path d="M12 21h22m10 0h8M12 43h8m10 0h22M39 26a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM25 48a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" />,
  help: <path d="M23 25c0-13 19-12 18-1-.6 7-9 7-9 15M32 48v1" />,
  github: (
    <path
      stroke="none"
      fill="currentColor"
      d="M32 9a23 23 0 0 0-7.300 45c1 .2 1.800-.3 1.800-1v-4.600c-6.400 1.800-8.300-2.800-8.300-2.800-.9-2.700-3.700-3.700-3.700-3.700-1.800-1.800.9-1.800.9-1.800 2.800 0 4.600 3.700 4.600 3.700 1.800 2.800 4.600 1.800 6.400.9 0-1.800.9-2.800 1.800-3.700-5.500-.9-12-2.800-12-12 0-2.800.9-5.500 2.800-7.400-.9-1.800-.9-4.600 0-7.400 0 0 2.800-.9 8.300 2.800 3.700-.9 7.400-.9 11 0 5.500-3.700 8.300-2.800 8.300-2.800.9 2.800.9 5.500 0 7.400 1.800 1.800 2.800 4.600 2.800 7.400 0 9.200-6.400 11-12 12 .9.9 1.800 2.800 1.800 5.500V53c0 .9.9 1 1.800 1A23 23 0 0 0 32 9"
    />
  ),
  linkedin: <path strokeWidth="5" d="M19 29v19M19 18v.5M30 48V29m0 9c0-11 15-12 15-1v11" />,
};
export function AppIcon({ name }: { name: AppId | "github" | "linkedin" }) {
  return (
    <span className={`appicon ic-${name}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        {marks[name]}
      </svg>
    </span>
  );
}
export function ControlIcon({
  name,
}: {
  name: "search" | "controls" | "wifi" | "expand" | "restore";
}) {
  const paths = {
    search: "M16.5 16.5 22 22M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
    controls:
      "M6 4h12a3 3 0 1 1 0 6H6a3 3 0 0 1 0-6Zm0 10h12a3 3 0 1 1 0 6H6a3 3 0 0 1 0-6ZM7 7h.1M17 17h.1",
    wifi: "M2 8q10-9 20 0M5 12q7-6 14 0M8.5 16q3.5-3.5 7 0M12 20h.1",
    expand: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
    restore: "M4 8h12v12H4zM9 4h11v11",
  };
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={name === "wifi" ? 2.6 : 2}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
