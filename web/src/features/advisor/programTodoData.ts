import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { parseProgramTodos, type ProgramTodo } from "@/features/advisor/programTodoModel";

/** Der eigene Stand je Programm (nur die eigenen Daten, nur ja/nein); leer, wenn die Person in keinem Programm ist oder der Aufruf scheitert. */
export async function getMyProgramTodos(client: SupabaseClient): Promise<ProgramTodo[]> {
  const { data, error } = await client.rpc("get_my_program_todo");
  return error ? [] : parseProgramTodos(data);
}
