## ADDED Requirements

### Requirement: Selector de idioma
El sitio SHALL ofrecer español, inglés y portugués con URLs por idioma (`/es/`, `/en/`, `/pt/`).

#### Scenario: Cambio de idioma
- **WHEN** el usuario cambia de idioma en una guía que existe en ese idioma
- **THEN** ve la misma guía traducida

#### Scenario: Traducción ausente
- **WHEN** la guía no existe en el idioma elegido
- **THEN** el sitio muestra la versión en español con un aviso de traducción pendiente

### Requirement: Página por guía
El sitio SHALL generar una página por guía y por idioma disponible, con su contenido renderizado.

#### Scenario: Guía publicada
- **WHEN** se agrega una guía válida y se construye el sitio
- **THEN** existe una página por cada idioma disponible

### Requirement: Índice por categoría
El sitio SHALL mostrar un índice de guías agrupado por categoría, con el nombre de categoría en el idioma activo.

#### Scenario: Listado de digimones
- **WHEN** el usuario abre la categoría digimones
- **THEN** ve todas sus guías ordenadas por título

### Requirement: Navegación móvil
El sitio SHALL ser legible en pantallas móviles.

#### Scenario: Pantalla estrecha
- **WHEN** el ancho es menor a 480 px
- **THEN** el contenido no requiere scroll horizontal
