/**
 * The sample documents "Load an example" draws from (samples.mjs), in Spanish: same documents, same order and same
 * diagrams as en.mjs, only the words change.
 */

const FENCE = '```';

/** @type {string[]} */
export const samples = [
  `---
title: Lanzar una aplicación móvil
---

# El recorrido de una idea

${FENCE}mermaid
flowchart LR
  idea([Idea]) --> proto[Prototipo]
  proto --> prueba{¿Probado?}
  prueba -- sí --> lanzamiento[[Lanzamiento]]
  prueba -- no --> rethink[Replantear]
  lanzamiento --> medidas[(Métricas)]
  classDef calido fill:#FDE68A,stroke:#B45309,color:#78350F
  classDef frio fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A
  classDef verde fill:#BBF7D0,stroke:#15803D,color:#14532D
  class idea,lanzamiento calido
  class proto,prueba,rethink frio
  class medidas verde
${FENCE}

## El calendario

${FENCE}mermaid
gantt
  title Seis semanas hasta el lanzamiento
  dateFormat YYYY-MM-DD
  section Diseño
  Maquetas         :done, m1, 2026-03-02, 7d
  Pruebas con usuarios :active, m2, after m1, 5d
  section Desarrollo
  Programación     :crit, d1, after m2, 14d
  Lanzamiento      :milestone, l1, after d1, 0d
${FENCE}

## El tablero del equipo

${FENCE}mermaid
kanban
  pendiente[Por hacer]
    t1[Pantalla de inicio]
    t2[Notificaciones]
  encurso[En curso]
    t3[Pago]@{ assigned: 'Lea' }
  hecho[Hecho]
    t4[Inicio de sesión]
${FENCE}

## Lo que vive el usuario

${FENCE}mermaid
journey
  title Primer día con la aplicación
  section Descubrimiento
    Descargar: 5: Cliente
    Crear una cuenta: 3: Cliente
  section Uso
    Primer pedido: 4: Cliente, Soporte
    Recibir el envío: 5: Cliente
${FENCE}

## Dónde poner el esfuerzo

${FENCE}mermaid
quadrantChart
  title Esfuerzo y valor de cada función
  x-axis Poco esfuerzo --> Mucho esfuerzo
  y-axis Poco valor --> Mucho valor
  quadrant-1 Planificar
  quadrant-2 Hacer ya
  quadrant-3 Descartar
  quadrant-4 Debatir
  Notificaciones: [0.25, 0.8] color: #16A34A
  Modo oscuro: [0.3, 0.3] color: #F59E0B
  Pago: [0.75, 0.85] color: #2563EB
  Videollamada: [0.85, 0.25] color: #DC2626
${FENCE}

## La historia del código

${FENCE}mermaid
gitGraph
  commit id: "Inicio"
  branch pago
  commit id: "Carrito"
  commit id: "Tarjeta"
  checkout main
  commit id: "Portada"
  merge pago id: "Versión 1.0"
${FENCE}
`,

  `---
title: Balance anual de la cooperativa
---

# El año en cifras

${FENCE}mermaid
pie showData
  title De dónde vienen los ingresos
  "Verduras" : 42
  "Fruta" : 28
  "Quesos" : 18
  "Pan" : 12
${FENCE}

## Mes a mes

${FENCE}mermaid
xychart-beta
  title "Ventas mensuales (miles de €)"
  x-axis [ene, feb, mar, abr, may, jun]
  y-axis "Ventas" 0 --> 60
  bar [22, 25, 31, 38, 47, 55]
  line [20, 24, 30, 35, 44, 50]
${FENCE}

## Lo que dicen los socios

${FENCE}mermaid
radar-beta
  title Satisfacción (sobre 10)
  axis q["Calidad"], p["Precio"], a["Atención"], c["Variedad"], h["Horarios"]
  curve n["Este año"]{9, 7, 8, 7, 6}
  curve v["El año pasado"]{8, 6, 8, 5, 5}
  max 10
${FENCE}

## Adónde va cada euro

${FENCE}mermaid
sankey-beta

Ventas,Productores,62
Ventas,Salarios,21
Ventas,Alquiler,9
Ventas,Reserva,8
Productores,Verduras,30
Productores,Fruta,20
Productores,Quesos,12
${FENCE}

## El peso de cada sección

${FENCE}mermaid
treemap-beta
"Alimentación"
    "Verduras": 42
    "Fruta": 28
"Lácteos"
    "Quesos": 18
    "Yogures": 6
"Panadería"
    "Pan": 12
${FENCE}

## Los momentos del año

${FENCE}mermaid
timeline
  title Un año en la cooperativa
  section Primavera
    Marzo : Nuevo productor de fresas
    Mayo : Fiesta del décimo aniversario
  section Otoño
    Septiembre : Sección a granel ampliada
    Noviembre : 500 socios
${FENCE}
`,

  `---
title: Arquitectura de una tienda en línea
---

# Vista general

${FENCE}mermaid
architecture-beta
  group cloud(cloud)[Alojamiento]
  service web(internet)[Sitio web]
  service api(server)[API] in cloud
  service db(database)[Base de datos] in cloud
  service archivos(disk)[Archivos] in cloud
  web:R --> L:api
  api:R --> L:db
  api:B --> T:archivos
${FENCE}

## El contexto

${FENCE}mermaid
C4Context
  title La tienda y su entorno
  Person(cliente, "Cliente", "Compra en línea")
  System(tienda, "Tienda", "Catálogo y pedidos")
  System_Ext(banco, "Banco", "Pago con tarjeta")
  System_Ext(transporte, "Transportista", "Entrega")
  Rel(cliente, tienda, "Hace pedidos")
  Rel(tienda, banco, "Cobra")
  Rel(tienda, transporte, "Envía")
${FENCE}

## Un pedido, paso a paso

${FENCE}mermaid
sequenceDiagram
  autonumber
  actor C as Cliente
  participant T as Tienda
  participant P as Pago
  C->>T: Confirmar el carrito
  T->>P: Cargar la tarjeta
  P-->>T: Aceptado
  Note over T,P: Tres intentos como máximo
  T-->>C: Confirmación
${FENCE}

## Los datos

${FENCE}mermaid
erDiagram
  CLIENTE {
    int id PK
    string email
  }
  PEDIDO {
    int id PK
    date dia
  }
  ARTICULO {
    int id PK
    string nombre
  }
  CLIENTE ||--o{ PEDIDO : hace
  PEDIDO ||--|{ ARTICULO : contiene
${FENCE}

## Los bloques del servicio

${FENCE}mermaid
block-beta
  columns 3
  front["Sitio"] space api["API"]
  space:3
  cache[("Caché")] space db[("Base")]
  front --> api
  api --> db
  api --> cache
  style front fill:#FBCFE8,stroke:#BE185D
  style api fill:#DDD6FE,stroke:#6D28D9
  style db fill:#BBF7D0,stroke:#15803D
${FENCE}

## El paquete de red de un pedido

${FENCE}mermaid
packet-beta
  0-15: "Puerto de origen"
  16-31: "Puerto de destino"
  32-63: "Número de secuencia"
  64-95: "Número de acuse"
  96-127: "Datos"
${FENCE}
`,

  `---
title: Diseño de un servicio de reservas
---

# Los objetos

${FENCE}mermaid
classDiagram
  direction LR
  class Reserva {
    +Date dia
    +int plazas
    +confirmar() void
  }
  class Cliente {
    +String nombre
    +reservar() Reserva
  }
  class Sala {
    +String nombre
    +int capacidad
  }
  Cliente "1" --> "*" Reserva : hace
  Reserva --> Sala : ocupa
${FENCE}

## La vida de una reserva

${FENCE}mermaid
stateDiagram-v2
  [*] --> Solicitada
  Solicitada --> Confirmada : pago
  Solicitada --> Anulada : plazo vencido
  Confirmada --> Terminada : día pasado
  Confirmada --> Anulada : anulación
  Terminada --> [*]
  Anulada --> [*]
${FENCE}

## Los requisitos

${FENCE}mermaid
requirementDiagram
  requirement directo {
    id: 1
    text: Ver las plazas libres en directo.
    risk: medium
    verifymethod: test
  }
  performanceRequirement rapido {
    id: 1.1
    text: Responder en menos de un segundo.
    risk: high
    verifymethod: analysis
  }
  element app {
    type: application
  }
  app - satisfies -> directo
  rapido - derives -> directo
${FENCE}

## Una llamada al servicio

${FENCE}mermaid
zenuml
  title Reservar
  @Actor Cliente
  @Database Base
  Servicio as Servicio de reservas
  Cliente->Servicio.reservar(dia) {
    Base.libres(dia)
    if(plaza) {
      Base.guardar(dia)
      return confirmada
    } else {
      return completo
    }
  }
${FENCE}

## El formato de un código de reserva

${FENCE}mermaid
railroad-ebnf-beta
title "Código de reserva"

codigo = letra letra "-" cifra cifra cifra ;
letra = "A" | "B" | "C" ;
cifra = "0" | "1" | "2" ;
${FENCE}

## Los eventos

${FENCE}mermaid
eventmodeling
tf 01 ui PantallaSalas
tf 02 cmd Reservar ->> 01
tf 03 evt ReservaHecha ->> 02
tf 04 rmo PlazasLibres ->> 03
tf 05 ui PantallaActualizada ->> 04
${FENCE}
`,

  `---
title: Taller de estrategia
---

# Las ideas del taller

${FENCE}mermaid
mindmap
  root((Estrategia 2027))
    Clientes
      Fidelizar
      Nuevos mercados
    Producto
      Calidad
      Precio justo
    Equipo
      Contratar
      Formar
${FENCE}

## Lo que sabe hacer el equipo

${FENCE}mermaid
venn-beta
  title Competencias
  set A ["Diseño"]
  set B ["Código"]
  set C ["Ventas"]
  union A,B
    text ["Producto"]
  union B,C
    text ["Demo"]
  style A fill:#FBCFE8
  style B fill:#BFDBFE
  style C fill:#FDE68A
${FENCE}

## Por qué llegan tarde las entregas

${FENCE}mermaid
ishikawa-beta
  Entregas con retraso
  Método
    Pedidos agrupados
    Sin prioridades
  Material
    Furgoneta pequeña
  Personas
    Equipo reducido
  Entorno
    Obras en la ciudad
${FENCE}

## El mapa de la cadena de valor

${FENCE}mermaid
wardley-beta
title Cesta entregada
anchor Cliente [0.95, 0.65]
component Pedido [0.8, 0.6]
component Sitio web [0.65, 0.75]
component Almacén [0.5, 0.45]
component Entrega [0.35, 0.7] (buy)
component Electricidad [0.15, 0.9] (outsource)
Cliente->Pedido
Pedido->Sitio web
Pedido->Almacén
Almacén->Entrega
Sitio web->Electricidad
evolve Almacén 0.7
${FENCE}

## Ordenar los temas

${FENCE}mermaid
cynefin-beta
  title Nuestros temas
  complex
    "Nuevo mercado"
  complicated
    "Logística"
  clear
    "Facturación"
  chaotic
    "Caída del sitio"
${FENCE}

## Las carpetas del taller

${FENCE}mermaid
treeView-beta
  "Taller/"
    "Notas/"
      dia-1.md
      dia-2.md
    "Decisiones/"
      hoja-de-ruta.md
    fotos/
${FENCE}
`,

  `---
title: Un equipo y sus agentes
---

# Quién hace qué

${FENCE}mermaid
swimlane-beta TB
  subgraph Cliente[Cliente]
    solicitud[Solicitud]
    recibe([Recibe])
  end
  subgraph Soporte[Soporte]
    clasifica{¿Urgente?}
    responde[Responde]
  end
  subgraph Tecnica[Técnica]
    corrige[Corrige]
  end
  solicitud --> clasifica
  clasifica -- sí --> corrige
  clasifica -- no --> responde
  corrige --> responde
  responde --> recibe
  style solicitud fill:#FBCFE8,stroke:#BE185D
  style clasifica fill:#FDE68A,stroke:#B45309
  style corrige fill:#BFDBFE,stroke:#1D4ED8
  style recibe fill:#BBF7D0,stroke:#15803D
${FENCE}

## Los agentes que ayudan

${FENCE}mermaid
agentflow-beta TB
  ticket["Ticket recibido"]@{ shape: input }
  flow clasificacion["Agente de clasificación"]
    leer["Leer el ticket"]@{ shape: task }
    faq["buscar_faq"]@{ shape: tool }
    leer --> faq
  end
  flow redaccion["Agente de respuesta"]
    escribir["Escribir la respuesta"]@{ shape: task }
    ok["¿Correcta?"]@{ shape: decision }
    escribir --> ok
  end
  enviar["Enviar"]@{ shape: action }
  ticket --> clasificacion
  clasificacion --> redaccion
  ok --> enviar
${FENCE}

## Los casos de uso

${FENCE}mermaid
usecase-beta
direction LR
actor Cliente
actor Agente
systemBoundary Asistencia
  Preguntar("Hacer una pregunta")
  Seguir("Seguir un ticket")
end
Cliente --> Preguntar
Cliente --> Seguir
Agente --> Seguir
${FENCE}

## Una semana tipo

${FENCE}mermaid
flowchart TB
  subgraph lunes [Lunes]
    planificar[Planificar]
  end
  subgraph semana [De martes a jueves]
    tratar[Tratar los tickets] --> revisar[Revisar las respuestas]
  end
  subgraph viernes [Viernes]
    balance[Balance]
  end
  planificar --> tratar
  revisar --> balance
  classDef rosa fill:#FBCFE8,stroke:#BE185D
  classDef azul fill:#BFDBFE,stroke:#1D4ED8
  classDef verde fill:#BBF7D0,stroke:#15803D
  class planificar rosa
  class tratar,revisar azul
  class balance verde
${FENCE}
`,
];

/** The entries of "Load an example"’s list (samples.mjs). */
export const menu = {
  random: 'Al azar',
  minutes: 'Acta de reunión',
  procedure: 'Procedimiento',
  orgchart: 'Organigrama',
  quality: 'Mejora de la calidad',
  launch: 'Lanzamiento de producto',
  review: 'Informe anual',
  architecture: 'Arquitectura de software',
  design: 'Diseño de un servicio',
  workshop: 'Taller de estrategia',
  support: 'Trabajo en equipo',
};

/** Short documents of everyday work, offered by name. */
export const jobs = {
  minutes: `---
title: Apertura del portal de clientes
---

## Decisión del 8 de junio

El comité ha elegido un lanzamiento gradual. Las diez agencias piloto abrirán sus accesos el 15 de junio. El despliegue general dependerá de sus comentarios.

${FENCE}mermaid
flowchart LR
  a["Preparación"] --> b["Piloto"] --> c["Balance"] --> d["Apertura"]
  style d fill:#BBF7D0,stroke:#15803D
${FENCE}

## Acciones acordadas

| Responsable | Acción | Plazo |
|---|---|---|
| Lina | Enviar las invitaciones | 12 de junio |
| Samir | Recoger las incidencias | 18 de junio |
| Zoe | Presentar el balance | 19 de junio |
`,
  procedure: `---
title: Pedidos pendientes
---

## Cómo reanudar

Si un pedido sigue pendiente más de diez minutos, busque su identificador en el registro de pagos antes de volver a intentarlo.

${FENCE}mermaid
flowchart TD
  a["Buscar el pedido"] --> b{"¿Pago recibido?"}
  b -- "Sí" --> c["Confirmar el pedido"]
  b -- "No" --> d["Contactar al cliente"]
  style b fill:#FDE68A,stroke:#B45309
${FENCE}

## Control final

Anote en el tique la referencia del pago o la fecha de contacto. Cierre el tique cuando el cliente lo confirme.
`,
  orgchart: `---
title: El servicio de soporte
---

## Quién depende de quién

Tres equipos atienden a los clientes, cada uno con su responsable.

${FENCE}mermaid
flowchart TD
  n0["Dirección de soporte"]
  n1["Primer nivel"]
  n2["Técnico"]
  n3["Facturación"]
  n4["Teléfono"]
  n5["Chat"]
  n6["Incidencias"]
  n7["Integraciones"]
  n8["Facturas"]
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n1 --> n4
  n1 --> n5
  n2 --> n6
  n2 --> n7
  n3 --> n8
${FENCE}

## Contactos

En caso de urgencia fuera del horario de oficina, llame al responsable técnico.
`,
  quality: `---
title: Reducir los plazos de respuesta
---

El equipo de soporte quiere dar una primera respuesta en cuatro horas. La semana pasada, 36 solicitudes de 50 cumplieron ese objetivo.

## Por qué se retrasan las respuestas

${FENCE}mermaid
ishikawa-beta
  Respuestas tardías
  Personas
    Ausencias
    Atraso de la noche
  Método
    Sin prioridades
    Clasificación a mano
  Herramientas
    Búsqueda lenta
    Dos buzones
${FENCE}

## Prueba de la semana

Cada mañana, una persona atiende las solicitudes recibidas durante la noche. El viernes, el equipo mantendrá este turno si al menos 45 solicitudes de 50 han recibido respuesta en cuatro horas.
`,
};
