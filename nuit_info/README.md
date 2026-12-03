# Nuit de l'Info 2026 — Les castordevs

Application web développée par l'équipe **Les castordevs** dans le cadre de la **20e édition de la Nuit de l'Info** (du 3 au 4 décembre 2026) : [https://www.nuitdelinfo.com/](https://www.nuitdelinfo.com/).

## Contexte & Sujet national

Le projet s'inscrit autour du thème national de l'édition 2026 : la création du **« Musée des réussites de l'Humanité »** (inventions, innovations, découvertes et aventures humaines de 2006 à 2046).

> **Note :** Ce dépôt contient actuellement la base technique du projet (en cours de développement pendant la nuit). Les sections ci-dessous recensent les défis choisis par l'équipe et seront complétées au fil de l'avancement.

---

## Défis sélectionnés par l'équipe

L'équipe **Les castordevs** a choisi de relever les 5 défis suivants :

| Défi | Porteur / Partenaire | Thématique | Statut |
| :--- | :--- | :--- | :--- |
| **All in sur l'expérience utilisateur** | CGI (hub UFR Math-Info Strasbourg) | Ergonomie, UX & Accessibilité | En cours |
| **Conforme by design** | IUT de Bayonne et du Pays Basque | Droit du numérique & RGPD | En cours |
| **Faire revenir une mascotte d'antan** | CESI Arras | IHM & Compagnon d'interface | En cours |
| **GreenSkill** | IUT de Villetaneuse / USPN | Éco-conception & Skill IA | En cours |
| **Le dRAMe de la pénurie** | DO IT Montpellier | Éco-conception & Sobriété matérielle | En cours |

### Détail des défis

1. **All in sur l'expérience utilisateur**
   - *Objectif :* Proposer une expérience utilisateur soignée, ergonomique et accessible en détournant des mécaniques inspirées de l'univers du casino (roulette, jetons, cartes, tirages, etc.).
   - *Piste d'implémentation :* *(À compléter selon l'implémentation finale)*

2. **Conforme by design**
   - *Objectif :* Concevoir une application conforme dès la conception (*privacy by design*) au droit français et européen : mentions légales fidèles au comportement réel du site, gestion transparente du consentement/traceurs et fonctionnalités réalistes (partage social, mesure d'audience).
   - *Piste d'implémentation :* *(À compléter selon l'implémentation finale)*

3. **Faire revenir une mascotte d'antan**
   - *Objectif :* Réinventer un compagnon d'interface rétro (dans l'esprit de Clippy ou Navi) utile, contextuel et non intrusif pour guider l'utilisateur.
   - *Piste d'implémentation :* *(À compléter selon l'implémentation finale)*

4. **GreenSkill**
   - *Objectif :* Concevoir un ou plusieurs *skills* d'IA destinés au développement et à la maintenance logicielle afin de détecter et corriger automatiquement les schémas de code énergivores ou gourmands en ressources.
   - *Piste d'implémentation :* *(À compléter selon l'implémentation finale)*

5. **Le dRAMe de la pénurie**
   - *Objectif :* Sensibiliser aux contraintes matérielles (notamment autour de la mémoire vive / RAM) et appliquer une démarche de sobriété dans la gestion des ressources.
   - *Piste d'implémentation :* *(À compléter selon l'implémentation finale)*

---

## Stack technique

D'après la configuration du dépôt (`package.json` et `vite.config.ts`) :

- **Framework :** React 19 + TypeScript
- **Bundler :** Vite 8 (avec `@vitejs/plugin-react` et `babel-plugin-react-compiler`)
- **Styles :** Tailwind CSS (`@tailwindcss/vite`) et police locale `Montserrat`
- **Linting :** Oxlint (`oxlint`)

---

## Installation et lancement

### Prérequis

- Node.js et npm installés sur la machine

### Installation des dépendances

```bash
npm install
```

### Commandes disponibles

```bash
# Lancer le serveur de développement Vite
npm run dev

# Vérifier les types TypeScript et générer le build de production
npm run build

# Lancer le linter Oxlint
npm run lint

# Prévisualiser le build de production en local
npm run preview
```

### Lancement avec Docker

L'image est construite en deux étapes : Node (`npm ci` + `npm run build`) puis Nginx (`nginx:alpine`) qui sert le dossier `dist/` avec un fallback SPA pour les routes React Router.

```bash
# Construire et démarrer le conteneur
docker compose up --build -d

# L'application est disponible sur http://localhost:8080

# Arrêter le conteneur
docker compose down
```

---

## Structure du projet

```text
.
├── index.html
├── package.json
├── vite.config.ts
├── public/
└── src/
    ├── App.tsx             # Routage et gabarit principal (Header / main / Footer)
    ├── main.tsx            # Point d'entrée React
    ├── index.css           # Import Tailwind CSS
    ├── assets/
    │   ├── fonts/          # Police Montserrat
    │   └── images/
    ├── components/
    │   ├── Header.tsx
    │   └── Footer.tsx
    └── pages/
        ├── Exemple.tsx
        └── NotFound.tsx
```

---

## Équipe

- **Équipe :** Les castordevs
- **Événement :** [Nuit de l'Info 2026](https://www.nuitdelinfo.com/)
