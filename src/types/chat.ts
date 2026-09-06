// type for messagerole and runaexpression
export type MessageRole = "runa" | "user";

export type RunaExpression =
  | "Frowns"
  | "Happy"
  | "Neutral"
  | "Pouts"
  | "Surprised"
  | "Taking Notes"
  | "Thinking"
  | "Waves"
  | "Yawns";

// chat and msg interface
export interface Chat {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: number;
  chat_id: number;
  role: MessageRole;
  text: string;
  created_at: string;
  expression: RunaExpression | null ;
}

//definer
export interface NewChat {
  title: string;
}

export interface NewMessage {
  chatId: number;
  role: MessageRole;
  text: string;
  expression: RunaExpression | null;
}