// website/frontend/src/components/Header.tsx

import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const navItems = [
  { label: "L'étude", path: "/" },
  { label: "Compétences", path: "/competences" },
  { label: "Les équipes", path: "/equipe" },
  { label: "Infos", path: "/infos-utiles" },
  { label: "Tarifs", path: "/tarifs" },
  { label: "Contact", path: "/contact" },
];

export default function Header() {
    const location = useLocation();
  return (
    <header>
      <nav>
      </nav>
    </header>
  );
}
