import { useId } from "react";
import type { Project } from "./content";

export function ProjectArt({ project }: { project: Project }) {
  const id = useId();
  const [bg, accent, signal] = ["#14100e", "#ffe2c8", "#ff8a3d"];
  return (
    <svg
      viewBox="0 0 600 330"
      className="block h-full w-full object-cover"
      role="img"
      aria-label={`${project.name} architecture: ${project.diagram.join(" to ")}`}
    >
      <defs>
        <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0v20" fill="none" stroke={accent} strokeOpacity=".13" />
        </pattern>
      </defs>
      <rect width="600" height="330" fill={bg} />
      <rect width="600" height="330" fill={`url(#${id})`} />
      <path
        d="M22 54V22h32m492 0h32v32M22 276v32h32m492 0h32v-32"
        fill="none"
        stroke={accent}
        strokeOpacity=".66"
      />
      <text
        x="38"
        y="53"
        fontFamily="IBM Plex Mono, monospace"
        fill={accent}
        fontSize="16"
        letterSpacing="1.3"
      >
        SYSTEM DIAGRAM
      </text>
      <path d="M131 165H470" stroke={accent} strokeWidth="2" strokeDasharray="5 7" />
      {[215, 385].map((x) => (
        <path key={x} d={`M${x - 4} 159l7 6-7 6`} fill="none" stroke={signal} strokeWidth="2" />
      ))}
      {project.diagram.map((label, i) => (
        <g key={label} transform={`translate(${130 + i * 170} 164)`}>
          <rect
            x="-63"
            y="-48"
            width="126"
            height="100"
            rx="12"
            fill={i === 1 ? "#3a2418" : "#211915"}
            stroke={accent}
            strokeWidth={i === 1 ? 1.6 : 1}
          />
          <g fill="none" stroke={i === 1 ? signal : accent} strokeWidth="2" strokeLinejoin="round">
            {i === 0 && (
              <>
                <rect x="-18" y="-18" width="36" height="36" rx="4" />
                <rect x="-8" y="-8" width="16" height="16" rx="2" />
                <path d="M-24-8h6m-6 8h6m-6 8h6m36-16h6m-6 8h6m-6 8h6" />
              </>
            )}
            {i === 1 && (
              <>
                <rect x="-20" y="-17" width="40" height="13" rx="3" />
                <rect x="-20" y="6" width="40" height="13" rx="3" />
                <path d="M-12-10h4m-4 23h4m9-23h11M1 13h11" />
              </>
            )}
            {i === 2 && (
              <>
                <rect x="-21" y="-17" width="42" height="31" rx="4" />
                <path d="M-7 21H7M0 14v7m-13-15 8-7 7 3 11-11" />
              </>
            )}
          </g>
          <text
            x="0"
            y="81"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="Inter, sans-serif"
            fontSize="16"
          >
            {label}
          </text>
        </g>
      ))}
      <text
        x="38"
        y="287"
        fill={accent}
        fontFamily="IBM Plex Mono, monospace"
        fontSize="14"
        letterSpacing=".7"
      >
        {project.annotation}
      </text>
    </svg>
  );
}
