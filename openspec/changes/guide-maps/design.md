## Context

Los mapas de Royal Base traen ejes con coordenadas del juego (x 10 a 410, y 25 a 625). Esa es la forma natural de indicar posiciones.

## Decisions

1. **Coordenadas de juego, no píxeles.** Cada mapa declara `calibracion` con dos puntos de referencia `[x, y, pixelX, pixelY]`. De ahí se calcula la escala de cada eje. Alternativa: porcentajes a mano, descartada por ser difícil de mantener.
2. **Tamaño de imagen leído del PNG.** Para otros formatos se piden `ancho` y `alto`.
3. **Puntos en HTML con posición en porcentaje**, para que escalen con la imagen en móvil.
4. **Discord: texto, no imagen marcada.** Generar y subir una imagen con puntos exige adjuntos y reedición compleja. Se deja como mejora futura.

## Risks / Trade-offs

- Una calibración mal puesta desplaza todos los puntos: la validación rechaza puntos fuera de la imagen, pero no detecta un desplazamiento pequeño. Se revisa en la vista previa local.
- Las imágenes de terceros llevan marca de agua: se acreditan en la sección Créditos.