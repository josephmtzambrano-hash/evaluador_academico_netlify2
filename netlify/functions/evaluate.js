function calcGeneralLevel(percentage) {
  if (percentage >= 90) return 'Excelente';
  if (percentage >= 75) return 'Bueno';
  if (percentage >= 60) return 'Básico';
  return 'Insuficiente';
}

const SPANISH_STOPWORDS = new Set([
  'para','como','sobre','entre','desde','hasta','donde','cuando','cual','cuales','este','esta','estos','estas','aquello','aquella','aquellos','aquellas','pero','porque','tambien','ademas','segun','debe','deben','tener','tiene','tienen','hacer','hace','realiza','realizar','presenta','presentar','explica','explicar','manera','forma','criterio','indicador','nivel','desempeno','respuesta','actividad','estudiante','docente','evaluacion','aprendizaje','evidencia','rubrica','punto','puntos','maximo','minimo','clara','claridad','adecuada','adecuado','general','relacion','relaciona','relevancia','contexto','concepto','conceptos'
]);

function parseNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function cleanText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getWordCount(text) {
  return cleanText(text).split(/\s+/).filter(Boolean).length;
}

function normalizeLevels(rawLevels) {
  const fallback = [
    { name: 'Excelente', min_percentage: 90 },
    { name: 'Bueno', min_percentage: 75 },
    { name: 'Básico', min_percentage: 60 },
    { name: 'Insuficiente', min_percentage: 0 }
  ];
  if (!Array.isArray(rawLevels) || !rawLevels.length) return fallback;
  const normalized = rawLevels.map((level, index) => {
    if (typeof level === 'string') {
      const defaults = [90, 75, 60, 0];
      return { name: level, min_percentage: defaults[index] ?? 0 };
    }
    return {
      name: level.name || level.nombre || level.nivel || level.label || `Nivel ${index + 1}`,
      min_percentage: parseNumber(level.min_percentage ?? level.minPercentage ?? level.porcentaje_minimo ?? level.min ?? level.desde, [90, 75, 60, 0][index] ?? 0)
    };
  });
  return normalized.sort((a, b) => b.min_percentage - a.min_percentage);
}

function descriptorObject(raw) {
  if (!raw) return {};
  if (!Array.isArray(raw)) return raw;
  return raw.reduce((acc, item, index) => {
    if (typeof item === 'string') acc[`Nivel ${index + 1}`] = item;
    else acc[item.name || item.nombre || item.nivel || `Nivel ${index + 1}`] = item.description || item.descripcion || item.descriptor || item.text || '';
    return acc;
  }, {});
}

function normalizeRubric(rubric, activityMaxScore) {
  const raw = rubric || {};
  const rawCriteria = raw.criteria || raw.criterios || raw.criterios_evaluacion || raw.criteria_results || [];
  const levels = normalizeLevels(raw.levels || raw.niveles || raw.niveles_desempeno || raw.performance_levels);
  const totalFromRubric = parseNumber(raw.max_score ?? raw.maxScore ?? raw.puntaje_maximo ?? raw.total ?? activityMaxScore, 10);
  let criteria = Array.isArray(rawCriteria) ? rawCriteria.map((criterion, index) => {
    const descriptors = descriptorObject(criterion.descriptors || criterion.descriptores || criterion.levels || criterion.niveles || criterion.descripcion_niveles);
    return {
      id: String(criterion.id || criterion.codigo || `c${index + 1}`),
      name: criterion.name || criterion.nombre || criterion.criterion || criterion.criterio || `Criterio ${index + 1}`,
      indicator: criterion.indicator || criterion.indicador || criterion.description || criterion.descripcion || '',
      max_score: parseNumber(criterion.max_score ?? criterion.maxScore ?? criterion.puntaje ?? criterion.ponderacion ?? criterion.valor ?? criterion.points, 0),
      descriptors
    };
  }) : [];
  if (!criteria.length) {
    criteria = [{ id: 'c1', name: 'Criterio general', indicator: 'Evalúa el cumplimiento general de la evidencia presentada.', max_score: totalFromRubric || 10, descriptors: {} }];
  }
  const sum = criteria.reduce((acc, c) => acc + parseNumber(c.max_score, 0), 0);
  if (!sum) {
    const each = (totalFromRubric || activityMaxScore || 10) / criteria.length;
    criteria = criteria.map((c) => ({ ...c, max_score: Number(each.toFixed(2)) }));
  }
  return {
    ...raw,
    rubric_name: raw.rubric_name || raw.name || raw.nombre || raw.teacher_rubric_name || 'Rúbrica analítica',
    max_score: parseNumber(raw.max_score ?? raw.maxScore ?? raw.puntaje_maximo ?? raw.total ?? activityMaxScore, criteria.reduce((a, c) => a + c.max_score, 0) || 10),
    levels,
    criteria,
    rules: raw.rules || raw.reglas || []
  };
}

function scaleCriteriaToActivity(criteria, targetMax) {
  const sum = criteria.reduce((a, c) => a + parseNumber(c.max_score, 0), 0);
  const max = parseNumber(targetMax, sum || 10);
  if (!sum || Math.abs(sum - max) < 0.001) return criteria;
  return criteria.map((c) => ({ ...c, max_score: Number(((parseNumber(c.max_score, 0) / sum) * max).toFixed(2)) }));
}

function calcRubricLevel(percentage, rubric) {
  const levels = normalizeLevels(rubric?.levels || rubric?.niveles);
  const found = levels.find((l) => percentage >= l.min_percentage);
  return found?.name || calcGeneralLevel(percentage);
}

function extractKeywordsFromCriterion(criterion) {
  const source = [
    criterion.name,
    criterion.indicator,
    ...Object.values(criterion.descriptors || {})
  ].join(' ');
  const words = cleanText(source).split(/\s+/).filter((w) => w.length >= 5 && !SPANISH_STOPWORDS.has(w));
  return [...new Set(words)].slice(0, 18);
}

function findEvidenceSnippets(evidenceText, keywords, limit = 2) {
  const paragraphs = String(evidenceText || '').split(/\n{2,}|(?<=[.!?])\s+/).map((p) => p.trim()).filter((p) => p.length > 20);
  const scored = paragraphs.map((p) => {
    const normalized = cleanText(p);
    const hits = keywords.filter((k) => normalized.includes(k)).length;
    return { p, hits };
  }).sort((a, b) => b.hits - a.hits);
  const selected = scored.filter((x) => x.hits > 0).slice(0, limit).map((x) => x.p);
  if (selected.length) return selected.join(' / ').slice(0, 420);
  return (paragraphs[0] || String(evidenceText || '').slice(0, 420)).slice(0, 420);
}

function countSignal(text, terms) {
  const normalized = cleanText(text);
  return terms.reduce((acc, term) => acc + (normalized.includes(cleanText(term)) ? 1 : 0), 0);
}

function scoreCriterionHeuristic(criterion, evidenceText, rubric) {
  const text = String(evidenceText || '');
  const normalized = cleanText(text);
  const words = getWordCount(text);
  const keywords = extractKeywordsFromCriterion(criterion);
  const hits = keywords.filter((k) => normalized.includes(k));
  const hitCoverage = keywords.length ? hits.length / Math.min(keywords.length, 10) : 0;
  let ratio = 0;
  if (words < 15) ratio = 0.08;
  else if (words < 40) ratio = 0.28;
  else if (words < 80) ratio = 0.43;
  else if (words < 140) ratio = 0.55;
  else if (words < 240) ratio = 0.65;
  else if (words < 380) ratio = 0.73;
  else ratio = 0.80;

  ratio += Math.min(0.18, hitCoverage * 0.18);
  const academicSignals = countSignal(text, ['porque', 'por lo tanto', 'considero', 'reflexión', 'argumenta', 'ejemplo', 'caso', 'estrategia', 'aula', 'estudiantes', 'docente', 'aprendizaje', 'didáctica', 'aplicación', 'contexto', 'práctica']);
  ratio += Math.min(0.12, academicSignals * 0.018);

  const criterionText = cleanText(`${criterion.name} ${criterion.indicator}`);
  if (/didact|aplic|estrateg|practic|aula/.test(criterionText)) {
    ratio += Math.min(0.10, countSignal(text, ['estrategia', 'aula', 'actividad', 'ejemplo', 'recurso', 'estudiante', 'enseñanza', 'aprendizaje']) * 0.02);
  }
  if (/argument|reflex|crit/.test(criterionText)) {
    ratio += Math.min(0.10, countSignal(text, ['porque', 'considero', 'desde mi criterio', 'por tanto', 'reflexión', 'importancia', 'fundamental']) * 0.02);
  }
  if (/comunic|redacc|clar/.test(criterionText) && words >= 80) ratio += 0.05;

  if (!hits.length && words < 80) ratio = Math.min(ratio, 0.48);
  if (words < 25) ratio = Math.min(ratio, 0.35);
  if (words >= 140) ratio = Math.max(ratio, 0.58);
  if (words >= 240) ratio = Math.max(ratio, 0.66);
  ratio = Math.max(0, Math.min(0.96, ratio));
  const maxScore = parseNumber(criterion.max_score, 0);
  const score = Number((maxScore * ratio).toFixed(2));
  const percentage = maxScore ? (score / maxScore) * 100 : 0;
  const level = calcRubricLevel(percentage, rubric);
  const descriptor = (criterion.descriptors || {})[level] || '';
  const evidence = findEvidenceSnippets(text, keywords);
  const missingMsg = words < 25 ? 'La evidencia es demasiado breve para valorar con solidez este criterio.' : '';
  const hitMsg = hits.length ? `Se identificaron elementos relacionados con: ${hits.slice(0, 5).join(', ')}.` : 'No se identifican palabras clave directas del criterio, pero se valoró el desarrollo global de la evidencia.';
  return {
    criterion_id: criterion.id,
    criterion: criterion.name,
    indicator: criterion.indicator,
    level,
    max_score: maxScore,
    score,
    justification: missingMsg || `${hitMsg} ${descriptor ? `Descriptor aplicado: ${descriptor}` : 'La valoración considera extensión, pertinencia, argumentación y relación con la consigna.'}`,
    evidence_found: evidence,
    warning: missingMsg
  };
}

function normalizeEvaluationResult(result, activity, rubric) {
  const normalizedRubric = normalizeRubric(rubric, activity?.maxScore);
  const criteria = scaleCriteriaToActivity(normalizedRubric.criteria, activity?.maxScore || normalizedRubric.max_score);
  const incoming = Array.isArray(result?.criteria_results) ? result.criteria_results : [];
  const completed = criteria.map((criterion) => {
    const match = incoming.find((r) => cleanText(r.criterion_id) === cleanText(criterion.id) || cleanText(r.criterion) === cleanText(criterion.name));
    if (!match) return scoreCriterionHeuristic(criterion, '', normalizedRubric);
    const maxScore = parseNumber(match.max_score ?? criterion.max_score, criterion.max_score);
    const score = Math.max(0, Math.min(maxScore, parseNumber(match.score ?? match.puntaje, 0)));
    const percentage = maxScore ? (score / maxScore) * 100 : 0;
    return {
      criterion_id: criterion.id,
      criterion: criterion.name,
      indicator: criterion.indicator,
      level: match.level || match.nivel || calcRubricLevel(percentage, normalizedRubric),
      max_score: maxScore,
      score: Number(score.toFixed(2)),
      justification: match.justification || match.justificacion || 'Criterio evaluado conforme a la rúbrica y la evidencia disponible.',
      evidence_found: match.evidence_found || match.evidencia || '',
      warning: match.warning || match.advertencia || ''
    };
  });
  const obtained = Number(completed.reduce((a, r) => a + Number(r.score || 0), 0).toFixed(2));
  const max = Number(completed.reduce((a, r) => a + Number(r.max_score || 0), 0).toFixed(2)) || parseNumber(activity?.maxScore || normalizedRubric.max_score, 10);
  const percentage = max ? Number(((obtained / max) * 100).toFixed(2)) : 0;
  return {
    ...result,
    student_name: result?.student_name || result?.nombre_estudiante || 'Trabajo general',
    activity_name: result?.activity_name || activity?.name || '',
    subject: result?.subject || activity?.subject || '',
    max_score: max,
    obtained_score: obtained,
    final_grade: obtained,
    percentage,
    general_level: result?.general_level || calcRubricLevel(percentage, normalizedRubric),
    criteria_results: completed,
    achieved_aspects: Array.isArray(result?.achieved_aspects) ? result.achieved_aspects : ['Presenta una evidencia revisable asociada a la actividad.'],
    improvement_aspects: Array.isArray(result?.improvement_aspects) ? result.improvement_aspects : ['Profundizar la argumentación y evidenciar mejor los criterios de la rúbrica.'],
    final_recommendation: result?.final_recommendation || 'Revisar la retroalimentación por criterio y fortalecer los aspectos señalados para mejorar la calidad académica de la entrega.',
    teacher_observation: result?.teacher_observation || 'La evaluación es una sugerencia inicial y requiere validación docente.',
    moodle_feedback: result?.moodle_feedback || `Puntaje sugerido: ${obtained}/${max}. Nivel: ${calcRubricLevel(percentage, normalizedRubric)}. Revise la retroalimentación por criterio para orientar la mejora.`,
    warnings: Array.isArray(result?.warnings) ? result.warnings : [],
    rubric_snapshot: {
      rubric_name: normalizedRubric.rubric_name,
      max_score: max,
      levels: normalizedRubric.levels,
      criteria
    }
  };
}

function isSuspiciousZero(result, evidenceText) {
  const words = getWordCount(evidenceText);
  const rows = result?.criteria_results || [];
  const allLow = rows.length && rows.every((r) => Number(r.score || 0) === 0 || cleanText(r.level).includes('insuficiente'));
  return words >= 80 && allLow && Number(result?.obtained_score || 0) <= 0.1;
}

function demoEvaluation(activity, rubric, submissionName, evidenceText) {
  const normalizedRubric = normalizeRubric(rubric, activity?.maxScore);
  const criteria = scaleCriteriaToActivity(normalizedRubric.criteria, activity?.maxScore || normalizedRubric.max_score);
  const words = getWordCount(evidenceText);
  const criteriaResults = criteria.map((criterion) => scoreCriterionHeuristic(criterion, evidenceText, normalizedRubric));
  const obtained = Number(criteriaResults.reduce((a, r) => a + Number(r.score || 0), 0).toFixed(2));
  const max = Number(criteriaResults.reduce((a, r) => a + Number(r.max_score || 0), 0).toFixed(2)) || parseNumber(activity?.maxScore || normalizedRubric.max_score, 10);
  const percentage = max ? Number(((obtained / max) * 100).toFixed(2)) : 0;
  const lowCriteria = criteriaResults.filter((r) => Number(r.score || 0) / Math.max(1, Number(r.max_score || 0)) < 0.6).map((r) => r.criterion);
  const highCriteria = criteriaResults.filter((r) => Number(r.score || 0) / Math.max(1, Number(r.max_score || 0)) >= 0.75).map((r) => r.criterion);
  return {
    student_name: submissionName || 'Trabajo general',
    activity_name: activity?.name || '',
    subject: activity?.subject || '',
    max_score: max,
    obtained_score: obtained,
    final_grade: obtained,
    percentage,
    general_level: calcRubricLevel(percentage, normalizedRubric),
    criteria_results: criteriaResults,
    achieved_aspects: highCriteria.length
      ? highCriteria.map((name) => `Se evidencia un desempeño favorable en el criterio: ${name}.`)
      : ['La entrega presenta información revisable y permite una valoración inicial con base en la rúbrica.'],
    improvement_aspects: lowCriteria.length
      ? lowCriteria.map((name) => `Fortalecer el criterio: ${name}, incorporando mayor desarrollo, evidencia y relación con la consigna.`)
      : ['Mantener la relación entre conceptos, ejemplos y aplicación práctica para sostener la calidad académica.'],
    final_recommendation: words < 25
      ? 'Se recomienda ampliar la respuesta, incorporar ejemplos y responder de forma más completa a los criterios establecidos en la rúbrica.'
      : 'Se recomienda revisar la retroalimentación por criterio y fortalecer la argumentación con ejemplos concretos, relación con la consigna y evidencias académicas verificables.',
    teacher_observation: 'Resultado generado en modo demo mejorado. La nota es una sugerencia inicial y debe ser validada por el docente antes del registro oficial.',
    moodle_feedback: `Retroalimentación sugerida: obtuvo ${obtained}/${max} (${percentage}%), nivel ${calcRubricLevel(percentage, normalizedRubric)}. Revise los criterios de la rúbrica para fortalecer los aspectos por mejorar señalados.`,
    warnings: criteriaResults.map((r) => r.warning).filter(Boolean),
    rubric_snapshot: {
      rubric_name: normalizedRubric.rubric_name,
      max_score: max,
      levels: normalizedRubric.levels,
      criteria
    }
  };
}

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) throw new Error('La respuesta de IA no contiene JSON válido.');
  return JSON.parse(text.slice(start, end + 1));
}

exports.handler = async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Método no permitido' };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: 'JSON inválido' };
  }

  const { activity, rubric, submissionName, evidenceText } = payload;
  if (!activity || !rubric || !evidenceText) {
    return { statusCode: 400, body: 'Faltan datos para evaluar.' };
  }

  const normalizedRubric = normalizeRubric(rubric, activity?.maxScore);

  if (!process.env.OPENAI_API_KEY) {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(demoEvaluation(activity, normalizedRubric, submissionName || 'Trabajo general', evidenceText))
    };
  }

  const schemaInstruction = `Devuelve exclusivamente un JSON válido con esta estructura:
{
  "student_name": string,
  "activity_name": string,
  "subject": string,
  "max_score": number,
  "obtained_score": number,
  "final_grade": number,
  "percentage": number,
  "general_level": string,
  "criteria_results": [
    {
      "criterion_id": string,
      "criterion": string,
      "indicator": string,
      "level": string,
      "max_score": number,
      "score": number,
      "justification": string,
      "evidence_found": string,
      "warning": string
    }
  ],
  "achieved_aspects": [string],
  "improvement_aspects": [string],
  "final_recommendation": string,
  "teacher_observation": string,
  "moodle_feedback": string,
  "warnings": [string]
}`;

  const input = `Actúa como evaluador académico experto. Evalúa únicamente con base en la rúbrica y en la evidencia entregada.

Reglas obligatorias:
- Debes evaluar todos los criterios de la rúbrica, uno por uno.
- No marques todo como Insuficiente si la evidencia tiene desarrollo suficiente; diferencia niveles de desempeño por calidad real.
- Usa los indicadores y descriptores de cada criterio para justificar el puntaje.
- No inventes información no presente en la entrega.
- No penalices aspectos que no estén en la rúbrica.
- Si un criterio sí tiene evidencia parcial, asigna nivel Básico o Bueno según corresponda, no "no evaluable".
- Marca "no evaluable" o advertencia solo cuando no exista información suficiente para ese criterio.
- La retroalimentación debe ser académica, clara, formativa y respetuosa.

${schemaInstruction}

ACTIVIDAD:
${JSON.stringify(activity, null, 2)}

RÚBRICA NORMALIZADA:
${JSON.stringify(normalizedRubric, null, 2)}

NOMBRE DE ENTREGA:
${submissionName || 'Trabajo general'}

EVIDENCIA:
${String(evidenceText).slice(0, 24000)}`;

  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        input,
        temperature: 0.15
      })
    });

    if (!response.ok) {
      const detail = await response.text();
      return { statusCode: 502, body: `Error en OpenAI: ${detail}` };
    }

    const data = await response.json();
    const text = data.output_text || data.output?.flatMap((item) => item.content || []).map((content) => content.text || '').join('\n') || '';
    let result = normalizeEvaluationResult(extractJson(text), activity, normalizedRubric);
    if (isSuspiciousZero(result, evidenceText)) {
      result = demoEvaluation(activity, normalizedRubric, submissionName || 'Trabajo general', evidenceText);
      result.teacher_observation = 'La respuesta IA marcó todos los criterios como insuficientes pese a existir evidencia desarrollada; se aplicó el evaluador demo mejorado como respaldo. Revise y ajuste como docente.';
    }
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result)
    };
  } catch (error) {
    const fallback = demoEvaluation(activity, normalizedRubric, submissionName || 'Trabajo general', evidenceText);
    fallback.teacher_observation = `No se pudo evaluar con IA; se generó modo demo mejorado. Detalle: ${error.message}`;
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fallback)
    };
  }
};
