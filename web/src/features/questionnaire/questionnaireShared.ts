export type QuestionnaireQuestionType = "likert" | "scenario" | "forced_choice";

export type QuestionnaireQuestion = {
  id: string;
  dimension: string;
  type: string | null;
  prompt: string;
  sort_order: number;
  is_active?: boolean;
  category?: string | null;
  optionA?: string | null;
  optionB?: string | null;
  option_a?: string | null;
  option_b?: string | null;
};

