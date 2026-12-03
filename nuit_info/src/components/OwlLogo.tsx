// Logo « Owl Ways Thinking » : chouette mécanique dans un engrenage (bleu nuit, argent, or).
// SVG inline : aucune requête réseau, net à toutes les tailles.

import { useId } from "react";

const GEAR_PATH =
  "M87.2,19L89.2,6.6L110.8,6.6L112.8,19L129.4,23.4L137.3,13.7L156,24.5L151.6,36.3L163.7,48.4L175.5,44L186.3,62.7L176.6,70.6L181,87.2L193.4,89.2L193.4,110.8L181,112.8L176.6,129.4L186.3,137.3L175.5,156L163.7,151.6L151.6,163.7L156,175.5L137.3,186.3L129.4,176.6L112.8,181L110.8,193.4L89.2,193.4L87.2,181L70.6,176.6L62.7,186.3L44,175.5L48.4,163.7L36.3,151.6L24.5,156L13.7,137.3L23.4,129.4L19,112.8L6.6,110.8L6.6,89.2L19,87.2L23.4,70.6L13.7,62.7L24.5,44L36.3,48.4L48.4,36.3L44,24.5L62.7,13.7L70.6,23.4Z";

const SMALL_GEAR_PATH =
  "M9.5,-3.1L12.7,-2.6L12.7,2.6L9.5,3.1L8.9,4.5L10.8,7.2L7.2,10.8L4.5,8.9L3.1,9.5L2.6,12.7L-2.6,12.7L-3.1,9.5L-4.5,8.9L-7.2,10.8L-10.8,7.2L-8.9,4.5L-9.5,3.1L-12.7,2.6L-12.7,-2.6L-9.5,-3.1L-8.9,-4.5L-10.8,-7.2L-7.2,-10.8L-4.5,-8.9L-3.1,-9.5L-2.6,-12.7L2.6,-12.7L3.1,-9.5L4.5,-8.9L7.2,-10.8L10.8,-7.2L8.9,-4.5Z";

const OWL_COLORS = {
  navy: "#1e3a5f",
  silver: "#c7d0da",
  silverLight: "#eef2f6",
  gold: "#d4a94a",
  goldLight: "#e9c877",
} as const;

interface OwlLogoProps {
  className?: string;
  /** Texte alternatif ; laisser vide si le logo est décoratif (nom affiché à côté). */
  title?: string;
}

export default function OwlLogo({ className, title }: OwlLogoProps) {
  const { navy, silver, silverLight, gold, goldLight } = OWL_COLORS;
  const decorative = !title;
  const uid = useId();
  const leftId = `${uid}-left`;
  const rightId = `${uid}-right`;

  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={leftId}>
          <rect x="0" y="0" width="100" height="200" />
        </clipPath>
        <clipPath id={rightId}>
          <rect x="100" y="0" width="100" height="200" />
        </clipPath>
      </defs>

      {/* Engrenage extérieur : moitié argent, moitié or */}
      <path d={GEAR_PATH} fill={silver} clipPath={`url(#${leftId})`} />
      <path d={GEAR_PATH} fill={gold} clipPath={`url(#${rightId})`} />
      <path d={GEAR_PATH} fill="none" stroke={navy} strokeWidth="5" strokeLinejoin="round" />

      {/* Anneau intérieur */}
      <circle cx="100" cy="100" r="70" fill={silverLight} stroke={navy} strokeWidth="5" />
      <circle cx="100" cy="100" r="61" fill="#ffffff" stroke={navy} strokeWidth="2.5" />

      {/* Corps de la chouette */}
      <ellipse cx="100" cy="114" rx="36" ry="40" fill={silver} stroke={navy} strokeWidth="4" />
      {/* Ailes dorées (engrenages stylisés) */}
      <path d="M66 108 Q64 140 90 152 Q74 132 80 110 Z" fill={gold} stroke={navy} strokeWidth="3" strokeLinejoin="round" />
      <path d="M134 108 Q136 140 110 152 Q126 132 120 110 Z" fill={gold} stroke={navy} strokeWidth="3" strokeLinejoin="round" />

      {/* Yeux */}
      <circle cx="84" cy="96" r="14" fill={goldLight} stroke={navy} strokeWidth="4" />
      <circle cx="116" cy="96" r="14" fill={goldLight} stroke={navy} strokeWidth="4" />
      <circle cx="85" cy="97" r="6" fill={navy} />
      <circle cx="115" cy="97" r="6" fill={navy} />
      <circle cx="87" cy="94.5" r="2" fill="#ffffff" />
      <circle cx="117" cy="94.5" r="2" fill="#ffffff" />

      {/* Aigrettes en V (sourcils) */}
      <path
        d="M62 56 L100 94 L138 56 L129 54 L100 82 L71 54 Z"
        fill="#ffffff"
        stroke={navy}
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Bec */}
      <path d="M100 104 L93 111 L100 122 L107 111 Z" fill={gold} stroke={navy} strokeWidth="2.5" strokeLinejoin="round" />

      {/* Engrenage sur le poitrail */}
      <g transform="translate(100 136)">
        <path d={SMALL_GEAR_PATH} fill={gold} stroke={navy} strokeWidth="2" strokeLinejoin="round" />
        <circle r="4" fill={navy} />
      </g>

      {/* Serres sur le perchoir */}
      <path d="M72 158 H128" stroke={navy} strokeWidth="4" strokeLinecap="round" />
      <rect x="84" y="150" width="10" height="10" rx="3" fill={gold} stroke={navy} strokeWidth="2.5" />
      <rect x="106" y="150" width="10" height="10" rx="3" fill={gold} stroke={navy} strokeWidth="2.5" />
    </svg>
  );
}
