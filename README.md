# TuristeaCL

Mapa comunitario de campings, espacios gratuitos, comercios y lugares para comer. Es un sitio estático (HTML, CSS y JavaScript) con dos Cloudflare Pages Functions y almacenamiento Cloudflare KV.

## Despliegue en Cloudflare Pages

1. Sube estos archivos a un repositorio de GitHub.
2. En Cloudflare, ve a **Workers & Pages → Create → Pages → Connect to Git** y conecta el repositorio. No configures comando de compilación; usa `.` como directorio de salida.
3. Crea un namespace KV (Workers & Pages → KV) y enlázalo en la configuración de Pages → Settings → Functions → KV namespace bindings con el nombre `MAPA_KV`. También puedes poner su ID en `wrangler.toml` para usar Wrangler localmente.
4. En Pages → Settings → Variables and Secrets, agrega `ADMIN_PASS` como **Secret** con una contraseña larga. No la publiques en el repositorio.
5. Cada push a la rama de producción desplegará el sitio y las funciones. Entra en `https://tu-dominio/?admin=1` para editar.

## Pruebas locales con Wrangler

Instala Wrangler en tu equipo si aún no lo tienes, crea un namespace de KV con `npx wrangler kv namespace create MAPA_KV` y copia el ID devuelto a `wrangler.toml`. Crea otro con `npx wrangler kv namespace create MAPA_KV --preview` y usa su ID como `preview_id`. Escribe `ADMIN_PASS="una-clave-local"` en `.dev.vars` y ejecuta `npx wrangler pages dev .`.

## Administración

El modo administrador solo se activa en el navegador con `?admin=1`; el secreto se pide al guardar y se conserva únicamente en `sessionStorage` durante la sesión. Los visitantes pueden leer los lugares; para escribir, la función exige el secreto guardado en Cloudflare. Antes de editar una ficha, conviene exportar un respaldo JSON.

Si `MAPA_KV` aún no tiene la clave `LUGARES_JSON`, el mapa carga las muestras de `data/lugares.json`. Al guardar la primera edición desde administración, la lista completa se escribe en KV. Si se importa explícitamente un arreglo vacío, queda vacío y no se vuelven a mostrar las muestras. Las fichas de ejemplo incluyen enlaces a sus fuentes; las tarifas antiguas están fechadas y marcadas para confirmar.

El mapa usa la capa neutra gris de Esri con nombres de rutas y calles, más una capa satelital opcional. Las atribuciones aparecen en el control del mapa; ambas capas están sujetas a las condiciones y disponibilidad de Esri. Leaflet se carga desde un CDN.
<<<<<<< HEAD
=======

>>>>>>> 25666a31cf114b1b06a9b8cf3c51f693ec8d5718
