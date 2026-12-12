## ADDED Requirements

### Requirement: Bloque de mapa en la guía
Una guía SHALL poder incluir un bloque ` ```mapa ` en YAML con `imagen` (ruta bajo `public/`), `calibracion` (dos puntos `[x, y, pixelX, pixelY]`) y `puntos` (lista de `pos: [x, y]` y `texto`). `titulo` y `alt` son opcionales.

#### Scenario: Mapa válido
- **WHEN** el bloque tiene imagen existente, calibración válida y puntos dentro de la imagen
- **THEN** la guía se acepta

#### Scenario: Imagen inexistente
- **WHEN** `imagen` no existe en `public/`
- **THEN** la validación falla e indica el archivo de la guía

#### Scenario: Punto fuera de la imagen
- **WHEN** una `pos` cae fuera de los límites de la imagen
- **THEN** la validación falla e indica el punto

#### Scenario: Calibración degenerada
- **WHEN** los dos puntos de calibración comparten la misma x o la misma y
- **THEN** la validación falla

### Requirement: Puntos por posición de juego
La posición de cada punto SHALL convertirse a la imagen con la calibración del mapa.

#### Scenario: Conversión
- **WHEN** la calibración es `[[10,25,160,160],[410,625,800,1120]]` en una imagen de 960x1282
- **THEN** `pos: [10, 25]` queda en 16.67% horizontal y 12.48% vertical, y `pos: [410, 625]` en 83.33% y 87.36%

### Requirement: Mapa en la web
El sitio SHALL mostrar la imagen con un punto numerado por cada entrada y una leyenda con el texto y la posición de cada punto.

#### Scenario: Mapa con puntos
- **WHEN** un mapa tiene 3 puntos
- **THEN** la página muestra 3 puntos numerados y una leyenda de 3 entradas

### Requirement: Mapa en Discord
La sincronización SHALL publicar el mapa como título, enlace a la imagen y la lista numerada de puntos con su posición.

#### Scenario: Mensaje de Discord
- **WHEN** una guía contiene un mapa con puntos
- **THEN** el mensaje incluye la lista de puntos y no incluye el bloque YAML