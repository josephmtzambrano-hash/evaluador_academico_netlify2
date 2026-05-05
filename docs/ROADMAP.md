# Roadmap de decisiones — Evaluador Académico con IA

## Decisión incorporada
Se añade un módulo de **Estadísticas por actividad** para que el docente analice el comportamiento general de las revisiones generadas.

## Funcionalidades nuevas
- Total de trabajos revisados por actividad.
- Promedio de calificación.
- Nota mínima y máxima.
- Cumplimiento promedio.
- Distribución por niveles de desempeño.
- Tendencia de calificación.
- Criterios con mayor logro.
- Criterios con menor logro.
- Fortalezas recurrentes.
- Aspectos por mejorar recurrentes.
- Exportación de estadísticas en PDF, Excel y JSON.

## Uso pedagógico
El módulo no solo presenta notas. Su finalidad es apoyar la toma de decisiones docentes:
- identificar contenidos que requieren refuerzo;
- revisar claridad de instrucciones;
- ajustar criterios de rúbrica;
- mejorar la retroalimentación;
- observar tendencias del grupo por actividad.

## Fase siguiente: audio y video
Para revisar videos y audios automáticamente se recomienda incorporar un backend adicional:

1. El docente sube audio o video.
2. El backend extrae/transcribe el audio.
3. La transcripción pasa al evaluador con rúbrica.
4. El sistema genera evaluación y estadísticas.

## Arquitectura recomendada para fase avanzada
- Frontend: Netlify.
- Backend: FastAPI, Render o Railway.
- Transcripción: modelo de voz a texto.
- Almacenamiento: Supabase Storage, S3 o Cloudinary.
- Base de datos: Supabase, Neon o PostgreSQL.

## Nota
La versión actual permite pegar transcripciones manualmente. Para videos extensos, no se recomienda procesar todo directamente en Netlify por límites de tamaño y tiempo de ejecución.

## Corrección aplicada — Evaluación, reportes y estadísticas
- Se estandarizó la lectura de la rúbrica para reconocer campos equivalentes: criterios/criteria, niveles/levels, indicadores/indicator, puntaje/max_score/ponderación.
- Se corrigió el modo demo para evitar que marque todos los criterios como insuficientes cuando sí existe evidencia desarrollada.
- Se agregó respaldo automático: si la IA devuelve todos los criterios en insuficiente pese a existir una entrega extensa, el sistema activa una evaluación heurística mejorada y deja observación para revisión docente.
- El PDF de evaluación vuelve a incluir los criterios de la rúbrica aplicada, indicadores, descriptores, justificación, evidencia encontrada y retroalimentación.
- El módulo de estadísticas incorpora gráficas de barras visibles en pantalla y también en el PDF estadístico.
