function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function validateCalendarRecords(records) {
  if (!Array.isArray(records) || records.some((record) => !record || typeof record !== 'object' || Array.isArray(record))) {
    throw new Error('Invalid calendar records');
  }
  return records;
}

function buildCalendarEvents(applications, exams) {
  const events = [];
  for (const application of applications) {
    if (!application.followUpAt) continue;
    const date = new Date(application.followUpAt);
    if (!Number.isFinite(date.getTime())) continue;
    events.push({
      id: `application:${application.id}`,
      date: localDateKey(date),
      title: application.role,
      detail: application.company,
      type: 'follow-up',
    });
  }
  for (const exam of exams) {
    if (!isDateKey(exam.deadline)) continue;
    events.push({
      id: `exam:${exam.id}`,
      date: exam.deadline,
      title: exam.name,
      detail: exam.sourceName,
      type: 'deadline',
    });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || String(a.title).localeCompare(String(b.title)));
}

function globalJobDates(jobs, field) {
  return jobs.filter((job) => job[field] && Number.isFinite(Date.parse(job[field])))
    .map((job) => ({ ...job, date: localDateKey(new Date(job[field])) }))
    .sort((a, b) => Date.parse(a[field]) - Date.parse(b[field]));
}

function globalJobDeadlines(jobs) {
  return globalJobDates(jobs, 'deadline');
}

function globalJobOpenings(jobs) {
  return globalJobDates(jobs, 'publishedAt');
}

module.exports = { localDateKey, buildCalendarEvents, validateCalendarRecords, globalJobDeadlines, globalJobOpenings };
