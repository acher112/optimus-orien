import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, Award, BarChart3, Building2, Calculator, Calendar, Check, CheckCircle2, ChevronRight,
  Download, FileSpreadsheet, FileText, Filter, Layers, Plus, Printer, RefreshCw,
  Search, Send, Settings2, ShieldAlert, ShieldCheck, Sparkles, Trash2, TrendingUp, User, Users, X
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { list, request, type User as ApiUser } from './api';
import ExportMenu from './ExportMenu';
import { Avatar } from './components/Avatar';
import './hr.css';

type R = Record<string, any>;
type Tab = 'analytics' | 'configurations' | 'engine_marks' | 'transcripts' | 'sessions' | 'datesheet' | 'scales';

const BOY_COLOR = '#3b82f6';
const GIRL_COLOR = '#ec4899';
const OVERALL_COLOR = '#6366f1';

export default function Examinations({
  user,
  notify,
  activeCampusId: propActiveCampusId,
  onSelectCampus,
  campuses: propCampuses = []
}: {
  user: ApiUser;
  notify: (m: string) => void;
  activeCampusId?: number | null;
  onSelectCampus?: (id: number | null) => void;
  campuses?: Array<{ id: number; name: string; code?: string; city?: string }>;
}) {
  const isTeacher = user.role === 'teacher';
  const isManager = ['organisation_admin', 'school_admin', 'principal'].includes(user.role) || user.is_superuser;
  const isSingleCampusRole = ['principal', 'school_admin', 'teacher', 'student', 'parent'].includes(user.role);

  // Active campus resolution: single campus user is strictly locked to their assigned school
  const activeCampusId = isSingleCampusRole
    ? (user.school || null)
    : (propActiveCampusId !== undefined ? propActiveCampusId : null);

  const [tab, setTab] = useState<Tab>('analytics');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [bump, setBump] = useState(0);

  // Common school/class data
  const [classes, setClasses] = useState<R[]>([]);
  const [subjects, setSubjects] = useState<R[]>([]);
  const [staffList, setStaffList] = useState<R[]>([]);
  const [years, setYears] = useState<R[]>([]);
  const [schools, setSchools] = useState<R[]>([]);

  const effectiveCampuses = propCampuses.length > 0 ? propCampuses : schools;

  // Reset downstream selections when campus changes
  useEffect(() => {
    setAnalyticsClassFilter('');
    setGridClassId(null);
    setGridSubjectId(null);
    setSelectedConfigId(null);
    setActiveSessionId(null);
    setEngineMarksData(null);
    setTranscriptStudentId(null);
    setTranscriptData(null);
  }, [activeCampusId]);

  // ----------------------------------------------------
  // Configurable Engine State
  // ----------------------------------------------------
  const [engineConfigs, setEngineConfigs] = useState<R[]>([]);
  const [selectedConfigId, setSelectedConfigId] = useState<number | null>(null);

  // Create Configuration Modal
  const [configModal, setConfigModal] = useState(false);
  const [newCfgName, setNewCfgName] = useState('');
  const [newCfgSchool, setNewCfgSchool] = useState<string>(() => (activeCampusId ? String(activeCampusId) : (user.school ? String(user.school) : '')));
  const [newCfgYear, setNewCfgYear] = useState('');
  const [newCfgClass, setNewCfgClass] = useState('');
  const [newCfgScale, setNewCfgScale] = useState('100.00');
  const [newCfgPrecision, setNewCfgPrecision] = useState(2);
  const [newCfgPassThreshold, setNewCfgPassThreshold] = useState('40.00');
  const [newCfgTerms, setNewCfgTerms] = useState<Array<{ name: string; weight: string; default_max: string }>>([
    { name: 'First Term', weight: '20.00', default_max: '50.00' },
    { name: 'Second Term', weight: '30.00', default_max: '75.00' },
    { name: 'Third Term', weight: '50.00', default_max: '100.00' },
  ]);
  const [termSubjectMaxMarks, setTermSubjectMaxMarks] = useState<Record<string, string>>({});

  // Configurable Marks Grid State
  const [gridClassId, setGridClassId] = useState<number | null>(null);
  const [gridSubjectId, setGridSubjectId] = useState<number | null>(null);
  const [engineMarksData, setEngineMarksData] = useState<R | null>(null);
  const [savingEngineMarks, setSavingEngineMarks] = useState(false);
  const [submittingEngineMarks, setSubmittingEngineMarks] = useState(false);
  const [publishingFromGrid, setPublishingFromGrid] = useState(false);
  const [hasUnsavedMarks, setHasUnsavedMarks] = useState(false);

  // Active configuration and campus scoping for grid
  const currentEngineConfig = useMemo(() => {
    return engineConfigs.find(c => c.id === selectedConfigId);
  }, [engineConfigs, selectedConfigId]);

  const configCampusId = currentEngineConfig?.school_id ?? activeCampusId;

  const filteredGridClasses = useMemo(() => {
    if (!configCampusId) return classes;
    const scoped = classes.filter(c => !c.school_id || c.school_id === configCampusId);
    return scoped.length > 0 ? scoped : classes;
  }, [classes, configCampusId]);

  const filteredGridSubjects = useMemo(() => {
    if (!configCampusId) return subjects;
    const scoped = subjects.filter(s => !s.school_id || s.school_id === configCampusId);
    return scoped.length > 0 ? scoped : subjects;
  }, [subjects, configCampusId]);

  useEffect(() => {
    if (filteredGridClasses.length > 0) {
      if (!gridClassId || !filteredGridClasses.some(c => c.id === gridClassId)) {
        setGridClassId(filteredGridClasses[0].id);
      }
    }
  }, [filteredGridClasses, gridClassId]);

  useEffect(() => {
    if (filteredGridSubjects.length > 0) {
      if (!gridSubjectId || !filteredGridSubjects.some(s => s.id === gridSubjectId)) {
        setGridSubjectId(filteredGridSubjects[0].id);
      }
    }
  }, [filteredGridSubjects, gridSubjectId]);

  // Analytics State
  const [analyticsData, setAnalyticsData] = useState<R | null>(null);
  const [analyticsAveragingMethod, setAnalyticsAveragingMethod] = useState<'student_weighted' | 'class_weighted' | 'branch_weighted'>('student_weighted');
  const [analyticsGenderFilter, setAnalyticsGenderFilter] = useState<string>('');
  const [analyticsClassFilter, setAnalyticsClassFilter] = useState<string>('');

  // Transcript State
  const [transcriptStudentId, setTranscriptStudentId] = useState<number | null>(null);
  const [transcriptData, setTranscriptData] = useState<R | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<R[]>([]);

  // ----------------------------------------------------
  // Legacy Sessions & Date Sheets State
  // ----------------------------------------------------
  const [sessions, setSessions] = useState<R[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [papers, setPapers] = useState<R[]>([]);
  const [scales, setScales] = useState<R[]>([]);
  const [sessionModal, setSessionModal] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [newSessionStart, setNewSessionStart] = useState(new Date().toISOString().slice(0, 10));
  const [newSessionEnd, setNewSessionEnd] = useState(new Date().toISOString().slice(0, 10));
  const [newSessionPeriod, setNewSessionPeriod] = useState('Term 1');
  const [newSessionRanking, setNewSessionRanking] = useState(false);

  const [paperModal, setPaperModal] = useState(false);
  const [paperClass, setPaperClass] = useState('');
  const [paperSubject, setPaperSubject] = useState('');
  const [paperDate, setPaperDate] = useState(new Date().toISOString().slice(0, 10));
  const [paperTime, setPaperTime] = useState('09:00');
  const [paperDuration, setPaperDuration] = useState('120');
  const [paperMaxMarks, setPaperMaxMarks] = useState('100.00');
  const [paperRoom, setPaperRoom] = useState('');
  const [paperInvigilator, setPaperInvigilator] = useState('');
  const [clashError, setClashError] = useState('');

  // Initial Load (scoped to campus)
  useEffect(() => {
    const campusParam = activeCampusId ? `?school=${activeCampusId}` : '';
    list<R>(`classes${campusParam}`).then(cls => {
      setClasses(cls);
      if (cls.length > 0) {
        setGridClassId(cls[0].id);
      } else {
        setGridClassId(null);
      }
    }).catch(() => {});

    list<R>(`subjects${campusParam}`).then(sub => {
      setSubjects(sub);
      if (sub.length > 0) {
        setGridSubjectId(sub[0].id);
      } else {
        setGridSubjectId(null);
      }
    }).catch(() => {});

    list<R>(`years${campusParam}`).then(setYears).catch(() => {});

    list<R>('schools').then(sch => {
      setSchools(sch);
      if (sch.length > 0 && !newCfgSchool) {
        setNewCfgSchool(String(activeCampusId || user.school || sch[0].id));
      }
    }).catch(() => {});

    request<R>(`staff/${campusParam}`).then(r => setStaffList(r.results || [])).catch(() => {});
    list<R>(`students${campusParam}`).then(setEnrolledStudents).catch(() => {});
  }, [activeCampusId, newCfgSchool, user.school]);

  // Load Configurable Engine Configurations
  const loadEngineConfigs = useCallback(async () => {
    try {
      const qs = activeCampusId ? `?school=${activeCampusId}` : (!isSingleCampusRole ? '?school=all' : '');
      const res = await request<R>(`exams/engine/configurations/${qs}`);
      const list = res.results || [];
      setEngineConfigs(list);
      if (list.length > 0) {
        setSelectedConfigId(prev => (prev && list.some((c: R) => c.id === prev)) ? prev : list[0].id);
      } else {
        setSelectedConfigId(null);
      }
    } catch (err) {
      console.error('Failed to load exam configurations', err);
    }
  }, [activeCampusId, isSingleCampusRole]);

  // Load Legacy Sessions & Scales
  const loadSessionsAndPapers = useCallback(async () => {
    try {
      const qs = activeCampusId ? `?school=${activeCampusId}` : (!isSingleCampusRole ? '?school=all' : '');
      const [sessRes, scaleRes] = await Promise.all([
        request<R>(`exams/sessions/${qs}`),
        request<R>(`exams/grading-scales/${qs}`)
      ]);
      const sessList = sessRes.results || [];
      setSessions(sessList);
      setScales(scaleRes.results || []);
      if (sessList.length) {
        setActiveSessionId(prev => (prev && sessList.some((s: R) => s.id === prev)) ? prev : sessList[0].id);
      } else {
        setActiveSessionId(null);
      }
    } catch (err) {
      console.error('Failed to load exam sessions', err);
    }
  }, [activeCampusId, isSingleCampusRole]);

  useEffect(() => {
    const qs = activeCampusId ? `?school=${activeCampusId}` : (!isSingleCampusRole ? '?school=all' : '');
    const sessQs = activeSessionId ? `?session=${activeSessionId}` : qs;
    request<R>(`exams/papers/${sessQs}`).then(pRes => {
      setPapers(pRes.results || []);
    }).catch(() => {
      setPapers([]);
    });
  }, [activeSessionId, activeCampusId, isSingleCampusRole, bump]);

  // Load Analytics Data
  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let url = `exams/engine/analytics/?averaging_method=${analyticsAveragingMethod}`;
      if (activeCampusId) {
        url += `&school=${activeCampusId}`;
      } else if (!isSingleCampusRole) {
        url += `&school=all`;
      }
      if (selectedConfigId) url += `&configuration=${selectedConfigId}`;
      if (analyticsGenderFilter) url += `&gender=${analyticsGenderFilter}`;
      if (analyticsClassFilter) url += `&class=${analyticsClassFilter}`;

      const res = await request<R>(url);
      setAnalyticsData(res);
      if (res.configuration?.id && !selectedConfigId) {
        setSelectedConfigId(res.configuration.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load analytics');
    } finally {
      setLoading(false);
    }
  }, [activeCampusId, isSingleCampusRole, selectedConfigId, analyticsAveragingMethod, analyticsGenderFilter, analyticsClassFilter]);

  // Helper to compute live row calculation for normalized % and scaled marks
  const computeLiveStudentRow = useCallback((student: R, columns: R[], reportingScale: number = 100): R => {
    let accumulatedContribution = 0;
    let assessedWeight = 0;
    let allCompleted = (columns && columns.length > 0);

    for (const col of columns || []) {
      const termEntry = student.terms?.[col.id] || { marks_obtained: '', result_status: 'recorded' };
      const maxMarks = parseFloat(col.max_marks) || 100;
      const weight = parseFloat(col.weight_percentage) || 0;
      const rawVal = termEntry.marks_obtained;
      const isExempt = termEntry.is_exempt || termEntry.result_status === 'exempt';
      const isAbsent = termEntry.result_status === 'absent';

      if (isExempt) {
        continue;
      }

      if (rawVal !== '' && rawVal !== null && rawVal !== undefined && !isNaN(parseFloat(rawVal))) {
        const marks = Math.min(Math.max(parseFloat(rawVal), 0), maxMarks);
        const normalizedPercent = maxMarks > 0 ? (marks / maxMarks) * 100 : 0;
        const contribution = (normalizedPercent * weight) / 100;
        accumulatedContribution += contribution;
        assessedWeight += weight;
      } else if (isAbsent) {
        assessedWeight += weight;
      } else {
        allCompleted = false;
      }
    }

    let finalPercentage: string | null = null;
    let currentPercentage: string | null = null;
    let scaledMarks: string | null = null;
    const completed = allCompleted && (columns && columns.length > 0);

    if (assessedWeight > 0) {
      const curPct = (accumulatedContribution / (assessedWeight / 100));
      currentPercentage = curPct.toFixed(2);
      const scaled = (curPct * reportingScale) / 100;
      scaledMarks = scaled.toFixed(2);
    }

    if (completed) {
      finalPercentage = accumulatedContribution.toFixed(2);
      const scaled = (accumulatedContribution * reportingScale) / 100;
      scaledMarks = scaled.toFixed(2);
    }

    return {
      ...student,
      completed,
      final_percentage: finalPercentage,
      current_percentage: currentPercentage,
      scaled_marks: scaledMarks,
      assessed_weight: assessedWeight.toFixed(2)
    };
  }, []);

  // Load Marks Grid Data
  const loadMarksGridData = useCallback(async () => {
    if (!selectedConfigId || !gridClassId || !gridSubjectId) return;
    setLoading(true);
    try {
      const res = await request<R>(`exams/engine/configurations/${selectedConfigId}/marks-grid/?class=${gridClassId}&subject=${gridSubjectId}`);
      const reportingScale = parseFloat(res.configuration?.reporting_scale) || 100;
      const enrichedStudents = (res.students || []).map((st: R) => {
        if (st.final_percentage !== null || st.current_percentage !== null || st.scaled_marks !== null) {
          return st;
        }
        return computeLiveStudentRow(st, res.columns || [], reportingScale);
      });
      setEngineMarksData({ ...res, students: enrichedStudents });
      setHasUnsavedMarks(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load mark entry grid');
    } finally {
      setLoading(false);
    }
  }, [selectedConfigId, gridClassId, gridSubjectId, computeLiveStudentRow]);

  // Load Student Transcript
  const loadTranscript = useCallback(async (stId: number, overrideConfigId?: number) => {
    setLoading(true);
    try {
      const cfgId = overrideConfigId || selectedConfigId;
      let url = `exams/engine/student-transcript/?student=${stId}`;
      if (cfgId) url += `&configuration=${cfgId}`;
      const res = await request<R>(url);
      setTranscriptData(res);
      setTranscriptStudentId(stId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load student transcript');
    } finally {
      setLoading(false);
    }
  }, [selectedConfigId, notify]);

  // Trigger loads on tab change or dependency bump
  useEffect(() => {
    loadEngineConfigs();
    loadSessionsAndPapers();
  }, [loadEngineConfigs, loadSessionsAndPapers, bump]);

  useEffect(() => {
    if (tab === 'analytics') loadAnalytics();
    if (tab === 'engine_marks') loadMarksGridData();
  }, [tab, loadAnalytics, loadMarksGridData, bump]);

  // ----------------------------------------------------
  // Configuration Handlers
  // ----------------------------------------------------
  const handleCreateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCfgName.trim()) {
      alert('Structure name is required.');
      return;
    }
    const totalW = newCfgTerms.reduce((sum, t) => sum + (parseFloat(t.weight) || 0), 0);
    if (Math.abs(totalW - 100) > 0.001) {
      alert(`Term contributions must sum to exactly 100.00%. Current sum: ${totalW.toFixed(2)}%`);
      return;
    }

    try {
      const components = newCfgTerms.map((t, idx) => {
        const subject_configs = subjects.map(s => {
          const key = `${idx}_${s.id}`;
          const val = termSubjectMaxMarks[key] !== undefined ? termSubjectMaxMarks[key] : (t.default_max || '100.00');
          return {
            subject_id: s.id,
            maximum_marks: val && parseFloat(val) > 0 ? val : (t.default_max || '100.00')
          };
        });

        return {
          name: t.name,
          sequence: idx + 1,
          weight_percentage: t.weight,
          default_max_marks: t.default_max || '100.00',
          subject_configs
        };
      });

      const payload = {
        name: newCfgName,
        school: newCfgSchool ? Number(newCfgSchool) : (user.school || (schools[0]?.id ?? undefined)),
        academic_year: newCfgYear || (years[0]?.id ?? undefined),
        school_class: newCfgClass || undefined,
        reporting_scale: newCfgScale,
        rounding_precision: newCfgPrecision,
        passing_threshold: newCfgPassThreshold,
        subject_weighting_mode: 'equal',
        components,
        subject_weights: []
      };

      const res = await request<R>('exams/engine/configurations/', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      notify(`Configuration '${res.name}' created in draft mode.`);
      setConfigModal(false);
      setBump(b => b + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create configuration');
    }
  };

  const handlePublishConfig = async (cfgId: number) => {
    if (!window.confirm('Publishing will lock weights and recalculate all affected student and subject results automatically. Proceed?')) return;
    try {
      const res = await request<R>(`exams/engine/configurations/${cfgId}/publish/`, { method: 'POST' });
      notify(`Configuration published! Version ${res.version} is now live. All results recalculated.`);
      setBump(b => b + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Publish failed');
    }
  };

  const handleRecalculateConfig = async (cfgId: number) => {
    try {
      const res = await request<R>(`exams/engine/configurations/${cfgId}/recalculate/`, { method: 'POST' });
      notify(`Recalculated: ${res.summary.student_results_updated} student results and ${res.summary.subject_results_updated} subject results updated.`);
      setBump(b => b + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Recalculation failed');
    }
  };

  // ----------------------------------------------------
  // Mark Entry Handlers
  // ----------------------------------------------------
  const handleScoreChange = useCallback((sIdx: number, colId: number, val: string) => {
    setEngineMarksData(prev => {
      if (!prev) return prev;
      const repScale = parseFloat(prev.configuration?.reporting_scale) || 100;
      const st = prev.students[sIdx];
      if (!st) return prev;
      const termEntry = st.terms?.[colId] || { marks_obtained: '', result_status: 'recorded' };

      // Typing a mark auto-records it unless it's absent or exempt
      const newStatus = (val !== '' && (termEntry.result_status === 'not_entered' || !termEntry.result_status))
        ? 'recorded'
        : termEntry.result_status;

      const updatedTerms = {
        ...st.terms,
        [colId]: {
          ...termEntry,
          marks_obtained: val,
          result_status: newStatus
        }
      };

      const updatedStudents = [...prev.students];
      updatedStudents[sIdx] = computeLiveStudentRow(
        { ...st, terms: updatedTerms },
        prev.columns || [],
        repScale
      );

      return { ...prev, students: updatedStudents };
    });
    setHasUnsavedMarks(true);
  }, [computeLiveStudentRow]);

  const handleStatusChange = useCallback((sIdx: number, colId: number, newStatus: string) => {
    setEngineMarksData(prev => {
      if (!prev) return prev;
      const repScale = parseFloat(prev.configuration?.reporting_scale) || 100;
      const st = prev.students[sIdx];
      if (!st) return prev;
      const termEntry = st.terms?.[colId] || { marks_obtained: '', result_status: 'recorded' };

      const updatedTerms = {
        ...st.terms,
        [colId]: {
          ...termEntry,
          result_status: newStatus,
          marks_obtained: (newStatus === 'absent' || newStatus === 'exempt') ? '' : termEntry.marks_obtained
        }
      };

      const updatedStudents = [...prev.students];
      updatedStudents[sIdx] = computeLiveStudentRow(
        { ...st, terms: updatedTerms },
        prev.columns || [],
        repScale
      );

      return { ...prev, students: updatedStudents };
    });
    setHasUnsavedMarks(true);
  }, [computeLiveStudentRow]);

  const handleScoreKeyDown = useCallback((
    e: React.KeyboardEvent<HTMLInputElement>,
    sIdx: number,
    cIdx: number,
    colId: number,
    totalStudents: number
  ) => {
    // Enter or ArrowDown -> move to next student in same column
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (sIdx + 1 < totalStudents) {
        const nextInput = document.getElementById(`grid-input-${sIdx + 1}-${cIdx}`) as HTMLInputElement | null;
        if (nextInput) {
          nextInput.focus();
          nextInput.select();
        }
      }
    }
    // Shift+Enter or ArrowUp -> move to previous student in same column
    else if ((e.key === 'Enter' && e.shiftKey) || e.key === 'ArrowUp') {
      e.preventDefault();
      if (sIdx > 0) {
        const prevInput = document.getElementById(`grid-input-${sIdx - 1}-${cIdx}`) as HTMLInputElement | null;
        if (prevInput) {
          prevInput.focus();
          prevInput.select();
        }
      }
    }
    // Quick shortcut: 'a' or 'A' -> mark Absent and advance
    else if ((e.key === 'a' || e.key === 'A') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      handleStatusChange(sIdx, colId, 'absent');
      if (sIdx + 1 < totalStudents) {
        setTimeout(() => {
          const nextInput = document.getElementById(`grid-input-${sIdx + 1}-${cIdx}`) as HTMLInputElement | null;
          if (nextInput) {
            nextInput.focus();
            nextInput.select();
          }
        }, 40);
      }
    }
    // Quick shortcut: 'e' or 'E' -> mark Exempt and advance
    else if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      handleStatusChange(sIdx, colId, 'exempt');
      if (sIdx + 1 < totalStudents) {
        setTimeout(() => {
          const nextInput = document.getElementById(`grid-input-${sIdx + 1}-${cIdx}`) as HTMLInputElement | null;
          if (nextInput) {
            nextInput.focus();
            nextInput.select();
          }
        }, 40);
      }
    }
  }, [handleStatusChange]);

  const handleSaveEngineMarks = async () => {
    if (!selectedConfigId || !gridClassId || !gridSubjectId || !engineMarksData) return;

    // Check for marks exceeding maximum
    for (const st of engineMarksData.students || []) {
      for (const col of engineMarksData.columns || []) {
        const termEntry = st.terms?.[col.id];
        if (termEntry && termEntry.marks_obtained !== '' && termEntry.marks_obtained !== null && termEntry.marks_obtained !== undefined) {
          const val = parseFloat(termEntry.marks_obtained);
          const maxVal = parseFloat(col.max_marks);
          if (!isNaN(val) && !isNaN(maxVal) && val > maxVal) {
            notify(`Cannot save: ${st.name}'s mark (${val}) in ${col.name} exceeds max marks (${maxVal}).`);
            return;
          }
        }
      }
    }

    setSavingEngineMarks(true);
    try {
      const payload = {
        class: gridClassId,
        subject: gridSubjectId,
        marks: engineMarksData.students.map((st: R) => ({
          student_id: st.student_id,
          terms: st.terms
        }))
      };
      const res = await request<R>(`exams/engine/configurations/${selectedConfigId}/marks-grid/`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      notify(`Saved ${res.updated_marks} marks records across terms. Recalculated ${res.affected_students} students.`);
      setHasUnsavedMarks(false);
      loadMarksGridData();
      loadAnalytics();
      setBump(b => b + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save marks');
    } finally {
      setSavingEngineMarks(false);
    }
  };

  const handleSubmitEngineMarks = async () => {
    if (!selectedConfigId || !gridClassId || !gridSubjectId || !engineMarksData) {
      window.alert("Please select an Examination Structure, Class, and Subject before submitting marks.");
      return;
    }

    // Check for marks exceeding maximum
    for (const st of engineMarksData.students || []) {
      for (const col of engineMarksData.columns || []) {
        const termEntry = st.terms?.[col.id];
        if (termEntry && termEntry.marks_obtained !== '' && termEntry.marks_obtained !== null && termEntry.marks_obtained !== undefined) {
          const val = parseFloat(termEntry.marks_obtained);
          const maxVal = parseFloat(col.max_marks);
          if (!isNaN(val) && !isNaN(maxVal) && val > maxVal) {
            window.alert(`Cannot submit marks: ${st.name}'s mark (${val}) in ${col.name} exceeds max marks (${maxVal}).`);
            return;
          }
        }
      }
    }

    setSubmittingEngineMarks(true);
    try {
      const payload = {
        class: gridClassId,
        subject: gridSubjectId,
        marks: engineMarksData.students.map((st: R) => ({
          student_id: st.student_id,
          terms: st.terms
        }))
      };
      const res = await request<R>(`exams/engine/configurations/${selectedConfigId}/marks-grid/`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      setHasUnsavedMarks(false);
      await loadMarksGridData();
      await loadAnalytics();
      setBump(b => b + 1);
      window.alert(`Marks submitted successfully!\n\nRecorded ${res.updated_marks} marks records across terms for ${res.affected_students} students.`);
      notify(`Marks submitted successfully for ${res.affected_students} students.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit marks';
      window.alert(`Failed to submit marks: ${msg}`);
      notify(msg);
    } finally {
      setSubmittingEngineMarks(false);
    }
  };

  const handlePublishFromGrid = async () => {
    if (!selectedConfigId) {
      window.alert("Please select or create an Examination Structure above before publishing results.");
      return;
    }
    const isAlreadyPublished = currentEngineConfig?.status === 'published';
    const confirmMsg = isAlreadyPublished
      ? `Examination structure "${currentEngineConfig?.name || 'Selected'}" is currently published.\n\nRepublishing will lock latest student marks and update official grade sheets. Do you wish to proceed?`
      : `Publishing examination structure "${currentEngineConfig?.name || 'Selected'}" will lock assessment weightages and make official grades and report cards live to students, parents, and teachers.\n\nDo you want to proceed with publishing?`;

    if (!window.confirm(confirmMsg)) return;

    setPublishingFromGrid(true);
    try {
      const res = await request<R>(`exams/engine/configurations/${selectedConfigId}/publish/`, { method: 'POST' });
      await loadEngineConfigs();
      await loadMarksGridData();
      await loadAnalytics();
      setBump(b => b + 1);
      window.alert(`Examination published successfully!\n\nStructure "${currentEngineConfig?.name || ''}" version ${res.version} is now officially published. Transcripts, grades, and report cards are now accessible.`);
      notify(`Examination configuration published! Version ${res.version} is now live.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Publish failed';
      window.alert(`Publication error: ${msg}`);
      notify(msg);
    } finally {
      setPublishingFromGrid(false);
    }
  };

  // ----------------------------------------------------
  // Legacy Session Handlers
  // ----------------------------------------------------
  const handlePublishSession = async (sessId: number) => {
    if (!confirm('Publishing will snapshot results and make grades visible. Proceed?')) return;
    try {
      await request<R>(`exams/sessions/${sessId}/publish/`, { method: 'POST' });
      notify('Exam session published!');
      setBump(b => b + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Publish failed');
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await request<R>('exams/sessions/', {
        method: 'POST',
        body: JSON.stringify({
          name: newSessionName,
          start_date: newSessionStart,
          end_date: newSessionEnd,
          reporting_period: newSessionPeriod,
          ranking_enabled: newSessionRanking
        })
      });
      notify(`Session '${res.name}' created.`);
      setSessionModal(false);
      setNewSessionName('');
      setActiveSessionId(res.id);
      setBump(b => b + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Creation failed');
    }
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    setClashError('');
    if (!paperClass || !paperSubject) {
      notify('Please select a class and subject.');
      return;
    }
    try {
      const payload: Record<string, any> = {
        school_class: Number(paperClass),
        subject: Number(paperSubject),
        date: paperDate,
        start_time: paperTime,
        duration_min: Number(paperDuration) || 120,
        max_marks: paperMaxMarks,
        room: paperRoom,
        invigilator: paperInvigilator ? Number(paperInvigilator) : undefined
      };
      if (activeSessionId) {
        payload.session = activeSessionId;
      }
      const res = await request<R>('exams/papers/', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      notify('Exam paper scheduled in date sheet.');
      setPaperModal(false);
      if (res?.session_id) {
        setActiveSessionId(res.session_id);
      }
      loadSessionsAndPapers();
      setBump(b => b + 1);
    } catch (err: any) {
      if (err?.clash) {
        setClashError(err.clash);
      } else if (err?.subject) {
        setClashError(typeof err.subject === 'string' ? err.subject : (Array.isArray(err.subject) ? err.subject[0] : 'Subject error'));
      } else {
        const msg = err instanceof Error ? err.message : (err?.detail || 'Scheduling failed');
        setClashError(msg);
        notify(msg);
      }
    }
  };

  const currentTermWeightsSum = newCfgTerms.reduce((sum, t) => sum + (parseFloat(t.weight) || 0), 0);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Examinations</h1>
        </div>
        <div className="fx-filters">
          {!isSingleCampusRole ? (
            <label className="fx-filter-item">Campus
              <select
                className="fx-select"
                value={activeCampusId || ''}
                onChange={e => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  if (onSelectCampus) onSelectCampus(val);
                }}
              >
                <option value="">All Campuses</option>
                {effectiveCampuses.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
          ) : (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', background: '#f1f5f9', borderRadius: 8, fontSize: 13, fontWeight: 600, color: '#334155' }}>
              <Building2 size={15} color="#6366f1" />
              <span>{effectiveCampuses.find(c => c.id === activeCampusId)?.name || 'Assigned Campus'}</span>
            </div>
          )}

          <label className="fx-filter-item">Configuration
            <select
              className="fx-select"
              value={selectedConfigId || ''}
              onChange={e => {
                setSelectedConfigId(Number(e.target.value));
                setBump(b => b + 1);
              }}
            >
              {engineConfigs.length === 0 && (
                <option value="">No structures configured</option>
              )}
              {engineConfigs.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.status}){activeCampusId === null && c.school_name ? ` – ${c.school_name}` : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="fx-filter-actions">
            {isManager && (
              <button className="primary-btn" onClick={() => setConfigModal(true)} title="Create new examination structure">
                <Plus size={14} /> New Structure
              </button>
            )}
            <button className="outline-btn" onClick={() => setBump(b => b + 1)} title="Refresh data">
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </div>
      </div>

      <nav className="fx-tabs" aria-label="Exam sections" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 6 }}>
        <button className={tab === 'analytics' ? 'on' : ''} onClick={() => setTab('analytics')}>
          <BarChart3 size={15} /> Performance Analytics
        </button>
        <button className={tab === 'configurations' ? 'on' : ''} onClick={() => setTab('configurations')}>
          <Settings2 size={15} /> Exam Structures & Weightages
        </button>
        <button className={tab === 'engine_marks' ? 'on' : ''} onClick={() => setTab('engine_marks')}>
          <FileSpreadsheet size={15} /> Marks Entry Grid
        </button>
        <button className={tab === 'transcripts' ? 'on' : ''} onClick={() => setTab('transcripts')}>
          <FileText size={15} /> Student Transcripts
        </button>
        <button className={tab === 'datesheet' ? 'on' : ''} onClick={() => setTab('datesheet')}>
          <Calendar size={15} /> Date Sheet & Clash Detection
        </button>
        <button className={tab === 'sessions' ? 'on' : ''} onClick={() => setTab('sessions')}>
          <Award size={15} /> Exam Sessions
        </button>
        <button className={tab === 'scales' ? 'on' : ''} onClick={() => setTab('scales')}>
          <ShieldCheck size={15} /> Grading Scales
        </button>
      </nav>

      {error && <div className="error-bar"><AlertCircle size={17} /> {error}</div>}

      {/* ------------------------------------------------------------- */}
      {/* 1. PERFORMANCE ANALYTICS TAB                                  */}
      {/* ------------------------------------------------------------- */}
      {tab === 'analytics' && (
        <>
          {loading ? (
            <div className="panel" style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
              <RefreshCw className="spin" size={28} style={{ margin: '0 auto 12px', display: 'block', color: '#6366f1' }} />
              <div style={{ fontSize: 16, fontWeight: 600 }}>Loading academic performance analytics…</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>Calculating normalized averages and group metrics…</div>
            </div>
          ) : !analyticsData?.configuration ? (
            <div className="panel" style={{ padding: '60px 24px', textAlign: 'center' }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#ede9fe', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <Award size={32} />
              </div>
              <h3 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 8px', color: '#1e293b' }}>No Examination Structures Configured</h3>
              <p style={{ maxWidth: 520, margin: '0 auto 24px', color: '#64748b', fontSize: 14, lineHeight: 1.6 }}>
                Create your school's examination structure to configure term weightages (summing to 100%), subject maximum marks, and start recording marks with automated analytics.
              </p>
              <div className="exam-empty-actions" style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
                {isManager && (
                  <button className="primary-btn" onClick={() => setConfigModal(true)} style={{ maxWidth: '100%', boxSizing: 'border-box' }}>
                    <Plus size={16} /> Create Examination Structure
                  </button>
                )}
                <button className="outline-btn" onClick={() => setTab('configurations')} style={{ maxWidth: '100%', boxSizing: 'border-box' }}>
                  View Examination Structures
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Filter Bar */}
              <section className="panel" style={{ padding: '14px 18px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Filter size={15} /> FILTERS:
                    </span>
                    <label style={{ fontSize: 13 }}>Structure
                      <select
                        className="fx-select"
                        style={{ marginLeft: 6, fontSize: 13 }}
                        value={selectedConfigId || ''}
                        onChange={e => {
                          setSelectedConfigId(Number(e.target.value));
                          setBump(b => b + 1);
                        }}
                      >
                        {engineConfigs.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.status}){activeCampusId === null && c.school_name ? ` – ${c.school_name}` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label style={{ fontSize: 13 }}>Averaging Method
                      <select
                        className="fx-select"
                        style={{ marginLeft: 6, fontSize: 13 }}
                        value={analyticsAveragingMethod}
                        onChange={e => setAnalyticsAveragingMethod(e.target.value as any)}
                      >
                        <option value="student_weighted">Student-weighted (Official Headline)</option>
                        <option value="class_weighted">Class-weighted</option>
                        <option value="branch_weighted">Branch-weighted</option>
                      </select>
                    </label>
                    <label style={{ fontSize: 13 }}>Class
                      <select
                        className="fx-select"
                        style={{ marginLeft: 6, fontSize: 13 }}
                        value={analyticsClassFilter}
                        onChange={e => setAnalyticsClassFilter(e.target.value)}
                      >
                        <option value="">All Classes</option>
                        {classes.map(c => <option key={c.id} value={c.id}>{c.full_display_name || (c.school_name ? `${c.name} (${c.school_name})` : c.name)}</option>)}
                      </select>
                    </label>
                    <label style={{ fontSize: 13 }}>Gender Group
                      <select
                        className="fx-select"
                        style={{ marginLeft: 6, fontSize: 13 }}
                        value={analyticsGenderFilter}
                        onChange={e => setAnalyticsGenderFilter(e.target.value)}
                      >
                        <option value="">All Students (Combined)</option>
                        <option value="male">Boys Only</option>
                        <option value="female">Girls Only</option>
                      </select>
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className="pill purple" style={{ fontSize: 12 }}>
                      Scale: {analyticsData.configuration?.reporting_scale || '100.00'}
                    </span>
                    <span className="pill" style={{ fontSize: 12 }}>
                      Pass Threshold: {analyticsData.summary?.passing_threshold || '40.00'}%
                    </span>
                    {selectedConfigId && (
                      <button
                        className="outline-btn"
                        style={{ fontSize: 12, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 4 }}
                        title="Force recalculate all results for this structure"
                        onClick={async () => {
                          try {
                            setLoading(true);
                            const res = await request<{ summary: { student_results_updated: number; subject_results_updated: number } }>(
                              `exams/engine/configurations/${selectedConfigId}/recalculate/`,
                              { method: 'POST' }
                            );
                            notify(`Recalculated: ${res.summary?.student_results_updated ?? 0} students updated.`);
                            await loadAnalytics();
                            setBump(b => b + 1);
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Recalculation failed');
                          } finally {
                            setLoading(false);
                          }
                        }}
                      >
                        <RefreshCw size={13} /> Recalculate
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Metric KPI Cards (Spec §8 & §9: Distinct Class-Weighted and Student-Weighted Averages) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16 }}>
                {/* Headline Average */}
                <div className="panel" style={{ padding: '16px 20px', borderTop: `4px solid ${OVERALL_COLOR}` }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <span>Headline Average ({analyticsAveragingMethod === 'class_weighted' ? 'Class-Weighted' : 'Student-Weighted'})</span>
                    {analyticsData.summary?.is_in_progress && (
                      <span className="pill amber" style={{ fontSize: 10, textTransform: 'none', padding: '2px 6px' }}>In Progress (Assessed)</span>
                    )}
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 800, color: '#1e293b', margin: '8px 0 4px' }}>
                    {analyticsData.summary?.headline_average !== null && analyticsData.summary?.headline_average !== undefined ? `${analyticsData.summary.headline_average}%` : 'N/A'}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    Pass Rate: <strong style={{ color: '#0f172a' }}>{analyticsData.summary?.pass_rate !== null && analyticsData.summary?.pass_rate !== undefined ? `${analyticsData.summary.pass_rate}%` : 'N/A'}</strong>
                  </div>
                </div>

                {/* Class-Weighted School Average (Spec §8A) */}
                <div className="panel" style={{ padding: '16px 20px', borderTop: '4px solid #8b5cf6' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
                    Class-Weighted Average
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 800, color: '#6d28d9', margin: '8px 0 4px' }}>
                    {analyticsData.summary?.class_weighted_average !== null && analyticsData.summary?.class_weighted_average !== undefined ? `${analyticsData.summary.class_weighted_average}%` : 'N/A'}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    Each class contributes equally regardless of size
                  </div>
                </div>

                {/* Student-Weighted School Average (Spec §8B) */}
                <div className="panel" style={{ padding: '16px 20px', borderTop: '4px solid #06b6d4' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
                    Student-Weighted Average
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 800, color: '#0e7490', margin: '8px 0 4px' }}>
                    {analyticsData.summary?.student_weighted_average !== null && analyticsData.summary?.student_weighted_average !== undefined ? `${analyticsData.summary.student_weighted_average}%` : 'N/A'}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    Each eligible student contributes equally
                  </div>
                </div>

                {/* Boys vs Girls Group Averages (Spec §9) */}
                <div className="panel" style={{ padding: '16px 20px', borderTop: `4px solid ${BOY_COLOR}` }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
                    Boys vs Girls Averages
                  </div>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'baseline', margin: '8px 0 4px' }}>
                    <span style={{ fontSize: 24, fontWeight: 800, color: BOY_COLOR }} title="Boys average">
                      {analyticsData.summary?.boys_average !== null && analyticsData.summary?.boys_average !== undefined ? `${analyticsData.summary.boys_average}%` : 'N/A'}
                      <span style={{ fontSize: 11, fontWeight: 500, color: '#64748b', marginLeft: 3 }}>B</span>
                    </span>
                    <span style={{ fontSize: 24, fontWeight: 800, color: GIRL_COLOR }} title="Girls average">
                      {analyticsData.summary?.girls_average !== null && analyticsData.summary?.girls_average !== undefined ? `${analyticsData.summary.girls_average}%` : 'N/A'}
                      <span style={{ fontSize: 11, fontWeight: 500, color: '#64748b', marginLeft: 3 }}>G</span>
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {(analyticsData.summary?.eligible_boys_count ?? analyticsData.summary?.boys_assessed) ?? 0} boys / {(analyticsData.summary?.eligible_girls_count ?? analyticsData.summary?.girls_assessed) ?? 0} girls assessed
                  </div>
                </div>

                {/* Gender Performance Gap (Spec §9: Girls - Boys) */}
                <div className="panel" style={{ padding: '16px 20px', borderTop: '4px solid #10b981' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
                    Gender Gap (Girls – Boys)
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 800, color: '#10b981', margin: '8px 0 4px' }}>
                    {analyticsData.summary?.gender_gap !== null && analyticsData.summary?.gender_gap !== undefined ? (
                      `${analyticsData.summary.gender_gap > 0 ? '+' : ''}${analyticsData.summary.gender_gap} pp`
                    ) : 'N/A'}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    Difference in percentage points
                  </div>
                </div>

                {/* Assessment Completion Status (Spec §10) */}
                <div className="panel" style={{ padding: '16px 20px', borderTop: '4px solid #f59e0b' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
                    Completion & Coverage
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: '#1e293b', margin: '8px 0 4px' }}>
                    {(analyticsData.summary?.eligible_students_count ?? analyticsData.summary?.eligible_count) ?? 0} <span style={{ fontSize: 13, fontWeight: 400, color: '#64748b' }}>Complete</span> / {(analyticsData.summary?.pending_students_count ?? analyticsData.summary?.pending_count) ?? 0} <span style={{ fontSize: 13, fontWeight: 400, color: '#f59e0b' }}>Pending</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    Missing marks are null (never treated as 0)
                  </div>
                </div>
              </div>

              {/* Guidance Banner when No Students Evaluated */}
              {analyticsData.summary && ((analyticsData.summary.eligible_students_count ?? analyticsData.summary.eligible_count ?? 0) === 0) && (
                <div style={{ padding: '14px 18px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 22 }}>💡</span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#1e40af' }}>
                        {((analyticsData.summary?.pending_students_count ?? analyticsData.summary?.pending_count) ?? 0) > 0
                          ? `${(analyticsData.summary?.pending_students_count ?? analyticsData.summary?.pending_count)} student(s) enrolled with pending marks evaluation`
                          : 'No marks recorded for this examination structure yet'}
                      </div>
                      <div style={{ fontSize: 12, color: '#3b82f6' }}>
                        Marks entered in the <strong>Marks Entry Grid</strong> will automatically calculate normalized percentages, student &amp; class averages, gender analytics, and score distributions.
                      </div>
                    </div>
                  </div>
                  <button
                    className="primary-btn"
                    style={{ fontSize: 12, padding: '7px 16px' }}
                    onClick={() => setTab('engine_marks')}
                  >
                    Enter Marks in Grid &rarr;
                  </button>
                </div>
              )}

              {/* Per-Campus Performance Breakdown (Admin All-Campus Mode, Spec §1.2 & §8) */}
              {activeCampusId === null && analyticsData.campus_performance && analyticsData.campus_performance.length > 0 && (
                <section className="panel" style={{ padding: '16px 20px', borderTop: '4px solid #6366f1' }}>
                  <div className="panel-head" style={{ marginBottom: 12 }}>
                    <div>
                      <h3 style={{ fontSize: 16 }}>Campus Performance Breakdown</h3>
                      <p style={{ fontSize: 13, color: '#64748b' }}>Network-wide comparison across campuses, sorted descending by headline average</p>
                    </div>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table" style={{ fontSize: 13 }}>
                      <thead>
                        <tr>
                          <th>CAMPUS</th>
                          <th>AVERAGE</th>
                          <th>BOYS</th>
                          <th>GIRLS</th>
                          <th>GENDER GAP</th>
                          <th>PASS RATE</th>
                          <th>ELIGIBLE / ENROLLED</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analyticsData.campus_performance.map((cp: R) => (
                          <tr key={cp.campus_id}>
                            <td><strong>{cp.campus_name}</strong></td>
                            <td><span className="pill purple" style={{ fontWeight: 700 }}>{cp.average !== null ? `${cp.average}%` : 'N/A'}</span></td>
                            <td style={{ color: BOY_COLOR, fontWeight: 600 }}>{cp.boys_average !== null ? `${cp.boys_average}%` : '–'}</td>
                            <td style={{ color: GIRL_COLOR, fontWeight: 600 }}>{cp.girls_average !== null ? `${cp.girls_average}%` : '–'}</td>
                            <td>
                              {cp.gender_gap !== null ? (
                                <span style={{ color: cp.gender_gap >= 0 ? '#10b981' : '#f59e0b', fontWeight: 600 }}>
                                  {cp.gender_gap > 0 ? '+' : ''}{cp.gender_gap} pp
                                </span>
                              ) : '–'}
                            </td>
                            <td><strong style={{ color: '#0f172a' }}>{cp.pass_rate !== null ? `${cp.pass_rate}%` : 'N/A'}</strong></td>
                            <td>
                              <span style={{ fontSize: 12, color: '#64748b' }}>
                                {cp.eligible_count} / {cp.enrolled_count} {cp.pending_count > 0 && <span style={{ color: '#f59e0b' }}>({cp.pending_count} pending)</span>}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Charts Row: Score Distribution & Gender Split */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
                {/* Score Distribution Chart */}
                <section className="panel" style={{ padding: '16px 20px' }}>
                  <div className="panel-head" style={{ marginBottom: 12 }}>
                    <div>
                      <h3 style={{ fontSize: 16 }}>Score Range Distribution</h3>
                      <p style={{ fontSize: 13, color: '#64748b' }}>Student performance grouped into standard deciles</p>
                    </div>
                  </div>
                  <div style={{ height: 240, width: '100%' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsData.score_distribution || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(value: any) => [`${value} students`, 'Count']} />
                        <Bar dataKey="count" fill="#818cf8" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                {/* Class Performance Comparison (Spec §7: Official Equal-Subject Class Metric) */}
                <section className="panel" style={{ padding: '16px 20px' }}>
                  <div className="panel-head" style={{ marginBottom: 12 }}>
                    <div>
                      <h3 style={{ fontSize: 16 }}>Class-Level Performance (Equal-Subject Model)</h3>
                      <p style={{ fontSize: 13, color: '#64748b' }}>Equal contribution across subjects; compared with student-weighted average</p>
                    </div>
                  </div>
                  <div className="table-scroll" style={{ maxHeight: 260 }}>
                    <table className="data-table" style={{ fontSize: 13 }}>
                      <thead>
                        <tr>
                          {activeCampusId === null && <th>CAMPUS</th>}
                          <th>CLASS</th>
                          <th title="Official Equal-Subject Class Metric (Spec §7)">CLASS AVG (EQUAL)</th>
                          <th title="Student-weighted mean across class members">STUDENT-WEIGHTED</th>
                          <th>BOYS</th>
                          <th>GIRLS</th>
                          <th>GAP</th>
                          <th>COVERAGE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(analyticsData.class_performance || []).map((c: R) => (
                          <tr key={`${c.school_id || ''}_${c.class_id}`}>
                            {activeCampusId === null && (
                              <td><span className="pill blue" style={{ fontSize: 11 }}>{c.school_name || 'Campus'}</span></td>
                            )}
                            <td><strong>{c.class_name}</strong></td>
                            <td><span className="pill purple" style={{ fontWeight: 700 }}>{c.average !== null ? `${c.average}%` : 'N/A'}</span></td>
                            <td style={{ color: '#475569' }}>{c.student_weighted_average !== null ? `${c.student_weighted_average}%` : '–'}</td>
                            <td style={{ color: BOY_COLOR, fontWeight: 600 }}>{c.boys_average !== null ? `${c.boys_average}%` : '–'}</td>
                            <td style={{ color: GIRL_COLOR, fontWeight: 600 }}>{c.girls_average !== null ? `${c.girls_average}%` : '–'}</td>
                            <td>
                              {c.gender_gap !== null ? (
                                <span style={{ color: c.gender_gap >= 0 ? '#10b981' : '#f59e0b', fontWeight: 600 }}>
                                  {c.gender_gap > 0 ? '+' : ''}{c.gender_gap} pp
                                </span>
                              ) : '–'}
                            </td>
                            <td>
                              <span style={{ fontSize: 12, color: '#64748b' }}>
                                {c.eligible_count} / {c.enrolled_count} {c.pending_count > 0 && <span style={{ color: '#f59e0b' }}>({c.pending_count} pending)</span>}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {(!analyticsData.class_performance || analyticsData.class_performance.length === 0) && (
                          <tr><td colSpan={activeCampusId === null ? 8 : 7} style={{ textAlign: 'center', color: '#64748b', padding: 20 }}>No class records available</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              {/* Subject Performance Breakdown Table (Spec §6) */}
              <section className="panel" style={{ padding: '16px 20px' }}>
                <div className="panel-head" style={{ marginBottom: 12 }}>
                  <div>
                    <h3 style={{ fontSize: 16 }}>Subject Performance & Assessment Coverage</h3>
                    <p style={{ fontSize: 13, color: '#64748b' }}>Normalized subject percentages, gender analytics, and assessment coverage</p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {activeCampusId === null && <th>CAMPUS</th>}
                        <th>SUBJECT</th>
                        <th>CODE</th>
                        <th>SUBJECT AVERAGE</th>
                        <th>BOYS AVERAGE</th>
                        <th>GIRLS AVERAGE</th>
                        <th>GENDER GAP</th>
                        <th>COVERAGE</th>
                        <th>ELIGIBLE / ENROLLED</th>
                        <th>RANGE (HIGH / LOW)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(analyticsData.subject_performance || []).map((s: R) => (
                        <tr key={`${s.school_id || ''}_${s.subject_id}`}>
                          {activeCampusId === null && (
                            <td><span className="pill blue" style={{ fontSize: 11 }}>{s.school_name || 'Campus'}</span></td>
                          )}
                          <td><strong>{s.subject_name}</strong></td>
                          <td><code>{s.subject_code}</code></td>
                          <td>
                            <strong style={{ color: OVERALL_COLOR, fontSize: 14 }}>
                              {s.overall_average !== null ? `${s.overall_average}%` : 'N/A'}
                            </strong>
                          </td>
                          <td style={{ color: BOY_COLOR, fontWeight: 600 }}>
                            {s.boys_average !== null ? `${s.boys_average}%` : '–'}
                          </td>
                          <td style={{ color: GIRL_COLOR, fontWeight: 600 }}>
                            {s.girls_average !== null ? `${s.girls_average}%` : '–'}
                          </td>
                          <td>
                            {s.gender_gap !== null ? (
                              <span style={{ fontWeight: 700, color: s.gender_gap >= 0 ? '#10b981' : '#f59e0b' }}>
                                {s.gender_gap > 0 ? '+' : ''}{s.gender_gap} pp
                              </span>
                            ) : '–'}
                          </td>
                          <td>
                            <span className="pill" style={{ fontSize: 11, fontWeight: 600 }}>
                              {s.coverage_percentage !== null ? `${s.coverage_percentage}%` : 'N/A'}
                            </span>
                          </td>
                          <td style={{ fontSize: 12, color: '#475569' }}>
                            {s.eligible_students} / {s.enrolled_students} {s.pending_students > 0 && <span style={{ color: '#f59e0b' }}>({s.pending_students} pending)</span>}
                          </td>
                          <td style={{ fontSize: 12 }}>
                            <span style={{ color: '#16a34a', fontWeight: 600 }}>{s.highest !== null ? `${s.highest}%` : '–'}</span>
                            <span style={{ color: '#94a3b8', margin: '0 4px' }}>/</span>
                            <span style={{ color: '#dc2626', fontWeight: 600 }}>{s.lowest !== null ? `${s.lowest}%` : '–'}</span>
                          </td>
                        </tr>
                      ))}
                      {(!analyticsData.subject_performance || analyticsData.subject_performance.length === 0) && (
                        <tr><td colSpan={activeCampusId === null ? 10 : 9} style={{ textAlign: 'center', color: '#64748b', padding: 20 }}>No subject records available</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Students Requiring Academic Support (INT / Policy check) */}
              {analyticsData.support_needed && analyticsData.support_needed.length > 0 && (
                <section className="panel" style={{ padding: '16px 20px', borderLeft: '4px solid #ef4444' }}>
                  <div className="panel-head" style={{ marginBottom: 12 }}>
                    <div>
                      <h3 style={{ fontSize: 16, color: '#dc2626', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ShieldAlert size={18} /> Students Requiring Academic Support
                      </h3>
                      <p style={{ fontSize: 13, color: '#64748b' }}>
                        Identified based on scoring below the configured passing threshold of {analyticsData.summary?.passing_threshold || '40.00'}%.
                      </p>
                    </div>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table" style={{ fontSize: 13 }}>
                      <thead>
                        <tr>
                          {activeCampusId === null && <th>CAMPUS</th>}
                          <th>STUDENT</th>
                          <th>CLASS</th>
                          <th>GENDER</th>
                          <th>OVERALL SCORE</th>
                          <th>LOWEST SUBJECT</th>
                          <th>ACTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analyticsData.support_needed.map((st: R) => (
                          <tr key={`${st.school_id || ''}_${st.student_id}`}>
                            {activeCampusId === null && (
                              <td><span className="pill blue" style={{ fontSize: 11 }}>{st.school_name || 'Campus'}</span></td>
                            )}
                            <td><strong>{st.name}</strong></td>
                            <td>{st.class_name}</td>
                            <td style={{ textTransform: 'capitalize' }}>{st.gender || 'Unknown'}</td>
                            <td><span className="pill" style={{ background: '#fee2e2', color: '#b91c1c' }}>{st.overall_percentage}%</span></td>
                            <td>{st.lowest_subject || '–'}</td>
                            <td>
                              <button
                                className="sm-btn"
                                onClick={() => {
                                  setTab('transcripts');
                                  loadTranscript(st.student_id);
                                }}
                              >
                                View Transcript <ChevronRight size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. EXAM STRUCTURES & WEIGHTAGES TAB                          */}
      {/* ------------------------------------------------------------- */}
      {tab === 'configurations' && (
        <section className="panel hr-panel">
          <div className="panel-head">
            <div>
              <h3>Examination Structures & Weightages</h3>
            </div>
            {isManager && (
              <button className="primary-btn" onClick={() => setConfigModal(true)}>
                <Plus size={15} /> New Examination Structure
              </button>
            )}
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  {activeCampusId === null && <th>CAMPUS</th>}
                  <th>STRUCTURE NAME</th>
                  <th>ACADEMIC YEAR</th>
                  <th>APPLIES TO</th>
                  <th>TERMS & WEIGHTS</th>
                  <th>SCALE</th>
                  <th>STATUS</th>
                  <th>VERSION</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {engineConfigs.map(c => (
                  <tr key={c.id}>
                    {activeCampusId === null && (
                      <td><span className="pill blue" style={{ fontSize: 11 }}>{c.school_name || 'Campus'}</span></td>
                    )}
                    <td>
                      <strong>{c.name}</strong>
                      <div style={{ fontSize: 12, color: '#64748b' }}>Weighting: {c.subject_weighting_mode}</div>
                    </td>
                    <td>{c.academic_year_name}</td>
                    <td>{c.class_name}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {c.components.map((comp: R) => (
                          <span key={comp.id} className="pill" style={{ background: '#f1f5f9', color: '#334155', fontSize: 11 }}>
                            {comp.name}: {comp.weight_percentage}% (Max {comp.default_max_marks})
                          </span>
                        ))}
                      </div>
                      <small style={{ color: Math.abs(parseFloat(c.total_weight) - 100) < 0.01 ? '#16a34a' : '#ea580c', fontWeight: 600 }}>
                        Total: {c.total_weight}%
                      </small>
                    </td>
                    <td>Out of {c.reporting_scale}</td>
                    <td>
                      <span className={`pill ${c.status === 'published' ? 'green' : c.status === 'locked' ? 'purple' : 'amber'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td>v{c.version}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {isManager && c.status !== 'published' && (
                          <button
                            className="sm-btn"
                            style={{ color: '#16a34a', fontWeight: 600 }}
                            onClick={() => handlePublishConfig(c.id)}
                            title="Publish configuration and recalculate results"
                          >
                            <CheckCircle2 size={13} /> Publish
                          </button>
                        )}
                        {isManager && c.status === 'published' && (
                          <button
                            className="sm-btn"
                            onClick={() => handleRecalculateConfig(c.id)}
                            title="Recalculate all results under this configuration"
                          >
                            <RefreshCw size={13} /> Recalculate
                          </button>
                        )}
                        <button
                          className="sm-btn"
                          onClick={() => {
                            setSelectedConfigId(c.id);
                            setTab('engine_marks');
                          }}
                        >
                          Marks Grid <ChevronRight size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {engineConfigs.length === 0 && (
                  <tr>
                    <td colSpan={activeCampusId === null ? 9 : 8} style={{ textAlign: 'center', padding: '36px 12px', color: '#64748b' }}>
                      <div style={{ marginBottom: 12 }}>No examination structures created yet.</div>
                      {isManager && (
                        <button className="primary-btn" onClick={() => setConfigModal(true)} style={{ margin: '0 auto' }}>
                          <Plus size={14} /> Create Examination Structure
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. CONFIGURABLE MARKS ENTRY GRID TAB                         */}
      {/* ------------------------------------------------------------- */}
      {tab === 'engine_marks' && (
        <section className="panel hr-panel">
          <div className="panel-head" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Marks Entry Grid</h3>
                {hasUnsavedMarks && (
                  <span className="pill orange" style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px' }}>
                    Unsaved Changes
                  </span>
                )}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>Enter student marks across terms. Contributions and normalized scores calculate live.</p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                className="primary-btn"
                onClick={handleSubmitEngineMarks}
                disabled={submittingEngineMarks || savingEngineMarks || !engineMarksData}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  padding: '8px 16px',
                  background: 'linear-gradient(135deg, #059669, #10b981)',
                  color: '#ffffff',
                  borderColor: '#059669',
                  boxShadow: hasUnsavedMarks ? '0 0 0 3px rgba(16, 185, 129, 0.25), 0 4px 12px rgba(16, 185, 129, 0.35)' : undefined
                }}
                title="Submit student marks for this subject"
              >
                <Send size={14} /> {submittingEngineMarks ? 'Submitting…' : 'Submit Marks'}
              </button>

              <button
                className="outline-btn"
                onClick={handleSaveEngineMarks}
                disabled={savingEngineMarks || submittingEngineMarks || !engineMarksData}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  padding: '8px 16px',
                  background: hasUnsavedMarks ? '#eef2ff' : '#ffffff',
                  borderColor: '#6366f1',
                  color: '#4f46e5'
                }}
                title="Save marks and recalculate student results"
              >
                <Check size={14} /> {savingEngineMarks ? 'Saving…' : hasUnsavedMarks ? 'Save Marks & Recalculate ●' : 'Save Marks & Recalculate'}
              </button>

              {isManager && (
                <button
                  className="primary-btn"
                  onClick={handlePublishFromGrid}
                  disabled={publishingFromGrid || !selectedConfigId}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13,
                    padding: '8px 16px',
                    background: currentEngineConfig?.status === 'published' ? '#f0fdf4' : 'linear-gradient(135deg, #0284c7, #0ea5e9)',
                    color: currentEngineConfig?.status === 'published' ? '#15803d' : '#ffffff',
                    borderColor: currentEngineConfig?.status === 'published' ? '#86efac' : '#0284c7'
                  }}
                  title={currentEngineConfig?.status === 'published' ? 'Structure is officially published. Click to republish latest marks.' : 'Publish official examination results and make transcripts visible'}
                >
                  <CheckCircle2 size={14} /> {publishingFromGrid ? 'Publishing…' : currentEngineConfig?.status === 'published' ? 'Published ✓ (Republish)' : 'Publish Results'}
                </button>
              )}
            </div>
          </div>

          {/* Grid Selectors */}
          <div className="exam-grid-controls">
            {engineConfigs.length > 1 && (
              <label className="exam-control-label">Structure
                <select
                  className="fx-select exam-control-select"
                  value={selectedConfigId || ''}
                  onChange={e => {
                    setSelectedConfigId(Number(e.target.value));
                    setBump(b => b + 1);
                  }}
                >
                  {engineConfigs.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.status})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="exam-control-label">Class
              <select
                className="fx-select exam-control-select"
                value={gridClassId || ''}
                onChange={e => setGridClassId(Number(e.target.value))}
              >
                {filteredGridClasses.map(c => <option key={c.id} value={c.id}>{c.full_display_name || c.name}</option>)}
              </select>
            </label>
            <label className="exam-control-label">Subject
              <select
                className="fx-select exam-control-select"
                value={gridSubjectId || ''}
                onChange={e => setGridSubjectId(Number(e.target.value))}
              >
                {filteredGridSubjects.map(s => <option key={s.id} value={s.id}>{s.name} {s.code ? `(${s.code})` : ''}</option>)}
              </select>
            </label>
          </div>

          {engineMarksData && (
            <div style={{ padding: '0 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div className="exam-grid-tip">
                <Sparkles size={13} style={{ color: '#6366f1' }} />
                <span>
                  <strong>Spreadsheet mode:</strong> Press <strong>Enter</strong> or <strong>↓</strong> for next student, <strong>A</strong> for Absent, <strong>E</strong> for Exempt. Click anywhere to type immediately.
                </span>
              </div>
            </div>
          )}

          {loading ? (
            <div style={{ padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
              <RefreshCw className="spin" size={24} style={{ margin: '0 auto 12px', display: 'block', color: '#6366f1' }} />
              <div>Loading marks entry grid…</div>
            </div>
          ) : !selectedConfigId || engineConfigs.length === 0 ? (
            <div style={{ padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
              <p style={{ margin: '0 0 12px' }}>No examination structure selected. Create or select an examination structure first.</p>
              {isManager && (
                <button className="primary-btn" onClick={() => setConfigModal(true)} style={{ margin: '0 auto' }}>
                  <Plus size={14} /> Create Examination Structure
                </button>
              )}
            </div>
          ) : !engineMarksData ? (
            <div style={{ padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
              <p>Select a class and subject above to enter marks.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>STUDENT</th>
                    <th style={{ textAlign: 'center', width: 70 }}>ROLL #</th>
                    {(engineMarksData.columns || []).map((col: R) => (
                      <th key={col.id} style={{ minWidth: 120, textAlign: 'center' }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: '#1e293b' }}>{col.name}</div>
                        <div className="exam-col-subtitle">
                          Max {col.max_marks} <span style={{ opacity: 0.5 }}>·</span> {col.weight_percentage}% wt
                        </div>
                      </th>
                    ))}
                    <th style={{ textAlign: 'center', minWidth: 120 }}>NORMALIZED %</th>
                    <th style={{ textAlign: 'center', minWidth: 110 }}>SCALED MARKS</th>
                    <th style={{ textAlign: 'center', minWidth: 110 }}>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {(engineMarksData.students || []).map((st: R, sIdx: number) => (
                    <tr key={st.student_id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar
                            src={st.avatar_image}
                            gender={st.gender}
                            name={st.name}
                            role="student"
                            size={32}
                            showBorder
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', lineHeight: 1.2 }}>{st.name}</div>
                            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                              {st.admission_number || `Roll #${st.roll_number}`}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 600, color: '#64748b' }}>{st.roll_number}</td>
                      {(engineMarksData.columns || []).map((col: R, colIdx: number) => {
                        const termEntry = st.terms?.[col.id] || { marks_obtained: '', result_status: 'recorded' };
                        const rawMarks = termEntry.marks_obtained;
                        const hasVal = rawMarks !== '' && rawMarks !== null && rawMarks !== undefined && !isNaN(parseFloat(rawMarks));
                        const numVal = hasVal ? parseFloat(rawMarks) : null;
                        const maxVal = parseFloat(col.max_marks) || 100;
                        const wtVal = parseFloat(col.weight_percentage) || 0;
                        const termPct = hasVal && numVal !== null ? ((numVal / maxVal) * 100).toFixed(1) : null;
                        const termContr = hasVal && numVal !== null ? ((numVal / maxVal) * wtVal).toFixed(1) : null;
                        const isOverMax = hasVal && numVal !== null && numVal > maxVal;

                        const isAbsent = termEntry.result_status === 'absent';
                        const isExempt = termEntry.result_status === 'exempt' || termEntry.is_exempt;
                        const isIncomplete = termEntry.result_status === 'incomplete';
                        const isSpecialStatus = isAbsent || isExempt || isIncomplete;

                        return (
                          <td
                            key={col.id}
                            className="exam-grid-td"
                            style={{ textAlign: 'center' }}
                            onClick={() => {
                              if (!isSpecialStatus) {
                                const input = document.getElementById(`grid-input-${sIdx}-${colIdx}`) as HTMLInputElement | null;
                                if (input) {
                                  input.focus();
                                  input.select();
                                }
                              }
                            }}
                          >
                            <div className="exam-score-cell">
                              {isSpecialStatus ? (
                                <div className={`exam-special-badge-card ${isAbsent ? 'is-abs' : isExempt ? 'is-exm' : 'is-inc'}`}>
                                  <div className="exam-badge-main">
                                    <span className="exam-badge-dot" />
                                    <span className="exam-badge-title">
                                      {isAbsent ? 'ABSENT' : isExempt ? 'EXEMPT' : 'INCOMPLETE'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    className="exam-badge-clear"
                                    title="Click to clear status and enter score"
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleStatusChange(sIdx, col.id, 'recorded');
                                      setTimeout(() => {
                                        const input = document.getElementById(`grid-input-${sIdx}-${colIdx}`) as HTMLInputElement | null;
                                        if (input) {
                                          input.focus();
                                          input.select();
                                        }
                                      }, 50);
                                    }}
                                  >
                                    <X size={11} />
                                    <span>Clear</span>
                                  </button>
                                </div>
                              ) : (
                                <div className={`exam-score-card ${isOverMax ? 'has-error' : ''}`}>
                                  <div className="exam-score-inner-row">
                                    <input
                                      id={`grid-input-${sIdx}-${colIdx}`}
                                      type="number"
                                      step="any"
                                      min="0"
                                      max={col.max_marks}
                                      placeholder="—"
                                      className="exam-num-input"
                                      value={rawMarks ?? ''}
                                      autoComplete="off"
                                      onFocus={e => e.target.select()}
                                      onKeyDown={e => handleScoreKeyDown(e, sIdx, colIdx, col.id, engineMarksData.students.length)}
                                      onChange={e => handleScoreChange(sIdx, col.id, e.target.value)}
                                    />
                                    <span className="exam-max-denom">/{col.max_marks}</span>
                                    <select
                                      className="exam-status-dropdown"
                                      value={termEntry.result_status === 'not_entered' ? 'recorded' : (termEntry.result_status || 'recorded')}
                                      title="Mark status: Normal Score, Absent (ABS), Exempt (EXM), Incomplete (INC)"
                                      onChange={e => handleStatusChange(sIdx, col.id, e.target.value)}
                                      onClick={e => e.stopPropagation()}
                                    >
                                      <option value="recorded">Score</option>
                                      <option value="absent">ABS</option>
                                      <option value="exempt">EXM</option>
                                      <option value="incomplete">INC</option>
                                    </select>
                                  </div>
                                </div>
                              )}

                              {/* Micro Calculation / Meta */}
                              <div className="exam-cell-meta-bar">
                                {isOverMax ? (
                                  <span className="exam-meta-error">Max is {col.max_marks}!</span>
                                ) : isAbsent ? (
                                  <span className="exam-meta-abs">Assessed 0.0 pts</span>
                                ) : isExempt ? (
                                  <span className="exam-meta-exm">Exempt from wt</span>
                                ) : isIncomplete ? (
                                  <span className="exam-meta-inc">Incomplete</span>
                                ) : hasVal ? (
                                  <span className="exam-meta-active">
                                    <strong>{termPct}%</strong> <span style={{ opacity: 0.4 }}>·</span> {termContr}pts
                                  </span>
                                ) : (
                                  <span className="exam-meta-idle">{col.weight_percentage}% weight</span>
                                )}
                              </div>
                            </div>
                          </td>
                        );
                      })}
                      <td style={{ textAlign: 'center' }}>
                        {st.final_percentage !== null && st.final_percentage !== undefined ? (
                          <div className="exam-score-final-pill complete">
                            <strong>{st.final_percentage}%</strong>
                            <small>100% complete</small>
                          </div>
                        ) : st.current_percentage !== null && st.current_percentage !== undefined ? (
                          <div className="exam-score-final-pill in-progress">
                            <strong>{st.current_percentage}%</strong>
                            <small>{st.assessed_weight}% assessed</small>
                          </div>
                        ) : (
                          <span style={{ color: '#cbd5e1' }}>—</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {st.scaled_marks !== null && st.scaled_marks !== undefined ? (
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                            {st.scaled_marks}
                            <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 500 }}> / {engineMarksData.configuration?.reporting_scale || '100'}</span>
                          </div>
                        ) : (
                          <span style={{ color: '#cbd5e1' }}>—</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {st.completed ? (
                          <span className="pill green" style={{ fontWeight: 700, fontSize: 11, padding: '3px 8px' }}>Complete</span>
                        ) : parseFloat(st.assessed_weight || '0') > 0 ? (
                          <span className="pill blue" style={{ fontWeight: 600, fontSize: 11, padding: '3px 8px' }} title={`Assessed: ${st.assessed_weight}%`}>
                            {st.assessed_weight}% Evaluated
                          </span>
                        ) : (
                          <span className="pill gray" style={{ fontSize: 11, padding: '3px 8px' }}>Pending</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 4. STUDENT ACADEMIC TRANSCRIPTS TAB                          */}
      {/* ------------------------------------------------------------- */}
      {tab === 'transcripts' && (
        <section className="panel hr-panel">
          <div className="panel-head">
            <div>
              <h3>Student Academic Transcripts</h3>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="fx-select"
                value={selectedConfigId || ''}
                onChange={e => {
                  const cfgId = Number(e.target.value);
                  setSelectedConfigId(cfgId);
                  if (transcriptStudentId) loadTranscript(transcriptStudentId, cfgId);
                }}
              >
                {engineConfigs.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.status}){activeCampusId === null && c.school_name ? ` – ${c.school_name}` : ''}
                  </option>
                ))}
              </select>
              <select
                className="fx-select"
                value={transcriptStudentId || ''}
                onChange={e => loadTranscript(Number(e.target.value))}
              >
                <option value="">Select student…</option>
                {enrolledStudents.map(st => (
                  <option key={st.id} value={st.id}>{st.first_name} {st.last_name} ({st.admission_number}){st.school_name ? ` – ${st.school_name}` : ''}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
              <RefreshCw className="spin" size={24} style={{ margin: '0 auto 12px', display: 'block', color: '#6366f1' }} />
              <div>Loading student transcript…</div>
            </div>
          ) : !transcriptData ? (
            <div style={{ padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
              <p>Select an enrolled student from the dropdown above to view their multi-term academic transcript.</p>
            </div>
          ) : (
            <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Student Header Card */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '16px 20px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                <div>
                  <h2 style={{ fontSize: 20, margin: 0, fontWeight: 700 }}>{transcriptData.student.name}</h2>
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    Admission ID: <strong>{transcriptData.student.admission_number}</strong> | Class: <strong>{transcriptData.student.class_name}</strong> | Gender: <span style={{ textTransform: 'capitalize' }}>{transcriptData.student.gender}</span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, textTransform: 'uppercase', color: '#64748b', fontWeight: 600 }}>Final Annual Result</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: transcriptData.summary.completed ? OVERALL_COLOR : '#d97706' }}>
                    {transcriptData.summary.final_annual_percentage !== null ? (
                      `${transcriptData.summary.final_annual_percentage}%`
                    ) : (
                      'Pending'
                    )}
                  </div>
                  {transcriptData.summary.current_performance_percentage !== null && !transcriptData.summary.completed && (
                    <div style={{ fontSize: 12, color: '#d97706' }}>
                      Current Progress: <strong>{transcriptData.summary.current_performance_percentage}%</strong>
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    Method: {transcriptData.summary.weighting_method_used}
                  </div>
                </div>
              </div>

              {/* Subject Breakdown Matrix */}
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>SUBJECT</th>
                      <th>TERM-BY-TERM NORMALIZED CONTRIBUTION</th>
                      <th>WEIGHT ASSESSED</th>
                      <th>CURRENT %</th>
                      <th>FINAL ANNUAL %</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transcriptData.subjects.map((sub: R) => (
                      <tr key={sub.subject_id}>
                        <td>
                          <strong>{sub.subject_name}</strong>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{sub.subject_code}</div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {sub.term_results.map((tr: R, idx: number) => (
                              <div key={idx} style={{ padding: '4px 8px', background: tr.completed ? '#f0fdf4' : '#fffbeb', border: `1px solid ${tr.completed ? '#bbf7d0' : '#fde68a'}`, borderRadius: 6, fontSize: 12 }}>
                                <div style={{ fontWeight: 600, color: '#334155' }}>{tr.component_name}</div>
                                {tr.completed ? (
                                  <div>
                                    <span>{tr.marks_obtained} / {tr.maximum_marks}</span>
                                    <span style={{ color: '#16a34a', marginLeft: 4 }}>({parseFloat(tr.term_percentage).toFixed(1)}%)</span>
                                    <div style={{ fontSize: 10, color: '#64748b' }}>Contr: {parseFloat(tr.contribution).toFixed(1)} pp</div>
                                  </div>
                                ) : (
                                  <span style={{ color: '#d97706', fontSize: 11 }}>Pending</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td>{sub.assessed_weight}%</td>
                        <td>{sub.current_percentage !== null ? `${sub.current_percentage}%` : '–'}</td>
                        <td>
                          {sub.final_percentage !== null ? (
                            <strong style={{ color: OVERALL_COLOR, fontSize: 15 }}>{sub.final_percentage}%</strong>
                          ) : (
                            <span style={{ color: '#d97706' }}>Pending</span>
                          )}
                        </td>
                        <td>
                          {sub.completed ? (
                            <span className="pill green">Complete</span>
                          ) : (
                            <span className="pill amber">Pending</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 5. LEGACY DATE SHEETS & CLASH DETECTION TAB                  */}
      {/* ------------------------------------------------------------- */}
      {tab === 'datesheet' && (
        <section className="panel hr-panel">
          <div className="panel-head">
            <div>
              <h3>Exam Date Sheet & Papers</h3>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                Session:
                <select
                  className="fx-select"
                  value={activeSessionId || ''}
                  onChange={e => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setActiveSessionId(val);
                  }}
                >
                  <option value="">All Sessions (Combined Date Sheet)</option>
                  {sessions.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.status}){s.school_name ? ` – ${s.school_name}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              {isManager && (
                <>
                  <button className="outline-btn" onClick={() => setSessionModal(true)} style={{ fontSize: 13 }}>
                    <Plus size={14} /> New Session
                  </button>
                  <button
                    className="primary-btn"
                    onClick={() => {
                      if (filteredGridClasses.length > 0 && !paperClass) {
                        setPaperClass(String(filteredGridClasses[0].id));
                        const clObj = filteredGridClasses[0];
                        const avail = clObj.school_id ? subjects.filter(s => !s.school_id || s.school_id === clObj.school_id) : subjects;
                        if (avail.length > 0) setPaperSubject(String(avail[0].id));
                      }
                      setPaperModal(true);
                    }}
                  >
                    <Plus size={15} /> Schedule Paper
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="table-scroll">
            {papers.length === 0 ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
                <Calendar size={32} style={{ margin: '0 auto 12px', display: 'block', color: '#94a3b8' }} />
                <div style={{ fontWeight: 600, fontSize: 15, color: '#334155', marginBottom: 4 }}>
                  No exam papers scheduled yet
                </div>
                <p style={{ margin: '0 0 16px', fontSize: 13 }}>
                  Schedule subject exam papers with date, time, duration, room allocation, and clash detection.
                </p>
                {isManager && (
                  <button
                    className="primary-btn"
                    onClick={() => {
                      if (filteredGridClasses.length > 0 && !paperClass) {
                        setPaperClass(String(filteredGridClasses[0].id));
                        const clObj = filteredGridClasses[0];
                        const avail = clObj.school_id ? subjects.filter(s => !s.school_id || s.school_id === clObj.school_id) : subjects;
                        if (avail.length > 0) setPaperSubject(String(avail[0].id));
                      }
                      setPaperModal(true);
                    }}
                    style={{ margin: '0 auto' }}
                  >
                    <Plus size={15} /> Schedule Paper
                  </button>
                )}
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>TIME</th>
                    <th>CLASS</th>
                    <th>SUBJECT</th>
                    <th>DURATION</th>
                    <th>MAX MARKS</th>
                    <th>ROOM</th>
                    <th>INVIGILATOR</th>
                  </tr>
                </thead>
                <tbody>
                  {papers.map(p => (
                    <tr key={p.id}>
                      <td><strong>{p.date}</strong></td>
                      <td>{p.start_time}</td>
                      <td>{p.class_name}</td>
                      <td>{p.subject_name}</td>
                      <td>{p.duration_min} min</td>
                      <td>{p.max_marks}</td>
                      <td>{p.room || '–'}</td>
                      <td>{p.invigilator_name || 'Unassigned'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 6. LEGACY EXAM SESSIONS TAB                                  */}
      {/* ------------------------------------------------------------- */}
      {tab === 'sessions' && (
        <section className="panel hr-panel">
          <div className="panel-head">
            <div><h3>Assessment Terms & Sessions</h3></div>
            {isManager && (
              <button className="primary-btn" onClick={() => setSessionModal(true)}><Plus size={15} /> New Exam Session</button>
            )}
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SESSION NAME</th>
                  <th>ACADEMIC YEAR</th>
                  <th>DATES</th>
                  <th>PAPERS</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(s => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.academic_year_name}</td>
                    <td>{s.start_date} to {s.end_date}</td>
                    <td>{s.papers_count} papers</td>
                    <td>
                      <span className={`pill ${s.status === 'published' ? 'green' : s.status === 'marking' ? 'amber' : 'purple'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {isManager && s.status !== 'published' && (
                          <button className="sm-btn" onClick={() => handlePublishSession(s.id)} style={{ color: '#16a34a' }}>
                            <CheckCircle2 size={13} /> Publish
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 7. GRADING SCALES TAB                                        */}
      {/* ------------------------------------------------------------- */}
      {tab === 'scales' && (
        <section className="panel hr-panel">
          <div className="panel-head">
            <div><h3>Institutional Grading Scales</h3></div>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SCALE NAME</th>
                  <th>DEFAULT</th>
                  <th>BANDS</th>
                </tr>
              </thead>
              <tbody>
                {scales.map(sc => (
                  <tr key={sc.id}>
                    <td><strong>{sc.name}</strong></td>
                    <td>{sc.is_default ? <span className="pill green">Default</span> : <span className="pill">Optional</span>}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {sc.bands.map((b: R) => (
                          <span key={b.id} className="pill purple" style={{ fontSize: 11 }}>
                            {b.letter} ({b.min_percent}%–{b.max_percent}%) : GPA {b.grade_point}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: Create Configurable Examination Structure             */}
      {/* ------------------------------------------------------------- */}
      {configModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 760, width: 'min(760px, 95vw)', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-head">
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>Create Examination Structure</h3>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--text-secondary, #64748b)' }}>
                  Configure assessment terms, weight distribution, and grade calculation policies
                </p>
              </div>
              <button type="button" onClick={() => setConfigModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateConfig} style={{ overflowY: 'auto', flex: 1 }}>
              <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
                {!isSingleCampusRole && (
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary, #334155)' }}>
                    Campus *
                    <select
                      required
                      value={newCfgSchool}
                      onChange={e => {
                        const sc = e.target.value;
                        setNewCfgSchool(sc);
                        setNewCfgClass('');
                      }}
                      style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#fff' }}
                    >
                      <option value="">Select campus…</option>
                      {effectiveCampuses.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </label>
                )}

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary, #334155)' }}>
                  Structure Name *
                  <input
                    type="text"
                    required
                    placeholder="e.g. Class 6 Annual Examination Structure"
                    value={newCfgName}
                    onChange={e => setNewCfgName(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary, #334155)' }}>
                    Academic Year *
                    <select
                      value={newCfgYear}
                      onChange={e => setNewCfgYear(e.target.value)}
                      style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#fff' }}
                    >
                      {years.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}
                    </select>
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary, #334155)' }}>
                    Class Scope (Optional Override)
                    <select
                      value={newCfgClass}
                      onChange={e => setNewCfgClass(e.target.value)}
                      style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#fff' }}
                    >
                      <option value="">All Classes (School Default)</option>
                      {classes
                        .filter(c => !newCfgSchool || !c.school || String(c.school) === newCfgSchool)
                        .map(c => <option key={c.id} value={c.id}>{c.full_display_name || (c.school_name ? `${c.name} (${c.school_name})` : c.name)}</option>)}
                    </select>
                  </label>
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', marginBottom: 12 }}>
                    Grading & Reporting Policies
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary, #334155)' }}>
                      Final Reporting Scale *
                      <input
                        type="number"
                        step="1"
                        min="1"
                        placeholder="100"
                        value={newCfgScale}
                        onChange={e => setNewCfgScale(e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary, #334155)' }}>
                      Passing Percentage (%) *
                      <input
                        type="number"
                        step="1"
                        min="0"
                        max="100"
                        placeholder="40"
                        value={newCfgPassThreshold}
                        onChange={e => setNewCfgPassThreshold(e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary, #334155)' }}>
                      Subject Weighting Standard
                      <div style={{ padding: '9px 12px', borderRadius: 8, background: '#f1f5f9', border: '1px solid #e2e8f0', fontSize: 12, color: '#334155', fontWeight: 600 }}>
                        Equal Subject Weighting (Official Default)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Term Contribution & Subject Maximum Marks Matrix Table (Spec §2) */}
                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                        Examination Terms & Subject Maximum Marks
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        Configure examination terms, term contribution percentages (must total 100%), and independent maximum marks per subject.
                      </div>
                    </div>
                    <span className={`pill ${Math.abs(currentTermWeightsSum - 100) < 0.01 ? 'green' : 'amber'}`} style={{ fontWeight: 700, fontSize: 12 }}>
                      Total Contribution: {currentTermWeightsSum.toFixed(1)}% {Math.abs(currentTermWeightsSum - 100) < 0.01 ? '✓ Valid' : '(Must equal 100%)'}
                    </span>
                  </div>

                  {/* Clarifying labels legend (Spec §2) */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, background: '#f8fafc', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 12, fontSize: 11, color: '#475569', lineHeight: 1.5 }}>
                    <div>
                      <strong style={{ color: '#0f172a' }}>Term contribution (%):</strong> How much the term contributes to the final subject result.
                    </div>
                    <div>
                      <strong style={{ color: '#0f172a' }}>Maximum marks:</strong> The highest mark obtainable in that examination.
                    </div>
                    <div>
                      <strong style={{ color: '#0f172a' }}>Final reporting scale:</strong> The scale used to display the final result (default 100).
                    </div>
                  </div>

                  {/* Matrix Table */}
                  <div className="table-scroll" style={{ border: '1px solid #cbd5e1', borderRadius: 8, maxHeight: 280 }}>
                    <table className="data-table" style={{ fontSize: 12, margin: 0 }}>
                      <thead>
                        <tr style={{ background: '#f1f5f9' }}>
                          <th style={{ minWidth: 150, position: 'sticky', left: 0, background: '#f1f5f9', zIndex: 2 }}>TERM NAME</th>
                          <th style={{ minWidth: 140 }}>TERM CONTRIBUTION (%)</th>
                          {subjects.map(s => (
                            <th key={s.id} style={{ minWidth: 110, textAlign: 'right' }}>
                              {s.name} MAX
                            </th>
                          ))}
                          <th style={{ width: 44 }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {newCfgTerms.map((term, tIdx) => (
                          <tr key={tIdx}>
                            <td style={{ position: 'sticky', left: 0, background: '#fff', zIndex: 1 }}>
                              <input
                                type="text"
                                required
                                placeholder="e.g. First Term"
                                value={term.name}
                                onChange={e => {
                                  const updated = [...newCfgTerms];
                                  updated[tIdx].name = e.target.value;
                                  setNewCfgTerms(updated);
                                }}
                                style={{ width: '100%', boxSizing: 'border-box', padding: '6px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
                              />
                            </td>
                            <td>
                              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  max="100"
                                  required
                                  placeholder="20"
                                  value={term.weight}
                                  onChange={e => {
                                    const updated = [...newCfgTerms];
                                    updated[tIdx].weight = e.target.value;
                                    setNewCfgTerms(updated);
                                  }}
                                  style={{ width: '100%', boxSizing: 'border-box', padding: '6px 20px 6px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', textAlign: 'right' }}
                                />
                                <span style={{ position: 'absolute', right: 6, fontSize: 11, color: '#94a3b8', pointerEvents: 'none' }}>%</span>
                              </div>
                            </td>
                            {subjects.map(s => {
                              const key = `${tIdx}_${s.id}`;
                              const val = termSubjectMaxMarks[key] !== undefined ? termSubjectMaxMarks[key] : (term.default_max || '100');
                              return (
                                <td key={s.id} style={{ textAlign: 'right' }}>
                                  <input
                                    type="number"
                                    step="1"
                                    min="1"
                                    required
                                    placeholder="100"
                                    value={val}
                                    onChange={e => {
                                      const v = e.target.value;
                                      setTermSubjectMaxMarks(prev => ({ ...prev, [key]: v }));
                                    }}
                                    style={{ width: 75, boxSizing: 'border-box', padding: '6px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', textAlign: 'right' }}
                                  />
                                </td>
                              );
                            })}
                            <td>
                              {newCfgTerms.length > 1 ? (
                                <button
                                  type="button"
                                  className="hr-mini danger"
                                  title="Remove term"
                                  style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 6 }}
                                  onClick={() => setNewCfgTerms(newCfgTerms.filter((_, i) => i !== tIdx))}
                                >
                                  <Trash2 size={13} />
                                </button>
                              ) : <div />}
                            </td>
                          </tr>
                        ))}
                        {/* Total Row */}
                        <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                          <td style={{ position: 'sticky', left: 0, background: '#f8fafc', zIndex: 1 }}>
                            <strong>Total</strong>
                          </td>
                          <td>
                            <span className={`pill ${Math.abs(currentTermWeightsSum - 100) < 0.01 ? 'green' : 'amber'}`} style={{ fontSize: 12, display: 'inline-block' }}>
                              {currentTermWeightsSum.toFixed(1)}%
                            </span>
                          </td>
                          {subjects.map(s => (
                            <td key={s.id} style={{ textAlign: 'right', color: '#94a3b8', fontSize: 11 }}>—</td>
                          ))}
                          <td></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    className="outline-btn"
                    style={{ fontSize: 12, padding: '7px 14px', marginTop: 12 }}
                    onClick={() => {
                      const nextIdx = newCfgTerms.length;
                      setNewCfgTerms([...newCfgTerms, { name: `Term ${nextIdx + 1}`, weight: '0.00', default_max: '100.00' }]);
                    }}
                  >
                    <Plus size={13} /> Add Examination Term
                  </button>
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10, background: '#fafbfc', borderBottomLeftRadius: 18, borderBottomRightRadius: 18 }}>
                <button type="button" className="outline-btn" onClick={() => setConfigModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn">Create Examination Structure</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Legacy Session Modal */}
      {sessionModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <h3>Create Exam Session</h3>
              <button onClick={() => setSessionModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateSession}>
              <div className="modal-fields">
                <label>Session Name *
                  <input type="text" placeholder="e.g. Mid-Term Assessment 2026-2027" required value={newSessionName} onChange={e => setNewSessionName(e.target.value)} />
                </label>
                <label>Reporting Period Code
                  <input type="text" placeholder="e.g. Term 1" value={newSessionPeriod} onChange={e => setNewSessionPeriod(e.target.value)} />
                </label>
                <label>Start Date *
                  <input type="date" required value={newSessionStart} onChange={e => setNewSessionStart(e.target.value)} />
                </label>
                <label>End Date *
                  <input type="date" required value={newSessionEnd} onChange={e => setNewSessionEnd(e.target.value)} />
                </label>
              </div>
              <div className="modal-footer" style={{ marginTop: 20, padding: '16px 24px 22px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="outline-btn" onClick={() => setSessionModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn">Create Session</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Legacy Paper Schedule Modal */}
      {paperModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <h3>Schedule Exam Paper</h3>
              <button onClick={() => setPaperModal(false)}><X size={18} /></button>
            </div>
            {clashError && (
              <div style={{ margin: '12px 16px 0', padding: 12, background: 'rgba(220, 38, 38, 0.1)', color: '#dc2626', borderRadius: 6, fontSize: 13, display: 'flex', gap: 8 }}>
                <ShieldAlert size={18} /> <span>{clashError}</span>
              </div>
            )}
            <form onSubmit={handleCreatePaper}>
              <div className="modal-fields">
                <label>Exam Session
                  <select
                    value={activeSessionId || ''}
                    onChange={e => setActiveSessionId(e.target.value ? Number(e.target.value) : null)}
                  >
                    {sessions.length > 0 ? (
                      sessions.map(s => (
                        <option key={s.id} value={s.id}>{s.name} ({s.status}){s.school_name ? ` – ${s.school_name}` : ''}</option>
                      ))
                    ) : (
                      <option value="">Auto-create session for campus</option>
                    )}
                  </select>
                </label>
                <label>Class *
                  <select required value={paperClass} onChange={e => {
                    const cid = e.target.value;
                    setPaperClass(cid);
                    const clObj = classes.find(c => String(c.id) === String(cid));
                    if (clObj?.school_id) {
                      const avail = subjects.filter(s => !s.school_id || s.school_id === clObj.school_id);
                      if (avail.length > 0 && (!paperSubject || !avail.some(s => String(s.id) === String(paperSubject)))) {
                        setPaperSubject(String(avail[0].id));
                      }
                    }
                  }}>
                    <option value="">Select class…</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.full_display_name || (c.school_name ? `${c.name} (${c.school_name})` : c.name)}</option>)}
                  </select>
                </label>
                <label>Subject *
                  <select required value={paperSubject} onChange={e => setPaperSubject(e.target.value)}>
                    <option value="">Select subject…</option>
                    {(() => {
                      const clObj = classes.find(c => String(c.id) === String(paperClass));
                      const subjList = clObj?.school_id
                        ? subjects.filter(s => !s.school_id || s.school_id === clObj.school_id)
                        : subjects;
                      return subjList.map(s => (
                        <option key={s.id} value={s.id}>{s.name} ({s.code || ''}){s.school_name ? ` - ${s.school_name}` : ''}</option>
                      ));
                    })()}
                  </select>
                </label>
                <label>Date *
                  <input type="date" required value={paperDate} onChange={e => setPaperDate(e.target.value)} />
                </label>
                <label>Start Time (HH:MM) *
                  <input type="time" required value={paperTime} onChange={e => setPaperTime(e.target.value)} />
                </label>
                <label>Duration (Minutes) *
                  <input type="number" min="15" max="480" required value={paperDuration} onChange={e => setPaperDuration(e.target.value)} />
                </label>
                <label>Maximum Marks *
                  <input type="number" step="0.5" min="1" required value={paperMaxMarks} onChange={e => setPaperMaxMarks(e.target.value)} />
                </label>
                <label>Room / Hall (optional)
                  <input type="text" placeholder="e.g. Main Hall" value={paperRoom} onChange={e => setPaperRoom(e.target.value)} />
                </label>
                <label>Invigilator (optional)
                  <select value={paperInvigilator} onChange={e => setPaperInvigilator(e.target.value)}>
                    <option value="">Unassigned</option>
                    {staffList.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
                  </select>
                </label>
              </div>
              <div className="modal-footer" style={{ marginTop: 20, padding: '16px 24px 22px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="outline-btn" onClick={() => setPaperModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn">Schedule Paper</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
