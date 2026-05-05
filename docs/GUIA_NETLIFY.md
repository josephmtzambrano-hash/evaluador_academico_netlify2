# Guía paso a paso para subir a Netlify

## 1. Preparar el proyecto

Descarga y descomprime el ZIP. Entra a la carpeta hasta ver estos archivos:

- `package.json`
- `netlify.toml`
- `index.html`
- `src/`
- `public/`
- `netlify/functions/`

## 2. Subir a GitHub

1. Entra a https://github.com
2. Crea un repositorio nuevo, por ejemplo: `evaluador-academico-netlify`
3. Sube todos los archivos del proyecto, no el ZIP cerrado.
4. Presiona **Commit changes**.

## 3. Conectar con Netlify

1. Entra a https://app.netlify.com
2. Clic en **Add new site**
3. Clic en **Import an existing project**
4. Selecciona GitHub
5. Escoge el repositorio

## 4. Configurar despliegue

Coloca estos datos:

```text
Build command: npm run build
Publish directory: dist
Functions directory: netlify/functions
```

En la mayoría de casos Netlify detecta esto automáticamente por el archivo `netlify.toml`.

## 5. Configurar clave IA

Si usarás OpenAI:

1. En Netlify abre tu sitio.
2. Entra en **Site configuration**.
3. Entra a **Environment variables**.
4. Agrega:

```text
OPENAI_API_KEY = tu_clave
OPENAI_MODEL = gpt-4o-mini
```

Guarda y vuelve a desplegar.

## 6. Probar

1. Abre el enlace de Netlify.
2. Registra una actividad.
3. Guarda una rúbrica.
4. Pega una evidencia de foro.
5. Genera la evaluación.

## 7. Si sale error

- Si dice `Page not found`: revisar `netlify.toml` y que el publish directory sea `dist`.
- Si no evalúa con IA: revisar `OPENAI_API_KEY`.
- Si no extrae PDF: pegar el texto manualmente; los PDFs escaneados requieren OCR externo.

## Carga masiva de trabajos

La sección **Evaluar evidencias** tiene dos modos:

- **Una sola entrega**: evalúa un archivo o texto individual.
- **Carga masiva de trabajos**: permite seleccionar varios archivos y generar una revisión independiente por cada entrega.

En Netlify, la extracción de texto funciona en el navegador para PDF con texto, DOCX, TXT, MD y CSV. Para video o audio, se recomienda pegar la transcripción manual o añadir posteriormente un backend especializado.
