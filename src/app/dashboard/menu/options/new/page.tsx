import { strings } from "@/lib/strings";
import { GroupForm } from "../group-form";

export default function NewGroupPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 py-6">
      <h1 className="text-xl font-semibold">{strings.menu.options.newTitle}</h1>
      <GroupForm />
    </main>
  );
}
