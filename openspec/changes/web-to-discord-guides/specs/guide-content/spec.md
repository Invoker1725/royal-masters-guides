## ADDED Requirements

### Requirement: Guía como archivo Markdown por idioma
Cada guía SHALL ser un directorio `content/<category>/<id>/` con un archivo Markdown por idioma (`es.md`, `en.md`, `pt.md`). Cada archivo SHALL tener frontmatter con `id`, `title`, `category`, `lang` y `updated`.

#### Scenario: Guía válida en tres idiomas
- **WHEN** existen `es.md`, `en.md` y `pt.md` con frontmatter completo
- **THEN** el sistema acepta la guía en los tres idiomas

#### Scenario: Metadato faltante
- **WHEN** a un archivo le falta `id`, `category` o `lang`
- **THEN** la validación falla e indica el archivo y el campo

#### Scenario: Idioma no soportado
- **WHEN** `lang` no es `es`, `en` ni `pt`
- **THEN** la validación falla

### Requirement: Traducción parcial permitida
Una guía SHALL poder existir en menos de tres idiomas.

#### Scenario: Solo español
- **WHEN** una guía solo tiene `es.md`
- **THEN** es válida y la validación informa los idiomas faltantes como aviso, no como error

### Requirement: Identificador estable
El `id` de una guía SHALL ser único dentro de su categoría y igual en todos sus idiomas.

#### Scenario: Id duplicado
- **WHEN** dos guías de la misma categoría comparten `id`
- **THEN** la validación falla

### Requirement: Categorías definidas en configuración
Las categorías SHALL declararse en `categories.yaml` con `id`, nombre por idioma y nombre de canal de Discord. Las categorías iniciales son `dungeons`, `tierlist`, `guias` y `digimones`. Agregar una categoría SHALL requerir solo una entrada nueva en ese archivo.

#### Scenario: Categoría nueva
- **WHEN** se añade una entrada a `categories.yaml` y guías en esa categoría
- **THEN** el sitio y Discord las incluyen sin cambiar código

#### Scenario: Categoría no declarada
- **WHEN** una guía usa una categoría ausente de `categories.yaml`
- **THEN** la validación falla

### Requirement: Orden de progresión por categoría
Una categoría PUEDE declarar una lista `order` de ids de guía en `categories.yaml`. El orden SHALL ser el mismo en todos los idiomas. Las guías que no estén en la lista SHALL ir al final, ordenadas por título.

#### Scenario: Reordenar
- **WHEN** se mueve un id de posición en la lista `order`
- **THEN** el índice del sitio refleja el nuevo orden en es, en y pt

#### Scenario: Guía fuera de la lista
- **WHEN** existe una guía que no está en `order`
- **THEN** la validación avisa y la guía se muestra al final
