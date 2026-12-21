import { redirect } from 'next/navigation'

// Legacy workspace URL referenced by older links/CTAs — the workspace lives at
// /creator/work/[id]/chapters.
export default async function LegacyWorkspaceRedirect({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/creator/work/${id}/chapters`)
}
