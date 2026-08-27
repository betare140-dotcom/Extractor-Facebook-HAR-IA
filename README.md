# Extractor Facebook HAR + IA v3.0 — GitHub Pages

Aplicación web estática. **No requiere Python, Node, pip, instaladores ni servidor propio.**

## Qué hace

1. Lee uno o varios archivos `.har` exportados desde Facebook.
2. Busca respuestas GraphQL y objetos `Story` con `post_id`, `creation_time`, `permalink_url` y actor.
3. Reconstruye publicaciones, elimina duplicados y recupera fecha, hora, cuenta, texto, URL, formato y métricas disponibles.
4. Clasifica con Gemini: `Propia`, `Gobierno` o `Gobernador`.
5. Permite corrección manual.
6. Descarga Excel y CSV.
7. El Excel incluye: `Publicaciones`, `Resumen`, `Diagnóstico` y `Menciones por mes`.

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub, por ejemplo `extractor-facebook-har`.
2. Sube **todos los archivos de esta carpeta a la raíz del repositorio**.
3. En GitHub abre **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Selecciona la rama `main` y la carpeta `/ (root)`.
6. Guarda. GitHub mostrará la URL pública de la aplicación.

No es necesario ejecutar ningún comando.

## Cómo obtener el HAR

1. Abre la página de Facebook.
2. Presiona `F12` y abre `Network / Red`.
3. Activa `Preserve log / Conservar registro`.
4. Puedes filtrar por `graphql`.
5. Haz scroll por el periodo que deseas capturar.
6. Clic derecho en la lista de solicitudes → **Save all as HAR with content**.
7. Carga el `.har` en esta página.

## Privacidad

- El HAR se procesa localmente en el navegador; la aplicación no lo sube a GitHub.
- Los HAR pueden contener información sensible de sesión. No los publiques en el repositorio.
- La API key de Gemini **no debe escribirse en ningún archivo del repositorio**. Se introduce en la interfaz cuando se usa la IA.
- Al clasificar, el navegador envía directamente a la API de Gemini el texto y metadatos mínimos de las publicaciones.

## Dependencia web

Para crear `.xlsx` se carga SheetJS desde jsDelivr. Esto no requiere instalación, pero sí conexión a Internet al abrir la aplicación. Si no carga, el CSV sigue siendo una alternativa simple.

## Archivos

- `index.html` — interfaz.
- `styles.css` — estilos.
- `har-extractor.js` — extracción HAR/GraphQL.
- `gemini.js` — clasificación con Gemini.
- `excel.js` — Excel, CSV y menciones por mes.
- `app.js` — lógica de interfaz.
- `.nojekyll` — indica a GitHub Pages que sirva los archivos tal cual.
