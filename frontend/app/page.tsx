import { RunWorkspace } from "@/components/run/RunWorkspace";

interface RunPageProps {
  searchParams: Promise<{ run?: string | string[] }>;
}

/** `/?run=<run_id>` opens that run directly (the Slack verdict links here). */
export default async function RunPage({ searchParams }: RunPageProps) {
  const { run } = await searchParams;
  return <RunWorkspace initialRunId={typeof run === "string" ? run : null} />;
}
