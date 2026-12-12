import {starsFor,updateDailyGoal,goalProgress,updateStreak,currentStreak} from '../domain/gamification.js';

export const itemKey = item => item.kind + ':' + item.id;
export const hasWorkNow = item => !item.paused && !item.archived && Boolean(item.review || item.fresh || item.resume);
export const stoppedOn = (item,date) => item.kind === 'memo' && item.programme.endedEarlyOn === date;

// A paused day is not a completed goal. Keep yesterday's streak on rest days.
export function dailyStatus(db, items, date) {
  const active = items.filter(p => !p.paused && !p.archived);
  const pending = active.filter(p => hasWorkNow(p) || stoppedOn(p,date));
  const touched = p => p.kind === 'memo' ? p.programme.lastStudyOn === date : p.studiedToday;
  const planned = active.filter(p => pending.includes(p) || touched(p)).map(itemKey);
  const goal = updateDailyGoal(db.dailyGoal, date, planned);
  const progress = goalProgress(goal, pending.map(itemKey), active.map(itemKey));
  const rest = progress.total === 0 && active.length > 0;
  const streak = updateStreak(db.streak, date, {complete:progress.complete, rest});
  const changed = goal !== db.dailyGoal || streak !== db.streak;
  const litBefore = db.streak?.last === date && db.streak?.restOn !== date;
  return {
    next: changed ? {...db, dailyGoal:goal, streak} : db,
    lit: changed && progress.complete && streak.last === date && !litBefore,
    play: {progress, streak:currentStreak(streak,date), starsToday:starsFor(db.programs,date), starsTotal:starsFor(db.programs)}
  };
}
