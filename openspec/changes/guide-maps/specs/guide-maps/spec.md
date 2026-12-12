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
### Requirement: Mapa vectorial con localizador
Una guía SHALL poder incluir un bloque ` ```laberinto ` con `datos` (id de un archivo en `data/maps/`), `titulo` opcional y `puntos` opcionales. El sitio SHALL dibujar el mapa en SVG con los nodos, las aristas, la ruta de cada zona con su color y las coordenadas en los ejes.

#### Scenario: Mapa de datos inexistente
- **WHEN** `datos` no corresponde a un archivo de `data/maps/`
- **THEN** la validación falla e indica el archivo de la guía

#### Scenario: Punto fuera del mapa
- **WHEN** una `pos` cae fuera de los límites del mapa
- **THEN** la validación falla e indica los límites

### Requirement: Localizador de posición
El mapa vectorial SHALL incluir campos X e Y. Al escribir coordenadas de juego dentro de los límites, el sitio SHALL marcar la posición en el mapa y SHALL indicar el nodo más cercano y su tipo. Fuera de los límites SHALL indicar que está fuera del mapa. Los parámetros `?x=` y `?y=` de la URL SHALL rellenar los campos.

#### Scenario: Posición válida
- **WHEN** el jugador escribe X 32 e Y 100 en Royal Base 1F
- **THEN** el marcador aparece en esa posición y el mensaje indica el nodo (35, 100) de la ruta

#### Scenario: Fuera del mapa
- **WHEN** el jugador escribe X 5 e Y 100
- **THEN** no hay marcador y se muestra el aviso de fuera del mapa

### Requirement: Textos del localizador por idioma
Las etiquetas y mensajes del localizador SHALL mostrarse en español, inglés o portugués según el idioma de la página.

#### Scenario: Página en inglés
- **WHEN** la guía se muestra en inglés
- **THEN** la ayuda del localizador está en inglés

### Requirement: Datos del mapa coherentes
El mapa de Royal Base 1F SHALL tener 192 nodos, 4 nodos especiales y una ruta que sea un único árbol conectado cuyos extremos son los 4 nodos especiales y que se une en el nodo central.

#### Scenario: Prueba de integridad
- **WHEN** se ejecutan las pruebas
- **THEN** los datos cumplen esa estructura

### Requirement: Mapa de salas
Un mapa de datos con `tipo: salas` SHALL dibujarse como una cuadrícula de salas con sus coordenadas de juego, los pasillos entre salas vecinas con flecha en ambos extremos, las salas de inicio, jefe y salida resaltadas y una flecha por cada salida del mapa.

#### Scenario: Royal Base 2F
- **WHEN** se muestra el mapa `royal-base-2f`
- **THEN** aparecen 35 salas, 58 pasillos (20 azules en el borde y 38 grises en el interior) y 4 salidas en las esquinas

### Requirement: Localizador en mapas de salas
En un mapa de salas, el localizador SHALL marcar la sala más cercana a las coordenadas escritas e indicar su coordenada y su tipo (sala, inicio, jefe o salida). Fuera de los límites del mapa SHALL avisar.

#### Scenario: Sala del jefe
- **WHEN** el jugador escribe X 108 e Y 187 en Royal Base 2F
- **THEN** se marca la sala 108,187 y el mensaje indica que es la sala del jefe

### Requirement: Mapa de imagen sin coordenadas
Un bloque `mapa` PUEDE omitir `calibracion`. En ese caso cada punto SHALL indicarse en píxeles de la imagen con `px: [x, y]`, y la leyenda y el mensaje de Discord SHALL mostrar solo el texto del punto, sin coordenadas. Usar `pos` sin calibración SHALL fallar la validación. Las imágenes que no son PNG SHALL declarar `ancho` y `alto`.

#### Scenario: Arena sin ejes
- **WHEN** un mapa de imagen sin calibración tiene un punto con `px: [725, 218]`
- **THEN** el punto se dibuja en esa posición y la leyenda muestra solo su texto

#### Scenario: pos sin calibración
- **WHEN** un punto usa `pos` y el mapa no tiene `calibracion`
- **THEN** la validación falla y sugiere usar `px`
