// shared/scoring.js — score calculation engine

function distributeScores(numLevels, maxScore, method) {
  if (numLevels <= 1) return [0];

  const scores = new Array(numLevels).fill(0);
  scores[0] = 0;

  if (method === 'equal' || method === 'linear') {
    for (let i = 1; i < numLevels; i++) {
      scores[i] = Math.round((maxScore / (numLevels - 1)) * i * 100) / 100;
    }
    scores[numLevels - 1] = maxScore;
    return scores;
  }

  if (method === 'fibonacci') {
    if (numLevels === 2) {
      return [0, maxScore];
    }
    const fibCount = numLevels - 1;
    const fibs = [1, 1];
    while (fibs.length < fibCount) {
      fibs.push(fibs[fibs.length - 1] + fibs[fibs.length - 2]);
    }
    const fibSlice = fibs.slice(0, fibCount);
    const fibSum = fibSlice.reduce((s, v) => s + v, 0);
    let cumulative = 0;
    for (let i = 1; i < numLevels; i++) {
      cumulative += fibSlice[i - 1];
      scores[i] = Math.round((cumulative / fibSum) * maxScore * 100) / 100;
    }
    scores[numLevels - 1] = maxScore;
    return scores;
  }

  // manual — return uniform as default placeholder
  for (let i = 1; i < numLevels; i++) {
    scores[i] = Math.round((maxScore / (numLevels - 1)) * i * 100) / 100;
  }
  return scores;
}

function scoreNumeric(habit, value) {
  if (!habit.numericConfig) return 0;
  const { minValue = 0, maxValue, scoringCurve } = habit.numericConfig;
  const maxScore = habit.maxScore;

  const v = clamp(Number(value) || 0, minValue, maxValue);
  const range = maxValue - minValue;
  if (range <= 0) return maxScore;

  let normalized;
  if (scoringCurve === 'log') {
    normalized = Math.log(v - minValue + 1) / Math.log(range + 1);
  } else {
    normalized = (v - minValue) / range;
  }

  return Math.round(clamp(normalized * maxScore, 0, maxScore) * 100) / 100;
}

function scoreMultiLevel(habit, levelIndex) {
  if (!habit.levels || habit.levels.length === 0) return 0;
  const idx = clamp(Number(levelIndex) || 0, 0, habit.levels.length - 1);
  return habit.levels[idx].score || 0;
}

function calculateHabitScore(habit, logEntry) {
  if (!logEntry) return 0;
  if (habit.type === 'binary') {
    return logEntry.value ? habit.maxScore : 0;
  }
  if (habit.type === 'multilevel') {
    return scoreMultiLevel(habit, logEntry.value);
  }
  if (habit.type === 'numeric') {
    return scoreNumeric(habit, logEntry.value);
  }
  return 0;
}

function calculateDailyScore(habits, dailyLog) {
  if (!habits || habits.length === 0) return null;

  const positiveHabits = habits.filter(h => !h.isNegative);
  const totalPositiveWeight = positiveHabits.reduce((s, h) => s + (h.weight || 1), 0);

  if (totalPositiveWeight === 0) return 0;

  let weightedSum = 0;
  for (const habit of habits) {
    const entry = dailyLog ? dailyLog[habit.id] : null;
    const score = entry ? (entry.score || 0) : 0;
    const maxScore = habit.maxScore || 1;
    const normalizedContribution = (score / maxScore) * (habit.weight || 1);

    if (habit.isNegative) {
      weightedSum -= normalizedContribution;
    } else {
      weightedSum += normalizedContribution;
    }
  }

  return Math.round(clamp((weightedSum / totalPositiveWeight) * 100, 0, 100) * 10) / 10;
}

function getScoreColor(score) {
  if (score === null || score === undefined) return '#6b7280';
  if (score >= 80) return '#22c55e';
  if (score >= 60) return '#84cc16';
  if (score >= 40) return '#f59e0b';
  if (score >= 20) return '#f97316';
  return '#ef4444';
}
