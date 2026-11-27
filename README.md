# TP4 · Lista compartida

Aplicación con Node.js, TypeScript, Express, React y Tailwind. El estado vive en memoria mientras el servidor está activo.

## Ejecutar

```sh
pnpm install
pnpm dev
```

Abrí http://localhost:3000 para participar y http://localhost:3000/screen para la pantalla. Express sirve ambas vistas y las conexiones en el mismo puerto. Vite se monta como middleware durante el desarrollo para mantener ese mismo puerto y habilitar la recarga rápida del frontend.

Si el puerto 3000 está ocupado, en PowerShell podés usar otro:

```powershell
$env:PORT = '3001'
pnpm dev
```

Para compilar y ejecutar la versión de producción:

```sh
pnpm build
pnpm start
```

## Estructura

- `src/domain`: modelos que usa la lista compartida.
- `src/application`: reglas y casos de uso; `ProductCatalog` es el puerto hacia el catálogo.
- `src/adapters/catalog`: adaptador que consulta DummyJSON.
- `src/adapters/websocket` y `src/adapters/sse`: transportes para participantes y pantalla.
- `src/adapters/http`: Express y la integración de Vite o los archivos compilados.
- `src/server.ts`: composición de las implementaciones y arranque del servidor.
- `client`: páginas React, componentes y estilos Tailwind.

La aplicación de lista no depende de Express, WebSocket ni DummyJSON: el servidor conecta sus puertos y adaptadores al iniciar.

## Decisiones de la aplicación

- El nombre es obligatorio, se recortan sus espacios y admite hasta 20 caracteres. La comparación no distingue mayúsculas y minúsculas.
- Los nombres solo deben ser únicos entre quienes están conectados; al desconectarse alguien, su nombre queda libre.
- El navegador guarda un ID por nombre en `localStorage`. Al volver desde el mismo navegador y con el mismo nombre se recuperan los votos y el permiso de borrar. Un nombre distinto, otro navegador o el almacenamiento borrado crean otra identidad.
- Los votos permanecen aunque su autor se desconecte. Los productos también permanecen. Tanto productos como votos e identidades se pierden cuando se reinicia el servidor.
- Un producto que ya está en la lista no se agrega de nuevo; quien lo propuso recibe el motivo del fallo.
- Solo la identidad que propuso un producto puede quitarlo.
- Cada consulta tiene un timeout configurable de 3 segundos por defecto. Así la propuesta no queda esperando indefinidamente y se puede mostrar el caso lento con `delay=5000`.

## Contrato de mensajes

Los mensajes son JSON. El servidor valida cada mensaje y envía los errores solo a quien hizo la acción. `Product` contiene `id`, `title`, `price`, `image`, `proposedBy` y `votes`.

### Participante → servidor, WebSocket `/ws`

| Tipo | Campos | Cuándo se envía |
| --- | --- | --- |
| `join` | `name: string`, `participantId: string` | Al ingresar. El ID permite recuperar la identidad en el mismo navegador. |
| `propose` | `ids: number[]` | Al proponer entre 1 y 10 IDs positivos. |
| `vote` | `productId: number` | Para votar un producto. |
| `unvote` | `productId: number` | Para retirar el propio voto. |
| `remove` | `productId: number` | Para quitar un producto propio. El servidor comprueba la autoría. |

### Servidor → participante, WebSocket

| Tipo | Campos | Cuándo se envía |
| --- | --- | --- |
| `state` | `participants: string[]`, `products: Product[]`, `ownedProductIds: number[]`, `votedProductIds: number[]` | Snapshot completo al entrar y después de cambios de presencia, productos o votos. Los dos últimos campos son específicos de cada participante. |
| `proposal_result` | `added: number[]`, `failed: { id: number, reason: string }[]` | Solo a quien propuso; detalla éxitos y fallos por ID. |
| `error` | `code: string`, `message: string` | Solo a quien envió un mensaje inválido o pidió una acción que no puede realizar. |

Los códigos de error de acciones incluyen `invalid_message`, `already_joined`, `already_connected`, `invalid_name`, `name_taken`, `identity_name_mismatch`, `not_joined`, `product_not_found`, `already_voted`, `vote_not_found` y `not_owner`. Los motivos por producto en `proposal_result.failed[].reason` son `not_found`, `timeout`, `already_added` y `catalog_unavailable`.

### Servidor → pantalla, SSE `/events`

| Evento | Datos | Cuándo se envía |
| --- | --- | --- |
| `state` | `participants: string[]`, `products: Product[]` | Snapshot al abrir la conexión y después de cambios de presencia, productos o votos. |

La pantalla solo recibe información de lectura. No recibe mensajes de error de participantes.

Los participantes usan WebSocket porque envían acciones y reciben cambios por la misma conexión. La pantalla usa SSE porque solo escucha al servidor. Con polling, el navegador haría solicitudes repetidas aunque no hubiera cambios y los vería con la demora del intervalo configurado.

## Catálogo

- `CATALOG_BASE_URL`: URL base, por defecto `https://dummyjson.com`.
- `CATALOG_TIMEOUT_MS`: timeout en milisegundos, por defecto `3000`.
- `CATALOG_DELAY_MS`: demora artificial entre `0` y `5000` ms, por defecto `0`.

En PowerShell, para simular una respuesta más lenta que el timeout:

```powershell
$env:CATALOG_DELAY_MS = '5000'
pnpm dev
```

Los IDs de una propuesta se consultan en paralelo. Quien propone ve un resultado por ID: producto inexistente, timeout, producto repetido o catálogo no disponible. Los demás participantes pueden seguir usando la lista mientras se esperan esas respuestas y solo reciben productos que se agregaron correctamente.

## Evidencia

Las capturas de ingreso, la vista de participante y el ranking están descritas y organizadas en [docs/evidencia.md](docs/evidencia.md).
