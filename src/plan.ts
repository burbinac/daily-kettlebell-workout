// The 7-day plan: one workout per weekday, run by the coach-led session.
// Each day lists circuit A then circuit B; the session repeats the list for PLAN_ROUNDS rounds.
// Every move uses a name that has a coach clip and a picture, so no move shows a blank demo.
// Amounts use the session's wording: "8 reps", "5 reps each side", "5 each way", "15 sec each side".

export interface PlanMove {
  name: string;
  amount: string;
}

export interface PlanDay {
  id: number;
  weekday: string;
  title: string;
  moves: PlanMove[];
}

// Moves done without the kettlebell: the Done screen's bell weight is not logged for them.
export const NO_BELL_MOVES: string[] = ["Bodyweight squat", "Hip hinge, no weight", "Arm circles", "Hamstring stretch", "Hip flexor stretch", "Chest and shoulder stretch"];

export const PLAN_ROUNDS = 2;
export const PLAN_REST_SEC = 45;

function move(name: string, amount: string): PlanMove {
  return { name, amount };
}

export const PLAN_DAYS: PlanDay[] = [
  {
    id: 1,
    weekday: "Mon",
    title: "Hinge & Legs",
    moves: [
      move("Kettlebell deadlift", "8 reps"),
      move("Goblet squat", "8 reps"),
      move("Hip bridge", "10 reps"),
      move("Two-hand swing", "10 reps"),
      move("Goblet squat", "5 reps"),
      move("Suitcase carry", "15 sec each side"),
    ],
  },
  {
    id: 2,
    weekday: "Tue",
    title: "Push & Core",
    moves: [
      move("Overhead press", "5 reps each side"),
      move("Halo", "5 each way"),
      move("Plank pull-through", "4 reps each side"),
      move("Two-hand swing", "10 reps"),
      move("Goblet squat", "6 reps"),
      move("Hip bridge", "10 reps"),
    ],
  },
  {
    id: 3,
    weekday: "Wed",
    title: "Pull & Carry",
    moves: [
      move("Deadlift to row", "6 reps each side"),
      move("Kettlebell deadlift", "8 reps"),
      move("Suitcase carry", "15 sec each side"),
      move("Two-hand swing", "10 reps"),
      move("Plank pull-through", "4 reps each side"),
      move("Hip bridge", "10 reps"),
    ],
  },
  {
    id: 4,
    weekday: "Thu",
    title: "Mobility flow",
    moves: [
      move("Halo", "5 each way"),
      move("Bodyweight squat", "8 reps"),
      move("Hip bridge", "10 reps"),
      move("Hip hinge, no weight", "8 reps"),
      move("Arm circles", "10 each way"),
      move("Hamstring stretch", "20 sec each leg"),
    ],
  },
  {
    id: 5,
    weekday: "Fri",
    title: "Full-body fundamentals",
    moves: [
      move("Two-hand swing", "10 reps"),
      move("Goblet squat", "6 reps"),
      move("Overhead press", "4 reps each side"),
      move("Kettlebell deadlift", "8 reps"),
      move("Deadlift to row", "5 reps each side"),
      move("Suitcase carry", "15 sec each side"),
    ],
  },
  {
    id: 6,
    weekday: "Sat",
    title: "Squat & Core",
    moves: [
      move("Goblet squat", "8 reps"),
      move("Plank pull-through", "4 reps each side"),
      move("Bodyweight squat", "10 reps"),
      move("Goblet squat", "5 reps"),
      move("Halo", "5 each way"),
      move("Hip bridge", "12 reps"),
    ],
  },
  {
    id: 7,
    weekday: "Sun",
    title: "Easy reset",
    moves: [
      move("Hip hinge, no weight", "8 reps"),
      move("Halo", "5 each way"),
      move("Arm circles", "10 each way"),
      move("Bodyweight squat", "8 reps"),
      move("Hip bridge", "10 reps"),
      move("Hip flexor stretch", "20 sec each side"),
    ],
  },
];

// Monday is Day 1 and Sunday is Day 7.
export function planDayFor(date: Date): PlanDay {
  return PLAN_DAYS[(date.getDay() + 6) % 7];
}

export function planDay(id: number): PlanDay {
  return PLAN_DAYS.find((d) => d.id === id) || PLAN_DAYS[0];
}
