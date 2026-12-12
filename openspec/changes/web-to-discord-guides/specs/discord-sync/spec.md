## ADDED Requirements

### Requirement: Estructura de canales por idioma
El sistema SHALL mantener en Discord una categoría de canales por idioma (Español, English, Português), cada una con un canal por categoría de `categories.yaml`. El sistema SHALL crear los canales que falten.

#### Scenario: Categoría nueva
- **WHEN** se añade una categoría a `categories.yaml`
- **THEN** el bot crea su canal en cada idioma y lo guarda en el estado

### Requirement: Publicar guías nuevas
El sistema SHALL publicar cada archivo de idioma sin mensaje asociado en el canal de su categoría dentro del idioma correspondiente.

#### Scenario: Guía nueva en dos idiomas
- **WHEN** se hace push de una guía con `es.md` y `en.md` sin entrada en `sync-state.json`
- **THEN** el bot publica en el canal español y en el inglés, y no publica nada en el portugués

### Requirement: Actualizar sin duplicar
El sistema SHALL editar los mensajes existentes cuando cambia el contenido de una guía.

#### Scenario: Guía modificada
- **WHEN** el hash del contenido difiere del guardado
- **THEN** el bot edita los mensajes existentes y no crea nuevos

#### Scenario: Sin cambios
- **WHEN** el hash coincide
- **THEN** el bot no llama a la API de Discord para esa guía

### Requirement: Respetar límites de Discord
El sistema SHALL dividir el contenido en mensajes de máximo 2000 caracteres y SHALL reintentar tras un rate limit.

#### Scenario: Guía larga
- **WHEN** una guía supera 2000 caracteres
- **THEN** se publica en varios mensajes en orden

### Requirement: Eliminar guías retiradas
El sistema SHALL borrar los mensajes de Discord de una guía eliminada del repositorio.

#### Scenario: Guía borrada
- **WHEN** una guía con entrada en `sync-state.json` ya no existe
- **THEN** el bot borra sus mensajes y su entrada

### Requirement: Recuperar mensajes borrados a mano
El sistema SHALL recrear un mensaje si Discord responde que ya no existe.

#### Scenario: Mensaje inexistente
- **WHEN** la edición devuelve 404
- **THEN** el bot publica el mensaje de nuevo y actualiza el estado

### Requirement: Secretos fuera del repositorio
El token del bot SHALL leerse solo de variables de entorno.

#### Scenario: Token ausente
- **WHEN** falta `DISCORD_TOKEN`
- **THEN** la sincronización termina con error claro y no hace peticiones


### Requirement: Orden de la primera publicación
El sistema SHALL publicar las guías nuevas en el orden de `order` de su categoría.

#### Scenario: Primera sincronización
- **WHEN** se sincronizan guías nuevas con `order` definido
- **THEN** los mensajes aparecen en el canal en ese orden
