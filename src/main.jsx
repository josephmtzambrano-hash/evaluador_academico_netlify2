import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist/build/pdf.mjs';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import mammoth from 'mammoth/mammoth.browser';
import './styles.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const sampleRubric = {
  rubric_name: 'Rúbrica analítica para foro de discusión',
  task_reference: 'S2-Foro de Discusión: La importancia de la Aritmética Básica',
  max_score: 10,
  levels: [
    { name: 'Excelente', min_percentage: 90 },
    { name: 'Bueno', min_percentage: 75 },
    { name: 'Básico', min_percentage: 60 },
    { name: 'Insuficiente', min_percentage: 0 }
  ],
  criteria: [
    {
      id: 'c1',
      name: 'Comprensión conceptual',
      indicator: 'Explica con claridad los conceptos de aritmética básica y su relevancia educativa.',
      max_score: 2,
      descriptors: {
        Excelente: 'Integra conceptos, ejemplos y relación con la práctica docente.',
        Bueno: 'Explica los conceptos principales con relación general al aula.',
        Básico: 'Presenta definiciones simples con poca integración pedagógica.',
        Insuficiente: 'No evidencia comprensión suficiente del tema.'
      }
    },
    {
      id: 'c2',
      name: 'Argumentación y reflexión crítica',
      indicator: 'Sustenta sus ideas de manera coherente, reflexiva y fundamentada.',
      max_score: 2,
      descriptors: {
        Excelente: 'Argumenta con profundidad y conecta teoría, experiencia y contexto educativo.',
        Bueno: 'Argumenta con coherencia, aunque puede profundizar más.',
        Básico: 'Presenta opiniones generales con bajo sustento.',
        Insuficiente: 'La respuesta es superficial o poco relacionada.'
      }
    },
    {
      id: 'c3',
      name: 'Aplicación didáctica',
      indicator: 'Propone estrategias o ejemplos para enseñar aritmética básica.',
      max_score: 2,
      descriptors: {
        Excelente: 'Propone estrategias aplicables, contextualizadas y pertinentes.',
        Bueno: 'Propone estrategias adecuadas, aunque generales.',
        Básico: 'Menciona actividades sin suficiente desarrollo didáctico.',
        Insuficiente: 'No propone aplicaciones concretas.'
      }
    },
    {
      id: 'c4',
      name: 'Pertinencia de la respuesta',
      indicator: 'Responde a la consigna y mantiene relación con los subtemas trabajados.',
      max_score: 2,
      descriptors: {
        Excelente: 'Cumple la consigna y articula varios subtemas con claridad.',
        Bueno: 'Cumple la consigna con relación adecuada al tema.',
        Básico: 'Responde parcialmente la consigna.',
        Insuficiente: 'Se aleja del propósito de la actividad.'
      }
    },
    {
      id: 'c5',
      name: 'Comunicación académica',
      indicator: 'Presenta ideas claras, ordenadas y respetuosas.',
      max_score: 2,
      descriptors: {
        Excelente: 'Redacción clara, organizada y con tono académico.',
        Bueno: 'Comunica las ideas de manera comprensible.',
        Básico: 'Presenta problemas de organización o claridad.',
        Insuficiente: 'La comunicación dificulta comprender el aporte.'
      }
    }
  ],
  rules: [
    'Evaluar únicamente lo que aparece en la evidencia.',
    'No inventar información no presente en la entrega.',
    'Marcar un criterio como no evaluable si no hay información suficiente.',
    'La nota sugerida debe ser revisada y aprobada por el docente.'
  ]
};

const emptyActivity = {
  id: '',
  name: 'Foro de Discusión: La importancia de la Aritmética Básica en la práctica docente',
  subject: 'Matemática Básica',
  careerLevel: 'Docencia e Innovación Educativa',
  objective: '',
  instructions: '',
  maxScore: 10,
  evidenceType: 'Texto/Foro',
  reviewDate: new Date().toISOString().slice(0, 10),
  observations: ''
};

function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function loadStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

async function extractTextFromFile(file) {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (['txt', 'md', 'csv'].includes(ext)) return await file.text();
  if (ext === 'pdf') {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const parts = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => item.str).join('\n\n');
      if (pageText.trim()) parts.push(`--- Página ${i} ---\n${pageText}`);
    }
    return parts.join('\n\n').trim() || '[PDF sin texto extraíble. Pegue el texto manualmente.]';
  }
  if (ext === 'docx') {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value || '[Word sin texto extraíble. Pegue el texto manualmente.]';
  }
  return '[Este tipo de archivo requiere transcripción o texto pegado manualmente en esta versión Netlify.]';
}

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

async function evaluateWithFunction(activity, rubric, submissionName, evidenceText) {
  const res = await fetch('/.netlify/functions/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activity, rubric, submissionName, evidenceText })
  });
  if (!res.ok) throw new Error(await res.text());
  return await res.json();
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function addWrappedText(doc, text, x, y, width, lineHeight = 5) {
  const lines = doc.splitTextToSize(String(text || ''), width);
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function exportPdf(evaluation) {
  const doc = new jsPDF();
  let y = 14;
  const rubricCriteria = evaluation.rubric_snapshot?.criteria || [];
  doc.setFontSize(15);
  doc.text('Reporte de evaluación académica', 14, y);
  y += 10;
  doc.setFontSize(10);
  const lines = [
    `Entrega: ${evaluation.student_name || ''}`,
    `Actividad: ${evaluation.activity_name || ''}`,
    `Asignatura: ${evaluation.subject || ''}`,
    `Puntaje: ${evaluation.obtained_score}/${evaluation.max_score}`,
    `Porcentaje: ${evaluation.percentage}%`,
    `Nivel general: ${evaluation.general_level || ''}`
  ];
  lines.forEach((line) => { doc.text(line, 14, y); y += 7; });

  if (rubricCriteria.length) {
    y += 3;
    doc.setFont(undefined, 'bold');
    doc.text('Criterios de la rúbrica aplicada', 14, y);
    y += 7;
    doc.setFont(undefined, 'normal');
    rubricCriteria.forEach((c, idx) => {
      if (y > 260) { doc.addPage(); y = 14; }
      doc.setFont(undefined, 'bold');
      y = addWrappedText(doc, `${idx + 1}. ${c.name} (${c.max_score} pts)`, 14, y, 180);
      doc.setFont(undefined, 'normal');
      if (c.indicator) y = addWrappedText(doc, `Indicador: ${c.indicator}`, 18, y + 1, 176);
      const desc = c.descriptors ? Object.entries(c.descriptors).map(([level, d]) => `${level}: ${d}`).join(' | ') : '';
      if (desc) y = addWrappedText(doc, `Descriptores: ${desc}`, 18, y + 1, 176);
      y += 3;
    });
  }

  y += 2;
  if (y > 245) { doc.addPage(); y = 14; }
  doc.setFont(undefined, 'bold');
  doc.text('Evaluación por criterio', 14, y);
  y += 8;
  doc.setFont(undefined, 'normal');
  (evaluation.criteria_results || []).forEach((r, idx) => {
    if (y > 255) { doc.addPage(); y = 14; }
    doc.setFont(undefined, 'bold');
    y = addWrappedText(doc, `${idx + 1}. ${r.criterion} - ${r.score}/${r.max_score} (${r.level})`, 14, y, 180);
    doc.setFont(undefined, 'normal');
    if (r.indicator) y = addWrappedText(doc, `Indicador: ${r.indicator}`, 18, y + 1, 176);
    y = addWrappedText(doc, `Justificación: ${r.justification || ''}`, 18, y + 1, 176);
    if (r.evidence_found) y = addWrappedText(doc, `Evidencia encontrada: ${r.evidence_found}`, 18, y + 1, 176);
    if (r.warning) y = addWrappedText(doc, `Advertencia: ${r.warning}`, 18, y + 1, 176);
    y += 4;
  });

  if (y > 230) { doc.addPage(); y = 14; }
  doc.setFont(undefined, 'bold');
  doc.text('Retroalimentación formativa', 14, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  y = addWrappedText(doc, evaluation.moodle_feedback || evaluation.final_recommendation || '', 14, y, 180);
  doc.save(`evaluacion_${(evaluation.student_name || 'entrega').replaceAll(' ', '_')}.pdf`);
}

function exportExcel(evaluation) {
  const rows = (evaluation.criteria_results || []).map((r) => ({
    Criterio: r.criterion,
    Indicador: r.indicator,
    Nivel: r.level,
    Puntaje: r.score,
    Maximo: r.max_score,
    Justificacion: r.justification,
    Evidencia: r.evidence_found,
    Advertencia: r.warning
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Criterios');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ 
    Entrega: evaluation.student_name,
    Actividad: evaluation.activity_name,
    Asignatura: evaluation.subject,
    Puntaje: evaluation.obtained_score,
    Maximo: evaluation.max_score,
    Porcentaje: evaluation.percentage,
    Nivel: evaluation.general_level
  }]), 'Resumen');
  XLSX.writeFile(wb, `evaluacion_${(evaluation.student_name || 'entrega').replaceAll(' ', '_')}.xlsx`);
}


function normalizeText(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function average(numbers) {
  if (!numbers.length) return 0;
  return Number((numbers.reduce((a, b) => a + Number(b || 0), 0) / numbers.length).toFixed(2));
}

function classifyTrend(scores) {
  if (scores.length < 2) return 'Aún no hay suficientes datos para establecer una tendencia.';
  const first = average(scores.slice(0, Math.ceil(scores.length / 2)));
  const second = average(scores.slice(Math.ceil(scores.length / 2)));
  if (second > first + 0.4) return 'Tendencia ascendente: las últimas revisiones muestran una mejora del promedio.';
  if (second < first - 0.4) return 'Tendencia descendente: las últimas revisiones muestran una reducción del promedio.';
  return 'Tendencia estable: las calificaciones se mantienen relativamente constantes.';
}

function getActivityEvaluations(evaluations, activity) {
  if (!activity) return [];
  const actName = normalizeText(activity.name);
  return evaluations.filter((e) => normalizeText(e.result?.activity_name) === actName);
}

function buildActivityStats(evaluations, activity) {
  const filtered = getActivityEvaluations(evaluations, activity);
  const scores = filtered.map((e) => Number(e.result?.obtained_score || 0));
  const percentages = filtered.map((e) => Number(e.result?.percentage || 0));
  const levels = filtered.reduce((acc, e) => {
    const level = e.result?.general_level || 'Sin nivel';
    acc[level] = (acc[level] || 0) + 1;
    return acc;
  }, {});
  const criteriaMap = {};
  filtered.forEach((e) => {
    (e.result?.criteria_results || []).forEach((r) => {
      const key = r.criterion || r.criterion_id || 'Criterio sin nombre';
      if (!criteriaMap[key]) criteriaMap[key] = { criterion: key, total: 0, max: 0, count: 0, levels: {} };
      criteriaMap[key].total += Number(r.score || 0);
      criteriaMap[key].max += Number(r.max_score || 0);
      criteriaMap[key].count += 1;
      criteriaMap[key].levels[r.level || 'Sin nivel'] = (criteriaMap[key].levels[r.level || 'Sin nivel'] || 0) + 1;
    });
  });
  const criteriaStats = Object.values(criteriaMap).map((c) => ({
    criterio: c.criterion,
    promedio: Number((c.total / Math.max(c.count, 1)).toFixed(2)),
    maximo_promedio: Number((c.max / Math.max(c.count, 1)).toFixed(2)),
    cumplimiento: c.max ? Number(((c.total / c.max) * 100).toFixed(2)) : 0,
    nivel_mas_frecuente: Object.entries(c.levels).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Sin datos'
  })).sort((a, b) => b.cumplimiento - a.cumplimiento);

  const achieved = filtered.flatMap((e) => e.result?.achieved_aspects || []);
  const improvements = filtered.flatMap((e) => e.result?.improvement_aspects || []);
  const recommendations = filtered.map((e) => e.result?.final_recommendation).filter(Boolean);
  const warnings = filtered.flatMap((e) => e.result?.warnings || []).filter(Boolean);
  const feedbackText = filtered.map((e) => e.result?.moodle_feedback || '').join(' ').toLowerCase();

  const commonImprovement = improvements.length ? improvements.slice(0, 5) : ['Revisar retroalimentaciones individuales para identificar patrones de mejora.'];
  const commonStrengths = achieved.length ? achieved.slice(0, 5) : ['Existen evidencias revisables asociadas a la actividad.'];
  const lowCriteria = criteriaStats.filter((c) => c.cumplimiento < 70);

  const interpretation = filtered.length === 0
    ? 'Todavía no existen revisiones para esta actividad. Primero evalúe evidencias individuales o masivas.'
    : `Se analizaron ${filtered.length} revisiones de la actividad. El promedio general es ${average(scores)} sobre ${activity.maxScore || filtered[0]?.result?.max_score || 10}, con un cumplimiento promedio de ${average(percentages)}%. ${classifyTrend(scores)} ${lowCriteria.length ? `Se recomienda reforzar los criterios con menor desempeño: ${lowCriteria.map((c) => c.criterio).join(', ')}.` : 'No se observan criterios críticos por debajo del 70% de cumplimiento.'}`;

  return {
    activity_name: activity?.name || '',
    subject: activity?.subject || '',
    total_reviews: filtered.length,
    average_score: average(scores),
    min_score: scores.length ? Math.min(...scores) : 0,
    max_score: scores.length ? Math.max(...scores) : 0,
    average_percentage: average(percentages),
    level_distribution: levels,
    trend: classifyTrend(scores),
    criteria_stats: criteriaStats,
    top_criteria: criteriaStats.slice(0, 3),
    low_criteria: criteriaStats.slice(-3).reverse(),
    recurring_strengths: commonStrengths,
    recurring_improvements: commonImprovement,
    frequent_recommendations: recommendations.slice(0, 5),
    warnings,
    interpretation,
    feedback_density: {
      total_feedback_words: feedbackText.split(/\s+/).filter(Boolean).length,
      mentions_argumentacion: (feedbackText.match(/argument/g) || []).length,
      mentions_ejemplos: (feedbackText.match(/ejempl/g) || []).length,
      mentions_conceptos: (feedbackText.match(/concept/g) || []).length
    }
  };
}

function drawPdfBarChart(doc, title, rows, x, y, width = 170, height = 48, suffix = '') {
  if (!rows.length) return y;
  doc.setFont(undefined, 'bold');
  doc.text(title, x, y);
  y += 6;
  const max = Math.max(1, ...rows.map((r) => Number(r.value || 0)));
  const gap = 3;
  const barW = Math.max(8, (width - gap * (rows.length - 1)) / rows.length);
  rows.forEach((r, index) => {
    const value = Number(r.value || 0);
    const barH = Math.max(2, (value / max) * height);
    const bx = x + index * (barW + gap);
    const by = y + height - barH;
    doc.setFillColor(219, 231, 243);
    doc.rect(bx, y, barW, height, 'F');
    doc.setFillColor(88, 116, 140);
    doc.rect(bx, by, barW, barH, 'F');
    doc.setFontSize(7);
    doc.setFont(undefined, 'bold');
    doc.text(`${value}${suffix}`, bx, by - 1);
    doc.setFont(undefined, 'normal');
    const label = String(r.label || '').slice(0, 14);
    doc.text(label, bx, y + height + 5, { angle: 25 });
  });
  doc.setFontSize(10);
  return y + height + 20;
}

function exportStatsPdf(stats) {
  const doc = new jsPDF();
  let y = 14;
  doc.setFontSize(15);
  doc.text('Reporte estadístico por actividad', 14, y);
  y += 10;
  doc.setFontSize(10);
  [
    `Actividad: ${stats.activity_name}`,
    `Asignatura: ${stats.subject}`,
    `Trabajos revisados: ${stats.total_reviews}`,
    `Promedio: ${stats.average_score}`,
    `Mínimo: ${stats.min_score}`,
    `Máximo: ${stats.max_score}`,
    `Cumplimiento promedio: ${stats.average_percentage}%`,
    `Tendencia: ${stats.trend}`
  ].forEach((line) => { doc.text(doc.splitTextToSize(line, 180), 14, y); y += 7; });
  y += 4;

  const levelRows = Object.entries(stats.level_distribution || {}).map(([label, value]) => ({ label, value }));
  if (levelRows.length) y = drawPdfBarChart(doc, 'Gráfica de barras: distribución por nivel', levelRows, 14, y, 160, 42, '');
  if (y > 220) { doc.addPage(); y = 14; }
  const criteriaRows = (stats.criteria_stats || []).map((c) => ({ label: c.criterio, value: c.cumplimiento }));
  if (criteriaRows.length) y = drawPdfBarChart(doc, 'Gráfica de barras: cumplimiento por criterio (%)', criteriaRows, 14, y, 170, 48, '%');

  if (y > 230) { doc.addPage(); y = 14; }
  doc.setFont(undefined, 'bold');
  doc.text('Interpretación docente', 14, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  const interp = doc.splitTextToSize(stats.interpretation || '', 180);
  doc.text(interp, 14, y);
  y += interp.length * 5 + 6;
  doc.setFont(undefined, 'bold');
  doc.text('Criterios analizados', 14, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  (stats.criteria_stats || []).forEach((c) => {
    if (y > 265) { doc.addPage(); y = 14; }
    doc.text(`${c.criterio}: ${c.cumplimiento}% de cumplimiento promedio (${c.promedio}/${c.maximo_promedio})`, 14, y);
    y += 6;
  });
  doc.save(`estadisticas_${(stats.activity_name || 'actividad').replaceAll(' ', '_')}.pdf`);
}

function exportStatsExcel(stats) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{
    Actividad: stats.activity_name,
    Asignatura: stats.subject,
    Revisiones: stats.total_reviews,
    Promedio: stats.average_score,
    Minimo: stats.min_score,
    Maximo: stats.max_score,
    CumplimientoPromedio: stats.average_percentage,
    Tendencia: stats.trend,
    Interpretacion: stats.interpretation
  }]), 'Resumen');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stats.criteria_stats || []), 'Criterios');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(Object.entries(stats.level_distribution || {}).map(([Nivel, Cantidad]) => ({ Nivel, Cantidad }))), 'Niveles');
  XLSX.writeFile(wb, `estadisticas_${(stats.activity_name || 'actividad').replaceAll(' ', '_')}.xlsx`);
}

function Bar({ label, value, max = 100 }) {
  const pct = Math.max(0, Math.min(100, max ? (Number(value || 0) / max) * 100 : 0));
  return <div className="barRow"><span>{label}</span><div className="barTrack"><div className="barFill" style={{ width: `${pct}%` }} /></div><strong>{value}</strong></div>;
}

function BarChart({ title, data, labelKey = 'label', valueKey = 'value', suffix = '', maxValue }) {
  const max = Math.max(1, Number(maxValue || 0), ...data.map((item) => Number(item[valueKey] || 0)));
  return (
    <div className="chartCard">
      {title && <h3>{title}</h3>}
      <div className="barChart">
        {data.map((item, index) => {
          const value = Number(item[valueKey] || 0);
          const height = Math.max(6, (value / max) * 150);
          return (
            <div className="barCol" key={`${item[labelKey]}_${index}`}>
              <strong>{value}{suffix}</strong>
              <div className="barColumnTrack"><div className="barColumnFill" style={{ height: `${height}px` }} /></div>
              <span title={item[labelKey]}>{item[labelKey]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function App() {
  const [tab, setTab] = useState('actividad');
  const [activities, setActivities] = useState(() => loadStore('ea_activities', []));
  const [rubrics, setRubrics] = useState(() => loadStore('ea_rubrics', []));
  const [evaluations, setEvaluations] = useState(() => loadStore('ea_evaluations', []));
  const [activityForm, setActivityForm] = useState(emptyActivity);
  const [rubricText, setRubricText] = useState(JSON.stringify(sampleRubric, null, 2));
  const [rubricName, setRubricName] = useState('Rúbrica analítica para foro de discusión');
  const [rubricTask, setRubricTask] = useState(sampleRubric.task_reference);
  const [selectedActivity, setSelectedActivity] = useState('');
  const [selectedRubric, setSelectedRubric] = useState('');
  const [submissionName, setSubmissionName] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [fileText, setFileText] = useState('');
  const [busy, setBusy] = useState(false);
  const [useDemo, setUseDemo] = useState(false);
  const [reviewMode, setReviewMode] = useState('individual');
  const [batchFiles, setBatchFiles] = useState([]);
  const [batchPrefix, setBatchPrefix] = useState('Revisión general');
  const [batchCommonText, setBatchCommonText] = useState('');
  const [batchSummary, setBatchSummary] = useState([]);
  const [selectedEval, setSelectedEval] = useState('');

  const currentEval = useMemo(() => evaluations.find((e) => e.id === selectedEval) || evaluations[0], [evaluations, selectedEval]);

  function persistActivities(next) { setActivities(next); saveStore('ea_activities', next); }
  function persistRubrics(next) { setRubrics(next); saveStore('ea_rubrics', next); }
  function persistEvaluations(next) { setEvaluations(next); saveStore('ea_evaluations', next); }

  function saveActivity() {
    const item = { ...activityForm, id: uid('act'), createdAt: new Date().toISOString() };
    persistActivities([item, ...activities]);
    setSelectedActivity(item.id);
    setTab('rubricas');
  }

  function saveRubric() {
    try {
      const parsed = normalizeRubric(JSON.parse(rubricText), activityForm.maxScore);
      parsed.teacher_rubric_name = rubricName;
      parsed.task_reference = rubricTask;
      const item = { id: uid('rub'), name: rubricName, taskReference: rubricTask, rubric: parsed, createdAt: new Date().toISOString() };
      persistRubrics([item, ...rubrics]);
      setSelectedRubric(item.id);
      setRubricText(JSON.stringify(parsed, null, 2));
      alert('Rúbrica guardada y estandarizada correctamente.');
    } catch (err) {
      alert(`La rúbrica no es un JSON válido: ${err.message}`);
    }
  }

  async function onFile(file) {
    if (!file) return;
    setBusy(true);
    try {
      const text = await extractTextFromFile(file);
      setFileText(text);
      if (!submissionName) setSubmissionName(file.name.replace(/\.[^/.]+$/, '').replaceAll('_', ' '));
    } catch (err) {
      setFileText(`[No se pudo extraer el texto: ${err.message}]`);
    } finally {
      setBusy(false);
    }
  }

  async function evaluateSubmission(activity, rubricItem, name, evidenceText) {
    const normalizedRubric = normalizeRubric(rubricItem.rubric, activity?.maxScore);
    try {
      let result = useDemo
        ? demoEvaluation(activity, normalizedRubric, name, evidenceText)
        : await evaluateWithFunction(activity, normalizedRubric, name, evidenceText);
      result = normalizeEvaluationResult(result, activity, normalizedRubric);
      if (isSuspiciousZero(result, evidenceText)) {
        const fallback = demoEvaluation(activity, normalizedRubric, name, evidenceText);
        return {
          result: {
            ...fallback,
            teacher_observation: 'La respuesta inicial marcó todos los criterios como insuficientes pese a existir evidencia desarrollada; se aplicó el evaluador demo mejorado para evitar una calificación automática injustificada. Revise y ajuste como docente.'
          },
          usedFallback: true
        };
      }
      return { result, usedFallback: false };
    } catch (err) {
      const result = demoEvaluation(activity, normalizedRubric, name, evidenceText);
      return {
        result: {
          ...result,
          teacher_observation: `No se pudo conectar con la función IA; se generó modo demo mejorado. Detalle: ${err.message}`
        },
        usedFallback: true
      };
    }
  }

  async function runEvaluation() {
    const activity = activities.find((a) => a.id === selectedActivity);
    const rubricItem = rubrics.find((r) => r.id === selectedRubric);
    const evidenceText = [pastedText, fileText].filter(Boolean).join('\n\n');
    if (!activity || !rubricItem) return alert('Seleccione actividad y rúbrica.');
    if (!evidenceText.trim()) return alert('Suba un archivo o pegue la evidencia.');
    setBusy(true);
    try {
      const name = submissionName || 'Trabajo general';
      const { result } = await evaluateSubmission(activity, rubricItem, name, evidenceText);
      const item = { id: uid('eval'), result, createdAt: new Date().toISOString(), status: 'sugerida' };
      persistEvaluations([item, ...evaluations]);
      setSelectedEval(item.id);
      setTab('revisiones');
    } finally {
      setBusy(false);
    }
  }

  function onBatchFiles(files) {
    const selected = Array.from(files || []);
    setBatchFiles(selected);
    setBatchSummary(selected.map((file, index) => ({
      archivo: file.name,
      estado: 'Pendiente',
      entrega: `${batchPrefix || 'Lote'} - ${file.name.replace(/\.[^/.]+$/, '').replaceAll('_', ' ')}`,
      puntaje: '',
      porcentaje: ''
    })));
  }

  async function runBatchEvaluation() {
    const activity = activities.find((a) => a.id === selectedActivity);
    const rubricItem = rubrics.find((r) => r.id === selectedRubric);
    if (!activity || !rubricItem) return alert('Seleccione actividad y rúbrica.');
    if (!batchFiles.length && !batchCommonText.trim()) return alert('Suba varios archivos o pegue un texto común para el lote.');
    if (!batchFiles.length) return alert('Para evaluación masiva debe seleccionar al menos un archivo.');

    setBusy(true);
    const createdItems = [];
    const summary = [];
    try {
      for (let index = 0; index < batchFiles.length; index += 1) {
        const file = batchFiles[index];
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replaceAll('_', ' ').replaceAll('-', ' ').trim();
        const deliveryName = `${batchPrefix || 'Lote'} - ${cleanName}`.replace(/^\s*-\s*/, '').trim();
        setBatchSummary((prev) => prev.map((row, i) => i === index ? { ...row, estado: 'Extrayendo texto...' } : row));
        let extracted = '';
        try {
          extracted = await extractTextFromFile(file);
        } catch (err) {
          extracted = `[No se pudo extraer el texto de ${file.name}: ${err.message}]`;
        }
        const evidenceText = [batchCommonText, extracted].filter(Boolean).join('\n\n');
        if (!evidenceText.trim()) {
          summary.push({ archivo: file.name, entrega: deliveryName, estado: 'Sin evidencia', puntaje: '', porcentaje: '' });
          continue;
        }
        setBatchSummary((prev) => prev.map((row, i) => i === index ? { ...row, estado: 'Evaluando...' } : row));
        const { result } = await evaluateSubmission(activity, rubricItem, deliveryName, evidenceText);
        const item = { id: uid('eval'), result, createdAt: new Date().toISOString(), status: 'sugerida' };
        createdItems.push(item);
        summary.push({
          archivo: file.name,
          entrega: deliveryName,
          estado: 'Evaluado',
          puntaje: `${result.obtained_score}/${result.max_score}`,
          porcentaje: `${result.percentage}%`
        });
        setBatchSummary([...summary, ...batchFiles.slice(index + 1).map((pending) => ({
          archivo: pending.name,
          entrega: `${batchPrefix || 'Lote'} - ${pending.name.replace(/\.[^/.]+$/, '').replaceAll('_', ' ')}`,
          estado: 'Pendiente',
          puntaje: '',
          porcentaje: ''
        }))]);
      }
      if (createdItems.length) {
        persistEvaluations([...createdItems, ...evaluations]);
        setSelectedEval(createdItems[0].id);
      }
      setBatchSummary(summary);
      alert(`Proceso finalizado. Evaluaciones generadas: ${createdItems.length}.`);
    } finally {
      setBusy(false);
    }
  }


  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brandIcon">✓</span>
          <div>
            <strong>Evaluador Académico</strong>
            <small>Rúbricas · Evidencias · IA</small>
          </div>
        </div>
        <button className={tab === 'actividad' ? 'active' : ''} onClick={() => setTab('actividad')}>1. Registrar actividad</button>
        <button className={tab === 'rubricas' ? 'active' : ''} onClick={() => setTab('rubricas')}>2. Banco de rúbricas</button>
        <button className={tab === 'evaluar' ? 'active' : ''} onClick={() => setTab('evaluar')}>3. Evaluar evidencias</button>
        <button className={tab === 'revisiones' ? 'active' : ''} onClick={() => setTab('revisiones')}>4. Revisiones y exportación</button>
        <button className={tab === 'estadisticas' ? 'active' : ''} onClick={() => setTab('estadisticas')}>5. Estadísticas por actividad</button>
        <button className={tab === 'modelos' ? 'active' : ''} onClick={() => setTab('modelos')}>6. Modelos y decisiones</button>
      </aside>

      <main className="content">
        <section className="hero">
          <div className="heroText">
            <span className="pill">Evaluación académica asistida</span>
            <h1>Evaluador Académico con IA</h1>
            <p>Aplicación web para apoyar la revisión inicial de tareas, foros, documentos y evidencias académicas con base en una rúbrica analítica. La decisión final siempre corresponde al docente.</p>
          </div>
          <img src="/academic_evaluation_hero.png" alt="Ilustración académica de evaluación" />
        </section>

        {tab === 'actividad' && (
          <section className="card">
            <h2>Registro de la actividad</h2>
            <div className="grid2">
              <Field label="Nombre de la actividad"><input value={activityForm.name} onChange={(e) => setActivityForm({ ...activityForm, name: e.target.value })} /></Field>
              <Field label="Asignatura"><input value={activityForm.subject} onChange={(e) => setActivityForm({ ...activityForm, subject: e.target.value })} /></Field>
              <Field label="Carrera o nivel"><input value={activityForm.careerLevel} onChange={(e) => setActivityForm({ ...activityForm, careerLevel: e.target.value })} /></Field>
              <Field label="Puntaje máximo"><input type="number" value={activityForm.maxScore} onChange={(e) => setActivityForm({ ...activityForm, maxScore: Number(e.target.value) })} /></Field>
              <Field label="Tipo de evidencia"><select value={activityForm.evidenceType} onChange={(e) => setActivityForm({ ...activityForm, evidenceType: e.target.value })}><option>Texto/Foro</option><option>PDF</option><option>Word</option><option>Video/Transcripción</option><option>Mixto</option></select></Field>
              <Field label="Fecha de revisión"><input type="date" value={activityForm.reviewDate} onChange={(e) => setActivityForm({ ...activityForm, reviewDate: e.target.value })} /></Field>
            </div>
            <Field label="Objetivo de la actividad"><textarea value={activityForm.objective} onChange={(e) => setActivityForm({ ...activityForm, objective: e.target.value })} /></Field>
            <Field label="Instrucciones dadas al estudiante"><textarea value={activityForm.instructions} onChange={(e) => setActivityForm({ ...activityForm, instructions: e.target.value })} /></Field>
            <Field label="Observaciones generales"><textarea value={activityForm.observations} onChange={(e) => setActivityForm({ ...activityForm, observations: e.target.value })} /></Field>
            <button className="primary" onClick={saveActivity}>Guardar actividad</button>
            <h3>Actividades registradas</h3>
            <div className="list">{activities.map((a) => <div key={a.id} className="listItem"><strong>{a.name}</strong><span>{a.subject} · {a.maxScore} puntos</span></div>)}</div>
          </section>
        )}

        {tab === 'rubricas' && (
          <section className="card">
            <h2>Banco de rúbricas</h2>
            <div className="grid2">
              <Field label="Nombre de la rúbrica"><input value={rubricName} onChange={(e) => setRubricName(e.target.value)} /></Field>
              <Field label="Tarea a la que se refiere"><input value={rubricTask} onChange={(e) => setRubricTask(e.target.value)} /></Field>
            </div>
            <Field label="Rúbrica en formato JSON"><textarea className="codeArea" value={rubricText} onChange={(e) => setRubricText(e.target.value)} /></Field>
            <div className="actions"><button className="primary" onClick={saveRubric}>Validar y guardar rúbrica</button><button onClick={() => setRubricText(JSON.stringify(sampleRubric, null, 2))}>Cargar ejemplo</button></div>
            <h3>Rúbricas guardadas</h3>
            <div className="list">{rubrics.map((r) => <div key={r.id} className="listItem"><strong>{r.name}</strong><span>{r.taskReference}</span><button className="danger" onClick={() => persistRubrics(rubrics.filter((x) => x.id !== r.id))}>Eliminar</button></div>)}</div>
          </section>
        )}

        {tab === 'evaluar' && (
          <section className="card">
            <h2>Evaluar evidencias</h2>
            <div className="notice">En Netlify, PDF, DOCX y TXT se procesan en el navegador. Audio/video requiere pegar la transcripción manual o conectar un backend adicional. La carga masiva genera una revisión independiente por cada archivo.</div>
            <div className="grid2">
              <Field label="Actividad"><select value={selectedActivity} onChange={(e) => setSelectedActivity(e.target.value)}><option value="">Seleccione...</option>{activities.map((a) => <option value={a.id} key={a.id}>{a.name}</option>)}</select></Field>
              <Field label="Rúbrica"><select value={selectedRubric} onChange={(e) => setSelectedRubric(e.target.value)}><option value="">Seleccione...</option>{rubrics.map((r) => <option value={r.id} key={r.id}>{r.name}</option>)}</select></Field>
            </div>

            <div className="modeSwitch">
              <button type="button" className={reviewMode === 'individual' ? 'active' : ''} onClick={() => setReviewMode('individual')}>Una sola entrega</button>
              <button type="button" className={reviewMode === 'batch' ? 'active' : ''} onClick={() => setReviewMode('batch')}>Carga masiva de trabajos</button>
            </div>

            {reviewMode === 'individual' ? <>
              <Field label="Nombre de entrega, estudiante o grupo"><input value={submissionName} onChange={(e) => setSubmissionName(e.target.value)} /></Field>
              <Field label="Subir evidencia PDF, DOCX o TXT"><input type="file" accept=".pdf,.docx,.txt,.md,.csv" onChange={(e) => onFile(e.target.files?.[0])} /></Field>
              <Field label="Texto de foro, respuesta Moodle/EVA, enlace o transcripción"><textarea value={pastedText} onChange={(e) => setPastedText(e.target.value)} /></Field>
              <Field label="Texto extraído del archivo"><textarea value={fileText} onChange={(e) => setFileText(e.target.value)} /></Field>
              <label className="check"><input type="checkbox" checked={useDemo} onChange={(e) => setUseDemo(e.target.checked)} /> Usar modo demo sin IA</label>
              <button className="primary" disabled={busy} onClick={runEvaluation}>{busy ? 'Procesando...' : 'Generar evaluación'}</button>
            </> : <>
              <div className="batchPanel">
                <div className="grid2">
                  <Field label="Prefijo para identificar el lote"><input value={batchPrefix} onChange={(e) => setBatchPrefix(e.target.value)} placeholder="Ejemplo: S2 Foro" /></Field>
                  <Field label="Subir varios trabajos PDF, DOCX o TXT"><input type="file" multiple accept=".pdf,.docx,.txt,.md,.csv" onChange={(e) => onBatchFiles(e.target.files)} /></Field>
                </div>
                <Field label="Texto común opcional para todas las entregas"><textarea value={batchCommonText} onChange={(e) => setBatchCommonText(e.target.value)} placeholder="Aquí puede pegar instrucciones, contexto común, o una observación que quiera añadir a todos los trabajos." /></Field>
                <label className="check"><input type="checkbox" checked={useDemo} onChange={(e) => setUseDemo(e.target.checked)} /> Usar modo demo sin IA</label>
                <div className="actions">
                  <button className="primary" disabled={busy} onClick={runBatchEvaluation}>{busy ? 'Procesando lote...' : `Evaluar lote (${batchFiles.length})`}</button>
                  <button type="button" onClick={() => { setBatchFiles([]); setBatchSummary([]); }}>Limpiar lote</button>
                </div>
                {batchFiles.length > 0 && <p className="smallNote">Archivos seleccionados: {batchFiles.length}. Cada archivo se evaluará con la misma actividad y la misma rúbrica.</p>}
                {batchSummary.length > 0 && <div className="tableWrap compact"><table><thead><tr><th>Archivo</th><th>Entrega</th><th>Estado</th><th>Puntaje</th><th>Porcentaje</th></tr></thead><tbody>{batchSummary.map((row, i) => <tr key={`${row.archivo}_${i}`}><td>{row.archivo}</td><td>{row.entrega}</td><td>{row.estado}</td><td>{row.puntaje}</td><td>{row.porcentaje}</td></tr>)}</tbody></table></div>}
              </div>
            </>}
          </section>
        )}

        {tab === 'revisiones' && (
          <section className="card">
            <h2>Revisiones y exportación</h2>
            {evaluations.length === 0 ? <p>No existen evaluaciones guardadas.</p> : <>
              <Field label="Seleccione evaluación"><select value={currentEval?.id || ''} onChange={(e) => setSelectedEval(e.target.value)}>{evaluations.map((e) => <option key={e.id} value={e.id}>{e.result.student_name} · {e.result.activity_name}</option>)}</select></Field>
              {currentEval && <EvaluationView evaluation={currentEval.result} onUpdate={(next) => persistEvaluations(evaluations.map((ev) => ev.id === currentEval.id ? { ...ev, result: next, status: 'ajustada' } : ev))} onDelete={() => persistEvaluations(evaluations.filter((ev) => ev.id !== currentEval.id))} />}
            </>}
          </section>
        )}

        {tab === 'estadisticas' && (
          <section className="card">
            <h2>Estadísticas por actividad</h2>
            <div className="notice">Este módulo recopila las evaluaciones guardadas y genera una lectura docente sobre tendencia de calificaciones, criterios fuertes, criterios débiles y retroalimentación recurrente.</div>
            <ActivityStats activities={activities} evaluations={evaluations} />
          </section>
        )}

        {tab === 'modelos' && (
          <section className="card">
            <h2>Modelos JSON</h2>
            <h3>Rúbrica</h3><pre>{JSON.stringify(sampleRubric, null, 2)}</pre>
            <h3>Prompt interno</h3><pre>{`Actúa como evaluador académico. Evalúa únicamente con base en la rúbrica y en la evidencia entregada. No inventes información. Marca criterios como no evaluables si falta evidencia. Devuelve un JSON con puntaje por criterio, justificación, evidencia, aspectos logrados, mejoras y retroalimentación para Moodle/EVA.`}</pre>
            <h3>Roadmap de decisiones</h3><pre>{`Fase actual: evaluación individual y masiva de PDF, DOCX, TXT y texto pegado.\nNueva mejora: estadísticas por actividad para analizar tendencias, criterios bajos, fortalezas y retroalimentación recurrente.\nSiguiente fase: lector automático de video/audio mediante backend especializado para transcripción y evaluación con rúbrica.\nDecisión técnica: Netlify se mantiene como frontend; para video/audio pesado se recomienda backend adicional en Render/Railway o almacenamiento externo.`}</pre>
          </section>
        )}
      </main>
    </div>
  );
}


function ActivityStats({ activities, evaluations }) {
  const [selected, setSelected] = useState(activities[0]?.id || '');
  const activity = activities.find((a) => a.id === selected) || activities[0];
  const stats = useMemo(() => buildActivityStats(evaluations, activity), [evaluations, activity]);

  if (!activities.length) {
    return <p>No existen actividades registradas. Primero registre una actividad y genere evaluaciones.</p>;
  }

  const levelRows = Object.entries(stats.level_distribution || {});
  const scoreMax = Math.max(1, ...stats.criteria_stats.map((c) => c.cumplimiento || 0));

  return <div>
    <Field label="Seleccione la actividad a analizar">
      <select value={activity?.id || ''} onChange={(e) => setSelected(e.target.value)}>
        {activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </Field>

    {stats.total_reviews === 0 ? <p>No existen evaluaciones guardadas para esta actividad.</p> : <>
      <div className="metrics">
        <div><strong>{stats.total_reviews}</strong><span>Trabajos revisados</span></div>
        <div><strong>{stats.average_score}</strong><span>Promedio</span></div>
        <div><strong>{stats.min_score}</strong><span>Nota mínima</span></div>
        <div><strong>{stats.max_score}</strong><span>Nota máxima</span></div>
        <div><strong>{stats.average_percentage}%</strong><span>Cumplimiento promedio</span></div>
      </div>

      <div className="analyticsGrid">
        <div className="analyticsBox">
          <h3>Tendencia de calificación</h3>
          <p>{stats.trend}</p>
          <h3>Interpretación docente</h3>
          <p>{stats.interpretation}</p>
        </div>
        <div className="analyticsBox">
          {levelRows.length ? <BarChart title="Gráfica de barras: distribución por nivel" data={levelRows.map(([label, value]) => ({ label, value }))} maxValue={stats.total_reviews} /> : <p>Sin datos de niveles.</p>}
        </div>
      </div>

      <BarChart
        title="Gráfica de barras: cumplimiento promedio por criterio (%)"
        data={stats.criteria_stats.map((c) => ({ label: `${c.criterio} (${c.nivel_mas_frecuente})`, value: c.cumplimiento }))}
        valueKey="value"
        labelKey="label"
        suffix="%"
        maxValue={100}
      />
      <div className="criteriaBars">
        {stats.criteria_stats.map((c) => <Bar key={c.criterio} label={`${c.criterio} (${c.nivel_mas_frecuente})`} value={c.cumplimiento} max={100} />)}
      </div>

      <div className="analyticsGrid">
        <div className="analyticsBox">
          <h3>Criterios con mayor logro</h3>
          <ul>{stats.top_criteria.map((c) => <li key={c.criterio}><strong>{c.criterio}</strong>: {c.cumplimiento}%</li>)}</ul>
        </div>
        <div className="analyticsBox">
          <h3>Criterios que requieren refuerzo</h3>
          <ul>{stats.low_criteria.map((c) => <li key={c.criterio}><strong>{c.criterio}</strong>: {c.cumplimiento}%</li>)}</ul>
        </div>
      </div>

      <div className="analyticsGrid">
        <div className="analyticsBox">
          <h3>Fortalezas recurrentes</h3>
          <ul>{stats.recurring_strengths.map((item, i) => <li key={i}>{item}</li>)}</ul>
        </div>
        <div className="analyticsBox">
          <h3>Aspectos por mejorar recurrentes</h3>
          <ul>{stats.recurring_improvements.map((item, i) => <li key={i}>{item}</li>)}</ul>
        </div>
      </div>

      <h3>Tabla de criterios</h3>
      <div className="tableWrap compact"><table><thead><tr><th>Criterio</th><th>Promedio</th><th>Máximo promedio</th><th>Cumplimiento</th><th>Nivel frecuente</th></tr></thead><tbody>{stats.criteria_stats.map((c) => <tr key={c.criterio}><td>{c.criterio}</td><td>{c.promedio}</td><td>{c.maximo_promedio}</td><td>{c.cumplimiento}%</td><td>{c.nivel_mas_frecuente}</td></tr>)}</tbody></table></div>

      <div className="actions">
        <button className="primary" onClick={() => exportStatsPdf(stats)}>Exportar estadísticas PDF</button>
        <button onClick={() => exportStatsExcel(stats)}>Exportar estadísticas Excel</button>
        <button onClick={() => downloadJson('estadisticas_actividad.json', stats)}>Descargar JSON estadístico</button>
      </div>
    </>}
  </div>;
}

function EvaluationView({ evaluation, onUpdate, onDelete }) {
  const [editText, setEditText] = useState(JSON.stringify(evaluation, null, 2));
  const rows = evaluation.criteria_results || [];
  function saveEdit() {
    try { onUpdate(JSON.parse(editText)); alert('Evaluación ajustada.'); }
    catch (err) { alert(`JSON inválido: ${err.message}`); }
  }
  return <div>
    <div className="metrics">
      <div><strong>{evaluation.obtained_score}</strong><span>Puntaje obtenido</span></div>
      <div><strong>{evaluation.max_score}</strong><span>Puntaje máximo</span></div>
      <div><strong>{evaluation.percentage}%</strong><span>Cumplimiento</span></div>
      <div><strong>{evaluation.general_level}</strong><span>Nivel general</span></div>
    </div>
    <div className="tableWrap"><table><thead><tr><th>Criterio</th><th>Nivel</th><th>Puntaje</th><th>Justificación</th><th>Evidencia</th></tr></thead><tbody>{rows.map((r, i) => <tr key={i}><td>{r.criterion}</td><td>{r.level}</td><td>{r.score}/{r.max_score}</td><td>{r.justification}</td><td>{r.evidence_found}</td></tr>)}</tbody></table></div>
    <div className="feedback"><h3>Retroalimentación Moodle/EVA</h3><textarea value={evaluation.moodle_feedback || ''} readOnly /></div>
    <Field label="Editar JSON final"><textarea className="codeArea" value={editText} onChange={(e) => setEditText(e.target.value)} /></Field>
    <div className="actions">
      <button className="primary" onClick={saveEdit}>Guardar ajuste docente</button>
      <button onClick={() => exportPdf(evaluation)}>Exportar PDF</button>
      <button onClick={() => exportExcel(evaluation)}>Exportar Excel</button>
      <button onClick={() => downloadJson('evaluacion.json', evaluation)}>Descargar JSON</button>
      <button className="danger" onClick={onDelete}>Eliminar revisión</button>
    </div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
