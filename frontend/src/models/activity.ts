export type ActivityType = 'ticket_created' | 'ticket_updated' | 'status_changed' | 'ticket_assigned' | 'note' | 'comment_added';

/** One row of the `ticket_activity` table, as the API returns it. */
export interface ActivityEntry {
  id: number | string;
  ticket_id: number | string;
  ticket_title: string;
  actor_id: number | string | null;
  actor_name: string | null;
  type: ActivityType;
  details: Record<string, unknown>;
  created_at: string;
}

export interface ActivityInput {
  ticket_id: number | string;
  type?: ActivityType;
  details: Record<string, unknown>;
}
