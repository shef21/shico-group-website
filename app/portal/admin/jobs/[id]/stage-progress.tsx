import { updateStageProgress } from "@/app/portal/admin/stage-actions";

export type ProgressStage = {
  id: string;
  sort_order: number;
  name: string;
  status: string;
  completed_at: string | null;
  completed_note: string | null;
};

const STATUS_OPTIONS = [
  { value: "pending", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Complete" },
] as const;

function todayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateValue(value: string | null) {
  if (!value) {
    return todayLocalDate();
  }

  return value.slice(0, 10);
}

export default function StageProgress({
  jobId,
  stages,
}: {
  jobId: string;
  stages: ProgressStage[];
}) {
  if (stages.length === 0) {
    return (
      <section className="min-w-0">
        <h2 className="mb-3 text-xl font-semibold tracking-tight">Job progress</h2>
        <p className="text-base text-black/70">No stages to update.</p>
      </section>
    );
  }

  return (
    <section className="min-w-0">
      <h2 className="mb-3 text-xl font-semibold tracking-tight">Job progress</h2>
      <p className="mb-6 text-base text-black/70">
        Update one stage at a time. The completion note is visible to the client. It is not
        an internal note.
      </p>
      <ol className="space-y-6">
        {stages.map((stage, index) => (
          <li key={stage.id} className="min-w-0 border border-black/10 p-4">
            <p className="mb-1 break-words text-sm text-black/60">Stage {index + 1}</p>
            <h3 className="mb-4 break-words text-lg font-semibold tracking-tight">{stage.name}</h3>
            <form action={updateStageProgress} className="space-y-4">
              <input type="hidden" name="job_id" value={jobId} />
              <input type="hidden" name="stage_id" value={stage.id} />
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-medium">Status</legend>
                {STATUS_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className="flex min-h-12 w-full items-center gap-3 border border-black/15 px-4 py-3 text-base"
                  >
                    <input
                      type="radio"
                      name="status"
                      value={option.value}
                      defaultChecked={stage.status === option.value}
                      required
                      className="h-5 w-5 shrink-0 accent-[#FF6B35]"
                    />
                    <span className="min-w-0 break-words">{option.label}</span>
                  </label>
                ))}
              </fieldset>
              <div>
                <label htmlFor={`completed-at-${stage.id}`} className="mb-2 block text-sm font-medium">
                  Completion date
                </label>
                <input
                  id={`completed-at-${stage.id}`}
                  name="completed_at"
                  type="date"
                  defaultValue={dateValue(stage.completed_at)}
                  className="min-h-12 w-full min-w-0 max-w-full border border-black/15 bg-white px-3 py-3 text-base outline-none ring-accent focus:ring-2"
                />
              </div>
              <div>
                <label htmlFor={`completed-note-${stage.id}`} className="mb-2 block text-sm font-medium">
                  Client note (optional, 280 characters)
                </label>
                <textarea
                  id={`completed-note-${stage.id}`}
                  name="completed_note"
                  maxLength={280}
                  rows={3}
                  defaultValue={stage.completed_note ?? ""}
                  className="w-full min-w-0 max-w-full border border-black/15 bg-white px-3 py-3 text-base outline-none ring-accent focus:ring-2"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-sm bg-accent px-6 py-3 text-base font-semibold text-white hover:opacity-90"
              >
                Save stage
              </button>
            </form>
          </li>
        ))}
      </ol>
    </section>
  );
}
