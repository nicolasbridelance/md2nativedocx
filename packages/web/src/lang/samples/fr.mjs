/**
 * The sample documents "Load an example" draws from (samples.mjs), in French: same documents, same order and same
 * diagrams as en.mjs, only the words change.
 */

const FENCE = '```';

/** @type {string[]} */
export const samples = [
  `---
title: Lancer une application mobile
---

# Le parcours d’une idée

${FENCE}mermaid
flowchart LR
  idee([Idée]) --> proto[Prototype]
  proto --> test{Testé ?}
  test -- oui --> lancement[[Lancement]]
  test -- non --> rethink[Repenser]
  lancement --> mesure[(Mesures)]
  classDef chaud fill:#FDE68A,stroke:#B45309,color:#78350F
  classDef froid fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A
  classDef vert fill:#BBF7D0,stroke:#15803D,color:#14532D
  class idee,lancement chaud
  class proto,test,rethink froid
  class mesure vert
${FENCE}

## Le calendrier

${FENCE}mermaid
gantt
  title Six semaines jusqu’au lancement
  dateFormat YYYY-MM-DD
  section Conception
  Maquettes        :done, m1, 2026-03-02, 7d
  Tests utilisateurs :active, m2, after m1, 5d
  section Réalisation
  Développement    :crit, d1, after m2, 14d
  Lancement        :milestone, l1, after d1, 0d
${FENCE}

## Le tableau de l’équipe

${FENCE}mermaid
kanban
  afaire[À faire]
    t1[Écran d’accueil]
    t2[Notifications]
  encours[En cours]
    t3[Paiement]@{ assigned: 'Léa' }
  fait[Fait]
    t4[Connexion]
${FENCE}

## Ce que vit l’utilisateur

${FENCE}mermaid
journey
  title Première journée avec l’appli
  section Découverte
    Télécharger: 5: Client
    Créer un compte: 3: Client
  section Usage
    Première commande: 4: Client, Support
    Recevoir la livraison: 5: Client
${FENCE}

## Où mettre l’effort

${FENCE}mermaid
quadrantChart
  title Effort et valeur des fonctions
  x-axis Peu d’effort --> Beaucoup d’effort
  y-axis Peu de valeur --> Beaucoup de valeur
  quadrant-1 À planifier
  quadrant-2 À faire vite
  quadrant-3 À oublier
  quadrant-4 À discuter
  Notifications: [0.25, 0.8] color: #16A34A
  Mode sombre: [0.3, 0.3] color: #F59E0B
  Paiement: [0.75, 0.85] color: #2563EB
  Chat vidéo: [0.85, 0.25] color: #DC2626
${FENCE}

## L’historique du code

${FENCE}mermaid
gitGraph
  commit id: "Début"
  branch paiement
  commit id: "Panier"
  commit id: "Carte"
  checkout main
  commit id: "Accueil"
  merge paiement id: "Version 1.0"
${FENCE}
`,

  `---
title: Bilan annuel de la coopérative
---

# L’année en chiffres

${FENCE}mermaid
pie showData
  title D’où vient le chiffre d’affaires
  "Légumes" : 42
  "Fruits" : 28
  "Fromages" : 18
  "Pain" : 12
${FENCE}

## Mois après mois

${FENCE}mermaid
xychart-beta
  title "Ventes mensuelles (k€)"
  x-axis [jan, fév, mar, avr, mai, juin]
  y-axis "Ventes" 0 --> 60
  bar [22, 25, 31, 38, 47, 55]
  line [20, 24, 30, 35, 44, 50]
${FENCE}

## Ce que disent les adhérents

${FENCE}mermaid
radar-beta
  title Satisfaction (sur 10)
  axis q["Qualité"], p["Prix"], a["Accueil"], c["Choix"], h["Horaires"]
  curve n["Cette année"]{9, 7, 8, 7, 6}
  curve v["L’an dernier"]{8, 6, 8, 5, 5}
  max 10
${FENCE}

## Où va chaque euro

${FENCE}mermaid
sankey-beta

Ventes,Producteurs,62
Ventes,Salaires,21
Ventes,Loyer,9
Ventes,Réserve,8
Producteurs,Légumes,30
Producteurs,Fruits,20
Producteurs,Fromages,12
${FENCE}

## La place de chaque rayon

${FENCE}mermaid
treemap-beta
"Épicerie"
    "Légumes": 42
    "Fruits": 28
"Crèmerie"
    "Fromages": 18
    "Yaourts": 6
"Boulangerie"
    "Pain": 12
${FENCE}

## Les moments de l’année

${FENCE}mermaid
timeline
  title Une année à la coopérative
  section Printemps
    Mars : Nouveau producteur de fraises
    Mai : Fête des 10 ans
  section Automne
    Septembre : Rayon vrac agrandi
    Novembre : 500 adhérents
${FENCE}
`,

  `---
title: Architecture d’une boutique en ligne
---

# Vue d’ensemble

${FENCE}mermaid
architecture-beta
  group cloud(cloud)[Hébergement]
  service web(internet)[Site web]
  service api(server)[API] in cloud
  service base(database)[Base] in cloud
  service fichiers(disk)[Fichiers] in cloud
  web:R --> L:api
  api:R --> L:base
  api:B --> T:fichiers
${FENCE}

## Le contexte

${FENCE}mermaid
C4Context
  title La boutique et son entourage
  Person(client, "Client", "Achète en ligne")
  System(boutique, "Boutique", "Catalogue et commandes")
  System_Ext(banque, "Banque", "Paiement par carte")
  System_Ext(transport, "Transporteur", "Livraison")
  Rel(client, boutique, "Commande")
  Rel(boutique, banque, "Fait payer")
  Rel(boutique, transport, "Fait livrer")
${FENCE}

## Une commande, pas à pas

${FENCE}mermaid
sequenceDiagram
  autonumber
  actor C as Client
  participant B as Boutique
  participant P as Paiement
  C->>B: Valider le panier
  B->>P: Débiter la carte
  P-->>B: Accepté
  Note over B,P: Trois essais au plus
  B-->>C: Confirmation
${FENCE}

## Les données

${FENCE}mermaid
erDiagram
  CLIENT {
    int id PK
    string email
  }
  COMMANDE {
    int id PK
    date jour
  }
  ARTICLE {
    int id PK
    string nom
  }
  CLIENT ||--o{ COMMANDE : passe
  COMMANDE ||--|{ ARTICLE : contient
${FENCE}

## Les blocs du service

${FENCE}mermaid
block-beta
  columns 3
  front["Site"] space api["API"]
  space:3
  cache[("Cache")] space base[("Base")]
  front --> api
  api --> base
  api --> cache
  style front fill:#FBCFE8,stroke:#BE185D
  style api fill:#DDD6FE,stroke:#6D28D9
  style base fill:#BBF7D0,stroke:#15803D
${FENCE}

## Le paquet réseau d’une commande

${FENCE}mermaid
packet-beta
  0-15: "Port source"
  16-31: "Port destination"
  32-63: "Numéro de séquence"
  64-95: "Accusé de réception"
  96-127: "Données"
${FENCE}
`,

  `---
title: Conception d’un service de réservation
---

# Les objets

${FENCE}mermaid
classDiagram
  direction LR
  class Reservation {
    +Date jour
    +int places
    +confirmer() void
  }
  class Client {
    +String nom
    +reserver() Reservation
  }
  class Salle {
    +String nom
    +int capacite
  }
  Client "1" --> "*" Reservation : fait
  Reservation --> Salle : occupe
${FENCE}

## La vie d’une réservation

${FENCE}mermaid
stateDiagram-v2
  [*] --> Demandee
  Demandee --> Confirmee : paiement
  Demandee --> Annulee : délai dépassé
  Confirmee --> Terminee : jour passé
  Confirmee --> Annulee : annulation
  Terminee --> [*]
  Annulee --> [*]
${FENCE}

## Les exigences

${FENCE}mermaid
requirementDiagram
  requirement dispo {
    id: 1
    text: Voir les places libres en direct.
    risk: medium
    verifymethod: test
  }
  performanceRequirement rapide {
    id: 1.1
    text: Répondre en moins d’une seconde.
    risk: high
    verifymethod: analysis
  }
  element appli {
    type: application
  }
  appli - satisfies -> dispo
  rapide - derives -> dispo
${FENCE}

## Un appel au service

${FENCE}mermaid
zenuml
  title Réserver
  @Actor Client
  @Database Base
  Service as Service de réservation
  Client->Service.reserver(jour) {
    Base.libres(jour)
    if(place) {
      Base.enregistrer(jour)
      return confirmee
    } else {
      return complet
    }
  }
${FENCE}

## Le format d’un code de réservation

${FENCE}mermaid
railroad-ebnf-beta
title "Code de réservation"

code = lettre lettre "-" chiffre chiffre chiffre ;
lettre = "A" | "B" | "C" ;
chiffre = "0" | "1" | "2" ;
${FENCE}

## Les événements

${FENCE}mermaid
eventmodeling
tf 01 ui EcranSalles
tf 02 cmd Reserver ->> 01
tf 03 evt ReservationFaite ->> 02
tf 04 rmo PlacesLibres ->> 03
tf 05 ui EcranMisAJour ->> 04
${FENCE}
`,

  `---
title: Atelier de stratégie
---

# Les idées de l’atelier

${FENCE}mermaid
mindmap
  root((Stratégie 2027))
    Clients
      Fidéliser
      Nouveaux marchés
    Produit
      Qualité
      Prix juste
    Équipe
      Recruter
      Former
${FENCE}

## Ce que l’équipe sait faire

${FENCE}mermaid
venn-beta
  title Compétences
  set A ["Design"]
  set B ["Code"]
  set C ["Vente"]
  union A,B
    text ["Produit"]
  union B,C
    text ["Démo"]
  style A fill:#FBCFE8
  style B fill:#BFDBFE
  style C fill:#FDE68A
${FENCE}

## Pourquoi les retards

${FENCE}mermaid
ishikawa-beta
  Livraisons en retard
  Méthode
    Commandes groupées
    Pas de priorité
  Matériel
    Camion trop petit
  Personnes
    Équipe réduite
  Milieu
    Travaux en ville
${FENCE}

## La carte de la chaîne de valeur

${FENCE}mermaid
wardley-beta
title Panier livré
anchor Client [0.95, 0.65]
component Commande [0.8, 0.6]
component Site web [0.65, 0.75]
component Entrepôt [0.5, 0.45]
component Livraison [0.35, 0.7] (buy)
component Électricité [0.15, 0.9] (outsource)
Client->Commande
Commande->Site web
Commande->Entrepôt
Entrepôt->Livraison
Site web->Électricité
evolve Entrepôt 0.7
${FENCE}

## Ranger les sujets

${FENCE}mermaid
cynefin-beta
  title Nos sujets
  complex
    "Nouveau marché"
  complicated
    "Logistique"
  clear
    "Facturation"
  chaotic
    "Panne du site"
${FENCE}

## Les dossiers de l’atelier

${FENCE}mermaid
treeView-beta
  "Atelier/"
    "Notes/"
      jour-1.md
      jour-2.md
    "Décisions/"
      feuille-de-route.md
    photos/
${FENCE}
`,

  `---
title: Une équipe et ses agents
---

# Qui fait quoi

${FENCE}mermaid
swimlane-beta TB
  subgraph Client[Client]
    demande[Demande]
    recoit([Reçoit])
  end
  subgraph Support[Support]
    tri{Urgent ?}
    repond[Répond]
  end
  subgraph Technique[Technique]
    corrige[Corrige]
  end
  demande --> tri
  tri -- oui --> corrige
  tri -- non --> repond
  corrige --> repond
  repond --> recoit
  style demande fill:#FBCFE8,stroke:#BE185D
  style tri fill:#FDE68A,stroke:#B45309
  style corrige fill:#BFDBFE,stroke:#1D4ED8
  style recoit fill:#BBF7D0,stroke:#15803D
${FENCE}

## Les agents qui aident

${FENCE}mermaid
agentflow-beta TB
  ticket["Ticket reçu"]@{ shape: input }
  flow tri["Agent de tri"]
    lire["Lire le ticket"]@{ shape: task }
    base["recherche_faq"]@{ shape: tool }
    lire --> base
  end
  flow redaction["Agent de réponse"]
    ecrire["Écrire la réponse"]@{ shape: task }
    ok["Juste ?"]@{ shape: decision }
    ecrire --> ok
  end
  envoyer["Envoyer"]@{ shape: action }
  ticket --> tri
  tri --> redaction
  ok --> envoyer
${FENCE}

## Les cas d’usage

${FENCE}mermaid
usecase-beta
direction LR
actor Client
actor Agent
systemBoundary Assistance
  Poser("Poser une question")
  Suivre("Suivre un ticket")
end
Client --> Poser
Client --> Suivre
Agent --> Suivre
${FENCE}

## Une semaine type

${FENCE}mermaid
flowchart TB
  subgraph lundi [Lundi]
    plan[Planifier]
  end
  subgraph semaine [Mardi à jeudi]
    traiter[Traiter les tickets] --> revoir[Relire les réponses]
  end
  subgraph vendredi [Vendredi]
    bilan[Bilan]
  end
  plan --> traiter
  revoir --> bilan
  classDef rose fill:#FBCFE8,stroke:#BE185D
  classDef bleu fill:#BFDBFE,stroke:#1D4ED8
  classDef vert fill:#BBF7D0,stroke:#15803D
  class plan rose
  class traiter,revoir bleu
  class bilan vert
${FENCE}
`,
];

/** The entries of "Load an example"’s list (samples.mjs). */
export const menu = {
  random: 'Au hasard',
  minutes: 'Compte rendu',
  procedure: 'Procédure',
  orgchart: 'Organigramme',
  quality: 'Démarche qualité',
  launch: 'Lancement de produit',
  review: 'Bilan annuel',
  architecture: 'Architecture logicielle',
  design: 'Conception d’un service',
  workshop: 'Atelier de stratégie',
  support: 'Organisation d’équipe',
};

/** Short documents of everyday work, offered by name. */
export const jobs = {
  minutes: `---
title: Ouverture du portail client
---

## Décision du 8 juin

Le comité retient un lancement progressif. Les dix agences pilotes ouvriront leurs accès le 15 juin. Le déploiement général dépendra de leur retour.

${FENCE}mermaid
flowchart LR
  a["Préparation"] --> b["Pilote"] --> c["Bilan"] --> d["Ouverture"]
  style d fill:#BBF7D0,stroke:#15803D
${FENCE}

## Actions convenues

| Responsable | Action | Échéance |
|---|---|---|
| Lina | Envoyer les invitations | 12 juin |
| Samir | Recueillir les incidents | 18 juin |
| Zoé | Présenter le bilan | 19 juin |
`,
  procedure: `---
title: Commandes en attente
---

## Procédure de reprise

Si une commande reste en attente plus de dix minutes, recherchez son identifiant dans le journal des paiements avant toute relance.

${FENCE}mermaid
flowchart TD
  a["Retrouver la commande"] --> b{"Paiement reçu ?"}
  b -- "Oui" --> c["Confirmer la commande"]
  b -- "Non" --> d["Contacter le client"]
  style b fill:#FDE68A,stroke:#B45309
${FENCE}

## Contrôle de fin

Consignez la référence du paiement ou la date de contact dans le ticket. Fermez le ticket après confirmation du client.
`,
  orgchart: `---
title: Le service support
---

## Qui répond à qui

Trois équipes répondent aux clients, chacune avec son responsable.

${FENCE}mermaid
flowchart TD
  n0["Direction du support"]
  n1["Premier niveau"]
  n2["Technique"]
  n3["Facturation"]
  n4["Téléphone"]
  n5["Messagerie"]
  n6["Incidents"]
  n7["Intégrations"]
  n8["Factures"]
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n1 --> n4
  n1 --> n5
  n2 --> n6
  n2 --> n7
  n3 --> n8
${FENCE}

## Contacts

En cas d’urgence hors des heures de bureau, appelez le responsable technique.
`,
  quality: `---
title: Réduire les délais de réponse
---

L’équipe support vise une première réponse en quatre heures. La semaine dernière, 36 demandes sur 50 ont atteint cet objectif.

## Pourquoi les réponses tardent

${FENCE}mermaid
ishikawa-beta
  Réponses tardives
  Personnes
    Absences
    Arriéré de la nuit
  Méthode
    Pas de priorité
    Tri à la main
  Outils
    Recherche lente
    Deux boîtes mail
${FENCE}

## Essai de la semaine

Chaque matin, une personne traite les demandes reçues pendant la nuit. Vendredi, l’équipe conservera cette rotation si au moins 45 demandes sur 50 reçoivent une réponse dans les quatre heures.
`,
};
