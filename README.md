# Evaluador Académico con IA - Versión Netlify

Esta versión está preparada para publicarse en **Netlify**.

## Arquitectura

- **Frontend:** React + Vite.
- **Hosting:** Netlify.
- **IA:** Netlify Function en `netlify/functions/evaluate.js`.
- **Datos locales:** LocalStorage del navegador para actividades, rúbricas y revisiones.
- **Extracción básica en navegador:** TXT, CSV, MD, PDF con texto seleccionable y DOCX.
- **Exportación:** PDF, Excel y JSON desde el navegador.

## Limitaciones de esta versión

- No usa SQLite ni Python.
- El almacenamiento es local en el navegador; si se borra el historial, se pueden perder datos.
- Audio y video requieren pegar una transcripción manual o conectar un backend adicional.
- Para uso institucional estable se recomienda añadir base de datos externa: Supabase, Neon, Firebase o PostgreSQL.

## Instalación local

1. Instale Node.js LTS.
2. Abra una terminal dentro de la carpeta del proyecto.
3. Ejecute:

```bash
npm install
npm run dev
```

4. Abra el enlace local que indique Vite, normalmente:

```text
http://localhost:5173
```

## Publicación en Netlify

1. Suba este proyecto completo a GitHub.
2. Entre a Netlify.
3. Seleccione **Add new site > Import an existing project**.
4. Conecte GitHub.
5. Seleccione el repositorio.
6. Configure:

```text
Build command: npm run build
Publish directory: dist
Functions directory: netlify/functions
```

7. Presione **Deploy**.

## Configurar IA real

Si desea usar IA real, configure una variable de entorno en Netlify:

```text
OPENAI_API_KEY = su_clave
OPENAI_MODEL = gpt-4o-mini
```

En Netlify: **Site configuration > Environment variables**.

Si no configura la clave, el sistema funcionará en modo demo.

## Uso recomendado

1. Registrar actividad.
2. Guardar o adaptar la rúbrica.
3. Cargar o pegar evidencia.
4. Generar evaluación.
5. Ajustar la versión final como docente.
6. Exportar PDF, Excel o retroalimentación para Moodle/EVA.

## Recomendación ética

La calificación generada por IA es una sugerencia inicial. La decisión final siempre debe ser revisada, ajustada y aprobada por el docente.

## Actualización: carga masiva

Esta versión incorpora nuevamente la carga masiva de trabajos en la sección **3. Evaluar evidencias**.

### Cómo usarla
1. Seleccione la actividad y la rúbrica.
2. Cambie el modo de evaluación a **Carga masiva de trabajos**.
3. Suba varios archivos PDF, DOCX, TXT, MD o CSV.
4. Escriba un prefijo para identificar el lote, por ejemplo: `S2 Foro`.
5. Opcionalmente, agregue un texto común para todas las entregas.
6. Pulse **Evaluar lote**.
7. Cada archivo generará una revisión independiente en **4. Revisiones y exportación**.



## Nueva mejora: estadísticas por actividad

Esta versión incorpora una sección denominada **Estadísticas por actividad**, que permite analizar tendencias de calificación, distribución por niveles, criterios fuertes, criterios débiles y retroalimentación recurrente. También permite exportar el reporte estadístico en PDF, Excel y JSON.

## Roadmap de decisiones

Revise `docs/ROADMAP.md` para ver las decisiones pedagógicas y técnicas del sistema, incluyendo la fase futura de lector automático de audio y video.


## Corrección de despliegue Netlify

Esta versión elimina `package-lock.json` para evitar errores de instalación en Netlify generados por registros internos o caché de npm. También fija Node 20 y npm 10.8.2 en `netlify.toml`.

Si ya subiste una versión anterior a GitHub, elimina `package-lock.json` del repositorio antes de redeployar.
