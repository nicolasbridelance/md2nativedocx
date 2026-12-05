/** The example each page loads (site-pages.mjs), in each language: it produces what that page announces. */

const FENCE = '```';

const MARKDOWN_TO_WORD = {
  en: `---
title: Release review
---

# Where we are

The release went out on time. This report covers **how it flows**, who talks to whom, and what is next.

## How a change ships

${FENCE}mermaid
flowchart TD
  A[Pull request] --> B{Review}
  B -- approved --> C[Merge]
  B -- changes --> A
  C --> D[(Release)]
${FENCE}

## Who calls whom

${FENCE}mermaid
sequenceDiagram
  participant U as User
  participant A as App
  participant S as Server
  U->>A: Export
  A->>S: Convert
  S-->>A: Document
  A-->>U: Download
${FENCE}

## Where the time went

${FENCE}mermaid
pie title Time spent
  "Build" : 45
  "Tests" : 30
  "Review" : 25
${FENCE}

## Next steps

${FENCE}mermaid
mindmap
  root((Next release))
    Quality
      More tests
      Faster CI
    Users
      Feedback
      Documentation
${FENCE}

## Data model

${FENCE}plantuml
class Document
class Diagram
class Shape
Document <|-- Report
Diagram <|-- Flowchart
Diagram <|-- Sequence
${FENCE}

| Item | Owner | Status |
|------|-------|--------|
| Tests | Ana | Done |
| Docs | Lee | In progress |
`,
  fr: `---
title: Revue de version
---

# Où en est-on

La version est sortie à l’heure. Ce rapport montre **comment elle circule**, qui parle à qui, et la suite.

## Comment un changement est livré

${FENCE}mermaid
flowchart TD
  A[Demande de fusion] --> B{Relecture}
  B -- acceptée --> C[Fusion]
  B -- corrections --> A
  C --> D[(Version)]
${FENCE}

## Qui appelle qui

${FENCE}mermaid
sequenceDiagram
  participant U as Utilisateur
  participant A as Application
  participant S as Serveur
  U->>A: Exporter
  A->>S: Convertir
  S-->>A: Document
  A-->>U: Téléchargement
${FENCE}

## Où est passé le temps

${FENCE}mermaid
pie title Temps passé
  "Construction" : 45
  "Tests" : 30
  "Relecture" : 25
${FENCE}

## La suite

${FENCE}mermaid
mindmap
  root((Prochaine version))
    Qualité
      Plus de tests
      CI plus rapide
    Utilisateurs
      Retours
      Documentation
${FENCE}

## Modèle de données

${FENCE}plantuml
class Document
class Diagramme
class Forme
Document <|-- Rapport
Diagramme <|-- Organigramme
Diagramme <|-- Sequence
${FENCE}

| Sujet | Responsable | État |
|-------|-------------|------|
| Tests | Ana | Fait |
| Documentation | Léo | En cours |
`,
};

const MERMAID_TO_WORD = {
  en: `${FENCE}mermaid
flowchart TD
  A[Incident reported] --> B{Severity?}
  B -- high --> C[Call the on-duty engineer]
  B -- low --> D[Open a ticket]
  C --> E[Post-mortem]
${FENCE}
`,
  fr: `${FENCE}mermaid
flowchart TD
  A[Incident signalé] --> B{Gravité ?}
  B -- haute --> C[Appeler l’astreinte]
  B -- basse --> D[Ouvrir un ticket]
  C --> E[Retour d’expérience]
${FENCE}
`,
};

const PLANTUML_TO_WORD = {
  en: `# Saving a report

${FENCE}plantuml
@startuml
actor User
participant App
database Store
User -> App: Save report
App -> Store: Write
Store --> App: OK
App --> User: Saved
@enduml
${FENCE}

# Review workflow

${FENCE}plantuml
@startuml
start
:Write the draft;
if (Reviewed?) then (yes)
  :Publish;
else (no)
  :Revise;
endif
stop
@enduml
${FENCE}
`,
  fr: `# Enregistrer un rapport

${FENCE}plantuml
@startuml
actor Utilisateur
participant Application
database Stockage
Utilisateur -> Application: Enregistrer
Application -> Stockage: Écrire
Stockage --> Application: OK
Application --> Utilisateur: Enregistré
@enduml
${FENCE}

# Circuit de relecture

${FENCE}plantuml
@startuml
start
:Rédiger le brouillon;
if (Relu ?) then (oui)
  :Publier;
else (non)
  :Corriger;
endif
stop
@enduml
${FENCE}
`,
};

const MERMAID_TO_POWERPOINT = {
  en: `# How a request is handled

${FENCE}mermaid
flowchart LR
  A[Request] --> B{Complete?}
  B -- yes --> C[Process]
  B -- no --> D[Ask for details]
  D --> A
${FENCE}

# Who talks to whom

${FENCE}mermaid
sequenceDiagram
  participant C as Customer
  participant S as Support
  participant T as Team
  C->>S: Open a ticket
  S->>T: Escalate
  T-->>S: Fix
  S-->>C: Answer
${FENCE}

# Where the time goes

${FENCE}mermaid
pie
  "Support" : 40
  "Development" : 45
  "Meetings" : 15
${FENCE}
`,
  fr: `# Traitement d’une demande

${FENCE}mermaid
flowchart LR
  A[Demande] --> B{Complète ?}
  B -- oui --> C[Traitement]
  B -- non --> D[Demande de précisions]
  D --> A
${FENCE}

# Qui parle à qui

${FENCE}mermaid
sequenceDiagram
  participant C as Client
  participant S as Support
  participant E as Équipe
  C->>S: Ouvre un ticket
  S->>E: Transmet
  E-->>S: Corrige
  S-->>C: Répond
${FENCE}

# Où passe le temps

${FENCE}mermaid
pie
  "Support" : 40
  "Développement" : 45
  "Réunions" : 15
${FENCE}
`,
};

const MARKDOWN_TO_LIBREOFFICE = {
  en: `---
title: Onboarding procedure
---

# First day

Every new colleague follows the same path. The flowchart below is made of **LibreOffice shapes**: move a box and its arrows follow.

${FENCE}mermaid
flowchart TD
  A[Arrival] --> B{Laptop ready?}
  B -- yes --> C[Accounts and access]
  B -- no --> D[Loan laptop]
  D --> C
  C --> E[Team introduction]
${FENCE}

## Who does what

| Step | Owner |
|------|-------|
| Laptop | IT |
| Accounts | IT |
| Introduction | Manager |
`,
  fr: `---
title: Procédure d’accueil
---

# Premier jour

Chaque nouvel arrivant suit le même parcours. L’organigramme ci-dessous est fait de **formes LibreOffice** : déplacez une boîte, ses flèches suivent.

${FENCE}mermaid
flowchart TD
  A[Arrivée] --> B{Ordinateur prêt ?}
  B -- oui --> C[Comptes et accès]
  B -- non --> D[Ordinateur de prêt]
  D --> C
  C --> E[Présentation à l’équipe]
${FENCE}

## Qui fait quoi

| Étape | Responsable |
|-------|-------------|
| Ordinateur | Informatique |
| Comptes | Informatique |
| Présentation | Responsable |
`,
};

/** Keyed by page id (site-pages.mjs), then by language. */
export const EXAMPLES = {
  'markdown-to-word': MARKDOWN_TO_WORD,
  'mermaid-to-word': MERMAID_TO_WORD,
  'plantuml-to-word': PLANTUML_TO_WORD,
  'mermaid-to-powerpoint': MERMAID_TO_POWERPOINT,
  'markdown-to-libreoffice': MARKDOWN_TO_LIBREOFFICE,
};
