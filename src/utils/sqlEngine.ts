import { SavedQuery, StudentRecord, SUBJECT_KEYS, SUBJECT_LABELS } from '../types/student';

export interface SqlResult {
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  rowCount: number;
  executionMs: number;
  error?: string;
}

export const PRESET_SQL_QUERIES: SavedQuery[] = [
  {
    id: 'preset-year',
    name: '1st to 4th Year Progression',
    description: 'Average marks, attendance, study effort, and EM & RF score across engineering years.',
    isPreset: true,
    sql: `-- Cohort outcomes from 1st Year to 4th Year
SELECT
  year,
  COUNT(*) AS student_count,
  ROUND(AVG(average_score), 1) AS avg_score,
  ROUND(AVG(attendance_pct), 1) AS avg_attendance,
  ROUND(AVG(study_hours_weekly), 1) AS avg_study_hrs,
  ROUND(AVG(electromagnetics), 1) AS avg_em_rf
FROM students
GROUP BY year
ORDER BY year ASC;`,
  },
  {
    id: 'preset-odd-even',
    name: 'Odd vs. Even Semester Summary',
    description: 'Compare academic outcomes, attendance, and study hours between Odd and Even semesters.',
    isPreset: true,
    sql: `-- Compare Odd (Sem 1,3,5,7) vs. Even (Sem 2,4,6,8) semesters
SELECT
  year,
  semester_type,
  semester,
  COUNT(*) AS students,
  ROUND(AVG(average_score), 1) AS avg_score,
  ROUND(AVG(attendance_pct), 1) AS avg_attendance
FROM students
GROUP BY year, semester_type, semester
ORDER BY semester ASC;`,
  },
  {
    id: 'preset-at-risk',
    name: 'High-Priority At-Risk Cohort',
    description: 'Top 25 engineering students flagged as At Risk, sorted by composite risk score.',
    isPreset: true,
    sql: `-- Identify students needing immediate academic & lab mentoring
SELECT
  student_id,
  name,
  year,
  semester,
  attendance_pct,
  average_score,
  failed_subjects,
  risk_score
FROM students
WHERE risk_level = 'At Risk'
ORDER BY risk_score DESC
LIMIT 25;`,
  },
  {
    id: 'preset-subjects',
    name: 'Engineering Subject Breakdown',
    description: 'Unpivoted relational view comparing mean, min, and max marks across all 5 ACT courses.',
    isPreset: true,
    sql: `-- Subject-level mark distribution across core ACT courses
SELECT
  subject,
  COUNT(*) AS records,
  ROUND(AVG(score), 1) AS avg_score,
  MIN(score) AS min_score,
  MAX(score) AS max_score
FROM subject_scores
GROUP BY subject
ORDER BY avg_score DESC;`,
  },
  {
    id: 'preset-mentoring',
    name: 'Lab Mentoring & Internet Access',
    description: 'Evaluate how lab mentoring participation and internet access affect average scores.',
    isPreset: true,
    sql: `-- Resource access vs. average academic outcomes
SELECT
  tutoring,
  internet_access,
  COUNT(*) AS students,
  ROUND(AVG(average_score), 1) AS avg_score,
  ROUND(AVG(study_hours_weekly), 1) AS avg_study_hrs
FROM students
GROUP BY tutoring, internet_access
ORDER BY avg_score DESC;`,
  },
  {
    id: 'preset-low-attendance',
    name: 'Low Lab/Class Attendance (<75%)',
    description: 'Students below 75% attendance paired with failed subject count and semester.',
    isPreset: true,
    sql: `-- Students below the 75% attendance threshold
SELECT
  student_id,
  name,
  year,
  semester,
  attendance_pct,
  average_score,
  failed_subjects,
  risk_level
FROM students
WHERE attendance_pct < 75
ORDER BY attendance_pct ASC
LIMIT 30;`,
  },
];

type RowObj = Record<string, string | number | boolean | null>;

function buildSubjectScoresTable(students: StudentRecord[]): RowObj[] {
  const rows: RowObj[] = [];
  for (const s of students) {
    for (const key of SUBJECT_KEYS) {
      const score = s[key];
      rows.push({
        student_id: s.student_id,
        name: s.name,
        department: s.department,
        year: s.year,
        semester_type: s.semester_type,
        semester: s.semester,
        attendance_pct: s.attendance_pct,
        study_hours_weekly: s.study_hours_weekly,
        subject: SUBJECT_LABELS[key],
        score,
        passed: score >= 50,
        risk_level: s.risk_level,
      });
    }
  }
  return rows;
}

function stripComments(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim()
    .replace(/;\s*$/, '');
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function splitLogical(expr: string, keyword: 'AND' | 'OR'): string[] {
  const parts: string[] = [];
  let cur = '';
  let depth = 0;
  let inSingle = false;
  const kw = keyword.toUpperCase();
  const len = expr.length;

  for (let i = 0; i < len; i++) {
    const ch = expr[i];
    if (ch === "'") {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (!inSingle) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        const before = i === 0 ? ' ' : expr[i - 1];
        const after = i + kw.length >= len ? ' ' : expr[i + kw.length];
        if (
          /\s|\)/.test(before) &&
          /\s|\(/.test(after) &&
          expr.slice(i, i + kw.length).toUpperCase() === kw
        ) {
          if (kw === 'AND' && /\bBETWEEN\s+[^A-Z]*$/i.test(cur.trim())) {
            cur += ch;
            continue;
          }
          parts.push(cur.trim());
          cur = '';
          i += kw.length - 1;
          continue;
        }
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function parseLiteral(raw: string): string | number | boolean | null {
  const trimmed = raw.trim();
  if (/^NULL$/i.test(trimmed)) return null;
  if (/^TRUE$/i.test(trimmed)) return true;
  if (/^FALSE$/i.test(trimmed)) return false;
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

function evaluateCondition(row: RowObj, cond: string): boolean {
  let c = cond.trim();
  if (!c) return true;

  if (c.startsWith('(') && c.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < c.length - 1; i++) {
      if (c[i] === '(') depth++;
      else if (c[i] === ')') depth--;
      if (depth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) {
      c = c.slice(1, -1).trim();
    }
  }

  const orParts = splitLogical(c, 'OR');
  if (orParts.length > 1) return orParts.some((p) => evaluateCondition(row, p));

  const andParts = splitLogical(c, 'AND');
  if (andParts.length > 1) return andParts.every((p) => evaluateCondition(row, p));

  const betweenMatch = c.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+BETWEEN\s+(.+)\s+AND\s+(.+)$/i);
  if (betweenMatch) {
    const val = Number(row[betweenMatch[1].toLowerCase()]);
    const low = Number(parseLiteral(betweenMatch[2]));
    const high = Number(parseLiteral(betweenMatch[3]));
    return val >= low && val <= high;
  }

  const inMatch = c.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+(NOT\s+)?IN\s*\((.+)\)$/i);
  if (inMatch) {
    const colVal = row[inMatch[1].toLowerCase()];
    const negated = Boolean(inMatch[2]);
    const list = splitTopLevelCommas(inMatch[3]).map((v) =>
      String(parseLiteral(v)).toLowerCase()
    );
    const hit = list.includes(String(colVal).toLowerCase());
    return negated ? !hit : hit;
  }

  const likeMatch = c.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+(NOT\s+)?I?LIKE\s+(.+)$/i);
  if (likeMatch) {
    const colVal = String(row[likeMatch[1].toLowerCase()] ?? '');
    const negated = Boolean(likeMatch[2]);
    const pattern = String(parseLiteral(likeMatch[3]) ?? '')
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/%/g, '.*')
      .replace(/_/g, '.');
    const regex = new RegExp(`^${pattern}$`, 'i');
    const hit = regex.test(colVal);
    return negated ? !hit : hit;
  }

  const opMatch = c.match(/^(.+?)\s*(!=|<>|<=|>=|=|<|>)\s*(.+)$/);
  if (!opMatch) {
    throw new Error(`Unsupported condition in WHERE/HAVING: "${c}"`);
  }

  const lhsKey = opMatch[1].trim().toLowerCase();
  const op = opMatch[2];
  const rhsVal = parseLiteral(opMatch[3]);
  const lhsVal = lhsKey in row ? row[lhsKey] : parseLiteral(opMatch[1]);

  if (lhsVal === null || rhsVal === null) {
    if (op === '=') return lhsVal === rhsVal;
    if (op === '!=' || op === '<>') return lhsVal !== rhsVal;
    return false;
  }

  const bothNumeric =
    (typeof lhsVal === 'number' || /^-?\d+(\.\d+)?$/.test(String(lhsVal))) &&
    (typeof rhsVal === 'number' || /^-?\d+(\.\d+)?$/.test(String(rhsVal)));

  const a = bothNumeric ? Number(lhsVal) : String(lhsVal).toLowerCase();
  const b = bothNumeric ? Number(rhsVal) : String(rhsVal).toLowerCase();

  switch (op) {
    case '=':
      return a === b;
    case '!=':
    case '<>':
      return a !== b;
    case '<':
      return a < b;
    case '<=':
      return a <= b;
    case '>':
      return a > b;
    case '>=':
      return a >= b;
    default:
      return false;
  }
}

interface SelectItem {
  rawExpr: string;
  alias: string;
}

function parseSelectList(selectClause: string): SelectItem[] {
  const parts = splitTopLevelCommas(selectClause);
  return parts.map((p) => {
    const asMatch = p.match(/^([\s\S]+?)\s+AS\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i);
    if (asMatch) {
      return { rawExpr: asMatch[1].trim(), alias: asMatch[2].trim().toLowerCase() };
    }
    const clean = p.trim();
    const alias = clean.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'col';
    return {
      rawExpr: clean,
      alias: clean === '*' ? '*' : /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(clean) ? clean.toLowerCase() : alias,
    };
  });
}

function evaluateAggregateExpr(
  expr: string,
  groupRows: RowObj[]
): string | number | boolean | null {
  const trimmed = expr.trim();

  const roundMatch = trimmed.match(/^ROUND\s*\(([\s\S]+),\s*(\d+)\s*\)$/i);
  if (roundMatch) {
    const inner = evaluateAggregateExpr(roundMatch[1], groupRows);
    const digits = Number(roundMatch[2]);
    if (typeof inner === 'number' && Number.isFinite(inner)) {
      const factor = 10 ** digits;
      return Number((Math.round(inner * factor) / factor).toFixed(digits));
    }
    return inner;
  }

  if (/^COUNT\s*\(\s*\*\s*\)$/i.test(trimmed)) {
    return groupRows.length;
  }

  const countDistinctMatch = trimmed.match(/^COUNT\s*\(\s*DISTINCT\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\)$/i);
  if (countDistinctMatch) {
    const col = countDistinctMatch[1].toLowerCase();
    return new Set(groupRows.map((r) => r[col])).size;
  }

  const aggMatch = trimmed.match(/^(COUNT|AVG|SUM|MIN|MAX)\s*\(\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)$/i);
  if (aggMatch) {
    const fn = aggMatch[1].toUpperCase();
    const col = aggMatch[2].toLowerCase();
    if (fn === 'COUNT') {
      return groupRows.filter((r) => r[col] !== null && r[col] !== undefined).length;
    }
    const nums = groupRows
      .map((r) => Number(r[col]))
      .filter((v) => Number.isFinite(v));
    if (nums.length === 0) return null;
    if (fn === 'SUM') return Number(nums.reduce((a, b) => a + b, 0).toFixed(2));
    if (fn === 'AVG') return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4));
    if (fn === 'MIN') return Math.min(...nums);
    if (fn === 'MAX') return Math.max(...nums);
  }

  const lower = trimmed.toLowerCase();
  if (groupRows.length > 0 && lower in groupRows[0]) {
    return groupRows[0][lower];
  }

  return parseLiteral(trimmed);
}

function isAggregateQuery(items: SelectItem[]): boolean {
  return items.some((item) => /\b(COUNT|AVG|SUM|MIN|MAX)\s*\(/i.test(item.rawExpr));
}

export function executeSqlQuery(
  rawSql: string,
  students: StudentRecord[]
): SqlResult {
  const start = performance.now();
  try {
    const cleaned = stripComments(rawSql);
    if (!cleaned) {
      return {
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: 0,
        error: 'Please enter a SELECT query.',
      };
    }

    const match = cleaned.match(
      /^SELECT\s+([\s\S]+?)\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+WHERE\s+([\s\S]+?))?(?:\s+GROUP\s+BY\s+([\s\S]+?))?(?:\s+HAVING\s+([\s\S]+?))?(?:\s+ORDER\s+BY\s+([\s\S]+?))?(?:\s+LIMIT\s+(\d+))?\s*$/i
    );

    if (!match) {
      return {
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: Number((performance.now() - start).toFixed(2)),
        error:
          'Syntax error. Supported clauses: SELECT ... FROM (students | subject_scores) [WHERE ...] [GROUP BY ...] [HAVING ...] [ORDER BY ...] [LIMIT n].',
      };
    }

    const [, selectClause, tableNameRaw, whereClause, groupByClause, havingClause, orderByClause, limitRaw] = match;
    const tableName = tableNameRaw.toLowerCase();

    let sourceRows: RowObj[];
    if (tableName === 'students') {
      sourceRows = students.map((s) => ({ ...s }));
    } else if (tableName === 'subject_scores') {
      sourceRows = buildSubjectScoresTable(students);
    } else {
      return {
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: Number((performance.now() - start).toFixed(2)),
        error: `Unknown table "${tableNameRaw}". Available tables: students, subject_scores.`,
      };
    }

    let filtered = whereClause
      ? sourceRows.filter((r) => evaluateCondition(r, whereClause))
      : sourceRows;

    const selectItems = parseSelectList(selectClause);
    const hasAgg = isAggregateQuery(selectItems);

    let resultRows: RowObj[] = [];
    let columns: string[] = [];

    if (groupByClause || hasAgg) {
      const groupCols = groupByClause
        ? splitTopLevelCommas(groupByClause).map((c) => c.trim().toLowerCase())
        : [];

      const groups = new Map<string, RowObj[]>();
      if (groupCols.length === 0) {
        groups.set('__all__', filtered);
      } else {
        for (const r of filtered) {
          const key = groupCols.map((c) => String(r[c] ?? 'NULL')).join('||');
          const arr = groups.get(key);
          if (arr) arr.push(r);
          else groups.set(key, [r]);
        }
      }

      for (const [, groupRows] of groups) {
        const out: RowObj = {};
        for (const item of selectItems) {
          if (item.rawExpr === '*') {
            Object.assign(out, groupRows[0] ?? {});
          } else {
            out[item.alias] = evaluateAggregateExpr(item.rawExpr, groupRows);
          }
        }
        resultRows.push(out);
      }

      if (havingClause) {
        resultRows = resultRows.filter((r) => evaluateCondition(r, havingClause));
      }

      columns =
        resultRows.length > 0
          ? Object.keys(resultRows[0])
          : selectItems.map((i) => i.alias);
    } else {
      const hasStar = selectItems.some((i) => i.rawExpr === '*');
      const availableCols =
        sourceRows.length > 0
          ? Object.keys(sourceRows[0])
          : ['student_id', 'name', 'year', 'semester_type', 'semester', 'average_score', 'attendance_pct', 'risk_level'];

      columns = hasStar
        ? availableCols
        : selectItems.map((i) => i.alias);

      resultRows = filtered.map((r) => {
        if (hasStar) return r;
        const out: RowObj = {};
        for (const item of selectItems) {
          out[item.alias] = evaluateAggregateExpr(item.rawExpr, [r]);
        }
        return out;
      });
    }

    if (orderByClause) {
      const orderTerms = splitTopLevelCommas(orderByClause).map((t) => {
        const parts = t.trim().split(/\s+/);
        return {
          col: parts[0].toLowerCase(),
          desc: parts[1]?.toUpperCase() === 'DESC',
        };
      });

      resultRows.sort((a, b) => {
        for (const term of orderTerms) {
          const av = a[term.col];
          const bv = b[term.col];
          if (av === bv) continue;
          if (av === null || av === undefined) return 1;
          if (bv === null || bv === undefined) return -1;
          const bothNum = typeof av === 'number' && typeof bv === 'number';
          const cmp = bothNum
            ? (av as number) - (bv as number)
            : String(av).localeCompare(String(bv));
          return term.desc ? -cmp : cmp;
        }
        return 0;
      });
    }

    if (limitRaw !== undefined) {
      const lim = Math.max(0, Number(limitRaw));
      resultRows = resultRows.slice(0, lim);
    }

    return {
      columns,
      rows: resultRows,
      rowCount: resultRows.length,
      executionMs: Number((performance.now() - start).toFixed(2)),
    };
  } catch (err) {
    return {
      columns: [],
      rows: [],
      rowCount: 0,
      executionMs: Number((performance.now() - start).toFixed(2)),
      error: err instanceof Error ? err.message : 'Unable to execute SQL query.',
    };
  }
}
