import { getFormatter, getTranslations } from "next-intl/server";
import { buttonClass, inputClass } from "@/components/auth/AuthForms";

type Note = { id: string; body: string; createdAt: Date; author: { name: string } };

/** Private Pandit notes (spec A33): newest first, add and delete. Plain forms, no client JS. */
export async function NotesPanel({
  title,
  testId,
  notes,
  add,
  remove,
}: {
  title: string;
  testId: string;
  notes: Note[];
  add: (form: FormData) => Promise<void>;
  remove: (noteId: string) => () => Promise<void>;
}) {
  const [t, format] = await Promise.all([getTranslations("pro"), getFormatter()]);
  return (
    <section className="card h-fit p-5" data-testid={testId}>
      <h2 className="text-xl">{title}</h2>
      <p className="mb-3 text-xs text-muted">{t("notesPrivate")}</p>
      <form action={add} className="space-y-2">
        <textarea
          name="body"
          required
          maxLength={5000}
          rows={3}
          aria-label={t("noteText")}
          placeholder={t("notePlaceholder")}
          className={inputClass}
        />
        <button className={buttonClass}>{t("addNote")}</button>
      </form>
      {notes.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t("noNotes")}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-xl border border-line p-3 text-sm" data-note>
              <p className="whitespace-pre-wrap">{n.body}</p>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
                <span>
                  {n.author.name} · {format.dateTime(n.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                </span>
                <form action={remove(n.id)}>
                  <button className="rounded-full px-2 py-1 hover:text-accent" aria-label={t("deleteNote")}>
                    {t("delete")}
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
