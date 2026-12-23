/**
 * The sample documents "Load an example" draws from (samples.mjs), in German: same documents, same order and same
 * diagrams as en.mjs, only the words change.
 */

const FENCE = '```';

/** @type {string[]} */
export const samples = [
  `---
title: Eine mobile App starten
---

# Der Weg einer Idee

${FENCE}mermaid
flowchart LR
  idee([Idee]) --> proto[Prototyp]
  proto --> test{Getestet?}
  test -- ja --> start[[Start]]
  test -- nein --> rethink[Überdenken]
  start --> messung[(Messwerte)]
  classDef warm fill:#FDE68A,stroke:#B45309,color:#78350F
  classDef kalt fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A
  classDef gruen fill:#BBF7D0,stroke:#15803D,color:#14532D
  class idee,start warm
  class proto,test,rethink kalt
  class messung gruen
${FENCE}

## Der Zeitplan

${FENCE}mermaid
gantt
  title Sechs Wochen bis zum Start
  dateFormat YYYY-MM-DD
  section Entwurf
  Entwürfe         :done, m1, 2026-03-02, 7d
  Nutzertests      :active, m2, after m1, 5d
  section Umsetzung
  Entwicklung      :crit, d1, after m2, 14d
  Start            :milestone, l1, after d1, 0d
${FENCE}

## Das Board des Teams

${FENCE}mermaid
kanban
  offen[Offen]
    t1[Startbildschirm]
    t2[Benachrichtigungen]
  laufend[In Arbeit]
    t3[Bezahlung]@{ assigned: 'Lea' }
  fertig[Erledigt]
    t4[Anmeldung]
${FENCE}

## Was der Nutzer erlebt

${FENCE}mermaid
journey
  title Der erste Tag mit der App
  section Entdecken
    Herunterladen: 5: Kunde
    Konto anlegen: 3: Kunde
  section Nutzung
    Erste Bestellung: 4: Kunde, Support
    Lieferung erhalten: 5: Kunde
${FENCE}

## Wohin die Mühe gehen soll

${FENCE}mermaid
quadrantChart
  title Aufwand und Nutzen der Funktionen
  x-axis Wenig Aufwand --> Viel Aufwand
  y-axis Wenig Nutzen --> Viel Nutzen
  quadrant-1 Einplanen
  quadrant-2 Sofort machen
  quadrant-3 Streichen
  quadrant-4 Besprechen
  Benachrichtigungen: [0.25, 0.8] color: #16A34A
  Dunkelmodus: [0.3, 0.3] color: #F59E0B
  Bezahlung: [0.75, 0.85] color: #2563EB
  Videochat: [0.85, 0.25] color: #DC2626
${FENCE}

## Die Geschichte des Codes

${FENCE}mermaid
gitGraph
  commit id: "Anfang"
  branch bezahlung
  commit id: "Warenkorb"
  commit id: "Karte"
  checkout main
  commit id: "Startseite"
  merge bezahlung id: "Version 1.0"
${FENCE}
`,

  `---
title: Jahresbilanz der Genossenschaft
---

# Das Jahr in Zahlen

${FENCE}mermaid
pie showData
  title Woher der Umsatz kommt
  "Gemüse" : 42
  "Obst" : 28
  "Käse" : 18
  "Brot" : 12
${FENCE}

## Monat für Monat

${FENCE}mermaid
xychart-beta
  title "Monatlicher Umsatz (Tsd. €)"
  x-axis [Jan, Feb, Mär, Apr, Mai, Jun]
  y-axis "Umsatz" 0 --> 60
  bar [22, 25, 31, 38, 47, 55]
  line [20, 24, 30, 35, 44, 50]
${FENCE}

## Was die Mitglieder sagen

${FENCE}mermaid
radar-beta
  title Zufriedenheit (von 10)
  axis q["Qualität"], p["Preis"], a["Empfang"], c["Auswahl"], h["Öffnungszeiten"]
  curve n["Dieses Jahr"]{9, 7, 8, 7, 6}
  curve v["Letztes Jahr"]{8, 6, 8, 5, 5}
  max 10
${FENCE}

## Wohin jeder Euro geht

${FENCE}mermaid
sankey-beta

Umsatz,Erzeuger,62
Umsatz,Löhne,21
Umsatz,Miete,9
Umsatz,Rücklage,8
Erzeuger,Gemüse,30
Erzeuger,Obst,20
Erzeuger,Käse,12
${FENCE}

## Der Anteil jeder Abteilung

${FENCE}mermaid
treemap-beta
"Lebensmittel"
    "Gemüse": 42
    "Obst": 28
"Molkerei"
    "Käse": 18
    "Joghurt": 6
"Bäckerei"
    "Brot": 12
${FENCE}

## Die Höhepunkte des Jahres

${FENCE}mermaid
timeline
  title Ein Jahr in der Genossenschaft
  section Frühling
    März : Neuer Erdbeerbauer
    Mai : Fest zum zehnjährigen Bestehen
  section Herbst
    September : Größere Abteilung für lose Ware
    November : 500 Mitglieder
${FENCE}
`,

  `---
title: Architektur eines Onlineshops
---

# Überblick

${FENCE}mermaid
architecture-beta
  group cloud(cloud)[Hosting]
  service web(internet)[Website]
  service api(server)[API] in cloud
  service db(database)[Datenbank] in cloud
  service dateien(disk)[Dateien] in cloud
  web:R --> L:api
  api:R --> L:db
  api:B --> T:dateien
${FENCE}

## Der Kontext

${FENCE}mermaid
C4Context
  title Der Shop und sein Umfeld
  Person(kunde, "Kunde", "Kauft online")
  System(shop, "Shop", "Katalog und Bestellungen")
  System_Ext(bank, "Bank", "Kartenzahlung")
  System_Ext(spedition, "Spedition", "Lieferung")
  Rel(kunde, shop, "Bestellt")
  Rel(shop, bank, "Lässt bezahlen")
  Rel(shop, spedition, "Lässt liefern")
${FENCE}

## Eine Bestellung, Schritt für Schritt

${FENCE}mermaid
sequenceDiagram
  autonumber
  actor K as Kunde
  participant S as Shop
  participant Z as Zahlung
  K->>S: Warenkorb bestätigen
  S->>Z: Karte belasten
  Z-->>S: Angenommen
  Note over S,Z: Höchstens drei Versuche
  S-->>K: Bestätigung
${FENCE}

## Die Daten

${FENCE}mermaid
erDiagram
  KUNDE {
    int id PK
    string email
  }
  BESTELLUNG {
    int id PK
    date tag
  }
  ARTIKEL {
    int id PK
    string name
  }
  KUNDE ||--o{ BESTELLUNG : gibt_auf
  BESTELLUNG ||--|{ ARTIKEL : enthaelt
${FENCE}

## Die Bausteine des Dienstes

${FENCE}mermaid
block-beta
  columns 3
  front["Website"] space api["API"]
  space:3
  cache[("Cache")] space db[("Datenbank")]
  front --> api
  api --> db
  api --> cache
  style front fill:#FBCFE8,stroke:#BE185D
  style api fill:#DDD6FE,stroke:#6D28D9
  style db fill:#BBF7D0,stroke:#15803D
${FENCE}

## Das Netzwerkpaket einer Bestellung

${FENCE}mermaid
packet-beta
  0-15: "Quellport"
  16-31: "Zielport"
  32-63: "Sequenznummer"
  64-95: "Bestätigungsnummer"
  96-127: "Daten"
${FENCE}
`,

  `---
title: Entwurf eines Buchungsdienstes
---

# Die Objekte

${FENCE}mermaid
classDiagram
  direction LR
  class Buchung {
    +Date tag
    +int plaetze
    +bestaetigen() void
  }
  class Kunde {
    +String name
    +buchen() Buchung
  }
  class Saal {
    +String name
    +int kapazitaet
  }
  Kunde "1" --> "*" Buchung : macht
  Buchung --> Saal : belegt
${FENCE}

## Das Leben einer Buchung

${FENCE}mermaid
stateDiagram-v2
  [*] --> Angefragt
  Angefragt --> Bestaetigt : Zahlung
  Angefragt --> Storniert : Frist abgelaufen
  Bestaetigt --> Beendet : Tag vorbei
  Bestaetigt --> Storniert : Stornierung
  Beendet --> [*]
  Storniert --> [*]
${FENCE}

## Die Anforderungen

${FENCE}mermaid
requirementDiagram
  requirement live {
    id: 1
    text: Freie Plätze live zeigen.
    risk: medium
    verifymethod: test
  }
  performanceRequirement schnell {
    id: 1.1
    text: In unter einer Sekunde antworten.
    risk: high
    verifymethod: analysis
  }
  element app {
    type: application
  }
  app - satisfies -> live
  schnell - derives -> live
${FENCE}

## Ein Aufruf des Dienstes

${FENCE}mermaid
zenuml
  title Buchen
  @Actor Kunde
  @Database Datenbank
  Dienst as Buchungsdienst
  Kunde->Dienst.buchen(tag) {
    Datenbank.frei(tag)
    if(platz) {
      Datenbank.speichern(tag)
      return bestaetigt
    } else {
      return voll
    }
  }
${FENCE}

## Der Aufbau eines Buchungscodes

${FENCE}mermaid
railroad-ebnf-beta
title "Buchungscode"

code = buchstabe buchstabe "-" ziffer ziffer ziffer ;
buchstabe = "A" | "B" | "C" ;
ziffer = "0" | "1" | "2" ;
${FENCE}

## Die Ereignisse

${FENCE}mermaid
eventmodeling
tf 01 ui SaalAnsicht
tf 02 cmd Buchen ->> 01
tf 03 evt BuchungErfolgt ->> 02
tf 04 rmo FreiePlaetze ->> 03
tf 05 ui AnsichtAktualisiert ->> 04
${FENCE}
`,

  `---
title: Strategie-Workshop
---

# Die Ideen des Workshops

${FENCE}mermaid
mindmap
  root((Strategie 2027))
    Kunden
      Binden
      Neue Märkte
    Produkt
      Qualität
      Fairer Preis
    Team
      Einstellen
      Schulen
${FENCE}

## Was das Team kann

${FENCE}mermaid
venn-beta
  title Fähigkeiten
  set A ["Design"]
  set B ["Code"]
  set C ["Vertrieb"]
  union A,B
    text ["Produkt"]
  union B,C
    text ["Demo"]
  style A fill:#FBCFE8
  style B fill:#BFDBFE
  style C fill:#FDE68A
${FENCE}

## Warum Lieferungen zu spät kommen

${FENCE}mermaid
ishikawa-beta
  Verspätete Lieferungen
  Methode
    Gebündelte Bestellungen
    Keine Prioritäten
  Material
    Transporter zu klein
  Mensch
    Zu wenig Personal
  Umwelt
    Baustellen in der Stadt
${FENCE}

## Die Karte der Wertschöpfungskette

${FENCE}mermaid
wardley-beta
title Gelieferter Warenkorb
anchor Kunde [0.95, 0.65]
component Bestellung [0.8, 0.6]
component Website [0.65, 0.75]
component Lager [0.5, 0.45]
component Lieferung [0.35, 0.7] (buy)
component Strom [0.15, 0.9] (outsource)
Kunde->Bestellung
Bestellung->Website
Bestellung->Lager
Lager->Lieferung
Website->Strom
evolve Lager 0.7
${FENCE}

## Die Themen einordnen

${FENCE}mermaid
cynefin-beta
  title Unsere Themen
  complex
    "Neuer Markt"
  complicated
    "Logistik"
  clear
    "Rechnungen"
  chaotic
    "Ausfall der Website"
${FENCE}

## Die Ordner des Workshops

${FENCE}mermaid
treeView-beta
  "Workshop/"
    "Notizen/"
      tag-1.md
      tag-2.md
    "Entscheidungen/"
      fahrplan.md
    fotos/
${FENCE}
`,

  `---
title: Ein Team und seine Agenten
---

# Wer was macht

${FENCE}mermaid
swimlane-beta TB
  subgraph Kunde[Kunde]
    anfrage[Anfrage]
    erhaelt([Erhält Antwort])
  end
  subgraph Support[Support]
    sortieren{Dringend?}
    antwortet[Antwortet]
  end
  subgraph Technik[Technik]
    behebt[Behebt]
  end
  anfrage --> sortieren
  sortieren -- ja --> behebt
  sortieren -- nein --> antwortet
  behebt --> antwortet
  antwortet --> erhaelt
  style anfrage fill:#FBCFE8,stroke:#BE185D
  style sortieren fill:#FDE68A,stroke:#B45309
  style behebt fill:#BFDBFE,stroke:#1D4ED8
  style erhaelt fill:#BBF7D0,stroke:#15803D
${FENCE}

## Die Agenten, die helfen

${FENCE}mermaid
agentflow-beta TB
  ticket["Ticket eingegangen"]@{ shape: input }
  flow sortierung["Sortier-Agent"]
    lesen["Ticket lesen"]@{ shape: task }
    faq["faq_suche"]@{ shape: tool }
    lesen --> faq
  end
  flow verfasser["Antwort-Agent"]
    schreiben["Antwort schreiben"]@{ shape: task }
    ok["Richtig?"]@{ shape: decision }
    schreiben --> ok
  end
  senden["Senden"]@{ shape: action }
  ticket --> sortierung
  sortierung --> verfasser
  ok --> senden
${FENCE}

## Die Anwendungsfälle

${FENCE}mermaid
usecase-beta
direction LR
actor Kunde
actor Agent
systemBoundary Kundendienst
  Fragen("Eine Frage stellen")
  Verfolgen("Ein Ticket verfolgen")
end
Kunde --> Fragen
Kunde --> Verfolgen
Agent --> Verfolgen
${FENCE}

## Eine typische Woche

${FENCE}mermaid
flowchart TB
  subgraph montag [Montag]
    planen[Planen]
  end
  subgraph woche [Dienstag bis Donnerstag]
    bearbeiten[Tickets bearbeiten] --> pruefen[Antworten prüfen]
  end
  subgraph freitag [Freitag]
    bilanz[Rückblick]
  end
  planen --> bearbeiten
  pruefen --> bilanz
  classDef rosa fill:#FBCFE8,stroke:#BE185D
  classDef blau fill:#BFDBFE,stroke:#1D4ED8
  classDef gruen fill:#BBF7D0,stroke:#15803D
  class planen rosa
  class bearbeiten,pruefen blau
  class bilanz gruen
${FENCE}
`,
];

/** The entries of "Load an example"’s list (samples.mjs). */
export const menu = {
  random: 'Zufällig',
  minutes: 'Besprechungsprotokoll',
  procedure: 'Verfahrensanweisung',
  orgchart: 'Organigramm',
  quality: 'Qualitätsverbesserung',
  launch: 'Produkteinführung',
  review: 'Jahresbericht',
  architecture: 'Softwarearchitektur',
  design: 'Entwurf eines Dienstes',
  workshop: 'Strategie-Workshop',
  support: 'Zusammenarbeit im Team',
};

/** Short documents of everyday work, offered by name. */
export const jobs = {
  minutes: `---
title: Öffnung des Kundenportals
---

## Beschluss vom 8. Juni

Der Ausschuss hat sich für eine schrittweise Einführung entschieden. Die zehn Pilotfilialen erhalten am 15. Juni Zugang. Die allgemeine Einführung hängt von ihren Rückmeldungen ab.

${FENCE}mermaid
flowchart LR
  a["Vorbereitung"] --> b["Pilot"] --> c["Auswertung"] --> d["Öffnung"]
  style d fill:#BBF7D0,stroke:#15803D
${FENCE}

## Vereinbarte Maßnahmen

| Zuständig | Maßnahme | Termin |
|---|---|---|
| Lina | Einladungen versenden | 12. Juni |
| Samir | Störungen erfassen | 18. Juni |
| Zoe | Auswertung vorstellen | 19. Juni |
`,
  procedure: `---
title: Offene Bestellungen
---

## Wiederaufnahme

Bleibt eine Bestellung länger als zehn Minuten offen, suchen Sie vor einem neuen Versuch ihre Kennung im Zahlungsprotokoll.

${FENCE}mermaid
flowchart TD
  a["Bestellung finden"] --> b{"Zahlung eingegangen?"}
  b -- "Ja" --> c["Bestellung bestätigen"]
  b -- "Nein" --> d["Kunden kontaktieren"]
  style b fill:#FDE68A,stroke:#B45309
${FENCE}

## Abschlussprüfung

Vermerken Sie die Zahlungsreferenz oder das Kontaktdatum im Ticket. Schließen Sie das Ticket nach der Bestätigung des Kunden.
`,
  orgchart: `---
title: Die Supportabteilung
---

## Wer an wen berichtet

Drei Teams betreuen die Kunden, jedes mit eigener Leitung.

${FENCE}mermaid
flowchart TD
  n0["Leitung Support"]
  n1["Erste Ebene"]
  n2["Technik"]
  n3["Abrechnung"]
  n4["Telefon"]
  n5["Chat"]
  n6["Störungen"]
  n7["Integrationen"]
  n8["Rechnungen"]
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n1 --> n4
  n1 --> n5
  n2 --> n6
  n2 --> n7
  n3 --> n8
${FENCE}

## Kontakte

Rufen Sie bei Notfällen außerhalb der Bürozeiten die technische Leitung an.
`,
  quality: `---
title: Antwortzeiten verkürzen
---

Das Supportteam will innerhalb von vier Stunden erstmals antworten. Letzte Woche gelang das bei 36 von 50 Anfragen.

## Warum Antworten spät kommen

${FENCE}mermaid
ishikawa-beta
  Späte Antworten
  Menschen
    Ausfälle
    Rückstand der Nacht
  Methode
    Keine Priorität
    Sortieren von Hand
  Werkzeuge
    Langsame Suche
    Zwei Postfächer
${FENCE}

## Versuch dieser Woche

Jeden Morgen bearbeitet eine Person die über Nacht eingegangenen Anfragen. Am Freitag behält das Team diese Regelung bei, wenn mindestens 45 von 50 Anfragen innerhalb von vier Stunden beantwortet wurden.
`,
};
