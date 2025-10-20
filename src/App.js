import './App.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ERROR_MESSAGES,
  SUCCESS_MESSAGE_LINES,
  UI_TEXT,
} from './constants/messages';

const APPS_SCRIPT_URL = (process.env.REACT_APP_APPS_SCRIPT_URL || '').trim();

const DAY_ORDER = ['월', '화', '수', '목', '금', '토', '일'];
const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

const parseISODate = (isoDate) => {
  if (!isoDate) {
    return null;
  }
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const formatISODate = (date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const startOfWeek = (date) => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const diff = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - diff);
  return copy;
};

const addDays = (date, days) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
};

const formatDisplayDate = (date, dayLabel) =>
  `${date.getMonth() + 1}월 ${date.getDate()}일 (${
    dayLabel ?? DAY_LABELS[date.getDay()]
  })`;

const formatWeekRange = (startDate, endDate) =>
  `${startDate.getFullYear()}년 ${startDate.getMonth() + 1}월 ${startDate.getDate()}일 ~ ${
    endDate.getMonth() + 1
  }월 ${endDate.getDate()}일`;

const parseTools = (tools) =>
  (tools ?? []).map((tool) =>
    typeof tool === 'string'
      ? { id: tool, label: tool }
      : {
          id: tool.id ?? tool.label ?? tool.name ?? tool.value ?? '',
          label: tool.label ?? tool.name ?? tool.id ?? '',
        }
  );

async function requestAppsScript(options = {}) {
  if (!APPS_SCRIPT_URL) {
    throw new Error(ERROR_MESSAGES.missingUrl);
  }

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'GET',
    ...options,
  });

  const raw = await response.text();
  let data = {};

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch (error) {
    throw new Error(ERROR_MESSAGES.parseError);
  }

  const statusCode =
    typeof data.status === 'number' ? data.status : response.status;

  if (!response.ok || statusCode >= 400) {
    throw new Error(data?.error || ERROR_MESSAGES.requestFailed(statusCode));
  }

  return data;
}

const fetchReservationData = () => requestAppsScript();

const createReservation = (payload) =>
  requestAppsScript({
    method: 'POST',
    body: new URLSearchParams(payload),
  });

const getUniqueTimes = (schedule) => {
  const timeSet = new Set();
  schedule.forEach((day) => {
    (day.slots ?? []).forEach((slot) => {
      if (slot?.time) {
        timeSet.add(slot.time);
      }
    });
  });

  return Array.from(timeSet).sort((a, b) => a.localeCompare(b));
};

const groupScheduleByWeeks = (schedule) => {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    return [];
  }

  const weeksMap = new Map();
  schedule.forEach((day) => {
    if (!day?.date) {
      return;
    }
    const dateObj = parseISODate(day.date);
    if (!dateObj) {
      return;
    }
    const weekStart = startOfWeek(dateObj);
    const key = formatISODate(weekStart);
    if (!weeksMap.has(key)) {
      weeksMap.set(key, { startDate: weekStart, days: [] });
    }
    weeksMap.get(key).days.push(day);
  });

  return Array.from(weeksMap.values())
    .sort((a, b) => a.startDate - b.startDate)
    .map((week) => {
      const startDate = new Date(week.startDate);
      const endDate = addDays(startDate, 6);
      const orderedDays = DAY_ORDER.map((label, index) => {
        const existing = week.days.find((day) => day.dayLabel === label);
        if (existing) {
          return existing;
        }
        const placeholderDate = addDays(startDate, index);
        return {
          date: formatISODate(placeholderDate),
          dayLabel: label,
          displayDate: formatDisplayDate(placeholderDate, label),
          slots: [],
          isPlaceholder: true,
        };
      });

      return {
        startDate,
        endDate,
        title: formatWeekRange(startDate, endDate),
        days: orderedDays,
      };
    });
};

const buildSlotSummary = (day, slot, toolLabel) => {
  if (!day || !slot) {
    return UI_TEXT.summary.placeholder;
  }

  const parts = [`${day.displayDate} ${slot.time}`];
  if (slot.staff?.length) {
    parts.push(`${UI_TEXT.summary.staffLabel}: ${slot.staff.join(' · ')}`);
  }
  if (toolLabel) {
    parts.push(`${UI_TEXT.summary.toolLabel}: ${toolLabel}`);
  }

  return parts.join(' · ');
};

const getToolLabel = (toolOptions, toolId) =>
  toolOptions.find((tool) => tool.id === toolId)?.label ?? '';

function App() {
  const [schedule, setSchedule] = useState([]);
  const [tools, setTools] = useState([]);
  const [metadata, setMetadata] = useState(null);
  const [selectedTool, setSelectedTool] = useState('');
  const [selectedSlotKey, setSelectedSlotKey] = useState(null);
  const [currentWeekIndex, setCurrentWeekIndex] = useState(0);
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const hasValidConfig = useMemo(
    () =>
      Boolean(APPS_SCRIPT_URL) && !APPS_SCRIPT_URL.includes('DEPLOYMENT_ID'),
    []
  );

  const toolOptions = useMemo(() => parseTools(tools), [tools]);
  const weeks = useMemo(() => groupScheduleByWeeks(schedule), [schedule]);
  const times = useMemo(() => getUniqueTimes(schedule), [schedule]);

  const activeWeek = weeks[currentWeekIndex] ?? null;
  const activeWeekDays = activeWeek?.days ?? [];

  const selectedDay = useMemo(() => {
    if (!selectedSlotKey) {
      return null;
    }
    return schedule.find((day) => day.date === selectedSlotKey.date) ?? null;
  }, [schedule, selectedSlotKey]);

  const selectedSlot = useMemo(() => {
    if (!selectedDay || !selectedSlotKey) {
      return null;
    }
    return (
      selectedDay.slots?.find((slot) => slot.time === selectedSlotKey.time) ??
      null
    );
  }, [selectedDay, selectedSlotKey]);

  const selectedToolLabel = useMemo(
    () => getToolLabel(toolOptions, selectedTool),
    [toolOptions, selectedTool]
  );

  const reservationSummary = useMemo(
    () => buildSlotSummary(selectedDay, selectedSlot, selectedToolLabel),
    [selectedDay, selectedSlot, selectedToolLabel]
  );

  const applyData = useCallback((payload) => {
    if (!payload) {
      return;
    }
    setSchedule(payload.schedule ?? []);
    setTools(payload.tools ?? []);
    setMetadata(payload.metadata ?? null);
  }, []);

  const loadData = useCallback(async () => {
    if (!hasValidConfig) {
      setError(ERROR_MESSAGES.configMissing);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetchReservationData();
      applyData(response);
      setError('');
    } catch (err) {
      setError(err.message ?? ERROR_MESSAGES.fetchFailed);
    } finally {
      setIsLoading(false);
    }
  }, [applyData, hasValidConfig]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!toolOptions.length) {
      if (selectedTool) {
        setSelectedTool('');
      }
      return;
    }

    const hasCurrent = toolOptions.some((tool) => tool.id === selectedTool);
    if (!hasCurrent && selectedTool) {
      setSelectedTool('');
    }
  }, [toolOptions, selectedTool]);

  useEffect(() => {
    if (currentWeekIndex > weeks.length - 1) {
      const nextIndex = Math.max(weeks.length - 1, 0);
      if (nextIndex !== currentWeekIndex) {
        setCurrentWeekIndex(nextIndex);
      }
    }
  }, [weeks.length, currentWeekIndex]);

  useEffect(() => {
    if (!selectedSlotKey) {
      return;
    }

    const slot = selectedSlot;
    const selectable = slot && slot.reservable && !slot.isPast;

    if (!selectable) {
      setSelectedSlotKey(null);
    }
  }, [selectedSlot, selectedSlotKey]);

  const handleSlotSelect = (day, slot) => {
    if (!slot) {
      return;
    }

    const selectable = slot.reservable && !slot.isPast;

    if (!selectable) {
      return;
    }

    setSelectedSlotKey({ date: day.date, time: slot.time });
    setError('');
  };

  const handleReservation = async () => {
    if (!hasValidConfig) {
      setError(ERROR_MESSAGES.configMissing);
      return;
    }

    if (!selectedSlotKey || !selectedSlot) {
      setError(ERROR_MESSAGES.slotNotSelected);
      return;
    }

    if (!selectedTool) {
      setError(ERROR_MESSAGES.toolNotSelected);
      return;
    }

    if (!name.trim()) {
      setError(ERROR_MESSAGES.nameRequired);
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await createReservation({
        name: name.trim(),
        date: selectedSlotKey.date,
        time: selectedSlotKey.time,
        tool: selectedTool,
      });

      applyData(response);
      setSelectedSlotKey(null);
      setName('');
      setIsModalOpen(true);
    } catch (err) {
      setError(err.message ?? ERROR_MESSAGES.saveFailed);
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeModal = () => setIsModalOpen(false);

  const goToPreviousWeek = () => {
    setCurrentWeekIndex((index) => Math.max(index - 1, 0));
  };

  const goToNextWeek = () => {
    setCurrentWeekIndex((index) =>
      Math.min(index + 1, Math.max(weeks.length - 1, 0))
    );
  };

  const canGoPrevious = currentWeekIndex > 0;
  const canGoNext = currentWeekIndex < weeks.length - 1;

  return (
    <div className="App">
      <header className="page-header">
        <h1>{UI_TEXT.appTitle}</h1>
        {metadata && (
          <p className="page-subtitle">
            {UI_TEXT.availabilityLabel}&nbsp;
            <span>
              {metadata.startDate} ~ {metadata.endDate}
            </span>
          </p>
        )}
      </header>

      {error && (
        <div className="app-banner app-banner--error">
          <span>{error}</span>
          <button
            type="button"
            aria-label={UI_TEXT.aria.closeErrorBanner}
            onClick={() => setError('')}
          >
            ×
          </button>
        </div>
      )}

      <div className="layout">
        <section className="schedule-panel">
          <div className="panel-heading">
            <h2>{UI_TEXT.scheduleSectionTitle}</h2>
          </div>

          <div className="week-nav">
            <button
              type="button"
              onClick={goToPreviousWeek}
              disabled={!canGoPrevious}
              aria-label={UI_TEXT.schedule.prevWeekAria}
            >
              {UI_TEXT.schedule.prevSymbol}
            </button>
            <div className="week-nav__title">
              {activeWeek
                ? formatWeekRange(activeWeek.startDate, activeWeek.endDate)
                : UI_TEXT.schedule.noWeek}
            </div>
            <button
              type="button"
              onClick={goToNextWeek}
              disabled={!canGoNext}
              aria-label={UI_TEXT.schedule.nextWeekAria}
            >
              {UI_TEXT.schedule.nextSymbol}
            </button>
          </div>

          {isLoading ? (
            <div className="panel-state">{UI_TEXT.schedule.loading}</div>
          ) : !activeWeek ? (
            <div className="panel-state">{UI_TEXT.schedule.empty}</div>
          ) : (
            <div className="week-section">
              <div className="schedule-table-wrapper">
                <table className="schedule-table">
                  <thead>
                    <tr>
                      <th>{UI_TEXT.schedule.timeHeader}</th>
                      {activeWeekDays.map((day) => (
                        <th key={day.date}>
                          <span className="day-label">{day.dayLabel}</span>
                          <span className="day-date">
                            {day.displayDate.replace(/\s*\([^)]*\)\s*/, '')}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {times.map((time) => (
                      <tr key={`${activeWeek.startDate.toISOString()}-${time}`}>
                        <th>
                          <span className="time-label">{time}</span>
                        </th>
                        {activeWeekDays.map((day) => {
                          const slot =
                            day.slots?.find((item) => item.time === time) ??
                            null;
                          const isSelected =
                            selectedSlotKey?.date === day.date &&
                            selectedSlotKey?.time === time;
                          const isSelectable =
                            slot && slot.reservable && !slot.isPast;

                          const className = [
                            'slot-button',
                            !slot && 'slot-button--empty',
                            slot && !slot.reservable && 'slot-button--offline',
                            slot?.isPast && 'slot-button--past',
                            isSelected && 'slot-button--selected',
                            !isSelectable && 'slot-button--disabled',
                          ]
                            .filter(Boolean)
                            .join(' ');

                          let stateKey = 'closed';
                          let label = UI_TEXT.schedule.slotStates.closed;

                          if (!slot) {
                            stateKey = 'empty';
                            label = UI_TEXT.schedule.slotStates.empty;
                          } else if (slot.isPast) {
                            stateKey = 'past';
                            label = UI_TEXT.schedule.slotStates.past;
                          } else if (!slot.reservable) {
                            stateKey = 'closed';
                            label = UI_TEXT.schedule.slotStates.closed;
                          } else {
                            stateKey = 'open';
                            label = UI_TEXT.schedule.slotStates.open;
                          }

                          const mobileLabel =
                            UI_TEXT.schedule.mobileLabels[stateKey] || '';

                          return (
                            <td key={`${day.date}-${time}`}>
                              <button
                                type="button"
                                className={className}
                                onClick={() => handleSlotSelect(day, slot)}
                                disabled={!isSelectable}
                                data-state={stateKey}
                                data-mobile-label={mobileLabel}
                              >
                                <span className="slot-button__label">
                                  {label}
                                </span>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <aside className="reservation-panel">
          <h2>{UI_TEXT.forms.reservationSectionTitle}</h2>
          <p className="reservation-summary">{reservationSummary}</p>

          <div className="form-group">
            <label htmlFor="tool-select">{UI_TEXT.forms.toolLabel}</label>
            <select
              id="tool-select"
              value={selectedTool}
              onChange={(event) => setSelectedTool(event.target.value)}
              disabled={isSubmitting || !toolOptions.length}
            >
              <option value="" disabled={toolOptions.length === 0}>
                {toolOptions.length
                  ? UI_TEXT.forms.toolPlaceholder
                  : UI_TEXT.forms.toolEmptyOption}
              </option>
              {toolOptions.map((tool) => (
                <option key={tool.id} value={tool.id}>
                  {tool.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="name-input">{UI_TEXT.forms.nameLabel}</label>
            <input
              id="name-input"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={UI_TEXT.forms.namePlaceholder}
              disabled={isSubmitting}
            />
          </div>

          <div className="reservation-note">{UI_TEXT.note}</div>

          <button
            type="button"
            className="primary-button"
            onClick={handleReservation}
            disabled={
              isSubmitting ||
              !selectedSlotKey ||
              !selectedSlot ||
              !name.trim() ||
              !selectedTool
            }
          >
            {isSubmitting ? UI_TEXT.buttons.submitting : UI_TEXT.buttons.submit}
          </button>

          <div className="contact-box">
            <h3>{UI_TEXT.contact.title}</h3>
            <p>{UI_TEXT.contact.body}</p>
            <p className="contact-staff">{UI_TEXT.contact.staff}</p>
          </div>
        </aside>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reservation-modal-title"
          >
            <h2 id="reservation-modal-title">{UI_TEXT.modal.title}</h2>
            <div className="modal-body">
              {SUCCESS_MESSAGE_LINES.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" onClick={closeModal}>
                {UI_TEXT.modal.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
