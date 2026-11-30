import { Notice } from "@/components/notice";
import { strings } from "@/lib/strings";

export default function NotFound() {
  return <Notice title={strings.notFound} body={strings.notFoundBody} />;
}
