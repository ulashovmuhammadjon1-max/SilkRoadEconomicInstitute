/** Shared competition UI constants (safe for client and server). */
export const TEAM_COLORS = ["#FF7A1A", "#14B8A6", "#FFC83D", "#FF6B5B", "#A594FF", "#4CC9F0", "#F78FC6", "#9EE493", "#FFB36B", "#7FE0D8"] as const;
export const teamColor = (i: number) => TEAM_COLORS[((i % TEAM_COLORS.length) + TEAM_COLORS.length) % TEAM_COLORS.length];

export const CRITERIA = [
  { key: "understanding", label: "Understanding of the economic problem", max: 20 },
  { key: "reasoning", label: "Economic reasoning and analytical depth", max: 25 },
  { key: "feasibility", label: "Feasibility of proposed policies", max: 25 },
  { key: "creativity", label: "Creativity and originality", max: 15 },
  { key: "presentation", label: "Presentation and communication", max: 15 },
] as const;
export type CriterionKey = (typeof CRITERIA)[number]["key"];

export const WORKSPACE_FIELDS = [
  { key: "problem", label: "The main problem", hint: "What exactly is wrong, and for whom?" },
  { key: "causes", label: "Causes", hint: "Why is it happening? Separate symptoms from causes." },
  { key: "policies", label: "Proposed economic policies", hint: "What should be done, by whom, and how?" },
  { key: "outcomes", label: "Expected outcomes", hint: "What changes if it works? Who benefits?" },
  { key: "risks", label: "Disadvantages and unintended consequences", hint: "What could go wrong? Who might lose?" },
] as const;
export type WorkspaceKey = (typeof WORKSPACE_FIELDS)[number]["key"];

export const SUBMISSION_FIELDS = [
  { key: "main_problem", label: "Main economic problem", from: "problem" },
  { key: "policy", label: "Proposed policy intervention", from: "policies" },
  { key: "reasoning", label: "Economic reasoning", from: "causes" },
  { key: "outcomes", label: "Expected outcomes", from: "outcomes" },
  { key: "limitations", label: "Possible limitations", from: "risks" },
] as const;

export const AWARD_LABEL = { first: "First Place", second: "Second Place", third: "Third Place", participation: "Certificate of Participation" } as const;
